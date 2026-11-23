/* ============================================================
   Personajes: EL MUDO y EL HORMIGA
   ============================================================ */
const MUDO = { coins: 0, parked: 0, script: null, idle: false, next: 6, status: '' };
const HORM = { coins: 0, asks: 0, script: null, playerCool: 0, status: '' };
const PROMPT = { answer: null };
function* wait(sec) { let t = 0; while (t < sec) t += yield; }
function* walkTo(p, x, z, mul = 1) { let done = false; p.goto(new V2(x, z), () => done = true, mul); let tt = 0; while (!done) { tt += yield; if (tt > 60) return; } }
function setStatus(who, txt) { (who === 'mudo' ? MUDO : HORM).status = txt; }
const MUDO_ARRIVE = ['(señas) ¡Vení, vení, vení…!', '(hace girar el trapo) Dale que entra, dale…', '(señala el lugar libre con el brazo)', '(silbido y señas) ¡Acá, acá hay lugar!'];
const MUDO_STOP = ['(palma en alto) ¡Ahí, cortá!', '(cierra el puño) ¡Listo, ahí quedó!'];
const MUDO_THANKS = ['(mano al pecho: gracias)', '(pulgar arriba y sonrisa)', '(guiña un ojo y guarda la moneda)'];
const MUDO_IDLE = ['(limpia el parabrisas con el trapo)', '(saluda con la cabeza a un vecino)', '(mira para los dos lados de Constitución)'];
const H_LINES = ['¿Tenés una moneda, jefe?', 'Una monedita para comer algo, por favor…', 'Disculpá, ¿te sobra una moneda?', 'Maestro, ¿una monedita para el Hormiga?', '¿Me ayudás con algo? Lo que sea.', 'Para un sanguchito, querido…'];
const H_THANKS = ['Gracias, querido, Dios te bendiga.', 'Gracias, jefe, que andes bien.', '¡Grande! Que tengas buen día.'];
const H_NO = ['Bueno, la próxima será.', 'Está bien, maestro, suerte.', 'Tranqui, otro día.'];
const NPC_GIVE = ['Tomá, Hormiga.', 'Ahí tenés.', 'Dale, tomá.', 'Tomá, ¿alcanza?'];
const NPC_NO = ['No tengo, disculpá.', 'Hoy no, Hormiga.', 'Ando sin cambio, maestro.', 'Uh, no tengo nada.'];
let mudoP, hormP, CLOTH = null;
function newPerson(o = {}) { return HUM.ok ? makeHuman(o) : makeProc(o); }
function buildCharacters() {
  mudoP = new Ped(newPerson({ female: false, h: 1.72, top: '#ff6a10', topGain: 2.1, bottom: '#2d3a55', beard: true, cap: '#1d2433', tone: .82 }), { special: 'mudo', speed: 1.15 });
  mudoP.place(-4, -48.25, Math.PI / 2); mudoP.idleGesture = null;
  // el Hormiga: hombre en situación de calle; campera gastada, gorro de lana, barba y una bolsa
  hormP = new Ped(newPerson({ female: false, h: 1.64, slim: true, top: '#5b4a39', topMix: .85, topGain: 1.7, bottom: '#4a4a40', beard: true, cap: '#3b3a35', beanie: true, tone: .82 }), { special: 'horm', speed: 1.25, stride: 1.05 });
  hormP.place(-8, 24, 0);
  const cm = std({ color: '#b52a22', roughness: .95, side: THREE.DoubleSide }); CLOTH = new THREE.Mesh(new THREE.PlaneGeometry(.32, .42, 3, 4).translate(0, -.21, 0), cm); CLOTH.castShadow = true; scene.add(CLOTH);
  if (hormP.rig.kind === 'skin') { const bag = new THREE.Mesh(new RoundedBoxGeometry(.24, .3, .13, 3, .06).translate(0, -.2, 0), std({ color: '#262826', roughness: .35 })); bag.castShadow = true; hormP.bag = bag; scene.add(bag); }
  tag(mudoP, 'EL MUDO', 'cuidacoches', '#ff8a3d'); tag(hormP, 'EL HORMIGA', 'pide monedas', '#7fd3ff');
  HORM.script = hormigaLoop();
}
function updateProps(t) {
  if (CLOTH && mudoP) { mudoP.rig.handR.getWorldPosition(CLOTH.position); CLOTH.rotation.set(Math.sin(t * 3) * .25 - mudoP.walkAmt * .4, mudoP.yaw, Math.sin(t * 2.2) * .2); }
  if (hormP && hormP.bag) { const lh = hormP.rig.bones.LeftHand; if (lh) { lh.getWorldPosition(hormP.bag.position); hormP.bag.rotation.set(Math.sin(t * 2.6) * .12 * hormP.walkAmt, hormP.yaw, 0); } }
}
function* mudoArrival(car, spot) {
  const P = mudoP; setStatus('mudo', 'Le hace señas a un auto para que estacione');
  yield* walkTo(P, spot.x + CDIR * 3.8, -48.3, 1.7);
  if (car.mode === 'drive') { P.faceTarget = new V2(spot.x - CDIR * 25, CLANE); setG(P, 'wave2', 99); say(P, mpick(MUDO_ARRIVE), 3.6, 'gesture'); let tt = 0; while (car.active && car.mode === 'drive' && car.park) { tt += yield; if (tt > 50) break; } }
  if (!car.active || car.mode === 'drive') { spot.reserved = false; if (car.park) car.park = null; car.ignorePed = null; P.gesture = null; P.faceTarget = null; return; }
  if (car.mode === 'man') { P.faceTarget = new V2(spot.x, spot.z); setG(P, 'stop', 99); say(P, mpick(MUDO_STOP), 2.6, 'gesture'); while (car.mode === 'man') yield; }
  P.faceTarget = new V2(spot.x, spot.z); setG(P, 'thumb', 1.6); MUDO.parked++;
  yield* wait(1.2);
  yield* walkTo(P, spot.x + CDIR * 3.0, -44.8, 1.1);
  const drv = HIDDEN.pop();
  if (drv) {
    drv.place(car.pos.x - CDIR * .3, -44.7, Math.PI / 2); drv.state = 'idle'; drv.busy = true; drv.setVisible(true);
    yield* wait(.6); setStatus('mudo', 'Recibe una moneda del conductor');
    yield* walkTo(drv, P.pos.x - CDIR * .95, P.pos.y, 1);
    drv.faceTarget = P.pos.clone(); P.faceTarget = drv.pos.clone(); yield* wait(.5);
    setG(drv, 'give', 1.3); coin(drv, P, () => { MUDO.coins++; }); say(drv, mpick(['Tomá, cuidámelo.', 'Ahí tenés, en un rato vuelvo.', 'Gracias, flaco.']), 2.4, 'npc');
    yield* wait(1.2); setG(P, 'chest', 2); yield* wait(1.3); say(P, mpick(MUDO_THANKS), 2.4, 'gesture'); // G026: sin pisar el globo del conductor
    yield* wait(.8); drv.faceTarget = null; drv.busy = false; drv.goto(new V2(drv.pos.x, -EP), () => drv.joinGraph());
  }
  yield* wait(1.2); P.gesture = null; P.faceTarget = null;
  yield* walkTo(P, P.pos.x, -48.25);
}
function* mudoDeparture(car) {
  const P = mudoP; setStatus('mudo', 'Ayuda a un vecino a sacar el auto');
  const cands = PEDS.filter(p => !p.special && !p.busy && p.visible && p.state === 'walk' && Math.abs(p.pos.x) < PH && Math.abs(p.pos.y) < PH);
  if (!cands.length) { car.leaveAt = clock.elapsedTime + 20; return; }
  const door = new V2(car.pos.x - CDIR * .3, -44.7); cands.sort((a, b) => a.pos.distanceTo(door) - b.pos.distanceTo(door));
  const drv = cands[0]; drv.busy = true; let arrived = false;
  drv.goto(new V2(door.x, -EP + .6), () => drv.goto(door, () => { arrived = true; }));
  yield* walkTo(P, car.pos.x + CDIR * 3.0, -44.9, 1.2); P.faceTarget = new V2(car.pos.x, -44.7);
  let tt = 0; while (!arrived) { tt += yield; if (tt > 60) { drv.busy = false; drv.joinGraph(); return; } }
  yield* walkTo(P, door.x + CDIR * 1.0, -44.8, 1);
  drv.faceTarget = P.pos.clone(); P.faceTarget = drv.pos.clone(); yield* wait(.4);
  setG(drv, 'give', 1.3); coin(drv, P, () => { MUDO.coins++; }); say(drv, mpick(['Gracias por cuidarlo.', 'Tomá, campeón.', 'Ahí va, gracias.']), 2.4, 'npc');
  setG(P, 'chest', 1.8); yield* wait(2.5); say(P, mpick(MUDO_THANKS), 2.2, 'gesture'); // G026
  yield* wait(.9); drv.faceTarget = null; drv.busy = false; drv.state = 'idle'; drv.setVisible(false); HIDDEN.push(drv);
  setStatus('mudo', 'Frena el tránsito para que salga el auto');
  yield* walkTo(P, car.pos.x + CDIR * 3.0, -48.3, 1.3);
  yield* walkTo(P, car.pos.x - CDIR * 6.8, -49.9, 1.35);
  P.faceTarget = new V2(car.pos.x - CDIR * 40, CLANE); setG(P, 'stop', 99); say(P, '(frena a los autos con la palma en alto)', 3, 'gesture');
  tt = 0; while (!pullOutClear(car)) { tt += yield; if (tt > 30) break; }
  car.ignorePed = P; car.beginPullOut();
  while (car.mode === 'man') yield;
  P.faceTarget = new V2(car.pos.x + CDIR * 30, CLANE); setG(P, 'dale', 2.6); say(P, '(¡dale, dale, salí tranquilo!)', 2.6, 'gesture');
  yield* wait(2.6); P.gesture = null; P.faceTarget = null;
  yield* walkTo(P, P.pos.x, -48.25);
}
function pullOutClear(car) { for (const c of CARS) { if (c === car || !c.active || c.mode === 'parked') continue; if (Math.abs(c.pos.z - CLANE) > 2) continue; const dx = (c.pos.x - car.pos.x) * CDIR; if (dx > -4 && dx < 12) return false; if (dx > -28 && dx <= -4 && c.v > 1) return false; } return true; }
function* mudoIdle() {
  const P = mudoP, r = Math.random();
  if (r < .4) { setStatus('mudo', 'Recorre su cuadra de Constitución'); yield* walkTo(P, GAME.on ? MR(GAME.R.mudo.tramo.x0 + 3, GAME.R.mudo.tramo.x1 - 4) : MR(-33, 30), -48.25); P.faceTarget = new V2(P.pos.x + (Math.random() < .5 ? -12 : 12), -52); yield* wait(MR(3, 6)); P.faceTarget = null; }
  else if (r < .72) {
    const parked = SPOTS.filter(s => s.car && s.car.mode === 'parked' && mudoEsSuyo(s.x)).map(s => s.car); if (!parked.length) { yield* wait(2); return; }
    const car = mpick(parked); setStatus('mudo', 'Le limpia el parabrisas a un auto');
    yield* walkTo(P, car.pos.x + CDIR * 3.0, -48.25); yield* walkTo(P, car.pos.x + CDIR * 3.0, PARKZ); P.faceTarget = new V2(car.pos.x, car.pos.z); setG(P, 'wipe', 6); say(P, MUDO_IDLE[0], 3, 'gesture'); yield* wait(6.2); P.faceTarget = null;
    yield* walkTo(P, P.pos.x, -48.25);
  } else { setStatus('mudo', 'Atento al tránsito'); P.faceTarget = new V2(P.pos.x - CDIR * 30, CLANE); if (Math.random() < .4) say(P, mpick(MUDO_IDLE.slice(1)), 2.6, 'gesture'); yield* wait(MR(4, 7)); P.faceTarget = null; }
}
/** Lugares de la cuadra que atiende el Mudo: todos, salvo cuando se juega el rol (D007): entonces solo su tramo. */
function mudoEsSuyo(x) { return !GAME.on || (x >= GAME.R.mudo.tramo.x0 && x <= GAME.R.mudo.tramo.x1); }
function mudoUpdate(dt, t) {
  // Con el rol cuidacoches en juego (D007) el Mudo sigue su rutina, pero solo en su tramo: el otro es del jugador.
  const free = SPOTS.filter(s => !s.car && !s.reserved && mudoEsSuyo(s.x));
  if ((!MUDO.script || MUDO.idle) && free.length && t > MUDO.next) {
    MUDO.next = t + 1;
    for (const c of CARS) {
      if (!c.active || c.mode !== 'drive' || c.park || c.kind === 'van' || c.decided) continue; if (Math.abs(c.pos.z - CLANE) > .3 || c.hx * CDIR < .95) continue;
      const sp = free.filter(s => (s.x - c.pos.x) * CDIR > 22 && (s.x - c.pos.x) * CDIR < 90)[0]; if (!sp) continue;
      const sStop = c.s + ((sp.x - CDIR * 4.2) - c.pos.x) * CDIR, q = c.path.at(sStop); if (Math.abs(q.z - CLANE) > .3) continue;
      c.decided = true;
      if (Math.random() < (free.length >= 3 ? .85 : .5)) { c.park = { spot: sp, sStop }; c.ignorePed = mudoP; sp.reserved = true; mudoP.gesture = null; mudoP.faceTarget = null; MUDO.script = mudoArrival(c, sp); MUDO.idle = false; return; }
    }
  }
  if (MUDO.script) { const r = MUDO.script.next(dt); if (r.done) MUDO.script = null; return; }
  const due = SPOTS.find(s => s.car && s.car.mode === 'parked' && t > s.car.leaveAt && mudoEsSuyo(s.x));
  if (due && free.length < 4 && Math.random() < .5) { MUDO.script = mudoDeparture(due.car); MUDO.idle = false; return; }
  MUDO.script = mudoIdle(); MUDO.idle = true;
}
function playerNear() { return viewMode === 'walk' && hormP.pos.distanceTo(new V2(camera.position.x, camera.position.z)) < 15 && clock.elapsedTime > HORM.playerCool; }
function* hormigaLoop() {
  const H = hormP;
  while (true) {
    setStatus('horm', 'Da vueltas por la plaza buscando a quién pedirle'); H.joinGraph(); let tt = 0; const dur = MR(6, 13);
    while (tt < dur) { tt += yield; if (playerNear()) break; }
    if (playerNear()) { yield* askPlayer(); continue; }
    const t = clock.elapsedTime, cands = PEDS.filter(p => !p.special && !p.busy && p.visible && !p.qHidden && p.hCool < t && Math.abs(p.pos.x) < 46 && Math.abs(p.pos.y) < 46 && p.pos.distanceTo(H.pos) < 32 && (p.state === 'walk' || p.state === 'sit'));
    if (!cands.length) continue;
    cands.sort((a, b) => a.pos.distanceTo(H.pos) - b.pos.distanceTo(H.pos));
    yield* askPed(cands[Math.floor(Math.random() * Math.min(3, cands.length))]);
  }
}
function* askPed(tg) {
  const H = hormP; tg.busy = true; setStatus('horm', tg.state === 'sit' ? 'Se acerca a alguien sentado en un banco' : 'Encara a un vecino que pasa');
  let tt = 0, held = false, prevState = tg.state;
  while (true) {
    let dest;
    if (tg.state === 'sit' && tg.seat) { const b = tg.seat; dest = new V2(b.x + Math.sin(b.yaw) * 1.1, b.z + Math.cos(b.yaw) * 1.1); }
    else { const d = new V2().subVectors(H.pos, tg.pos), L = d.length() || 1; dest = new V2(tg.pos.x + d.x / L * .95, tg.pos.y + d.y / L * .95); }
    if (!held && H.pos.distanceTo(tg.pos) < 4 && tg.state === 'walk') { held = true; prevState = 'walk'; tg.state = 'hold'; tg.goal.copy(tg.pos); }
    if (H.pos.distanceTo(dest) < .25) break;
    H.goto(dest, null, 1.25); tt += yield; if (tt > 25) { if (held) tg.state = prevState; tg.busy = false; tg.hCool = clock.elapsedTime + 30; return; }
  }
  H.state = 'idle'; H.faceTarget = tg.pos.clone(); if (tg.state !== 'sit') tg.faceTarget = H.pos.clone(); tg.lookAt = H.pos.clone();
  setG(H, 'beg', 4); say(H, mpick(H_LINES), 3.4, 'horm'); HORM.asks++;
  yield* wait(2.8);
  if (Math.random() < .5) { setG(tg, 'give', 1.4); say(tg, mpick(NPC_GIVE), 2.4, 'npc'); yield* wait(.5); coin(tg, H, () => { HORM.coins++; }); yield* wait(1.2); say(H, mpick(H_THANKS), 2.6, 'horm'); setG(H, 'chest', 1.6); setStatus('horm', '¡Consiguió una moneda!'); }
  else { setG(tg, 'shake', 2.4); say(tg, mpick(NPC_NO), 2.4, 'npc'); yield* wait(2.3); setG(H, 'shrug', 1.6); say(H, mpick(H_NO), 2.3, 'horm'); setStatus('horm', 'Le dijeron que no; sigue buscando'); }
  yield* wait(1.6);
  tg.faceTarget = null; tg.lookAt = null; if (held && tg.state === 'hold') tg.state = 'walk'; tg.busy = false; tg.hCool = clock.elapsedTime + 120; H.faceTarget = null;
}
function* askPlayer() {
  const H = hormP; setStatus('horm', 'Se te acerca a pedirte una moneda'); let tt = 0;
  while (true) { if (viewMode !== 'walk') return; const pp = new V2(camera.position.x, camera.position.z), d = new V2().subVectors(H.pos, pp), L = d.length(); if (L < 1.6) break; H.goto(new V2(pp.x + d.x / L * 1.3, pp.y + d.y / L * 1.3), null, 1.3); tt += yield; if (tt > 22) { HORM.playerCool = clock.elapsedTime + 30; return; } }
  H.state = 'idle'; H.faceTarget = new V2(camera.position.x, camera.position.z); setG(H, 'beg', 99);
  const line = mpick(H_LINES); say(H, line, 6, 'horm'); $('promptText').textContent = '"' + line + '"'; $('prompt').classList.remove('hidden'); PROMPT.answer = null;
  tt = 0; while (PROMPT.answer === null && tt < 14) { tt += yield; H.faceTarget = new V2(camera.position.x, camera.position.z); }
  $('prompt').classList.add('hidden'); H.gesture = null;
  if (PROMPT.answer === 'give') { const from = camera.position.clone().add(new V3(0, -.45, 0)).addScaledVector(camera.getWorldDirection(new V3()), .5); coin(from, H, () => { HORM.coins++; }); yield* wait(.9); say(H, 'Gracias, querido, Dios te bendiga.', 3, 'horm'); setG(H, 'chest', 1.8); toast('Le diste una moneda al Hormiga'); }
  else if (PROMPT.answer === 'no') { setG(H, 'shrug', 1.6); say(H, mpick(H_NO), 2.6, 'horm'); } else say(H, 'Bueno… otro día, eh.', 2.4, 'horm');
  HORM.asks++; HORM.playerCool = clock.elapsedTime + 50; yield* wait(2.4); H.faceTarget = null;
}
function hormUpdate(dt) { if (HORM.script) HORM.script.next(dt); }
$('pGive').onclick = () => PROMPT.answer = 'give'; $('pNo').onclick = () => PROMPT.answer = 'no';
