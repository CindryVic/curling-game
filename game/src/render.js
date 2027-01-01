// Criterion 1+4: top-down sheet, big true-circle house, both teams' stones,
// continuous brush streak, end/hammer/score always on screen, rink character.
import { sheetLayoutTrueCircleHouse as L, houseGeometryInMetres as H,
  teamColoursHighContrastAtShrinkSize as TEAMS, shotCallsDrawGuardFreezeHitPeel as CALLS,
  weightGaugeZonesGuardDrawHit as ZONES, worldToScreen, stoneScreenRadius } from './config.js';

const pebbleDots = [];
{ let seed = 1234567; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  for (let i = 0; i < 900; i++) pebbleDots.push({ x: rnd(), y: rnd(), r: 0.8 + rnd() * 1.8, a: 0.05 + rnd() * 0.12 }); }
const iceScratches = [];
{ let seed = 987654; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  for (let i = 0; i < 46; i++) iceScratches.push({ x: rnd(), y: rnd(), len: 30 + rnd() * 130, ang: (rnd() - 0.5) * 0.35 }); }

export function bottomBarLayoutClickable() {
  const pills = CALLS.map((c, i) => ({ id: c.id, label: c.label, x: 24 + i * 118, y: 726, w: 108, h: 40 }));
  return { pills, gauge: { x: 640, y: 734, w: 330, h: 24 },
    sweepBtn: { x: 1108, y: 722, w: 148, h: 48 }, turnBtn: { x: 996, y: 726, w: 96, h: 40 } };
}
export function menuLayoutClickable() {
  return [
    { id: 'ai', label: '▶  vs AI', x: 150, y: 300, w: 300, h: 54 },
    { id: 'hotseat', label: '👥  2 PLAYERS', x: 150, y: 368, w: 300, h: 54 },
    { id: 'draw', label: '◎  DRAW CHALLENGE', x: 150, y: 436, w: 300, h: 54 },
    { id: 'ends', label: 'ENDS: 8', x: 150, y: 518, w: 145, h: 44 },
    { id: 'diff', label: 'LEAGUE', x: 305, y: 518, w: 145, h: 44 },
  ];
}
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
export function drawWoodSurroundAndClubSign(ctx) {
  const g = ctx.createLinearGradient(0, 0, 0, 800);
  g.addColorStop(0, '#4a2f1d'); g.addColorStop(0.5, '#5d3b23'); g.addColorStop(1, '#3c2617');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 1280, 800);
  ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 2;
  for (let y = 14; y < 800; y += 34) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(1280, y); ctx.stroke(); }
}
export function drawIceSheetWithSheenPebbleScratches(ctx) {
  const x0 = L.sheetLeft, x1 = L.sheetRight, y0 = L.sheetTop, y1 = L.sheetBottom;
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, '#cfe6f2'); g.addColorStop(0.45, '#e8f4fa'); g.addColorStop(1, '#d7ecf6');
  roundRect(ctx, x0, y0, x1 - x0, y1 - y0, 18); ctx.fillStyle = g; ctx.fill();
  ctx.save(); roundRect(ctx, x0, y0, x1 - x0, y1 - y0, 18); ctx.clip();
  // Sheen diagonal
  const sheen = ctx.createLinearGradient(200, y0, 900, y1);
  sheen.addColorStop(0, 'rgba(255,255,255,0)'); sheen.addColorStop(0.5, 'rgba(255,255,255,0.35)');
  sheen.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sheen; ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
  for (const p of pebbleDots) {
    ctx.fillStyle = `rgba(255,255,255,${p.a + 0.15})`;
    ctx.beginPath(); ctx.arc(x0 + p.x * (x1 - x0), y0 + p.y * (y1 - y0), p.r, 0, 6.29); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(120,160,190,0.35)'; ctx.lineWidth = 1.2;
  for (const s of iceScratches) {
    const sx = x0 + s.x * (x1 - x0), sy = y0 + s.y * (y1 - y0);
    ctx.beginPath(); ctx.moveTo(sx, sy);
    ctx.lineTo(sx + Math.cos(s.ang) * s.len, sy + Math.sin(s.ang) * s.len); ctx.stroke();
  }
  // Centre line + hog lines + tee/back lines
  const line = (wx, colour, w) => { const p = worldToScreen(wx, 0);
    ctx.strokeStyle = colour; ctx.lineWidth = w;
    ctx.beginPath(); ctx.moveTo(p.x, y0 + 6); ctx.lineTo(p.x, y1 - 6); ctx.stroke(); };
  ctx.strokeStyle = 'rgba(20,80,140,0.55)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(x0 + 8, L.houseCentreY); ctx.lineTo(x1 - 8, L.houseCentreY); ctx.stroke();
  line(H.nearHogX, 'rgba(215,38,61,0.75)', 7);
  line(H.farHogX, 'rgba(215,38,61,0.9)', 9);
  line(H.teeX, 'rgba(20,80,140,0.8)', 4);
  line(H.backLineX, 'rgba(20,80,140,0.65)', 5);
  // Club crest painted under the delivery ice + sponsor boards: rink character
  // filling the compressed half without eating the scoring zone.
  ctx.save(); ctx.globalAlpha = 0.16;
  for (const [r, c] of [[118, '#1464c8'], [84, '#ffffff'], [50, '#d7263d']]) {
    ctx.beginPath(); ctx.arc(262, L.houseCentreY, r, 0, 6.29); ctx.fillStyle = c; ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = 'rgba(16,42,67,0.55)'; ctx.textAlign = 'center';
  ctx.font = '900 30px system-ui'; ctx.fillText('G & B', 262, L.houseCentreY + 4);
  ctx.font = '800 15px system-ui'; ctx.fillText('EST. 1897 · SHEET 3', 262, L.houseCentreY + 30);
  ctx.strokeStyle = 'rgba(20,80,140,0.28)'; ctx.lineWidth = 2; ctx.setLineDash([12, 10]);
  for (const gy of [-H.houseRadius, H.houseRadius]) {
    const p = worldToScreen(20, gy);
    ctx.beginPath(); ctx.moveTo(x0 + 10, p.y); ctx.lineTo(x1 - 10, p.y); ctx.stroke();
  }
  ctx.setLineDash([]);
  const boards = ['PEBBLE & SONS', 'HACK HOUSE TEA', 'GRANITE SUPPLY CO.', 'BROOM & BOARD'];
  boards.forEach((name, i) => {
    const bx = 150 + i * 272;
    ctx.fillStyle = 'rgba(255,255,255,0.72)'; roundRect(ctx, bx, y0 + 8, 248, 26, 6); ctx.fill();
    ctx.strokeStyle = 'rgba(20,80,140,0.5)'; ctx.lineWidth = 1.5; roundRect(ctx, bx, y0 + 8, 248, 26, 6); ctx.stroke();
    ctx.fillStyle = '#14406e'; ctx.font = '900 16px system-ui'; ctx.textAlign = 'center';
    ctx.fillText(name, bx + 124, y0 + 27);
    ctx.fillStyle = 'rgba(255,255,255,0.72)'; roundRect(ctx, bx, y1 - 34, 248, 26, 6); ctx.fill();
    ctx.strokeStyle = 'rgba(20,80,140,0.5)'; roundRect(ctx, bx, y1 - 34, 248, 26, 6); ctx.stroke();
    ctx.fillStyle = '#14406e'; ctx.fillText(boards[(i + 2) % 4], bx + 124, y1 - 15);
  });
  // Hack at delivery (left)
  const hack = worldToScreen(H.deliveryX, 0);
  ctx.fillStyle = '#263238'; roundRect(ctx, hack.x - 26, hack.y - 34, 16, 68, 5); ctx.fill();
  ctx.fillStyle = 'rgba(16,42,67,0.85)'; ctx.font = 'bold 15px system-ui'; ctx.textAlign = 'center';
  ctx.fillText('HACK', hack.x + 16, hack.y - 48);
  const hog = worldToScreen(H.farHogX, 0);
  ctx.fillStyle = 'rgba(143,18,36,0.95)'; ctx.font = 'bold 17px system-ui';
  ctx.fillText('HOG LINE', hog.x, y0 + 58);
  ctx.restore();
  roundRect(ctx, x0, y0, x1 - x0, y1 - y0, 18);
  ctx.strokeStyle = '#8fb8cf'; ctx.lineWidth = 3; ctx.stroke();
}
export function drawTrueCircleHouseBigAndRound(ctx) {
  const cx = L.houseCentreX, cy = L.houseCentreY, s = L.pxPerMetre;
  const rings = [
    [H.houseRadius, '#1464c8'], [H.eightFootRadius, '#f4f9fc'],
    [H.fourFootRadius, '#d7263d'], [H.buttonRadius, '#f4f9fc'],
  ];
  ctx.save();
  ctx.shadowColor = 'rgba(20,60,100,0.35)'; ctx.shadowBlur = 14;
  ctx.beginPath(); ctx.arc(cx, cy, H.houseRadius * s, 0, 6.29); ctx.fillStyle = '#1464c8'; ctx.fill();
  ctx.restore();
  for (const [r, colour] of rings) {
    ctx.beginPath(); ctx.arc(cx, cy, r * s, 0, 6.29); ctx.fillStyle = colour; ctx.fill();
    ctx.strokeStyle = 'rgba(10,50,90,0.35)'; ctx.lineWidth = 2; ctx.stroke();
  }
  ctx.fillStyle = '#102a43'; ctx.beginPath(); ctx.arc(cx, cy, 5, 0, 6.29); ctx.fill();
  ctx.font = 'bold 16px system-ui'; ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(16,42,67,0.8)';
  ctx.fillText('TEE', cx, cy - H.houseRadius * s - 10);
}
export function drawBrushStreakContinuousPolished(ctx, trail) {
  if (!trail || trail.length < 2) return;
  const pts = trail.map(p => worldToScreen(p.x, p.y));
  for (const [w, style] of [[22, 'rgba(255,255,255,0.27)'], [12.5, 'rgba(255,255,255,0.44)'], [5, 'rgba(215,242,255,0.68)']]) {
    ctx.strokeStyle = style; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length - 1; i++) {
      const mx = (pts[i].x + pts[i + 1].x) / 2, my = (pts[i].y + pts[i + 1].y) / 2;
      ctx.quadraticCurveTo(pts[i].x, pts[i].y, mx, my);
    }
    ctx.stroke();
  }
}
export function drawStoneBigGraniteColouredDiscHandle(ctx, stone, opts = {}) {
  const p = worldToScreen(stone.x, stone.y);
  const r = opts.radius || stoneScreenRadius(stone.x);
  const team = TEAMS[stone.team];
  ctx.fillStyle = 'rgba(15,40,65,0.35)';
  ctx.beginPath(); ctx.ellipse(p.x + 4, p.y + 6, r * 0.98, r * 0.82, 0, 0, 6.29); ctx.fill();
  const g = ctx.createRadialGradient(p.x - r * 0.35, p.y - r * 0.4, r * 0.15, p.x, p.y, r);
  g.addColorStop(0, '#c9ced4'); g.addColorStop(0.55, '#8d949e'); g.addColorStop(1, '#565d66');
  ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 6.29); ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = '#333a42'; ctx.lineWidth = 2; ctx.stroke();
  // Granite speckle ring
  ctx.fillStyle = 'rgba(40,45,52,0.55)';
  for (let i = 0; i < 10; i++) {
    const a = stone.angle + i * 0.628;
    ctx.beginPath(); ctx.arc(p.x + Math.cos(a) * r * 0.82, p.y + Math.sin(a) * r * 0.82, Math.max(1.4, r * 0.07), 0, 6.29); ctx.fill();
  }
  // Large coloured top disc — team readable when shrunk
  const dg = ctx.createRadialGradient(p.x - r * 0.2, p.y - r * 0.25, r * 0.1, p.x, p.y, r * 0.72);
  dg.addColorStop(0, team.light); dg.addColorStop(1, team.disc);
  ctx.beginPath(); ctx.arc(p.x, p.y, r * 0.72, 0, 6.29); ctx.fillStyle = dg; ctx.fill();
  ctx.strokeStyle = team.dark; ctx.lineWidth = 2; ctx.stroke();
  // Rotation marks on the disc
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  for (let i = 0; i < 3; i++) {
    const a = stone.angle * 1.6 + i * 2.09;
    ctx.beginPath(); ctx.arc(p.x + Math.cos(a) * r * 0.56, p.y + Math.sin(a) * r * 0.56, Math.max(1.8, r * 0.09), 0, 6.29); ctx.fill();
  }
  // Handle: slim team-coloured grip with a pale top edge
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(stone.angle);
  ctx.fillStyle = team.dark; roundRect(ctx, -r * 0.4, -r * 0.13, r * 0.8, r * 0.26, r * 0.13); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1.6;
  roundRect(ctx, -r * 0.4, -r * 0.13, r * 0.8, r * 0.26, r * 0.13); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.4)'; roundRect(ctx, -r * 0.4, -r * 0.13, r * 0.8, r * 0.1, r * 0.05); ctx.fill();
  ctx.restore();
  if (opts.goldRing) {
    ctx.strokeStyle = '#ffb703'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(p.x, p.y, r + 7, 0, 6.29); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,183,3,0.4)'; ctx.lineWidth = 11;
    ctx.beginPath(); ctx.arc(p.x, p.y, r + 9, 0, 6.29); ctx.stroke();
  }
  return p;
}
export function drawSweepersWithBroomsAndMotionArcs(ctx, stone, time, team) {
  const p = worldToScreen(stone.x, stone.y);
  const scale = 0.88 + Math.min(1, stone.x / H.farHogX) * 0.5;
  for (const side of [-1, 1]) {
    // Top-down sweeper beside the stone, leaning in, broom head on the ice
    // just ahead of the running stone; legs trail behind the direction of travel.
    const bx = p.x + 14 * scale, by = p.y + side * 56 * scale;
    const sway = Math.sin(time * 14 + side * 2) * 8 * scale;
    const headX = p.x + 34 * scale + sway, headY = p.y + side * 15 * scale;
    ctx.fillStyle = 'rgba(15,40,65,0.28)';
    ctx.beginPath(); ctx.ellipse(bx + 4, by + 7, 20 * scale, 15 * scale, 0, 0, 6.29); ctx.fill();
    // Motion arcs around the brush head
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 3.2;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath(); ctx.arc(headX, headY, (15 + i * 9) * scale, side > 0 ? 3.7 : 5.1, side > 0 ? 5.5 : 1.5); ctx.stroke();
    }
    // Legs trailing behind, navy trousers, short stride
    ctx.strokeStyle = '#1d3557'; ctx.lineWidth = 9 * scale; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(bx - 10 * scale, by - 5 * scale); ctx.lineTo(bx - 28 * scale, by - 13 * scale); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(bx - 10 * scale, by + 6 * scale); ctx.lineTo(bx - 25 * scale, by + 16 * scale); ctx.stroke();
    ctx.fillStyle = '#111'; 
    ctx.beginPath(); ctx.arc(bx - 30 * scale, by - 14 * scale, 5 * scale, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.arc(bx - 27 * scale, by + 17 * scale, 5 * scale, 0, 6.29); ctx.fill();
    // Broom shaft from hands to brush head, brush head bright on the ice
    ctx.strokeStyle = '#6d4c2f'; ctx.lineWidth = 4.5 * scale;
    ctx.beginPath(); ctx.moveTo(bx + 10 * scale, by - side * 12 * scale); ctx.lineTo(headX, headY); ctx.stroke();
    ctx.fillStyle = '#f2b134';
    ctx.save(); ctx.translate(headX, headY); ctx.rotate(side * 0.45);
    roundRect(ctx, -17 * scale, -6.5 * scale, 34 * scale, 13 * scale, 5); ctx.fill();
    ctx.strokeStyle = '#b45309'; ctx.lineWidth = 1.8; roundRect(ctx, -17 * scale, -6.5 * scale, 34 * scale, 13 * scale, 5); ctx.stroke();
    ctx.restore();
    // Torso in team jacket with white stripe, arms reaching to the shaft
    ctx.fillStyle = TEAMS[team].main;
    ctx.beginPath(); ctx.ellipse(bx, by, 23 * scale, 18 * scale, side * 0.3, 0, 6.29); ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.4; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 4 * scale;
    ctx.beginPath(); ctx.moveTo(bx - 14 * scale, by + side * 8 * scale); ctx.lineTo(bx + 14 * scale, by - side * 9 * scale); ctx.stroke();
    ctx.strokeStyle = TEAMS[team].dark; ctx.lineWidth = 6 * scale;
    ctx.beginPath(); ctx.moveTo(bx + 8 * scale, by - side * 8 * scale); ctx.lineTo(bx + 22 * scale, by - side * 20 * scale); ctx.stroke();
    // Head with team cap, toward the stone
    const hx = bx + 16 * scale, hy = by - side * 20 * scale;
    ctx.fillStyle = '#f2c49b'; ctx.beginPath(); ctx.arc(hx, hy, 13 * scale, 0, 6.29); ctx.fill();
    ctx.strokeStyle = 'rgba(90,50,20,0.6)'; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.fillStyle = TEAMS[team].dark;
    ctx.beginPath(); ctx.arc(hx, hy, 13 * scale, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
    ctx.fillRect(hx - 2 * scale, hy - 16 * scale, 18 * scale, 5 * scale);
  }
}
export function drawGhostCurlPathFadingAfterSixtyPercent(ctx, path) {
  if (!path || path.length < 3) return;
  const n = path.length;
  let lastDrawn = null;
  for (let i = 0; i < n; i++) {
    const frac = i / n;
    if (frac > 0.8) break;
    const p = worldToScreen(path[i].x, path[i].y);
    if (lastDrawn && Math.hypot(p.x - lastDrawn.x, p.y - lastDrawn.y) < 17) continue;
    lastDrawn = p;
    const alpha = frac < 0.6 ? 0.9 : 0.9 * (1 - (frac - 0.6) / 0.2);
    ctx.fillStyle = `rgba(255,150,40,${alpha})`;
    ctx.beginPath(); ctx.arc(p.x, p.y, 7 - frac * 2.5, 0, 6.29); ctx.fill();
    ctx.strokeStyle = `rgba(120,50,0,${alpha})`; ctx.lineWidth = 1.4; ctx.stroke();
  }
}
function drawHammerIcon(ctx, x, y, scale = 1) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(-0.6); ctx.scale(scale, scale);
  ctx.fillStyle = '#8a5a2b'; roundRect(ctx, -3, -2, 6, 30, 3); ctx.fill();
  ctx.fillStyle = '#ffd166'; roundRect(ctx, -16, -14, 32, 14, 4); ctx.fill();
  ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 2; roundRect(ctx, -16, -14, 32, 14, 4); ctx.stroke();
  ctx.restore();
}
export function drawHudEndHammerScoreHuge(ctx, state) {
  ctx.fillStyle = 'rgba(26,17,10,0.92)'; ctx.fillRect(0, 0, 1280, 90);
  ctx.fillStyle = '#ffd166'; ctx.textAlign = 'left';
  ctx.font = '900 27px system-ui'; ctx.fillText('GRANITE & BROOM', 24, 38);
  ctx.fillStyle = '#e8dcc8'; ctx.font = '700 15px system-ui';
  ctx.fillText('CURLING CLUB', 25, 62);
  // END big in the middle-left
  ctx.textAlign = 'center'; ctx.fillStyle = '#ffffff';
  ctx.font = '900 40px system-ui';
  ctx.fillText(`END ${state.end}/${state.totalEnds}${state.extraEnd ? ' ★' : ''}`, 520, 56);
  // Score big numerals with team chips
  const scoreBlock = (team, cx) => {
    ctx.fillStyle = TEAMS[team].main; roundRect(ctx, cx - 92, 14, 184, 62, 12); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 2; roundRect(ctx, cx - 92, 14, 184, 62, 12); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = '900 25px system-ui'; ctx.textAlign = 'left';
    ctx.fillText(TEAMS[team].name, cx - 78, 46);
    ctx.font = '900 46px system-ui'; ctx.textAlign = 'right';
    ctx.fillText(String(state.score[team]), cx + 76, 56);
    if (state.hammer === team) {
      // Gold hammer pill straddling the top edge — never covers the team name.
      ctx.fillStyle = '#ffd166'; roundRect(ctx, cx - 88, 2, 118, 22, 11); ctx.fill();
      drawHammerIcon(ctx, cx - 68, 8, 0.62);
      ctx.fillStyle = '#2a1a08'; ctx.font = '900 15px system-ui'; ctx.textAlign = 'left';
      ctx.fillText('HAMMER', cx - 50, 18);
    }
    // Stones remaining dots, inside the block
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = i < state.stonesLeft[team] ? '#fff' : 'rgba(255,255,255,0.28)';
      ctx.beginPath(); ctx.arc(cx - 70 + i * 17, 67, 5, 0, 6.29); ctx.fill();
    }
  };
  scoreBlock('red', 760); scoreBlock('blue', 980);
  ctx.fillStyle = '#fff'; ctx.font = '900 34px system-ui'; ctx.textAlign = 'center';
  ctx.fillText('—', 870, 58);
  // To throw
  ctx.fillStyle = TEAMS[state.turnTeam].main; roundRect(ctx, 1092, 16, 168, 58, 12); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = '900 18px system-ui';
  ctx.fillText(`${TEAMS[state.turnTeam].name} TO THROW`, 1176, 42);
  ctx.font = '700 15px system-ui';
  ctx.fillText(state.phaseLabel || '', 1178, 64);
}
export function drawBottomBarShotCallWeightGauge(ctx, state) {
  ctx.fillStyle = 'rgba(26,17,10,0.94)'; ctx.fillRect(0, 716, 1280, 84);
  const { pills, gauge, sweepBtn, turnBtn } = bottomBarLayoutClickable();
  for (const pill of pills) {
    const active = state.call === pill.id;
    ctx.fillStyle = active ? '#ffd166' : '#3a2a1a';
    roundRect(ctx, pill.x, pill.y, pill.w, pill.h, 10); ctx.fill();
    ctx.strokeStyle = active ? '#fff' : '#8a6a45'; ctx.lineWidth = 2;
    roundRect(ctx, pill.x, pill.y, pill.w, pill.h, 10); ctx.stroke();
    ctx.fillStyle = active ? '#2a1a08' : '#e8dcc8';
    ctx.font = '900 19px system-ui'; ctx.textAlign = 'center';
    ctx.fillText(pill.label, pill.x + pill.w / 2, pill.y + 27);
  }
  ctx.fillStyle = '#e8dcc8'; ctx.font = '700 14px system-ui'; ctx.textAlign = 'left';
  ctx.fillText(state.message || 'Pick a call · aim with mouse · wheel = weight · SPACE throw / sweep', 24, 788);
  // Weight gauge with GUARD / DRAW / HIT zones
  const minW = 7.2, maxW = 12.6;
  let zx = gauge.x;
  ctx.font = '900 14px system-ui'; ctx.textAlign = 'center';
  for (const zone of ZONES) {
    const zw = (Math.min(zone.upTo, maxW) - Math.max(minW, zx === gauge.x ? minW : ZONES[ZONES.indexOf(zone) - 1].upTo)) / (maxW - minW) * gauge.w;
    ctx.fillStyle = zone.colour; ctx.fillRect(zx, gauge.y, zw, gauge.h);
    ctx.fillStyle = '#fff'; ctx.fillText(zone.label, zx + zw / 2, gauge.y + 17);
    zx += zw;
  }
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.strokeRect(gauge.x, gauge.y, gauge.w, gauge.h);
  const needleX = gauge.x + (Math.min(maxW, Math.max(minW, state.weight)) - minW) / (maxW - minW) * gauge.w;
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.moveTo(needleX, gauge.y - 8); ctx.lineTo(needleX - 8, gauge.y - 20); ctx.lineTo(needleX + 8, gauge.y - 20); ctx.closePath(); ctx.fill();
  ctx.fillRect(needleX - 2, gauge.y - 4, 4, gauge.h + 8);
  ctx.fillStyle = '#ffd166'; ctx.font = '900 16px system-ui'; ctx.textAlign = 'left';
  ctx.fillText(`WEIGHT ${state.weight.toFixed(1)}`, gauge.x, 788);
  // Turn button
  ctx.fillStyle = '#3a2a1a'; roundRect(ctx, turnBtn.x, turnBtn.y, turnBtn.w, turnBtn.h, 10); ctx.fill();
  ctx.strokeStyle = '#8a6a45'; roundRect(ctx, turnBtn.x, turnBtn.y, turnBtn.w, turnBtn.h, 10); ctx.stroke();
  ctx.fillStyle = '#ffd166'; ctx.font = '900 19px system-ui'; ctx.textAlign = 'center';
  ctx.fillText(state.turnDir > 0 ? 'TURN ↷' : 'TURN ↶', turnBtn.x + turnBtn.w / 2, turnBtn.y + 27);
  // Sweep button
  ctx.fillStyle = state.sweeping ? '#2e9e6b' : '#5d3b23';
  roundRect(ctx, sweepBtn.x, sweepBtn.y, sweepBtn.w, sweepBtn.h, 12); ctx.fill();
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2.5; roundRect(ctx, sweepBtn.x, sweepBtn.y, sweepBtn.w, sweepBtn.h, 12); ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.font = '900 23px system-ui';
  ctx.fillText(state.sweeping ? 'SWEEPING!' : '🧹 SWEEP', sweepBtn.x + sweepBtn.w / 2, sweepBtn.y + 32);
}
export function drawImpactStarAtCollision(ctx, x, y, strength = 1) {
  const p = worldToScreen(x, y);
  ctx.save(); ctx.translate(p.x, p.y);
  ctx.fillStyle = 'rgba(255,209,102,0.95)';
  ctx.beginPath();
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6, r = (i % 2 ? 13 : 30) * strength;
    ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#b45309'; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.restore();
}
export function drawTallyStripNotCoveringSheet(ctx, text, team) {
  ctx.fillStyle = 'rgba(26,17,10,0.9)'; roundRect(ctx, 40, 606, 520, 58, 14); ctx.fill();
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2.5; roundRect(ctx, 40, 606, 520, 58, 14); ctx.stroke();
  if (team) { ctx.fillStyle = TEAMS[team].main; ctx.beginPath(); ctx.arc(78, 635, 17, 0, 6.29); ctx.fill(); }
  ctx.fillStyle = '#fff'; ctx.font = '900 27px system-ui'; ctx.textAlign = 'left';
  ctx.fillText(text, team ? 108 : 62, 645);
}
export function drawMenuPanelOriginalClub(ctx, state) {
  ctx.fillStyle = 'rgba(20,12,6,0.72)'; roundRect(ctx, 110, 150, 380, 460, 22); ctx.fill();
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3; roundRect(ctx, 110, 150, 380, 460, 22); ctx.stroke();
  ctx.textAlign = 'center'; ctx.fillStyle = '#ffd166';
  ctx.font = '900 42px system-ui'; ctx.fillText('GRANITE', 300, 212);
  ctx.fillText('& BROOM', 300, 256);
  ctx.fillStyle = '#e8dcc8'; ctx.font = '700 17px system-ui';
  ctx.fillText('Curling Club — draws, guards & take-outs', 300, 284);
  for (const b of menuLayoutClickable()) {
    ctx.fillStyle = '#5d3b23'; roundRect(ctx, b.x, b.y, b.w, b.h, 13); ctx.fill();
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2; roundRect(ctx, b.x, b.y, b.w, b.h, 13); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = '900 21px system-ui';
    const label = b.id === 'ends' ? `ENDS: ${state.totalEnds}` : b.id === 'diff' ? state.difficulty.toUpperCase() : b.label;
    ctx.fillText(label, b.x + b.w / 2, b.y + b.h / 2 + 8);
  }
  ctx.fillStyle = '#e8dcc8'; ctx.font = '600 13.5px system-ui';
  ctx.fillText('Mouse aim · wheel weight · SPACE throw / sweep', 300, 592);
}
export function drawAimGuideFromHack(ctx, angle) {
  const from = worldToScreen(H.deliveryX, 0);
  const to = worldToScreen(H.deliveryX + Math.cos(angle) * 9, Math.sin(angle) * 9);
  ctx.strokeStyle = 'rgba(255,150,40,0.9)'; ctx.lineWidth = 4; ctx.setLineDash([10, 8]);
  ctx.beginPath(); ctx.moveTo(from.x, from.y); ctx.lineTo(to.x, to.y); ctx.stroke();
  ctx.setLineDash([]);
}
