import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

/* ============================================================
   Utilidades
   ============================================================ */
const V2 = THREE.Vector2, V3 = THREE.Vector3;
const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = t => t * t * (3 - 2 * t);
const easeIO = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const angLerp = (a, b, k) => { const d = ((b - a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI; return a + d * k; };
let seed = 20261120;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const R = (a, b) => a + (b - a) * rnd();
const RI = (a, b) => Math.floor(R(a, b + 1));
const pick = arr => arr[Math.floor(rnd() * arr.length)];
const mpick = arr => arr[Math.floor(Math.random() * arr.length)];
const MR = (a, b) => a + (b - a) * Math.random();
const ldBar = $('ldBar'), ldText = $('ldText');
const progress = (p, t) => { ldBar.style.width = (p * 100).toFixed(0) + '%'; if (t) ldText.textContent = t; };
const tick = () => new Promise(r => { let done = false; const go = () => { if (!done) { done = true; setTimeout(r, 0); } }; requestAnimationFrame(go); setTimeout(go, 60); });
let toastT;
function toast(msg) { const t = $('toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2600); }
const TEST = /[?&]test/.test(location.search);

/* ============================================================
   Datos reales (OpenStreetMap, convertidos a metros locales)
   Sistema local: la grilla de calles alineada a los ejes.
   Constitución = -z · Madero = +x · 3 de Febrero = +z · Sarmiento = -x
   El norte real está girado 42,6° (ver PHI).
   ============================================================ */
const OSM = await (await fetch(new URL('../data/osm.json', import.meta.url))).json();
const PHI = OSM.phi;
const w2l = (wx, wz) => { const c = Math.cos(-PHI), s = Math.sin(-PHI); return [wx * c - wz * s, wx * s + wz * c]; };
function inPoly(x, z, p) { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const xi = p[i][0], zi = p[i][1], xj = p[j][0], zj = p[j][1]; if (((zi > z) !== (zj > z)) && (x < (xj - xi) * (z - zi) / (zj - zi) + xi)) c = !c; } return c; }
function polyArea(p) { let a = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) a += p[j][0] * p[i][1] - p[i][0] * p[j][1]; return a / 2; }
function segDist(px, pz, ax, az, bx, bz) { const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1; const t = clamp(((px - ax) * dx + (pz - az) * dz) / L2, 0, 1); return Math.hypot(px - ax - dx * t, pz - az - dz * t); }
const ROADSEG = []; for (const r of OSM.roads) for (let i = 0; i < r.p.length - 1; i++) ROADSEG.push([r.p[i][0], r.p[i][1], r.p[i + 1][0], r.p[i + 1][1]]);
function roadDist(x, z) { let d = 1e9; for (const s of ROADSEG) { const v = segDist(x, z, s[0], s[1], s[2], s[3]); if (v < d) d = v; } return d; }
const OSMB = OSM.buildings.map(b => { const xs = b.p.map(q => q[0]), zs = b.p.map(q => q[1]); return { ...b, area: Math.abs(polyArea(b.p)), x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs), cx: xs.reduce((a, b) => a + b, 0) / xs.length, cz: zs.reduce((a, b) => a + b, 0) / zs.length }; });
const COLL = [];
function occupied(x, z, ignore = null) {
  for (const b of OSMB) { if (b === ignore || x < b.x0 || x > b.x1 || z < b.z0 || z > b.z1) continue; if (inPoly(x, z, b.p)) return true; }
  for (const r of COLL) if (x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1) return true;
  return false;
}

/* Medidas del entorno (metros) */
const RC = 48.96, RW = 3.8, RE = RC - RW, RO = RC + RW, PH = 43, BLD = 40.76, OW = 55.0, EP = 44.1, LOOP = 37.5, PITCH = 97.92, RING = RO;
const LANEOFF = 1.0, PARKOFF = 2.6, CDIR = -1, CLANE = -(RC + LANEOFF), PARKZ = -(RC - PARKOFF);
function rampY(m) { return m <= RING ? .15 : m >= RING + 3.5 ? 0 : .15 * (RING + 3.5 - m) / 3.5; }
function carY(x, z) { return rampY(Math.max(Math.abs(x), Math.abs(z))); }
function pedY(x, z) { return (Math.abs(x) < PH - .4 && Math.abs(z) < PH - .4) ? .2 : .15; }
function distPaths(x, z) {
  const r = Math.hypot(x, z), ax = Math.abs(x), az = Math.abs(z);
  return Math.min(ax - 2.1, az - 2.1, Math.abs(ax - LOOP) - 1.9 + (az > LOOP + 1.9 ? 99 : 0), Math.abs(az - LOOP) - 1.9 + (ax > LOOP + 1.9 ? 99 : 0), Math.abs(x - z) / Math.SQRT2 - 1.8, Math.abs(x + z) / Math.SQRT2 - 1.8, r - 14.3);
}
const BEDS = []; for (let k = 0; k < 8; k++) { const a = (k + .5) * Math.PI / 4; BEDS.push(new V2(Math.cos(a) * 24.5, Math.sin(a) * 24.5)); }
function inBed(x, z, pad = 0) { return BEDS.some(b => Math.hypot(b.x - x, b.y - z) < 2.5 + pad); }

/* ============================================================
   Renderer, escena, cámara
   ============================================================ */
let renderer;
try { renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' }); }
catch (e) { $('fatal').style.display = 'grid'; $('loader').classList.add('done'); throw e; }
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.25));
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
// AgX en vez de ACES: ACES saturaba el adoquín rosado y los verdes a neón; AgX queda más cerca de las fotos de Street View.
renderer.toneMapping = THREE.AgXToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
$('stage').appendChild(renderer.domElement);
const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xc4d6e6, 160, 900);
const camera = new THREE.PerspectiveCamera(52, innerWidth / innerHeight, 0.5, 2600);
camera.position.set(70, 62, 95);
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 4, -6); controls.enableDamping = true; controls.dampingFactor = 0.075;
controls.maxPolarAngle = Math.PI * 0.485; controls.minDistance = 2.5; controls.maxDistance = 420; controls.rotateSpeed = 0.55;
// El render target lleva DepthTexture para que el GTAO reutilice el depth del RenderPass (sin re-renderizar la escena).
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(innerWidth, innerHeight, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(innerWidth, innerHeight) }));
composer.addPass(new RenderPass(scene, camera));
// Oclusión ambiental (GTAO) + sombras de contacto: solo en Alta (a media resolución) y Ultra (completa).
// Radio en metros: chico para que oscurezca rincones, zócalos, bancos y pies sin ensuciar fachadas enteras.
const gtao = new GTAOPass(scene, camera, innerWidth, innerHeight, undefined,
  { radius: 2, distanceExponent: 1.2, thickness: 2, scale: 1.6, samples: 12, distanceFallOff: 1, screenSpaceRadius: false },
  { lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 12 });
gtao.blendIntensity = 1; gtao.enabled = false; let AO_RES = .5;
{ const setSz = gtao.setSize.bind(gtao); gtao.setSize = (w, h) => setSz(Math.max(1, Math.round(w * AO_RES)), Math.max(1, Math.round(h * AO_RES))); }
// Normales reconstruidas desde el depth del RenderPass: no hay pase extra de normales (que duplicaba los draw calls)
// y respeta solo lo que escribe depth (hojas con alphaTest bien recortadas; cielo y transparentes fuera).
{ const rnd0 = gtao.render.bind(gtao); gtao.render = (r, wb, rb, ...a) => { if (rb.depthTexture && gtao.depthTexture !== rb.depthTexture) gtao.setGBuffer(rb.depthTexture); rnd0(r, wb, rb, ...a); }; }
composer.addPass(gtao);
const bloom = new UnrealBloomPass(new V2(innerWidth, innerHeight), 0.15, 0.55, 3.5);
composer.addPass(bloom);
composer.addPass(new OutputPass());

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
function buildTextures() {
  const grass = pix(512, (x, y) => { const n = NZ.fbm(x / 512 * 6, y / 512 * 6, 6, 4), m = NZ.fbm(x / 512 * 24, y / 512 * 24, 24, 3), p = NZ.fbm(x / 512 * 3 + 7, y / 512 * 3, 3, 3); let r = 50 + n * 44 + m * 22, g = 86 + n * 62 + m * 30, b = 32 + n * 20 + m * 8; if (p > .58) { const k = (p - .58) * 2.4; r += k * 62; g += k * 30; b += k * 6; } return [r, g, b]; });
  { const g = grass.getContext('2d'); g.lineWidth = 1.1; for (let i = 0; i < 11000; i++) { const x = Math.random() * 512, y = Math.random() * 512, l = 2 + Math.random() * 7, a = -Math.PI / 2 + (Math.random() - .5) * 1.3; g.strokeStyle = `hsla(${78 + Math.random() * 34},${32 + Math.random() * 28}%,${16 + Math.random() * 30}%,.6)`; for (const ox of [0, -512, 512]) for (const oy of [0, -512, 512]) { g.beginPath(); g.moveTo(x + ox, y + oy); g.lineTo(x + ox + Math.cos(a) * l, y + oy + Math.sin(a) * l); g.stroke(); } } }
  T.grass = tex(grass); T.grassN = nrm(grass, 3);
  const gran = cnv(512); { const g = gran.getContext('2d'); g.fillStyle = '#5a4842'; g.fillRect(0, 0, 512, 512); const n = 5, ts = 512 / n; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { g.fillStyle = `hsl(${6 + Math.random() * 8},${30 + Math.random() * 12}%,${35 + Math.random() * 9}%)`; g.fillRect(i * ts + 1.6, j * ts + 1.6, ts - 3.2, ts - 3.2); } speck(g, 512, 30000, ['rgba(22,14,12,.55)', 'rgba(238,224,212,.45)', 'rgba(150,62,46,.5)', 'rgba(90,40,32,.5)'], 1.4); g.fillStyle = '#4e413c'; for (let i = 0; i <= n; i++) { g.fillRect(i * ts - 1.6, 0, 3.2, 512); g.fillRect(0, i * ts - 1.6, 512, 3.2); } for (let k = 0; k < 14; k++) { g.fillStyle = 'rgba(30,22,20,.06)'; g.beginPath(); g.ellipse(Math.random() * 512, Math.random() * 512, 20 + Math.random() * 60, 10 + Math.random() * 30, Math.random() * 3, 0, 7); g.fill(); } }
  T.granite = tex(gran); T.graniteN = nrm(gran, 1.6);
  const pav = cnv(512); { const g = pav.getContext('2d'); g.fillStyle = '#3a2e2a'; g.fillRect(0, 0, 512, 512); const rows = 20, rh = 512 / rows, bw = 512 / 10; for (let r = 0; r < rows; r++) { const off = (r % 2) * bw / 2; for (let k = -1; k < 11; k++) { const x = k * bw + off, y = r * rh; g.fillStyle = `hsl(${5 + Math.random() * 10},${34 + Math.random() * 18}%,${29 + Math.random() * 12}%)`; g.fillRect(x + 1.5, y + 1.5, bw - 3, rh - 3); g.fillStyle = 'rgba(255,225,205,.09)'; g.fillRect(x + 2, y + 2, bw - 4, 2); g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(x + 2, y + rh - 4, bw - 4, 2.2); } } speck(g, 512, 16000, ['rgba(0,0,0,.25)', 'rgba(255,230,220,.18)'], 1); for (let k = 0; k < 10; k++) { g.fillStyle = 'rgba(20,14,12,.10)'; g.beginPath(); g.ellipse(Math.random() * 512, Math.random() * 512, 30 + Math.random() * 50, 8 + Math.random() * 14, 0, 0, 7); g.fill(); } }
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
}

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
  const c = cnv(2048, 2048), g = c.getContext('2d'); g.fillStyle = '#222'; g.fillRect(0, 0, 2048, 2048);
  SIGNS.rows.forEach((r, i) => {
    const col = i % 2, row = Math.floor(i / 2), x0 = col * 1024, y0 = row * 64, w = Math.min(1024, 64 * r.ratio);
    g.fillStyle = r.bg; g.fillRect(x0, y0, w, 64);
    if (r.kind === 'street') { g.strokeStyle = '#f5f5f0'; g.lineWidth = 3; g.strokeRect(x0 + 3, y0 + 3, w - 6, 58); }
    else { g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(x0, y0, w, 5); g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(x0, y0 + 58, w, 6); }
    g.fillStyle = r.fg; let fs = 40; g.font = `800 ${fs}px Inter, Arial, sans-serif`; while (g.measureText(r.text).width > w - 24 && fs > 14) { fs -= 2; g.font = `800 ${fs}px Inter, Arial, sans-serif`; }
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(r.text, x0 + w / 2, y0 + 34);
    if (/FARMACIA/.test(r.text)) { g.fillStyle = '#fff'; g.fillRect(x0 + 14, y0 + 26, 30, 12); g.fillRect(x0 + 23, y0 + 17, 12, 30); }
  });
  SIGNS.canvas = c; T.signs = new THREE.CanvasTexture(c); T.signs.colorSpace = THREE.SRGBColorSpace; T.signs.anisotropy = maxAniso; M.signs.map = T.signs; M.signs.emissiveMap = T.signs; M.signs.needsUpdate = true;
}
function signUV(g, i) { const r = SIGNS.rows[i], col = i % 2, row = Math.floor(i / 2), u0 = col * .5, u1 = u0 + Math.min(1024, 64 * r.ratio) / 2048, v1 = 1 - row * 64 / 2048, v0 = v1 - 64 / 2048, uv = g.attributes.uv; for (let k = 0; k < uv.count; k++) { uv.setX(k, uv.getX(k) > .5 ? u1 : u0); uv.setY(k, uv.getY(k) > .5 ? v1 : v0); } }

/* ============================================================
   Materiales
   ============================================================ */
const M = {};
const NOCAST = new Set(['grass', 'granite', 'pavers', 'asphalt', 'soil', 'petals', 'railGlass', 'marking', 'roofFlat']);
const UVS = { grass: 1 / 3.2, granite: .5, pavers: .5, asphalt: 1 / 6, concrete: .5, roofFlat: .5, stucco: .4, brick: 1 / 1.6, wood: 1 / 1.2, roof: .5, copper: .5, bark: 1 / 1.4, far: 1 / 12.8, soil: .5, polished: .33 };
const SHARED = { uTime: { value: 0 } };
function antiTile(mat, amt = .3, sc = .11) {
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => { prev && prev.call(mat, sh, r); sh.uniforms.uMacro = { value: T.macro }; sh.fragmentShader = 'uniform sampler2D uMacro;\n' + sh.fragmentShader.replace('#include <map_fragment>', `
#ifdef USE_MAP
  vec4 sampledDiffuseColor = texture2D( map, vMapUv );
  float mac = texture2D( uMacro, vMapUv * ${sc.toFixed(4)} ).r * .65 + texture2D( uMacro, vMapUv * ${(sc * .29).toFixed(4)} + .37 ).r * .35;
  sampledDiffuseColor.rgb *= mix( ${(1 - amt).toFixed(3)}, ${(1 + amt * .7).toFixed(3)}, smoothstep(.2, .8, mac) );
  diffuseColor *= sampledDiffuseColor;
#endif`); };
  mat.customProgramCacheKey = () => 'at' + amt + sc;
}
function windPatch(mat, mode) {
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    prev && prev.call(mat, sh, r); sh.uniforms.uTime = SHARED.uTime;
    const amp = mode === 'frond' ? 'uv.x*uv.x*0.32' : mode === 'grass' ? 'uv.y*uv.y*0.09' : '0.055+0.04*sin(ph*3.1)';
    sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <project_vertex>', `
  vec4 mvPosition = vec4( transformed, 1.0 );
  #ifdef USE_INSTANCING
    mvPosition = instanceMatrix * mvPosition;
  #endif
  vec4 wpW = modelMatrix * mvPosition;
  float ph = wpW.x*0.21 + wpW.z*0.17;
  float amp = ${amp};
  float gust = 0.75 + 0.35*sin(uTime*0.23 + wpW.x*0.01);
  wpW.x += (sin(uTime*1.3+ph)*0.6 + sin(uTime*2.7+ph*1.7)*0.3) * amp * gust;
  wpW.z += cos(uTime*1.1+ph*1.3)*0.5 * amp * gust;
  wpW.y += sin(uTime*2.1+ph*2.0) * amp * 0.25;
  mvPosition = viewMatrix * wpW;
  gl_Position = projectionMatrix * mvPosition;`);
  };
  const k = mat.customProgramCacheKey ? mat.customProgramCacheKey() : '';
  mat.customProgramCacheKey = () => k + 'wind' + mode;
}
function std(o) { return new THREE.MeshStandardMaterial(o); }
function buildMaterials() {
  const ns = v => new V2(v, v);
  M.grass = std({ map: T.grass, normalMap: T.grassN, normalScale: ns(.9), roughness: .96 }); antiTile(M.grass, .34, .09);
  M.granite = std({ map: T.granite, normalMap: T.graniteN, normalScale: ns(.55), roughness: .62 }); antiTile(M.granite, .16, .07);
  M.pavers = std({ map: T.pavers, normalMap: T.paversN, normalScale: ns(.8), roughness: .82 }); antiTile(M.pavers, .2, .08);
  M.asphalt = std({ map: T.asphalt, normalMap: T.asphaltN, normalScale: ns(.5), roughness: .93 }); antiTile(M.asphalt, .26, .05);
  M.concrete = std({ map: T.concrete, vertexColors: true, roughness: .9 });
  M.roofFlat = std({ map: T.concrete, vertexColors: true, roughness: .95 });
  M.stucco = std({ map: T.stucco, normalMap: T.stuccoN, normalScale: ns(.45), vertexColors: true, roughness: .88 });
  M.brick = std({ map: T.brick, normalMap: T.brickN, normalScale: ns(.7), vertexColors: true, roughness: .86 });
  M.wood = std({ map: T.wood, vertexColors: true, roughness: .68 });
  M.roof = std({ map: T.roof, vertexColors: true, roughness: .8 });
  M.copper = std({ map: T.copper, vertexColors: true, metalness: .55, roughness: .42 });
  M.metal = std({ vertexColors: true, metalness: .55, roughness: .42 });
  M.paint = std({ vertexColors: true, roughness: .62 });
  M.cloth = std({ vertexColors: true, roughness: .95, side: THREE.DoubleSide });
  M.glass = std({ vertexColors: true, metalness: .25, roughness: .05, envMapIntensity: 1.6 });
  M.glassLit = std({ vertexColors: true, metalness: .3, roughness: .1, emissive: new THREE.Color('#ffc98a'), emissiveIntensity: 0 });
  M.dark = std({ vertexColors: true, roughness: .97 });
  M.far = std({ map: T.far, emissiveMap: T.farE, emissive: new THREE.Color('#ffffff'), emissiveIntensity: 0, vertexColors: true, roughness: .85 });
  M.lamp = std({ color: '#fff3da', emissive: new THREE.Color('#ffd49a'), emissiveIntensity: .05, roughness: .3 });
  M.bark = std({ map: T.bark, normalMap: T.barkN, normalScale: ns(1), vertexColors: true, roughness: .95 });
  M.signs = std({ emissive: new THREE.Color('#ffffff'), emissiveIntensity: .05, roughness: .45, side: THREE.DoubleSide });
  M.rose = std({ map: T.rose, emissiveMap: T.rose, emissive: new THREE.Color('#ffffff'), emissiveIntensity: .08, roughness: .2, metalness: .1 });
  M.polished = std({ map: T.concrete, vertexColors: true, roughness: .32, metalness: .05 });
  M.soil = std({ map: T.soil, roughness: 1 });
  M.marking = std({ vertexColors: true, roughness: .7, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  M.railGlass = std({ color: '#a8c2c6', metalness: .3, roughness: .05, transparent: true, opacity: .32, depthWrite: false });
  M.petals = std({ map: T.petals, transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  M.frond = std({ map: T.frond, alphaTest: .45, side: THREE.DoubleSide, vertexColors: true, roughness: .78 }); windPatch(M.frond, 'frond');
  M.frondDepth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: T.frond, alphaTest: .45 }); windPatch(M.frondDepth, 'frond');
}

/* Ventanas con interior falso (interior mapping): cada vidrio muestra una habitación o un local en profundidad */
const WINU = { uNight: { value: 0 }, uSky: { value: new THREE.Color('#c6dbee') } };
function windowMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {}]), fog: true,
    vertexShader: `attribute vec3 aTan; attribute vec3 aNrm; attribute vec2 aSize; attribute vec2 aInfo;
varying vec2 vUv; varying vec3 vRay; varying vec2 vInfo; varying vec2 vSize;
#include <fog_pars_vertex>
void main(){ vUv = uv; vInfo = aInfo; vSize = aSize; vec4 wp = modelMatrix * vec4(position, 1.0); vec3 V = wp.xyz - cameraPosition;
 vRay = vec3(dot(V, aTan), V.y, -dot(V, aNrm)); vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition;
 #include <fog_vertex>
}`,
    fragmentShader: `uniform float uNight; uniform vec3 uSky;
varying vec2 vUv; varying vec3 vRay; varying vec2 vInfo; varying vec2 vSize;
#include <common>
#include <fog_pars_fragment>
float hs(float n){ return fract(sin(n*91.345+7.13)*43758.5453); }
float hv(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
void main(){
  float kind = vInfo.x, sd = vInfo.y;
  float D = kind < 0.5 ? 4.5 : (kind < 1.5 ? 3.6 : 6.0);
  vec3 B = vec3(vSize, D); vec3 p = vec3(vUv * vSize, 0.0); vec3 d = normalize(vRay);
  float tx = d.x > 0.0 ? (B.x - p.x) / max(d.x, 1e-4) : p.x / max(-d.x, 1e-4);
  float ty = d.y > 0.0 ? (B.y - p.y) / max(d.y, 1e-4) : p.y / max(-d.y, 1e-4);
  float tz = (B.z - p.z) / max(d.z, 1e-4);
  float t = min(min(tx, ty), tz); vec3 h = p + d * t;
  vec3 wallC = mix(vec3(.86,.83,.77), mix(vec3(.74,.80,.84), vec3(.87,.77,.68), hs(sd*1.7)), hs(sd*3.1));
  vec3 col;
  if (t == tz) {
    col = wallC;
    if (kind < 0.5) { float sy = h.y / 0.5; float fy = fract(sy); vec2 cell = vec2(floor(h.x / 0.32), floor(sy));
      vec3 prod = mix(vec3(.6,.57,.52), vec3(hv(cell + sd), hv(cell + sd + 7.1), hv(cell + sd + 3.7)) * .85, .45) * (.75 + .3 * hv(cell * 1.7 + sd));
      float inS = step(0.35, h.y) * step(h.y, 2.3); float gap = step(0.08, fract(h.x / 0.32)) * step(0.14, fy) * step(fy, 0.88);
      col = mix(wallC * .9, mix(vec3(.32,.24,.17), prod, gap), inS);
    } else if (kind < 1.5) { vec2 c = h.xy - vec2(B.x * (0.3 + 0.4 * hs(sd*2.3)), 1.55); if (abs(c.x) < 0.33 && abs(c.y) < 0.24) col = mix(vec3(.2,.3,.45), vec3(.7,.5,.3), hs(sd*4.1)); }
    else { if (h.y < 1.05) col = vec3(.36,.34,.31); if (h.y > 2.1 && h.y < 2.5) col = mix(vec3(.2,.35,.55), vec3(.0,.5,.3), hs(sd)); }
  } else if (t == ty) {
    if (d.y < 0.0) { vec2 gg = floor(h.xz / 0.5); float ck = mod(gg.x + gg.y, 2.0); col = kind < 1.5 && kind > 0.5 ? mix(vec3(.45,.32,.22), vec3(.52,.37,.26), ck) : mix(vec3(.76,.74,.71), vec3(.62,.6,.58), ck); }
    else { col = vec3(.92,.91,.88); float panel = step(0.72, fract(h.z / 1.2)) * step(0.25, fract(h.x / 1.5)); col += panel * (kind > 0.5 && kind < 1.5 ? 0.4 : 1.6); }
  } else {
    col = wallC * 0.84;
    if (kind < 0.5 && h.y > 0.35 && h.y < 2.3) { vec2 cell = vec2(floor(h.z / 0.32), floor(h.y / 0.5)); col = mix(col, mix(vec3(.6,.57,.52), vec3(hv(cell+sd+11.), hv(cell+sd+2.), hv(cell+sd+5.)) * .85, .4), .6); }
  }
  col *= mix(1.0, 0.5, clamp(h.z / B.z, 0.0, 1.0));
  float lit = (kind < 0.5 || kind > 1.5) ? 1.0 : step(0.48, hs(sd * 7.7));
  float k = mix(0.46, lit > 0.5 ? ((kind > 0.5 && kind < 1.5) ? 1.0 : 0.62) : 0.03, uNight);
  col *= k * ((kind > 0.5 && kind < 1.5) ? vec3(1.0, .88, .72) : vec3(1.0, .98, .94));
  if (kind > 0.5 && kind < 1.5) { float e = hs(sd*5.3) * .36; float bl = hs(sd*9.1);
    float dimC = mix(0.55, lit > .5 ? 1.0 : 0.05, uNight);
    if (vUv.x < e || vUv.x > 1.0 - e * .7) col = mix(vec3(.78,.72,.62), vec3(.55,.6,.66), hs(sd*2.9)) * dimC;
    if (vUv.y > 1.0 - bl * .45) col = vec3(.7,.68,.64) * mix(.5, .07, uNight); }
  float fr = 0.07 + 0.55 * pow(1.0 - clamp(d.z, 0.0, 1.0), 4.0);
  col = mix(col, uSky, fr * (1.0 - uNight * .75));
  float edge = min(min(vUv.x, 1.0 - vUv.x) * vSize.x, min(vUv.y, 1.0 - vUv.y) * vSize.y);
  col *= mix(.5, 1.0, smoothstep(0.0, 0.05, edge));
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`
  });
}
const WIN = { pos: [], uv: [], tan: [], nrm: [], size: [], info: [] };
const _wt = new V3(), _wn = new V3();
function addWindow(x, y, z, w, h, kind, sd) {
  const Mx = curM(), P = [[x - w / 2, y - h / 2], [x + w / 2, y - h / 2], [x + w / 2, y + h / 2], [x - w / 2, y + h / 2]].map(([a, b]) => new V3(a, b, z).applyMatrix4(Mx));
  _wt.set(1, 0, 0).transformDirection(Mx); _wn.set(0, 0, 1).transformDirection(Mx);
  const UVc = [[0, 0], [1, 0], [1, 1], [0, 1]];
  for (const k of [0, 1, 2, 0, 2, 3]) { WIN.pos.push(P[k].x, P[k].y, P[k].z); WIN.uv.push(UVc[k][0], UVc[k][1]); WIN.tan.push(_wt.x, _wt.y, _wt.z); WIN.nrm.push(_wn.x, _wn.y, _wn.z); WIN.size.push(w, h); WIN.info.push(kind, sd); }
}
let WINMAT = null;
function flushWindows(root) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(WIN.pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(WIN.uv, 2));
  g.setAttribute('aTan', new THREE.Float32BufferAttribute(WIN.tan, 3)); g.setAttribute('aNrm', new THREE.Float32BufferAttribute(WIN.nrm, 3));
  g.setAttribute('aSize', new THREE.Float32BufferAttribute(WIN.size, 2)); g.setAttribute('aInfo', new THREE.Float32BufferAttribute(WIN.info, 2));
  WINMAT = windowMaterial(); WINMAT.uniforms.uNight = WINU.uNight; WINMAT.uniforms.uSky = WINU.uSky;
  const m = new THREE.Mesh(g, WINMAT); m.matrixAutoUpdate = false; root.add(m);
  for (const k in WIN) WIN[k] = [];
}

/* ============================================================
   Acumulador de geometría estática
   ============================================================ */
const BUCK = new Map();
const FRAME = [new THREE.Matrix4()];
const curM = () => FRAME[FRAME.length - 1];
function push(x, y, z, ry = 0, sx = 1, sy = 1, sz = 1) { const m = new THREE.Matrix4().makeRotationY(ry).multiply(new THREE.Matrix4().makeScale(sx, sy, sz)); m.setPosition(x, y, z); FRAME.push(curM().clone().multiply(m)); }
function pushM(m) { FRAME.push(m.clone()); }
function pop() { FRAME.pop(); }
const _c = new THREE.Color(), _tm = new THREE.Matrix4(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new V3(), _p = new V3();
function addGeo(key, geo, color, matrix = null, keepUV = false) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  _tm.copy(curM()); if (matrix) _tm.multiply(matrix);
  g.applyMatrix4(_tm);
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k);
  if (!g.attributes.normal) g.computeVertexNormals();
  const n = g.attributes.position.count;
  if (!keepUV || !g.attributes.uv) {
    const P = g.attributes.position.array, N = g.attributes.normal.array, uv = new Float32Array(n * 2), sc = UVS[key] || 1;
    for (let i = 0; i < n; i++) { const ax = Math.abs(N[i * 3]), ay = Math.abs(N[i * 3 + 1]), az = Math.abs(N[i * 3 + 2]), x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2]; let u, v; if (ay >= ax && ay >= az) { u = x; v = z; } else if (ax >= az) { u = z; v = y; } else { u = x; v = y; } uv[i * 2] = u * sc; uv[i * 2 + 1] = v * sc; }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  }
  _c.set(color || '#ffffff'); const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { col[i * 3] = _c.r; col[i * 3 + 1] = _c.g; col[i * 3 + 2] = _c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  if (!BUCK.has(key)) BUCK.set(key, []);
  BUCK.get(key).push(g);
}
const UBOX = new THREE.BoxGeometry(1, 1, 1).toNonIndexed();
function box(key, x, y0, z, w, h, d, color, rx = 0, ry = 0, rz = 0) { _p.set(x, y0 + h / 2, z); _q.setFromEuler(_e.set(rx, ry, rz)); _s.set(w, h, d); _m.compose(_p, _q, _s); addGeo(key, UBOX, color, _m); }
function cyl(key, x, y0, z, rt, rb, h, seg, color, open = false) { const g = new THREE.CylinderGeometry(rt, rb, h, seg, 1, open); _m.makeTranslation(x, y0 + h / 2, z); addGeo(key, g, color, _m); g.dispose(); }
function plane(key, cx, y, cz, w, d, color, ry = 0) { const g = new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2); _q.setFromEuler(_e.set(0, ry, 0)); _m.compose(_p.set(cx, y, cz), _q, _s.set(1, 1, 1)); addGeo(key, g, color, _m); g.dispose(); }
function shapeAt(key, shape, x, y0, zFront, depth, color, curveSeg = 10) { const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: curveSeg }); _m.makeTranslation(x, y0, zFront - depth); addGeo(key, g, color, _m); g.dispose(); }
function archShape(w, h) { const s = new THREE.Shape(), r = w / 2; s.moveTo(-r, 0); s.lineTo(r, 0); s.lineTo(r, h - r); s.absarc(0, h - r, r, 0, Math.PI, false); s.lineTo(-r, 0); return s; }
function arch(key, x, y0, zFront, w, h, depth, color) { shapeAt(key, archShape(w, h), x, y0, zFront, depth, color, 12); }
function triShape(w, h) { const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.lineTo(-w / 2, 0); return s; }
function torusArc(key, x, y, z, r, tube, color) { const g = new THREE.TorusGeometry(r, tube, 6, 22, Math.PI); _m.makeTranslation(x, y, z); addGeo(key, g, color, _m); g.dispose(); }
const UP = new V3(0, 1, 0);
function between(key, a, b, r0, r1, color, seg = 7) { const dir = new V3().subVectors(b, a), len = dir.length(); if (len < 1e-3) return; const g = new THREE.CylinderGeometry(r1, r0, len, seg, 1, false); g.translate(0, len / 2, 0); _q.setFromUnitVectors(UP, dir.normalize()); _m.compose(a, _q, _s.set(1, 1, 1)); addGeo(key, g, color, _m); g.dispose(); }
function flush(parent) {
  for (const [key, list] of BUCK) {
    const geo = mergeGeometries(list, false); list.forEach(g => g.dispose());
    const mesh = new THREE.Mesh(geo, M[key]); mesh.castShadow = !NOCAST.has(key); mesh.receiveShadow = true;
    if (key === 'frond') mesh.customDepthMaterial = M.frondDepth;
    mesh.matrixAutoUpdate = false; mesh.updateMatrix(); parent.add(mesh);
  }
  BUCK.clear();
}
function worldRect(x0, z0, x1, z1) { const pts = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([x, z]) => new V3(x, 0, z).applyMatrix4(curM())); const r = { x0: Math.min(...pts.map(p => p.x)), x1: Math.max(...pts.map(p => p.x)), z0: Math.min(...pts.map(p => p.z)), z1: Math.max(...pts.map(p => p.z)) }; COLL.push(r); return r; }
const loc2w = (x, z) => new V3(x, 0, z).applyMatrix4(curM());

/* ============================================================
   Calles, veredas, bolardos, sendas, carteles de calle
   ============================================================ */
const CROSS = [], SPOTS = [];
function buildGround(root) {
  plane('asphalt', 0, 0, 0, 1400, 1400, '#ffffff');
  for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) {
    if (i === 0 && j === 0) continue;
    const cx = i * PITCH, cz = j * PITCH, near = Math.abs(i) <= 1 && Math.abs(j) <= 1;
    box('concrete', cx, 0, cz, 2 * RE, .15, 2 * RE, '#bdb7ac');
    if (near) plane('granite', cx, .151, cz, 2 * RE, 2 * RE, '#ffffff');
  }
  // calles que rodean la plaza, a nivel de vereda (adoquín en Constitución y Sarmiento, asfalto en Madero y 3 de Febrero, según OSM)
  box('concrete', 0, 0, -RC, 2 * RO, .15, 2 * RW, '#9c8f86'); plane('pavers', 0, .152, -RC, 2 * RO, 2 * RW, '#ffffff');
  box('concrete', 0, 0, RC, 2 * RO, .15, 2 * RW, '#9c8f86'); plane('asphalt', 0, .152, RC, 2 * RO, 2 * RW, '#ffffff');
  box('concrete', RC, 0, 0, 2 * RW, .15, 2 * RE, '#9c8f86'); plane('asphalt', RC, .152, 0, 2 * RW, 2 * RE, '#ffffff');
  box('concrete', -RC, 0, 0, 2 * RW, .15, 2 * RE, '#9c8f86'); plane('pavers', -RC, .152, 0, 2 * RW, 2 * RE, '#ffffff');
  const ang = Math.atan(.15 / 3.5);
  for (const s of [-1, 1]) for (const lane of [-RC, RC]) {
    const kx = lane < 0 ? 'pavers' : 'asphalt', kz = lane < 0 ? 'pavers' : 'asphalt';
    const g1 = new THREE.PlaneGeometry(3.6, 2 * RW).rotateX(-Math.PI / 2); _q.setFromEuler(_e.set(0, 0, -s * ang)); _m.compose(_p.set(s * (RO + 1.75), .075, lane), _q, _s.set(1, 1, 1)); addGeo(kx, g1, '#ffffff', _m);
    const g2 = new THREE.PlaneGeometry(2 * RW, 3.6).rotateX(-Math.PI / 2); _q.setFromEuler(_e.set(s * ang, 0, 0)); _m.compose(_p.set(lane, .075, s * (RO + 1.75)), _q, _s.set(1, 1, 1)); addGeo(kz, g2, '#ffffff', _m);
  }
  for (const c of CROSS) {
    const z = c.zone, alongX = (z.x1 - z.x0) > (z.z1 - z.z0);
    if (!alongX) { for (let k = z.z0 + .5; k < z.z1 - .3; k += 1.0) plane('marking', (z.x0 + z.x1) / 2, .158, k, 3.0, .5, '#eeeae0'); }
    else { for (let k = z.x0 + .5; k < z.x1 - .3; k += 1.0) plane('marking', k, .158, (z.z0 + z.z1) / 2, .5, 3.0, '#eeeae0'); }
  }
  for (const sp of SPOTS) { plane('marking', sp.x - 3, .157, sp.z, .1, 2.1, '#e8e3d8'); plane('marking', sp.x + 3, .157, sp.z, .1, 2.1, '#e8e3d8'); }
  plane('marking', -1.5, .157, PARKZ - 1.05, 69, .1, '#e8e3d8');
  const crossNear = (x, z) => CROSS.some(c => x > c.zone.x0 - 1.1 && x < c.zone.x1 + 1.1 && z > c.zone.z0 - 1.1 && z < c.zone.z1 + 1.1);
  for (let t = -41; t <= 41; t += 2.4) for (const s of [-1, 1]) for (const e of [RE - .2, RO + .2]) for (const [x, z] of [[t, s * e], [s * e, t]]) {
    if (crossNear(x, z)) continue; cyl('metal', x, .15, z, .065, .08, .78, 8, '#1f2623'); cyl('metal', x, .93, z, .015, .065, .08, 8, '#1f2623');
  }
  for (const s of [-1, 1]) for (let t = RO + 6; t < 400; t += 6) {
    plane('marking', s * t, .012, -RC, 3, .12, '#d9d5c8'); plane('marking', s * t, .012, RC, 3, .12, '#d9d5c8');
    plane('marking', -RC, .012, s * t, .12, 3, '#d9d5c8'); plane('marking', RC, .012, s * t, .12, 3, '#d9d5c8');
  }
  // carteles de calle en las cuatro esquinas de la plaza (nombres reales)
  for (const [sx, sz] of [[1, -1], [-1, -1], [1, 1], [-1, 1]]) {
    const x = sx * (RE - .55), z = sz * (RE - .55), nx = sz < 0 ? 'CONSTITUCIÓN' : '3 DE FEBRERO', nz = sx > 0 ? 'MADERO' : 'SARMIENTO';
    cyl('metal', x, .15, z, .04, .05, 2.9, 8, '#2a2d2c');
    const r1 = addSignRow(nx, '#1c2126', '#f4f2ea', 5.2, 'street'), r2 = addSignRow(nz, '#1c2126', '#f4f2ea', 5.2, 'street');
    STREETSIGNS.push({ x, z, sx, sz, r1, r2 });
  }
  flush(root);
}
const STREETSIGNS = [];
function buildStreetSigns(root) {
  for (const s of STREETSIGNS) {
    for (const [row, y, alongX] of [[s.r1, 2.95, true], [s.r2, 2.68, false]]) {
      const g = new THREE.PlaneGeometry(1.15, .22); signUV(g, row);
      _q.setFromEuler(_e.set(0, alongX ? 0 : Math.PI / 2, 0)); _m.compose(_p.set(s.x + (alongX ? -s.sx * .55 : 0), y, s.z + (alongX ? 0 : -s.sz * .55)), _q, _s.set(1, 1, 1));
      addGeo('signs', g, '#ffffff', _m, true); g.dispose();
    }
  }
  flush(root);
}

/* ============================================================
   Plaza (senderos, bancos y monumento según OSM)
   ============================================================ */
const LAMPS = [], STREETLAMPS = [], BENCHES = [];
function roundedSquare(h, r) { const s = new THREE.Shape(); s.moveTo(-h + r, -h); s.lineTo(h - r, -h); s.quadraticCurveTo(h, -h, h, -h + r); s.lineTo(h, h - r); s.quadraticCurveTo(h, h, h - r, h); s.lineTo(-h + r, h); s.quadraticCurveTo(-h, h, -h, h - r); s.lineTo(-h, -h + r); s.quadraticCurveTo(-h, -h, -h + r, -h); return s; }
function buildPlaza(root) {
  const PINK = '#bea29b'; plane('granite', 0, .152, 0, 2 * RE, 2 * RE, PINK);
  { const g = new THREE.ShapeGeometry(roundedSquare(PH, 5), 8).rotateX(-Math.PI / 2); _m.makeTranslation(0, .17, 0); addGeo('grass', g, '#ffffff', _m); g.dispose(); }
  for (const s of [-1, 1]) { box('concrete', 0, .15, s * (PH + .1), 2 * PH - 9, .1, .22, '#cfc9be'); box('concrete', s * (PH + .1), .15, 0, .22, .1, 2 * PH - 9, '#cfc9be'); }
  // ronda perimetral interior, ejes y diagonales (como en OSM)
  for (const s of [-1, 1]) { plane('granite', 0, .204, s * LOOP, 2 * LOOP + 3.6, 3.6, PINK); plane('granite', s * LOOP, .2045, 0, 3.6, 2 * LOOP + 3.6, PINK); }
  plane('granite', 0, .205, 0, 4, 2 * PH, PINK); plane('granite', 0, .206, 0, 2 * PH, 4, PINK);
  plane('granite', 0, .207, 0, 3.4, 2 * PH * Math.SQRT2 - 14, PINK, Math.PI / 4); plane('granite', 0, .208, 0, 3.4, 2 * PH * Math.SQRT2 - 14, PINK, -Math.PI / 4);
  { const g = new THREE.CircleGeometry(14.2, 80).rotateX(-Math.PI / 2); _m.makeTranslation(0, .212, 0); addGeo('granite', g, PINK, _m); g.dispose(); }
  { const g = new THREE.RingGeometry(14.1, 14.4, 80, 1).rotateX(-Math.PI / 2); _m.makeTranslation(0, .225, 0); addGeo('concrete', g, '#d6d0c4', _m); g.dispose(); }
  for (const b of BEDS) {
    { const g = new THREE.CircleGeometry(2.3, 28).rotateX(-Math.PI / 2); _m.makeTranslation(b.x, .235, b.y); addGeo('soil', g, '#ffffff', _m); g.dispose(); }
    { const g = new THREE.TorusGeometry(2.35, .12, 6, 32).rotateX(Math.PI / 2); _m.makeTranslation(b.x, .24, b.y); addGeo('concrete', g, '#d4cec2', _m); g.dispose(); }
  }
  // G003: rejas bajas de hierro verde oscuro alrededor de los canteros (Street View pz_n1)
  for (const b of BEDS) { const N = 14, r = 2.95, pts = []; for (let k = 0; k < N; k++) { const a = k / N * Math.PI * 2; pts.push([b.x + Math.cos(a) * r, b.y + Math.sin(a) * r]); } lowFence(pts, true); }
  buildMonument();
  // setos bajos recortados: anillo alrededor del monumento, borde del círculo central y canteros junto a la ronda
  const hedge = (x0, z0, x1, z1) => { const L = Math.hypot(x1 - x0, z1 - z0); if (L < .4) return; box('grass', (x0 + x1) / 2, .2, (z0 + z1) / 2, .55, .62, L, '#4f7a32', 0, Math.atan2(x1 - x0, z1 - z0)); };
  const ringH = (R, gaps) => { const N = Math.round(R * 3); for (let k = 0; k < N; k++) { const a0 = k / N * Math.PI * 2, a1 = (k + 1) / N * Math.PI * 2, am = (a0 + a1) / 2; if (gaps.some(g => Math.abs(((am - g + Math.PI * 3) % (Math.PI * 2)) - Math.PI) < 2.6 / R)) continue; hedge(Math.cos(a0) * R, Math.sin(a0) * R, Math.cos(a1) * R, Math.sin(a1) * R); } };
  { const m = OSM.memorial; push(m[0], 0, m[1]); ringH(5.4, [Math.PI * .25]);
    { const g = new THREE.RingGeometry(2.3, 5.15, 40, 1).rotateX(-Math.PI / 2); _m.makeTranslation(0, .222, 0); addGeo('soil', g, '#ffffff', _m); g.dispose(); }
    for (let k = 0; k < 14; k++) { const a = k / 14 * Math.PI * 2 + .2, r = k % 2 ? 3.4 : 4.3, g = new THREE.SphereGeometry(.55 + (k % 3) * .12, 10, 8); g.scale(1.3, .75, 1.3); _m.makeTranslation(Math.cos(a) * r, .45, Math.sin(a) * r); addGeo('grass', g, k % 3 ? '#4a7230' : '#5b8a3a', _m); g.dispose(); }
    pop(); }
  ringH(14.75, [0, Math.PI / 4, Math.PI / 2, Math.PI * .75, Math.PI, Math.PI * 1.25, Math.PI * 1.5, Math.PI * 1.75]);
  for (const s of [-1, 1]) for (const [a, b] of [[-LOOP + 5.5, -2.6], [2.6, LOOP - 5.5]]) { hedge(a, s * (LOOP - 2.15), b, s * (LOOP - 2.15)); hedge(s * (LOOP - 2.15), a, s * (LOOP - 2.15), b); }
  // los 18 bancos de piedra que tiene mapeados OSM, en su posición real
  OSM.benches.forEach(([x, z, back], i) => {
    let yaw;
    if (back) yaw = Math.atan2(-x, -z);
    else { const cands = [[0, z], [x, 0], [(x + z) / 2, (x + z) / 2], [(x - z) / 2, -(x - z) / 2], [x, Math.sign(z) * LOOP], [Math.sign(x) * LOOP, z]]; let best = null, bd = 1e9; for (const [fx, fz] of cands) { const d = Math.hypot(fx - x, fz - z); if (d < bd) { bd = d; best = [fx, fz]; } } yaw = Math.atan2(best[0] - x, best[1] - z); }
    stoneBench(x, z, yaw);
  });
  for (const [dx, dz] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) for (const d of [20, 30]) { const px = -dz, pz = dx; farola(dx * d + px * 2.9, dz * d + pz * 2.9); farola(dx * d - px * 2.9, dz * d - pz * 2.9); }
  for (const s of [-1, 1]) for (const t of [-28, -14, 14, 28]) { farola(t, s * (LOOP + 2.5)); farola(s * (LOOP + 2.5), t); }
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) farola(sx * (LOOP + 2.6), sz * (LOOP + 2.6));
  for (let k = 0; k < 4; k++) { const a = Math.PI / 8 + k * Math.PI / 2; farola(Math.cos(a) * 15.3, Math.sin(a) * 15.3); }
  for (const [x, z] of [[3, 22], [-3, -22], [22, -3], [-22, 3], [3, LOOP + 2.4], [-LOOP - 2.4, 3]]) { cyl('metal', x, .2, z, .26, .22, .9, 12, '#2f4a3c'); cyl('metal', x, 1.1, z, .28, .28, .06, 12, '#26382f'); }
  flush(root);
}
// reja baja de hierro (~0,65 m): postes, dos planchuelas y barrotes cada 12 cm; todo va al balde 'metal' (geometría fusionada)
function lowFence(pts, closed = false, h = .65, color = '#1e3326', y0 = .17) {
  const n = closed ? pts.length : pts.length - 1;
  for (let i = 0; i < n; i++) {
    const [x0, z0] = pts[i], [x1, z1] = pts[(i + 1) % pts.length], dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz), ry = Math.atan2(dx, dz); if (L < .05) continue;
    box('metal', x0, y0, z0, .05, h + .04, .05, color);
    for (const y of [y0 + .07, y0 + h - .05]) box('metal', (x0 + x1) / 2, y, (z0 + z1) / 2, .022, .035, L, color, 0, ry);
    const nb = Math.max(1, Math.round(L / .12)); for (let k = 1; k < nb; k++) { const t = k / nb; box('metal', x0 + dx * t, y0 + .07, z0 + dz * t, .014, h - .09, .014, color); }
  }
  if (!closed) { const [x, z] = pts[pts.length - 1]; box('metal', x, y0, z, .05, h + .04, .05, color); }
}
function stoneBench(x, z, yaw) {
  push(x, .2, z, yaw); const W = '#ebe8e1';
  box('concrete', 0, .36, 0, 1.75, .11, .5, W);
  for (const sx of [-1, 1]) { const g = new THREE.CylinderGeometry(.24, .24, .5, 14, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(sx > 0 ? 0 : Math.PI); _m.makeTranslation(sx * .74, .24, 0); addGeo('concrete', g, W, _m); g.dispose(); box('concrete', sx * .74, 0, 0, .16, .3, .46, W); }
  pop();
  BENCHES.push({ x, z, yaw, occ: null, seatY: .67 });
}
function farola(x, z) {
  const y = .2, BR = '#a9844c';
  cyl('metal', x, y, z, .2, .26, .5, 12, BR); cyl('metal', x, y + .5, z, .09, .13, .45, 10, BR); cyl('metal', x, y + .95, z, .07, .085, 2.4, 10, BR);
  cyl('metal', x, y + 3.35, z, .12, .07, .22, 10, BR); cyl('metal', x, y + 3.57, z, .16, .12, .08, 10, BR);
  { const g = new THREE.SphereGeometry(.27, 16, 12); _m.makeTranslation(x, y + 3.9, z); addGeo('lamp', g, '#ffffff', _m); g.dispose(); }
  LAMPS.push(new V3(x, y + 3.9, z));
}
function streetLamp(x, z, ax, az) {
  cyl('metal', x, .15, z, .09, .14, 7.6, 8, '#5b605d');
  between('metal', new V3(x, 7.6, z), new V3(x + ax * 2.2, 8.0, z + az * 2.2), .06, .05, '#5b605d', 6);
  box('metal', x + ax * 2.4, 7.85, z + az * 2.4, .7, .14, .35, '#4b504d', 0, Math.atan2(ax, az)); box('lamp', x + ax * 2.4, 7.78, z + az * 2.4, .55, .06, .28, '#ffffff', 0, Math.atan2(ax, az));
  STREETLAMPS.push(new V3(x + ax * 2.4, 7.8, z + az * 2.4));
}
function buildMonument() {
  const x0 = OSM.memorial[0], z0 = OSM.memorial[1], y = .212;
  push(x0, 0, z0, 0);
  box('polished', 0, y, 0, 4.6, .3, 4.6, '#6f6d68'); box('polished', 0, y + .3, 0, 4.4, .3, 4.4, '#62605c'); box('polished', 0, y + .6, 0, 4.3, .3, 4.3, '#5a5955');
  box('polished', 0, y + .9, 0, 4.2, .6, 4.2, '#5d5b57'); box('polished', 0, y + 1.5, 0, 3.4, 3.4, 3.4, '#4d4c49');
  box('polished', 0, y + 4.9, 0, 3.9, .42, 3.9, '#5d5b57'); box('polished', 0, y + 5.32, 0, 3.0, .5, 3.0, '#6d6b66');
  for (const [dx, dz, r] of [[0, 1, 0], [1, 0, Math.PI / 2], [0, -1, Math.PI], [-1, 0, -Math.PI / 2]]) box('metal', dx * 1.72, y + 2.4, dz * 1.72, 1.5, 1.0, .06, '#6e5634', 0, r);
  pop();
  COLL.push({ x0: x0 - 5.8, x1: x0 + 5.8, z0: z0 - 5.8, z1: z0 + 5.8 });
}

/* ============================================================
   Parroquia Nuestra Señora de Aránzazu (en su lote real de OSM)
   ============================================================ */
const NIGHT_SPOTS = [];
function buildChurch(root) {
  const ch = OSMB.find(b => b.t.building === 'church');
  const fx = ch ? (ch.x0 + ch.x1) / 2 : -1.1, fz = ch ? ch.z1 : -62.8, wide = ch ? (ch.x1 - ch.x0) : 21;
  const C = { wall: '#d6c9b0', trim: '#e6dcc8', dark: '#1d1916', door: '#5a3a22', roof: '#6f6a64', copper: '#c3b8a4' };
  push(fx, .15, fz, 0, wide / 31, 1, .95);
  for (let i = 0; i < 3; i++) box('polished', 0, 0, (2.4 - i * .65) / 2, 31, (i + 1) * .16, 2.4 - i * .65, '#b9b2a6');
  box('stucco', 0, 0, -24, 15, 17.5, 47, C.wall);
  const a = Math.atan(5.5 / 7.8);
  for (const s of [-1, 1]) box('roof', s * 3.85, 20.05, -24, 8.9, .3, 48, C.roof, 0, 0, -s * a);
  shapeAt('stucco', triShape(15, 5.4), 0, 17.5, -47, .5, C.wall);
  for (const s of [-1, 1]) {
    box('stucco', s * 10.6, 0, -25, 6.2, 10.5, 43, C.wall); box('roof', s * 10.6, 11.15, -25, 6.8, .25, 44, C.roof, 0, 0, -s * .3);
    push(s * 13.71, 0, 0, s * Math.PI / 2); for (let k = 0; k < 6; k++) { const lz = s * (7 + k * 6.5); lancet('stucco', lz, 3.2, .12, 1.9, 4.6, .12, C.trim); lancet('glass', lz, 3.4, .14, 1.3, 4.1, .02, '#2c3a40'); } pop();
    push(s * 7.51, 0, 0, s * Math.PI / 2); for (let k = 0; k < 6; k++) { const lz = s * (7 + k * 6.5); lancet('glass', lz, 12.6, .03, 1.2, 3.2, .02, '#2c3a40'); } pop();
  }
  // fachada neogótica (Street View feb 2017): cuerpo central con hastial agudo y aguja, pórtico de cuatro columnas, dos torres cuadradas con campanario de lancetas y chapitel
  const ST = C.wall, TR = C.trim, SP = C.copper;
  const pin = (x, y, z, h = 1.6, r = .24) => { box('stucco', x, y, z, r * 1.3, h * .35, r * 1.3, TR); cyl('stucco', x, y + h * .35, z, .02, r, h * .65, 4, TR); };
  box('stucco', 0, 0, -.8, 16, 18, 1.6, ST); shapeAt('stucco', triShape(16.6, 8.5), 0, 18, 0, 1.6, ST);
  const ga = Math.atan(8.5 / 8.3), gl = Math.hypot(8.3, 8.5);
  for (const s of [-1, 1]) { box('stucco', s * 4.15, 21.95, -.75, gl + .5, .45, 1.9, TR, 0, 0, -s * ga); for (let k = 1; k < 8; k++) { const t = k / 8; pin(s * (8.3 - t * 8.3), 18 + t * 8.5 + .1, .1, .7, .14); } pin(s * 8.1, 17.6, .1, 2.6, .32); }
  box('stucco', 0, 25.6, -1.4, 2.4, 3.6, 2.4, ST); for (let f = 0; f < 4; f++) { const fr = f * Math.PI / 2; push(Math.sin(fr) * 1.22, 0, -1.4 + Math.cos(fr) * 1.22, fr); lancet('dark', 0, 26.1, .02, .8, 2.4, .02, '#141210'); pop(); }
  cyl('stucco', 0, 29.2, -1.4, .04, 1.45, 7.5, 8, SP); for (const [px, pz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) pin(px * 1.15, 29.2, -1.4 + pz * 1.15, 1.8, .2);
  box('metal', 0, 36.6, -1.4, .12, 1.6, .12, '#2b2622'); box('metal', 0, 37.6, -1.4, .9, .12, .12, '#2b2622');
  box('stucco', 0, 8.8, .1, 16.4, .35, .5, TR); box('stucco', 0, 17.75, .15, 17.4, .45, .7, TR);
  for (const s of [-1, 1]) box('stucco', s * 7.75, .48, .1, .6, 17.3, .3, TR);
  // rosetón dentro de un arco ojival
  lancet('stucco', 0, 9.4, .14, 7.0, 8.4, .14, TR); lancet('dark', 0, 9.6, .15, 6.3, 7.9, .01, '#2a2622');
  { const g = new THREE.TorusGeometry(2.55, .26, 8, 40); _m.makeTranslation(0, 13.0, .3); addGeo('stucco', g, TR, _m); g.dispose(); }
  { const g = new THREE.CircleGeometry(2.4, 40); _m.makeTranslation(0, 13.0, .17); addGeo('rose', g, '#ffffff', _m, true); g.dispose(); }
  for (let k = 0; k < 12; k++) { const an = k / 12 * Math.PI * 2; box('stucco', Math.cos(an) * 1.6, 13.0 + Math.sin(an) * 1.6 - .05, .24, .1, 1.5, .08, TR, 0, 0, an + Math.PI / 2); }
  for (const s of [-1, 1]) { lancet('glass', s * 1.3, 10.0, .2, .9, 1.7, .02, '#2c3a40'); lancet('stucco', s * 5.0, 10.4, .12, 1.4, 3.6, .12, TR); lancet('glass', s * 5.0, 10.55, .14, .9, 3.2, .02, '#2c3a40'); }
  // puerta principal ojival
  lancet('stucco', 0, .48, .3, 4.6, 7.6, .3, TR); lancet('dark', 0, .48, .31, 3.6, 6.9, .02, C.dark); lancet('wood', 0, .48, .33, 2.9, 6.1, .02, C.door); box('wood', 0, .48, .345, .05, 5.2, .02, '#3e2716');
  // pórtico gris de cuatro columnas con balaustrada
  { const PG = '#b9b3a6';
    for (const x of [-5.6, -1.9, 1.9, 5.6]) { box('stucco', x, .48, 3.0, 1.0, .5, 1.0, PG); cyl('stucco', x, .98, 3.0, .38, .42, 5.2, 14, PG); box('stucco', x, 6.18, 3.0, .95, .35, .95, PG); }
    box('stucco', 0, 6.5, 1.65, 12.6, 1.0, 3.3, PG); box('stucco', 0, 7.5, 1.65, 12.9, .2, 3.5, '#c9c3b6');
    for (let x = -6.1; x <= 6.15; x += .38) box('stucco', x, 7.7, 3.2, .14, .6, .14, '#c9c3b6'); box('stucco', 0, 8.3, 3.2, 12.6, .14, .3, '#c9c3b6');
    box('polished', 0, .48, 1.75, 13, .02, 3.5, '#a9a397'); }
  // torres
  for (const s of [-1, 1]) {
    const tx = s * 11.6;
    box('stucco', tx, 0, -3.1, 7.2, 29.5, 7.2, ST);
    for (const cx of [-3.35, 3.35]) { box('stucco', tx + cx, .48, .55, .7, 14, .45, TR); box('stucco', tx + cx, 14.48, .45, .55, 14.5, .3, TR); }
    for (const y of [9.2, 18.2, 20.6]) box('stucco', tx, y, -3.1, 7.7, .4, 7.7, TR);
    lancet('stucco', tx, .48, .72, 3.2, 6.2, .22, TR); lancet('dark', tx, .48, .73, 2.5, 5.5, .02, C.dark); lancet('wood', tx, .48, .75, 2.1, 5.0, .02, C.door);
    lancet('stucco', tx, 11.0, .6, 1.8, 4.6, .1, TR); lancet('glass', tx, 11.2, .62, 1.2, 4.1, .02, '#2c3a40');
    for (let f = 0; f < 4; f++) { const fr = f * Math.PI / 2; push(tx + Math.sin(fr) * 3.62, 0, -3.1 + Math.cos(fr) * 3.62, fr); for (const o of [-1.3, 1.3]) { lancet('stucco', o, 21.4, .06, 1.9, 6.6, .08, TR); lancet('dark', o, 21.6, .07, 1.4, 6.1, .02, '#141210'); for (let k = 0; k < 6; k++) box('stucco', o, 22.2 + k * .8, .08, 1.35, .07, .1, '#a39c8e'); } cyl('stucco', 0, 21.6, .05, .14, .14, 5.0, 8, TR); pop(); }
    box('stucco', tx, 29.5, -3.1, 8.1, .55, 8.1, TR);
    for (let k = 0; k < 9; k++) for (const [ox, oz, w, d] of [[-3.6 + k * .9, 3.7, .35, .3], [-3.6 + k * .9, -3.7, .35, .3], [3.7, -3.6 + k * .9, .3, .35], [-3.7, -3.6 + k * .9, .3, .35]]) box('stucco', tx + ox, 30.05, -3.1 + oz, w, .55, d, TR);
    for (const [px, pz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) pin(tx + px * 3.55, 30.05, -3.1 + pz * 3.55, 3.4, .42);
    { const g = new THREE.CylinderGeometry(.04, 4.0, 9, 4).rotateY(Math.PI / 4); _m.makeTranslation(tx, 30.05 + 4.5, -3.1); addGeo('stucco', g, SP, _m); g.dispose(); } // techo piramidal corto (Street View)
    box('metal', tx, 39.0, -3.1, .14, 1.8, .14, '#2b2622'); box('metal', tx, 40.1, -3.1, 1.0, .14, .14, '#2b2622');
  }
  worldRect(-15.5, -48, 15.5, 2.4);
  for (const [lx, ly] of [[-11.6, 22], [0, 15], [11.6, 22]]) NIGHT_SPOTS.push({ from: loc2w(lx, 6.5).setY(.3), to: new V3(lx, ly, 0).applyMatrix4(curM()), power: lx ? 2.2 : 1.6, angle: .36, pen: 1 });
  pop();
  flush(root);
}

/* ============================================================
   Municipalidad (Madero 1218, 2 plantas según OSM)
   ============================================================ */
let FLAG_POS = null;
function buildMuni(root) {
  const mu = OSMB.find(b => b.t.amenity === 'townhall');
  const fx = mu ? mu.x0 : 58, cz = mu ? (mu.z0 + mu.z1) / 2 : -26.6, wide = mu ? (mu.z1 - mu.z0) : 27, deep = mu ? (mu.x1 - mu.x0) : 19;
  const C = { wall: '#e8dfcd', trim: '#f2ebde', base: '#b9ad97', win: '#26313a' };
  push(fx, .15, cz, -Math.PI / 2, wide / 44.4, 1, deep / 28);
  box('stucco', 0, 0, -14, 44, 13.6, 28, C.wall); box('stucco', 0, 0, .15, 44.4, 1.1, .5, C.base);
  box('stucco', 0, 6.7, .12, 44.4, .35, .45, C.trim); box('stucco', 0, 13.3, .25, 45.2, .6, 1.0, C.trim); box('stucco', 0, 13.9, -.1, 44.6, .3, .45, C.wall);
  for (let x = -22; x <= 22; x += .5) box('stucco', x, 14.2, .12, .16, .62, .16, C.trim);
  box('stucco', 0, 14.82, .12, 44.6, .16, .5, C.trim); for (let x = -21.6; x <= 21.6; x += 5.4) box('stucco', x, 13.9, .12, .5, 1.1, .5, C.trim);
  box('stucco', 0, 0, 1.0, 13, 15.2, 2.0, '#efe6d6'); box('stucco', 0, 15.0, 1.1, 13.6, .45, 2.4, C.trim); shapeAt('stucco', triShape(13.8, 2.8), 0, 15.45, 2.2, 2.4, C.trim);
  { const g = new THREE.CylinderGeometry(.75, .75, .14, 24).rotateX(Math.PI / 2); _m.makeTranslation(0, 16.5, 2.25); addGeo('metal', g, '#8c6a3c', _m); g.dispose(); }
  for (const x of [-4.3, -1.45, 1.45, 4.3]) { box('stucco', x, 1.1, 2.75, 1.1, .4, 1.1, C.trim); cyl('stucco', x, 1.5, 2.75, .34, .4, 4.9, 16, C.trim); box('stucco', x, 6.4, 2.75, 1.05, .3, 1.05, C.trim); }
  box('stucco', 0, 6.7, 2.6, 11.2, .75, 1.6, C.trim); box('stucco', 0, 7.45, 2.6, 11.2, .18, 1.7, C.trim);
  for (let x = -5.3; x <= 5.3; x += .42) box('stucco', x, 7.63, 3.3, .13, .7, .13, C.trim); box('stucco', 0, 8.33, 3.3, 11.2, .12, .26, C.trim);
  box('polished', 0, 0, 3.6, 12, .37, 2.2, '#b9b2a6'); box('polished', 0, .37, 3.3, 11.4, .37, 1.6, '#b9b2a6'); box('polished', 0, .74, 3.1, 11, .37, 1.2, '#b9b2a6');
  arch('dark', 0, 1.1, 2.01, 3.4, 4.9, .02, '#1a1714'); arch('wood', 0, 1.1, 2.03, 2.8, 4.5, .02, '#4a2f1d');
  for (const x of [-3.2, 3.2]) { box('stucco', x, 1.9, 2.02, 1.7, 3.6, .1, C.trim); box('glass', x, 2.1, 2.08, 1.2, 3.2, .04, C.win); }
  for (const x of [-3.2, 0, 3.2]) { box('stucco', x, 8.4, 2.02, 1.7, 3.6, .1, C.trim); box('glassLit', x, 8.6, 2.08, 1.2, 3.2, .04, C.win); box('stucco', x, 12.15, 2.05, 2.1, .25, .4, C.trim); }
  for (const x of [-19.5, -15.5, -11.5, 11.5, 15.5, 19.5]) {
    box('stucco', x, 1.6, .05, 2.0, 3.9, .2, C.trim); box('glass', x, 1.8, .16, 1.45, 3.4, .05, C.win); box('stucco', x, 5.55, .1, 2.5, .28, .5, C.trim); shapeAt('stucco', triShape(2.6, .5), x, 5.83, .35, .5, C.trim);
    box('stucco', x, 8.0, .05, 1.9, 3.7, .2, C.trim); box('glassLit', x, 8.2, .16, 1.35, 3.2, .05, C.win); box('stucco', x, 11.9, .12, 2.3, .26, .45, C.trim);
    box('stucco', x, 7.75, .55, 2.4, .14, 1.0, C.trim); box('metal', x, 8.6, 1.02, 2.3, .06, .05, '#23282a'); for (let b = -1.1; b <= 1.1; b += .22) box('metal', x + b, 7.89, 1.02, .035, .72, .035, '#23282a');
  }
  for (const x of [-21.6, -7.5, 7.5, 21.6]) box('stucco', x, 1.1, .2, .9, 12.2, .3, C.trim);
  FLAG_POS = new V3(0, 18.0, -4).applyMatrix4(curM()); cyl('metal', 0, 15.2, -4, .05, .07, 7.5, 8, '#d7d7d2');
  worldRect(-22.5, -28, 22.5, 4.8);
  NIGHT_SPOTS.push({ from: loc2w(0, 9).setY(.3), to: new V3(0, 8, 0).applyMatrix4(curM()), power: 2.2, angle: .55 });
  pop();
  flush(root);
}

/* ============================================================
   Edificios: plantas de OSM + fachadas con locales, carteles e interiores
   ============================================================ */
const WALLS = ['#e8dcc4', '#dccaa2', '#d9ab92', '#cbc7bd', '#ebe9e2', '#e3d39f', '#c58463', '#b9c2a8', '#b8c4ca', '#d7c2b0', '#efe5cf', '#a9a39a', '#e2c9b0', '#c9b8a0'];
const TRIMS = ['#f0e9dc', '#e2d6c1', '#d8ccb8', '#ece4d4'];
const FACADES = [];
function facadeDetail(lx, w, H, o) {
  const fh = 3.1, gh = 4.2, cx = lx + w / 2, floors = o.floors;
  const fac = { M: curM().clone(), x0: lx, x1: lx + w, shop: !!o.shop, near: !!o.near }; fac.inv = fac.M.clone().invert(); FACADES.push(fac);
  if (o.shop) {
    const sw = w - .9;
    box('metal', cx, 0, .04, sw + .2, 3.3, .1, '#2a2e2d');
    addWindow(cx, .15 + 1.45, .1, sw - .25, 2.9, o.bank ? 2 : 0, rnd() * 999);
    box('metal', cx, .14, .12, .06, 2.9, .04, '#2a2e2d');
    box('paint', cx, 3.32, .06, sw + .2, .72, .14, o.fascia || pick(['#3b3f40', '#5a4a3a', '#2e4048', '#6b5a48', '#40403a']));
    if (!o.lite && rnd() < .35) box('cloth', cx, 3.0, .62, sw, .05, 1.2, pick(['#8a2d28', '#25506e', '#2f5d3a', '#a1702c', '#5d3d5c', '#3c3c3c']), -.34);
    if (rnd() < .12) box('metal', cx, 1.6, .14, sw - .3, 1.4, .04, '#8f9390');
  } else {
    box('wood', lx + 1.3, 0, .05, 1.2, 2.6, .08, '#5a3d28'); box('stucco', lx + 1.3, 2.6, .06, 1.6, .25, .15, o.trim);
    const n = Math.max(1, Math.floor((w - 2.6) / 2.6)); for (let k = 0; k < n; k++) windowAt(lx + 2.6 + (k + .5) * (w - 2.6) / n, 1.1, 1.2, 2.0, o.style, o.trim, o.lite);
  }
  box('stucco', cx, gh - .2, .1, w, .22, .3, o.trim);
  const nW = Math.max(1, Math.floor((w - .8) / 2.8));
  for (let f = 1; f < floors; f++) {
    const y = gh + (f - 1) * fh;
    if (o.style === 'modern') {
      box('concrete', cx, y - .05, .65, w - .3, .18, 1.3, '#d9d6cf'); if (!o.lite) box('railGlass', cx, y + .13, 1.27, w - .4, 1.0, .03, '#ffffff');
      addWindow(cx, y + 1.4, .04, w - 1.0, 2.4, 1, rnd() * 999);
      for (let k = 0; k <= nW; k++) box('metal', lx + .5 + k * (w - 1) / nW, y + .2, .07, .07, 2.4, .05, '#3b4142');
    } else {
      for (let k = 0; k < nW; k++) windowAt(lx + (k + .5) * w / nW, y + .75, o.style === 'old' ? 1.15 : 1.45, o.style === 'old' ? 2.15 : 1.6, o.style, o.trim, o.lite);
      if (!o.lite && (o.style === 'old' || rnd() < .3) && f === 1) for (let k = 0; k < nW; k++) { const x = lx + (k + .5) * w / nW; box('stucco', x, y + .45, .35, 1.9, .12, .75, o.trim); box('metal', x, y + 1.35, .7, 1.9, .05, .04, '#262b2b'); for (let b = -.85; b <= .86; b += .17) box('metal', x + b, y + .57, .7, .03, .8, .03, '#262b2b'); }
      if (f < floors - 1) box('stucco', cx, y + fh - .15, .06, w, .14, .2, o.trim);
    }
  }
  box('stucco', cx, H - .65, .15, w + .06, .32, .5, o.trim);
}
function windowAt(x, y, ww, wh, style, trim, lite) {
  box('stucco', x, y - .12, .02, ww + .34, wh + .3, .08, trim);
  addWindow(x, y + wh / 2, .07, ww, wh, 1, rnd() * 999);
  box('stucco', x, y - .2, .14, ww + .5, .1, .3, trim);
  if (lite) return;
  if (style === 'old') {
    box('stucco', x, y + wh + .02, .12, ww + .6, .22, .24, trim);
    if (rnd() < .55) { const pc = pick(['#3f5b45', '#5a3f2a', '#6b6f68', '#40556a']); const op = rnd() < .5 ? 1 : .35; for (const s of [-1, 1]) box('paint', x + s * (ww / 2 + .26 * op), y, .1, .5 * op, wh, .05, pc); }
  }
}
function building(lx, w, depth, o) {
  const fh = 3.1, gh = 4.2, H = gh + (o.floors - 1) * fh + .6, cx = lx + w / 2, wk = o.brick ? 'brick' : 'stucco';
  box(wk, cx, 0, -depth / 2, w - .04, H, depth, o.brick ? '#ffffff' : o.color);
  facadeDetail(lx, w, H, o);
  box(wk, cx, H - .35, -.12, w, .6, .26, o.brick ? '#ffffff' : o.color);
  box('roofFlat', cx, H - .38, -depth / 2, w - .3, .06, depth - .5, '#8f8b84');
  if (!o.lite && rnd() < .55) { const tx = lx + R(1.2, w - 1.2), tz = -R(3, Math.max(3.2, depth - 3)); box('concrete', tx, H - .3, tz, 1.5, 1.25, 1.5, '#cfcac0'); }
  worldRect(lx, -depth, lx + w, .2);
}
function randomOpts(o = {}) {
  const r = rnd(); let style = 'mid', floors = RI(2, 4), shop = rnd() < (o.shops ?? .7), brick = false;
  if (r < .3) { style = 'old'; floors = RI(1, 2) + 1; } else if (r < .48) { style = 'modern'; floors = RI(6, 10); shop = rnd() < .5; } else if (r < .6) { brick = true; floors = RI(3, 5); }
  if (o.low && floors > 5) floors = RI(3, 5);
  return { floors, style, shop, brick, color: pick(WALLS), trim: pick(TRIMS), lite: !!o.lite, near: !!o.near };
}
// rellena un frente (en el marco actual: frente en z=0, hacia +z) dejando libre lo que ya está ocupado
function fillFront(len, opt) {
  const occ = x => { const a = loc2w(x, -3), b = loc2w(x, -.6); return occupied(a.x, a.z) || occupied(b.x, b.z); };
  let x = 0;
  while (x < len - 3) {
    if (occ(x + .5)) { x += 1; continue; }
    let free = 0; while (x + free < len && !occ(x + free + .5) && free < 16) free += 1;
    if (free < 3.5) { x += free + 1; continue; }
    let w = Math.min(free, R(7, 13)); if (free - w < 3.5) w = free;
    let dmax = 0; for (let d = 1; d <= 22; d++) { const p = loc2w(x + w / 2, -d); if (occupied(p.x, p.z)) break; dmax = d; }
    const depth = Math.min(R(12, 19), dmax - .3); if (depth < 5) { x += w; continue; }
    const o = randomOpts(opt); if (opt.lite) o.lite = true;
    building(x, w, depth, o); x += w;
  }
}
function edgeFrame(e) { const th = Math.atan2(e.nx, e.nz), lx = Math.cos(th), lz = -Math.sin(th); const dot = (e.c[0] - e.a[0]) * lx + (e.c[1] - e.a[1]) * lz; const st = dot >= 0 ? e.a : e.c; push(st[0], .15, st[1], th); }
function streetEdges(b) {
  const p = b.p, out = [];
  for (let i = 0; i < p.length; i++) {
    const a = p[i], c = p[(i + 1) % p.length], ex = c[0] - a[0], ez = c[1] - a[1], L = Math.hypot(ex, ez); if (L < 3) continue;
    let nx = ez / L, nz = -ex / L; const mx = (a[0] + c[0]) / 2, mz = (a[1] + c[1]) / 2;
    if (inPoly(mx + nx * .4, mz + nz * .4, p)) { nx = -nx; nz = -nz; }
    let hit = 0; for (let s = 1; s <= 14; s++) { const qx = mx + nx * s, qz = mz + nz * s; if (roadDist(qx, qz) < 4.2) { hit = s; break; } if (occupied(qx, qz, b)) break; }
    if (hit) out.push({ a, c, nx, nz, L, d: hit });
  }
  return out;
}
/* 3 de Febrero (vereda frente a la plaza), copiada de Street View (ago 2024), de Madero hacia Sarmiento */
function build3deFebrero() {
  push(BLD, .15, PITCH - BLD, Math.PI); // x local = 40,76 - x mundo
  const tw = (x, y, w, h, kind = 1) => { box('stucco', x, y - .12, .02, w + .3, h + .26, .1, '#f2efe8'); addWindow(x, y + h / 2, .08, w, h, kind, rnd() * 999); };
  const reg = (x0, x1) => { const f = { M: curM().clone(), x0, x1, shop: true, near: true }; f.inv = f.M.clone().invert(); FACADES.push(f); };
  reg(5.5, 14.8); reg(44.8, 57.4); reg(38.6, 44.8); reg(57.4, 67);
  const iron = (x, y, w) => { box('stucco', x, y, .3, w + .4, .14, .7, '#e9e6de'); box('metal', x, y + 1.0, .62, w + .3, .05, .05, '#1c1f1f'); for (let b = -w / 2; b <= w / 2 + .01; b += .14) box('metal', x + b, y + .14, .62, .025, .86, .025, '#1c1f1f'); };
  // Banco Nación (999): neoclásico blanco, 2 plantas, gran ventanal en arco y balcones de hierro
  { const x0 = 0, w = 14.8, H = 12.2, cx = x0 + w / 2, W = '#ecebe5';
    box('stucco', cx, 0, -9, w, H, 18, W); box('stucco', cx, 0, .1, w, 1.0, .3, '#d9d7cf');
    for (let y = 1.4; y < 5.6; y += .55) box('stucco', cx, y, .06, w, .05, .14, '#d6d4cc');
    box('stucco', cx, 5.7, .15, w + .3, .4, .5, '#f4f3ee'); box('stucco', cx, 10.6, .2, w + .5, .55, .8, '#f4f3ee'); box('stucco', cx, 11.15, .05, w + .2, 1.0, .3, W);
    for (let k = 0; k < 18; k++) box('stucco', x0 + .4 + k * .82, 10.35, .3, .22, .3, .3, '#f4f3ee');
    arch('stucco', x0 + 4.2, .9, .3, 4.2, 5.4, .3, '#f4f3ee'); addWindow(x0 + 4.2, .9 + 2.35, .32, 3.2, 4.5, 2, 11); // ventanal en arco
    for (const xx of [x0 + 9.2, x0 + 12.4]) { tw(xx, 1.1, 1.3, 3.2, 2); box('wood', xx, 1.1, .2, 1.1, 2.9, .05, '#2a2522'); }
    for (const xx of [x0 + 2.2, x0 + 6.2, x0 + 9.2, x0 + 12.4]) { tw(xx, 6.6, 1.25, 2.9, 2); iron(xx, 6.45, 1.6); box('stucco', xx, 9.65, .2, 1.9, .3, .4, '#f4f3ee'); }
    { const g = new THREE.TorusGeometry(.55, .1, 6, 20); _m.makeTranslation(x0 + 4.2, 7.9, .25); addGeo('stucco', g, '#f4f3ee', _m); g.dispose(); }
    cyl('metal', x0 + 1.2, 4.2, .9, .025, .025, 1.8, 6, '#cfcfca'); // asta de bandera
    worldRect(x0, -18, x0 + w, .2); }
  // casona blanca italianizante
  { const x0 = 14.8, w = 7.6, H = 9.6, cx = x0 + w / 2;
    box('stucco', cx, 0, -8, w, H, 16, '#e6e3da'); box('stucco', cx, H - .8, .15, w + .2, .5, .6, '#f0eee7'); box('stucco', cx, 4.6, .1, w, .3, .35, '#f0eee7');
    tw(x0 + 1.8, 1.0, 1.2, 2.8); box('wood', x0 + 5.2, 0, .1, 1.3, 3.4, .06, '#2a2724');
    for (const xx of [x0 + 1.8, x0 + 5.2]) { tw(xx, 5.3, 1.2, 2.7); iron(xx, 5.15, 1.4); }
    worldRect(x0, -16, x0 + w, .2); }
  // 981: base de paneles verde oliva, planta baja retirada sobre columnas y torre con balcones
  { const x0 = 22.4, w = 16.2, cx = x0 + w / 2, OL = '#a9a47e';
    box('stucco', cx, 0, -12, w, 3.4, 20, '#d9d2c2'); // planta baja retirada (fondo)
    addWindow(x0 + 4.5, 1.6, -2.95, 3, 2.6, 2, 21);
    for (const xx of [x0 + 2.6, x0 + 6.4, x0 + 10.2, x0 + 13.8]) box('polished', xx, 0, -.6, .8, 3.4, .8, '#e6dccb');
    box('concrete', cx, 0, -1.2, 3.2, .45, 1.4, '#cfc6b4'); box('concrete', cx + 3.4, 0, -1.2, 2.4, .45, 1.4, '#cfc6b4');
    box('stucco', cx, 3.4, -9, w, 4.3, 18, OL);
    for (let k = 0; k <= 10; k++) box('stucco', x0 + k * w / 10, 3.4, .02, .06, 4.3, .05, '#8f8b6a');
    for (const [xx, ww] of [[x0 + 3.2, 3.6], [x0 + 8.2, 3.6], [x0 + 13.2, 3.2]]) addWindow(xx, 5.5, .06, ww, 1.6, 1, xx);
    for (let f = 0; f < 6; f++) { const y = 7.7 + f * 2.9; box('stucco', cx, y, -12, w - 1.2, 2.9, 14, '#ece6d6'); box('concrete', cx, y - .05, -4.2, w - .6, .18, 1.6, '#e3ddd0'); box('metal', cx, y + .95, -3.5, w - .8, .05, .05, '#2b2d2c'); for (let b = 0; b < 30; b++) box('metal', x0 + .6 + b * (w - 1.2) / 29, y + .13, -3.5, .025, .82, .025, '#2b2d2c'); addWindow(cx, y + 1.3, -4.98, w - 3, 2.2, 1, 40 + f); }
    worldRect(x0, -20, x0 + w, .2); }
  // angosto de ladrillo y blanco, 3 plantas
  { const x0 = 38.6, w = 6.2, cx = x0 + w / 2;
    box('brick', cx, 0, -8, w, 10.6, 16, '#ffffff'); box('stucco', cx, 0, .05, w, 3.6, .2, '#ece9e1');
    addWindow(cx, 1.6, .17, w - 1.6, 2.6, 0, 52); box('paint', cx, 3.0, .2, w - .6, .5, .12, '#d9d4c8');
    for (const y of [4.4, 7.4]) { tw(cx, y, 2.4, 2.0); box('stucco', cx, y + 2.3, .1, w, .25, .3, '#f0ede6'); }
    worldRect(x0, -16, x0 + w, .2); }
  // 4 plantas revestido en piedra gris, restaurante con mesas (Lo de Carlitos) y acceso de ambulancias
  { const x0 = 44.8, w = 12.6, cx = x0 + w / 2, GR = '#bdbab2';
    box('stucco', cx, 0, -9, w, 15.6, 18, GR);
    box('wood', x0 + 4.5, 0, .05, 8.6, 3.6, .14, '#8a5a32'); addWindow(x0 + 4.5, 1.7, .2, 7.6, 2.7, 0, 61);
    box('dark', x0 + 10.4, 0, .06, 1.9, 2.9, .05, '#141414'); box('paint', x0 + 9.1, .4, .45, .32, 2.2, .1, '#f4f4f4');
    box('paint', cx, 3.4, .2, w, .6, .3, '#4a4038');
    for (let f = 0; f < 3; f++) { const y = 4.4 + f * 3.4; for (const xx of [x0 + 2.4, x0 + 6.3, x0 + 10.2]) { tw(xx, y, 1.6, 1.9); box('metal', xx + .6, y - .2, .35, .7, .5, .45, '#e4e4e0'); } box('stucco', cx, y - .35, .5, w - .6, .14, 1.0, '#d2cfc8'); box('metal', cx, y + .65, .98, w - .6, .05, .05, '#2a2c2c'); }
    box('stucco', cx, 15.2, .2, w + .2, .4, .5, '#d9d6cf');
    for (let k = 0; k < 4; k++) { const tx = x0 + 1.5 + k * 2.3; cyl('wood', tx, .15, 2.2, .05, .05, .72, 6, '#6b4a30'); box('wood', tx, .87, 2.2, .75, .05, .75, '#7a5534'); for (const s of [-1, 1]) box('wood', tx + s * .55, .15, 2.2, .4, .45, .4, '#6b4a30'); }
    worldRect(x0, -18, x0 + w, .2); }
  // ladrillo con aberturas blancas, 3 plantas
  { const x0 = 57.4, w = 9.6, cx = x0 + w / 2;
    box('brick', cx, 0, -8, w, 11.2, 16, '#ffffff'); addWindow(cx, 1.7, .08, w - 2, 2.8, 0, 71); box('paint', cx, 3.4, .1, w, .5, .2, '#efece4');
    for (const y of [4.6, 7.8]) for (const xx of [x0 + 2.4, x0 + 7.2]) tw(xx, y, 1.8, 2.1);
    worldRect(x0, -16, x0 + w, .2); }
  // esquina con Sarmiento: casona blanca de piedra almohadillada, 3 plantas, persianas grises (Juzgado de Paz)
  { const x0 = 67, w = 14.52, cx = x0 + w / 2, W = '#ecebe6', T = '#f6f5f1';
    box('stucco', cx, 0, -10, w, 12.4, 20, W); box('stucco', cx, 0, .06, w, .7, .16, '#c9c7bf');
    for (let y = .9; y < 11.6; y += .45) box('stucco', cx, y, .06, w, .05, .14, '#d9d8d2');
    box('stucco', cx, 4.1, .14, w + .1, .3, .4, T); box('stucco', cx, 8.0, .14, w + .1, .25, .35, T); box('stucco', cx, 11.8, .2, w + .3, .6, .7, T);
    for (let k = 0; k < 4; k++) { const xx = x0 + 1.9 + k * 3.6; fwin(xx, 1.0, 1.4, 2.4, 1, T); box('paint', xx, 2.3, .14, 1.4, 1.2, .03, '#a9aaa6'); for (const y of [4.8, 8.7]) { fwin(xx, y, 1.5, 2.4, 1, T); box('paint', xx, y + 1.2, .14, 1.5, 1.2, .03, '#a9aaa6'); } }
    for (let k = 0; k < 4; k++) box('stucco', x0 + 1.6 + k * 3.6, 0, 1.0, 1.2, .5, .6, '#8d8f8a');
    regF(x0, x0 + w, false); worldRect(x0, -20, x0 + w, .2); }
  pop(); flush(SCENEROOT);
}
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
    shopF(x0 + .3, 4.6, '#d8d8d2'); shopF(x0 + 5.2, 6.0, '#3fae49'); shopF(x0 + 11.6, 4.1, '#a92f33');
    xsign('CTEP', '#d8d8d2', '#23307a', x0 + 2.6, 3.37, 2.6, .62, .15);
    box('paint', x0 + 3, 4.6, .1, 3.4, 2.8, .05, '#7d6f66'); // mural
    for (const xx of [x0 + 7.4, x0 + 11.6]) fwin(xx, 4.7, 1.6, 1.6, 1, '#efe9e0');
    box('stucco', cx, 7.6, .12, w + .1, .3, .4, '#b23338');
    umbrella(x0 + 7, 2.8, '#e2782b'); umbrella(x0 + 10.2, 2.8, '#e2782b');
    regF(x0, x0 + w); worldRect(x0, -18, x0 + w, .2); }
  // casa blanca con guardas rojas y portón en arco
  { const x0 = 28.8, w = 8, cx = x0 + w / 2;
    box('stucco', cx, 0, -8, w, 6.6, 16, '#ece9e3'); box('paint', cx, 0, .05, w, .6, .12, '#b53236');
    arch('paint', x0 + 5.4, 0, .14, 2.7, 3.6, .14, '#b53236'); arch('dark', x0 + 5.4, 0, .16, 2.0, 3.25, .02, '#1b1a19');
    fwin(x0 + 2, 1.1, 1.3, 1.9, 1, '#b53236'); box('roof', cx, 5.1, .4, w + .2, .16, 1.0, '#a5492f', -.38);
    for (let b = 0; b < 30; b++) box('metal', x0 + .2 + b * .26, 0, .9, .03, 1.5, .03, '#1d1f1f');
    regF(x0, x0 + w, false); worldRect(x0, -16, x0 + w, .2); }
  // Holy Beer: rojo, planta alta blanca y balaustrada
  { const x0 = 36.8, w = 7, cx = x0 + w / 2, T = '#ece6da';
    box('stucco', cx, 0, -8, w, 7.2, 16, '#d4353c'); shopF(x0 + .3, w - .6, '#2a1f14');
    box('stucco', cx, 3.8, .08, w, 3.4, .12, T); fwin(x0 + 1.8, 4.3, 1.3, 2, 1, T); fwin(x0 + 5.2, 4.3, 1.3, 2, 1, T);
    box('paint', cx, 3.75, .3, w - .4, .45, .05, '#7d3f8c'); balus(x0, x0 + w, 7.2, T);
    regF(x0, x0 + w); worldRect(x0, -16, x0 + w, .2); }
  // gris claro de dos plantas con portón de garaje (Hormiga Negra)
  { const x0 = 43.8, w = 11, cx = x0 + w / 2;
    box('stucco', cx, 0, -8, w, 7.2, 16, '#dcd8cf'); box('stucco', cx, 0, .05, w, .9, .12, '#8f6a55');
    box('wood', x0 + 2, 0, .1, 2.8, 2.8, .06, '#6b4a2e'); shopF(x0 + 4.4, 6.2, '#121212');
    for (const xx of [x0 + 2, x0 + 5.6, x0 + 9]) { fwin(xx, 4.2, 1.4, 1.9, 1); box('paint', xx, 5.2, .14, 1.4, .9, .03, '#cfccc4'); }
    box('stucco', cx, 6.9, .12, w + .1, .3, .4, '#e6e3dc');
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
  box('stucco', cx, 4.6, .12, w + .1, .3, .4, T); box('stucco', cx, 9.1, .18, w + .2, .55, .6, T);
  const n = Math.max(2, Math.round(w / 3.8));
  for (let k = 0; k < n; k++) { const xx = x0 + (k + .5) * w / n; fwin(xx, 1.2, 1.5, 2.8, 1, T); box('paint', xx, 2.7, .12, 1.5, 1.3, .03, '#dedcd5'); fwin(xx, 5.4, 1.6, 2.9, 2, T); box('stucco', xx, 8.5, .14, 2.2, .22, .3, T); }
}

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
/* Esquinas de enfrente (cruzando las calles), con ochava. sx/sz: cuadrante de la esquina */
function stripes(x0, w, y, c1, c2, n) { for (let k = 0; k < n; k++) box('cloth', x0 + (k + .5) * w / n, y, .62, w / n, .05, 1.2, k % 2 ? c2 : c1, -.34); }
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
    shopF(.2, L - .4, '#7a1f1f'); if (L > 3) stripes(.2, L - .4, 2.45, '#b3262b', '#f3efe6', Math.max(3, Math.round(L / .6)));
    for (let x = 1.4; x < L - .8; x += 2.6) fwin(x, 4.5, 1.3, 2.0, 1, '#f3ece0');
    box('stucco', L / 2, 7.6, .15, L + .1, .45, .5, '#f3ece0');
    if (side === 'a') for (let x = 2; x < L - 1; x += 3) { cyl('wood', x, 0, 2.3, .05, .05, .72, 6, '#5b3a26'); box('wood', x, .72, 2.3, .7, .04, .7, '#6b4a30'); for (const s of [-1, 1]) box('metal', x + s * .55, 0, 2.3, .4, .45, .4, '#2d2d2b'); }
  } });
  // Constitución y Madero: Blossom, gris con pilastras blancas, toldos a rayas blanco y negro y la "B" redonda sobre la ochava
  cornerBuilding(1, -1, { H: 8.6, color: '#cfc8bb', face(L, side) {
    shopF(.3, L - .6, '#1b1b1b'); if (L > 3) stripes(.3, L - .6, 2.45, '#f2f2ee', '#1c1c1c', Math.max(3, Math.round(L / .5)));
    for (let x = 0; x <= L + .01; x += Math.max(L / Math.max(1, Math.round(L / 3.4)), 1)) box('stucco', x, 0, .08, .45, 8.4, .2, '#f1efe9');
    for (let x = 1.7; x < L - .8; x += 3.4) fwin(x, 4.6, 1.3, 2.1, 1, '#f1efe9');
    box('stucco', L / 2, 8.1, .15, L + .1, .5, .5, '#f1efe9');
    if (side === 'c') { const g = new THREE.CylinderGeometry(1.05, 1.05, .16, 32).rotateX(Math.PI / 2); _m.makeTranslation(L / 2, 9.4, .2); addGeo('paint', g, '#f4f4f2', _m); g.dispose(); xsign('B', '#f4f4f2', '#1a1a1a', L / 2, 9.4, .9, .9, .29); }
  } });
  // Madero y 3 de Febrero: edificio de oficinas de 7 plantas con bandas vidriadas y locales con toldo verde
  cornerBuilding(1, 1, { H: 22.2, color: '#d8d4cc', face(L, side) {
    shopF(.2, L - .4, '#2f4a3a', side === 'c' ? null : '#2f6b45');
    for (let f = 0; f < 6; f++) { const y = 4.2 + f * 3; addWindow(L / 2, y + 1.3, .06, L - .8, 1.9, 2, 500 + f * 7 + L); box('concrete', L / 2, y - .05, .12, L, .3, .3, '#c9c5bd'); if (side !== 'c') for (let x = 1.5; x < L - 1; x += 4.2) box('metal', x, y + .3, .35, .8, .55, .5, '#e6e6e2'); }
  } });
  // Sarmiento y 3 de Febrero: Galicia Más (ex HSBC), base de granito rojizo, vidriado, faja blanca y techo abovedado
  cornerBuilding(-1, 1, { H: 6.6, color: '#e9e6df', Lx: 18, face(L, side) {
    box('polished', L / 2, 0, .06, L, 1.0, .14, '#7a4a3c'); addWindow(L / 2, 2.35, .1, L - .8, 2.7, 2, 600 + L);
    for (let x = .2; x < L; x += 3.2) box('polished', x, 0, .1, .4, 3.8, .2, '#7a4a3c');
    box('paint', L / 2, 3.8, .06, L, 1.1, .14, '#f2f2ee');
    if (side === 'a') { const g = new THREE.CylinderGeometry(6, 6, L, 28, 1, false, 0, Math.PI).rotateZ(Math.PI / 2); _m.makeTranslation(L / 2, 6.0, -7.5).multiply(new THREE.Matrix4().makeScale(1, .42, 1)); addGeo('concrete', g, '#d2cec6', _m); g.dispose(); }
  } });
  flush(SCENEROOT);
}
let SCENEROOT = null;
function buildCity(root) {
  SCENEROOT = root; build3deFebrero(); buildMadero(); buildSarmiento(); buildConstitucion(); buildCorners();
  // 1) edificios mapeados en OSM
  for (const b of OSMB) {
    const t = b.t; if (t.building === 'church' || t.amenity === 'townhall') continue;
    if (b.cz > 55 && b.cz < 95 && b.cx > -26 && b.cx < 46) continue; // ya modelado desde Street View
    if (b.cx > 55 && b.cx < 115 && b.cz > -16 && b.cz < 46) continue; // Madero
    if (/galicia/i.test(t.name || '')) continue; // esquina modelada a mano
    if (b.cx < -55 && b.cx > -100 && b.cz > -45 && b.cz < 46) continue; // Sarmiento
    if (b.cz < -55 && b.cz > -140 && b.cx > -42 && b.cx < 46 && b.area > 1100) continue; // Constitución
    if (Math.max(Math.abs(b.cx), Math.abs(b.cz)) > 420) continue;
    const near = Math.max(Math.abs(b.cx), Math.abs(b.cz)) < 150;
    const edges = streetEdges(b);
    if (b.area > 1100) { for (const e of edges) { edgeFrame(e); fillFrontInPoly(b, e.L, { near, shops: near ? .8 : .5, lite: !near }); pop(); } continue; }
    const lv = +t['building:levels'] || (b.area < 140 ? RI(1, 2) : (rnd() < .12 && b.area < 900 ? RI(6, 9) : RI(2, 4)));
    const H = 4.2 + (lv - 1) * 3.1 + .6, col = pick(WALLS);
    const sh = new THREE.Shape(b.p.map(([x, z]) => new V2(x, -z)));
    { const g = new THREE.ExtrudeGeometry(sh, { depth: H, bevelEnabled: false }); g.rotateX(-Math.PI / 2); g.translate(0, .15, 0); addGeo('stucco', g, col); g.dispose(); }
    { const g = new THREE.ShapeGeometry(sh).rotateX(-Math.PI / 2); g.translate(0, H + .17, 0); addGeo('roofFlat', g, '#8f8b84'); g.dispose(); }
    const isBank = /bank/.test(t.amenity || ''), style = lv >= 6 ? 'modern' : pick(['mid', 'old', 'mid']);
    for (const e of edges) { if (e.L < 4) continue; edgeFrame(e); facadeDetail(.2, e.L - .4, H, { floors: lv, style, shop: near && lv < 6 ? true : rnd() < .4, bank: isBank, trim: pick(TRIMS), lite: !near, near }); pop(); }
  }
  flush(root);
  // 2) huecos del mapa sobre las cuatro calles de la plaza (edificios genéricos)
  const sides = [];
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
    if (!i && !j) continue; const cx = i * PITCH, cz = j * PITCH;
    sides.push({ line: cz - RC, ax: 'z', O: [cx + BLD, cz - BLD], ry: Math.PI }, { line: cz + RC, ax: 'z', O: [cx - BLD, cz + BLD], ry: 0 }, { line: cx - RC, ax: 'x', O: [cx - BLD, cz - BLD], ry: -Math.PI / 2 }, { line: cx + RC, ax: 'x', O: [cx + BLD, cz + BLD], ry: Math.PI / 2 });
  }
  const plazaSide = s => Math.abs(Math.abs(s.line) - RC) < .2;
  for (const s of sides.filter(plazaSide)) { push(s.O[0], .15, s.O[1], s.ry); fillFront(2 * BLD, { near: true, shops: .8 }); pop(); }
  flush(root);
  for (const s of sides.filter(s => !plazaSide(s))) { push(s.O[0], .15, s.O[1], s.ry); fillFront(2 * BLD, { lite: true, shops: .5 }); pop(); }
  flush(root);
  // 3) resto de la ciudad: volúmenes simples donde el mapa está vacío
  for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) {
    if (Math.abs(i) <= 1 && Math.abs(j) <= 1) continue;
    const cx = i * PITCH, cz = j * PITCH;
    for (const [O, ry] of [[[cx + BLD, cz - BLD], Math.PI], [[cx - BLD, cz + BLD], 0], [[cx - BLD, cz - BLD], -Math.PI / 2], [[cx + BLD, cz + BLD], Math.PI / 2]]) { push(O[0], .15, O[1], ry); farFront(2 * BLD); pop(); }
  }
  flush(root);
  // luminarias de calle
  for (const t of [-34, -12, 12, 34]) { streetLamp(t, -(RO + .6), 0, 1); streetLamp(t, RO + .6, 0, -1); streetLamp(RO + .6, t, -1, 0); streetLamp(-(RO + .6), t, 1, 0); }
  flush(root);
}
function fillFrontInPoly(b, len, opt) {
  let x = .2;
  while (x < len - 3) {
    let w = Math.min(len - x - .2, R(6.5, 12.5)); if (len - x - w < 3.5) w = len - x - .2; if (w < 3) break;
    let dmax = 0; for (let d = 1; d <= 24; d++) { const p = loc2w(x + w / 2, -d); if (!inPoly(p.x, p.z, b.p)) break; const q = loc2w(x + w / 2, -d + .5); if (COLL.some(r => q.x > r.x0 && q.x < r.x1 && q.z > r.z0 && q.z < r.z1)) break; dmax = d; }
    const c1 = loc2w(x + .6, -1.5), c2 = loc2w(x + w - .6, -1.5);
    if (dmax >= 5 && !COLL.some(r => [c1, c2].some(q => q.x > r.x0 && q.x < r.x1 && q.z > r.z0 && q.z < r.z1))) { const o = randomOpts(opt); building(x, w, Math.min(R(12, 18), dmax - .3), o); }
    x += w;
  }
}
function farFront(len) {
  let x = 0;
  while (x < len - 4) {
    const w = Math.min(R(9, 20), len - x), d = R(14, 24), h = rnd() < .18 ? R(18, 34) : R(6, 15);
    const pts = [loc2w(x + w / 2, -d / 2), loc2w(x + 1, -1), loc2w(x + w - 1, -1)];
    if (pts.some(p => occupied(p.x, p.z))) { x += 4; continue; }
    farBox(x, -d, x + w, 0, h, pick(WALLS)); worldRect(x, -d, x + w, 0); x += w;
  }
}
function farBox(x0, z0, x1, z1, h, col) {
  const w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  for (const [px, pz, ry, L] of [[cx, z1, 0, w], [cx, z0, Math.PI, w], [x1, cz, Math.PI / 2, d], [x0, cz, -Math.PI / 2, d]]) { const g = new THREE.PlaneGeometry(L, h); _q.setFromEuler(_e.set(0, ry, 0)); _m.compose(_p.set(px, h / 2, pz), _q, _s.set(1, 1, 1)); addGeo('far', g, col, _m); g.dispose(); }
  box('roofFlat', cx, h - .1, cz, w, .3, d, '#8e8a83');
}
// carteles reales: cada comercio de OSM se ubica en la fachada más cercana
function placeSigns(root) {
  const list = OSM.pois.filter(p => Math.max(Math.abs(p.p[0]), Math.abs(p.p[1])) < 140 && !/townhall|place_of_worship|parking|bench/.test(p.k)).sort((a, b) => Math.hypot(...a.p) - Math.hypot(...b.p)).slice(0, 52);
  const seen = new Set(), PLACED = [];
  for (const poi of list) {
    const key = poi.n.toLowerCase(); if (seen.has(key)) continue; seen.add(key);
    const pv = new V3(), cands = [];
    for (const f of FACADES) { pv.set(poi.p[0], 0, poi.p[1]).applyMatrix4(f.inv); if (pv.x < f.x0 - 6 || pv.x > f.x1 + 6 || pv.z > 10 || pv.z < -18) continue; const outside = Math.max(0, f.x0 - pv.x, pv.x - f.x1); cands.push({ f, x: pv.x, sc: Math.abs(pv.z) + outside * 1.5 + (f.shop ? 0 : 3) }); }
    cands.sort((a, b) => a.sc - b.sc);
    const text = signText(poi), [bg, fg] = signStyle(poi), h = .62; let done = null;
    for (const c of cands.slice(0, 4)) {
      const fw = c.f.x1 - c.f.x0;
      for (const wk of [1, .72]) {
        const w = clamp((text.length * .34 + 1.2) * wk, 1.8, Math.min(fw - .3, 7.5)); if (w < 1.8) continue;
        for (const dx of [0, 1, -1, 2, -2, 3, -3, 4, -4, 6, -6]) {
          const x = clamp(c.x + dx * (w / 2 + .3), c.f.x0 + w / 2 + .15, c.f.x1 - w / 2 - .15);
          if (!PLACED.some(p => p.f === c.f && Math.abs(p.x - x) < (p.w + w) / 2 + .15)) { done = { f: c.f, x, w }; break; }
        }
        if (done) break;
      }
      if (done) break;
    }
    if (!done) continue;
    const row = addSignRow(text, bg, fg, done.w / h);
    PLACED.push({ f: done.f, x: done.x, w: done.w, row, h, poi });
  }
  for (const x of XSIGNS) x.row = addSignRow(x.text, x.bg, x.fg, x.w / x.h);
  drawSigns();
  for (const x of XSIGNS) { pushM(x.M); const g = new THREE.PlaneGeometry(x.w, x.h); signUV(g, x.row); _m.makeTranslation(x.x, x.y, x.z); addGeo('signs', g, '#ffffff', _m, true); g.dispose(); pop(); }
  for (const s of PLACED) {
    pushM(s.f.M); const g = new THREE.PlaneGeometry(s.w, s.h); signUV(g, s.row); _m.makeTranslation(s.x, s.f.shop ? 3.34 : 3.6, s.f.shop ? .14 : .1); addGeo('signs', g, '#ffffff', _m, true); g.dispose();
    if (/farmacia/i.test(s.poi.n)) { box('paint', s.x + s.w / 2 + .1, 3.6, .5, .1, .7, .7, '#13a65a'); }
    pop();
  }
  buildStreetSigns(root);
  flush(root);
  SIGN_LIST = PLACED.map(s => s.poi.n);
}
let SIGN_LIST = [];

/* ============================================================
   Árboles, pasto, flores
   ============================================================ */
const FOL = [];
const COLS = { tipa: ['#6f8f3c', '#7b9a43', '#5f8235', '#86a24a', '#678a3a'], jac: ['#8b72d4', '#9a80e2', '#7b62c4', '#a48be6', '#8569cf', '#5f8a3c'], plat: ['#4e7a31', '#5b8738', '#46702c', '#679340'], palo: ['#4f7a2f', '#5d8a36', '#6b9440'], fres: ['#58842f', '#64903a', '#4b7429'], frisia: ['#c6cf47', '#b9c43d', '#d3d95a', '#aebb3a'], casque: ['#d97aa6', '#c96a97', '#e28bb3', '#6f8f3c', '#5f8235'], shrub: ['#3f6b2c', '#4a7733', '#557f3a'], platano: ['#5f7d32', '#6f8a3a', '#7f9644', '#54722d', '#8a9c4c'] };
const TRUNKS = [];
function cluster(c, rad, n, cols, crown, crownR, size, flat = .7) {
  const tq = new THREE.Quaternion(), te = new THREE.Euler();
  for (let i = 0; i < n; i++) {
    const u = new V3(R(-1, 1), R(-1, 1), R(-1, 1)); if (u.lengthSq() > 1 || u.lengthSq() < .01) { i--; continue; }
    const p = new V3(c.x + u.x * rad, c.y + u.y * rad * flat, c.z + u.z * rad); te.set(R(-1.3, 1.3), R(0, 6.28), R(-1.3, 1.3)); tq.setFromEuler(te);
    const out = new V3().subVectors(p, crown).normalize().multiplyScalar(.75).add(new V3().subVectors(p, c).normalize().multiplyScalar(.55)).add(new V3(0, .35, 0)).normalize();
    const hgt = clamp((p.y - (crown.y - crownR * .7)) / (crownR * 1.4), 0, 1), inner = clamp(p.distanceTo(crown) / crownR, 0, 1), ao = clamp(.42 + hgt * .38 + inner * .32, .38, 1.06);
    FOL.push({ p, q: tq.clone(), s: R(size[0], size[1]), col: new THREE.Color(pick(cols)).multiplyScalar(ao * R(.9, 1.08)), out });
  }
}
function whitewash(x, z, r) { cyl('paint', x, .16, z, r * 1.05, r * 1.08, 1.15, 10, '#ebe7dc'); }
function tPlat(x, z, sc = 1, cols = COLS.plat) { const h = R(4.5, 5.8) * sc, base = new V3(x, .17, z), top = new V3(x + R(-.3, .3), .17 + h, z + R(-.3, .3)); between('bark', base, top, .4 * sc, .3 * sc, '#9a9178', 9); if (sc > .8) whitewash(x, z, .4 * sc); const crown = new V3(top.x, top.y + 4.2 * sc, top.z), cr = 6 * sc; for (let k = 0; k < 5; k++) { const a = k * 1.256 + R(-.3, .3), end = new V3(top.x + Math.cos(a) * R(2, 3.4) * sc, top.y + R(3.4, 5.4) * sc, top.z + Math.sin(a) * R(2, 3.4) * sc); between('bark', top, end, .2 * sc, .09 * sc, '#958c74', 6); cluster(end, R(2.6, 3.3) * sc, 26, cols, crown, cr, [1.4 * sc, 2.2 * sc], .78); } cluster(new V3(crown.x, crown.y + 1.6 * sc, crown.z), 3 * sc, 20, cols, crown, cr, [1.4 * sc, 2.2 * sc], .7); TRUNKS.push({ x, z, r: .55 * sc }); }
// plátano de plaza (Platanus × acerifolia, Street View pz_n1/pz_b1/pz_b3): tronco moteado crema y verde grisáceo, sin encalar, que se abre a 2,6–3,8 m
// en 3–4 ramas gruesas que suben acodadas; copa ancha de 13–16 m que arranca baja (≈5 m) y hace sombra sobre los senderos
function platBarkMat() {
  if (M.platBark) return;
  const c = pix(256, (x, y) => { const n = NZ.fbm(x / 256 * 5, y / 256 * 5, 5, 4), m = NZ.fbm(x / 256 * 11 + 3, y / 256 * 11, 11, 3), f = Math.random() * 8; const g = clamp((m - .5) * 9, 0, 1), o = clamp((.44 - n) * 9, 0, 1); let r = lerp(214, 146, g), gg = lerp(206, 154, g), b = lerp(176, 124, g); r = lerp(r, 118, o); gg = lerp(gg, 116, o); b = lerp(b, 92, o); return [r + f, gg + f, b + f]; });
  M.platBark = std({ map: tex(c), vertexColors: true, roughness: .9 }); UVS.platBark = 1 / 1.6;
}
function tPlatano(x, z, sc = 1) {
  platBarkMat();
  const h = R(2.6, 3.8) * sc, base = new V3(x, .17, z), top = new V3(x + R(-.35, .35), .17 + h, z + R(-.35, .35)), tint = pick(['#cfcdb8', '#c6c8b0', '#d6d1bb']);
  between('platBark', base, top, .44 * sc, .37 * sc, tint, 10);
  const crown = new V3(top.x, top.y + 5 * sc, top.z), cr = 7.4 * sc, limbs = RI(3, 4), a0 = R(0, 6.28);
  for (let k = 0; k < limbs; k++) {
    const a = a0 + k / limbs * 6.283 + R(-.35, .35), ca = Math.cos(a), sa = Math.sin(a);
    const elb = new V3(top.x + ca * R(1.2, 1.9) * sc, top.y + R(2, 2.8) * sc, top.z + sa * R(1.2, 1.9) * sc), end = new V3(elb.x + ca * R(1.4, 2.6) * sc, elb.y + R(2.4, 3.6) * sc, elb.z + sa * R(1.4, 2.6) * sc);
    between('platBark', top, elb, .26 * sc, .2 * sc, tint, 7); between('platBark', elb, end, .2 * sc, .12 * sc, tint, 6);
    cluster(elb.clone().lerp(end, .5).add(new V3(ca * 1.2 * sc, -.4 * sc, sa * 1.2 * sc)), R(2.2, 2.8) * sc, 10, COLS.platano, crown, cr, [1.4 * sc, 2.2 * sc], .6);
    for (let m = 0; m < 2; m++) { const a2 = a + R(-.9, .9), r2 = R(1.8, 3) * sc, e2 = new V3(end.x + Math.cos(a2) * r2, end.y + R(.8, 2.2) * sc, end.z + Math.sin(a2) * r2); between('platBark', end, e2, .11 * sc, .05 * sc, tint, 5); cluster(e2, R(2.6, 3.3) * sc, 13, COLS.platano, crown, cr, [1.5 * sc, 2.4 * sc], .65); }
  }
  cluster(new V3(crown.x, crown.y + 2 * sc, crown.z), 3.3 * sc, 14, COLS.platano, crown, cr, [1.5 * sc, 2.4 * sc], .6);
  TRUNKS.push({ x, z, r: .55 * sc });
}
function frondGeo(top, az, el, L, W, droop) { const H = new V3(Math.cos(az), 0, Math.sin(az)), S = new V3(-Math.sin(az), 0, Math.cos(az)), N = 10, pos = [], uv = []; const P = (t, side) => { const d = L * t, w = W * Math.sin(Math.PI * Math.min(1, t * 1.05 + .04)) * (1 - t * .3) + .02; return new V3().copy(top).addScaledVector(H, d * Math.cos(el)).addScaledVector(UP, d * Math.sin(el) - droop * d * d).addScaledVector(S, side * w / 2).addScaledVector(UP, -Math.abs(side) * w * .2); }; for (let i = 0; i < N; i++) { const t0 = i / N, t1 = (i + 1) / N; for (const [sa, sb, va, vb] of [[-1, 0, 0, .5], [0, 1, .5, 1]]) { const a = P(t0, sa), b = P(t1, sa), c = P(t1, sb), d = P(t0, sb); for (const [v, uu, vv] of [[a, t0, va], [b, t1, va], [c, t1, vb], [a, t0, va], [c, t1, vb], [d, t0, vb]]) { pos.push(v.x, v.y, v.z); uv.push(uu, vv); } } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g; }
function tPalm(x, z, sc = 1) { const h = R(7.5, 10) * sc, top = new V3(x, .17 + h, z); cyl('bark', x, .17, z, .5 * sc, .58 * sc, h - .8, 12, '#8a7860'); cyl('bark', x, .17 + h - .9, z, .62 * sc, .5 * sc, 1.3, 12, '#6f5f47'); for (let i = 0; i < 38; i++) { const az = i * 2.399 + R(-.1, .1), layer = i / 38, el = lerp(1.05, -.05, layer) + R(-.12, .12), L = R(4.2, 5.4) * sc; const g = frondGeo(new V3(x, top.y + .4, z), az, el, L, R(1.1, 1.4) * sc, R(.06, .1) / sc); addGeo('frond', g, pick(['#6f8d45', '#7a9a4b', '#62803d', '#86a356']), null, true); g.dispose(); } TRUNKS.push({ x, z, r: .7 * sc }); }
function shrub(x, z, s = 1) { cluster(new V3(x, .75 * s, z), 1.1 * s, 12, COLS.shrub, new V3(x, .5 * s, z), 1.3 * s, [.9 * s, 1.3 * s], .7); }
function buildTrees(root) {
  // G001: la plaza es casi toda de plátanos grandes. Palmeras solo las que se ven en Street View: una en el cantero NE (pz_r1) y otra al oeste del círculo central (pz_c3)
  tPalm(BEDS[0].x, BEDS[0].y, R(1.02, 1.12)); tPalm(-16.5, 4.6, R(1, 1.1));
  const placed = TRUNKS.map(t => new V2(t.x, t.z)), free = (x, z, d) => !placed.some(p => Math.hypot(p.x - x, p.y - z) < d) && !BENCHES.some(b => Math.hypot(b.x - x, b.z - z) < 2.2) && !LAMPS.some(l => Math.hypot(l.x - x, l.z - z) < 1.6);
  // fila exterior entre la ronda y la vereda de la calle (pz_b1, pz_n1): plátanos cada ~8,75 m
  for (const s of [-1, 1]) for (let t = -35; t <= 35; t += 8.75) { if (Math.abs(t) < 4) continue; for (const [x, z] of [[t + R(-.6, .6), s * 41.3], [s * 41.3, t + R(-.6, .6)]]) if (free(x, z, 6)) { placed.push(new V2(x, z)); tPlatano(x, z, R(.9, 1.05)); } }
  // interior: primero pegados a los senderos (la copa les hace sombra), después relleno
  let tries = 0, count = 0;
  while (count < 40 && tries < 12000) {
    tries++; const x = R(-37, 37), z = R(-37, 37), dp = distPaths(x, z);
    if (dp < 2.6 || (count < 30 && dp > 5) || inBed(x, z, 2.2) || !free(x, z, 7.4)) continue;
    placed.push(new V2(x, z)); count++; tPlatano(x, z, R(.95, 1.15));
  }
  // G002: sin arbustos sueltos sobre el granito del círculo central (Street View pz_m1, pz_c3); los arbustos van dentro del seto del monumento y de los canteros
  for (const b of BEDS) for (let k = 0; k < 3; k++) { const a = k * 2.1; shrub(b.x + Math.cos(a) * 1.2, b.y + Math.sin(a) * 1.2, .42); }
  const okStreetTree = (x, z) => !CROSS.some(c => x > c.zone.x0 - 3 && x < c.zone.x1 + 3 && (Math.abs(z - c.zone.z0) < 9 || Math.abs(z - c.zone.z1) < 9)) && !occupied(x, z);
  let alt = 0;
  for (let x = -40; x <= 40; x += 8.5) { if (x > -15 && x < 12) continue; const z = -(RO + .9); if (!okStreetTree(x, z)) continue; tPlat(x, z, R(.5, .6), alt++ % 2 ? COLS.casque : COLS.frisia); }
  for (const s of [-1, 1]) for (let t = -38; t <= 38; t += 11) { if (s === 1 && t > -43 && t < -10) continue; const x = s * (RO + .9); if (okStreetTree(x, t)) tPlat(x, t, R(.5, .62), COLS.fres); }
  for (let t = -38; t <= 38; t += 11) { const z = RO + .9; if (okStreetTree(t + 3, z)) tPlat(t + 3, z, R(.5, .62), COLS.plat); }
  flush(root);
  const geo = new THREE.PlaneGeometry(1, 1), outArr = new Float32Array(FOL.length * 3);
  const mat = std({ map: T.leaf, alphaTest: .42, side: THREE.DoubleSide, roughness: .82 });
  mat.onBeforeCompile = sh => { sh.vertexShader = 'attribute vec3 aOut;\n' + sh.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normalize(aOut);\n#ifdef USE_TANGENT\nvec3 objectTangent = vec3( tangent.xyz );\n#endif'); sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;\nvec3 normal = normalize( vNormal );\nvec3 nonPerturbedNormal = normal;'); };
  windPatch(mat, 'leaf');
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: T.leaf, alphaTest: .42 }); windPatch(depth, 'leaf');
  const im = new THREE.InstancedMesh(geo, mat, FOL.length), mtx = new THREE.Matrix4(), inv = new THREE.Quaternion();
  FOL.forEach((f, i) => { mtx.compose(f.p, f.q, _s.set(f.s, f.s, f.s)); im.setMatrixAt(i, mtx); im.setColorAt(i, f.col); inv.copy(f.q).invert(); const lo = f.out.clone().applyQuaternion(inv); outArr.set([lo.x, lo.y, lo.z], i * 3); });
  geo.setAttribute('aOut', new THREE.InstancedBufferAttribute(outArr, 3));
  im.castShadow = true; im.receiveShadow = true; im.customDepthMaterial = depth; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; root.add(im);
}
let GRASS = null;
function buildGrass(root) {
  const blades = [], uvs = [];
  for (let b = 0; b < 6; b++) { const a = R(0, 6.28), r = R(0, .14), x = Math.cos(a) * r, z = Math.sin(a) * r, h = R(.07, .16), o = R(0, 6.28), w = .028, lx = Math.cos(o) * w, lz = Math.sin(o) * w, tx = R(-.05, .05), tz = R(-.05, .05); blades.push(x - lx, 0, z - lz, x + lx, 0, z + lz, x + tx, h, z + tz); uvs.push(0, 0, 1, 0, .5, 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(blades, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(blades.length).fill(0).map((_, i) => i % 3 === 1 ? 1 : 0), 3));
  const mat = std({ color: '#ffffff', roughness: .9, side: THREE.DoubleSide }); windPatch(mat, 'grass');
  const N = 20000, im = new THREE.InstancedMesh(g, mat, N), mtx = new THREE.Matrix4(), col = new THREE.Color(); let n = 0;
  const greens = ['#4f7a2c', '#5d8834', '#6a8f3a', '#46702a', '#7b9443', '#577f30'];
  for (let i = 0; i < N * 3 && n < N; i++) { const x = R(-42.5, 42.5), z = R(-42.5, 42.5); if (distPaths(x, z) < .25 || inBed(x, z, .2) || Math.hypot(x, z) < 6 || (Math.abs(x) > 38 && Math.abs(z) > 38 && Math.hypot(Math.abs(x) - 38, Math.abs(z) - 38) > 5)) continue; const s = R(.7, 1.35); _q.setFromEuler(_e.set(0, R(0, 6.28), 0)); mtx.compose(_p.set(x, .17, z), _q, _s.set(s, s * R(.8, 1.3), s)); im.setMatrixAt(n, mtx); im.setColorAt(n, col.set(pick(greens)).multiplyScalar(R(.75, 1.1))); n++; }
  im.count = n; im.receiveShadow = true; root.add(im); GRASS = im;
  const fg = new THREE.IcosahedronGeometry(.075, 0), fim = new THREE.InstancedMesh(fg, std({ roughness: .7 }), 1400); let k = 0;
  const fl = ['#e2343b', '#f4e7c8', '#f1c232', '#d94f8a', '#ff8a3d', '#ffffff'];
  for (const b of BEDS) { const cset = [pick(fl), pick(fl)]; for (let i = 0; i < 160; i++) { const a = R(0, 6.28), r = Math.sqrt(rnd()) * 2.15; mtx.compose(_p.set(b.x + Math.cos(a) * r, .3 + R(0, .12), b.y + Math.sin(a) * r), _q.identity(), _s.setScalar(R(.7, 1.3))); fim.setMatrixAt(k, mtx); fim.setColorAt(k, col.set(rnd() < .2 ? '#4c7a2e' : pick(cset))); k++; } }
  fim.count = k; root.add(fim);
}

/* ============================================================
   Cielo, luces y horarios (el sol respeta el norte real)
   ============================================================ */
const skyU = { uTop: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uGround: { value: new THREE.Color() }, uSun: { value: new V3(0, 1, 0) }, uSunCol: { value: new THREE.Color() }, uTime: SHARED.uTime, uNight: { value: 0 }, uCloud: { value: .4 },
  tHdr: { value: null }, uHdrMix: { value: 0 }, uHdrGain: { value: 1 }, uHdrClamp: { value: 3 }, uHdrSunAz: { value: 0 }, uHdrTint: { value: new THREE.Color(1, 1, 1) }, uOut: { value: 1 } };
const skyMat = new THREE.ShaderMaterial({
  uniforms: skyU, side: THREE.BackSide, depthWrite: false, fog: false,
  vertexShader: `varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.); gl_Position = p.xyww; }`,
  fragmentShader: `uniform vec3 uTop,uHor,uGround,uSunCol,uSun,uHdrTint; uniform float uTime,uNight,uCloud,uOut,uHdrMix,uHdrGain,uHdrClamp,uHdrSunAz; uniform sampler2D tHdr; varying vec3 vDir;
  float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
  float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return s;}
  void main(){ vec3 d=normalize(vDir); float y=d.y; vec3 sd=normalize(uSun);
    vec3 col = y>0. ? mix(uHor,uTop,pow(clamp(y,0.,1.),.5)) : mix(uHor,uGround,clamp(-y*5.,0.,1.));
    float mu=max(dot(d,sd),0.); col += uSunCol*(pow(mu,6.)*.22 + pow(mu,48.)*.55)*(1.-uNight*.85); col += uSunCol*smoothstep(.9994,.9997,mu)*(uNight>.5?2.5:30.);
    if(y>0.){ vec2 uv=d.xz/(y+.1)*1.2 + vec2(uTime*.004,uTime*.0015); float c=fbm(uv*1.1); float cov=smoothstep(.62-uCloud*.28,.95,c); float lit=clamp(fbm(uv*1.1-sd.xz*.06)-c+.5,0.,1.);
      vec3 cc=mix(uHor*.85, mix(vec3(1.), uSunCol, .25)*(1.-uNight*.9), .45+lit*.5); col=mix(col, cc, cov*smoothstep(.0,.15,y)*.9);
      vec2 sc=d.xz/(y+.35)*260.; float st=step(.9978,h(floor(sc)))*smoothstep(.2,.06,length(fract(sc)-.5))*uNight*smoothstep(.12,.45,y)*(1.-cov); col+=vec3(st)*1.8; }
    if(uHdrMix>0.){ // cielo HDRI real, girado para que su sol caiga en el acimut del sol de la escena; el sol del HDRI se recorta y se dibuja el propio
      float az=atan(d.z,d.x)-atan(sd.z,sd.x)+uHdrSunAz+uTime*.0004;
      vec2 eu=vec2(fract(az*.15915494+.5), asin(clamp(y,-1.,1.))*.31830989+.5);
      vec3 hc=min(texture2D(tHdr,eu).rgb*uHdrGain, vec3(uHdrClamp))*uHdrTint;
      hc+=uSunCol*(pow(mu,8.)*.1+pow(mu,64.)*.35)+uSunCol*smoothstep(.9994,.9997,mu)*30.;
      col=mix(col, hc, uHdrMix*smoothstep(-.04,.02,y)); }
    gl_FragColor=vec4(col*uOut,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`
});
const skyDome = new THREE.Mesh(new THREE.SphereGeometry(2000, 32, 16), skyMat); skyDome.frustumCulled = false; skyDome.renderOrder = -10; scene.add(skyDome);
const envScene = new THREE.Scene(); envScene.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), skyMat));
const pmrem = new THREE.PMREMGenerator(renderer); let envRT = null;
// uOut escala el cielo solo para el PMREM: de día el relleno del cielo va a la mitad para que las sombras tengan contraste.
function updateEnv() { skyU.uOut.value = tod.cur ? tod.cur.env : 1; const rt = pmrem.fromScene(envScene, 0, .1, 200); skyU.uOut.value = 1; if (envRT) envRT.dispose(); envRT = rt; scene.environment = rt.texture; }
// Cielo HDRI CC0 de Poly Haven (ver docs/CREDITS.md). Se mezcla con el cielo procedural según la hora (de noche no se usa)
// y alimenta el environment (PMREM) porque envScene usa el mismo material. Si no baja, queda el cielo procedural.
const HDR_URL = 'https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/2k/kloofendal_48d_partly_cloudy_puresky_2k.hdr';
const HDR = { tex: null, avg: 1 };
function loadHdr() {
  return new RGBELoader().setDataType(THREE.HalfFloatType).loadAsync(HDR_URL).then(tex => {
    // Luminancia media del hemisferio superior (sin el sol) para normalizar, y acimut del sol para alinearlo con el de la escena.
    const { data, width: W, height: H } = tex.image, f = THREE.DataUtils.fromHalfFloat, lum = i => .2126 * f(data[i]) + .7152 * f(data[i + 1]) + .0722 * f(data[i + 2]);
    let sum = 0, n = 0, best = -1, bx = 0;
    for (let y = 0; y < H / 2; y += 2) for (let x = 0; x < W; x += 2) { const l = lum((y * W + x) * 4); if (l > best) { best = l; bx = x; } if (l < 8) { sum += l; n++; } }
    HDR.avg = n ? sum / n : 1; skyU.uHdrSunAz.value = ((bx + .5) / W - .5) * Math.PI * 2;
    tex.minFilter = THREE.LinearFilter; tex.magFilter = THREE.LinearFilter; tex.generateMipmaps = false; tex.wrapS = THREE.RepeatWrapping; tex.needsUpdate = true;
    skyU.tHdr.value = tex; HDR.tex = tex;
    if (tod.cur) { applySnap(tod.cur); updateEnv(); }
  }).catch(e => console.warn('Cielo HDRI no disponible, uso el procedural:', e));
}
const sun = new THREE.DirectionalLight(0xffffff, 3); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -130, right: 130, top: 130, bottom: -130, near: 20, far: 760 });
sun.shadow.bias = -.0004; sun.shadow.normalBias = .035; scene.add(sun, sun.target);
const hemi = new THREE.HemisphereLight(0xbcd4ee, 0x6a6450, .7); scene.add(hemi);
const spots = [];
const TOD = {
  manana: { az: 75, el: 24, sun: '#ffdcb4', si: 3.1, hs: '#a9c6e6', hg: '#6e6654', hi: .3, top: '#3f78c0', hor: '#d3e2ec', gnd: '#8a8c86', fog: '#c8d7e1', exp: 1.24, night: 0, cloud: .45, bt: 3.2, bs: .16, hdr: .9, hdrL: .55, ht: '#fff0e0', env: .55 },
  mediodia: { az: 8, el: 70, sun: '#fff6ea', si: 3.55, hs: '#b9d4f0', hg: '#6a6450', hi: .26, top: '#2c69bd', hor: '#c6dbee', gnd: '#8a8c86', fog: '#c7d8e7', exp: 1.2, night: 0, cloud: .35, bt: 3.6, bs: .14, hdr: 1, hdrL: .6, ht: '#ffffff', env: .5 },
  tarde: { az: 292, el: 7, sun: '#ffa45c', si: 2.85, hs: '#8fa3c6', hg: '#7a5f48', hi: .32, top: '#425f9e', hor: '#f4b07a', gnd: '#7a6a5c', fog: '#dcb08e', exp: 1.36, night: .1, cloud: .55, bt: 2.4, bs: .28, hdr: .35, hdrL: .45, ht: '#ffc28e', env: .65 },
  noche: { az: 320, el: 40, sun: '#9eb5ff', si: .45, hs: '#3a4d7e', hg: '#2a2218', hi: 1.0, top: '#02050d', hor: '#1a2844', gnd: '#0c0f14', fog: '#121b2d', exp: 2, night: 1, cloud: .28, bt: .62, bs: .85, hdr: 0, hdrL: .05, ht: '#334466', env: 1 }
};
const tod = { cur: null, from: null, to: null, t: 1, key: 'mediodia' };
function todSnapshot(k) {
  const p = TOD[k], c = s => new THREE.Color(s), az = p.az * Math.PI / 180, el = p.el * Math.PI / 180;
  const [lx, lz] = w2l(Math.sin(az) * Math.cos(el), -Math.cos(az) * Math.cos(el));
  return { dir: new V3(lx, Math.sin(el), lz).normalize(), sun: c(p.sun), si: p.si, hs: c(p.hs), hg: c(p.hg), hi: p.hi, top: c(p.top), hor: c(p.hor), gnd: c(p.gnd), fog: c(p.fog), exp: p.exp, night: p.night, cloud: p.cloud, bt: p.bt, bs: p.bs, hdr: p.hdr, hdrL: p.hdrL, ht: c(p.ht), env: p.env };
}
function mixSnap(a, b, k) { const o = {}; for (const key in a) { const va = a[key], vb = b[key]; if (va.isColor) o[key] = va.clone().lerp(vb, k); else if (va.isVector3) o[key] = va.clone().lerp(vb, k).normalize(); else o[key] = lerp(va, vb, k); } return o; }
let NIGHT = 0;
function applySnap(s) {
  sun.position.copy(s.dir).multiplyScalar(380); sun.target.position.set(0, 0, 0); sun.color.copy(s.sun); sun.intensity = s.si * clamp(s.dir.y * 4, .15, 1);
  hemi.color.copy(s.hs); hemi.groundColor.copy(s.hg); hemi.intensity = s.hi;
  skyU.uTop.value.copy(s.top).multiplyScalar(1.25); skyU.uHor.value.copy(s.hor).multiplyScalar(1.25); skyU.uGround.value.copy(s.gnd); skyU.uSun.value.copy(s.dir); skyU.uSunCol.value.copy(s.sun); skyU.uNight.value = s.night; skyU.uCloud.value = s.cloud;
  skyU.uHdrMix.value = HDR.tex ? s.hdr : 0; skyU.uHdrGain.value = s.hdrL / HDR.avg; skyU.uHdrClamp.value = s.hdrL * 4; skyU.uHdrTint.value.copy(s.ht);
  scene.fog.color.copy(s.fog); renderer.toneMappingExposure = s.exp; bloom.threshold = s.bt; bloom.strength = s.bs; bloom.enabled = s.night > .05 && QUALITY !== 'media';
  NIGHT = s.night; const n = s.night;
  M.lamp.emissiveIntensity = lerp(.04, 9, n); M.glassLit.emissiveIntensity = n * 1.7; M.signs.emissiveIntensity = .05 + n * .9; M.rose.emissiveIntensity = .08 + n * 1.6; M.far.emissiveIntensity = n * 1.25;
  WINU.uNight.value = n; WINU.uSky.value.copy(s.hor).multiplyScalar(1.1);
  if (POOLS) POOLS.material.opacity = n * .8;
  for (const sp of spots) sp.intensity = n * sp.userData.power;
  for (const c of ALLCARS) c.lights(n);
}
function setTOD(k, instant = false) {
  tod.key = k; const target = todSnapshot(k);
  document.querySelectorAll('#segTime button').forEach(b => b.classList.toggle('on', b.dataset.t === k));
  if (instant || !tod.cur) { tod.cur = target; applySnap(target); updateEnv(); tod.t = 1; return; }
  tod.from = tod.cur; tod.to = target; tod.t = 0; tod.envDone = false;
}
function updateTOD(dt) { if (tod.t >= 1) return; tod.t = Math.min(1, tod.t + dt / 2.6); tod.cur = mixSnap(tod.from, tod.to, smooth(tod.t)); applySnap(tod.cur); if (tod.t > .5 && !tod.envDone) { updateEnv(); tod.envDone = true; } if (tod.t >= 1) updateEnv(); }
let POOLS = null;
function buildNightLights(root) {
  const geo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), mat = new THREE.MeshBasicMaterial({ map: T.pool, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 });
  const all = [...LAMPS.map(p => [p, 8, .232]), ...STREETLAMPS.map(p => [p, 14, .17])];
  const im = new THREE.InstancedMesh(geo, mat, all.length), m = new THREE.Matrix4();
  all.forEach(([p, s, y], i) => { m.compose(_p.set(p.x, y, p.z), _q.identity(), _s.set(s, 1, s)); im.setMatrixAt(i, m); });
  im.renderOrder = 2; root.add(im); POOLS = im;
  for (const d of NIGHT_SPOTS) { const sp = new THREE.SpotLight(0xffe2b8, 0, 0, d.angle, d.pen ?? .8, 0); sp.position.copy(d.from); sp.target.position.copy(d.to); sp.userData.power = d.power; root.add(sp, sp.target); spots.push(sp); }
}
let FLAG = null;
function buildFlag(root) {
  if (!FLAG_POS) return;
  const g = new THREE.PlaneGeometry(2.6, 1.6, 24, 12); g.translate(1.3, 0, 0);
  const m = new THREE.Mesh(g, std({ map: T.flag, side: THREE.DoubleSide, roughness: .8 })); m.castShadow = true; m.position.copy(FLAG_POS).add(new V3(0, 4.3, 0)); m.rotation.y = Math.PI; root.add(m);
  FLAG = { mesh: m, base: g.attributes.position.array.slice() };
}
function updateFlag(t) { if (!FLAG) return; const p = FLAG.mesh.geometry.attributes.position, b = FLAG.base; for (let i = 0; i < p.count; i++) { const x = b[i * 3], y = b[i * 3 + 1], k = x / 2.6; p.setZ(i, (Math.sin(x * 2.4 - t * 6.2 + y * .6) * .2 + Math.sin(x * 4.1 - t * 9 + y) * .06) * k); p.setY(i, y - k * k * .12 + Math.sin(x * 3 - t * 5) * .03 * k); } p.needsUpdate = true; FLAG.mesh.geometry.computeVertexNormals(); }

/* ============================================================
   Personas realistas: cuerpos GLTF + animaciones retargeteadas
   ============================================================ */
const HUM = { ok: false };
const bkey = n => n.replace(/^mixamorig/, '');
function bonesOf(root) { const m = {}; root.traverse(o => { if (o.isBone) m[bkey(o.name)] = o; }); return m; }
const SAVED = new Map();
function saveRest(root) { const a = []; root.traverse(o => { if (o.isBone) a.push([o, o.position.clone(), o.quaternion.clone(), o.scale.clone()]); }); SAVED.set(root, a); }
function restore(root) { for (const [o, p, q, s] of SAVED.get(root)) { o.position.copy(p); o.quaternion.copy(q); o.scale.copy(s); } root.updateMatrixWorld(true); }
function restWorld(root, bones) { restore(root); const q = {}, p = {}; for (const n in bones) { q[n] = bones[n].getWorldQuaternion(new THREE.Quaternion()); p[n] = bones[n].getWorldPosition(new V3()); } return { q, p }; }
function bake(src, clip, tgt, fps = 30) {
  const sb = bonesOf(src), tb = bonesOf(tgt), names = Object.keys(tb).filter(n => sb[n]);
  const depth = b => { let k = 0; while (b.parent) { k++; b = b.parent; } return k; }; names.sort((a, b) => depth(tb[a]) - depth(tb[b]));
  const sr = restWorld(src, sb), tr = restWorld(tgt, tb);
  for (const nm of names) { const ch = tb[nm].children.find(c => c.isBone && sb[bkey(c.name)] && tr.p[bkey(c.name)]); if (!ch || !/Arm|ForeArm|Hand|Shoulder|UpLeg|Leg|Foot/.test(nm)) continue; const ck = bkey(ch.name), dt = tr.p[ck].clone().sub(tr.p[nm]), ds = sr.p[ck].clone().sub(sr.p[nm]); if (dt.lengthSq() < 1e-8 || ds.lengthSq() < 1e-10) continue; tr.q[nm] = new THREE.Quaternion().setFromUnitVectors(dt.normalize(), ds.normalize()).multiply(tr.q[nm]); }
  const parentRest = {}; for (const n of names) parentRest[n] = tb[n].parent.getWorldQuaternion(new THREE.Quaternion());
  const parentInvM = tb.Hips.parent.matrixWorld.clone().invert(), ratio = tr.p.Hips.y / sr.p.Hips.y;
  const mx = new THREE.AnimationMixer(src); mx.clipAction(clip).play();
  const n = Math.max(2, Math.round(clip.duration * fps) + 1), times = new Float32Array(n), qv = {}, hp = new Float32Array(n * 3);
  for (const nm of names) qv[nm] = new Float32Array(n * 4);
  const W = {}, tmp = new THREE.Quaternion(), inv = new THREE.Quaternion(), sp = new V3();
  for (let i = 0; i < n; i++) {
    const t = Math.min(clip.duration, i / fps); times[i] = t; mx.setTime(t); src.updateMatrixWorld(true);
    for (const nm of names) { sb[nm].getWorldQuaternion(tmp); const w = tmp.clone().multiply(inv.copy(sr.q[nm]).invert()).multiply(tr.q[nm]); W[nm] = w; const par = tb[nm].parent, pk = par.isBone ? bkey(par.name) : null, pw = pk && W[pk] ? W[pk] : parentRest[nm]; pw.clone().invert().multiply(w).toArray(qv[nm], i * 4); }
    sb.Hips.getWorldPosition(sp); sp.sub(sr.p.Hips).multiplyScalar(ratio); hp[i * 3] = sp.x; hp[i * 3 + 1] = sp.y; hp[i * 3 + 2] = sp.z;
  }
  const x0 = hp[0], z0 = hp[2], dx = hp[(n - 1) * 3] - x0, dz = hp[(n - 1) * 3 + 2] - z0, natSpeed = Math.hypot(dx, dz) / clip.duration;
  for (let i = 0; i < n; i++) { const k = i / (n - 1); new V3(tr.p.Hips.x + hp[i * 3] - x0 - dx * k, tr.p.Hips.y + hp[i * 3 + 1], tr.p.Hips.z + hp[i * 3 + 2] - z0 - dz * k).applyMatrix4(parentInvM).toArray(hp, i * 3); }
  const tracks = [new THREE.VectorKeyframeTrack(tb.Hips.name + '.position', times, hp)];
  for (const nm of names) tracks.push(new THREE.QuaternionKeyframeTrack(tb[nm].name + '.quaternion', times, qv[nm]));
  mx.stopAllAction(); restore(src); restore(tgt);
  const c = new THREE.AnimationClip(clip.name, clip.duration, tracks); c.userData = { natSpeed }; return c;
}
async function loadHumans(onProg) {
  const L = new GLTFLoader(), base = 'https://cdn.jsdelivr.net/gh/mrdoob/three.js@r170/examples/models/gltf/';
  const files = ['Xbot.glb', 'Michelle.glb', 'readyplayer.me.glb'], done = [0, 0, 0];
  const load = (f, i) => new Promise((res, rej) => L.load(base + f, res, e => { if (e.total) { done[i] = e.loaded / e.total; onProg && onProg(done.reduce((a, b) => a + b, 0) / 3); } }, rej));
  const [xb, mi, rp] = await Promise.all(files.map(load));
  for (const g of [xb, mi, rp]) saveRest(g.scene);
  const clip = n => xb.animations.find(a => a.name === n);
  const mk = g => { const c = {}; for (const nm of ['walk', 'idle', 'agree', 'headShake']) c[nm] = bake(xb.scene, clip(nm), g.scene); const hb = bonesOf(g.scene); restore(g.scene); return { gltf: g, clips: c, natSpeed: c.walk.userData.natSpeed || 1.3, hipsH: hb.Hips.getWorldPosition(new V3()).y }; };
  HUM.mi = mk(mi); HUM.rp = mk(rp); HUM.ok = true;
}
function tintMat(m, color, mixAmt = 1, gain = 1.9) {
  const mm = m.clone(); mm.userData.u = { uTint: { value: new THREE.Color(color) }, uMix: { value: mixAmt }, uGain: { value: gain } };
  mm.onBeforeCompile = sh => { Object.assign(sh.uniforms, mm.userData.u); sh.fragmentShader = 'uniform vec3 uTint; uniform float uMix; uniform float uGain;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#ifdef USE_MAP
 vec4 sampledDiffuseColor = texture2D( map, vMapUv ); float lum = dot(sampledDiffuseColor.rgb, vec3(.299,.587,.114));
 sampledDiffuseColor.rgb = mix(sampledDiffuseColor.rgb, uTint * lum * uGain, uMix); diffuseColor *= sampledDiffuseColor;
#endif`); };
  mm.customProgramCacheKey = () => 'tint'; return mm;
}
function hueMat(m, pants, goggles) {
  const mm = m.clone(); mm.userData.u = { uPants: { value: new THREE.Color(pants) }, uGog: { value: new THREE.Color(goggles) } };
  mm.onBeforeCompile = sh => { Object.assign(sh.uniforms, mm.userData.u); sh.fragmentShader = 'uniform vec3 uPants; uniform vec3 uGog;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#ifdef USE_MAP
 vec4 sampledDiffuseColor = texture2D( map, vMapUv ); vec3 c = sampledDiffuseColor.rgb; float lum = dot(c, vec3(.299,.587,.114));
 float yel = smoothstep(.12,.3, min(c.r,c.g)-c.b) * smoothstep(.55,.8, c.g/(c.r+.001)); float red = smoothstep(.22,.4, c.r - max(c.g,c.b));
 c = mix(c, uPants * lum * 2.2, yel); c = mix(c, uGog * (0.3+lum), red); sampledDiffuseColor.rgb = c; diffuseColor *= sampledDiffuseColor;
#endif`); };
  mm.customProgramCacheKey = () => 'hue'; return mm;
}
const TOPS = ['#1f2f4a', '#e9e7e0', '#4d5560', '#1e1e1e', '#6b2a2f', '#c2ad8a', '#3c5f8a', '#56633f', '#8a7f6f', '#2f6a6a', '#a8b8c8', '#5a4636'];
const BOTS = ['#2d3a52', '#22262b', '#3b4b6b', '#5d5a50', '#a99a7c', '#383838', '#4b5f7f'];
const PANTSF = ['#3b5578', '#22262b', '#2f3f5f', '#a99a7c', '#e8e4da', '#6b2a3a', '#4b5f7f'];
const HAIRS = ['#1d1612', '#2c2018', '#3f2c1e', '#5a3e26', '#8a8178', '#2a2522'];
function capMesh(color, brim, beanie) {
  if (beanie) { const m = new THREE.Mesh(new THREE.SphereGeometry(.097, 18, 10, 0, Math.PI * 2, 0, Math.PI * .56).scale(1, 1.15, 1.08).translate(0, -.03, -.005), std({ color, roughness: 1 })); m.castShadow = true; return m; }
  const parts = [brim ? new THREE.SphereGeometry(.112, 16, 8, 0, Math.PI * 2, 0, Math.PI * .52).toNonIndexed() : new THREE.SphereGeometry(.098, 18, 9, 0, Math.PI * 2, 0, Math.PI * .5).scale(1, .72, 1.08).translate(0, -.012, -.012).toNonIndexed()];
  if (brim) parts.push(new THREE.CylinderGeometry(.1, .1, .012, 16).scale(1, 1, 1.25).translate(0, -.005, .1).toNonIndexed());
  const m = new THREE.Mesh(mergeGeometries(parts), std({ color, roughness: .85 })); m.castShadow = true; return m;
}
// pega un objeto a un hueso respetando una pose de mundo dada en reposo
function attach(rig, boneName, obj, worldPos, upDir, fwdDir, scale = 1) {
  const b = rig.bones[boneName]; if (!b) return; rig.root.updateMatrixWorld(true);
  const z = fwdDir.clone().normalize(), y = upDir.clone().normalize(), x = new V3().crossVectors(y, z).normalize(); z.crossVectors(x, y).normalize();
  const wm = new THREE.Matrix4().makeBasis(x, y, z).scale(new V3(scale, scale, scale)).setPosition(worldPos), lm = b.matrixWorld.clone().invert().multiply(wm);
  lm.decompose(obj.position, obj.quaternion, obj.scale); b.add(obj);
}
function makeHuman(o = {}) {
  const base = o.female ? HUM.mi : HUM.rp, root = new THREE.Group(), inner = SkeletonUtils.clone(base.gltf.scene);
  const h = o.h || (o.female ? MR(1.56, 1.72) : MR(1.66, 1.86)); const sc = h * .55 / base.hipsH;
  inner.scale.set(sc * (o.slim ? .92 : MR(.97, 1.04)), sc, sc); root.add(inner);
  const casters = [], small = [];
  inner.traverse(m => {
    if (!m.isMesh) return; const n = m.material.name || '';
    if (/Teeth/.test(n)) { m.visible = false; return; }
    if (/Eye/.test(n)) { small.push(m); m.castShadow = false; return; }
    m.castShadow = true; m.receiveShadow = true; m.frustumCulled = true; casters.push(m);
    if (o.female) { m.material = hueMat(m.material, o.pants || mpick(PANTSF), '#141414'); return; }
    if (/Headwear/.test(n)) { m.visible = false; return; }
    if (/Beard/.test(n)) { m.visible = !!o.beard; return; }
    if (/Outfit_Top/.test(n)) m.material = tintMat(m.material, o.top || mpick(TOPS), o.topMix ?? 1, o.topGain ?? 1.9);
    else if (/Outfit_Bottom/.test(n)) m.material = tintMat(m.material, o.bottom || mpick(BOTS));
    else if (/Footwear/.test(n)) m.material = tintMat(m.material, mpick(['#1a1a1a', '#3a2a1e', '#2a3040', '#e6e6e0']), .8);
    else if (/Skin|Body/.test(n)) { m.material = m.material.clone(); m.material.color.setScalar(o.tone ?? MR(.78, 1.05)); }
  });
  const mixer = new THREE.AnimationMixer(inner), acts = {};
  for (const nm in base.clips) { acts[nm] = mixer.clipAction(base.clips[nm]); }
  acts.idle.play(); acts.walk.play(); acts.walk.setEffectiveWeight(0); acts.idle.time = Math.random() * 2; acts.walk.time = Math.random();
  const bones = bonesOf(inner);
  const rig = { kind: 'skin', root, inner, mixer, acts, bones, handR: bones.RightHand, h, casters, small, shadowOn: true, far: false, body: inner, natSpeed: base.natSpeed * sc / (1 / 1), hipsH: base.hipsH * sc, frame: 0, acc: 0 };
  if (!o.female && !o.bald && !o.noHair) {
    const hd = bones.Head, top = bones.HeadTop_End; if (hd && top) { root.updateMatrixWorld(true); const a = hd.getWorldPosition(new V3()), b = top.getWorldPosition(new V3()), up = b.clone().sub(a); const cap = capMesh(o.cap || mpick(HAIRS), !!o.cap && !o.beanie, !!o.beanie); attach(rig, 'Head', cap, a.clone().addScaledVector(up, o.beanie ? .8 : o.cap ? .6 : .68), up, new V3(0, 0, 1), up.length() / .19); rig.cap = cap; }
  }
  return rig;
}
const _IDQ = new THREE.Quaternion(), _a1 = new V3(), _a2 = new V3(), _aq = new THREE.Quaternion(), _bq = new THREE.Quaternion(), _pq = new THREE.Quaternion(), _ld = new V3();
function aim(r, bn, cn, lx, ly, lz, w = 1) {
  const b = r.bones[bn], c = r.bones[cn]; if (!b || !c) return;
  b.getWorldPosition(_a1); c.getWorldPosition(_a2); _a2.sub(_a1).normalize();
  _ld.set(lx, ly, lz).normalize().applyQuaternion(r.root.quaternion);
  _aq.setFromUnitVectors(_a2, _ld); if (w < 1) _aq.slerp(_IDQ, 1 - w);
  b.getWorldQuaternion(_bq); b.parent.getWorldQuaternion(_pq);
  b.quaternion.copy(_pq.invert().multiply(_aq.multiply(_bq))); b.updateMatrixWorld(true);
}
function turnBone(r, bn, ang) { const b = r.bones[bn]; if (!b) return; _aq.setFromAxisAngle(UP, ang); b.getWorldQuaternion(_bq); b.parent.getWorldQuaternion(_pq); b.quaternion.copy(_pq.invert().multiply(_aq.multiply(_bq))); b.updateMatrixWorld(true); }
const sR = -1, sL = 1; // el lado derecho del personaje es -x local (mira a +z)
const ARMG = {
  beg: (r) => { aim(r, 'RightArm', 'RightForeArm', sR * .3, -.55, 1); aim(r, 'RightForeArm', 'RightHand', sR * .12, -.05, 1); },
  give: (r) => { aim(r, 'RightArm', 'RightForeArm', sR * .2, -.7, 1); aim(r, 'RightForeArm', 'RightHand', sR * .1, -.2, 1); },
  wave2: (r, t) => { const k = .5 + .5 * Math.sin(t * 9); for (const s of [sR, sL]) { const sd = s < 0 ? 'Right' : 'Left'; aim(r, sd + 'Arm', sd + 'ForeArm', s * .4, -.35, 1); aim(r, sd + 'ForeArm', sd + 'Hand', s * lerp(.2, .05, k), lerp(-.1, .9, k), lerp(1, .15, k)); } },
  stop: (r) => { aim(r, 'RightArm', 'RightForeArm', sR * .35, .5, 1); aim(r, 'RightForeArm', 'RightHand', sR * .2, 1, .35); },
  dale: (r, t) => { const k = Math.sin(t * 7); aim(r, 'RightArm', 'RightForeArm', sR, .1 + .2 * k, .35); aim(r, 'RightForeArm', 'RightHand', sR * .7, .2 + .45 * k, .6); },
  wipe: (r, t) => { aim(r, 'RightArm', 'RightForeArm', sR * .25, -.45, 1); aim(r, 'RightForeArm', 'RightHand', sR * (.25 + .35 * Math.cos(t * 7)), -.25 + .35 * Math.sin(t * 7), 1); },
  chest: (r) => { aim(r, 'RightArm', 'RightForeArm', sR * .25, -1, .25); aim(r, 'RightForeArm', 'RightHand', sL, .25, .55); },
  thumb: (r) => { aim(r, 'RightArm', 'RightForeArm', sR * .45, -.7, 1); aim(r, 'RightForeArm', 'RightHand', sR * .2, .85, .6); },
  shrug: (r) => { for (const s of [sR, sL]) { const sd = s < 0 ? 'Right' : 'Left'; aim(r, sd + 'Arm', sd + 'ForeArm', s * .65, -1, .15); aim(r, sd + 'ForeArm', sd + 'Hand', s * .55, .05, 1); } },
  phone: (r) => { aim(r, 'RightArm', 'RightForeArm', sR * .3, -1, .3); aim(r, 'RightForeArm', 'RightHand', sL * .35, 1, .25); },
  read: (r) => { for (const s of [sR, sL]) { const sd = s < 0 ? 'Right' : 'Left'; aim(r, sd + 'Arm', sd + 'ForeArm', s * .2, -1, .55); aim(r, sd + 'ForeArm', sd + 'Hand', -s * .15, .15, 1); } },
  talk: (r, t, P) => { aim(r, 'RightArm', 'RightForeArm', sR * .3, -1, .45, .8); aim(r, 'RightForeArm', 'RightHand', sR * .1, -.1 + .35 * Math.sin(t * 3.3 + P.id), 1, .8); }
};
function sitPose(r) { aim(r, 'LeftUpLeg', 'LeftLeg', .12, -.1, 1); aim(r, 'RightUpLeg', 'RightLeg', -.12, -.1, 1); aim(r, 'LeftLeg', 'LeftFoot', .02, -1, .1); aim(r, 'RightLeg', 'RightFoot', -.02, -1, .1); }
function skinAnimate(P, dt, t) {
  const r = P.rig, a = r.acts, w = P.state === 'sit' ? 0 : clamp(P.walkAmt, 0, 1);
  let ow = 0; if (r.onceAct) { ow = r.onceAct.getEffectiveWeight(); if (t > r.onceEnd) { r.onceAct.fadeOut(.35); r.onceAct = null; } }
  a.walk.setEffectiveWeight(w * (1 - ow)); a.idle.setEffectiveWeight((1 - w) * (1 - ow));
  a.walk.timeScale = clamp(P.curSpeed / Math.max(.4, r.natSpeed), .5, 1.8);
  r.frame++; r.acc += dt; const every = r.far ? 3 : 1;
  if (r.frame % every) return;
  r.mixer.update(r.acc); r.acc = 0;
  if (r.far) return;
  const g = P.gesture && P.gestureUntil > t ? P.gesture : P.idleGesture;
  if (P.state !== 'sit' && !(g && ARMG[g]) && !P.lookAt) return;
  r.root.updateMatrixWorld(true);
  if (P.state === 'sit') sitPose(r);
  if (g && ARMG[g]) ARMG[g](r, t, P);
  if (P.lookAt) { const ang = Math.atan2(P.lookAt.x - P.pos.x, P.lookAt.y - P.pos.y), rel = clamp(((ang - P.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI, -1.1, 1.1); turnBone(r, 'Neck', rel * .55); turnBone(r, 'Head', rel * .4); }
}
function playOnce(P, name) { const r = P.rig; if (r.kind !== 'skin' || !r.acts[name]) return; const a = r.acts[name]; a.reset(); a.setLoop(THREE.LoopOnce, 1); a.setEffectiveWeight(1); a.fadeIn(.25); a.play(); r.onceAct = a; r.onceEnd = clock.elapsedTime + a.getClip().duration - .35; }

/* Personas de respaldo (si no se pueden descargar los modelos) */
const PG = { torso: new THREE.CapsuleGeometry(.155, .36, 4, 12), pelvis: new THREE.CapsuleGeometry(.145, .08, 4, 10), head: new THREE.SphereGeometry(.1, 18, 14), hair: new THREE.SphereGeometry(.108, 18, 10, 0, Math.PI * 2, 0, Math.PI * .56), upper: new THREE.CapsuleGeometry(.052, .24, 4, 8).translate(0, -.16, 0), fore: new THREE.CapsuleGeometry(.045, .22, 4, 8).translate(0, -.14, 0), hand: new THREE.SphereGeometry(.046, 10, 8).scale(1, 1.25, .7).translate(0, -.31, 0), thigh: new THREE.CapsuleGeometry(.075, .32, 4, 8).translate(0, -.22, 0), shin: new THREE.CapsuleGeometry(.058, .33, 4, 8).translate(0, -.22, 0), shoe: new RoundedBoxGeometry(.11, .08, .26, 2, .03).translate(0, -.43, .045) };
const PMAT = new Map(); function pmat(c) { if (!PMAT.has(c)) PMAT.set(c, std({ color: c, roughness: .8 })); return PMAT.get(c); }
function makeProc(o = {}) {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body); const mS = pmat(o.top || mpick(TOPS)), mP = pmat(o.bottom || mpick(BOTS)), mK = pmat('#d6a47e');
  const add = (g, m, p, x = 0, y = 0, z = 0) => { const k = new THREE.Mesh(g, m); k.position.set(x, y, z); k.castShadow = true; p.add(k); return k; };
  add(PG.pelvis, mP, body, 0, .95, 0).scale.set(1, 1, .72); add(PG.torso, mS, body, 0, 1.2, 0).scale.set(1.1, 1, .66);
  const hipL = new THREE.Group(), hipR = new THREE.Group(); hipL.position.set(-.09, .93, 0); hipR.position.set(.09, .93, 0); body.add(hipL, hipR);
  const kneeL = new THREE.Group(), kneeR = new THREE.Group(); kneeL.position.y = kneeR.position.y = -.44;
  for (const [hp, kn] of [[hipL, kneeL], [hipR, kneeR]]) { add(PG.thigh, mP, hp); hp.add(kn); add(PG.shin, mP, kn); add(PG.shoe, pmat('#222'), kn); }
  const neck = new THREE.Group(); neck.position.set(0, 1.5, 0); body.add(neck); add(PG.head, mK, neck, 0, .16, 0).scale.set(1, 1.15, 1.06); add(PG.hair, pmat('#2a2018'), neck, 0, .175, -.008);
  const shL = new THREE.Group(), shR = new THREE.Group(); shL.position.set(-.205, 1.44, 0); shR.position.set(.205, 1.44, 0); body.add(shL, shR);
  const elL = new THREE.Group(), elR = new THREE.Group(); elL.position.y = elR.position.y = -.32;
  for (const [sh, el] of [[shL, elL], [shR, elR]]) { add(PG.upper, mS, sh); sh.add(el); add(PG.fore, mS, el); add(PG.hand, mK, el); }
  const handR = new THREE.Object3D(); handR.position.y = -.31; elR.add(handR);
  const h = o.h || MR(1.62, 1.84); root.scale.setScalar(h / 1.76);
  return { kind: 'proc', root, body, hipL, hipR, kneeL, kneeR, shL, shR, elL, elR, neck, handR, h, casters: [], shadowOn: true, far: false, hipsH: .93 * h / 1.76 };
}
function procAnimate(P) {
  const r = P.rig, s = Math.sin(P.phase), c = Math.cos(P.phase), w = Math.min(P.walkAmt, 1.15);
  if (P.state === 'sit') { r.hipL.rotation.x = r.hipR.rotation.x = -1.48; r.kneeL.rotation.x = r.kneeR.rotation.x = 1.45; return; }
  r.hipL.rotation.x = -s * .5 * w; r.hipR.rotation.x = s * .5 * w; r.kneeL.rotation.x = (Math.max(0, c) * .9 + .06) * w; r.kneeR.rotation.x = (Math.max(0, -c) * .9 + .06) * w;
  r.shL.rotation.set(s * .38 * w, 0, -.07); r.shR.rotation.set(-s * .38 * w, 0, .07); r.elL.rotation.x = r.elR.rotation.x = -.25; r.body.position.y = Math.abs(c) * .03 * w;
}

/* ============================================================
   Red peatonal + sendas peatonales
   ============================================================ */
const NODES = [], EDGEZ = new Map(), EDGEW = new Map();
function node(x, z, o = {}) { NODES.push({ p: new V2(x, z), nb: [], ...o }); return NODES.length - 1; }
function link(a, b, zone = null, w = 1.3) { if (a === b) return; if (!NODES[a].nb.includes(b)) { NODES[a].nb.push(b); NODES[b].nb.push(a); } EDGEW.set(a + '|' + b, w); EDGEW.set(b + '|' + a, w); if (zone !== null) { EDGEZ.set(a + '|' + b, zone); EDGEZ.set(b + '|' + a, zone); } }
function findNode(x, z) { return NODES.findIndex(n => Math.abs(n.p.x - x) < .05 && Math.abs(n.p.y - z) < .05); }
function nodeAt(x, z, o) { const i = findNode(x, z); return i >= 0 ? i : node(x, z, o); }
function buildNetwork() {
  const mx = OSM.memorial[0], mz = OSM.memorial[1], cN = [];
  for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; cN.push(node(mx + Math.cos(a) * 12.8, mz + Math.sin(a) * 12.8)); }
  for (let k = 0; k < 8; k++) link(cN[k], cN[(k + 1) % 8], null, .8);
  const loopPt = k => { const a = k * Math.PI / 4, ca = Math.round(Math.cos(a) * 1e6) / 1e6, sa = Math.round(Math.sin(a) * 1e6) / 1e6; return k % 2 === 0 ? [Math.sign(ca) * LOOP, Math.sign(sa) * LOOP] : [Math.sign(ca) * LOOP, Math.sign(sa) * LOOP]; };
  const lN = [];
  for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, ca = Math.cos(a), sa = Math.sin(a); const x = Math.abs(ca) < .01 ? 0 : Math.sign(ca) * LOOP, z = Math.abs(sa) < .01 ? 0 : Math.sign(sa) * LOOP; lN.push(nodeAt(x, z)); }
  for (let k = 0; k < 8; k++) { link(lN[k], lN[(k + 1) % 8], null, 1.1); link(cN[k], lN[k], null, k % 2 ? 1.2 : 1.5); }
  for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, ca = Math.cos(a), sa = Math.sin(a); const x = Math.abs(ca) < .01 ? 0 : Math.sign(ca) * EP, z = Math.abs(sa) < .01 ? 0 : Math.sign(sa) * EP; link(lN[k], nodeAt(x, z), null, 1.3); }
  const defs = [['x', -41, -1], ['x', -1.1, -1], ['x', 41, -1], ['x', -41, 1], ['x', 41, 1], ['z', -41, 1], ['z', -26.6, 1], ['z', 41, 1], ['z', -41, -1], ['z', 41, -1]];
  for (const [ax, c, s] of defs) {
    let a, b, zone;
    if (ax === 'x') { a = nodeAt(c, s * EP); b = nodeAt(c, s * OW); zone = { x0: c - 1.6, x1: c + 1.6, z0: s < 0 ? -RO : RE, z1: s < 0 ? -RE : RO }; }
    else { a = nodeAt(s * EP, c); b = nodeAt(s * OW, c); zone = { x0: s < 0 ? -RO : RE, x1: s < 0 ? -RE : RO, z0: c - 1.6, z1: c + 1.6 }; }
    CROSS.push({ a, b, zone }); link(a, b, CROSS.length - 1, .9);
  }
  const peri = NODES.map((n, i) => i).filter(i => (Math.abs(Math.abs(NODES[i].p.x) - EP) < .1 && Math.abs(NODES[i].p.y) <= EP + .1) || (Math.abs(Math.abs(NODES[i].p.y) - EP) < .1 && Math.abs(NODES[i].p.x) <= EP + .1));
  const chain = (ids, key) => { const u = [...new Set(ids)].sort((p, q) => NODES[p].p[key] - NODES[q].p[key]); for (let i = 0; i < u.length - 1; i++) link(u[i], u[i + 1], null, .8); };
  chain(peri.filter(i => Math.abs(NODES[i].p.y + EP) < .1), 'x'); chain(peri.filter(i => Math.abs(NODES[i].p.y - EP) < .1), 'x');
  chain(peri.filter(i => Math.abs(NODES[i].p.x + EP) < .1), 'y'); chain(peri.filter(i => Math.abs(NODES[i].p.x - EP) < .1), 'y');
  const outer = (fixed, axis, extra) => { const ids = []; const pt = t => axis === 'x' ? [t, fixed] : [fixed, t]; for (const t of [-BLD, BLD, ...extra]) ids.push(nodeAt(...pt(t))); NODES.forEach((n, i) => { if ((axis === 'x' ? Math.abs(n.p.y - fixed) : Math.abs(n.p.x - fixed)) < .05 && Math.abs(axis === 'x' ? n.p.x : n.p.y) <= BLD + .1) ids.push(i); }); chain(ids, axis === 'x' ? 'x' : 'y'); };
  outer(-OW, 'x', [-30, -17, 18, 30]); outer(OW, 'x', [-20, 10, 33.5]); outer(OW, 'z', [10, 28]); outer(-OW, 'z', [-30, -6, 2.5, 20]);
  const door = (fx, fz, dx, dz) => { const a = findNode(fx, fz); if (a < 0) return; const b = node(fx + dx, fz + dz, { dead: true }); link(a, b, null, .5); };
  door(-1.1, -OW, 0, -6.2); door(OW, -26.6, 2.6, 0); door(33.5, OW, 0, 3.8); door(-30, -OW, 0, -1.6); door(-17, -OW, 0, -1.6); door(18, -OW, 0, -1.6); door(30, -OW, 0, -1.6); door(-20, OW, 0, 1.6); door(10, OW, 0, 1.6); door(OW, 10, 1.6, 0); door(OW, 28, 1.6, 0); door(-OW, -30, -1.6, 0); door(-OW, -6, -1.6, 0); door(-OW, 2.5, -1.6, 0); door(-OW, 20, -1.6, 0);
  for (const [x, z, dx, dz] of [[BLD, -OW, 0, -40], [-BLD, -OW, 0, -40], [BLD, OW, 0, 40], [-BLD, OW, 0, 40], [OW, -BLD, 40, 0], [OW, BLD, 40, 0], [-OW, -BLD, -40, 0], [-OW, BLD, -40, 0]]) { const a = findNode(x, z); if (a >= 0) { const b = node(x + dx, z + dz, { dead: true, far: true }); link(a, b); } }
  for (const x of [-33, -27, -21, -15, -8.5, 6, 12, 18, 24, 30]) SPOTS.push({ x, z: PARKZ, car: null, reserved: false });
}
function pickNext(i, prev) { const nb = NODES[i].nb; if (nb.length === 1) return nb[0]; const opts = nb.filter(n => n !== prev), w = opts.map(n => NODES[n].dead ? (NODES[n].far ? .25 : .35) : 1); let r = Math.random() * w.reduce((a, b) => a + b, 0); for (let k = 0; k < opts.length; k++) { r -= w[k]; if (r <= 0) return opts[k]; } return opts[0]; }

/* ============================================================
   Peatones
   ============================================================ */
const PEDS = [], HIDDEN = [];
let pedId = 0;
class Ped {
  constructor(rig, o = {}) {
    this.rig = rig; this.id = pedId++; this.pos = new V2(); this.goal = new V2(); this.prev = new V2(); this.yaw = 0; this.speed = o.speed || MR(1.05, 1.4); this.stride = o.stride || 1.42;
    this.phase = Math.random() * 6.28; this.walkAmt = 0; this.curSpeed = 0; this.state = 'idle'; this.offset = MR(.35, 1.3); this.from = 0; this.to = 0; this.s = 0; this.waiting = false; this.zone = null; this.ew = 1.3;
    this.gesture = null; this.gestureUntil = 0; this.idleGesture = null; this.lookAt = null; this.faceTarget = null; this.special = o.special || null; this.busy = false; this.hCool = 0; this.visible = true; this.seat = null; this.seatDrop = 0; this.qHidden = false;
    scene.add(rig.root); PEDS.push(this);
  }
  place(x, z, yaw = this.yaw) { this.pos.set(x, z); this.goal.set(x, z); this.prev.set(x, z); this.yaw = yaw; this.sync(); }
  setVisible(v) { this.visible = v; this.rig.root.visible = v && !this.qHidden; }
  startEdge(a, b, s = 0) { this.state = 'walk'; this.from = a; this.to = b; this.s = s; this.waiting = false; this.zone = EDGEZ.get(a + '|' + b) ?? null; this.ew = EDGEW.get(a + '|' + b) ?? 1.3; }
  joinGraph() { let best = 0, bd = 1e9; NODES.forEach((n, i) => { if (n.dead) return; const d = n.p.distanceTo(this.pos); if (d < bd) { bd = d; best = i; } }); this.goto(NODES[best].p, () => this.startEdge(best, pickNext(best, -1))); }
  goto(p, cb, mul = 1) { this.state = 'goto'; this.target = new V2(p.x, p.y); this.onArrive = cb || null; this.gotoSpeed = this.speed * mul; this.faceTarget = null; }
  sitOn(b) {
    this.seat = b; b.occ = this; const fx = Math.sin(b.yaw), fz = Math.cos(b.yaw);
    this.goto(new V2(b.x + fx * .75, b.z + fz * .75), () => { this.state = 'sit'; this.goal.set(b.x + fx * .1, b.z + fz * .1); this.yaw = b.yaw; this.sitUntil = clock.elapsedTime + MR(25, 80); this.idleGesture = Math.random() < .5 ? mpick(['read', 'phone', null]) : null; this.seatDrop = Math.max(0, this.rig.hipsH + .2 - (b.seatY + .1)); });
  }
  standUp() { const b = this.seat; if (b) b.occ = null; this.seat = null; this.idleGesture = null; this.seatDrop = 0; this.state = 'idle'; if (b) this.goal.set(b.x + Math.sin(b.yaw) * .8, b.z + Math.cos(b.yaw) * .8); setTimeout(() => this.joinGraph(), 600); }
  update(dt, t) {
    if (!this.visible) return;
    if (this.state === 'walk') {
      if (this.waiting) { if (crossClear(this.zone)) this.waiting = false; } else this.s += this.speed * dt;
      let A = NODES[this.from].p, B = NODES[this.to].p, L = A.distanceTo(B) || .01;
      if (this.s >= L) {
        this.s -= L; const prev = this.from; this.from = this.to; this.to = pickNext(this.from, prev); this.zone = EDGEZ.get(this.from + '|' + this.to) ?? null; this.ew = EDGEW.get(this.from + '|' + this.to) ?? 1.3;
        if (this.zone !== null && !crossClear(this.zone)) { this.waiting = true; this.s = 0; }
        if (!this.special && !this.busy && Math.random() < .14) { const b = BENCHES.find(b => !b.occ && Math.hypot(b.x - NODES[this.from].p.x, b.z - NODES[this.from].p.y) < 9); if (b) this.sitOn(b); }
        A = NODES[this.from].p; B = NODES[this.to].p; L = A.distanceTo(B) || .01;
      }
      if (this.state === 'walk') { const fx = (B.x - A.x) / L, fz = (B.y - A.y) / L, k = Math.min(this.s, L), off = Math.min(this.offset, this.ew * .8); this.goal.set(A.x + fx * k - fz * off, A.y + fz * k + fx * off); }
    } else if (this.state === 'goto') {
      const dx = this.target.x - this.goal.x, dz = this.target.y - this.goal.y, L = Math.hypot(dx, dz), st = this.gotoSpeed * dt;
      if (L <= st || L < .03) { this.goal.copy(this.target); this.state = 'idle'; const cb = this.onArrive; this.onArrive = null; cb && cb(); } else { this.goal.x += dx / L * st; this.goal.y += dz / L * st; }
    } else if (this.state === 'sit' && !this.special && !this.busy && t > this.sitUntil) this.standUp();
    this.prev.copy(this.pos); this.pos.lerp(this.goal, 1 - Math.exp(-dt * 7));
    const vx = (this.pos.x - this.prev.x) / Math.max(dt, 1e-4), vz = (this.pos.y - this.prev.y) / Math.max(dt, 1e-4), sp = Math.hypot(vx, vz);
    this.curSpeed = lerp(this.curSpeed, sp, 1 - Math.exp(-dt * 6));
    if (this.faceTarget) this.yaw = angLerp(this.yaw, Math.atan2(this.faceTarget.x - this.pos.x, this.faceTarget.y - this.pos.y), 1 - Math.exp(-dt * 6));
    else if (sp > .25 && this.state !== 'sit') this.yaw = angLerp(this.yaw, Math.atan2(vx, vz), 1 - Math.exp(-dt * 7));
    else if (this.state === 'sit' && this.seat) this.yaw = angLerp(this.yaw, this.seat.yaw, 1 - Math.exp(-dt * 6));
    this.walkAmt = lerp(this.walkAmt, this.state === 'sit' ? 0 : clamp(sp / (this.speed * .8), 0, 1.2), 1 - Math.exp(-dt * 8));
    this.phase += sp * dt * (Math.PI * 2 / this.stride);
    this.sync();
    if (this.rig.kind === 'skin') skinAnimate(this, dt, t); else procAnimate(this);
  }
  sync() { this.rig.root.position.set(this.pos.x, pedY(this.pos.x, this.pos.y) - (this.state === 'sit' ? this.seatDrop : 0), this.pos.y); this.rig.root.rotation.y = this.yaw; }
}
function zoneOccupied(zi) {
  const z = CROSS[zi].zone;
  for (const p of PEDS) if (p.visible && p.pos.x > z.x0 - .6 && p.pos.x < z.x1 + .6 && p.pos.y > z.z0 - .3 && p.pos.y < z.z1 + .3) return true;
  if (viewMode === 'walk') { const x = camera.position.x, y = camera.position.z; if (x > z.x0 - .6 && x < z.x1 + .6 && y > z.z0 - .3 && y < z.z1 + .3) return true; }
  return false;
}
function crossClear(zi) {
  if (zi === null || zi === undefined) return true; const z = CROSS[zi].zone, cx = (z.x0 + z.x1) / 2, cz = (z.z0 + z.z1) / 2;
  for (const c of CARS) { if (!c.active || c.mode === 'parked') continue; const p = c.pos; if (p.x > z.x0 - 2.6 && p.x < z.x1 + 2.6 && p.z > z.z0 - 2.6 && p.z < z.z1 + 2.6) return false; const rx = cx - p.x, rz = cz - p.z, ah = rx * c.hx + rz * c.hz, lat = Math.abs(rx * c.hz - rz * c.hx); if (ah > 0 && ah < 5 + c.v * 2.4 && lat < 5 && c.v > .6) return false; }
  return true;
}

/* ============================================================
   Vehículos (sentidos de circulación reales según OSM)
   ============================================================ */
const LANES = [
  { name: 'Constitución', axis: 'x', c: -(RC + LANEOFF), dir: -1 },
  { name: '3 de Febrero', axis: 'x', c: RC + LANEOFF, dir: 1 },
  { name: 'Madero', axis: 'z', c: RC + LANEOFF, dir: -1 },
  { name: 'Sarmiento', axis: 'z', c: -(RC + LANEOFF), dir: 1 }
];
const EXT = 300;
const INTS = []; for (const a of LANES.filter(l => l.axis === 'x')) for (const b of LANES.filter(l => l.axis === 'z')) INTS.push({ x: b.c, z: a.c, owner: null, t: 0 });
const lanePt = (L, t) => L.axis === 'x' ? new V3(t, 0, L.c) : new V3(L.c, 0, t);
class Path {
  constructor(pts) { this.p = pts; this.cum = [0]; for (let i = 1; i < pts.length; i++) this.cum.push(this.cum[i - 1] + pts[i].distanceTo(pts[i - 1])); this.len = this.cum[this.cum.length - 1]; this.i = 0; }
  sample(s, out, tan) { s = clamp(s, 0, this.len); let i = this.i; if (s < this.cum[i]) i = 0; while (i < this.p.length - 2 && this.cum[i + 1] < s) i++; this.i = i; const a = this.p[i], b = this.p[i + 1], L = (this.cum[i + 1] - this.cum[i]) || 1, k = (s - this.cum[i]) / L; out.lerpVectors(a, b, k); if (tan) tan.subVectors(b, a).normalize(); }
  at(s) { s = clamp(s, 0, this.len); let i = 0; while (i < this.p.length - 2 && this.cum[i + 1] < s) i++; const L = (this.cum[i + 1] - this.cum[i]) || 1; return new V3().lerpVectors(this.p[i], this.p[i + 1], (s - this.cum[i]) / L); }
}
function buildRoute(li, startT, maxTurns = 2) {
  let L = LANES[li], t = startT; const pts = [lanePt(L, t)]; let turns = 0;
  for (let guard = 0; guard < 8; guard++) {
    const cross = LANES.filter(o => o.axis !== L.axis).filter(o => (o.c - t) * L.dir > 6.5).sort((a, b) => (a.c - b.c) * L.dir);
    if (!cross.length) { pts.push(lanePt(L, L.dir * EXT)); break; }
    const O = cross[0];
    if (turns < maxTurns && Math.random() < .34) { const r = 6, ip = lanePt(L, O.c), p0 = lanePt(L, O.c - L.dir * r), p2 = lanePt(O, L.c + O.dir * r); pts.push(p0); for (let k = 1; k < 10; k++) { const u = k / 10; pts.push(new V3().addScaledVector(p0, (1 - u) * (1 - u)).addScaledVector(ip, 2 * (1 - u) * u).addScaledVector(p2, u * u)); } pts.push(p2); t = L.c + O.dir * r; L = O; turns++; }
    else t = O.c + L.dir * .1;
  }
  const P = new Path(pts); P.ints = []; P.zones = [];
  for (const I of INTS) { let s0 = null, s1 = null; for (let s = 0; s <= P.len; s += .5) { const q = P.at(s); const inside = Math.abs(q.x - I.x) < 4.6 && Math.abs(q.z - I.z) < 4.6; if (inside && s0 === null) s0 = s; if (inside) s1 = s; } if (s0 !== null) P.ints.push({ I, s0, s1 }); }
  CROSS.forEach((c, zi) => { const z = c.zone; for (let s = 0; s <= P.len; s += .5) { const q = P.at(s); if (q.x > z.x0 - .4 && q.x < z.x1 + .4 && q.z > z.z0 - .4 && q.z < z.z1 + .4) { P.zones.push({ zi, s0: s }); break; } } });
  return P;
}
const CAR_DIMS = { sedan: { L: 4.5, W: 1.8, Hb: .66, Hc: .6, Lc: 2.55, cOff: -.25, wr: .31, wb: 2.65 }, hatch: { L: 3.95, W: 1.74, Hb: .68, Hc: .64, Lc: 2.35, cOff: -.4, wr: .3, wb: 2.45 }, suv: { L: 4.55, W: 1.88, Hb: .84, Hc: .68, Lc: 2.75, cOff: -.3, wr: .36, wb: 2.7 }, pickup: { L: 5.3, W: 1.9, Hb: .88, Hc: .72, Lc: 2.3, cOff: .55, wr: .37, wb: 3.1 }, van: { L: 4.44, W: 1.83, Hb: .95, Hc: 1.0, Lc: 3.9, cOff: -.45, wr: .33, wb: 3.0 } };
const CAR_COLORS = ['#f2f2ee', '#f2f2ee', '#efefea', '#b9bdc0', '#a6abaf', '#c9ccce', '#6d7175', '#4c5155', '#1b1d20', '#151719', '#8a1f22', '#1f3b66', '#2d4a3a', '#c8b99a', '#7a2f2f', '#314e6e', '#d0d4d6'];
const CARG = {};
const MAT_GLASS = std({ color: '#0c1114', metalness: .3, roughness: .05, envMapIntensity: 1.6, side: THREE.DoubleSide }), MAT_TIRE = std({ color: '#151515', roughness: .9 }), MAT_RIM = std({ color: '#9ea2a5', metalness: .85, roughness: .32 }), MAT_TRIM = std({ color: '#1a1c1d', roughness: .6 });
const PAINT = new Map(); function paint(c) { if (!PAINT.has(c)) PAINT.set(c, new THREE.MeshPhysicalMaterial({ color: c, metalness: .45, roughness: .35, clearcoat: 1, clearcoatRoughness: .08 })); return PAINT.get(c); }
const HL_MAT = std({ color: '#f4f2ea', emissive: new THREE.Color('#fff4d8'), emissiveIntensity: .2, roughness: .2 });
const BEAM_MAT = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 });
// siluetas laterales (z hacia adelante, y arriba): techo de atrás hacia adelante; win = ventanilla lateral; ws/rw = índices del parabrisas y la luneta en el techo
const CAR_PROF = {
  sedan: { top: [[-2.25, .42], [-2.27, .8], [-2.18, .98], [-1.35, 1.02], [-.92, 1.41], [.32, 1.44], [1.06, 1.02], [2.08, .88], [2.25, .72], [2.25, .42]], ws: [6, 5], rw: [3, 4], win: [[-1.24, 1.05], [-.9, 1.36], [.3, 1.39], [.96, 1.05]], bp: -.28 },
  hatch: { top: [[-1.97, .42], [-1.99, .95], [-1.9, 1.34], [-1.74, 1.45], [.14, 1.48], [.86, 1.0], [1.8, .86], [1.97, .68], [1.97, .42]], ws: [5, 4], rw: [2, 3], win: [[-1.8, 1.03], [-1.68, 1.38], [.12, 1.42], [.78, 1.03]], bp: -.6 },
  suv: { top: [[-2.27, .48], [-2.29, 1.0], [-2.25, 1.55], [-2.04, 1.66], [.44, 1.68], [1.16, 1.15], [2.1, 1.02], [2.28, .8], [2.27, .48]], ws: [5, 4], rw: [2, 3], win: [[-2.08, 1.18], [-1.96, 1.58], [.4, 1.61], [1.06, 1.18]], bp: -.5 },
  pickup: { top: [[-2.65, .5], [-2.66, 1.1], [-.52, 1.1], [-.46, 1.75], [.84, 1.78], [1.46, 1.2], [2.5, 1.08], [2.66, .86], [2.65, .5]], ws: [5, 4], rw: [2, 3], win: [[-.38, 1.2], [-.38, 1.68], [.8, 1.7], [1.36, 1.2]], bp: .2, bed: [-2.55, -.6] },
  van: { top: [[-2.2, .45], [-2.22, 1.78], [-2.1, 1.85], [.9, 1.86], [1.56, 1.2], [2.1, 1.0], [2.22, .72], [2.2, .45]], ws: [4, 3], rw: null, win: [[.12, 1.22], [.12, 1.74], [.86, 1.76], [1.44, 1.22]], bp: null }
};
function carGeo(kind) {
  if (CARG[kind]) return CARG[kind]; const d = CAR_DIMS[kind], P = CAR_PROF[kind], bt = .05, W = d.W, yb = .24, R = d.wr + .07, NI = g => g.index ? g.toNonIndexed() : g;
  // contorno: techo de atrás hacia adelante, después la base de adelante hacia atrás con los pasaruedas
  const sh = new THREE.Shape(); P.top.forEach(([z, y], i) => i ? sh.lineTo(z, y) : sh.moveTo(z, y));
  const zf = P.top[P.top.length - 1][0], zr = P.top[0][0]; sh.lineTo(zf, yb);
  for (const wz of [d.wb / 2, -d.wb / 2]) { const a0 = Math.asin(clamp((yb - d.wr) / R, -1, 1)); sh.lineTo(wz + R * Math.cos(a0), yb); for (let k = 0; k <= 12; k++) { const a = a0 + (Math.PI - 2 * a0) * k / 12; sh.lineTo(wz + R * Math.cos(a), d.wr + R * Math.sin(a)); } }
  sh.lineTo(zr, yb); sh.lineTo(zr, P.top[0][1]);
  const body = new THREE.ExtrudeGeometry(sh, { depth: W - 2 * bt, bevelEnabled: true, bevelSize: .045, bevelThickness: bt, bevelSegments: 3, curveSegments: 4 });
  body.rotateY(-Math.PI / 2); body.translate(W / 2 - bt, 0, 0);
  const paintG = NI(body);
  // vidrios: laterales, parabrisas y luneta
  const glass = [];
  for (const s of [-1, 1]) {
    const ws = new THREE.Shape(); P.win.forEach(([z, y], i) => i ? ws.lineTo(z, y) : ws.moveTo(z, y));
    const g = new THREE.ShapeGeometry(ws); g.rotateY(-Math.PI / 2); g.translate(s * (W / 2 + .004), 0, 0); glass.push(NI(g));
  }
  const quad = (a, b, inset) => { const [z0, y0] = P.top[a], [z1, y1] = P.top[b], hw = W / 2 - inset, A = [z0 + (z1 - z0) * .06, y0 + (y1 - y0) * .06 + .06], Bq = [z0 + (z1 - z0) * .94, y0 + (y1 - y0) * .94 + .06], g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-hw, A[1], A[0], hw, A[1], A[0], hw, Bq[1], Bq[0], -hw, A[1], A[0], hw, Bq[1], Bq[0], -hw, Bq[1], Bq[0]], 3)); g.computeVertexNormals(); return g; };
  glass.push(quad(P.ws[0], P.ws[1], .16)); if (P.rw) glass.push(quad(P.rw[0], P.rw[1], .2));
  const cabin = mergeGeometries(glass.map(g => { for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); return g; }));
  // detalles oscuros: paragolpes, parrilla, espejos, burletes, manijas, juntas de puertas
  const T = [], B = (w, h, l, x, y, z) => T.push(new THREE.BoxGeometry(w, h, l).translate(x, y, z).toNonIndexed());
  const yF = P.top[P.top.length - 2][1], yR = P.top[1][1];
  B(W + .04, .2, .16, 0, .44, zf + .01); B(W + .04, .2, .16, 0, .44, zr - .01);
  B(W * .46, .16, .04, 0, Math.min(.72, yF - .16), zf + .03);
  const [wz0, wy0] = P.win[0], [wz3] = P.win[3];
  for (const s of [-1, 1]) { B(.2, .12, .09, s * (W / 2 + .07), P.win[3][1] + .1, wz3 - .08); B(.03, .05, W > 0 ? (wz3 - wz0) + .2 : 0, s * (W / 2 + .006), wy0 - .03, (wz0 + wz3) / 2); if (P.bp !== null) { B(.02, P.win[2][1] - wy0, .09, s * (W / 2 + .008), (wy0 + P.win[2][1]) / 2, P.bp); B(.025, .62, .012, s * (W / 2 + .006), wy0 - .36, P.bp + .02); B(.03, .03, .2, s * (W / 2 + .01), wy0 - .16, P.bp + .32); B(.03, .03, .2, s * (W / 2 + .01), wy0 - .16, P.bp - .8); } B(.025, .62, .012, s * (W / 2 + .006), wy0 - .36, wz3 - .05); B(.07, .1, .4, s * (W / 2 + .02), .3, 0); }
  if (P.bed) { B(W - .2, .02, P.bed[1] - P.bed[0], 0, 1.11, (P.bed[0] + P.bed[1]) / 2); }
  const trim = mergeGeometries(T);
  const fl = mergeGeometries([-1, 1].map(s => new THREE.BoxGeometry(.4, .13, .06).translate(s * (W / 2 - .3), yF - .1, zf - .01).toNonIndexed()));
  const rl = mergeGeometries([-1, 1].map(s => new THREE.BoxGeometry(.34, .16, .05).translate(s * (W / 2 - .24), yR - .14, zr + .005).toNonIndexed()));
  const plate = mergeGeometries([new THREE.BoxGeometry(.4, .13, .02).translate(0, .58, zf + .095).toNonIndexed(), new THREE.BoxGeometry(.4, .13, .02).translate(0, Math.max(.62, yR - .3), zr - .015).toNonIndexed()]);
  const wheel = mergeGeometries([new THREE.CylinderGeometry(d.wr, d.wr, .2, 20).rotateZ(Math.PI / 2).toNonIndexed(), new THREE.CylinderGeometry(d.wr * .62, d.wr * .62, .215, 14).rotateZ(Math.PI / 2).toNonIndexed()], true);
  return CARG[kind] = { paintG, cabin, trim, fl, rl, plate, wheel };
}
const MAT_PLATE = (() => { const c = document.createElement('canvas'); c.width = 128; c.height = 40; const g = c.getContext('2d'); g.fillStyle = '#f4f4f0'; g.fillRect(0, 0, 128, 40); g.fillStyle = '#1d3f95'; g.fillRect(0, 0, 128, 9); g.fillStyle = '#111'; g.font = 'bold 22px Arial'; g.textAlign = 'center'; g.fillText('AB 123 CD', 64, 33); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return std({ map: t, roughness: .5 }); })();
function makeCar(kind, color) {
  const d = CAR_DIMS[kind], G = carGeo(kind), root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const add = (g, m, cast = true) => { const x = new THREE.Mesh(g, m); x.castShadow = cast; x.receiveShadow = true; body.add(x); return x; };
  add(G.paintG, paint(color)); add(G.cabin, MAT_GLASS); add(G.trim, MAT_TRIM, false); add(G.fl, HL_MAT, false); add(G.plate, MAT_PLATE, false);
  const rm = std({ color: '#7a1010', emissive: new THREE.Color('#ff1a10'), emissiveIntensity: .3, roughness: .3 }); add(G.rl, rm, false);
  const wheels = [];
  for (const [x, z, front] of [[-d.W / 2 + .2, d.wb / 2, 1], [d.W / 2 - .2, d.wb / 2, 1], [-d.W / 2 + .2, -d.wb / 2, 0], [d.W / 2 - .2, -d.wb / 2, 0]]) { const piv = new THREE.Group(); piv.position.set(x, d.wr, z); root.add(piv); const w = new THREE.Mesh(G.wheel, [MAT_TIRE, MAT_RIM]); w.castShadow = false; piv.add(w); wheels.push({ piv, w, front }); }
  const beam = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 9).rotateX(-Math.PI / 2).translate(0, .03, d.L / 2 + 4.6), BEAM_MAT); beam.renderOrder = 3; beam.visible = false; root.add(beam);
  return { root, body, wheels, rm, d, beam };
}
const CARS = [], ALLCARS = [];
let carId = 0;
class Car {
  constructor(kind = pickKind(), color = mpick(CAR_COLORS)) { this.id = carId++; this.kind = kind; this.rig = makeCar(kind, color); this.len = this.rig.d.L; this.v = 0; this.s = 0; this.path = null; this.active = false; this.mode = 'drive'; this.pos = new V3(); this.hx = 1; this.hz = 0; this.yaw = 0; this.v0 = MR(8, 11); this.brake = 0; this.acc = 0; this.park = null; this.ignorePed = null; this.spot = null; this.tan = new V3(); this.steer = 0; scene.add(this.rig.root); this.rig.root.visible = false; CARS.push(this); ALLCARS.push(this); }
  lights(n) { HL_MAT.emissiveIntensity = .2 + n * 6; BEAM_MAT.opacity = n * .28; this.rig.rm.emissiveIntensity = (.3 + n * 1.6) + this.brake * 4; this.rig.beam.visible = n > .05 && (this.mode === 'drive' || this.mode === 'man'); }
  start(path, s = 0, v = 4) { this.path = path; this.s = s; this.v = v; this.active = true; this.mode = 'drive'; this.decided = false; this.rig.root.visible = true; path.sample(s, this.pos, this.tan); this.hx = this.tan.x; this.hz = this.tan.z; this.yaw = Math.atan2(this.hx, this.hz); this.render(0); }
  release() { for (const I of INTS) if (I.owner === this) I.owner = null; }
  despawn() { this.release(); this.active = false; this.rig.root.visible = false; if (this.park) { this.park.spot.reserved = false; this.park = null; } }
  update(dt, t) {
    if (!this.active || this.mode === 'parked') return;
    if (this.mode === 'man') { this.updateMan(dt, t); return; }
    let gap = 1e9, vl = 0;
    for (const o of CARS) { if (o === this || !o.active || o.mode === 'parked') continue; const rx = o.pos.x - this.pos.x, rz = o.pos.z - this.pos.z, ah = rx * this.hx + rz * this.hz; if (ah <= 0 || ah > 45) continue; if (Math.abs(rx * this.hz - rz * this.hx) > 1.9) continue; const g = ah - (this.len + o.len) / 2; if (g < gap) { gap = g; vl = o.mode === 'man' ? 0 : o.v * (o.hx * this.hx + o.hz * this.hz); } }
    for (const p of PEDS) { if (!p.visible || p === this.ignorePed) continue; const rx = p.pos.x - this.pos.x, rz = p.pos.y - this.pos.z, ah = rx * this.hx + rz * this.hz; if (ah <= 0 || ah > 16) continue; if (Math.abs(rx * this.hz - rz * this.hx) > 1.45) continue; const g = ah - this.len / 2 - 1.0; if (g < gap) { gap = g; vl = 0; } }
    if (viewMode === 'walk') { const rx = camera.position.x - this.pos.x, rz = camera.position.z - this.pos.z, ah = rx * this.hx + rz * this.hz; if (ah > 0 && ah < 16 && Math.abs(rx * this.hz - rz * this.hx) < 1.5) { const g = ah - this.len / 2 - 1.2; if (g < gap) { gap = g; vl = 0; } } }
    const P = this.path, front = this.s + this.len / 2, back = this.s - this.len / 2;
    for (const e of P.ints) { if (back > e.s1 + .5) { if (e.I.owner === this) e.I.owner = null; continue; } if (front < e.s0) { const d = e.s0 - front; if (e.I.owner && e.I.owner !== this) { if (t - e.I.t > 25) e.I.owner = null; else if (d - .3 < gap) { gap = d - .3; vl = 0; } } else if (!e.I.owner && d < 5 + this.v * 1.3) { e.I.owner = this; e.I.t = t; } } else if (!e.I.owner) { e.I.owner = this; e.I.t = t; } }
    for (const z of P.zones) { if (front < z.s0) { const d = z.s0 - front; if (d < 26 && zoneOccupied(z.zi) && d - .8 < gap) { gap = d - .8; vl = 0; } } }
    if (this.park) { const d = this.park.sStop - this.s, gp = d + 2.0; if (gp < gap) { gap = Math.max(.01, gp); vl = 0; } if (d < 1.0 && this.v < .35) { this.beginPark(t); return; } }
    const lim = Math.max(Math.abs(this.pos.x), Math.abs(this.pos.z)) < 62 ? 5.6 : this.v0;
    const a = 1.6, b = 2.6, s0 = 2.0, Tg = 1.1, v = this.v, sStar = s0 + Math.max(0, v * Tg + v * (v - vl) / (2 * Math.sqrt(a * b)));
    let acc = clamp(a * (1 - Math.pow(v / lim, 4) - Math.pow(sStar / Math.max(gap, .05), 2)), -9, a); if (gap < .3) acc = -9;
    this.acc = acc; this.v = Math.max(0, v + acc * dt); this.brake = lerp(this.brake, acc < -.6 || this.v < .05 ? 1 : 0, .2);
    this.s += this.v * dt; if (this.s >= P.len - .2) { this.despawn(); return; }
    P.sample(this.s, this.pos, this.tan); this.hx = this.tan.x; this.hz = this.tan.z; this.render(dt);
  }
  render(dt) {
    const prevYaw = this.yaw, target = Math.atan2(this.hx, this.hz); this.yaw = angLerp(this.yaw, target, dt ? 1 - Math.exp(-dt * 9) : 1);
    const yawRate = dt ? (((this.yaw - prevYaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI) / dt : 0; this.steer = lerp(this.steer, clamp(yawRate * .9 / Math.max(this.v, 1), -.55, .55), .2);
    const r = this.rig; r.root.position.set(this.pos.x, carY(this.pos.x, this.pos.z), this.pos.z); r.root.rotation.y = this.yaw; r.body.rotation.x = lerp(r.body.rotation.x, clamp(-this.acc * .006, -.03, .03), .15);
    for (const w of r.wheels) { w.w.rotation.x += this.v * dt / this.rig.d.wr; if (w.front) w.piv.rotation.y = this.steer; }
    r.rm.emissiveIntensity = (.3 + NIGHT * 1.6) + this.brake * 3.5; r.beam.visible = NIGHT > .05 && (this.mode === 'drive' || this.mode === 'man');
  }
  beginPark() { this.release(); const sp = this.park.spot; this.mode = 'man'; this.man = { t: 0, dur: 4.4, x0: this.pos.x, z0: this.pos.z, x1: sp.x, z1: sp.z, type: 'in' }; }
  beginPullOut() { this.mode = 'man'; this.man = { t: 0, dur: 3.8, x0: this.pos.x, z0: this.pos.z, x1: this.pos.x + CDIR * 6.5, z1: CLANE, type: 'out' }; if (this.spot) { this.spot.car = null; this.spot = null; } }
  updateMan(dt, t) {
    const m = this.man; m.t += dt; const k = clamp(m.t / m.dur, 0, 1), e = smooth(k), px = this.pos.x, pz = this.pos.z;
    this.pos.x = lerp(m.x0, m.x1, k); this.pos.z = lerp(m.z0, m.z1, e);
    const dx = this.pos.x - px, dz = this.pos.z - pz, sp = Math.hypot(dx, dz) / Math.max(dt, 1e-4); this.v = sp; if (sp > .05) { this.hx = dx / Math.hypot(dx, dz); this.hz = dz / Math.hypot(dx, dz); }
    this.brake = k > .85 ? 1 : 0; this.acc = 0; this.render(dt);
    if (k >= 1) {
      if (m.type === 'in') { const sp2 = this.park.spot; this.mode = 'parked'; this.v = 0; this.hx = CDIR; this.hz = 0; this.yaw = Math.atan2(CDIR, 0); this.render(0); this.spot = sp2; sp2.car = this; sp2.reserved = false; this.park = null; this.ignorePed = null; this.leaveAt = t + MR(55, 130); }
      else { this.start(buildRoute(0, this.pos.x), 0, 2.2); this.ignorePed = null; this.decided = true; }
    }
  }
}
function pickKind() { const r = Math.random(); return r < .38 ? 'sedan' : r < .66 ? 'hatch' : r < .82 ? 'suv' : r < .93 ? 'pickup' : 'van'; }
let TARGET_CARS = 14;
function entryClear(L) { const p = lanePt(L, -L.dir * EXT); return !CARS.some(c => c.active && c.pos.distanceTo(p) < 16); }
function spawnCar() { const order = [0, 1, 2, 3].sort(() => Math.random() - .5); for (const li of order) { const L = LANES[li]; if (!entryClear(L)) continue; let car = CARS.find(c => !c.active); if (!car) car = new Car(); car.v0 = MR(8, 11); car.start(buildRoute(li, -L.dir * EXT), 0, 8); return true; } return false; }
function drivingCount() { return CARS.filter(c => c.active && c.mode !== 'parked').length; }
let spawnT = 0;
function updateTraffic(dt, t) { for (const c of CARS) c.update(dt, t); spawnT -= dt; if (spawnT <= 0) { spawnT = MR(1.2, 3.2); if (drivingCount() < TARGET_CARS) spawnCar(); } }
function staticParked(x, z, yaw) { const c = new Car(); c.active = false; c.mode = 'static'; CARS.splice(CARS.indexOf(c), 1); c.rig.root.visible = true; c.rig.root.position.set(x, carY(x, z), z); c.rig.root.rotation.y = yaw; return c; }
function initTraffic() {
  for (const x of [-30, -18, -6, 22, 32]) staticParked(x, RC - PARKOFF, Math.PI / 2);
  for (const z of [-8, 6, 20, 32]) staticParked(RC - PARKOFF, z, Math.PI);
  for (const z of [-32, -18, 8, 24]) staticParked(-(RC - PARKOFF), z, 0);
  for (const sp of SPOTS) if (Math.random() < .55) { const c = new Car(); c.active = true; c.mode = 'parked'; c.pos.set(sp.x, 0, sp.z); c.hx = CDIR; c.hz = 0; c.yaw = Math.atan2(CDIR, 0); c.rig.root.visible = true; c.render(0); c.spot = sp; sp.car = c; c.leaveAt = MR(20, 120); }
  let n = 0, guard = 0;
  while (n < TARGET_CARS - 3 && guard++ < 200) { const li = Math.floor(Math.random() * 4), L = LANES[li], P = buildRoute(li, -L.dir * EXT), s = MR(200, Math.max(210, P.len - 60)), q = P.at(s); if (CARS.some(c => c.active && c.pos.distanceTo(q) < 14)) continue; const car = new Car(); car.start(P, s, MR(3, 6)); n++; }
}

/* ============================================================
   Monedas, globos y etiquetas
   ============================================================ */
const COIN_GEO = new THREE.CylinderGeometry(.06, .06, .012, 16), COIN_MAT = std({ color: '#d8b04a', metalness: .95, roughness: .25, emissive: new THREE.Color('#5a4010'), emissiveIntensity: .4 });
const COINS = [], _hv2 = new V3();
function coin(fromObj, toPed, onDone) { const m = new THREE.Mesh(COIN_GEO, COIN_MAT); scene.add(m); const a = fromObj.isVector3 ? fromObj.clone() : fromObj.rig.handR.getWorldPosition(new V3()); COINS.push({ m, a, to: toPed, t: 0, onDone }); }
function updateCoins(dt) { for (let i = COINS.length - 1; i >= 0; i--) { const c = COINS[i]; c.t += dt / .75; const b = c.to.rig.handR.getWorldPosition(_hv2), k = Math.min(1, c.t); c.m.position.lerpVectors(c.a, b, k); c.m.position.y += Math.sin(k * Math.PI) * .55; c.m.rotation.x += dt * 18; c.m.rotation.z += dt * 7; if (k >= 1) { scene.remove(c.m); COINS.splice(i, 1); c.onDone && c.onDone(); } } }
const labelsEl = $('labels'); let showLabels = true;
const BUBBLES = [];
function say(p, text, dur = 3, kind = '') { if (p.bubble) { p.bubble.el.remove(); BUBBLES.splice(BUBBLES.indexOf(p.bubble), 1); } const el = document.createElement('div'); el.className = 'bubble ' + kind; el.textContent = text; labelsEl.appendChild(el); p.bubble = { el, p, until: clock.elapsedTime + dur }; BUBBLES.push(p.bubble); }
function setG(p, g, dur = 2) { p.gesture = g; p.gestureUntil = clock.elapsedTime + dur; if (g === 'shake') playOnce(p, 'headShake'); if (g === 'give' || g === 'thumb') playOnce(p, 'agree'); }
const TAGS = [];
function tag(p, name, sub, color) { const el = document.createElement('div'); el.className = 'tag'; el.innerHTML = `<i style="background:${color}"></i>${name}<small>${sub}</small>`; labelsEl.appendChild(el); TAGS.push({ el, p }); }
const _pv = new V3();
function placeEl(el, x, y, z, maxD) { _pv.set(x, y, z); const d = camera.position.distanceTo(_pv); _pv.project(camera); if (_pv.z > 1 || d > maxD || Math.abs(_pv.x) > 1.1 || Math.abs(_pv.y) > 1.1) { el.style.display = 'none'; return; } el.style.display = ''; el.style.transform = `translate(${((_pv.x + 1) / 2 * innerWidth).toFixed(1)}px,${((1 - _pv.y) / 2 * innerHeight).toFixed(1)}px) translate(-50%,-100%)`; el.style.opacity = d > maxD * .75 ? (1 - (d - maxD * .75) / (maxD * .25)).toFixed(2) : 1; }
function headTop(p) { return pedY(p.pos.x, p.pos.y) + p.rig.h + (p.state === 'sit' ? -.45 : 0); }
function updateLabels(t) {
  for (let i = BUBBLES.length - 1; i >= 0; i--) { const b = BUBBLES[i]; if (t > b.until || !b.p.visible) { b.el.remove(); BUBBLES.splice(i, 1); b.p.bubble = null; continue; } placeEl(b.el, b.p.pos.x, headTop(b.p) + .35, b.p.pos.y, 95); }
  for (const tg of TAGS) { if (!showLabels) { tg.el.style.display = 'none'; continue; } placeEl(tg.el, tg.p.pos.x, headTop(tg.p) + (tg.p.bubble ? 1.15 : .2), tg.p.pos.y, 240); }
}

/* ============================================================
   Personajes: EL MUDO y EL HORMIGA
   ============================================================ */
const MUDO = { coins: 0, parked: 0, script: null, idle: false, next: 6, status: '' };
const HORM = { coins: 0, asks: 0, script: null, playerCool: 0, status: '' };
const PROMPT = { answer: null };
function* wait(sec) { let t = 0; while (t < sec) t += yield; }
function* walkTo(p, x, z, mul = 1) { let done = false; p.goto(new V2(x, z), () => done = true, mul); let tt = 0; while (!done) { tt += yield; if (tt > 60) return; } }
function setStatus(who, txt) { (who === 'mudo' ? MUDO : HORM).status = txt; }
const MUDO_ARRIVE = ['(señas) ¡Vení, vení, vení…!', '(hace girar el trapo) Dale que entra, dale…', '(señala el lugar libre con el brazo)', '(silbido y señas) ¡Acá, acá hay lugar!'];
const MUDO_STOP = ['(palma en alto) ¡Ahí, cortá!', '(cierra el puño) ¡Listo, ahí quedó!'];
const MUDO_THANKS = ['(mano al pecho: gracias)', '(pulgar arriba y sonrisa)', '(guiña un ojo y guarda la moneda)'];
const MUDO_IDLE = ['(limpia el parabrisas con el trapo)', '(saluda con la cabeza a un vecino)', '(mira para los dos lados de Constitución)'];
const H_LINES = ['¿Tenés una moneda, jefe?', 'Una monedita para comer algo, por favor…', 'Disculpá, ¿te sobra una moneda?', 'Maestro, ¿una monedita para el Hormiga?', '¿Me ayudás con algo? Lo que sea.', 'Para un sanguchito, querido…'];
const H_THANKS = ['Gracias, querido, Dios te bendiga.', 'Gracias, jefe, que andes bien.', '¡Grande! Que tengas buen día.'];
const H_NO = ['Bueno, la próxima será.', 'Está bien, maestro, suerte.', 'Tranqui, otro día.'];
const NPC_GIVE = ['Tomá, Hormiga.', 'Ahí tenés.', 'Dale, tomá.', 'Tomá, ¿alcanza?'];
const NPC_NO = ['No tengo, disculpá.', 'Hoy no, Hormiga.', 'Ando sin cambio, maestro.', 'Uh, no tengo nada.'];
let mudoP, hormP, CLOTH = null;
function newPerson(o = {}) { return HUM.ok ? makeHuman(o) : makeProc(o); }
function buildCharacters() {
  mudoP = new Ped(newPerson({ female: false, h: 1.72, top: '#ff6a10', topGain: 2.1, bottom: '#2d3a55', beard: true, cap: '#1d2433', tone: .82 }), { special: 'mudo', speed: 1.15 });
  mudoP.place(-4, -48.25, Math.PI / 2); mudoP.idleGesture = null;
  // el Hormiga: hombre en situación de calle; campera gastada, gorro de lana, barba y una bolsa
  hormP = new Ped(newPerson({ female: false, h: 1.64, slim: true, top: '#5b4a39', topMix: .85, topGain: 1.7, bottom: '#4a4a40', beard: true, cap: '#3b3a35', beanie: true, tone: .82 }), { special: 'horm', speed: 1.25, stride: 1.05 });
  hormP.place(-8, 24, 0);
  const cm = std({ color: '#b52a22', roughness: .95, side: THREE.DoubleSide }); CLOTH = new THREE.Mesh(new THREE.PlaneGeometry(.32, .42, 3, 4).translate(0, -.21, 0), cm); CLOTH.castShadow = true; scene.add(CLOTH);
  if (hormP.rig.kind === 'skin') { const bag = new THREE.Mesh(new RoundedBoxGeometry(.24, .3, .13, 3, .06).translate(0, -.2, 0), std({ color: '#262826', roughness: .35 })); bag.castShadow = true; hormP.bag = bag; scene.add(bag); }
  tag(mudoP, 'EL MUDO', 'cuidacoches', '#ff8a3d'); tag(hormP, 'EL HORMIGA', 'pide monedas', '#7fd3ff');
  HORM.script = hormigaLoop();
}
function updateProps(t) {
  if (CLOTH && mudoP) { mudoP.rig.handR.getWorldPosition(CLOTH.position); CLOTH.rotation.set(Math.sin(t * 3) * .25 - mudoP.walkAmt * .4, mudoP.yaw, Math.sin(t * 2.2) * .2); }
  if (hormP && hormP.bag) { const lh = hormP.rig.bones.LeftHand; if (lh) { lh.getWorldPosition(hormP.bag.position); hormP.bag.rotation.set(Math.sin(t * 2.6) * .12 * hormP.walkAmt, hormP.yaw, 0); } }
}
function* mudoArrival(car, spot) {
  const P = mudoP; setStatus('mudo', 'Le hace señas a un auto para que estacione');
  yield* walkTo(P, spot.x + CDIR * 3.8, -48.3, 1.7);
  if (car.mode === 'drive') { P.faceTarget = new V2(spot.x - CDIR * 25, CLANE); setG(P, 'wave2', 99); say(P, mpick(MUDO_ARRIVE), 3.6, 'gesture'); let tt = 0; while (car.active && car.mode === 'drive' && car.park) { tt += yield; if (tt > 50) break; } }
  if (!car.active || car.mode === 'drive') { spot.reserved = false; if (car.park) car.park = null; car.ignorePed = null; P.gesture = null; P.faceTarget = null; return; }
  if (car.mode === 'man') { P.faceTarget = new V2(spot.x, spot.z); setG(P, 'stop', 99); say(P, mpick(MUDO_STOP), 2.6, 'gesture'); while (car.mode === 'man') yield; }
  P.faceTarget = new V2(spot.x, spot.z); setG(P, 'thumb', 1.6); MUDO.parked++;
  yield* wait(1.2);
  yield* walkTo(P, spot.x + CDIR * 3.0, -44.8, 1.1);
  const drv = HIDDEN.pop();
  if (drv) {
    drv.place(car.pos.x - CDIR * .3, -44.7, Math.PI / 2); drv.state = 'idle'; drv.busy = true; drv.setVisible(true);
    yield* wait(.6); setStatus('mudo', 'Recibe una moneda del conductor');
    yield* walkTo(drv, P.pos.x - CDIR * .95, P.pos.y, 1);
    drv.faceTarget = P.pos.clone(); P.faceTarget = drv.pos.clone(); yield* wait(.5);
    setG(drv, 'give', 1.3); coin(drv, P, () => { MUDO.coins++; }); say(drv, mpick(['Tomá, cuidámelo.', 'Ahí tenés, en un rato vuelvo.', 'Gracias, flaco.']), 2.4, 'npc');
    yield* wait(1.2); setG(P, 'chest', 2); say(P, mpick(MUDO_THANKS), 2.6, 'gesture');
    yield* wait(.8); drv.faceTarget = null; drv.busy = false; drv.goto(new V2(drv.pos.x, -EP), () => drv.joinGraph());
  }
  yield* wait(1.2); P.gesture = null; P.faceTarget = null;
  yield* walkTo(P, P.pos.x, -48.25);
}
function* mudoDeparture(car) {
  const P = mudoP; setStatus('mudo', 'Ayuda a un vecino a sacar el auto');
  const cands = PEDS.filter(p => !p.special && !p.busy && p.visible && p.state === 'walk' && Math.abs(p.pos.x) < PH && Math.abs(p.pos.y) < PH);
  if (!cands.length) { car.leaveAt = clock.elapsedTime + 20; return; }
  const door = new V2(car.pos.x - CDIR * .3, -44.7); cands.sort((a, b) => a.pos.distanceTo(door) - b.pos.distanceTo(door));
  const drv = cands[0]; drv.busy = true; let arrived = false;
  drv.goto(new V2(door.x, -EP + .6), () => drv.goto(door, () => { arrived = true; }));
  yield* walkTo(P, car.pos.x + CDIR * 3.0, -44.9, 1.2); P.faceTarget = new V2(car.pos.x, -44.7);
  let tt = 0; while (!arrived) { tt += yield; if (tt > 60) { drv.busy = false; drv.joinGraph(); return; } }
  yield* walkTo(P, door.x + CDIR * 1.0, -44.8, 1);
  drv.faceTarget = P.pos.clone(); P.faceTarget = drv.pos.clone(); yield* wait(.4);
  setG(drv, 'give', 1.3); coin(drv, P, () => { MUDO.coins++; }); say(drv, mpick(['Gracias por cuidarlo.', 'Tomá, campeón.', 'Ahí va, gracias.']), 2.4, 'npc');
  yield* wait(1.2); say(P, mpick(MUDO_THANKS), 2.2, 'gesture'); setG(P, 'chest', 1.8);
  yield* wait(.9); drv.faceTarget = null; drv.busy = false; drv.state = 'idle'; drv.setVisible(false); HIDDEN.push(drv);
  setStatus('mudo', 'Frena el tránsito para que salga el auto');
  yield* walkTo(P, car.pos.x + CDIR * 3.0, -48.3, 1.3);
  yield* walkTo(P, car.pos.x - CDIR * 6.8, -49.9, 1.35);
  P.faceTarget = new V2(car.pos.x - CDIR * 40, CLANE); setG(P, 'stop', 99); say(P, '(frena a los autos con la palma en alto)', 3, 'gesture');
  tt = 0; while (!pullOutClear(car)) { tt += yield; if (tt > 30) break; }
  car.ignorePed = P; car.beginPullOut();
  while (car.mode === 'man') yield;
  P.faceTarget = new V2(car.pos.x + CDIR * 30, CLANE); setG(P, 'dale', 2.6); say(P, '(¡dale, dale, salí tranquilo!)', 2.6, 'gesture');
  yield* wait(2.6); P.gesture = null; P.faceTarget = null;
  yield* walkTo(P, P.pos.x, -48.25);
}
function pullOutClear(car) { for (const c of CARS) { if (c === car || !c.active || c.mode === 'parked') continue; if (Math.abs(c.pos.z - CLANE) > 2) continue; const dx = (c.pos.x - car.pos.x) * CDIR; if (dx > -4 && dx < 12) return false; if (dx > -28 && dx <= -4 && c.v > 1) return false; } return true; }
function* mudoIdle() {
  const P = mudoP, r = Math.random();
  if (r < .4) { setStatus('mudo', 'Recorre su cuadra de Constitución'); yield* walkTo(P, MR(-33, 30), -48.25); P.faceTarget = new V2(P.pos.x + (Math.random() < .5 ? -12 : 12), -52); yield* wait(MR(3, 6)); P.faceTarget = null; }
  else if (r < .72) {
    const parked = SPOTS.filter(s => s.car && s.car.mode === 'parked').map(s => s.car); if (!parked.length) { yield* wait(2); return; }
    const car = mpick(parked); setStatus('mudo', 'Le limpia el parabrisas a un auto');
    yield* walkTo(P, car.pos.x + CDIR * 3.0, -48.25); yield* walkTo(P, car.pos.x + CDIR * 3.0, PARKZ); P.faceTarget = new V2(car.pos.x, car.pos.z); setG(P, 'wipe', 6); say(P, MUDO_IDLE[0], 3, 'gesture'); yield* wait(6.2); P.faceTarget = null;
    yield* walkTo(P, P.pos.x, -48.25);
  } else { setStatus('mudo', 'Atento al tránsito'); P.faceTarget = new V2(P.pos.x - CDIR * 30, CLANE); if (Math.random() < .4) say(P, mpick(MUDO_IDLE.slice(1)), 2.6, 'gesture'); yield* wait(MR(4, 7)); P.faceTarget = null; }
}
function mudoUpdate(dt, t) {
  if (GAME.on) return; // JUEGO: mientras se juega el rol, el cuerpo del Mudo lo maneja el jugador
  const free = SPOTS.filter(s => !s.car && !s.reserved);
  if ((!MUDO.script || MUDO.idle) && free.length && t > MUDO.next) {
    MUDO.next = t + 1;
    for (const c of CARS) {
      if (!c.active || c.mode !== 'drive' || c.park || c.kind === 'van' || c.decided) continue; if (Math.abs(c.pos.z - CLANE) > .3 || c.hx * CDIR < .95) continue;
      const sp = free.filter(s => (s.x - c.pos.x) * CDIR > 22 && (s.x - c.pos.x) * CDIR < 90)[0]; if (!sp) continue;
      const sStop = c.s + ((sp.x - CDIR * 4.2) - c.pos.x) * CDIR, q = c.path.at(sStop); if (Math.abs(q.z - CLANE) > .3) continue;
      c.decided = true;
      if (Math.random() < (free.length >= 3 ? .85 : .5)) { c.park = { spot: sp, sStop }; c.ignorePed = mudoP; sp.reserved = true; mudoP.gesture = null; mudoP.faceTarget = null; MUDO.script = mudoArrival(c, sp); MUDO.idle = false; return; }
    }
  }
  if (MUDO.script) { const r = MUDO.script.next(dt); if (r.done) MUDO.script = null; return; }
  const due = SPOTS.find(s => s.car && s.car.mode === 'parked' && t > s.car.leaveAt);
  if (due && free.length < 4 && Math.random() < .5) { MUDO.script = mudoDeparture(due.car); MUDO.idle = false; return; }
  MUDO.script = mudoIdle(); MUDO.idle = true;
}
function playerNear() { return viewMode === 'walk' && hormP.pos.distanceTo(new V2(camera.position.x, camera.position.z)) < 15 && clock.elapsedTime > HORM.playerCool; }
function* hormigaLoop() {
  const H = hormP;
  while (true) {
    setStatus('horm', 'Da vueltas por la plaza buscando a quién pedirle'); H.joinGraph(); let tt = 0; const dur = MR(6, 13);
    while (tt < dur) { tt += yield; if (playerNear()) break; }
    if (playerNear()) { yield* askPlayer(); continue; }
    const t = clock.elapsedTime, cands = PEDS.filter(p => !p.special && !p.busy && p.visible && !p.qHidden && p.hCool < t && Math.abs(p.pos.x) < 46 && Math.abs(p.pos.y) < 46 && p.pos.distanceTo(H.pos) < 32 && (p.state === 'walk' || p.state === 'sit'));
    if (!cands.length) continue;
    cands.sort((a, b) => a.pos.distanceTo(H.pos) - b.pos.distanceTo(H.pos));
    yield* askPed(cands[Math.floor(Math.random() * Math.min(3, cands.length))]);
  }
}
function* askPed(tg) {
  const H = hormP; tg.busy = true; setStatus('horm', tg.state === 'sit' ? 'Se acerca a alguien sentado en un banco' : 'Encara a un vecino que pasa');
  let tt = 0, held = false, prevState = tg.state;
  while (true) {
    let dest;
    if (tg.state === 'sit' && tg.seat) { const b = tg.seat; dest = new V2(b.x + Math.sin(b.yaw) * 1.1, b.z + Math.cos(b.yaw) * 1.1); }
    else { const d = new V2().subVectors(H.pos, tg.pos), L = d.length() || 1; dest = new V2(tg.pos.x + d.x / L * .95, tg.pos.y + d.y / L * .95); }
    if (!held && H.pos.distanceTo(tg.pos) < 4 && tg.state === 'walk') { held = true; prevState = 'walk'; tg.state = 'hold'; tg.goal.copy(tg.pos); }
    if (H.pos.distanceTo(dest) < .25) break;
    H.goto(dest, null, 1.25); tt += yield; if (tt > 25) { if (held) tg.state = prevState; tg.busy = false; tg.hCool = clock.elapsedTime + 30; return; }
  }
  H.state = 'idle'; H.faceTarget = tg.pos.clone(); if (tg.state !== 'sit') tg.faceTarget = H.pos.clone(); tg.lookAt = H.pos.clone();
  setG(H, 'beg', 4); say(H, mpick(H_LINES), 3.4, 'horm'); HORM.asks++;
  yield* wait(2.8);
  if (Math.random() < .5) { setG(tg, 'give', 1.4); say(tg, mpick(NPC_GIVE), 2.4, 'npc'); yield* wait(.5); coin(tg, H, () => { HORM.coins++; }); yield* wait(1.2); say(H, mpick(H_THANKS), 2.6, 'horm'); setG(H, 'chest', 1.6); setStatus('horm', '¡Consiguió una moneda!'); }
  else { setG(tg, 'shake', 2.4); say(tg, mpick(NPC_NO), 2.4, 'npc'); yield* wait(2.3); setG(H, 'shrug', 1.6); say(H, mpick(H_NO), 2.3, 'horm'); setStatus('horm', 'Le dijeron que no; sigue buscando'); }
  yield* wait(1.6);
  tg.faceTarget = null; tg.lookAt = null; if (held && tg.state === 'hold') tg.state = 'walk'; tg.busy = false; tg.hCool = clock.elapsedTime + 120; H.faceTarget = null;
}
function* askPlayer() {
  const H = hormP; setStatus('horm', 'Se te acerca a pedirte una moneda'); let tt = 0;
  while (true) { if (viewMode !== 'walk') return; const pp = new V2(camera.position.x, camera.position.z), d = new V2().subVectors(H.pos, pp), L = d.length(); if (L < 1.6) break; H.goto(new V2(pp.x + d.x / L * 1.3, pp.y + d.y / L * 1.3), null, 1.3); tt += yield; if (tt > 22) { HORM.playerCool = clock.elapsedTime + 30; return; } }
  H.state = 'idle'; H.faceTarget = new V2(camera.position.x, camera.position.z); setG(H, 'beg', 99);
  const line = mpick(H_LINES); say(H, line, 6, 'horm'); $('promptText').textContent = '"' + line + '"'; $('prompt').classList.remove('hidden'); PROMPT.answer = null;
  tt = 0; while (PROMPT.answer === null && tt < 14) { tt += yield; H.faceTarget = new V2(camera.position.x, camera.position.z); }
  $('prompt').classList.add('hidden'); H.gesture = null;
  if (PROMPT.answer === 'give') { const from = camera.position.clone().add(new V3(0, -.45, 0)).addScaledVector(camera.getWorldDirection(new V3()), .5); coin(from, H, () => { HORM.coins++; }); yield* wait(.9); say(H, 'Gracias, querido, Dios te bendiga.', 3, 'horm'); setG(H, 'chest', 1.8); toast('Le diste una moneda al Hormiga'); }
  else if (PROMPT.answer === 'no') { setG(H, 'shrug', 1.6); say(H, mpick(H_NO), 2.6, 'horm'); } else say(H, 'Bueno… otro día, eh.', 2.4, 'horm');
  HORM.asks++; HORM.playerCool = clock.elapsedTime + 50; yield* wait(2.4); H.faceTarget = null;
}
function hormUpdate(dt) { if (HORM.script) HORM.script.next(dt); }
$('pGive').onclick = () => PROMPT.answer = 'give'; $('pNo').onclick = () => PROMPT.answer = 'no';

/* ============================================================
   Vecinos, palomas y estatua
   ============================================================ */
function personOpts() { const female = Math.random() < .4; return { female, beard: Math.random() < .35, bald: Math.random() < .25, cap: !female && Math.random() < .12 ? mpick(['#1d2a44', '#b23a2e', '#e8e4da']) : null }; }
function spawnPeds(n) {
  const edges = []; NODES.forEach((nd, i) => nd.nb.forEach(j => { if (i < j && !EDGEZ.has(i + '|' + j) && !nd.dead && !NODES[j].dead) edges.push([i, j]); }));
  for (let k = 0; k < n; k++) { const o = personOpts(), p = new Ped(newPerson(o), { speed: MR(1.05, 1.45) }); const [a, b] = edges[Math.floor(Math.random() * edges.length)], L = NODES[a].p.distanceTo(NODES[b].p); p.startEdge(a, b, Math.random() * L); const A = NODES[a].p, B = NODES[b].p, s = p.s / L; p.place(lerp(A.x, B.x, s), lerp(A.y, B.y, s), Math.atan2(B.x - A.x, B.y - A.y)); }
  for (const b of BENCHES.filter(b => !b.occ).sort(() => Math.random() - .5).slice(0, 7)) { const p = new Ped(newPerson(personOpts()), {}); const fx = Math.sin(b.yaw), fz = Math.cos(b.yaw); p.place(b.x + fx * .1, b.z + fz * .1, b.yaw); b.occ = p; p.seat = b; p.state = 'sit'; p.sitUntil = MR(15, 140); p.idleGesture = mpick(['read', 'phone', null, null]); p.seatDrop = Math.max(0, p.rig.hipsH + .2 - (b.seatY + .1)); }
  for (const [cx, cz] of [[6, -20], [-20, 7], [24, -56.2]]) for (let k = 0; k < 3; k++) { const a = k / 3 * 6.283 + .5, p = new Ped(newPerson(personOpts()), {}); p.place(cx + Math.cos(a) * .8, cz + Math.sin(a) * .8); p.faceTarget = new V2(cx, cz); p.state = 'idle'; p.idleGesture = Math.random() < .5 ? 'talk' : null; p.chat = true; }
  for (let k = 0; k < 4; k++) { const p = new Ped(newPerson(personOpts()), {}); p.place(0, -48); p.setVisible(false); HIDDEN.push(p); }
}
let PIG = null;
function buildPigeons(root) {
  const bodyG = mergeGeometries([new THREE.SphereGeometry(.11, 10, 8).scale(1, .9, 1.55).toNonIndexed(), new THREE.SphereGeometry(.062, 8, 6).translate(0, .1, .15).toNonIndexed(), new THREE.ConeGeometry(.018, .05, 5).rotateX(Math.PI / 2).translate(0, .095, .23).toNonIndexed(), new THREE.BoxGeometry(.12, .02, .16).translate(0, .02, -.21).toNonIndexed()]);
  const wingG = new THREE.PlaneGeometry(.3, .14).translate(.15, 0, 0).rotateX(-Math.PI / 2);
  const n = 30, bm = new THREE.InstancedMesh(bodyG, std({ roughness: .8 }), n), wm = new THREE.InstancedMesh(wingG, std({ color: '#8d929a', roughness: .8, side: THREE.DoubleSide }), n * 2);
  bm.castShadow = true; root.add(bm, wm);
  const data = []; for (let i = 0; i < n; i++) { const a = MR(0, 6.28), r = MR(6, 13); data.push({ x: Math.cos(a) * r, z: Math.sin(a) * r, y: .21, yaw: MR(0, 6.28), st: 'ground', t: MR(0, 3), peck: 0, hop: 0 }); bm.setColorAt(i, new THREE.Color(mpick(['#7d838c', '#8e939a', '#6c727b', '#9aa0a6', '#c9c6c0', '#6b5a4c']))); }
  PIG = { bm, wm, data };
}
const _pm = new THREE.Matrix4();
function updatePigeons(dt, t) {
  if (!PIG) return; const { bm, wm, data } = PIG;
  data.forEach((d, i) => {
    if (d.st === 'ground') {
      d.t -= dt; d.peck = Math.max(0, d.peck - dt * 3); if (d.t < 0) { d.t = MR(.4, 2.2); if (Math.random() < .5) { d.yaw += MR(-1, 1); d.hop = .35; } else d.peck = 1; }
      if (d.hop > 0) { const st = Math.min(d.hop, dt * 1.2); d.x += Math.sin(d.yaw) * st; d.z += Math.cos(d.yaw) * st; d.hop -= st; }
      let threat = false; for (const p of PEDS) if (p.visible && Math.abs(p.pos.x - d.x) < 2.3 && Math.abs(p.pos.y - d.z) < 2.3) { threat = true; break; }
      if (viewMode === 'walk' && Math.hypot(camera.position.x - d.x, camera.position.z - d.z) < 3) threat = true;
      if (threat) { const a = MR(0, 6.28), r = MR(6, 13); d.st = 'fly'; d.fly = { x0: d.x, z0: d.z, x1: Math.cos(a) * r, z1: Math.sin(a) * r, t: 0, dur: MR(2.2, 3.4), h: MR(3, 6) }; d.yaw = Math.atan2(d.fly.x1 - d.x, d.fly.z1 - d.z); }
      d.y = .21 + (d.hop > 0 ? Math.abs(Math.sin(d.hop * 9)) * .05 : 0);
    } else { const f = d.fly; f.t += dt / f.dur; const k = Math.min(1, f.t); d.x = lerp(f.x0, f.x1, k); d.z = lerp(f.z0, f.z1, k); d.y = .21 + Math.sin(k * Math.PI) * f.h; if (k >= 1) { d.st = 'ground'; d.t = 1; } }
    _q.setFromEuler(_e.set(d.peck * .6, d.yaw, 0)); _pm.compose(_p.set(d.x, d.y, d.z), _q, _s.set(1, 1, 1)); bm.setMatrixAt(i, _pm);
    const flap = d.st === 'fly' ? Math.sin(t * 28 + i) * .9 : 0, show = d.st === 'fly' ? 1 : .001;
    for (const s of [-1, 1]) { _q.setFromEuler(_e.set(0, d.yaw + (s < 0 ? Math.PI : 0), s * flap * (s < 0 ? -1 : 1), 'YXZ')); _pm.compose(_p.set(d.x, d.y + .05, d.z), _q, _s.set(show, 1, show)); wm.setMatrixAt(i * 2 + (s < 0 ? 0 : 1), _pm); }
  });
  bm.instanceMatrix.needsUpdate = true; wm.instanceMatrix.needsUpdate = true;
}
function buildStatue() {
  const bronze = std({ color: '#e6e1d6', metalness: 0, roughness: .62 }), x = OSM.memorial[0], z = OSM.memorial[1]; // mármol blanco (Street View)
  if (HUM.ok) {
    const r = makeHuman({ female: false, h: 2.7, beard: true, noHair: true }); r.inner.traverse(m => { if (m.isMesh) { m.material = bronze; m.castShadow = true; } });
    r.acts.idle.time = .3; r.acts.walk.setEffectiveWeight(0); r.mixer.update(0); r.root.position.set(x, .212 + 5.82, z); r.root.rotation.y = Math.atan2(CDIR * 0 + .2, -1); scene.add(r.root); r.root.updateMatrixWorld(true);
    aim(r, 'RightArm', 'RightForeArm', sR * .35, -.45, .7); aim(r, 'RightForeArm', 'RightHand', sR * .15, -.1, 1);
    return;
  }
  const r = makeProc({ h: 2.7 }); r.root.traverse(o => { if (o.isMesh) o.material = bronze; }); r.root.position.set(x, .212 + 5.82, z); scene.add(r.root);
}

// ==== JUEGO: roles y cuidacoches ====
/* Capa jugable (gap G011, diseño en docs/GAME.md). Todo el código del juego vive en este bloque para que, al partir main.js,
   pase entero a src/game/. Afuera de acá solo hay enganches de una línea marcados con "// JUEGO:".
   - El rol es una ficha de datos: data/roles/<rol>.json (objetivos, acciones, recursos, ritmo, textos). Se baja recién al jugar.
   - El jugador maneja el cuerpo del Mudo (mudoP): mientras dura el rol se pausa su rutina autónoma (mudoUpdate) y las corrutinas
     del juego (también function*) usan las mismas piezas que él: wait, walkTo, setG, say, coin.
   - Los autos son los de siempre (clase Car): para que estacionen se les asigna car.park = { spot, sStop }, igual que hace el Mudo,
     y para que salgan se usa car.beginPullOut() + pullOutClear().
   - Sin ?rol=… en la URL ni el botón "Jugar" del panel, nada de esto corre: GAME.on queda en false. */
const GAME = { on: false, playing: false, rol: null, R: null, t: 0, left: 0, propinas: 0, rep: 50, autos: 0, justos: 0, salidas: 0, abandonos: 0, perdidos: 0, noPagaron: 0, scripts: [], buscan: [], salen: [], tagged: new Set(), peds: new Set(), guide: null, lock: 0, ended: null, feed: [], nextCar: 0, nextLeave: 0, scanT: 0, hudT: 0, ui: null, tagHTML: null };
const gR = a => Array.isArray(a) ? MR(a[0], a[1]) : a;
const gTxt = k => { const v = GAME.R.textos[k]; return Array.isArray(v) ? mpick(v) : v; };
const gPlata = n => '$' + Math.round(n).toLocaleString('es-AR');
const gLibres = () => SPOTS.filter(s => !s.car && !s.reserved);
const gDist = (c, P) => Math.hypot(c.pos.x - P.pos.x, c.pos.z - P.pos.y);
function gLog(msg, kind = '') { GAME.feed.unshift({ msg, kind, t: GAME.t }); GAME.feed.length = Math.min(GAME.feed.length, 4); GAME.hudT = 0; }
function gRep(d, why) { if (!d) return; GAME.rep = clamp(GAME.rep + d, GAME.R.recursos.reputacion.min, GAME.R.recursos.reputacion.max); gLog(`Reputación ${d > 0 ? '+' : ''}${d} · ${why}`, d > 0 ? 'bien' : 'mal'); }
function gTip(mult) { const P = GAME.R.propina; return Math.max(50, Math.round(P.base * mult * (1 + MR(-P.variacion, P.variacion)) / 50) * 50); }
function gPaga(extra = 1) { const P = GAME.R.propina; return Math.random() < clamp((P.probBase + GAME.rep / 100 * P.probPorRep) * extra, .05, .97); }
function gPagar(from, monto, why) { coin(from, mudoP, () => { if (!GAME.on) return; GAME.propinas += monto; gLog(`+${gPlata(monto)} · ${why}`, 'plata'); }); }

// --- Carteles flotantes sobre los autos (BUSCA LUGAR, SE VA…) ---
function gCarTag(car, txt, k) { if (!car.gTag) { const el = document.createElement('div'); el.className = 'gtag'; labelsEl.appendChild(el); car.gTag = el; GAME.tagged.add(car); } car.gTag.textContent = txt; car.gTag.dataset.k = k; }
function gCarUntag(car) { if (car.gTag) { car.gTag.remove(); car.gTag = null; } GAME.tagged.delete(car); }

// --- Autos que buscan lugar ---
function gPasaPorLaCuadra(path, s, x) { const q = path.at(s + (GAME.R.zona.x0 - x) * CDIR); return Math.abs(q.z - CLANE) < .3; }
function gMarcar(c) { c.decided = true; c.gBusca = { t0: GAME.t, guiado: false }; GAME.buscan.push(c); gCarTag(c, gTxt('tagBusca'), 'busca'); }
function gBuscar() {
  const R = GAME.R; if (GAME.buscan.length >= R.ritmo.maxBuscando || !gLibres().length) return;
  for (const c of CARS) {
    if (!c.active || c.mode !== 'drive' || c.park || c.gBusca || c.decided || c.kind === 'van') continue;
    if (Math.abs(c.pos.z - CLANE) > .3 || c.hx * CDIR < .95 || (c.pos.x - R.zona.x1) * CDIR > -4 || (c.pos.x - R.zona.x1) * CDIR < -40) continue;
    c.decided = true; if (gPasaPorLaCuadra(c.path, c.s, c.pos.x) && Math.random() < R.ritmo.probBuscaLugar) { gMarcar(c); return; }
  }
}
/** Trae un auto por Constitución (sentido real, hacia −x) que viene buscando lugar. Devuelve el auto o null si la entrada está ocupada. */
function gSpawnBuscador() {
  const L = LANES[0], P = buildRoute(0, -L.dir * EXT), xIni = GAME.R.zona.x1 + 60; let s = 0;
  for (; s < P.len; s += 2) { const q = P.at(s); if ((q.x - xIni) * CDIR >= 0 && Math.abs(q.z - CLANE) < .3) break; }
  if (s >= P.len || !gPasaPorLaCuadra(P, s, xIni)) return null;
  const q = P.at(s); if (CARS.some(c => c.active && c.pos.distanceTo(q) < 16)) return null;
  const car = CARS.find(c => !c.active && c.kind !== 'van' && !c.gTag) || new Car(mpick(['sedan', 'hatch', 'suv']));
  car.v0 = MR(8, 10); car.start(P, s, 5); gMarcar(car); return car;
}
function gLimpiarBuscan() {
  for (let i = GAME.buscan.length - 1; i >= 0; i--) {
    const c = GAME.buscan[i]; if (c.gBusca && c.gBusca.guiado) { GAME.buscan.splice(i, 1); continue; }
    const paso = (c.pos.x - GAME.R.zona.x0) * CDIR > 0;
    if (!c.active || c.mode !== 'drive' || paso) { if (c.active && paso) { GAME.perdidos++; gLog(gTxt('perdido'), 'mal'); } gCarUntag(c); delete c.gBusca; GAME.buscan.splice(i, 1); }
  }
}

// --- Acción contextual (E / Espacio / botón redondo) ---
function gSenaCand() {
  const P = mudoP, A = GAME.R.acciones.sena; if (P.pos.y < A.zMin || P.pos.y > A.zMax) return null;
  const free = gLibres().filter(s => Math.abs(s.x - P.pos.x) < A.radioLugar).sort((a, b) => Math.abs(a.x - P.pos.x) - Math.abs(b.x - P.pos.x));
  for (const c of GAME.buscan) {
    if (c.gBusca.guiado || c.mode !== 'drive' || c.park) continue; const ah = (P.pos.x - c.pos.x) * CDIR; if (ah < A.distAuto[0] || ah > A.distAuto[1]) continue;
    for (const sp of free) { if ((sp.x - c.pos.x) * CDIR < A.margenFrenado) continue; const sStop = c.s + ((sp.x - CDIR * 4.2) - c.pos.x) * CDIR; if (Math.abs(c.path.at(sStop).z - CLANE) > .3) continue; return { car: c, spot: sp, sStop }; }
  }
  return null;
}
function gContexto() {
  if (!GAME.playing || GAME.lock > 0) return null;
  const P = mudoP, A = GAME.R.acciones, g = GAME.guide;
  if (g && g.car.mode === 'man' && g.cut === null) return { k: 'cortar', txt: A.cortar.texto };
  for (const c of GAME.salen) if (c.gSale.estado === 'esperando' && !c.gSale.ayuda && gDist(c, P) < A.ayudarSalir.radio) return { k: 'salir', car: c, txt: A.ayudarSalir.texto };
  const s = gSenaCand(); if (s) return { k: 'sena', ...s, txt: A.sena.texto };
  for (const sp of SPOTS) { const c = sp.car; if (c && c.mode === 'parked' && !c.gLimpio && !c.gSale && gDist(c, P) < A.limpiar.radio) return { k: 'limpiar', car: c, txt: A.limpiar.texto }; }
  if (GAME.buscan.some(c => !c.gBusca.guiado)) return { k: 'nada', txt: A.sinLugar.texto };
  return { k: 'nada', txt: A.nada.texto };
}
function gAccion() {
  const c = gContexto(); if (!c) return 'nada'; const P = mudoP;
  if (c.k === 'cortar') {
    const g = GAME.guide, k = g.car.man.t / g.car.man.dur, ok = k >= GAME.R.acciones.cortar.ventana[0]; g.cut = k;
    setG(P, 'stop', 1.6); say(P, gTxt('cortar'), 2, 'gesture'); gLog(gTxt(ok ? 'cortarJusto' : 'cortarTemprano'), ok ? 'bien' : 'mal');
  } else if (c.k === 'salir') { c.car.gSale.ayuda = true; P.faceTarget = new V2(c.car.pos.x, c.car.pos.z); }
  else if (c.k === 'sena') {
    const { car, spot, sStop } = c; car.park = { spot, sStop }; spot.reserved = true; car.gBusca.guiado = true;
    gCarTag(car, gTxt('tagGuiado'), 'guiado'); P.faceTarget = new V2(car.pos.x, car.pos.z); setG(P, 'wave2', 3.5); say(P, gTxt('sena'), 3, 'gesture');
    GAME.scripts.push(gLlegada(car, spot));
  } else if (c.k === 'limpiar') GAME.scripts.push(gLimpiar(c.car));
  else { setG(P, 'wave2', 1.2); say(P, gTxt('senaVacia'), 2, 'gesture'); }
  return c.k;
}

// --- Corrutinas del rol (mismo estilo que mudoArrival / mudoDeparture, pero el que camina es el jugador) ---
function* gLlegada(car, spot) {
  const P = mudoP, R = GAME.R; let tt = 0;
  while (car.active && car.mode === 'drive' && car.park) { tt += yield; if (tt > 45) break; }
  if (!car.active || car.mode === 'drive') { spot.reserved = false; car.park = null; gCarUntag(car); delete car.gBusca; return; }
  gCarTag(car, gTxt('tagManiobra'), 'guiado'); GAME.guide = { car, spot, cut: null };
  while (car.mode === 'man') yield;
  const g = GAME.guide; GAME.guide = null; gCarUntag(car); delete car.gBusca; P.faceTarget = null;
  const cerca = P.pos.distanceTo(new V2(spot.x, spot.z)) < R.acciones.cortar.radio;
  const cal = !cerca ? 'lejos' : g.cut === null ? 'normal' : g.cut >= R.acciones.cortar.ventana[0] ? 'justo' : 'temprano';
  GAME.autos++; if (cal === 'justo') GAME.justos++; gRep(R.reputacion[cal], gTxt('cal_' + cal));
  const mult = R.propina.multCalidad[cal];
  yield* wait(.8);
  const drv = HIDDEN.pop();
  if (!drv) { if (mult > 0 && gPaga()) gPagar(new V3(car.pos.x, 1.2, car.pos.z), gTip(mult), 'propina'); return; }
  GAME.peds.add(drv); drv.place(car.pos.x - CDIR * .3, -44.7, Math.PI / 2); drv.state = 'idle'; drv.busy = true; drv.setVisible(true);
  yield* wait(.6);
  if (mult > 0 && P.pos.distanceTo(drv.pos) < R.acciones.cobrar.radio) {
    const d = new V2().subVectors(drv.pos, P.pos).normalize(); yield* walkTo(drv, P.pos.x + d.x * .95, P.pos.y + d.y * .95, 1.1);
    drv.faceTarget = P.pos.clone(); yield* wait(.4);
    if (gPaga(cal === 'temprano' ? .75 : 1)) { setG(drv, 'give', 1.3); say(drv, gTxt('conductorPaga'), 2.4, 'npc'); gPagar(drv, gTip(mult), cal === 'justo' ? 'propina (¡quedó perfecto!)' : 'propina'); yield* wait(1.2); setG(P, 'chest', 2); say(P, gTxt('gracias'), 2.4, 'gesture'); }
    else { setG(drv, 'shake', 2); say(drv, gTxt('conductorNoPaga'), 2.4, 'npc'); GAME.noPagaron++; gLog('El conductor no te dio nada', 'mal'); yield* wait(1.4); setG(P, 'shrug', 1.4); }
  } else { say(drv, gTxt('conductorSolo'), 2.4, 'npc'); gLog('El conductor se fue sin pagar: no estabas cerca', 'mal'); }
  yield* wait(.8); drv.faceTarget = null; drv.busy = false; GAME.peds.delete(drv); drv.goto(new V2(drv.pos.x, -EP), () => drv.joinGraph());
}
function gProgramarSalida() {
  if (GAME.salen.length >= GAME.R.ritmo.maxSaliendo) return false;
  const P = mudoP, cands = SPOTS.filter(s => s.car && s.car.mode === 'parked' && !s.car.gSale); if (!cands.length) return false;
  cands.sort((a, b) => Math.abs(a.x - P.pos.x) - Math.abs(b.x - P.pos.x)); // preferir uno a distancia caminable, pero no siempre el más cercano
  const car = cands[Math.floor(Math.random() * Math.min(4, cands.length))].car, door = new V2(car.pos.x - CDIR * .3, -44.7);
  // el dueño: un vecino que pasea cerca (como en mudoDeparture) o, si no hay, uno de los ocultos que aparece por la vereda
  const near = PEDS.filter(p => !p.special && !p.busy && p.visible && !p.qHidden && p.state === 'walk' && p.pos.distanceTo(door) < 24).sort((a, b) => a.pos.distanceTo(door) - b.pos.distanceTo(door))[0];
  const own = near || HIDDEN.pop(); if (!own) return false;
  GAME.peds.add(own); car.gSale = { estado: 'viene', ayuda: false, own }; GAME.salen.push(car); gCarTag(car, gTxt('tagSale'), 'sale');
  GAME.scripts.push(gSalida(car, own, !near)); return true;
}
function* gSalida(car, own, oculto) {
  const P = mudoP, R = GAME.R, S = car.gSale, door = new V2(car.pos.x - CDIR * .3, -44.7);
  own.busy = true; if (oculto) { own.place(door.x + (Math.random() < .5 ? -1 : 1) * MR(6, 10), -44.6, 0); own.state = 'idle'; own.setVisible(true); }
  else yield* walkTo(own, door.x, -EP + .6, 1.15);
  yield* walkTo(own, door.x, door.y, 1); own.faceTarget = new V2(car.pos.x, car.pos.z); S.estado = 'esperando'; say(own, gTxt('duenoLlega'), 2.6, 'npc');
  let tt = 0; while (!S.ayuda && tt < R.acciones.ayudarSalir.espera) tt += yield;
  if (S.ayuda) {
    S.estado = 'ayudando'; GAME.salidas++; own.faceTarget = P.pos.clone(); yield* wait(.4);
    if (gPaga()) { setG(own, 'give', 1.3); say(own, gTxt('duenoPaga'), 2.4, 'npc'); gPagar(own, gTip(R.propina.multSalida), 'lo ayudaste a salir'); }
    else { say(own, gTxt('duenoNoPaga'), 2.4, 'npc'); GAME.noPagaron++; }
    gRep(R.reputacion.ayudaSalida, 'ayudaste a salir'); yield* wait(1.4);
    setG(P, 'stop', 6); say(P, gTxt('frenar'), 2.6, 'gesture');
  } else { S.estado = 'solo'; GAME.abandonos++; say(own, gTxt('duenoSolo'), 2.6, 'npc'); gRep(R.reputacion.abandonaSalida, 'nadie lo ayudó a salir'); yield* wait(1.8); }
  own.faceTarget = null; own.busy = false; own.state = 'idle'; own.setVisible(false); HIDDEN.push(own); GAME.peds.delete(own);
  gCarTag(car, gTxt('tagSaliendo'), 'sale');
  tt = 0; while (!pullOutClear(car)) { tt += yield; if (tt > 30) break; }
  car.ignorePed = S.ayuda ? P : null; car.beginPullOut();
  while (car.mode === 'man') yield;
  if (S.ayuda) { setG(P, 'dale', 2.2); say(P, gTxt('dale'), 2.2, 'gesture'); }
  gCarUntag(car); delete car.gSale; car.gLimpio = false; const i = GAME.salen.indexOf(car); if (i >= 0) GAME.salen.splice(i, 1);
}
function* gLimpiar(car) {
  const P = mudoP, A = GAME.R.acciones.limpiar; GAME.lock = 1; car.gLimpio = true; P.goal.copy(P.pos);
  P.faceTarget = new V2(car.pos.x, car.pos.z); setG(P, 'wipe', A.duracionSeg); say(P, gTxt('limpiar'), 2.6, 'gesture');
  yield* wait(A.duracionSeg); P.faceTarget = null; GAME.lock = 0; gRep(GAME.R.reputacion.limpiar, 'parabrisas limpio');
}

// --- Movimiento del jugador: WASD / flechas / pad, relativo a la cámara (que sigue al personaje) ---
function gMover(dt) {
  if (viewMode === 'walk' || GAME.lock > 0) return;
  const K = walk.keys, f = (K.w || K.arrowup ? 1 : 0) - (K.s || K.arrowdown ? 1 : 0), st = (K.d || K.arrowright ? 1 : 0) - (K.a || K.arrowleft ? 1 : 0); if (!f && !st) return;
  const P = mudoP, Z = GAME.R.zona, dir = new V3().subVectors(controls.target, camera.position); dir.y = 0; dir.normalize();
  let mx = dir.x * f - dir.z * st, mz = dir.z * f + dir.x * st; const L = Math.hypot(mx, mz) || 1, sp = (K.shift ? 3.6 : 2.1) * dt; mx = mx / L * sp; mz = mz / L * sp;
  if (P.state !== 'idle') { P.state = 'idle'; P.goal.copy(P.pos); } P.faceTarget = null;
  const nx = clamp(P.goal.x + mx, Z.x0, Z.x1), nz = clamp(P.goal.y + mz, Z.z0, Z.z1);
  if (!walkBlocked(nx, P.goal.y)) P.goal.x = nx; if (!walkBlocked(P.goal.x, nz)) P.goal.y = nz;
}

// --- Bucle del rol (enganchado en loop() y simStep) ---
function gameUpdate(dt, t) {
  if (!GAME.on) return;
  for (let i = GAME.scripts.length - 1; i >= 0; i--) if (GAME.scripts[i].next(dt).done) GAME.scripts.splice(i, 1);
  for (const c of GAME.tagged) if (c.gTag) placeEl(c.gTag, c.pos.x, 2.4, c.pos.z, 150);
  if (GAME.playing) {
    const R = GAME.R; GAME.t += dt; GAME.left = Math.max(0, R.duracionSeg - GAME.t);
    gMover(dt);
    GAME.scanT -= dt; if (GAME.scanT <= 0) { GAME.scanT = 1; gBuscar(); }
    if (GAME.t > GAME.nextCar) { GAME.nextCar = GAME.t + (GAME.buscan.length < R.ritmo.maxBuscando && gLibres().length && gSpawnBuscador() ? gR(R.ritmo.llegadaCadaSeg) : 2); }
    if (GAME.t > GAME.nextLeave) GAME.nextLeave = GAME.t + (gLibres().length < 5 && gProgramarSalida() ? gR(R.ritmo.salidaCadaSeg) : 4);
    gLimpiarBuscan();
    if (GAME.left <= 0) gameEnd('tiempo'); else if (GAME.rep <= R.fracaso.reputacionMin) gameEnd('reputacion');
  }
  GAME.hudT -= dt; if (GAME.hudT <= 0) { GAME.hudT = .1; gHUD(); }
}
function gState() {
  const g = GAME.guide, c = GAME.playing ? gContexto() : null;
  return { on: GAME.on, playing: GAME.playing, rol: GAME.rol, t: +GAME.t.toFixed(1), left: +GAME.left.toFixed(1), propinas: GAME.propinas, rep: GAME.rep, autos: GAME.autos, justos: GAME.justos, salidas: GAME.salidas, abandonos: GAME.abandonos, perdidos: GAME.perdidos, noPagaron: GAME.noPagaron,
    buscando: GAME.buscan.map(c => ({ id: c.id, x: +c.pos.x.toFixed(1), guiado: c.gBusca.guiado })), saliendo: GAME.salen.map(c => ({ id: c.id, x: +c.pos.x.toFixed(1), z: +c.pos.z.toFixed(1), estado: c.gSale.estado })),
    guia: g ? { car: g.car.id, fase: g.car.mode, k: g.car.mode === 'man' ? +(g.car.man.t / g.car.man.dur).toFixed(2) : 0, cut: g.cut } : null,
    contexto: c && c.k, jugador: mudoP ? { x: +mudoP.pos.x.toFixed(1), z: +mudoP.pos.y.toFixed(1) } : null, libres: gLibres().length, feed: GAME.feed.map(f => f.msg), ended: GAME.ended };
}

// --- Arranque, fin y salida del rol ---
async function gameStart(rol = 'cuidacoches', o = {}) {
  if (GAME.on) gameStop();
  const R = await (await fetch(new URL(`../data/roles/${rol}.json`, import.meta.url))).json();
  Object.assign(GAME, { on: true, playing: false, rol, R, t: 0, left: R.duracionSeg, propinas: R.recursos.propinas.inicial, rep: R.recursos.reputacion.inicial, autos: 0, justos: 0, salidas: 0, abandonos: 0, perdidos: 0, noPagaron: 0, scripts: [], buscan: [], salen: [], guide: null, lock: 0, ended: null, feed: [], nextCar: R.ritmo.primeraLlegadaSeg, nextLeave: R.ritmo.primeraSalidaSeg, scanT: 0, hudT: 0 });
  // el Mudo deja su rutina: ahora el cuerpo lo maneja el jugador
  MUDO.script = null; MUDO.idle = false; const P = mudoP; P.gesture = null; P.faceTarget = null; P.state = 'idle';
  for (const p of PEDS) if (p.busy && !p.special && p.visible && p.pos.y < -43.5) { p.busy = false; p.faceTarget = null; p.joinGraph(); }
  const Z = R.zona; if (P.pos.x < Z.x0 || P.pos.x > Z.x1 || P.pos.y < Z.z0 || P.pos.y > Z.z1) P.place(R.inicio[0], R.inicio[1], Math.PI); else P.place(P.pos.x, P.pos.y);
  const tg = TAGS.find(x => x.p === P); if (tg) { GAME.tagHTML = tg.el.innerHTML; tg.el.innerHTML = `<i style="background:#ffd36b"></i>${R.etiqueta}<small>${R.nombre}</small>`; }
  document.body.classList.add('rol'); gUI();
  if (viewMode !== 'orbit') setMode('orbit', true);
  if (follow !== 'mudo') setFollow('mudo'); if (camAnim) camAnim.p1.set(P.pos.x, 1.4, P.pos.y).add(new V3(...R.camara));
  const b = $('gPlay'); if (b) b.textContent = 'Salir';
  if (o.intro === false) gamePlay(); else gCard('intro');
  return gState();
}
function gamePlay() { if (!GAME.on) return; GAME.playing = true; GAME.ended = null; gCard(null); toast('¡A trabajar! ' + GAME.R.objetivos[0].texto); }
function gameEnd(why) {
  const R = GAME.R, ok = why === 'tiempo' && R.objetivos.every(o => (o.tipo === 'propinas' ? GAME.propinas : GAME.rep) >= o.meta);
  GAME.playing = false; GAME.lock = 0; GAME.ended = { why, exito: ok, estrellas: ok ? R.estrellas.filter(v => GAME.propinas >= v).length : 0, propinas: GAME.propinas, rep: GAME.rep, autos: GAME.autos, justos: GAME.justos, salidas: GAME.salidas, abandonos: GAME.abandonos, perdidos: GAME.perdidos };
  gCard('fin');
}
function gameStop() {
  if (!GAME.on) return;
  for (const c of [...GAME.salen]) { const o = c.gSale.own; if (GAME.peds.has(o)) { o.busy = false; o.faceTarget = null; o.state = 'idle'; o.setVisible(false); HIDDEN.push(o); GAME.peds.delete(o); } delete c.gSale; }
  for (const p of GAME.peds) { p.busy = false; p.faceTarget = null; p.joinGraph(); } GAME.peds.clear();
  for (const c of [...GAME.tagged]) gCarUntag(c); for (const c of GAME.buscan) delete c.gBusca;
  Object.assign(GAME, { on: false, playing: false, scripts: [], buscan: [], salen: [], guide: null, lock: 0 });
  const P = mudoP; P.gesture = null; P.faceTarget = null; MUDO.next = clock.elapsedTime + 2;
  const tg = TAGS.find(x => x.p === P); if (tg && GAME.tagHTML) tg.el.innerHTML = GAME.tagHTML;
  document.body.classList.remove('rol'); if (GAME.ui) { GAME.ui.remove(); GAME.ui = null; }
  if (follow === 'mudo') { follow = null; markFollow(); }
  const b = $('gPlay'); if (b) b.textContent = 'Jugar';
}

// --- Interfaz (se crea por JS para no tocar index.html; estilos en G_CSS) ---
const G_CSS = `
#gHud{position:fixed;inset:0;pointer-events:none;z-index:8;font-family:Inter,system-ui,sans-serif}
#gHud .gbar{position:absolute;top:66px;left:50%;transform:translateX(-50%);display:flex;gap:6px;padding:7px;border-radius:16px;background:var(--glass);border:1px solid var(--line);backdrop-filter:blur(14px);box-shadow:0 12px 40px #0006}
#gHud .gk{min-width:74px;padding:5px 10px;border-radius:11px;background:#ffffff0a;display:flex;flex-direction:column;gap:2px}
#gHud .gk small{font-size:9.5px;letter-spacing:.08em;text-transform:uppercase;color:var(--muted);font-weight:800}
#gHud .gk b{font-size:17px;font-weight:800;font-variant-numeric:tabular-nums}
#gHud .gk.plata b{color:var(--accent)}
#gHud .gk.rep{min-width:120px}
#gHud .gmeter{height:6px;border-radius:9px;background:#ffffff1c;overflow:hidden;margin:4px 0 1px}
#gHud .gmeter i{display:block;height:100%;width:50%;border-radius:9px;background:linear-gradient(90deg,#e8664a,#e7c37b 45%,#7fd39a);transition:width .25s}
#gHud .gobj{position:absolute;top:128px;left:50%;transform:translateX(-50%);font-size:11.5px;color:#e9e2cf;background:#0009;padding:4px 10px;border-radius:9px;white-space:nowrap}
#gHud .gfeed{position:absolute;top:158px;left:50%;transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;gap:4px}
#gHud .gfeed div{font-size:12px;font-weight:700;padding:5px 11px;border-radius:10px;background:#101a1ccc;border:1px solid #ffffff1a;white-space:nowrap}
#gHud .gfeed .plata{color:#ffe08a;border-color:#e7c37b66}#gHud .gfeed .bien{color:#9be3b0}#gHud .gfeed .mal{color:#ff9f8a}
#gHud .gctx{position:absolute;left:50%;bottom:22px;transform:translateX(-50%);display:flex;gap:9px;align-items:center;padding:9px 14px;border-radius:13px;background:var(--glass);border:1px solid var(--line);backdrop-filter:blur(14px);font-size:12.5px;font-weight:700;white-space:nowrap}
#gHud .gctx.on{border-color:#e7c37b;box-shadow:0 0 0 1px #e7c37b55,0 10px 30px #0006}
#gHud .gtiming{position:absolute;left:50%;bottom:78px;transform:translateX(-50%);width:min(360px,86vw);padding:10px 12px;border-radius:13px;background:#101a1ce6;border:1px solid #e7c37b66;display:none;font-size:11.5px;font-weight:700;text-align:center}
#gHud .gtiming.on{display:block}
#gHud .gtrack{position:relative;height:12px;margin-top:8px;border-radius:9px;background:#ffffff1a;overflow:hidden}
#gHud .gtrack .gwin{position:absolute;top:0;bottom:0;background:#7fd39a88}
#gHud .gtrack .gcur{position:absolute;top:-2px;bottom:-2px;width:4px;margin-left:-2px;background:#fff;border-radius:2px}
#gHud .gact{pointer-events:auto;position:absolute;right:16px;bottom:40px;width:76px;height:76px;border-radius:50%;border:2px solid #e7c37b;background:#e7c37bdd;color:#1a170f;font-weight:900;font-size:12px;line-height:1.1;padding:6px;box-shadow:0 10px 30px #0008;touch-action:manipulation}
#gHud .gact:disabled{opacity:.45}
#gHud .gsalir{pointer-events:auto;position:absolute;left:16px;bottom:16px;height:32px;padding:0 12px;border-radius:10px;border:1px solid var(--line);background:var(--glass);font-size:11px;font-weight:800}
#gHud .gcard{pointer-events:auto;position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:min(460px,92vw);max-height:80vh;overflow:auto;padding:22px 22px 18px;border-radius:20px;background:rgba(13,20,22,.94);border:1px solid var(--line);box-shadow:0 24px 70px #000b;display:none}
#gHud .gcard.on{display:block}
#gHud .gcard h2{font-family:Fraunces,Georgia,serif;font-size:28px;margin:0 0 8px;line-height:1.05}
#gHud .gcard h2 em{font-style:normal;color:var(--accent)}
#gHud .gcard p{font-size:13px;line-height:1.5;color:#dfe5e0;margin:0 0 10px}
#gHud .gcard ol{margin:0 0 12px;padding-left:20px;font-size:12.5px;line-height:1.5;color:#dfe5e0}
#gHud .gcard .gsmall{font-size:11.5px;color:var(--muted)}
#gHud .gcard .gstars{font-size:30px;letter-spacing:6px;color:var(--accent);margin:2px 0 8px}
#gHud .gcard table{width:100%;border-collapse:collapse;font-size:12.5px;margin:4px 0 14px}
#gHud .gcard td{padding:5px 0;border-bottom:1px solid #ffffff12}#gHud .gcard td+td{text-align:right;font-weight:800}
#gHud .gcard .gbtns{display:flex;gap:8px}
#gHud .gcard button{flex:1;height:40px;border-radius:11px;border:1px solid #ffffff2a;background:#ffffff10;font-weight:800;font-size:12.5px}
#gHud .gcard button.pri{background:var(--accent);color:#1a170f;border-color:var(--accent)}
.gtag{position:absolute;left:0;top:0;transform:translate(-50%,-100%);white-space:nowrap;font-size:10.5px;font-weight:900;letter-spacing:.08em;padding:4px 8px;border-radius:7px;background:#1a170fdd;color:#ffe08a;border:1px solid #e7c37b;will-change:transform}
.gtag[data-k=guiado]{color:#9be3b0;border-color:#7fd39a}.gtag[data-k=sale]{color:#ffb38a;border-color:#ff8a3d}
body.rol .hint{display:none}
@media (pointer:coarse),(max-width:900px){body.rol .pad{display:grid}#gHud .gact{right:186px;bottom:44px}#gHud .gctx{bottom:136px;font-size:11.5px}#gHud .gtiming{bottom:186px}#gHud .gbar{top:58px}#gHud .gk{min-width:58px;padding:4px 7px}#gHud .gk.rep{min-width:90px}#gHud .gk b{font-size:14px}#gHud .gobj{top:112px}#gHud .gfeed{top:140px}}
`;
function gUI() {
  if (GAME.ui) return;
  const d = document.createElement('div'); d.id = 'gHud';
  d.innerHTML = `<div class="gbar"><div class="gk"><small>Tiempo</small><b id="gTime">3:00</b></div><div class="gk plata"><small>Propinas</small><b id="gPlata">$0</b></div><div class="gk rep"><small>Reputación</small><div class="gmeter"><i id="gRepBar"></i></div></div><div class="gk"><small>Autos</small><b id="gAutos">0</b></div></div>
  <div class="gobj" id="gObj"></div><div class="gfeed" id="gFeed"></div>
  <div class="gtiming" id="gTiming"><span>Cortá cuando entre en la franja verde</span><div class="gtrack"><i class="gwin" id="gWin"></i><i class="gcur" id="gCur"></i></div></div>
  <div class="gctx" id="gCtx"><span class="key">E</span><span id="gCtxTxt"></span></div>
  <button class="gact" id="gAct">Acción</button><button class="gsalir" id="gSalir">Salir del rol</button>
  <div class="gcard" id="gCard"></div>`;
  document.body.appendChild(d); GAME.ui = d;
  $('gAct').addEventListener('pointerdown', e => { e.preventDefault(); gAccion(); });
  $('gSalir').onclick = () => gameStop();
}
function gHUD() {
  if (!GAME.ui) return; const R = GAME.R, s = Math.ceil(GAME.left);
  $('gTime').textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; $('gTime').style.color = s <= 20 && GAME.playing ? '#ff9f8a' : '';
  $('gPlata').textContent = gPlata(GAME.propinas); $('gRepBar').style.width = GAME.rep + '%'; $('gAutos').textContent = GAME.autos;
  const meta = R.objetivos.find(o => o.tipo === 'propinas'); $('gObj').textContent = `${R.objetivos.map(o => o.texto).join(' · ')}  (${Math.min(100, Math.round(GAME.propinas / meta.meta * 100))}%)`;
  $('gFeed').innerHTML = GAME.feed.filter(f => GAME.t - f.t < 6).map(f => `<div class="${f.kind}">${f.msg}</div>`).join('');
  const c = GAME.playing ? gContexto() : null; $('gCtxTxt').textContent = c ? c.txt : (GAME.lock ? 'Limpiando…' : ''); $('gCtx').classList.toggle('on', !!c && c.k !== 'nada'); $('gCtx').style.visibility = GAME.playing ? '' : 'hidden';
  const act = $('gAct'); act.textContent = !c ? '…' : { cortar: '¡Cortá!', salir: 'Frenar tránsito', sena: 'Señas', limpiar: 'Limpiar', nada: 'Mirar' }[c.k]; act.disabled = !c; act.style.visibility = GAME.playing ? '' : 'hidden';
  const g = GAME.guide, tm = $('gTiming'), on = !!g && g.car.mode === 'man' && g.cut === null; tm.classList.toggle('on', on);
  if (on) { const [a, b] = R.acciones.cortar.ventana; $('gWin').style.left = a * 100 + '%'; $('gWin').style.width = (b - a) * 100 + '%'; $('gCur').style.left = (g.car.man.t / g.car.man.dur * 100).toFixed(1) + '%'; }
}
function gCard(kind) {
  const el = GAME.ui && $('gCard'); if (!el) return; if (!kind) { el.classList.remove('on'); return; }
  const R = GAME.R, T = R.textos;
  if (kind === 'intro') {
    el.innerHTML = `<h2>Cuidacoches de <em>Constitución</em></h2><p>${T.intro}</p><ol>${T.pasos.map(p => `<li>${p}</li>`).join('')}</ol><p class="gsmall">${R.objetivos.map(o => o.texto).join(' · ')}</p><p class="gsmall">${T.controles}</p><div class="gbtns"><button class="pri" id="gGo">Empezar</button><button id="gNo">Ahora no</button></div>`;
    $('gGo').onclick = () => gamePlay(); $('gNo').onclick = () => gameStop();
  } else {
    const E = GAME.ended, tit = E.why === 'reputacion' ? R.fracaso.texto : E.exito ? T.fin_exito : T.fin_corto;
    el.innerHTML = `<h2>${E.why === 'reputacion' ? 'Se terminó <em>antes</em>' : T.fin_tiempo}</h2><div class="gstars">${'★'.repeat(E.estrellas)}${'☆'.repeat(3 - E.estrellas)}</div><p>${tit}</p>
    <table><tr><td>Propinas</td><td>${gPlata(E.propinas)}</td></tr><tr><td>Reputación</td><td>${E.rep} / 100</td></tr><tr><td>Autos acomodados</td><td>${E.autos} (${E.justos} perfectos)</td></tr><tr><td>Vecinos que ayudaste a salir</td><td>${E.salidas}</td></tr><tr><td>Salidas sin ayuda · autos que se te pasaron</td><td>${E.abandonos} · ${E.perdidos}</td></tr></table>
    <div class="gbtns"><button class="pri" id="gAgain">Otro turno</button><button id="gExit">Salir del rol</button></div>`;
    $('gAgain').onclick = () => gameStart(GAME.rol, { intro: false }); $('gExit').onclick = () => gameStop();
  }
  el.classList.add('on');
}
function gameInit() {
  const st = document.createElement('style'); st.textContent = G_CSS; document.head.appendChild(st);
  const grp = $('stMudo') && $('stMudo').closest('.grp');
  if (grp) {
    const c = document.createElement('div'); c.className = 'char';
    c.innerHTML = '<div class="av" style="background:linear-gradient(140deg,#ffe08a,#e7a53b)">J</div><div><b>Jugar: cuidacoches</b><span class="role">Tres minutos en la cuadra del Mudo</span><span class="st">Hacé señas, acomodá autos, ganate la propina</span></div><button id="gPlay">Jugar</button>';
    grp.appendChild(c); $('gPlay').onclick = () => { if (GAME.on) gameStop(); else gameStart('cuidacoches').catch(e => { console.warn(e); toast('No se pudo cargar el rol'); }); if (innerWidth < 700) $('panel').classList.add('hide'); };
  }
  addEventListener('keydown', e => { if (!GAME.on || e.repeat) return; const k = e.key.toLowerCase(); if (GAME.playing && (k === 'e' || k === ' ')) gAccion(); else if (!GAME.playing && k === 'enter') { const b = $('gGo') || $('gAgain'); if (b) b.click(); } });
  const rol = new URLSearchParams(location.search).get('rol'); if (rol) gameStart(rol).catch(e => { console.warn(e); toast(`No encontré el rol "${rol}"`); });
}
/** API de prueba (window.__plaza.game): permite jugar el loop sin teclado ni mouse. */
const GAME_API = {
  get state() { return gState(); },
  start: (rol = 'cuidacoches', o = { intro: false }) => gameStart(rol, o), play: gamePlay, stop: gameStop, end: () => gameEnd('tiempo'),
  accion: () => gAccion(), contexto: () => { const c = gContexto(); return c && c.k; },
  ir(x, z) { mudoP.place(x, z); mudoP.state = 'idle'; return gState().jugador; },
  forzarBuscador() { const c = gSpawnBuscador(); return c ? c.id : null; },
  forzarSalida() { return gProgramarSalida(); },
  /** Pone al jugador al lado del primer lugar libre que tiene por delante un auto que busca lugar (trae uno si no hay) y le hace señas.
      Si el auto todavía está lejos devuelve { ok: false, esperar: true }: avanzar simStep y volver a llamar. */
  simularSena() {
    if (!GAME.playing) return { ok: false, motivo: 'el rol no está corriendo' };
    let c = GAME.buscan.find(c => !c.gBusca.guiado && c.mode === 'drive'); if (!c) c = gSpawnBuscador(); if (!c) return { ok: false, esperar: true, motivo: 'no entró ningún auto todavía' };
    const A = GAME.R.acciones.sena, sp = gLibres().filter(s => (s.x - c.pos.x) * CDIR > A.margenFrenado + 2).sort((a, b) => (a.x - c.pos.x) * CDIR - (b.x - c.pos.x) * CDIR)[0];
    if (!sp) return { ok: false, motivo: 'no hay lugar libre por delante del auto' };
    if ((sp.x - c.pos.x) * CDIR > A.distAuto[1]) return { ok: false, esperar: true, motivo: 'el auto todavía está lejos', car: c.id, x: +c.pos.x.toFixed(1) };
    this.ir(sp.x - CDIR * 1.5, -48.2); const r = gAccion(); return { ok: r === 'sena', accion: r, car: c.id, spot: sp.x };
  }
};

/* ============================================================
   Cámara: libre, caminar, cine, seguir
   ============================================================ */
let viewMode = 'orbit', follow = null, camAnim = null; const lastFollow = new V3();
const walk = { yaw: 0, pitch: 0, keys: {}, bob: 0 };
const VIEWS = [
  { t: 'Vista general', s: 'La plaza y sus cuatro cuadras', pos: [70, 62, 95], tgt: [0, 4, -6] },
  { t: 'Monumento a Mitre', s: 'Centro de la plaza', pos: [9, 4.5, 12], tgt: [-.4, 5.5, .2] },
  { t: 'Parroquia Aránzazu', s: 'Constitución al 900', pos: [9, 4, -30], tgt: [-1, 19, -70] },
  { t: 'Municipalidad', s: 'Madero 1218', pos: [24, 5, -13], tgt: [60, 8, -26] },
  { t: 'Cuadra del Mudo', s: 'Constitución, frente a la iglesia', pos: [20, 4.5, -37], tgt: [-6, 2, -50] },
  { t: 'Bares de Sarmiento', s: 'Hormiga Negra · Holy Beer', pos: [-33, 4, 10], tgt: [-60, 4, -4] },
  { t: 'Comercios de Constitución', s: 'Havanna · Bonafide · La Valenttia', pos: [-12, 4.5, -38], tgt: [-30, 4, -60] },
  { t: '3 de Febrero', s: 'Banco Nación', pos: [12, 4.5, 36], tgt: [32, 5, 62] },
  { t: 'Vista cenital', s: 'Orientada como el mapa', pos: [0, 175, 0], tgt: [0, 0, 0], top: true }
];
function viewPos(v) { if (!v.top) return v.pos; const n = w2l(0, -1); return [-n[0] * 1.2, v.pos[1], -n[1] * 1.2]; }
function flyTo(pos, tgt, dur = 2.4) { follow = null; markFollow(); camAnim = { t: 0, dur, p0: camera.position.clone(), t0: controls.target.clone(), p1: new V3(...pos), t1: new V3(...tgt) }; if (viewMode !== 'orbit') setMode('orbit', true); }
function setMode(m, silent) {
  viewMode = m; document.body.classList.toggle('walk', m === 'walk'); document.querySelectorAll('#segMode button').forEach(b => b.classList.toggle('on', b.dataset.m === m));
  controls.enabled = m !== 'walk'; controls.autoRotate = m === 'cine'; controls.autoRotateSpeed = .32;
  if (m === 'walk') { follow = null; markFollow(); camAnim = null; camera.near = .1; camera.updateProjectionMatrix(); camera.position.set(1.4, 1.85, 41.5); walk.yaw = Math.PI; walk.pitch = .04; if (!silent) toast('Caminando · WASD o flechas · arrastrá para mirar · Shift corre'); }
  else { camera.near = .5; camera.updateProjectionMatrix(); if (m === 'cine') { follow = null; markFollow(); camAnim = { t: 0, dur: 2.5, p0: camera.position.clone(), t0: controls.target.clone(), p1: new V3(80, 34, 80), t1: new V3(0, 8, -8) }; if (!silent) toast('Modo cine · la cámara gira sola'); } else if (!silent && !camAnim) camAnim = { t: 0, dur: 2, p0: camera.position.clone(), t0: controls.target.clone(), p1: new V3(...VIEWS[0].pos), t1: new V3(...VIEWS[0].tgt) }; }
}
function setFollow(who) {
  if (follow === who) { follow = null; markFollow(); return; }
  if (viewMode !== 'orbit') setMode('orbit', true);
  follow = who; markFollow(); const p = who === 'mudo' ? mudoP : hormP, at = new V3(p.pos.x, 1.4, p.pos.y), off = who === 'mudo' ? new V3(7, 4.2, 9) : new V3(6, 4, 7);
  camAnim = { t: 0, dur: 1.8, p0: camera.position.clone(), t0: controls.target.clone(), p1: at.clone().add(off), t1: at.clone(), follow: true }; lastFollow.copy(at); toast(who === 'mudo' ? 'Siguiendo al Mudo' : 'Siguiendo al Hormiga');
}
function markFollow() { document.querySelectorAll('[data-follow]').forEach(b => { const on = b.dataset.follow === follow; b.classList.toggle('on', on); b.textContent = on ? 'Dejar' : 'Seguir'; }); }
function walkBlocked(x, z) { for (const r of COLL) if (x > r.x0 - .35 && x < r.x1 + .35 && z > r.z0 - .35 && z < r.z1 + .35) return true; for (const b of OSMB) { if (x < b.x0 - .5 || x > b.x1 + .5 || z < b.z0 - .5 || z > b.z1 + .5) continue; if (inPoly(x, z, b.p)) return true; } for (const tr of TRUNKS) if (Math.hypot(tr.x - x, tr.z - z) < tr.r + .3) return true; return Math.abs(x) > 180 || Math.abs(z) > 180; }
function updateCamera(dt) {
  if (camAnim) { camAnim.t += dt; const k = easeIO(Math.min(1, camAnim.t / camAnim.dur)); if (camAnim.follow && follow) { const p = follow === 'mudo' ? mudoP : hormP; camAnim.t1.set(p.pos.x, 1.4, p.pos.y); } camera.position.lerpVectors(camAnim.p0, camAnim.p1, k); camera.position.y += Math.sin(k * Math.PI) * camAnim.p0.distanceTo(camAnim.p1) * .08; controls.target.lerpVectors(camAnim.t0, camAnim.t1, k); if (k >= 1) { if (camAnim.follow && follow) { const p = follow === 'mudo' ? mudoP : hormP; lastFollow.set(p.pos.x, 1.4, p.pos.y); } camAnim = null; } }
  else if (follow) { const p = follow === 'mudo' ? mudoP : hormP, at = new V3(p.pos.x, 1.4, p.pos.y), d = at.clone().sub(lastFollow); camera.position.add(d); controls.target.add(d); lastFollow.copy(at); }
  if (viewMode === 'walk') {
    const K = walk.keys, f = (K.w || K.arrowup ? 1 : 0) - (K.s || K.arrowdown ? 1 : 0), st = (K.d || K.arrowright ? 1 : 0) - (K.a || K.arrowleft ? 1 : 0);
    const speed = (K.shift ? 5.5 : 2.4) * dt, fx = Math.sin(walk.yaw), fz = Math.cos(walk.yaw), mx = (fx * f - fz * st) * speed, mz = (fz * f + fx * st) * speed, nx = camera.position.x + mx, nz = camera.position.z + mz;
    if (!walkBlocked(nx, camera.position.z)) camera.position.x = nx; if (!walkBlocked(camera.position.x, nz)) camera.position.z = nz;
    const moving = f || st; walk.bob += moving ? dt * (K.shift ? 11 : 7.5) : 0;
    camera.position.y = lerp(camera.position.y, pedY(camera.position.x, camera.position.z) + 1.62 + (moving ? Math.sin(walk.bob) * .035 : 0), .3);
    camera.lookAt(camera.position.clone().add(new V3(Math.sin(walk.yaw) * Math.cos(walk.pitch), Math.sin(walk.pitch), Math.cos(walk.yaw) * Math.cos(walk.pitch))));
  } else controls.update();
}
let dragging = false, lx = 0, ly = 0;
renderer.domElement.addEventListener('pointerdown', e => { dragging = true; lx = e.clientX; ly = e.clientY; if (viewMode !== 'walk' && follow === null) camAnim = null; if (viewMode === 'cine') setMode('orbit', true); });
addEventListener('pointerup', () => dragging = false);
addEventListener('pointermove', e => { if (!dragging || viewMode !== 'walk') return; walk.yaw -= (e.clientX - lx) * .0042; walk.pitch = clamp(walk.pitch - (e.clientY - ly) * .0035, -1.1, 1.1); lx = e.clientX; ly = e.clientY; });
addEventListener('keydown', e => { const k = e.key.toLowerCase(); if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault(); walk.keys[k] = true; if (e.shiftKey) walk.keys.shift = true; if (e.repeat) return; if (k === 'm' && !GAME.on) setMode(viewMode === 'walk' ? 'orbit' : 'walk'); // JUEGO: sin modo caminar durante el rol
   if (k === 'l') { showLabels = !showLabels; toast(showLabels ? 'Etiquetas visibles' : 'Etiquetas ocultas'); } if (k === 'h') $('bImm').click(); if (viewMode !== 'walk' && !GAME.on && ['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) { follow = null; markFollow(); } });
addEventListener('keyup', e => { walk.keys[e.key.toLowerCase()] = false; if (!e.shiftKey) walk.keys.shift = false; });
addEventListener('blur', () => walk.keys = {});
document.querySelectorAll('#pad button').forEach(b => { b.addEventListener('pointerdown', e => { e.preventDefault(); walk.keys[b.dataset.k] = true; }); for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(ev, () => walk.keys[b.dataset.k] = false); });
function panOrbit(dt) { if (viewMode === 'walk' || follow) return; const K = walk.keys, f = (K.w || K.arrowup ? 1 : 0) - (K.s || K.arrowdown ? 1 : 0), st = (K.d || K.arrowright ? 1 : 0) - (K.a || K.arrowleft ? 1 : 0); if (!f && !st) return; const dir = new V3().subVectors(controls.target, camera.position); dir.y = 0; dir.normalize(); const right = new V3(-dir.z, 0, dir.x), sp = (K.shift ? 60 : 26) * dt * clamp(camera.position.distanceTo(controls.target) / 60, .3, 3); const mv = dir.multiplyScalar(f * sp).add(right.multiplyScalar(st * sp)); camera.position.add(mv); controls.target.add(mv); }

/* ============================================================
   Minimapa (rotado para que el norte quede arriba, como Google Maps)
   ============================================================ */
const mm = $('minimap'), mctx = mm.getContext('2d'), MMS = 440, MMK = MMS / 200;
function drawMinimap() {
  const g = mctx; g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#2b3230'; g.fillRect(0, 0, MMS, MMS);
  g.translate(MMS / 2, MMS / 2); g.rotate(PHI); g.scale(MMK, MMK);
  g.fillStyle = '#4a4442'; g.fillRect(-150, -RC - RW, 300, 2 * RW); g.fillRect(-150, RC - RW, 300, 2 * RW); g.fillRect(-RC - RW, -150, 2 * RW, 300); g.fillRect(RC - RW, -150, 2 * RW, 300);
  g.fillStyle = '#8a5d50'; g.fillRect(-RO, -RO, 2 * RO, 2 * RW); g.fillRect(-RO, RE, 2 * RO, 2 * RW); g.fillRect(-RO, -RE, 2 * RW, 2 * RE); g.fillRect(RE, -RE, 2 * RW, 2 * RE);
  g.fillStyle = '#9b6b5a'; g.fillRect(-RE, -RE, 2 * RE, 2 * RE); g.fillStyle = '#4d7a3c'; g.fillRect(-PH, -PH, 2 * PH, 2 * PH);
  g.strokeStyle = '#b98e78'; g.lineWidth = 2.6; for (const [a, b] of [[[-PH, 0], [PH, 0]], [[0, -PH], [0, PH]], [[-PH + 4, -PH + 4], [PH - 4, PH - 4]], [[-PH + 4, PH - 4], [PH - 4, -PH + 4]]]) { g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); }
  g.strokeRect(-LOOP, -LOOP, 2 * LOOP, 2 * LOOP); g.fillStyle = '#b98e78'; g.beginPath(); g.arc(0, 0, 14, 0, 7); g.fill();
  g.fillStyle = '#86837e'; for (const b of OSMB) { if (Math.max(Math.abs(b.cx), Math.abs(b.cz)) > 150) continue; g.beginPath(); b.p.forEach(([x, z], i) => i ? g.lineTo(x, z) : g.moveTo(x, z)); g.closePath(); g.fill(); }
  g.fillStyle = '#efe2c4'; const ch = OSMB.find(b => b.t.building === 'church'); if (ch) { g.beginPath(); ch.p.forEach(([x, z], i) => i ? g.lineTo(x, z) : g.moveTo(x, z)); g.closePath(); g.fill(); }
  g.fillStyle = '#c9a86a'; for (const p of PEDS) if (p.visible && !p.special && !p.qHidden) g.fillRect(p.pos.x - .9, p.pos.y - .9, 1.8, 1.8);
  for (const c of CARS) { if (!c.active) continue; g.save(); g.translate(c.pos.x, c.pos.z); g.rotate(-c.yaw); g.fillStyle = c.mode === 'parked' ? '#a9aaa6' : '#f2efe6'; g.fillRect(-.9, -c.len / 2, 1.8, c.len); g.restore(); }
  for (const [p, col] of [[mudoP, '#ff8a3d'], [hormP, '#7fd3ff']]) { g.fillStyle = col; g.beginPath(); g.arc(p.pos.x, p.pos.y, 3.4, 0, 7); g.fill(); }
  const cp = camera.position, dv = camera.getWorldDirection(new V3()); g.strokeStyle = '#fff'; g.lineWidth = 1; g.beginPath(); g.moveTo(clamp(cp.x, -98, 98), clamp(cp.z, -98, 98)); g.lineTo(clamp(cp.x, -98, 98) + dv.x * 10, clamp(cp.z, -98, 98) + dv.z * 10); g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.arc(clamp(cp.x, -98, 98), clamp(cp.z, -98, 98), 2.2, 0, 7); g.fill();
  g.font = '700 4.6px Inter,Arial'; g.fillStyle = '#f3ead6dd'; g.textAlign = 'center';
  g.fillText('CONSTITUCIÓN', -70, -RC + 1.6); g.fillText('3 DE FEBRERO', 70, RC + 1.6); g.save(); g.translate(RC, 70); g.rotate(Math.PI / 2); g.fillText('MADERO', 0, 1.6); g.restore(); g.save(); g.translate(-RC, -70); g.rotate(-Math.PI / 2); g.fillText('SARMIENTO', 0, 1.6); g.restore();
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#fff'; g.font = '800 15px Inter,Arial'; g.textAlign = 'center'; g.fillText('N', MMS - 22, 26); g.beginPath(); g.moveTo(MMS - 22, 32); g.lineTo(MMS - 28, 46); g.lineTo(MMS - 16, 46); g.fill();
}
mm.addEventListener('click', e => { const r = mm.getBoundingClientRect(); let x = ((e.clientX - r.left) / r.width * MMS - MMS / 2) / MMK, z = ((e.clientY - r.top) / r.height * MMS - MMS / 2) / MMK; const c = Math.cos(-PHI), s = Math.sin(-PHI), lx2 = x * c - z * s, lz2 = x * s + z * c; flyTo([lx2 + 20, 24, lz2 + 26], [lx2, 2, lz2], 1.8); });

/* ============================================================
   Sonido ambiente (opcional)
   ============================================================ */
let AC = null, sndOn = false, birdT = 0;
function toggleSound() { sndOn = !sndOn; $('bSnd').classList.toggle('on', sndOn); if (sndOn && !AC) { AC = new (window.AudioContext || window.webkitAudioContext)(); const len = AC.sampleRate * 4, buf = AC.createBuffer(1, len, AC.sampleRate), d = buf.getChannelData(0); let last = 0; for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + .02 * w) / 1.02; d[i] = last * 3.2; } const src = AC.createBufferSource(); src.buffer = buf; src.loop = true; const lp = AC.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 380; AC.master = AC.createGain(); AC.master.gain.value = 0; src.connect(lp).connect(AC.master).connect(AC.destination); src.start(); } if (AC) { AC.resume(); AC.master.gain.setTargetAtTime(sndOn ? .35 : 0, AC.currentTime, .4); } }
function updateSound(dt) { if (!sndOn || !AC) return; birdT -= dt; if (birdT > 0) return; birdT = MR(.8, 3.2); const t0 = AC.currentTime, g = AC.createGain(), pan = AC.createStereoPanner ? AC.createStereoPanner() : null; g.gain.value = 0; if (pan) { pan.pan.value = MR(-.8, .8); g.connect(pan).connect(AC.destination); } else g.connect(AC.destination); if (NIGHT > .5) { for (let k = 0; k < 6; k++) { const o = AC.createOscillator(); o.type = 'square'; o.frequency.value = 4300; o.connect(g); o.start(t0 + k * .06); o.stop(t0 + k * .06 + .03); } g.gain.setValueAtTime(.006, t0); } else { const n = 2 + Math.floor(Math.random() * 4), f0 = MR(2600, 4200); for (let k = 0; k < n; k++) { const o = AC.createOscillator(); o.type = 'sine'; const ts = t0 + k * .12; o.frequency.setValueAtTime(f0, ts); o.frequency.exponentialRampToValueAtTime(f0 * MR(1.2, 1.6), ts + .07); o.connect(g); o.start(ts); o.stop(ts + .08); } g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(.025, t0 + .02); g.gain.setTargetAtTime(0, t0 + n * .12, .05); } }

/* ============================================================
   Calidad, UI y bucle
   ============================================================ */
let QUALITY = 'alta';
function applyQuality(q, silent) {
  QUALITY = q; gtao.enabled = q !== 'media'; AO_RES = q === 'ultra' ? 1 : .5; const dpr = devicePixelRatio || 1, pr = q === 'media' ? Math.min(dpr, 1) * .85 : q === 'alta' ? Math.min(dpr, 1.25) : Math.min(dpr, 2);
  renderer.setPixelRatio(pr); composer.setPixelRatio(pr); onResize();
  const ms = q === 'ultra' ? 4096 : q === 'alta' ? 2048 : 1024; if (sun.shadow.mapSize.x !== ms) { sun.shadow.mapSize.set(ms, ms); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } }
  bloom.enabled = q !== 'media' && NIGHT > .05; if (GRASS) GRASS.visible = q !== 'media';
  const samples = q === 'media' ? 0 : q === 'alta' ? 2 : 4; for (const rt of [composer.renderTarget1, composer.renderTarget2]) if (rt.samples !== samples) { rt.samples = samples; rt.dispose(); }
  PEDS.filter(p => !p.special && !HIDDEN.includes(p) && !p.busy).forEach((p, i) => { p.qHidden = q === 'media' && i % 3 === 0 && p.state !== 'sit'; p.rig.root.visible = p.visible && !p.qHidden; });
  TARGET_CARS = q === 'media' ? 9 : q === 'alta' ? 14 : 18;
  document.querySelectorAll('#segQ button').forEach(b => b.classList.toggle('on', b.dataset.q === q)); if (!silent) toast('Calidad gráfica: ' + q);
}
function onResize() { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight); }
addEventListener('resize', onResize);
function bindUI() {
  const sp = $('spots'); VIEWS.forEach((v, i) => { const b = document.createElement('button'); b.className = 'spot'; b.innerHTML = `<span class="n">${String(i + 1).padStart(2, '0')}</span><span><b>${v.t}</b><span>${v.s}</span></span>`; b.onclick = () => { flyTo(viewPos(v), v.tgt); if (innerWidth < 700) $('panel').classList.add('hide'); }; sp.appendChild(b); });
  document.querySelectorAll('#segMode button').forEach(b => b.onclick = () => setMode(b.dataset.m));
  document.querySelectorAll('#segTime button').forEach(b => b.onclick = () => setTOD(b.dataset.t));
  document.querySelectorAll('#segQ button').forEach(b => b.onclick = () => applyQuality(b.dataset.q));
  document.querySelectorAll('[data-follow]').forEach(b => b.onclick = () => { setFollow(b.dataset.follow); if (innerWidth < 700) $('panel').classList.add('hide'); });
  $('bImm').onclick = () => { const on = document.body.classList.toggle('imm'); $('bImm').classList.toggle('on', on); };
  $('bSnd').onclick = toggleSound;
  $('bFull').onclick = () => { if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => toast('Pantalla completa no disponible')); else document.exitFullscreen?.(); };
  $('bShot').onclick = () => { composer.render(); const a = document.createElement('a'); a.download = 'plaza-mitre-san-fernando.png'; a.href = renderer.domElement.toDataURL('image/png'); a.click(); toast('Captura guardada'); };
  $('ptoggle').onclick = () => $('panel').classList.toggle('hide'); if (innerWidth < 700) $('panel').classList.add('hide');
}
function updateHUD() { $('stMudo').textContent = MUDO.status; $('stHorm').textContent = HORM.status; $('kMudo').textContent = MUDO.coins; $('pMudo').textContent = MUDO.parked; $('kHorm').textContent = HORM.coins; $('aHorm').textContent = HORM.asks; $('live').textContent = `${drivingCount()} autos · ${PEDS.filter(p => p.visible && !p.qHidden).length} personas`; }
const clock = new THREE.Clock();
let fpsAcc = 0, fpsN = 0, autoChecked = false, started = 0, hudT = 0;
function loop() {
  if (TEST) setTimeout(loop, 40); else requestAnimationFrame(loop);
  const dt = Math.min(clock.getDelta(), .05), t = clock.elapsedTime; SHARED.uTime.value = t;
  updateTOD(dt); updateTraffic(dt, t); for (const p of PEDS) p.update(dt, t);
  mudoUpdate(dt, t); gameUpdate(dt, t); /* JUEGO */ hormUpdate(dt); updateProps(t); updateCoins(dt); updatePigeons(dt, t); updateFlag(t); updateSound(dt);
  panOrbit(dt); updateCamera(dt); skyDome.position.copy(camera.position);
  composer.render(); updateLabels(t);
  hudT -= dt; if (hudT <= 0) {
    hudT = .15; drawMinimap(); updateHUD();
    const lim = QUALITY === 'ultra' ? 110 : QUALITY === 'alta' ? 70 : 0;
    for (const p of PEDS) { const d = Math.hypot(p.pos.x - camera.position.x, p.pos.y - camera.position.z), on = p.visible && d < lim; if (on !== p.rig.shadowOn) { p.rig.shadowOn = on; for (const m of p.rig.casters) m.castShadow = on; } const far = d > 60 && !p.special; if (far !== p.rig.far) { p.rig.far = far; if (p.rig.small) for (const m of p.rig.small) m.visible = d < 25 || !far; } if (p.rig.small && !far) { const sv = d < 25; if (p.rig.small[0] && p.rig.small[0].visible !== sv) for (const m of p.rig.small) m.visible = sv; } }
  }
  fpsAcc += dt; fpsN++; if (fpsAcc > 1) { const f = Math.round(fpsN / fpsAcc); $('fps').textContent = f + ' fps'; if (!autoChecked && !TEST && t - started > 6) { autoChecked = true; if (f < 24 && QUALITY !== 'media') { applyQuality('media', true); toast('Bajé la calidad a Media para que vaya fluido'); } } fpsAcc = 0; fpsN = 0; }
}
async function build() {
  const root = new THREE.Group(); scene.add(root);
  const hdrP = loadHdr();
  let humP = 0; const humans = loadHumans(p => { humP = p; ldText.textContent = 'Descargando personas ' + Math.round(p * 100) + '%'; }).catch(e => { console.warn('Modelos de personas no disponibles, uso respaldo:', e); });
  progress(.04, 'Texturas'); await tick(); try { await document.fonts.ready; } catch (e) { } buildTextures(); buildMaterials(); BEAM_MAT.map = T.beam;
  progress(.12, 'Red peatonal y cruces'); await tick(); buildNetwork();
  progress(.18, 'Calles y veredas'); await tick(); buildGround(root);
  progress(.26, 'Plaza, bancos y faroles'); await tick(); buildPlaza(root);
  progress(.34, 'Parroquia Aránzazu'); await tick(); buildChurch(root);
  progress(.4, 'Municipalidad'); await tick(); buildMuni(root);
  progress(.46, 'Edificios del mapa'); await tick(); buildCity(root);
  progress(.6, 'Carteles de los comercios'); await tick(); placeSigns(root); flushWindows(root);
  progress(.66, 'Arboleda'); await tick(); buildTrees(root); buildGrass(root);
  progress(.74, 'Luces y bandera'); await tick(); buildNightLights(root); buildFlag(root); buildPigeons(root);
  progress(.8, 'Personas'); await tick(); await humans;
  progress(.9, 'Vecinos, autos y personajes'); await tick(); buildStatue(); spawnPeds(18); buildCharacters(); initTraffic();
  progress(.96, 'Iluminación'); await tick(); await Promise.race([hdrP, new Promise(r => setTimeout(r, 20000))]); setTOD('mediodia', true); bindUI(); applyQuality('alta', true);
  renderer.compile(scene, camera);
  progress(1, 'Listo'); await tick();
  $('loader').classList.add('done'); setTimeout(() => $('loader').style.display = 'none', 900); started = clock.elapsedTime; clock.getDelta();
  setTimeout(() => toast(HUM.ok ? 'Tip: en "Personajes del barrio" podés seguir al Mudo o al Hormiga' : 'No se pudieron bajar los modelos de personas: uso figuras simples'), 1800);
  const simStep = (n = 100, dt = 1 / 30) => { for (let i = 0; i < n; i++) { clock.elapsedTime += dt; const t = clock.elapsedTime; updateTraffic(dt, t); for (const p of PEDS) p.update(dt, t); mudoUpdate(dt, t); gameUpdate(dt, t); /* JUEGO */ hormUpdate(dt); updateCoins(dt); } };
  window.__plaza = { camera, controls, renderer, scene, composer, simStep, clock, get mudo() { return mudoP; }, get horm() { return hormP; }, CARS, PEDS, MUDO, HORM, SPOTS, setTOD, setMode, flyTo, HUM, SIGNS: () => SIGN_LIST, applyQuality, get state() { return { viewMode, follow, camAnim: !!camAnim }; } };
  window.__plaza.game = GAME_API; gameInit(); // JUEGO: API de prueba del rol y opción en el panel / ?rol=
  loop();
}
build().catch(e => { console.error(e); ldText.textContent = 'Error: ' + e.message; });
