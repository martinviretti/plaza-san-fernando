/* ============================================================
   Plaza (senderos, bancos y monumento según OSM)
   ============================================================ */
const LAMPS = [], STREETLAMPS = [], BENCHES = [], FENCED_BED = 2, MON_TOP = .212 + 2.75;
function roundedSquare(h, r) { const s = new THREE.Shape(); s.moveTo(-h + r, -h); s.lineTo(h - r, -h); s.quadraticCurveTo(h, -h, h, -h + r); s.lineTo(h, h - r); s.quadraticCurveTo(h, h, h - r, h); s.lineTo(-h + r, h); s.quadraticCurveTo(-h, h, -h, h - r); s.lineTo(-h, -h + r); s.quadraticCurveTo(-h, -h, -h + r, -h); return s; }
function buildPlaza(root) {
  const PINK = '#c4b2b0'; // G048 (arte): rosado grisáceo de las vainillas de la plaza (pz_m1, con_0) plane('granite', 0, .152, 0, 2 * RE, 2 * RE, PINK);
  { const g = new THREE.ShapeGeometry(roundedSquare(PH, 5), 8).rotateX(-Math.PI / 2); _m.makeTranslation(0, .17, 0); addGeo('grass', g, '#ffffff', _m); g.dispose(); }
  for (const s of [-1, 1]) { box('concrete', 0, .15, s * (PH + .1), 2 * PH - 9, .1, .22, '#cfc9be'); box('concrete', s * (PH + .1), .15, 0, .22, .1, 2 * PH - 9, '#cfc9be'); }
  // ronda perimetral interior, ejes y diagonales (como en OSM)
  for (const s of [-1, 1]) { plane('granite', 0, .204, s * LOOP, 2 * LOOP + 3.6, 3.6, PINK); plane('granite', s * LOOP, .2045, 0, 3.6, 2 * LOOP + 3.6, PINK); }
  plane('granite', 0, .205, 0, 4, 2 * PH, PINK); plane('granite', 0, .206, 0, 2 * PH, 4, PINK);
  plane('granite', 0, .207, 0, 3.4, 2 * PH * Math.SQRT2 - 14, PINK, Math.PI / 4); plane('granite', 0, .208, 0, 3.4, 2 * PH * Math.SQRT2 - 14, PINK, -Math.PI / 4);
  { const g = new THREE.CircleGeometry(14.2, 80).rotateX(-Math.PI / 2); _m.makeTranslation(0, .212, 0); addGeo('granite', g, PINK, _m); g.dispose(); }
  { const g = new THREE.RingGeometry(14.1, 14.4, 80, 1).rotateX(-Math.PI / 2); _m.makeTranslation(0, .225, 0); addGeo('concrete', g, '#d6d0c4', _m); g.dispose(); }
  // G013: los canteros no son círculos de flores con cordón (Street View pz_b1, pz_b3, pz_n1): casi todos son pasto con arbustos sueltos
  // (los pone buildTrees). El único con reja es el de pz_n1 (BEDS[FENCED_BED]): reja baja cuadrada, de tramos rectos, que encierra pasto y una piedra
  { const b = BEDS[FENCED_BED], h = 2.8; lowFence([[b.x - h, b.y - h], [b.x + h, b.y - h], [b.x + h, b.y + h], [b.x - h, b.y + h]], true, .78);
    push(b.x + .3, .17, b.y - .4, .25); box('concrete', 0, 0, 0, 1.05, .42, .55, '#8b8983'); box('concrete', 0, .38, -.05, .98, .2, .42, '#83817b', -.4); pop(); }
  buildMonument();
  // setos bajos recortados: anillo alrededor del monumento, borde del círculo central y canteros junto a la ronda
  // G043: cada seto es un tramo continuo (hedgeRun en vegetacion.js), no cajas: los anillos se cortan solo donde pasan los senderos
  const hedge = (x0, z0, x1, z1) => { if (Math.hypot(x1 - x0, z1 - z0) >= .4) hedgeRun([[x0, z0], [x1, z1]]); };
  const ringH = (R, gaps, cx = 0, cz = 0) => {
    const N = Math.round(R * 3), inGap = a => gaps.some(g => Math.abs(((a - g + Math.PI * 3) % (Math.PI * 2)) - Math.PI) < 2.6 / R);
    let k0 = 0; while (k0 < N && !inGap((k0 + .5) / N * Math.PI * 2)) k0++; // arrancar en un hueco para no partir un tramo en dos
    let run = [];
    const end = () => { if (run.length > 1) hedgeRun(run); run = []; };
    for (let j = 0; j <= N; j++) { const k = (k0 + j) % N, a0 = k / N * Math.PI * 2, a1 = a0 + Math.PI * 2 / N; if (inGap(a0 + Math.PI / N)) { end(); continue; } if (!run.length) run.push([cx + Math.cos(a0) * R, cz + Math.sin(a0) * R]); run.push([cx + Math.cos(a1) * R, cz + Math.sin(a1) * R]); }
    end();
  };
  { const m = OSM.memorial; ringH(5.4, [Math.PI * .25], m[0], m[1]); push(m[0], 0, m[1]);
    { const g = new THREE.RingGeometry(1.5, 5.15, 40, 1).rotateX(-Math.PI / 2); _m.makeTranslation(0, .222, 0); addGeo('soil', g, '#ffffff', _m); g.dispose(); }
    pop();
    // G016/G032: dentro del seto, matas tupidas de ~1-1,4 m con algo de flor azul (salvias, pz_m1/pz_c3) que tapan la tierra, no bochas recortadas
    const SALVIA = ['#3f6b2c', '#4a7733', '#557f3a', '#466f30', '#3f6b2c', '#4a7733', '#4e5476'];
    for (let k = 0; k < 22; k++) { const a = k / 22 * Math.PI * 2 + R(-.1, .1), r = k % 2 ? R(2.3, 3) : R(3.5, 4.4); looseShrub(m[0] + Math.cos(a) * r, m[1] + Math.sin(a) * r, R(1, 1.4), R(1.3, 1.8), SALVIA, 1.5); } }
  ringH(14.75, [0, Math.PI / 4, Math.PI / 2, Math.PI * .75, Math.PI, Math.PI * 1.25, Math.PI * 1.5, Math.PI * 1.75]);
  for (const s of [-1, 1]) for (const [a, b] of [[-LOOP + 5.5, -2.6], [2.6, LOOP - 5.5]]) { hedge(a, s * (LOOP - 2.15), b, s * (LOOP - 2.15)); hedge(s * (LOOP - 2.15), a, s * (LOOP - 2.15), b); }
  // los 18 bancos de piedra que tiene mapeados OSM, en su posición real
  OSM.benches.forEach(([x, z, back], i) => {
    let yaw;
    if (back) yaw = Math.atan2(-x, -z);
    else { const cands = [[0, z], [x, 0], [(x + z) / 2, (x + z) / 2], [(x - z) / 2, -(x - z) / 2], [x, Math.sign(z) * LOOP], [Math.sign(x) * LOOP, z]]; let best = null, bd = 1e9; for (const [fx, fz] of cands) { const d = Math.hypot(fx - x, fz - z); if (d < bd) { bd = d; best = [fx, fz]; } } yaw = Math.atan2(best[0] - x, best[1] - z); }
    stoneBench(x, z, yaw, !!back);
  });
  for (const [dx, dz] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) for (const d of [20, 30]) { const px = -dz, pz = dx; farola(dx * d + px * 2.9, dz * d + pz * 2.9); farola(dx * d - px * 2.9, dz * d - pz * 2.9); }
  for (const s of [-1, 1]) for (const t of [-28, -14, 14, 28]) { farola(t, s * (LOOP + 2.5)); farola(s * (LOOP + 2.5), t); }
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) farola(sx * (LOOP + 2.6), sz * (LOOP + 2.6));
  for (let k = 0; k < 4; k++) { const a = Math.PI / 8 + k * Math.PI / 2; farola(Math.cos(a) * 15.3, Math.sin(a) * 15.3); }
  for (const [x, z] of [[3, 22], [-3, -22], [22, -3], [-22, 3], [3, LOOP + 2.4], [-LOOP - 2.4, 3]]) { cyl('metal', x, .2, z, .26, .22, .9, 12, '#2f4a3c'); cyl('metal', x, 1.1, z, .28, .28, .06, 12, '#26382f'); }
  mastiles();
  flush(root);
}
// reja baja de hierro (~0,65 m): postes, dos planchuelas y barrotes cada 12 cm; todo va al balde 'metal' (geometría fusionada)
function lowFence(pts, closed = false, h = .65, color = '#1e3326', y0 = .17) {
  const n = closed ? pts.length : pts.length - 1;
  for (let i = 0; i < n; i++) {
    const [x0, z0] = pts[i], [x1, z1] = pts[(i + 1) % pts.length], dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz), ry = Math.atan2(dx, dz); if (L < .05) continue;
    box('metal', x0, y0, z0, .05, h + .04, .05, color);
    for (const y of [y0 + .07, y0 + h - .05]) box('metal', (x0 + x1) / 2, y, (z0 + z1) / 2, .022, .035, L, color, 0, ry);
    const nb = Math.max(1, Math.round(L / .12)); for (let k = 1; k < nb; k++) { const t = k / nb; box('metal', x0 + dx * t, y0 + .07, z0 + dz * t, .014, h - .09, .014, color); }
  }
  if (!closed) { const [x, z] = pts[pts.length - 1]; box('metal', x, y0, z, .05, h + .04, .05, color); }
}
// G029: tres mástiles con banderas del lado de Constitución, cerca de la esquina con Madero (pz_b3: a 18°, 21° y 25° a la derecha del rumbo,
// base a ~28 m de la cámara → sobre la franja exterior, z ≈ -41). Mástiles de ~10 m sobre un zócalo blanco alargado.
// Banderas: dos celeste y blanca y una verde azulada (colores tomados de la foto; cuál es la tercera queda a confirmar)
function mastiles() {
  if (!M.bandera) {
    const c = cnv(256, 480), g = c.getContext('2d'), arg = y => { g.fillStyle = '#74acdf'; g.fillRect(0, y, 256, 160); g.fillStyle = '#f4f4f0'; g.fillRect(0, y + 53, 256, 54); g.fillStyle = '#e8b53a'; g.beginPath(); g.arc(128, y + 80, 15, 0, 6.29); g.fill(); };
    arg(0); arg(160); g.fillStyle = '#2f7a6c'; g.fillRect(0, 320, 256, 160); g.fillStyle = '#eef0ea'; g.fillRect(0, 372, 256, 22); g.fillStyle = '#2d5f9a'; g.fillRect(0, 394, 256, 24);
    M.bandera = std({ map: tex(c), side: THREE.DoubleSide, vertexColors: true, roughness: .85 }); windPatch(M.bandera, 'frond');
  }
  const z = -41, H = 10;
  box('concrete', 26.1, .17, z, 5, .45, .9, '#e4e1da');
  [24.3, 26.1, 27.9].forEach((x, k) => {
    cyl('metal', x, .62, z, .05, .075, H - .45, 10, '#c9ccc9'); { const s = new THREE.SphereGeometry(.09, 10, 8); _m.makeTranslation(x, .17 + H + .05, z); addGeo('metal', s, '#d8c48a', _m); s.dispose(); }
    // paño de 1,5 x 0,95 m con la onda horneada; u crece desde el mástil, así el viento (windPatch 'frond') mueve más la punta
    const f = new THREE.PlaneGeometry(1.5, .95, 14, 2), P = f.attributes.position, U = f.attributes.uv;
    for (let i = 0; i < P.count; i++) { const u = U.getX(i); P.setX(i, u * 1.5); P.setZ(i, Math.sin(u * 5.2 + k) * .1 * u); P.setY(i, P.getY(i) - u * u * .18); U.setY(i, (2 - k + U.getY(i)) / 3); }
    f.computeVertexNormals(); _m.makeRotationY(.35 + k * .08).setPosition(x, .17 + H - .55, z); addGeo('bandera', f, '#ffffff', _m, true); f.dispose();
    TRUNKS.push({ x, z, r: .3 }); // que la arboleda no plante un plátano encima
  });
}
// G046: los 8 bancos del círculo central (OSM backrest=yes) son de hormigón blanco con respaldo curvo (pz_r1, pz_m1, pz_c3): asiento que se
// curva hacia arriba en un respaldo inclinado de borde redondeado, y cabeceras macizas con la misma silueta. Los de la ronda exterior siguen
// sin respaldo (pz_r1, a la izquierda). Perfiles en (z local, y): +z es el frente, el que se sienta mira a +z
let BENCH_GEO = null;
function benchGeos() {
  if (BENCH_GEO) return BENCH_GEO;
  const ext = (pts, depth, bevel) => { const s = new THREE.Shape(); s.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) { const p = pts[i]; if (p.length === 4) s.quadraticCurveTo(p[0], p[1], p[2], p[3]); else s.lineTo(p[0], p[1]); } s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 6 }); g.translate(0, 0, -depth / 2); g.rotateY(-Math.PI / 2); return g; };
  const L = 1.75;
  const seat = ext([[.24, .37], [.24, .44], [.24, .47, .21, .47], [-.1, .47], [-.23, .47, -.26, .6], [-.31, .84], [-.33, .92, -.39, .91], [-.44, .9, -.43, .82], [-.38, .56], [-.34, .38, -.18, .37]], L - .3, .02);
  const end = ext([[.19, 0], [.23, .42], [.24, .49, .18, .49], [-.1, .49], [-.24, .5, -.28, .62], [-.32, .86], [-.35, .95, -.42, .93], [-.47, .9, -.45, .8], [-.37, .3], [-.33, 0]], .14, .03);
  BENCH_GEO = { seat, end, L }; return BENCH_GEO;
}
function stoneBench(x, z, yaw, back = false) {
  push(x, .2, z, yaw); const W = '#ebe8e1';
  if (back) {
    const { seat, end, L } = benchGeos();
    addGeo('concrete', seat, W);
    for (const sx of [-1, 1]) { _m.makeTranslation(sx * (L / 2 - .1), 0, 0); addGeo('concrete', end, W, _m); }
  } else {
    box('concrete', 0, .36, 0, 1.75, .11, .5, W);
    for (const sx of [-1, 1]) { const g = new THREE.CylinderGeometry(.24, .24, .5, 14, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(sx > 0 ? 0 : Math.PI); _m.makeTranslation(sx * .74, .24, 0); addGeo('concrete', g, W, _m); g.dispose(); box('concrete', sx * .74, 0, 0, .16, .3, .46, W); }
  }
  pop();
  BENCHES.push({ x, z, yaw, occ: null, seatY: .67 });
}
function farola(x, z) {
  const y = .2, BR = '#a9844c';
  cyl('metal', x, y, z, .2, .26, .5, 12, BR); cyl('metal', x, y + .5, z, .09, .13, .45, 10, BR); cyl('metal', x, y + .95, z, .07, .085, 2.4, 10, BR);
  cyl('metal', x, y + 3.35, z, .12, .07, .22, 10, BR); cyl('metal', x, y + 3.57, z, .16, .12, .08, 10, BR);
  { const g = new THREE.SphereGeometry(.27, 16, 12); _m.makeTranslation(x, y + 3.9, z); addGeo('lamp', g, '#ffffff', _m); g.dispose(); }
  LAMPS.push(new V3(x, y + 3.9, z));
}
function streetLamp(x, z, ax, az) {
  cyl('metal', x, .15, z, .09, .14, 7.6, 8, '#5b605d');
  between('metal', new V3(x, 7.6, z), new V3(x + ax * 2.2, 8.0, z + az * 2.2), .06, .05, '#5b605d', 6);
  box('metal', x + ax * 2.4, 7.85, z + az * 2.4, .7, .14, .35, '#4b504d', 0, Math.atan2(ax, az)); box('lamp', x + ax * 2.4, 7.78, z + az * 2.4, .55, .06, .28, '#ffffff', 0, Math.atan2(ax, az));
  STREETLAMPS.push(new V3(x + ax * 2.4, 7.8, z + az * 2.4));
}
function buildMonument() {
  // G016: pedestal de granito pardo semimate. Re-medido en pz_m1 (ancho 235 px, tope 180 px sobre el horizonte, cámara SV a ~2 m) y pz_c3:
  // fuste de 1,3 m de lado y 2 m de alto, tope a ~3 m (antes 2,1 m de lado y 3,8 m). Textura propia de granito moteado (no depende de T.concrete)
  // G054: el granito es casi negro, gris pardo muy oscuro y pulido (pz_c3 y pz_m1: las caras al sol también salen oscuras, con reflejo
  // del cielo en las aristas), no un pardo medio. Base sRGB ~(52,47,43) con motas negras y algunas claras de feldespato; roughness baja
  if (!M.granitoMon) {
    const c = pix(256, (x, y) => { const n = NZ.fbm(x / 256 * 6, y / 256 * 6, 6, 3), f = Math.random(), k = f < .14 ? -18 : f > .95 ? 26 : (f - .5) * 8; return [52 + n * 8 + k, 47 + n * 7 + k * .95, 43 + n * 6 + k * .9]; });
    M.granitoMon = std({ map: tex(c), vertexColors: true, roughness: .32, metalness: 0 }); UVS.granitoMon = 1;
  }
  const x0 = OSM.memorial[0], z0 = OSM.memorial[1], y = .212, F = 1.3, h = 2;
  push(x0, 0, z0, 0);
  box('granitoMon', 0, y, 0, 1.8, .3, 1.8, '#f2eeea'); box('granitoMon', 0, y + .3, 0, F, h, F, '#fff3e8');
  box('granitoMon', 0, y + .3 + h, 0, 1.5, .2, 1.5, '#f2eeea'); box('granitoMon', 0, y + .5 + h, 0, 1.05, .25, 1.05, '#f7f3ef');
  // placa de bronce ("MITRE", tercio superior del fuste) en las 4 caras; placa clara más abajo en dos caras (pz_m1)
  for (const [dx, dz, r] of [[0, 1, 0], [1, 0, Math.PI / 2], [0, -1, Math.PI], [-1, 0, -Math.PI / 2]]) { box('metal', dx * (F / 2 + .015), y + 1.55, dz * (F / 2 + .015), .62, .34, .03, '#7a6038', 0, r); if (dz) box('concrete', dx * (F / 2 + .015), y + .95, dz * (F / 2 + .015), .36, .18, .03, '#d8d3c8', 0, r); }
  pop();
  COLL.push({ x0: x0 - 5.8, x1: x0 + 5.8, z0: z0 - 5.8, z1: z0 + 5.8 });
}
