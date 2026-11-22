// Chequeo rápido (<1 s) que corre el hook PostToolUse después de cada Edit/Write.
// - src/**/*.js: sintaxis con `node --check`
// - data/**/*.json y qa/*.json: JSON válido
// Si falla, sale con código 2 y el mensaje vuelve a Claude para que lo corrija.
// Uso manual: node tools/qa/lint.mjs --all
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync, statSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const walk = d => readdirSync(d).flatMap(f => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });

let files = [];
if (process.argv.includes('--all')) files = [...walk(join(ROOT, 'src')), ...walk(join(ROOT, 'data')), ...walk(join(ROOT, 'qa')).filter(f => !f.includes(sep + 'out' + sep))];
else {
  let input = ''; try { input = readFileSync(0, 'utf8'); } catch {}
  try { const j = JSON.parse(input); const f = j.tool_input?.file_path; if (f) files = [resolve(f)]; } catch {}
}
const errs = [];
for (const f of files) {
  const rel = relative(ROOT, f); if (rel.startsWith('..')) continue;
  try {
    // Con --all y código partido, alcanza con chequear el bloque concatenado (más abajo): cada proceso node cuesta segundos en esta máquina.
    if (/^src[\\/].*\.m?js$/.test(rel) && !(process.argv.includes('--all') && /[\\/]src[\\/](core|world|buildings|people|traffic|game)[\\/]/.test(f))) execFileSync(process.execPath, ['--check', f], { stdio: 'pipe' });
    else if (/^(data|qa)[\\/].*\.json$/.test(rel)) JSON.parse(readFileSync(f, 'utf8'));
  } catch (e) { errs.push(`${rel}: ${(e.stderr?.toString() || e.message).split('\n').slice(0, 6).join('\n')}`); }
}
// Si el código está partido (D003), chequear también el bloque concatenado: detecta declaraciones duplicadas entre partes.
if (files.some(f => /[\\/]src[\\/]/.test(f))) {
  const { bundle } = await import('../bundle.mjs'); const b = bundle();
  if (b) {
    const tmp = join(tmpdir(), `plaza-bundle-${process.pid}.mjs`); writeFileSync(tmp, b.code);
    try { execFileSync(process.execPath, ['--check', tmp], { stdio: 'pipe' }); }
    catch (e) { const msg = e.stderr?.toString() || e.message, m = msg.match(/plaza-bundle-\d+\.mjs:(\d+)/), hit = m && b.map.find(x => +m[1] >= x.first && +m[1] <= x.last); errs.push(`bloque concatenado${hit ? ` (${hit.file}:${+m[1] - hit.first + 1})` : ''}: ${msg.split('\n').slice(0, 6).join('\n')}`); }
    finally { rmSync(tmp, { force: true }); }
  }
}
if (errs.length) { console.error('lint falló:\n' + errs.join('\n\n')); process.exit(2); }
if (process.argv.includes('--all')) console.log(`lint ok (${files.length} archivos)`);
