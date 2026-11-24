/* ============================================================
   Municipalidad (Madero 1218, 2 plantas según OSM)
   ============================================================ */
let FLAG_POS = null;
function buildMuni(root) {
  const mu = OSMB.find(b => b.t.amenity === 'townhall');
  const fx = mu ? mu.x0 : 58, cz = mu ? (mu.z0 + mu.z1) / 2 : -26.6, wide = mu ? (mu.z1 - mu.z0) : 27, deep = mu ? (mu.x1 - mu.x0) : 19;
  const C = { wall: '#e8dfcd', trim: '#f2ebde', base: '#b9ad97', win: '#26313a' };
  push(fx, .15, cz, -Math.PI / 2, wide / 44.4, 1, deep / 28);
  // ventana de planta baja (Street View ago 2024, mad_-24 y mad_-36): arco de medio punto con moldura y clave, abanico vidriado con rayos y persianas blancas cerradas
  const archWin = (x, zf) => {
    // (el marco escala x por wide/44,4 ≈ 0,6: los anchos van compensados para que la proporción quede como en la foto)
    box('stucco', x, 1.1, zf + .24, 2.8, .12, .35, C.trim); arch('stucco', x, 1.1, zf + .14, 3.1, 4.15, .14, C.trim); arch('dark', x, 1.22, zf + .15, 2.3, 3.75, .02, '#20262b');
    const sp = 3.82; arch('glass', x, sp, zf + .17, 2.15, 1.07, .02, C.win); box('stucco', x, sp - .05, zf + .18, 2.25, .07, .03, '#f4f2ec');
    for (let k = 1; k < 5; k++) { const a = k / 5 * Math.PI; box('stucco', x + Math.cos(a) * .52, sp + Math.sin(a) * .52 - .52, zf + .18, .05, 1.04, .02, '#f4f2ec', 0, 0, a - Math.PI / 2); }
    box('paint', x, 1.22, zf + .17, 2.15, 2.55, .03, '#ecebe6'); box('dark', x, 1.22, zf + .19, .04, 2.55, .01, '#9a9890');
    for (let y = 1.32; y < 3.7; y += .14) box('paint', x, y, zf + .19, 2.08, .035, .02, '#d2d0c9');
    box('stucco', x, 4.95, zf + .2, .34, .45, .2, C.trim);
  };
  box('stucco', 0, 0, -14, 44, 13.6, 28, C.wall); box('stucco', 0, 0, .15, 44.4, 1.1, .5, C.base);
  box('stucco', 0, 6.7, .12, 44.4, .35, .45, C.trim); box('stucco', 0, 13.3, .25, 45.2, .6, 1.0, C.trim); box('stucco', 0, 13.9, -.1, 44.6, .3, .45, C.wall);
  for (let x = -22; x <= 22; x += .5) box('stucco', x, 14.2, .12, .16, .62, .16, C.trim);
  box('stucco', 0, 14.82, .12, 44.6, .16, .5, C.trim); for (let x = -21.6; x <= 21.6; x += 5.4) box('stucco', x, 13.9, .12, .5, 1.1, .5, C.trim);
  box('stucco', 0, 0, 1.0, 13, 15.2, 2.0, '#efe6d6'); box('stucco', 0, 15.0, 1.1, 13.6, .45, 2.4, C.trim); shapeAt('stucco', triShape(13.8, 2.8), 0, 15.45, 2.2, 2.4, C.trim);
  { const g = new THREE.CylinderGeometry(.75, .75, .14, 24).rotateX(Math.PI / 2); _m.makeTranslation(0, 16.5, 2.25); addGeo('metal', g, '#8c6a3c', _m); g.dispose(); }
  // pórtico (Street View ago 2024, mad_-24 y mad_-36): a cada lado de la puerta, dos columnas lisas una detrás de otra, cada una sobre su pedestal alto; se entra a nivel de vereda, sin escalinata
  for (const x of [-3.6, 3.6]) for (const z of [2.6, 4.25]) {
    box('stucco', x, 0, z, 1.75, .25, 1.5, C.base); box('stucco', x, .25, z, 1.55, 1.0, 1.3, C.trim); box('stucco', x, 1.25, z, 1.7, .14, 1.45, C.trim);
    cyl('stucco', x, 1.39, z, .36, .42, 4.9, 16, C.trim); box('stucco', x, 6.29, z, 1.15, .2, .95, C.trim); box('stucco', x, 6.49, z, 1.25, .21, 1.05, C.trim);
  }
  box('stucco', 0, 6.7, 3.45, 9.0, .75, 3.3, C.trim); box('stucco', 0, 7.45, 3.45, 9.3, .18, 3.5, C.trim);
  for (let x = -4.2; x <= 4.21; x += .42) box('stucco', x, 7.63, 5.0, .13, .7, .13, C.trim); box('stucco', 0, 8.33, 5.0, 9.0, .12, .26, C.trim);
  for (const s of [-1, 1]) { for (let z = 2.2; z < 4.9; z += .38) box('stucco', s * 4.4, 7.63, z, .13, .7, .13, C.trim); box('stucco', s * 4.4, 8.33, 3.5, .26, .12, 3.2, C.trim); }
  box('polished', 0, 0, 3.6, 7.0, .03, 3.2, '#a9a397');
  arch('stucco', 0, 0, 2.06, 4.0, 5.5, .06, C.trim); arch('dark', 0, 0, 2.08, 3.4, 5.2, .02, '#1a1714'); arch('wood', 0, 0, 2.1, 2.8, 4.8, .02, '#4a2f1d');
  for (const x of [-4.9, 4.9]) archWin(x, 2.0);
  // G034 (mad_-24): carpintería blanca de las ventanas del primer piso: marco, dos hojas con parteluz, banderola y dos travesaños
  // por hoja (tres vidrios). El marco escala x por ≈0,6: los anchos en x van compensados.
  const carp = (x, y0, z, w, h) => { const K = '#eeece6', bx = .11, by = .065;
    for (const s of [-1, 1]) box('paint', x + s * (w / 2 - bx / 2), y0, z, bx, h, .05, K); box('paint', x, y0, z, w, by, .05, K); box('paint', x, y0 + h - by, z, w, by, .05, K);
    box('paint', x, y0, z + .01, bx * .8, h * .8, .05, K); const yb = y0 + h * .8; box('paint', x, yb, z, w, by, .05, K);
    for (const f of [1 / 3, 2 / 3]) box('paint', x, y0 + h * .8 * f, z, w, by * .6, .04, K); };
  for (const x of [-3.2, 0, 3.2]) { box('stucco', x, 8.4, 2.02, 1.7, 3.6, .1, C.trim); box('glassLit', x, 8.6, 2.08, 1.2, 3.2, .04, C.win); carp(x, 8.6, 2.12, 1.2, 3.2); box('stucco', x, 12.15, 2.05, 2.1, .25, .4, C.trim); }
  for (const x of [-19.5, -15.5, -11.5, 11.5, 15.5, 19.5]) {
    archWin(x, .02);
    box('stucco', x, 8.0, .05, 1.9, 3.7, .2, C.trim); box('glassLit', x, 8.2, .16, 1.35, 3.2, .05, C.win); carp(x, 8.2, .21, 1.35, 3.2); box('stucco', x, 11.9, .12, 2.3, .26, .45, C.trim);
    for (const s of [-1, 1]) box('paint', x + s * 1.55, 8.15, .2, 1.1, 3.25, .05, '#ecebe6'); // persianas abiertas contra la pared
    for (let b = -1.25; b <= 1.26; b += .36) { box('stucco', x + b, 7.89, .95, .2, .14, .2, C.trim); cyl('stucco', x + b, 8.03, .95, .07, .11, .48, 8, C.trim); }
  }
  // balcón corrido del primer piso (Street View ago 2024, mad_-24): losa con ménsulas, paños de balaustres frente a cada ventana y antepecho macizo entre ellas
  for (const sg of [-1, 1]) {
    box('stucco', sg * 14.35, 7.6, .55, 15.7, .29, 1.1, C.trim); box('stucco', sg * 14.35, 8.51, .98, 15.7, .16, .34, C.trim);
    for (const [a, b] of [[-22.2, -20.85], [-18.15, -16.85], [-14.15, -12.85], [-10.15, -6.5]]) box('stucco', sg * (a + b) / 2, 7.89, .95, b - a, .62, .26, C.trim);
    for (let x = 7; x <= 22; x += 1.0) box('stucco', sg * x, 7.25, .25, .2, .35, .5, C.trim);
  }
  for (const x of [-21.6, -7.5, 7.5, 21.6]) box('stucco', x, 1.1, .2, .9, 12.2, .3, C.trim);
  // buñado de la planta baja: fajas horizontales entre las ventanas
  for (const [a, b] of [[-22.2, -21.05], [-17.95, -17.05], [-13.95, -13.05], [-9.95, -6.5]]) for (const sg of [-1, 1]) for (let y = 1.1; y < 6.4; y += .5) box('stucco', sg * (a + b) / 2, y, .06, b - a, .44, .12, C.wall);
  FLAG_POS = new V3(0, 18.0, -4).applyMatrix4(curM()); cyl('metal', 0, 15.2, -4, .05, .07, 7.5, 8, '#d7d7d2');
  worldRect(-22.5, -28, 22.5, 4.8);
  NIGHT_SPOTS.push({ from: loc2w(0, 9).setY(.3), to: new V3(0, 8, 0).applyMatrix4(curM()), power: 2.2, angle: .55 });
  pop();
  flush(root);
}
