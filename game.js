import {
  SHEET, ICE, makeStone, cloneStones, stepStones, anyMoving, speed,
  countPoints, shotRockTeam, distToButton, inHouse, simulateShot,
  powerForDistance, clamp,
} from './sim.js';

const $ = (id) => document.getElementById(id);
const canvas = $('sheet');
const ctx = canvas.getContext('2d');
const TEAM = [
  { name: 'You', short: 'RED', color: '#e5484d', dark: '#a52a30' },
  { name: 'AI Skip', short: 'YEL', color: '#f5c518', dark: '#b78f06' },
];
const DIFFICULTY = {
  club: { label: 'Club curler', angleErr: 0.016, powerErr: 26, pickTop: 6 },
  skip: { label: 'Skip', angleErr: 0.007, powerErr: 12, pickTop: 3 },
  world: { label: 'World champion', angleErr: 0.0025, powerErr: 5, pickTop: 1 },
};

const G = {
  mode: 'ai', // ai | 2p | challenge
  phase: 'exhibition', // exhibition | aim | sliding | thinking | over
  stones: [],
  end: 1,
  endsTotal: 8,
  scores: [0, 0],
  endScores: [], // [red, yellow] per finished end
  hammer: 1, // AI starts with hammer: you throw first, earn it back
  turn: 0,
  thrown: [0, 0], // stones delivered this end, per team
  aimAngle: 0,
  spin: 1,
  power: 306,
  sweeping: false,
  delivered: null,
  snapshot: null, // pre-shot sheet, for the free-guard rule
  stats: { shots: 0, takeouts: 0, drawsInHouse: 0, bestDraw: Infinity },
  challenge: null,
  sound: true,
  message: '',
};

// ---------- audio (all synthesized, no assets) ----------
let AC = null;
function audio() {
  if (!AC) AC = new (window.AudioContext || window.webkitAudioContext)();
  if (AC.state === 'suspended') AC.resume();
  return AC;
}
function click(power) {
  if (!G.sound) return;
  try {
    const ac = audio();
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.frequency.value = 1900 + Math.min(power, 400) * 2;
    g.gain.setValueAtTime(Math.min(0.22, 0.03 + power / 1600), ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + 0.09);
    o.connect(g).connect(ac.destination);
    o.start(); o.stop(ac.currentTime + 0.1);
  } catch { /* audio is garnish */ }
}
function chime(good) {
  if (!G.sound) return;
  try {
    const ac = audio();
    [good ? 659 : 392, good ? 880 : 330].forEach((f, i) => {
      const o = ac.createOscillator();
      const g = ac.createGain();
      o.frequency.value = f;
      const t = ac.currentTime + i * 0.14;
      g.gain.setValueAtTime(0.12, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
      o.connect(g).connect(ac.destination);
      o.start(t); o.stop(t + 0.55);
    });
  } catch { /* ignore */ }
}

// ---------- helpers ----------
function log(html) {
  const el = $('log');
  const div = document.createElement('div');
  div.innerHTML = html;
  el.prepend(div);
  while (el.children.length > 40) el.lastChild.remove();
}
function call(html) {
  G.message = html;
  $('call').innerHTML = html;
}
function teamName(t) {
  if (G.mode === '2p') return t === 0 ? 'Red' : 'Yellow';
  return TEAM[t].name;
}
function stonesThrownTotal() {
  return G.thrown[0] + G.thrown[1];
}
function endComplete() {
  return G.thrown[0] >= 8 && G.thrown[1] >= 8;
}
function weightName(p) {
  if (p < 262) return 'guard weight';
  if (p < 335) return 'draw weight';
  if (p < 405) return 'hit-and-roll weight';
  if (p < 500) return 'takeout weight';
  return 'peel weight';
}
function lyingText() {
  const c = countPoints(G.stones);
  if (c.team === -1) return 'house is empty';
  return `${teamName(c.team)} lying ${c.points}`;
}

// ---------- AI / hint shot search ----------
// Candidates are simulated on the real physics core and scored by the
// resulting position. The AI then executes with difficulty-based error,
// so a "world champion" is the same brain with a steadier hand.
function evaluatePosition(stones, team) {
  const c = countPoints(stones);
  let score = 0;
  if (c.team === team) score += 120 + c.points * 55;
  else if (c.team === 1 - team) score -= 120 + c.points * 55;
  for (const s of stones) {
    if (s.removed) continue;
    const d = distToButton(s);
    const mine = s.team === team;
    if (inHouse(s)) score += (mine ? 1 : -1) * Math.max(0, 46 - d * 0.32);
    // Centre guards protect shot rock: valuable, but only in front of house.
    const guardZone = s.x > SHEET.hogX && s.x < SHEET.teeX - SHEET.houseR &&
      Math.abs(s.y - SHEET.teeY) < 66;
    if (guardZone) score += mine ? 13 : -13;
  }
  return score;
}

function searchShot(team) {
  const baseAngle = Math.atan2(SHEET.teeY - SHEET.teeY, SHEET.teeX - SHEET.hackX);
  const powers = [252, 278, 296, 312, 332, 372, 440, 530];
  const results = [];
  for (const spin of [-1, 1]) {
    for (let ai = -6; ai <= 6; ai++) {
      const angle = baseAngle + ai * 0.0135;
      for (const power of powers) {
        const sim = simulateShot(G.stones, { team, angle, power, spin });
        let score = evaluatePosition(sim.stones, team);
        // Prefer shots that keep the shooter in play on draws.
        if (power < 340 && !sim.shooter.removed && inHouse(sim.shooter)) score += 9;
        if (sim.shooter.removed && power < 340) score -= 18;
        results.push({ angle, power, spin, score, hits: sim.hits, shooter: sim.shooter });
      }
    }
  }
  results.sort((a, b) => b.score - a.score);
  return results;
}

function describeShot(shot, team) {
  const oppInHouse = G.stones.some((s) => s.team === 1 - team && inHouse(s));
  if (shot.power >= 405 && oppInHouse) return 'takeout — clear their shot rock';
  if (shot.power >= 405) return 'peel the guard';
  if (shot.power < 262) return 'guard in front of the house';
  if (shot.power < 335) return shotRockTeam(G.stones) === team
    ? 'draw in behind cover' : 'draw to the button';
  return 'hit and roll';
}

// ---------- match flow ----------
function exhibition() {
  G.stones = [];
  const spots = [
    [0, SHEET.teeX - 18, SHEET.teeY + 22], [1, SHEET.teeX + 34, SHEET.teeY - 30],
    [0, SHEET.teeX - 62, SHEET.teeY - 48], [1, SHEET.teeX + 8, SHEET.teeY + 66],
    [0, SHEET.teeX - 168, SHEET.teeY + 6], [1, SHEET.teeX - 96, SHEET.teeY + 88],
  ];
  for (const [t, x, y] of spots) G.stones.push(makeStone(t, x, y));
}

function newMatch() {
  G.end = 1;
  G.endsTotal = G.mode === 'challenge' ? 1 : Number($('ends').value);
  G.scores = [0, 0];
  G.endScores = [];
  G.hammer = 1;
  G.stats = { shots: 0, takeouts: 0, drawsInHouse: 0, bestDraw: Infinity };
  $('overlay').classList.remove('show');
  $('log').innerHTML = '';
  if (G.mode === 'challenge') {
    G.challenge = { shot: 0, total: 0, target: null };
    nextChallengeTarget();
    G.stones = [];
    G.phase = 'aim';
    call('🎯 <b>Draw Challenge</b> — 10 stones, land each as close to the target rings as you can.');
    log('Challenge started. Sweeping is legal, excuses are not.');
  } else {
    startEnd();
    log(`Match on: ${G.endsTotal} end${G.endsTotal > 1 ? 's' : ''}, ${G.mode === 'ai' ? `AI plays ${DIFFICULTY[$('difficulty').value].label}` : 'two players, one sheet'}.`);
  }
  syncUI();
}

function startEnd() {
  G.stones = [];
  G.thrown = [0, 0];
  G.turn = 1 - G.hammer; // hammer team throws last
  G.phase = 'aim';
  call(`End ${G.end} — <b>${teamName(G.turn)}</b> to throw first, ${teamName(G.hammer)} holds the hammer 🔨`);
  maybeAITurn();
}

function nextChallengeTarget() {
  const a = Math.random() * Math.PI * 2;
  const r = Math.random() * 62;
  G.challenge.target = {
    x: SHEET.teeX + Math.cos(a) * r,
    y: SHEET.teeY + Math.sin(a) * r,
  };
}

function deliver(team, angle, power, spin) {
  G.snapshot = G.stones.map((s) => ({ ...s, trail: [] }));
  const stone = makeStone(team, SHEET.hackX, SHEET.teeY);
  stone.vx = Math.cos(angle) * power;
  stone.vy = Math.sin(angle) * power;
  stone.spin = spin;
  stone.moving = true;
  G.stones.push(stone);
  G.delivered = stone;
  G.phase = 'sliding';
  if (G.mode !== 'challenge') G.thrown[team]++;
  if (team === 0) G.stats.shots++;
  syncUI();
}

function onStoneRest() {
  const stone = G.delivered;
  G.delivered = null;
  G.sweeping = false;

  // Hog-line rule: untouched and short of the far hog line = removed.
  if (stone && !stone.removed && !stone.touched && stone.x < SHEET.hogX && G.mode !== 'challenge') {
    stone.removed = true;
    log(`🐷 <b>Hogged!</b> ${teamName(stone.team)}'s stone never crossed the hog line.`);
  }

  // Free-guard rule: during the first five stones, a centre guard of the
  // opposing team may not be removed. Violation restores the sheet.
  if (G.mode !== 'challenge' && stonesThrownTotal() <= 5 && G.snapshot) {
    const violated = G.snapshot.some((before) => {
      const now = G.stones.find((s) => s.id === before.id);
      const wasGuard = before.x > SHEET.hogX && before.x < SHEET.teeX - SHEET.houseR &&
        Math.abs(before.y - SHEET.teeY) < 66;
      return wasGuard && before.team !== stone.team && now && now.removed;
    });
    if (violated) {
      G.stones = G.snapshot;
      log('🛡️ <b>Free-guard violation!</b> Centre guards are protected for five stones — sheet restored, shooter removed.');
      chime(false);
    }
  }
  G.snapshot = null;

  if (G.mode === 'challenge') return challengeRest(stone);

  // Shot report + stats.
  if (stone && stone.team === 0) {
    if (inHouse(stone)) {
      G.stats.drawsInHouse++;
      G.stats.bestDraw = Math.min(G.stats.bestDraw, distToButton(stone));
    }
  }
  log(`End ${G.end} · stone ${stonesThrownTotal()}/16 — ${lyingText()}.`);

  if (endComplete()) return scoreEnd();
  G.turn = G.thrown[0] === G.thrown[1] ? 1 - G.hammer : (G.thrown[0] < G.thrown[1] ? 0 : 1);
  // Simpler truth: teams alternate until both have thrown eight.
  G.turn = stonesThrownTotal() % 2 === 0 ? 1 - G.hammer : G.hammer;
  G.phase = 'aim';
  call(`<b>${teamName(G.turn)}</b> to throw — ${lyingText()}.`);
  syncUI();
  maybeAITurn();
}

function scoreEnd() {
  const c = countPoints(G.stones);
  const row = [0, 0];
  if (c.team >= 0) {
    row[c.team] = c.points;
    G.scores[c.team] += c.points;
    G.hammer = 1 - c.team; // scored-against team gets hammer next end
    log(`🏠 End ${G.end}: <b>${teamName(c.team)} scores ${c.points}</b>. Match ${G.scores[0]}–${G.scores[1]}.`);
    chime(c.team === 0);
  } else {
    log(`🏠 End ${G.end}: blank end, hammer stays with ${teamName(G.hammer)}.`);
  }
  G.endScores.push(row);

  const tied = G.scores[0] === G.scores[1];
  if (G.end >= G.endsTotal && !tied) return matchOver();
  if (G.end >= G.endsTotal && tied) {
    G.endsTotal++;
    call('⚖️ Tied after the last end — <b>extra end!</b> First score wins the match.');
    log('Extra end required. No pressure.');
  }
  G.end++;
  syncUI();
  setTimeout(() => { startEnd(); syncUI(); }, 1600);
  G.phase = 'thinking';
}

function matchOver() {
  G.phase = 'over';
  const winner = G.scores[0] > G.scores[1] ? 0 : 1;
  const s = G.stats;
  $('overlay-title').textContent = winner === 0 && G.mode === 'ai'
    ? '🏆 You beat the skip!' : `🏆 ${teamName(winner)} wins ${G.scores[winner]}–${G.scores[1 - winner]}`;
  $('overlay-body').innerHTML =
    `Final score <b>${G.scores[0]}–${G.scores[1]}</b> over ${G.endScores.length} ends.<br>` +
    `Your stones in the house: ${s.drawsInHouse}` +
    (s.bestDraw < Infinity ? ` · closest draw ${Math.round(s.bestDraw)}px from the button` : '') +
    `<br>Good curling. The ice remembers.`;
  $('overlay').classList.add('show');
  chime(winner === 0);
  syncUI();
}

function challengeRest(stone) {
  const t = G.challenge.target;
  const d = stone && !stone.removed ? Math.hypot(stone.x - t.x, stone.y - t.y) : 999;
  const pts = Math.max(0, Math.round(100 - d * 0.85));
  G.challenge.total += pts;
  G.challenge.shot++;
  log(`🎯 Shot ${G.challenge.shot}/10 — ${d >= 999 ? 'off the sheet' : `${Math.round(d)}px from target`} = <b>${pts} pts</b> (total ${G.challenge.total}).`);
  chime(pts >= 60);
  if (G.challenge.shot >= 10) {
    G.phase = 'over';
    const total = G.challenge.total;
    const grade = total >= 800 ? 'S — tour skip material' : total >= 650 ? 'A — club champion'
      : total >= 500 ? 'B — solid league curler' : total >= 350 ? 'C — keep sweeping' : 'D — the pebble wins today';
    $('overlay-title').textContent = `🎯 ${total} / 1000`;
    $('overlay-body').innerHTML = `Draw Challenge grade: <b>${grade}</b>.`;
    $('overlay').classList.add('show');
  } else {
    G.stones = G.stones.filter((s) => s === stone && !s.removed).slice(-1);
    if (G.challenge.shot % 3 === 0) G.stones = [];
    nextChallengeTarget();
    G.phase = 'aim';
    call(`🎯 Shot ${G.challenge.shot + 1}/10 — total <b>${G.challenge.total}</b>. New target on the ice.`);
  }
  syncUI();
}

// ---------- AI turn ----------
function maybeAITurn() {
  if (G.mode !== 'ai' || G.turn !== 1 || G.phase !== 'aim') return;
  G.phase = 'thinking';
  call(`🤔 <b>${TEAM[1].name}</b> is reading the ice…`);
  syncUI();
  setTimeout(() => {
    const diff = DIFFICULTY[$('difficulty').value];
    const ranked = searchShot(1);
    const pick = ranked[Math.floor(Math.random() * Math.min(diff.pickTop, ranked.length))];
    const gauss = () => (Math.random() + Math.random() - 1);
    const angle = pick.angle + gauss() * diff.angleErr;
    const power = clamp(pick.power + gauss() * diff.powerErr, 170, 650);
    log(`🤖 AI calls: <b>${describeShot(pick, 1)}</b> (${weightName(pick.power)}, ${pick.spin > 0 ? 'out-turn' : 'in-turn'}).`);
    call(`🤖 AI delivers — ${describeShot(pick, 1)}. Sweepers ready…`);
    deliver(1, angle, power, pick.spin);
    // AI sweeps its own draws when they look light.
    G.aiSweep = pick.power < 340 && Math.random() < 0.75;
  }, 850);
}

// ---------- rendering ----------
const pebbles = Array.from({ length: 900 }, () => ({
  x: SHEET.iceX + Math.random() * SHEET.iceW,
  y: SHEET.iceY + Math.random() * SHEET.iceH,
  r: Math.random() * 1.6 + 0.4,
  a: Math.random() * 0.16 + 0.04,
}));

function drawStone(x, y, r, team, angle, ghost = false) {
  ctx.save();
  ctx.translate(x, y);
  if (ghost) ctx.globalAlpha = 0.45;
  ctx.beginPath();
  ctx.ellipse(2, r * 0.32, r * 0.98, r * 0.42, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(30,60,90,.28)';
  ctx.fill();
  const body = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.2, 0, 0, r);
  body.addColorStop(0, '#f4f7fa');
  body.addColorStop(0.55, '#c3cedb');
  body.addColorStop(1, '#7e8fa3');
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = body;
  ctx.fill();
  ctx.strokeStyle = 'rgba(40,60,85,.55)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  // Running band + coloured handle, rotating with the stone.
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(90,110,135,.5)';
  ctx.lineWidth = r * 0.16;
  ctx.stroke();
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.roundRect(-r * 0.62, -r * 0.2, r * 1.24, r * 0.4, r * 0.2);
  ctx.fillStyle = TEAM[team].color;
  ctx.fill();
  ctx.strokeStyle = TEAM[team].dark;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.2, 0, Math.PI * 2);
  ctx.fillStyle = '#eef3f8';
  ctx.fill();
  ctx.restore();
}

function drawSheet() {
  ctx.clearRect(0, 0, SHEET.width, SHEET.height);
  // Arena surround
  const bg = ctx.createLinearGradient(0, 0, 0, SHEET.height);
  bg.addColorStop(0, '#10233c');
  bg.addColorStop(1, '#0a1828');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, SHEET.width, SHEET.height);
  ctx.fillStyle = '#9db4cc';
  ctx.font = 'italic 15px Georgia';
  ctx.fillText('HOUSE & HAMMER CURLING CLUB — SHEET 1', 40, 34);
  ctx.textAlign = 'right';
  ctx.fillText(G.mode === 'challenge'
    ? `Draw Challenge · shot ${Math.min((G.challenge?.shot ?? 0) + 1, 10)}/10 · ${G.challenge?.total ?? 0} pts`
    : `End ${G.end} of ${G.endsTotal} · ${G.scores[0]}–${G.scores[1]}`, 1060, 34);
  ctx.textAlign = 'left';

  // Ice
  const ice = ctx.createLinearGradient(0, SHEET.iceY, 0, SHEET.iceY + SHEET.iceH);
  ice.addColorStop(0, '#eef6fd');
  ice.addColorStop(0.5, '#d9eaf8');
  ice.addColorStop(1, '#c8dff3');
  ctx.beginPath();
  ctx.roundRect(SHEET.iceX, SHEET.iceY, SHEET.iceW, SHEET.iceH, 16);
  ctx.fillStyle = ice;
  ctx.fill();
  ctx.save();
  ctx.clip();
  for (const p of pebbles) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(120,160,200,${p.a})`;
    ctx.fill();
  }
  // Centre line + tee line
  ctx.strokeStyle = 'rgba(70,110,155,.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(SHEET.iceX, SHEET.teeY);
  ctx.lineTo(SHEET.iceX + SHEET.iceW, SHEET.teeY);
  ctx.moveTo(SHEET.teeX, SHEET.iceY);
  ctx.lineTo(SHEET.teeX, SHEET.iceY + SHEET.iceH);
  ctx.stroke();
  // Hog lines + back line
  ctx.strokeStyle = 'rgba(229,72,77,.75)';
  ctx.lineWidth = 5;
  for (const x of [252, SHEET.hogX]) {
    ctx.beginPath();
    ctx.moveTo(x, SHEET.iceY);
    ctx.lineTo(x, SHEET.iceY + SHEET.iceH);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(70,110,155,.6)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(SHEET.backX, SHEET.iceY);
  ctx.lineTo(SHEET.backX, SHEET.iceY + SHEET.iceH);
  ctx.stroke();
  // House rings
  const rings = [
    [SHEET.houseR, '#2f6fb4'], [SHEET.ring8, '#f4f8fc'],
    [SHEET.ring4, '#d64550'], [SHEET.buttonR, '#f4f8fc'],
  ];
  for (const [r, fill] of rings) {
    ctx.beginPath();
    ctx.arc(SHEET.teeX, SHEET.teeY, r, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = 'rgba(40,70,110,.35)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  // Hack
  ctx.fillStyle = '#33475e';
  ctx.beginPath();
  ctx.roundRect(SHEET.hackX - 16, SHEET.teeY - 26, 10, 52, 4);
  ctx.fill();
  ctx.restore();

  // Challenge target rings
  if (G.mode === 'challenge' && G.challenge?.target && G.phase !== 'over') {
    const t = G.challenge.target;
    for (const [r, col] of [[58, 'rgba(87,199,255,.35)'], [34, 'rgba(87,199,255,.55)'], [15, 'rgba(61,220,151,.8)']]) {
      ctx.beginPath();
      ctx.arc(t.x, t.y, r, 0, Math.PI * 2);
      ctx.strokeStyle = col;
      ctx.lineWidth = 3;
      ctx.setLineDash([7, 6]);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  // Trails
  for (const s of G.stones) {
    if (s.removed || s.trail.length < 2) continue;
    ctx.beginPath();
    s.trail.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.strokeStyle = TEAM[s.team].color + '55';
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  // Aim preview: simulate the exact delivery and dot the path.
  if (G.phase === 'aim' && (G.mode !== 'ai' || G.turn === 0)) {
    const sim = cloneStones(G.stones);
    const ghost = makeStone(G.turn, SHEET.hackX, SHEET.teeY);
    ghost.vx = Math.cos(G.aimAngle) * G.power;
    ghost.vy = Math.sin(G.aimAngle) * G.power;
    ghost.spin = G.spin;
    sim.push(ghost);
    ctx.fillStyle = 'rgba(23,90,134,.75)';
    for (let i = 0; i < 900 && anyMoving(sim); i++) {
      stepStones(sim, 1 / 120);
      if (i % 14 === 0 && !ghost.removed) {
        ctx.beginPath();
        ctx.arc(ghost.x, ghost.y, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (!ghost.removed) drawStone(ghost.x, ghost.y, SHEET.stoneR, G.turn, 0, true);
    drawStone(SHEET.hackX, SHEET.teeY, SHEET.stoneR, G.turn, G.spin * 0.5);
  }

  // Stones
  for (const s of G.stones) {
    if (!s.removed) drawStone(s.x, s.y, SHEET.stoneR, s.team, s.angle);
  }

  // Sweepers beside the delivered stone
  const sweepingNow = G.phase === 'sliding' && G.delivered &&
    ((G.delivered.team === 0 && G.sweeping) || (G.delivered.team === 1 && G.aiSweep));
  if (sweepingNow && speed(G.delivered) > 40) {
    const s = G.delivered;
    const wob = Math.sin(performance.now() / 45) * 9;
    for (const side of [-1, 1]) {
      const bx = s.x + 16 + wob * side;
      const by = s.y + side * 30;
      ctx.strokeStyle = '#8a5a2b';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(bx + 26, by + side * 20);
      ctx.lineTo(bx, by);
      ctx.stroke();
      ctx.fillStyle = TEAM[s.team].color;
      ctx.beginPath();
      ctx.roundRect(bx - 13, by - 5, 26, 10, 4);
      ctx.fill();
    }
    ctx.fillStyle = '#175a86';
    ctx.font = 'bold 15px Georgia';
    ctx.fillText('SWEEP! 🧹', s.x - 34, s.y - 44);
  }

  drawHouseInset();
}

// Magnified house, top-right: where ends are actually decided.
function drawHouseInset() {
  const cx = 982;
  const cy = 150;
  const R = 76;
  const scale = R / (SHEET.houseR + 26);
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, R + 5, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(10,24,40,.88)';
  ctx.fill();
  ctx.strokeStyle = '#57c7ff';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = '#dcebf7';
  ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
  for (const [r, fill] of [[SHEET.houseR, '#2f6fb4'], [SHEET.ring8, '#f4f8fc'], [SHEET.ring4, '#d64550'], [SHEET.buttonR, '#f4f8fc']]) {
    ctx.beginPath();
    ctx.arc(cx, cy, r * scale, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
  }
  for (const s of G.stones) {
    if (s.removed) continue;
    const x = cx + (s.x - SHEET.teeX) * scale;
    const y = cy + (s.y - SHEET.teeY) * scale;
    if (Math.hypot(x - cx, y - cy) > R) continue;
    drawStone(x, y, SHEET.stoneR * scale, s.team, s.angle);
  }
  ctx.restore();
  ctx.fillStyle = '#9db4cc';
  ctx.font = 'italic 12px Georgia';
  ctx.textAlign = 'center';
  ctx.fillText('the house', cx, cy + R + 20);
  ctx.textAlign = 'left';
}

// ---------- UI ----------
function syncUI() {
  // Scoreboard
  const ends = Math.max(G.endsTotal, G.endScores.length);
  let head = '<tr><th></th>';
  for (let i = 1; i <= ends; i++) head += `<th>${i}</th>`;
  head += '<th>Total</th></tr>';
  let rows = '';
  for (let t = 0; t < 2; t++) {
    rows += `<tr><td class="team"><span class="dot ${t === 0 ? 'red' : 'yel'}"></span>${teamName(t)}${G.hammer === t && G.mode !== 'challenge' ? ' 🔨' : ''}</td>`;
    for (let i = 0; i < ends; i++) {
      rows += `<td>${G.endScores[i] ? G.endScores[i][t] : '·'}</td>`;
    }
    rows += `<td><b>${G.scores[t]}</b></td></tr>`;
  }
  $('scoreboard').innerHTML = head + rows;
  $('hammer-line').textContent = G.mode === 'challenge'
    ? `Challenge total: ${G.challenge?.total ?? 0} / 1000 after ${G.challenge?.shot ?? 0} shots.`
    : `Hammer: ${teamName(G.hammer)} throws last this end. ${lyingText()[0].toUpperCase() + lyingText().slice(1)}.`;
  const left = (t) => '●'.repeat(8 - G.thrown[t]) +
    `<span class="used">${'●'.repeat(G.thrown[t])}</span>`;
  $('stones-left').innerHTML = G.mode === 'challenge' ? '' :
    `<span style="color:${TEAM[0].color}">${left(0)}</span><br><span style="color:${TEAM[1].color}">${left(1)}</span>`;
  $('shot-line').textContent = G.mode === 'challenge' ? 'Sweeping is legal. So is the skip\u2019s call.'
    : `Stone ${Math.min(stonesThrownTotal() + 1, 16)} of 16 · ${stonesThrownTotal() < 5 ? 'free-guard rule in force' : 'guards are fair game'}.`;

  const humanTurn = G.phase === 'aim' && (G.mode !== 'ai' || G.turn === 0);
  $('deliver').disabled = !(humanTurn || G.phase === 'exhibition');
  $('deliver').textContent = G.phase === 'exhibition' ? 'Sweep the sheet & start 🥌' : 'Deliver stone 🥌';
  $('hint').disabled = !humanTurn;
  $('power-label').textContent = `${G.power} — ${weightName(G.power)}`;
  if (Number($('power').value) !== G.power) $('power').value = G.power;
  for (const [id, v] of [['spin-left', -1], ['spin-none', 0], ['spin-right', 1]]) {
    $(id).classList.toggle('on', G.spin === v);
  }
  for (const m of ['ai', '2p', 'challenge']) {
    $(`mode-${m}`).classList.toggle('on', G.mode === m);
  }
  $('sound').classList.toggle('on', G.sound);
  $('sound').textContent = G.sound ? '🔊 Sound' : '🔇 Muted';
}

// ---------- input ----------
function canvasPos(evt) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (evt.clientX - rect.left) * (SHEET.width / rect.width),
    y: (evt.clientY - rect.top) * (SHEET.height / rect.height),
  };
}
let dragging = null;
canvas.addEventListener('pointermove', (evt) => {
  if (G.phase !== 'aim') return;
  const p = canvasPos(evt);
  G.aimAngle = clamp(Math.atan2(p.y - SHEET.teeY, Math.max(p.x, SHEET.hackX + 40) - SHEET.hackX), -0.22, 0.22);
  if (dragging) {
    const d = Math.hypot(p.x - dragging.x, p.y - dragging.y);
    G.power = Math.round(clamp(200 + d * 1.15, 180, 640));
    syncUI();
  }
});
canvas.addEventListener('pointerdown', (evt) => { dragging = canvasPos(evt); });
window.addEventListener('pointerup', () => { dragging = null; });

$('power').addEventListener('input', (e) => { G.power = Number(e.target.value); syncUI(); });
$('spin-left').onclick = () => { G.spin = -1; syncUI(); };
$('spin-none').onclick = () => { G.spin = 0; syncUI(); };
$('spin-right').onclick = () => { G.spin = 1; syncUI(); };

$('deliver').onclick = () => {
  audio();
  if (G.phase === 'exhibition') {
    newMatch();
    call('Sheet is clean. <b>Your stone</b> — aim, pick a handle, deliver.');
    return;
  }
  if (G.phase !== 'aim') return;
  const team = G.mode === 'challenge' ? 0 : G.turn;
  log(`🥌 ${teamName(team)} delivers ${weightName(G.power)}, ${G.spin > 0 ? 'out-turn' : G.spin < 0 ? 'in-turn' : 'dead handle'}.`);
  deliver(team, G.aimAngle, G.power, G.spin);
};

$('hint').onclick = () => {
  if (G.phase !== 'aim') return;
  const team = G.mode === 'challenge' ? 0 : G.turn;
  const best = searchShot(team)[0];
  G.aimAngle = best.angle;
  G.power = Math.round(best.power);
  G.spin = best.spin;
  call(`🧭 Skip's call: <b>${describeShot(best, team)}</b> — ${weightName(best.power)}, ${best.spin > 0 ? 'out-turn' : 'in-turn'}. Line is set; deliver when ready.`);
  log(`🧭 Skip searched the ice and calls: ${describeShot(best, team)}.`);
  syncUI();
};

const sweepBtn = $('sweep');
sweepBtn.addEventListener('pointerdown', () => { G.sweeping = true; });
window.addEventListener('pointerup', () => { G.sweeping = false; });
window.addEventListener('keydown', (e) => {
  if (e.code === 'Space') { G.sweeping = true; e.preventDefault(); }
  if (e.key === 'q' || e.key === 'Q') { G.spin = -1; syncUI(); }
  if (e.key === 'w' || e.key === 'W') { G.spin = 0; syncUI(); }
  if (e.key === 'e' || e.key === 'E') { G.spin = 1; syncUI(); }
  if (e.key === 'Enter' && !$('deliver').disabled) $('deliver').click();
});
window.addEventListener('keyup', (e) => {
  if (e.code === 'Space') G.sweeping = false;
});

for (const m of ['ai', '2p', 'challenge']) {
  $(`mode-${m}`).onclick = () => { G.mode = m; newMatch(); };
}
$('new-match').onclick = () => newMatch();
$('ends').onchange = () => newMatch();
$('difficulty').onchange = () => log(`AI difficulty: ${DIFFICULTY[$('difficulty').value].label}.`);
$('sound').onclick = () => { G.sound = !G.sound; syncUI(); };
$('overlay-btn').onclick = () => newMatch();

// ---------- main loop ----------
let last = performance.now();
let restTimer = 0;
function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  if (G.phase === 'sliding') {
    const sweepId = G.delivered && (
      (G.delivered.team === 0 && G.sweeping) ||
      (G.delivered.team === 1 && G.aiSweep && speed(G.delivered) > 130)
    ) ? G.delivered.id : null;
    const steps = 4;
    for (let i = 0; i < steps; i++) {
      const events = stepStones(G.stones, dt / steps, sweepId);
      for (const e of events) {
        if (e.type === 'hit') {
          click(e.power);
          if (G.delivered && G.delivered.team === 0 && e.power > 60) G.stats.takeouts++;
        }
      }
    }
    if (!anyMoving(G.stones)) {
      restTimer += dt;
      if (restTimer > 0.45) {
        restTimer = 0;
        G.aiSweep = false;
        onStoneRest();
      }
    } else {
      restTimer = 0;
    }
  }
  drawSheet();
  requestAnimationFrame(frame);
}

// ---------- boot: exhibition sheet for first paint ----------
exhibition();
G.phase = 'exhibition';
call('🥌 Exhibition stones on the house — press <b>Sweep the sheet &amp; start</b>, or pick a mode above.');
log('Welcome to House & Hammer. The AI skip searches real shots on this exact ice — beat it anyway.');
log('Tip: the 🧭 Skip\u2019s call button runs the same search for your stone.');
syncUI();
requestAnimationFrame(frame);
