/* ============================================================
   Árboles, pasto, flores
   ============================================================ */
const FOL = [];
const COLS = { tipa: ['#6f8f3c', '#7b9a43', '#5f8235', '#86a24a', '#678a3a'], jac: ['#8b72d4', '#9a80e2', '#7b62c4', '#a48be6', '#8569cf', '#5f8a3c'], plat: ['#4e7a31', '#5b8738', '#46702c', '#679340'], palo: ['#4f7a2f', '#5d8a36', '#6b9440'], fres: ['#58842f', '#64903a', '#4b7429'], frisia: ['#c6cf47', '#b9c43d', '#d3d95a', '#aebb3a'], casque: ['#d97aa6', '#c96a97', '#e28bb3', '#6f8f3c', '#5f8235'], shrub: ['#3f6b2c', '#4a7733', '#557f3a'], platano: ['#93a85a', '#a2b468', '#889e52', '#adbc72', '#7f9550', '#9cae5e'] }; // G055: plátano en febrero = verde amarillento claro, poco saturado
const TRUNKS = [];
// tw (árboles, G044): {from, key, col, r}. Las tarjetas no se reparten sueltas en toda la esfera (quedaban racimos flotando contra el cielo):
// se arman 'subs' ramilletes, cada uno en la punta de una ramita que nace de tw.from, y las tarjetas se juntan alrededor de esas puntas
function cluster(c, rad, n, cols, crown, crownR, size, flat = .7, tw = null) {
  const tq = new THREE.Quaternion(), te = new THREE.Euler(), subs = [];
  // tw.ao: piso del oscurecimiento interior (G055: el plátano no baja tanto); tw.rr: radio de cada ramillete relativo a rad (más grande = menos huecos)
  const aoLo = tw && tw.ao || .38, rrK = tw && tw.rr || .42;
  if (tw && tw.from) {
    const ns = Math.max(2, Math.round(n / 5));
    for (let k = 0; k < ns; k++) {
      const d = new V3(R(-1, 1), R(-.4, 1), R(-1, 1)).normalize(), s = new V3(c.x + d.x * rad * R(.3, .72), c.y + d.y * rad * flat * R(.3, .72), c.z + d.z * rad * R(.3, .72));
      const m = tw.from.clone().lerp(s, .5).add(new V3(R(-.15, .15), R(.05, .3), R(-.15, .15))); // ramita con un codo
      between(tw.key, tw.from, m, tw.r, tw.r * .7, tw.col, 4); between(tw.key, m, s, tw.r * .7, tw.r * .35, tw.col, 3); subs.push(s);
    }
  }
  for (let i = 0; i < n; i++) {
    const u = new V3(R(-1, 1), R(-1, 1), R(-1, 1)); if (u.lengthSq() > 1 || u.lengthSq() < .01) { i--; continue; }
    const o = subs.length ? subs[i % subs.length] : c, rr = subs.length ? rad * rrK : rad;
    const p = new V3(o.x + u.x * rr, o.y + u.y * rr * flat, o.z + u.z * rr); te.set(R(-1.3, 1.3), R(0, 6.28), R(-1.3, 1.3)); tq.setFromEuler(te);
    const out = new V3().subVectors(p, crown).normalize().multiplyScalar(.75).add(new V3().subVectors(p, c).normalize().multiplyScalar(.55)).add(new V3(0, .35, 0)).normalize();
    const hgt = clamp((p.y - (crown.y - crownR * .7)) / (crownR * 1.4), 0, 1), inner = clamp(p.distanceTo(crown) / crownR, 0, 1), ao = clamp(aoLo + .04 + hgt * .38 + inner * .32, aoLo, 1.06);
    FOL.push({ p, q: tq.clone(), s: R(size[0], size[1]), col: new THREE.Color(pick(cols)).multiplyScalar(ao * R(.9, 1.08)), out });
  }
}
function whitewash(x, z, r) { cyl('paint', x, .16, z, r * 1.05, r * 1.08, 1.15, 10, '#ebe7dc'); }
function tPlat(x, z, sc = 1, cols = COLS.plat) { const h = R(4.5, 5.8) * sc, base = new V3(x, .17, z), top = new V3(x + R(-.3, .3), .17 + h, z + R(-.3, .3)); between('bark', base, top, .4 * sc, .3 * sc, '#9a9178', 9); if (sc > .8) whitewash(x, z, .4 * sc); const crown = new V3(top.x, top.y + 4.2 * sc, top.z), cr = 6 * sc; for (let k = 0; k < 5; k++) { const a = k * 1.256 + R(-.3, .3), end = new V3(top.x + Math.cos(a) * R(2, 3.4) * sc, top.y + R(3.4, 5.4) * sc, top.z + Math.sin(a) * R(2, 3.4) * sc); between('bark', top, end, .2 * sc, .09 * sc, '#958c74', 6); cluster(end, R(2.6, 3.3) * sc, 26, cols, crown, cr, [1.4 * sc, 2.2 * sc], .78); } cluster(new V3(crown.x, crown.y + 1.6 * sc, crown.z), 3 * sc, 20, cols, crown, cr, [1.4 * sc, 2.2 * sc], .7); TRUNKS.push({ x, z, r: .55 * sc }); }
// plátano de plaza (Platanus × acerifolia, Street View pz_n1/pz_b1/pz_b3): tronco crema/beige con manchas chicas, sin encalar, que se abre a 3,4–4,8 m
// en 2–4 ramas madre tortuosas; copa ancha que hace sombra sobre los senderos
function platBarkMat() {
  if (M.platBark) return;
  // G012: fondo crema/beige con manchas chicas (~8–15 cm) y de borde suave, gris oliva claro y algunas pardas; nada verde para que en sombra no vire
  const c = pix(256, (x, y) => { const n = NZ.fbm(x / 256 * 16, y / 256 * 16, 16, 3), m = NZ.fbm(x / 256 * 24 + 7, y / 256 * 24, 24, 3), f = Math.random() * 6; const g = clamp((n - .5) * 5, 0, 1), o = clamp((.42 - m) * 5, 0, 1) * .75; let r = lerp(230, 168, g), gg = lerp(218, 160, g), b = lerp(190, 132, g); r = lerp(r, 150, o); gg = lerp(gg, 136, o); b = lerp(b, 112, o); return [r + f, gg + f, b + f]; });
  M.platBark = std({ map: tex(c), vertexColors: true, roughness: .9 }); UVS.platBark = 1 / 1.6;
}
function tPlatano(x, z, sc = 1, tk = 1) { // tk: grosor relativo de tronco y ramas (veredas: más finos, G030)
  platBarkMat();
  // G012: tronco recto y más alto (3,4–4,8 m) antes de abrirse; cada árbol con su forma (más erguido o más abierto, 2–4 ramas madre)
  // y ramas tortuosas: cada rama madre es una polilínea de 4 tramos que cambia de rumbo y afina, con ramas secundarias que también se tuercen
  const h = R(3.4, 4.8) * sc, lean = new V3(R(-.3, .3), 0, R(-.3, .3)), base = new V3(x, .17, z), mid = new V3(x + lean.x * .4, .17 + h * .5, z + lean.z * .4), top = new V3(x + lean.x, .17 + h, z + lean.z);
  const tint = pick(['#ddd3bf', '#d8cdb6', '#e2d8c4']), low = '#d0c6b4', knot = (p, r) => { const g = new THREE.SphereGeometry(r, 8, 6); _m.makeTranslation(p.x, p.y, p.z); addGeo('platBark', g, tint, _m); g.dispose(); };
  between('platBark', base, mid, .46 * sc * tk, .41 * sc * tk, low, 10); between('platBark', mid, top, .41 * sc * tk, .36 * sc * tk, tint, 10); knot(top, .38 * sc * tk);
  const spread = R(.3, .85), limbs = RI(2, 4), a0 = R(0, 6.28), tips = [], twigs = [];
  const bend = (d, amt) => { d.x += R(-amt, amt); d.z += R(-amt, amt); d.y += R(-amt, amt) * .5 + .08; return d.normalize(); };
  for (let k = 0; k < limbs; k++) {
    const a = a0 + k / limbs * 6.283 + R(-.4, .4), d = new V3(Math.cos(a) * spread, 1, Math.sin(a) * spread).normalize();
    let p = top.clone(), r = (limbs === 2 ? .3 : .26) * sc * tk;
    for (let s = 0; s < 4; s++) {
      const L = R(1.5, 2.5) * sc * (s ? 1 : .8), q = p.clone().addScaledVector(d, L), r1 = r * .78;
      between('platBark', p, q, r, r1, tint, s < 2 ? 8 : 6); knot(q, r1 * 1.02);
      if (s >= 1) { const sd = bend(new V3(d.x * 1.6, d.y * .6, d.z * 1.6), .9), sp = p.clone().lerp(q, R(.3, .8)), e1 = sp.clone().addScaledVector(sd, R(1.3, 2.2) * sc), e2 = e1.clone().addScaledVector(bend(sd.clone(), .7), R(1, 1.8) * sc); between('platBark', sp, e1, r1 * .55, r1 * .4, tint, 5); between('platBark', e1, e2, r1 * .4, r1 * .2, tint, 4); twigs.push(e2); }
      p = q; r = r1; bend(d, .45 + s * .1);
    }
    tips.push(p);
  }
  const crown = new V3(), all = tips.concat(twigs); all.forEach(t => crown.add(t)); crown.divideScalar(all.length);
  const cr = Math.max(...all.map(t => Math.hypot(t.x - crown.x, t.z - crown.z))) + 2.5 * sc;
  // G055: ramilletes más anchos (rr .58) y con más tarjetas, interior menos oscuro (ao .55): la copa se lee como un techo continuo y no como pompones
  const F = { ao: .55, rr: .58 };
  for (const t of tips) cluster(t.clone().add(new V3(0, .6 * sc, 0)), R(2.6, 3.3) * sc, 20, COLS.platano, crown, cr, [1.6 * sc, 2.6 * sc], .62, { ...F, from: t, key: 'platBark', col: tint, r: .055 * sc * tk });
  for (const t of twigs) cluster(t, R(2.2, 2.9) * sc, 13, COLS.platano, crown, cr, [1.5 * sc, 2.4 * sc], .6, { ...F, from: t, key: 'platBark', col: tint, r: .04 * sc * tk });
  // relleno: entre cada ramillete y el vecino más cercano otro ramillete a mitad de camino, y un toldo chato arriba del centro de la copa
  const pairs = new Set();
  for (const a of all) { let b = null, db = 1e9; for (const o of all) { const d = o === a ? 1e9 : a.distanceToSquared(o); if (d < db) { db = d; b = o; } } const key = [all.indexOf(a), all.indexOf(b)].sort().join(); if (!b || pairs.has(key)) continue; pairs.add(key); if (db > 4 * sc * sc) cluster(a.clone().lerp(b, .5).add(new V3(0, .9 * sc, 0)), R(1.8, 2.3) * sc, 7, COLS.platano, crown, cr, [1.6 * sc, 2.4 * sc], .55, F); }
  cluster(crown.clone().add(new V3(0, 1.4 * sc, 0)), cr * .55, 16, COLS.platano, crown, cr, [1.8 * sc, 2.6 * sc], .35, F);
  TRUNKS.push({ x, z, r: .55 * sc });
}
function frondGeo(top, az, el, L, W, droop) { const H = new V3(Math.cos(az), 0, Math.sin(az)), S = new V3(-Math.sin(az), 0, Math.cos(az)), N = 10, pos = [], uv = []; const P = (t, side) => { const d = L * t, w = W * Math.sin(Math.PI * Math.min(1, t * 1.05 + .04)) * (1 - t * .3) + .02; return new V3().copy(top).addScaledVector(H, d * Math.cos(el)).addScaledVector(UP, d * Math.sin(el) - droop * d * d).addScaledVector(S, side * w / 2).addScaledVector(UP, -Math.abs(side) * w * .2); }; for (let i = 0; i < N; i++) { const t0 = i / N, t1 = (i + 1) / N; for (const [sa, sb, va, vb] of [[-1, 0, 0, .5], [0, 1, .5, 1]]) { const a = P(t0, sa), b = P(t1, sa), c = P(t1, sb), d = P(t0, sb); for (const [v, uu, vv] of [[a, t0, va], [b, t1, va], [c, t1, vb], [a, t0, va], [c, t1, vb], [d, t0, vb]]) { pos.push(v.x, v.y, v.z); uv.push(uu, vv); } } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g; }
function tPalm(x, z, sc = 1) { const h = R(7.5, 10) * sc, top = new V3(x, .17 + h, z); cyl('bark', x, .17, z, .5 * sc, .58 * sc, h - .8, 12, '#8a7860'); cyl('bark', x, .17 + h - .9, z, .62 * sc, .5 * sc, 1.3, 12, '#6f5f47'); for (let i = 0; i < 38; i++) { const az = i * 2.399 + R(-.1, .1), layer = i / 38, el = lerp(1.05, -.05, layer) + R(-.12, .12), L = R(4.2, 5.4) * sc; const g = frondGeo(new V3(x, top.y + .4, z), az, el, L, R(1.1, 1.4) * sc, R(.06, .1) / sc); addGeo('frond', g, pick(['#6f8d45', '#7a9a4b', '#62803d', '#86a356']), null, true); g.dispose(); } TRUNKS.push({ x, z, r: .7 * sc }); }
function shrub(x, z, s = 1) { cluster(new V3(x, .75 * s, z), 1.1 * s, 12, COLS.shrub, new V3(x, .5 * s, z), 1.3 * s, [.9 * s, 1.3 * s], .7); }
// arbusto suelto, ralo, de ramas finas que se ven entre las hojas (pz_b1, pz_b3, pz_n1): h alto y w ancho en metros
function looseShrub(x, z, h, w, cols = COLS.shrub, dens = 1) { // dens > 1: mata tupida (G032), menos ramas a la vista
  const y0 = .17, c = new V3(x, y0 + h * .58, z);
  if (dens > 1) { cluster(new V3(x, y0 + h * .5, z), w * .55, Math.round((16 + w * h * 13) * dens), cols, new V3(x, y0 + h * .4, z), Math.max(w, h) * .6, [.4, .65], h / w * 1.15); return; }
  for (let k = 0; k < 6; k++) { const a = R(0, 6.28), r = R(.15, .45) * w; between('bark', new V3(x + R(-.08, .08), y0, z + R(-.08, .08)), new V3(x + Math.cos(a) * r, y0 + h * R(.55, .9), z + Math.sin(a) * r), .035, .012, '#5d4d3a', 4); }
  cluster(c, w * .52, Math.round(16 + w * h * 13), cols, new V3(x, y0 + h * .45, z), Math.max(w, h) * .6, [.45, .75], h / w * 1.05);
}
// mancha de tierra pelada bajo los árboles y alrededor de los arbustos grandes (pz_n1)
function soilPatch(x, z, r) { if (!M.tierra) { M.tierra = std({ map: T.soil, vertexColors: true, roughness: 1 }); UVS.tierra = .5; NOCAST.add('tierra'); } const g = new THREE.CircleGeometry(1, 20), P = g.attributes.position; for (let i = 1; i < P.count; i++) { const k = r * R(.8, 1.15); P.setXY(i, P.getX(i) * k, P.getY(i) * k); } g.rotateX(-Math.PI / 2); _m.makeTranslation(x, .18, z); addGeo('tierra', g, '#b9b1a8', _m); g.dispose(); SOILS.push([x, z, r]); }
const SOILS = [];
// G043: setos de ligustrina (pz_r1, pz_m1, pz_c3, pz_b3): ~0,6 m de alto y ~0,65 de ancho, lomo redondeado y ondulado, hoja chica.
// Un cuerpo barrido a lo largo del recorrido (perfil de esquinas redondeadas con bultos de ruido, base más oscura, extremos en cúpula)
// más tarjetas de hoja sueltas sobre la superficie (instancia HEDGE, sin viento) que rompen la silueta. Todo el cuerpo va a un solo balde.
const HEDGE = [];
function hedgeMat() {
  if (M.hedge) return;
  // hojitas de 1-2 cm superpuestas con huecos oscuros; la textura es gris verdosa y el color de vértice pone el tono
  const c = cnv(256), g = c.getContext('2d'); g.fillStyle = '#1c2614'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2600; i++) { const x = Math.random() * 256, y = Math.random() * 256, L = 120 + Math.random() * 135 | 0; g.fillStyle = `rgb(${L * .86 | 0},${L},${L * .7 | 0})`; for (const [ox, oy] of [[0, 0], [256, 0], [-256, 0], [0, 256], [0, -256]]) { g.save(); g.translate(x + ox, y + oy); g.rotate(Math.random() * 6.3); g.beginPath(); g.ellipse(0, 0, 4 + Math.random() * 4, 2 + Math.random() * 1.6, 0, 0, 7); g.fill(); g.restore(); } }
  M.hedge = std({ map: tex(c), normalMap: nrm(c, 3), normalScale: new THREE.Vector2(.9, .9), vertexColors: true, roughness: .86 });
}
function hedgeRun(pts, w = .66, h = .62) {
  hedgeMat();
  // remuestreo cada ~20 cm (el ruido de los bultos es de ~0,6 m, no hace falta más); antes y después, 4 anillos que achican el perfil (extremo en cúpula)
  const S = []; let acc = 0;
  for (let i = 0; i < pts.length - 1; i++) { const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / .2)); for (let k = (i ? 1 : 0); k <= n; k++) { const t = k / n; S.push({ x: lerp(x0, x1, t), z: lerp(z0, z1, t), tx: (x1 - x0) / L, tz: (z1 - z0) / L, sc: 1, u: acc + L * t }); } acc += L; }
  if (S.length < 2) return;
  for (const [e, dir] of [[S[0], -1], [S[S.length - 1], 1]]) { const cap = []; for (let k = 1; k <= 4; k++) { const a = k / 4 * Math.PI / 2, d = Math.sin(a) * w * .42; cap.push({ x: e.x + e.tx * d * dir, z: e.z + e.tz * d * dir, tx: e.tx, tz: e.tz, sc: Math.max(.08, Math.cos(a)), u: e.u + d * dir }); } if (dir < 0) S.unshift(...cap.reverse()); else S.push(...cap); }
  // perfil (s lateral, y): base apenas metida, costados que se abomban, hombros redondos y lomo
  const hw = w / 2, rr = .24, P = [[hw * .86, 0], [hw, .14], [hw * 1.02, h * .5], [hw, h - rr]];
  for (let k = 1; k <= 4; k++) { const a = k / 4 * Math.PI / 2; P.push([hw - rr + Math.cos(a) * rr, h - rr + Math.sin(a) * rr]); }
  P.push([0, h + .025]); for (let k = P.length - 2; k >= 0; k--) P.push([-P[k][0], P[k][1]]);
  const K = P.length, pos = [], uv = [], idx = [], ys = [];
  let vacc = [0]; for (let k = 1; k < K; k++) vacc.push(vacc[k - 1] + Math.hypot(P[k][0] - P[k - 1][0], P[k][1] - P[k - 1][1]));
  for (const s of S) {
    const sx = -s.tz, sz = s.tx, hh = h * (1 + (NZ.fbm(s.u * .35 + 11, 3, 256, 2) - .5) * .16);
    for (let k = 0; k < K; k++) {
      const [ps, py] = P[k], yy = py / h * hh, lat = ps * s.sc, y = yy * (.35 + .65 * s.sc);
      // bultos: desplazamiento hacia afuera según ruido 3D barato (dos fbm cruzados), más fuerte arriba
      const wx = s.x + sx * lat, wz = s.z + sz * lat, bump = ((NZ.fbm(wx * 1.7 + 50, wz * 1.7 + y * 2.1, 256, 3) - .5) * 2 + (NZ.fbm(wx * 4.1, y * 4.3 + wz * .7 + 9, 256, 2) - .5) * .7) * .075 * (.4 + .6 * py / h);
      const nl = Math.hypot(ps, (py - h * .45) * .9) || 1, ox = ps / nl * bump, oy = (py - h * .45) * .9 / nl * bump;
      pos.push(wx + sx * ox * s.sc, .17 + Math.max(0, y + oy), wz + sz * ox * s.sc); uv.push(s.u / .5, vacc[k] / .5); ys.push(py / h);
    }
  }
  for (let i = 0; i < S.length - 1; i++) for (let k = 0; k < K - 1; k++) { const a = i * K + k, b = a + K, c = b + 1, d = a + 1; idx.push(a, b, d, d, b, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  // tarjetas de hoja (antes de unir al balde: se usan posiciones y normales de la malla)
  const PA = g.attributes.position, NA = g.attributes.normal, HC = ['#5a8a35', '#679a3e', '#4e7a2e', '#76a446', '#45702a'];
  for (let i = 0; i < S.length; i++) {
    if (S[i].sc < .5) continue;
    for (let n = 0; n < 5; n++) {
      const k = Math.random() < .55 ? RI(4, K - 5) : RI(1, K - 2), j = i * K + k, nv = new V3(NA.getX(j), NA.getY(j), NA.getZ(j)), py = ys[j];
      const p = new V3(PA.getX(j), PA.getY(j), PA.getZ(j)).addScaledVector(nv, R(-.02, .05)).add(new V3(R(-.04, .04), R(-.03, .03), R(-.04, .04)));
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(R(0, 6.28), R(0, 6.28), R(0, 6.28)));
      HEDGE.push({ p, q, s: R(.2, .32), col: new THREE.Color(pick(HC)).multiplyScalar(lerp(.62, 1.05, py) * R(.88, 1.1)), out: nv.clone().add(new V3(0, .25, 0)).normalize() });
    }
  }
  addGeo('hedge', g, '#ffffff', null, true); g.dispose();
  // color por vértice: base oscura (sombra propia del seto), lomo más claro, manchas de luz
  const gg = BUCK.get('hedge').at(-1), GP = gg.attributes.position, GC = gg.attributes.color, lo = new THREE.Color('#34501f'), hi = new THREE.Color('#7cab48'), cc = new THREE.Color();
  for (let i = 0; i < GP.count; i++) { const x = GP.getX(i), y = GP.getY(i) - .17, z = GP.getZ(i), t = clamp(y / h, 0, 1.1), m = NZ.fbm(x * .9 + 31, z * .9 + y, 256, 3); cc.copy(lo).lerp(hi, clamp(Math.pow(t, 1.4) * .85 + (m - .5) * .5, 0, 1)); GC.setXYZ(i, cc.r, cc.g, cc.b); }
}
// G014: araucaria (A. angustifolia, pz_c3/pz_m1/pz_r1). Fuste recto y grueso (~0,75 m en la base), pardo grisáceo, pelado hasta ~3/5 de la
// altura; arriba verticilos de ramas largas y peladas que salen casi horizontales y se curvan hacia arriba (candelabro). El follaje va en el
// último tercio: una masa gruesa y colgante (1-1,5 m) en cada punta y otras de ~0,8 m en las ramitas, verde oscuro con parte pardo-rojiza
// (seca). Las masas forman capas casi horizontales: el cielo se ve entre capa y capa, no a través de cada masa.
const NEEDLE = [];
function needleTex() {
  if (T.needle) return T.needle;
  const c = cnv(128), g = c.getContext('2d');
  // escobilla vista de costado: eje al centro y agujas cortas que salen en diagonal hacia arriba
  for (let i = 0; i < 900; i++) {
    const y = Math.random() * 128, side = Math.random() < .5 ? -1 : 1, L = 18 + Math.random() * 40, a = .5 + Math.random() * .7, x0 = 64 + side * Math.random() * 6;
    const sh = 150 + Math.random() * 105 | 0; g.strokeStyle = `rgb(${sh * .88 | 0},${sh},${sh * .78 | 0})`; g.lineWidth = 1.2 + Math.random() * 1.3;
    g.beginPath(); g.moveTo(x0, y); g.lineTo(x0 + side * Math.sin(a) * L, y - Math.cos(a) * L); g.stroke();
  }
  T.needle = tex(c); T.needle.wrapS = T.needle.wrapT = THREE.ClampToEdgeWrapping; return T.needle;
}
// borla de la punta de una rama: estrella de tarjetas de escobilla que salen del punto p hacia arriba y hacia afuera (dir), radio r
const ARAU_V = ['#2f4a26', '#3a5630', '#2a4222', '#435f36'], ARAU_P = ['#6a4128', '#7a4e2e', '#5a3c24', '#835c36', '#523f28'];
// G014 (5to intento): la borla es una masa gruesa y desgreñada de 1-2 m. Un tercio de las tarjetas forma la copa abierta hacia arriba y
// afuera; el resto CUELGA (hacia abajo y afuera, por el peso de las ramillas), así la masa se lee pesada y oscura y tapa el cielo.
function tuft(p, dir, r, dry) {
  const n = Math.max(8, Math.round(r * 34)), hz = dir.clone().setY(0).normalize(), out = hz.clone().add(new V3(0, .35, 0)).normalize();
  // la masa es chata (capas casi horizontales): las colgantes salen más hacia afuera que hacia abajo
  const up = hz.clone().multiplyScalar(.7).add(new V3(0, .75, 0)).normalize(), hang = hz.clone().multiplyScalar(1.1).add(new V3(0, -.6, 0)).normalize();
  for (let k = 0; k < n; k++) {
    const isUp = k % 3 === 0, d = new V3(R(-1, 1), R(-.5, .5), R(-1, 1)).normalize().multiplyScalar(isUp ? 1 : .75).add(isUp ? up : hang).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(UP, d).multiply(new THREE.Quaternion().setFromAxisAngle(UP, R(0, 3.14)));
    const pal = dry ? (Math.random() < .75 ? ARAU_P : ARAU_V) : (Math.random() < .2 ? ARAU_P : ARAU_V), L = r * (isUp ? R(.6, .85) : R(.85, 1.15));
    // las de abajo de la masa (colgantes) quedan más oscuras: sombra propia
    NEEDLE.push({ p: p.clone().addScaledVector(d, L * .45).add(new V3(R(-.12, .12), R(-.1, .1), R(-.12, .12)).multiplyScalar(r)), q, sx: r * R(.2, .3), sy: L, col: new THREE.Color(pick(pal)).multiplyScalar(R(.85, 1.1) * (isUp ? 1 : .78)), out });
  }
}
// corteza propia de la araucaria: pardo grisácea clara con escamas en anillos y grietas oscuras (M.bark es muy oscura para esto, ver LEARNINGS)
function arauBarkMat() {
  if (M.arauBark) return;
  const c = pix(256, (x, y) => { const n = NZ.fbm(x / 256 * 10, y / 256 * 3, 10, 4), ring = Math.abs(Math.sin(y / 256 * Math.PI * 14 + n * 4)), f = Math.random() * 14, k = clamp((ring - .86) * 5, 0, 1) * 55 + clamp((.36 - n) * 3, 0, 1) * 45; return [168 + n * 30 - k + f, 152 + n * 26 - k + f, 136 + n * 22 - k * .9 + f]; });
  M.arauBark = std({ map: tex(c), normalMap: nrm(c, 2.2), vertexColors: true, roughness: .92 }); UVS.arauBark = 1 / 1.2;
}
function tAraucaria(x, z, sc = 1) {
  arauBarkMat();
  // G014: corteza gris parda OSCURA (pz_c3/pz_r1): el tint baja la textura clara a ~(85,75,66)
  const h = R(16, 18) * sc, base = new V3(x, .17, z), top = new V3(x + R(-.2, .2), .17 + h, z + R(-.2, .2)), BK = '#857d76', BR = '#62584f';
  const onAxis = y => new V3(lerp(base.x, top.x, y / h), y, lerp(base.z, top.z, y / h));
  between('arauBark', base, onAxis(h * .5), .4 * sc, .3 * sc, BK, 14); between('arauBark', onAxis(h * .5), top, .3 * sc, .12 * sc, BK, 12);
  cyl('arauBark', x, .17, z, .5 * sc, .58 * sc, .35, 14, BK); // cuello de la raíz
  // muñones de ramas viejas en el fuste (pz_m1: se ve pelado pero no liso)
  for (let k = 0; k < 8; k++) { const y = R(.3, .58) * h, a = R(0, 6.28), at = onAxis(y); between('arauBark', at, at.clone().add(new V3(Math.cos(a) * .5, .1, Math.sin(a) * .5)), .06, .035, BR, 5); }
  const W = 7, P = new V3(), Q = new V3();
  // rama: curva cuadrática de 'at' a la punta, sale casi horizontal (las de abajo caen un poco) y sube al final; fina y pelada
  const bez = (a, c, e, t, o) => o.set(0, 0, 0).addScaledVector(a, (1 - t) * (1 - t)).addScaledVector(c, 2 * t * (1 - t)).addScaledVector(e, t * t);
  for (let w = 0; w < W; w++) {
    const t = w / (W - 1), y = lerp(h * .6, h * .96, t), L = lerp(5.2, 1.6, Math.pow(t, 1.4)) * sc, n = RI(4, 6), a0 = R(0, 6.28), at = onAxis(y);
    for (let k = 0; k < n; k++) {
      const a = a0 + k * 6.283 / n + R(-.3, .3), hz = new V3(Math.cos(a), 0, Math.sin(a)), droop = (1 - t) * R(.12, .22), up = R(.28, .42) + t * .2;
      const ctl = at.clone().addScaledVector(hz, L * .62).add(new V3(0, -L * droop, 0)), tip = at.clone().addScaledVector(hz, L).add(new V3(0, L * up, 0));
      const dry = Math.random() < (t < .4 ? .45 : .28), r0 = (.11 - t * .04) * sc, S = 6;
      for (let s = 0; s < S; s++) { bez(at, ctl, tip, s / S, P); bez(at, ctl, tip, (s + 1) / S, Q); between('arauBark', P.clone(), Q.clone(), lerp(r0, .03, s / S), lerp(r0, .03, (s + 1) / S), BR, 5); }
      // último tercio cargado: ramitas a los dos lados, cada una con su masa colgante (0,8-1,2 m); en la punta la masa grande (1,3-1,8 m)
      for (const tt of [.64, .76, .88]) for (const sd of [-1, 1]) {
        if (Math.random() < .3) continue;
        bez(at, ctl, tip, tt, P); const side = new V3(-hz.z * sd, 0, hz.x * sd), e = P.clone().addScaledVector(side, R(.4, .8) * sc).addScaledVector(hz, R(.1, .4) * sc).add(new V3(0, R(.1, .35) * sc, 0));
        between('arauBark', P.clone(), e, .03, .016, BR, 4); tuft(e, side.clone().add(hz).normalize(), R(.6, .9) * sc * (1 - t * .3), dry && Math.random() < .8);
      }
      tuft(tip, hz, R(1.1, 1.5) * sc * (1 - t * .3), dry);
    }
  }
  // brote de la cima: tres o cuatro ramas cortas y una borla
  for (let k = 0; k < 4; k++) { const a = R(0, 6.28), hz = new V3(Math.cos(a), 0, Math.sin(a)), e = top.clone().addScaledVector(hz, R(.5, .9)).add(new V3(0, R(.3, .6), 0)); between('arauBark', top, e, .05, .025, BR, 4); tuft(e, hz, R(.8, 1) * sc, Math.random() < .3); }
  tuft(top.clone().add(new V3(0, .2, 0)), new V3(1, 0, 0), .9 * sc, false);
  TRUNKS.push({ x, z, r: .6 * sc });
}
// G014: árbol de copa oscura y densa, redondeada (pz_m1, detrás del banco del sendero norte). Especie supuesta: magnolia (Magnolia grandiflora)
function tCopaOscura(x, z, sc = 1) {
  const h = R(2, 2.6) * sc, base = new V3(x, .17, z), top = new V3(x + R(-.2, .2), .17 + h, z + R(-.2, .2)), C = ['#2a4620', '#31512a', '#253d1c', '#3a5a2c', '#2f4a24'];
  between('bark', base, top, .3 * sc, .26 * sc, '#6b6156', 9);
  const crown = new V3(top.x, top.y + 4.2 * sc, top.z), cr = 4.8 * sc;
  for (let k = 0; k < 5; k++) { const a = k * 1.256 + R(-.3, .3), e = new V3(top.x + Math.cos(a) * 2 * sc, top.y + R(2.6, 4) * sc, top.z + Math.sin(a) * 2 * sc); between('bark', top, e, .16 * sc, .07 * sc, '#625849', 6); cluster(e, R(2.4, 2.9) * sc, 30, C, crown, cr, [1.2 * sc, 1.8 * sc], .8, { from: e, key: 'bark', col: '#625849', r: .05 * sc }); }
  cluster(new V3(crown.x, crown.y + 1.6 * sc, crown.z), 2.8 * sc, 30, C, crown, cr, [1.2 * sc, 1.8 * sc], .7);
  cluster(new V3(crown.x, crown.y - 1.2 * sc, crown.z), 3.6 * sc, 26, C, crown, cr, [1.2 * sc, 1.8 * sc], .45);
  TRUNKS.push({ x, z, r: .45 * sc });
}
function buildTrees(root) {
  // G014: araucarias medidas con pz_m1 + pz_r1 (la del sector NE, que en r1 queda al centro) y con pz_c3 (la del sector sur, delante de la iglesia); copa oscura en pz_m1
  tAraucaria(15.5, 10.8); tAraucaria(5, -19, R(.92, 1)); tCopaOscura(5, 19);
  // G001: la plaza es casi toda de plátanos grandes. Palmeras solo las que se ven en Street View: una en el cantero NE (pz_r1) y otra al oeste del círculo central (pz_c3)
  tPalm(BEDS[0].x, BEDS[0].y, R(1.02, 1.12)); tPalm(-16.5, 4.6, R(1, 1.1));
  const placed = TRUNKS.map(t => new V2(t.x, t.z)), free = (x, z, d) => !placed.some(p => Math.hypot(p.x - x, p.y - z) < d) && !BENCHES.some(b => Math.hypot(b.x - x, b.z - z) < 2.2) && !LAMPS.some(l => Math.hypot(l.x - x, l.z - z) < 1.6);
  // fila exterior entre la ronda y la vereda de la calle (pz_b1, pz_n1): plátanos cada ~8,75 m
  for (const s of [-1, 1]) for (let t = -35; t <= 35; t += 8.75) { if (Math.abs(t) < 4) continue; for (const [x, z] of [[t + R(-.6, .6), s * 41.3], [s * 41.3, t + R(-.6, .6)]]) if (free(x, z, 6)) { placed.push(new V2(x, z)); tPlatano(x, z, R(.9, 1.05)); } }
  // interior: primero pegados a los senderos (la copa les hace sombra), después relleno
  let tries = 0, count = 0;
  while (count < 40 && tries < 12000) {
    tries++; const x = R(-37, 37), z = R(-37, 37), dp = distPaths(x, z);
    if (dp < 2.6 || (count < 30 && dp > 5) || inBed(x, z, 2.2) || !free(x, z, 7.4)) continue;
    placed.push(new V2(x, z)); count++; tPlatano(x, z, R(.95, 1.15));
  }
  // G002: sin arbustos sueltos sobre el granito del círculo central (Street View pz_m1, pz_c3); los arbustos van dentro del seto del monumento y de los canteros
  // G013: canteros = pasto con 1–3 arbustos sueltos de 1–1,6 m (pz_b1, pz_b3); el de la reja (pz_n1) es pasto y piedra, sin arbustos
  BEDS.forEach((b, i) => { if (i === FENCED_BED) return; const n = i === 0 ? 1 : RI(2, 3), a0 = R(0, 6.28); for (let k = 0; k < n; k++) { const a = a0 + k * 6.283 / n + R(-.4, .4), r = i === 0 ? 2.2 : R(.6, 1.8); looseShrub(b.x + Math.cos(a) * r, b.y + Math.sin(a) * r, R(1, 1.6), R(1.2, 1.9)); } });
  // G032: detrás del seto del círculo central, entre los senderos, canteros llenos de arbustos tupidos de ~1-1,3 m (pz_r1 al frente, pz_m1 y pz_c3
  // a la izquierda). Se hace en los 8 sectores (supuesto: el diseño es simétrico; las fotos muestran 3). Franja r 15,5-17,6 m sobre tierra
  for (let a = 0; a < 6.283; a += .062) for (const r of [15.55, 16.6, 17.55]) {
    const rr = r + R(-.2, .2), aa = a + R(-.02, .02), x = Math.cos(aa) * rr, z = Math.sin(aa) * rr;
    if (distPaths(x, z) < .75 || TRUNKS.some(t => Math.hypot(t.x - x, t.z - z) < t.r + .5) || LAMPS.some(l => Math.hypot(l.x - x, l.z - z) < .9) || BENCHES.some(b => Math.hypot(b.x - x, b.z - z) < 1.6)) continue;
    looseShrub(x, z, R(.85, 1.3) * (r > 17 ? .9 : 1), R(1.1, 1.5), COLS.shrub, 1.6);
  }
  // arbustos medidos en las fotos: el grande sobre tierra pelada de pz_n1, los dos sobre el pasto de pz_b1 y el de pz_b3
  soilPatch(-8.2, 29.4, 3.4); looseShrub(-8.5, 29.6, 2.1, 3.4);
  looseShrub(15.1, -27.4, 1.5, 1.7); looseShrub(15.3, -23.8, 1.3, 1.5); looseShrub(5.2, -33.4, 1.4, 1.8);
  const okStreetTree = (x, z) => !CROSS.some(c => x > c.zone.x0 - 3 && x < c.zone.x1 + 3 && (Math.abs(z - c.zone.z0) < 9 || Math.abs(z - c.zone.z1) < 9)) && !occupied(x, z);
  // G030: los árboles de vereda son plátanos (feb_c1, feb_c3, mad_-24, con_36 de ago 2024 sin hojas; sar_12 de feb 2017 con hojas): corteza crema
  // moteada (platBark, la misma de la plaza), fuste de ~3 m podado alto y copa que llega a 10-12 m. Se dejan con hojas, como la plaza (fotos de verano).
  // Cazuela cuadrada de tierra con cordón de hormigón (mad_-24)
  const streetPlat = (x, z, sc = R(.72, .86), tk = .58) => { tPlatano(x, z, sc, tk); plane('soil', x, .158, z, .95, .95, '#ffffff'); for (const [dx, dz, w, d] of [[0, .5, 1.08, .08], [0, -.5, 1.08, .08], [.5, 0, .08, 1.08], [-.5, 0, .08, 1.08]]) box('concrete', x + dx, .15, z + dz, w, .06, d, '#c9c3b8'); };
  for (let x = -40; x <= 40; x += 8.5) { if (x > -15 && x < 12) continue; const z = -(RO + .9); if (okStreetTree(x, z)) streetPlat(x, z); }
  for (const s of [-1, 1]) for (let t = -38; t <= 38; t += 11) { if (s === 1 && t > -43 && t < -10) continue; const x = s * (RO + .9); if (okStreetTree(x, t)) streetPlat(x, t); }
  for (let t = -38; t <= 38; t += 11) { const z = RO + .9; if (okStreetTree(t + 3, z)) streetPlat(t + 3, z); }
  // G030: frente a la Municipalidad la grilla de arriba se saltea, pero hay dos plátanos en cazuela junto al cordón (mad_-24: el tronco queda
  // ~1,1 m a la izquierda del eje de la cámara a 5,8 m, z ≈ -21; mad_-36: z ≈ -33). Se plantan por evidencia, sin el chequeo de 'occupied'
  for (const z of [-21.1, -33]) streetPlat(RO + .9, z);
  // G030: fila de plátanos de Madero al sur de Constitución, en las dos veredas (con_36); cada ~9 m desde pasada la esquina.
  // En con_36 superan el 3er piso y las copas casi se tocan sobre la calle: más grandes y de tronco más grueso que el resto de las veredas
  for (const x of [RE - .9, RO + .9]) for (let z = -62; z >= -120; z -= R(8.5, 9.5)) if (!occupied(x, z)) streetPlat(x + R(-.15, .15), z, R(1.05, 1.2), .72);
  flush(root);
  foliageIM(root, FOL, T.leaf, true, 1.4);
  // G014: borlas de las araucarias: una instancia aparte con textura de escobilla; la aguja es gruesa y casi no transmite luz
  foliageIM(root, NEEDLE, needleTex(), true, .25);
  // G043: tarjetas de hoja de los setos (quietos: sin viento)
  foliageIM(root, HEDGE, T.leaf, false);
}
// tarjetas de follaje instanciadas: la normal de cada tarjeta es la de la copa (aOut), así la copa se ilumina como un volumen
// G044: borde de las tarjetas sin serrucho. (1) El alfa se compensa por nivel de mip (si no, de lejos el promedio baja del corte y las
// copas se deshilachan en píxeles sueltos); (2) se afila a un ancho de 1 px con fwidth; (3) con MSAA (Alta/Ultra) va alpha-to-coverage, que
// convierte ese borde en cobertura parcial; sin MSAA (Media) el corte queda en .5 del alfa afilado (= el alphaTest de antes, .42).
// three 0.160 fuerza alfa 1 en materiales opacos (OPAQUE), así que el alfa se escribe a mano en la salida.
const FOL_CUT = { value: .5 };
// G055: contraluz. Las hojas dejan pasar luz: cuando el sol queda detrás de la tarjeta respecto de la cámara se suma luz transmitida,
// amarillenta (la hoja filtra el azul), con la sombra ya aplicada (así el interior de la copa, a la sombra de otras hojas, no brilla).
// Va dentro del bucle de luces direccionales de three (lights_fragment_begin), después del RE_Direct, donde directLight ya trae la sombra.
// trans: intensidad (0 = sin contraluz, el término ni se compila).
function translucentLights(trans) {
  const ch = THREE.ShaderChunk.lights_fragment_begin, i0 = ch.indexOf('NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )'), call = 'RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );', i1 = ch.indexOf(call, i0);
  if (!trans || i0 < 0 || i1 < 0) return ch;
  const add = `
		{ float bk = saturate( dot( - geometryViewDir, directLight.direction ) ), wr = saturate( dot( - geometryNormal, directLight.direction ) );
		  reflectedLight.directDiffuse += uTrans * directLight.color * material.diffuseColor * vec3( 1.12, 1.06, .55 ) * RECIPROCAL_PI * ( .45 * wr + 1.6 * pow( bk, 3.0 ) ); }`;
  return ch.slice(0, i1 + call.length) + add + ch.slice(i1 + call.length);
}
function foliageIM(root, list, map, wind, trans = 0) {
  if (!list.length) return null;
  const mat = std({ map, side: THREE.DoubleSide, roughness: .9 });
  // la normal de la copa se inclina hacia la cámara: vista desde abajo (rasante) el Fresnel del cielo las ponía casi blancas
  mat.onBeforeCompile = sh => {
    sh.uniforms.uCut = FOL_CUT; sh.uniforms.uTrans = { value: trans };
    sh.fragmentShader = 'uniform float uTrans;\n' + sh.fragmentShader.replace('#include <lights_fragment_begin>', translucentLights(trans));
    sh.vertexShader = 'attribute vec3 aOut;\n' + sh.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normalize(aOut);\n#ifdef USE_TANGENT\nvec3 objectTangent = vec3( tangent.xyz );\n#endif');
    sh.fragmentShader = 'uniform float uCut;\n' + sh.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;\nvec3 normal = normalize( normalize( vNormal ) + vec3( 0.0, 0.0, 0.9 ) );\nvec3 nonPerturbedNormal = normal;')
      .replace('#include <alphatest_fragment>', `{ vec2 tsz = vec2( textureSize( map, 0 ) ), ddx = dFdx( vMapUv * tsz ), ddy = dFdy( vMapUv * tsz );
  float mip = max( 0.0, 0.5 * log2( max( dot( ddx, ddx ), dot( ddy, ddy ) ) ) ), a = diffuseColor.a * ( 1.0 + mip * 0.25 );
  a = clamp( ( a - 0.42 ) / max( fwidth( a ), 1e-4 ) + 0.5, 0.0, 1.0 ); if ( a < uCut ) discard; diffuseColor.a = a; }`)
      .replace('#include <opaque_fragment>', 'gl_FragColor = vec4( outgoingLight, uCut > 0.25 ? 1.0 : diffuseColor.a );');
  };
  mat.customProgramCacheKey = () => 'fol' + (trans > 0 ? 't' : ''); // con y sin contraluz el shader es distinto: que no compartan programa
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: .42 });
  if (wind) { windPatch(mat, 'leaf'); windPatch(depth, 'leaf'); }
  const geo = new THREE.PlaneGeometry(1, 1), outArr = new Float32Array(list.length * 3), im = new THREE.InstancedMesh(geo, mat, list.length), mtx = new THREE.Matrix4(), inv = new THREE.Quaternion();
  list.forEach((f, i) => { mtx.compose(f.p, f.q, _s.set(f.sx ?? f.s, f.sy ?? f.s, f.sx ? 1 : f.s)); im.setMatrixAt(i, mtx); im.setColorAt(i, f.col); inv.copy(f.q).invert(); const lo = f.out.clone().applyQuaternion(inv); outArr.set([lo.x, lo.y, lo.z], i * 3); });
  geo.setAttribute('aOut', new THREE.InstancedBufferAttribute(outArr, 3));
  im.castShadow = true; im.receiveShadow = true; im.customDepthMaterial = depth; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; root.add(im);
  // alpha-to-coverage solo si el destino tiene MSAA (la calidad lo cambia en caliente): es estado de GL, no recompila
  im.onBeforeRender = r => { const rt = r.getRenderTarget(), a2c = !!(rt && rt.samples > 0); mat.alphaToCoverage = a2c; FOL_CUT.value = a2c ? .02 : .5; };
  return im;
}
let GRASS = null;
function buildGrass(root) {
  const blades = [], uvs = [];
  for (let b = 0; b < 7; b++) { const a = R(0, 6.28), r = R(0, .16), x = Math.cos(a) * r, z = Math.sin(a) * r, h = R(.05, .12), o = R(0, 6.28), w = .018, lx = Math.cos(o) * w, lz = Math.sin(o) * w, tx = R(-.05, .05), tz = R(-.05, .05); blades.push(x - lx, 0, z - lz, x + lx, 0, z + lz, x + tx, h, z + tz); uvs.push(0, 0, 1, 0, .5, 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(blades, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(blades.length).fill(0).map((_, i) => i % 3 === 1 ? 1 : 0), 3));
  const mat = std({ color: '#ffffff', roughness: .9, side: THREE.DoubleSide });
  // G032: la cara de atrás de cada hoja no da vuelta la normal (antes quedaba negra: las "púas oscuras"); se ilumina como el césped de abajo
  mat.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0;\nvec3 normal = normalize( vNormal );\nvec3 nonPerturbedNormal = normal;'); };
  windPatch(mat, 'grass');
  const N = 20000, im = new THREE.InstancedMesh(g, mat, N), mtx = new THREE.Matrix4(), col = new THREE.Color(); let n = 0;
  const greens = ['#6f9440', '#7a9a48', '#86a052', '#6a8c3c', '#93a65a', '#7d9646']; // G032: tonos del césped gastado (pz_b3), no más oscuros que el suelo
  // G032: en matas (ruido), no parejo; ralo bajo los árboles, donde el césped está gastado
  for (let i = 0; i < N * 4 && n < N; i++) { const x = R(-42.5, 42.5), z = R(-42.5, 42.5); if (NZ.fbm(x * .09 + 40, z * .09, 9, 3) < R(.36, .56) || TRUNKS.some(t => Math.hypot(t.x - x, t.z - z) < 2.2) && Math.random() < .75 || distPaths(x, z) < .25 || SOILS.some(([sx, sz, r]) => Math.hypot(x - sx, z - sz) < r * .85) || Math.hypot(x, z) < 6 || (Math.abs(x) > 38 && Math.abs(z) > 38 && Math.hypot(Math.abs(x) - 38, Math.abs(z) - 38) > 5)) continue; const s = R(.7, 1.35); _q.setFromEuler(_e.set(0, R(0, 6.28), 0)); mtx.compose(_p.set(x, .17, z), _q, _s.set(s, s * R(.8, 1.3), s)); im.setMatrixAt(n, mtx); im.setColorAt(n, col.set(pick(greens)).multiplyScalar(R(.88, 1.08))); n++; }
  im.count = n; im.receiveShadow = true; root.add(im); GRASS = im;
  // G013: sin flores sueltas en los canteros (no se ven en Street View)
}
