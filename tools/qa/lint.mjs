// Chequeo rápido (<1 s) que corre el hook PostToolUse después de cada Edit/Write.
// - src/**/*.js: sintaxis con `node --check`
// - data/**/*.json y qa/*.json: JSON válido
// Si falla, sale con código 2 y el mensaje vuelve a Claude para que lo corrija.
// Uso manual: node tools/qa/lint.mjs --all
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync, statSync } from 'node:fs';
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
    if (/^src[\\/].*\.m?js$/.test(rel)) execFileSync(process.execPath, ['--check', f], { stdio: 'pipe' });
    else if (/^(data|qa)[\\/].*\.json$/.test(rel)) JSON.parse(readFileSync(f, 'utf8'));
  } catch (e) { errs.push(`${rel}: ${(e.stderr?.toString() || e.message).split('\n').slice(0, 6).join('\n')}`); }
}
if (errs.length) { console.error('lint falló:\n' + errs.join('\n\n')); process.exit(2); }
if (process.argv.includes('--all')) console.log(`lint ok (${files.length} archivos)`);
