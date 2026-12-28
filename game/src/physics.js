// Stone physics: ice friction, spin curl, sweeping and stone-on-stone hits.
// One step function drives the live game, the aim preview and the AI's
// shot search, so what the preview promises is what the ice delivers.
import { SHEET, STONE_R, FRICTION, CURL_K, SWEEP_FRICTION, SWEEP_CURL, BACK_X } from './config.js';

export function makeStone(team, x, y) {
  return { team, x, y, vx: 0, vy: 0, spin: 0, angle: Math.random() * 6.28, live: true, thrown: false, touched: false };
}
export function cloneStones(stones) {
  return stones.map((s) => ({ ...s }));
}
export function speedOf(s) { return Math.hypot(s.vx, s.vy); }
export function anyMoving(stones) { return stones.some((s) => s.live && speedOf(s) > 2.5); }

// Advance every live stone by dt. `sweeping` applies to the delivered stone
// (the one flagged thrown and still moving): less friction, straighter line.
// Returns collision events [{a, b, force}] for sound and particles.
export function stepStones(stones, dt, sweeping) {
  const events = [];
  for (const s of stones) {
    if (!s.live) continue;
    const sp = speedOf(s);
    if (sp <= 0) continue;
    const ux = s.vx / sp, uy = s.vy / sp;
    const swept = sweeping && s.thrown;
    // Curl: lateral acceleration, strongest as the stone slows (real ice
    // curls late), scaled by the turn the thrower put on the handle.
    const curl = s.spin * CURL_K * (140 / (sp + 90)) * (swept ? SWEEP_CURL : 1);
    s.vx += -uy * curl * dt;
    s.vy += ux * curl * dt;
    const dec = FRICTION * (swept ? SWEEP_FRICTION : 1) * dt;
    const nsp = Math.max(0, speedOf(s) - dec);
    if (nsp === 0) { s.vx = 0; s.vy = 0; }
    else { const k = nsp / speedOf(s); s.vx *= k; s.vy *= k; }
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.angle += s.spin * dt * 0.9;
    // Out of play: side lines and the back line remove a stone for good.
    if (s.y < SHEET.y + STONE_R * 0.4 || s.y > SHEET.y + SHEET.h - STONE_R * 0.4 ||
        s.x > BACK_X + STONE_R || s.x < SHEET.x - 30) {
      if (s.x > SHEET.x) { s.live = false; s.vx = 0; s.vy = 0; events.push({ out: s }); }
    }
  }
  // Stone-on-stone: equal masses, near-elastic, spin mostly killed on impact.
  for (let i = 0; i < stones.length; i++) {
    const a = stones[i];
    if (!a.live) continue;
    for (let j = i + 1; j < stones.length; j++) {
      const b = stones[j];
      if (!b.live) continue;
      const dx = b.x - a.x, dy = b.y - a.y;
      const d2 = dx * dx + dy * dy, min = STONE_R * 2;
      if (d2 >= min * min || d2 === 0) continue;
      const d = Math.sqrt(d2), nx = dx / d, ny = dy / d;
      const overlap = (min - d) / 2;
      a.x -= nx * overlap; a.y -= ny * overlap;
      b.x += nx * overlap; b.y += ny * overlap;
      const rvn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (rvn >= 0) continue;
      const rest = 0.93;
      const impulse = -(1 + rest) * rvn / 2;
      a.vx -= impulse * nx; a.vy -= impulse * ny;
      b.vx += impulse * nx; b.vy += impulse * ny;
      // A whisper of tangential friction so glancing hits roll off line.
      const tx = -ny, ty = nx;
      const rvt = (b.vx - a.vx) * tx + (b.vy - a.vy) * ty;
      a.vx += rvt * 0.04 * tx; a.vy += rvt * 0.04 * ty;
      b.vx -= rvt * 0.04 * tx; b.vy -= rvt * 0.04 * ty;
      a.spin *= 0.25; b.spin *= 0.25;
      a.touched = true; b.touched = true;
      events.push({ a, b, force: Math.abs(rvn) });
    }
  }
  return events;
}

// Simulate a delivery to rest on a clone; used by the aim preview and AI.
export function simulateShot(stones, shot, sweepPlan) {
  const sim = cloneStones(stones);
  const s = makeStone(shot.team, shot.x, shot.y);
  s.vx = Math.cos(shot.angle) * shot.speed;
  s.vy = Math.sin(shot.angle) * shot.speed;
  s.spin = shot.spin; s.thrown = true;
  sim.push(s);
  const path = [{ x: s.x, y: s.y }];
  const dt = 1 / 90;
  for (let t = 0; t < 16; t += dt) {
    const sweeping = sweepPlan ? sweepPlan(s, t) : false;
    stepStones(sim, dt, sweeping);
    if ((t * 90 | 0) % 6 === 0) path.push({ x: s.x, y: s.y });
    if (!anyMoving(sim)) break;
  }
  path.push({ x: s.x, y: s.y });
  return { stones: sim, delivered: s, path };
}
