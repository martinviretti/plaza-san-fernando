/* ============================================================
   Acumulador de geometría estática
   ============================================================ */
const BUCK = new Map();
const FRAME = [new THREE.Matrix4()];
const curM = () => FRAME[FRAME.length - 1];
function push(x, y, z, ry = 0, sx = 1, sy = 1, sz = 1) { const m = new THREE.Matrix4().makeRotationY(ry).multiply(new THREE.Matrix4().makeScale(sx, sy, sz)); m.setPosition(x, y, z); FRAME.push(curM().clone().multiply(m)); }
function pushM(m) { FRAME.push(m.clone()); }
function pop() { FRAME.pop(); }
const _c = new THREE.Color(), _tm = new THREE.Matrix4(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new V3(), _p = new V3();
function addGeo(key, geo, color, matrix = null, keepUV = false) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  _tm.copy(curM()); if (matrix) _tm.multiply(matrix);
  g.applyMatrix4(_tm);
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k);
  if (!g.attributes.normal) g.computeVertexNormals();
  const n = g.attributes.position.count;
  if (!keepUV || !g.attributes.uv) {
    const P = g.attributes.position.array, N = g.attributes.normal.array, uv = new Float32Array(n * 2), sc = UVS[key] || 1;
    for (let i = 0; i < n; i++) { const ax = Math.abs(N[i * 3]), ay = Math.abs(N[i * 3 + 1]), az = Math.abs(N[i * 3 + 2]), x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2]; let u, v; if (ay >= ax && ay >= az) { u = x; v = z; } else if (ax >= az) { u = z; v = y; } else { u = x; v = y; } uv[i * 2] = u * sc; uv[i * 2 + 1] = v * sc; }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  }
  _c.set(color || '#ffffff'); const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { col[i * 3] = _c.r; col[i * 3 + 1] = _c.g; col[i * 3 + 2] = _c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  if (!BUCK.has(key)) BUCK.set(key, []);
  BUCK.get(key).push(g);
}
const UBOX = new THREE.BoxGeometry(1, 1, 1).toNonIndexed();
function box(key, x, y0, z, w, h, d, color, rx = 0, ry = 0, rz = 0) { _p.set(x, y0 + h / 2, z); _q.setFromEuler(_e.set(rx, ry, rz)); _s.set(w, h, d); _m.compose(_p, _q, _s); addGeo(key, UBOX, color, _m); }
function cyl(key, x, y0, z, rt, rb, h, seg, color, open = false) { const g = new THREE.CylinderGeometry(rt, rb, h, seg, 1, open); _m.makeTranslation(x, y0 + h / 2, z); addGeo(key, g, color, _m); g.dispose(); }
function plane(key, cx, y, cz, w, d, color, ry = 0) { const g = new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2); _q.setFromEuler(_e.set(0, ry, 0)); _m.compose(_p.set(cx, y, cz), _q, _s.set(1, 1, 1)); addGeo(key, g, color, _m); g.dispose(); }
function shapeAt(key, shape, x, y0, zFront, depth, color, curveSeg = 10) { const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: curveSeg }); _m.makeTranslation(x, y0, zFront - depth); addGeo(key, g, color, _m); g.dispose(); }
function archShape(w, h) { const s = new THREE.Shape(), r = w / 2; s.moveTo(-r, 0); s.lineTo(r, 0); s.lineTo(r, h - r); s.absarc(0, h - r, r, 0, Math.PI, false); s.lineTo(-r, 0); return s; }
function arch(key, x, y0, zFront, w, h, depth, color) { shapeAt(key, archShape(w, h), x, y0, zFront, depth, color, 12); }
function triShape(w, h) { const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.lineTo(-w / 2, 0); return s; }
function torusArc(key, x, y, z, r, tube, color) { const g = new THREE.TorusGeometry(r, tube, 6, 22, Math.PI); _m.makeTranslation(x, y, z); addGeo(key, g, color, _m); g.dispose(); }
const UP = new V3(0, 1, 0);
function between(key, a, b, r0, r1, color, seg = 7) { const dir = new V3().subVectors(b, a), len = dir.length(); if (len < 1e-3) return; const g = new THREE.CylinderGeometry(r1, r0, len, seg, 1, false); g.translate(0, len / 2, 0); _q.setFromUnitVectors(UP, dir.normalize()); _m.compose(a, _q, _s.set(1, 1, 1)); addGeo(key, g, color, _m); g.dispose(); }
// FLUSH_HOLD: mientras es true, flush() no crea mallas y los baldes se siguen juntando (menos draw calls: G037/G035)
let FLUSH_HOLD = false;
function flush(parent) {
  if (FLUSH_HOLD) return;
  for (const [key, list] of BUCK) {
    const geo = mergeGeometries(list, false); list.forEach(g => g.dispose());
    const mesh = new THREE.Mesh(geo, M[key]); mesh.castShadow = !NOCAST.has(key); mesh.receiveShadow = true;
    if (key === 'frond') mesh.customDepthMaterial = M.frondDepth;
    mesh.matrixAutoUpdate = false; mesh.updateMatrix(); parent.add(mesh);
  }
  BUCK.clear();
}
function worldRect(x0, z0, x1, z1) { const pts = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([x, z]) => new V3(x, 0, z).applyMatrix4(curM())); const r = { x0: Math.min(...pts.map(p => p.x)), x1: Math.max(...pts.map(p => p.x)), z0: Math.min(...pts.map(p => p.z)), z1: Math.max(...pts.map(p => p.z)) }; COLL.push(r); return r; }
const loc2w = (x, z) => new V3(x, 0, z).applyMatrix4(curM());
