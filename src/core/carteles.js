/* ============================================================
   Carteles: atlas con los nombres reales (OSM) y las calles
   ============================================================ */
const SIGNS = { rows: [], canvas: null };
const BRAND = [
  [/provincia/i, '#00843d', '#ffffff', 'BANCO PROVINCIA'], [/santander/i, '#ec0000', '#ffffff', 'SANTANDER'], [/banco naci/i, '#0b6aa2', '#ffffff', 'BANCO NACIÓN'],
  [/galicia/i, '#f0701f', '#ffffff', 'GALICIA MÁS'], [/havanna/i, '#1b2b4f', '#e8c77b', 'HAVANNA'], [/bonafide/i, '#b5121b', '#ffffff', 'BONAFIDE'],
  [/farmacia/i, '#13824a', '#ffffff', null], [/bingo/i, '#7a0b12', '#ffd36b', 'BINGO KING'], [/hormiga negra/i, '#121212', '#ff9d2e', 'HORMIGA NEGRA'],
  [/holy beer/i, '#2a1f14', '#f2b134', 'HOLY BEER'], [/municipalidad/i, '#e9e2d0', '#3a3226', 'MUNICIPALIDAD DE SAN FERNANDO'], [/juzgado/i, '#22313f', '#f1efe6', 'JUZGADO DE PAZ'],
  [/concejo/i, '#22313f', '#f1efe6', 'H. CONCEJO DELIBERANTE'], [/blossom/i, '#1b1b1b', '#f2f2ee', 'BLOSSOM'], [/pompeii/i, '#7a1f1f', '#f5efe0', 'POMPEII']
];
const KINDC = { restaurant: '#4a2c1e', cafe: '#2f2620', bar: '#151515', pub: '#2a1f14', bank: '#1f3a5c', clothes: '#2b2b33', shoes: '#3b2a3b', bakery: '#8a5a2b', toys: '#d4462e', gift: '#6a3f8f', estate_agent: '#1f3448', deli: '#7a2a1d', community_centre: '#3a5a3a', pharmacy: '#13824a', optician: '#2f3a44', ice_cream: '#c74f86', books: '#2f4a5a' };
function signText(poi) { let t = poi.n.replace(/ - San Fernando$/i, '').replace(/ San Fernando$/i, ''); for (const [re, , , txt] of BRAND) if (re.test(poi.n) && txt) return txt; return t.toUpperCase(); }
function signStyle(poi) { for (const [re, bg, fg] of BRAND) if (re.test(poi.n)) return [bg, fg]; return [KINDC[poi.k] || '#2d3a40', '#f7f3ea']; }
function addSignRow(text, bg, fg, ratio, kind = 'shop') { SIGNS.rows.push({ text, bg, fg, ratio: clamp(ratio, 1.5, 16), kind }); return SIGNS.rows.length - 1; }
function drawSigns() {
  // G037: el alto del atlas crece con la cantidad de filas (las letras corpóreas usan dos filas y con 2048 px entraban solo 64)
  const H = SIGNS.H = Math.max(2048, 2 ** Math.ceil(Math.log2(64 * Math.ceil(SIGNS.rows.length / 2))));
  const c = cnv(2048, H), g = c.getContext('2d'); g.fillStyle = '#222'; g.fillRect(0, 0, 2048, H);
  SIGNS.rows.forEach((r, i) => {
    const col = i % 2, row = Math.floor(i / 2), x0 = col * 1024, y0 = row * 64, w = Math.min(1024, 64 * r.ratio);
    const cut = r.bg === 'transparent'; // G037: letras corpóreas recortadas (sin fondo)
    if (cut) g.clearRect(x0, y0, w, 64); else { g.fillStyle = r.bg; g.fillRect(x0, y0, w, 64); }
    if (cut) { /* sin brillo ni sombra de chapa */ }
    else if (r.kind === 'street') { g.strokeStyle = '#f5f5f0'; g.lineWidth = 3; g.strokeRect(x0 + 3, y0 + 3, w - 6, 58); }
    else { g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(x0, y0, w, 5); g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(x0, y0 + 58, w, 6); }
    g.fillStyle = r.fg; let fs = 40; g.font = `800 ${fs}px Inter, Arial, sans-serif`; while (g.measureText(r.text).width > w - 24 && fs > 14) { fs -= 2; g.font = `800 ${fs}px Inter, Arial, sans-serif`; }
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(r.text, x0 + w / 2, y0 + 34);
    if (/FARMACIA/.test(r.text)) { g.fillStyle = '#fff'; g.fillRect(x0 + 14, y0 + 26, 30, 12); g.fillRect(x0 + 23, y0 + 17, 12, 30); }
  });
  SIGNS.canvas = c; T.signs = new THREE.CanvasTexture(c); T.signs.colorSpace = THREE.SRGBColorSpace; T.signs.anisotropy = maxAniso; M.signs.map = T.signs; M.signs.emissiveMap = T.signs; M.signs.needsUpdate = true;
  // G037: material recortado para letras corpóreas (alphaTest, sin sombra: su sombra sería el rectángulo entero)
  M.signsCut = M.signs.clone(); M.signsCut.map = T.signs; M.signsCut.emissiveMap = T.signs; M.signsCut.alphaTest = .5; M.signsCut.needsUpdate = true; NOCAST.add('signsCut');
  Object.defineProperty(M.signsCut, 'emissiveIntensity', { get: () => M.signs.emissiveIntensity, set() { } }); // sigue al ciclo día/noche de M.signs
}
function signUV(g, i) { const r = SIGNS.rows[i], col = i % 2, row = Math.floor(i / 2), e = r.bg === 'transparent' ? 3 : 0, u0 = col * .5 + e / 2048, u1 = col * .5 + (Math.min(1024, 64 * r.ratio) - e) / 2048, H = SIGNS.H || 2048, v1 = 1 - (row * 64 + e) / H, v0 = v1 - (64 - 2 * e) / H, uv = g.attributes.uv; for (let k = 0; k < uv.count; k++) { uv.setX(k, uv.getX(k) > .5 ? u1 : u0); uv.setY(k, uv.getY(k) > .5 ? v1 : v0); } } // G037: las filas recortadas se achican 3 px (e) para que el filtrado no traiga el borde de la vecina
