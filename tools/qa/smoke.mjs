// Prueba de humo: carga la escena completa y falla si hay errores en consola o si no termina de cargar.
// Uso: node tools/qa/smoke.mjs [--headless]
import { openScene } from './browser.mjs';

const s = await openScene({ headed: !process.argv.includes('--headless') });
const stats = await s.page.evaluate(() => { const p = window.__plaza; return p ? { autos: p.CARS.length, personas: p.PEDS.length, carteles: p.SIGNS().length } : null; });
await s.close();
console.log(JSON.stringify({ ok: !s.errors.length, cargaSeg: +(s.loadMs / 1000).toFixed(1), stats, errores: s.errors.slice(0, 10) }, null, 1));
process.exit(s.errors.length ? 1 : 0);
