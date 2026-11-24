/* Constitución (vereda de la iglesia), Street View feb 2017 / ago 2024: de Sarmiento hacia Madero */
function buildConstitucion() {
  push(-BLD, .15, -(PITCH - BLD), 0); // x local = x mundo + 40,76
  { const x0 = 0, w = 12.3; whiteCorner(x0, w); shopF(x0 + 6.4, 5.2, '#b5121b', null, { marco: 'negro', persiana: 0, puerta: 'izq', muro: '#eeede8', z: .14 }); medidor(x0 + 5.9, .45); regF(x0, x0 + w); worldRect(x0, -20, x0 + w, .2); }
  // Greit's: local bajo con toldo verde
  { const x0 = 12.3, w = 5.7, cx = x0 + w / 2; box('stucco', cx, 0, -8, w, 5.4, 16, '#e2d6c1'); shopF(x0 + .2, w - .4, '#3b2a3b', '#2f5d3a', { marco: 'alu', persiana: 0, caja: true, puerta: 'centro', muro: '#e2d6c1', alero: true }); moldura('stucco', cx, 5.0, w, '#efe7d8'); regF(x0, x0 + w); worldRect(x0, -16, x0 + w, .2); }
  // La Valenttia: tres plantas con balcón y remate ornamentado
  { const x0 = 18, w = 3.8, cx = x0 + w / 2, C = '#e8dcc4', T = '#f3ecdc';
    box('stucco', cx, 0, -8, w, 11, 16, C); shopF(x0 + .2, w - .4, '#f2efe8', null, { marco: 'madera', persiana: 0, puerta: 'der', muro: C });
    fwin(cx, 4.5, 1.4, 2.4, 1, T); ironBal(cx, 4.35, 2.4); fwin(cx, 7.7, 1.3, 2.1, 1, T);
    box('stucco', cx, 10.35, .2, w + .2, .1, .5, T); moldura('stucco', cx, 10.45, w + .1, T, .1); arch('stucco', cx, 10.8, .1, 2.2, 1.5, .25, T);
    regF(x0, x0 + w); worldRect(x0, -16, x0 + w, .2); }
  // Havanna
  { const x0 = 21.8, w = 3.6, cx = x0 + w / 2; box('stucco', cx, 0, -8, w, 8, 16, '#dcd2c2'); shopF(x0 + .15, w - .3, '#1b2b4f', '#24563a', { marco: 'negro', persiana: 0, puerta: 'izq', zcol: '#1b2b4f' }); fwin(cx, 4.6, 1.5, 2.0, 1); moldura('stucco', cx, 7.6, w, '#ece4d4'); aire(x0 + .7, 4.9); regF(x0, x0 + w); worldRect(x0, -16, x0 + w, .2); }
  // local azul (oficina de la parroquia)
  { const x0 = 25.4, w = 3.86, cx = x0 + w / 2; box('stucco', cx, 0, -8, w, 7, 16, '#e9e6de'); box('paint', cx, 0, .05, w, 3.8, .1, '#2c5f9e'); vidriera(x0 + .5, w - 1, { h: 2.9, fascia: null, marco: 'blanco', puerta: 'izq', reja: true, kind: 2, seed: 141, z: .1 }); fwin(cx, 4.4, 1.4, 1.8, 1); regF(x0, x0 + w); worldRect(x0, -16, x0 + w, .2); }
  // (29,3 a 50,1: la iglesia)
  // Grupo Scout: blanco grisáceo con puerta en arco
  { const x0 = 50.1, w = 6.7, cx = x0 + w / 2, T = '#f1efe9';
    box('stucco', cx, 0, -8, w, 8.4, 16, '#d9d6cf'); arch('stucco', cx, 0, .14, 2.2, 3.4, .14, T); arch('wood', cx, .05, .16, 1.6, 3.0, .02, '#5a3d28');
    for (const xx of [x0 + 1.2, x0 + 5.5]) fwin(xx, 1.0, 1.1, 2.0, 1, T);
    for (const xx of [x0 + 1.8, x0 + 4.9]) { fwin(xx, 4.6, 1.5, 2.2, 1, T); box('paint', xx, 5.6, .14, 1.5, 1.2, .03, '#7c7f7a'); }
    moldura('stucco', cx, 7.88, w + .1, T, .05, 1.4); regF(x0, x0 + w, false); worldRect(x0, -16, x0 + w, .2); }
  // Bigbang: local fucsia con toldo verde
  { const x0 = 56.8, w = 6, cx = x0 + w / 2; box('stucco', cx, 0, -8, w, 7.4, 16, '#f0ece4'); shopF(x0 + .2, w - .4, '#d6338a', '#3aa64a', { marco: 'alu', persiana: 0, caja: true, puerta: 'der', tproj: 1.3 }); fwin(x0 + 1.6, 4.5, 1.3, 1.8, 1); fwin(x0 + 4.4, 4.5, 1.3, 1.8, 1); moldura('stucco', cx, 6.95, w, '#f6f2ea', .05, 1.3); regF(x0, x0 + w); worldRect(x0, -16, x0 + w, .2); }
  // Pumba la Lumba: jugueteria con cartel de colores, tres plantas
  { const x0 = 62.8, w = 8, cx = x0 + w / 2; box('stucco', cx, 0, -8, w, 10.4, 16, '#ece3cf'); shopF(x0 + .2, w - .4, '#d4462e', null, { marco: 'alu', persiana: 0, caja: true, puerta: 'centro', panos: 2, muro: '#ece3cf' }); medidor(x0 + .45, .4);
    const cs = ['#f2c230', '#2f9bd6', '#e2412f', '#45b34a', '#f08a24']; cs.forEach((c, i) => box('paint', x0 + .9 + i * 1.55, 3.75, .1, 1.5, .9, .1, c));
    for (const y of [5.0, 7.7]) for (const xx of [x0 + 2, x0 + 6]) fwin(xx, y, 1.6, 1.7, 1); moldura('stucco', cx, 9.95, w, '#f5efe2', .05, 1.4); cano(x0 + w - .12, 0, 10); medidor(x0 + w - .5, .4);
    regF(x0, x0 + w); worldRect(x0, -16, x0 + w, .2); }
  // Gervasio Ipuche: dos plantas con balcón
  { const x0 = 70.8, w = 5.2, cx = x0 + w / 2; box('stucco', cx, 0, -8, w, 8, 16, '#e8e3d8'); shopF(x0 + .2, w - .4, '#1f3448', null, { marco: 'negro', persiana: 0, puerta: 'izq', alero: '#f1eee6' }); fwin(cx, 4.4, 1.4, 2.3, 1); aire(x0 + w - .7, 4.6); ironBal(cx, 4.25, 2.2); regF(x0, x0 + w); worldRect(x0, -16, x0 + w, .2); }
  // Farmacia Traynor: esquina con Madero, blanca, planta baja oscura
  // (Street View ago 2024, con_36): esquina con ochava, dos plantas; faja de vidrio espejado oscuro sobre la ochava y el lado de Madero (G034: también sobre Constitución, sin cartel: el de OSM duplicaba el propio), con las letras blancas; planta baja gris clara con ventanas enrejadas sobre Madero
  { const x0 = 76, w = 5.52, xe = x0 + w, o = 1.8, H = 7.4, W = '#dcd6cf', PB = '#e4e2dd', V = '#1e2428';
    box('stucco', (x0 + xe - o) / 2, 0, -8, w - o, H, 16, W); box('stucco', xe - o / 2, 0, -8.9, o, H, 14.2, W); box('stucco', xe - o, 0, -o, o * Math.SQRT2, H, o * Math.SQRT2, W, 0, Math.PI / 4);
    box('stucco', (x0 + xe - o) / 2, 0, .04, w - o, 3.3, .1, PB); shopF(x0 + .3, w - o - .5, null, null, { marco: 'alu', persiana: 0, puerta: 'der', zcol: '#8c8a85', z: .09 });
    box('glass', (x0 + xe - o) / 2, 3.3, .2, w - o, 1.05, .4, V); // G034 (con_36): la faja espejada sigue sobre Constitución, sin cartel
    box('stucco', (x0 + xe - o) / 2, H - .35, .12, w - o + .1, .35, .35, '#ebe7e1');
    push(xe - o / 2, 0, -o / 2, Math.PI / 4); { const d = o * Math.SQRT2; box('stucco', 0, 0, .04, d, 3.3, .1, PB); box('dark', 0, 0, .1, 1.3, 2.6, .02, '#2b2d2d'); box('glass', 0, 3.3, .2, d, 1.05, .4, V); box('stucco', 0, H - .35, .12, d + .1, .35, .35, '#ebe7e1'); } pop();
    push(xe, 0, -o, Math.PI / 2); // lado de Madero: x local crece alejándose de la plaza
    { const L = 14.2; box('stucco', L / 2, 0, .04, L, 3.3, .1, PB); box('glass', L / 2, 3.3, .2, L, 1.05, .4, V); box('stucco', L / 2, H - .35, .12, L + .1, .35, .35, '#ebe7e1'); box('stucco', L / 2, 0, .1, L, .35, .12, '#c9c5bd');
      xsign('FARMACIA TRAYNOR', V, '#f2f2ef', 6.6, 3.82, 8.4, .8, .42);
      for (const [xx, ww] of [[2.4, 2.8], [8.2, 1.0], [10.4, 1.6]]) { box('stucco', xx, .55, .12, ww + .3, 2.35, .06, '#f2f0ec'); addWindow(xx, 1.7, .16, ww, 2.1, 0, 177 + xx); for (let b = -ww / 2 + .1; b < ww / 2; b += .16) box('metal', xx + b, .65, .2, .025, 2.1, .025, '#2a2c2c'); }
      box('stucco', 5.4, 0, .12, 1.3, 2.75, .06, '#f2f0ec'); box('wood', 5.4, .05, .14, 1.0, 2.6, .02, '#5b4a3a'); }
    pop();
    regF(x0, xe - o); worldRect(x0, -16, xe, .2); }
  pop(); flush(SCENEROOT);
}
