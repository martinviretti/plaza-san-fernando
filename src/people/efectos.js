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
