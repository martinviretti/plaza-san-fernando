// Capturas del rol cuidacoches (G025, D007): intro, HUD, saludo al Mudo, maniobra con la barra de corte y tarjeta de fin,
// en escritorio (1280x760) y en celular (390x780). Uso: QA_PORT=8937 node tools/qa/rol-capturas.mjs [--solo celu|escritorio]
import { openScene } from './browser.mjs';
import { mkdirSync } from 'node:fs';

const VISTAS = [['escritorio', 1280, 760], ['celu', 390, 780]].filter(v => !process.argv.includes('--solo') || process.argv.includes(v[0]));
mkdirSync('qa/out', { recursive: true });
const salida = [];
for (const [nombre, width, height] of VISTAS) {
  const s = await openScene({ headed: false, width, height }), p = s.page;
  const foto = async (k, ms = 500) => { await p.waitForTimeout(ms); const f = `qa/out/rol-${nombre}-${k}.png`; await p.screenshot({ path: f }); salida.push(f); };
  // encuadre: desde la vereda de la plaza mirando hacia la calle y la parroquia, con el jugador cerca del centro
  const encuadrar = (dx = 0, lejos = 1) => p.evaluate(([dx, lejos]) => { const P = window.__plaza, J = P.game.P; P.camera.position.set(J.pos.x + 4 * lejos + dx, 4.2 * lejos, J.pos.y + 9 * lejos); P.controls.target.set(J.pos.x - 1 + dx, 1.1, J.pos.y - 1.5); P.controls.update(); }, [dx, lejos]);
  await p.evaluate(() => window.__plaza.game.start('cuidacoches', { intro: true }));
  await foto('intro', 2200);
  await p.evaluate(() => { window.__plaza.game.play(); window.__plaza.simStep(90); }); await encuadrar(); await foto('hud', 2600);
  // saludo al Mudo: el jugador se le acerca y lo saluda; el Mudo contesta con señas
  await p.evaluate(() => { const g = window.__plaza.game, M = window.__plaza.mudo; for (let i = 0; i < 40 && !g.state.mudo.libre; i++) window.__plaza.simStep(30); g.ir(M.pos.x + 1.8, M.pos.y > -47.4 ? M.pos.y : -48.2); g.saludarMudo(); window.__plaza.simStep(75); });
  await encuadrar(-1, .8); await foto('mudo', 400);
  // maniobra: señas a un auto que busca lugar y foto con la barra de corte a mitad de camino
  await p.evaluate(async () => { const g = window.__plaza.game; for (let i = 0; i < 200; i++) { const r = g.simularSena(); if (r.ok) break; window.__plaza.simStep(15); } for (let i = 0; i < 1500; i++) { const st = g.state; if (st.guia && st.guia.fase === 'man' && st.guia.k > .45) break; window.__plaza.simStep(1); } });
  await encuadrar(2, .9); await foto('maniobra', 150);
  await p.evaluate(() => { window.__plaza.simStep(150); window.__plaza.game.end(); }); await foto('fin', 900);
  salida.push(...s.errors.map(e => 'ERROR ' + e));
  await s.close();
}
console.log(salida.join('\n'));
