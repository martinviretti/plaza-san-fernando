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
  for (const [p, col] of [[mudoP, '#ff8a3d'], [hormP, '#7fd3ff'], ...(GAME.on && GAME.P ? [[GAME.P, '#ffd36b']] : [])]) { // JUEGO: punto del cuidacoches jugable
 g.fillStyle = col; g.beginPath(); g.arc(p.pos.x, p.pos.y, 3.4, 0, 7); g.fill(); }
  const cp = camera.position, dv = camera.getWorldDirection(new V3()); g.strokeStyle = '#fff'; g.lineWidth = 1; g.beginPath(); g.moveTo(clamp(cp.x, -98, 98), clamp(cp.z, -98, 98)); g.lineTo(clamp(cp.x, -98, 98) + dv.x * 10, clamp(cp.z, -98, 98) + dv.z * 10); g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.arc(clamp(cp.x, -98, 98), clamp(cp.z, -98, 98), 2.2, 0, 7); g.fill();
  g.font = '700 4.6px Inter,Arial'; g.fillStyle = '#f3ead6dd'; g.textAlign = 'center';
  g.fillText('CONSTITUCIÓN', -70, -RC + 1.6); g.fillText('3 DE FEBRERO', 70, RC + 1.6); g.save(); g.translate(RC, 70); g.rotate(Math.PI / 2); g.fillText('MADERO', 0, 1.6); g.restore(); g.save(); g.translate(-RC, -70); g.rotate(-Math.PI / 2); g.fillText('SARMIENTO', 0, 1.6); g.restore();
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#fff'; g.font = '800 15px Inter,Arial'; g.textAlign = 'center'; g.fillText('N', MMS - 22, 26); g.beginPath(); g.moveTo(MMS - 22, 32); g.lineTo(MMS - 28, 46); g.lineTo(MMS - 16, 46); g.fill();
}
mm.addEventListener('click', e => { const r = mm.getBoundingClientRect(); let x = ((e.clientX - r.left) / r.width * MMS - MMS / 2) / MMK, z = ((e.clientY - r.top) / r.height * MMS - MMS / 2) / MMK; const c = Math.cos(-PHI), s = Math.sin(-PHI), lx2 = x * c - z * s, lz2 = x * s + z * c; flyTo([lx2 + 20, 24, lz2 + 26], [lx2, 2, lz2], 1.8); });
