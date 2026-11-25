/* ============================================================
   Texturas procedurales
   ============================================================ */
function makeNoise(sd) {
  const perm = new Uint8Array(512), p = [...Array(256).keys()]; let s = sd >>> 0;
  for (let i = 255; i > 0; i--) { s = (s * 1103515245 + 12345) >>> 0; const j = s % (i + 1); [p[i], p[j]] = [p[j], p[i]]; }
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
  const h = (x, y) => perm[perm[x & 255] + (y & 255)] / 255;
  const noise = (x, y, per) => { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf); const w = a => ((a % per) + per) % per, x0 = w(xi), x1 = w(xi + 1), y0 = w(yi), y1 = w(yi + 1); const a = h(x0, y0), b = h(x1, y0), c = h(x0, y1), d = h(x1, y1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; };
  const fbm = (x, y, per, oct = 4) => { let sum = 0, amp = .5, f = 1, n = 0; for (let o = 0; o < oct; o++) { sum += amp * noise(x * f, y * f, per * f); n += amp; amp *= .5; f *= 2; } return sum / n; };
  return { noise, fbm };
}
const NZ = makeNoise(1337);
function cnv(w, h = w) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function pix(s, fn) { const c = cnv(s), g = c.getContext('2d'), img = g.createImageData(s, s), d = img.data; for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) { const i = (y * s + x) * 4, col = fn(x, y); d[i] = col[0]; d[i + 1] = col[1]; d[i + 2] = col[2]; d[i + 3] = col[3] ?? 255; } g.putImageData(img, 0, 0); return c; }
function tex(c, srgb = true) { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = maxAniso; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; }
function nrm(c, strength = 2.5) {
  const s = c.width, d = c.getContext('2d').getImageData(0, 0, s, s).data, out = cnv(s), og = out.getContext('2d'), img = og.createImageData(s, s);
  const H = (x, y) => { x = (x + s) % s; y = (y + s) % s; const i = (y * s + x) * 4; return (d[i] + d[i + 1] + d[i + 2]) / 765; };
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) { const dx = (H(x + 1, y) - H(x - 1, y)) * strength, dy = (H(x, y + 1) - H(x, y - 1)) * strength, l = Math.hypot(dx, dy, 1), i = (y * s + x) * 4; img.data[i] = (-dx / l * .5 + .5) * 255; img.data[i + 1] = (dy / l * .5 + .5) * 255; img.data[i + 2] = (1 / l * .5 + .5) * 255; img.data[i + 3] = 255; }
  og.putImageData(img, 0, 0); return tex(out, false);
}
function speck(g, s, n, cols, size = 1.3) { for (let k = 0; k < n; k++) { g.fillStyle = cols[(Math.random() * cols.length) | 0]; const z = .6 + Math.random() * size; g.fillRect(Math.random() * s, Math.random() * s, z, z); } }
const T = {};
/* G048: baldosa de vereda "de panes" (vainillas) como en mad_-24, pz_m1, con_0 y sar_0: baldosas de 20 cm con 4 × 4 panes
   de 5 cm en relieve; las ranuras se ven más claras (polvo y cal) que los panes, que están gastados y oscurecidos.
   512 px = 0,8 m (4 × 4 baldosas; UVS.granite en materiales.js). El albedo es casi neutro: el tono lo pone el color de vértice
   (terracota en las veredas, rosado en la plaza). VAIN_H es el mapa de alturas del que sale el normal. */
let VAIN_H = null;
function vainillas() {
  const ss = (a, b, x) => smooth(clamp((x - a) / (b - a), 0, 1)), S = 512, TL = 128, PN = 32, rnd = Array.from({ length: 64 }, () => Math.random()), prn = Array.from({ length: 256 }, () => Math.random());
  VAIN_H = pix(S, (x, y) => {
    const px = x % PN, py = y % PN, d = Math.min(px, PN - 1 - px, py, PN - 1 - py);
    const tx = x % TL, ty = y % TL, dt = Math.min(tx, TL - 1 - tx, ty, TL - 1 - ty);
    let h = ss(2, 5.5, d) * (.86 + .14 * ss(5.5, 15, d)); if (dt < 3) h *= .4; // junta de baldosa más honda
    const v = h * 235 + 10; return [v, v, v];
  });
  return pix(S, (x, y) => {
    const ti = ((x / TL) | 0) + ((y / TL) | 0) * 4, pi = ((x / PN) | 0) + ((y / PN) | 0) * 16;
    const px = x % PN, py = y % PN, d = Math.min(px, PN - 1 - px, py, PN - 1 - py), groove = 1 - ss(1.5, 4, d);
    const wear = NZ.fbm(x / S * 3, y / S * 3, 3, 4), fine = NZ.fbm(x / S * 48, y / S * 48, 48, 2);
    let v = 180 * (.93 + rnd[ti] * .14) * (.975 + prn[pi] * .05) * (.9 + fine * .2) * (.9 + wear * .16);
    v = lerp(v, 236, groove * .78);
    const w = 1 + (rnd[(ti + 17) & 63] - .5) * .05; return [v * w + 3, v, v / w - 4];
  });
}
function buildTextures() {
  const grass = pix(512, (x, y) => { const n = NZ.fbm(x / 512 * 6, y / 512 * 6, 6, 4), m = NZ.fbm(x / 512 * 24, y / 512 * 24, 24, 3), p = NZ.fbm(x / 512 * 3 + 7, y / 512 * 3, 3, 3); let r = 50 + n * 44 + m * 22, g = 86 + n * 62 + m * 30, b = 32 + n * 20 + m * 8; if (p > .58) { const k = (p - .58) * 2.4; r += k * 62; g += k * 30; b += k * 6; } return [r, g, b]; });
  { const g = grass.getContext('2d'); g.lineWidth = 1.1; for (let i = 0; i < 11000; i++) { const x = Math.random() * 512, y = Math.random() * 512, l = 2 + Math.random() * 7, a = -Math.PI / 2 + (Math.random() - .5) * 1.3; g.strokeStyle = `hsla(${78 + Math.random() * 34},${32 + Math.random() * 28}%,${16 + Math.random() * 30}%,.6)`; for (const ox of [0, -512, 512]) for (const oy of [0, -512, 512]) { g.beginPath(); g.moveTo(x + ox, y + oy); g.lineTo(x + ox + Math.cos(a) * l, y + oy + Math.sin(a) * l); g.stroke(); } } }
  // G015: hojas secas de plátano sueltas sobre el pasto (pz_n1, pz_b1): manchas ocre y marrón de 4-9 cm (512 px = 3,2 m)
  { const g = grass.getContext('2d'); for (let i = 0; i < 260; i++) { const x = Math.random() * 512, y = Math.random() * 512, s = 3 + Math.random() * 4, a = Math.random() * Math.PI;
    g.fillStyle = `hsla(${22 + Math.random() * 18},${30 + Math.random() * 25}%,${24 + Math.random() * 22}%,.85)`;
    for (const ox of [0, -512, 512]) for (const oy of [0, -512, 512]) { g.beginPath(); g.ellipse(x + ox, y + oy, s, s * .62, a, 0, 6.29); g.fill(); } } }
  T.grass = tex(grass); T.grassN = nrm(grass, 3);
  T.granite = tex(vainillas()); T.granite.anisotropy = Math.min(4, maxAniso); T.graniteN = nrm(VAIN_H, 3.2); T.graniteN.anisotropy = 2;
  const pav = cnv(512); { const g = pav.getContext('2d'); g.fillStyle = '#3b3436'; g.fillRect(0, 0, 512, 512); const rows = 20, rh = 512 / rows, bw = 512 / 10; for (let r = 0; r < rows; r++) { const off = (r % 2) * bw / 2; for (let k = -1; k < 11; k++) { const x = k * bw + off, y = r * rh; g.fillStyle = `hsl(${342 + Math.random() * 18},${8 + Math.random() * 6}%,${35 + Math.random() * 8}%)`; g.fillRect(x + 1.5, y + 1.5, bw - 3, rh - 3); g.fillStyle = 'rgba(240,232,236,.09)'; g.fillRect(x + 2, y + 2, bw - 4, 2); g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(x + 2, y + rh - 4, bw - 4, 2.2); } } speck(g, 512, 16000, ['rgba(0,0,0,.25)', 'rgba(236,228,232,.18)'], 1); for (let k = 0; k < 10; k++) { g.fillStyle = 'rgba(20,16,18,.10)'; g.beginPath(); g.ellipse(Math.random() * 512, Math.random() * 512, 30 + Math.random() * 50, 8 + Math.random() * 14, 0, 0, 7); g.fill(); } }
  T.pavers = tex(pav); T.paversN = nrm(pav, 2.2);
  const asf = pix(512, (x, y) => { const n = NZ.fbm(x / 512 * 8, y / 512 * 8, 8, 4), f = Math.random(); const v = 58 + n * 30 + f * 16; return [v, v + 1, v + 3]; });
  { const g = asf.getContext('2d'); speck(g, 512, 9000, ['rgba(200,200,200,.25)', 'rgba(10,10,10,.4)'], 1.2); g.strokeStyle = 'rgba(20,20,20,.45)'; g.lineWidth = 1; for (let k = 0; k < 6; k++) { let x = Math.random() * 512, y = Math.random() * 512; g.beginPath(); g.moveTo(x, y); for (let i = 0; i < 9; i++) { x += (Math.random() - .5) * 40; y += (Math.random() - .5) * 40; g.lineTo(x, y); } g.stroke(); } }
  T.asphalt = tex(asf); T.asphaltN = nrm(asf, 1.4);
  T.concrete = tex(pix(256, (x, y) => { const n = NZ.fbm(x / 256 * 6, y / 256 * 6, 6, 4), v = 172 + n * 46 + Math.random() * 10; return [v, v - 2, v - 6]; }));
  const stucco = pix(512, (x, y) => { const n = NZ.fbm(x / 512 * 5, y / 512 * 5, 5, 5), m = NZ.fbm(x / 512 * 40, y / 512 * 40, 40, 2), st = NZ.fbm(x / 512 * 14, y / 512 * 1.5, 14, 3); const v = 226 + n * 18 + m * 9 - Math.max(0, st - .6) * 32; return [v, v - 1.5, v - 4]; });
  T.stucco = tex(stucco); T.stuccoN = nrm(stucco, .9);
  const brick = cnv(512); { const g = brick.getContext('2d'); g.fillStyle = '#b8aea4'; g.fillRect(0, 0, 512, 512); const rows = 20, rh = 512 / rows, bw = 512 / 6; for (let r = 0; r < rows; r++) { const off = (r % 2) * bw / 2; for (let k = -1; k < 7; k++) { g.fillStyle = `hsl(${12 + Math.random() * 10},${44 + Math.random() * 16}%,${34 + Math.random() * 12}%)`; g.fillRect(k * bw + off + 2, r * rh + 2, bw - 4, rh - 4); } } speck(g, 512, 9000, ['rgba(0,0,0,.18)', 'rgba(255,230,210,.15)'], 1.2); }
  T.brick = tex(brick); T.brickN = nrm(brick, 2);
  T.wood = tex(pix(256, (x, y) => { const n = NZ.fbm(x / 256 * 2, y / 256 * 24, 2, 4), v = 150 + Math.sin(y / 256 * 90 + n * 12) * 25 + n * 40; return [v, v * .8, v * .62]; }));
  T.roof = tex(pix(256, (x, y) => { const row = Math.floor(y / 256 * 8), off = (row % 2) * 16, cx = ((x + off) % 32) / 32, cy = (y % 32) / 32; const shade = .7 + .3 * Math.sin(cx * Math.PI) - cy * .25; const n = NZ.fbm(x / 256 * 8, y / 256 * 8, 8, 3); const v = (150 + n * 50) * shade; return [v, v * .78, v * .7]; }));
  T.copper = tex(pix(256, (x, y) => { const n = NZ.fbm(x / 256 * 4, y / 256 * 4, 4, 4), st = NZ.fbm(x / 256 * 16, y / 256 * 2, 16, 3), seam = (x % 32) < 2 ? .78 : 1; const g = Math.max(0, st - .62) * 2.2; const r = (118 + n * 50) * seam, gg = (86 + n * 32) * seam, b = (66 + n * 22) * seam; return [lerp(r, 96, g), lerp(gg, 128, g), lerp(b, 108, g)]; }));
  const bark = pix(256, (x, y) => { const n = NZ.fbm(x / 256 * 12, y / 256 * 2.5, 12, 4), m = NZ.fbm(x / 256 * 40, y / 256 * 40, 40, 2); const v = 120 + (n - .5) * 150 + m * 30; return [v, v * .94, v * .86]; });
  T.bark = tex(bark); T.barkN = nrm(bark, 3);
  T.soil = tex(pix(256, (x, y) => { const n = NZ.fbm(x / 256 * 10, y / 256 * 10, 10, 4); const v = 70 + n * 55 + Math.random() * 18; return [v, v * .78, v * .6]; }));
  T.macro = tex(pix(256, (x, y) => { const v = NZ.fbm(x / 256 * 4, y / 256 * 4, 4, 5) * 255; return [v, v, v]; }), false);
  const leaf = cnv(256); { const g = leaf.getContext('2d'); for (let i = 0; i < 170; i++) { const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * 104, x = 128 + Math.cos(a) * r, y = 128 + Math.sin(a) * r * .92, L = 135 + Math.random() * 120 | 0; g.fillStyle = `rgb(${L * .9 | 0},${L},${L * .82 | 0})`; g.save(); g.translate(x, y); g.rotate(Math.random() * 6.3); g.beginPath(); g.ellipse(0, 0, 8 + Math.random() * 8, 3.2 + Math.random() * 2.6, 0, 0, 7); g.fill(); g.strokeStyle = 'rgba(0,0,0,.18)'; g.lineWidth = .8; g.beginPath(); g.moveTo(-8, 0); g.lineTo(8, 0); g.stroke(); g.restore(); } }
  T.leaf = tex(leaf);
  const frond = cnv(256, 64); { const g = frond.getContext('2d'); g.lineCap = 'round'; for (let x = 6; x < 250; x += 3.2) { const L = 30 * (1 - x / 256 * .55); for (const s of [-1, 1]) { const v = 120 + Math.random() * 110 | 0; g.strokeStyle = `rgb(${v * .85 | 0},${v},${v * .72 | 0})`; g.lineWidth = 2.2; g.beginPath(); g.moveTo(x, 32); g.lineTo(x + 11, 32 + s * L); g.stroke(); } } g.strokeStyle = '#d8d4b0'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 32); g.lineTo(256, 32); g.stroke(); }
  T.frond = new THREE.CanvasTexture(frond); T.frond.colorSpace = THREE.SRGBColorSpace; T.frond.anisotropy = maxAniso;
  const pet = cnv(256); { const g = pet.getContext('2d'); for (let i = 0; i < 1400; i++) { const a = Math.random() * 6.28, r = Math.pow(Math.random(), .7) * 124; g.fillStyle = `hsla(${255 + Math.random() * 20},${45 + Math.random() * 20}%,${55 + Math.random() * 15}%,${.9 - r / 124 * .7})`; g.beginPath(); g.ellipse(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, 2.6, 1.6, Math.random() * 3, 0, 7); g.fill(); } }
  T.petals = new THREE.CanvasTexture(pet); T.petals.colorSpace = THREE.SRGBColorSpace;
  const far = cnv(512), farE = cnv(512); { const g = far.getContext('2d'), e = farE.getContext('2d'); g.fillStyle = '#e6e1d6'; g.fillRect(0, 0, 512, 512); e.fillStyle = '#000'; e.fillRect(0, 0, 512, 512); speck(g, 512, 8000, ['rgba(0,0,0,.07)', 'rgba(255,255,255,.2)'], 2); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const x = i * 128 + 30, y = j * 128 + 26, w = 68, h = 74; g.fillStyle = '#cfc8ba'; g.fillRect(x - 6, y - 6, w + 12, h + 14); g.fillStyle = `hsl(205,${12 + Math.random() * 10}%,${16 + Math.random() * 12}%)`; g.fillRect(x, y, w, h); if (Math.random() < .4) { g.fillStyle = `rgba(${200 + Math.random() * 55},${190 + Math.random() * 50},${170 + Math.random() * 50},.55)`; g.fillRect(x, y, w, h * (.3 + Math.random() * .6)); } g.fillStyle = '#d8d2c4'; g.fillRect(x - 8, y + h + 4, w + 16, 7); if (Math.random() < .42) { e.fillStyle = mpick(['#ffcf8a', '#ffe2b0', '#ffd79c', '#cfe3ff', '#ffbf7a']); e.globalAlpha = .55 + Math.random() * .45; e.fillRect(x, y, w, h); e.globalAlpha = 1; } } }
  T.far = tex(far); T.farE = tex(farE);
  const rose = cnv(256); { const g = rose.getContext('2d'); g.fillStyle = '#1b1712'; g.fillRect(0, 0, 256, 256); const cols = ['#2e5fae', '#b8323a', '#d9a536', '#3d8c5a', '#7a3d9c', '#2a8fb0']; for (let ring = 0; ring < 5; ring++) { const r0 = 18 + ring * 22, r1 = r0 + 20, segs = 8 + ring * 4; for (let k = 0; k < segs; k++) { const a0 = k / segs * 6.283, a1 = (k + .86) / segs * 6.283; g.fillStyle = cols[(k + ring) % cols.length]; g.beginPath(); g.arc(128, 128, r1, a0, a1); g.arc(128, 128, r0, a1, a0, true); g.fill(); } } g.fillStyle = '#e8b84a'; g.beginPath(); g.arc(128, 128, 14, 0, 7); g.fill(); speck(g, 256, 2500, ['rgba(255,255,255,.18)', 'rgba(0,0,0,.25)'], 1.5); }
  T.rose = new THREE.CanvasTexture(rose); T.rose.colorSpace = THREE.SRGBColorSpace;
  const flag = cnv(256, 160); { const g = flag.getContext('2d'); g.fillStyle = '#74acdf'; g.fillRect(0, 0, 256, 160); g.fillStyle = '#fff'; g.fillRect(0, 53, 256, 54); g.fillStyle = '#f6b40e'; g.beginPath(); g.arc(128, 80, 13, 0, 7); g.fill(); g.strokeStyle = '#f6b40e'; g.lineWidth = 2; for (let k = 0; k < 16; k++) { const a = k / 16 * 6.283; g.beginPath(); g.moveTo(128 + Math.cos(a) * 15, 80 + Math.sin(a) * 15); g.lineTo(128 + Math.cos(a) * 24, 80 + Math.sin(a) * 24); g.stroke(); } }
  T.flag = new THREE.CanvasTexture(flag); T.flag.colorSpace = THREE.SRGBColorSpace;
  const pool = cnv(128); { const g = pool.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,214,160,1)'); gr.addColorStop(.35, 'rgba(255,190,120,.45)'); gr.addColorStop(1, 'rgba(255,170,90,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); }
  T.pool = new THREE.CanvasTexture(pool); T.pool.colorSpace = THREE.SRGBColorSpace;
  const beam = cnv(64, 128); { const g = beam.getContext('2d'), gr = g.createLinearGradient(0, 128, 0, 0); gr.addColorStop(0, 'rgba(255,245,220,.9)'); gr.addColorStop(1, 'rgba(255,245,220,0)'); g.fillStyle = gr; g.beginPath(); g.moveTo(26, 128); g.lineTo(38, 128); g.lineTo(64, 0); g.lineTo(0, 0); g.fill(); }
  T.beam = new THREE.CanvasTexture(beam); T.beam.colorSpace = THREE.SRGBColorSpace;
  loadPBR();
}
/* G036 (D008): texturas PBR reales CC0 de ambientCG en assets/textures/<nombre>/{color,normal,rough}.jpg (ver docs/CREDITS.md).
   mean = media lineal del color (calculada al recomprimir los jpg): el shader de materiales.js divide por ella para que,
   vista de lejos, cada superficie conserve exactamente el color calibrado contra las fotos (color de vértice × tono anterior).
   m = metros que cubre una repetición de la textura (escala real; ver UVS en materiales.js); rough = roughness media del mapa.
   G053 (rendimiento en Alta): mapas a 512 px; piso = calzadas que llenan la pantalla en la aérea: sin mapa de roughness
   (queda la constante) y normal sin anisotropía. Anisotropía 4 en el color de todos (antes 8). */
const PBR = {
  revoque: { mean: [.5147, .5191, .4957], rough: .515, m: .9 }, // G050: antes 1,6 m (grano grueso)
  ladrillo: { mean: [.361, .2019, .1312], rough: .584, m: 1.55 },
  hormigon: { mean: [.4818, .4818, .4818], rough: .516, m: 2.5 },
  'metal-pintado': { mean: [.9337, .0719, .0712], rough: .154, m: 1.5 },
  chapa: { mean: [.3223, .3297, .3425], rough: .406, m: 1.5 },
  adoquin: { mean: [.2755, .2679, .2425], rough: .517, m: 2.3, piso: true },
  asfalto: { mean: [.0531, .0555, .0646], rough: .812, m: 3, piso: true },
  madera: { mean: [.2017, .1271, .0768], rough: .504, m: 1.2 }
};
const PBR_LOAD = { pend: 0, ok: 0, fail: [] };
// Cada mapa arranca con una imagen de 1 px neutra (media del color, normal plana, roughness media): el shader se compila una sola vez
// y, si un archivo no baja, la superficie queda con su color calibrado en vez de negra.
function pbrMap(name, kind, srgb) {
  const p = PBR[name], c = cnv(1), g = c.getContext('2d'), L = v => Math.round(255 * (v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055));
  g.fillStyle = kind === 'color' ? `rgb(${p.mean.map(L).join(',')})` : kind === 'normal' ? 'rgb(128,128,255)' : `rgb(${(p.rough * 255) | 0},${(p.rough * 255) | 0},${(p.rough * 255) | 0})`; g.fillRect(0, 0, 1, 1);
  const t = new THREE.Texture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = kind === 'color' ? Math.min(4, maxAniso) : p.piso ? 1 : 2; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true;
  PBR_LOAD.pend++;
  new THREE.ImageLoader().load(new URL(`assets/textures/${name}/${kind}.jpg`, document.baseURI).href,
    img => { t.image = img; t.dispose(); t.needsUpdate = true; PBR_LOAD.pend--; PBR_LOAD.ok++; }, undefined,
    e => { PBR_LOAD.pend--; PBR_LOAD.fail.push(name + '/' + kind); console.warn('Textura PBR no disponible, queda el color plano:', name, kind, e); });
  return t;
}
function loadPBR() { for (const n in PBR) { const k = n.replace(/-(\w)/g, (_, a) => a.toUpperCase()); T[k] = pbrMap(n, 'color', true); T[k + 'N'] = pbrMap(n, 'normal', false); if (!PBR[n].piso) T[k + 'R'] = pbrMap(n, 'rough', false); } }
