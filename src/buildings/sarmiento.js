/* Sarmiento (vereda frente a la plaza), Street View feb 2017: de 3 de Febrero hacia Constitución */
function buildSarmiento() {
  push(-(PITCH - BLD), .15, BLD, Math.PI / 2); // x local = 40,76 - z mundo
  // torre de departamentos roja en la esquina con 3 de Febrero (13 plantas, balcones con baranda de vidrio)
  { const w = 12.8, cx = w / 2, RD = '#b9503f';
    box('stucco', cx, 0, -11, w, 3.8, 18, '#cfcac0'); addWindow(cx, 1.8, -1.95, w - 2, 3.0, 0, 111);
    for (const xx of [.45, 4.4, 8.4, 12.35]) box('polished', xx, 0, -.4, .75, 3.8, .75, '#c9c5bd');
    for (let f = 0; f < 12; f++) { const y = 3.8 + f * 2.9; box('stucco', cx, y, -10, w, 2.9, 20, RD);
      fwin(3, y + .8, 2.6, 1.5, 1, '#e9e6df'); box('metal', 3, y + .35, .3, 1.4, .5, .5, '#e4e4e0');
      box('concrete', 9, y - .05, .7, 6.8, .2, 1.4, '#a64838'); box('railGlass', 9, y + .15, 1.38, 6.6, 1.0, .03, '#ffffff'); addWindow(9, y + 1.3, .06, 5.6, 2.2, 1, 120 + f); }
    box('stucco', cx, 38.6, -10, w, .6, 20, '#a64838'); box('concrete', cx - 2, 39.2, -9, 4, 2.4, 4, '#cfc9be');
    regF(0, w); worldRect(0, -20, w, .2); }
  // edificio rojo de dos plantas: CTEP, local verde y sombrillas naranjas
  { const x0 = 12.8, w = 16, cx = x0 + w / 2, RD = '#c93a3e';
    box('stucco', cx, 0, -9, w, 7.8, 18, RD);
    shopF(x0 + .3, 4.6, '#d8d8d2', null, { marco: 'negro', persiana: .35, reja: true, puerta: 'der', muro: RD }); shopF(x0 + 5.2, 6.0, '#3fae49', null, { marco: 'madera', persiana: 0, caja: true, puerta: 'centro', muro: RD }); shopF(x0 + 11.6, 4.1, '#a92f33', null, { marco: 'negro', persiana: .55, puerta: 'izq', muro: RD });
    aire(x0 + 9.4, 4.9); cano(x0 + 15.8, 0, 7.6); medidor(x0 + 4.95, .45);
    xsign('CTEP', '#d8d8d2', '#23307a', x0 + 2.6, 3.37, 2.6, .62, .15); box('metal', x0 + 8.2, 3.07, .2, 2.5, .6, .14, '#1d1f1e'); xsign('LAS TOTORAS', '#2a2621', '#f1ece0', x0 + 8.2, 3.37, 2.4, .5, .275); // caja de luz oscura (sar_0)
    box('paint', x0 + 3, 4.6, .1, 3.4, 2.8, .05, '#7d6f66'); // mural
    for (const xx of [x0 + 7.4, x0 + 11.6]) fwin(xx, 4.7, 1.6, 1.6, 1, '#efe9e0');
    moldura('stucco', cx, 7.45, w + .1, '#b23338', .05, 1.3);
    umbrella(x0 + 7, 2.8, '#e2782b'); umbrella(x0 + 10.2, 2.8, '#e2782b');
    regF(x0, x0 + w); worldRect(x0, -18, x0 + w, .2); }
  // casa blanca con guardas rojas y portón en arco
  { const x0 = 28.8, w = 8, cx = x0 + w / 2;
    box('stucco', cx, 0, -8, w, 6.6, 16, '#ece9e3'); box('paint', cx, 0, .05, w, .6, .12, '#b53236');
    arch('paint', x0 + 5.4, 0, .14, 2.7, 3.6, .14, '#b53236'); arch('dark', x0 + 5.4, 0, .16, 2.0, 3.25, .02, '#1b1a19');
    fwin(x0 + 2, 1.1, 1.3, 1.9, 1, '#b53236'); box('roof', cx, 5.1, .4, w + .2, .16, 1.0, '#a5492f', -.38);
    // G040 (sar_0): cerco sobre la línea municipal: murete rojo con coronamiento blanco, pilares blancos con sombrerete rojo,
    // paño de reja con planchuela abajo y arriba y puntas de lanza, y portón de dos hojas con remate en arco y volutas frente al arco
    { const R = '#b53236', K = '#1d1f1f', zf = .9;
      box('paint', cx, 0, zf, w, .55, .22, R); box('stucco', cx, .55, zf, w + .04, .05, .28, '#f1eee8');
      for (const px of [x0 + .2, x0 + 3.8, x0 + 7.8]) { box('stucco', px, 0, zf, .38, 1.75, .38, '#f1eee8'); box('paint', px, 1.75, zf, .46, .1, .46, R); }
      const reja = (a, b, y0, top) => { // top(x) = alto de cada barrote
        for (let x = a + .06; x < b - .03; x += .12) { const t = top(x); box('metal', x, y0, zf, .022, t - y0, .022, K); box('metal', x, t, zf, .045, .045, .016, K, 0, 0, Math.PI / 4); }
        box('metal', (a + b) / 2, y0 + .06, zf, b - a, .04, .03, K); };
      reja(x0 + .39, x0 + 3.61, .6, () => 1.55); box('metal', x0 + 2, 1.42, zf, 3.22, .04, .03, K); // paño izquierdo con planchuela superior
      const g0 = x0 + 3.99, g1 = x0 + 7.61, gc = (g0 + g1) / 2, hw = (g1 - g0) / 2, arcY = x => 1.95 + .55 * Math.sqrt(Math.max(0, 1 - ((x - gc) / hw) ** 2));
      reja(g0, g1, .6, arcY); box('metal', gc, 1.05, zf, g1 - g0, .04, .03, K); box('metal', gc, 1.9, zf, g1 - g0, .045, .035, K); box('metal', gc, .6, zf, .07, 1.85, .05, K); // portón: travesaños y batiente
      for (let i = 0; i < 10; i++) { const xa = g0 + (g1 - g0) * i / 10, xb = g0 + (g1 - g0) * (i + 1) / 10; between('metal', new V3(xa, arcY(xa) + .02, zf), new V3(xb, arcY(xb) + .02, zf), .018, .018, K, 4); } // arco
      { const g = new THREE.TorusGeometry(.13, .012, 4, 14); for (const dx of [-1.2, -.6, 0, .6, 1.2]) { _m.makeTranslation(gc + dx, (1.95 + arcY(gc + dx)) / 2 + .02, zf); addGeo('metal', g, K, _m); } g.dispose(); } } // volutas
    regF(x0, x0 + w, false); worldRect(x0, -16, x0 + w, .2); }
  // Holy Beer: rojo, planta alta blanca y balaustrada
  { const x0 = 36.8, w = 7, cx = x0 + w / 2, T = '#ece6da';
    box('stucco', cx, 0, -8, w, 7.2, 16, '#d4353c'); shopF(x0 + .3, w - .6, '#2a1f14', null, { marco: 'madera', persiana: 0, caja: true, puerta: 'izq', panos: 3, muro: '#d4353c' }); medidor(x0 + 6.75, .5);
    box('stucco', cx, 3.8, -.05, w, 3.4, .12, T); box('stucco', cx, 3.75, .02, w, .08, .2, T); fwin(x0 + 1.8, 4.3, 1.3, 2, 1, T); fwin(x0 + 5.2, 4.3, 1.3, 2, 1, T);
    box('paint', cx, 3.75, .3, w - .4, .45, .05, '#7d3f8c'); balus(x0, x0 + w, 7.2, T);
    regF(x0, x0 + w); worldRect(x0, -16, x0 + w, .2); }
  // gris claro de dos plantas con portón de garaje (Hormiga Negra)
  { const x0 = 43.8, w = 11, cx = x0 + w / 2;
    box('stucco', cx, 0, -8, w, 7.2, 16, '#dcd8cf'); box('stucco', cx, 0, .05, w, .9, .12, '#8f6a55');
    box('wood', x0 + 2, 0, .1, 2.8, 2.8, .06, '#6b4a2e'); for (let k = 0; k < 7; k++) box('wood', x0 + 2, .2 + k * .38, .14, 2.7, .05, .02, '#5a3d25'); box('metal', x0 + 2, 2.8, .1, 3.0, .12, .1, '#3a3d3c');
    shopF(x0 + 4.4, 6.2, '#121212', null, { marco: 'negro', persiana: .3, caja: true, puerta: 'izq', muro: '#dcd8cf', zcol: '#8f6a55', z: .11 });
    for (const xx of [x0 + 2, x0 + 5.6, x0 + 9]) { fwin(xx, 4.2, 1.4, 1.9, 1); box('paint', xx, 5.2, .14, 1.4, .9, .03, '#cfccc4'); }
    moldura('stucco', cx, 6.8, w + .1, '#e6e3dc', .05, 1.3); cano(x0 + .12, 0, 6.9);
    regF(x0, x0 + w); worldRect(x0, -16, x0 + w, .2); }
  // casona blanca neoclásica de la esquina con Constitución
  { const x0 = 54.8, w = 26.72, cx = x0 + w / 2;
    whiteCorner(x0, w);
    regF(x0, x0 + w, false); worldRect(x0, -20, x0 + w, .2); }
  pop(); flush(SCENEROOT);
}
function whiteCorner(x0, w) {
  const cx = x0 + w / 2, W = '#eeede8', T = '#f7f6f2';
  box('stucco', cx, 0, -10, w, 10, 20, W); box('stucco', cx, 0, .06, w, .8, .15, '#b9a99a');
  box('stucco', cx, 4.6, .12, w + .1, .3, .4, T); box('stucco', cx, 4.52, .16, w + .1, .08, .44, T); box('stucco', cx, 8.95, .12, w + .2, .15, .3, T); moldura('stucco', cx, 9.1, w + .2, T, .1, 1.6);
  const n = Math.max(2, Math.round(w / 3.8));
  for (let k = 0; k < n; k++) { const xx = x0 + (k + .5) * w / n; fwin(xx, 1.2, 1.5, 2.8, 1, T); box('paint', xx, 2.7, .12, 1.5, 1.3, .03, '#dedcd5'); fwin(xx, 5.4, 1.6, 2.9, 2, T); box('stucco', xx, 8.5, .14, 2.2, .22, .3, T); }
}
