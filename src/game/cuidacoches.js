// ==== JUEGO: roles y cuidacoches ====
/* Capa jugable (gap G011, decisiones D007; diseño en docs/GAME.md). Es la parte src/game/cuidacoches.js del bloque concatenado (D003):
   afuera de este archivo solo hay enganches cortos marcados con "// JUEGO:" (bucle, cámara, minimapa y la rutina del Mudo).
   - El rol es una ficha de datos: data/roles/<rol>.json (personaje, tramos, objetivos, acciones, propinas, ritmo, textos). Se baja recién al jugar.
   - El jugador es un cuidacoches propio (GAME.P: un Ped hecho con makeHuman, como cualquier vecino) que trabaja su tramo de Constitución.
     El Mudo sigue con su rutina de NPC en el tramo de al lado (personajes.js, mudoEsSuyo) y se puede interactuar con él.
   - Las corrutinas del juego son function* como las del Mudo y usan las mismas piezas: wait, walkTo, setG, say, coin.
   - Los autos son los de siempre (clase Car): para que estacionen se les asigna car.park = { spot, sStop }, igual que hace el Mudo,
     y para que salgan se usa car.beginPullOut() + pullOutClear().
   - Sin ?rol=… en la URL ni el botón "Jugar" del panel, nada de esto corre: GAME.on queda en false. */
const GAME = { P: null, trapo: null, tagJ: null, llegan: [], auto: null, on: false, playing: false, rol: null, R: null, t: 0, left: 0, propinas: 0, rep: 50, autos: 0, justos: 0, salidas: 0, abandonos: 0, perdidos: 0, noPagaron: 0, mudo: null, scripts: [], buscan: [], salen: [], tagged: new Set(), peds: new Set(), guide: null, lock: 0, ended: null, feed: [], nextCar: 0, nextLeave: 0, hudT: 0, ui: null };
const gR = a => Array.isArray(a) ? MR(a[0], a[1]) : a;
const gTxt = k => { const v = GAME.R.textos[k]; return Array.isArray(v) ? mpick(v) : v; };
const gPlata = n => '$' + Math.round(n).toLocaleString('es-AR');
const gEnTramo = x => x >= GAME.R.tramo.x0 && x <= GAME.R.tramo.x1;
const gLibres = () => SPOTS.filter(s => !s.car && !s.reserved && gEnTramo(s.x));
const gDist = (c, P) => Math.hypot(c.pos.x - P.pos.x, c.pos.z - P.pos.y);
/** ¿El punto (x, z) cae dentro del rectángulo del auto (más un margen)? Sirve para no atravesar autos y para frenar la maniobra (G023). */
function gHuella(c, x, z, m = 0) { const rx = x - c.pos.x, rz = z - c.pos.z, d = c.rig.d; return Math.abs(rx * c.hx + rz * c.hz) < d.L / 2 + m && Math.abs(rx * c.hz - rz * c.hx) < d.W / 2 + m; }
function gEnAuto(x, z, m = 0) { for (const c of CARS) if (c.active && Math.abs(c.pos.x - x) < 4 && Math.abs(c.pos.z - z) < 4 && gHuella(c, x, z, m)) return true; return false; }
/** G026: el jugador habla solo si no hay otro globo abierto al lado (el gesto se hace igual); así no tapa al que le está hablando. */
function gDecir(p, txt, dur, kind) { if (BUBBLES.some(b => b.p !== p && b.until > clock.elapsedTime && b.p.visible && b.p.pos.distanceTo(p.pos) < 2.6)) return; say(p, txt, dur, kind); }
function gLog(msg, kind = '') { GAME.feed.unshift({ msg, kind, t: GAME.t }); GAME.feed.length = Math.min(GAME.feed.length, 4); GAME.hudT = 0; }
function gRep(d, why) { if (!d) return; GAME.rep = clamp(GAME.rep + d, GAME.R.recursos.reputacion.min, GAME.R.recursos.reputacion.max); gLog(`Reputación ${d > 0 ? '+' : ''}${d} · ${why}`, d > 0 ? 'bien' : 'mal'); }
// --- Propinas, en pesos (D007.2). D007.3: dependen de cómo jugás (corte, anticipación, rapidez, reputación), casi nada de la suerte ---
const gInterp = (v, [a, b], [fa, fb]) => fa + (fb - fa) * clamp((v - a) / (b - a), 0, 1);
const gFactorRep = () => gInterp(GAME.rep, [0, 100], GAME.R.propina.porReputacion);
/** Monto en pesos: base × calidad/rapidez (mult) × reputación, con una variación chica, redondeado a $50. */
function gTip(mult) { const P = GAME.R.propina; return Math.max(50, Math.round(P.base * mult * gFactorRep() * (1 + MR(-P.variacion, P.variacion)) / 50) * 50); }
/** ¿Paga? Si el trabajo estuvo bien, sí (salvo un "no tengo cambio" de vez en cuando). Cortar temprano solo se perdona con buena reputación. */
function gPaga(cal = 'normal') { const P = GAME.R.propina; if (cal === 'lejos' || (cal === 'temprano' && GAME.rep < P.repMinTemprano)) return false; return Math.random() >= P.probNoPaga; }
function gPagar(from, monto, why) { coin(from, GAME.P, () => { if (!GAME.playing) return; GAME.propinas += monto; gLog(`+${gPlata(monto)} · ${why}`, 'plata'); }); }

// --- El personaje del jugador: un cuidacoches propio (D007), con su franela ---
function gPersonaje() {
  const C = GAME.R.personaje;
  if (!GAME.P) {
    GAME.P = new Ped(newPerson(C.aspecto), { special: 'jugador', speed: C.velocidad || 1.2 }); GAME.P.idleGesture = null;
    GAME.trapo = new THREE.Mesh(new THREE.PlaneGeometry(.3, .4, 3, 4).translate(0, -.2, 0), std({ color: C.trapo, roughness: .95, side: THREE.DoubleSide })); GAME.trapo.castShadow = true; scene.add(GAME.trapo);
    tag(GAME.P, C.etiqueta, C.sub, C.color); GAME.tagJ = TAGS[TAGS.length - 1];
  }
  const P = GAME.P; P.setVisible(true); GAME.trapo.visible = true; if (!TAGS.includes(GAME.tagJ)) TAGS.push(GAME.tagJ);
  P.gesture = null; P.faceTarget = null; P.state = 'idle'; P.busy = true; P.place(GAME.R.inicio[0], GAME.R.inicio[1], Math.PI);
  return P;
}
function gSacarPersonaje() {
  const P = GAME.P; if (!P) return; P.setVisible(false); P.gesture = null; P.faceTarget = null; GAME.trapo.visible = false;
  const i = TAGS.indexOf(GAME.tagJ); if (i >= 0) TAGS.splice(i, 1); GAME.tagJ.el.style.display = 'none';
  if (P.bubble) { P.bubble.until = 0; }
}
function gTrapo(t) { const P = GAME.P; if (!P || !GAME.trapo.visible) return; P.rig.handR.getWorldPosition(GAME.trapo.position); GAME.trapo.rotation.set(Math.sin(t * 2.6) * .22 - P.walkAmt * .4, P.yaw, Math.sin(t * 1.9) * .18); }

// --- Carteles flotantes sobre los autos (BUSCA LUGAR, SE VA…) ---
function gCarTag(car, txt, k) { if (!car.gTag) { const el = document.createElement('div'); el.className = 'gtag'; labelsEl.appendChild(el); car.gTag = el; GAME.tagged.add(car); } car.gTag.textContent = txt; car.gTag.dataset.k = k; }
function gCarUntag(car) { if (car.gTag) { car.gTag.remove(); car.gTag = null; } GAME.tagged.delete(car); }

// --- Autos que buscan lugar: entran por Constitución (sentido real, hacia −x), pasan primero por el tramo del Mudo y después por el tuyo ---
function gPasaPorLaCuadra(path, s, x) { const q = path.at(s + (GAME.R.tramo.x0 - x) * CDIR); return Math.abs(q.z - CLANE) < .3; }
function gMarcar(c) { c.decided = true; c.gBusca = { t0: GAME.t, guiado: false, visto: false, cedido: false }; GAME.buscan.push(c); gCarTag(c, gTxt('tagBusca'), 'busca'); }
/** Trae un auto que viene buscando lugar. Devuelve el auto o null si la entrada está ocupada. */
function gSpawnBuscador() {
  const L = LANES[0], P = buildRoute(0, -L.dir * EXT), xIni = GAME.R.ritmo.entraEnX; let s = 0;
  for (; s < P.len; s += 2) { const q = P.at(s); if ((q.x - xIni) * CDIR >= 0 && Math.abs(q.z - CLANE) < .3) break; }
  if (s >= P.len || !gPasaPorLaCuadra(P, s, xIni)) return null;
  const q = P.at(s); if (CARS.some(c => c.active && c.pos.distanceTo(q) < 16)) return null;
  const car = CARS.find(c => !c.active && c.kind !== 'van' && !c.gTag) || new Car(mpick(['sedan', 'hatch', 'suv']));
  car.v0 = 9; car.start(P, s, 5); gMarcar(car); GAME.llegaron++; return car;
}
function gLimpiarBuscan() {
  for (let i = GAME.buscan.length - 1; i >= 0; i--) {
    const c = GAME.buscan[i]; if (c.gBusca && c.gBusca.guiado) { GAME.buscan.splice(i, 1); continue; }
    const paso = (c.pos.x - GAME.R.tramo.x0) * CDIR > 0;
    if (!c.active || c.mode !== 'drive' || paso) { if (c.active && paso) { if (gLibres().length) { GAME.perdidos++; gLog(gTxt('perdido'), 'mal'); } else { GAME.sinLugar++; gLog(gTxt('sinLugarPaso')); } } /* D007.3: si no había lugar en tu tramo, no es culpa tuya */ gCarUntag(c); delete c.gBusca; GAME.buscan.splice(i, 1); }
  }
}

// --- El Mudo (NPC) y los autos que buscan lugar: compite hasta que lo saludás; después te los deja y te manda algunos ---
const mudoLibre = () => !MUDO.script || MUDO.idle;
function gMudoMira() {
  const M = GAME.R.mudo, G = GAME.mudo;
  for (const c of GAME.buscan) {
    const b = c.gBusca; if (b.visto || b.guiado || c.mode !== 'drive' || (c.pos.x - (M.tramo.x1 + M.detectaAntes)) * CDIR < 0) continue;
    b.visto = true; G.turno++;
    if (!G.amigo) {
      // Todavía no se conocen: el Mudo trabaja su cuadra como siempre y se queda con uno de cada dos si tiene lugar y está libre.
      if (G.turno % 2 || !mudoLibre()) continue;
      const sp = SPOTS.filter(s => !s.car && !s.reserved && mudoEsSuyo(s.x) && (s.x - c.pos.x) * CDIR > 18).sort((a, b) => (a.x - b.x) * CDIR)[0]; if (!sp) continue;
      const sStop = c.s + ((sp.x - CDIR * 4.2) - c.pos.x) * CDIR; if (Math.abs(c.path.at(sStop).z - CLANE) > .3) continue;
      c.park = { spot: sp, sStop }; c.ignorePed = mudoP; sp.reserved = true; gCarUntag(c); delete c.gBusca; GAME.buscan.splice(GAME.buscan.indexOf(c), 1);
      mudoP.gesture = null; mudoP.faceTarget = null; MUDO.script = mudoArrival(c, sp); MUDO.idle = false; G.seLlevo++; gLog(gTxt('mudoSeLoLleva'));
      return;
    }
    // Ya se saludaron: el Mudo te lo deja pasar y, uno de cada dos, te lo manda él (cartel propio; el conductor llega recomendado).
    if (G.turno % 2 === 0) {
      b.cedido = true; G.cedidos++; gCarTag(c, gTxt('tagCedido'), 'cedido'); gLog(gTxt('mudoTeLoManda'), 'bien');
      if (mudoLibre()) { mudoP.faceTarget = new V2(mudoP.pos.x + CDIR * 20, -48); setG(mudoP, 'wave2', 2.4); say(mudoP, gTxt('mudoSenala'), 2.6, 'gesture'); }
    }
  }
}
function* gMudoSaludo(libre) {
  // Si está libre lo corre mudoUpdate como cualquier corrutina del Mudo (MUDO.script): se frena, te mira y contesta con señas.
  // Si está trabajando lo corre el juego y él solo contesta con la cabeza, sin dejar el auto que está atendiendo.
  const P = GAME.P, M = mudoP; if (libre) setStatus('mudo', 'Saluda al cuidacoches nuevo de la cuadra');
  if (libre) { M.state = 'idle'; M.goal.copy(M.pos); M.faceTarget = P.pos.clone(); } yield* wait(2.3);
  const primera = !GAME.mudo.amigo; if (libre) setG(M, primera ? 'thumb' : 'chest', 2); say(M, gTxt(!libre ? 'mudoSaludoOcupado' : primera ? 'mudoSaludo1' : 'mudoSaludo2'), 3, 'gesture');
  if (primera) { GAME.mudo.amigo = true; gRep(GAME.R.mudo.repSaludo, gTxt('repSaludo')); }
  yield* wait(3); if (libre) M.faceTarget = null;
}

// --- Acción contextual (E / Espacio / botón redondo) ---
function gSenaCand() {
  const P = GAME.P, A = GAME.R.acciones.sena; if (P.pos.y < A.zMin || P.pos.y > A.zMax) return null;
  const free = gLibres().filter(s => Math.abs(s.x - P.pos.x) < A.radioLugar).sort((a, b) => Math.abs(a.x - P.pos.x) - Math.abs(b.x - P.pos.x));
  for (const c of GAME.buscan) {
    if (c.gBusca.guiado || c.mode !== 'drive' || c.park) continue; const ah = (P.pos.x - c.pos.x) * CDIR; if (ah < A.distAuto[0] || ah > A.distAuto[1]) continue;
    for (const sp of free) { if ((sp.x - c.pos.x) * CDIR < A.margenFrenado) continue; const sStop = c.s + ((sp.x - CDIR * 4.2) - c.pos.x) * CDIR; if (Math.abs(c.path.at(sStop).z - CLANE) > .3) continue; return { car: c, spot: sp, sStop }; }
  }
  return null;
}
function gContexto() {
  if (!GAME.playing || GAME.lock > 0) return null;
  const P = GAME.P, A = GAME.R.acciones, g = GAME.guide;
  if (g && g.car.mode === 'man' && g.cut === null) return { k: 'cortar', txt: A.cortar.texto };
  for (const c of GAME.salen) if (c.gSale.estado === 'esperando' && !c.gSale.ayuda && gDist(c, P) < A.ayudarSalir.radio) return { k: 'salir', car: c, txt: A.ayudarSalir.texto };
  const s = gSenaCand(); if (s) return { k: 'sena', ...s, txt: A.sena.texto };
  if (P.pos.distanceTo(mudoP.pos) < GAME.R.mudo.radioSaludo) {
    if (GAME.t - GAME.mudo.saludoT > GAME.R.mudo.esperaSaludo) return { k: 'saludar', txt: GAME.mudo.amigo ? A.saludar.textoOtraVez : A.saludar.texto };
  }
  for (const sp of SPOTS) { const c = sp.car; if (c && c.mode === 'parked' && gEnTramo(sp.x) && !c.gLimpio && !c.gSale && gDist(c, P) < A.limpiar.radio) return { k: 'limpiar', car: c, txt: A.limpiar.texto }; }
  if (GAME.buscan.some(c => !c.gBusca.guiado)) return { k: 'nada', txt: A.sinLugar.texto };
  return { k: 'nada', txt: A.nada.texto };
}
function gAccion() {
  const c = gContexto(); if (!c) return 'nada'; const P = GAME.P;
  if (c.k === 'cortar') {
    const g = GAME.guide, k = g.car.man.t / g.car.man.dur, ok = k >= GAME.R.acciones.cortar.ventana[0]; g.cut = k;
    setG(P, 'stop', 1.6); gDecir(P, gTxt('cortar'), 2, 'jug'); gLog(gTxt(ok ? 'cortarJusto' : 'cortarTemprano'), ok ? 'bien' : 'mal');
  } else if (c.k === 'salir') { c.car.gSale.ayuda = true; P.faceTarget = new V2(c.car.pos.x, c.car.pos.z); }
  else if (c.k === 'sena') {
    const { car, spot, sStop } = c; car.park = { spot, sStop }; spot.reserved = true; car.gBusca.guiado = true;
    car.gBusca.anticipo = (spot.x - car.pos.x) * CDIR; // metros que le faltaban al auto: cuanto antes lo leés, mejor estaciona y más deja
    // G023: el cuidacoches se corre a la cabecera del lugar (adelante, fuera del recorrido de la maniobra) mientras hace señas
    const A = GAME.R.acciones.sena; P.goto(new V2(spot.x + CDIR * A.cabecera[0], A.cabecera[1]), () => { P.faceTarget = new V2(car.pos.x, car.pos.z); }, 1.8);
    gCarTag(car, gTxt('tagGuiado'), 'guiado'); setG(P, 'wave2', 3.5); gDecir(P, gTxt('sena'), 3, 'jug');
    GAME.scripts.push(gLlegada(car, spot));
  } else if (c.k === 'saludar') {
    GAME.mudo.saludoT = GAME.t; P.faceTarget = mudoP.pos.clone(); setG(P, 'wave2', 1.6); gDecir(P, gTxt(GAME.mudo.amigo ? 'saludo2' : 'saludo1'), 2.2, 'jug');
    if (mudoLibre()) { mudoP.gesture = null; MUDO.script = gMudoSaludo(true); MUDO.idle = false; } else GAME.scripts.push(gMudoSaludo(false)); // ocupado: contesta sin dejar lo que está haciendo
  } else if (c.k === 'limpiar') GAME.scripts.push(gLimpiar(c.car));
  else { setG(P, 'wave2', 1.2); gDecir(P, gTxt('senaVacia'), 2, 'jug'); }
  return c.k;
}

// --- Corrutinas del rol (mismo estilo que mudoArrival / mudoDeparture, pero el que camina es el jugador) ---
function* gLlegada(car, spot) { const e = { car, spot }; GAME.llegan.push(e); try { yield* gLlegada0(car, spot); } finally { const i = GAME.llegan.indexOf(e); if (i >= 0) GAME.llegan.splice(i, 1); } }
function* gLlegada0(car, spot) {
  const P = GAME.P, R = GAME.R, cedido = car.gBusca.cedido, fAnt = gInterp(car.gBusca.anticipo, R.propina.anticipacion.metros, R.propina.anticipacion.mult); let tt = 0;
  while (car.active && car.mode === 'drive' && car.park) { tt += yield; if (tt > 45) break; }
  if (!car.active || car.mode === 'drive') { spot.reserved = false; car.park = null; gCarUntag(car); delete car.gBusca; return; }
  gCarTag(car, gTxt('tagManiobra'), 'guiado'); GAME.guide = { car, spot, cut: null };
  // G023: si el jugador se mete en la huella del auto, el auto frena (la maniobra se pausa) hasta que salga
  let aviso = false; while (car.mode === 'man') { const dt = yield; if (car.mode === 'man' && gHuella(car, P.pos.x, P.pos.y, .35)) { car.man.t = Math.max(0, car.man.t - dt); if (!aviso) { aviso = true; gLog(gTxt('enLaHuella'), 'mal'); } } }
  const g = GAME.guide; GAME.guide = null; gCarUntag(car); delete car.gBusca; P.faceTarget = null; car.gDesde = GAME.t;
  const cerca = P.pos.distanceTo(new V2(spot.x, spot.z)) < R.acciones.cortar.radio;
  const cal = !cerca ? 'lejos' : g.cut === null ? 'normal' : g.cut >= R.acciones.cortar.ventana[0] ? 'justo' : 'temprano';
  GAME.autos++; if (cal === 'justo') GAME.justos++; gRep(R.reputacion[cal], gTxt('cal_' + cal));
  const mult = R.propina.multCalidad[cal] * fAnt * (cedido ? R.mudo.propinaCedido : 1), paga = mult > 0 && (cedido || gPaga(cal));
  yield* wait(.8);
  const drv = HIDDEN.pop();
  if (!drv) { if (paga) gPagar(new V3(car.pos.x, 1.2, car.pos.z), gTip(mult), 'propina'); return; }
  GAME.peds.add(drv); drv.place(car.pos.x - CDIR * .3, -44.7, Math.PI / 2); drv.state = 'idle'; drv.busy = true; drv.setVisible(true);
  yield* wait(.6);
  if (mult > 0 && P.pos.distanceTo(drv.pos) < R.acciones.cobrar.radio) {
    const d = new V2().subVectors(drv.pos, P.pos).normalize(); yield* walkTo(drv, P.pos.x + d.x * .95, P.pos.y + d.y * .95, 1.1);
    drv.faceTarget = P.pos.clone(); yield* wait(.4);
    if (paga) { setG(drv, 'give', 1.3); say(drv, gTxt(cedido ? 'conductorRecomendado' : 'conductorPaga'), 2.4, 'npc'); gPagar(drv, gTip(mult), cal === 'justo' ? 'propina (¡quedó perfecto!)' : 'propina'); yield* wait(1.2); setG(P, 'chest', 2); yield* wait(1.3); gDecir(P, gTxt('gracias'), 2.2, 'jug'); /* G026: el globo del jugador recién cuando se apaga el del conductor */ }
    else { setG(drv, 'shake', 2); say(drv, gTxt('conductorNoPaga'), 2.4, 'npc'); GAME.noPagaron++; gLog('El conductor no te dio nada', 'mal'); yield* wait(1.4); setG(P, 'shrug', 1.4); }
  } else { say(drv, gTxt('conductorSolo'), 2.4, 'npc'); gLog('El conductor se fue sin pagar: no estabas cerca', 'mal'); }
  yield* wait(.8); drv.faceTarget = null; drv.busy = false; GAME.peds.delete(drv); drv.goto(new V2(drv.pos.x, -EP), () => drv.joinGraph());
}
function gProgramarSalida() {
  if (GAME.salen.length >= GAME.R.ritmo.maxSaliendo) return false;
  const P = GAME.P, cands = SPOTS.filter(s => s.car && s.car.mode === 'parked' && !s.car.gSale && gEnTramo(s.x)); if (!cands.length) return false;
  cands.sort((a, b) => (a.car.gDesde ?? -1) - (b.car.gDesde ?? -1) || a.x - b.x); // D007.3: se va el que está estacionado hace más tiempo (previsible, no al azar)
  const car = cands[0].car, door = new V2(car.pos.x - CDIR * .3, -44.7);
  // el dueño: uno de los vecinos "ocultos" que aparece por la vereda a 7 m (siempre igual, D007.3); si no queda ninguno, un vecino que pasea cerca
  const hid = HIDDEN.pop(), near = hid ? null : PEDS.filter(p => !p.special && !p.busy && p.visible && !p.qHidden && p.state === 'walk' && p.pos.distanceTo(door) < 24).sort((a, b) => a.pos.distanceTo(door) - b.pos.distanceTo(door))[0];
  const own = hid || near; if (!own) return false;
  GAME.peds.add(own); car.gSale = { estado: 'viene', ayuda: false, own }; GAME.salen.push(car); gCarTag(car, gTxt('tagSale'), 'sale');
  GAME.scripts.push(gSalida(car, own, !near)); return true;
}
function* gSalida(car, own, oculto) {
  const P = GAME.P, R = GAME.R, S = car.gSale, door = new V2(car.pos.x - CDIR * .3, -44.7);
  own.busy = true; if (oculto) { own.place(door.x - CDIR * 7, -44.6, 0); own.state = 'idle'; own.setVisible(true); }
  else yield* walkTo(own, door.x, -EP + .6, 1.15);
  yield* walkTo(own, door.x, door.y, 1); own.faceTarget = new V2(car.pos.x, car.pos.z); S.estado = 'esperando'; say(own, gTxt('duenoLlega'), 2.6, 'npc');
  let tt = 0; while (!S.ayuda && tt < R.acciones.ayudarSalir.espera) tt += yield;
  if (S.ayuda) {
    S.estado = 'ayudando'; GAME.salidas++; own.faceTarget = P.pos.clone(); yield* wait(.4);
    const fRap = gInterp(tt, R.propina.rapidezSalida.seg, R.propina.rapidezSalida.mult), rapido = tt <= R.propina.rapidezSalida.seg[0] + 2; // cuanto menos lo hacés esperar, más deja
    if (gPaga()) { setG(own, 'give', 1.3); say(own, gTxt('duenoPaga'), 2.4, 'npc'); gPagar(own, gTip(R.propina.multSalida * fRap), rapido ? 'lo ayudaste a salir (¡al toque!)' : 'lo ayudaste a salir'); }
    else { say(own, gTxt('duenoNoPaga'), 2.4, 'npc'); GAME.noPagaron++; }
    gRep(R.reputacion.ayudaSalida, 'ayudaste a salir'); yield* wait(2.5); // G026: que no se pisen los globos
    setG(P, 'stop', 6); gDecir(P, gTxt('frenar'), 2.6, 'jug');
  } else { S.estado = 'solo'; GAME.abandonos++; say(own, gTxt('duenoSolo'), 2.6, 'npc'); gRep(R.reputacion.abandonaSalida, 'nadie lo ayudó a salir'); yield* wait(1.8); }
  own.faceTarget = null; own.busy = false; own.state = 'idle'; own.setVisible(false); HIDDEN.push(own); GAME.peds.delete(own);
  gCarTag(car, gTxt('tagSaliendo'), 'sale');
  tt = 0; while (!pullOutClear(car)) { tt += yield; if (tt > 30) break; }
  car.ignorePed = S.ayuda ? P : null; car.beginPullOut();
  while (car.mode === 'man') yield;
  if (S.ayuda) { setG(P, 'dale', 2.2); gDecir(P, gTxt('dale'), 2.2, 'jug'); }
  gCarUntag(car); delete car.gSale; car.gLimpio = false; const i = GAME.salen.indexOf(car); if (i >= 0) GAME.salen.splice(i, 1);
}
function* gLimpiar(car) {
  const P = GAME.P, A = GAME.R.acciones.limpiar; GAME.lock = 1; car.gLimpio = true; P.goal.copy(P.pos);
  P.faceTarget = new V2(car.pos.x, car.pos.z); setG(P, 'wipe', A.duracionSeg); gDecir(P, gTxt('limpiar'), 2.6, 'jug');
  yield* wait(A.duracionSeg); P.faceTarget = null; GAME.lock = 0; gRep(GAME.R.reputacion.limpiar, 'parabrisas limpio');
}

// --- Movimiento del jugador: WASD / flechas / pad, relativo a la cámara (que sigue al personaje) ---
function gMover(dt) {
  if (viewMode === 'walk' || GAME.lock > 0) return;
  const K = walk.keys, f = (K.w || K.arrowup ? 1 : 0) - (K.s || K.arrowdown ? 1 : 0), st = (K.d || K.arrowright ? 1 : 0) - (K.a || K.arrowleft ? 1 : 0), P = GAME.P, Z = GAME.R.zona;
  let mx, mz, corre = K.shift, lim = 1e9;
  if (!f && !st) {
    // caminata hacia un punto (la usa el bot de QA: es lo mismo que apretar las flechas en esa dirección, a la misma velocidad)
    if (!GAME.auto) return; mx = GAME.auto.x - P.goal.x; mz = GAME.auto.z - P.goal.y; lim = Math.hypot(mx, mz); if (lim < .1) { GAME.auto = null; return; } corre = GAME.auto.corre;
  } else { const dir = new V3().subVectors(controls.target, camera.position); dir.y = 0; dir.normalize(); mx = dir.x * f - dir.z * st; mz = dir.z * f + dir.x * st; GAME.auto = null; }
  const L = Math.hypot(mx, mz) || 1, sp = Math.min((corre ? 3.6 : 2.1) * dt, lim); mx = mx / L * sp; mz = mz / L * sp;
  if (P.state !== 'idle') { P.state = 'idle'; P.goal.copy(P.pos); } P.faceTarget = null;
  const nx = clamp(P.goal.x + mx, Z.x0, Z.x1), nz = clamp(P.goal.y + mz, Z.z0, Z.z1);
  const bloq = (x, z) => walkBlocked(x, z) || (gEnAuto(x, z, .3) && !gEnAuto(P.goal.x, P.goal.y, .3)); // G023: no se atraviesan los autos (si ya estás encima, podés salir)
  if (!bloq(nx, P.goal.y)) P.goal.x = nx; if (!bloq(P.goal.x, nz)) P.goal.y = nz;
}

// --- Bucle del rol (enganchado en loop() y simStep) ---
function gameUpdate(dt, t) {
  if (!GAME.on) return;
  for (let i = GAME.scripts.length - 1; i >= 0; i--) if (GAME.scripts[i].next(dt).done) GAME.scripts.splice(i, 1);
  // G026: el cartel del auto se esconde mientras alguien habla al lado (dueño, conductor, el Mudo): si no, se pisan
  for (const c of GAME.tagged) if (c.gTag) { if (BUBBLES.some(b => Math.hypot(b.p.pos.x - c.pos.x, b.p.pos.y - c.pos.z) < 4.5)) c.gTag.style.display = 'none'; else placeEl(c.gTag, c.pos.x, 2.4, c.pos.z, 150); }
  gTrapo(t);
  if (GAME.playing) {
    const R = GAME.R; GAME.t += dt; GAME.left = Math.max(0, R.duracionSeg - GAME.t);
    gMover(dt);
    if (GAME.t > GAME.nextCar) { GAME.nextCar = GAME.t + (GAME.buscan.length < R.ritmo.maxBuscando && gLibres().length > GAME.buscan.filter(c => !c.gBusca.guiado).length && gSpawnBuscador() ? gR(R.ritmo.llegadaCadaSeg) : 2); }
    if (GAME.t > GAME.nextLeave) GAME.nextLeave = GAME.t + (gLibres().length < 3 && gProgramarSalida() ? gR(R.ritmo.salidaCadaSeg) : 4);
    gMudoMira(); gLimpiarBuscan();
    if (GAME.left <= 0) gameEnd('tiempo'); else if (GAME.rep <= R.fracaso.reputacionMin) gameEnd('reputacion');
  }
  GAME.hudT -= dt; if (GAME.hudT <= 0) { GAME.hudT = .1; gHUD(); }
}
function gState() {
  const g = GAME.guide, c = GAME.playing ? gContexto() : null, P = GAME.P;
  return { on: GAME.on, playing: GAME.playing, rol: GAME.rol, t: +GAME.t.toFixed(1), left: +GAME.left.toFixed(1), propinas: GAME.propinas, rep: GAME.rep, autos: GAME.autos, justos: GAME.justos, salidas: GAME.salidas, abandonos: GAME.abandonos, perdidos: GAME.perdidos, noPagaron: GAME.noPagaron,
    mudo: GAME.mudo && { ...GAME.mudo, x: +mudoP.pos.x.toFixed(1), z: +mudoP.pos.y.toFixed(1), libre: mudoLibre() },
    buscando: GAME.buscan.map(c => ({ id: c.id, x: +c.pos.x.toFixed(1), guiado: c.gBusca.guiado, cedido: c.gBusca.cedido })), saliendo: GAME.salen.map(c => ({ id: c.id, x: +c.pos.x.toFixed(1), z: +c.pos.z.toFixed(1), estado: c.gSale.estado })),
    llegan: GAME.llegan.map(e => ({ id: e.car.id, x: +e.car.pos.x.toFixed(1), spot: e.spot.x, modo: e.car.mode })),
    guia: g ? { car: g.car.id, fase: g.car.mode, k: g.car.mode === 'man' ? +(g.car.man.t / g.car.man.dur).toFixed(2) : 0, cut: g.cut, spot: g.spot.x } : null,
    contexto: c && c.k, jugador: P && GAME.on ? { x: +P.pos.x.toFixed(1), z: +P.pos.y.toFixed(1) } : null, libres: GAME.on ? gLibres().map(s => s.x) : [], feed: GAME.feed.map(f => f.msg), ended: GAME.ended };
}

// --- Arranque, fin y salida del rol ---
/** D007.3: todos los turnos arrancan igual: en tu tramo, los primeros lugares (los de Sarmiento) ocupados y los que los autos encuentran primero, libres. */
function gOrdenarTramo() {
  const n = GAME.R.ritmo.ocupadosAlEmpezar, mios = SPOTS.filter(s => gEnTramo(s.x)).sort((a, b) => a.x - b.x);
  mios.forEach((s, i) => {
    if (s.reserved || (s.car && s.car.mode !== 'parked')) return;
    if (i < n && !s.car) { const c = CARS.find(c => !c.active && !c.gTag) || new Car(); Object.assign(c, { active: true, mode: 'parked', park: null, ignorePed: null, v: 0, hx: CDIR, hz: 0, yaw: Math.atan2(CDIR, 0), spot: s, leaveAt: clock.elapsedTime + MR(60, 140) }); c.pos.set(s.x, 0, s.z); c.rig.root.visible = true; c.render(0); s.car = c; }
    else if (i >= n && s.car) { const c = s.car; s.car = null; c.spot = null; c.active = false; c.mode = 'drive'; c.rig.root.visible = false; }
    if (s.car) { delete s.car.gDesde; s.car.gLimpio = false; }
  });
}
async function gameStart(rol = 'cuidacoches', o = {}) {
  if (GAME.on) gameStop();
  const R = await (await fetch(new URL(`data/roles/${rol}.json`, document.baseURI))).json();
  Object.assign(GAME, { on: true, playing: false, rol, R, t: 0, left: R.duracionSeg, propinas: R.recursos.propinas.inicial, rep: R.recursos.reputacion.inicial, autos: 0, justos: 0, salidas: 0, abandonos: 0, perdidos: 0, noPagaron: 0, llegaron: 0, sinLugar: 0, mudo: { amigo: false, turno: 0, saludoT: -99, cedidos: 0, seLlevo: 0 }, scripts: [], buscan: [], salen: [], llegan: [], auto: null, guide: null, lock: 0, ended: null, feed: [], nextCar: R.ritmo.primeraLlegadaSeg, nextLeave: R.ritmo.primeraSalidaSeg, hudT: 0 });
  const P = gPersonaje(); gOrdenarTramo();
  // el Mudo sigue con lo suyo; si andaba paseando por el tramo del jugador, vuelve al suyo
  if (MUDO.idle && !mudoEsSuyo(mudoP.pos.x)) { MUDO.script = null; MUDO.idle = false; mudoP.gesture = null; mudoP.faceTarget = null; }
  for (const p of PEDS) if (p.busy && !p.special && p.visible && p.pos.y < -43.5 && p.pos.x < R.tramo.x1 + 2) { p.busy = false; p.faceTarget = null; p.joinGraph(); }
  document.body.classList.add('rol'); gUI();
  if (viewMode !== 'orbit') setMode('orbit', true);
  const at = new V3(P.pos.x, 1.4, P.pos.y); follow = 'jugador'; markFollow(); lastFollow.copy(at);
  camAnim = { t: 0, dur: 1.8, p0: camera.position.clone(), t0: controls.target.clone(), p1: at.clone().add(new V3(...R.camara)), t1: at.clone(), follow: true };
  $('gPlay').textContent = 'Salir';
  if (o.intro === false) gamePlay(); else gCard('intro');
  return gState();
}
function gamePlay() { if (!GAME.on) return; GAME.playing = true; GAME.ended = null; gCard(null); toast('¡A trabajar! ' + GAME.R.objetivos[0].texto); }
/** Corta todo lo que estaba en curso en el turno (corrutinas, carteles, feed, vecinos tomados) y devuelve a la gente a la plaza. */
function gCerrarTurno() {
  for (const c of [...GAME.salen]) { const o = c.gSale.own; if (GAME.peds.has(o)) { o.busy = false; o.faceTarget = null; o.state = 'idle'; o.setVisible(false); HIDDEN.push(o); GAME.peds.delete(o); } delete c.gSale; }
  for (const p of GAME.peds) { p.busy = false; p.faceTarget = null; p.joinGraph(); } GAME.peds.clear();
  for (const c of [...GAME.tagged]) gCarUntag(c); for (const c of GAME.buscan) delete c.gBusca;
  Object.assign(GAME, { playing: false, scripts: [], buscan: [], salen: [], llegan: [], guide: null, lock: 0, feed: [], auto: null }); GAME.hudT = 0;
}
function gameEnd(why) {
  const R = GAME.R, ok = why === 'tiempo' && R.objetivos.every(o => (o.tipo === 'propinas' ? GAME.propinas : GAME.rep) >= o.meta);
  GAME.playing = false; GAME.lock = 0; GAME.ended = { why, exito: ok, estrellas: ok ? R.estrellas.filter(v => GAME.propinas >= v).length : 0, propinas: GAME.propinas, rep: GAME.rep, autos: GAME.autos, justos: GAME.justos, salidas: GAME.salidas, abandonos: GAME.abandonos, perdidos: GAME.perdidos, llegaron: GAME.llegaron, sinLugar: GAME.sinLugar, noPagaron: GAME.noPagaron, cedidos: GAME.mudo.cedidos, seLlevo: GAME.mudo.seLlevo, amigo: GAME.mudo.amigo };
  gCerrarTurno(); gCard('fin'); // G024: la tarjeta de fin no deja vivos feed, carteles ni corrutinas
}
function gameStop() {
  if (!GAME.on) return;
  gCerrarTurno(); GAME.on = false;
  gSacarPersonaje();
  document.body.classList.remove('rol'); gCard(null);
  if (follow === 'jugador') { follow = null; markFollow(); }
  $('gPlay').textContent = 'Jugar';
}

// --- Interfaz: el marcado y los estilos están en index.html (#gHud, D007); acá solo se llenan y actualizan ---
function gUI() {
  if (GAME.ui) return; GAME.ui = $('gHud');
  $('gAct').addEventListener('pointerdown', e => { e.preventDefault(); gAccion(); }); $('gSalir').onclick = () => gameStop(); $('gGo').onclick = () => gamePlay(); $('gNo').onclick = () => gameStop(); $('gAgain').onclick = () => gameStart(GAME.rol, { intro: false }); $('gExit').onclick = () => gameStop();
}
const G_BOTON = { cortar: '¡Cortá!', salir: 'Frenar tránsito', sena: 'Señas', limpiar: 'Limpiar', saludar: 'Saludar', nada: 'Mirar' };
function gHUD() {
  if (!GAME.ui) return; const R = GAME.R, s = Math.ceil(GAME.left);
  $('gTime').textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; $('gTime').style.color = s <= 20 && GAME.playing ? '#ff9f8a' : '';
  $('gPlata').textContent = gPlata(GAME.propinas); $('gRepBar').style.width = GAME.rep + '%'; $('gAutos').textContent = GAME.autos;
  const meta = R.objetivos.find(o => o.tipo === 'propinas'); $('gObj').textContent = `${R.objetivos.map(o => o.texto).join(' · ')}  (${Math.min(100, Math.round(GAME.propinas / meta.meta * 100))}%)`;
  $('gFeed').innerHTML = GAME.feed.filter(f => GAME.t - f.t < 6).map(f => `<div class="${f.kind}">${f.msg}</div>`).join('');
  const c = GAME.playing ? gContexto() : null; $('gCtxTxt').textContent = c ? c.txt : (GAME.lock ? 'Limpiando…' : ''); $('gCtx').classList.toggle('on', !!c && c.k !== 'nada'); $('gCtx').style.visibility = GAME.playing ? '' : 'hidden';
  const act = $('gAct'); act.textContent = !c ? '…' : G_BOTON[c.k]; act.disabled = !c; act.style.visibility = GAME.playing ? '' : 'hidden';
  const g = GAME.guide, tm = $('gTiming'), on = !!g && g.car.mode === 'man' && g.cut === null; tm.classList.toggle('on', on);
  if (on) { const [a, b] = R.acciones.cortar.ventana; $('gWin').style.left = a * 100 + '%'; $('gWin').style.width = (b - a) * 100 + '%'; $('gCur').style.left = (g.car.man.t / g.car.man.dur * 100).toFixed(1) + '%'; }
}
function gCard(kind) {
  if (!GAME.ui) return; $('gIntro').classList.toggle('on', kind === 'intro'); $('gFin').classList.toggle('on', kind === 'fin'); if (!kind) return;
  const R = GAME.R, T = R.textos;
  if (kind === 'intro') {
    $('gIntroTit').innerHTML = T.titulo; $('gIntroTxt').textContent = T.intro; $('gPasos').innerHTML = T.pasos.map(p => `<li>${p}</li>`).join('');
    $('gIntroObj').textContent = R.objetivos.map(o => o.texto).join(' · '); $('gIntroCtrl').textContent = T.controles;
  } else {
    const E = GAME.ended, tit = E.why === 'reputacion' ? R.fracaso.texto : E.exito ? T.fin_exito : T.fin_corto;
    $('gFinTit').innerHTML = E.why === 'reputacion' ? 'Se terminó <em>antes</em>' : T.fin_tiempo; $('gStars').textContent = '★'.repeat(E.estrellas) + '☆'.repeat(3 - E.estrellas); $('gFinTxt').textContent = tit;
    $('gFinTabla').innerHTML = `<tr><td>Propinas (en pesos)</td><td>${gPlata(E.propinas)}</td></tr><tr><td>Reputación</td><td>${E.rep} / 100</td></tr><tr><td>Autos acomodados</td><td>${E.autos}</td></tr><tr><td>Cortes justos (pegados al cordón)</td><td>${E.justos} de ${E.autos}</td></tr><tr><td>Vecinos que ayudaste a salir</td><td>${E.salidas}</td></tr><tr><td>Salidas sin ayuda · autos que se te pasaron</td><td>${E.abandonos} · ${E.perdidos}</td></tr><tr><td>El Mudo</td><td>${E.amigo ? `te mandó ${E.cedidos}` : `se llevó ${E.seLlevo} a su tramo`}</td></tr>`;
  }
}
function gameInit() {
  gUI();
  $('gPlay').onclick = () => { if (GAME.on) gameStop(); else gameStart('cuidacoches').catch(e => { console.warn(e); toast('No se pudo cargar el rol'); }); if (innerWidth < 700) $('panel').classList.add('hide'); };
  addEventListener('keydown', e => { if (!GAME.on || e.repeat) return; const k = e.key.toLowerCase(); if (GAME.playing && (k === 'e' || k === ' ')) gAccion(); else if (!GAME.playing && k === 'enter') { const b = $('gIntro').classList.contains('on') ? $('gGo') : $('gFin').classList.contains('on') ? $('gAgain') : null; if (b) b.click(); } });
  const rol = new URLSearchParams(location.search).get('rol'); if (rol) gameStart(rol).catch(e => { console.warn(e); toast(`No encontré el rol "${rol}"`); });
}
/** API de prueba (window.__plaza.game): permite jugar el loop sin teclado ni mouse. */
const GAME_API = {
  get state() { return gState(); },
  get P() { return GAME.P; },
  /** Globos activos (para medir superposiciones en QA, G026). */
  globos: () => BUBBLES.filter(b => b.until > clock.elapsedTime && b.p.visible).map(b => ({ x: +b.p.pos.x.toFixed(1), z: +b.p.pos.y.toFixed(1), quien: b.p === GAME.P ? 'vos' : b.p === mudoP ? 'mudo' : 'npc', txt: b.el.textContent })),
  start: (rol = 'cuidacoches', o = { intro: false }) => gameStart(rol, o), play: gamePlay, stop: gameStop, end: () => gameEnd('tiempo'),
  accion: () => gAccion(), contexto: () => { const c = gContexto(); return c && c.k; },
  ir(x, z) { GAME.P.place(x, z); GAME.P.state = 'idle'; return gState().jugador; },
  /** Camina (sin teletransportarse) hacia (x, z), como si apretaras las flechas; corre con Shift si corre=true. La usa el bot de QA. */
  caminarA(x, z, corre = true) { GAME.auto = { x, z, corre }; },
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
  },
  /** Lleva al jugador al lado del Mudo y lo saluda. */
  saludarMudo() { if (!GAME.playing) return 'nada'; this.ir(mudoP.pos.x - CDIR * 1.6, mudoP.pos.y); return GAME_API.contexto() === 'saludar' ? gAccion() : GAME_API.contexto(); }
};
