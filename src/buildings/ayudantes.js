/* --- ayudantes para las fachadas copiadas de Street View --- */
function fwin(x, y, w, h, kind = 1, fr = '#f0ede6') { box('stucco', x, y - .12, .02, w + .3, h + .26, .1, fr); addWindow(x, y + h / 2, .08, w, h, kind, rnd() * 999); }
function regF(x0, x1, shop = true) { const f = { M: curM().clone(), x0, x1, shop, near: true }; f.inv = f.M.clone().invert(); FACADES.push(f); }
function ironBal(x, y, w, c = '#1c1f1f', slab = '#e9e6de') { box('stucco', x, y, .3, w + .4, .14, .7, slab); box('metal', x, y + 1.0, .62, w + .3, .05, .05, c); for (let b = -w / 2; b <= w / 2 + .01; b += .14) box('metal', x + b, y + .14, .62, .025, .86, .025, c); }
function shopF(x0, w, fascia, awn = null) { const cx = x0 + w / 2; box('metal', cx, 0, .04, w, 3.0, .1, '#2a2e2d'); addWindow(cx, 1.55, .1, w - .3, 2.7, 0, rnd() * 999); box('paint', cx, 3.0, .06, w, .75, .14, fascia); if (awn) box('cloth', cx, 2.45, .62, w - .2, .05, 1.2, awn, -.34); }
function balus(x0, x1, y, col) { box('stucco', (x0 + x1) / 2, y, .08, x1 - x0, .14, .34, col); for (let x = x0 + .2; x < x1 - .1; x += .32) box('stucco', x, y + .14, .08, .13, .55, .13, col); box('stucco', (x0 + x1) / 2, y + .69, .08, x1 - x0, .14, .36, col); }
function umbrella(x, z, col) { cyl('metal', x, 0, z, .025, .025, 2.3, 6, '#d8d8d4'); cyl('cloth', x, 2.05, z, .05, 1.45, .5, 10, col); box('wood', x, .72, z, .7, .05, .7, '#6b4a30'); for (const s of [-1, 1]) box('metal', x + s * .55, 0, z, .4, .45, .4, '#3a3a38'); }
const XSIGNS = [];
function xsign(text, bg, fg, x, y, w, h, z = .16) { XSIGNS.push({ M: curM().clone(), text, bg, fg, x, y, w, h, z }); }
function lancetShape(w, h) { const s = new THREE.Shape(), r = w / 2, ys = h - w * .866; s.moveTo(-r, 0); s.lineTo(r, 0); s.lineTo(r, ys); s.absarc(-r, ys, w, 0, Math.PI / 3, false); s.absarc(r, ys, w, Math.PI * 2 / 3, Math.PI, false); s.lineTo(-r, 0); return s; }
function lancet(key, x, y0, zFront, w, h, depth, color) { shapeAt(key, lancetShape(w, h), x, y0, zFront, depth, color, 6); }
