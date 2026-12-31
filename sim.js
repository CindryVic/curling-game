// House & Hammer v2 — deterministic curling physics core.
// Shared by the browser game, the AI shot-search, and the Node test suite,
// so the AI literally plans with the same ice the player slides on.

export const SHEET = {
  width: 1100,
  height: 620,
  iceX: 36,
  iceY: 62,
  iceW: 1028,
  iceH: 496,
  hackX: 128,
  teeX: 884,
  teeY: 310,
  houseR: 112, // 12-foot ring
  ring8: 75,
  ring4: 38,
  buttonR: 11,
  hogX: 618, // far hog line: a stone stopping short of it (untouched) is hogged
  backX: 996, // back line
  stoneR: 13,
};

export const ICE = {
  friction: 62, // px/s^2 rolling deceleration on fresh pebble
  curl: 9.2, // lateral accel at full rotation, scaled by speed (~70px of bend on a draw)
  restitution: 0.92, // stone-on-stone: granite is lively, not billiard-perfect
  sweepFriction: 0.52, // sweeping warms the pebble: stone runs farther
  sweepCurl: 0.55, // ...and straighter
  stopSpeed: 4,
};

let nextId = 1;

export function makeStone(team, x, y) {
  return {
    id: nextId++,
    team, // 0 = red (you), 1 = yellow (AI / player two)
    x, y, vx: 0, vy: 0,
    spin: 0, // -1 in-turn, +1 out-turn, 0 dead handle
    angle: Math.random() * Math.PI * 2,
    moving: false,
    removed: false,
    touched: false, // has it made contact this shot (hog-line rule)?
    trail: [],
  };
}

export function cloneStones(stones) {
  return stones.map((s) => ({ ...s, trail: [] }));
}

export function speed(s) {
  return Math.hypot(s.vx, s.vy);
}

export function anyMoving(stones) {
  return stones.some((s) => !s.removed && speed(s) > ICE.stopSpeed);
}

// Advance every stone by dt seconds. `sweeping` applies to the delivered
// stone only (the one the sweepers are running beside).
export function stepStones(stones, dt, sweepingId = null) {
  const events = [];
  const live = stones.filter((s) => !s.removed);

  for (const s of live) {
    const v = speed(s);
    if (v <= 0) continue;
    const swept = s.id === sweepingId;
    const ux = s.vx / v;
    const uy = s.vy / v;

    // Curl: rotation bites harder as the stone slows (real curling behaviour:
    // most of the bend happens in the last third of the slide).
    const bite = Math.min(1.6, 260 / Math.max(v, 90));
    const curlA = s.spin * ICE.curl * bite * (swept ? ICE.sweepCurl : 1);
    s.vx += -uy * curlA * dt;
    s.vy += ux * curlA * dt;

    const decel = ICE.friction * (swept ? ICE.sweepFriction : 1);
    const nv = Math.max(0, speed(s) - decel * dt);
    if (nv <= ICE.stopSpeed && v < 26) {
      s.vx = 0; s.vy = 0;
    } else {
      const k = nv / speed(s);
      s.vx *= k; s.vy *= k;
    }
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.angle += (s.spin * 1.9 + 0.25) * dt * Math.min(1, v / 220);
    if (v > 30) {
      s.trail.push({ x: s.x, y: s.y });
      if (s.trail.length > 90) s.trail.shift();
    }
  }

  // Stone-on-stone collisions (equal mass, near-elastic, slight energy loss).
  for (let i = 0; i < live.length; i++) {
    for (let j = i + 1; j < live.length; j++) {
      const a = live[i];
      const b = live[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const min = SHEET.stoneR * 2;
      if (dist === 0 || dist >= min) continue;
      const nx = dx / dist;
      const ny = dy / dist;
      const overlap = (min - dist) / 2;
      a.x -= nx * overlap; a.y -= ny * overlap;
      b.x += nx * overlap; b.y += ny * overlap;
      const p = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (p <= 0) continue;
      const impulse = p * ((1 + ICE.restitution) / 2);
      a.vx -= impulse * nx; a.vy -= impulse * ny;
      b.vx += impulse * nx; b.vy += impulse * ny;
      // The struck stone picks up a whisper of the shooter's rotation.
      b.spin = clamp(b.spin + a.spin * 0.18, -1, 1);
      a.touched = true;
      b.touched = true;
      events.push({ type: 'hit', power: p, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
    }
  }

  // Out of play: side boards, through the back line, or hogged short.
  for (const s of live) {
    if (s.y < SHEET.iceY + SHEET.stoneR || s.y > SHEET.iceY + SHEET.iceH - SHEET.stoneR) {
      s.removed = true;
      events.push({ type: 'out', stone: s, why: 'side' });
    } else if (s.x - SHEET.stoneR > SHEET.backX) {
      s.removed = true;
      events.push({ type: 'out', stone: s, why: 'through' });
    }
  }
  return events;
}

export function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

export function distToButton(s) {
  return Math.hypot(s.x - SHEET.teeX, s.y - SHEET.teeY);
}

export function inHouse(s) {
  return !s.removed && distToButton(s) <= SHEET.houseR + SHEET.stoneR;
}

// Official scoring: only the team owning the closest stone scores, one point
// per stone closer than the opponent's best.
export function countPoints(stones) {
  const house = stones
    .filter(inHouse)
    .map((s) => ({ team: s.team, d: distToButton(s) }))
    .sort((a, b) => a.d - b.d);
  if (!house.length) return { team: -1, points: 0, shotRock: null };
  const winner = house[0].team;
  let points = 0;
  for (const h of house) {
    if (h.team !== winner) break;
    points++;
  }
  return { team: winner, points, shotRock: house[0] };
}

// Who is lying shot rock right now (-1 = empty house)?
export function shotRockTeam(stones) {
  const house = stones.filter(inHouse).sort((a, b) => distToButton(a) - distToButton(b));
  return house.length ? house[0].team : -1;
}

// Run a delivered stone to rest on a cloned sheet. Used by the AI search and
// the player's "skip's call" hint — same physics, no cheating.
export function simulateShot(stones, delivery, maxSeconds = 14) {
  const sim = cloneStones(stones);
  const shooter = makeStone(delivery.team, SHEET.hackX, SHEET.teeY);
  shooter.vx = Math.cos(delivery.angle) * delivery.power;
  shooter.vy = Math.sin(delivery.angle) * delivery.power;
  shooter.spin = delivery.spin;
  shooter.moving = true;
  sim.push(shooter);
  const dt = 1 / 120;
  let hits = 0;
  for (let t = 0; t < maxSeconds; t += dt) {
    const ev = stepStones(sim, dt, delivery.sweep ? shooter.id : null);
    hits += ev.filter((e) => e.type === 'hit').length;
    if (!anyMoving(sim)) break;
  }
  if (!shooter.touched && shooter.x < SHEET.hogX && !shooter.removed) {
    shooter.removed = true; // hogged
  }
  return { stones: sim, shooter, hits };
}

// Power (initial px/s) whose unaided slide dies at distance d on this ice.
export function powerForDistance(d) {
  return Math.sqrt(2 * ICE.friction * Math.max(d, 1));
}
