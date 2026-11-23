/* Constitución (vereda de la iglesia), Street View feb 2017 / ago 2024: de Sarmiento hacia Madero */
function buildConstitucion() {
  push(-BLD, .15, -(PITCH - BLD), 0); // x local = x mundo + 40,76
  { const x0 = 0, w = 12.3; whiteCorner(x0, w); shopF(x0 + 6.4, 5.2, '#b5121b'); regF(x0, x0 + w); worldRect(x0, -20, x0 + w, .2); }
  // Greit's: local bajo con toldo verde
  { const x0 = 12.3, w = 5.7, cx = x0 + w / 2; box('stucco', cx, 0, -8, w, 5.4, 16, '#e2d6c1'); shopF(x0 + .2, w - .4, '#3b2a3b', '#2f5d3a'); box('stucco', cx, 5.0, .12, w, .35, .4, '#efe7d8'); regF(x0, x0 + w); worldRect(x0, -16, x0 + w, .2); }
  // La Valenttia: tres plantas con balcón y remate ornamentado
  { const x0 = 18, w = 3.8, cx = x0 + w / 2, C = '#e8dcc4', T = '#f3ecdc';
    box('stucco', cx, 0, -8, w, 11, 16, C); shopF(x0 + .2, w - .4, '#f2efe8');
    fwin(cx, 4.5, 1.4, 2.4, 1, T); ironBal(cx, 4.35, 2.4); fwin(cx, 7.7, 1.3, 2.1, 1, T);
    box('stucco', cx, 10.4, .2, w + .2, .4, .5, T); arch('stucco', cx, 10.8, .1, 2.2, 1.5, .25, T);
    regF(x0, x0 + w); worldRect(x0, -16, x0 + w, .2); }
  // Havanna
  { const x0 = 21.8, w = 3.6, cx = x0 + w / 2; box('stucco', cx, 0, -8, w, 8, 16, '#dcd2c2'); shopF(x0 + .15, w - .3, '#1b2b4f', '#24563a'); fwin(cx, 4.6, 1.5, 2.0, 1); box('stucco', cx, 7.6, .12, w, .35, .4, '#ece4d4'); regF(x0, x0 + w); worldRect(x0, -16, x0 + w, .2); }
  // local azul (oficina de la parroquia)
  { const x0 = 25.4, w = 3.86, cx = x0 + w / 2; box('stucco', cx, 0, -8, w, 7, 16, '#e9e6de'); box('paint', cx, 0, .05, w, 3.8, .1, '#2c5f9e'); addWindow(cx, 1.6, .12, w - 1, 2.6, 0, 141); fwin(cx, 4.4, 1.4, 1.8, 1); regF(x0, x0 + w); worldRect(x0, -16, x0 + w, .2); }
  // (29,3 a 50,1: la iglesia)
  // Grupo Scout: blanco grisáceo con puerta en arco
  { const x0 = 50.1, w = 6.7, cx = x0 + w / 2, T = '#f1efe9';
    box('stucco', cx, 0, -8, w, 8.4, 16, '#d9d6cf'); arch('stucco', cx, 0, .14, 2.2, 3.4, .14, T); arch('wood', cx, .05, .16, 1.6, 3.0, .02, '#5a3d28');
    for (const xx of [x0 + 1.2, x0 + 5.5]) fwin(xx, 1.0, 1.1, 2.0, 1, T);
    for (const xx of [x0 + 1.8, x0 + 4.9]) { fwin(xx, 4.6, 1.5, 2.2, 1, T); box('paint', xx, 5.6, .14, 1.5, 1.2, .03, '#7c7f7a'); }
    box('stucco', cx, 7.9, .15, w + .1, .4, .45, T); regF(x0, x0 + w, false); worldRect(x0, -16, x0 + w, .2); }
  // Bigbang: local fucsia con toldo verde
  { const x0 = 56.8, w = 6, cx = x0 + w / 2; box('stucco', cx, 0, -8, w, 7.4, 16, '#f0ece4'); shopF(x0 + .2, w - .4, '#d6338a', '#3aa64a'); fwin(x0 + 1.6, 4.5, 1.3, 1.8, 1); fwin(x0 + 4.4, 4.5, 1.3, 1.8, 1); regF(x0, x0 + w); worldRect(x0, -16, x0 + w, .2); }
  // Pumba la Lumba: jugueteria con cartel de colores, tres plantas
  { const x0 = 62.8, w = 8, cx = x0 + w / 2; box('stucco', cx, 0, -8, w, 10.4, 16, '#ece3cf'); shopF(x0 + .2, w - .4, '#d4462e');
    const cs = ['#f2c230', '#2f9bd6', '#e2412f', '#45b34a', '#f08a24']; cs.forEach((c, i) => box('paint', x0 + .9 + i * 1.55, 3.75, .1, 1.5, .9, .1, c));
    for (const y of [5.0, 7.7]) for (const xx of [x0 + 2, x0 + 6]) fwin(xx, y, 1.6, 1.7, 1); box('stucco', cx, 10, .15, w, .4, .45, '#f5efe2');
    regF(x0, x0 + w); worldRect(x0, -16, x0 + w, .2); }
  // Gervasio Ipuche: dos plantas con balcón
  { const x0 = 70.8, w = 5.2, cx = x0 + w / 2; box('stucco', cx, 0, -8, w, 8, 16, '#e8e3d8'); shopF(x0 + .2, w - .4, '#1f3448'); fwin(cx, 4.4, 1.4, 2.3, 1); ironBal(cx, 4.25, 2.2); regF(x0, x0 + w); worldRect(x0, -16, x0 + w, .2); }
  // Farmacia Traynor: esquina con Madero, blanca, planta baja oscura
  { const x0 = 76, w = 5.52, cx = x0 + w / 2; box('stucco', cx, 0, -8, w, 8.4, 16, '#efeeea'); box('stucco', cx, 0, .05, w, 3.9, .12, '#3a3c3d'); shopF(x0 + .3, w - .6, '#2b2a26');
    for (const xx of [x0 + 1.4, x0 + 4.1]) fwin(xx, 4.6, 1.4, 2.2, 1); box('stucco', cx, 7.9, .15, w + .1, .45, .5, '#f6f5f1');
    regF(x0, x0 + w + 1); worldRect(x0, -16, x0 + w, .2); }
  pop(); flush(SCENEROOT);
}
