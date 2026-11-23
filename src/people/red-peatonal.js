/* ============================================================
   Red peatonal + sendas peatonales
   ============================================================ */
const NODES = [], EDGEZ = new Map(), EDGEW = new Map();
function node(x, z, o = {}) { NODES.push({ p: new V2(x, z), nb: [], ...o }); return NODES.length - 1; }
function link(a, b, zone = null, w = 1.3) { if (a === b) return; if (!NODES[a].nb.includes(b)) { NODES[a].nb.push(b); NODES[b].nb.push(a); } EDGEW.set(a + '|' + b, w); EDGEW.set(b + '|' + a, w); if (zone !== null) { EDGEZ.set(a + '|' + b, zone); EDGEZ.set(b + '|' + a, zone); } }
function findNode(x, z) { return NODES.findIndex(n => Math.abs(n.p.x - x) < .05 && Math.abs(n.p.y - z) < .05); }
function nodeAt(x, z, o) { const i = findNode(x, z); return i >= 0 ? i : node(x, z, o); }
function buildNetwork() {
  const mx = OSM.memorial[0], mz = OSM.memorial[1], cN = [];
  for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; cN.push(node(mx + Math.cos(a) * 12.8, mz + Math.sin(a) * 12.8)); }
  for (let k = 0; k < 8; k++) link(cN[k], cN[(k + 1) % 8], null, .8);
  const loopPt = k => { const a = k * Math.PI / 4, ca = Math.round(Math.cos(a) * 1e6) / 1e6, sa = Math.round(Math.sin(a) * 1e6) / 1e6; return k % 2 === 0 ? [Math.sign(ca) * LOOP, Math.sign(sa) * LOOP] : [Math.sign(ca) * LOOP, Math.sign(sa) * LOOP]; };
  const lN = [];
  for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, ca = Math.cos(a), sa = Math.sin(a); const x = Math.abs(ca) < .01 ? 0 : Math.sign(ca) * LOOP, z = Math.abs(sa) < .01 ? 0 : Math.sign(sa) * LOOP; lN.push(nodeAt(x, z)); }
  for (let k = 0; k < 8; k++) { link(lN[k], lN[(k + 1) % 8], null, 1.1); link(cN[k], lN[k], null, k % 2 ? 1.2 : 1.5); }
  for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, ca = Math.cos(a), sa = Math.sin(a); const x = Math.abs(ca) < .01 ? 0 : Math.sign(ca) * EP, z = Math.abs(sa) < .01 ? 0 : Math.sign(sa) * EP; link(lN[k], nodeAt(x, z), null, 1.3); }
  const defs = [['x', -41, -1], ['x', -1.1, -1], ['x', 41, -1], ['x', -41, 1], ['x', 41, 1], ['z', -41, 1], ['z', -26.6, 1], ['z', 41, 1], ['z', -41, -1], ['z', 41, -1]];
  for (const [ax, c, s] of defs) {
    let a, b, zone;
    if (ax === 'x') { a = nodeAt(c, s * EP); b = nodeAt(c, s * OW); zone = { x0: c - 1.6, x1: c + 1.6, z0: s < 0 ? -RO : RE, z1: s < 0 ? -RE : RO }; }
    else { a = nodeAt(s * EP, c); b = nodeAt(s * OW, c); zone = { x0: s < 0 ? -RO : RE, x1: s < 0 ? -RE : RO, z0: c - 1.6, z1: c + 1.6 }; }
    CROSS.push({ a, b, zone }); link(a, b, CROSS.length - 1, .9);
  }
  const peri = NODES.map((n, i) => i).filter(i => (Math.abs(Math.abs(NODES[i].p.x) - EP) < .1 && Math.abs(NODES[i].p.y) <= EP + .1) || (Math.abs(Math.abs(NODES[i].p.y) - EP) < .1 && Math.abs(NODES[i].p.x) <= EP + .1));
  const chain = (ids, key) => { const u = [...new Set(ids)].sort((p, q) => NODES[p].p[key] - NODES[q].p[key]); for (let i = 0; i < u.length - 1; i++) link(u[i], u[i + 1], null, .8); };
  chain(peri.filter(i => Math.abs(NODES[i].p.y + EP) < .1), 'x'); chain(peri.filter(i => Math.abs(NODES[i].p.y - EP) < .1), 'x');
  chain(peri.filter(i => Math.abs(NODES[i].p.x + EP) < .1), 'y'); chain(peri.filter(i => Math.abs(NODES[i].p.x - EP) < .1), 'y');
  const outer = (fixed, axis, extra) => { const ids = []; const pt = t => axis === 'x' ? [t, fixed] : [fixed, t]; for (const t of [-BLD, BLD, ...extra]) ids.push(nodeAt(...pt(t))); NODES.forEach((n, i) => { if ((axis === 'x' ? Math.abs(n.p.y - fixed) : Math.abs(n.p.x - fixed)) < .05 && Math.abs(axis === 'x' ? n.p.x : n.p.y) <= BLD + .1) ids.push(i); }); chain(ids, axis === 'x' ? 'x' : 'y'); };
  outer(-OW, 'x', [-30, -17, 18, 30]); outer(OW, 'x', [-20, 10, 33.5]); outer(OW, 'z', [10, 28]); outer(-OW, 'z', [-30, -6, 2.5, 20]);
  const door = (fx, fz, dx, dz) => { const a = findNode(fx, fz); if (a < 0) return; const b = node(fx + dx, fz + dz, { dead: true }); link(a, b, null, .5); };
  door(-1.1, -OW, 0, -6.2); door(OW, -26.6, 2.6, 0); door(33.5, OW, 0, 3.8); door(-30, -OW, 0, -1.6); door(-17, -OW, 0, -1.6); door(18, -OW, 0, -1.6); door(30, -OW, 0, -1.6); door(-20, OW, 0, 1.6); door(10, OW, 0, 1.6); door(OW, 10, 1.6, 0); door(OW, 28, 1.6, 0); door(-OW, -30, -1.6, 0); door(-OW, -6, -1.6, 0); door(-OW, 2.5, -1.6, 0); door(-OW, 20, -1.6, 0);
  for (const [x, z, dx, dz] of [[BLD, -OW, 0, -40], [-BLD, -OW, 0, -40], [BLD, OW, 0, 40], [-BLD, OW, 0, 40], [OW, -BLD, 40, 0], [OW, BLD, 40, 0], [-OW, -BLD, -40, 0], [-OW, BLD, -40, 0]]) { const a = findNode(x, z); if (a >= 0) { const b = node(x + dx, z + dz, { dead: true, far: true }); link(a, b); } }
  for (const x of [-33, -27, -21, -15, -8.5, 6, 12, 18, 24, 30]) SPOTS.push({ x, z: PARKZ, car: null, reserved: false });
}
function pickNext(i, prev) { const nb = NODES[i].nb; if (nb.length === 1) return nb[0]; const opts = nb.filter(n => n !== prev), w = opts.map(n => NODES[n].dead ? (NODES[n].far ? .25 : .35) : 1); let r = Math.random() * w.reduce((a, b) => a + b, 0); for (let k = 0; k < opts.length; k++) { r -= w[k]; if (r <= 0) return opts[k]; } return opts[0]; }
