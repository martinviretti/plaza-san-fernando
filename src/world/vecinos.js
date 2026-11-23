/* ============================================================
   Vecinos, palomas y estatua
   ============================================================ */
function personOpts() { const female = Math.random() < .4; return { female, beard: Math.random() < .35, bald: Math.random() < .25, cap: !female && Math.random() < .12 ? mpick(['#1d2a44', '#b23a2e', '#e8e4da']) : null }; }
function spawnPeds(n) {
  const edges = []; NODES.forEach((nd, i) => nd.nb.forEach(j => { if (i < j && !EDGEZ.has(i + '|' + j) && !nd.dead && !NODES[j].dead) edges.push([i, j]); }));
  for (let k = 0; k < n; k++) { const o = personOpts(), p = new Ped(newPerson(o), { speed: MR(1.05, 1.45) }); const [a, b] = edges[Math.floor(Math.random() * edges.length)], L = NODES[a].p.distanceTo(NODES[b].p); p.startEdge(a, b, Math.random() * L); const A = NODES[a].p, B = NODES[b].p, s = p.s / L; p.place(lerp(A.x, B.x, s), lerp(A.y, B.y, s), Math.atan2(B.x - A.x, B.y - A.y)); }
  for (const b of BENCHES.filter(b => !b.occ).sort(() => Math.random() - .5).slice(0, 7)) { const p = new Ped(newPerson(personOpts()), {}); const fx = Math.sin(b.yaw), fz = Math.cos(b.yaw); p.place(b.x + fx * .1, b.z + fz * .1, b.yaw); b.occ = p; p.seat = b; p.state = 'sit'; p.sitUntil = MR(15, 140); p.idleGesture = mpick(['read', 'phone', null, null]); p.seatDrop = Math.max(0, p.rig.hipsH + .2 - (b.seatY + .1)); }
  for (const [cx, cz] of [[6, -20], [-20, 7], [24, -56.2]]) for (let k = 0; k < 3; k++) { const a = k / 3 * 6.283 + .5, p = new Ped(newPerson(personOpts()), {}); p.place(cx + Math.cos(a) * .8, cz + Math.sin(a) * .8); p.faceTarget = new V2(cx, cz); p.state = 'idle'; p.idleGesture = Math.random() < .5 ? 'talk' : null; p.chat = true; }
  for (let k = 0; k < 4; k++) { const p = new Ped(newPerson(personOpts()), {}); p.place(0, -48); p.setVisible(false); HIDDEN.push(p); }
}
let PIG = null;
function buildPigeons(root) {
  const bodyG = mergeGeometries([new THREE.SphereGeometry(.11, 10, 8).scale(1, .9, 1.55).toNonIndexed(), new THREE.SphereGeometry(.062, 8, 6).translate(0, .1, .15).toNonIndexed(), new THREE.ConeGeometry(.018, .05, 5).rotateX(Math.PI / 2).translate(0, .095, .23).toNonIndexed(), new THREE.BoxGeometry(.12, .02, .16).translate(0, .02, -.21).toNonIndexed()]);
  const wingG = new THREE.PlaneGeometry(.3, .14).translate(.15, 0, 0).rotateX(-Math.PI / 2);
  const n = 30, bm = new THREE.InstancedMesh(bodyG, std({ roughness: .8 }), n), wm = new THREE.InstancedMesh(wingG, std({ color: '#8d929a', roughness: .8, side: THREE.DoubleSide }), n * 2);
  bm.castShadow = true; root.add(bm, wm);
  const data = []; for (let i = 0; i < n; i++) { const a = MR(0, 6.28), r = MR(6, 13); data.push({ x: Math.cos(a) * r, z: Math.sin(a) * r, y: .21, yaw: MR(0, 6.28), st: 'ground', t: MR(0, 3), peck: 0, hop: 0 }); bm.setColorAt(i, new THREE.Color(mpick(['#7d838c', '#8e939a', '#6c727b', '#9aa0a6', '#c9c6c0', '#6b5a4c']))); }
  PIG = { bm, wm, data };
}
const _pm = new THREE.Matrix4();
function updatePigeons(dt, t) {
  if (!PIG) return; const { bm, wm, data } = PIG;
  data.forEach((d, i) => {
    if (d.st === 'ground') {
      d.t -= dt; d.peck = Math.max(0, d.peck - dt * 3); if (d.t < 0) { d.t = MR(.4, 2.2); if (Math.random() < .5) { d.yaw += MR(-1, 1); d.hop = .35; } else d.peck = 1; }
      if (d.hop > 0) { const st = Math.min(d.hop, dt * 1.2); d.x += Math.sin(d.yaw) * st; d.z += Math.cos(d.yaw) * st; d.hop -= st; }
      let threat = false; for (const p of PEDS) if (p.visible && Math.abs(p.pos.x - d.x) < 2.3 && Math.abs(p.pos.y - d.z) < 2.3) { threat = true; break; }
      if (viewMode === 'walk' && Math.hypot(camera.position.x - d.x, camera.position.z - d.z) < 3) threat = true;
      if (threat) { const a = MR(0, 6.28), r = MR(6, 13); d.st = 'fly'; d.fly = { x0: d.x, z0: d.z, x1: Math.cos(a) * r, z1: Math.sin(a) * r, t: 0, dur: MR(2.2, 3.4), h: MR(3, 6) }; d.yaw = Math.atan2(d.fly.x1 - d.x, d.fly.z1 - d.z); }
      d.y = .21 + (d.hop > 0 ? Math.abs(Math.sin(d.hop * 9)) * .05 : 0);
    } else { const f = d.fly; f.t += dt / f.dur; const k = Math.min(1, f.t); d.x = lerp(f.x0, f.x1, k); d.z = lerp(f.z0, f.z1, k); d.y = .21 + Math.sin(k * Math.PI) * f.h; if (k >= 1) { d.st = 'ground'; d.t = 1; } }
    _q.setFromEuler(_e.set(d.peck * .6, d.yaw, 0)); _pm.compose(_p.set(d.x, d.y, d.z), _q, _s.set(1, 1, 1)); bm.setMatrixAt(i, _pm);
    const flap = d.st === 'fly' ? Math.sin(t * 28 + i) * .9 : 0, show = d.st === 'fly' ? 1 : .001;
    for (const s of [-1, 1]) { _q.setFromEuler(_e.set(0, d.yaw + (s < 0 ? Math.PI : 0), s * flap * (s < 0 ? -1 : 1), 'YXZ')); _pm.compose(_p.set(d.x, d.y + .05, d.z), _q, _s.set(show, 1, show)); wm.setMatrixAt(i * 2 + (s < 0 ? 0 : 1), _pm); }
  });
  bm.instanceMatrix.needsUpdate = true; wm.instanceMatrix.needsUpdate = true;
}
function buildStatue() {
  const bronze = std({ color: '#e6e1d6', metalness: 0, roughness: .62 }), x = OSM.memorial[0], z = OSM.memorial[1]; // mármol blanco (Street View)
  if (HUM.ok) {
    const r = makeHuman({ female: false, h: 2.7, beard: true, noHair: true }); r.inner.traverse(m => { if (m.isMesh) { m.material = bronze; m.castShadow = true; } });
    r.acts.idle.time = .3; r.acts.walk.setEffectiveWeight(0); r.mixer.update(0); r.root.position.set(x, .212 + 5.82, z); r.root.rotation.y = Math.atan2(CDIR * 0 + .2, -1); scene.add(r.root); r.root.updateMatrixWorld(true);
    aim(r, 'RightArm', 'RightForeArm', sR * .35, -.45, .7); aim(r, 'RightForeArm', 'RightHand', sR * .15, -.1, 1);
    return;
  }
  const r = makeProc({ h: 2.7 }); r.root.traverse(o => { if (o.isMesh) o.material = bronze; }); r.root.position.set(x, .212 + 5.82, z); scene.add(r.root);
}
