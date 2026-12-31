// Stone physics: rolling friction, curl from spin, sweeping, and
// equal-mass stone collisions. Pure functions over plain stone objects
// so the AI can simulate candidate shots with the exact same rules.
import { ICE, SHEET, STONE_R, WEIGHT } from './config.js';

export function makeStone(team, x, y) {
  return { team, x, y, vx: 0, vy: 0, spin: 0, angle: 0, moving: false, out: false, swept: false };
}

export function launchSpeed(weight) {
  const t = Math.max(0, Math.min(100, weight)) / 100;
  return WEIGHT.minSpeed + (WEIGHT.maxSpeed - WEIGHT.minSpeed) * t;
}

// Deliver a stone from the hack: aimY is where the line crosses the tee
// line, curl is -1 (in-turn, bends up-screen) or +1 (out-turn, bends down).
export function deliver(stone, aimY, weight, curl) {
  const speed = launchSpeed(weight);
  const dx = SHEET.teeX - SHEET.hackX;
  const dy = aimY - SHEET.centreY;
  const len = Math.hypot(dx, dy);
  stone.x = SHEET.hackX; stone.y = SHEET.centreY;
  stone.vx = speed * dx / len; stone.vy = speed * dy / len;
  stone.spin = curl; stone.moving = true; stone.out = false;
  return stone;
}

export function speedOf(s) { return Math.hypot(s.vx, s.vy); }
export function anyMoving(stones) { return stones.some((s) => s.moving && !s.out); }

// One fixed step. `sweeping` is true while the brush is working the
// delivered stone: less friction (stone runs farther) and less curl.
export function stepStones(stones, dt, sweeping, events) {
  for (const s of stones) {
    if (!s.moving || s.out) continue;
    const sp = speedOf(s);
    if (sp <= ICE.stopSpeed) { s.vx = 0; s.vy = 0; s.moving = false; continue; }
    const ux = s.vx / sp, uy = s.vy / sp;
    // Curl: lateral acceleration perpendicular to travel, stronger as
    // the stone slows (the classic late bend), tamed by sweeping.
    const late = Math.min(1.6, 260 / Math.max(sp, 90));
    const curl = ICE.curlAccel * s.spin * late * (sweeping && s.swept ? ICE.sweptCurlFactor : 1);
    s.vx += -uy * curl * dt;
    s.vy += ux * curl * dt;
    const fric = (sweeping && s.swept ? ICE.sweptFriction : ICE.friction) * dt;
    const nsp = Math.max(0, speedOf(s) - fric);
    const k = nsp / Math.max(speedOf(s), 0.001);
    s.vx *= k; s.vy *= k;
    s.x += s.vx * dt; s.y += s.vy * dt;
    s.angle += s.spin * dt * 1.4;
    if (s.x > SHEET.backX + STONE_R || s.y < SHEET.top - STONE_R || s.y > SHEET.bottom + STONE_R || s.x < SHEET.left - 40) {
      s.out = true; s.moving = false; s.vx = 0; s.vy = 0;
      if (events) events.push({ type: 'out', stone: s });
    }
  }
  collide(stones, events);
}

// Elastic collisions between equal-mass stones with a little energy loss.
export function collide(stones, events) {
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
      const push = (min - d) / 2;
      a.x -= nx * push; a.y -= ny * push;
      b.x += nx * push; b.y += ny * push;
      const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (rel <= 0) continue;
      const impulse = rel * (1 + ICE.restitution) / 2;
      a.vx -= impulse * nx; a.vy -= impulse * ny;
      b.vx += impulse * nx; b.vy += impulse * ny;
      a.moving = speedOf(a) > ICE.stopSpeed;
      b.moving = speedOf(b) > ICE.stopSpeed;
      // A struck stone picks up a whisper of the striker's turn.
      b.spin = a.spin * 0.35;
      if (events) events.push({ type: 'hit', a, b, strength: rel });
    }
  }
}

// Simulate a delivery on copies; used for the aim preview and the AI.
// Capped steps keep it cheap: at most ~14 simulated seconds.
export function simulate(stones, aimY, weight, curl, sweepPlan, team = -1) {
  const copies = stones.filter((s) => !s.out).map((s) => ({ ...s, moving: false, vx: 0, vy: 0, swept: false }));
  const shot = makeStone(team, SHEET.hackX, SHEET.centreY);
  shot.swept = true;
  deliver(shot, aimY, weight, curl);
  copies.push(shot);
  const path = [{ x: shot.x, y: shot.y }];
  const dt = 1 / 60;
  for (let step = 0; step < 840 && anyMoving(copies); step++) {
    const sweeping = sweepPlan ? sweepPlan(step * dt, shot) : false;
    stepStones(copies, dt, sweeping, null);
    if (step % 6 === 0) path.push({ x: shot.x, y: shot.y });
  }
  return { stones: copies, shot, path };
}

// Curling scoring: only the team with the closest stone to the tee
// scores, one point per stone closer than the opponent's best.
export function scoreEnd(stones) {
  const live = stones.filter((s) => !s.out)
    .map((s) => ({ team: s.team, dist: Math.hypot(s.x - SHEET.teeX, s.y - SHEET.teeY) }))
    .filter((s) => s.dist <= SHEET.houseOuter + STONE_R)
    .sort((a, b) => a.dist - b.dist);
  if (!live.length) return { team: -1, points: 0, counting: [] };
  const winner = live[0].team;
  const counting = [];
  for (const s of live) {
    if (s.team !== winner) break;
    counting.push(s);
  }
  return { team: winner, points: counting.length, counting };
}

export function inHouse(s) {
  return !s.out && Math.hypot(s.x - SHEET.teeX, s.y - SHEET.teeY) <= SHEET.houseOuter + STONE_R;
}
// Free-guard zone: in front of the tee line, outside the house.
export function inFreeGuardZone(s) {
  return !s.out && s.x > SHEET.hogFarX && s.x < SHEET.teeX && !inHouse(s)
    && Math.abs(s.y - SHEET.centreY) < SHEET.houseOuter + 30;
}
