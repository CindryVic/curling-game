// Button & Broom match flow: ends, alternating stones, hammer, the AI skip,
// draw challenge, sweeping, and wiring every control to the sheet.
import { SHEET, TEAMS, WEIGHTS, MATCH } from './config.js';
import { makeStone, cloneStones, stepStones, anyMoving, simulateShot, speedOf } from './physics.js';
import { countHouse, hogFault, freeGuardViolation, endSummary, drawPoints, inFreeGuardZone } from './rules.js';
import { chooseShot, executeShot, DIFFICULTY } from './ai.js';
import { drawSheet, drawInset, pxToSheetX } from './render.js';
import { keyAction, clampAim, clampWeight } from './input.js';
import * as sound from './audio.js';
import { applyShotScene } from './shots.js';

const $ = (id) => document.getElementById(id);
const sheetCtx = $('sheet').getContext('2d');
const insetCtx = $('inset').getContext('2d');

export const state = {
  mode: 'ai', difficulty: 'provincial',
  end: 1, endsTotal: MATCH.ends, hammer: 0, turnTeam: 1,
  stones: [], thrown: [0, 0], scores: [[], []],
  phase: 'aim', aimX: -0.7, weight: 3.95, turn: 1, call: 'draw',
  ghostPath: [], showGhost: true, trail: [], deliveredId: -1,
  sweeping: false, sweepHeld: false, fast: false, time: 0,
  banner: '', drawScore: 0, drawThrown: 0, shotScene: null,
};
let preShot = null;
let crossedHog = false;
let touchedStone = false;
let overlayAction = null;
let ghostKey = '';

const isHumanTurn = () => state.mode !== 'ai' || state.turnTeam === 0;
const throwNumber = () => state.thrown[0] + state.thrown[1] + 1;
const teamName = (t) => TEAMS[t].name;

function log(text) {
  const el = $('log');
  const lines = [...el.textContent.split('\n').filter(Boolean), text].slice(-5);
  el.textContent = lines.join('\n');
}
function setCall(title, text) {
  $('call-title').textContent = title;
  $('call-text').textContent = text;
}

function suggestAim(targetX, speed, turn) {
  // Iterate the real physics on empty ice so the preset lands on its target
  // despite the curl — the player still owns the final aim.
  let aimX = targetX - turn * 0.7;
  for (let i = 0; i < 3; i++) {
    const sim = simulateShot([], 0, aimX, speed, turn, { dt: 1 / 45 });
    aimX += targetX - sim.delivered.x;
  }
  return clampAim(aimX);
}

function applyCall(callId) {
  state.call = callId;
  const preset = WEIGHTS.find((w) => w.id === callId);
  state.weight = preset.speed;
  let targetX = 0;
  const opp = state.stones.filter((s) => !s.out && s.team !== state.turnTeam);
  if (callId === 'hit' && opp.length) {
    targetX = [...opp].sort((a, b) => Math.abs(a.y - SHEET.teeY) - Math.abs(b.y - SHEET.teeY))[0].x;
  }
  if (callId === 'peel') {
    const guard = opp.find(inFreeGuardZone);
    if (guard) targetX = guard.x;
  }
  if (callId === 'guard') targetX = 0;
  state.aimX = suggestAim(targetX, state.weight, state.turn);
  setCall(`The call: ${preset.label}`, `${preset.label} weight — ${preset.hint}. Aim at the skip's broom; the red dots show the curl.`);
  refreshUI();
}

function updateGhost() {
  if (state.phase !== 'aim') { state.ghostPath = []; return; }
  const key = [state.aimX.toFixed(3), state.weight, state.turn, state.stones.length, state.turnTeam].join('|');
  if (key === ghostKey) return;
  ghostKey = key;
  const sim = simulateShot(state.stones, state.turnTeam, state.aimX, state.weight, state.turn, { recordPath: true });
  state.ghostPath = sim.path;
}

function deliver(aimX, speed, turn, label) {
  preShot = cloneStones(state.stones);
  crossedHog = false;
  touchedStone = false;
  const dirX = aimX, dirY = SHEET.teeY;
  const len = Math.hypot(dirX, dirY);
  const stone = makeStone(state.turnTeam, 0, 0, (dirX / len) * speed, (dirY / len) * speed, turn);
  stone.angle = turn > 0 ? -0.5 : 0.5;
  state.stones.push(stone);
  state.deliveredId = stone.id;
  state.phase = 'sliding';
  state.sweeping = false;
  state.trail = [];
  sound.startLoops();
  sound.releaseSound();
  log(`${teamName(state.turnTeam)} throws ${label || 'a stone'} (stone ${throwNumber()} of the end).`);
  refreshUI();
}

function throwHuman() {
  if (state.phase !== 'aim' || !isHumanTurn()) return;
  deliver(state.aimX, state.weight, state.turn, WEIGHTS.find((w) => w.id === state.call)?.label.toLowerCase());
}

function aiTurn() {
  state.phase = 'ai';
  state.banner = `${teamName(1)} skip is reading the ice…`;
  setCall('Honey skip', 'Searching draws, guards, freezes and take-outs through the physics…');
  refreshUI();
  setTimeout(() => {
    if (state.phase !== 'ai') return;
    const leftMine = MATCH.stonesPerEnd - state.thrown[1];
    const leftOpp = MATCH.stonesPerEnd - state.thrown[0];
    const { best, considered } = chooseShot(state.stones, 1, { throwNumber: throwNumber(), leftMine, leftOpp });
    const shot = executeShot(best, state.difficulty);
    state.aimX = shot.aimX; state.weight = shot.speed; state.turn = shot.turn;
    state.banner = '';
    const alt = considered.slice(1, 3).map((c) => c.label.toLowerCase()).join(' / ');
    setCall(`Honey calls: ${shot.label}`, `${DIFFICULTY[state.difficulty].label} weighed ${alt || 'the house'} and chose the ${shot.label.toLowerCase()}. Sweep against it if you dare — you cannot; watch the line.`);
    state.phase = 'aim';
    refreshUI();
    setTimeout(() => { if (state.mode === 'ai' && state.turnTeam === 1 && state.phase === 'aim') deliver(shot.aimX, shot.speed, shot.turn, shot.label.toLowerCase()); }, 650);
  }, 800);
}

function resolveSettled() {
  sound.stopLoops();
  const delivered = state.stones.find((s) => s.id === state.deliveredId);
  state.sweeping = false;
  if (state.mode === 'draw') {
    const pts = delivered ? drawPoints(delivered) : 0;
    state.drawScore += pts;
    state.drawThrown++;
    log(`Draw ${state.drawThrown}: ${pts} point${pts === 1 ? '' : 's'} (total ${state.drawScore}).`);
    if (pts >= 4) sound.chime(true);
    if (state.drawThrown >= MATCH.drawChallengeStones) return showDrawResult();
    state.phase = 'aim';
    applyCall('draw');
    return refreshUI();
  }
  const violation = freeGuardViolation(preShot, state.stones, state.turnTeam, throwNumber());
  if (violation) {
    state.stones = preShot; // protected guard restored, delivered stone removed
    state.banner = 'Free-guard violation — stones restored';
    log(`Free-guard rule: ${teamName(violation.team)} guard was protected. Stones restored.`);
    sound.chime(false);
  } else if (delivered && hogFault(delivered, crossedHog, touchedStone)) {
    delivered.out = true;
    state.banner = 'Hog-line fault — stone removed';
    log('Hog-line fault: the stone never crossed and touched nothing. Removed.');
    sound.chime(false);
  } else {
    state.banner = '';
  }
  state.thrown[state.turnTeam]++;
  state.deliveredId = -1;
  const endDone = state.thrown[0] >= MATCH.stonesPerEnd && state.thrown[1] >= MATCH.stonesPerEnd;
  if (endDone) return finishEnd();
  state.turnTeam = 1 - state.turnTeam;
  state.phase = 'aim';
  if (!isHumanTurn()) { refreshUI(); return aiTurn(); }
  applyCall(state.call);
  refreshUI();
}

function finishEnd() {
  const summary = endSummary(state.stones, state.hammer);
  state.scores[0].push(summary.scoringTeam === 0 ? summary.points : 0);
  state.scores[1].push(summary.scoringTeam === 1 ? summary.points : 0);
  state.phase = 'end-over';
  const totals = [0, 1].map((t) => state.scores[t].reduce((a, b) => a + b, 0));
  const lastEnd = state.end >= state.endsTotal;
  let title, text, button;
  if (summary.blank) {
    title = `End ${state.end} blanked`;
    text = `No score. ${teamName(state.hammer)} keeps the hammer — a blank end is a plan, not a failure.`;
  } else {
    title = `${teamName(summary.scoringTeam)} scores ${summary.points}`;
    text = `${summary.points} counting stone${summary.points === 1 ? '' : 's'} ringed in gold. Hammer passes to ${teamName(summary.hammerNext)}.`;
    sound.chime(summary.scoringTeam === 0 || state.mode === '2p');
  }
  if (lastEnd && totals[0] !== totals[1]) {
    const winner = totals[0] > totals[1] ? 0 : 1;
    title = `${teamName(winner)} wins ${totals[winner]}–${totals[1 - winner]}`;
    text += ' The club trophy (a very shiny broom) is theirs.';
    button = 'New match';
    overlayAction = () => startMatch(state.mode);
  } else if (lastEnd) {
    text += ' Tied — an extra end decides it.';
    button = 'Extra end';
    overlayAction = () => { state.endsTotal++; state.hammer = summary.hammerNext; startEnd(); };
  } else {
    button = `Start end ${state.end + 1}`;
    overlayAction = () => { state.hammer = summary.hammerNext; state.end++; startEnd(); };
  }
  showOverlay(title, text, button);
  refreshUI();
}

function showDrawResult() {
  state.phase = 'end-over';
  const grade = state.drawScore >= 24 ? 'Skip material.' : state.drawScore >= 16 ? 'Club regular.' : state.drawScore >= 9 ? 'Finding the weight.' : 'The ice is honest; practice.';
  showOverlay(`Draw challenge: ${state.drawScore} / 30`, `Six draws at the button. ${grade}`, 'Throw again');
  overlayAction = () => startMatch('draw');
  refreshUI();
}

function showOverlay(title, text, button) {
  $('overlay-title').textContent = title;
  $('overlay-text').textContent = text;
  $('overlay-button').textContent = button;
  $('overlay').hidden = false;
}
function hideOverlay() { $('overlay').hidden = true; }

function startEnd() {
  hideOverlay();
  state.stones = [];
  state.thrown = [0, 0];
  state.trail = [];
  state.banner = '';
  state.deliveredId = -1;
  state.turnTeam = 1 - state.hammer;
  state.phase = 'aim';
  log(`End ${state.end}: ${teamName(state.hammer)} has the hammer, ${teamName(state.turnTeam)} throws first.`);
  if (!isHumanTurn()) { refreshUI(); return aiTurn(); }
  applyCall('draw');
  refreshUI();
}

function startMatch(mode) {
  state.mode = mode;
  document.querySelectorAll('.mode').forEach((b) => b.classList.toggle('active', b.dataset.mode === mode));
  state.end = 1;
  state.endsTotal = MATCH.ends;
  state.scores = [[], []];
  state.hammer = 0;
  state.drawScore = 0;
  state.drawThrown = 0;
  if (mode === 'draw') {
    hideOverlay();
    state.stones = []; state.thrown = [0, 0]; state.turnTeam = 0; state.phase = 'aim'; state.banner = '';
    setCall('Draw challenge', 'Six stones, all yours. Closest to the button scores 5; stones stay as obstacles.');
    applyCall('draw');
    return refreshUI();
  }
  startEnd();
}

function refreshUI() {
  const totals = [0, 1].map((t) => state.scores[t].reduce((a, b) => a + b, 0));
  $('end-label').textContent = state.mode === 'draw'
    ? `DRAW ${Math.min(state.drawThrown + 1, 6)} of 6`
    : state.end > MATCH.ends ? 'EXTRA END' : `END ${state.end} of ${state.endsTotal}`;
  $('hammer-label').textContent = state.mode === 'draw'
    ? `SCORE ${state.drawScore} / 30`
    : `🔨 HAMMER: ${teamName(state.hammer)}`;
  const head = $('score-head');
  head.innerHTML = '<th></th>' + Array.from({ length: state.endsTotal }, (_, i) => `<th>${i + 1}</th>`).join('') + '<th>TOT</th>';
  $('score-body').innerHTML = [0, 1].map((t) => {
    const cells = Array.from({ length: state.endsTotal }, (_, i) =>
      `<td>${state.scores[t][i] !== undefined ? state.scores[t][i] : (i === state.end - 1 ? '·' : '')}</td>`).join('');
    return `<tr><td class="team-name"><span class="dot" style="background:${TEAMS[t].handle}"></span>${teamName(t)}${state.hammer === t && state.mode !== 'draw' ? ' 🔨' : ''}</td>${cells}<td class="total">${totals[t]}</td></tr>`;
  }).join('');
  const { team, points } = countHouse(state.stones);
  $('counting-line').textContent = state.mode === 'draw'
    ? `Draw score ${state.drawScore} — button is worth 5`
    : team === -1 ? 'House is empty — no one counting'
    : `${teamName(team)} counting ${points} — shot stone ${teamName(team)}`;
  $('stones-left').innerHTML = [0, 1].map((t) => {
    const left = MATCH.stonesPerEnd - state.thrown[t] - (state.phase === 'sliding' && state.turnTeam === t ? 1 : 0);
    const pips = '●'.repeat(Math.max(0, left)) + '○'.repeat(MATCH.stonesPerEnd - Math.max(0, left));
    return `<div>${teamName(t)} stones <span class="pips" style="color:${TEAMS[t].handle}">${pips}</span></div>`;
  }).join('');
  $('weight').value = state.weight;
  const nearest = [...WEIGHTS].sort((a, b) => Math.abs(a.speed - state.weight) - Math.abs(b.speed - state.weight))[0];
  $('weight-value').textContent = `${state.weight.toFixed(2)} — ${nearest.label} weight`;
  $('turn-left').classList.toggle('active', state.turn < 0);
  $('turn-right').classList.toggle('active', state.turn > 0);
  document.querySelectorAll('#shot-calls button').forEach((b) => b.classList.toggle('active', b.dataset.call === state.call));
  $('throw').disabled = !(state.phase === 'aim' && isHumanTurn());
  $('throw').textContent = state.phase === 'aim' && isHumanTurn()
    ? `Throw ${teamName(state.turnTeam)} stone (Space)` : 'Throw stone (Space)';
  const canSweep = state.phase === 'sliding' && isHumanTurn();
  $('sweep').disabled = !canSweep;
  $('sweep').classList.toggle('sweeping', state.sweeping && canSweep);
  $('sweep').textContent = state.sweeping && canSweep ? 'SWEEPING — line straightens!' : 'Hold to sweep';
  updateGhost();
}

function stepGame(dt) {
  state.time += dt;
  for (const t of state.trail) t.life -= dt * 0.55;
  state.trail = state.trail.filter((t) => t.life > 0);
  if (state.phase !== 'sliding') return;
  const delivered = state.stones.find((s) => s.id === state.deliveredId);
  // AI sweeps its own stone when it looks short of the hog line / house.
  let aiSweep = false;
  if (!isHumanTurn() && delivered && !delivered.out) {
    const skill = DIFFICULTY[state.difficulty].sweepSkill;
    aiSweep = delivered.y < SHEET.hogY + 2 && speedOf(delivered) < 1.35 * skill + 0.35;
  }
  state.sweeping = isHumanTurn() ? state.sweepHeld : aiSweep;
  const scaled = dt * (state.fast ? 3.4 : 1.7);
  const steps = Math.max(1, Math.round(scaled / (1 / 120)));
  for (let i = 0; i < steps; i++) {
    stepStones(state.stones, scaled / steps, state.sweeping ? state.deliveredId : -1);
    if (delivered && delivered.y - 0.22 > SHEET.hogY) crossedHog = true;
  }
  if (delivered && delivered.hit > 0.4) { touchedStone = true; sound.clack(delivered.hit); }
  for (const s of state.stones) { if (s.id !== state.deliveredId && s.hit > 0.4) touchedStone = true; s.hit = 0; }
  if (state.sweeping && delivered && !delivered.out && speedOf(delivered) > 0.2) {
    state.trail.push({ x: delivered.x, y: delivered.y + 0.55, life: 1, tilt: Math.sin(state.time * 20) * 0.35 });
    if (state.trail.length > 90) state.trail.shift();
  }
  sound.setMotionSound(delivered ? speedOf(delivered) : 0, state.sweeping);
  $('sweep').classList.toggle('sweeping', state.sweeping && isHumanTurn());
  if (!anyMoving(state.stones)) resolveSettled();
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!state.shotScene) stepGame(dt);
  drawSheet(sheetCtx, state);
  drawInset(insetCtx, state);
  requestAnimationFrame(frame);
}

// ---- controls ----
document.querySelectorAll('.mode').forEach((b) => b.addEventListener('click', () => startMatch(b.dataset.mode)));
$('difficulty').addEventListener('change', (e) => { state.difficulty = e.target.value; });
document.querySelectorAll('#shot-calls button').forEach((b) => b.addEventListener('click', () => applyCall(b.dataset.call)));
$('weight').addEventListener('input', (e) => { state.weight = clampWeight(parseFloat(e.target.value)); refreshUI(); });
$('turn-left').addEventListener('click', () => { state.turn = -1; applyCall(state.call); });
$('turn-right').addEventListener('click', () => { state.turn = 1; applyCall(state.call); });
$('throw').addEventListener('click', throwHuman);
$('overlay-button').addEventListener('click', () => { hideOverlay(); if (overlayAction) overlayAction(); });
const sweepBtn = $('sweep');
sweepBtn.addEventListener('pointerdown', () => { state.sweepHeld = true; });
window.addEventListener('pointerup', () => { state.sweepHeld = false; });

const canvas = $('sheet');
canvas.addEventListener('mousemove', (e) => {
  if (state.phase !== 'aim' || !isHumanTurn()) return;
  const rect = canvas.getBoundingClientRect();
  state.aimX = clampAim(pxToSheetX((e.clientX - rect.left) * (560 / rect.width)));
  refreshUI();
});
canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  state.weight = clampWeight(state.weight + (e.deltaY < 0 ? 0.05 : -0.05));
  refreshUI();
}, { passive: false });
canvas.addEventListener('pointerdown', () => {
  if (state.phase === 'aim') throwHuman();
  else if (state.phase === 'sliding') state.sweepHeld = true;
});

window.addEventListener('keydown', (e) => {
  const action = keyAction(e.key);
  if (!action) return;
  if (action === 'throwOrSweep') {
    e.preventDefault();
    if (e.repeat) return;
    if (state.phase === 'aim') throwHuman();
    else if (state.phase === 'sliding') state.sweepHeld = true;
  } else if (action === 'aimLeft') { state.aimX = clampAim(state.aimX - 0.06); refreshUI(); }
  else if (action === 'aimRight') { state.aimX = clampAim(state.aimX + 0.06); refreshUI(); }
  else if (action === 'weightUp') { state.weight = clampWeight(state.weight + 0.05); refreshUI(); }
  else if (action === 'weightDown') { state.weight = clampWeight(state.weight - 0.05); refreshUI(); }
  else if (action === 'turnLeft') { state.turn = -1; applyCall(state.call); }
  else if (action === 'turnRight') { state.turn = 1; applyCall(state.call); }
  else if (action === 'ghost') { state.showGhost = !state.showGhost; log(`Ghost line ${state.showGhost ? 'on' : 'off'}.`); }
  else if (action === 'fast') { state.fast = !state.fast; log(`Fast ice ${state.fast ? 'on' : 'off'}.`); }
  else if (action === 'mute') { sound.setMuted(!sound.isMuted()); log(`Sound ${sound.isMuted() ? 'off' : 'on'}.`); }
  else if (action === 'help') { $('help').hidden = !$('help').hidden; }
  else if (action === 'restart') startMatch(state.mode);
});
window.addEventListener('keyup', (e) => {
  if (keyAction(e.key) === 'throwOrSweep') state.sweepHeld = false;
});

// ---- boot, or a deterministic screenshot scene (?shot=cover|aim|sweep|end) ----
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot) {
  state.shotScene = shot;
  applyShotScene(state, shot, { setCall, showOverlay, log });
  refreshUI();
  // Re-apply scene text after refresh (refresh does not touch call card, but
  // the overlay and banner must survive exactly as staged).
  applyShotScene(state, shot, { setCall, showOverlay, log, textOnly: true });
} else {
  startMatch('ai');
}
requestAnimationFrame(frame);
