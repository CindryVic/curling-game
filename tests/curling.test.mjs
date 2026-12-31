// Physics, rules and AI checks: run with `node --test tests/`.
import test from 'node:test';
import assert from 'node:assert/strict';
import { simulateShot, makeStone } from '../game/src/physics.js';
import { countHouse, freeGuardViolation, nextHammer, drawPoints } from '../game/src/rules.js';
import { chooseShot } from '../game/src/ai.js';
import { SHEET } from '../game/src/config.js';

test('draw weight stops in the house, guard weight in front of it', () => {
  const draw = simulateShot([], 0, 0, 3.95, 0);
  assert.ok(Math.abs(draw.delivered.y - SHEET.teeY) < 0.8, `draw y=${draw.delivered.y}`);
  const guard = simulateShot([], 0, 0, 3.55, 0);
  assert.ok(guard.delivered.y > SHEET.hogY && guard.delivered.y < SHEET.teeY - SHEET.houseR);
});

test('turn curls the stone, sweeping carries it farther and straighter', () => {
  const right = simulateShot([], 0, 0, 3.95, 1);
  const left = simulateShot([], 0, 0, 3.95, -1);
  assert.ok(right.delivered.x > 0.4 && left.delivered.x < -0.4);
  const plain = simulateShot([], 0, 0, 3.8, 1);
  const swept = simulateShot([], 0, 0, 3.8, 1, { sweep: true });
  assert.ok(swept.delivered.y > plain.delivered.y + 0.5);
  assert.ok(Math.abs(swept.delivered.x) < Math.abs(plain.delivered.x) + 0.35);
});

test('a square hit removes the target stone from the house', () => {
  const target = makeStone(1, 0, SHEET.teeY);
  const sim = simulateShot([target], 0, 0, 5.2, 0);
  const moved = sim.stones.find((s) => s.id === target.id);
  assert.ok(moved.out || Math.abs(moved.y - SHEET.teeY) > 1.5);
});

test('counting: only stones beating the opponent best score', () => {
  const stones = [
    makeStone(0, 0.1, SHEET.teeY),
    makeStone(0, -0.5, SHEET.teeY + 0.3),
    makeStone(1, 0.9, SHEET.teeY),
    makeStone(1, 0, 19.2), // guard, not in house
  ];
  const { team, points } = countHouse(stones);
  assert.equal(team, 0);
  assert.equal(points, 2);
});

test('free guard: protected early, removable later; hammer passes to loser', () => {
  const guard = makeStone(1, 0, 19.2);
  const after = [{ ...guard, out: true }];
  assert.ok(freeGuardViolation([guard], after, 0, 3));
  assert.equal(freeGuardViolation([guard], after, 0, 7), null);
  assert.equal(nextHammer(0, 0), 1);
  assert.equal(nextHammer(1, 0), 0);
  assert.equal(nextHammer(-1, 1), 1);
  assert.equal(drawPoints(makeStone(0, 0, SHEET.teeY)), 5);
});

test('AI skip finds a legal shot against a counting stone', () => {
  const stones = [makeStone(0, 0.05, SHEET.teeY), makeStone(1, 0.1, 19.2)];
  const { best, considered } = chooseShot(stones, 1, { throwNumber: 9, leftMine: 4, leftOpp: 4 });
  assert.ok(best && Number.isFinite(best.value));
  assert.ok(considered.length >= 2);
  const sim = simulateShot(stones, 1, best.aimX, best.speed, best.turn);
  assert.ok(sim.crossedHog || sim.delivered.out);
});
