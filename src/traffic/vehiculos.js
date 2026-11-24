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
const MAT_GLASS = std({ color: '#0c1114', metalness: .3, roughness: .05, envMapIntensity: 1.6, side: THREE.DoubleSide }), MAT_TIRE = std({ color: '#161616', roughness: .88 }), MAT_RIM = std({ color: '#b4b8bb', metalness: .9, roughness: .28 }), MAT_WHEEL = std({ vertexColors: true, metalness: .45, roughness: .5 }), MAT_TRIM = std({ color: '#141516', roughness: .45, side: THREE.DoubleSide }), MAT_CHROME = std({ color: '#e2e4e6', metalness: 1, roughness: .12 });
// G006: pintura metalizada con laca (clearcoat); blancos y negros lisos con poco metal, como los de flota
const PAINT = new Map(); function paint(c) { if (!PAINT.has(c)) { const l = new THREE.Color(c).getHSL({}).l, solid = l > .85 || l < .09; PAINT.set(c, new THREE.MeshPhysicalMaterial({ color: c, metalness: solid ? .08 : .55, roughness: solid ? .32 : .38, clearcoat: 1, clearcoatRoughness: .06 })); } return PAINT.get(c); }
const HL_MAT = std({ color: '#c3c8cc', metalness: .75, roughness: .1, emissive: new THREE.Color('#fff4d8'), emissiveIntensity: .2 });
const BEAM_MAT = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 });
// siluetas laterales (z hacia adelante, y arriba): techo de atrás hacia adelante; win = ventanilla lateral; ws/rw = índices del parabrisas y la luneta en el techo
const CAR_PROF = {
  sedan: { top: [[-2.25, .42], [-2.27, .8], [-2.18, .98], [-1.35, 1.02], [-.92, 1.41], [.32, 1.44], [1.06, 1.02], [2.08, .88], [2.25, .72], [2.25, .42]], ws: [6, 5], rw: [3, 4], win: [[-1.24, 1.05], [-.9, 1.36], [.3, 1.39], [.96, 1.05]], bp: -.28 },
  hatch: { top: [[-1.97, .42], [-1.99, .95], [-1.9, 1.34], [-1.74, 1.45], [.14, 1.48], [.86, 1.0], [1.8, .86], [1.97, .68], [1.97, .42]], ws: [5, 4], rw: [2, 3], win: [[-1.8, 1.03], [-1.68, 1.38], [.12, 1.42], [.78, 1.03]], bp: -.6 },
  suv: { top: [[-2.27, .48], [-2.29, 1.0], [-2.25, 1.55], [-2.04, 1.66], [.44, 1.68], [1.16, 1.15], [2.1, 1.02], [2.28, .8], [2.27, .48]], ws: [5, 4], rw: [2, 3], win: [[-2.08, 1.18], [-1.96, 1.58], [.4, 1.61], [1.06, 1.18]], bp: -.5 },
  pickup: { top: [[-2.65, .5], [-2.66, 1.1], [-.52, 1.1], [-.46, 1.75], [.84, 1.78], [1.46, 1.2], [2.5, 1.08], [2.66, .86], [2.65, .5]], ws: [5, 4], rw: [2, 3], win: [[-.38, 1.2], [-.38, 1.68], [.8, 1.7], [1.36, 1.2]], bp: .2, bed: [-2.55, -.6] },
  van: { top: [[-2.2, .45], [-2.22, 1.78], [-2.1, 1.85], [.9, 1.86], [1.56, 1.2], [2.1, 1.0], [2.22, .72], [2.2, .45]], ws: [4, 3], rw: null, win: [[.12, 1.22], [.12, 1.74], [.86, 1.76], [1.44, 1.22]], bp: null }
};
// G006: carrocería por secciones (loft) en vez de una silueta extruida de costados planos. Cada estación a lo largo del auto tiene una sección
// con bajo recogido, costado abombado, línea de cintura marcada, invernadero que se cierra hacia el techo (tumblehome) y techo curvo; en planta
// las puntas se redondean con una superelipse. Los pasaruedas se recortan en las secciones. Vidrios, burletes, ópticas, espejos, manijas y
// llantas de rayos se apoyan sobre esa superficie. Todo por tipo de auto se arma una vez (CARG) y se comparte entre los autos de ese tipo;
// por auto quedan las mismas mallas que antes (carrocería con grupos de material, ópticas, patente y ruedas).
const CAR_SE = 6;
function carGeo(kind) {
  if (CARG[kind]) return CARG[kind];
  const d = CAR_DIMS[kind], P = CAR_PROF[kind], W = d.W, hW = W / 2, yb = .27, AR = d.wr + .075;
  const NI = g => { g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); return g; };
  const zs = P.top.map(p => p[0]), zr = Math.min(...zs), zf = Math.max(...zs), zc = (zf + zr) / 2, hL = (zf - zr) / 2;
  // altura del techo/capó en z: envolvente superior de la silueta lateral
  const yTop = z => { let y = yb + .1; for (let i = 1; i < P.top.length; i++) { const [z0, y0] = P.top[i - 1], [z1, y1] = P.top[i], lo = Math.min(z0, z1), hi = Math.max(z0, z1); if (z < lo - 1e-4 || z > hi + 1e-4) continue; y = Math.max(y, hi - lo < 1e-3 ? Math.max(y0, y1) : y0 + (y1 - y0) * (z - z0) / (z1 - z0)); } return y; };
  const yBelt0 = P.win[0][1] - .03;
  const halfW = z => { const u = clamp(Math.abs(z - zc) / hL, 0, 1); return Math.max(.004, hW * Math.pow(1 - Math.pow(u, CAR_SE), 1 / CAR_SE)); };
  // sección (mitad derecha, de abajo hacia el techo) en la estación z
  const section = (z, arches = true) => {
    const hw = halfW(z), yt = yTop(z), yB = Math.min(yBelt0, yt - .1), g = clamp((yt - yBelt0) / .3, 0, 1), hr = hw * lerp(.9, .76, g);
    const S = [[hw * .82, yb], [hw * .965, yb + .09], [hw, yb + (yB - yb) * .45], [hw * .99, yB - .02], [hw * .955, yB + .03], [lerp(hw * .955, hr, .55), (yB + .03 + yt - .045) / 2], [hr, yt - .045], [hr * .92, yt - .012], [hr * .5, yt]];
    let yc = yb;
    if (arches) for (const wz of [d.wb / 2, -d.wb / 2]) { const dz = z - wz; if (Math.abs(dz) >= AR) continue; const ya = d.wr + Math.sqrt(AR * AR - dz * dz); for (let j = 0; j < 4; j++) if (S[j][1] < ya) { S[j][1] = Math.min(ya, S[4][1] - .01 * (4 - j)); S[j][0] = hw * lerp(.97, .99, j / 3); } yc = Math.max(yc, ya - .02); }
    return { S, yc, yt, yB, hw, hr };
  };
  const sideX = (z, y) => { const { S } = section(z, false); y = Math.min(y, S[S.length - 1][1] - .001); for (let j = 1; j < S.length; j++) { const [x0, y0] = S[j - 1], [x1, y1] = S[j]; if (y >= y0 && y <= y1 && y1 > y0) return x0 + (x1 - x0) * (y - y0) / (y1 - y0); } return S[2][0]; };
  const topY = (z, x) => { const { S, yt } = section(z, false), Q = S.slice(5).concat([[0, yt + .004]]); x = Math.abs(x); for (let j = 1; j < Q.length; j++) { const [x0, y0] = Q[j - 1], [x1, y1] = Q[j]; if (x <= x0 && x >= x1) return y0 + (y1 - y0) * (x0 - x) / Math.max(1e-4, x0 - x1); } return yt; };
  // malla de una grilla (a, b) → punto; la orienta para que mire hacia "out"
  const grid = (na, nb, f, out) => { const pos = [], idx = []; for (let i = 0; i <= na; i++) for (let j = 0; j <= nb; j++) { const p = f(i / na, j / nb); pos.push(p.x, p.y, p.z); } for (let i = 0; i < na; i++) for (let j = 0; j < nb; j++) { const a = i * (nb + 1) + j, b = a + 1, c = a + nb + 2, e = a + nb + 1; idx.push(a, b, c, a, c, e); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); const n = new V3().fromBufferAttribute(g.attributes.normal, Math.floor(pos.length / 6)); if (n.dot(out) < 0) { for (let k = 0; k < idx.length; k += 3) { const t = idx[k + 1]; idx[k + 1] = idx[k + 2]; idx[k + 2] = t; } g.setIndex(idx); g.computeVertexNormals(); } return NI(g); };
  // --- carrocería (loft) ---
  const NS = 60, pos = [], idx = [];
  let NR = 0;
  for (let i = 0; i < NS; i++) {
    const z = zc - Math.cos(Math.PI * i / (NS - 1)) * hL, { S, yc, yt } = section(z), ring = [[0, yc]].concat(S, [[0, yt + .004]], S.slice().reverse().map(([x, y]) => [-x, y]));
    NR = ring.length; for (const [x, y] of ring) pos.push(x, y, z);
  }
  // luneta: en la cola las estaciones son densas, así que se marca sobre la misma malla (caras de la parte trasera por encima de la cintura)
  const rz0 = P.rw ? zr - .01 : 0, rz1 = P.rw ? Math.max(P.top[P.rw[0]][0], P.top[P.rw[1]][0]) : 0, rzA = P.rw ? Math.min(P.top[P.rw[0]][0], P.top[P.rw[1]][0]) : 0, steep = P.rw && Math.abs(P.top[P.rw[1]][1] - P.top[P.rw[0]][1]) > 1.4 * Math.abs(P.top[P.rw[1]][0] - P.top[P.rw[0]][0]) || kind === 'hatch' || kind === 'suv';
  const IDX = [[], [], []], V = (k, c) => pos[k * 3 + c];
  for (let i = 0; i < NS - 1; i++) for (let j = 0; j < NR; j++) {
    const a = i * NR + j, b = i * NR + (j + 1) % NR, c = (i + 1) * NR + (j + 1) % NR, e = (i + 1) * NR + j;
    let grp = 0;
    if (P.rw && steep) {
      const x = (V(a, 0) + V(b, 0) + V(c, 0) + V(e, 0)) / 4, y = (V(a, 1) + V(b, 1) + V(c, 1) + V(e, 1)) / 4, z = (V(a, 2) + V(c, 2)) / 2, lo = steep ? rz0 : rzA - .02, hw = halfW(z);
      if (z > lo && z < rz1 + .03 && y > yBelt0 + .02 && Math.abs(x) < hw * .8) grp = z < rz1 - .03 && y > yBelt0 + .07 && y < yTop(z) + .01 && Math.abs(x) < hw * .7 && (steep || z > rzA + .03) ? 1 : 2;
    }
    IDX[grp].push(a, b, c, a, c, e);
  }
  const loft = new THREE.BufferGeometry(); loft.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); loft.setIndex(IDX.flat()); loft.computeVertexNormals();
  const part = k => { const g = new THREE.BufferGeometry(); g.setAttribute('position', loft.attributes.position); g.setAttribute('normal', loft.attributes.normal); g.setIndex(IDX[k]); return NI(g); };
  const PAINT_L = [part(0)], GLASS_L = IDX[1].length ? [part(1)] : [], BLACK_L = IDX[2].length ? [part(2)] : [], CHROME_L = [], LIGHT_F = [], LIGHT_R = [];
  const box = (L, w, h, l, x, y, z, ry = 0, rx = 0) => L.push(NI(new THREE.BoxGeometry(w, h, l).rotateX(rx).rotateY(ry).translate(x, y, z)));
  // --- vidrios laterales con burlete negro alrededor y parante B negro ---
  const [wr0, wr1, wf1, wf0] = P.win, cz = (wr0[0] + wr1[0] + wf1[0] + wf0[0]) / 4, cy = (wr0[1] + wr1[1] + wf1[1] + wf0[1]) / 4;
  const quadPt = (u, v, grow) => { const zb = lerp(wr0[0], wf0[0], u), yb0 = lerp(wr0[1], wf0[1], u), zt = lerp(wr1[0], wf1[0], u), yt0 = lerp(wr1[1], wf1[1], u); let z = lerp(zb, zt, v), y = lerp(yb0, yt0, v); const dz = z - cz, dy = y - cy, k = Math.hypot(dz, dy); z += dz / k * grow; y += dy / k * grow; return [z, y]; };
  for (const s of [-1, 1]) {
    for (const [L, grow, off] of [[BLACK_L, .035, .004], [GLASS_L, -.005, .008]]) L.push(grid(12, 5, (u, v) => { const [z, y] = quadPt(u, v, grow); return new V3(s * (sideX(z, y) + off), y, z); }, new V3(s, 0, 0)));
    // parante B negro brillante: tira que sigue la curva del invernadero, por encima del vidrio
    if (P.bp !== null) { const y0 = P.win[0][1] - .01, y1 = lerp(wr1[1], wf1[1], .5) + .02; BLACK_L.push(grid(1, 6, (u, v) => { const y = lerp(y0, y1, v), z = P.bp + (u - .5) * .1; return new V3(s * (sideX(z, y) + .011), y, z); }, new V3(s, 0, 0))); }
    // burlete/moldura cromada de cintura bajo la ventanilla
    for (let k = 0; k < 6; k++) { const za = lerp(wr0[0], wf0[0], k / 6), zb2 = lerp(wr0[0], wf0[0], (k + 1) / 6), zm = (za + zb2) / 2, y = lerp(wr0[1], wf0[1], (k + .5) / 6) - .035; box(CHROME_L, .016, .022, zb2 - za + .01, s * (sideX(zm, y) + .006), y, zm); }
  }
  // --- parabrisas y luneta: siguen la curva del techo ---
  const roofGlass = (iA, iB, inset) => {
    const za = Math.min(P.top[iA][0], P.top[iB][0]), zb = Math.max(P.top[iA][0], P.top[iB][0]);
    for (const [L, grow, off, wk] of [[BLACK_L, .04, .004, .97], [GLASS_L, -.005, .008, .9]]) L.push(grid(10, 8, (u, v) => { const z = lerp(za + inset - grow, zb - inset + grow, u), { hr } = section(z, false), x = (v * 2 - 1) * hr * wk; return new V3(x, topY(z, x) + off, z); }, new V3(0, 1, 0)));
    return [za, zb];
  };
  const [wsa, wsb] = roofGlass(P.ws[0], P.ws[1], .05); if (P.rw && !steep) roofGlass(P.rw[0], P.rw[1], .05);
  // limpiaparabrisas apoyados al pie del parabrisas
  for (const s of [-1, 1]) { const z = wsb - .1, x = s * .3 - .15, y = topY(z, x) + .025; box(BLACK_L, .55, .018, .025, x, y, z, s * .12); }
  // --- frente: ópticas en las esquinas, parrilla con barra cromada, toma inferior, logo; atrás: faros, difusor ---
  const zAt = (x, front, y) => { const a = hW * (y < yBelt0 - .1 ? .995 : .97), u = Math.pow(Math.max(0, 1 - Math.pow(Math.min(.999, Math.abs(x) / a), CAR_SE)), 1 / CAR_SE); return zc + (front ? 1 : -1) * u * hL; };
  const yawAt = (x, front) => { const a = hW, u = Math.pow(Math.max(0, 1 - Math.pow(Math.min(.999, Math.abs(x) / a), CAR_SE)), 1 / CAR_SE), nx = Math.sign(x) * Math.pow(Math.abs(x) / a, CAR_SE - 1) / a, nz = (front ? 1 : -1) * Math.pow(u, CAR_SE - 1) / hL; return Math.atan2(nx, nz); };
  const yF = yTop(zf - .12), yR = yTop(zr + .12);
  for (const s of [-1, 1]) {
    // óptica delantera: lente clara + bisel negro, siguiendo la esquina redondeada
    for (const t of [0, 1]) { const x = s * lerp(hW * .58, hW * .86, t), y = yF - .12 - t * .02, z = zAt(x, true, y); LIGHT_F.push(NI(new THREE.BoxGeometry(.26, .12 - t * .02, .03).rotateY(yawAt(x, true)).translate(x, y, z - .004))); box(BLACK_L, .28, .15, .04, x, y, z - .03, yawAt(x, true)); }
    // faro trasero envolvente
    for (const t of [0, 1]) { const x = s * lerp(hW * .6, hW * .88, t), y = Math.min(yR - .13, yBelt0 - .1), z = zAt(x, false, y); LIGHT_R.push(NI(new THREE.BoxGeometry(.22, .11, .04).rotateY(yawAt(x, false)).translate(x, y, z + .012))); }
    // espejo: carcasa del color de la carrocería, vidrio hacia atrás y brazo negro
    { const z = wf0[0] - .06, y = wf0[1] + .07, xb = sideX(z, y), x = s * (xb + .13); PAINT_L.push(NI(new THREE.SphereGeometry(1, 12, 8).scale(.11, .065, .055).translate(x, y, z))); GLASS_L.push(NI(new THREE.BoxGeometry(.18, .095, .006).translate(x, y, z - .05))); box(BLACK_L, .12, .03, .05, s * (xb + .05), y - .03, z + .01); }
    // manijas cromadas
    for (const z of P.bp !== null ? [P.bp + .3, P.bp - .62] : [wf0[0] - .35]) { if (P.bed && z < P.bed[1]) continue; const y = P.win[0][1] - .14; box(CHROME_L, .028, .032, .18, s * (sideX(z, y) + .012), y, z); }
    // juntas de puertas (líneas oscuras finas que siguen la curva del costado)
    for (const z of P.bp !== null ? [P.bp + .03, wf0[0] + .06].concat(P.rw && kind !== 'hatch' && kind !== 'pickup' ? [P.bp - .95] : kind === 'hatch' ? [P.bp - .85] : []) : [wf0[0] + .06]) for (let k = 0; k < 4; k++) { const ya = lerp(yb + .14, P.win[0][1] - .03, k / 4), yb2 = lerp(yb + .14, P.win[0][1] - .03, (k + 1) / 4), ym = (ya + yb2) / 2; box(BLACK_L, .008, yb2 - ya + .005, .012, s * (sideX(z, ym) + .002), ym, z); }
    // guardabarros: forro negro dentro de cada pasaruedas
    for (const wz of [d.wb / 2, -d.wb / 2]) BLACK_L.push(NI(new THREE.CylinderGeometry(AR - .01, AR - .01, .34, 16, 1, true, Math.PI / 2 - 1.25, 2.5).rotateZ(Math.PI / 2).translate(s * (hW - .2), d.wr, wz)));
  }
  box(BLACK_L, W * .34, .13, .05, 0, yF - .13, zf - .005); box(CHROME_L, W * .34, .02, .055, 0, yF - .07, zf); box(CHROME_L, .09, .06, .03, 0, yF - .13, zf + .03);
  box(BLACK_L, W * .62, .1, .05, 0, yb + .1, zf - .01); box(BLACK_L, W * .7, .09, .05, 0, yb + .09, zr + .01);
  if (P.bed) box(BLACK_L, W - .2, .02, P.bed[1] - P.bed[0], 0, yTop((P.bed[0] + P.bed[1]) / 2) + .01, (P.bed[0] + P.bed[1]) / 2);
  const all = [PAINT_L, GLASS_L, BLACK_L, CHROME_L].map(L => mergeGeometries(L));
  const bodyG = mergeGeometries(all, true);
  const fl = mergeGeometries(LIGHT_F), rl = mergeGeometries(LIGHT_R);
  const plate = mergeGeometries([new THREE.BoxGeometry(.4, .13, .02).translate(0, yb + .25, zAt(0, true, .5) + .005).toNonIndexed(), new THREE.BoxGeometry(.4, .13, .02).translate(0, Math.max(yb + .3, Math.min(yR - .32, yBelt0 - .2)), zAt(0, false, .5) - .005).toNonIndexed()]);
  // --- rueda: cubierta con perfil redondeado (torno) + llanta de 5 rayos con ventanas (extrusión) en las dos caras + maza ---
  const wr = d.wr, tp = [[wr * .66, -.1], [wr * .92, -.105], [wr, -.06], [wr, .06], [wr * .92, .105], [wr * .66, .1]].map(([r, y]) => new V2(r, y));
  const tire = [NI(new THREE.LatheGeometry(tp, 16).rotateZ(Math.PI / 2)), NI(new THREE.CircleGeometry(wr * .64, 14).rotateY(Math.PI / 2).translate(.06, 0, 0))];
  const rimS = new THREE.Shape(); rimS.absarc(0, 0, wr * .64, 0, Math.PI * 2, false);
  for (let k = 0; k < 5; k++) { const a0 = k * 1.2566 + .2, a1 = a0 + .82, r0 = wr * .2, r1 = wr * .54, h = new THREE.Path(); h.moveTo(Math.cos(a0) * r0, Math.sin(a0) * r0); h.absarc(0, 0, r1, a0, a1, false); h.lineTo(Math.cos(a1) * r0, Math.sin(a1) * r0); h.absarc(0, 0, r0, a1, a0, true); rimS.holes.push(h); }
  const rimF = new THREE.ExtrudeGeometry(rimS, { depth: .025, bevelEnabled: false, curveSegments: 3 });
  const rim = [NI(rimF.rotateY(Math.PI / 2).translate(.088, 0, 0)), NI(new THREE.CylinderGeometry(wr * .14, wr * .16, .03, 10).rotateZ(Math.PI / 2).translate(.112, 0, 0))]; // solo la cara de afuera: las ruedas izquierdas se espejan (scale.x = -1)
  // un solo material por rueda (color por vértice): 4 draw calls menos por auto (rendimiento G006)
  const tint = (g, hex) => { const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
  const wheel = mergeGeometries([tint(mergeGeometries(tire), '#161616'), tint(mergeGeometries(rim), '#b4b8bb')]);
  return CARG[kind] = { bodyG, fl, rl, plate, wheel };
}
const MAT_PLATE = (() => { const c = document.createElement('canvas'); c.width = 128; c.height = 40; const g = c.getContext('2d'); g.fillStyle = '#f4f4f0'; g.fillRect(0, 0, 128, 40); g.fillStyle = '#1d3f95'; g.fillRect(0, 0, 128, 9); g.fillStyle = '#111'; g.font = 'bold 22px Arial'; g.textAlign = 'center'; g.fillText('AB 123 CD', 64, 33); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return std({ map: t, roughness: .5 }); })();
function makeCar(kind, color) {
  const d = CAR_DIMS[kind], G = carGeo(kind), root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const add = (g, m, cast = true) => { const x = new THREE.Mesh(g, m); x.castShadow = cast; x.receiveShadow = true; body.add(x); return x; };
  add(G.bodyG, [paint(color), MAT_GLASS, MAT_TRIM, MAT_CHROME]); add(G.fl, HL_MAT, false); add(G.plate, MAT_PLATE, false);
  const rm = std({ color: '#7a1010', emissive: new THREE.Color('#ff1a10'), emissiveIntensity: .3, roughness: .3 }); add(G.rl, rm, false);
  const wheels = [];
  for (const [x, z, front] of [[-d.W / 2 + .2, d.wb / 2, 1], [d.W / 2 - .2, d.wb / 2, 1], [-d.W / 2 + .2, -d.wb / 2, 0], [d.W / 2 - .2, -d.wb / 2, 0]]) { const piv = new THREE.Group(); piv.position.set(x, d.wr, z); root.add(piv); const w = new THREE.Mesh(G.wheel, MAT_WHEEL); w.castShadow = false; if (x < 0) w.scale.x = -1; piv.add(w); wheels.push({ piv, w, front }); }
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
