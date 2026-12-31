// Stone physics: sliding friction, late curl, sweeping, elastic take-outs.
// Pure functions over plain stone objects so the AI can simulate thousands of
// candidate shots with exactly the rules the live game uses.
import { SHEET, STONE_R, PHYSICS } from './config.js';

let nextId = 1;
export function makeStone(team, x, y, vx = 0, vy = 0, turn = 0) {
  return { id: nextId++, team, x, y, vx, vy, turn, angle: Math.random() * 6.28, moving: vx !== 0 || vy !== 0, out: false };
}
export function cloneStones(stones) {
  return stones.map((s) => ({ ...s }));
}
export function speedOf(s) { return Math.hypot(s.vx, s.vy); }
export function distToButton(s) { return Math.hypot(s.x, s.y - SHEET.teeY); }

// One fixed step. `sweeping` is true while brooms work the delivered stone:
// less friction (the stone runs farther) and less curl (the line straightens).
export function stepStones(stones, dt, sweepingId = -1) {
  for (const s of stones) {
    if (s.out) continue;
    const v = speedOf(s);
    if (v <= 0) { s.moving = false; continue; }
    s.moving = true;
    const swept = s.id === sweepingId;
    const ux = s.vx / v, uy = s.vy / v;
    // Friction opposes travel; a swept path is polished ice.
    const decel = PHYSICS.friction * (swept ? PHYSICS.sweptFriction : 1);
    let nv = Math.max(0, v - decel * dt);
    if (nv < PHYSICS.stopSpeed) nv = 0;
    s.vx = ux * nv; s.vy = uy * nv;
    // Curl: lateral acceleration in the turn direction, strongest late in
    // the slide when the stone is slow — the classic curling bend.
    if (nv > 0 && s.turn !== 0) {
      const late = Math.min(1.6, 1.15 / (0.35 + nv));
      const lat = s.turn * PHYSICS.curl * late * (swept ? PHYSICS.sweptCurl : 1);
      // Positive turn is a clockwise handle (seen from above): curls right.
      s.vx += uy * lat * dt;
      s.vy += -ux * lat * dt;
    }
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.angle += s.turn * PHYSICS.spinRate * dt * Math.min(1, nv);
    if (nv === 0) { s.vx = 0; s.vy = 0; s.moving = false; }
  }
  collide(stones);
  for (const s of stones) {
    if (s.out) continue;
    if (Math.abs(s.x) > SHEET.halfWidth + STONE_R * 0.4 || s.y > SHEET.backY + STONE_R || s.y < -1.2) {
      s.out = true; s.vx = 0; s.vy = 0; s.moving = false;
    }
  }
}

// Equal-mass elastic collisions with a little energy loss: a square hit
// transfers almost everything, a thin hit rolls the shooter sideways.
export function collide(stones) {
  for (let i = 0; i < stones.length; i++) {
    const a = stones[i];
    if (a.out) continue;
    for (let j = i + 1; j < stones.length; j++) {
      const b = stones[j];
      if (b.out) continue;
      const dx = b.x - a.x, dy = b.y - a.y;
      const d2 = dx * dx + dy * dy, min = STONE_R * 2;
      if (d2 >= min * min || d2 === 0) continue;
      const d = Math.sqrt(d2), nx = dx / d, ny = dy / d;
      const overlap = (min - d) / 2;
      a.x -= nx * overlap; a.y -= ny * overlap;
      b.x += nx * overlap; b.y += ny * overlap;
      const rvx = a.vx - b.vx, rvy = a.vy - b.vy;
      const along = rvx * nx + rvy * ny;
      if (along <= 0) continue;
      const impulse = along * PHYSICS.restitution;
      a.vx -= impulse * nx; a.vy -= impulse * ny;
      b.vx += impulse * nx; b.vy += impulse * ny;
      // A glancing blow picks up a little rotation from the contact.
      b.turn += (rvx * ny - rvy * nx) * 0.12;
      b.turn = Math.max(-1.4, Math.min(1.4, b.turn));
      a.hit = Math.max(a.hit || 0, along);
      b.hit = Math.max(b.hit || 0, along);
    }
  }
}

export function anyMoving(stones) {
  return stones.some((s) => !s.out && speedOf(s) > 0);
}

// Simulate a whole delivery without touching the live stones. Returns the
// settled stones, the delivered stone, its path (for the aim ghost), and
// whether it ever crossed the far hog line.
export function simulateShot(stones, team, aimX, speed, turn, opts = {}) {
  const sim = cloneStones(stones).filter((s) => !s.out);
  const dirX = aimX - 0, dirY = SHEET.teeY - SHEET.hackY;
  const len = Math.hypot(dirX, dirY);
  const stone = makeStone(team, 0, SHEET.hackY, (dirX / len) * speed, (dirY / len) * speed, turn);
  sim.push(stone);
  const path = [];
  const dt = opts.dt || 1 / 60;
  let crossedHog = false;
  for (let t = 0; t < 30; t += dt) {
    stepStones(sim, dt, opts.sweep ? stone.id : -1);
    if (stone.y - STONE_R > SHEET.hogY) crossedHog = true;
    if (opts.recordPath && path.length < 400 && Math.round(t / dt) % 9 === 0) path.push({ x: stone.x, y: stone.y });
    if (!anyMoving(sim)) break;
  }
  return { stones: sim, delivered: stone, path, crossedHog };
}
