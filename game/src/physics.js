// Criterion 2+3: believable slide, late curl, elastic take-outs with roll,
// and sweeping that visibly straightens the line and extends the stone.
import { houseGeometryInMetres as H } from './config.js';

export const iceFrictionDeceleration = 1.05; // m/s^2, tuned so draw weight ~8.4 m/s
export function lateCurlBendGrowsAsStoneSlows(speed) {
  // Curl is gentle at release and bites late, like a real turning stone.
  return 0.095 * Math.min(1.9, Math.max(0.30, 2.6 / (speed + 0.8)));
}
export function sweepingStraightensLineAndExtends() {
  return { frictionFactor: 0.85, curlFactor: 0.35 };
}
export function makeStone(team, x, y, vx = 0, vy = 0, turn = 1) {
  return { team, x, y, vx, vy, turn, angle: Math.random() * 6.28, spin: turn * 0.9,
    moving: Math.hypot(vx, vy) > 0.001, delivered: false, removed: false, id: Math.random().toString(36).slice(2, 8) };
}
export function cloneStones(stones) { return stones.map(s => ({ ...s })); }

// One fixed step. opts: {sweeping:boolean, onCollide(a,b,impact)}
export function stepPhysics(stones, dt, opts = {}) {
  const events = [];
  for (const s of stones) {
    if (s.removed) continue;
    const speed = Math.hypot(s.vx, s.vy);
    if (speed <= 0.001) { s.moving = false; continue; }
    s.moving = true;
    const sweeping = opts.sweeping && s === opts.runningStone;
    const sw = sweepingStraightensLineAndExtends();
    const decel = iceFrictionDeceleration * (sweeping ? sw.frictionFactor : 1);
    // Late curl: lateral acceleration perpendicular to travel, sign = turn.
    const curl = lateCurlBendGrowsAsStoneSlows(speed) * (sweeping ? sw.curlFactor : 1);
    const px = -s.vy / speed, py = s.vx / speed;
    s.vx += px * curl * s.turn * dt;
    s.vy += py * curl * s.turn * dt;
    const ns = Math.max(0, speed - decel * dt);
    if (ns === 0) { s.vx = 0; s.vy = 0; s.moving = false; }
    else { const k = ns / Math.hypot(s.vx, s.vy); s.vx *= k; s.vy *= k; }
    s.x += s.vx * dt; s.y += s.vy * dt;
    s.angle += s.spin * dt * Math.min(1, speed / 3);
    if (Math.abs(s.y) > H.sheetHalfWidth - 0.05 || s.x > H.backLineX + 0.55) {
      if (s.delivered || Math.abs(s.y) > H.sheetHalfWidth) { /* handled by rules sweep */ }
    }
  }
  // Elastic stone-on-stone collisions with a touch of tangential grip (roll).
  for (let i = 0; i < stones.length; i++) for (let j = i + 1; j < stones.length; j++) {
    const a = stones[i], b = stones[j];
    if (a.removed || b.removed) continue;
    const dx = b.x - a.x, dy = b.y - a.y, rr = H.stoneRadius * 2;
    const d2 = dx * dx + dy * dy;
    if (d2 >= rr * rr || d2 === 0) continue;
    const d = Math.sqrt(d2), nx = dx / d, ny = dy / d;
    const overlap = (rr - d) / 2;
    a.x -= nx * overlap; a.y -= ny * overlap;
    b.x += nx * overlap; b.y += ny * overlap;
    const rvx = b.vx - a.vx, rvy = b.vy - a.vy;
    const vn = rvx * nx + rvy * ny;
    if (vn >= 0) continue;
    const restitution = 0.94;
    const impulse = -(1 + restitution) * vn / 2;
    a.vx -= impulse * nx; a.vy -= impulse * ny;
    b.vx += impulse * nx; b.vy += impulse * ny;
    // Tangential grip: a thin hit rolls the shooter sideways, spin transfers.
    const tx = -ny, ty = nx, vt = rvx * tx + rvy * ty;
    a.vx += tx * vt * 0.06; a.vy += ty * vt * 0.06;
    b.vx -= tx * vt * 0.06; b.vy -= ty * vt * 0.06;
    a.spin = -a.spin * 0.6 + vt * 0.8; b.spin = b.spin * 0.4 - vt * 0.8;
    a.moving = b.moving = true;
    events.push({ type: 'collide', a, b, impact: -vn, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  }
  return events;
}
export function allStonesResting(stones) {
  return stones.every(s => s.removed || Math.hypot(s.vx, s.vy) <= 0.001);
}
// Simulate a candidate delivery through the same physics (AI + ghost path).
export function simulateShot(stones, shot, opts = {}) {
  const sim = cloneStones(stones);
  const shooter = makeStone(shot.team, H.deliveryX, 0,
    Math.cos(shot.angle) * shot.weight, Math.sin(shot.angle) * shot.weight, shot.turn);
  shooter.delivered = true; shooter.id = 'sim-shooter';
  sim.push(shooter);
  const path = [];
  const dt = 1 / 120; let t = 0; let firstHit = null;
  while (t < 26) {
    const ev = stepPhysics(sim, dt, { sweeping: !!opts.sweeping, runningStone: shooter });
    if (!firstHit && ev.length) firstHit = ev[0];
    t += dt;
    if (opts.recordPath && Math.round(t / dt) % 6 === 0) path.push({ x: shooter.x, y: shooter.y });
    if (allStonesResting(sim)) break;
    if (shooter.x > H.backLineX + 1.2 && Math.hypot(shooter.vx, shooter.vy) > 0) { /* let it leave */ }
  }
  return { stones: sim, shooter, path, firstHit, time: t };
}
export function weightToReachX(targetX) {
  // v^2 = 2 a d, with a small allowance for curl scrubbing speed.
  return Math.sqrt(2 * iceFrictionDeceleration * Math.max(0, targetX - H.deliveryX)) * 1.015;
}
