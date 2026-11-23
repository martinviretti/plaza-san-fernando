/* ============================================================
   Parroquia Nuestra Señora de Aránzazu (en su lote real de OSM)
   ============================================================ */
const NIGHT_SPOTS = [];
function buildChurch(root) {
  const ch = OSMB.find(b => b.t.building === 'church');
  const fx = ch ? (ch.x0 + ch.x1) / 2 : -1.1, fz = ch ? ch.z1 : -62.8, wide = ch ? (ch.x1 - ch.x0) : 21;
  const C = { wall: '#d6c9b0', trim: '#e6dcc8', dark: '#1d1916', door: '#5a3a22', roof: '#6f6a64', copper: '#c3b8a4' };
  push(fx, .15, fz, 0, wide / 31, 1, .95);
  for (let i = 0; i < 3; i++) box('polished', 0, 0, (2.4 - i * .65) / 2, 31, (i + 1) * .16, 2.4 - i * .65, '#b9b2a6');
  box('stucco', 0, 0, -24, 15, 17.5, 47, C.wall);
  const a = Math.atan(5.5 / 7.8);
  for (const s of [-1, 1]) box('roof', s * 3.85, 20.05, -24, 8.9, .3, 48, C.roof, 0, 0, -s * a);
  shapeAt('stucco', triShape(15, 5.4), 0, 17.5, -47, .5, C.wall);
  for (const s of [-1, 1]) {
    box('stucco', s * 10.6, 0, -25, 6.2, 10.5, 43, C.wall); box('roof', s * 10.6, 11.15, -25, 6.8, .25, 44, C.roof, 0, 0, -s * .3);
    push(s * 13.71, 0, 0, s * Math.PI / 2); for (let k = 0; k < 6; k++) { const lz = s * (7 + k * 6.5); lancet('stucco', lz, 3.2, .12, 1.9, 4.6, .12, C.trim); lancet('glass', lz, 3.4, .14, 1.3, 4.1, .02, '#2c3a40'); } pop();
    push(s * 7.51, 0, 0, s * Math.PI / 2); for (let k = 0; k < 6; k++) { const lz = s * (7 + k * 6.5); lancet('glass', lz, 12.6, .03, 1.2, 3.2, .02, '#2c3a40'); } pop();
  }
  // fachada neogótica (Street View feb 2017): cuerpo central con hastial agudo y aguja, pórtico de cuatro columnas, dos torres cuadradas con campanario de lancetas y chapitel
  const ST = C.wall, TR = C.trim, SP = C.copper;
  const pin = (x, y, z, h = 1.6, r = .24) => { box('stucco', x, y, z, r * 1.3, h * .35, r * 1.3, TR); cyl('stucco', x, y + h * .35, z, .02, r, h * .65, 4, TR); };
  box('stucco', 0, 0, -.8, 16, 18, 1.6, ST); shapeAt('stucco', triShape(16.6, 8.5), 0, 18, 0, 1.6, ST);
  const ga = Math.atan(8.5 / 8.3), gl = Math.hypot(8.3, 8.5);
  for (const s of [-1, 1]) { box('stucco', s * 4.15, 21.95, -.75, gl + .5, .45, 1.9, TR, 0, 0, -s * ga); for (let k = 1; k < 8; k++) { const t = k / 8; pin(s * (8.3 - t * 8.3), 18 + t * 8.5 + .1, .1, .7, .14); } pin(s * 8.1, 17.6, .1, 2.6, .32); }
  box('stucco', 0, 25.6, -1.4, 2.4, 3.6, 2.4, ST); for (let f = 0; f < 4; f++) { const fr = f * Math.PI / 2; push(Math.sin(fr) * 1.22, 0, -1.4 + Math.cos(fr) * 1.22, fr); lancet('dark', 0, 26.1, .02, .8, 2.4, .02, '#141210'); pop(); }
  cyl('stucco', 0, 29.2, -1.4, .04, 1.45, 7.5, 8, SP); for (const [px, pz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) pin(px * 1.15, 29.2, -1.4 + pz * 1.15, 1.8, .2);
  box('metal', 0, 36.6, -1.4, .12, 1.6, .12, '#2b2622'); box('metal', 0, 37.6, -1.4, .9, .12, .12, '#2b2622');
  box('stucco', 0, 8.8, .1, 16.4, .35, .5, TR); box('stucco', 0, 17.75, .15, 17.4, .45, .7, TR);
  for (const s of [-1, 1]) box('stucco', s * 7.75, .48, .1, .6, 17.3, .3, TR);
  // rosetón dentro de un arco ojival
  lancet('stucco', 0, 9.4, .14, 7.0, 8.4, .14, TR); lancet('dark', 0, 9.6, .15, 6.3, 7.9, .01, '#2a2622');
  { const g = new THREE.TorusGeometry(2.55, .26, 8, 40); _m.makeTranslation(0, 13.0, .3); addGeo('stucco', g, TR, _m); g.dispose(); }
  { const g = new THREE.CircleGeometry(2.4, 40); _m.makeTranslation(0, 13.0, .17); addGeo('rose', g, '#ffffff', _m, true); g.dispose(); }
  for (let k = 0; k < 12; k++) { const an = k / 12 * Math.PI * 2; box('stucco', Math.cos(an) * 1.6, 13.0 + Math.sin(an) * 1.6 - .05, .24, .1, 1.5, .08, TR, 0, 0, an + Math.PI / 2); }
  for (const s of [-1, 1]) { lancet('glass', s * 1.3, 10.0, .2, .9, 1.7, .02, '#2c3a40'); lancet('stucco', s * 5.0, 10.4, .12, 1.4, 3.6, .12, TR); lancet('glass', s * 5.0, 10.55, .14, .9, 3.2, .02, '#2c3a40'); }
  // puerta principal ojival
  lancet('stucco', 0, .48, .3, 4.6, 7.6, .3, TR); lancet('dark', 0, .48, .31, 3.6, 6.9, .02, C.dark); lancet('wood', 0, .48, .33, 2.9, 6.1, .02, C.door); box('wood', 0, .48, .345, .05, 5.2, .02, '#3e2716');
  // pórtico gris de cuatro columnas con balaustrada
  { const PG = '#b9b3a6';
    for (const x of [-5.6, -1.9, 1.9, 5.6]) { box('stucco', x, .48, 3.0, 1.0, .5, 1.0, PG); cyl('stucco', x, .98, 3.0, .38, .42, 5.2, 14, PG); box('stucco', x, 6.18, 3.0, .95, .35, .95, PG); }
    box('stucco', 0, 6.5, 1.65, 12.6, 1.0, 3.3, PG); box('stucco', 0, 7.5, 1.65, 12.9, .2, 3.5, '#c9c3b6');
    for (let x = -6.1; x <= 6.15; x += .38) box('stucco', x, 7.7, 3.2, .14, .6, .14, '#c9c3b6'); box('stucco', 0, 8.3, 3.2, 12.6, .14, .3, '#c9c3b6');
    box('polished', 0, .48, 1.75, 13, .02, 3.5, '#a9a397'); }
  // torres
  for (const s of [-1, 1]) {
    const tx = s * 11.6;
    box('stucco', tx, 0, -3.1, 7.2, 29.5, 7.2, ST);
    for (const cx of [-3.35, 3.35]) { box('stucco', tx + cx, .48, .55, .7, 14, .45, TR); box('stucco', tx + cx, 14.48, .45, .55, 14.5, .3, TR); }
    for (const y of [9.2, 18.2, 20.6]) box('stucco', tx, y, -3.1, 7.7, .4, 7.7, TR);
    lancet('stucco', tx, .48, .72, 3.2, 6.2, .22, TR); lancet('dark', tx, .48, .73, 2.5, 5.5, .02, C.dark); lancet('wood', tx, .48, .75, 2.1, 5.0, .02, C.door);
    lancet('stucco', tx, 11.0, .6, 1.8, 4.6, .1, TR); lancet('glass', tx, 11.2, .62, 1.2, 4.1, .02, '#2c3a40');
    for (let f = 0; f < 4; f++) { const fr = f * Math.PI / 2; push(tx + Math.sin(fr) * 3.62, 0, -3.1 + Math.cos(fr) * 3.62, fr); for (const o of [-1.3, 1.3]) { lancet('stucco', o, 21.4, .06, 1.9, 6.6, .08, TR); lancet('dark', o, 21.6, .07, 1.4, 6.1, .02, '#141210'); for (let k = 0; k < 6; k++) box('stucco', o, 22.2 + k * .8, .08, 1.35, .07, .1, '#a39c8e'); } cyl('stucco', 0, 21.6, .05, .14, .14, 5.0, 8, TR); pop(); }
    box('stucco', tx, 29.5, -3.1, 8.1, .55, 8.1, TR);
    for (let k = 0; k < 9; k++) for (const [ox, oz, w, d] of [[-3.6 + k * .9, 3.7, .35, .3], [-3.6 + k * .9, -3.7, .35, .3], [3.7, -3.6 + k * .9, .3, .35], [-3.7, -3.6 + k * .9, .3, .35]]) box('stucco', tx + ox, 30.05, -3.1 + oz, w, .55, d, TR);
    for (const [px, pz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) pin(tx + px * 3.55, 30.05, -3.1 + pz * 3.55, 3.4, .42);
    { const g = new THREE.CylinderGeometry(.04, 4.0, 9, 4).rotateY(Math.PI / 4); _m.makeTranslation(tx, 30.05 + 4.5, -3.1); addGeo('stucco', g, SP, _m); g.dispose(); } // techo piramidal corto (Street View)
    box('metal', tx, 39.0, -3.1, .14, 1.8, .14, '#2b2622'); box('metal', tx, 40.1, -3.1, 1.0, .14, .14, '#2b2622');
  }
  worldRect(-15.5, -48, 15.5, 2.4);
  for (const [lx, ly] of [[-11.6, 22], [0, 15], [11.6, 22]]) NIGHT_SPOTS.push({ from: loc2w(lx, 6.5).setY(.3), to: new V3(lx, ly, 0).applyMatrix4(curM()), power: lx ? 2.2 : 1.6, angle: .36, pen: 1 });
  pop();
  flush(root);
}
