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
    for (let k = 0; k < 3; k++) box('metal', x0 + 4 + k * 6, H, -4 - k * 3, 1.4, 1.0, .9, '#cfd2d0'); // equipos de aire
    xsign('Bingo King', '#eeece7', '#c42029', x0 + 8, 6.5, 11, 1.9, .32);
    regF(x0, x0 + w); worldRect(x0, -28, x0 + w, .2); }
  // Leo Resia & Cía: planta baja en travertino, faja negra con letras y balaustrada
  { const x0 = 50.8, w = 11, cx = x0 + w / 2;
    box('stucco', cx, 0, -12, w, 5.4, 24, '#e9e5dc'); box('polished', cx, 0, .06, w, 3.3, .12, '#d8ccb4');
    addWindow(x0 + 2.2, 1.75, .14, 2.6, 2.3, 0, 81); addWindow(x0 + 6.1, 1.75, .14, 2.4, 2.3, 0, 82);
    box('dark', x0 + 4.15, .3, .13, 1.0, 2.8, .02, '#2a2a28'); box('dark', x0 + 9.4, 0, .13, 2.5, 3.1, .02, '#141312');
    box('paint', cx, 3.25, .2, w, 1.0, .35, '#151514'); xsign('LEO RESIA & CIA', '#151514', '#e8e4da', cx, 3.75, 9.6, .78, .42);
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
    box('paint', x0 + 7.75, 2.75, .16, 2.3, .65, .2, '#6d4529'); addWindow(x0 + 7.75, 1.4, .12, 2.0, 2.6, 0, 91); // kiosco 24/7
    fwin(x0 + 1.7, 4.4, 1.0, 1.6, 1, T); for (let b = -.4; b <= .41; b += .2) box('metal', x0 + 1.7 + b, 4.3, .2, .03, 1.8, .03, '#202222');
    for (const xx of [x0 + 4.6, x0 + 7.2]) { fwin(xx, 4.1, 1.2, 2.5, 1, T); box('stucco', xx, 6.75, .2, 1.7, .25, .4, T); }
    ironBal(x0 + 5.9, 3.9, 4.6);
    regF(x0, x0 + w); worldRect(x0, -16, x0 + w, .2); }
  // Madero Remises + Tase Venda: planta baja vidriada, caja de vidrio de dos pisos y torre de viviendas retirada
  { const x0 = 70.8, w = 10.72, cx = x0 + w / 2;
    box('stucco', cx, 0, -10, w, 3.6, 20, '#d5d3ce'); addWindow(cx - 1, 1.7, .1, w - 3, 3.0, 0, 101); box('metal', x0 + w - 1.2, 0, .05, 2.2, 3.4, .1, '#2b2e2f');
    box('paint', x0 + 3.6, 3.5, .9, 7, .55, 1.8, '#1e1f21');
    { const g = new THREE.CylinderGeometry(1.75, 1.75, .2, 28).rotateX(Math.PI / 2); _m.makeTranslation(x0 + 3.6, 4.55, 1.85).multiply(new THREE.Matrix4().makeScale(1, .5, 1)); addGeo('paint', g, '#ececea', _m); g.dispose(); }
    xsign('MADERO', '#ececea', '#1d3b8a', x0 + 3.6, 4.6, 2.5, .5, 1.97);
    xsign('TASE VENDA', '#1a1c1e', '#f1f1ee', x0 + 8.6, 3.2, 3.6, .55, .2);
    box('stucco', cx, 3.6, -10, w, 6.4, 20, '#e7e5e0'); addWindow(cx, 6.8, .06, w - .6, 6.0, 2, 102);
    for (let k = 0; k <= 9; k++) box('metal', x0 + .3 + k * (w - .6) / 9, 3.8, .1, .07, 6.0, .06, '#c9ccca');
    for (let f = 0; f < 9; f++) { const y = 10 + f * 2.9; box('stucco', cx, y, -9, w - .6, 2.9, 14, '#d9cbb4'); box('concrete', cx, y - .05, -1.3, w - .4, .16, 1.4, '#e7e2d8'); box('metal', cx, y + .95, -.62, w - .5, .05, .05, '#2b2d2c'); for (let b = 0; b < 26; b++) box('metal', x0 + .5 + b * (w - 1) / 25, y + .11, -.62, .025, .84, .025, '#2b2d2c'); addWindow(cx, y + 1.25, -1.95, w - 2.4, 2.1, 1, 110 + f); }
    regF(x0, x0 + w); worldRect(x0, -20, x0 + w, .2); }
  pop(); flush(SCENEROOT);
}
