// House & Hammer test suite — run: node test.mjs
import assert from 'node:assert';
import {
  SHEET, makeStone, simulateShot, countPoints, powerForDistance, distToButton,
} from './sim.js';

let passed = 0;
function check(name, fn) {
  fn();
  passed++;
  console.log(`  ✓ ${name}`);
}

const drawPower = powerForDistance(SHEET.teeX - SHEET.hackX);

check('dead-handle draw at draw weight rests on the button', () => {
  const r = simulateShot([], { team: 0, angle: 0, power: drawPower, spin: 0 });
  assert.ok(!r.shooter.removed);
  assert.ok(distToButton(r.shooter) < 6, `rested ${distToButton(r.shooter)}px away`);
});

check('out-turn curls right, in-turn curls left, both by a house-width-ish bend', () => {
  const right = simulateShot([], { team: 0, angle: 0, power: drawPower, spin: 1 });
  const left = simulateShot([], { team: 0, angle: 0, power: drawPower, spin: -1 });
  assert.ok(right.shooter.y > SHEET.teeY + 40, `out-turn y=${right.shooter.y}`);
  assert.ok(left.shooter.y < SHEET.teeY - 40, `in-turn y=${left.shooter.y}`);
});

check('sweeping carries a light draw farther', () => {
  const light = drawPower * 0.92;
  const plain = simulateShot([], { team: 0, angle: 0, power: light, spin: 0 });
  const swept = simulateShot([], { team: 0, angle: 0, power: light, spin: 0, sweep: true });
  assert.ok(swept.shooter.x > plain.shooter.x + 30,
    `swept ${swept.shooter.x} vs plain ${plain.shooter.x}`);
});

check('peel-weight takeout removes shot rock and shooter stays in play', () => {
  const target = makeStone(1, SHEET.teeX, SHEET.teeY);
  const r = simulateShot([target], { team: 0, angle: 0, power: 520, spin: 0 });
  assert.ok(r.hits >= 1);
  assert.ok(r.stones[0].removed, 'target should be driven through the house');
  assert.ok(!r.shooter.removed, 'shooter should roll and stay');
});

check('a stone stopping short of the hog line untouched is hogged', () => {
  const r = simulateShot([], { team: 0, angle: 0, power: 190, spin: 0 });
  assert.ok(r.shooter.removed);
});

check('scoring: only closest team counts, one per stone inside opponent best', () => {
  const stones = [
    makeStone(0, SHEET.teeX + 10, SHEET.teeY),
    makeStone(0, SHEET.teeX - 30, SHEET.teeY + 12),
    makeStone(1, SHEET.teeX + 52, SHEET.teeY),
    makeStone(0, SHEET.teeX - 80, SHEET.teeY), // behind opponent best: no count
    makeStone(1, SHEET.teeX + 300, SHEET.teeY), // outside house entirely
  ];
  const c = countPoints(stones);
  assert.equal(c.team, 0);
  assert.equal(c.points, 2);
});

check('empty house scores nobody', () => {
  assert.deepEqual(countPoints([]), { team: -1, points: 0, shotRock: null });
});

check('guard weight stops in front of the house, in the free-guard zone', () => {
  const r = simulateShot([], { team: 0, angle: 0, power: 252, spin: 0 });
  assert.ok(!r.shooter.removed);
  assert.ok(r.shooter.x > SHEET.hogX && r.shooter.x < SHEET.teeX - SHEET.houseR,
    `guard rested at x=${r.shooter.x}`);
});

console.log(`\n${passed} tests passed — the ice is honest.`);
