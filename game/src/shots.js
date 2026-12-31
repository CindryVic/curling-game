// Deterministic screenshot scenes (?shot=cover|aim|sweep|end): real game
// states staged through the same state the match uses, so every screenshot
// is a genuine render of this code — mid-end, aiming, sweeping, end scored.
import { makeStone } from './physics.js';

function stone(team, x, y, angle) {
  const s = makeStone(team, x, y);
  s.angle = angle;
  s.moving = false;
  return s;
}
function brushTrail(x0, y0, x1, y1, bend) {
  const trail = [];
  for (let i = 0; i < 26; i++) {
    const t = i / 25;
    trail.push({
      x: x0 + (x1 - x0) * t + Math.sin(t * 3.1) * bend,
      y: y0 + (y1 - y0) * t,
      life: 0.25 + t * 0.75,
      tilt: Math.sin(t * 22) * 0.35,
    });
  }
  return trail;
}

const TEXT = {
  cover: ['The call: Hit and roll', 'Ember stone running at the Honey shot stone — brooms down, brush trail polished, hammer still to come.'],
  aim: ['The call: Draw', 'Draw weight — slides to the button. Red dots trace the curl; aim at the skip\u2019s broom, throw with Space.'],
  sweep: ['Honey calls: Draw behind cover', 'Honey stone curling behind the centre guard. Sweeping straightens the line and carries it home.'],
  end: ['The call', 'End counted: gold-ringed stones score. Hammer passes to the team that did not score.'],
};

export function applyShotScene(state, name, ui) {
  const [title, text] = TEXT[name] || TEXT.cover;
  ui.setCall(title, text);
  if (ui.textOnly) {
    if (name === 'end') ui.showOverlay('Ember wins 6–4', 'Three counting stones in the last end, ringed in gold. The club trophy (a very shiny broom) is theirs.', 'New match');
    return;
  }
  state.time = 1.35;
  state.mode = 'ai';
  if (name === 'aim') {
    state.end = 1; state.hammer = 0; state.turnTeam = 0;
    state.scores = [[], []]; state.thrown = [2, 3];
    state.stones = [
      stone(1, 0.12, 19.1, 0.4),   // Honey centre guard
      stone(0, -0.55, 22.75, -0.3), // Ember in the house
      stone(1, 0.72, 22.1, 0.9),
      stone(0, 1.15, 20.2, 0.2),   // corner guard
      stone(1, -1.3, 23.4, -0.8),
    ];
    state.phase = 'aim'; state.aimX = -0.9; state.weight = 3.95; state.turn = 1; state.call = 'draw';
    ui.log('End 1: Ember has the hammer.');
    ui.log('Honey guard is up; Ember draws around it.');
  } else if (name === 'sweep') {
    state.end = 3; state.hammer = 1; state.turnTeam = 1;
    state.scores = [[2, 0], [0, 1]]; state.thrown = [6, 6];
    const running = stone(1, 0.34, 19.95, 0.7);
    running.vx = -0.08; running.vy = 1.15; running.moving = true; running.turn = -1;
    state.stones = [
      stone(0, 0.05, 19.35, 0.3),
      stone(0, -0.42, 22.55, -0.5),
      stone(1, 0.85, 22.95, 1.1),
      stone(0, 1.5, 21.4, 0.1),
      stone(1, -1.05, 23.15, -0.2),
      running,
    ];
    state.phase = 'sliding'; state.deliveredId = running.id; state.sweeping = true;
    state.trail = brushTrail(0.75, 14.6, 0.34, 19.45, 0.16);
    ui.log('Honey throws draw behind cover.');
    ui.log('Brooms down — carry it past the guard.');
  } else if (name === 'end') {
    state.end = 4; state.hammer = 0; state.turnTeam = 0;
    state.scores = [[2, 0, 1, 3], [0, 2, 2, 0]]; state.thrown = [8, 8];
    state.stones = [
      stone(0, 0.08, 22.52, 0.4),
      stone(0, -0.48, 22.05, -0.6),
      stone(0, 0.62, 23.0, 0.9),
      stone(1, 1.05, 21.75, 0.2),
      stone(1, -1.25, 23.3, -1.0),
      stone(1, 0.15, 19.2, 0.5),
      stone(0, -1.55, 20.6, -0.3),
    ];
    state.phase = 'end-over';
    ui.log('Last stone settles — counting Ember.');
    ui.log('Ember 3 in the final end.');
  } else { // cover: mid-end, Ember stone running, brooms down
    state.end = 2; state.hammer = 1; state.turnTeam = 0;
    state.scores = [[2], [0]]; state.thrown = [5, 5];
    const running = stone(0, -0.28, 19.85, -0.45);
    running.vx = 0.12; running.vy = 1.6; running.moving = true; running.turn = 1;
    state.stones = [
      stone(1, 0.1, 22.48, 0.6),    // Honey shot stone on the button
      stone(0, -0.72, 22.9, -0.4),
      stone(1, 0.95, 22.05, 1.2),
      stone(0, 0.18, 19.15, 0.15),  // centre guard
      stone(1, -1.2, 20.35, -0.9),
      stone(0, 1.45, 23.45, 0.3),
      stone(1, -0.35, 17.6, 0.8),
      running,
    ];
    state.phase = 'sliding'; state.deliveredId = running.id; state.sweeping = true;
    state.trail = brushTrail(-0.85, 13.9, -0.28, 19.3, 0.14);
    ui.log('End 2: Honey has the hammer.');
    ui.log('Ember hit-and-roll running — sweep!');
  }
}
