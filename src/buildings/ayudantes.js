/* --- ayudantes para las fachadas copiadas de Street View --- */
// G037 (D008): ventana de vivienda con marco, alféizar con goterón, dintel y carpintería de dos hojas (antes era una placa plana)
function fwin(x, y, w, h, kind = 1, fr = '#f0ede6', carp = '#ebe8e1') {
  box('stucco', x, y - .12, .02, w + .3, h + .26, .1, fr); addWindow(x, y + h / 2, .08, w, h, kind, rnd() * 999);
  box('stucco', x, y - .24, .1, w + .5, .09, .26, fr); box('stucco', x, y - .3, .14, w + .42, .06, .2, fr); // alféizar + goterón
  box('stucco', x, y + h + .1, .08, w + .44, .14, .2, fr); box('stucco', x, y + h + .24, .1, w + .54, .05, .24, fr); // dintel moldurado
  box('paint', x, y, .1, .05, h, .04, carp); box('paint', x, y - .01, .1, w, .05, .04, carp); box('paint', x, y + h - .04, .1, w, .05, .04, carp); // hojas
  if (h > 1.6) box('paint', x, y + h * .78, .1, w, .04, .04, carp); // banderola
}
function regF(x0, x1, shop = true) { const f = { M: curM().clone(), x0, x1, shop, near: true }; f.inv = f.M.clone().invert(); FACADES.push(f); }
function ironBal(x, y, w, c = '#1c1f1f', slab = '#e9e6de') { box('stucco', x, y, .3, w + .4, .14, .7, slab); box('stucco', x, y - .06, .3, w + .3, .06, .62, slab); box('metal', x, y + 1.0, .62, w + .3, .05, .05, c); box('metal', x, y + .16, .62, w + .3, .03, .03, c); for (let b = -w / 2; b <= w / 2 + .01; b += .14) box('metal', x + b, y + .14, .62, .025, .86, .025, c); }
function shopF(x0, w, fascia, awn = null, o = {}) { return vidriera(x0, w, { fascia, toldo: awn, ...o }); }
function balus(x0, x1, y, col) { box('stucco', (x0 + x1) / 2, y, .08, x1 - x0, .14, .34, col); for (let x = x0 + .2; x < x1 - .1; x += .32) box('stucco', x, y + .14, .08, .13, .55, .13, col); box('stucco', (x0 + x1) / 2, y + .69, .08, x1 - x0, .14, .36, col); box('stucco', (x0 + x1) / 2, y + .83, .08, x1 - x0 + .06, .05, .4, col); }
function umbrella(x, z, col) { cyl('metal', x, 0, z, .025, .025, 2.3, 6, '#d8d8d4'); cyl('cloth', x, 2.05, z, .05, 1.45, .5, 10, col); box('wood', x, .72, z, .7, .05, .7, '#6b4a30'); for (const s of [-1, 1]) box('metal', x + s * .55, 0, z, .4, .45, .4, '#3a3a38'); }
const XSIGNS = [];
function xsign(text, bg, fg, x, y, w, h, z = .16) { XSIGNS.push({ M: curM().clone(), text, bg, fg, x, y, w, h, z }); }
function lancetShape(w, h) { const s = new THREE.Shape(), r = w / 2, ys = h - w * .866; s.moveTo(-r, 0); s.lineTo(r, 0); s.lineTo(r, ys); s.absarc(-r, ys, w, 0, Math.PI / 3, false); s.absarc(r, ys, w, Math.PI * 2 / 3, Math.PI, false); s.lineTo(-r, 0); return s; }
function lancet(key, x, y0, zFront, w, h, depth, color) { shapeAt(key, lancetShape(w, h), x, y0, zFront, depth, color, 6); }

/* ============================================================
   G037 (D008): kit de vidriera paramétrico. Todo va a los baldes (box/addGeo), nada de meshes sueltos.
   Marco local de la fachada: z=0 es el plomo del muro, +z hacia la vereda, x a lo largo de la vereda.
   vidriera(x0, w, o) arma un local de x0 a x0+w con:
     o.h        alto del vano (3,0 m; la faja/cartel va de h a h+fh)
     o.fh       alto de la faja (.75); o.fascia color de la faja (null = sin faja)
     o.marco    'negro' | 'alu' | 'madera' | 'blanco' | 'verde' (perfiles de distinto ancho y material)
     o.panos    cantidad de paños fijos (por defecto uno cada ~1,7 m)
     o.puerta   'izq' | 'der' | 'centro' | null; o.pw ancho de la puerta (.95)
     o.zocalo   alto del zócalo bajo el vidrio (.3); o.zcol color del zócalo
     o.trav     altura del travesaño (banderola) o null
     o.persiana fracción bajada (0 = subida con guías a la vista, 1 = cerrada); undefined = sin persiana
     o.caja     caja de persiana a la vista bajo la faja
     o.toldo    color del toldo (o [c1, c2] a rayas); o.tproj proyección (1,15)
     o.reja     rejas delante del vidrio
     o.cartel   { t, bg, fg, w, tipo: 'caja' | 'letras' | 'faja' } cartel propio sobre la faja
     o.muro     color del muro para jambas y dintel del vano (null = sin vano marcado)
     o.alero    cornisa moldurada sobre la faja; o.umbral escalón de granito (true)
     o.kind     interior simulado (0 local, 2 oficina); o.seed
     o.z        adelanta todo el local (cuando el muro tiene un revestimiento que sobresale del plomo)
   Devuelve { y, z } del frente de la faja, donde caen los carteles de OSM.
   ============================================================ */
const MARCOS = { negro: ['metal', '#25282a', .055], alu: ['metal', '#a9adab', .05], madera: ['wood', '#6a4529', .09], blanco: ['paint', '#eeece6', .07], verde: ['paint', '#2c4536', .07] };
const KITS = [];
function persianaGeo(w, h, paso = .095) {
  // chapa ondulada: perfil en diente de sierra (dos facetas por tablilla), sin índices; las normales planas las calcula addGeo
  const P = [], n = Math.max(1, Math.round(h / paso)), s = h / n, x0 = -w / 2, x1 = w / 2, quad = (ya, za, yb, zb) => P.push(x0, ya, za, x1, ya, za, x1, yb, zb, x0, ya, za, x1, yb, zb, x0, yb, zb);
  for (let i = 0; i < n; i++) { const y = i * s; quad(y, 0, y + s * .55, .022); quad(y + s * .55, .022, y + s, 0); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); return g;
}
function persiana(cx, w, yTop, f, z = .13, col = '#9ea29f') {
  const hh = yTop * f; if (hh < .05) return;
  const g = persianaGeo(w, hh); _m.makeTranslation(cx, yTop - hh, z); addGeo('metal', g, col, _m); g.dispose();
  box('metal', cx, yTop - hh - .02, z + .02, w, .07, .06, '#5d615f'); // zócalo de la persiana
  if (f > .9) for (const s of [-1, 1]) box('metal', cx + s * w * .3, .12, z + .06, .08, .05, .05, '#3c3f3e'); // candados/manijas
}
// G039: lona continua en una sola malla por paño: nace en el caño de enrollado, cae con una panza leve entre el caño y la barra,
// dobla sobre la barra de carga y sigue en el faldón sin corte. Ondulado suave a lo largo (pliegues) que se apaga en los bordes
// y faldón con el canto inferior festoneado apenas. Normales suaves para que la curvatura se lea con la luz.
function lonaGeo(w, yTop, proj, ye, caida, ph = 0) {
  const nx = Math.max(4, Math.round(w / .11)), prof = [], NS = 7;
  for (let i = 0; i <= NS; i++) { const t = i / NS; prof.push([yTop - (yTop - ye) * t - .07 * Math.sin(Math.PI * t), .03 + (proj - .03) * t, Math.sin(Math.PI * t)]); } // pendiente con panza
  for (let i = 1; i <= 3; i++) { const a = i / 3 * Math.PI / 2; prof.push([ye + .035 - .035 * Math.sin(a) - .005, proj + .035 * Math.sin(a), 0]); } // vuelta sobre la barra
  for (let i = 1; i <= 3; i++) { const t = i / 3; prof.push([ye - caida * t, proj + .035 + .012 * t, -t]); } // faldón
  const P = [], I = [], nr = prof.length;
  for (let j = 0; j <= nx; j++) { const u = j / nx, x = -w / 2 + w * u, wav = Math.sin(u * nx * Math.PI / 2 + ph), edge = Math.sin(Math.PI * u) ** .3;
    for (const [y, z, k] of prof) { const yy = k > 0 ? y + .016 * wav * k * edge : k < 0 ? y + (k <= -1 ? .022 * Math.abs(Math.sin(u * nx * Math.PI / 4)) : 0) : y; P.push(x, yy, z + (k < 0 ? .01 * wav * -k : 0)); } }
  for (let j = 0; j < nx; j++) for (let i = 0; i < nr - 1; i++) { const a = j * nr + i, b = a + nr; I.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
function toldo(x0, w, yTop, col, proj = 1.15, caida = .28) {
  const cs = Array.isArray(col) ? col : [col], n = cs.length > 1 ? Math.max(3, Math.round(w / .42)) : 1, a = .36, ye = yTop - proj * Math.tan(a);
  for (let k = 0; k < n; k++) { const c = cs[k % cs.length], sw = w / n, x = x0 + (k + .5) * sw;
    const g = lonaGeo(sw, yTop, proj, ye, caida, k * 1.3); _m.makeTranslation(x, 0, 0); addGeo('cloth', g, c, _m); g.dispose(); }
  box('metal', x0 + w / 2, yTop - .05, .06, w + .04, .09, .09, '#3b3e3d'); // caño de enrollado
  box('metal', x0 + w / 2, ye - .02, proj, w, .05, .05, '#3b3e3d'); // barra de carga (queda envuelta por la lona)
  for (const x of [x0 + .15, x0 + w - .15]) between('metal', new V3(x, yTop - .8, .03), new V3(x, ye, proj), .016, .016, '#3b3e3d', 5); // brazos
}
function moldura(key, cx, y, w, col, z = 0, s = 1) {
  // cornisa de tres escalones (cimacio simplificado): rompe la arista viva de las fajas
  box(key, cx, y, z + .08 * s, w, .07 * s, .16 * s, col); box(key, cx, y + .07 * s, z + .12 * s, w + .06, .09 * s, .24 * s, col); box(key, cx, y + .16 * s, z + .16 * s, w + .12, .06 * s, .32 * s, col);
}
function medidor(x, y = .5, col = '#a7aaa5') { box('metal', x, y, .07, .5, .62, .14, col); box('dark', x, y + .36, .145, .22, .14, .01, '#2d3436'); box('metal', x + .2, y + .1, .15, .03, .08, .02, '#3b3e3d'); }
function aire(x, y, z = 0) { box('paint', x, y, z + .14, .82, .56, .28, '#ebeae6'); box('dark', x + .13, y + .07, z + .285, .46, .42, .01, '#4b4f50'); box('metal', x - .28, y + .2, z + .285, .14, .14, .01, '#bfc2c0'); cyl('metal', x - .3, y - .5, z + .08, .018, .018, .5, 5, '#e2e2de'); }
function cano(x, y0, y1, z = .05, col = '#8e918d') { cyl('metal', x, y0, z, .035, .035, y1 - y0, 6, col); for (let y = y0 + .6; y < y1; y += 1.4) box('metal', x, y, z - .02, .12, .04, .06, col); }
function vidriera(x0, w, o = {}) {
  const M0 = curM().clone(), dz = o.z || 0; if (dz) push(0, 0, dz);
  const h = o.h ?? 3.0, fh = o.fh ?? .75, cx = x0 + w / 2, [mk, mc, pf] = MARCOS[o.marco || 'negro'], kind = o.kind ?? 0, seed = o.seed ?? rnd() * 999;
  const top = h - (o.caja ? .34 : 0), zoc = o.zocalo ?? .3, zcol = o.zcol || (mk === 'wood' ? mc : '#3a3d3c');
  // vano: jambas y dintel en el color del muro, salientes (el vidrio queda retirado .14)
  if (o.muro) { for (const x of [x0 - .1, x0 + w + .1]) box('stucco', x, 0, .07, .2, h + .02, .14, o.muro); }
  if (o.umbral !== false) { box('polished', cx, 0, .17, w, .09, .34, '#b8b2a7'); box('polished', cx, .09, .05, w, .03, .1, '#cfc9bd'); }
  // zócalo bajo el vidrio
  box(mk === 'wood' ? 'wood' : 'metal', cx, .09, .03, w, zoc - .09, .06, zcol);
  // vidrio con interior simulado (addWindow); banderola aparte si hay travesaño
  const yT = o.trav ?? (top > 2.75 ? top - .55 : null), gy0 = zoc, gy1 = yT ?? top - pf;
  addWindow(cx, (gy0 + gy1) / 2, .025, w - pf, gy1 - gy0, kind, seed);
  if (yT) addWindow(cx, (yT + top - pf) / 2, .025, w - pf, top - pf - yT, kind, seed + 17);
  // marco: perímetro, travesaño y montantes
  box(mk, x0 + pf / 2, 0, .05, pf, top, .08, mc); box(mk, x0 + w - pf / 2, 0, .05, pf, top, .08, mc);
  box(mk, cx, top - pf, .05, w, pf, .08, mc); box(mk, cx, zoc - .02, .05, w, pf * .9, .08, mc);
  if (yT) box(mk, cx, yT - pf / 2, .05, w, pf, .08, mc);
  // puerta: hoja con marco más ancho, zócalo propio y manija
  const pw = o.pw ?? .95, pd = o.puerta === undefined ? (w > 2.2 ? 'der' : null) : o.puerta;
  let dx0 = null;
  if (pd) { dx0 = pd === 'izq' ? x0 + pf : pd === 'centro' ? cx - pw / 2 : typeof pd === 'number' ? pd : x0 + w - pf - pw; const dh = (yT ?? top) - .02, dc = dx0 + pw / 2;
    box(mk, dx0 + .045, 0, .07, .09, dh, .06, mc); box(mk, dx0 + pw - .045, 0, .07, .09, dh, .06, mc); box(mk, dc, dh - .08, .07, pw, .08, .06, mc);
    box(mk === 'wood' ? 'wood' : 'metal', dc, 0, .07, pw, .22, .06, zcol); // la puerta llega al piso: tapa el zócalo
    const hx = pd === 'izq' || (typeof pd === 'number' && dc < cx) ? dx0 + pw - .16 : dx0 + .16;
    box('metal', hx, .85, .14, .028, .5, .028, '#cfd0cb'); for (const yy of [.9, 1.3]) box('metal', hx, yy, .11, .02, .02, .05, '#cfd0cb'); }
  // montantes de los paños fijos (sin pisar la puerta)
  const fx0 = pd === 'izq' || (typeof pd === 'number' && dx0 < cx) ? (dx0 ?? x0) + pw : x0, fx1 = pd === 'der' || (typeof pd === 'number' && dx0 >= cx) ? dx0 : x0 + w;
  const np = o.panos ?? Math.max(1, Math.round((fx1 - fx0) / 1.7));
  for (let k = 1; k < np; k++) box(mk, fx0 + k * (fx1 - fx0) / np, 0, .05, pf * .8, top, .07, mc);
  if (pd === 'centro') { const ln = Math.max(1, Math.round((dx0 - x0) / 1.7)); for (let k = 1; k < ln; k++) box(mk, x0 + k * (dx0 - x0) / ln, 0, .05, pf * .8, top, .07, mc); }
  // rejas
  if (o.reja) { const rc = o.reja === true ? '#1f2222' : o.reja; for (const yy of [zoc + .05, top - .15]) box('metal', cx, yy, .2, w - .1, .04, .03, rc); for (let x = x0 + .12; x < x0 + w - .08; x += .13) box('metal', x, zoc, .2, .02, top - zoc - .1, .02, rc); }
  // persiana metálica: guías siempre, chapa bajada según o.persiana, caja opcional
  if (o.persiana !== undefined) { for (const x of [x0 + .03, x0 + w - .03]) box('metal', x, 0, .14, .06, top, .07, '#7b7f7d');
    persiana(cx, w - .06, top, o.persiana, .13, o.pcol || '#a2a6a3');
    if (o.caja) { box('metal', cx, top, .16, w + .06, .34, .3, o.ccol || '#7e8381'); box('metal', cx, top, .315, w + .06, .03, .01, '#5d615f'); } }
  // faja y cartel
  let sy = h + fh / 2 - .06, sz = .14;
  if (o.fascia) { box('paint', cx, h, .065, w + .1, fh, .13, o.fascia); box('paint', cx, h - .03, .1, w + .1, .05, .2, o.fascia); }
  if (o.toldo) toldo(x0 + .1, w - .2, h - .02, o.toldo, o.tproj ?? 1.15);
  if (o.cartel) { const c = o.cartel, cw = Math.min(c.w ?? w - .4, w - .2), ch = c.h ?? fh * .82, yc = h + (c.dy ?? fh / 2), tipo = c.tipo || 'caja';
    if (tipo === 'caja') { box('metal', cx, yc - ch / 2 - .03, .21, cw + .06, ch + .06, .16, c.canto || '#2c2e2f'); xsign(c.t, c.bg, c.fg, cx, yc, cw, ch, .295); sz = .3; }
    else if (tipo === 'letras') letras(c.t, c.bg, c.fg, cx, yc, cw, ch, .14);
    else xsign(c.t, c.bg, c.fg, cx, yc, cw, ch, .14); }
  if (o.alero) moldura('stucco', cx, h + fh, w + .2, o.alero === true ? (o.muro || '#ece8df') : o.alero, .02);
  if (dz) pop();
  KITS.push({ M: M0, x0, x1: x0 + w, y: sy, z: sz + dz });
  return { y: sy, z: sz + dz };
}
// letras corpóreas: la faja del color de fondo, una sombra corrida (canto) y las letras delante a .05 m
function letras(t, bg, fg, x, y, w, h, z = .14, canto = null) { const c = canto || shade(fg, -.55); xsign(t, 'transparent', c, x + .014, y - .02, w, h, z + .008); xsign(t, 'transparent', c, x + .007, y - .01, w, h, z + .03); xsign(t, 'transparent', fg, x, y, w, h, z + .05); } // bg queda por compatibilidad: el fondo es la faja real
function shade(c, k) { const cc = new THREE.Color(c); cc.offsetHSL(0, 0, k * cc.getHSL({}).l); return '#' + cc.getHexString(); }
// numeración de la puerta (chapa enlozada)
function numero(n, x, y, bg = '#1d3b6b', fg = '#f3f1ea', z = .03) { box('paint', x, y - .11, z, .5, .22, .03, bg); xsign(String(n), bg, fg, x, y, .44, .17, z + .02); }
