// Renderiza la escena desde cada punto de control de qa/viewpoints.json, mide rendimiento
// y arma qa/out/report.html con la foto real (si existe en refs/streetview) al lado del render.
// Uso: node tools/qa/shots.mjs [regex de ids] [--headless]
// Salidas (no versionadas): qa/out/<id>.png, qa/out/perf.json, qa/out/report.html
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { openScene, viewAndMeasure } from './browser.mjs';
import { ROOT } from '../serve.mjs';

const only = process.argv.slice(2).find(a => !a.startsWith('--'));
const VP = JSON.parse(readFileSync(join(ROOT, 'qa', 'viewpoints.json'), 'utf8')).filter(v => !only || new RegExp(only).test(v.id));
const BUDGET = JSON.parse(readFileSync(join(ROOT, 'qa', 'perf-budget.json'), 'utf8'));
const OUT = join(ROOT, 'qa', 'out'); mkdirSync(OUT, { recursive: true });

const s = await openScene({ headed: !process.argv.includes('--headless') });
const perf = {};
for (const v of VP) {
  perf[v.id] = await viewAndMeasure(s.page, v.pos, v.tgt, 90, v.fov);
  await s.page.screenshot({ path: join(OUT, v.id + '.png') });
  const over = perf[v.id].avgMs > BUDGET.maxAvgMs || perf[v.id].calls > BUDGET.maxDrawCalls;
  console.log(v.id.padEnd(22), JSON.stringify(perf[v.id]), over ? 'FUERA DE PRESUPUESTO' : '');
}
writeFileSync(join(OUT, 'perf.json'), JSON.stringify({ date: new Date().toISOString(), budget: BUDGET, perf, errors: s.errors }, null, 1));
const rows = VP.map(v => { const ref = v.ref && existsSync(join(ROOT, 'refs', 'streetview', v.ref + '.png')) ? `<img src="../../refs/streetview/${v.ref}.png">` : '<div class="no">sin foto de referencia</div>'; return `<section><h2>${v.id} <small>${v.note || ''} · ${perf[v.id].avgMs} ms · ${perf[v.id].calls} draw calls</small></h2><div class="pair">${ref}<img src="${v.id}.png"></div></section>`; }).join('\n');
writeFileSync(join(OUT, 'report.html'), `<!doctype html><meta charset="utf-8"><title>QA Plaza</title><style>body{font:14px system-ui;background:#111;color:#eee;margin:16px}.pair{display:grid;grid-template-columns:1fr 1fr;gap:8px}img{width:100%}.no{display:grid;place-items:center;background:#222;color:#888}small{color:#999;font-weight:400}</style><h1>Real vs. escena</h1>${rows}`);
await s.close();
console.log('Reporte: qa/out/report.html', s.errors.length ? `\nErrores: ${s.errors.join(' | ')}` : '');
process.exit(s.errors.length ? 1 : 0);
