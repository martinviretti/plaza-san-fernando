// Captura de referencias de Street View con el Chrome del sistema (playwright-core, channel 'chrome').
// Uso: node tools/streetview/capture.mjs <puntos.json> [regex]
// puntos.json: [{ "id": "mad_0", "x": 48, "z": 0, "heading": 132.6, "pitch": 0, "note": "..." }]  (x,z en el marco local)
// Guarda refs/streetview/<id>.png (NO se versiona: son imágenes de Google) y actualiza refs/streetview/index.json.
// Aprendido: hay que mover el mouse para que aparezca el muñequito; esperar ~14 s antes de capturar o sale borroso;
// abrir el panorama por URL directa sale negro.
import { chromium } from 'playwright-core';
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { FRAME, localToPx, latLonToLocal } from '../geo.mjs';
import { ROOT } from '../serve.mjs';

const [, , ptsFile, only] = process.argv;
if (!ptsFile) { console.error('Uso: node tools/streetview/capture.mjs <puntos.json> [regex]'); process.exit(1); }
const OUT = join(ROOT, 'refs', 'streetview'); mkdirSync(OUT, { recursive: true });
const IDX = join(OUT, 'index.json'); const index = existsSync(IDX) ? JSON.parse(readFileSync(IDX, 'utf8')) : {};
const pts = JSON.parse(readFileSync(ptsFile, 'utf8'));
const wrap = d => ((d + 540) % 360) - 180, sleep = ms => new Promise(r => setTimeout(r, ms));

const browser = await chromium.launch({ channel: 'chrome', headless: false, args: ['--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--window-size=1420,980', '--lang=es-419'] });
const page = await browser.newPage({ viewport: { width: 1400, height: 850 }, locale: 'es-419' });
const heading = () => { const m = page.url().match(/,[0-9.]+a,[0-9.]+y,([0-9.]+)h,/); return m ? +m[1] : null; };
const drag = async (x0, y0, x1, y1, steps = 25) => { await page.mouse.move(x0, y0); await page.mouse.down(); await page.mouse.move(x1, y1, { steps }); await page.mouse.up(); await sleep(1500); };

for (const p of pts) {
  if (only && !new RegExp(only).test(p.id)) continue;
  const out = join(OUT, p.id + '.png'); if (existsSync(out)) { console.log(p.id, 'ya existe'); continue; }
  const [px, py] = localToPx(p.x, p.z); let h = null;
  for (let a = 0; a < 3 && h === null; a++) {
    try { await page.goto(FRAME.map, { waitUntil: 'domcontentloaded', timeout: 45000 }); } catch { continue; }
    await sleep(7000); await page.mouse.move(700, 425); await page.mouse.move(1150, 760, { steps: 5 });
    const peg = page.locator('button[aria-label*="Street View"]').first();
    try { await peg.waitFor({ state: 'visible', timeout: 15000 }); } catch { continue; }
    const b = await peg.boundingBox();
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 3 }); await sleep(400);
    await page.mouse.down(); await page.mouse.move(px, py, { steps: 40 }); await sleep(800); await page.mouse.up();
    for (let w = 0; w < 20 && heading() === null; w++) await sleep(500);
    h = heading();
  }
  if (h === null) { console.log(p.id, 'FALLÓ'); continue; }
  await sleep(4000);
  await drag(900, 330, 600, 330, 15); const h1 = heading(); const d0 = h1 === null ? 0 : wrap(h1 - h);
  const r = Math.abs(d0) > 3 ? d0 / -300 : -0.054;
  for (let k = 0; k < 12; k++) { const cur = heading(); if (cur === null) break; const dd = wrap(p.heading - cur); if (Math.abs(dd) < 4) break; await drag(700, 330, 700 + Math.max(-500, Math.min(500, dd / r)), 330, 15); }
  if (p.pitch) await drag(700, 250, 700, 250 + p.pitch, 20);
  await sleep(14000); await page.screenshot({ path: out });
  const m = page.url().match(/@([-0-9.]+),([-0-9.]+)/); const cam = m ? latLonToLocal(+m[1], +m[2]).map(v => +v.toFixed(1)) : null;
  index[p.id] = { target: [p.x, p.z], heading: heading(), pitch: p.pitch || 0, camera: cam, latlon: m ? [+m[1], +m[2]] : null, note: p.note || '', captured: new Date().toISOString().slice(0, 10) };
  writeFileSync(IDX, JSON.stringify(index, null, 1));
  console.log(p.id, 'ok', 'rumbo', heading(), 'cámara local', cam);
}
console.log('FIN'); await browser.close();
