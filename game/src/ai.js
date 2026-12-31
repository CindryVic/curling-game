// The AI skip: reads the house, names a call (draw, guard, take-out, freeze,
// peel), then searches a grid of aim / weight / turn through the real physics
// and plays the shot whose settled position scores best. Difficulty is how
// much execution noise is added after the search, never a dumber search.
import { SHEET, STONE_R } from './config.js';
import { simulateShot, distToButton } from './physics.js';
import { countHouse, inHouse, inFreeGuardZone, freeGuardViolation } from './rules.js';

export const DIFFICULTY = {
  club: { label: 'Club skip', noise: 0.055, sweepSkill: 0.5 },
  provincial: { label: 'Provincial skip', noise: 0.028, sweepSkill: 0.8 },
  world: { label: 'World skip', noise: 0.012, sweepSkill: 1 },
};

// Value of a settled position for `team`: counting stones dominate, then
// shot stone, guards sheltering counters, and stones parked near the button.
export function evaluatePosition(stones, team, stonesLeftForTeam, stonesLeftForOpp) {
  const { team: leader, points } = countHouse(stones);
  let value = 0;
  if (leader === team) value += points * 3.2;
  else if (leader === 1 - team) value -= points * 3.2;
  const mine = stones.filter((s) => !s.out && s.team === team);
  const theirs = stones.filter((s) => !s.out && s.team !== team);
  const bestMine = Math.min(...mine.map(distToButton), 99);
  const bestTheirs = Math.min(...theirs.map(distToButton), 99);
  value += Math.max(-2, Math.min(2, (bestTheirs - bestMine) * 0.9));
  for (const s of mine) {
    if (inHouse(s)) value += Math.max(0, 1.1 - distToButton(s) * 0.45);
    if (inFreeGuardZone(s)) {
      // A guard is worth more when it shelters a counting stone behind it.
      const sheltered = mine.some((m) => inHouse(m) && Math.abs(m.x - s.x) < 0.55 && m.y > s.y);
      value += sheltered ? 0.85 : 0.35;
    }
  }
  for (const s of theirs) {
    if (inFreeGuardZone(s)) value -= 0.3;
  }
  // With the last stone still to come, a tied house is a fine place to be.
  if (stonesLeftForTeam > stonesLeftForOpp) value += 0.4;
  if (stonesLeftForOpp > stonesLeftForTeam) value -= 0.4;
  return value;
}

function candidateCalls(stones, team) {
  const opp = stones.filter((s) => !s.out && s.team !== team);
  const mine = stones.filter((s) => !s.out && s.team === team);
  const calls = [
    { kind: 'draw', label: 'Draw to the button', aimX: 0, speeds: [3.8, 3.9, 3.98, 4.06] },
    { kind: 'guard', label: 'Centre guard', aimX: 0, speeds: [3.42, 3.55, 3.66] },
    { kind: 'corner', label: 'Corner guard', aimX: 1.05, speeds: [3.5, 3.62] },
    { kind: 'corner', label: 'Corner guard', aimX: -1.05, speeds: [3.5, 3.62] },
  ];
  const oppInHouse = opp.filter(inHouse).sort((a, b) => distToButton(a) - distToButton(b));
  for (const target of oppInHouse.slice(0, 3)) {
    calls.push({ kind: 'takeout', label: 'Take-out', aimX: target.x, speeds: [4.55, 4.85, 5.2, 5.6], target });
    calls.push({ kind: 'freeze', label: 'Freeze', aimX: target.x, speeds: [3.95, 4.08], target });
  }
  const oppGuards = opp.filter(inFreeGuardZone);
  for (const target of oppGuards.slice(0, 2)) {
    calls.push({ kind: 'peel', label: 'Peel the guard', aimX: target.x, speeds: [5.2, 5.7], target });
    calls.push({ kind: 'raise', label: 'Raise', aimX: target.x, speeds: [4.35, 4.6], target });
  }
  if (mine.length && oppInHouse.length) {
    calls.push({ kind: 'draw', label: 'Draw behind cover', aimX: mine[0].x, speeds: [3.9, 4.0] });
  }
  return calls;
}

// Search every call over aim offsets and both turns; return the best shot
// plus the runner-up calls so the UI can show what the skip considered.
export function chooseShot(stones, team, context) {
  const { throwNumber, leftMine, leftOpp } = context;
  const results = [];
  for (const call of candidateCalls(stones, team)) {
    for (const speed of call.speeds) {
      for (const turn of [-1, 1]) {
        for (const aimOff of [-0.85, -0.45, -0.15, 0.15, 0.45, 0.85]) {
          const aimX = call.aimX + aimOff * (turn > 0 ? 1 : -1) * 0.9 - turn * 0.35;
          const sim = simulateShot(stones, team, aimX, speed, turn, { dt: 1 / 45 });
          if (!sim.crossedHog && !sim.delivered.out) continue;
          if (freeGuardViolation(stones, sim.stones, team, throwNumber)) continue;
          const value = evaluatePosition(sim.stones, team, leftMine - 1, leftOpp);
          results.push({ ...call, aimX, speed, turn, value });
        }
      }
    }
  }
  results.sort((a, b) => b.value - a.value);
  return { best: results[0], considered: results.slice(0, 4) };
}

// Apply execution noise for the chosen difficulty (seeded by caller rng).
export function executeShot(shot, difficulty, rng = Math.random) {
  const n = DIFFICULTY[difficulty].noise;
  return {
    aimX: shot.aimX + (rng() * 2 - 1) * n * 6,
    speed: shot.speed * (1 + (rng() * 2 - 1) * n),
    turn: shot.turn,
    label: shot.label,
    kind: shot.kind,
  };
}
