// Criterion 1: four distinct staged scenes for screenshots — cover collision,
// aim ghost curling round a guard, sweeping close-up, end counting tally.
import { makeStone, simulateShot } from './physics.js';

function curvedTrailTo(x, y, bend) {
  // Continuous polished streak: sampled quadratic curve from hack to stone.
  const pts = [];
  const cx = x * 0.55, cy = y - bend;
  for (let i = 0; i <= 42; i++) {
    const t = i / 42, u = 1 - t;
    pts.push({ x: u * u * 1.2 + 2 * u * t * cx + t * t * x,
               y: 2 * u * t * cy + t * t * y });
  }
  return pts;
}
function placed(team, x, y, angle = 0.6) {
  const s = makeStone(team, x, y); s.angle = angle; s.delivered = true; return s;
}
export function stageCoverHitAndRollCollision(state) {
  state.end = 6; state.totalEnds = 8; state.score = { red: 4, blue: 3 };
  state.hammer = 'blue'; state.turnTeam = 'red'; state.phaseLabel = 'STONE 11/16';
  state.stonesLeft = { red: 3, blue: 2 }; state.call = 'hit'; state.weight = 9.9; state.turnDir = 1;
  state.message = 'HIT AND ROLL! Red takes out blue at the edge of the house';
  const running = placed('red', 33.28, -0.72, 2.4); running.vx = 4.2; running.vy = 0.8;
  state.stones = [
    placed('red', 34.5, 0.42, 0.4), placed('blue', 35.35, -0.52, 1.9),
    placed('red', 35.65, 0.78, 2.8), placed('blue', 34.15, 1.02, 1.1),
    placed('blue', 31.55, 0.62, 0.2), placed('red', 32.35, -1.28, 2.2),
    placed('blue', 33.72, -0.4, 1.5), running,
  ];
  state.runningStone = running; state.sweepersOn = true; state.sweeping = true;
  // Sweepers flank the delivered stone's line well before the house, clear of
  // every stone, so the hit-and-roll at the house edge reads on its own.
  state.sweeperAnchor = { x: 30.9, y: -0.85 };
  state.trail = curvedTrailTo(running.x, running.y, 1.15);
  state.impact = { x: 33.5, y: -0.56, strength: 0.5 };
  state.ghostPath = null; state.tally = null;
}
export function stageAimGhostCurlsAroundGuard(state) {
  state.end = 3; state.totalEnds = 8; state.score = { red: 2, blue: 2 };
  state.hammer = 'red'; state.turnTeam = 'red'; state.phaseLabel = 'DRAW TO WIN END';
  state.stonesLeft = { red: 1, blue: 0 }; state.call = 'draw'; state.weight = 8.55; state.turnDir = 1;
  state.message = 'DRAW round the guard — ghost fades, late curl does the rest';
  state.stones = [
    placed('blue', 31.7, 0.18, 0.9), placed('red', 34.85, -0.02, 2.0),
    placed('blue', 35.6, 0.72, 1.4), placed('red', 32.45, 1.32, 2.6),
    placed('blue', 36.05, -0.85, 0.3),
  ];
  state.aimAngle = -0.026;
  const sim = simulateShot(state.stones, { team: 'red', angle: -0.026, weight: 8.55, turn: 1 }, { recordPath: true });
  state.ghostPath = sim.path;
  state.runningStone = null; state.sweepersOn = false; state.sweeping = false;
  state.trail = []; state.impact = null; state.tally = null;
  state.aimStone = placed('red', 1.2, 0, 0.8);
}
export function stageSweepBroomsBendTheLine(state) {
  state.end = 5; state.totalEnds = 8; state.score = { red: 3, blue: 3 };
  state.hammer = 'blue'; state.turnTeam = 'blue'; state.phaseLabel = 'SWEEP!';
  state.stonesLeft = { red: 2, blue: 2 }; state.call = 'draw'; state.weight = 8.6; state.turnDir = -1;
  state.message = 'SWEEP! Brooms straighten the line and carry it to the house';
  const running = placed('blue', 29.8, 0.52, 1.8); running.vx = 3.4; running.vy = -0.25;
  state.stones = [
    placed('red', 34.6, 0.25, 0.5), placed('blue', 35.45, -0.55, 2.1),
    placed('red', 31.8, -0.85, 1.2), placed('blue', 34.1, 1.08, 2.9),
    placed('red', 35.9, 0.85, 0.1), running,
  ];
  state.runningStone = running; state.sweepersOn = true; state.sweeping = true;
  state.trail = curvedTrailTo(running.x, running.y, -0.95);
  state.impact = null; state.ghostPath = null; state.tally = null;
}
export function stageEndCountingStonesGoldRinged(state) {
  state.end = 8; state.totalEnds = 8; state.score = { red: 5, blue: 4 };
  state.hammer = 'red'; state.turnTeam = 'red'; state.phaseLabel = 'END 8 DONE';
  state.stonesLeft = { red: 0, blue: 0 }; state.call = 'draw'; state.weight = 8.45; state.turnDir = 1;
  state.message = 'Counting stones ringed in gold — closest team scores';
  const c1 = placed('red', 34.58, 0.2, 0.7); c1.gold = true;
  const c2 = placed('red', 35.18, -0.45, 2.3); c2.gold = true;
  state.stones = [
    c1, c2, placed('blue', 35.78, 0.58, 1.6), placed('blue', 34.02, 1.08, 0.2),
    placed('red', 32.2, 1.35, 2.7), placed('blue', 31.65, -0.72, 1.0),
    placed('red', 36.12, -1.0, 1.9),
  ];
  state.runningStone = null; state.sweepersOn = false; state.sweeping = false;
  state.trail = curvedTrailTo(34.58, 0.2, 0.9);
  state.impact = null; state.ghostPath = null;
  state.tally = { text: 'RED COUNTS 2 · WINS 7–4 🏆', team: 'red' };
}
export function stageShotSceneFromUrl(state, shot) {
  state.sweeperAnchor = null;
  if (shot === 'cover') stageCoverHitAndRollCollision(state);
  else if (shot === 'aim') stageAimGhostCurlsAroundGuard(state);
  else if (shot === 'sweep') stageSweepBroomsBendTheLine(state);
  else if (shot === 'end') stageEndCountingStonesGoldRinged(state);
  else return false;
  state.phase = 'shot'; state.time = 1.35;
  return true;
}
