// Abre la escena en Chrome (playwright-core + Chrome del sistema) y espera a que termine de cargar.
import { chromium } from 'playwright-core';
import { serve } from '../serve.mjs';

export async function openScene({ headed = true, width = 1280, height = 760, port = +process.env.QA_PORT || 8791 } = {}) {
  const server = await serve(port);
  const browser = await chromium.launch({ channel: 'chrome', headless: !headed, args: ['--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--ignore-gpu-blocklist', `--window-size=${width + 20},${height + 140}`] });
  const page = await browser.newPage({ viewport: { width, height } });
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push('console: ' + m.text()); });
  page.on('response', r => { if (r.status() >= 400 && !/favicon\.ico$/.test(r.url())) errors.push(`http ${r.status()}: ${r.url()}`); });
  const t0 = Date.now();
  await page.goto(`http://localhost:${port}/?test`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForFunction(() => window.__plaza || /ERROR/.test(document.body.innerText), null, { timeout: 180000, polling: 1000 });
  const loadMs = Date.now() - t0;
  const failed = await page.evaluate(() => !window.__plaza ? (document.body.innerText.match(/ERROR.*/) || ['sin __plaza'])[0] : null);
  if (failed) errors.push('carga: ' + failed);
  await page.addStyleTag({ content: 'aside.panel,.hint,.tip,#tip{display:none!important}' });
  const close = async () => { await browser.close(); server.close(); };
  return { page, browser, errors, loadMs, close };
}

/** Lleva la cámara a un punto, avanza la simulación y devuelve tiempos de cuadro reales (ms). */
export async function viewAndMeasure(page, pos, tgt, frames = 90) {
  return page.evaluate(async ([pos, tgt, frames]) => {
    const p = window.__plaza; p.flyTo(pos, tgt, .01); p.simStep(30);
    const ts = []; let last = performance.now();
    await new Promise(r => { let n = 0; const f = () => { const now = performance.now(); ts.push(now - last); last = now; if (++n < frames) requestAnimationFrame(f); else r(); }; requestAnimationFrame(f); });
    ts.sort((a, b) => a - b); const avg = ts.reduce((a, b) => a + b, 0) / ts.length;
    // Con EffectComposer, renderer.info se resetea en cada pasada y quedaría solo la última (OutputPass = 1 call):
    // se cuenta un cuadro completo con autoReset apagado.
    const r = p.renderer; r.info.autoReset = false; r.info.reset(); p.composer.render(); const info = { ...r.info.render }; r.info.autoReset = true;
    return { avgMs: +avg.toFixed(1), p95Ms: +ts[Math.floor(ts.length * .95)].toFixed(1), calls: info.calls, tris: info.triangles };
  }, [pos, tgt, frames]);
}
