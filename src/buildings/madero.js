/* Madero (vereda frente a la plaza), Street View ago 2024: Municipalidad, Bingo King, Leo Resia & Cía, casa amarilla 1274, Madero Remises */
function buildMadero() {
  push(PITCH - BLD, .15, -BLD, -Math.PI / 2); // x local = z mundo + 40,76
  // Bingo King: revestimiento blanco de tablas horizontales sobre una arcada
  { const x0 = 27.7, w = 23.1, cx = x0 + w / 2, H = 9.8;
    box('stucco', cx, 0, -14, w, H, 28, '#e4ded2'); box('polished', cx, 0, .12, w, .55, .25, '#3b302b');
    for (let y = 4.35; y < H - .3; y += .32) box('stucco', cx, y, .14, w, .1, .14, '#f4f2ee');
    box('stucco', cx, 4.05, .12, w + .1, .25, .35, '#d6cfc0');
    for (let k = 0; k < 5; k++) { const ax = x0 + 2.6 + k * 4.5; arch('dark', ax, .55, .13, 3.6, 3.45, .02, '#1b1817'); if (k > 0 && k !== 2) addWindow(ax, .55 + 1.25, .14, 2.4, 2.5, 0, 300 + k); }
    arch('paint', x0 + 11.6, .55, .15, 3.3, 3.25, .02, '#2f5d9a'); // vinilo de ruleta
    // G034 (mad_-24): en el primer arco, junto a la Municipalidad, puerta blanca de dos hojas con tableros vidriados y banderola
    { const ax = x0 + 2.6, K = '#f1efe9', dw = 1.9, dh = 2.95, z = .27;
      box('paint', ax, 0, z, dw + .24, .1, .06, K); for (const s of [-1, 1]) box('paint', ax + s * (dw / 2 + .06), 0, z, .12, dh + .1, .06, K); box('paint', ax, dh, z, dw + .24, .12, .06, K); // marco
      for (const s of [-1, 1]) { const hx = ax + s * dw / 4; box('paint', hx, .02, z - .01, dw / 2 - .02, dh - .04, .05, K);
        box('dark', hx, 1.05, z + .02, dw / 2 - .3, 1.7, .01, '#2a2f33'); box('paint', hx, 1.85, z + .025, dw / 2 - .3, .05, .01, K); box('paint', hx, .25, z + .02, dw / 2 - .3, .6, .015, '#e6e3dc'); } // tableros: vidrio arriba, ciego abajo
      box('metal', ax - .08, 1.15, z + .05, .03, .22, .03, '#b8a66a'); box('metal', ax + .08, 1.15, z + .05, .03, .22, .03, '#b8a66a'); // manijas
      box('paint', ax, dh + .12, z - .02, 3.6, .07, .05, K); const sw = 1.8 - dw / 2 - .12; for (const s of [-1, 1]) box('stucco', ax + s * (1.8 - sw / 2), .55, .16, sw, dh + .12 - .55, .03, '#efece5'); } // derrames blancos a los lados de la puerta // travesaño bajo la banderola (el arco oscuro hace de vidrio)
    for (let k = 0; k < 3; k++) box('metal', x0 + 4 + k * 6, H, -4 - k * 3, 1.4, 1.0, .9, '#cfd2d0'); // equipos de aire
    box('metal', x0 + 8, 5.51, .2, 11.1, 1.98, .22, '#d8d6d0'); xsign('Bingo King', '#eeece7', '#c42029', x0 + 8, 6.5, 11, 1.9, .32); // caja de luz con canto
    regF(x0, x0 + w); worldRect(x0, -28, x0 + w, .2); }
  // Leo Resia & Cía: planta baja en travertino, faja negra con letras y balaustrada
  { const x0 = 50.8, w = 11, cx = x0 + w / 2;
    box('stucco', cx, 0, -12, w, 5.4, 24, '#e9e5dc'); box('polished', cx, 0, .06, w, 3.3, .12, '#d8ccb4');
    // G037: dos paños fijos de perfil negro a los lados de la puerta vidriada y el portón con persiana cerrada (mad_0, mad_12)
    const vo = { z: .12, h: 3.2, fascia: null, marco: 'negro', umbral: false, zocalo: .45, zcol: '#cbbfa6' };
    vidriera(x0 + .9, 2.6, { ...vo, puerta: null, seed: 81 }); vidriera(x0 + 3.6, 1.1, { ...vo, puerta: 'centro', pw: 1.0, seed: 83 }); vidriera(x0 + 4.85, 2.5, { ...vo, puerta: null, seed: 82 });
    vidriera(x0 + 8.15, 2.5, { ...vo, puerta: null, persiana: 1, pcol: '#3a3b3a' });
    box('paint', cx, 3.25, .2, w, 1.0, .35, '#151514'); moldura('paint', cx, 4.2, w, '#151514', .05, .6); letras('LEO RESIA & CIA', '#151514', '#e8e4da', cx, 3.75, 9.6, .78, .38);
    box('stucco', cx, 4.3, .1, w, 1.1, .2, '#efece5'); box('stucco', cx, 5.25, .2, w + .2, .2, .5, '#f3f1ec');
    balus(x0, x0 + w, 5.45, '#f3f1ec');
    regF(x0, x0 + w); worldRect(x0, -24, x0 + w, .2); }
  // casa amarilla 1274: puerta en arco, ventana rombo, kiosco 24/7 y balcón de hierro
  { const x0 = 61.8, w = 9, cx = x0 + w / 2, H = 8, Y = '#efc430', T = '#f6f3ea';
    box('stucco', cx, 0, -8, w, H, 16, Y); arch('stucco', x0 + 2.4, H - 1.6, .02, 3.4, 3.1, .3, Y); box('stucco', x0 + 2.4, H + 1.45, .02, .5, .3, .3, T);
    box('roof', cx, H - .5, .35, w + .3, .14, 1.0, '#b5643a', -.4); box('stucco', cx, 3.55, .12, w, .25, .35, T);
    arch('stucco', x0 + 1.5, 0, .14, 2.0, 3.1, .14, T); arch('paint', x0 + 1.5, .05, .16, 1.3, 2.6, .02, '#f1eee6'); box('dark', x0 + 1.5, .9, .17, .9, 1.3, .02, '#2a2b2b');
    box('stucco', x0 + 3.7, 1.55, .15, 1.0, 1.0, .12, T, 0, 0, Math.PI / 4); box('dark', x0 + 3.7, 1.72, .22, .55, .55, .02, '#222', 0, 0, Math.PI / 4);
    fwin(x0 + 5.3, 1.1, 1.3, 1.7, 1, T); for (let b = -.6; b <= .61; b += .2) box('metal', x0 + 5.3 + b, 1.0, .2, .03, 1.9, .03, '#202222');
    // kiosco 24/7 (mad_24): frente abierto de perfil negro, faja de tablas de madera y persiana subida
    vidriera(x0 + 6.6, 2.3, { h: 2.75, fascia: null, marco: 'negro', puerta: 'izq', pw: .9, persiana: 0, seed: 91 });
    for (let k = 0; k < 5; k++) box('wood', x0 + 7.75, 2.76 + k * .14, .2 - k * .01, 2.45, .12, .07, k % 2 ? '#7a5132' : '#6d4529');
    numero(1274, x0 + 1.5, 3.3, '#f6f3ea', '#2b2b2b', .17); medidor(x0 + 6.25, .4); // numeración sobre la puerta (mad_24)
    fwin(x0 + 1.7, 4.4, 1.0, 1.6, 1, T); for (let b = -.4; b <= .41; b += .2) box('metal', x0 + 1.7 + b, 4.3, .2, .03, 1.8, .03, '#202222');
    for (const xx of [x0 + 4.6, x0 + 7.2]) { fwin(xx, 4.1, 1.2, 2.5, 1, T); box('stucco', xx, 6.75, .2, 1.7, .25, .4, T); }
    ironBal(x0 + 5.9, 3.9, 4.6);
    regF(x0, x0 + w); worldRect(x0, -16, x0 + w, .2); }
  // Madero Remises + Tase Venda: planta baja vidriada, caja de vidrio de dos pisos y torre de viviendas retirada
  { const x0 = 70.8, w = 10.72, cx = x0 + w / 2;
    box('stucco', cx, 0, -10, w, 3.6, 20, '#d5d3ce'); vidriera(x0 + .2, w - 2.6, { h: 3.4, fascia: null, marco: 'alu', puerta: 'centro', pw: 1.6, kind: 2, seed: 101 }); box('metal', x0 + w - 1.2, 0, .05, 2.2, 3.4, .1, '#2b2e2f');
    box('paint', x0 + 3.6, 3.5, .9, 7, .55, 1.8, '#1e1f21');
    { const g = new THREE.CylinderGeometry(1.75, 1.75, .2, 28).rotateX(Math.PI / 2); _m.makeTranslation(x0 + 3.6, 4.55, 1.85).multiply(new THREE.Matrix4().makeScale(1, .5, 1)); addGeo('paint', g, '#ececea', _m); g.dispose(); }
    xsign('MADERO', '#ececea', '#1d3b8a', x0 + 3.6, 4.6, 2.5, .5, 1.97);
    box('metal', x0 + 8.6, 2.88, .1, 3.7, .64, .18, '#121314'); xsign('TASE VENDA', '#1a1c1e', '#f1f1ee', x0 + 8.6, 3.2, 3.6, .55, .2);
    box('stucco', cx, 3.6, -10, w, 6.4, 20, '#e7e5e0'); addWindow(cx, 6.8, .06, w - .6, 6.0, 2, 102);
    for (let k = 0; k <= 9; k++) box('metal', x0 + .3 + k * (w - .6) / 9, 3.8, .1, .07, 6.0, .06, '#c9ccca');
    for (let f = 0; f < 9; f++) { const y = 10 + f * 2.9; box('stucco', cx, y, -9, w - .6, 2.9, 14, '#d9cbb4'); box('concrete', cx, y - .05, -1.3, w - .4, .16, 1.4, '#e7e2d8'); box('metal', cx, y + .95, -.62, w - .5, .05, .05, '#2b2d2c'); for (let b = 0; b < 26; b++) box('metal', x0 + .5 + b * (w - 1) / 25, y + .11, -.62, .025, .84, .025, '#2b2d2c'); addWindow(cx, y + 1.25, -1.95, w - 2.4, 2.1, 1, 110 + f); }
    regF(x0, x0 + w); worldRect(x0, -20, x0 + w, .2); }
  pop(); flush(SCENEROOT);
}
