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
