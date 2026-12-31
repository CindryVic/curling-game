// The AI skip: it reads the house, names a plan (draw, guard, freeze,
// take-out, hit-and-roll), then simulates a small fan of deliveries with
// the real physics and plays the one that leaves the best position.
// Skill scales execution error, not the quality of the plan.
import { SHEET } from './config.js';
import { inFreeGuardZone, inHouse, scoreEnd, simulate } from './physics.js';

function distToTee(s) { return Math.hypot(s.x - SHEET.teeX, s.y - SHEET.teeY); }

// Position value for `team`: points we would score now, minus theirs,
// with small bonuses for guards and buried stones.
export function evaluate(stones, team) {
  const score = scoreEnd(stones);
  let value = 0;
  if (score.team === team) value += score.points * 10;
  else if (score.team !== -1) value -= score.points * 10;
  for (const s of stones) {
    if (s.out) continue;
    const mine = s.team === team;
    if (inHouse(s)) value += (mine ? 1 : -1) * Math.max(0, 3 - distToTee(s) / 45);
    if (inFreeGuardZone(s) && Math.abs(s.y - SHEET.centreY) < 70) value += mine ? 0.9 : -0.9;
  }
  return value;
}

function candidateShots(stones, team) {
  const shots = [];
  const foe = stones.filter((s) => !s.out && s.team !== team);
  const mine = stones.filter((s) => !s.out && s.team === team);
  const score = scoreEnd(stones);
  const add = (plan, aimY, weight, curl) => shots.push({ plan, aimY, weight, curl });
  // Draws to the button and to either side of it, both turns.
  for (const curl of [-1, 1]) {
    add('Draw to the button', SHEET.teeY - curl * 37, 51, curl);
    add('Draw top four', SHEET.teeY - 55 - curl * 37, 48, curl);
    add('Draw back four', SHEET.teeY + 55 - curl * 37, 54, curl);
    add('Centre guard', SHEET.centreY - curl * 26, 39, curl);
    add('Corner guard', SHEET.centreY - 95 - curl * 26, 40, curl);
    add('Corner guard', SHEET.centreY + 95 - curl * 26, 40, curl);
  }
  // Take-outs and freezes on every opposing stone that matters.
  for (const target of foe) {
    if (!inHouse(target) && !inFreeGuardZone(target)) continue;
    const aimY = target.y - Math.sign(target.y - SHEET.centreY || 1) * 8;
    add('Take-out', aimY, 76, target.y >= SHEET.centreY ? 1 : -1);
    add('Hit and roll', aimY + 26, 68, 1);
    add('Hit and roll', aimY - 26, 68, -1);
    if (inHouse(target)) add('Freeze', target.y - 30, 50, 1);
  }
  // If we already lie shot behind a guard, protect it; if blank, guard.
  if (score.team === team && mine.length) add('Guard the shot stone', SHEET.centreY - 20, 40, 1);
  return shots;
}

// Choose a delivery. Returns { plan, aimY, weight, curl } with execution
// error folded in according to skill (0..1). rng is injectable for tests.
export function chooseShot(stones, team, skill, rng = Math.random) {
  const shots = candidateShots(stones, team);
  let best = null;
  for (const shot of shots) {
    const result = simulate(stones, shot.aimY, shot.weight, shot.curl, null, team);
    const value = evaluate(result.stones, team) + rng() * 0.15;
    if (!best || value > best.value) best = { ...shot, value };
  }
  const err = (1 - skill) * 26;
  best.aimY += (rng() * 2 - 1) * err;
  best.weight += (rng() * 2 - 1) * err * 0.22;
  return best;
}
