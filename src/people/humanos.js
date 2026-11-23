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
