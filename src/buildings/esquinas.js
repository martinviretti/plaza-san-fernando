/* Esquinas de enfrente (cruzando las calles), con ochava. sx/sz: cuadrante de la esquina */
// G037: toldo rebatible a rayas con faldón, brazos y barra de carga (antes, tablitas planas inclinadas); n queda por compatibilidad
function stripes(x0, w, y, c1, c2, n) { toldo(x0, w, y + .53, [c1, c2]); }
function cornerBuilding(sx, sz, o) {
  const E = PITCH - BLD, C = [sx * E, sz * E], ch = 2.8, Lx = o.Lx || 16, Lz = o.Lz || 16;
  const pts = [[C[0] + sx * ch, C[1]], [C[0] + sx * Lx, C[1]], [C[0] + sx * Lx, C[1] + sz * Lz], [C[0], C[1] + sz * Lz], [C[0], C[1] + sz * ch]];
  const sh = new THREE.Shape(pts.map(([x, z]) => new V2(x, -z)));
  { const g = new THREE.ExtrudeGeometry(sh, { depth: o.H, bevelEnabled: false }); g.rotateX(-Math.PI / 2); g.translate(0, .15, 0); addGeo('stucco', g, o.color); g.dispose(); }
  { const g = new THREE.ShapeGeometry(sh).rotateX(-Math.PI / 2); g.translate(0, o.H + .17, 0); addGeo('roofFlat', g, '#8f8b84'); g.dispose(); }
  const xs = [C[0], C[0] + sx * Lx], zs = [C[1], C[1] + sz * Lz]; COLL.push({ x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) });
  const fr = (ox, oz, ry, L, side) => { push(ox, .15, oz, ry); o.face(L, side); regF(0, L, side !== 'c'); pop(); };
  { const ry = sz > 0 ? Math.PI : 0, a = C[0] + sx * ch, b = C[0] + sx * Lx; fr(Math.cos(ry) > 0 ? Math.min(a, b) : Math.max(a, b), C[1], ry, Lx - ch, 'a'); }
  { const ry = -sx * Math.PI / 2, a = C[1] + sz * ch, b = C[1] + sz * Lz; fr(C[0], sx > 0 ? Math.min(a, b) : Math.max(a, b), ry, Lz - ch, 'b'); }
  { const ry = Math.atan2(-sx, -sz), dx = Math.cos(ry), dz = -Math.sin(ry), P1 = pts[0], P2 = pts[4], L = ch * Math.SQRT2; const o1 = ((P2[0] - P1[0]) * dx + (P2[1] - P1[1]) * dz) > 0 ? P1 : P2; fr(o1[0], o1[1], ry, L, 'c'); }
}
function buildCorners() {
  // Sarmiento y Constitución: Pompeii, dos plantas color crema, toldos rojos y blancos y mesas en la vereda (Street View ago 2024)
  cornerBuilding(-1, -1, { H: 8.2, color: '#e6dccb', face(L, side) {
    shopF(.2, L - .4, '#7a1f1f', null, { marco: 'negro', puerta: side === 'c' ? 'centro' : 'izq', panos: Math.max(1, Math.round(L / 2.2)), muro: '#e6dccb' }); if (L > 3) stripes(.2, L - .4, 2.45, '#b3262b', '#f3efe6');
    for (let x = 1.4; x < L - .8; x += 2.6) fwin(x, 4.5, 1.3, 2.0, 1, '#f3ece0');
    box('stucco', L / 2, 7.6, .15, L + .1, .45, .5, '#f3ece0');
    if (side === 'a') for (let x = 2; x < L - 1; x += 3) { cyl('wood', x, 0, 2.3, .05, .05, .72, 6, '#5b3a26'); box('wood', x, .72, 2.3, .7, .04, .7, '#6b4a30'); for (const s of [-1, 1]) box('metal', x + s * .55, 0, 2.3, .4, .45, .4, '#2d2d2b'); }
  } });
  // Constitución y Madero: Blossom, gris con pilastras blancas, toldos a rayas blanco y negro y la "B" redonda sobre la ochava
  cornerBuilding(1, -1, { H: 8.6, color: '#cfc8bb', face(L, side) {
    // con_36: un vano por cada entrepaño entre pilastras blancas, cada uno con su toldo a rayas, perfilería negra y faja gris
    const nb = Math.max(1, Math.round(L / 3.4)), bw = L / nb;
    for (let k = 0; k < nb; k++) { const bx = k * bw; shopF(bx + .35, bw - .7, null, null, { marco: 'negro', h: 3.0, puerta: side === 'c' || (k === 0 && side === 'a') ? 'centro' : null, zocalo: .5, zcol: '#2a2a2a', muro: '#cfc8bb' }); if (bw > 2) toldo(bx + .35, bw - .7, 2.98, ['#f2f2ee', '#1c1c1c'], .9, .22); }
    for (let x = 0; x <= L + .01; x += bw) { box('stucco', x, 0, .08, .45, 8.4, .2, '#f1efe9'); box('stucco', x, 0, .12, .58, .45, .26, '#e6e3dc'); box('stucco', x, 3.7, .1, .55, .2, .26, '#f6f4ef'); } // pilastras con basa e imposta
    for (let x = 1.7; x < L - .8; x += 3.4) fwin(x, 4.6, 1.3, 2.1, 1, '#f1efe9');
    box('stucco', L / 2, 8.1, .15, L + .1, .5, .5, '#f1efe9');
    if (side === 'c') { const g = new THREE.CylinderGeometry(1.05, 1.05, .16, 32).rotateX(Math.PI / 2); _m.makeTranslation(L / 2, 9.4, .2); addGeo('paint', g, '#f4f4f2', _m); g.dispose(); xsign('B', '#f4f4f2', '#1a1a1a', L / 2, 9.4, .9, .9, .29); }
  } });
  // Madero y 3 de Febrero: edificio de oficinas de 7 plantas con bandas vidriadas y locales con toldo verde
  cornerBuilding(1, 1, { H: 22.2, color: '#d8d4cc', face(L, side) {
    shopF(.2, L - .4, '#2f4a3a', side === 'c' ? null : '#2f6b45', { marco: 'alu', persiana: 0, puerta: 'centro', alero: '#c9c5bd' });
    for (let f = 0; f < 6; f++) { const y = 4.2 + f * 3; addWindow(L / 2, y + 1.3, .06, L - .8, 1.9, 2, 500 + f * 7 + L); box('concrete', L / 2, y - .05, .12, L, .3, .3, '#c9c5bd'); if (side !== 'c') for (let x = 1.5; x < L - 1; x += 4.2) box('metal', x, y + .3, .35, .8, .55, .5, '#e6e6e2'); }
  } });
  // Sarmiento y 3 de Febrero: Galicia Más (ex HSBC), base de granito rojizo, vidriado, faja blanca y techo abovedado
  // G120: frente sobre 3 de Febrero de 15,5 m (OSM 473375362: 15,0 m + ochava) y bóveda de cañón con el eje paralelo a
  // Sarmiento: el arco se ve de frente sobre 3 de Febrero (sar_36) y de perfil desde la plaza (sar_24). Arranque ~6,6 m, clave ~10 m.
  const GH = 6.6, GLx = 15.5, GLz = 16;
  cornerBuilding(-1, 1, { H: GH, color: '#e9e6df', Lx: GLx, Lz: GLz, face(L) {
    box('polished', L / 2, 0, .06, L, 1.0, .14, '#7a4a3c'); addWindow(L / 2, 2.35, .1, L - .8, 2.7, 2, 600 + L);
    for (let x = .2; x < L; x += 3.2) box('polished', x, 0, .1, .4, 3.8, .2, '#7a4a3c');
    box('paint', L / 2, 3.8, .06, L, 1.1, .14, '#f2f2ee');
  } });
  { const E = PITCH - BLD, xa = -(E + 2.4), xb = -(E + GLx), z0 = E + .5, z1 = E + GLz - .4, span = xa - xb, rise = 3.5;
    // medio cilindro (θ de π/2 a 3π/2 queda arriba tras rotar), escalado a semiluz × flecha; tapas en semicírculo = los tímpanos
    const g = new THREE.CylinderGeometry(1, 1, z1 - z0, 32, 1, false, Math.PI / 2, Math.PI).rotateX(Math.PI / 2);
    _m.makeTranslation((xa + xb) / 2, .15 + GH, (z0 + z1) / 2).multiply(new THREE.Matrix4().makeScale(span / 2, rise, 1));
    addGeo('concrete', g, '#cfcbc3', _m); g.dispose();
    box('concrete', (xa + xb) / 2, .15 + GH - .05, z0 + .05, span + .3, .35, .25, '#e4e1da'); } // cordón al pie del tímpano

  flush(SCENEROOT);
}
