// Input and the game loop: mouse aim, wheel weight, Q/E turn, click to
// deliver, hold to sweep. The AI skip thinks briefly, then plays the
// shot its plan chose; the player may sweep their own stones only.
import { MODES, SHEET, VIEW, WEIGHT } from './config.js';
import { anyMoving, simulate, stepStones } from './physics.js';
import { advanceAfterEnd, deliverCurrent, finishShot, isAiTurn, newMatch, turnTeam } from './state.js';
import { chooseShot } from './ai.js';
import { draw, layoutButtons } from './render.js';
import { stageShot } from './shots.js';
import { isMuted, releaseSound, scoreChime, setMuted, startBrush, stoneClick, stopBrush } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');

const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
let state = shotName ? stageShot(shotName) : newMatch('ai-hard', 3);
if (!shotName) state.screen = 'title';
let preview = null;
let lastTime = performance.now();
let settleTimer = 0;

function announce(msg) { if (status) status.textContent = msg; }

function refreshPreview() {
  preview = state.phase === 'aim' && state.screen === 'play'
    ? simulate(state.stones, state.aimY, state.weight, state.curl, null, turnTeam(state))
    : null;
}
refreshPreview();

function toGameCoords(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * VIEW.width / rect.width,
    y: (event.clientY - rect.top) * VIEW.height / rect.height,
  };
}

function buttonAt(x, y) {
  return layoutButtons(state).find((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
}

function pressButton(id) {
  if (id.startsWith('mode:')) state.mode = id.slice(5);
  else if (id.startsWith('ends:')) state.endsTotal = Number(id.slice(5));
  else if (id === 'start' || id === 'again') {
    const { mode, endsTotal } = state;
    state = newMatch(mode, endsTotal);
    announce(state.message);
  } else if (id === 'next-end') {
    advanceAfterEnd(state);
    if (state.phase === 'endSummary') scoreChime();
    announce(state.message);
  } else if (id === 'preset:guard') state.weight = WEIGHT.guard;
  else if (id === 'preset:draw') state.weight = WEIGHT.draw;
  else if (id === 'preset:takeout') state.weight = WEIGHT.takeout;
  else if (id === 'curl') state.curl *= -1;
  refreshPreview();
}

function humanTurn() {
  return state.screen === 'play' && state.phase === 'aim' && !isAiTurn(state);
}

function deliver(plan) {
  deliverCurrent(state, plan);
  releaseSound();
  preview = null;
  settleTimer = 0;
  announce(state.message);
}

canvas.addEventListener('pointermove', (event) => {
  const { x, y } = toGameCoords(event);
  if (humanTurn() && y > SHEET.top - 30 && y < SHEET.bottom + 30) {
    // Aim is where the line crosses the tee line; map mouse height to it.
    state.aimY = Math.max(SHEET.top + 20, Math.min(SHEET.bottom - 20, y));
    refreshPreview();
  }
  canvas.style.cursor = buttonAt(x, y) ? 'pointer' : 'crosshair';
});

canvas.addEventListener('pointerdown', (event) => {
  const { x, y } = toGameCoords(event);
  const button = buttonAt(x, y);
  if (button) { pressButton(button.id); return; }
  if (humanTurn()) { deliver(''); return; }
  if (state.phase === 'sliding' && state.shotStone && (state.shotStone.team === 0 || state.mode === '2p')) {
    state.sweeping = true; startBrush();
  }
});

window.addEventListener('pointerup', () => { state.sweeping = false; stopBrush(); });

canvas.addEventListener('wheel', (event) => {
  if (!humanTurn()) return;
  event.preventDefault();
  state.weight = Math.max(5, Math.min(100, state.weight - Math.sign(event.deltaY) * 2));
  refreshPreview();
}, { passive: false });

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (key === 'm') { setMuted(!isMuted()); return; }
  if (state.screen === 'title' && (key === 'enter' || key === ' ')) { pressButton('start'); return; }
  if (state.phase === 'sliding' && key === ' ') {
    if (state.mode === '2p' || (state.shotStone && state.shotStone.team === 0)) {
      state.sweeping = true; startBrush();
    }
    event.preventDefault(); return;
  }
  if (!humanTurn()) {
    if (state.phase === 'endSummary' && (key === 'enter' || key === ' ')) pressButton('next-end');
    return;
  }
  if (key === 'arrowup') state.aimY -= 6;
  else if (key === 'arrowdown') state.aimY += 6;
  else if (key === 'w') state.weight = Math.min(100, state.weight + 2);
  else if (key === 's') state.weight = Math.max(5, state.weight - 2);
  else if (key === 'q') state.curl = -1;
  else if (key === 'e') state.curl = 1;
  else if (key === ' ' || key === 'enter') { deliver(''); event.preventDefault(); return; }
  else return;
  state.aimY = Math.max(SHEET.top + 20, Math.min(SHEET.bottom - 20, state.aimY));
  refreshPreview();
});

window.addEventListener('keyup', (event) => {
  if (event.key === ' ') { state.sweeping = false; stopBrush(); }
});

function aiStep(dt) {
  if (!isAiTurn(state)) return;
  state.aiTimer += dt;
  if (state.aiTimer < 0.9) {
    state.message = 'Fjord skip is reading the house…';
    return;
  }
  state.aiTimer = 0;
  const skill = (MODES.find((m) => m.id === state.mode) || {}).aiSkill || 0.8;
  const shot = chooseShot(state.stones, 1, skill);
  state.aimY = shot.aimY; state.weight = shot.weight; state.curl = shot.curl;
  deliver(shot.plan);
}

function frame(now) {
  const dt = Math.min(0.033, (now - lastTime) / 1000);
  lastTime = now;
  if (!shotName) {
    aiStep(dt);
    if (state.phase === 'sliding') {
      // The AI sweeps its own stone through the middle of the sheet,
      // the way a real front end would judge the weight.
      if (state.mode !== '2p' && state.shotStone && state.shotStone.team === 1) {
        const aiSweep = state.shotStone.x > 420 && state.shotStone.x < 880 && !state.shotStone.out;
        if (aiSweep && !state.sweeping) startBrush();
        if (!aiSweep && state.sweeping) stopBrush();
        state.sweeping = aiSweep;
      }
      const events = [];
      // Fixed substeps keep collisions stable at any frame rate.
      const sub = 3;
      for (let i = 0; i < sub; i++) stepStones(state.stones, dt / sub, state.sweeping, events);
      for (const e of events) if (e.type === 'hit') stoneClick(e.strength);
      const s = state.shotStone;
      if (state.sweeping && s && !s.out) {
        state.brushTrail.push({ x: s.x + 30, y: s.y, angle: Math.atan2(s.vy, s.vx), alpha: 0.55 });
        if (state.brushTrail.length > 90) state.brushTrail.shift();
      }
      if (!anyMoving(state.stones)) {
        settleTimer += dt;
        if (settleTimer > 0.45) {
          stopBrush();
          const outcome = finishShot(state);
          if (outcome === 'end') scoreChime();
          announce(state.message);
          refreshPreview();
        }
      } else settleTimer = 0;
    }
    for (const p of state.brushTrail) p.alpha *= 0.985;
    state.brushTrail = state.brushTrail.filter((p) => p.alpha > 0.03);
  }
  draw(ctx, state, preview);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
