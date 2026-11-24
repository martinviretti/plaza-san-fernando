// Bot del rol cuidacoches: juega turnos completos (180 s simulados) con dos perfiles y resume el resultado (G027, D007.3).
// Uso: node tools/qa/rol-bot.mjs [--turnos 6] [--perfiles bueno,flojo] [--out qa/out/rol-bot.json] [--headed]
// Puerto: QA_PORT (default 8791). El bot solo usa lo que tiene un jugador: caminar (caminarA = flechas), mirar el contexto y apretar la acción.
import { openScene } from './browser.mjs';
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const TURNOS = +arg('turnos', 6), PERFILES = arg('perfiles', 'bueno,flojo').split(','), OUT = arg('out', 'qa/out/rol-bot.json');

/** Corre en la página: un turno completo con un perfil. Devuelve el resumen del turno. */
function turno(perfil) {
  const P = window.__plaza, g = P.game, bueno = perfil === 'bueno', mem = { corte: null };
  let globosJuntos = 0, pasos = 0; const ejemplos = [];
  const ir = (x, z, corre = true) => { const J = g.state.jugador; if (Math.hypot(J.x - x, J.z - z) > .35) g.caminarA(x, z, corre); };
  const decidir = () => {
    const s = g.state, J = s.jugador, ctx = s.contexto, d = (x, z) => Math.hypot(J.x - x, J.z - z);
    // 1) cortar: el bueno corta en la franja; el flojo, cuando le sale (a veces muy temprano, a veces nunca)
    if (s.guia && s.guia.fase === 'man' && s.guia.cut === null) {
      if (mem.corte === null) mem.corte = bueno ? .8 : (Math.random() < .3 ? 2 : .3 + Math.random() * .6);
      if (ctx === 'cortar' && s.guia.k >= mem.corte) g.accion();
      return;
    }
    mem.corte = null;
    // 2) vecinos que se quieren ir
    const sal = s.saliendo.filter(c => c.estado === 'esperando').sort((a, b) => d(a.x, -48) - d(b.x, -48))[0];
    const lleg = s.llegan[0];
    if (sal && (bueno ? !lleg || Math.abs(sal.x - lleg.spot) < 14 : d(sal.x, -48) < 10)) {
      if (ctx === 'salir') { g.accion(); return; }
      ir(sal.x + 1.2, -48.1); return;
    }
    // 3) un auto que yo guié está llegando: quedarse cerca del lugar para cortar y cobrar
    if (lleg) { if (ctx === 'sena') { g.accion(); return; } if (d(lleg.spot - 3.3, -48) > 2.5) ir(lleg.spot - 3.3, -48); return; }
    // 4) autos que buscan lugar: pararse junto al lugar libre que el auto encuentra primero (el de x más alta) y hacer señas
    const bus = s.buscando.filter(c => !c.guiado).sort((a, b) => a.x - b.x)[0];
    const libre = Math.max(...s.libres);
    // el bueno se presenta al Mudo al principio, si no hay un auto encima
    if (bueno && !s.mudo.amigo && (!bus || bus.x > 45)) { if (ctx === 'saludar') { g.accion(); return; } ir(s.mudo.x + 1.2, s.mudo.z); return; }
    if (bus && s.libres.length && (bueno || bus.x < libre + 35)) {
      if (ctx === 'sena' && (bueno || bus.x < libre + 20)) { g.accion(); return; }
      ir(libre + 1.5, -48.2, bueno); return;
    }
    // 5) el bueno va a saludar al Mudo apenas puede
    if (bueno && !s.mudo.amigo) { if (ctx === 'saludar') { g.accion(); return; } ir(s.mudo.x + 1.2, s.mudo.z); return; }
    // 6) tiempo libre: el bueno limpia parabrisas y espera en el medio de su tramo; el flojo se queda donde está
    if (bueno) { if (ctx === 'limpiar') { g.accion(); return; } ir(s.libres.length ? libre + 1.5 : -15, -48.2, false); }
  };
  g.start('cuidacoches', { intro: false });
  return new Promise(res => {
    const t0 = performance.now();
    const fin = () => { const E = g.state.ended; res({ perfil, ...E, globosJuntosSeg: +(globosJuntos * 6 / 30).toFixed(1), ejemplosGlobos: ejemplos, seg: +((performance.now() - t0) / 1000).toFixed(0) }); };
    const tanda = () => {
      for (let i = 0; i < 150; i++) {
        if (!g.state.playing) { if (g.state.ended) return fin(); P.simStep(1); continue; }
        decidir(); P.simStep(6); pasos++;
        // globos abiertos al mismo tiempo a menos de 2,5 m en los que participa el jugador o el Mudo (G026)
        const gl = g.globos(); let junto = false; for (let a = 0; a < gl.length; a++) for (let b = a + 1; b < gl.length; b++) if ((gl[a].quien !== 'npc' || gl[b].quien !== 'npc') && Math.hypot(gl[a].x - gl[b].x, gl[a].z - gl[b].z) < 2.5) { junto = true; const k = gl[a].txt + ' / ' + gl[b].txt; if (ejemplos.length < 8 && !ejemplos.includes(k)) ejemplos.push(k); } if (junto) globosJuntos++;
      }
      setTimeout(tanda, 0);
    };
    // el arranque baja la ficha (fetch): esperar a que el rol esté corriendo
    const esperar = () => g.state.playing ? tanda() : setTimeout(esperar, 50); esperar();
  });
}

const s = await openScene({ headed: process.argv.includes('--headed') });
const filas = [];
for (const perfil of PERFILES) for (let i = 0; i < TURNOS; i++) {
  const r = await s.page.evaluate(turno, perfil); filas.push(r);
  console.log(`${perfil.padEnd(5)} #${i + 1}: $${r.propinas} · rep ${r.rep} · ${'★'.repeat(r.estrellas)}${'☆'.repeat(3 - r.estrellas)} · autos ${r.autos} (justos ${r.justos}) · salidas ${r.salidas}/${r.salidas + r.abandonos} · llegaron ${r.llegaron} · perdidos ${r.perdidos} · sin lugar ${r.sinLugar} · no pagaron ${r.noPagaron} · Mudo ${r.amigo ? 'mandó ' + r.cedidos : 'se llevó ' + r.seLlevo} · globos juntos ${r.globosJuntosSeg}s · ${r.seg}s reales`);
}
const ficha = await s.page.evaluate(() => fetch('data/roles/cuidacoches.json').then(r => r.json()).then(R => ({ estrellas: R.estrellas, objetivos: R.objetivos.map(o => o.meta) })));
await s.close();
const est = a => { const m = a.reduce((x, y) => x + y, 0) / a.length, sd = Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / a.length); return { media: +m.toFixed(2), desvio: +sd.toFixed(2), min: Math.min(...a), max: Math.max(...a) }; };
const resumen = Object.fromEntries(PERFILES.map(p => { const f = filas.filter(r => r.perfil === p); return [p, { turnos: f.length, propinas: est(f.map(r => r.propinas)), estrellas: est(f.map(r => r.estrellas)), reputacion: est(f.map(r => r.rep)), exitos: f.filter(r => r.exito).length, globosJuntosSeg: est(f.map(r => r.globosJuntosSeg)) }]; }));
console.log(JSON.stringify({ ficha, resumen, errores: s.errors }, null, 1));
mkdirSync(dirname(OUT), { recursive: true }); writeFileSync(OUT, JSON.stringify({ fecha: new Date().toISOString(), ficha, resumen, turnos: filas, errores: s.errors }, null, 1));
process.exit(s.errors.length ? 1 : 0);
