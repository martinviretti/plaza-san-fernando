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
// force: índice de la calle donde dobla sí o sí (y en ninguna otra); sin force, dobla al azar hasta maxTurns veces
function buildRoute(li, startT, maxTurns = 2, force = null) {
  let L = LANES[li], t = startT; const pts = [lanePt(L, t)]; let turns = 0;
  for (let guard = 0; guard < 8; guard++) {
    const cross = LANES.filter(o => o.axis !== L.axis).filter(o => (o.c - t) * L.dir > 6.5).sort((a, b) => (a.c - b.c) * L.dir);
    if (!cross.length) { pts.push(lanePt(L, L.dir * EXT)); break; }
    const O = cross[0];
    if (force !== null ? O === LANES[force] && turns === 0 : turns < maxTurns && Math.random() < .34) { const r = 6, ip = lanePt(L, O.c), p0 = lanePt(L, O.c - L.dir * r), p2 = lanePt(O, L.c + O.dir * r); pts.push(p0); for (let k = 1; k < 10; k++) { const u = k / 10; pts.push(new V3().addScaledVector(p0, (1 - u) * (1 - u)).addScaledVector(ip, 2 * (1 - u) * u).addScaledVector(p2, u * u)); } pts.push(p2); t = L.c + O.dir * r; L = O; turns++; }
    else t = O.c + L.dir * .1;
  }
  const P = new Path(pts); P.ints = []; P.zones = [];
  for (const I of INTS) { let s0 = null, s1 = null; for (let s = 0; s <= P.len; s += .5) { const q = P.at(s); const inside = Math.abs(q.x - I.x) < 4.6 && Math.abs(q.z - I.z) < 4.6; if (inside && s0 === null) s0 = s; if (inside) s1 = s; } if (s0 !== null) P.ints.push({ I, s0, s1 }); }
  CROSS.forEach((c, zi) => { const z = c.zone; for (let s = 0; s <= P.len; s += .5) { const q = P.at(s); if (q.x > z.x0 - .4 && q.x < z.x1 + .4 && q.z > z.z0 - .4 && q.z < z.z1 + .4) { P.zones.push({ zi, s0: s }); break; } } });
  return P;
}
// G006: siluetas de los autos más comunes de la calle en Argentina, sin marcas ni logos. Medidas de fichas técnicas (largo, ancho, distancia
// entre ejes) y ruedas a escala: diámetro total = 2·wr (un auto común ~0,62 m: 195/55 R16), tw = ancho de la cubierta; wo = corrimiento de los
// ejes hacia adelante; yb = altura del bajo de la carrocería.
const CAR_DIMS = {
  sedan: { L: 4.36, W: 1.73, wr: .31, tw: .195, wb: 2.52, wo: .07, yb: .27 },     // tipo Cronos
  hatch: { L: 3.9, W: 1.66, wr: .295, tw: .175, wb: 2.47, wo: .06, yb: .27 },     // tipo Gol
  hatch2: { L: 4.06, W: 1.75, wr: .31, tw: .195, wb: 2.54, wo: .1, yb: .26 },     // tipo 208
  suv: { L: 4.2, W: 1.77, wr: .325, tw: .205, wb: 2.52, wo: .08, yb: .34 },       // tipo Ecosport / T-Cross
  pickup: { L: 5.33, W: 1.86, wr: .385, tw: .265, wb: 3.08, wo: .22, yb: .46 },   // tipo Hilux doble cabina
  van: { L: 4.04, W: 1.68, wr: .31, tw: .185, wb: 2.6, wo: -.08, yb: .3 }         // tipo Kangoo
};
const CAR_COLORS = ['#f2f2ee', '#f2f2ee', '#efefea', '#b9bdc0', '#a6abaf', '#c9ccce', '#6d7175', '#4c5155', '#1b1d20', '#151719', '#8a1f22', '#1f3b66', '#2d4a3a', '#c8b99a', '#7a2f2f', '#314e6e', '#d0d4d6'];
// siluetas laterales (z hacia adelante, y arriba): techo de atrás hacia adelante; win = ventanilla lateral [atrás-abajo, atrás-arriba, adelante-arriba,
// adelante-abajo]; win2 = ventanillas extra; ws/rw = índices del parabrisas y la luneta en el techo; hb = portón (luneta casi vertical);
// tailV = faros traseros verticales en los parantes; plR = altura de la patente trasera sobre el bajo; rearGlass = vidrios de las puertas traseras
const CAR_PROF = {
  sedan: { top: [[-2.18, .42], [-2.2, .78], [-2.08, .98], [-1.32, 1.02], [-.88, 1.47], [.3, 1.51], [1.02, 1.04], [2.0, .88], [2.18, .7], [2.18, .42]], ws: [6, 5], rw: [3, 4], win: [[-1.22, 1.06], [-.86, 1.42], [.28, 1.46], [.94, 1.07]], bp: -.3, plR: .46 },
  hatch: { top: [[-1.95, .42], [-1.97, .95], [-1.9, 1.3], [-1.72, 1.42], [.12, 1.46], [.88, 1.0], [1.8, .84], [1.95, .66], [1.95, .42]], ws: [5, 4], rw: [2, 3], win: [[-1.76, 1.02], [-1.64, 1.37], [.1, 1.41], [.8, 1.02]], bp: -.55, hb: true, plR: .5 },
  hatch2: { top: [[-2.03, .44], [-2.05, .9], [-1.95, 1.18], [-1.68, 1.37], [.05, 1.43], [.86, .98], [1.86, .84], [2.03, .62], [2.03, .44]], ws: [5, 4], rw: [2, 3], win: [[-1.6, 1.0], [-1.46, 1.31], [.04, 1.38], [.78, 1.0]], bp: -.5, hb: true, plR: .46 },
  suv: { top: [[-2.1, .5], [-2.12, 1.0], [-2.08, 1.5], [-1.88, 1.6], [.42, 1.62], [1.1, 1.12], [1.96, 1.0], [2.1, .78], [2.1, .5]], ws: [5, 4], rw: [2, 3], win: [[-1.9, 1.15], [-1.8, 1.53], [.38, 1.56], [1.0, 1.15]], bp: -.42, hb: true, plR: .42, clad: true },
  pickup: { top: [[-2.66, .62], [-2.67, 1.14], [-1.06, 1.14], [-1.0, 1.8], [.62, 1.82], [1.3, 1.26], [2.46, 1.16], [2.66, .94], [2.66, .62]], ws: [5, 4], rw: [2, 3], win: [[-.92, 1.29], [-.92, 1.72], [.58, 1.75], [1.2, 1.29]], bp: -.12, bed: [-2.56, -1.1], rwY: [1.36, 1.7], tailV: [.66, 1.06], plR: .26, clad: true },
  van: { top: [[-2.02, .45], [-2.04, 1.76], [-1.94, 1.83], [.7, 1.84], [1.3, 1.22], [1.84, 1.02], [2.02, .74], [2.02, .45]], ws: [4, 3], rw: null, win: [[.02, 1.2], [.02, 1.72], [.66, 1.75], [1.2, 1.2]], win2: [[[-1.76, 1.2], [-1.74, 1.7], [-.12, 1.74], [-.12, 1.2]]], bp: null, tailV: [.72, 1.2], plR: .42, rearGlass: [1.24, 1.68] }
};
// --- atlas de detalles (512×512): fila de celdas lisas de 32×64, plástico texturado, parrilla de panal, lente de faro trasero y patentes ---
// Tres lienzos con el mismo diseño: color, rugosidad/metal (G/B) y máscara de luces (R = faro trasero, G = óptica delantera).
const CELL = { glass: 0, trim: 1, chrome: 2, rubber: 3, housing: 4, refl: 5, proj: 6, drl: 7, amber: 8, red: 9, dred: 10, rev: 11, mirror: 12, dark: 13, frame: 14, disc: 15 };
const REG = { plastic: [0, 64, 256, 192], grille: [256, 64, 512, 192], tail: [0, 192, 256, 256], plate: [1, 257, 127, 295] };
const PLATE_W = 128, PLATE_H = 40, PLATE_N = 24;
const CAR_ATLAS = (() => {
  const mk = () => { const c = document.createElement('canvas'); c.width = c.height = 512; return [c, c.getContext('2d')]; };
  const [cc, g] = mk(), [co, o] = mk(), [ce, e] = mk();
  o.fillStyle = 'rgb(0,200,0)'; o.fillRect(0, 0, 512, 512); e.fillStyle = '#000'; e.fillRect(0, 0, 512, 512);
  const orm = (r, m) => `rgb(0,${Math.round(r * 255)},${Math.round(m * 255)})`;
  // [color, rugosidad, metal, máscara de luz]
  const cells = [['#0b1013', .05, .3], ['#0c0d0e', .22, 0], ['#dfe2e4', .1, 1], ['#111', .9, 0], ['#5d6266', .25, .8], ['#e9ebed', .05, 1, '#007000'], ['#1c2328', .02, .6, '#003000'], ['#f6f7f8', .2, 0, '#00ff00'], ['#d77a18', .12, .25], ['#9a0e0b', .1, .5, '#ff0000'], ['#470606', .2, .4, '#5a0000'], ['#b9bec2', .06, .9], ['#a2abb0', .02, 1], ['#26282a', .7, 0], ['#121212', .6, 0], ['#5c5f61', .4, .7]];
  cells.forEach(([c, r, m, em], i) => { g.fillStyle = c; g.fillRect(i * 32, 0, 32, 64); o.fillStyle = orm(r, m); o.fillRect(i * 32, 0, 32, 64); if (em) { e.fillStyle = em; e.fillRect(i * 32, 0, 32, 64); } });
  const rnd = (() => { let s = 11; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
  // plástico gris texturado (paragolpes, zócalos, caja de la pickup): grano fino
  g.fillStyle = '#2c2e30'; g.fillRect(0, 64, 256, 128); for (let i = 0; i < 9000; i++) { const v = 30 + rnd() * 34 | 0; g.fillStyle = `rgb(${v},${v + 1},${v + 3})`; g.fillRect(rnd() * 256 | 0, 64 + rnd() * 128 | 0, 1 + (rnd() < .3), 1); }
  o.fillStyle = orm(.78, 0); o.fillRect(0, 64, 256, 128);
  // parrilla de panal
  g.fillStyle = '#060707'; g.fillRect(256, 64, 256, 128); g.strokeStyle = '#34373a'; g.lineWidth = 2.2;
  for (let r = 0; r < 12; r++) for (let q = 0; q < 18; q++) { const cx = 256 + q * 15 + (r & 1) * 7.5, cy = 64 + r * 11.5; g.beginPath(); for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3 + Math.PI / 6; g.lineTo(cx + Math.cos(a) * 7, cy + Math.sin(a) * 7); } g.closePath(); g.stroke(); }
  o.fillStyle = orm(.4, .3); o.fillRect(256, 64, 256, 128);
  // lente interior del faro trasero: facetas rojas en franjas
  for (let y = 0; y < 64; y += 4) for (let x = 0; x < 256; x += 8) { const k = ((x >> 3) + (y >> 2)) & 1; g.fillStyle = k ? '#a8120e' : '#6e0906'; g.fillRect(x, 192 + y, 8, 4); e.fillStyle = k ? '#ff0000' : '#b00000'; e.fillRect(x, 192 + y, 8, 4); }
  o.fillStyle = orm(.14, .45); o.fillRect(0, 192, 256, 64);
  o.fillStyle = orm(.45, .1); o.fillRect(0, 256, 512, 256);
  const T = (c, srgb) => { const t = new THREE.CanvasTexture(c); t.anisotropy = maxAniso; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
  return { canvas: cc, g, map: T(cc, true), orm: T(co), em: T(ce) };
})();
// patente: Mercosur (blanca con franja azul) o la anterior (negra con letras blancas)
function drawPlate(i, txt, merc) {
  const g = CAR_ATLAS.g, x = (i % 4) * PLATE_W, y = 256 + Math.floor(i / 4) * PLATE_H, w = PLATE_W, h = PLATE_H;
  g.save(); g.translate(x, y);
  if (merc) {
    g.fillStyle = '#f3f3ef'; g.fillRect(0, 0, w, h); g.fillStyle = '#1b3f94'; g.fillRect(0, 0, w, 9);
    g.fillStyle = '#fff'; g.font = 'bold 6px Arial'; g.textAlign = 'center'; g.fillText('REPUBLICA ARGENTINA', w / 2, 7);
    g.fillStyle = '#74acdf'; g.fillRect(4, 2, 9, 5); g.fillStyle = '#fff'; g.fillRect(4, 3.7, 9, 1.6);
    g.fillStyle = '#111'; g.font = 'bold 25px Arial'; g.scale(.86, 1); g.fillText(txt, w / 2 / .86, 34); g.setTransform(1, 0, 0, 1, x, y);
    g.strokeStyle = '#222'; g.lineWidth = 1.5; g.strokeRect(.75, .75, w - 1.5, h - 1.5);
  } else {
    g.fillStyle = '#151515'; g.fillRect(0, 0, w, h); g.strokeStyle = '#d8d8d8'; g.lineWidth = 1.5; g.strokeRect(2, 2, w - 4, h - 4);
    g.fillStyle = '#e8e8e8'; g.font = 'bold 6px Arial'; g.textAlign = 'center'; g.fillText('ARGENTINA', w / 2, 9);
    g.font = 'bold 25px Arial'; g.scale(.9, 1); g.fillText(txt, w / 2 / .9, 34);
  }
  g.restore();
}
// G042: 24 patentes distintas en el atlas (cada auto elige una con un corrimiento de uv por instancia, sin textura por auto). Dos de cada
// tres son Mercosur (desde 2016: AA 000 AA; hoy se emiten de AA a AH) y el resto del formato anterior (1995-2016: ABC 123, de AAA a PZZ).
{
  let sd = 20261124; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647, L = s => s[Math.floor(rnd() * s.length)];
  const AZ = 'ABCDEFGHIJKLMNOPRSTUVWXYZ', D = () => Math.floor(rnd() * 10), seen = new Set();
  for (let i = 0; i < PLATE_N; i++) {
    let txt, merc;
    do { merc = i % 3 !== 2; txt = merc ? `A${L('ABCDEEFFGGH')} ${D()}${D()}${D()} ${L(AZ)}${L(AZ)}` : `${L('ABCDEFGHIJKLMNOP')}${L(AZ)}${L(AZ)} ${D()}${D()}${D()}`; } while (seen.has(txt));
    seen.add(txt); drawPlate(i, txt, merc);
  }
}
// reflejo de calle para la pintura y los vidrios: equirectangular con cielo, una franja de fachadas, vereda y asfalto. El environment de la
// escena es solo cielo y en los costados de un auto (que reflejan el horizonte) no dejaba ver nada: la pintura salía mate (G006).
const CAR_ENV = (() => {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d'), H = 256;
  let gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#6f9fd2'); gr.addColorStop(.75, '#c4d6e6'); gr.addColorStop(1, '#eef2f4'); g.fillStyle = gr; g.fillRect(0, 0, 1024, H);
  let s = 5; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let x = 0; x < 1024;) { const w = 30 + rnd() * 70, h = 28 + rnd() * 70, v = 95 + rnd() * 70 | 0; g.fillStyle = `rgb(${v},${v - 6},${v - 14})`; g.fillRect(x, H - h, w + 1, h); g.fillStyle = 'rgba(20,25,30,.55)'; for (let yy = H - h + 8; yy < H - 12; yy += 14) for (let xx = x + 5; xx < x + w - 8; xx += 13) g.fillRect(xx, yy, 7, 8); x += w; }
  for (let i = 0; i < 14; i++) { const x = rnd() * 1024, r = 18 + rnd() * 22; g.fillStyle = '#2f3a2a'; g.beginPath(); g.ellipse(x, H - 30 - rnd() * 20, r * 1.3, r, 0, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = '#8e8a82'; g.fillRect(0, H, 1024, 14);
  gr = g.createLinearGradient(0, H + 14, 0, 512); gr.addColorStop(0, '#4a4a49'); gr.addColorStop(1, '#262626'); g.fillStyle = gr; g.fillRect(0, H + 14, 1024, 512 - H - 14);
  const t = new THREE.CanvasTexture(c); t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace;
  const rt = pmrem.fromEquirectangular(t); t.dispose(); return rt.texture;
})();
// uniformes compartidos de las luces (los pone lights() según la hora); el freno y si el auto está andando van por instancia
const CAR_U = { uHead: { value: .2 }, uTail: { value: .3 } };
// pintura: un material para todos (color por instancia); metalizado o liso por instancia (aMetal), con laca y reflejo de la calle
const MAT_PAINT = new THREE.MeshPhysicalMaterial({ color: '#ffffff', metalness: .6, roughness: .32, clearcoat: 1, clearcoatRoughness: .04, envMap: CAR_ENV, envMapIntensity: 1.1 });
// G059: librea por instancia (aLiv = [prendida, bajo de la carrocería, cola, cintura], en coordenadas del auto). La de los patrulleros
// municipales (pz_f1): auto blanco, franja verde baja que da toda la vuelta (también por la trompa) y, atrás en los costados, la vela del logo
// en celeste y verde. Se pinta en el shader con la posición local: sin textura ni malla por auto.
MAT_PAINT.onBeforeCompile = sh => {
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aMetal; attribute vec4 aLiv; varying float vMetal; varying vec4 vLiv; varying vec3 vLP, vLN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMetal = aMetal; vLiv = aLiv; vLP = position; vLN = normal;');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vMetal; varying vec4 vLiv; varying vec3 vLP, vLN;').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor *= vMetal;')
    .replace('#include <color_fragment>', `#include <color_fragment>
    if ( vLiv.x > .5 ) {
      float y = vLP.y - vLiv.y, sd = step( .55, abs( vLN.x ) );
      vec3 VERDE = vec3( .045, .40, .05 ), CELESTE = vec3( .09, .42, .74 );
      float fr = step( .13, y ) * step( y, .26 );
      // vela: triángulo de base abajo y punta arriba, ocupa el último metro y pico del costado; mitad trasera celeste, delantera verde
      float u = ( vLP.z - vLiv.z - .14 ) / 1.2, v = ( y - .3 ) / max( .2, vLiv.w - vLiv.y - .34 );
      float tri = sd * step( 0., u ) * step( u, 1. ) * step( 0., v ) * step( v, 1. - abs( u - .45 ) * 2. );
      if ( fr > .5 ) diffuseColor.rgb = VERDE;
      else if ( tri > .5 ) diffuseColor.rgb = u < .45 ? CELESTE : VERDE;
    }`);
};
// detalles (vidrios, burletes, cromo, ópticas, faros, parrillas, plásticos, patente): un solo material con el atlas; la patente se corre por
// instancia (aInst.xy), aInst.z = freno, aInst.w = luces prendidas (0 en los estacionados)
const MAT_DETAIL = std({ map: CAR_ATLAS.map, roughnessMap: CAR_ATLAS.orm, metalnessMap: CAR_ATLAS.orm, roughness: 1, metalness: 1, emissive: new THREE.Color('#ffffff'), emissiveMap: CAR_ATLAS.em, envMap: CAR_ENV, envMapIntensity: 1.2 });
MAT_DETAIL.onBeforeCompile = sh => {
  Object.assign(sh.uniforms, CAR_U);
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aPlate; attribute vec4 aInst; varying vec2 vLit;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv += aPlate * aInst.xy; vLit = aInst.zw;');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uHead, uTail; varying vec2 vLit;').replace('#include <emissivemap_fragment>', 'vec4 emT = texture2D( emissiveMap, vEmissiveMapUv );\ntotalEmissiveRadiance = ( vec3( 1., .05, .02 ) * emT.r * ( uTail + vLit.x * 3.5 ) + vec3( 1., .95, .86 ) * emT.g * uHead ) * vLit.y;');
};
// lente de ópticas y faros: espejo semitransparente sobre el reflector (se ve el interior y el brillo de la lente)
const MAT_LENS = std({ vertexColors: true, metalness: 1, roughness: .03, transparent: true, opacity: .32, depthWrite: false, envMap: CAR_ENV, envMapIntensity: 2.4 });
// ruedas: un material con color por vértice; metal según el brillo del color (llanta y disco metálicos, cubierta de goma)
const MAT_WHEEL = std({ vertexColors: true, metalness: 1, roughness: 1, envMap: CAR_ENV });
MAT_WHEEL.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nfloat wk = smoothstep( .12, .3, dot( vColor.rgb, vec3( .333 ) ) ); metalnessFactor = wk * .9; roughnessFactor = mix( .92, .28, wk );'); };
const BEAM_MAT = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 });
const CARG = {};
// G006: carrocería por secciones (loft): bajo recogido, costado abombado, cintura marcada, invernadero con tumblehome, techo curvo y puntas
// redondeadas en planta (superelipse); pasaruedas recortados. Ópticas y faros hundidos en la chapa (labio del color de la carrocería, carcasa,
// reflectores cromados, proyector, tira de LED y lente), paragolpes del color de la carrocería con la parte baja de plástico gris texturado.
// Rendimiento: todo se dibuja instanciado por tipo de auto (pintura, detalles, lentes) y las ruedas de todos los autos en una sola malla:
// el costo en draw calls ya no crece con la cantidad de autos (antes ~11 por auto).
const CAR_SE = 6;
function carGeo(kind) {
  if (CARG[kind]) return CARG[kind];
  const d = CAR_DIMS[kind], P = CAR_PROF[kind], W = d.W, hW = W / 2, yb = d.yb, AR = d.wr + .07, AXZ = [d.wo + d.wb / 2, d.wo - d.wb / 2];
  const NP = g => { g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); return g; };
  const NI = g => { g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k); if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); return g; };
  const zs = P.top.map(p => p[0]), zr = Math.min(...zs), zf = Math.max(...zs), zc = (zf + zr) / 2, hL = (zf - zr) / 2;
  const yTop = z => { let y = yb + .1; for (let i = 1; i < P.top.length; i++) { const [z0, y0] = P.top[i - 1], [z1, y1] = P.top[i], lo = Math.min(z0, z1), hi = Math.max(z0, z1); if (z < lo - 1e-4 || z > hi + 1e-4) continue; y = Math.max(y, hi - lo < 1e-3 ? Math.max(y0, y1) : y0 + (y1 - y0) * (z - z0) / (z1 - z0)); } return y; };
  const yBelt0 = P.win[0][1] - .03;
  const halfW = z => { const u = clamp(Math.abs(z - zc) / hL, 0, 1); return hW * Math.pow(Math.max(0, 1 - Math.pow(u, CAR_SE)), 1 / CAR_SE); }; // en las puntas el ancho llega a 0: la tapa queda cerrada (con un mínimo quedaba una ranura vertical al medio)
  const section = (z, arches = true) => {
    const hw = halfW(z), yt = yTop(z), yB = Math.min(yBelt0, yt - .1), g = clamp((yt - yBelt0) / .3, 0, 1), hr = hw * lerp(.9, .76, g);
    const S = [[hw * .82, yb], [hw * .965, yb + .09], [hw, yb + (yB - yb) * .45], [hw * .99, yB - .02], [hw * .955, yB + .03], [lerp(hw * .955, hr, .55), (yB + .03 + yt - .045) / 2], [hr, yt - .045], [hr * .92, yt - .012], [hr * .5, yt]];
    let yc = yb;
    if (arches) for (const wz of AXZ) { const dz = z - wz; if (Math.abs(dz) >= AR) continue; const ya = d.wr + Math.sqrt(AR * AR - dz * dz); for (let j = 0; j < 4; j++) if (S[j][1] < ya) { S[j][1] = Math.min(ya, S[4][1] - .01 * (4 - j)); S[j][0] = hw * lerp(.97, .99, j / 3); } yc = Math.max(yc, ya - .02); }
    return { S, yc, yt, yB, hw, hr };
  };
  const secX = (S, y) => { if (y < S[0][1]) return -1; for (let j = 1; j < S.length; j++) { const [x0, y0] = S[j - 1], [x1, y1] = S[j]; if (y >= y0 && y <= y1 && y1 > y0) return x0 + (x1 - x0) * (y - y0) / (y1 - y0); } return -1; };
  const sideX = (z, y) => { const { S } = section(z, false); y = Math.min(y, S[S.length - 1][1] - .001); const x = secX(S, y); return x < 0 ? S[2][0] : x; };
  const topY = (z, x) => { const { S, yt } = section(z, false), Q = S.slice(5).concat([[0, yt + .004]]); x = Math.abs(x); for (let j = 1; j < Q.length; j++) { const [x0, y0] = Q[j - 1], [x1, y1] = Q[j]; if (x <= x0 && x >= x1) return y0 + (y1 - y0) * (x0 - x) / Math.max(1e-4, x0 - x1); } return yt; };
  // superficie de la trompa / la cola: el z de la chapa en (x, y), buscado por bisección sobre las secciones, y su normal
  const inside = (z, x, y) => { const { S } = section(z, false); return Math.abs(x) <= secX(S, y); };
  const surfZ = (x, y, front) => { const e = front ? zf : zr; if (!inside(zc, x, y)) return e; let a = zc, b = e; for (let k = 0; k < 24; k++) { const m = (a + b) / 2; if (inside(m, x, y)) a = m; else b = m; } return a; };
  const _a = new V3(), _b = new V3();
  const onSurf = (x, y, off, front) => { const p = new V3(x, y, surfZ(x, y, front)), e = .012; _a.set(x + e, y, surfZ(x + e, y, front)).sub(p); _b.set(x, y + e, surfZ(x, y + e, front)).sub(p); const n = _a.cross(_b).normalize(); if (n.z * (front ? 1 : -1) + n.x * Math.sign(x) * .3 < 0) n.negate(); return p.addScaledVector(n, off); };
  // malla de una grilla (a, b) → punto, con uv = (a, b); la orienta para que mire hacia "out"
  const grid = (na, nb, f, out) => { const pos = [], uv = [], idx = []; for (let i = 0; i <= na; i++) for (let j = 0; j <= nb; j++) { const p = f(i / na, j / nb); pos.push(p.x, p.y, p.z); uv.push(i / na, j / nb); } for (let i = 0; i < na; i++) for (let j = 0; j < nb; j++) { const a = i * (nb + 1) + j, b = a + 1, c = a + nb + 2, e = a + nb + 1; idx.push(a, b, c, a, c, e); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); const n = new V3().fromBufferAttribute(g.attributes.normal, Math.floor(pos.length / 6)); if (n.dot(out) < 0) { for (let k = 0; k < idx.length; k += 3) { const t = idx[k + 1]; idx[k + 1] = idx[k + 2]; idx[k + 2] = t; } g.setIndex(idx); g.computeVertexNormals(); } return NI(g); };
  const sPatch = (front, out, na, nb, f) => grid(na, nb, (u, v) => { const [x, y, off] = f(u, v); return onSurf(x, y, off, front); }, out);
  // --- listas: pintura (solo posición y normal), detalles (con uv en el atlas) y lentes ---
  const PAINT_L = [], DET = [], LENS_L = [];
  const tintL = (g, hex) => { const c = new THREE.Color(hex), a = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) c.toArray(a, i); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
  const uvMap = (g, f) => { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) { const [u, v] = f(uv.getX(i), uv.getY(i), i); uv.setXY(i, u, v); } return g; };
  const D = (g, m, plate = 0) => { g = NI(g); if (typeof m === 'number') uvMap(g, () => [(m * 32 + 16) / 512, 1 - 32 / 512]); else { const [x0, y0, x1, y1] = m; uvMap(g, (u, v) => [(x0 + 1 + clamp(u, 0, 1) * (x1 - x0 - 2)) / 512, 1 - (y0 + 1 + (1 - clamp(v, 0, 1)) * (y1 - y0 - 2)) / 512]); } g.setAttribute('aPlate', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill(plate), 1)); DET.push(g); return g; };
  const box = (m, w, h, l, x, y, z, ry = 0, rx = 0) => D(new THREE.BoxGeometry(w, h, l).rotateX(rx).rotateY(ry).translate(x, y, z), m);
  // --- carrocería (loft) ---
  const NS = 52, pos = [], idx = [];
  let NR = 0;
  for (let i = 0; i < NS; i++) {
    const z = zc - Math.cos(Math.PI * i / (NS - 1)) * hL, { S, yc, yt } = section(z), ring = [[0, yc]].concat(S, [[0, yt + .004]], S.slice().reverse().map(([x, y]) => [-x, y]));
    NR = ring.length; for (const [x, y] of ring) pos.push(x, y, z);
  }
  // grupos: 0 pintura, 1 vidrio (luneta de portón, vidrios traseros del utilitario), 2 negro, 3 plástico gris texturado (paragolpes bajos, zócalos)
  const rz0 = P.rw ? zr - .01 : 0, rz1 = P.rw ? Math.max(P.top[P.rw[0]][0], P.top[P.rw[1]][0]) : 0, rzA = P.rw ? Math.min(P.top[P.rw[0]][0], P.top[P.rw[1]][0]) : 0, steep = P.rw && (Math.abs(P.top[P.rw[1]][1] - P.top[P.rw[0]][1]) > 1.4 * Math.abs(P.top[P.rw[1]][0] - P.top[P.rw[0]][0]) || P.hb);
  const IDX = [[], [], [], []], V = (k, c) => pos[k * 3 + c];
  for (let i = 0; i < NS - 1; i++) for (let j = 0; j < NR; j++) {
    const a = i * NR + j, b = i * NR + (j + 1) % NR, c = (i + 1) * NR + (j + 1) % NR, e = (i + 1) * NR + j;
    const x = (V(a, 0) + V(b, 0) + V(c, 0) + V(e, 0)) / 4, y = (V(a, 1) + V(b, 1) + V(c, 1) + V(e, 1)) / 4, z = (V(a, 2) + V(c, 2)) / 2, hw = halfW(z);
    let grp = 0;
    if (P.rwY) { if (z > rzA - .06 && z < rz1 + .03 && y > P.rwY[0] - .04 && y < P.rwY[1] + .04 && Math.abs(x) < hw * .56) grp = y > P.rwY[0] && y < P.rwY[1] && Math.abs(x) < hw * .5 ? 1 : 2; }
    else if (P.rw && steep && z > rz0 && z < rz1 + .03 && y > yBelt0 + .02 && Math.abs(x) < hw * .8) grp = z < rz1 - .03 && y > yBelt0 + .07 && y < yTop(z) + .01 && Math.abs(x) < hw * .7 ? 1 : 2;
    if (P.rearGlass && z < zr + .06 && y > P.rearGlass[0] && y < P.rearGlass[1] && Math.abs(x) < hw * .8) grp = Math.abs(x) < .035 || Math.abs(x) > hw * .72 ? 2 : 1;
    if (y < yb + .13 && (z > zf - .42 || z < zr + .42)) grp = 3;
    if (P.clad && y < yb + .1) grp = 3;
    IDX[grp].push(a, b, c, a, c, e);
  }
  const loft = new THREE.BufferGeometry(); loft.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); loft.setIndex(IDX.flat()); loft.computeVertexNormals();
  // en las puntas las secciones se cierran en una línea vertical: la normal ahí apunta hacia adelante o atrás (si no, queda una raya oscura al medio)
  { const nr = loft.attributes.normal; for (const [i0, sz] of [[0, -1], [NS - 1, 1]]) for (let j = 0; j < NR; j++) nr.setXYZ(i0 * NR + j, 0, 0, sz); }
  const part = k => { const g = new THREE.BufferGeometry(); g.setAttribute('position', loft.attributes.position); g.setAttribute('normal', loft.attributes.normal); g.setIndex(IDX[k]); return g.toNonIndexed(); };
  PAINT_L.push(NP(part(0)));
  if (IDX[1].length) D(part(1), CELL.glass); if (IDX[2].length) D(part(2), CELL.trim);
  { const g = NI(part(3)), p = g.attributes.position; D(uvMap(g, (u, v, i) => [p.getX(i) / W + .5 + p.getZ(i) * .15, (p.getY(i) - yb) / .3]), REG.plastic); }
  // --- vidrios laterales con burlete negro alrededor y parante B negro ---
  for (const win of [P.win].concat(P.win2 || [])) {
    const [wr0, wr1, wf1, wf0] = win, cz = (wr0[0] + wr1[0] + wf1[0] + wf0[0]) / 4, cy = (wr0[1] + wr1[1] + wf1[1] + wf0[1]) / 4;
    const quadPt = (u, v, grow) => { const zb = lerp(wr0[0], wf0[0], u), yb0 = lerp(wr0[1], wf0[1], u), zt = lerp(wr1[0], wf1[0], u), yt0 = lerp(wr1[1], wf1[1], u); let z = lerp(zb, zt, v), y = lerp(yb0, yt0, v); const dz = z - cz, dy = y - cy, k = Math.max(1e-6, Math.hypot(dz, dy)); z += dz / k * grow; y += dy / k * grow; return [z, y]; };
    for (const s of [-1, 1]) {
      for (const [m, grow, off] of [[CELL.trim, .035, .004], [CELL.glass, -.005, .008]]) D(grid(8, 4, (u, v) => { const [z, y] = quadPt(u, v, grow); return new V3(s * (sideX(z, y) + off), y, z); }, new V3(s, 0, 0)), m);
      // moldura negra de cintura bajo la ventanilla
      for (let k = 0; k < 6; k++) { const za = lerp(wr0[0], wf0[0], k / 6), zb2 = lerp(wr0[0], wf0[0], (k + 1) / 6), zm = (za + zb2) / 2, y = lerp(wr0[1], wf0[1], (k + .5) / 6) - .035; box(CELL.trim, .016, .02, zb2 - za + .01, s * (sideX(zm, y) + .006), y, zm); }
    }
  }
  const [wr0, wr1, wf1, wf0] = P.win;
  for (const s of [-1, 1]) if (P.bp !== null) { const y0 = P.win[0][1] - .01, y1 = lerp(wr1[1], wf1[1], .5) + .02; D(grid(1, 6, (u, v) => { const y = lerp(y0, y1, v), z = P.bp + (u - .5) * .1; return new V3(s * (sideX(z, y) + .011), y, z); }, new V3(s, 0, 0)), CELL.trim); }
  // --- parabrisas y luneta: siguen la curva del techo ---
  const roofGlass = (iA, iB, inset) => {
    const za = Math.min(P.top[iA][0], P.top[iB][0]), zb = Math.max(P.top[iA][0], P.top[iB][0]);
    for (const [m, grow, off, wk] of [[CELL.trim, .04, .004, .97], [CELL.glass, -.005, .008, .9]]) D(grid(10, 8, (u, v) => { const z = lerp(za + inset - grow, zb - inset + grow, u), { hr } = section(z, false), x = (v * 2 - 1) * hr * wk; return new V3(x, topY(z, x) + off, z); }, new V3(0, 1, 0)), m);
    return [za, zb];
  };
  const [, wsb] = roofGlass(P.ws[0], P.ws[1], .05); if (P.rw && !steep) roofGlass(P.rw[0], P.rw[1], .05);
  for (const s of [-1, 1]) { const z = wsb - .1, x = s * .3 - .15, y = topY(z, x) + .025; box(CELL.rubber, .55, .016, .022, x, y, z, s * .12); }
  // --- ópticas y faros hundidos: labio de chapa que sube hasta la lente, carcasa, interior y lente semitransparente ---
  const lamp = (front, s, x0, x1, yb0, yb1, yt0, yt1, inner) => {
    const out = new V3(s * .3, 0, front ? 1 : -1), wM = Math.abs(x1 - x0), hM = (yt0 + yt1 - yb0 - yb1) / 2;
    const at = (u, v, grow = 0) => { const cu = u - .5, cv = v - .5; u = .5 + cu * (1 + 2 * grow / wM); v = .5 + cv * (1 + 2 * grow / hM); return [s * lerp(x0, x1, u), lerp(lerp(yb0, yb1, u), lerp(yt0, yt1, u), v)]; };
    const per = t => { const k = Math.min(3, Math.floor(t * 4)), f = t * 4 - k; return k === 0 ? [f, 0] : k === 1 ? [1, f] : k === 2 ? [1 - f, 1] : [0, 1 - f]; };
    PAINT_L.push(NP(sPatch(front, out, 28, 2, (t, w) => { const [u, v] = per(t), [x, y] = at(u, v, (1 - w) * .02); return [x, y, lerp(-.002, .03, w)]; })));
    D(sPatch(front, out, 6, 2, (u, v) => [...at(u, v), .005]), front ? CELL.housing : CELL.dred);
    inner((u, v, off, grow = 0) => [...at(u, v, grow), off], out);
    LENS_L.push(tintL(NP(sPatch(front, out, 8, 2, (u, v) => [...at(u, v), .03])), front ? "#e6ecef" : "#ff3322"));
  };
  const dome = (m, p, n, r, depth) => D(new THREE.SphereGeometry(1, 10, 3, 0, Math.PI * 2, 0, Math.PI / 2).scale(r, depth, r).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), n)).translate(p.x, p.y, p.z), m);
  const yF = yTop(zf - .1), yRt = Math.min(yTop(zr + .1), yBelt0) - .05;
  for (const s of [-1, 1]) {
    // óptica delantera: dos reflectores cromados, proyector, tira de LED arriba y giro ámbar en la punta
    const hH = P.tailV ? .16 : .12;
    lamp(true, s, hW * .5, hW * .95, yF - .065 - hH, yF - .05 - hH, yF - .06, yF - .035, (pt, out) => {
      for (const [u, r] of [[.3, .05], [.64, .044]]) { const [x, y] = pt(u, .45, 0), c = onSurf(x, y, .005, true), n = new V3().subVectors(c, onSurf(x, y, 0, true)).normalize(); dome(CELL.refl, c, n, r, .012); dome(CELL.proj, c.clone().addScaledVector(n, .011), n, r * .34, .008); }
      D(sPatch(true, out, 8, 1, (u, v) => pt(lerp(.04, .84, u), lerp(.8, .93, v), .014)), CELL.drl);
      D(sPatch(true, out, 2, 2, (u, v) => pt(lerp(.9, .97, u), lerp(.3, .7, v), .012)), CELL.amber);
    });
    // faro trasero: interior de facetas rojas y la luz de marcha atrás; horizontal envolvente o vertical en los parantes (pickup, utilitario)
    if (P.tailV) lamp(false, s, hW * .78, hW * .93, P.tailV[0], P.tailV[0], P.tailV[1], P.tailV[1], (pt, out) => { D(sPatch(false, out, 2, 6, (u, v) => pt(u, lerp(.26, .98, v), .014)), REG.tail); D(sPatch(false, out, 2, 1, (u, v) => pt(u, lerp(.04, .22, v), .014)), CELL.rev); });
    else lamp(false, s, hW * .5, hW * .96, yRt - .13, yRt - .12, yRt - .02, yRt, (pt, out) => { D(sPatch(false, out, 8, 2, (u, v) => pt(lerp(.24, .98, u), lerp(.08, .92, v), .014)), REG.tail); D(sPatch(false, out, 2, 2, (u, v) => pt(lerp(.04, .16, u), lerp(.25, .75, v), .014)), CELL.rev); });
    // espejo: carcasa del color de la carrocería, vidrio hacia atrás y brazo negro
    { const z = wf0[0] - .1, y = wf0[1] + .04, xb = sideX(z, wf0[1] - .03), x = s * (xb + .12); PAINT_L.push(NP(new THREE.SphereGeometry(1, 10, 6).scale(.1, .062, .05).translate(x, y, z))); D(new THREE.BoxGeometry(.16, .085, .006).translate(x, y, z - .046), CELL.mirror); box(CELL.trim, .1, .03, .06, s * (xb + .04), y - .035, z + .01); }
    // manijas
    for (const z of P.bp !== null ? [P.bp + .3, P.bp - .62] : [wf0[0] - .35]) { if (P.bed && z < P.bed[1]) continue; const y = P.win[0][1] - .14; box(CELL.trim, .026, .03, .18, s * (sideX(z, y) + .012), y, z); }
    // juntas de puertas
    for (const z of P.bp !== null ? [P.bp + .03, wf0[0] + .06].concat(P.hb ? [P.bp - .85] : P.rw && !P.bed ? [P.bp - .95] : []) : [wf0[0] + .06, -.1]) for (let k = 0; k < 4; k++) { const ya = lerp(yb + .14, P.win[0][1] - .03, k / 4), yb2 = lerp(yb + .14, P.win[0][1] - .03, (k + 1) / 4), ym = (ya + yb2) / 2; box(CELL.trim, .008, yb2 - ya + .005, .01, s * (sideX(z, ym) + .002), ym, z); }
    // forro negro dentro de cada pasaruedas
    for (const wz of AXZ) D(new THREE.CylinderGeometry(AR - .01, AR - .01, .3, 16, 1, true, Math.PI / 2 - 1.25, 2.5).rotateZ(Math.PI / 2).translate(s * (hW - .17), d.wr, wz), CELL.dark);
  }
  // --- trompa: parrilla de panal con marco, toma baja en el paragolpes, junta del paragolpes; cola: junta, patente con marco, escape ---
  const outF = new V3(0, 0, 1), outR = new V3(0, 0, -1);
  D(sPatch(true, outF, 8, 2, (u, v) => [(u - .5) * 2 * hW * .44, lerp(yF - .17, yF - .07, v), .006]), REG.grille);
  D(sPatch(true, outF, 8, 1, (u, v) => [(u - .5) * 2 * hW * .44, lerp(yF - .125, yF - .11, v), .016]), P.bed ? CELL.chrome : CELL.trim);
  D(sPatch(true, outF, 10, 2, (u, v) => [(u - .5) * 2 * hW * .62, lerp(yb + .1, yb + .23, v), .004]), REG.grille);
  for (const yy of [yF - .2, yb + .3]) D(sPatch(true, outF, 12, 1, (u, v) => [(u - .5) * 2 * hW * .9, yy + v * .007, .002]), CELL.trim);
  D(sPatch(false, outR, 12, 1, (u, v) => [(u - .5) * 2 * hW * .9, yb + .3 + v * .007, .002]), CELL.trim);
  const plate = (front, y) => { const out = front ? outF : outR; D(sPatch(front, out, 1, 1, (u, v) => [(u - .5) * .45, y + (v - .5) * .17, .006]), CELL.frame); const g = sPatch(front, out, 1, 1, (u, v) => [(u - .5) * .4, y + (v - .5) * .13, .012]); if (!front) uvMap(g, (u, v) => [1 - u, v]); D(g, REG.plate, 1); };
  plate(true, yb + .17); plate(false, yb + P.plR);
  { const x = -hW * .55, z = zr + .08; D(new THREE.CylinderGeometry(.03, .03, .2, 10, 1, true).rotateX(Math.PI / 2).translate(x, yb + .03, z), CELL.chrome); }
  if (P.bed) { const z0 = P.bed[0], z1 = P.bed[1], y = yTop((z0 + z1) / 2) + .01; D(new THREE.BoxGeometry(W - .2, .02, z1 - z0).translate(0, y, (z0 + z1) / 2), REG.plastic); }
  const paint = mergeGeometries(PAINT_L), detail = mergeGeometries(DET), lens = mergeGeometries(LENS_L);
  return CARG[kind] = { paint, detail, lens, tris: (paint.attributes.position.count + detail.attributes.position.count + lens.attributes.position.count) / 3 };
}
// rueda de radio 1 y ancho 1 (se escala por instancia a wr y tw): cubierta con hombro redondeado, llanta de 5 rayos con ventanas, barril, disco
// de freno y maza. La cara de la llanta mira a +x; las ruedas izquierdas se giran 180° (no se espejan, así sirven las instancias).
const WHEEL_GEO = (() => {
  const tint = (g, hex) => { g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
  const inv = g => { g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) { const at = g.attributes[k], s = at.itemSize; for (let i = 0; i < at.count; i += 3) for (let c = 0; c < s; c++) { const t = at.array[(i + 1) * s + c]; at.array[(i + 1) * s + c] = at.array[(i + 2) * s + c]; at.array[(i + 2) * s + c] = t; } } const n = g.attributes.normal; for (let i = 0; i < n.array.length; i++) n.array[i] *= -1; return g; };
  const tp = [[.62, -.46], [.86, -.5], [.96, -.42], [1, -.24], [1, .24], [.96, .42], [.86, .5], [.62, .46]].map(([r, y]) => new V2(r, y));
  const tire = new THREE.LatheGeometry(tp, 16).rotateZ(Math.PI / 2);
  const rimS = new THREE.Shape(); rimS.absarc(0, 0, .64, 0, Math.PI * 2, false);
  for (let k = 0; k < 5; k++) { const a0 = k * 1.2566 + .2, a1 = a0 + .82, r0 = .22, r1 = .55, h = new THREE.Path(); h.moveTo(Math.cos(a0) * r0, Math.sin(a0) * r0); h.absarc(0, 0, r1, a0, a1, false); h.lineTo(Math.cos(a1) * r0, Math.sin(a1) * r0); h.absarc(0, 0, r0, a1, a0, true); rimS.holes.push(h); }
  const rim = new THREE.ExtrudeGeometry(rimS, { depth: .1, bevelEnabled: false, curveSegments: 3 }).rotateY(Math.PI / 2).translate(.34, 0, 0);
  const barrel = inv(new THREE.CylinderGeometry(.635, .635, .74, 14, 1, true).rotateZ(Math.PI / 2).translate(.06, 0, 0));
  const disc = new THREE.CircleGeometry(.52, 12).rotateY(Math.PI / 2).translate(.12, 0, 0);
  const hub = new THREE.CylinderGeometry(.13, .16, .1, 10).rotateZ(Math.PI / 2).translate(.46, 0, 0);
  const hi = mergeGeometries([tint(tire, '#141414'), tint(rim, '#b7bbbe'), tint(barrel, '#7e8285'), tint(disc, '#4d5052'), tint(hub, '#2b2d2f')]);
  // versión lejana (~70 triángulos): cubierta de 10 lados y la llanta como un disco
  const lo = mergeGeometries([tint(new THREE.LatheGeometry([[.62, -.46], [1, -.4], [1, .4], [.62, .46]].map(([r, y]) => new V2(r, y)), 10).rotateZ(Math.PI / 2), '#141414'), tint(new THREE.CircleGeometry(.64, 10).rotateY(Math.PI / 2).translate(.44, 0, 0), '#a9adb0')]);
  return { hi, lo };
})();
// --- flota instanciada: por tipo una malla de pintura, una de detalles y una de lentes; las ruedas de todos en una ---
const FLEET = {}, FLEET_CAP = 96, WHEEL_CAP = 512;
// las ruedas no proyectan sombra (la de la carrocería las cubre) y las lejanas usan la versión simple
const wheelsIM = g => { const im = new THREE.InstancedMesh(g, MAT_WHEEL, WHEEL_CAP); im.count = 0; im.frustumCulled = false; im.castShadow = false; im.receiveShadow = true; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(im); return im; };
const WHEELS = wheelsIM(WHEEL_GEO.hi), WHEELS_LO = wheelsIM(WHEEL_GEO.lo);
function fleet(kind) {
  if (FLEET[kind]) return FLEET[kind];
  const G = carGeo(kind), cap = FLEET_CAP;
  const metal = new THREE.InstancedBufferAttribute(new Float32Array(cap), 1), inst = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4), liv = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4);
  for (const a of [metal, inst, liv]) a.setUsage(THREE.DynamicDrawUsage); G.paint.setAttribute('aMetal', metal); G.paint.setAttribute('aLiv', liv); G.detail.setAttribute('aInst', inst);
  const mk = (g, m, cast) => { const im = new THREE.InstancedMesh(g, m, cap); im.count = 0; im.visible = false; im.frustumCulled = false; im.castShadow = cast; im.receiveShadow = true; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(im); return im; };
  const paint = mk(G.paint, MAT_PAINT, true); paint.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); paint.instanceColor.setUsage(THREE.DynamicDrawUsage);
  const lens = mk(G.lens, MAT_LENS, false); lens.renderOrder = 2;
  return FLEET[kind] = { paint, detail: mk(G.detail, MAT_DETAIL, false), lens, metal, inst, liv, n: 0, cap };
}
// Copia la posición de cada auto visible a sus instancias. Corre en scene.onBeforeRender: three ya actualizó las matrices del mundo y todavía
// no armó la lista de dibujo ni el mapa de sombra; así respeta cualquier cambio de root.visible hecho en el cuadro (por ejemplo, el juego).
// Como las mallas instanciadas no se recortan solas, se descartan acá los autos fuera de cámara (con margen para que sus sombras largas
// de la tarde sigan entrando) y los lejanos usan la rueda simple.
const _fr = new THREE.Frustum(), _fpm = new THREE.Matrix4(), _sph = new THREE.Sphere(), _cp = new V3(), WHEEL_FAR2 = 32 * 32;
function syncFleet(cam) {
  for (const k in FLEET) FLEET[k].n = 0;
  let nw = 0, nl = 0;
  if (cam) { _fpm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); _fr.setFromProjectionMatrix(_fpm); _cp.setFromMatrixPosition(cam.matrixWorld); }
  for (const c of ALLCARS) {
    const r = c.rig; if (!r.root.visible) continue;
    const M = r.body.matrixWorld; _sph.center.setFromMatrixPosition(M); _sph.radius = r.d.L / 2 + 12;
    if (cam && !_fr.intersectsSphere(_sph)) continue;
    if (!r.solo) { // el colectivo (r.solo) es su propia malla: acá solo aporta las ruedas
      const F = FLEET[c.kind]; if (F.n >= F.cap) continue; const i = F.n++;
      F.paint.setMatrixAt(i, M); F.detail.setMatrixAt(i, M); F.lens.setMatrixAt(i, M); F.paint.setColorAt(i, r.color); F.metal.setX(i, r.metal); F.liv.setXYZW(i, ...r.liv);
      F.inst.setXYZW(i, r.pu, r.pv, c.brake, c.mode === 'drive' || c.mode === 'man' ? 1 : 0);
    }
    const far = cam && _sph.center.distanceToSquared(_cp) > WHEEL_FAR2;
    for (const w of r.wheels) { if (far) { if (nl < WHEEL_CAP) WHEELS_LO.setMatrixAt(nl++, w.w.matrixWorld); } else if (nw < WHEEL_CAP) WHEELS.setMatrixAt(nw++, w.w.matrixWorld); }
  }
  for (const k in FLEET) { const F = FLEET[k]; for (const im of [F.paint, F.detail, F.lens]) { im.count = F.n; im.visible = F.n > 0; im.instanceMatrix.needsUpdate = true; } F.paint.instanceColor.needsUpdate = F.metal.needsUpdate = F.inst.needsUpdate = F.liv.needsUpdate = true; }
  for (const [W, n] of [[WHEELS, nw], [WHEELS_LO, nl]]) { W.count = n; W.visible = n > 0; W.instanceMatrix.needsUpdate = true; }
}
{ const prev = scene.onBeforeRender; scene.onBeforeRender = function (...a) { prev.apply(this, a); syncFleet(a[2]); }; }
function makeCar(kind, color) {
  const d = CAR_DIMS[kind], root = new THREE.Group(), body = new THREE.Group(); root.add(body); root.userData.car = true; fleet(kind);
  const l = new THREE.Color(color).getHSL({}).l, wheels = [];
  for (const [sx, z, front] of [[-1, d.wo + d.wb / 2, 1], [1, d.wo + d.wb / 2, 1], [-1, d.wo - d.wb / 2, 0], [1, d.wo - d.wb / 2, 0]]) { const piv = new THREE.Object3D(); piv.position.set(sx * (d.W / 2 - d.tw / 2 - .03), d.wr, z); root.add(piv); const w = new THREE.Object3D(); w.scale.set(d.tw, d.wr, d.wr); if (sx < 0) w.rotation.y = Math.PI; piv.add(w); wheels.push({ piv, w, front }); }
  const beam = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 9).rotateX(-Math.PI / 2).translate(0, .03, d.L / 2 + 4.6), BEAM_MAT); beam.renderOrder = 3; beam.visible = false; root.add(beam);
  const pl = Math.floor(Math.random() * PLATE_N);
  const P = CAR_PROF[kind], zr = Math.min(...P.top.map(p => p[0]));
  return { root, body, wheels, d, beam, color: new THREE.Color(color), metal: l > .85 || l < .09 ? .15 : 1, pu: (pl % 4) * PLATE_W / 512, pv: -Math.floor(pl / 4) * PLATE_H / 512, liv: [0, d.yb, zr, P.win[0][1] - .03] };
}
// G004: colectivo verde y blanco (pz_b3). Una sola malla fusionada con color por vértice (1 draw call + su sombra); las ruedas van a la
// malla instanciada de todos los autos. Carrocería de cajas: pollera verde con filete rojo, cintura blanca, banda de ventanillas oscura
// con parantes blancos, filete verde y techo blanco redondeado; parabrisas alto, cartel de recorrido, puertas del lado derecho (−x local).
const BUS_DIMS = { L: 11.6, W: 2.5, wr: .5, tw: .27, wb: 5.85, wo: .33, yb: .32 };
let BUS_GEO = null, BUS_MAT = null;
function busGeo() {
  if (BUS_GEO) return BUS_GEO;
  const d = BUS_DIMS, W = d.W, hz = d.L / 2, AX = [d.wo + d.wb / 2, d.wo - d.wb / 2], parts = [];
  const add = (g, hex) => { g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); const c = new THREE.Color(hex), a = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) c.toArray(a, i); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); parts.push(g); };
  const B = (hex, w, y0, y1, z0, z1, x = 0) => add(new THREE.BoxGeometry(w, y1 - y0, z1 - z0).translate(x, (y0 + y1) / 2, (z0 + z1) / 2), hex);
  const VERDE = '#1f7a45', BLANCO = '#eeefeb', VIDRIO = '#14191c', ROJO = '#b3202a';
  // pollera verde cortada en los pasaruedas (con el hueco oscuro adentro)
  const cuts = [-hz, AX[1] - .72, AX[1] + .72, AX[0] - .72, AX[0] + .72, hz];
  for (let k = 0; k < cuts.length; k += 2) B(VERDE, W, d.yb, 1.05, cuts[k], cuts[k + 1]);
  for (const az of AX) { B('#0c0c0c', W - .5, d.yb, 1.05, az - .72, az + .72); B(VERDE, W, 1.02, 1.05, az - .72, az + .72); }
  B(ROJO, W + .01, 1.02, 1.08, -hz + .02, hz - .02);
  B(BLANCO, W, 1.05, 1.32, -hz, hz);
  // banda de ventanillas: vidrio apenas adentro y parantes blancos cada ~1,45 m
  B(VIDRIO, W - .03, 1.32, 2.36, -hz + .12, hz - .12);
  for (let z = -hz + .06; z <= hz - .05; z += (d.L - .12) / 8) B(BLANCO, W + .005, 1.32, 2.36, z - .07, z + .07);
  B(VERDE, W + .006, 2.36, 2.46, -hz, hz);
  add(new RoundedBoxGeometry(W, .6, d.L, 2, .14).translate(0, 2.7, 0), BLANCO);
  // trompa: parabrisas alto partido, cartel de recorrido, faros; cola: luneta y faros rojos
  B(VIDRIO, W - .2, 1.1, 2.62, hz - .01, hz + .012); B(BLANCO, .06, 1.1, 2.62, hz, hz + .02);
  B('#0a0a0a', 1.9, 2.66, 2.92, hz - .01, hz + .016); B('#e08a1c', 1.3, 2.74, 2.84, hz, hz + .022);
  for (const s of [-1, 1]) { B('#f2f1ea', .34, .55, .72, hz - .01, hz + .016, s * .9); B('#d77a18', .14, .55, .72, hz - .01, hz + .016, s * 1.12); B(ROJO, .22, .5, 1.0, -hz - .016, -hz + .01, s * 1.05); }
  B(VIDRIO, W - .5, 1.75, 2.55, -hz - .012, -hz + .01); B('#1a1a1a', 1.6, .35, .55, hz - .01, hz + .03);
  // puertas (lado derecho, −x): delantera y central, vidriadas casi enteras
  for (const [z0, z1] of [[hz - 1.55, hz - .5], [-.55, .65]]) { B('#2a3034', .02, .45, 2.5, z0, z1, -W / 2 - .006); B(VIDRIO, .02, .9, 2.4, z0 + .06, z1 - .06, -W / 2 - .012); }
  // espejos colgados adelante
  for (const s of [-1, 1]) B('#111', .08, 1.9, 2.25, hz - .05, hz + .25, s * (W / 2 + .2));
  return BUS_GEO = mergeGeometries(parts);
}
function makeBus() {
  const d = BUS_DIMS, root = new THREE.Group(), body = new THREE.Group(); root.add(body); root.userData.car = true;
  if (!BUS_MAT) BUS_MAT = std({ vertexColors: true, roughness: .38, metalness: 0, envMap: CAR_ENV, envMapIntensity: .9 });
  const mesh = new THREE.Mesh(busGeo(), BUS_MAT); mesh.castShadow = true; mesh.receiveShadow = true; body.add(mesh);
  const wheels = [], xo = d.W / 2 - d.tw / 2 - .1;
  for (const [x, z, front] of [[-xo, d.wo + d.wb / 2, 1], [xo, d.wo + d.wb / 2, 1], [-xo, d.wo - d.wb / 2, 0], [xo, d.wo - d.wb / 2, 0], [-(xo - d.tw - .02), d.wo - d.wb / 2, 0], [xo - d.tw - .02, d.wo - d.wb / 2, 0]]) { const piv = new THREE.Object3D(); piv.position.set(x, d.wr, z); root.add(piv); const w = new THREE.Object3D(); w.scale.set(d.tw, d.wr, d.wr); if (x < 0) w.rotation.y = Math.PI; piv.add(w); wheels.push({ piv, w, front }); }
  const beam = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 10).rotateX(-Math.PI / 2).translate(0, .03, d.L / 2 + 5), BEAM_MAT); beam.renderOrder = 3; beam.visible = false; root.add(beam);
  return { root, body, wheels, d, beam, solo: true };
}
// G059: patrullero municipal estacionado (pz_f1): utilitario tipo Kangoo blanco liso con la librea de la Municipalidad
function patrullero(x, z, yaw) { const c = staticParked(x, z, yaw, 'van'), r = c.rig; r.color.set('#f3f4f1'); r.metal = .15; r.liv[0] = 1; return c; }
// luces según la hora (n = noche 0..1): compartidas por todos los autos; el reflejo de la calle se apaga de noche
function carLights(n) { CAR_U.uHead.value = .2 + n * 6; CAR_U.uTail.value = .3 + n * 1.6; BEAM_MAT.opacity = n * .28; const env = lerp(1, .12, n); MAT_PAINT.envMapIntensity = 1.1 * env; MAT_DETAIL.envMapIntensity = 1.2 * env; MAT_LENS.envMapIntensity = 2.4 * env; MAT_WHEEL.envMapIntensity = env; if (BUS_MAT) BUS_MAT.envMapIntensity = .9 * env; }
const CARS = [], ALLCARS = [];
let carId = 0;
class Car {
  constructor(kind = pickKind(), color = mpick(CAR_COLORS)) { this.id = carId++; this.kind = kind; this.rig = kind === 'bus' ? makeBus() : makeCar(kind, color); this.len = this.rig.d.L; this.v = 0; this.s = 0; this.path = null; this.active = false; this.mode = 'drive'; this.pos = new V3(); this.hx = 1; this.hz = 0; this.yaw = 0; this.v0 = MR(8, 11); this.brake = 0; this.acc = 0; this.park = null; this.ignorePed = null; this.spot = null; this.tan = new V3(); this.steer = 0; scene.add(this.rig.root); this.rig.root.visible = false; CARS.push(this); ALLCARS.push(this); }
  lights(n) { carLights(n); this.rig.beam.visible = n > .05 && (this.mode === 'drive' || this.mode === 'man'); }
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
    r.beam.visible = NIGHT > .05 && (this.mode === 'drive' || this.mode === 'man');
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
// G004: el colectivo baja por Madero y dobla a la izquierda en Constitución hacia Sarmiento (en pz_b3 se lo ve de costado sobre
// Constitución, cerca de la esquina con Madero, yendo a −x). Usa el mismo IDM y las mismas intersecciones que los autos. Nunca queda
// inactivo (así el juego y spawnCar no lo reciclan como auto): al terminar el recorrido espera escondido y vuelve a entrar por Madero.
class Bus extends Car {
  constructor() { super('bus', '#ffffff'); this.wait = 0; }
  go(s = 0) { this.v0 = MR(7, 8.5); this.start(buildRoute(2, -LANES[2].dir * EXT, 1, 0), s, s ? 5 : 8); }
  despawn() { this.release(); this.mode = 'wait'; this.v = 0; this.rig.root.visible = false; this.pos.set(0, 0, 9e3); this.wait = MR(20, 50); }
  update(dt, t) { if (this.mode !== 'wait') return super.update(dt, t); this.wait -= dt; if (this.wait <= 0 && entryClear(LANES[2])) this.go(); }
}
let BUS = null;
function pickKind() { const r = Math.random(); return r < .2 ? 'sedan' : r < .4 ? 'hatch' : r < .57 ? 'hatch2' : r < .74 ? 'suv' : r < .87 ? 'pickup' : 'van'; }
let TARGET_CARS = 14;
function entryClear(L) { const p = lanePt(L, -L.dir * EXT); return !CARS.some(c => c.active && c.pos.distanceTo(p) < 16); }
function spawnCar() { const order = [0, 1, 2, 3].sort(() => Math.random() - .5); for (const li of order) { const L = LANES[li]; if (!entryClear(L)) continue; let car = CARS.find(c => !c.active); if (!car) car = new Car(); car.v0 = MR(8, 11); car.start(buildRoute(li, -L.dir * EXT), 0, 8); return true; } return false; }
function drivingCount() { return CARS.filter(c => c.active && c.mode !== 'parked').length; }
let spawnT = 0;
function updateTraffic(dt, t) { for (const c of CARS) c.update(dt, t); spawnT -= dt; if (spawnT <= 0) { spawnT = MR(1.2, 3.2); if (drivingCount() < TARGET_CARS) spawnCar(); } }
function staticParked(x, z, yaw, kind) { const c = new Car(kind); c.active = false; c.mode = 'static'; CARS.splice(CARS.indexOf(c), 1); c.rig.root.visible = true; c.rig.root.position.set(x, carY(x, z), z); c.rig.root.rotation.y = yaw; return c; }
function initTraffic() {
  for (const x of [-30, -18, -6, 22, 32]) staticParked(x, RC - PARKOFF, Math.PI / 2);
  // G059: dos patrulleros municipales contra el cordón de la plaza sobre Madero (pz_f1: cámara en (36,1; 13,8) mirando a +x, autos a ~10 m;
  // el del centro de la foto queda en z ≈ 15,5 y el que asoma a la derecha en z ≈ 21,7), los dos con la trompa hacia −z (mano de Madero)
  for (const z of [-8, 6, 32]) staticParked(RC - PARKOFF, z, Math.PI);
  for (const z of [15.5, 21.7]) patrullero(RC - PARKOFF, z, Math.PI);
  for (const z of [-32, -18, 8, 24]) staticParked(-(RC - PARKOFF), z, 0);
  // G045: Madero al sur de Constitución (con_36): fila casi continua contra los dos cordones, todos mirando a −z (mano única). La calzada
  // va de RE a RO (7,6 m) y el carril de circulación está en RC + 1: del lado este solo entran autos de hasta 1,75 m de ancho para no
  // invadirlo. Hay huecos sueltos (garajes, cocheras) y la fila llega hasta z ≈ −118, lo que se ve desde la esquina.
  for (const [x, narrow] of [[RE + 1.02, false], [RO - .98, true]]) for (let z = -57.5; z > -118;) {
    let kind = pickKind(); if (narrow) while (CAR_DIMS[kind].W > 1.75) kind = pickKind();
    const L = CAR_DIMS[kind].L; z -= L / 2;
    if (Math.random() > .12) staticParked(x, z, Math.PI, kind);
    z -= L / 2 + MR(.7, 1.5) + (Math.random() < .1 ? MR(3, 6) : 0);
  }
  for (const sp of SPOTS) if (Math.random() < .55) { const c = new Car(); c.active = true; c.mode = 'parked'; c.pos.set(sp.x, 0, sp.z); c.hx = CDIR; c.hz = 0; c.yaw = Math.atan2(CDIR, 0); c.rig.root.visible = true; c.render(0); c.spot = sp; sp.car = c; c.leaveAt = MR(20, 120); }
  // el colectivo arranca ya sobre Madero, antes de 3 de Febrero (s ≈ 230 de los 300 m de entrada)
  BUS = new Bus(); BUS.go(MR(215, 240));
  let n = 0, guard = 0;
  while (n < TARGET_CARS - 3 && guard++ < 200) { const li = Math.floor(Math.random() * 4), L = LANES[li], P = buildRoute(li, -L.dir * EXT), s = MR(200, Math.max(210, P.len - 60)), q = P.at(s); if (CARS.some(c => c.active && c.pos.distanceTo(q) < 14)) continue; const car = new Car(); car.start(P, s, MR(3, 6)); n++; }
}
// modo prueba: acceso a la flota para capturas de cerca y mediciones (herramientas de QA)
if (TEST) window.__autos = { Car, ALLCARS, CAR_DIMS, FLEET, WHEELS, carGeo, get bus() { return BUS; } };
