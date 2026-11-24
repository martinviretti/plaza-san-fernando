/* ============================================================
   Cielo, luces y horarios (el sol respeta el norte real)
   ============================================================ */
const skyU = { uTop: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uGround: { value: new THREE.Color() }, uSun: { value: new V3(0, 1, 0) }, uSunCol: { value: new THREE.Color() }, uTime: SHARED.uTime, uNight: { value: 0 }, uCloud: { value: .4 },
  tHdr: { value: null }, uHdrMix: { value: 0 }, uHdrGain: { value: 1 }, uHdrClamp: { value: 3 }, uHdrSunAz: { value: 0 }, uHdrTint: { value: new THREE.Color(1, 1, 1) }, uHdrZen: { value: 0 }, uOut: { value: 1 },
  uEnvSat: { value: 1 }, uEnvTint: { value: new THREE.Color(1, 1, 1) } };
const skyMat = new THREE.ShaderMaterial({
  uniforms: skyU, side: THREE.BackSide, depthWrite: false, fog: false,
  vertexShader: `varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.); gl_Position = p.xyww; }`,
  fragmentShader: `uniform vec3 uTop,uHor,uGround,uSunCol,uSun,uHdrTint; uniform vec3 uEnvTint; uniform float uEnvSat,uHdrZen,uTime,uNight,uCloud,uOut,uHdrMix,uHdrGain,uHdrClamp,uHdrSunAz; uniform sampler2D tHdr; varying vec3 vDir;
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
      hc*=mix(vec3(1.), uTop/max(uTop.b,1e-3), uHdrZen*(.45+.55*smoothstep(.0,.6,y))); // G020: el HDRI es brumoso; se le devuelve azul al cenit
      hc+=uSunCol*(pow(mu,8.)*.1+pow(mu,64.)*.35)+uSunCol*smoothstep(.9994,.9997,mu)*30.;
      col=mix(col, hc, uHdrMix*smoothstep(-.04,.02,y)); }
    // G049: solo en el PMREM (uEnvSat/uEnvTint valen 1 en el domo visible) el cielo se desatura y entibia: la luz de relleno azul
    // teñía de lila el revoque beige y la baldosa rojiza en sombra; las fotos (balance de blancos de cámara) los muestran gris cálido.
    vec3 oc=col*uOut; oc=mix(vec3(dot(oc,vec3(.2126,.7152,.0722))),oc,uEnvSat)*uEnvTint;
    gl_FragColor=vec4(oc,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`
});
const skyDome = new THREE.Mesh(new THREE.SphereGeometry(2000, 32, 16), skyMat); skyDome.frustumCulled = false; skyDome.renderOrder = -10; scene.add(skyDome);
const envScene = new THREE.Scene(); envScene.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), skyMat));
const pmrem = new THREE.PMREMGenerator(renderer); let envRT = null;
// uOut escala el cielo solo para el PMREM: de día el relleno del cielo va a la mitad para que las sombras tengan contraste.
function updateEnv() { const c = tod.cur; skyU.uOut.value = c ? c.env : 1; skyU.uEnvSat.value = c ? c.es : 1; if (c) skyU.uEnvTint.value.copy(c.et);
  const rt = pmrem.fromScene(envScene, 0, .1, 200); skyU.uOut.value = 1; skyU.uEnvSat.value = 1; skyU.uEnvTint.value.setRGB(1, 1, 1); if (envRT) envRT.dispose(); envRT = rt; scene.environment = rt.texture; }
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
// G017: la cámara de sombra sigue a la cámara de vista. A pie de vereda cubre ~±55 m (≈5 cm por texel en Alta, antes 12,7 cm sobre ±130 m),
// así las copas proyectan manchas recortadas como en las fotos; en la vista aérea se abre hasta ±130 m. El centro se ajusta a la grilla
// de texels en el espacio de la luz para que las sombras no titilen al mover la cámara.
const SHADOW = { r: 130, center: new V3() };
{
  const upd = sun.shadow.updateMatrices.bind(sun.shadow), sc = sun.shadow.camera, fw = new V3(), ax = new V3(), ay = new V3(), az = new V3(), m = new THREE.Matrix4();
  sun.shadow.updateMatrices = light => {
    const h = Math.max(0, camera.position.y), r = clamp(48 + h * 1.4, 55, 130);
    camera.getWorldDirection(fw); fw.y = 0; if (fw.lengthSq() < 1e-6) fw.set(0, 0, -1); fw.normalize();
    const c = SHADOW.center.set(camera.position.x, 0, camera.position.z).addScaledVector(fw, r * .55);
    const dir = skyU.uSun.value; // dirección hacia el sol, la misma que usa applySnap
    m.lookAt(dir, new V3(), Math.abs(dir.y) > .999 ? ax.set(0, 0, 1) : ay.set(0, 1, 0)); m.extractBasis(ax, ay, az);
    const texel = 2 * r / sun.shadow.mapSize.x, u = Math.round(c.dot(ax) / texel) * texel, v = Math.round(c.dot(ay) / texel) * texel, w = c.dot(az);
    c.set(0, 0, 0).addScaledVector(ax, u).addScaledVector(ay, v).addScaledVector(az, w);
    if (r !== SHADOW.r) { SHADOW.r = r; Object.assign(sc, { left: -r, right: r, top: r, bottom: -r }); sc.updateProjectionMatrix(); }
    light.target.position.copy(c); light.position.copy(c).addScaledVector(dir, 380); light.target.updateMatrixWorld(); light.updateMatrixWorld();
    upd(light);
  };
}
const hemi = new THREE.HemisphereLight(0xbcd4ee, 0x6a6450, .7); scene.add(hemi);
const spots = [];
const TOD = {
  manana: { az: 75, el: 24, sun: '#ffdcb4', si: 3.1, hs: '#c9d3dc', hg: '#7a6e5c', hi: .3, top: '#3f78c0', hor: '#d3e2ec', gnd: '#8a8c86', fog: '#c8d7e1', exp: 1.24, night: 0, cloud: .45, bt: 3.2, bs: .16, hdr: .9, hdrL: .55, ht: '#fff0e0', env: .55, zen: .35, es: .45, et: '#fff4e8' },
  mediodia: { az: 8, el: 70, sun: '#fff6ea', si: 3.7, hs: '#d2d8de', hg: '#766c58', hi: .12, top: '#2c69bd', hor: '#c6dbee', gnd: '#8a8c86', fog: '#b4c9df', exp: 1.2, night: 0, cloud: .35, bt: 3.6, bs: .14, hdr: 1, hdrL: .6, ht: '#ffffff', env: .3, zen: .45, es: .35, et: '#fff9f0' },
  tarde: { az: 292, el: 7, sun: '#ffa45c', si: 2.85, hs: '#a8afc2', hg: '#7a5f48', hi: .32, top: '#425f9e', hor: '#e9b48e', gnd: '#7a6a5c', fog: '#c9b2a2', exp: 1.36, night: .1, cloud: .55, bt: 2.4, bs: .28, hdr: .35, hdrL: .45, ht: '#ffc28e', env: .65, zen: .15, es: .55, et: '#ffeedc' },
  noche: { az: 320, el: 40, sun: '#9eb5ff', si: .45, hs: '#3a4d7e', hg: '#2a2218', hi: 1.0, top: '#02050d', hor: '#1a2844', gnd: '#0c0f14', fog: '#121b2d', exp: 2, night: 1, cloud: .28, bt: 1.5, bs: .45, hdr: 0, hdrL: .05, ht: '#334466', env: 1, zen: 0, es: 1, et: '#ffffff' }
};
const tod = { cur: null, from: null, to: null, t: 1, key: 'mediodia' };
function todSnapshot(k) {
  const p = TOD[k], c = s => new THREE.Color(s), az = p.az * Math.PI / 180, el = p.el * Math.PI / 180;
  const [lx, lz] = w2l(Math.sin(az) * Math.cos(el), -Math.cos(az) * Math.cos(el));
  return { dir: new V3(lx, Math.sin(el), lz).normalize(), sun: c(p.sun), si: p.si, hs: c(p.hs), hg: c(p.hg), hi: p.hi, top: c(p.top), hor: c(p.hor), gnd: c(p.gnd), fog: c(p.fog), exp: p.exp, night: p.night, cloud: p.cloud, bt: p.bt, bs: p.bs, hdr: p.hdr, hdrL: p.hdrL, ht: c(p.ht), env: p.env, zen: p.zen, es: p.es, et: c(p.et) };
}
function mixSnap(a, b, k) { const o = {}; for (const key in a) { const va = a[key], vb = b[key]; if (va.isColor) o[key] = va.clone().lerp(vb, k); else if (va.isVector3) o[key] = va.clone().lerp(vb, k).normalize(); else o[key] = lerp(va, vb, k); } return o; }
let NIGHT = 0;
function applySnap(s) {
  sun.position.copy(s.dir).multiplyScalar(380); sun.target.position.set(0, 0, 0); sun.color.copy(s.sun); sun.intensity = s.si * clamp(s.dir.y * 4, .15, 1);
  hemi.color.copy(s.hs); hemi.groundColor.copy(s.hg); hemi.intensity = s.hi;
  skyU.uTop.value.copy(s.top).multiplyScalar(1.25); skyU.uHor.value.copy(s.hor).multiplyScalar(1.25); skyU.uGround.value.copy(s.gnd); skyU.uSun.value.copy(s.dir); skyU.uSunCol.value.copy(s.sun); skyU.uNight.value = s.night; skyU.uCloud.value = s.cloud;
  skyU.uHdrMix.value = HDR.tex ? s.hdr : 0; skyU.uHdrGain.value = s.hdrL / HDR.avg; skyU.uHdrClamp.value = s.hdrL * 4; skyU.uHdrTint.value.copy(s.ht); skyU.uHdrZen.value = s.zen;
  scene.fog.color.copy(s.fog); renderer.toneMappingExposure = s.exp; bloom.threshold = s.bt; bloom.strength = s.bs; bloom.enabled = s.night > .05 && QUALITY !== 'media';
  NIGHT = s.night; const n = s.night;
  M.lamp.emissiveIntensity = lerp(.04, 6, n); M.glassLit.emissiveIntensity = n * 1.7; M.signs.emissiveIntensity = .05 + n * .9; M.rose.emissiveIntensity = .08 + n * 1.6; M.far.emissiveIntensity = n * 1.25;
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
