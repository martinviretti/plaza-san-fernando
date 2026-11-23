/* ============================================================
   Datos reales (OpenStreetMap, convertidos a metros locales)
   Sistema local: la grilla de calles alineada a los ejes.
   Constitución = -z · Madero = +x · 3 de Febrero = +z · Sarmiento = -x
   El norte real está girado 42,6° (ver PHI).
   ============================================================ */
const OSM = await (await fetch(new URL('data/osm.json', document.baseURI))).json();
const PHI = OSM.phi;
const w2l = (wx, wz) => { const c = Math.cos(-PHI), s = Math.sin(-PHI); return [wx * c - wz * s, wx * s + wz * c]; };
function inPoly(x, z, p) { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const xi = p[i][0], zi = p[i][1], xj = p[j][0], zj = p[j][1]; if (((zi > z) !== (zj > z)) && (x < (xj - xi) * (z - zi) / (zj - zi) + xi)) c = !c; } return c; }
function polyArea(p) { let a = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) a += p[j][0] * p[i][1] - p[i][0] * p[j][1]; return a / 2; }
function segDist(px, pz, ax, az, bx, bz) { const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1; const t = clamp(((px - ax) * dx + (pz - az) * dz) / L2, 0, 1); return Math.hypot(px - ax - dx * t, pz - az - dz * t); }
const ROADSEG = []; for (const r of OSM.roads) for (let i = 0; i < r.p.length - 1; i++) ROADSEG.push([r.p[i][0], r.p[i][1], r.p[i + 1][0], r.p[i + 1][1]]);
function roadDist(x, z) { let d = 1e9; for (const s of ROADSEG) { const v = segDist(x, z, s[0], s[1], s[2], s[3]); if (v < d) d = v; } return d; }
const OSMB = OSM.buildings.map(b => { const xs = b.p.map(q => q[0]), zs = b.p.map(q => q[1]); return { ...b, area: Math.abs(polyArea(b.p)), x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs), cx: xs.reduce((a, b) => a + b, 0) / xs.length, cz: zs.reduce((a, b) => a + b, 0) / zs.length }; });
const COLL = [];
function occupied(x, z, ignore = null) {
  for (const b of OSMB) { if (b === ignore || x < b.x0 || x > b.x1 || z < b.z0 || z > b.z1) continue; if (inPoly(x, z, b.p)) return true; }
  for (const r of COLL) if (x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1) return true;
  return false;
}

/* Medidas del entorno (metros) */
const RC = 48.96, RW = 3.8, RE = RC - RW, RO = RC + RW, PH = 43, BLD = 40.76, OW = 55.0, EP = 44.1, LOOP = 37.5, PITCH = 97.92, RING = RO;
const LANEOFF = 1.0, PARKOFF = 2.6, CDIR = -1, CLANE = -(RC + LANEOFF), PARKZ = -(RC - PARKOFF);
function rampY(m) { return m <= RING ? .15 : m >= RING + 3.5 ? 0 : .15 * (RING + 3.5 - m) / 3.5; }
function carY(x, z) { return rampY(Math.max(Math.abs(x), Math.abs(z))); }
function pedY(x, z) { return (Math.abs(x) < PH - .4 && Math.abs(z) < PH - .4) ? .2 : .15; }
function distPaths(x, z) {
  const r = Math.hypot(x, z), ax = Math.abs(x), az = Math.abs(z);
  return Math.min(ax - 2.1, az - 2.1, Math.abs(ax - LOOP) - 1.9 + (az > LOOP + 1.9 ? 99 : 0), Math.abs(az - LOOP) - 1.9 + (ax > LOOP + 1.9 ? 99 : 0), Math.abs(x - z) / Math.SQRT2 - 1.8, Math.abs(x + z) / Math.SQRT2 - 1.8, r - 14.3);
}
const BEDS = []; for (let k = 0; k < 8; k++) { const a = (k + .5) * Math.PI / 4; BEDS.push(new V2(Math.cos(a) * 24.5, Math.sin(a) * 24.5)); }
function inBed(x, z, pad = 0) { return BEDS.some(b => Math.hypot(b.x - x, b.y - z) < 2.5 + pad); }
