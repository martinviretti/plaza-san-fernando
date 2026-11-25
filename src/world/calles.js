/* ============================================================
   Calles, veredas, bolardos, sendas, carteles de calle
   ============================================================ */
const CROSS = [], SPOTS = [];
function buildGround(root) {
  plane('asphalt', 0, 0, 0, 1400, 1400, '#ffffff');
  for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) {
    if (i === 0 && j === 0) continue;
    const cx = i * PITCH, cz = j * PITCH, near = Math.abs(i) <= 1 && Math.abs(j) <= 1;
    box('concrete', cx, 0, cz, 2 * RE, .15, 2 * RE, '#bdb7ac');
    if (near) plane('granite', cx, .151, cz, 2 * RE, 2 * RE, '#b4827e'); // G048 (arte): vainillas terracota de las veredas (mad_-24)
  }
  // calles que rodean la plaza, a nivel de vereda: adoquín en Constitución, Sarmiento y Madero; asfalto en 3 de Febrero
  // G057 (mad_-24, con_36): Madero frente a la plaza es adoquín gris sin línea central (OSM decía asfalto; manda la foto)
  box('concrete', 0, 0, -RC, 2 * RO, .15, 2 * RW, '#9c8f86'); plane('pavers', 0, .152, -RC, 2 * RO, 2 * RW, '#ffffff');
  box('concrete', 0, 0, RC, 2 * RO, .15, 2 * RW, '#9c8f86'); plane('asphalt', 0, .152, RC, 2 * RO, 2 * RW, '#ffffff');
  box('concrete', RC, 0, 0, 2 * RW, .15, 2 * RE, '#9c8f86'); plane('pavers', RC, .152, 0, 2 * RW, 2 * RE, '#ffffff');
  box('concrete', -RC, 0, 0, 2 * RW, .15, 2 * RE, '#9c8f86'); plane('pavers', -RC, .152, 0, 2 * RW, 2 * RE, '#ffffff');
  // G057 (con_36): Madero al sur de Constitución sigue de adoquín, sin línea. Supuesto: hasta la esquina siguiente (la foto no deja ver más allá)
  const MAD_SUR = PITCH + RE;
  plane('pavers', RC, .02, -(RO + 3.1 + MAD_SUR) / 2, 2 * RW, MAD_SUR - RO - 3.1, '#ffffff');
  const ang = Math.atan(.15 / 3.5);
  for (const s of [-1, 1]) for (const lane of [-RC, RC]) {
    const kx = lane < 0 ? 'pavers' : 'asphalt', kz = 'pavers'; // las rampas de Sarmiento y Madero son parte del tramo elevado de adoquín
    const g1 = new THREE.PlaneGeometry(3.6, 2 * RW).rotateX(-Math.PI / 2); _q.setFromEuler(_e.set(0, 0, -s * ang)); _m.compose(_p.set(s * (RO + 1.75), .075, lane), _q, _s.set(1, 1, 1)); addGeo(kx, g1, '#ffffff', _m);
    const g2 = new THREE.PlaneGeometry(2 * RW, 3.6).rotateX(-Math.PI / 2); _q.setFromEuler(_e.set(s * ang, 0, 0)); _m.compose(_p.set(lane, .075, s * (RO + 1.75)), _q, _s.set(1, 1, 1)); addGeo(kz, g2, '#ffffff', _m);
  }
  for (const c of CROSS) {
    const z = c.zone, alongX = (z.x1 - z.x0) > (z.z1 - z.z0);
    if (!alongX) { for (let k = z.z0 + .5; k < z.z1 - .3; k += 1.0) plane('marking', (z.x0 + z.x1) / 2, .158, k, 3.0, .5, '#eeeae0'); }
    else { for (let k = z.x0 + .5; k < z.x1 - .3; k += 1.0) plane('marking', k, .158, (z.z0 + z.z1) / 2, .5, 3.0, '#eeeae0'); }
  }
  for (const sp of SPOTS) { plane('marking', sp.x - 3, .157, sp.z, .1, 2.1, '#e8e3d8'); plane('marking', sp.x + 3, .157, sp.z, .1, 2.1, '#e8e3d8'); }
  plane('marking', -1.5, .157, PARKZ - 1.05, 69, .1, '#e8e3d8');
  const crossNear = (x, z) => CROSS.some(c => x > c.zone.x0 - 1.1 && x < c.zone.x1 + 1.1 && z > c.zone.z0 - 1.1 && z < c.zone.z1 + 1.1);
  // G047 (mad_-24, mad_-36, con_12): bolardos de fundición gris oscuro, cilindro recto de ~0,25 m de diámetro y ~0,7 m de alto con tope en cúpula baja
  const domo = new THREE.SphereGeometry(.12, 10, 3, 0, Math.PI * 2, 0, Math.PI / 2); domo.scale(1, .45, 1);
  for (let t = -41; t <= 41; t += 2.4) for (const s of [-1, 1]) for (const e of [RE - .2, RO + .2]) for (const [x, z] of [[t, s * e], [s * e, t]]) {
    if (crossNear(x, z)) continue; cyl('metal', x, .15, z, .12, .125, .62, 10, '#7f8789', true); _m.makeTranslation(x, .77, z); addGeo('metal', domo, '#7f8789', _m);
  }
  domo.dispose();
  for (const s of [-1, 1]) for (let t = RO + 6; t < 400; t += 6) {
    plane('marking', s * t, .012, -RC, 3, .12, '#d9d5c8'); plane('marking', s * t, .012, RC, 3, .12, '#d9d5c8');
    plane('marking', -RC, .012, s * t, .12, 3, '#d9d5c8');
    if (s > 0 || t > MAD_SUR + 2) plane('marking', RC, .012, s * t, .12, 3, '#d9d5c8'); // G057: sin línea en el tramo de adoquín
  }
  // carteles de calle en las cuatro esquinas de la plaza (nombres reales)
  for (const [sx, sz] of [[1, -1], [-1, -1], [1, 1], [-1, 1]]) {
    const x = sx * (RE - .55), z = sz * (RE - .55), nx = sz < 0 ? 'CONSTITUCIÓN' : '3 DE FEBRERO', nz = sx > 0 ? 'MADERO' : 'SARMIENTO';
    cyl('metal', x, .15, z, .04, .05, 2.9, 8, '#2a2d2c');
    const r1 = addSignRow(nx, '#1c2126', '#f4f2ea', 5.2, 'street'), r2 = addSignRow(nz, '#1c2126', '#f4f2ea', 5.2, 'street');
    STREETSIGNS.push({ x, z, sx, sz, r1, r2 });
  }
  buildSemaforos(root); // G056: columnas y cabezales caen en los baldes de este flush; las luces y los cables son mallas propias
  flush(root);
}
const STREETSIGNS = [];
function buildStreetSigns(root) {
  for (const s of STREETSIGNS) {
    for (const [row, y, alongX] of [[s.r1, 2.95, true], [s.r2, 2.68, false]]) {
      const g = new THREE.PlaneGeometry(1.15, .22); signUV(g, row);
      _q.setFromEuler(_e.set(0, alongX ? 0 : Math.PI / 2, 0)); _m.compose(_p.set(s.x + (alongX ? -s.sx * .55 : 0), y, s.z + (alongX ? 0 : -s.sz * .55)), _q, _s.set(1, 1, 1));
      addGeo('signs', g, '#ffffff', _m, true); g.dispose();
    }
  }
  flush(root);
}
