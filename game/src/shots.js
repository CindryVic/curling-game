// Screenshot scenes (?shot=cover|aim|takeout|end): real match states staged
// on the real sheet — a mid-end sheet with both teams in the house and the
// sweepers working, the aim preview, a takeout, and the end scorecard.
import { HOUSE } from './config.js';
import { makeStone } from './physics.js';
import { createMatch } from './world.js';

function stone(m, team, x, y, angle = 0.4) {
  const s = makeStone(team, x, y);
  s.angle = angle;
  m.stones.push(s);
  return s;
}
function houseStones(m) {
  stone(m, 0, HOUSE.x - 12, HOUSE.y - 18, 0.5);          // crimson shot stone
  stone(m, 1, HOUSE.x + 38, HOUSE.y + 26, 2.4);          // azure second
  stone(m, 0, HOUSE.x - 58, HOUSE.y + 44, 1.2);          // crimson in the 8ft
  stone(m, 1, HOUSE.x + 74, HOUSE.y - 40, 3.6);          // azure edge of 12ft
  stone(m, 0, HOUSE.x + 20, HOUSE.y - 66, 5.1);          // crimson top house
  stone(m, 1, 892, HOUSE.y - 78, 0.9);                   // azure centre guard
  stone(m, 0, 858, HOUSE.y + 88, 2.9);                   // crimson corner guard
  stone(m, 1, HOUSE.x - 96, HOUSE.y + 10, 4.2);          // azure buried-ish
}

export function stageShot(name, ui) {
  const m = createMatch({ ends: 8, difficulty: 'pro' });
  ui.screen = 'game';
  if (name === 'cover') {
    m.end = 3; m.score = [4, 3]; m.hammer = 0; m.thrown = [5, 6]; m.turn = 0;
    houseStones(m);
    const s = stone(m, 0, 742, HOUSE.y + 26, 0.8);       // delivered, on its way
    s.vx = 150; s.vy = -6; s.spin = 1; s.thrown = true;
    m.deliveredStone = s; m.phase = 'sliding'; m.sweeping = true;
    m.lastShot = { team: 0, kind: 'draw' };
    ui.trail = [];
    for (let i = 0; i < 26; i++) {
      ui.trail.push({ x: 742 - i * 13, y: HOUSE.y + 30 + Math.sin(i * 1.7) * 13, a: 1 - i / 30, rot: 0.1 });
      ui.trail.push({ x: 742 - i * 13, y: HOUSE.y - 2 + Math.cos(i * 1.9) * 13, a: 1 - i / 30, rot: -0.1 });
    }
    m.message = 'HOLD MOUSE / SHIFT TO SWEEP — straighter & farther!';
  } else if (name === 'aim') {
    m.end = 2; m.score = [2, 1]; m.hammer = 1; m.thrown = [3, 3]; m.turn = 0;
    houseStones(m);
    m.phase = 'aim';
    ui.aim = { kind: 'draw', speed: 316, spin: 1, tx: HOUSE.x, ty: HOUSE.y - 34 };
    m.message = 'Aim with the mouse — red dots are the true curling line.';
  } else if (name === 'takeout') {
    m.end = 5; m.score = [5, 5]; m.hammer = 0; m.thrown = [6, 6]; m.turn = 1;
    stone(m, 0, HOUSE.x - 8, HOUSE.y - 10, 0.7);
    stone(m, 1, HOUSE.x + 92, HOUSE.y + 52, 2.2);        // azure blown to the edge
    stone(m, 0, HOUSE.x - 52, HOUSE.y + 40, 1.4);
    stone(m, 1, 884, HOUSE.y - 30, 0.9);
    stone(m, 0, HOUSE.x + 30, HOUSE.y - 58, 5.0);
    m.phase = 'aim';
    m.banner = 'TAKEOUT!';
    m.bannerUntil = 9999;
    ui.particles = [];
    for (let i = 0; i < 40; i++) {
      const a = i / 40 * 6.28;
      ui.particles.push({ x: HOUSE.x + 40 + Math.cos(a) * (18 + (i % 5) * 9),
        y: HOUSE.y + 30 + Math.sin(a) * (14 + (i % 4) * 8), r: 2 + (i % 3), a: 0.9 });
    }
    m.message = 'Azure to throw — crimson is counting two.';
  } else if (name === 'end') {
    m.end = 4; m.score = [6, 4]; m.hammer = 1; m.thrown = [8, 8];
    m.endScores = [
      { end: 1, team: 0, points: 2 }, { end: 2, team: 1, points: 1 },
      { end: 3, team: 0, points: 3 }, { end: 4, team: 1, points: 2 },
    ];
    m.score = [5, 3];
    houseStones(m);
    m.phase = 'endSummary';
  }
  return m;
}

export function stageMenuDemo() {
  const m = createMatch({ ends: 8, difficulty: 'pro' });
  m.end = 1; m.score = [0, 0]; m.hammer = 0; m.thrown = [4, 4];
  houseStones(m);
  return m;
}
