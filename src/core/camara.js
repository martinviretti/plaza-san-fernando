/* ============================================================
   Cámara: libre, caminar, cine, seguir
   ============================================================ */
let viewMode = 'orbit', follow = null, camAnim = null; const lastFollow = new V3();
const walk = { yaw: 0, pitch: 0, keys: {}, bob: 0 };
const VIEWS = [
  { t: 'Vista general', s: 'La plaza y sus cuatro cuadras', pos: [70, 62, 95], tgt: [0, 4, -6] },
  { t: 'Monumento a Mitre', s: 'Centro de la plaza', pos: [9, 4.5, 12], tgt: [-.4, 5.5, .2] },
  { t: 'Parroquia Aránzazu', s: 'Constitución al 900', pos: [9, 4, -30], tgt: [-1, 19, -70] },
  { t: 'Municipalidad', s: 'Madero 1218', pos: [24, 5, -13], tgt: [60, 8, -26] },
  { t: 'Cuadra del Mudo', s: 'Constitución, frente a la iglesia', pos: [20, 4.5, -37], tgt: [-6, 2, -50] },
  { t: 'Bares de Sarmiento', s: 'Hormiga Negra · Holy Beer', pos: [-33, 4, 10], tgt: [-60, 4, -4] },
  { t: 'Comercios de Constitución', s: 'Havanna · Bonafide · La Valenttia', pos: [-12, 4.5, -38], tgt: [-30, 4, -60] },
  { t: '3 de Febrero', s: 'Banco Nación', pos: [12, 4.5, 36], tgt: [32, 5, 62] },
  { t: 'Vista cenital', s: 'Orientada como el mapa', pos: [0, 175, 0], tgt: [0, 0, 0], top: true }
];
function viewPos(v) { if (!v.top) return v.pos; const n = w2l(0, -1); return [-n[0] * 1.2, v.pos[1], -n[1] * 1.2]; }
function flyTo(pos, tgt, dur = 2.4) { follow = null; markFollow(); camAnim = { t: 0, dur, p0: camera.position.clone(), t0: controls.target.clone(), p1: new V3(...pos), t1: new V3(...tgt) }; if (viewMode !== 'orbit') setMode('orbit', true); }
function setMode(m, silent) {
  viewMode = m; document.body.classList.toggle('walk', m === 'walk'); document.querySelectorAll('#segMode button').forEach(b => b.classList.toggle('on', b.dataset.m === m));
  controls.enabled = m !== 'walk'; controls.autoRotate = m === 'cine'; controls.autoRotateSpeed = .32;
  if (m === 'walk') { follow = null; markFollow(); camAnim = null; camera.near = .1; camera.updateProjectionMatrix(); camera.position.set(1.4, 1.85, 41.5); walk.yaw = Math.PI; walk.pitch = .04; if (!silent) toast('Caminando · WASD o flechas · arrastrá para mirar · Shift corre'); }
  else { camera.near = .5; camera.updateProjectionMatrix(); if (m === 'cine') { follow = null; markFollow(); camAnim = { t: 0, dur: 2.5, p0: camera.position.clone(), t0: controls.target.clone(), p1: new V3(80, 34, 80), t1: new V3(0, 8, -8) }; if (!silent) toast('Modo cine · la cámara gira sola'); } else if (!silent && !camAnim) camAnim = { t: 0, dur: 2, p0: camera.position.clone(), t0: controls.target.clone(), p1: new V3(...VIEWS[0].pos), t1: new V3(...VIEWS[0].tgt) }; }
}
function setFollow(who) {
  if (follow === who) { follow = null; markFollow(); return; }
  if (viewMode !== 'orbit') setMode('orbit', true);
  follow = who; markFollow(); const p = pedSeguido(who), at = new V3(p.pos.x, 1.4, p.pos.y), off = who === 'mudo' ? new V3(7, 4.2, 9) : new V3(6, 4, 7);
  camAnim = { t: 0, dur: 1.8, p0: camera.position.clone(), t0: controls.target.clone(), p1: at.clone().add(off), t1: at.clone(), follow: true }; lastFollow.copy(at); toast(who === 'mudo' ? 'Siguiendo al Mudo' : 'Siguiendo al Hormiga');
}
const pedSeguido = w => w === 'mudo' ? mudoP : w === 'jugador' ? GAME.P : hormP; // JUEGO: 'jugador' = el cuidacoches del rol
function markFollow() { document.querySelectorAll('[data-follow]').forEach(b => { const on = b.dataset.follow === follow; b.classList.toggle('on', on); b.textContent = on ? 'Dejar' : 'Seguir'; }); }
function walkBlocked(x, z) { for (const r of COLL) if (x > r.x0 - .35 && x < r.x1 + .35 && z > r.z0 - .35 && z < r.z1 + .35) return true; for (const b of OSMB) { if (x < b.x0 - .5 || x > b.x1 + .5 || z < b.z0 - .5 || z > b.z1 + .5) continue; if (inPoly(x, z, b.p)) return true; } for (const tr of TRUNKS) if (Math.hypot(tr.x - x, tr.z - z) < tr.r + .3) return true; return Math.abs(x) > 180 || Math.abs(z) > 180; }
function updateCamera(dt) {
  if (camAnim) { camAnim.t += dt; const k = easeIO(Math.min(1, camAnim.t / camAnim.dur)); if (camAnim.follow && follow) { const p = pedSeguido(follow); camAnim.t1.set(p.pos.x, 1.4, p.pos.y); } camera.position.lerpVectors(camAnim.p0, camAnim.p1, k); camera.position.y += Math.sin(k * Math.PI) * camAnim.p0.distanceTo(camAnim.p1) * .08; controls.target.lerpVectors(camAnim.t0, camAnim.t1, k); if (k >= 1) { if (camAnim.follow && follow) { const p = pedSeguido(follow); lastFollow.set(p.pos.x, 1.4, p.pos.y); } camAnim = null; } }
  else if (follow) { const p = pedSeguido(follow), at = new V3(p.pos.x, 1.4, p.pos.y), d = at.clone().sub(lastFollow); camera.position.add(d); controls.target.add(d); lastFollow.copy(at); }
  if (viewMode === 'walk') {
    const K = walk.keys, f = (K.w || K.arrowup ? 1 : 0) - (K.s || K.arrowdown ? 1 : 0), st = (K.d || K.arrowright ? 1 : 0) - (K.a || K.arrowleft ? 1 : 0);
    const speed = (K.shift ? 5.5 : 2.4) * dt, fx = Math.sin(walk.yaw), fz = Math.cos(walk.yaw), mx = (fx * f - fz * st) * speed, mz = (fz * f + fx * st) * speed, nx = camera.position.x + mx, nz = camera.position.z + mz;
    if (!walkBlocked(nx, camera.position.z)) camera.position.x = nx; if (!walkBlocked(camera.position.x, nz)) camera.position.z = nz;
    const moving = f || st; walk.bob += moving ? dt * (K.shift ? 11 : 7.5) : 0;
    camera.position.y = lerp(camera.position.y, pedY(camera.position.x, camera.position.z) + 1.62 + (moving ? Math.sin(walk.bob) * .035 : 0), .3);
    camera.lookAt(camera.position.clone().add(new V3(Math.sin(walk.yaw) * Math.cos(walk.pitch), Math.sin(walk.pitch), Math.cos(walk.yaw) * Math.cos(walk.pitch))));
  } else controls.update();
}
let dragging = false, lx = 0, ly = 0;
renderer.domElement.addEventListener('pointerdown', e => { dragging = true; lx = e.clientX; ly = e.clientY; if (viewMode !== 'walk' && follow === null) camAnim = null; if (viewMode === 'cine') setMode('orbit', true); });
addEventListener('pointerup', () => dragging = false);
addEventListener('pointermove', e => { if (!dragging || viewMode !== 'walk') return; walk.yaw -= (e.clientX - lx) * .0042; walk.pitch = clamp(walk.pitch - (e.clientY - ly) * .0035, -1.1, 1.1); lx = e.clientX; ly = e.clientY; });
addEventListener('keydown', e => { const k = e.key.toLowerCase(); if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault(); walk.keys[k] = true; if (e.shiftKey) walk.keys.shift = true; if (e.repeat) return; if (k === 'm' && !GAME.on) setMode(viewMode === 'walk' ? 'orbit' : 'walk'); // JUEGO: sin modo caminar durante el rol
   if (k === 'l') { showLabels = !showLabels; toast(showLabels ? 'Etiquetas visibles' : 'Etiquetas ocultas'); } if (k === 'h') $('bImm').click(); if (viewMode !== 'walk' && !GAME.on && ['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) { follow = null; markFollow(); } });
addEventListener('keyup', e => { walk.keys[e.key.toLowerCase()] = false; if (!e.shiftKey) walk.keys.shift = false; });
addEventListener('blur', () => walk.keys = {});
document.querySelectorAll('#pad button').forEach(b => { b.addEventListener('pointerdown', e => { e.preventDefault(); walk.keys[b.dataset.k] = true; }); for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(ev, () => walk.keys[b.dataset.k] = false); });
function panOrbit(dt) { if (viewMode === 'walk' || follow) return; const K = walk.keys, f = (K.w || K.arrowup ? 1 : 0) - (K.s || K.arrowdown ? 1 : 0), st = (K.d || K.arrowright ? 1 : 0) - (K.a || K.arrowleft ? 1 : 0); if (!f && !st) return; const dir = new V3().subVectors(controls.target, camera.position); dir.y = 0; dir.normalize(); const right = new V3(-dir.z, 0, dir.x), sp = (K.shift ? 60 : 26) * dt * clamp(camera.position.distanceTo(controls.target) / 60, .3, 3); const mv = dir.multiplyScalar(f * sp).add(right.multiplyScalar(st * sp)); camera.position.add(mv); controls.target.add(mv); }
