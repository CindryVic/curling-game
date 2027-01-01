// Unit tests: weight, curl+sweep, take-out, counting, free guard+hammer, AI legality.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { simulateShot, makeStone, weightToReachX } from '../game/src/physics.js';
import { countHousePointsOnlyClosestTeamScores, freeGuardProtectsFirstFiveStones,
  hammerAfterEndBlankKeepsHammer, hogLineFaultStoneNeverCrossed } from '../game/src/rules.js';
import { aiSearchesTakeoutsAndDraws } from '../game/src/ai.js';

test('draw weight reaches the house, guard weight stops short', () => {
  const draw = simulateShot([], { team: 'red', angle: -0.02, weight: 8.45, turn: 1 });
  assert.ok(draw.shooter.x > 33.4 && draw.shooter.x < 36.4, `draw x=${draw.shooter.x}`);
  const guard = simulateShot([], { team: 'red', angle: -0.02, weight: 7.9, turn: 1 });
  assert.ok(guard.shooter.x > 28.6 && guard.shooter.x < 32.6, `guard x=${guard.shooter.x}`);
  assert.ok(Math.abs(weightToReachX(34.75) - 8.45) < 0.25);
});
test('late curl bends the stone and sweeping straightens + extends', () => {
  const plain = simulateShot([], { team: 'red', angle: 0, weight: 8.45, turn: 1 });
  assert.ok(plain.shooter.y > 0.45, `curl y=${plain.shooter.y}`);
  const swept = simulateShot([], { team: 'red', angle: 0, weight: 8.45, turn: 1 }, { sweeping: true });
  assert.ok(swept.shooter.y < plain.shooter.y, 'sweeping reduces curl');
  assert.ok(swept.shooter.x > plain.shooter.x, 'sweeping extends distance');
  const otherTurn = simulateShot([], { team: 'red', angle: 0, weight: 8.45, turn: -1 });
  assert.ok(otherTurn.shooter.y < -0.45, 'opposite turn curls the other way');
});
test('square hit takes the target out and shooter stays near', () => {
  const target = makeStone('blue', 34.75, 0);
  const hit = simulateShot([target], { team: 'red', angle: -0.007, weight: 9.9, turn: 1 });
  const moved = hit.stones[0];
  assert.ok(Math.hypot(moved.x - 34.75, moved.y) > 1.6, `target moved to ${moved.x},${moved.y}`);
  assert.ok(Math.hypot(hit.shooter.x - 34.75, hit.shooter.y) < 2.2, 'shooter stays in play');
});
test('counting: only closest team scores, consecutive stones', () => {
  const stones = [makeStone('red', 34.6, 0.1), makeStone('red', 35.2, -0.4),
    makeStone('blue', 35.8, 0.5), makeStone('blue', 31.5, 0)];
  const c = countHousePointsOnlyClosestTeamScores(stones);
  assert.equal(c.team, 'red'); assert.equal(c.points, 2); assert.equal(c.counting.length, 2);
  const blank = countHousePointsOnlyClosestTeamScores([makeStone('red', 31.5, 0)]);
  assert.equal(blank.team, null); assert.equal(blank.points, 0);
});
test('free guard protects first five, hammer rules, hog fault', () => {
  const guard = makeStone('blue', 31.6, 0.2);
  assert.equal(freeGuardProtectsFirstFiveStones(guard, 3), true);
  assert.equal(freeGuardProtectsFirstFiveStones(guard, 6), false);
  assert.equal(hammerAfterEndBlankKeepsHammer(null, 'blue'), 'blue');
  assert.equal(hammerAfterEndBlankKeepsHammer('red', 'blue'), 'blue');
  assert.equal(hammerAfterEndBlankKeepsHammer('blue', 'blue'), 'red');
  assert.equal(hogLineFaultStoneNeverCrossed(makeStone('red', 27, 0), false), true);
  assert.equal(hogLineFaultStoneNeverCrossed(makeStone('red', 27, 0), true), false);
});
test('AI returns a legal shot through the same physics', () => {
  const stones = [makeStone('red', 34.6, 0.2), makeStone('blue', 31.7, -0.3)];
  const shot = aiSearchesTakeoutsAndDraws(stones, 'blue', 'blue', 'League', () => 0.5);
  assert.ok(['draw', 'guard', 'freeze', 'hit', 'peel', 'raise'].includes(shot.call));
  assert.ok(shot.weight > 7 && shot.weight < 13);
  assert.ok(Math.abs(shot.angle) < 0.12);
  const sim = simulateShot(stones, shot);
  assert.ok(Number.isFinite(sim.shooter.x) && Number.isFinite(sim.shooter.y));
});
test('AI with hammer last stone finds a scoring draw on empty house', () => {
  const shot = aiSearchesTakeoutsAndDraws([], 'blue', 'blue', 'Skip', () => 0.5);
  const sim = simulateShot([], shot);
  const c = countHousePointsOnlyClosestTeamScores(sim.stones);
  assert.equal(c.team, 'blue');
});
