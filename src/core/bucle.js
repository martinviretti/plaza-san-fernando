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
