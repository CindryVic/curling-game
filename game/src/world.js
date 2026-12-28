// Match flow: ends, hammer, alternating delivery, free-guard rule, scoring.
import { HACK, HOG_X, STONE_R, STONES_PER_END, inHouse, inFreeGuardZone, distToButton } from './config.js';
import { makeStone, cloneStones } from './physics.js';

export function createMatch(opts = {}) {
  const m = {
    endsTotal: opts.ends || 8,
    difficulty: opts.difficulty || 'pro',
    end: 1,
    hammer: 0,               // team with last stone this end
    score: [0, 0],
    endScores: [],           // [{end, team, points}] team -1 = blank
    stones: [],
    thrown: [0, 0],          // delivered this end, per team
    turn: 1,                 // non-hammer throws first
    phase: 'aim',            // aim | sliding | endSummary | matchEnd
    banner: '',
    bannerUntil: 0,
    lastShot: null,
    snapshot: null,          // stones before the delivery (free-guard restore)
    deliveredStone: null,
    sweeping: false,
    sweepEnergy: 1,
    stats: { takeouts: [0, 0], draws: [0, 0], guards: [0, 0], closest: [999, 999] },
    time: 0,
    aiTimer: 0,
    message: 'Aim with the mouse, pick a weight, throw with SPACE.',
  };
  startEnd(m, true);
  return m;
}

export function startEnd(m, first = false) {
  m.stones = [];
  m.thrown = [0, 0];
  m.turn = 1 - m.hammer;
  m.phase = 'aim';
  m.deliveredStone = null;
  m.sweeping = false;
  m.sweepEnergy = 1;
  if (!first) m.message = `End ${m.end}: ${m.hammer === 0 ? 'CRIMSON' : 'AZURE'} has the hammer.`;
}

export function stonesLeft(m, team) { return STONES_PER_END - m.thrown[team]; }
export function endComplete(m) {
  return m.thrown[0] >= STONES_PER_END && m.thrown[1] >= STONES_PER_END;
}

// Deliver a stone for the team whose turn it is. shot = {angle, speed, spin, kind}
export function deliver(m, shot) {
  m.snapshot = cloneStones(m.stones);
  const s = makeStone(m.turn, HACK.x, HACK.y);
  s.vx = Math.cos(shot.angle) * shot.speed;
  s.vy = Math.sin(shot.angle) * shot.speed;
  s.spin = shot.spin;
  s.thrown = true;
  m.stones.push(s);
  m.deliveredStone = s;
  m.thrown[m.turn] += 1;
  m.lastShot = { ...shot, team: m.turn };
  m.phase = 'sliding';
  m.sweepEnergy = 1;
  return s;
}

// Called once every stone rests. Applies hog-line and free-guard rules,
// updates stats, then hands the turn over or closes the end.
export function settleShot(m) {
  const s = m.deliveredStone;
  const team = m.lastShot.team;
  let note = '';
  // Hog line: a delivered stone that never fully crossed it and touched
  // nothing is removed.
  if (s && s.live && !s.touched && s.x - STONE_R < HOG_X) {
    s.live = false;
    note = 'Hogged! The stone never crossed the hog line and is removed.';
  }
  // Free guard zone: before the sixth stone of the end, an opponent guard
  // in the zone may not be removed — restore the sheet, remove the throw.
  const deliveredTotal = m.thrown[0] + m.thrown[1];
  if (m.snapshot && deliveredTotal <= 5) {
    const before = m.snapshot.filter((g) => g.live && g.team !== team && inFreeGuardZone(g));
    const removedGuard = before.some((g) => {
      const now = m.stones.find((x) => x.team === g.team &&
        Math.abs(x.x - g.x) < 1 && Math.abs(x.y - g.y) < 1);
      const stillThere = m.stones.some((x) => x.live && x.team === g.team &&
        Math.hypot(x.x - g.x, x.y - g.y) < STONE_R * 1.6);
      return !now && !stillThere;
    });
    if (removedGuard) {
      m.stones = m.snapshot;
      note = 'Free guard zone! Guards are protected early — sheet restored, throw removed.';
      m.banner = 'FREE GUARD ZONE';
      m.bannerUntil = m.time + 2.2;
    }
  }
  // Stats: a takeout is an opponent stone sent out of play / out of house.
  if (m.snapshot && !note) {
    const oppBefore = m.snapshot.filter((g) => g.live && g.team !== team && inHouse(g)).length;
    const oppAfter = m.stones.filter((g) => g.live && g.team !== team && inHouse(g)).length;
    if (oppAfter < oppBefore && s && s.touched) {
      m.stats.takeouts[team] += oppBefore - oppAfter;
      m.banner = team === 0 ? 'TAKEOUT!' : 'AZURE TAKEOUT';
      m.bannerUntil = m.time + 1.8;
    } else if (s && s.live && inHouse(s) && !s.touched) {
      m.stats.draws[team] += 1;
    } else if (s && s.live && inFreeGuardZone(s)) {
      m.stats.guards[team] += 1;
    }
  }
  for (const st of m.stones) {
    if (st.live && inHouse(st)) {
      m.stats.closest[st.team] = Math.min(m.stats.closest[st.team], distToButton(st));
    }
  }
  m.deliveredStone = null;
  m.sweeping = false;
  if (endComplete(m)) { closeEnd(m); return note; }
  m.turn = 1 - team;
  m.phase = 'aim';
  m.aiTimer = 0;
  if (note) m.message = note;
  return note;
}

// Score the end: only the team with the closest stone counts, one point
// per stone closer than the opponent's best. Blank end keeps the hammer.
export function scoreEnd(stones) {
  const inPlay = stones.filter((s) => s.live && inHouse(s))
    .sort((a, b) => distToButton(a) - distToButton(b));
  if (!inPlay.length) return { team: -1, points: 0, counting: [] };
  const team = inPlay[0].team;
  const oppBest = inPlay.find((s) => s.team !== team);
  const limit = oppBest ? distToButton(oppBest) : Infinity;
  const counting = inPlay.filter((s) => s.team === team && distToButton(s) < limit);
  return { team, points: counting.length, counting };
}

export function closeEnd(m) {
  const r = scoreEnd(m.stones);
  m.endScores.push({ end: m.end, team: r.team, points: r.points });
  if (r.team >= 0) {
    m.score[r.team] += r.points;
    m.hammer = 1 - r.team;      // scoring team gives up the hammer
    m.banner = `${r.team === 0 ? 'CRIMSON' : 'AZURE'} +${r.points}`;
  } else {
    m.banner = 'BLANK END';
  }
  m.bannerUntil = m.time + 3;
  m.phase = m.end >= m.endsTotal && m.score[0] !== m.score[1] ? 'matchEnd' : 'endSummary';
  if (m.end >= m.endsTotal && m.score[0] === m.score[1]) {
    m.message = 'Tied after the last end — extra end, hammer stays!';
    m.endsTotal += 1;
    m.phase = 'endSummary';
  }
}

export function nextEnd(m) {
  m.end += 1;
  startEnd(m);
}

// Who is counting right now, for the live "shot stone" readout.
export function shotStone(m) {
  const r = scoreEnd(m.stones);
  return r.team < 0 ? null : { team: r.team, points: r.points };
}
