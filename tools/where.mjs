// Traduce una línea de "plaza.js" (el bloque concatenado que muestra la consola) a archivo y línea reales.
// Uso: node tools/where.mjs 1234
import { bundle } from './bundle.mjs';

const n = +process.argv[2];
const b = bundle();
if (!b || !n) { console.error('Uso: node tools/where.mjs <línea de plaza.js>'); process.exit(1); }
const hit = b.map.find(m => n >= m.first && n <= m.last);
console.log(hit ? `${hit.file}:${n - hit.first + 1}` : 'fuera de rango');
