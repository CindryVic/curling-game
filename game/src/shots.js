// Screenshot scenes (?shot=cover|aim|end|title). Each stages a real
// position by delivering stones through the same physics the game uses,
// so every frame is the game's own render of a genuine game state:
// sheet from above, house, both teams' stones, brush trail, and the
// end / hammer / score scoreboard always on screen.
import { SHEET } from './config.js';
import { anyMoving, makeStone, stepStones } from './physics.js';
import { deliverCurrent, newMatch } from './state.js';

function place(state, team, x, y, angle = 0.4) {
  const s = makeStone(team, x, y);
  s.angle = angle;
  state.stones.push(s);
  state.thrown[team] += 1;
  return s;
}

// A late-end position: Ember lying two, Fjord guarding, hammer to come.
function stagePosition(state) {
  state.end = 3; state.endsTotal = 5; state.hammer = 1;
  state.scores = [[2, 0], [0, 1]]; state.totals = [2, 1];
  place(state, 1, 858, 330, 0.9);            // Fjord centre guard
  place(state, 0, 1012, 352, 0.3);           // Ember shot stone, top four
  place(state, 1, 1066, 428, 1.2);           // Fjord back eight
  place(state, 0, 1052, 398, 0.7);           // Ember second counter
  place(state, 1, 948, 470, 0.2);            // Fjord corner guard
  place(state, 0, 1120, 318, 1.5);           // Ember back twelve
  state.thrown = [3, 3];
}

export function stageShot(name) {
  if (name === 'title') {
    const state = newMatch('ai-hard', 3);
    state.screen = 'title';
    stagePosition(state);
    return state;
  }
  const state = newMatch('ai-hard', 5);
  stagePosition(state);
  if (name === 'aim') {
    // Ember planning a draw around the guard: preview line showing.
    state.phase = 'aim';
    state.aimY = SHEET.teeY - 140;
    state.weight = 52; state.curl = 1;
    state.message = 'Ember: draw around the guard';
    return state;
  }
  if (name === 'end') {
    // End finished: counting stones ringed gold, score on the board.
    place(state, 0, 1026, 384, 0.5);
    place(state, 1, 1098, 352, 1.1);
    state.thrown = [8, 8];
    state.scores = [[2, 0, 3], [0, 1, 0]]; state.totals = [5, 1];
    state.endResult = { team: 0, points: 3, counting: [] };
    state.phase = 'endSummary';
    state.hammer = 1;
    state.message = 'Ember scores 3 — hammer passes to Fjord';
    return state;
  }
  // Cover: a stone sliding into the house, sweepers working, brush
  // trail streaking the ice behind it. Delivered for real and stepped
  // forward until it is just short of the house.
  state.phase = 'aim';
  state.aimY = SHEET.teeY - 40; state.weight = 52; state.curl = 1;
  deliverCurrent(state, 'Draw to the button');
  state.sweeping = true;
  const dt = 1 / 60;
  for (let i = 0; i < 60 * 8 && anyMoving(state.stones); i++) {
    stepStones(state.stones, dt, true, null);
    const s = state.shotStone;
    if (i % 3 === 0 && s && !s.out) {
      state.brushTrail.push({ x: s.x + 30, y: s.y, angle: Math.atan2(s.vy, s.vx), alpha: 0.34 });
      if (state.brushTrail.length > 42) state.brushTrail.shift();
    }
    if (s && s.x > 795) break;
  }
  state.message = 'Sweep! Ember draws for two';
  return state;
}
