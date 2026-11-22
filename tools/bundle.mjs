// Arma el mismo bloque que arma el cargador en el navegador (src/main.js), para chequearlo y ubicar errores.
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './serve.mjs';

export function bundle() {
  const pj = join(ROOT, 'src', 'parts.json');
  if (!existsSync(pj)) return null;
  const parts = JSON.parse(readFileSync(pj, 'utf8')), map = [];
  let code = '', line = 1;
  for (const p of parts) {
    const t = readFileSync(join(ROOT, 'src', p), 'utf8').replace(/\r\n/g, '\n').replace(/\n$/, '');
    const chunk = `// ==== src/${p} ====\n${t}`;
    map.push({ file: 'src/' + p, first: line + 1, last: line + chunk.split('\n').length - 1 });
    code += (code ? '\n' : '') + chunk; line += chunk.split('\n').length;
  }
  return { code: code + '\n//# sourceURL=plaza.js\n', map };
}
