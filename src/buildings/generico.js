/* ============================================================
   Edificios: plantas de OSM + fachadas con locales, carteles e interiores
   ============================================================ */
const WALLS = ['#e8dcc4', '#dccaa2', '#d9ab92', '#cbc7bd', '#ebe9e2', '#e3d39f', '#c58463', '#b9c2a8', '#b8c4ca', '#d7c2b0', '#efe5cf', '#a9a39a', '#e2c9b0', '#c9b8a0'];
const TRIMS = ['#f0e9dc', '#e2d6c1', '#d8ccb8', '#ece4d4'];
const FACADES = [];
function facadeDetail(lx, w, H, o) {
  const fh = 3.1, gh = 4.2, cx = lx + w / 2, floors = o.floors;
  const fac = { M: curM().clone(), x0: lx, x1: lx + w, shop: !!o.shop, near: !!o.near }; fac.inv = fac.M.clone().invert(); FACADES.push(fac);
  if (o.shop) {
    const sw = w - .9;
    box('metal', cx, 0, .04, sw + .2, 3.3, .1, '#2a2e2d');
    addWindow(cx, .15 + 1.45, .1, sw - .25, 2.9, o.bank ? 2 : 0, rnd() * 999);
    box('metal', cx, .14, .12, .06, 2.9, .04, '#2a2e2d');
    box('paint', cx, 3.32, .06, sw + .2, .72, .14, o.fascia || pick(['#3b3f40', '#5a4a3a', '#2e4048', '#6b5a48', '#40403a']));
    if (!o.lite && rnd() < .35) box('cloth', cx, 3.0, .62, sw, .05, 1.2, pick(['#8a2d28', '#25506e', '#2f5d3a', '#a1702c', '#5d3d5c', '#3c3c3c']), -.34);
    if (rnd() < .12) box('metal', cx, 1.6, .14, sw - .3, 1.4, .04, '#8f9390');
  } else {
    box('wood', lx + 1.3, 0, .05, 1.2, 2.6, .08, '#5a3d28'); box('stucco', lx + 1.3, 2.6, .06, 1.6, .25, .15, o.trim);
    const n = Math.max(1, Math.floor((w - 2.6) / 2.6)); for (let k = 0; k < n; k++) windowAt(lx + 2.6 + (k + .5) * (w - 2.6) / n, 1.1, 1.2, 2.0, o.style, o.trim, o.lite);
  }
  box('stucco', cx, gh - .2, .1, w, .22, .3, o.trim);
  const nW = Math.max(1, Math.floor((w - .8) / 2.8));
  for (let f = 1; f < floors; f++) {
    const y = gh + (f - 1) * fh;
    if (o.style === 'modern') {
      box('concrete', cx, y - .05, .65, w - .3, .18, 1.3, '#d9d6cf'); if (!o.lite) box('railGlass', cx, y + .13, 1.27, w - .4, 1.0, .03, '#ffffff');
      addWindow(cx, y + 1.4, .04, w - 1.0, 2.4, 1, rnd() * 999);
      for (let k = 0; k <= nW; k++) box('metal', lx + .5 + k * (w - 1) / nW, y + .2, .07, .07, 2.4, .05, '#3b4142');
    } else {
      for (let k = 0; k < nW; k++) windowAt(lx + (k + .5) * w / nW, y + .75, o.style === 'old' ? 1.15 : 1.45, o.style === 'old' ? 2.15 : 1.6, o.style, o.trim, o.lite);
      if (!o.lite && (o.style === 'old' || rnd() < .3) && f === 1) for (let k = 0; k < nW; k++) { const x = lx + (k + .5) * w / nW; box('stucco', x, y + .45, .35, 1.9, .12, .75, o.trim); box('metal', x, y + 1.35, .7, 1.9, .05, .04, '#262b2b'); for (let b = -.85; b <= .86; b += .17) box('metal', x + b, y + .57, .7, .03, .8, .03, '#262b2b'); }
      if (f < floors - 1) box('stucco', cx, y + fh - .15, .06, w, .14, .2, o.trim);
    }
  }
  box('stucco', cx, H - .65, .15, w + .06, .32, .5, o.trim);
}
function windowAt(x, y, ww, wh, style, trim, lite) {
  box('stucco', x, y - .12, .02, ww + .34, wh + .3, .08, trim);
  addWindow(x, y + wh / 2, .07, ww, wh, 1, rnd() * 999);
  box('stucco', x, y - .2, .14, ww + .5, .1, .3, trim);
  if (lite) return;
  if (style === 'old') {
    box('stucco', x, y + wh + .02, .12, ww + .6, .22, .24, trim);
    if (rnd() < .55) { const pc = pick(['#3f5b45', '#5a3f2a', '#6b6f68', '#40556a']); const op = rnd() < .5 ? 1 : .35; for (const s of [-1, 1]) box('paint', x + s * (ww / 2 + .26 * op), y, .1, .5 * op, wh, .05, pc); }
  }
}
function building(lx, w, depth, o) {
  const fh = 3.1, gh = 4.2, H = gh + (o.floors - 1) * fh + .6, cx = lx + w / 2, wk = o.brick ? 'brick' : 'stucco';
  box(wk, cx, 0, -depth / 2, w - .04, H, depth, o.brick ? '#ffffff' : o.color);
  facadeDetail(lx, w, H, o);
  box(wk, cx, H - .35, -.12, w, .6, .26, o.brick ? '#ffffff' : o.color);
  box('roofFlat', cx, H - .38, -depth / 2, w - .3, .06, depth - .5, '#8f8b84');
  if (!o.lite && rnd() < .55) { const tx = lx + R(1.2, w - 1.2), tz = -R(3, Math.max(3.2, depth - 3)); box('concrete', tx, H - .3, tz, 1.5, 1.25, 1.5, '#cfcac0'); }
  worldRect(lx, -depth, lx + w, .2);
}
function randomOpts(o = {}) {
  const r = rnd(); let style = 'mid', floors = RI(2, 4), shop = rnd() < (o.shops ?? .7), brick = false;
  if (r < .3) { style = 'old'; floors = RI(1, 2) + 1; } else if (r < .48) { style = 'modern'; floors = RI(6, 10); shop = rnd() < .5; } else if (r < .6) { brick = true; floors = RI(3, 5); }
  if (o.low && floors > 5) floors = RI(3, 5);
  return { floors, style, shop, brick, color: pick(WALLS), trim: pick(TRIMS), lite: !!o.lite, near: !!o.near };
}
// rellena un frente (en el marco actual: frente en z=0, hacia +z) dejando libre lo que ya está ocupado
function fillFront(len, opt) {
  const occ = x => { const a = loc2w(x, -3), b = loc2w(x, -.6); return occupied(a.x, a.z) || occupied(b.x, b.z); };
  let x = 0;
  while (x < len - 3) {
    if (occ(x + .5)) { x += 1; continue; }
    let free = 0; while (x + free < len && !occ(x + free + .5) && free < 16) free += 1;
    if (free < 3.5) { x += free + 1; continue; }
    let w = Math.min(free, R(7, 13)); if (free - w < 3.5) w = free;
    let dmax = 0; for (let d = 1; d <= 22; d++) { const p = loc2w(x + w / 2, -d); if (occupied(p.x, p.z)) break; dmax = d; }
    const depth = Math.min(R(12, 19), dmax - .3); if (depth < 5) { x += w; continue; }
    const o = randomOpts(opt); if (opt.lite) o.lite = true;
    building(x, w, depth, o); x += w;
  }
}
function edgeFrame(e) { const th = Math.atan2(e.nx, e.nz), lx = Math.cos(th), lz = -Math.sin(th); const dot = (e.c[0] - e.a[0]) * lx + (e.c[1] - e.a[1]) * lz; const st = dot >= 0 ? e.a : e.c; push(st[0], .15, st[1], th); }
function streetEdges(b) {
  const p = b.p, out = [];
  for (let i = 0; i < p.length; i++) {
    const a = p[i], c = p[(i + 1) % p.length], ex = c[0] - a[0], ez = c[1] - a[1], L = Math.hypot(ex, ez); if (L < 3) continue;
    let nx = ez / L, nz = -ex / L; const mx = (a[0] + c[0]) / 2, mz = (a[1] + c[1]) / 2;
    if (inPoly(mx + nx * .4, mz + nz * .4, p)) { nx = -nx; nz = -nz; }
    let hit = 0; for (let s = 1; s <= 14; s++) { const qx = mx + nx * s, qz = mz + nz * s; if (roadDist(qx, qz) < 4.2) { hit = s; break; } if (occupied(qx, qz, b)) break; }
    if (hit) out.push({ a, c, nx, nz, L, d: hit });
  }
  return out;
}
