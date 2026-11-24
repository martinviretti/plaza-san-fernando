let SCENEROOT = null;
function buildCity(root) {
  SCENEROOT = root;
  // las 4 veredas de la plaza y las esquinas comparten baldes: una malla por material en vez de una por vereda
  FLUSH_HOLD = true; build3deFebrero(); buildMadero(); buildSarmiento(); buildConstitucion(); buildCorners(); FLUSH_HOLD = false; flush(root);
  // 1) edificios mapeados en OSM
  for (const b of OSMB) {
    const t = b.t; if (t.building === 'church' || t.amenity === 'townhall') continue;
    if (b.cz > 55 && b.cz < 95 && b.cx > -26 && b.cx < 46) continue; // ya modelado desde Street View
    if (b.cx > 55 && b.cx < 115 && b.cz > -16 && b.cz < 46) continue; // Madero
    if (/galicia/i.test(t.name || '')) continue; // esquina modelada a mano
    if (b.cx < -55 && b.cx > -100 && b.cz > -45 && b.cz < 46) continue; // Sarmiento
    if (b.cz < -55 && b.cz > -140 && b.cx > -42 && b.cx < 46 && b.area > 1100) continue; // Constitución
    if (Math.max(Math.abs(b.cx), Math.abs(b.cz)) > 420) continue;
    const near = Math.max(Math.abs(b.cx), Math.abs(b.cz)) < 150;
    const edges = streetEdges(b);
    if (b.area > 1100) { for (const e of edges) { edgeFrame(e); fillFrontInPoly(b, e.L, { near, shops: near ? .8 : .5, lite: !near }); pop(); } continue; }
    const lv = +t['building:levels'] || (b.area < 140 ? RI(1, 2) : (rnd() < .12 && b.area < 900 ? RI(6, 9) : RI(2, 4)));
    const H = 4.2 + (lv - 1) * 3.1 + .6, col = pick(WALLS);
    const sh = new THREE.Shape(b.p.map(([x, z]) => new V2(x, -z)));
    { const g = new THREE.ExtrudeGeometry(sh, { depth: H, bevelEnabled: false }); g.rotateX(-Math.PI / 2); g.translate(0, .15, 0); addGeo('stucco', g, col); g.dispose(); }
    { const g = new THREE.ShapeGeometry(sh).rotateX(-Math.PI / 2); g.translate(0, H + .17, 0); addGeo('roofFlat', g, '#8f8b84'); g.dispose(); }
    const isBank = /bank/.test(t.amenity || ''), style = lv >= 6 ? 'modern' : pick(['mid', 'old', 'mid']);
    for (const e of edges) { if (e.L < 4) continue; edgeFrame(e); facadeDetail(.2, e.L - .4, H, { floors: lv, style, shop: near && lv < 6 ? true : rnd() < .4, bank: isBank, trim: pick(TRIMS), lite: !near, near }); pop(); }
  }
  flush(root);
  // 2) huecos del mapa sobre las cuatro calles de la plaza (edificios genéricos)
  const sides = [];
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
    if (!i && !j) continue; const cx = i * PITCH, cz = j * PITCH;
    sides.push({ line: cz - RC, ax: 'z', O: [cx + BLD, cz - BLD], ry: Math.PI }, { line: cz + RC, ax: 'z', O: [cx - BLD, cz + BLD], ry: 0 }, { line: cx - RC, ax: 'x', O: [cx - BLD, cz - BLD], ry: -Math.PI / 2 }, { line: cx + RC, ax: 'x', O: [cx + BLD, cz + BLD], ry: Math.PI / 2 });
  }
  const plazaSide = s => Math.abs(Math.abs(s.line) - RC) < .2;
  for (const s of sides.filter(plazaSide)) { push(s.O[0], .15, s.O[1], s.ry); fillFront(2 * BLD, { near: true, shops: .8 }); pop(); }
  flush(root);
  for (const s of sides.filter(s => !plazaSide(s))) { push(s.O[0], .15, s.O[1], s.ry); fillFront(2 * BLD, { lite: true, shops: .5 }); pop(); }
  flush(root);
  // 3) resto de la ciudad: volúmenes simples donde el mapa está vacío
  for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) {
    if (Math.abs(i) <= 1 && Math.abs(j) <= 1) continue;
    const cx = i * PITCH, cz = j * PITCH;
    for (const [O, ry] of [[[cx + BLD, cz - BLD], Math.PI], [[cx - BLD, cz + BLD], 0], [[cx - BLD, cz - BLD], -Math.PI / 2], [[cx + BLD, cz + BLD], Math.PI / 2]]) { push(O[0], .15, O[1], ry); farFront(2 * BLD); pop(); }
  }
  flush(root);
  // luminarias de calle
  // G047: frente a la Municipalidad no hay columna alta (mad_-36): ahí van los faroles de vereda
  for (const t of [-34, -12, 12, 34]) { streetLamp(t, -(RO + .6), 0, 1); streetLamp(t, RO + .6, 0, -1); if (t !== -34) streetLamp(RO + .6, t, -1, 0); streetLamp(-(RO + .6), t, 1, 0); }
  const mu = OSMB.find(b => b.t.amenity === 'townhall'), mz = mu ? (mu.z0 + mu.z1) / 2 : -26.6;
  for (const dz of [-8.2, -3.4, 3.4, 8.2]) farolVereda(RO + .45, mz + dz);
  flush(root);
}
function fillFrontInPoly(b, len, opt) {
  let x = .2;
  while (x < len - 3) {
    let w = Math.min(len - x - .2, R(6.5, 12.5)); if (len - x - w < 3.5) w = len - x - .2; if (w < 3) break;
    let dmax = 0; for (let d = 1; d <= 24; d++) { const p = loc2w(x + w / 2, -d); if (!inPoly(p.x, p.z, b.p)) break; const q = loc2w(x + w / 2, -d + .5); if (COLL.some(r => q.x > r.x0 && q.x < r.x1 && q.z > r.z0 && q.z < r.z1)) break; dmax = d; }
    const c1 = loc2w(x + .6, -1.5), c2 = loc2w(x + w - .6, -1.5);
    if (dmax >= 5 && !COLL.some(r => [c1, c2].some(q => q.x > r.x0 && q.x < r.x1 && q.z > r.z0 && q.z < r.z1))) { const o = randomOpts(opt); building(x, w, Math.min(R(12, 18), dmax - .3), o); }
    x += w;
  }
}
function farFront(len) {
  let x = 0;
  while (x < len - 4) {
    const w = Math.min(R(9, 20), len - x), d = R(14, 24), h = rnd() < .18 ? R(18, 34) : R(6, 15);
    const pts = [loc2w(x + w / 2, -d / 2), loc2w(x + 1, -1), loc2w(x + w - 1, -1)];
    if (pts.some(p => occupied(p.x, p.z))) { x += 4; continue; }
    farBox(x, -d, x + w, 0, h, pick(WALLS)); worldRect(x, -d, x + w, 0); x += w;
  }
}
function farBox(x0, z0, x1, z1, h, col) {
  const w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  for (const [px, pz, ry, L] of [[cx, z1, 0, w], [cx, z0, Math.PI, w], [x1, cz, Math.PI / 2, d], [x0, cz, -Math.PI / 2, d]]) { const g = new THREE.PlaneGeometry(L, h); _q.setFromEuler(_e.set(0, ry, 0)); _m.compose(_p.set(px, h / 2, pz), _q, _s.set(1, 1, 1)); addGeo('far', g, col, _m); g.dispose(); }
  box('roofFlat', cx, h - .1, cz, w, .3, d, '#8e8a83');
}
// carteles reales: cada comercio de OSM se ubica en la fachada más cercana
function placeSigns(root) {
  const list = OSM.pois.filter(p => Math.max(Math.abs(p.p[0]), Math.abs(p.p[1])) < 140 && !/townhall|place_of_worship|parking|bench/.test(p.k)).sort((a, b) => Math.hypot(...a.p) - Math.hypot(...b.p)).slice(0, 52);
  const seen = new Set(), PLACED = [];
  for (const poi of list) {
    const key = poi.n.toLowerCase(); if (seen.has(key)) continue; seen.add(key);
    if (XSIGNS.some(x => x.text.toUpperCase() === signText(poi))) continue; // G034: ya tiene cartel propio en la fachada (p. ej. Farmacia Traynor): no se duplica
    const pv = new V3(), cands = [];
    for (const f of FACADES) { pv.set(poi.p[0], 0, poi.p[1]).applyMatrix4(f.inv); if (pv.x < f.x0 - 6 || pv.x > f.x1 + 6 || pv.z > 10 || pv.z < -18) continue; const outside = Math.max(0, f.x0 - pv.x, pv.x - f.x1); cands.push({ f, x: pv.x, sc: Math.abs(pv.z) + outside * 1.5 + (f.shop ? 0 : 3) }); }
    cands.sort((a, b) => a.sc - b.sc);
    const text = signText(poi), [bg, fg] = signStyle(poi), h = .62; let done = null;
    for (const c of cands.slice(0, 4)) {
      const fw = c.f.x1 - c.f.x0;
      for (const wk of [1, .72]) {
        const w = clamp((text.length * .34 + 1.2) * wk, 1.8, Math.min(fw - .3, 7.5)); if (w < 1.8) continue;
        for (const dx of [0, 1, -1, 2, -2, 3, -3, 4, -4, 6, -6]) {
          const x = clamp(c.x + dx * (w / 2 + .3), c.f.x0 + w / 2 + .15, c.f.x1 - w / 2 - .15);
          if (!PLACED.some(p => p.f === c.f && Math.abs(p.x - x) < (p.w + w) / 2 + .15)) { done = { f: c.f, x, w }; break; }
        }
        if (done) break;
      }
      if (done) break;
    }
    if (!done) continue;
    const row = addSignRow(text, bg, fg, done.w / h);
    PLACED.push({ f: done.f, x: done.x, w: done.w, row, h, poi });
  }
  for (const x of XSIGNS) x.row = addSignRow(x.text, x.bg, x.fg, x.w / x.h);
  drawSigns();
  for (const x of XSIGNS) { pushM(x.M); const g = new THREE.PlaneGeometry(x.w, x.h); signUV(g, x.row); _m.makeTranslation(x.x, x.y, x.z); addGeo(x.bg === 'transparent' ? 'signsCut' : 'signs', g, '#ffffff', _m, true); g.dispose(); pop(); }
  for (const s of PLACED) {
    // G037: si la fachada tiene un kit de vidriera, el cartel cae sobre su faja; siempre como caja de luz con canto (no un plano pegado)
    const k = KITS.find(k => k.M.equals(s.f.M) && s.x >= k.x0 - .2 && s.x <= k.x1 + .2), y = k ? k.y : s.f.shop ? 3.34 : 3.6, z = k ? Math.max(k.z, .14) : s.f.shop ? .14 : .1;
    pushM(s.f.M); box('metal', s.x, y - s.h / 2 - .035, z + .045, s.w + .07, s.h + .07, .09, '#2c2e2f');
    const g = new THREE.PlaneGeometry(s.w, s.h); signUV(g, s.row); _m.makeTranslation(s.x, y, z + .095); addGeo('signs', g, '#ffffff', _m, true); g.dispose();
    if (/farmacia/i.test(s.poi.n)) { box('paint', s.x + s.w / 2 + .1, 3.6, .5, .1, .7, .7, '#13a65a'); }
    pop();
  }
  buildStreetSigns(root);
  flush(root);
  SIGN_LIST = PLACED.map(s => s.poi.n);
}
let SIGN_LIST = [];
// G047 (mad_-24, mad_-36): farol de vereda sobre el cordón, frente a la Municipalidad. Columna fina gris oscuro con base
// y collarín, y cabeza tipo farol: copa de vidrio que se abre hacia arriba, aro superior oscuro y remate. Alto ~4 m
// (medido con la base y el tope contra el horizonte de la cámara de Street View, ~2,5 m). Todo en los baldes metal/lamp.
function farolVereda(x, z, col = '#596163') {
  cyl('metal', x, .15, z, .085, .12, .5, 10, col); cyl('metal', x, .65, z, .07, .085, .1, 10, col);
  cyl('metal', x, .75, z, .045, .055, 2.6, 8, col); cyl('metal', x, 3.35, z, .08, .05, .12, 10, col);
  cyl('metal', x, 3.47, z, .05, .05, .06, 8, col); cyl('lamp', x, 3.53, z, .24, .07, .46, 12, '#ffffff', true);
  cyl('metal', x, 3.55, z, .035, .06, .2, 8, '#2c3133'); // portalámparas visto a través del vidrio
  cyl('metal', x, 3.99, z, .26, .26, .05, 14, col, true); cyl('metal', x, 4.04, z, .03, .26, .03, 14, col); cyl('metal', x, 4.07, z, 0, .03, .14, 6, col);
}
