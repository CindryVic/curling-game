// Rendering: top-down sheet, house, stones, sweepers with a brush trail,
// scoreboard with end / hammer / score, house-zoom inset, menus and panels.
import { W, H, SHEET, HACK, HOUSE, HOG_X, BACK_X, STONE_R, TEAMS, WEIGHTS, STONES_PER_END } from './config.js';
import { shotStone, stonesLeft } from './world.js';

const pebbles = [];
{ let seed = 1234567; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  for (let i = 0; i < 900; i++) pebbles.push({ x: SHEET.x + rnd() * SHEET.w, y: SHEET.y + rnd() * SHEET.h, r: 0.8 + rnd() * 1.6, a: 0.05 + rnd() * 0.12 }); }

export function layoutButtons(ui, m) {
  const b = [];
  if (ui.screen === 'menu') {
    ['club', 'pro', 'world'].forEach((d, i) =>
      b.push({ id: 'diff:' + d, x: 440 + i * 140, y: 392, w: 128, h: 44, label: d.toUpperCase(), active: ui.difficulty === d }));
    [4, 8, 10].forEach((n, i) =>
      b.push({ id: 'ends:' + n, x: 470 + i * 120, y: 462, w: 104, h: 44, label: n + ' ENDS', active: ui.endsChoice === n }));
    b.push({ id: 'start', x: 490, y: 532, w: 300, h: 58, label: '▶  START MATCH', primary: true });
  } else if (m.phase === 'endSummary') {
    b.push({ id: 'nextEnd', x: 490, y: 540, w: 300, h: 56, label: 'NEXT END  ▶', primary: true });
  } else if (m.phase === 'matchEnd') {
    b.push({ id: 'again', x: 490, y: 556, w: 300, h: 56, label: 'PLAY AGAIN', primary: true });
  } else {
    Object.keys(WEIGHTS).forEach((k, i) =>
      b.push({ id: 'weight:' + k, x: 56 + i * 132, y: 646, w: 122, h: 46, label: WEIGHTS[k].label, active: ui.aim.kind === k }));
    b.push({ id: 'curl', x: 724, y: 646, w: 150, h: 46, label: ui.aim.spin > 0 ? 'CURL ⟳ IN' : 'CURL ⟲ OUT' });
    b.push({ id: 'throw', x: 892, y: 640, w: 200, h: 58, label: 'THROW  ⏎', primary: true, disabled: !(m.phase === 'aim' && m.turn === 0) });
    b.push({ id: 'help', x: 1112, y: 646, w: 112, h: 46, label: 'HELP  H' });
  }
  return b;
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function text(ctx, s, x, y, size, color, align = 'center', weight = 800) {
  ctx.fillStyle = color; ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.fillText(s, x, y);
}

function drawSheet(ctx) {
  // Arena boards and crowd band
  ctx.fillStyle = '#101c2e'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#16273f'; ctx.fillRect(0, 92, W, 26);
  text(ctx, 'FROSTLINE ARENA   •   HOUSE & HAMMER CHAMPIONSHIP   •   FROSTLINE ARENA', W / 2, 105, 15, '#7fa6cc');
  // Ice
  const g = ctx.createLinearGradient(SHEET.x, SHEET.y, SHEET.x, SHEET.y + SHEET.h);
  g.addColorStop(0, '#dceefb'); g.addColorStop(0.5, '#eef7ff'); g.addColorStop(1, '#d4e8f8');
  ctx.fillStyle = g; rr(ctx, SHEET.x, SHEET.y, SHEET.w, SHEET.h, 18); ctx.fill();
  ctx.save(); rr(ctx, SHEET.x, SHEET.y, SHEET.w, SHEET.h, 18); ctx.clip();
  for (const p of pebbles) { ctx.fillStyle = `rgba(90,140,190,${p.a})`; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill(); }
  // Centre line and sidelines
  ctx.strokeStyle = 'rgba(23,105,201,0.55)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(SHEET.x, HOUSE.y); ctx.lineTo(SHEET.x + SHEET.w, HOUSE.y); ctx.stroke();
  ctx.strokeStyle = 'rgba(23,105,201,0.35)';
  ctx.beginPath(); ctx.moveTo(SHEET.x, SHEET.y + 26); ctx.lineTo(SHEET.x + SHEET.w, SHEET.y + 26);
  ctx.moveTo(SHEET.x, SHEET.y + SHEET.h - 26); ctx.lineTo(SHEET.x + SHEET.w, SHEET.y + SHEET.h - 26); ctx.stroke();
  // House rings: 12ft blue, 8ft white, 4ft red, button white
  const ring = (r, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(HOUSE.x, HOUSE.y, r, 0, 7); ctx.fill(); };
  ring(HOUSE.r12, '#2b6cb0'); ring(HOUSE.r8, '#f4f9ff'); ring(HOUSE.r4, '#d7263d'); ring(HOUSE.button, '#f4f9ff');
  ctx.strokeStyle = 'rgba(16,40,70,0.5)'; ctx.lineWidth = 2;
  for (const r of [HOUSE.r12, HOUSE.r8, HOUSE.r4]) { ctx.beginPath(); ctx.arc(HOUSE.x, HOUSE.y, r, 0, 7); ctx.stroke(); }
  // Tee, hog and back lines
  ctx.strokeStyle = 'rgba(16,40,70,0.65)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(HOUSE.x, SHEET.y + 8); ctx.lineTo(HOUSE.x, SHEET.y + SHEET.h - 8); ctx.stroke();
  ctx.strokeStyle = '#d7263d'; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(HOG_X, SHEET.y + 6); ctx.lineTo(HOG_X, SHEET.y + SHEET.h - 6); ctx.stroke();
  ctx.strokeStyle = 'rgba(16,40,70,0.65)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(BACK_X, SHEET.y + 8); ctx.lineTo(BACK_X, SHEET.y + SHEET.h - 8); ctx.stroke();
  text(ctx, 'HOG LINE', HOG_X - 8, SHEET.y + 34, 14, '#b01e33', 'right');
  text(ctx, 'TEE LINE', HOUSE.x + 8, SHEET.y + 34, 14, '#33506e', 'left');
  text(ctx, 'BACK LINE', BACK_X - 6, HOUSE.y - 150, 13, '#33506e', 'right');
  // Free guard zone tint
  ctx.fillStyle = 'rgba(255,190,60,0.10)';
  ctx.fillRect(HOG_X, SHEET.y + 26, HOUSE.x - HOUSE.r12 - HOG_X, SHEET.h - 52);
  text(ctx, 'FREE GUARD ZONE', (HOG_X + HOUSE.x - HOUSE.r12) / 2, SHEET.y + SHEET.h - 40, 13, 'rgba(146,96,10,0.85)');
  // Hack
  ctx.fillStyle = '#26374d'; rr(ctx, HACK.x - 26, HACK.y - 22, 12, 44, 4); ctx.fill();
  text(ctx, 'HACK', HACK.x - 20, HACK.y + 44, 13, '#33506e');
  ctx.restore();
  ctx.strokeStyle = '#8fb8dd'; ctx.lineWidth = 3; rr(ctx, SHEET.x, SHEET.y, SHEET.w, SHEET.h, 18); ctx.stroke();
}

export function drawStone(ctx, s, scale = 1, cx = s.x, cy = s.y) {
  const r = STONE_R * scale, t = TEAMS[s.team];
  ctx.fillStyle = 'rgba(20,50,90,0.28)';
  ctx.beginPath(); ctx.ellipse(cx + 3 * scale, cy + 5 * scale, r, r * 0.82, 0, 0, 7); ctx.fill();
  const g = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.2, cx, cy, r);
  g.addColorStop(0, '#f2f4f6'); g.addColorStop(0.65, '#c9d1d9'); g.addColorStop(1, '#8d99a6');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fill();
  ctx.strokeStyle = '#5d6b7a'; ctx.lineWidth = 1.6 * scale; ctx.stroke();
  ctx.strokeStyle = 'rgba(93,107,122,0.65)'; ctx.lineWidth = 1.2 * scale;
  ctx.beginPath(); ctx.arc(cx, cy, r * 0.78, 0, 7); ctx.stroke();
  // Coloured handle, rotated by the stone's turn
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(s.angle || 0);
  ctx.fillStyle = t.handle;
  rr(ctx, -r * 0.72, -r * 0.24, r * 1.44, r * 0.48, r * 0.24); ctx.fill();
  ctx.fillStyle = t.dark;
  rr(ctx, -r * 0.16, -r * 0.34, r * 0.32, r * 0.68, r * 0.14); ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(cx, cy, r * 0.13, 0, 7); ctx.fill();
}

function drawSweeper(ctx, x, y, team, phase, flip) {
  const t = TEAMS[team];
  ctx.save(); ctx.translate(x, y); ctx.scale(1, flip);
  // legs mid-stride, body leaning into the brush
  ctx.strokeStyle = '#22344c'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  const stride = Math.sin(phase) * 7;
  ctx.beginPath(); ctx.moveTo(0, 4); ctx.lineTo(-6 + stride, 17); ctx.moveTo(0, 4); ctx.lineTo(7 - stride, 17); ctx.stroke();
  ctx.strokeStyle = t.handle; ctx.lineWidth = 8;
  ctx.beginPath(); ctx.moveTo(-2, 5); ctx.lineTo(9, -9); ctx.stroke();
  ctx.fillStyle = '#f0c8a0'; ctx.beginPath(); ctx.arc(12, -13, 6, 0, 7); ctx.fill();
  ctx.fillStyle = t.dark; ctx.beginPath(); ctx.arc(12, -15, 6, Math.PI, 7); ctx.fill();
  // broom scrubbing ahead of the stone
  const scrub = Math.sin(phase * 2.6) * 9;
  ctx.strokeStyle = '#7a5a34'; ctx.lineWidth = 3.5;
  ctx.beginPath(); ctx.moveTo(10, -6); ctx.lineTo(30, 12 + scrub * 0.4); ctx.stroke();
  ctx.fillStyle = '#ffb703';
  rr(ctx, 26, 9 + scrub * 0.4, 15, 7, 3); ctx.fill();
  ctx.restore();
}

function drawScoreboard(ctx, m, ui) {
  ctx.fillStyle = '#0c1626'; ctx.fillRect(0, 0, W, 92);
  ctx.fillStyle = '#ffb703'; ctx.fillRect(0, 90, W, 3);
  text(ctx, 'HOUSE & HAMMER', 24, 30, 24, '#ffffff', 'left');
  text(ctx, 'CURLING', 24, 60, 15, '#7fa6cc', 'left');
  // End + hammer
  rr(ctx, 330, 12, 210, 68, 10); ctx.fillStyle = '#16273f'; ctx.fill();
  text(ctx, `END ${Math.min(m.end, m.endsTotal)} / ${m.endsTotal}`, 435, 34, 25, '#ffffff');
  text(ctx, `🔨 HAMMER: ${TEAMS[m.hammer].name}`, 435, 63, 16, '#ffb703');
  // Scores
  for (let team = 0; team < 2; team++) {
    const x = 570 + team * 250, t = TEAMS[team];
    rr(ctx, x, 12, 236, 68, 10); ctx.fillStyle = '#16273f'; ctx.fill();
    ctx.fillStyle = t.handle; ctx.beginPath(); ctx.arc(x + 28, 46, 15, 0, 7); ctx.fill();
    text(ctx, t.name, x + 52, 32, 19, '#ffffff', 'left');
    text(ctx, String(m.score[team]), x + 196, 46, 44, '#ffffff');
    // stones remaining pips
    for (let i = 0; i < STONES_PER_END; i++) {
      ctx.fillStyle = i < stonesLeft(m, team) ? t.light : 'rgba(255,255,255,0.18)';
      ctx.beginPath(); ctx.arc(x + 56 + i * 15, 62, 5, 0, 7); ctx.fill();
    }
    if (ui.screen === 'game' && m.phase !== 'matchEnd' && m.turn === team && m.phase === 'aim') {
      text(ctx, '● TO THROW', x + 52, 62, 0, '#000', 'left'); // pips already show it
      ctx.strokeStyle = '#ffb703'; ctx.lineWidth = 3; rr(ctx, x, 12, 236, 68, 10); ctx.stroke();
    }
  }
  const shot = shotStone(m);
  if (shot && ui.screen === 'game') {
    text(ctx, `SHOT: ${TEAMS[shot.team].name} ×${shot.points}`, 1084, 34, 16, TEAMS[shot.team].light, 'left');
  }
  text(ctx, ui.muted ? 'MUTED (M)' : 'SOUND (M)', 1084, 64, 14, '#7fa6cc', 'left');
}

function drawHouseZoom(ctx, m) {
  const cx = 188, cy = 238, R = 82, scale = R / (HOUSE.r12 + 26);
  ctx.fillStyle = 'rgba(12,22,38,0.88)';
  ctx.beginPath(); ctx.arc(cx, cy, R + 12, 0, 7); ctx.fill();
  ctx.strokeStyle = '#ffb703'; ctx.lineWidth = 3; ctx.stroke();
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.clip();
  ctx.fillStyle = '#eef7ff'; ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
  const ring = (r, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(cx, cy, r * scale, 0, 7); ctx.fill(); };
  ring(HOUSE.r12, '#2b6cb0'); ring(HOUSE.r8, '#f4f9ff'); ring(HOUSE.r4, '#d7263d'); ring(HOUSE.button, '#f4f9ff');
  ctx.strokeStyle = 'rgba(23,105,201,0.6)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(cx - R, cy); ctx.lineTo(cx + R, cy); ctx.moveTo(cx, cy - R); ctx.lineTo(cx, cy + R); ctx.stroke();
  for (const s of m.stones) {
    if (!s.live) continue;
    const dx = (s.x - HOUSE.x) * scale, dy = (s.y - HOUSE.y) * scale;
    if (Math.hypot(dx, dy) > R + 14) continue;
    drawStone(ctx, s, scale, cx + dx, cy + dy);
  }
  ctx.restore();
  text(ctx, 'HOUSE', cx, cy + R + 2, 14, '#ffb703');
}

function drawButtons(ctx, ui, m) {
  for (const b of layoutButtons(ui, m)) {
    const hover = ui.mouse.x >= b.x && ui.mouse.x <= b.x + b.w && ui.mouse.y >= b.y && ui.mouse.y <= b.y + b.h;
    ctx.fillStyle = b.disabled ? '#334155' : b.primary ? (hover ? '#ffc933' : '#ffb703') : b.active ? '#2b6cb0' : hover ? '#22344c' : '#16273f';
    rr(ctx, b.x, b.y, b.w, b.h, 10); ctx.fill();
    if (b.active) { ctx.strokeStyle = '#8fc7ff'; ctx.lineWidth = 2; ctx.stroke(); }
    text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, b.primary ? 21 : 16,
      b.primary ? '#231a00' : b.disabled ? '#7d8ea3' : '#ffffff');
  }
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(10,20,36,0.92)'; rr(ctx, x, y, w, h, 18); ctx.fill();
  ctx.strokeStyle = '#ffb703'; ctx.lineWidth = 3; ctx.stroke();
}

export function render(ctx, m, ui) {
  drawSheet(ctx);
  // Brush trail: fading scrub streaks where the sweepers worked the ice
  for (const p of ui.trail) {
    ctx.fillStyle = `rgba(64,128,196,${p.a * 0.42})`;
    ctx.beginPath(); ctx.ellipse(p.x, p.y, 20, 8, p.rot || 0, 0, 7); ctx.fill();
  }
  // Aim preview: simulated path dots + predicted resting place
  if (ui.screen === 'game' && m.phase === 'aim' && m.turn === 0 && ui.preview) {
    ctx.fillStyle = 'rgba(215,38,61,0.75)';
    ui.preview.path.forEach((p, i) => {
      if (i % 2) return;
      ctx.beginPath(); ctx.arc(p.x, p.y, 3.4, 0, 7); ctx.fill();
    });
    const end = ui.preview.delivered;
    if (end.live) {
      ctx.strokeStyle = '#d7263d'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(end.x, end.y, STONE_R + 3, 0, 7); ctx.stroke();
      text(ctx, 'RESTS HERE', end.x, end.y - 30, 14, '#b01e33');
    }
    // thrower stone waiting in the hack
    drawStone(ctx, { team: 0, x: HACK.x, y: HACK.y, angle: ui.aim.spin * 0.6 });
    drawSweeper(ctx, HACK.x - 44, HACK.y - 34, 0, ui.time * 2, 1);
    drawSweeper(ctx, HACK.x - 44, HACK.y + 40, 0, ui.time * 2 + 2, -1);
  }
  if (ui.screen === 'game' && m.phase === 'aim' && m.turn === 1) {
    drawStone(ctx, { team: 1, x: HACK.x, y: HACK.y, angle: -0.5 });
    text(ctx, 'AZURE SKIP IS CALLING THE SHOT…', 430, 160, 20, '#0d3f7d');
  }
  // Stones in play (delivered last, on top)
  const ordered = [...m.stones].sort((a, b) => (a.thrown ? 1 : 0) - (b.thrown ? 1 : 0));
  for (const s of ordered) if (s.live) drawStone(ctx, s);
  // Sweepers chase the delivered stone, brushes down when sweeping
  const ds = m.deliveredStone;
  if (ds && ds.live && m.phase === 'sliding') {
    const back = Math.atan2(ds.vy, ds.vx);
    const bx = ds.x - Math.cos(back) * 6, by = ds.y - Math.sin(back) * 6;
    const px = -Math.sin(back), py = Math.cos(back);
    const active = m.sweeping;
    const ph = ui.time * (active ? 16 : 7);
    drawSweeper(ctx, bx + px * 30 - 14, by + py * 30, ds.team, ph, py >= 0 ? 1 : -1);
    drawSweeper(ctx, bx - px * 30 - 14, by - py * 30, ds.team, ph + 2.4, py >= 0 ? -1 : 1);
    if (active) text(ctx, 'SWEEP! SWEEP!', ds.x, ds.y - 56, 21, '#b01e33');
  }
  // Collision ice spray
  for (const p of ui.particles) {
    ctx.fillStyle = `rgba(255,255,255,${p.a})`;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
  }
  drawHouseZoom(ctx, m);
  drawScoreboard(ctx, m, ui);

  if (ui.screen === 'game') {
    // Bottom control bar
    ctx.fillStyle = '#0c1626'; ctx.fillRect(0, 634, W, 86);
    drawButtons(ctx, ui, m);
    // Weight readout + sweep energy
    ctx.fillStyle = 'rgba(12,22,38,0.92)'; ctx.fillRect(0, 604, W, 30);
    const pct = Math.round((ui.aim.speed - 210) / (600 - 210) * 100);
    text(ctx, `WEIGHT ${pct}%  •  wheel / W-S adjusts  •  Q/E curl`, 56, 619, 15, '#9fc3e8', 'left');
    if (m.phase === 'sliding' && m.deliveredStone && m.deliveredStone.team === 0) {
      text(ctx, 'HOLD MOUSE / SHIFT TO SWEEP!', 620, 619, 17, '#ffb703');
      ctx.fillStyle = 'rgba(255,255,255,0.22)'; rr(ctx, 900, 612, 220, 14, 7); ctx.fill();
      ctx.fillStyle = '#ffb703'; rr(ctx, 900, 612, 220 * Math.max(0, m.sweepEnergy), 14, 7); ctx.fill();
    } else if (m.message) {
      text(ctx, m.message, 790, 619, 15, '#cfe3f5');
    }
  }

  // Banner
  if (m.banner && ui.time < m.bannerUntil) {
    const a = Math.min(1, (m.bannerUntil - ui.time) / 0.5);
    ctx.save(); ctx.globalAlpha = a;
    ctx.font = '900 64px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 10; ctx.strokeStyle = 'rgba(10,20,36,0.9)';
    ctx.strokeText(m.banner, W / 2, 250);
    ctx.fillStyle = '#ffb703'; ctx.fillText(m.banner, W / 2, 250);
    ctx.restore();
  }

  if (ui.screen === 'menu') {
    ctx.fillStyle = 'rgba(8,16,30,0.55)'; ctx.fillRect(0, 92, W, H - 92);
    panel(ctx, 330, 150, 620, 470);
    text(ctx, 'HOUSE & HAMMER', W / 2, 208, 56, '#ffffff');
    text(ctx, '🥌  C U R L I N G  🥌', W / 2, 252, 22, '#ffb703');
    text(ctx, 'You skip CRIMSON against the AZURE AI. Eight stones a side,', W / 2, 292, 18, '#cfe3f5');
    text(ctx, 'closest stone counts, hammer throws last. Draw, guard, freeze', W / 2, 318, 18, '#cfe3f5');
    text(ctx, 'or take them out — then sweep it home.', W / 2, 344, 18, '#cfe3f5');
    text(ctx, 'AI DIFFICULTY', W / 2, 372, 15, '#7fa6cc');
    text(ctx, 'MATCH LENGTH', W / 2, 444, 15, '#7fa6cc');
    drawButtons(ctx, ui, m);
  }

  if (ui.screen === 'game' && (m.phase === 'endSummary' || m.phase === 'matchEnd')) {
    ctx.fillStyle = 'rgba(8,16,30,0.45)'; ctx.fillRect(0, 92, W, 542);
    panel(ctx, 360, 150, 560, m.phase === 'matchEnd' ? 470 : 430);
    const last = m.endScores[m.endScores.length - 1];
    if (m.phase === 'matchEnd') {
      const winner = m.score[0] > m.score[1] ? 0 : 1;
      text(ctx, winner === 0 ? '🏆 CRIMSON WINS!' : 'AZURE WINS', W / 2, 205, 44, '#ffb703');
      text(ctx, `${m.score[0]} — ${m.score[1]}`, W / 2, 256, 54, '#ffffff');
      text(ctx, `Takeouts ${m.stats.takeouts[0]}–${m.stats.takeouts[1]}   •   Draws to the house ${m.stats.draws[0]}–${m.stats.draws[1]}   •   Guards ${m.stats.guards[0]}–${m.stats.guards[1]}`, W / 2, 300, 16, '#cfe3f5');
    } else {
      text(ctx, last && last.team >= 0 ? `END ${last.end}: ${TEAMS[last.team].name} +${last.points}` : `END ${last ? last.end : ''}: BLANK`, W / 2, 200, 36, '#ffb703');
      text(ctx, `Score  CRIMSON ${m.score[0]} — ${m.score[1]} AZURE   •   🔨 next: ${TEAMS[m.hammer].name}`, W / 2, 242, 19, '#ffffff');
    }
    // End-by-end scorecard
    const x0 = 440, y0 = m.phase === 'matchEnd' ? 340 : 286;
    text(ctx, 'END', x0, y0, 15, '#7fa6cc', 'left');
    m.endScores.forEach((e, i) => text(ctx, String(e.end), x0 + 70 + i * 42, y0, 16, '#cfe3f5'));
    for (let team = 0; team < 2; team++) {
      text(ctx, TEAMS[team].short, x0, y0 + 34 + team * 34, 17, TEAMS[team].light, 'left');
      m.endScores.forEach((e, i) =>
        text(ctx, e.team === team ? String(e.points) : '·', x0 + 70 + i * 42, y0 + 34 + team * 34, 18, '#ffffff'));
      text(ctx, String(m.score[team]), x0 + 70 + m.endScores.length * 42 + 16, y0 + 34 + team * 34, 20, '#ffb703');
    }
    drawButtons(ctx, ui, m);
  }

  if (ui.help) {
    ctx.fillStyle = 'rgba(8,16,30,0.6)'; ctx.fillRect(0, 0, W, H);
    panel(ctx, 300, 120, 680, 480);
    text(ctx, 'HOW TO PLAY', W / 2, 162, 34, '#ffb703');
    const lines = [
      'MOUSE — aim. The red dots are the true simulated line, curl included.',
      '1–5 / buttons — GUARD, DRAW, FREEZE, TAKEOUT, PEEL weight.',
      'WHEEL or W/S — fine weight.   Q / E — in-turn / out-turn curl.',
      'SPACE or THROW — deliver the stone.',
      'HOLD MOUSE or SHIFT while it slides — sweep: farther and straighter.',
      '',
      'Closest stone to the button scores; every stone closer than the',
      'opponent\'s best counts. Scoring gives up the hammer (last stone).',
      'Guards in the free guard zone are protected for the first 5 stones.',
      'A stone that never crosses the hog line untouched is removed.',
      'P pause · M mute · H help',
    ];
    lines.forEach((l, i) => text(ctx, l, W / 2, 208 + i * 32, 18, '#e6f1fb'));
  }
  if (ui.paused) {
    ctx.fillStyle = 'rgba(8,16,30,0.55)'; ctx.fillRect(0, 0, W, H);
    text(ctx, 'PAUSED — P to resume', W / 2, 360, 40, '#ffffff');
  }
}
