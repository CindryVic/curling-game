// Criterion 2: real curling rules — hammer, blank ends, free-guard zone,
// hog-line fault, counting closest stones, extra end on a tie.
import { houseGeometryInMetres as H } from './config.js';

export function distanceToButton(stone) {
  return Math.hypot(stone.x - H.teeX, stone.y);
}
export function stoneInHouse(stone) {
  return !stone.removed && distanceToButton(stone) <= H.houseRadius + H.stoneRadius;
}
export function countHousePointsOnlyClosestTeamScores(stones) {
  const inHouse = stones.filter(stoneInHouse)
    .sort((a, b) => distanceToButton(a) - distanceToButton(b));
  if (!inHouse.length) return { team: null, points: 0, counting: [], closest: null };
  const team = inHouse[0].team;
  const counting = [];
  for (const s of inHouse) { if (s.team !== team) break; counting.push(s); }
  return { team, points: counting.length, counting, closest: inHouse[0] };
}
export function isGuardInFreeGuardZone(stone) {
  // Between far hog line and tee, outside the house.
  return !stone.removed && stone.x > H.farHogX && stone.x < H.teeX && !stoneInHouse(stone)
    && Math.abs(stone.y) < H.sheetHalfWidth;
}
export function freeGuardProtectsFirstFiveStones(stone, stonesThrownThisEnd) {
  return stonesThrownThisEnd < 5 && isGuardInFreeGuardZone(stone);
}
export function hogLineFaultStoneNeverCrossed(stone, touchedAnother) {
  return !touchedAnother && stone.x < H.farHogX;
}
export function stoneOutOfPlay(stone) {
  return Math.abs(stone.y) > H.sheetHalfWidth - 0.02 || stone.x > H.backLineX + 0.4;
}
export function hammerAfterEndBlankKeepsHammer(scoringTeam, hammerTeam) {
  if (!scoringTeam) return hammerTeam; // blank end: hammer stays
  return scoringTeam === 'red' ? 'blue' : 'red'; // scorer gives hammer away
}
export function nextEndOrExtraEndOnTie(state) {
  if (state.end < state.totalEnds) return { end: state.end + 1, extra: false, over: false };
  if (state.score.red === state.score.blue) return { end: state.end + 1, extra: true, over: false };
  return { end: state.end, extra: false, over: true };
}
export function throwingOrderHammerThrowsLast(hammerTeam, stonesPerTeam = 8) {
  const first = hammerTeam === 'red' ? 'blue' : 'red';
  const order = [];
  for (let i = 0; i < stonesPerTeam; i++) order.push(first, hammerTeam);
  return order;
}
export function evaluateEndForPlan(stones, hammerTeam) {
  // Signed value from red's view: points, with hammer worth a fraction.
  const c = countHousePointsOnlyClosestTeamScores(stones);
  let v = 0;
  if (c.team === 'red') v = c.points; else if (c.team === 'blue') v = -c.points;
  // Shot stone proximity tiebreak so AI prefers closer draws.
  if (c.closest) v += (c.team === 'red' ? 1 : -1) * Math.max(0, 0.4 - distanceToButton(c.closest) * 0.12);
  v += hammerTeam === 'red' ? 0.18 : -0.18;
  return v;
}
