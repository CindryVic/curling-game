// Drawing the sheet from above: pebbled ice, house rings, hog and tee lines,
// granite stones with coloured handles, the skip's broom, aim ghost, brush
// trail and sweepers — plus a true-scale circular house inset.
import { SHEET, STONE_R, TEAMS } from './config.js';
import { countHouse } from './rules.js';

const W = 560, H = 690;
const CX = 280, HACK_PX = 648, PX_X = 72;
// Two-piece vertical scale: the delivery half is compressed, the scoring
// half (hog line to back line) is stretched so the house reads clearly.
const HOG_PX = 344, PX_Y_FAR = 36;
export function sheetToPx(x, y) {
  const py = y <= SHEET.hogY
    ? HACK_PX - y * ((HACK_PX - HOG_PX) / SHEET.hogY)
    : HOG_PX - (y - SHEET.hogY) * PX_Y_FAR;
  return { px: CX + x * PX_X, py };
}
export function pxToSheetX(px) { return (px - CX) / PX_X; }

function speckle(ctx) {
  // Deterministic pebble: same ice every frame, no flicker.
  let seed = 1234567;
  const rand = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  for (let i = 0; i < 900; i++) {
    const x = 86 + rand() * 388, y = 26 + rand() * 640;
    ctx.fillRect(x, y, 1.6, 1.6);
  }
  ctx.fillStyle = 'rgba(120,160,190,0.18)';
  for (let i = 0; i < 500; i++) {
    const x = 86 + rand() * 388, y = 26 + rand() * 640;
    ctx.fillRect(x, y, 2.2, 1.2);
  }
}

function drawIce(ctx, state) {
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#eef6fa'); grad.addColorStop(0.55, '#dcebf3'); grad.addColorStop(1, '#cfe2ee');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
  // Side boards with club banners.
  for (const side of [0, 1]) {
    const bx = side === 0 ? 0 : 474;
    ctx.fillStyle = '#12314a'; ctx.fillRect(bx, 0, 86, H);
    ctx.fillStyle = '#c9a45c'; ctx.fillRect(side === 0 ? 82 : 474, 0, 4, H);
    ctx.save();
    ctx.translate(side === 0 ? 42 : 518, H / 2);
    ctx.rotate(side === 0 ? -Math.PI / 2 : Math.PI / 2);
    ctx.fillStyle = '#f6e7c8'; ctx.font = 'bold 21px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText('BUTTON  &  BROOM  CURLING  CLUB', 0, 7);
    ctx.restore();
  }
  speckle(ctx);
  const left = sheetToPx(-SHEET.halfWidth, 0).px, right = sheetToPx(SHEET.halfWidth, 0).px;
  // Free-guard zone tint between hog line and tee.
  const hog = sheetToPx(0, SHEET.hogY).py, tee = sheetToPx(0, SHEET.teeY).py;
  ctx.fillStyle = 'rgba(233,161,59,0.13)';
  ctx.fillRect(left, tee, right - left, hog - tee);
  // Centre line and sidelines.
  ctx.strokeStyle = 'rgba(36,86,166,0.55)'; ctx.lineWidth = 2;
  ctx.setLineDash([8, 7]);
  ctx.beginPath(); ctx.moveTo(CX, 30); ctx.lineTo(CX, 668); ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = '#7fa6c4'; ctx.lineWidth = 3;
  ctx.strokeRect(left, 28, right - left, 640);
  // Hog line (red, thick), tee line, back line.
  ctx.fillStyle = '#c62f3b'; ctx.fillRect(left, hog - 4, right - left, 8);
  ctx.fillStyle = '#2456a6'; ctx.fillRect(left, tee - 1.5, right - left, 3);
  const back = sheetToPx(0, SHEET.backY).py;
  ctx.fillRect(left, back - 1.5, right - left, 3);
  ctx.font = 'bold 12px Georgia, serif'; ctx.textAlign = 'left';
  ctx.fillStyle = '#a01c28'; ctx.fillText('HOG LINE', left + 6, hog - 10);
  ctx.fillStyle = '#8a6414'; ctx.fillText('FREE-GUARD ZONE', left + 6, hog - 28);
  ctx.fillStyle = '#2456a6'; ctx.fillText('TEE LINE', left + 6, tee + 16);
  ctx.fillText('BACK LINE', left + 6, back - 8);
  // Hack footholds at the delivery end.
  ctx.fillStyle = '#33424f';
  for (const dx of [-16, 16]) {
    ctx.beginPath(); ctx.ellipse(CX + dx, HACK_PX + 14, 13, 5, 0, 0, 6.29); ctx.fill();
  }
  ctx.fillStyle = '#5a7185'; ctx.font = 'bold 12px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText('HACK', CX, HACK_PX + 36);
}

function drawHouse(ctx) {
  const { px, py } = sheetToPx(0, SHEET.teeY);
  const colors = ['#2456a6', '#f4f8fa', '#c62f3b', '#f4f8fa'];
  SHEET.rings.forEach((r, i) => {
    ctx.beginPath();
    ctx.ellipse(px, py, r * PX_X, r * PX_Y_FAR, 0, 0, 6.29);
    ctx.fillStyle = colors[i]; ctx.fill();
    ctx.strokeStyle = 'rgba(20,40,60,0.35)'; ctx.lineWidth = 1.5; ctx.stroke();
  });
  ctx.beginPath(); ctx.arc(px, py, 4, 0, 6.29); ctx.fillStyle = '#17242f'; ctx.fill();
}

export function drawStone(ctx, s, opts = {}) {
  const { px, py } = opts.px ? { px: opts.px, py: opts.py } : sheetToPx(s.x, s.y);
  const r = opts.r || 15;
  const team = TEAMS[s.team];
  ctx.beginPath(); ctx.ellipse(px + 3, py + 5, r, r * 0.42, 0, 0, 6.29);
  ctx.fillStyle = 'rgba(20,40,60,0.28)'; ctx.fill();
  const body = ctx.createRadialGradient(px - r * 0.35, py - r * 0.4, r * 0.2, px, py, r);
  body.addColorStop(0, '#f2f4f5'); body.addColorStop(0.65, '#b9c2c9'); body.addColorStop(1, '#77828c');
  ctx.beginPath(); ctx.arc(px, py, r, 0, 6.29); ctx.fillStyle = body; ctx.fill();
  ctx.strokeStyle = '#4c585f'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.beginPath(); ctx.arc(px, py, r * 0.72, 0, 6.29);
  ctx.strokeStyle = 'rgba(70,85,95,0.5)'; ctx.lineWidth = 1.2; ctx.stroke();
  // Handle: coloured bar across the top, rotating with the stone's turn.
  ctx.save(); ctx.translate(px, py); ctx.rotate(s.angle || 0);
  ctx.fillStyle = team.handleDark;
  ctx.beginPath(); ctx.roundRect(-r * 0.62, -r * 0.2, r * 1.24, r * 0.4, r * 0.18); ctx.fill();
  ctx.fillStyle = team.handle;
  ctx.beginPath(); ctx.roundRect(-r * 0.62, -r * 0.2, r * 1.24, r * 0.24, r * 0.12); ctx.fill();
  ctx.restore();
  ctx.beginPath(); ctx.arc(px, py, r * 0.16, 0, 6.29); ctx.fillStyle = '#e8edf0'; ctx.fill();
  if (opts.counting) {
    ctx.beginPath(); ctx.arc(px, py, r + 4.5, 0, 6.29);
    ctx.strokeStyle = '#e9a13b'; ctx.lineWidth = 3; ctx.stroke();
  }
  if (opts.delivered) {
    ctx.beginPath(); ctx.arc(px, py, r + 4.5, 0, 6.29);
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5; ctx.setLineDash([5, 4]); ctx.stroke(); ctx.setLineDash([]);
  }
}

function drawBroom(ctx, px, py, angle, color) {
  ctx.save(); ctx.translate(px, py); ctx.rotate(angle);
  ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(34, -52); ctx.stroke();
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.roundRect(-17, -6, 34, 12, 5); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 2;
  for (let i = -12; i <= 12; i += 6) {
    ctx.beginPath(); ctx.moveTo(i, 5); ctx.lineTo(i - 3, 13); ctx.stroke();
  }
  ctx.restore();
}

function drawTrailAndSweepers(ctx, state) {
  // Brush trail: polished streaks the brooms left in front of the stone.
  for (const t of state.trail) {
    const { px, py } = sheetToPx(t.x, t.y);
    ctx.beginPath();
    ctx.ellipse(px, py, 21, 7, t.tilt || 0, 0, 6.29);
    ctx.fillStyle = `rgba(255,255,255,${Math.max(0, 0.55 * t.life)})`;
    ctx.fill();
    ctx.strokeStyle = `rgba(140,180,210,${Math.max(0, 0.5 * t.life)})`;
    ctx.lineWidth = 1.4; ctx.stroke();
  }
  const stone = state.stones.find((s) => s.id === state.deliveredId && !s.out);
  if (stone && state.phase === 'sliding') {
    const { px, py } = sheetToPx(stone.x, stone.y);
    const sweep = state.sweeping ? Math.sin(state.time * 22) * 17 : 0;
    // Two sweepers working either side of the running stone.
    for (const side of [-1, 1]) {
      const sx = px + side * 46, sy = py - 2 + (state.sweeping ? Math.sin(state.time * 11 + side) * 4 : 0);
      ctx.beginPath(); ctx.arc(sx, sy - 14, 7, 0, 6.29);
      ctx.fillStyle = TEAMS[stone.team].handle; ctx.fill();
      ctx.strokeStyle = '#33424f'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(sx, sy - 7); ctx.lineTo(sx - side * 5, sy + 13); ctx.stroke();
      drawBroom(ctx, px + sweep * side * 0.6 + side * 10, py - 26, side * 0.5 + sweep * 0.012, TEAMS[stone.team].handle);
    }
    if (state.sweeping) {
      ctx.fillStyle = '#a01c28';
      ctx.beginPath(); ctx.roundRect(px - 42, py - 78, 84, 26, 13); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.font = 'bold 16px Georgia, serif'; ctx.textAlign = 'center';
      ctx.fillText('SWEEP!', px, py - 60);
    }
  }
}

function drawAim(ctx, state) {
  if (state.phase !== 'aim') return;
  const hack = sheetToPx(0, 0);
  const target = sheetToPx(state.aimX, SHEET.teeY);
  // Skip's broom on the ice at the aim point.
  drawBroom(ctx, target.px, target.py + 26, 0.15, TEAMS[state.turnTeam].handle);
  ctx.strokeStyle = 'rgba(23,36,47,0.65)'; ctx.lineWidth = 2; ctx.setLineDash([3, 7]);
  ctx.beginPath(); ctx.moveTo(hack.px, hack.py - 18); ctx.lineTo(target.px, target.py + 14); ctx.stroke();
  ctx.setLineDash([]);
  if (state.showGhost && state.ghostPath.length) {
    ctx.fillStyle = 'rgba(198,47,59,0.75)';
    for (const p of state.ghostPath) {
      const { px, py } = sheetToPx(p.x, p.y);
      ctx.beginPath(); ctx.arc(px, py, 3, 0, 6.29); ctx.fill();
    }
    const end = state.ghostPath[state.ghostPath.length - 1];
    const { px, py } = sheetToPx(end.x, end.y);
    ctx.strokeStyle = '#c62f3b'; ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(px - 8, py - 8); ctx.lineTo(px + 8, py + 8);
    ctx.moveTo(px + 8, py - 8); ctx.lineTo(px - 8, py + 8);
    ctx.stroke();
  }
  // Stone waiting in the hack, handle set for the chosen turn.
  drawStone(ctx, { team: state.turnTeam, x: 0, y: 0, angle: state.turn > 0 ? -0.5 : 0.5 }, { delivered: true });
  ctx.fillStyle = '#33424f'; ctx.font = 'bold 13px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText(state.turn > 0 ? 'IN-TURN ↻ curls right' : 'OUT-TURN ↺ curls left', CX, HACK_PX - 34);
}

export function drawSheet(ctx, state) {
  ctx.clearRect(0, 0, W, H);
  drawIce(ctx, state);
  drawHouse(ctx);
  drawTrailAndSweepers(ctx, state);
  drawAim(ctx, state);
  const counting = new Set(countHouse(state.stones).counting.map((s) => s.id));
  const sorted = [...state.stones].filter((s) => !s.out).sort((a, b) => a.y - b.y);
  for (const s of sorted) {
    drawStone(ctx, s, { counting: counting.has(s.id), delivered: s.id === state.deliveredId && state.phase === 'sliding' });
  }
  if (state.banner) {
    ctx.fillStyle = 'rgba(10,26,40,0.88)';
    ctx.beginPath(); ctx.roundRect(120, 300, 320, 54, 12); ctx.fill();
    ctx.strokeStyle = '#c9a45c'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#f6e7c8'; ctx.font = 'bold 21px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText(state.banner, CX, 334);
  }
}

// True-scale house from directly above: what the skip sees in the inset.
export function drawInset(ctx, state) {
  const w = 300, h = 220, cx = 150, cy = 102, scale = 46;
  ctx.clearRect(0, 0, w, h);
  const grad = ctx.createRadialGradient(cx, cy, 10, cx, cy, 160);
  grad.addColorStop(0, '#f2f8fb'); grad.addColorStop(1, '#cfE2ee');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h);
  const colors = ['#2456a6', '#f4f8fa', '#c62f3b', '#f4f8fa'];
  SHEET.rings.forEach((r, i) => {
    ctx.beginPath(); ctx.arc(cx, cy, r * scale, 0, 6.29);
    ctx.fillStyle = colors[i]; ctx.fill();
    ctx.strokeStyle = 'rgba(20,40,60,0.3)'; ctx.stroke();
  });
  ctx.strokeStyle = 'rgba(36,86,166,0.6)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(8, cy); ctx.lineTo(w - 8, cy); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx, 6); ctx.lineTo(cx, h - 6); ctx.stroke();
  const counting = new Set(countHouse(state.stones).counting.map((s) => s.id));
  for (const s of state.stones) {
    if (s.out || Math.abs(s.x) > 2.7 || s.y < SHEET.teeY - 2.05 || s.y > SHEET.teeY + 2.05) continue;
    drawStone(ctx, s, {
      px: cx + s.x * scale, py: cy - (s.y - SHEET.teeY) * scale,
      r: Math.max(9, STONE_R * scale), counting: counting.has(s.id),
    });
  }
  ctx.fillStyle = '#33424f'; ctx.font = 'bold 12px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText('BUTTON', cx, cy + SHEET.houseR * scale + 16);
}
