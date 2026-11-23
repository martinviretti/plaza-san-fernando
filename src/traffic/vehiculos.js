/* ============================================================
   Vehículos (sentidos de circulación reales según OSM)
   ============================================================ */
const LANES = [
  { name: 'Constitución', axis: 'x', c: -(RC + LANEOFF), dir: -1 },
  { name: '3 de Febrero', axis: 'x', c: RC + LANEOFF, dir: 1 },
  { name: 'Madero', axis: 'z', c: RC + LANEOFF, dir: -1 },
  { name: 'Sarmiento', axis: 'z', c: -(RC + LANEOFF), dir: 1 }
];
const EXT = 300;
const INTS = []; for (const a of LANES.filter(l => l.axis === 'x')) for (const b of LANES.filter(l => l.axis === 'z')) INTS.push({ x: b.c, z: a.c, owner: null, t: 0 });
const lanePt = (L, t) => L.axis === 'x' ? new V3(t, 0, L.c) : new V3(L.c, 0, t);
class Path {
  constructor(pts) { this.p = pts; this.cum = [0]; for (let i = 1; i < pts.length; i++) this.cum.push(this.cum[i - 1] + pts[i].distanceTo(pts[i - 1])); this.len = this.cum[this.cum.length - 1]; this.i = 0; }
  sample(s, out, tan) { s = clamp(s, 0, this.len); let i = this.i; if (s < this.cum[i]) i = 0; while (i < this.p.length - 2 && this.cum[i + 1] < s) i++; this.i = i; const a = this.p[i], b = this.p[i + 1], L = (this.cum[i + 1] - this.cum[i]) || 1, k = (s - this.cum[i]) / L; out.lerpVectors(a, b, k); if (tan) tan.subVectors(b, a).normalize(); }
  at(s) { s = clamp(s, 0, this.len); let i = 0; while (i < this.p.length - 2 && this.cum[i + 1] < s) i++; const L = (this.cum[i + 1] - this.cum[i]) || 1; return new V3().lerpVectors(this.p[i], this.p[i + 1], (s - this.cum[i]) / L); }
}
function buildRoute(li, startT, maxTurns = 2) {
  let L = LANES[li], t = startT; const pts = [lanePt(L, t)]; let turns = 0;
  for (let guard = 0; guard < 8; guard++) {
    const cross = LANES.filter(o => o.axis !== L.axis).filter(o => (o.c - t) * L.dir > 6.5).sort((a, b) => (a.c - b.c) * L.dir);
    if (!cross.length) { pts.push(lanePt(L, L.dir * EXT)); break; }
    const O = cross[0];
    if (turns < maxTurns && Math.random() < .34) { const r = 6, ip = lanePt(L, O.c), p0 = lanePt(L, O.c - L.dir * r), p2 = lanePt(O, L.c + O.dir * r); pts.push(p0); for (let k = 1; k < 10; k++) { const u = k / 10; pts.push(new V3().addScaledVector(p0, (1 - u) * (1 - u)).addScaledVector(ip, 2 * (1 - u) * u).addScaledVector(p2, u * u)); } pts.push(p2); t = L.c + O.dir * r; L = O; turns++; }
    else t = O.c + L.dir * .1;
  }
  const P = new Path(pts); P.ints = []; P.zones = [];
  for (const I of INTS) { let s0 = null, s1 = null; for (let s = 0; s <= P.len; s += .5) { const q = P.at(s); const inside = Math.abs(q.x - I.x) < 4.6 && Math.abs(q.z - I.z) < 4.6; if (inside && s0 === null) s0 = s; if (inside) s1 = s; } if (s0 !== null) P.ints.push({ I, s0, s1 }); }
  CROSS.forEach((c, zi) => { const z = c.zone; for (let s = 0; s <= P.len; s += .5) { const q = P.at(s); if (q.x > z.x0 - .4 && q.x < z.x1 + .4 && q.z > z.z0 - .4 && q.z < z.z1 + .4) { P.zones.push({ zi, s0: s }); break; } } });
  return P;
}
const CAR_DIMS = { sedan: { L: 4.5, W: 1.8, Hb: .66, Hc: .6, Lc: 2.55, cOff: -.25, wr: .31, wb: 2.65 }, hatch: { L: 3.95, W: 1.74, Hb: .68, Hc: .64, Lc: 2.35, cOff: -.4, wr: .3, wb: 2.45 }, suv: { L: 4.55, W: 1.88, Hb: .84, Hc: .68, Lc: 2.75, cOff: -.3, wr: .36, wb: 2.7 }, pickup: { L: 5.3, W: 1.9, Hb: .88, Hc: .72, Lc: 2.3, cOff: .55, wr: .37, wb: 3.1 }, van: { L: 4.44, W: 1.83, Hb: .95, Hc: 1.0, Lc: 3.9, cOff: -.45, wr: .33, wb: 3.0 } };
const CAR_COLORS = ['#f2f2ee', '#f2f2ee', '#efefea', '#b9bdc0', '#a6abaf', '#c9ccce', '#6d7175', '#4c5155', '#1b1d20', '#151719', '#8a1f22', '#1f3b66', '#2d4a3a', '#c8b99a', '#7a2f2f', '#314e6e', '#d0d4d6'];
const CARG = {};
const MAT_GLASS = std({ color: '#0c1114', metalness: .3, roughness: .05, envMapIntensity: 1.6, side: THREE.DoubleSide }), MAT_TIRE = std({ color: '#151515', roughness: .9 }), MAT_RIM = std({ color: '#9ea2a5', metalness: .85, roughness: .32 }), MAT_TRIM = std({ color: '#1a1c1d', roughness: .6 });
const PAINT = new Map(); function paint(c) { if (!PAINT.has(c)) PAINT.set(c, new THREE.MeshPhysicalMaterial({ color: c, metalness: .45, roughness: .35, clearcoat: 1, clearcoatRoughness: .08 })); return PAINT.get(c); }
const HL_MAT = std({ color: '#f4f2ea', emissive: new THREE.Color('#fff4d8'), emissiveIntensity: .2, roughness: .2 });
const BEAM_MAT = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 });
// siluetas laterales (z hacia adelante, y arriba): techo de atrás hacia adelante; win = ventanilla lateral; ws/rw = índices del parabrisas y la luneta en el techo
const CAR_PROF = {
  sedan: { top: [[-2.25, .42], [-2.27, .8], [-2.18, .98], [-1.35, 1.02], [-.92, 1.41], [.32, 1.44], [1.06, 1.02], [2.08, .88], [2.25, .72], [2.25, .42]], ws: [6, 5], rw: [3, 4], win: [[-1.24, 1.05], [-.9, 1.36], [.3, 1.39], [.96, 1.05]], bp: -.28 },
  hatch: { top: [[-1.97, .42], [-1.99, .95], [-1.9, 1.34], [-1.74, 1.45], [.14, 1.48], [.86, 1.0], [1.8, .86], [1.97, .68], [1.97, .42]], ws: [5, 4], rw: [2, 3], win: [[-1.8, 1.03], [-1.68, 1.38], [.12, 1.42], [.78, 1.03]], bp: -.6 },
  suv: { top: [[-2.27, .48], [-2.29, 1.0], [-2.25, 1.55], [-2.04, 1.66], [.44, 1.68], [1.16, 1.15], [2.1, 1.02], [2.28, .8], [2.27, .48]], ws: [5, 4], rw: [2, 3], win: [[-2.08, 1.18], [-1.96, 1.58], [.4, 1.61], [1.06, 1.18]], bp: -.5 },
  pickup: { top: [[-2.65, .5], [-2.66, 1.1], [-.52, 1.1], [-.46, 1.75], [.84, 1.78], [1.46, 1.2], [2.5, 1.08], [2.66, .86], [2.65, .5]], ws: [5, 4], rw: [2, 3], win: [[-.38, 1.2], [-.38, 1.68], [.8, 1.7], [1.36, 1.2]], bp: .2, bed: [-2.55, -.6] },
  van: { top: [[-2.2, .45], [-2.22, 1.78], [-2.1, 1.85], [.9, 1.86], [1.56, 1.2], [2.1, 1.0], [2.22, .72], [2.2, .45]], ws: [4, 3], rw: null, win: [[.12, 1.22], [.12, 1.74], [.86, 1.76], [1.44, 1.22]], bp: null }
};
function carGeo(kind) {
  if (CARG[kind]) return CARG[kind]; const d = CAR_DIMS[kind], P = CAR_PROF[kind], bt = .05, W = d.W, yb = .24, R = d.wr + .07, NI = g => g.index ? g.toNonIndexed() : g;
  // contorno: techo de atrás hacia adelante, después la base de adelante hacia atrás con los pasaruedas
  const sh = new THREE.Shape(); P.top.forEach(([z, y], i) => i ? sh.lineTo(z, y) : sh.moveTo(z, y));
  const zf = P.top[P.top.length - 1][0], zr = P.top[0][0]; sh.lineTo(zf, yb);
  for (const wz of [d.wb / 2, -d.wb / 2]) { const a0 = Math.asin(clamp((yb - d.wr) / R, -1, 1)); sh.lineTo(wz + R * Math.cos(a0), yb); for (let k = 0; k <= 12; k++) { const a = a0 + (Math.PI - 2 * a0) * k / 12; sh.lineTo(wz + R * Math.cos(a), d.wr + R * Math.sin(a)); } }
  sh.lineTo(zr, yb); sh.lineTo(zr, P.top[0][1]);
  const body = new THREE.ExtrudeGeometry(sh, { depth: W - 2 * bt, bevelEnabled: true, bevelSize: .045, bevelThickness: bt, bevelSegments: 3, curveSegments: 4 });
  body.rotateY(-Math.PI / 2); body.translate(W / 2 - bt, 0, 0);
  const paintG = NI(body);
  // vidrios: laterales, parabrisas y luneta
  const glass = [];
  for (const s of [-1, 1]) {
    const ws = new THREE.Shape(); P.win.forEach(([z, y], i) => i ? ws.lineTo(z, y) : ws.moveTo(z, y));
    const g = new THREE.ShapeGeometry(ws); g.rotateY(-Math.PI / 2); g.translate(s * (W / 2 + .004), 0, 0); glass.push(NI(g));
  }
  const quad = (a, b, inset) => { const [z0, y0] = P.top[a], [z1, y1] = P.top[b], hw = W / 2 - inset, A = [z0 + (z1 - z0) * .06, y0 + (y1 - y0) * .06 + .06], Bq = [z0 + (z1 - z0) * .94, y0 + (y1 - y0) * .94 + .06], g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-hw, A[1], A[0], hw, A[1], A[0], hw, Bq[1], Bq[0], -hw, A[1], A[0], hw, Bq[1], Bq[0], -hw, Bq[1], Bq[0]], 3)); g.computeVertexNormals(); return g; };
  glass.push(quad(P.ws[0], P.ws[1], .16)); if (P.rw) glass.push(quad(P.rw[0], P.rw[1], .2));
  const cabin = mergeGeometries(glass.map(g => { for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); return g; }));
  // detalles oscuros: paragolpes, parrilla, espejos, burletes, manijas, juntas de puertas
  const T = [], B = (w, h, l, x, y, z) => T.push(new THREE.BoxGeometry(w, h, l).translate(x, y, z).toNonIndexed());
  const yF = P.top[P.top.length - 2][1], yR = P.top[1][1];
  B(W + .04, .2, .16, 0, .44, zf + .01); B(W + .04, .2, .16, 0, .44, zr - .01);
  B(W * .46, .16, .04, 0, Math.min(.72, yF - .16), zf + .03);
  const [wz0, wy0] = P.win[0], [wz3] = P.win[3];
  for (const s of [-1, 1]) { B(.2, .12, .09, s * (W / 2 + .07), P.win[3][1] + .1, wz3 - .08); B(.03, .05, W > 0 ? (wz3 - wz0) + .2 : 0, s * (W / 2 + .006), wy0 - .03, (wz0 + wz3) / 2); if (P.bp !== null) { B(.02, P.win[2][1] - wy0, .09, s * (W / 2 + .008), (wy0 + P.win[2][1]) / 2, P.bp); B(.025, .62, .012, s * (W / 2 + .006), wy0 - .36, P.bp + .02); B(.03, .03, .2, s * (W / 2 + .01), wy0 - .16, P.bp + .32); B(.03, .03, .2, s * (W / 2 + .01), wy0 - .16, P.bp - .8); } B(.025, .62, .012, s * (W / 2 + .006), wy0 - .36, wz3 - .05); B(.07, .1, .4, s * (W / 2 + .02), .3, 0); }
  if (P.bed) { B(W - .2, .02, P.bed[1] - P.bed[0], 0, 1.11, (P.bed[0] + P.bed[1]) / 2); }
  const trim = mergeGeometries(T);
  const fl = mergeGeometries([-1, 1].map(s => new THREE.BoxGeometry(.4, .13, .06).translate(s * (W / 2 - .3), yF - .1, zf - .01).toNonIndexed()));
  const rl = mergeGeometries([-1, 1].map(s => new THREE.BoxGeometry(.34, .16, .05).translate(s * (W / 2 - .24), yR - .14, zr + .005).toNonIndexed()));
  const plate = mergeGeometries([new THREE.BoxGeometry(.4, .13, .02).translate(0, .58, zf + .095).toNonIndexed(), new THREE.BoxGeometry(.4, .13, .02).translate(0, Math.max(.62, yR - .3), zr - .015).toNonIndexed()]);
  const wheel = mergeGeometries([new THREE.CylinderGeometry(d.wr, d.wr, .2, 20).rotateZ(Math.PI / 2).toNonIndexed(), new THREE.CylinderGeometry(d.wr * .62, d.wr * .62, .215, 14).rotateZ(Math.PI / 2).toNonIndexed()], true);
  return CARG[kind] = { paintG, cabin, trim, fl, rl, plate, wheel };
}
const MAT_PLATE = (() => { const c = document.createElement('canvas'); c.width = 128; c.height = 40; const g = c.getContext('2d'); g.fillStyle = '#f4f4f0'; g.fillRect(0, 0, 128, 40); g.fillStyle = '#1d3f95'; g.fillRect(0, 0, 128, 9); g.fillStyle = '#111'; g.font = 'bold 22px Arial'; g.textAlign = 'center'; g.fillText('AB 123 CD', 64, 33); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return std({ map: t, roughness: .5 }); })();
function makeCar(kind, color) {
  const d = CAR_DIMS[kind], G = carGeo(kind), root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const add = (g, m, cast = true) => { const x = new THREE.Mesh(g, m); x.castShadow = cast; x.receiveShadow = true; body.add(x); return x; };
  add(G.paintG, paint(color)); add(G.cabin, MAT_GLASS); add(G.trim, MAT_TRIM, false); add(G.fl, HL_MAT, false); add(G.plate, MAT_PLATE, false);
  const rm = std({ color: '#7a1010', emissive: new THREE.Color('#ff1a10'), emissiveIntensity: .3, roughness: .3 }); add(G.rl, rm, false);
  const wheels = [];
  for (const [x, z, front] of [[-d.W / 2 + .2, d.wb / 2, 1], [d.W / 2 - .2, d.wb / 2, 1], [-d.W / 2 + .2, -d.wb / 2, 0], [d.W / 2 - .2, -d.wb / 2, 0]]) { const piv = new THREE.Group(); piv.position.set(x, d.wr, z); root.add(piv); const w = new THREE.Mesh(G.wheel, [MAT_TIRE, MAT_RIM]); w.castShadow = false; piv.add(w); wheels.push({ piv, w, front }); }
  const beam = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 9).rotateX(-Math.PI / 2).translate(0, .03, d.L / 2 + 4.6), BEAM_MAT); beam.renderOrder = 3; beam.visible = false; root.add(beam);
  return { root, body, wheels, rm, d, beam };
}
const CARS = [], ALLCARS = [];
let carId = 0;
class Car {
  constructor(kind = pickKind(), color = mpick(CAR_COLORS)) { this.id = carId++; this.kind = kind; this.rig = makeCar(kind, color); this.len = this.rig.d.L; this.v = 0; this.s = 0; this.path = null; this.active = false; this.mode = 'drive'; this.pos = new V3(); this.hx = 1; this.hz = 0; this.yaw = 0; this.v0 = MR(8, 11); this.brake = 0; this.acc = 0; this.park = null; this.ignorePed = null; this.spot = null; this.tan = new V3(); this.steer = 0; scene.add(this.rig.root); this.rig.root.visible = false; CARS.push(this); ALLCARS.push(this); }
  lights(n) { HL_MAT.emissiveIntensity = .2 + n * 6; BEAM_MAT.opacity = n * .28; this.rig.rm.emissiveIntensity = (.3 + n * 1.6) + this.brake * 4; this.rig.beam.visible = n > .05 && (this.mode === 'drive' || this.mode === 'man'); }
  start(path, s = 0, v = 4) { this.path = path; this.s = s; this.v = v; this.active = true; this.mode = 'drive'; this.decided = false; this.rig.root.visible = true; path.sample(s, this.pos, this.tan); this.hx = this.tan.x; this.hz = this.tan.z; this.yaw = Math.atan2(this.hx, this.hz); this.render(0); }
  release() { for (const I of INTS) if (I.owner === this) I.owner = null; }
  despawn() { this.release(); this.active = false; this.rig.root.visible = false; if (this.park) { this.park.spot.reserved = false; this.park = null; } }
  update(dt, t) {
    if (!this.active || this.mode === 'parked') return;
    if (this.mode === 'man') { this.updateMan(dt, t); return; }
    let gap = 1e9, vl = 0;
    for (const o of CARS) { if (o === this || !o.active || o.mode === 'parked') continue; const rx = o.pos.x - this.pos.x, rz = o.pos.z - this.pos.z, ah = rx * this.hx + rz * this.hz; if (ah <= 0 || ah > 45) continue; if (Math.abs(rx * this.hz - rz * this.hx) > 1.9) continue; const g = ah - (this.len + o.len) / 2; if (g < gap) { gap = g; vl = o.mode === 'man' ? 0 : o.v * (o.hx * this.hx + o.hz * this.hz); } }
    for (const p of PEDS) { if (!p.visible || p === this.ignorePed) continue; const rx = p.pos.x - this.pos.x, rz = p.pos.y - this.pos.z, ah = rx * this.hx + rz * this.hz; if (ah <= 0 || ah > 16) continue; if (Math.abs(rx * this.hz - rz * this.hx) > 1.45) continue; const g = ah - this.len / 2 - 1.0; if (g < gap) { gap = g; vl = 0; } }
    if (viewMode === 'walk') { const rx = camera.position.x - this.pos.x, rz = camera.position.z - this.pos.z, ah = rx * this.hx + rz * this.hz; if (ah > 0 && ah < 16 && Math.abs(rx * this.hz - rz * this.hx) < 1.5) { const g = ah - this.len / 2 - 1.2; if (g < gap) { gap = g; vl = 0; } } }
    const P = this.path, front = this.s + this.len / 2, back = this.s - this.len / 2;
    for (const e of P.ints) { if (back > e.s1 + .5) { if (e.I.owner === this) e.I.owner = null; continue; } if (front < e.s0) { const d = e.s0 - front; if (e.I.owner && e.I.owner !== this) { if (t - e.I.t > 25) e.I.owner = null; else if (d - .3 < gap) { gap = d - .3; vl = 0; } } else if (!e.I.owner && d < 5 + this.v * 1.3) { e.I.owner = this; e.I.t = t; } } else if (!e.I.owner) { e.I.owner = this; e.I.t = t; } }
    for (const z of P.zones) { if (front < z.s0) { const d = z.s0 - front; if (d < 26 && zoneOccupied(z.zi) && d - .8 < gap) { gap = d - .8; vl = 0; } } }
    if (this.park) { const d = this.park.sStop - this.s, gp = d + 2.0; if (gp < gap) { gap = Math.max(.01, gp); vl = 0; } if (d < 1.0 && this.v < .35) { this.beginPark(t); return; } }
    const lim = Math.max(Math.abs(this.pos.x), Math.abs(this.pos.z)) < 62 ? 5.6 : this.v0;
    const a = 1.6, b = 2.6, s0 = 2.0, Tg = 1.1, v = this.v, sStar = s0 + Math.max(0, v * Tg + v * (v - vl) / (2 * Math.sqrt(a * b)));
    let acc = clamp(a * (1 - Math.pow(v / lim, 4) - Math.pow(sStar / Math.max(gap, .05), 2)), -9, a); if (gap < .3) acc = -9;
    this.acc = acc; this.v = Math.max(0, v + acc * dt); this.brake = lerp(this.brake, acc < -.6 || this.v < .05 ? 1 : 0, .2);
    this.s += this.v * dt; if (this.s >= P.len - .2) { this.despawn(); return; }
    P.sample(this.s, this.pos, this.tan); this.hx = this.tan.x; this.hz = this.tan.z; this.render(dt);
  }
  render(dt) {
    const prevYaw = this.yaw, target = Math.atan2(this.hx, this.hz); this.yaw = angLerp(this.yaw, target, dt ? 1 - Math.exp(-dt * 9) : 1);
    const yawRate = dt ? (((this.yaw - prevYaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI) / dt : 0; this.steer = lerp(this.steer, clamp(yawRate * .9 / Math.max(this.v, 1), -.55, .55), .2);
    const r = this.rig; r.root.position.set(this.pos.x, carY(this.pos.x, this.pos.z), this.pos.z); r.root.rotation.y = this.yaw; r.body.rotation.x = lerp(r.body.rotation.x, clamp(-this.acc * .006, -.03, .03), .15);
    for (const w of r.wheels) { w.w.rotation.x += this.v * dt / this.rig.d.wr; if (w.front) w.piv.rotation.y = this.steer; }
    r.rm.emissiveIntensity = (.3 + NIGHT * 1.6) + this.brake * 3.5; r.beam.visible = NIGHT > .05 && (this.mode === 'drive' || this.mode === 'man');
  }
  beginPark() { this.release(); const sp = this.park.spot; this.mode = 'man'; this.man = { t: 0, dur: 4.4, x0: this.pos.x, z0: this.pos.z, x1: sp.x, z1: sp.z, type: 'in' }; }
  beginPullOut() { this.mode = 'man'; this.man = { t: 0, dur: 3.8, x0: this.pos.x, z0: this.pos.z, x1: this.pos.x + CDIR * 6.5, z1: CLANE, type: 'out' }; if (this.spot) { this.spot.car = null; this.spot = null; } }
  updateMan(dt, t) {
    const m = this.man; m.t += dt; const k = clamp(m.t / m.dur, 0, 1), e = smooth(k), px = this.pos.x, pz = this.pos.z;
    this.pos.x = lerp(m.x0, m.x1, k); this.pos.z = lerp(m.z0, m.z1, e);
    const dx = this.pos.x - px, dz = this.pos.z - pz, sp = Math.hypot(dx, dz) / Math.max(dt, 1e-4); this.v = sp; if (sp > .05) { this.hx = dx / Math.hypot(dx, dz); this.hz = dz / Math.hypot(dx, dz); }
    this.brake = k > .85 ? 1 : 0; this.acc = 0; this.render(dt);
    if (k >= 1) {
      if (m.type === 'in') { const sp2 = this.park.spot; this.mode = 'parked'; this.v = 0; this.hx = CDIR; this.hz = 0; this.yaw = Math.atan2(CDIR, 0); this.render(0); this.spot = sp2; sp2.car = this; sp2.reserved = false; this.park = null; this.ignorePed = null; this.leaveAt = t + MR(55, 130); }
      else { this.start(buildRoute(0, this.pos.x), 0, 2.2); this.ignorePed = null; this.decided = true; }
    }
  }
}
function pickKind() { const r = Math.random(); return r < .38 ? 'sedan' : r < .66 ? 'hatch' : r < .82 ? 'suv' : r < .93 ? 'pickup' : 'van'; }
let TARGET_CARS = 14;
function entryClear(L) { const p = lanePt(L, -L.dir * EXT); return !CARS.some(c => c.active && c.pos.distanceTo(p) < 16); }
function spawnCar() { const order = [0, 1, 2, 3].sort(() => Math.random() - .5); for (const li of order) { const L = LANES[li]; if (!entryClear(L)) continue; let car = CARS.find(c => !c.active); if (!car) car = new Car(); car.v0 = MR(8, 11); car.start(buildRoute(li, -L.dir * EXT), 0, 8); return true; } return false; }
function drivingCount() { return CARS.filter(c => c.active && c.mode !== 'parked').length; }
let spawnT = 0;
function updateTraffic(dt, t) { for (const c of CARS) c.update(dt, t); spawnT -= dt; if (spawnT <= 0) { spawnT = MR(1.2, 3.2); if (drivingCount() < TARGET_CARS) spawnCar(); } }
function staticParked(x, z, yaw) { const c = new Car(); c.active = false; c.mode = 'static'; CARS.splice(CARS.indexOf(c), 1); c.rig.root.visible = true; c.rig.root.position.set(x, carY(x, z), z); c.rig.root.rotation.y = yaw; return c; }
function initTraffic() {
  for (const x of [-30, -18, -6, 22, 32]) staticParked(x, RC - PARKOFF, Math.PI / 2);
  for (const z of [-8, 6, 20, 32]) staticParked(RC - PARKOFF, z, Math.PI);
  for (const z of [-32, -18, 8, 24]) staticParked(-(RC - PARKOFF), z, 0);
  for (const sp of SPOTS) if (Math.random() < .55) { const c = new Car(); c.active = true; c.mode = 'parked'; c.pos.set(sp.x, 0, sp.z); c.hx = CDIR; c.hz = 0; c.yaw = Math.atan2(CDIR, 0); c.rig.root.visible = true; c.render(0); c.spot = sp; sp.car = c; c.leaveAt = MR(20, 120); }
  let n = 0, guard = 0;
  while (n < TARGET_CARS - 3 && guard++ < 200) { const li = Math.floor(Math.random() * 4), L = LANES[li], P = buildRoute(li, -L.dir * EXT), s = MR(200, Math.max(210, P.len - 60)), q = P.at(s); if (CARS.some(c => c.active && c.pos.distanceTo(q) < 14)) continue; const car = new Car(); car.start(P, s, MR(3, 6)); n++; }
}
