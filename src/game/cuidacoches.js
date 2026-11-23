// ==== JUEGO: roles y cuidacoches ====
/* Capa jugable (gap G011, diseño en docs/GAME.md). Todo el código del juego vive en este bloque para que, al partir main.js,
   pase entero a src/game/. Afuera de acá solo hay enganches de una línea marcados con "// JUEGO:".
   - El rol es una ficha de datos: data/roles/<rol>.json (objetivos, acciones, recursos, ritmo, textos). Se baja recién al jugar.
   - El jugador maneja el cuerpo del Mudo (mudoP): mientras dura el rol se pausa su rutina autónoma (mudoUpdate) y las corrutinas
     del juego (también function*) usan las mismas piezas que él: wait, walkTo, setG, say, coin.
   - Los autos son los de siempre (clase Car): para que estacionen se les asigna car.park = { spot, sStop }, igual que hace el Mudo,
     y para que salgan se usa car.beginPullOut() + pullOutClear().
   - Sin ?rol=… en la URL ni el botón "Jugar" del panel, nada de esto corre: GAME.on queda en false. */
const GAME = { on: false, playing: false, rol: null, R: null, t: 0, left: 0, propinas: 0, rep: 50, autos: 0, justos: 0, salidas: 0, abandonos: 0, perdidos: 0, noPagaron: 0, scripts: [], buscan: [], salen: [], tagged: new Set(), peds: new Set(), guide: null, lock: 0, ended: null, feed: [], nextCar: 0, nextLeave: 0, scanT: 0, hudT: 0, ui: null, tagHTML: null };
const gR = a => Array.isArray(a) ? MR(a[0], a[1]) : a;
const gTxt = k => { const v = GAME.R.textos[k]; return Array.isArray(v) ? mpick(v) : v; };
const gPlata = n => '$' + Math.round(n).toLocaleString('es-AR');
const gLibres = () => SPOTS.filter(s => !s.car && !s.reserved);
const gDist = (c, P) => Math.hypot(c.pos.x - P.pos.x, c.pos.z - P.pos.y);
function gLog(msg, kind = '') { GAME.feed.unshift({ msg, kind, t: GAME.t }); GAME.feed.length = Math.min(GAME.feed.length, 4); GAME.hudT = 0; }
function gRep(d, why) { if (!d) return; GAME.rep = clamp(GAME.rep + d, GAME.R.recursos.reputacion.min, GAME.R.recursos.reputacion.max); gLog(`Reputación ${d > 0 ? '+' : ''}${d} · ${why}`, d > 0 ? 'bien' : 'mal'); }
function gTip(mult) { const P = GAME.R.propina; return Math.max(50, Math.round(P.base * mult * (1 + MR(-P.variacion, P.variacion)) / 50) * 50); }
function gPaga(extra = 1) { const P = GAME.R.propina; return Math.random() < clamp((P.probBase + GAME.rep / 100 * P.probPorRep) * extra, .05, .97); }
function gPagar(from, monto, why) { coin(from, mudoP, () => { if (!GAME.on) return; GAME.propinas += monto; gLog(`+${gPlata(monto)} · ${why}`, 'plata'); }); }

// --- Carteles flotantes sobre los autos (BUSCA LUGAR, SE VA…) ---
function gCarTag(car, txt, k) { if (!car.gTag) { const el = document.createElement('div'); el.className = 'gtag'; labelsEl.appendChild(el); car.gTag = el; GAME.tagged.add(car); } car.gTag.textContent = txt; car.gTag.dataset.k = k; }
function gCarUntag(car) { if (car.gTag) { car.gTag.remove(); car.gTag = null; } GAME.tagged.delete(car); }

// --- Autos que buscan lugar ---
function gPasaPorLaCuadra(path, s, x) { const q = path.at(s + (GAME.R.zona.x0 - x) * CDIR); return Math.abs(q.z - CLANE) < .3; }
function gMarcar(c) { c.decided = true; c.gBusca = { t0: GAME.t, guiado: false }; GAME.buscan.push(c); gCarTag(c, gTxt('tagBusca'), 'busca'); }
function gBuscar() {
  const R = GAME.R; if (GAME.buscan.length >= R.ritmo.maxBuscando || !gLibres().length) return;
  for (const c of CARS) {
    if (!c.active || c.mode !== 'drive' || c.park || c.gBusca || c.decided || c.kind === 'van') continue;
    if (Math.abs(c.pos.z - CLANE) > .3 || c.hx * CDIR < .95 || (c.pos.x - R.zona.x1) * CDIR > -4 || (c.pos.x - R.zona.x1) * CDIR < -40) continue;
    c.decided = true; if (gPasaPorLaCuadra(c.path, c.s, c.pos.x) && Math.random() < R.ritmo.probBuscaLugar) { gMarcar(c); return; }
  }
}
/** Trae un auto por Constitución (sentido real, hacia −x) que viene buscando lugar. Devuelve el auto o null si la entrada está ocupada. */
function gSpawnBuscador() {
  const L = LANES[0], P = buildRoute(0, -L.dir * EXT), xIni = GAME.R.zona.x1 + 60; let s = 0;
  for (; s < P.len; s += 2) { const q = P.at(s); if ((q.x - xIni) * CDIR >= 0 && Math.abs(q.z - CLANE) < .3) break; }
  if (s >= P.len || !gPasaPorLaCuadra(P, s, xIni)) return null;
  const q = P.at(s); if (CARS.some(c => c.active && c.pos.distanceTo(q) < 16)) return null;
  const car = CARS.find(c => !c.active && c.kind !== 'van' && !c.gTag) || new Car(mpick(['sedan', 'hatch', 'suv']));
  car.v0 = MR(8, 10); car.start(P, s, 5); gMarcar(car); return car;
}
function gLimpiarBuscan() {
  for (let i = GAME.buscan.length - 1; i >= 0; i--) {
    const c = GAME.buscan[i]; if (c.gBusca && c.gBusca.guiado) { GAME.buscan.splice(i, 1); continue; }
    const paso = (c.pos.x - GAME.R.zona.x0) * CDIR > 0;
    if (!c.active || c.mode !== 'drive' || paso) { if (c.active && paso) { GAME.perdidos++; gLog(gTxt('perdido'), 'mal'); } gCarUntag(c); delete c.gBusca; GAME.buscan.splice(i, 1); }
  }
}

// --- Acción contextual (E / Espacio / botón redondo) ---
function gSenaCand() {
  const P = mudoP, A = GAME.R.acciones.sena; if (P.pos.y < A.zMin || P.pos.y > A.zMax) return null;
  const free = gLibres().filter(s => Math.abs(s.x - P.pos.x) < A.radioLugar).sort((a, b) => Math.abs(a.x - P.pos.x) - Math.abs(b.x - P.pos.x));
  for (const c of GAME.buscan) {
    if (c.gBusca.guiado || c.mode !== 'drive' || c.park) continue; const ah = (P.pos.x - c.pos.x) * CDIR; if (ah < A.distAuto[0] || ah > A.distAuto[1]) continue;
    for (const sp of free) { if ((sp.x - c.pos.x) * CDIR < A.margenFrenado) continue; const sStop = c.s + ((sp.x - CDIR * 4.2) - c.pos.x) * CDIR; if (Math.abs(c.path.at(sStop).z - CLANE) > .3) continue; return { car: c, spot: sp, sStop }; }
  }
  return null;
}
function gContexto() {
  if (!GAME.playing || GAME.lock > 0) return null;
  const P = mudoP, A = GAME.R.acciones, g = GAME.guide;
  if (g && g.car.mode === 'man' && g.cut === null) return { k: 'cortar', txt: A.cortar.texto };
  for (const c of GAME.salen) if (c.gSale.estado === 'esperando' && !c.gSale.ayuda && gDist(c, P) < A.ayudarSalir.radio) return { k: 'salir', car: c, txt: A.ayudarSalir.texto };
  const s = gSenaCand(); if (s) return { k: 'sena', ...s, txt: A.sena.texto };
  for (const sp of SPOTS) { const c = sp.car; if (c && c.mode === 'parked' && !c.gLimpio && !c.gSale && gDist(c, P) < A.limpiar.radio) return { k: 'limpiar', car: c, txt: A.limpiar.texto }; }
  if (GAME.buscan.some(c => !c.gBusca.guiado)) return { k: 'nada', txt: A.sinLugar.texto };
  return { k: 'nada', txt: A.nada.texto };
}
function gAccion() {
  const c = gContexto(); if (!c) return 'nada'; const P = mudoP;
  if (c.k === 'cortar') {
    const g = GAME.guide, k = g.car.man.t / g.car.man.dur, ok = k >= GAME.R.acciones.cortar.ventana[0]; g.cut = k;
    setG(P, 'stop', 1.6); say(P, gTxt('cortar'), 2, 'gesture'); gLog(gTxt(ok ? 'cortarJusto' : 'cortarTemprano'), ok ? 'bien' : 'mal');
  } else if (c.k === 'salir') { c.car.gSale.ayuda = true; P.faceTarget = new V2(c.car.pos.x, c.car.pos.z); }
  else if (c.k === 'sena') {
    const { car, spot, sStop } = c; car.park = { spot, sStop }; spot.reserved = true; car.gBusca.guiado = true;
    gCarTag(car, gTxt('tagGuiado'), 'guiado'); P.faceTarget = new V2(car.pos.x, car.pos.z); setG(P, 'wave2', 3.5); say(P, gTxt('sena'), 3, 'gesture');
    GAME.scripts.push(gLlegada(car, spot));
  } else if (c.k === 'limpiar') GAME.scripts.push(gLimpiar(c.car));
  else { setG(P, 'wave2', 1.2); say(P, gTxt('senaVacia'), 2, 'gesture'); }
  return c.k;
}

// --- Corrutinas del rol (mismo estilo que mudoArrival / mudoDeparture, pero el que camina es el jugador) ---
function* gLlegada(car, spot) {
  const P = mudoP, R = GAME.R; let tt = 0;
  while (car.active && car.mode === 'drive' && car.park) { tt += yield; if (tt > 45) break; }
  if (!car.active || car.mode === 'drive') { spot.reserved = false; car.park = null; gCarUntag(car); delete car.gBusca; return; }
  gCarTag(car, gTxt('tagManiobra'), 'guiado'); GAME.guide = { car, spot, cut: null };
  while (car.mode === 'man') yield;
  const g = GAME.guide; GAME.guide = null; gCarUntag(car); delete car.gBusca; P.faceTarget = null;
  const cerca = P.pos.distanceTo(new V2(spot.x, spot.z)) < R.acciones.cortar.radio;
  const cal = !cerca ? 'lejos' : g.cut === null ? 'normal' : g.cut >= R.acciones.cortar.ventana[0] ? 'justo' : 'temprano';
  GAME.autos++; if (cal === 'justo') GAME.justos++; gRep(R.reputacion[cal], gTxt('cal_' + cal));
  const mult = R.propina.multCalidad[cal];
  yield* wait(.8);
  const drv = HIDDEN.pop();
  if (!drv) { if (mult > 0 && gPaga()) gPagar(new V3(car.pos.x, 1.2, car.pos.z), gTip(mult), 'propina'); return; }
  GAME.peds.add(drv); drv.place(car.pos.x - CDIR * .3, -44.7, Math.PI / 2); drv.state = 'idle'; drv.busy = true; drv.setVisible(true);
  yield* wait(.6);
  if (mult > 0 && P.pos.distanceTo(drv.pos) < R.acciones.cobrar.radio) {
    const d = new V2().subVectors(drv.pos, P.pos).normalize(); yield* walkTo(drv, P.pos.x + d.x * .95, P.pos.y + d.y * .95, 1.1);
    drv.faceTarget = P.pos.clone(); yield* wait(.4);
    if (gPaga(cal === 'temprano' ? .75 : 1)) { setG(drv, 'give', 1.3); say(drv, gTxt('conductorPaga'), 2.4, 'npc'); gPagar(drv, gTip(mult), cal === 'justo' ? 'propina (¡quedó perfecto!)' : 'propina'); yield* wait(1.2); setG(P, 'chest', 2); say(P, gTxt('gracias'), 2.4, 'gesture'); }
    else { setG(drv, 'shake', 2); say(drv, gTxt('conductorNoPaga'), 2.4, 'npc'); GAME.noPagaron++; gLog('El conductor no te dio nada', 'mal'); yield* wait(1.4); setG(P, 'shrug', 1.4); }
  } else { say(drv, gTxt('conductorSolo'), 2.4, 'npc'); gLog('El conductor se fue sin pagar: no estabas cerca', 'mal'); }
  yield* wait(.8); drv.faceTarget = null; drv.busy = false; GAME.peds.delete(drv); drv.goto(new V2(drv.pos.x, -EP), () => drv.joinGraph());
}
function gProgramarSalida() {
  if (GAME.salen.length >= GAME.R.ritmo.maxSaliendo) return false;
  const P = mudoP, cands = SPOTS.filter(s => s.car && s.car.mode === 'parked' && !s.car.gSale); if (!cands.length) return false;
  cands.sort((a, b) => Math.abs(a.x - P.pos.x) - Math.abs(b.x - P.pos.x)); // preferir uno a distancia caminable, pero no siempre el más cercano
  const car = cands[Math.floor(Math.random() * Math.min(4, cands.length))].car, door = new V2(car.pos.x - CDIR * .3, -44.7);
  // el dueño: un vecino que pasea cerca (como en mudoDeparture) o, si no hay, uno de los ocultos que aparece por la vereda
  const near = PEDS.filter(p => !p.special && !p.busy && p.visible && !p.qHidden && p.state === 'walk' && p.pos.distanceTo(door) < 24).sort((a, b) => a.pos.distanceTo(door) - b.pos.distanceTo(door))[0];
  const own = near || HIDDEN.pop(); if (!own) return false;
  GAME.peds.add(own); car.gSale = { estado: 'viene', ayuda: false, own }; GAME.salen.push(car); gCarTag(car, gTxt('tagSale'), 'sale');
  GAME.scripts.push(gSalida(car, own, !near)); return true;
}
function* gSalida(car, own, oculto) {
  const P = mudoP, R = GAME.R, S = car.gSale, door = new V2(car.pos.x - CDIR * .3, -44.7);
  own.busy = true; if (oculto) { own.place(door.x + (Math.random() < .5 ? -1 : 1) * MR(6, 10), -44.6, 0); own.state = 'idle'; own.setVisible(true); }
  else yield* walkTo(own, door.x, -EP + .6, 1.15);
  yield* walkTo(own, door.x, door.y, 1); own.faceTarget = new V2(car.pos.x, car.pos.z); S.estado = 'esperando'; say(own, gTxt('duenoLlega'), 2.6, 'npc');
  let tt = 0; while (!S.ayuda && tt < R.acciones.ayudarSalir.espera) tt += yield;
  if (S.ayuda) {
    S.estado = 'ayudando'; GAME.salidas++; own.faceTarget = P.pos.clone(); yield* wait(.4);
    if (gPaga()) { setG(own, 'give', 1.3); say(own, gTxt('duenoPaga'), 2.4, 'npc'); gPagar(own, gTip(R.propina.multSalida), 'lo ayudaste a salir'); }
    else { say(own, gTxt('duenoNoPaga'), 2.4, 'npc'); GAME.noPagaron++; }
    gRep(R.reputacion.ayudaSalida, 'ayudaste a salir'); yield* wait(1.4);
    setG(P, 'stop', 6); say(P, gTxt('frenar'), 2.6, 'gesture');
  } else { S.estado = 'solo'; GAME.abandonos++; say(own, gTxt('duenoSolo'), 2.6, 'npc'); gRep(R.reputacion.abandonaSalida, 'nadie lo ayudó a salir'); yield* wait(1.8); }
  own.faceTarget = null; own.busy = false; own.state = 'idle'; own.setVisible(false); HIDDEN.push(own); GAME.peds.delete(own);
  gCarTag(car, gTxt('tagSaliendo'), 'sale');
  tt = 0; while (!pullOutClear(car)) { tt += yield; if (tt > 30) break; }
  car.ignorePed = S.ayuda ? P : null; car.beginPullOut();
  while (car.mode === 'man') yield;
  if (S.ayuda) { setG(P, 'dale', 2.2); say(P, gTxt('dale'), 2.2, 'gesture'); }
  gCarUntag(car); delete car.gSale; car.gLimpio = false; const i = GAME.salen.indexOf(car); if (i >= 0) GAME.salen.splice(i, 1);
}
function* gLimpiar(car) {
  const P = mudoP, A = GAME.R.acciones.limpiar; GAME.lock = 1; car.gLimpio = true; P.goal.copy(P.pos);
  P.faceTarget = new V2(car.pos.x, car.pos.z); setG(P, 'wipe', A.duracionSeg); say(P, gTxt('limpiar'), 2.6, 'gesture');
  yield* wait(A.duracionSeg); P.faceTarget = null; GAME.lock = 0; gRep(GAME.R.reputacion.limpiar, 'parabrisas limpio');
}

// --- Movimiento del jugador: WASD / flechas / pad, relativo a la cámara (que sigue al personaje) ---
function gMover(dt) {
  if (viewMode === 'walk' || GAME.lock > 0) return;
  const K = walk.keys, f = (K.w || K.arrowup ? 1 : 0) - (K.s || K.arrowdown ? 1 : 0), st = (K.d || K.arrowright ? 1 : 0) - (K.a || K.arrowleft ? 1 : 0); if (!f && !st) return;
  const P = mudoP, Z = GAME.R.zona, dir = new V3().subVectors(controls.target, camera.position); dir.y = 0; dir.normalize();
  let mx = dir.x * f - dir.z * st, mz = dir.z * f + dir.x * st; const L = Math.hypot(mx, mz) || 1, sp = (K.shift ? 3.6 : 2.1) * dt; mx = mx / L * sp; mz = mz / L * sp;
  if (P.state !== 'idle') { P.state = 'idle'; P.goal.copy(P.pos); } P.faceTarget = null;
  const nx = clamp(P.goal.x + mx, Z.x0, Z.x1), nz = clamp(P.goal.y + mz, Z.z0, Z.z1);
  if (!walkBlocked(nx, P.goal.y)) P.goal.x = nx; if (!walkBlocked(P.goal.x, nz)) P.goal.y = nz;
}

// --- Bucle del rol (enganchado en loop() y simStep) ---
function gameUpdate(dt, t) {
  if (!GAME.on) return;
  for (let i = GAME.scripts.length - 1; i >= 0; i--) if (GAME.scripts[i].next(dt).done) GAME.scripts.splice(i, 1);
  for (const c of GAME.tagged) if (c.gTag) placeEl(c.gTag, c.pos.x, 2.4, c.pos.z, 150);
  if (GAME.playing) {
    const R = GAME.R; GAME.t += dt; GAME.left = Math.max(0, R.duracionSeg - GAME.t);
    gMover(dt);
    GAME.scanT -= dt; if (GAME.scanT <= 0) { GAME.scanT = 1; gBuscar(); }
    if (GAME.t > GAME.nextCar) { GAME.nextCar = GAME.t + (GAME.buscan.length < R.ritmo.maxBuscando && gLibres().length && gSpawnBuscador() ? gR(R.ritmo.llegadaCadaSeg) : 2); }
    if (GAME.t > GAME.nextLeave) GAME.nextLeave = GAME.t + (gLibres().length < 5 && gProgramarSalida() ? gR(R.ritmo.salidaCadaSeg) : 4);
    gLimpiarBuscan();
    if (GAME.left <= 0) gameEnd('tiempo'); else if (GAME.rep <= R.fracaso.reputacionMin) gameEnd('reputacion');
  }
  GAME.hudT -= dt; if (GAME.hudT <= 0) { GAME.hudT = .1; gHUD(); }
}
function gState() {
  const g = GAME.guide, c = GAME.playing ? gContexto() : null;
  return { on: GAME.on, playing: GAME.playing, rol: GAME.rol, t: +GAME.t.toFixed(1), left: +GAME.left.toFixed(1), propinas: GAME.propinas, rep: GAME.rep, autos: GAME.autos, justos: GAME.justos, salidas: GAME.salidas, abandonos: GAME.abandonos, perdidos: GAME.perdidos, noPagaron: GAME.noPagaron,
    buscando: GAME.buscan.map(c => ({ id: c.id, x: +c.pos.x.toFixed(1), guiado: c.gBusca.guiado })), saliendo: GAME.salen.map(c => ({ id: c.id, x: +c.pos.x.toFixed(1), z: +c.pos.z.toFixed(1), estado: c.gSale.estado })),
    guia: g ? { car: g.car.id, fase: g.car.mode, k: g.car.mode === 'man' ? +(g.car.man.t / g.car.man.dur).toFixed(2) : 0, cut: g.cut } : null,
    contexto: c && c.k, jugador: mudoP ? { x: +mudoP.pos.x.toFixed(1), z: +mudoP.pos.y.toFixed(1) } : null, libres: gLibres().length, feed: GAME.feed.map(f => f.msg), ended: GAME.ended };
}

// --- Arranque, fin y salida del rol ---
async function gameStart(rol = 'cuidacoches', o = {}) {
  if (GAME.on) gameStop();
  const R = await (await fetch(new URL(`data/roles/${rol}.json`, document.baseURI))).json();
  Object.assign(GAME, { on: true, playing: false, rol, R, t: 0, left: R.duracionSeg, propinas: R.recursos.propinas.inicial, rep: R.recursos.reputacion.inicial, autos: 0, justos: 0, salidas: 0, abandonos: 0, perdidos: 0, noPagaron: 0, scripts: [], buscan: [], salen: [], guide: null, lock: 0, ended: null, feed: [], nextCar: R.ritmo.primeraLlegadaSeg, nextLeave: R.ritmo.primeraSalidaSeg, scanT: 0, hudT: 0 });
  // el Mudo deja su rutina: ahora el cuerpo lo maneja el jugador
  MUDO.script = null; MUDO.idle = false; const P = mudoP; P.gesture = null; P.faceTarget = null; P.state = 'idle';
  for (const p of PEDS) if (p.busy && !p.special && p.visible && p.pos.y < -43.5) { p.busy = false; p.faceTarget = null; p.joinGraph(); }
  const Z = R.zona; if (P.pos.x < Z.x0 || P.pos.x > Z.x1 || P.pos.y < Z.z0 || P.pos.y > Z.z1) P.place(R.inicio[0], R.inicio[1], Math.PI); else P.place(P.pos.x, P.pos.y);
  const tg = TAGS.find(x => x.p === P); if (tg) { GAME.tagHTML = tg.el.innerHTML; tg.el.innerHTML = `<i style="background:#ffd36b"></i>${R.etiqueta}<small>${R.nombre}</small>`; }
  document.body.classList.add('rol'); gUI();
  if (viewMode !== 'orbit') setMode('orbit', true);
  if (follow !== 'mudo') setFollow('mudo'); if (camAnim) camAnim.p1.set(P.pos.x, 1.4, P.pos.y).add(new V3(...R.camara));
  const b = $('gPlay'); if (b) b.textContent = 'Salir';
  if (o.intro === false) gamePlay(); else gCard('intro');
  return gState();
}
function gamePlay() { if (!GAME.on) return; GAME.playing = true; GAME.ended = null; gCard(null); toast('¡A trabajar! ' + GAME.R.objetivos[0].texto); }
function gameEnd(why) {
  const R = GAME.R, ok = why === 'tiempo' && R.objetivos.every(o => (o.tipo === 'propinas' ? GAME.propinas : GAME.rep) >= o.meta);
  GAME.playing = false; GAME.lock = 0; GAME.ended = { why, exito: ok, estrellas: ok ? R.estrellas.filter(v => GAME.propinas >= v).length : 0, propinas: GAME.propinas, rep: GAME.rep, autos: GAME.autos, justos: GAME.justos, salidas: GAME.salidas, abandonos: GAME.abandonos, perdidos: GAME.perdidos };
  gCard('fin');
}
function gameStop() {
  if (!GAME.on) return;
  for (const c of [...GAME.salen]) { const o = c.gSale.own; if (GAME.peds.has(o)) { o.busy = false; o.faceTarget = null; o.state = 'idle'; o.setVisible(false); HIDDEN.push(o); GAME.peds.delete(o); } delete c.gSale; }
  for (const p of GAME.peds) { p.busy = false; p.faceTarget = null; p.joinGraph(); } GAME.peds.clear();
  for (const c of [...GAME.tagged]) gCarUntag(c); for (const c of GAME.buscan) delete c.gBusca;
  Object.assign(GAME, { on: false, playing: false, scripts: [], buscan: [], salen: [], guide: null, lock: 0 });
  const P = mudoP; P.gesture = null; P.faceTarget = null; MUDO.next = clock.elapsedTime + 2;
  const tg = TAGS.find(x => x.p === P); if (tg && GAME.tagHTML) tg.el.innerHTML = GAME.tagHTML;
  document.body.classList.remove('rol'); if (GAME.ui) { GAME.ui.remove(); GAME.ui = null; }
  if (follow === 'mudo') { follow = null; markFollow(); }
  const b = $('gPlay'); if (b) b.textContent = 'Jugar';
}

// --- Interfaz (se crea por JS para no tocar index.html; estilos en G_CSS) ---
const G_CSS = `
#gHud{position:fixed;inset:0;pointer-events:none;z-index:8;font-family:Inter,system-ui,sans-serif}
#gHud .gbar{position:absolute;top:66px;left:50%;transform:translateX(-50%);display:flex;gap:6px;padding:7px;border-radius:16px;background:var(--glass);border:1px solid var(--line);backdrop-filter:blur(14px);box-shadow:0 12px 40px #0006}
#gHud .gk{min-width:74px;padding:5px 10px;border-radius:11px;background:#ffffff0a;display:flex;flex-direction:column;gap:2px}
#gHud .gk small{font-size:9.5px;letter-spacing:.08em;text-transform:uppercase;color:var(--muted);font-weight:800}
#gHud .gk b{font-size:17px;font-weight:800;font-variant-numeric:tabular-nums}
#gHud .gk.plata b{color:var(--accent)}
#gHud .gk.rep{min-width:120px}
#gHud .gmeter{height:6px;border-radius:9px;background:#ffffff1c;overflow:hidden;margin:4px 0 1px}
#gHud .gmeter i{display:block;height:100%;width:50%;border-radius:9px;background:linear-gradient(90deg,#e8664a,#e7c37b 45%,#7fd39a);transition:width .25s}
#gHud .gobj{position:absolute;top:128px;left:50%;transform:translateX(-50%);font-size:11.5px;color:#e9e2cf;background:#0009;padding:4px 10px;border-radius:9px;white-space:nowrap}
#gHud .gfeed{position:absolute;top:158px;left:50%;transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;gap:4px}
#gHud .gfeed div{font-size:12px;font-weight:700;padding:5px 11px;border-radius:10px;background:#101a1ccc;border:1px solid #ffffff1a;white-space:nowrap}
#gHud .gfeed .plata{color:#ffe08a;border-color:#e7c37b66}#gHud .gfeed .bien{color:#9be3b0}#gHud .gfeed .mal{color:#ff9f8a}
#gHud .gctx{position:absolute;left:50%;bottom:22px;transform:translateX(-50%);display:flex;gap:9px;align-items:center;padding:9px 14px;border-radius:13px;background:var(--glass);border:1px solid var(--line);backdrop-filter:blur(14px);font-size:12.5px;font-weight:700;white-space:nowrap}
#gHud .gctx.on{border-color:#e7c37b;box-shadow:0 0 0 1px #e7c37b55,0 10px 30px #0006}
#gHud .gtiming{position:absolute;left:50%;bottom:78px;transform:translateX(-50%);width:min(360px,86vw);padding:10px 12px;border-radius:13px;background:#101a1ce6;border:1px solid #e7c37b66;display:none;font-size:11.5px;font-weight:700;text-align:center}
#gHud .gtiming.on{display:block}
#gHud .gtrack{position:relative;height:12px;margin-top:8px;border-radius:9px;background:#ffffff1a;overflow:hidden}
#gHud .gtrack .gwin{position:absolute;top:0;bottom:0;background:#7fd39a88}
#gHud .gtrack .gcur{position:absolute;top:-2px;bottom:-2px;width:4px;margin-left:-2px;background:#fff;border-radius:2px}
#gHud .gact{pointer-events:auto;position:absolute;right:16px;bottom:40px;width:76px;height:76px;border-radius:50%;border:2px solid #e7c37b;background:#e7c37bdd;color:#1a170f;font-weight:900;font-size:12px;line-height:1.1;padding:6px;box-shadow:0 10px 30px #0008;touch-action:manipulation}
#gHud .gact:disabled{opacity:.45}
#gHud .gsalir{pointer-events:auto;position:absolute;left:16px;bottom:16px;height:32px;padding:0 12px;border-radius:10px;border:1px solid var(--line);background:var(--glass);font-size:11px;font-weight:800}
#gHud .gcard{pointer-events:auto;position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:min(460px,92vw);max-height:80vh;overflow:auto;padding:22px 22px 18px;border-radius:20px;background:rgba(13,20,22,.94);border:1px solid var(--line);box-shadow:0 24px 70px #000b;display:none}
#gHud .gcard.on{display:block}
#gHud .gcard h2{font-family:Fraunces,Georgia,serif;font-size:28px;margin:0 0 8px;line-height:1.05}
#gHud .gcard h2 em{font-style:normal;color:var(--accent)}
#gHud .gcard p{font-size:13px;line-height:1.5;color:#dfe5e0;margin:0 0 10px}
#gHud .gcard ol{margin:0 0 12px;padding-left:20px;font-size:12.5px;line-height:1.5;color:#dfe5e0}
#gHud .gcard .gsmall{font-size:11.5px;color:var(--muted)}
#gHud .gcard .gstars{font-size:30px;letter-spacing:6px;color:var(--accent);margin:2px 0 8px}
#gHud .gcard table{width:100%;border-collapse:collapse;font-size:12.5px;margin:4px 0 14px}
#gHud .gcard td{padding:5px 0;border-bottom:1px solid #ffffff12}#gHud .gcard td+td{text-align:right;font-weight:800}
#gHud .gcard .gbtns{display:flex;gap:8px}
#gHud .gcard button{flex:1;height:40px;border-radius:11px;border:1px solid #ffffff2a;background:#ffffff10;font-weight:800;font-size:12.5px}
#gHud .gcard button.pri{background:var(--accent);color:#1a170f;border-color:var(--accent)}
.gtag{position:absolute;left:0;top:0;transform:translate(-50%,-100%);white-space:nowrap;font-size:10.5px;font-weight:900;letter-spacing:.08em;padding:4px 8px;border-radius:7px;background:#1a170fdd;color:#ffe08a;border:1px solid #e7c37b;will-change:transform}
.gtag[data-k=guiado]{color:#9be3b0;border-color:#7fd39a}.gtag[data-k=sale]{color:#ffb38a;border-color:#ff8a3d}
body.rol .hint{display:none}
@media (pointer:coarse),(max-width:900px){body.rol .pad{display:grid}#gHud .gact{right:186px;bottom:44px}#gHud .gctx{bottom:136px;font-size:11.5px}#gHud .gtiming{bottom:186px}#gHud .gbar{top:58px}#gHud .gk{min-width:58px;padding:4px 7px}#gHud .gk.rep{min-width:90px}#gHud .gk b{font-size:14px}#gHud .gobj{top:112px}#gHud .gfeed{top:140px}}
`;
function gUI() {
  if (GAME.ui) return;
  const d = document.createElement('div'); d.id = 'gHud';
  d.innerHTML = `<div class="gbar"><div class="gk"><small>Tiempo</small><b id="gTime">3:00</b></div><div class="gk plata"><small>Propinas</small><b id="gPlata">$0</b></div><div class="gk rep"><small>Reputación</small><div class="gmeter"><i id="gRepBar"></i></div></div><div class="gk"><small>Autos</small><b id="gAutos">0</b></div></div>
  <div class="gobj" id="gObj"></div><div class="gfeed" id="gFeed"></div>
  <div class="gtiming" id="gTiming"><span>Cortá cuando entre en la franja verde</span><div class="gtrack"><i class="gwin" id="gWin"></i><i class="gcur" id="gCur"></i></div></div>
  <div class="gctx" id="gCtx"><span class="key">E</span><span id="gCtxTxt"></span></div>
  <button class="gact" id="gAct">Acción</button><button class="gsalir" id="gSalir">Salir del rol</button>
  <div class="gcard" id="gCard"></div>`;
  document.body.appendChild(d); GAME.ui = d;
  $('gAct').addEventListener('pointerdown', e => { e.preventDefault(); gAccion(); });
  $('gSalir').onclick = () => gameStop();
}
function gHUD() {
  if (!GAME.ui) return; const R = GAME.R, s = Math.ceil(GAME.left);
  $('gTime').textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; $('gTime').style.color = s <= 20 && GAME.playing ? '#ff9f8a' : '';
  $('gPlata').textContent = gPlata(GAME.propinas); $('gRepBar').style.width = GAME.rep + '%'; $('gAutos').textContent = GAME.autos;
  const meta = R.objetivos.find(o => o.tipo === 'propinas'); $('gObj').textContent = `${R.objetivos.map(o => o.texto).join(' · ')}  (${Math.min(100, Math.round(GAME.propinas / meta.meta * 100))}%)`;
  $('gFeed').innerHTML = GAME.feed.filter(f => GAME.t - f.t < 6).map(f => `<div class="${f.kind}">${f.msg}</div>`).join('');
  const c = GAME.playing ? gContexto() : null; $('gCtxTxt').textContent = c ? c.txt : (GAME.lock ? 'Limpiando…' : ''); $('gCtx').classList.toggle('on', !!c && c.k !== 'nada'); $('gCtx').style.visibility = GAME.playing ? '' : 'hidden';
  const act = $('gAct'); act.textContent = !c ? '…' : { cortar: '¡Cortá!', salir: 'Frenar tránsito', sena: 'Señas', limpiar: 'Limpiar', nada: 'Mirar' }[c.k]; act.disabled = !c; act.style.visibility = GAME.playing ? '' : 'hidden';
  const g = GAME.guide, tm = $('gTiming'), on = !!g && g.car.mode === 'man' && g.cut === null; tm.classList.toggle('on', on);
  if (on) { const [a, b] = R.acciones.cortar.ventana; $('gWin').style.left = a * 100 + '%'; $('gWin').style.width = (b - a) * 100 + '%'; $('gCur').style.left = (g.car.man.t / g.car.man.dur * 100).toFixed(1) + '%'; }
}
function gCard(kind) {
  const el = GAME.ui && $('gCard'); if (!el) return; if (!kind) { el.classList.remove('on'); return; }
  const R = GAME.R, T = R.textos;
  if (kind === 'intro') {
    el.innerHTML = `<h2>Cuidacoches de <em>Constitución</em></h2><p>${T.intro}</p><ol>${T.pasos.map(p => `<li>${p}</li>`).join('')}</ol><p class="gsmall">${R.objetivos.map(o => o.texto).join(' · ')}</p><p class="gsmall">${T.controles}</p><div class="gbtns"><button class="pri" id="gGo">Empezar</button><button id="gNo">Ahora no</button></div>`;
    $('gGo').onclick = () => gamePlay(); $('gNo').onclick = () => gameStop();
  } else {
    const E = GAME.ended, tit = E.why === 'reputacion' ? R.fracaso.texto : E.exito ? T.fin_exito : T.fin_corto;
    el.innerHTML = `<h2>${E.why === 'reputacion' ? 'Se terminó <em>antes</em>' : T.fin_tiempo}</h2><div class="gstars">${'★'.repeat(E.estrellas)}${'☆'.repeat(3 - E.estrellas)}</div><p>${tit}</p>
    <table><tr><td>Propinas</td><td>${gPlata(E.propinas)}</td></tr><tr><td>Reputación</td><td>${E.rep} / 100</td></tr><tr><td>Autos acomodados</td><td>${E.autos} (${E.justos} perfectos)</td></tr><tr><td>Vecinos que ayudaste a salir</td><td>${E.salidas}</td></tr><tr><td>Salidas sin ayuda · autos que se te pasaron</td><td>${E.abandonos} · ${E.perdidos}</td></tr></table>
    <div class="gbtns"><button class="pri" id="gAgain">Otro turno</button><button id="gExit">Salir del rol</button></div>`;
    $('gAgain').onclick = () => gameStart(GAME.rol, { intro: false }); $('gExit').onclick = () => gameStop();
  }
  el.classList.add('on');
}
function gameInit() {
  const st = document.createElement('style'); st.textContent = G_CSS; document.head.appendChild(st);
  const grp = $('stMudo') && $('stMudo').closest('.grp');
  if (grp) {
    const c = document.createElement('div'); c.className = 'char';
    c.innerHTML = '<div class="av" style="background:linear-gradient(140deg,#ffe08a,#e7a53b)">J</div><div><b>Jugar: cuidacoches</b><span class="role">Tres minutos en la cuadra del Mudo</span><span class="st">Hacé señas, acomodá autos, ganate la propina</span></div><button id="gPlay">Jugar</button>';
    grp.appendChild(c); $('gPlay').onclick = () => { if (GAME.on) gameStop(); else gameStart('cuidacoches').catch(e => { console.warn(e); toast('No se pudo cargar el rol'); }); if (innerWidth < 700) $('panel').classList.add('hide'); };
  }
  addEventListener('keydown', e => { if (!GAME.on || e.repeat) return; const k = e.key.toLowerCase(); if (GAME.playing && (k === 'e' || k === ' ')) gAccion(); else if (!GAME.playing && k === 'enter') { const b = $('gGo') || $('gAgain'); if (b) b.click(); } });
  const rol = new URLSearchParams(location.search).get('rol'); if (rol) gameStart(rol).catch(e => { console.warn(e); toast(`No encontré el rol "${rol}"`); });
}
/** API de prueba (window.__plaza.game): permite jugar el loop sin teclado ni mouse. */
const GAME_API = {
  get state() { return gState(); },
  start: (rol = 'cuidacoches', o = { intro: false }) => gameStart(rol, o), play: gamePlay, stop: gameStop, end: () => gameEnd('tiempo'),
  accion: () => gAccion(), contexto: () => { const c = gContexto(); return c && c.k; },
  ir(x, z) { mudoP.place(x, z); mudoP.state = 'idle'; return gState().jugador; },
  forzarBuscador() { const c = gSpawnBuscador(); return c ? c.id : null; },
  forzarSalida() { return gProgramarSalida(); },
  /** Pone al jugador al lado del primer lugar libre que tiene por delante un auto que busca lugar (trae uno si no hay) y le hace señas.
      Si el auto todavía está lejos devuelve { ok: false, esperar: true }: avanzar simStep y volver a llamar. */
  simularSena() {
    if (!GAME.playing) return { ok: false, motivo: 'el rol no está corriendo' };
    let c = GAME.buscan.find(c => !c.gBusca.guiado && c.mode === 'drive'); if (!c) c = gSpawnBuscador(); if (!c) return { ok: false, esperar: true, motivo: 'no entró ningún auto todavía' };
    const A = GAME.R.acciones.sena, sp = gLibres().filter(s => (s.x - c.pos.x) * CDIR > A.margenFrenado + 2).sort((a, b) => (a.x - c.pos.x) * CDIR - (b.x - c.pos.x) * CDIR)[0];
    if (!sp) return { ok: false, motivo: 'no hay lugar libre por delante del auto' };
    if ((sp.x - c.pos.x) * CDIR > A.distAuto[1]) return { ok: false, esperar: true, motivo: 'el auto todavía está lejos', car: c.id, x: +c.pos.x.toFixed(1) };
    this.ir(sp.x - CDIR * 1.5, -48.2); const r = gAccion(); return { ok: r === 'sena', accion: r, car: c.id, spot: sp.x };
  }
};
