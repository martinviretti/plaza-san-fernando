/* ============================================================
   Materiales
   ============================================================ */
const M = {};
const NOCAST = new Set(['grass', 'granite', 'pavers', 'asphalt', 'soil', 'petals', 'railGlass', 'marking', 'roofFlat']);
const UVS = { grass: 1 / 3.2, granite: .5, pavers: .5, asphalt: 1 / 6, concrete: .5, roofFlat: .5, stucco: .4, brick: 1 / 1.6, wood: 1 / 1.2, roof: .5, copper: .5, bark: 1 / 1.4, far: 1 / 12.8, soil: .5, polished: .33 };
// G036: los baldes con textura PBR real proyectan las UV en metros (addGeo: u,v = coordenada de mundo × UVS) con el tamaño real
// que cubre cada textura, así una pared de 20 m repite el revoque cada 2,5 m en vez de estirarlo.
const PBR_KEY = { stucco: 'revoque', brick: 'ladrillo', concrete: 'hormigon', roofFlat: 'hormigon', polished: 'hormigon', wood: 'madera', metal: 'metal-pintado', paint: 'metal-pintado', persiana: 'chapa', pavers: 'adoquin', asphalt: 'asfalto' };
for (const k in PBR_KEY) UVS[k] = 1 / PBR[PBR_KEY[k]].m;
UVS.granite = 1 / .8; // G048: la textura de vainillas cubre 0,8 m (4 × 4 baldosas de 20 cm)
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
/* G015: césped gastado como en pz_n1, pz_b1 y pz_b3: verde apagado y amarillento al sol, con calvas de tierra de 2-6 m de borde
   irregular (pisoteo, sombra de las copas). Las calvas van en el shader con el ruido de gran escala (T.macro), no en la textura de
   3,2 m, así no se repiten. Va después de antiTile (que ya resolvió map_fragment) y retoca diffuseColor. */
function grassWear(mat) {
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    prev && prev.call(mat, sh, r);
    sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
#ifdef USE_MAP
  { float w = texture2D( uMacro, vMapUv * .085 ).r * .6 + texture2D( uMacro, vMapUv * .031 + .21 ).r * .4;
    float e = texture2D( uMacro, vMapUv * .55 + .63 ).r - .5;
    float bare = smoothstep( .46, .6, w + e * .22 );
    float l = dot( diffuseColor.rgb, vec3( .2126, .7152, .0722 ) );
    vec3 seco = mix( vec3( l ), diffuseColor.rgb, .72 ) * vec3( 1.06, 1.0, .82 );
    vec3 tierra = vec3( .135, .1, .072 ) * ( .7 + l * 3.2 );
    diffuseColor.rgb = mix( seco, tierra, bare * .88 ); }
#endif`);
  };
  const k = mat.customProgramCacheKey ? mat.customProgramCacheKey() : '';
  mat.customProgramCacheKey = () => k + 'gw';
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
/* G036 (D008): textura PBR real como detalle calibrado + desgaste procedural (sin mesh extra).
   o.target: color medio que tenía la textura procedural anterior (lineal), así el tono de cada fachada sigue igual al de las fotos.
   o.sat: cuánto color propio de la foto conserva (0 = solo luminancia, el color lo pone el vértice). o.amt: fuerza del detalle.
   o.mac / o.msc: variación de gran escala anti-repetición (antes antiTile); o.pat: pátina (tono amarillento/gris) con esa misma mancha. o.wet: humedad al pie de los muros (franja de 40-60 cm con
   borde irregular y salpicado; G051), o.dirt: polvo y chorreado vertical. Todo se resuelve en el shader con la textura de ruido T.macro. */
const LUMA = 'vec3(.2126,.7152,.0722)';
function pbr(mat, name, o = {}) {
  const P = PBR[name], k = name.replace(/-(\w)/g, (_, a) => a.toUpperCase()), f = v => (+v).toFixed(4), v3 = a => `vec3(${a.map(f).join(',')})`;
  const tg = o.target || [1, 1, 1], sat = o.sat ?? 0, amt = o.amt ?? 1, mac = o.mac ?? 0, msc = o.msc ?? .1, wet = o.wet ?? 0, dirt = o.dirt ?? 0, pat = o.pat ?? 0;
  mat.map = T[k]; mat.normalMap = T[k + 'N']; mat.roughnessMap = T[k + 'R'] || null; // G053: los pisos (asfalto, adoquín) van sin mapa de roughness
  mat.normalScale = new V2(o.ns ?? 1, o.ns ?? 1); mat.roughness = (o.rough ?? .8) / (T[k + 'R'] ? P.rough : 1); // la roughness media queda en el valor pedido
  const ml = P.mean[0] * .2126 + P.mean[1] * .7152 + P.mean[2] * .0722;
  mat.onBeforeCompile = sh => {
    sh.uniforms.uMacro = { value: T.macro };
    sh.vertexShader = 'varying vec3 vWP; varying vec3 vWN;\n' + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
  vWP = (modelMatrix * vec4(transformed, 1.0)).xyz; vWN = normalize(mat3(modelMatrix) * objectNormal);`);
    sh.fragmentShader = 'uniform sampler2D uMacro; varying vec3 vWP; varying vec3 vWN;\n' + sh.fragmentShader.replace('#include <map_fragment>', `
#ifdef USE_MAP
  vec4 tx = texture2D( map, vMapUv );
  vec3 dt = mix( vec3( dot( tx.rgb, ${LUMA} ) / ${f(ml)} ), tx.rgb / ${v3(P.mean)}, ${f(sat)} );
  dt = mix( vec3( 1.0 ), dt, ${f(amt)} );
  ${mac ? `float mc = texture2D( uMacro, vMapUv * ${f(msc)} ).r * .65 + texture2D( uMacro, vMapUv * ${f(msc * .29)} + .37 ).r * .35;
  dt *= mix( ${f(1 - mac)}, ${f(1 + mac * .7)}, smoothstep( .2, .8, mc ) );` : ''}
  ${mac && pat ? `dt *= mix( vec3( 1.0 ), mix( vec3( 1.035, 1.0, .93 ), vec3( .97, .985, 1.0 ), smoothstep( .25, .75, mc ) ), ${f(pat)} ); // G050: pátina` : ''}
  diffuseColor.rgb *= dt * ${v3(tg)};
#endif
  ${wet || dirt ? `{ vec2 wq = vec2( vWP.x + vWP.z, vWP.y ); float vert = 1.0 - abs( vWN.y );
    float n1 = texture2D( uMacro, wq * .11 ).r, n2 = texture2D( uMacro, wq * vec2( .41, .045 ) + .5 ).r, n3 = texture2D( uMacro, vWP.xz * .031 + wq * .013 ).r;
    // G051: franja de humedad pareja de 40-60 cm sobre la vereda (vWP.y = .15) con borde superior irregular hasta ~1,2 m,
    // más el salpicado de lluvia en los primeros 20 cm; así se lee a 10-20 m como en mad_-24
    float hum = ( 1.0 - smoothstep( .45 + n1 * .25, .8 + n1 * .5, vWP.y ) ) * vert * ${f(wet)};
    float spl = ( 1.0 - smoothstep( .15, .42, vWP.y ) ) * vert * ${f(wet)};
    float drt = ( smoothstep( .5, .9, n2 ) * .7 + smoothstep( .35, .8, n3 ) * .5 ) * ${f(dirt)};
    diffuseColor.rgb *= ( 1.0 - hum * .3 ) * ( 1.0 - spl * .16 ) * ( 1.0 - drt * .18 );
    diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * vec3( .95, .94, .9 ), max( hum, spl ) ); }` : ''}`);
  };
  mat.customProgramCacheKey = () => 'pbr' + name + [sat, amt, mac, msc, wet, dirt, pat].join();
  return mat;
}
function buildMaterials() {
  const ns = v => new V2(v, v);
  M.grass = std({ map: T.grass, normalMap: T.grassN, normalScale: ns(.9), roughness: .96 }); antiTile(M.grass, .34, .09); grassWear(M.grass);
  // G036: los baldes principales pasan a texturas PBR reales (ambientCG, CC0); el tono medio sigue el de la textura procedural anterior.
  // G048: piso de veredas y plaza = baldosa de vainillas procedural (texturas.js), mate; el tono lo da el color de vértice.
  // Manchas de desgaste a escala de metros (antiTile) para que la grilla de 0,8 m no se repita a la vista.
  M.granite = std({ map: T.granite, normalMap: T.graniteN, normalScale: ns(.8), vertexColors: true, roughness: .9 }); antiTile(M.granite, .2, .045);
  // G058: adoquín gris neutro apenas cálido (con_36, ago 2024; sirve también para Madero). Antes [.1333, .0863, .0929] = malva
  // rosado saturado (r/g 1,54 en lineal); ahora r/g 1,04 y b/g ,95 con la misma luminancia (~.095).
  M.pavers = pbr(std({}), 'adoquin', { target: [.097, .093, .088], sat: .35, rough: .82, ns: 1, mac: .2, msc: .08 });
  M.asphalt = pbr(std({}), 'asfalto', { target: [.0824, .0844, .0886], sat: .2, rough: .93, ns: .7, mac: .26, msc: .05 });
  M.concrete = pbr(std({ vertexColors: true }), 'hormigon', { target: [.5626, .5499, .5251], rough: .9, ns: .8, wet: .5, dirt: .6 });
  M.roofFlat = pbr(std({ vertexColors: true }), 'hormigon', { target: [.5626, .5499, .5251], rough: .95, ns: .6, mac: .2, dirt: 1 });
  // G050: el grano de PaintedPlaster017 se leía como salpicado grueso: escala más fina (revoque.m en texturas.js), la mitad de detalle
  // de color, normal más suave; y manchas de tono y pátina de 2-4 m (mac/msc/pat) que sí se ven a 10-20 m, como en mad_-24.
  M.stucco = pbr(std({ vertexColors: true }), 'revoque', { target: [.855, .8429, .8228], rough: .88, amt: .5, ns: .22, mac: .25, msc: .08, pat: .7, wet: .9, dirt: 1 });
  M.brick = pbr(std({ vertexColors: true }), 'ladrillo', { target: [.352, .1434, .094], sat: 1, rough: .86, ns: 1, wet: .8, dirt: .7 });
  M.wood = pbr(std({ vertexColors: true }), 'madera', { target: [.4066, .2489, .1439], sat: .8, rough: .68, ns: .6 });
  M.roof = std({ map: T.roof, vertexColors: true, roughness: .8 });
  M.copper = std({ map: T.copper, vertexColors: true, metalness: .55, roughness: .42 });
  M.metal = pbr(std({ vertexColors: true, metalness: .55 }), 'metal-pintado', { amt: .18, rough: .42, ns: .35 });
  // chapa ondulada (persianas de enrollar, portones): disponible como M.persiana para el kit de vidrieras
  M.persiana = pbr(std({ vertexColors: true, metalness: .45 }), 'chapa', { amt: .5, rough: .5, ns: 1, dirt: .6 });
  M.paint = pbr(std({ vertexColors: true }), 'metal-pintado', { amt: .12, rough: .62, ns: .25, wet: .4, dirt: .6 });
  M.cloth = std({ vertexColors: true, roughness: .95, side: THREE.DoubleSide });
  // vidrio: base oscura (el interior no se ve de día) y reflejo fuerte del environment (cielo HDRI)
  M.glass = std({ vertexColors: true, color: '#6c7378', metalness: .5, roughness: .03, envMapIntensity: 2.2 });
  M.glassLit = std({ vertexColors: true, metalness: .3, roughness: .1, emissive: new THREE.Color('#ffc98a'), emissiveIntensity: 0 });
  M.dark = std({ vertexColors: true, roughness: .97 });
  M.far = std({ map: T.far, emissiveMap: T.farE, emissive: new THREE.Color('#ffffff'), emissiveIntensity: 0, vertexColors: true, roughness: .85 });
  M.lamp = std({ color: '#fff3da', emissive: new THREE.Color('#ffd49a'), emissiveIntensity: .05, roughness: .3 });
  M.bark = std({ map: T.bark, normalMap: T.barkN, normalScale: ns(1), vertexColors: true, roughness: .95 });
  M.signs = std({ emissive: new THREE.Color('#ffffff'), emissiveIntensity: .05, roughness: .45, side: THREE.DoubleSide });
  M.rose = std({ map: T.rose, emissiveMap: T.rose, emissive: new THREE.Color('#ffffff'), emissiveIntensity: .08, roughness: .2, metalness: .1 });
  M.polished = pbr(std({ vertexColors: true, metalness: .05 }), 'hormigon', { target: [.5626, .5499, .5251], rough: .32, ns: .15 });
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
  // G036: de día el local (kind 0) se ve oscuro como en las fotos: el interior recibe mucha menos luz que la vereda
  // G052: de día las viviendas y oficinas (kind 1 y 2) también tienen el interior en penumbra (antes 0,46: cajas crema iluminadas);
  // algunas habitaciones un poco más claras para que no sean todas iguales
  float kd = kind < 0.5 ? 0.028 : 0.025 + 0.035 * hs(sd * 8.3);
  float k = mix(kd, lit > 0.5 ? ((kind > 0.5 && kind < 1.5) ? 1.0 : 0.62) : 0.03, uNight);
  col *= k * ((kind > 0.5 && kind < 1.5) ? vec3(1.0, .88, .72) : vec3(1.0, .98, .94));
  // luz cálida tenue al fondo del local (plafones/vitrinas encendidas también de día)
  if (kind < 0.5) col += vec3(1.0, .7, .4) * (.006 + .012 * hs(sd * 6.1)) * smoothstep(.3, 1.0, h.z / B.z) * (1.0 - uNight) * (t == tz ? 1.5 : .8);
  if (kind > 0.5 && kind < 1.5) { float e = hs(sd*5.3) * .36; float bl = hs(sd*9.1);
    float dimC = mix(0.1 + 0.12 * hs(sd*3.7), lit > .5 ? 1.0 : 0.05, uNight); // G052: cortinas a contraluz, no blancas
    if (vUv.x < e || vUv.x > 1.0 - e * .7) col = mix(vec3(.78,.72,.62), vec3(.55,.6,.66), hs(sd*2.9)) * dimC;
    if (vUv.y > 1.0 - bl * .45) col = vec3(.7,.68,.64) * mix(.13, .07, uNight); }
  // reflejo: fresnel y un reflejo falso según hacia dónde rebota el rayo (abajo la vereda y la plaza de enfrente, oscuras; arriba
  // el cielo), con franjas verticales suaves que imitan árboles y fachadas reflejados. G036 lo puso en las vidrieras (kind 0) y
  // G052 lo extiende a viviendas y oficinas; en las ventanas altas el cielo reflejado se corta con copas y fachadas de enfrente.
  float cz = 1.0 - clamp(d.z, 0.0, 1.0);
  float fr = kind < 0.5 ? 0.22 + 0.65 * pow(cz, 3.0) : 0.08 + 0.7 * pow(cz, 3.0); // G052: el mismo criterio de vidrio para todas
  vec3 refl = uSky;
  { float band = hv(vec2(floor((vUv.x * vSize.x + d.x * 3.0) / 1.3), sd)); vec3 street = mix(vec3(.006,.008,.006), vec3(.03,.032,.03), band) + uSky * .015;
    refl = mix(street, uSky * (kind < 0.5 ? 1.08 : mix(.45, 1.08, smoothstep(.25, .75, hv(vec2(floor((vUv.x * vSize.x + d.x * 5.0) / 2.1), sd + 3.0))))), smoothstep(.05, .45, d.y + (vUv.y - .5) * vSize.y * .05)); }
  col = mix(col, refl, fr * (1.0 - uNight * .75));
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
