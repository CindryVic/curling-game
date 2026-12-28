// Azure's skip brain: enumerate real curling shots (draw, guard, freeze,
// takeout, peel), simulate each on the same physics the ice uses, score the
// resulting sheet, and play the best. Difficulty adds execution error.
import { HACK, HOUSE, DIFFICULTIES, WEIGHTS, inHouse, inFreeGuardZone, distToButton } from './config.js';
import { simulateShot } from './physics.js';
import { scoreEnd } from './world.js';

function angleTo(x, y) { return Math.atan2(y - HACK.y, x - HACK.x); }

// Value of a sheet for `team`: counting stones dominate, then shot-stone
// pressure, guards in front of counting stones, and buried stones.
export function evaluateSheet(stones, team) {
  const r = scoreEnd(stones);
  let v = 0;
  if (r.team === team) v += 100 + r.points * 55;
  else if (r.team >= 0) v -= 100 + r.points * 55;
  for (const s of stones) {
    if (!s.live) continue;
    const d = distToButton(s);
    const mine = s.team === team;
    if (inHouse(s)) v += (mine ? 1 : -1) * Math.max(0, 46 - d * 0.32);
    else if (inFreeGuardZone(s)) {
      // A guard is worth more when it sits on the centre line in front of
      // the house, and worth most protecting our counting stones.
      const centre = 1 - Math.min(1, Math.abs(s.y - HOUSE.y) / 150);
      v += (mine ? 1 : -1) * (16 + centre * 24);
    }
  }
  return v;
}

export function candidateShots(m, team) {
  const shots = [];
  const opp = m.stones.filter((s) => s.live && s.team !== team);
  const oppInHouse = opp.filter(inHouse).sort((a, b) => distToButton(a) - distToButton(b));
  const myInHouse = m.stones.filter((s) => s.live && s.team === team && inHouse(s));
  const add = (kind, tx, ty, speed, spin) =>
    shots.push({ kind, angle: angleTo(tx, ty), speed, spin, target: { x: tx, y: ty } });
  // Draws: button, and tucked behind where a guard would sit.
  for (const spin of [1, -1]) {
    add('draw', HOUSE.x, HOUSE.y - spin * 34, WEIGHTS.draw.speed, spin);
    add('draw', HOUSE.x - 46, HOUSE.y - spin * 52, WEIGHTS.draw.speed - 12, spin);
    add('draw', HOUSE.x + 34, HOUSE.y - spin * 40, WEIGHTS.draw.speed + 14, spin);
  }
  // Guards: centre and corner, protecting the house mouth.
  add('guard', 884, HOUSE.y - 30, WEIGHTS.guard.speed, 1);
  add('guard', 884, HOUSE.y + 30, WEIGHTS.guard.speed, -1);
  add('guard', 862, HOUSE.y - 96, WEIGHTS.guard.speed - 8, 1);
  add('guard', 862, HOUSE.y + 96, WEIGHTS.guard.speed - 8, -1);
  // Takeouts and freezes on every opponent stone that matters.
  for (const o of oppInHouse.slice(0, 4)) {
    for (const spin of [1, -1]) {
      // Aim off by the curl the stone will take on its way in.
      add('takeout', o.x, o.y - spin * 16, WEIGHTS.takeout.speed, spin);
      add('peel', o.x, o.y - spin * 12, WEIGHTS.peel.speed, spin);
    }
    add('freeze', o.x - 30, o.y - 26, WEIGHTS.freeze.speed, 1);
    add('freeze', o.x - 30, o.y + 26, WEIGHTS.freeze.speed, -1);
  }
  // Peel an opponent guard that is shielding their counting stone.
  const oppGuards = opp.filter(inFreeGuardZone);
  if (oppInHouse.length && oppGuards.length) {
    for (const g of oppGuards.slice(0, 2)) {
      add('peel', g.x, g.y - 10, WEIGHTS.peel.speed - 30, 1);
      add('peel', g.x, g.y + 10, WEIGHTS.peel.speed - 30, -1);
    }
  }
  // Last stone with hammer: a draw for the win is already covered; if we
  // are counting plenty, a guard to protect is covered too. Nothing extra.
  void myInHouse;
  return shots;
}

export function chooseAiShot(m, rng = Math.random) {
  const team = m.turn;
  const diff = DIFFICULTIES[m.difficulty] || DIFFICULTIES.pro;
  let best = null;
  for (const shot of candidateShots(m, team)) {
    const sim = simulateShot(m.stones, { team, x: HACK.x, y: HACK.y, ...shot },
      (s) => shot.kind === 'draw' && s.x > 760 && Math.hypot(s.vx, s.vy) < 115);
    let v = evaluateSheet(sim.stones, team);
    // Prefer keeping the delivered stone in play on draws and guards.
    if ((shot.kind === 'draw' || shot.kind === 'guard') && !sim.delivered.live) v -= 60;
    if (sim.delivered.live && !sim.delivered.touched && sim.delivered.x < 800) v -= 80; // hogged
    // Strategy priors a skip actually uses: guard early, draw behind cover.
    if (shot.kind === 'guard' && m.thrown[team] < 2 && team !== m.hammer) v += 180;
    if (shot.kind === 'draw' && sim.delivered.live && inHouse(sim.delivered) &&
        sim.stones.some((g) => g.live && g.team === team && inFreeGuardZone(g) &&
          Math.abs(g.y - sim.delivered.y) < 46)) v += 22;
    if (!best || v > best.value) best = { ...shot, value: v };
  }
  // Execution error: the skip calls it right, the hand is human.
  const gauss = () => (rng() + rng() + rng() - 1.5) / 1.5;
  best.angle += gauss() * diff.angleErr;
  best.speed *= 1 + gauss() * diff.weightErr;
  best.sweepSkill = diff.sweepSkill;
  return best;
}
