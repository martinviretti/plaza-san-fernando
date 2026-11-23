// Abre la escena en Chrome (playwright-core + Chrome del sistema) y espera a que termine de cargar.
import { chromium } from 'playwright-core';
import { serve } from '../serve.mjs';
import { createHash } from 'node:crypto';
import { mkdirSync, existsSync, statSync, rmSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

// Turnos de Chrome compartidos por todas las sesiones y worktrees de la máquina (D004): máximo SLOTS a la vez.
const SLOTS = 2, LOCKDIR = join(tmpdir(), 'plaza-qa-slots');
async function acquireSlot() {
  mkdirSync(LOCKDIR, { recursive: true });
  for (let t = 0; ; t++) {
    for (let i = 0; i < SLOTS; i++) {
      const d = join(LOCKDIR, 'slot-' + i);
      try { if (existsSync(d) && Date.now() - statSync(d).mtimeMs > 15 * 60e3) rmSync(d, { recursive: true, force: true }); mkdirSync(d); return d; } catch {}
    }
    if (t % 12 === 0) console.error('esperando turno de Chrome (hay 2 pruebas corriendo)…');
    await new Promise(r => setTimeout(r, 5000));
  }
}

// Caché en disco de lo que viene de afuera (three.js por CDN, fuentes, modelos): cada corrida lanza un Chrome con perfil limpio
// y con la red lenta el CDN tarda >30 s y la carga se corta. Se guarda en %TEMP%/plaza-qa-cdn, compartida por todos los worktrees.
const CACHE = join(tmpdir(), 'plaza-qa-cdn');
async function cacheExternal(route) {
  const req = route.request(), url = req.url(); if (req.method() !== 'GET') return route.continue();
  const f = join(CACHE, createHash('sha1').update(url).digest('hex'));
  if (existsSync(f) && existsSync(f + '.json')) return route.fulfill({ status: 200, headers: JSON.parse(readFileSync(f + '.json', 'utf8')), body: readFileSync(f) });
  const resp = await route.fetch({ timeout: 120000 }), body = await resp.body();
  if (resp.status() === 200) { mkdirSync(CACHE, { recursive: true }); const h = resp.headers(); writeFileSync(f, body); writeFileSync(f + '.json', JSON.stringify({ 'content-type': h['content-type'] || 'application/octet-stream', 'access-control-allow-origin': '*' })); }
  return route.fulfill({ response: resp, body });
}

export async function openScene({ headed = true, width = 1280, height = 760, port = +process.env.QA_PORT || 8791 } = {}) {
  const slot = await acquireSlot();
  const release = () => { try { rmSync(slot, { recursive: true, force: true }); } catch {} };
  process.once('exit', release); process.once('SIGINT', () => { release(); process.exit(130); }); process.once('SIGTERM', () => { release(); process.exit(143); });
  const server = await serve(port);
  const browser = await chromium.launch({ channel: 'chrome', headless: !headed, args: ['--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--ignore-gpu-blocklist', `--window-size=${width + 20},${height + 140}`] });
  const page = await browser.newPage({ viewport: { width, height } });
  await page.route(u => !/^https?:\/\/localhost[:/]/.test(u.href), cacheExternal);
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push('console: ' + m.text()); });
  page.on('response', r => { if (r.status() >= 400 && !/favicon\.ico$/.test(r.url())) errors.push(`http ${r.status()}: ${r.url()}`); });
  const t0 = Date.now();
  await page.goto(`http://localhost:${port}/?test`, { waitUntil: 'domcontentloaded', timeout: 150000 });
  await page.waitForFunction(() => window.__plaza || /ERROR/.test(document.body.innerText), null, { timeout: 180000, polling: 1000 });
  const loadMs = Date.now() - t0;
  const failed = await page.evaluate(() => !window.__plaza ? (document.body.innerText.match(/ERROR.*/) || ['sin __plaza'])[0] : null);
  if (failed) errors.push('carga: ' + failed);
  await page.addStyleTag({ content: 'aside.panel,.hint,.tip,#tip{display:none!important}' });
  // browser.close() a veces no vuelve nunca (G021): se espera como máximo 15 s y se cortan las conexiones del servidor.
  const close = async () => { try { await Promise.race([browser.close(), new Promise(r => setTimeout(r, 15000))]); } catch {} finally { server.closeAllConnections?.(); server.close(); release(); } };
  return { page, browser, errors, loadMs, close };
}

/** Lleva la cámara a un punto, avanza la simulación y devuelve tiempos de cuadro reales (ms).
 *  Para reproducir la cámara de Street View (G028): se libera el límite de inclinación de OrbitControls
 *  (si no, una cámara a 2,5 m que mira hacia arriba termina subida a ~4,1 m) y se usa el fov del punto si lo tiene. */
export async function viewAndMeasure(page, pos, tgt, frames = 90, fov = null) {
  return page.evaluate(async ([pos, tgt, frames, fov]) => {
    const p = window.__plaza, cam = p.camera;
    if (p.__fov0 == null) p.__fov0 = cam.fov;
    p.controls.maxPolarAngle = Math.PI; cam.fov = fov || p.__fov0; cam.updateProjectionMatrix();
    p.flyTo(pos, tgt, .01); p.simStep(30);
    const ts = []; let last = performance.now();
    await new Promise(r => { let n = 0; const f = () => { const now = performance.now(); ts.push(now - last); last = now; if (++n < frames) requestAnimationFrame(f); else r(); }; requestAnimationFrame(f); });
    ts.sort((a, b) => a - b); const avg = ts.reduce((a, b) => a + b, 0) / ts.length;
    // Con EffectComposer, renderer.info se resetea en cada pasada y quedaría solo la última (OutputPass = 1 call):
    // se cuenta un cuadro completo con autoReset apagado.
    const r = p.renderer; r.info.autoReset = false; r.info.reset(); p.composer.render(); const info = { ...r.info.render }; r.info.autoReset = true;
    return { avgMs: +avg.toFixed(1), p95Ms: +ts[Math.floor(ts.length * .95)].toFixed(1), calls: info.calls, tris: info.triangles };
  }, [pos, tgt, frames, fov]);
}
