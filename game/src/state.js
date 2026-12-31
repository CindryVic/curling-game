// Match flow: ends, hammer, alternating delivery, scoring, and the
// house rules that give curling its tactics — the hog line and the
// five-rock free-guard rule.
import { SHEET, STONES_PER_END, TEAMS, WEIGHT } from './config.js';
import { deliver, inFreeGuardZone, makeStone, scoreEnd } from './physics.js';

export function newMatch(mode, endsTotal) {
  const state = {
    screen: 'play', mode, endsTotal, end: 1, hammer: 1,
    stones: [], thrown: [0, 0], scores: [[], []], totals: [0, 0],
    phase: 'aim', aimY: SHEET.teeY - 37, weight: WEIGHT.draw, curl: 1,
    sweeping: false, shotStone: null, brushTrail: [], message: '',
    lastPlan: '', aiTimer: 0, snapshot: null, endResult: null,
    winner: -1, extraEnd: false,
  };
  startEnd(state);
  return state;
}

export function startEnd(state) {
  state.stones = [];
  state.thrown = [0, 0];
  state.phase = 'aim';
  state.shotStone = null;
  state.brushTrail = [];
  state.endResult = null;
  state.message = `End ${state.end} — ${TEAMS[turnTeam(state)].name} to throw, ${TEAMS[state.hammer].name} has hammer`;
}

// The team without hammer throws first; teams then alternate.
export function turnTeam(state) {
  const thrownTotal = state.thrown[0] + state.thrown[1];
  const first = 1 - state.hammer;
  return thrownTotal % 2 === 0 ? first : state.hammer;
}

export function stonesLeft(state, team) {
  return STONES_PER_END - state.thrown[team];
}

export function isAiTurn(state) {
  return state.mode !== '2p' && turnTeam(state) === 1 && state.phase === 'aim';
}

// Put the next stone in the hack and send it on the chosen line.
export function deliverCurrent(state, plan) {
  const team = turnTeam(state);
  // Snapshot for the five-rock rule before anything moves.
  state.snapshot = state.stones.map((s) => ({ ...s }));
  const stone = makeStone(team, SHEET.hackX, SHEET.centreY);
  stone.swept = true;
  deliver(stone, state.aimY, state.weight, state.curl);
  state.stones.push(stone);
  state.shotStone = stone;
  state.thrown[team] += 1;
  state.phase = 'sliding';
  state.sweeping = false;
  state.brushTrail = [];
  state.lastPlan = plan || '';
  state.message = plan ? `${TEAMS[team].name}: ${plan}` : `${TEAMS[team].name} delivers`;
  return stone;
}

// Called once every stone has come to rest after a delivery.
export function finishShot(state) {
  const shot = state.shotStone;
  const thrownTotal = state.thrown[0] + state.thrown[1];
  // Five-rock rule: until five stones are thrown, an opponent stone in
  // the free-guard zone may not be removed. Break it and the end is
  // restored, the delivered stone taken away.
  if (thrownTotal <= 5 && state.snapshot) {
    const removedGuard = state.snapshot.some((before, i) => {
      if (before.team === shot.team || !inFreeGuardZone(before)) return false;
      const now = state.stones[i];
      return now.out || Math.hypot(now.x - before.x, now.y - before.y) > 2;
    });
    if (removedGuard) {
      state.stones = state.snapshot;
      state.message = 'Five-rock rule! Free guard restored, stone removed';
      state.phase = 'aim';
      state.shotStone = null;
      return 'foul';
    }
  }
  // Hog-line rule: a stone that stops short of the far hog line and
  // touches nothing is taken out of play.
  const touched = state.snapshot && state.snapshot.some((before, i) => {
    const now = state.stones[i];
    return Math.hypot(now.x - before.x, now.y - before.y) > 2 || now.out !== before.out;
  });
  if (shot && !shot.out && shot.x < SHEET.hogFarX && !touched) {
    shot.out = true;
    state.message = 'Hogged! Stone stops short of the hog line';
  }
  state.shotStone = null;
  state.sweeping = false;
  if (thrownTotal >= STONES_PER_END * 2) return finishEnd(state);
  state.phase = 'aim';
  const next = turnTeam(state);
  state.message = `${TEAMS[next].name} to throw (${stonesLeft(state, next)} stones left)`;
  if (next === state.hammer && stonesLeft(state, next) === 1) {
    state.message = `${TEAMS[next].name} throws the hammer stone`;
  }
  return 'next';
}

export function finishEnd(state) {
  const result = scoreEnd(state.stones);
  state.endResult = result;
  state.scores[0].push(result.team === 0 ? result.points : 0);
  state.scores[1].push(result.team === 1 ? result.points : 0);
  state.totals[0] += result.team === 0 ? result.points : 0;
  state.totals[1] += result.team === 1 ? result.points : 0;
  // Hammer passes to the team that did not score; a blank end keeps it.
  if (result.team !== -1) state.hammer = 1 - result.team;
  state.phase = 'endSummary';
  state.message = result.team === -1
    ? 'Blank end — hammer stays'
    : `${TEAMS[result.team].name} scores ${result.points}`;
  return 'end';
}

// Advance after the end summary: next end, an extra end on a tie, or
// the handshake.
export function advanceAfterEnd(state) {
  if (state.end >= state.endsTotal) {
    if (state.totals[0] === state.totals[1]) {
      state.endsTotal += 1;
      state.extraEnd = true;
      state.end += 1;
      startEnd(state);
      state.message = 'Tied! Extra end decides it';
      return 'extra';
    }
    state.winner = state.totals[0] > state.totals[1] ? 0 : 1;
    state.screen = 'matchOver';
    state.phase = 'done';
    return 'over';
  }
  state.end += 1;
  startEnd(state);
  return 'next';
}

export function liveScore(state) {
  return scoreEnd(state.stones);
}
