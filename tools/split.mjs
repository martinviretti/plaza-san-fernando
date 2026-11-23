// Parte src/main.js (monolítico) en archivos por dominio y por cuadra (decisión D003).
// Se corre una sola vez. Corta solo en encabezados de nivel superior, así el código concatenado es idéntico al original.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { ROOT } from './serve.mjs';

const SRC = join(ROOT, 'src');
const text = readFileSync(join(SRC, 'main.js'), 'utf8').replace(/\r\n/g, '\n');
if (text.startsWith('// Cargador')) { console.error('main.js ya es el cargador: el código ya está partido.'); process.exit(1); }
const lines = text.split('\n');

// [archivo, cómo reconocer su primera línea]. Los encabezados "/* ====" + título arrancan en la línea del "/* ====".
const PARTS = [
  ['core/imports.js', null],
  ['core/util.js', '   Utilidades'],
  ['core/datos.js', '   Datos reales'],
  ['core/renderer.js', '   Renderer, escena, cámara'],
  ['core/texturas.js', '   Texturas procedurales'],
  ['core/carteles.js', '   Carteles: atlas'],
  ['core/materiales.js', '   Materiales'],
  ['core/geometria.js', '   Acumulador de geometría'],
  ['world/calles.js', '   Calles, veredas'],
  ['world/plaza.js', '   Plaza (senderos'],
  ['buildings/iglesia.js', '   Parroquia Nuestra'],
  ['buildings/municipalidad.js', '   Municipalidad (Madero'],
  ['buildings/generico.js', '   Edificios: plantas de OSM'],
  ['buildings/3defebrero.js', '/* 3 de Febrero (vereda frente a la plaza)'],
  ['buildings/ayudantes.js', '/* --- ayudantes para las fachadas'],
  ['buildings/madero.js', '/* Madero (vereda frente a la plaza)'],
  ['buildings/sarmiento.js', '/* Sarmiento (vereda frente a la plaza)'],
  ['buildings/constitucion.js', '/* Constitución (vereda de la iglesia)'],
  ['buildings/esquinas.js', '/* Esquinas de enfrente'],
  ['buildings/ciudad.js', 'let SCENEROOT = null;'],
  ['world/vegetacion.js', '   Árboles, pasto, flores'],
  ['core/cielo.js', '   Cielo, luces y horarios'],
  ['people/humanos.js', '   Personas realistas'],
  ['people/red-peatonal.js', '   Red peatonal'],
  ['people/peatones.js', /^   Peatones\s*$/],
  ['traffic/vehiculos.js', '   Vehículos'],
  ['people/efectos.js', '   Monedas, globos'],
  ['people/personajes.js', '   Personajes: EL MUDO'],
  ['world/vecinos.js', '   Vecinos, palomas'],
  ['game/cuidacoches.js', '// ==== JUEGO: roles y cuidacoches'],
  ['core/camara.js', '   Cámara: libre'],
  ['core/minimapa.js', '   Minimapa'],
  ['core/sonido.js', '   Sonido ambiente'],
  ['core/bucle.js', '   Calidad, UI y bucle']
];

const starts = [0];
let from = 1;
for (const [file, m] of PARTS.slice(1)) {
  const i = lines.findIndex((l, k) => k >= from && (m instanceof RegExp ? m.test(l) : l.startsWith(m)));
  if (i < 0) { console.error('No encontré el inicio de', file, '→', m); process.exit(1); }
  const s = /^\/\* ={10,}/.test(lines[i - 1] || '') ? i - 1 : i;
  starts.push(s); from = i + 1;
}
const out = [];
PARTS.forEach(([file], k) => {
  let chunk = lines.slice(starts[k], starts[k + 1] ?? lines.length).join('\n').replace(/\n+$/, '') + '\n';
  chunk = chunk.replace("await (await fetch(new URL('../data/osm.json', import.meta.url))).json()", "await (await fetch(new URL('data/osm.json', document.baseURI))).json()");
  if (/import\.meta/.test(chunk)) { console.error('import.meta en', file, ': no funciona dentro del bloque concatenado'); process.exit(1); }
  mkdirSync(dirname(join(SRC, file)), { recursive: true });
  writeFileSync(join(SRC, file), chunk);
  out.push(file);
});
// Verificación: la concatenación reproduce el original (salvo la línea del fetch de OSM).
const again = out.map(f => readFileSync(join(SRC, f), 'utf8').replace(/\n$/, '')).join('\n');
const norm = s => s.replace(/\n+/g, '\n').replace("new URL('data/osm.json', document.baseURI)", "new URL('../data/osm.json', import.meta.url)").trim();
if (norm(again) !== norm(text)) { console.error('La concatenación NO coincide con el original. No toco main.js.'); process.exit(1); }
writeFileSync(join(SRC, 'parts.json'), JSON.stringify(out, null, 1) + '\n');
writeFileSync(join(SRC, 'main.js'), readFileSync(join(ROOT, 'tools', 'loader.template.js'), 'utf8'));
console.log(`Listo: ${out.length} partes en src/, src/parts.json y src/main.js (cargador).`);
