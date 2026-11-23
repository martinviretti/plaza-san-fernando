/* ============================================================
   Municipalidad (Madero 1218, 2 plantas según OSM)
   ============================================================ */
let FLAG_POS = null;
function buildMuni(root) {
  const mu = OSMB.find(b => b.t.amenity === 'townhall');
  const fx = mu ? mu.x0 : 58, cz = mu ? (mu.z0 + mu.z1) / 2 : -26.6, wide = mu ? (mu.z1 - mu.z0) : 27, deep = mu ? (mu.x1 - mu.x0) : 19;
  const C = { wall: '#e8dfcd', trim: '#f2ebde', base: '#b9ad97', win: '#26313a' };
  push(fx, .15, cz, -Math.PI / 2, wide / 44.4, 1, deep / 28);
  box('stucco', 0, 0, -14, 44, 13.6, 28, C.wall); box('stucco', 0, 0, .15, 44.4, 1.1, .5, C.base);
  box('stucco', 0, 6.7, .12, 44.4, .35, .45, C.trim); box('stucco', 0, 13.3, .25, 45.2, .6, 1.0, C.trim); box('stucco', 0, 13.9, -.1, 44.6, .3, .45, C.wall);
  for (let x = -22; x <= 22; x += .5) box('stucco', x, 14.2, .12, .16, .62, .16, C.trim);
  box('stucco', 0, 14.82, .12, 44.6, .16, .5, C.trim); for (let x = -21.6; x <= 21.6; x += 5.4) box('stucco', x, 13.9, .12, .5, 1.1, .5, C.trim);
  box('stucco', 0, 0, 1.0, 13, 15.2, 2.0, '#efe6d6'); box('stucco', 0, 15.0, 1.1, 13.6, .45, 2.4, C.trim); shapeAt('stucco', triShape(13.8, 2.8), 0, 15.45, 2.2, 2.4, C.trim);
  { const g = new THREE.CylinderGeometry(.75, .75, .14, 24).rotateX(Math.PI / 2); _m.makeTranslation(0, 16.5, 2.25); addGeo('metal', g, '#8c6a3c', _m); g.dispose(); }
  for (const x of [-4.3, -1.45, 1.45, 4.3]) { box('stucco', x, 1.1, 2.75, 1.1, .4, 1.1, C.trim); cyl('stucco', x, 1.5, 2.75, .34, .4, 4.9, 16, C.trim); box('stucco', x, 6.4, 2.75, 1.05, .3, 1.05, C.trim); }
  box('stucco', 0, 6.7, 2.6, 11.2, .75, 1.6, C.trim); box('stucco', 0, 7.45, 2.6, 11.2, .18, 1.7, C.trim);
  for (let x = -5.3; x <= 5.3; x += .42) box('stucco', x, 7.63, 3.3, .13, .7, .13, C.trim); box('stucco', 0, 8.33, 3.3, 11.2, .12, .26, C.trim);
  box('polished', 0, 0, 3.6, 12, .37, 2.2, '#b9b2a6'); box('polished', 0, .37, 3.3, 11.4, .37, 1.6, '#b9b2a6'); box('polished', 0, .74, 3.1, 11, .37, 1.2, '#b9b2a6');
  arch('dark', 0, 1.1, 2.01, 3.4, 4.9, .02, '#1a1714'); arch('wood', 0, 1.1, 2.03, 2.8, 4.5, .02, '#4a2f1d');
  for (const x of [-3.2, 3.2]) { box('stucco', x, 1.9, 2.02, 1.7, 3.6, .1, C.trim); box('glass', x, 2.1, 2.08, 1.2, 3.2, .04, C.win); }
  for (const x of [-3.2, 0, 3.2]) { box('stucco', x, 8.4, 2.02, 1.7, 3.6, .1, C.trim); box('glassLit', x, 8.6, 2.08, 1.2, 3.2, .04, C.win); box('stucco', x, 12.15, 2.05, 2.1, .25, .4, C.trim); }
  for (const x of [-19.5, -15.5, -11.5, 11.5, 15.5, 19.5]) {
    box('stucco', x, 1.6, .05, 2.0, 3.9, .2, C.trim); box('glass', x, 1.8, .16, 1.45, 3.4, .05, C.win); box('stucco', x, 5.55, .1, 2.5, .28, .5, C.trim); shapeAt('stucco', triShape(2.6, .5), x, 5.83, .35, .5, C.trim);
    box('stucco', x, 8.0, .05, 1.9, 3.7, .2, C.trim); box('glassLit', x, 8.2, .16, 1.35, 3.2, .05, C.win); box('stucco', x, 11.9, .12, 2.3, .26, .45, C.trim);
    box('stucco', x, 7.75, .55, 2.4, .14, 1.0, C.trim); box('metal', x, 8.6, 1.02, 2.3, .06, .05, '#23282a'); for (let b = -1.1; b <= 1.1; b += .22) box('metal', x + b, 7.89, 1.02, .035, .72, .035, '#23282a');
  }
  for (const x of [-21.6, -7.5, 7.5, 21.6]) box('stucco', x, 1.1, .2, .9, 12.2, .3, C.trim);
  FLAG_POS = new V3(0, 18.0, -4).applyMatrix4(curM()); cyl('metal', 0, 15.2, -4, .05, .07, 7.5, 8, '#d7d7d2');
  worldRect(-22.5, -28, 22.5, 4.8);
  NIGHT_SPOTS.push({ from: loc2w(0, 9).setY(.3), to: new V3(0, 8, 0).applyMatrix4(curM()), power: 2.2, angle: .55 });
  pop();
  flush(root);
}
