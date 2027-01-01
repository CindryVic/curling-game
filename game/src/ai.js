// Criterion 2: AI searches draws, guards, freezes, hits, peels and raises
// through the same physics the player uses, so hammer ends reward a plan.
import { simulateShot, weightToReachX } from './physics.js';
import { countHousePointsOnlyClosestTeamScores, evaluateEndForPlan, stoneInHouse, isGuardInFreeGuardZone } from './rules.js';
import { houseGeometryInMetres as H } from './config.js';

export function aiCandidateShotsDrawGuardFreezeHitPeelRaise(stones, team) {
  const foe = team === 'red' ? 'blue' : 'red';
  const candidates = [];
  const add = (call, angle, weight, turn) => candidates.push({ call, team, angle, weight, turn });
  for (const turn of [1, -1]) {
    // Draws to button / four-foot / back of house, both turns.
    for (const ty of [-0.55, 0, 0.55]) for (const tx of [34.1, 34.75, 35.5]) {
      add('draw', Math.atan2(ty - turn * 0.62, tx), weightToReachX(tx) + 0.04, turn);
    }
    // Centre and corner guards.
    for (const gy of [-0.9, 0, 0.9]) add('guard', Math.atan2(gy - turn * 0.45, 31), weightToReachX(31.1), turn);
    // Freeze onto own or foe stone in the house.
    for (const s of stones.filter(s2 => !s2.removed && stoneInHouse(s2))) {
      add('freeze', Math.atan2(s.y - turn * 0.55, s.x), weightToReachX(s.x - 0.35), turn);
    }
    // Hits, peels and raises on foe stones (and guards worth removing).
    for (const s of stones.filter(s2 => !s2.removed && s2.team === foe && (stoneInHouse(s2) || isGuardInFreeGuardZone(s2)))) {
      for (const w of [9.7, 10.4, 11.6]) {
        add(w > 11 ? 'peel' : 'hit', Math.atan2(s.y - turn * 0.30, s.x), w, turn);
      }
      // Raise: tap own guard forward into the house.
      for (const g of stones.filter(s2 => !s2.removed && s2.team === team && isGuardInFreeGuardZone(s2))) {
        add('raise', Math.atan2(g.y - turn * 0.3, g.x), 9.2, turn);
      }
    }
  }
  return candidates;
}
export function scoreSimulatedEndForTeam(stones, team, hammerTeam) {
  const v = evaluateEndForPlan(stones, hammerTeam);
  return team === 'red' ? v : -v;
}
export function aiSearchesTakeoutsAndDraws(stones, team, hammerTeam, difficulty = 'League', rng = Math.random) {
  const candidates = aiCandidateShotsDrawGuardFreezeHitPeelRaise(stones, team);
  let best = null;
  for (const c of candidates) {
    const sim = simulateShot(stones, c);
    // Stones that leave play do not count.
    const live = sim.stones.filter(s => Math.abs(s.y) <= H.sheetHalfWidth && s.x <= H.backLineX + 0.4);
    let score = scoreSimulatedEndForTeam(live, team, hammerTeam);
    const count = countHousePointsOnlyClosestTeamScores(live);
    if (count.team === team) score += 0.15 * count.points;
    if (!best || score > best.score) best = { ...c, score };
  }
  // Difficulty = execution error, not worse intentions.
  const err = difficulty === 'Club' ? 0.016 : difficulty === 'Skip' ? 0.0022 : 0.007;
  best.angle += (rng() * 2 - 1) * err;
  best.weight += (rng() * 2 - 1) * err * 22;
  return best;
}
