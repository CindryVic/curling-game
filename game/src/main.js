// House & Hammer — game loop and input. You skip CRIMSON with mouse and
// keyboard against the AZURE AI skip; sweeping is yours to call and work.
import { W, H, HACK, HOUSE, WEIGHTS } from './config.js';
import { stepStones, simulateShot, anyMoving, speedOf } from './physics.js';
import { createMatch, deliver, settleShot, nextEnd } from './world.js';
import { chooseAiShot } from './ai.js';
import { render, layoutButtons } from './render.js';
import { stageShot, stageMenuDemo } from './shots.js';
import * as audio from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const shotName = params.get('shot');

const ui = {
  screen: 'menu', difficulty: 'pro', endsChoice: 8,
  mouse: { x: 640, y: 360 }, mouseDown: false,
  aim: { kind: 'draw', speed: WEIGHTS.draw.speed, spin: 1, tx: HOUSE.x, ty: HOUSE.y - 34 },
  preview: null, trail: [], particles: [], help: false, paused: false,
  muted: false, time: 0, aiSweepUntil: 0, settleTimer: 0,
};
let match = shotName ? stageShot(shotName, ui) : stageMenuDemo();
if (shotName) ui.time = 10;

function aimAngle() { return Math.atan2(ui.aim.ty - HACK.y, ui.aim.tx - HACK.x); }
function refreshPreview() {
  if (ui.screen === 'game' && match.phase === 'aim' && match.turn === 0) {
    ui.preview = simulateShot(match.stones, {
      team: 0, x: HACK.x, y: HACK.y, angle: aimAngle(), speed: ui.aim.speed, spin: ui.aim.spin,
    });
  } else ui.preview = null;
}
function setWeight(kind) {
  ui.aim.kind = kind;
  ui.aim.speed = WEIGHTS[kind].speed;
  // Suggest a target line for the named shot; the mouse still owns the aim.
  if (kind === 'guard') { ui.aim.tx = 884; ui.aim.ty = HOUSE.y - ui.aim.spin * 30; }
  if (kind === 'draw') { ui.aim.tx = HOUSE.x; ui.aim.ty = HOUSE.y - ui.aim.spin * 34; }
  if (kind === 'freeze') { ui.aim.tx = HOUSE.x - 30; ui.aim.ty = HOUSE.y - ui.aim.spin * 40; }
  if (kind === 'takeout' || kind === 'peel') { ui.aim.tx = HOUSE.x; ui.aim.ty = HOUSE.y - ui.aim.spin * 16; }
  refreshPreview();
}
function throwStone() {
  if (ui.screen !== 'game' || match.phase !== 'aim' || match.turn !== 0) return;
  audio.ensureAudio(); audio.release();
  deliver(match, { angle: aimAngle(), speed: ui.aim.speed, spin: ui.aim.spin, kind: ui.aim.kind });
  ui.trail = [];
  match.message = 'Sweep it home — hold mouse or SHIFT!';
}
function startMatch() {
  match = createMatch({ ends: ui.endsChoice, difficulty: ui.difficulty });
  ui.screen = 'game';
  ui.trail = []; ui.particles = [];
  setWeight('draw');
  audio.ensureAudio(); audio.whistle();
}

function pressButton(id) {
  audio.ensureAudio();
  if (id.startsWith('diff:')) ui.difficulty = id.slice(5);
  else if (id.startsWith('ends:')) ui.endsChoice = Number(id.slice(5));
  else if (id === 'start' || id === 'again') startMatch();
  else if (id === 'nextEnd') { nextEnd(match); setWeight('draw'); }
  else if (id.startsWith('weight:')) setWeight(id.slice(7));
  else if (id === 'curl') { ui.aim.spin *= -1; ui.aim.ty = HOUSE.y - ui.aim.spin * Math.abs(ui.aim.ty - HOUSE.y || 34); refreshPreview(); }
  else if (id === 'throw') throwStone();
  else if (id === 'help') ui.help = !ui.help;
}

function canvasPos(e) {
  const r = canvas.getBoundingClientRect();
  return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height };
}
canvas.addEventListener('mousemove', (e) => {
  ui.mouse = canvasPos(e);
  if (ui.screen === 'game' && match.phase === 'aim' && match.turn === 0 && !ui.mouseDown) {
    if (ui.mouse.y < 634 && ui.mouse.x > 200) {
      ui.aim.tx = ui.mouse.x; ui.aim.ty = ui.mouse.y;
      refreshPreview();
    }
  }
});
canvas.addEventListener('mousedown', (e) => {
  audio.ensureAudio();
  ui.mouse = canvasPos(e);
  const b = layoutButtons(ui, match).find((x) =>
    ui.mouse.x >= x.x && ui.mouse.x <= x.x + x.w && ui.mouse.y >= x.y && ui.mouse.y <= x.y + x.h);
  if (b && !b.disabled) { pressButton(b.id); return; }
  ui.mouseDown = true;
});
window.addEventListener('mouseup', () => { ui.mouseDown = false; });
canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  ui.aim.speed = Math.max(210, Math.min(600, ui.aim.speed - Math.sign(e.deltaY) * 6));
  ui.aim.kind = 'custom';
  refreshPreview();
}, { passive: false });

const keys = {};
window.addEventListener('keydown', (e) => {
  keys[e.code] = true;
  audio.ensureAudio();
  if (e.code === 'Space' || e.code === 'Enter') {
    e.preventDefault();
    if (ui.screen === 'menu') startMatch();
    else if (match.phase === 'endSummary') pressButton('nextEnd');
    else if (match.phase === 'matchEnd') startMatch();
    else throwStone();
  }
  if (e.code === 'KeyH') ui.help = !ui.help;
  if (e.code === 'KeyP') ui.paused = !ui.paused;
  if (e.code === 'KeyM') { ui.muted = !ui.muted; audio.setMuted(ui.muted); }
  if (e.code === 'KeyQ') { ui.aim.spin = 1; refreshPreview(); }
  if (e.code === 'KeyE') { ui.aim.spin = -1; refreshPreview(); }
  const kinds = ['guard', 'draw', 'freeze', 'takeout', 'peel'];
  if (e.code.startsWith('Digit')) {
    const k = kinds[Number(e.code.slice(5)) - 1];
    if (k) setWeight(k);
  }
});
window.addEventListener('keyup', (e) => { keys[e.code] = false; });

function update(dt) {
  ui.time += dt;
  match.time = ui.time;
  // Decay brush trail and ice spray
  for (const p of ui.trail) p.a -= dt * 0.55;
  ui.trail = ui.trail.filter((p) => p.a > 0);
  for (const p of ui.particles) { p.a -= dt * 1.4; p.y += dt * 22; }
  ui.particles = ui.particles.filter((p) => p.a > 0);
  if (ui.screen !== 'game' || ui.paused || shotName) return;

  if (match.phase === 'aim' && match.turn === 1) {
    match.aiTimer += dt;
    if (match.aiTimer > 1.15) {
      const shot = chooseAiShot(match);
      deliver(match, shot);
      ui.trail = [];
      ui.aiSweepSkill = shot.sweepSkill || 0.6;
      audio.release();
      match.message = `Azure calls ${shot.kind.toUpperCase()}…`;
    }
  }
  if (match.phase === 'aim' && match.turn === 0) {
    if (keys.KeyW) { ui.aim.speed = Math.min(600, ui.aim.speed + 55 * dt); refreshPreview(); }
    if (keys.KeyS) { ui.aim.speed = Math.max(210, ui.aim.speed - 55 * dt); refreshPreview(); }
  }
  if (match.phase === 'sliding') {
    const ds = match.deliveredStone;
    // Sweeping: player holds mouse/shift; Azure sweeps its draws home.
    let sweeping = false;
    if (ds && ds.team === 0) sweeping = (ui.mouseDown || keys.ShiftLeft || keys.ShiftRight) && match.sweepEnergy > 0;
    else if (ds && ds.team === 1) {
      if (ds.x > 620 && ds.x < 980 && Math.random() < dt * 1.6) {
        ui.aiSweepUntil = Math.random() < (ui.aiSweepSkill || 0.6) ? ui.time + 0.7 : 0;
      }
      sweeping = ui.time < ui.aiSweepUntil;
    }
    match.sweeping = sweeping && ds && speedOf(ds) > 12;
    if (match.sweeping) {
      match.sweepEnergy = Math.max(0, match.sweepEnergy - dt * 0.16);
      ui.trail.push({ x: ds.x + 16, y: ds.y - 20 + Math.sin(ui.time * 22) * 9, a: 0.95, rot: 0.15 });
      ui.trail.push({ x: ds.x + 16, y: ds.y + 20 + Math.cos(ui.time * 24) * 9, a: 0.95, rot: -0.15 });
    }
    audio.setBrush(match.sweeping, 0.7 + Math.random() * 0.5);
    // Fixed substeps: collisions stay honest at takeout weight.
    const steps = 3;
    for (let i = 0; i < steps; i++) {
      const events = stepStones(match.stones, dt / steps, match.sweeping);
      for (const ev of events) {
        if (ev.force > 26) {
          audio.clack(ev.force);
          for (let k = 0; k < 14; k++) {
            const a = Math.random() * 6.28;
            ui.particles.push({ x: ev.b.x + Math.cos(a) * 14, y: ev.b.y + Math.sin(a) * 12,
              r: 1.5 + Math.random() * 2.4, a: 0.95 });
          }
        }
      }
    }
    if (!anyMoving(match.stones)) {
      ui.settleTimer += dt;
      if (ui.settleTimer > 0.45) {
        ui.settleTimer = 0;
        audio.setBrush(false);
        const before = match.phase;
        settleShot(match);
        if (match.banner && match.banner.includes('+')) audio.cheer(true);
        else if (match.banner === 'TAKEOUT!') audio.cheer(false);
        if (match.phase === 'aim' && match.turn === 0) setWeight(ui.aim.kind === 'custom' ? 'draw' : ui.aim.kind);
        if (before === 'sliding' && match.phase === 'matchEnd') audio.whistle();
        refreshPreview();
      }
    } else ui.settleTimer = 0;
  } else {
    audio.setBrush(false);
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  render(ctx, match, ui);
  requestAnimationFrame(frame);
}
refreshPreview();
requestAnimationFrame(frame);
