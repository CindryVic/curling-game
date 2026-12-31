// All drawing: arena, ice sheet, house, stones, curlers, brush trail,
// aim preview, scoreboard and panels. Canvas 2D, no image assets —
// every texture is generated once from a seeded pattern.
import { END_CHOICES, MODES, SHEET, STONE_R, TEAMS, VIEW, WEIGHT } from './config.js';
import { liveScore, stonesLeft, turnTeam } from './state.js';

const FONT = '"Segoe UI", system-ui, -apple-system, sans-serif';

// Deterministic speckle so the ice looks pebbled but never flickers.
function seeded(n) { let s = n; return () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; }; }
const pebbles = (() => {
  const rng = seeded(20261231), dots = [];
  for (let i = 0; i < 900; i++) dots.push({ x: SHEET.left + rng() * (SHEET.right - SHEET.left), y: SHEET.top + rng() * (SHEET.bottom - SHEET.top), r: 0.6 + rng() * 1.5, a: 0.04 + rng() * 0.09 });
  return dots;
})();
const crowd = (() => {
  const rng = seeded(777), dots = [];
  for (let i = 0; i < 260; i++) dots.push({ x: rng() * VIEW.width, y: rng() * 26, c: ['#3b4a6b', '#54678c', '#2c3852', '#6b7ea6'][i % 4] });
  return dots;
})();

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, align = 'left', weight = 700) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

export function layoutButtons(state) {
  const buttons = [];
  if (state.screen === 'title') {
    MODES.forEach((m, i) => buttons.push({ id: `mode:${m.id}`, x: 390, y: 300 + i * 62, w: 500, h: 50, label: m.label, active: state.mode === m.id }));
    END_CHOICES.forEach((n, i) => buttons.push({ id: `ends:${n}`, x: 470 + i * 120, y: 500, w: 100, h: 46, label: `${n} end${n > 1 ? 's' : ''}`, active: state.endsTotal === n }));
    buttons.push({ id: 'start', x: 490, y: 570, w: 300, h: 56, label: '▶  Slide into the hack', active: true });
  } else if (state.screen === 'matchOver') {
    buttons.push({ id: 'again', x: 490, y: 470, w: 300, h: 56, label: '▶  Play again', active: true });
  } else if (state.phase === 'endSummary') {
    buttons.push({ id: 'next-end', x: 990, y: 636, w: 220, h: 52, label: state.end >= state.endsTotal && state.totals[0] !== state.totals[1] ? 'Final result →' : 'Next end →', active: true });
  } else if (state.phase === 'aim') {
    buttons.push({ id: 'preset:guard', x: 700, y: 640, w: 110, h: 44, label: 'Guard', active: Math.abs(state.weight - WEIGHT.guard) < 2 });
    buttons.push({ id: 'preset:draw', x: 820, y: 640, w: 110, h: 44, label: 'Draw', active: Math.abs(state.weight - WEIGHT.draw) < 2 });
    buttons.push({ id: 'preset:takeout', x: 940, y: 640, w: 130, h: 44, label: 'Take-out', active: Math.abs(state.weight - WEIGHT.takeout) < 2 });
    buttons.push({ id: 'curl', x: 1080, y: 640, w: 130, h: 44, label: state.curl > 0 ? 'Turn ↷ out' : 'Turn ↶ in', active: false });
  }
  return buttons;
}

function drawButton(ctx, b) {
  roundRect(ctx, b.x, b.y, b.w, b.h, 12);
  ctx.fillStyle = b.active ? '#f2b33d' : 'rgba(24,38,63,0.92)';
  ctx.fill();
  ctx.strokeStyle = b.active ? '#ffe1a1' : '#5b719c'; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, 19, b.active ? '#23160a' : '#e8f0ff', 'center', 800);
}

function drawArena(ctx) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  g.addColorStop(0, '#0d1526'); g.addColorStop(0.55, '#16233d'); g.addColorStop(1, '#0a101f');
  ctx.fillStyle = g; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  for (const d of crowd) { ctx.fillStyle = d.c; ctx.beginPath(); ctx.arc(d.x, d.y, 3.2, 0, 7); ctx.fill(); }
}

function drawSheet(ctx) {
  const { left, right, top, bottom, centreY } = SHEET;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = 26; ctx.shadowOffsetY = 8;
  roundRect(ctx, left - 14, top - 14, right - left + 28, bottom - top + 28, 22);
  ctx.fillStyle = '#274b73'; ctx.fill();
  ctx.restore();
  const ice = ctx.createLinearGradient(0, top, 0, bottom);
  ice.addColorStop(0, '#eef6fd'); ice.addColorStop(0.5, '#dcecf9'); ice.addColorStop(1, '#c9dff2');
  roundRect(ctx, left, top, right - left, bottom - top, 14);
  ctx.fillStyle = ice; ctx.fill();
  ctx.save();
  roundRect(ctx, left, top, right - left, bottom - top, 14); ctx.clip();
  for (const p of pebbles) {
    ctx.fillStyle = `rgba(90,130,175,${p.a})`;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
  }
  // Centre line and tee line.
  ctx.strokeStyle = 'rgba(70,110,160,0.55)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(left, centreY); ctx.lineTo(right, centreY); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(SHEET.teeX, top); ctx.lineTo(SHEET.teeX, bottom); ctx.stroke();
  // House rings: 12ft, 8ft, 4ft and the button.
  const rings = [[SHEET.houseOuter, '#2f6fb4'], [86, '#f4f9ff'], [54, '#d84a41'], [22, '#f4f9ff']];
  for (const [r, c] of rings) {
    ctx.beginPath(); ctx.arc(SHEET.teeX, SHEET.teeY, r, 0, 7);
    ctx.fillStyle = c; ctx.fill();
    ctx.strokeStyle = 'rgba(40,70,110,0.35)'; ctx.lineWidth = 2; ctx.stroke();
  }
  ctx.beginPath(); ctx.arc(SHEET.teeX, SHEET.teeY, 5, 0, 7); ctx.fillStyle = '#22344f'; ctx.fill();
  // Hog lines and back line.
  ctx.fillStyle = 'rgba(216,74,65,0.85)';
  ctx.fillRect(SHEET.hogNearX - 3, top, 6, bottom - top);
  ctx.fillRect(SHEET.hogFarX - 3, top, 6, bottom - top);
  ctx.fillRect(SHEET.backX - 2, top, 4, bottom - top);
  text(ctx, 'HOG', SHEET.hogFarX, top + 16, 13, '#b23a32', 'center', 800);
  text(ctx, 'TEE', SHEET.teeX, top + 16, 13, '#33587f', 'center', 800);
  text(ctx, 'BACK', SHEET.backX, top + 16, 12, '#b23a32', 'center', 800);
  // The hack.
  ctx.fillStyle = '#22344f';
  roundRect(ctx, SHEET.hackX - 26, centreY - 34, 14, 26, 4); ctx.fill();
  roundRect(ctx, SHEET.hackX - 26, centreY + 8, 14, 26, 4); ctx.fill();
  ctx.restore();
}

function drawStone(ctx, s, highlighted) {
  if (s.out) return;
  ctx.save();
  ctx.beginPath(); ctx.ellipse(s.x + 3, s.y + 6, STONE_R, STONE_R * 0.82, 0, 0, 7);
  ctx.fillStyle = 'rgba(35,60,95,0.30)'; ctx.fill();
  const g = ctx.createRadialGradient(s.x - 6, s.y - 7, 3, s.x, s.y, STONE_R + 2);
  g.addColorStop(0, '#fdfefe'); g.addColorStop(0.55, '#cfd9e4'); g.addColorStop(1, '#8fa3b8');
  ctx.beginPath(); ctx.arc(s.x, s.y, STONE_R, 0, 7); ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = '#5d728c'; ctx.lineWidth = 2; ctx.stroke();
  ctx.beginPath(); ctx.arc(s.x, s.y, STONE_R - 5, 0, 7);
  ctx.strokeStyle = 'rgba(93,114,140,0.5)'; ctx.lineWidth = 1.5; ctx.stroke();
  // Coloured handle, rotated by the stone's turn.
  const team = TEAMS[s.team];
  ctx.translate(s.x, s.y); ctx.rotate(s.angle);
  roundRect(ctx, -11, -4.5, 22, 9, 4.5);
  ctx.fillStyle = team.color; ctx.fill();
  ctx.strokeStyle = team.dark; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, 3.4, 0, 7); ctx.fillStyle = team.light; ctx.fill();
  ctx.restore();
  if (highlighted) {
    ctx.beginPath(); ctx.arc(s.x, s.y, STONE_R + 6, 0, 7);
    ctx.strokeStyle = '#f2b33d'; ctx.lineWidth = 3.5; ctx.stroke();
  }
}

// A simple curler: head, jacket in team colours, legs. `pose` bends the
// figure for delivery or sweeping.
function drawCurler(ctx, x, y, team, pose, flip = 1) {
  ctx.save(); ctx.translate(x, y); ctx.scale(flip, 1);
  ctx.strokeStyle = '#1c2739'; ctx.lineWidth = 6; ctx.lineCap = 'round';
  const lean = pose === 'deliver' ? 16 : pose === 'sweep' ? 10 : 2;
  ctx.beginPath(); ctx.moveTo(0, 6); ctx.lineTo(-9, 30); ctx.moveTo(0, 6); ctx.lineTo(11, 30); ctx.stroke();
  ctx.strokeStyle = team.color; ctx.lineWidth = 11;
  ctx.beginPath(); ctx.moveTo(0, 8); ctx.lineTo(lean, -16); ctx.stroke();
  ctx.beginPath(); ctx.arc(lean + 3, -26, 8.5, 0, 7); ctx.fillStyle = '#f0c8a0'; ctx.fill();
  ctx.beginPath(); ctx.arc(lean + 3, -29, 8.5, Math.PI, 7); ctx.fillStyle = team.dark; ctx.fill();
  ctx.restore();
}

function drawBrush(ctx, x, y, angle, team) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(angle);
  ctx.strokeStyle = '#7a5230'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-34, -16); ctx.lineTo(0, 0); ctx.stroke();
  roundRect(ctx, -4, -15, 10, 30, 3);
  ctx.fillStyle = team.color; ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 1.4;
  for (let i = -12; i <= 12; i += 4) { ctx.beginPath(); ctx.moveTo(6, i); ctx.lineTo(12, i + 2); ctx.stroke(); }
  ctx.restore();
}

function drawScoreboard(ctx, state) {
  roundRect(ctx, 28, 34, 1224, 96, 16);
  ctx.fillStyle = 'rgba(13,24,44,0.94)'; ctx.fill();
  ctx.strokeStyle = '#3d5a86'; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, 'HOUSE & HAMMER', 52, 66, 27, '#f4f8ff', 'left', 900);
  text(ctx, 'curling tactics', 54, 96, 15, '#9db8dc', 'left', 600);
  // End / hammer / live count.
  const live = liveScore(state);
  text(ctx, `END ${state.end} of ${state.endsTotal}${state.extraEnd ? ' · EXTRA' : ''}`, 412, 58, 19, '#f2b33d', 'center', 900);
  text(ctx, `🔨 Hammer: ${TEAMS[state.hammer].name}`, 412, 88, 17, '#e8f0ff', 'center', 700);
  text(ctx, live.team === -1 ? 'House empty' : `Lying: ${TEAMS[live.team].name} ${live.points}`,
    412, 114, 15, live.team === -1 ? '#9db8dc' : TEAMS[live.team].light, 'center', 700);
  // Per-end grid.
  const gx = 545, gw = 44;
  for (let e = 0; e < Math.max(state.endsTotal, state.scores[0].length); e++) {
    text(ctx, String(e + 1), gx + e * gw + gw / 2, 52, 14, '#9db8dc', 'center', 700);
    for (let t = 0; t < 2; t++) {
      const v = state.scores[t][e];
      roundRect(ctx, gx + e * gw + 3, 64 + t * 32, gw - 6, 28, 6);
      ctx.fillStyle = v ? TEAMS[t].color : 'rgba(255,255,255,0.07)'; ctx.fill();
      if (v !== undefined) text(ctx, String(v), gx + e * gw + gw / 2, 79 + t * 32, 17, '#fff', 'center', 800);
    }
  }
  // Team totals with stone pips.
  TEAMS.forEach((team, t) => {
    const x = 1010 + t * 118;
    text(ctx, team.name.toUpperCase(), x + 48, 52, 15, team.light, 'center', 900);
    text(ctx, String(state.totals[t]), x + 48, 88, 40, '#ffffff', 'center', 900);
    for (let i = 0; i < 8; i++) {
      ctx.beginPath(); ctx.arc(x + 8 + i * 12, 118, 4.6, 0, 7);
      ctx.fillStyle = i < stonesLeft(state, t) ? team.color : 'rgba(255,255,255,0.14)';
      ctx.fill();
    }
    if (state.screen === 'play' && turnTeam(state) === t && state.phase !== 'endSummary') {
      ctx.beginPath(); ctx.arc(x + 48, 126, 4, 0, 7); ctx.fillStyle = '#f2b33d'; ctx.fill();
    }
  });
}

function drawAim(ctx, state, preview) {
  if (!preview || !preview.path.length) return;
  ctx.save();
  preview.path.forEach((p, i) => {
    if (i % 2) return;
    ctx.beginPath(); ctx.arc(p.x, p.y, 4.2, 0, 7);
    ctx.fillStyle = `rgba(242,179,61,${0.95 - i / preview.path.length * 0.55})`;
    ctx.fill();
  });
  const rest = preview.shot;
  ctx.beginPath(); ctx.arc(rest.x, rest.y, STONE_R, 0, 7);
  ctx.strokeStyle = rest.out ? '#e2483d' : '#f2b33d'; ctx.lineWidth = 3;
  ctx.setLineDash([6, 5]); ctx.stroke(); ctx.setLineDash([]);
  // Skip's broom target on the tee line.
  drawBrush(ctx, SHEET.teeX + 26, state.aimY, Math.PI, TEAMS[turnTeam(state)]);
  ctx.restore();
}

function drawBottom(ctx, state) {
  roundRect(ctx, 28, 622, 1224, 84, 16);
  ctx.fillStyle = 'rgba(13,24,44,0.94)'; ctx.fill();
  ctx.strokeStyle = '#3d5a86'; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, state.message || '', 52, 646, 20, '#f4f8ff', 'left', 800);
  let help = '';
  if (state.phase === 'aim') help = 'Mouse aim · wheel weight · Q/E turn · Click deliver';
  else if (state.phase === 'sliding') help = 'HOLD mouse / Space to SWEEP!';
  else if (state.phase === 'endSummary') help = 'Gold rings are the counting stones.';
  text(ctx, help, 52, 680, 16, '#9db8dc', 'left', 600);
  if (state.phase === 'aim' || state.phase === 'sliding') {
    // Weight meter.
    const x = 470, w = 200;
    text(ctx, 'WEIGHT', x, 640, 13, '#9db8dc', 'left', 800);
    roundRect(ctx, x, 652, w, 16, 8); ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fill();
    const grad = ctx.createLinearGradient(x, 0, x + w, 0);
    grad.addColorStop(0, '#57b6e8'); grad.addColorStop(0.55, '#f2b33d'); grad.addColorStop(1, '#e2483d');
    roundRect(ctx, x, 652, w * state.weight / 100, 16, 8); ctx.fillStyle = grad; ctx.fill();
    text(ctx, String(Math.round(state.weight)), x + w + 12, 661, 17, '#fff', 'left', 800);
    text(ctx, state.curl > 0 ? '↷ out-turn' : '↶ in-turn', x, 690, 15, '#f2b33d', 'left', 700);
  }
  for (const b of layoutButtons(state)) {
    if (b.y >= 622) drawButton(ctx, b);
  }
}

function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(6,12,24,0.72)'; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  roundRect(ctx, 330, 92, 620, 560, 24);
  ctx.fillStyle = 'rgba(13,24,44,0.97)'; ctx.fill();
  ctx.strokeStyle = '#f2b33d'; ctx.lineWidth = 3; ctx.stroke();
  text(ctx, 'HOUSE & HAMMER', 640, 152, 46, '#f4f8ff', 'center', 900);
  text(ctx, 'Draw it, guard it, take it out — eight stones, one hammer.', 640, 196, 18, '#9db8dc', 'center', 600);
  text(ctx, 'Aim with the mouse, set weight with the wheel, pick a turn with Q/E,', 640, 232, 16, '#d7e5f7', 'center', 600);
  text(ctx, 'deliver with a click — then sweep like you mean it.', 640, 256, 16, '#d7e5f7', 'center', 600);
  for (const b of layoutButtons(state)) drawButton(ctx, b);
}

function drawMatchOver(ctx, state) {
  ctx.fillStyle = 'rgba(6,12,24,0.66)'; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  roundRect(ctx, 360, 210, 560, 330, 24);
  ctx.fillStyle = 'rgba(13,24,44,0.97)'; ctx.fill();
  ctx.strokeStyle = '#f2b33d'; ctx.lineWidth = 3; ctx.stroke();
  const w = TEAMS[state.winner];
  text(ctx, '🏆', 640, 272, 44, '#f2b33d', 'center', 900);
  text(ctx, `${w.name} wins ${state.totals[state.winner]}–${state.totals[1 - state.winner]}`, 640, 336, 38, '#f4f8ff', 'center', 900);
  text(ctx, state.mode === '2p' ? 'Good curling, both skips.' : state.winner === 0 ? 'You out-skipped the AI. Good curling!' : 'The AI skip takes it. Run it back?', 640, 382, 18, '#9db8dc', 'center', 600);
  for (const b of layoutButtons(state)) drawButton(ctx, b);
}

export function draw(ctx, state, preview) {
  drawArena(ctx);
  drawSheet(ctx);
  // Brush trail: fading swept streaks left on the ice.
  state.brushTrail.forEach((p, i) => {
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.angle);
    const fade = 0.25 + 0.75 * (i + 1) / Math.max(1, state.brushTrail.length);
    ctx.fillStyle = `rgba(255,255,255,${p.alpha * fade})`;
    roundRect(ctx, -5, -17, 10, 34, 5); ctx.fill();
    ctx.restore();
  });
  if (state.phase === 'aim' && state.screen === 'play') drawAim(ctx, state, preview);
  const counting = state.phase === 'endSummary' && state.endResult
    ? new Set(state.stones.filter((s) => !s.out && s.team === state.endResult.team)
      .sort((a, b) => Math.hypot(a.x - SHEET.teeX, a.y - SHEET.teeY) - Math.hypot(b.x - SHEET.teeX, b.y - SHEET.teeY))
      .slice(0, state.endResult.points))
    : new Set();
  for (const s of state.stones) drawStone(ctx, s, counting.has(s));
  // People: deliverer at the hack, sweepers with the moving stone,
  // skip calling the line at the house.
  const turn = turnTeam(state);
  if (state.screen === 'play') {
    if (state.phase === 'aim') {
      drawStone(ctx, { team: turn, x: SHEET.hackX, y: SHEET.centreY, angle: state.curl * 0.5, out: false }, false);
      drawCurler(ctx, SHEET.hackX - 44, SHEET.centreY + 6, TEAMS[turn], 'deliver');
    }
    if (state.phase === 'sliding' && state.shotStone && !state.shotStone.out) {
      const s = state.shotStone;
      const ang = Math.atan2(s.vy, s.vx);
      const bx = s.x + Math.cos(ang) * 34, by = s.y + Math.sin(ang) * 34;
      if (state.sweeping) drawBrush(ctx, bx, by, ang, TEAMS[s.team]);
      drawCurler(ctx, s.x - 6, s.y - 52, TEAMS[s.team], 'sweep');
      drawCurler(ctx, s.x - 6, s.y + 52, TEAMS[s.team], 'sweep');
    }
    drawCurler(ctx, SHEET.teeX + 128, SHEET.teeY - 148, TEAMS[turn], 'stand', -1);
  }
  drawScoreboard(ctx, state);
  if (state.screen === 'title') drawTitle(ctx, state);
  else if (state.screen === 'matchOver') drawMatchOver(ctx, state);
  else drawBottom(ctx, state);
}
