/* 3 de Febrero (vereda frente a la plaza), copiada de Street View (ago 2024), de Madero hacia Sarmiento */
function build3deFebrero() {
  push(BLD, .15, PITCH - BLD, Math.PI); // x local = 40,76 - x mundo
  const tw = (x, y, w, h, kind = 1) => fwin(x, y, w, h, kind, '#f2efe8'); // G037: con alféizar, dintel y hojas
  const reg = (x0, x1) => { const f = { M: curM().clone(), x0, x1, shop: true, near: true }; f.inv = f.M.clone().invert(); FACADES.push(f); };
  reg(5.5, 14.8); reg(44.8, 59.4); reg(38.6, 44.8); reg(59.4, 67);
  const iron = (x, y, w) => { box('stucco', x, y, .3, w + .4, .14, .7, '#e9e6de'); box('metal', x, y + 1.0, .62, w + .3, .05, .05, '#1c1f1f'); for (let b = -w / 2; b <= w / 2 + .01; b += .14) box('metal', x + b, y + .14, .62, .025, .86, .025, '#1c1f1f'); };
  // Banco Nación (999): neoclásico blanco, 2 plantas, gran ventanal en arco y balcones de hierro
  { const x0 = 0, w = 14.8, H = 12.2, cx = x0 + w / 2, W = '#ecebe5';
    box('stucco', cx, 0, -9, w, H, 18, W); box('stucco', cx, 0, .1, w, 1.0, .3, '#d9d7cf');
    for (let y = 1.4; y < 5.6; y += .55) box('stucco', cx, y, .06, w, .05, .14, '#d6d4cc');
    box('stucco', cx, 5.7, .15, w + .3, .4, .5, '#f4f3ee'); box('stucco', cx, 10.6, .2, w + .5, .55, .8, '#f4f3ee'); box('stucco', cx, 11.15, .05, w + .2, 1.0, .3, W);
    for (let k = 0; k < 18; k++) box('stucco', x0 + .4 + k * .82, 10.35, .3, .22, .3, .3, '#f4f3ee');
    arch('stucco', x0 + 4.2, .9, .3, 4.2, 5.4, .3, '#f4f3ee'); addWindow(x0 + 4.2, .9 + 2.35, .32, 3.2, 4.5, 2, 11); // ventanal en arco
    for (const xx of [x0 + 9.2, x0 + 12.4]) { tw(xx, 1.1, 1.3, 3.2, 2); box('wood', xx, 1.1, .2, 1.1, 2.9, .05, '#2a2522'); }
    for (const xx of [x0 + 2.2, x0 + 6.2, x0 + 9.2, x0 + 12.4]) { tw(xx, 6.6, 1.25, 2.9, 2); iron(xx, 6.45, 1.6); box('stucco', xx, 9.65, .2, 1.9, .3, .4, '#f4f3ee'); }
    { const g = new THREE.TorusGeometry(.55, .1, 6, 20); _m.makeTranslation(x0 + 4.2, 7.9, .25); addGeo('stucco', g, '#f4f3ee', _m); g.dispose(); }
    cyl('metal', x0 + 1.2, 4.2, .9, .025, .025, 1.8, 6, '#cfcfca'); // asta de bandera
    worldRect(x0, -18, x0 + w, .2); }
  // casona blanca italianizante
  { const x0 = 14.8, w = 7.6, H = 9.6, cx = x0 + w / 2;
    box('stucco', cx, 0, -8, w, H, 16, '#e6e3da'); box('stucco', cx, H - .8, .15, w + .2, .5, .6, '#f0eee7'); box('stucco', cx, 4.6, .1, w, .3, .35, '#f0eee7');
    tw(x0 + 1.8, 1.0, 1.2, 2.8); box('wood', x0 + 5.2, 0, .1, 1.3, 3.4, .06, '#2a2724');
    for (const xx of [x0 + 1.8, x0 + 5.2]) { tw(xx, 5.3, 1.2, 2.7); iron(xx, 5.15, 1.4); }
    worldRect(x0, -16, x0 + w, .2); }
  // 981: base de paneles verde oliva, planta baja retirada sobre columnas y torre con balcones
  { const x0 = 22.4, w = 16.2, cx = x0 + w / 2, OL = '#a9a47e';
    box('stucco', cx, 0, -12, w, 3.4, 20, '#d9d2c2'); // planta baja retirada (fondo)
    // G041: planta baja retirada vidriada (antes, un addWindow escondido detrás del muro y paños ciegos). SUPUESTO, sin foto de este
    // tramo (x mundo ≈ 2..18): local vidriado, frente del hall detrás de los canteros (paños fijos) y acceso al edificio con portero.
    vidriera(x0 + .2, 6.0, { h: 2.8, fascia: '#2e3031', fh: .45, marco: 'negro', puerta: 'der', pw: 1.0, seed: 21, z: -2, umbral: true });
    vidriera(x0 + 6.4, 6.6, { h: 2.8, fascia: null, marco: 'alu', puerta: null, panos: 4, kind: 2, trav: 2.3, zocalo: .2, seed: 22, z: -2, umbral: false });
    vidriera(x0 + 13.0, 3.0, { h: 2.8, fascia: null, marco: 'alu', puerta: 'der', pw: 1.2, kind: 2, trav: 2.3, zocalo: .2, seed: 23, z: -2 });
    numero(981, x0 + 14.2, 2.95, '#1d3b6b', '#f3f1ea', -1.97); box('metal', x0 + 14.9, 1.25, -1.96, .16, .24, .04, '#a9adab'); // chapa y portero eléctrico
    for (const xx of [x0 + 2.6, x0 + 6.4, x0 + 10.2, x0 + 13.8]) box('polished', xx, 0, -.6, .8, 3.4, .8, '#e6dccb');
    box('concrete', cx, 0, -1.2, 3.2, .45, 1.4, '#cfc6b4'); box('concrete', cx + 3.4, 0, -1.2, 2.4, .45, 1.4, '#cfc6b4');
    box('stucco', cx, 3.4, -9, w, 4.3, 18, OL);
    for (let k = 0; k <= 10; k++) box('stucco', x0 + k * w / 10, 3.4, .02, .06, 4.3, .05, '#8f8b6a');
    for (const [xx, ww] of [[x0 + 3.2, 3.6], [x0 + 8.2, 3.6], [x0 + 13.2, 3.2]]) addWindow(xx, 5.5, .06, ww, 1.6, 1, xx);
    for (let f = 0; f < 6; f++) { const y = 7.7 + f * 2.9; box('stucco', cx, y, -12, w - 1.2, 2.9, 14, '#ece6d6'); box('concrete', cx, y - .05, -4.2, w - .6, .18, 1.6, '#e3ddd0'); box('metal', cx, y + .95, -3.5, w - .8, .05, .05, '#2b2d2c'); for (let b = 0; b < 30; b++) box('metal', x0 + .6 + b * (w - 1.2) / 29, y + .13, -3.5, .025, .82, .025, '#2b2d2c'); addWindow(cx, y + 1.3, -4.98, w - 3, 2.2, 1, 40 + f); }
    worldRect(x0, -20, x0 + w, .2); }
  // angosto de ladrillo y blanco, 3 plantas
  { const x0 = 38.6, w = 6.2, cx = x0 + w / 2;
    box('brick', cx, 0, -8, w, 10.6, 16, '#ffffff'); box('stucco', cx, 0, .05, w, 3.6, .2, '#ece9e1');
    vidriera(x0 + .8, w - 1.6, { h: 2.95, fascia: null, marco: 'alu', puerta: 'der', persiana: 0, caja: true, seed: 52, z: .15 }); box('paint', cx, 3.0, .2, w - .6, .5, .12, '#d9d4c8');
    for (const y of [4.4, 7.4]) { tw(cx, y, 2.4, 2.0); box('stucco', cx, y + 2.3, .1, w, .25, .3, '#f0ede6'); }
    worldRect(x0, -16, x0 + w, .2); }
  // 4 plantas revestido en piedra gris, restaurante con mesas (Lo de Carlitos) y acceso de ambulancias
  { const x0 = 44.8, w = 14.6, cx = x0 + w / 2, GR = '#bdbab2'; // G121: se estira hasta 59,4 (antes 57,4) para cerrar con la casa 931
    box('stucco', cx, 0, -9, w, 15.6, 18, GR);
    box('wood', x0 + 4.5, 3.25, .06, 8.6, .35, .12, '#8a5a32'); for (const xx of [x0 + .45, x0 + 8.55]) box('wood', xx, 0, .06, .5, 3.25, .12, '#8a5a32'); vidriera(x0 + .7, 7.6, { h: 3.25, fascia: null, marco: 'madera', puerta: 'centro', pw: 1.1, zocalo: .45, persiana: 0, umbral: true, seed: 61 });
    // Family Group (feb_c1): local vidriado de perfil de aluminio, faja blanca y vinilo azul (posición junto a la 931, medida a ojo)
    vidriera(x0 + 11.45, 3.0, { h: 2.7, fh: .7, fascia: '#ecebe7', marco: 'alu', puerta: 'izq', seed: 62, cartel: { t: 'FAMILY GROUP', bg: '#ecebe7', fg: '#3f5f86', tipo: 'letras', w: 2.7, h: .46 } }); box('paint', x0 + 13.5, .6, .045, 1.1, 1.8, .005, '#2f5e9e');
    box('dark', x0 + 10.4, 0, .06, 1.9, 2.9, .05, '#141414'); box('paint', x0 + 9.1, .4, .45, .32, 2.2, .1, '#f4f4f4');
    box('paint', cx, 3.4, .2, w, .6, .3, '#4a4038');
    for (let f = 0; f < 3; f++) { const y = 4.4 + f * 3.4; for (const xx of [x0 + 2.4, x0 + 6.3, x0 + 10.2]) { tw(xx, y, 1.6, 1.9); box('metal', xx + .6, y - .2, .35, .7, .5, .45, '#e4e4e0'); } box('stucco', cx, y - .35, .5, w - .6, .14, 1.0, '#d2cfc8'); box('metal', cx, y + .65, .98, w - .6, .05, .05, '#2a2c2c'); }
    box('stucco', cx, 15.2, .2, w + .2, .4, .5, '#d9d6cf');
    for (let k = 0; k < 4; k++) { const tx = x0 + 1.5 + k * 2.3; cyl('wood', tx, .15, 2.2, .05, .05, .72, 6, '#6b4a30'); box('wood', tx, .87, 2.2, .75, .05, .75, '#7a5534'); for (const s of [-1, 1]) box('wood', tx + s * .55, .15, 2.2, .4, .45, .4, '#6b4a30'); }
    worldRect(x0, -18, x0 + w, .2); }
  // G121 (931, feb_c1/feb_c3): casa de 2 plantas con mansarda de pizarra; planta baja de ladrillo pintado de blanco
  // (puerta, 2 ventanas y un panel de jardín vertical), planta alta de ladrillo visto con 3 ventanas altas de marco blanco.
  // Medidas por proporción con la puerta (2,4 m supuesto); el ancho (7,6 m) cierra con el Juzgado en 67.
  { const x0 = 59.4, w = 7.6, cx = x0 + w / 2, WB = '#efede8';
    box('brick', cx, 3.1, -8, w, 3.1, 16, '#ffffff'); box('stucco', cx, 0, -8, w, 3.1, 16.02, WB);
    for (let y = .35; y < 3; y += .3) box('stucco', cx, y, .06, w - .5, .02, .03, '#e4e1db'); // hiladas del ladrillo pintado
    for (const xx of [x0 + .12, x0 + w - .12]) box('stucco', xx, 0, .06, .24, 6.2, .14, WB); // pilastras laterales
    box('stucco', cx, 3.0, .08, w, .28, .22, WB); box('stucco', cx, 6.0, .1, w + .1, .3, .32, WB); // fajas
    // G033 (feb_c1): puerta más ancha (~1,3 m con el marco) y marco blanco saliente; hoja abierta hacia adentro, se ve de canto a la izquierda
    for (const s of [-1, 1]) box('stucco', x0 + 1.8 + s * .62, 0, .1, .16, 2.62, .16, WB); box('stucco', x0 + 1.8, 2.5, .1, 1.4, .16, .18, WB); // jambas y dintel
    box('dark', x0 + 1.8, .02, .07, 1.08, 2.48, .02, '#2a2622'); box('paint', x0 + 1.37, .03, .14, .2, 2.44, .05, '#f6f5f2'); box('polished', x0 + 1.8, 0, .2, 1.4, .05, .3, '#cfcac0'); // vano, hoja y umbral
    for (const xx of [x0 + 3.7, x0 + 6.2]) tw(xx, .8, 1.25, 1.75, 1);
    // G040 (feb_c1): jardín vertical, manto de follaje con relieve (matas de hojas sueltas en varios verdes, alguna flor roja o azul)
    // sobre un bastidor blanco. Hash propio en vez de rnd() para no correr la secuencia aleatoria del resto de la ciudad.
    { const jx = x0 + 4.95, jw = 1.05, jh = 1.9, jy = .7, hs = i => { const s = Math.sin(i * 12.9898 + 78.233) * 43758.5453; return s - Math.floor(s); };
      const VERDES = ['#4e8d38', '#5c9c41', '#3e7a30', '#6aa94a', '#447f2f', '#78b455'];
      box('stucco', jx, jy - .06, .09, jw + .12, jh + .12, .04, WB); box('dark', jx, jy, .11, jw, jh, .02, '#2f5a26');
      let i = 0; for (let y = jy + .05; y < jy + jh - .03; y += .085) for (let x = jx - jw / 2 + .05; x < jx + jw / 2 - .03; x += .085) { i++;
        const a = hs(i), b = hs(i + 999), c = hs(i + 1999), flor = a > .965, s = flor ? .07 : .09 + .05 * b;
        box('dark', x + (b - .5) * .04, y - s / 2 + (c - .5) * .04, .14 + .03 * c, s, s * (.7 + .5 * a), .05 + .04 * b, flor ? (b > .5 ? '#8a2c34' : '#34407e') : VERDES[Math.floor(c * VERDES.length)], (a - .5) * .9, (b - .5) * .9, (c - .5) * 1.6); } }
    aire(x0 + 4.95, 4.3); box('metal', x0 + 2.75, 2.2, .1, .14, .26, .14, '#2a2c2c'); // split (feb_c1) y aplique junto a la puerta
    for (const xx of [x0 + 1.4, x0 + 3.7, x0 + 6.2]) { tw(xx, 3.35, 1.15, 2.15, 1); box('metal', xx, 3.9, .2, 1.2, .04, .04, '#1c1f1f'); for (let b = -.55; b < .56; b += .11) box('metal', xx + b, 3.35, .2, .02, .55, .02, '#1c1f1f'); } // barandas de hierro bajas
    box('roof', cx, 6.3, -.25, w, 1.35, .12, '#727a7f', -.32); box('roofFlat', cx, 6.3, -8.6, w, 1.25, 16, '#55595b'); // mansarda
    for (const s of [-.45, -.15, .15, .45]) box('roof', cx, 6.975 + s * .949 - .015, -.25 - s * .315 + .065, w, .03, .02, '#5c6368', -.32); // G033 (feb_c1): pizarra gris con hiladas
    worldRect(x0, -16, x0 + w, .2); }
  // esquina con Sarmiento: casona blanca de piedra almohadillada, basamento y 2 plantas altas, persianas grises (Juzgado de Paz)
  { const x0 = 67, w = 14.52, cx = x0 + w / 2, W = '#ecebe6', T = '#f6f5f1';
    box('stucco', cx, 0, -10, w, 12.4, 20, W); box('stucco', cx, 0, .06, w, .7, .16, '#c9c7bf');
    for (let y = .9; y < 11.6; y += .45) box('stucco', cx, y, .06, w, .05, .14, '#d9d8d2');
    // G122 (feb_c2/feb_c3): planta baja elevada sobre un basamento de ~2 m sin aberturas; dos filas de ventanas altas
    // (2,35–5,6 m con persiana gris bajada en 2/3, y 8,4–10,8 m) en vez de tres filas iguales. Medido con el paso de 3,6 m entre ejes.
    box('stucco', cx, 1.95, .14, w + .1, .25, .4, T); box('stucco', cx, 6.9, .14, w + .1, .3, .4, T); box('stucco', cx, 8.15, .12, w + .1, .18, .3, T); box('stucco', cx, 11.8, .2, w + .3, .6, .7, T);
    for (let k = 0; k < 4; k++) { const xx = x0 + 1.9 + k * 3.6;
      fwin(xx, 2.35, 1.5, 3.2, 1, T); box('paint', xx, 3.4, .14, 1.5, 2.15, .03, '#a9aaa6'); box('stucco', xx, 5.65, .16, 2.0, .22, .3, T);
      fwin(xx, 8.4, 1.5, 2.4, 1, T); box('paint', xx, 10.35, .14, 1.5, .45, .03, '#a9aaa6'); }
    // G033 (feb_c3): cinco macetas cuadradas de fibrocemento gris contra el basamento, con arbustos redondeados (antes, cajas grises sin plantas).
    // Posiciones medidas con el paso de ventanas de la foto (≈44 px/m). Hash propio para no correr rnd().
    { const hs = i => { const s = Math.sin(i * 91.17 + 12.3) * 43758.5453; return s - Math.floor(s); }, VERDES = ['#3f6f2e', '#4a7d35', '#355f28', '#57893d'];
      [72.0, 74.3, 76.6, 78.9, 81.0].forEach((mx, k) => { const zc = .42;
        box('concrete', mx, 0, zc, .52, .56, .52, '#8e918f'); box('concrete', mx, .56, zc, .56, .04, .56, '#9a9d9b'); box('dark', mx, .58, zc, .46, .02, .46, '#3b2f25');
        for (let j = 0; j < 24; j++) { const a = hs(k * 31 + j), b = hs(k * 31 + j + 7.7), c = hs(k * 31 + j + 15.1), r = .22 * Math.sqrt(a), t = b * 6.283, s = .09 + .08 * c;
          box('dark', mx + r * Math.cos(t), .6 + .3 * c * (1 - a * .6), zc + r * Math.sin(t), s, s * .9, s, VERDES[j % VERDES.length], a * 1.2, b * 1.5, c); } }); }
    regF(x0, x0 + w, false); worldRect(x0, -20, x0 + w, .2); }
  pop(); flush(SCENEROOT);
}
