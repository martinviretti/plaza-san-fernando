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
// G020: niebla más lejana (antes 160-900 m): en la vista aérea la ciudad a 200-400 m quedaba lechosa.
scene.fog = new THREE.Fog(0xc4d6e6, 240, 1500);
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
// G051: thickness 2 -> .5 y radio 2 -> 1,2: con el grosor alto, una columna delante de otra (pórtico de la Municipalidad) dejaba
// en el fondo una franja vertical oscura y serruchada que no está en la foto.
const gtao = new GTAOPass(scene, camera, innerWidth, innerHeight, undefined,
  { radius: 1.2, distanceExponent: 1.2, thickness: .5, scale: 1.4, samples: 12, distanceFallOff: 1, screenSpaceRadius: false },
  { lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 12 });
gtao.blendIntensity = 1; gtao.enabled = false; let AO_RES = .5;
// G051 (segunda vuelta): el manchón vertical serruchado del pórtico de la Municipalidad es la ranura de 20-35 cm entre los dos
// pedestales (uno detrás del otro). El GTAO en espacio de pantalla ve ahí un horizonte casi cerrado y la oscurecía al 30-40 %,
// con el grano del ruido de muestreo que el denoise no alcanza a promediar en una franja tan angosta (con grosor .2 desaparece,
// pero se pierde el AO de todos los rincones). Se comprime la oclusión con una rodilla suave: hasta ~10 % queda casi igual
// (zócalos, pie de bancos y rincones) y nunca pasa del 30 %; en una ranura que da al cielo la luz real entra por arriba y de costado.
gtao.gtaoMaterial.fragmentShader = gtao.gtaoMaterial.fragmentShader.replace('ao = pow(ao, scale);', 'ao = pow(ao, scale); ao = 1. - .3 * (1. - exp(-(1. - ao) / .3));');
gtao.gtaoMaterial.needsUpdate = true;
{ const setSz = gtao.setSize.bind(gtao); gtao.setSize = (w, h) => setSz(Math.max(1, Math.round(w * AO_RES)), Math.max(1, Math.round(h * AO_RES))); }
// Normales reconstruidas desde el depth del RenderPass: no hay pase extra de normales (que duplicaba los draw calls)
// y respeta solo lo que escribe depth (hojas con alphaTest bien recortadas; cielo y transparentes fuera).
{ const rnd0 = gtao.render.bind(gtao); gtao.render = (r, wb, rb, ...a) => { if (rb.depthTexture && gtao.depthTexture !== rb.depthTexture) gtao.setGBuffer(rb.depthTexture); rnd0(r, wb, rb, ...a); }; }
composer.addPass(gtao);
// G022: política de costo por cuadro según la altura de la cámara. Con la cámara alta (vista aérea) el GTAO a media resolución casi no
// se ve y costaba ~12 ms en Alta: queda solo para Ultra. El mapa de sombra (±130 m, copas con alphaTest) se regenera cada dos cuadros
// en Media/Alta: el sol no se mueve y la matriz de sombra viaja con su mapa, así que el desfase de un cuadro no se nota a esa distancia.
{ let on = gtao.enabled; Object.defineProperty(gtao, 'enabled', { get: () => on && !gtao.policyOff, set: v => { on = v; }, configurable: true }); }
let FRAME_N = 0;
{
  const cr = composer.render.bind(composer);
  composer.render = dt => {
    const high = camera.position.y > 25, ultra = QUALITY === 'ultra'; FRAME_N++;
    gtao.policyOff = high && !ultra;
    renderer.shadowMap.autoUpdate = !high || ultra || (FRAME_N & 1) === 0;
    cr(dt);
  };
}
// G018: radio chico = pesan los mips finos; los mips grandes del UnrealBloom (gaussiana truncada) dejaban halos cuadrados alrededor de las farolas.
const bloom = new UnrealBloomPass(new V2(innerWidth, innerHeight), 0.15, 0.12, 3.5);
composer.addPass(bloom);
composer.addPass(new OutputPass());
