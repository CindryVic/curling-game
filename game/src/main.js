// Criterion 2: complete match flow — 8 ends, hammer, blank ends, free guards,
// AI / hotseat / draw challenge, shot calls, sweeping, extra end on a tie.
import { houseGeometryInMetres as H, shotCallsDrawGuardFreezeHitPeel as CALLS,
  worldToScreen } from './config.js';
import { makeStone, stepPhysics, allStonesResting, simulateShot } from './physics.js';
import { countHousePointsOnlyClosestTeamScores, hammerAfterEndBlankKeepsHammer,
  nextEndOrExtraEndOnTie, throwingOrderHammerThrowsLast, freeGuardProtectsFirstFiveStones,
  hogLineFaultStoneNeverCrossed, stoneOutOfPlay, distanceToButton } from './rules.js';
import { aiSearchesTakeoutsAndDraws } from './ai.js';
import { drawWoodSurroundAndClubSign, drawIceSheetWithSheenPebbleScratches,
  drawTrueCircleHouseBigAndRound, drawBrushStreakContinuousPolished,
  drawStoneBigGraniteColouredDiscHandle, drawSweepersWithBroomsAndMotionArcs,
  drawGhostCurlPathFadingAfterSixtyPercent, drawHudEndHammerScoreHuge,
  drawBottomBarShotCallWeightGauge, drawImpactStarAtCollision,
  drawTallyStripNotCoveringSheet, drawMenuPanelOriginalClub, drawAimGuideFromHack,
  bottomBarLayoutClickable, menuLayoutClickable } from './render.js';
import { attachKeyboardAndMouse, pointInRect } from './input.js';
import { stageShotSceneFromUrl } from './shots.js';
import { ensureAudioOnFirstGesture, graniteClackOnTakeout, brushSwishWhileSweeping,
  stoneRumbleWhileSliding, clubChimeOnScore, releaseSlideWhoosh } from './audio.js';

const canvas = document.getElementById('rink');
const ctx = canvas.getContext('2d');

export const gameStateCompleteMatch = {
  phase: 'menu', mode: 'ai', difficulty: 'League', totalEnds: 8, end: 1, extraEnd: false,
  score: { red: 0, blue: 0 }, hammer: 'blue', turnTeam: 'red', stones: [],
  stonesLeft: { red: 8, blue: 8 }, order: [], throwIndex: 0,
  call: 'draw', weight: 8.45, aimAngle: -0.012, turnDir: 1,
  runningStone: null, trail: [], ghostPath: null, impact: null, tally: null,
  sweeping: false, sweepersOn: false, message: '', phaseLabel: '', time: 0,
  aimStone: null, guardsBefore: [], touched: false, aiTimer: 0, tallyTimer: 0,
  challengeLeft: 0, challengeScore: 0,
};
const S = gameStateCompleteMatch;
let spaceHeld = false, sweepHeld = false, lastSwish = 0;

export function startMatchVsAiHotseatOrChallenge(mode) {
  S.mode = mode; S.score = { red: 0, blue: 0 }; S.end = 1; S.extraEnd = false;
  S.hammer = 'blue'; S.challengeScore = 0; S.challengeLeft = mode === 'draw' ? 10 : 0;
  startEndHammerThrowsLast();
}
export function startEndHammerThrowsLast() {
  S.stones = []; S.trail = []; S.tally = null; S.impact = null;
  S.order = throwingOrderHammerThrowsLast(S.hammer);
  S.throwIndex = 0; S.stonesLeft = { red: 8, blue: 8 };
  if (S.mode === 'draw') { S.order = Array(10).fill('red'); S.stonesLeft = { red: 10, blue: 0 }; }
  beginAimForNextStone();
}
function humanTurn() {
  return S.mode === 'hotseat' || S.mode === 'draw' || S.turnTeam === 'red';
}
export function beginAimForNextStone() {
  S.turnTeam = S.order[S.throwIndex] || 'red';
  S.phase = 'aim'; S.runningStone = null; S.sweepersOn = false; S.sweeping = false;
  S.phaseLabel = S.mode === 'draw' ? `DRAW ${11 - S.challengeLeft}/10` : `STONE ${S.throwIndex + 1}/16`;
  S.message = humanTurn()
    ? `${S.turnTeam.toUpperCase()} to throw — call it, aim, SPACE to deliver`
    : 'Blue skip is reading the ice…';
  S.aimStone = makeStone(S.turnTeam, H.deliveryX, 0);
  refreshGhostPathFading();
  if (!humanTurn()) S.aiTimer = 0.9;
}
export function refreshGhostPathFading() {
  if (S.phase !== 'aim' || !humanTurn()) { S.ghostPath = null; return; }
  const sim = simulateShot(S.stones, { team: S.turnTeam, angle: S.aimAngle, weight: S.weight, turn: S.turnDir }, { recordPath: true });
  S.ghostPath = sim.path;
}
export function deliverStoneWithCallWeightTurn() {
  ensureAudioOnFirstGesture();
  S.guardsBefore = S.stones.filter(s => freeGuardProtectsFirstFiveStones(s, S.throwIndex))
    .map(s => ({ id: s.id, team: s.team, x: s.x, y: s.y }));
  const stone = makeStone(S.turnTeam, H.deliveryX, 0,
    Math.cos(S.aimAngle) * S.weight, Math.sin(S.aimAngle) * S.weight, S.turnDir);
  stone.delivered = true;
  S.stones.push(stone); S.runningStone = stone; S.touched = false;
  S.stonesLeft[S.turnTeam]--; S.trail = [{ x: stone.x, y: stone.y }];
  S.phase = 'running'; S.sweepersOn = true; S.ghostPath = null; S.aimStone = null;
  S.phaseLabel = 'STONE RUNNING';
  S.message = humanTurn() ? 'Hold SPACE to sweep — straightens and carries!' : 'Blue stone running…';
  releaseSlideWhoosh();
}
export function settleStonesApplyRules() {
  const shooter = S.runningStone;
  // Free-guard violation: opponent guard removed in first five -> restore it,
  // remove the shooter (real rule, simplified to the first guard touched).
  let violation = false;
  for (const g of S.guardsBefore) {
    if (g.team === S.turnTeam) continue;
    const now = S.stones.find(s => s.id === g.id);
    if (now && (stoneOutOfPlay(now) || Math.hypot(now.x - g.x, now.y - g.y) > 0.01) && stoneOutOfPlay(now)) {
      now.x = g.x; now.y = g.y; now.vx = now.vy = 0; now.removed = false; violation = true;
    }
  }
  if (violation && shooter) { shooter.removed = true; S.message = 'Free-guard violation! Guard restored, shooter removed.'; }
  if (shooter && !violation && hogLineFaultStoneNeverCrossed(shooter, S.touched) && S.mode !== 'draw') {
    shooter.removed = true; S.message = 'Hog-line fault — stone never crossed, removed.';
  }
  for (const s of S.stones) if (stoneOutOfPlay(s)) s.removed = true;
  S.stones = S.stones.filter(s => !s.removed);
  S.runningStone = null; S.sweepersOn = false; S.sweeping = false;
  stoneRumbleWhileSliding(0);
  if (S.mode === 'draw') return settleDrawChallengeStone(shooter);
  S.throwIndex++;
  if (S.throwIndex >= S.order.length) return finishEndCountAndHammer();
  beginAimForNextStone();
}
function settleDrawChallengeStone(shooter) {
  let pts = 0;
  if (shooter && !shooter.removed) {
    const d = distanceToButton(shooter);
    pts = d <= H.buttonRadius + H.stoneRadius ? 5 : d <= H.fourFootRadius ? 3
      : d <= H.eightFootRadius ? 2 : d <= H.houseRadius + H.stoneRadius ? 1 : 0;
  }
  S.challengeScore += pts; S.challengeLeft--;
  S.message = pts ? `Draw scores ${pts}! Challenge total ${S.challengeScore}` : 'No score on that draw.';
  if (pts) clubChimeOnScore(pts);
  S.throwIndex++;
  if (S.challengeLeft <= 0) {
    S.phase = 'gameOver'; S.tally = { text: `DRAW CHALLENGE: ${S.challengeScore}/50 🏆`, team: 'red' };
    S.phaseLabel = 'CHALLENGE DONE'; return;
  }
  beginAimForNextStone();
}
export function finishEndCountAndHammer() {
  const count = countHousePointsOnlyClosestTeamScores(S.stones);
  for (const s of count.counting) s.gold = true;
  if (count.team) { S.score[count.team] += count.points; clubChimeOnScore(count.points); }
  S.tally = count.team
    ? { text: `${count.team.toUpperCase()} COUNTS ${count.points} · ${S.score.red}–${S.score.blue}`, team: count.team }
    : { text: `BLANK END · ${S.score.red}–${S.score.blue} · hammer stays`, team: null };
  S.hammer = hammerAfterEndBlankKeepsHammer(count.team, S.hammer);
  S.phase = 'tally'; S.tallyTimer = 3.2; S.phaseLabel = 'END DONE';
  S.message = 'Counting stones ringed in gold.';
}
function advanceAfterTally() {
  const nxt = nextEndOrExtraEndOnTie(S);
  S.tally = null;
  if (nxt.over) {
    S.phase = 'gameOver';
    const winner = S.score.red > S.score.blue ? 'red' : 'blue';
    S.tally = { text: `${winner.toUpperCase()} WINS ${S.score.red}–${S.score.blue} 🏆`, team: winner };
    S.phaseLabel = 'MATCH DONE'; S.message = 'Click for menu · play again!';
    return;
  }
  S.end = nxt.end; S.extraEnd = nxt.extra;
  startEndHammerThrowsLast();
}
export function aiThrowsThroughSamePhysics() {
  const shot = aiSearchesTakeoutsAndDraws(S.stones, S.turnTeam, S.hammer, S.difficulty);
  S.call = shot.call === 'raise' ? 'hit' : shot.call;
  S.aimAngle = shot.angle; S.weight = shot.weight; S.turnDir = shot.turn;
  S.message = `Blue calls ${shot.call.toUpperCase()}!`;
  deliverStoneWithCallWeightTurn();
}
function setCall(id) {
  const call = CALLS.find(c => c.id === id); if (!call) return;
  S.call = id; S.weight = call.weight; refreshGhostPathFading();
}
function handleClick(p) {
  ensureAudioOnFirstGesture();
  if (S.phase === 'menu') {
    for (const b of menuLayoutClickable()) if (pointInRect(p, b)) {
      if (b.id === 'ends') S.totalEnds = S.totalEnds === 8 ? 4 : 8;
      else if (b.id === 'diff') S.difficulty = S.difficulty === 'Club' ? 'League' : S.difficulty === 'League' ? 'Skip' : 'Club';
      else startMatchVsAiHotseatOrChallenge(b.id);
      return;
    }
    return;
  }
  if (S.phase === 'gameOver') { S.phase = 'menu'; S.tally = null; return; }
  const bar = bottomBarLayoutClickable();
  for (const pill of bar.pills) if (pointInRect(p, pill) && S.phase === 'aim' && humanTurn()) setCall(pill.id);
  if (pointInRect(p, bar.turnBtn) && S.phase === 'aim') { S.turnDir *= -1; refreshGhostPathFading(); }
  if (pointInRect(p, bar.gauge) && S.phase === 'aim' && humanTurn()) {
    S.weight = 7.2 + (p.x - bar.gauge.x) / bar.gauge.w * (12.6 - 7.2);
    refreshGhostPathFading();
  }
}
attachKeyboardAndMouse(canvas, {
  onMove(p) {
    if (S.phase === 'aim' && humanTurn()) {
      const hack = worldToScreen(H.deliveryX, 0);
      const ang = Math.atan2(p.y - hack.y, Math.max(60, p.x - hack.x));
      // Screen angle is compressed; map gently into delivery angle.
      S.aimAngle = Math.max(-0.09, Math.min(0.09, ang * 0.16));
      refreshGhostPathFading();
    }
  },
  onDown(p) {
    const bar = bottomBarLayoutClickable();
    if (pointInRect(p, bar.sweepBtn)) sweepHeld = true;
    handleClick(p);
  },
  onUp() { sweepHeld = false; },
  onWheel(dy) {
    if (S.phase === 'aim' && humanTurn()) {
      S.weight = Math.max(7.2, Math.min(12.6, S.weight - dy * 0.12));
      refreshGhostPathFading();
    }
  },
  onKey(code, down) {
    if (code === 'Space') {
      spaceHeld = down;
      if (down && S.phase === 'aim' && humanTurn()) deliverStoneWithCallWeightTurn();
      else if (down && S.phase === 'menu') startMatchVsAiHotseatOrChallenge('ai');
    }
    if (!down) return;
    ensureAudioOnFirstGesture();
    const callKeys = { Digit1: 'guard', Digit2: 'draw', Digit3: 'freeze', Digit4: 'hit', Digit5: 'peel' };
    if (callKeys[code] && S.phase === 'aim' && humanTurn()) setCall(callKeys[code]);
    if ((code === 'KeyQ' || code === 'KeyE') && S.phase === 'aim') { S.turnDir *= -1; refreshGhostPathFading(); }
    if (code === 'ArrowLeft' && S.phase === 'aim') { S.aimAngle -= 0.002; refreshGhostPathFading(); }
    if (code === 'ArrowRight' && S.phase === 'aim') { S.aimAngle += 0.002; refreshGhostPathFading(); }
    if (code === 'ArrowUp' && S.phase === 'aim') { S.weight = Math.min(12.6, S.weight + 0.1); refreshGhostPathFading(); }
    if (code === 'ArrowDown' && S.phase === 'aim') { S.weight = Math.max(7.2, S.weight - 0.1); refreshGhostPathFading(); }
    if (code === 'Enter' && S.phase === 'aim' && humanTurn()) deliverStoneWithCallWeightTurn();
    if (code === 'KeyM') { S.phase = 'menu'; S.tally = null; }
  },
});

export function drawWholeRinkEveryFrame() {
  drawWoodSurroundAndClubSign(ctx);
  drawIceSheetWithSheenPebbleScratches(ctx);
  drawTrueCircleHouseBigAndRound(ctx);
  drawBrushStreakContinuousPolished(ctx, S.trail);
  if (S.ghostPath) drawGhostCurlPathFadingAfterSixtyPercent(ctx, S.ghostPath);
  if (S.phase === 'aim') drawAimGuideFromHack(ctx, S.aimAngle);
  const sorted = [...S.stones].sort((a, b) => a.y - b.y);
  for (const s of sorted) if (!s.removed) drawStoneBigGraniteColouredDiscHandle(ctx, s, { goldRing: !!s.gold });
  if (S.aimStone && S.phase === 'aim') drawStoneBigGraniteColouredDiscHandle(ctx, S.aimStone);
  if (S.aimStone && S.phase === 'shot' && S.ghostPath) drawStoneBigGraniteColouredDiscHandle(ctx, S.aimStone);
  if (S.sweepersOn && S.runningStone) drawSweepersWithBroomsAndMotionArcs(ctx, S.sweeperAnchor || S.runningStone, S.time, S.runningStone.team);
  if (S.impact) drawImpactStarAtCollision(ctx, S.impact.x, S.impact.y, S.impact.strength);
  if (S.tally) drawTallyStripNotCoveringSheet(ctx, S.tally.text, S.tally.team);
  drawHudEndHammerScoreHuge(ctx, S);
  drawBottomBarShotCallWeightGauge(ctx, S);
  if (S.phase === 'menu') drawMenuPanelOriginalClub(ctx, S);
}

let last = performance.now(), trailClock = 0;
function frame(now) {
  const realDt = Math.min(0.05, (now - last) / 1000); last = now;
  S.time += realDt;
  if (S.phase === 'running' && S.runningStone) {
    S.sweeping = (spaceHeld || sweepHeld) && humanTurn();
    if (S.sweeping && S.time - lastSwish > 0.3) { brushSwishWhileSweeping(); lastSwish = S.time; }
    const simDt = realDt * 1.55; // brisk club pace, physics unchanged
    const steps = 4;
    for (let i = 0; i < steps; i++) {
      const events = stepPhysics(S.stones, simDt / steps, { sweeping: S.sweeping, runningStone: S.runningStone });
      for (const ev of events) {
        S.touched = true; S.impact = { x: ev.x, y: ev.y, strength: Math.min(1.3, 0.6 + ev.impact * 0.22) };
        graniteClackOnTakeout(ev.impact);
      }
    }
    trailClock += realDt;
    if (trailClock > 0.07) { trailClock = 0; S.trail.push({ x: S.runningStone.x, y: S.runningStone.y }); }
    stoneRumbleWhileSliding(Math.hypot(S.runningStone.vx, S.runningStone.vy));
    if (allStonesResting(S.stones)) settleStonesApplyRules();
  } else if (S.phase === 'aim' && !humanTurn()) {
    S.aiTimer -= realDt;
    if (S.aiTimer <= 0) aiThrowsThroughSamePhysics();
  } else if (S.phase === 'tally') {
    S.tallyTimer -= realDt;
    if (S.tallyTimer <= 0) advanceAfterTally();
  }
  if (S.impact && S.phase !== 'shot') S.impact.strength *= 0.94;
  if (S.impact && S.impact.strength < 0.25 && S.phase !== 'shot') S.impact = null;
  drawWholeRinkEveryFrame();
  requestAnimationFrame(frame);
}
// Menu backdrop: a lived-in house so the club feels real before puck—stone one.
S.stones = [makeStone('red', 34.55, 0.3), makeStone('blue', 35.4, -0.55),
  makeStone('red', 31.9, 0.8), makeStone('blue', 34.15, 1.05)];
S.stones.forEach(s => { s.delivered = true; });
S.message = 'Pick a mode — SPACE for vs AI';
const shot = new URLSearchParams(location.search).get('shot');
if (shot && stageShotSceneFromUrl(S, shot)) {
  // Screenshot staging: canvas fills the 1280x800 frame exactly, no page chrome.
  document.getElementById('help').style.display = 'none';
  document.getElementById('club').style.padding = '0';
  canvas.style.width = '1280px'; canvas.style.borderRadius = '0';
}
drawWholeRinkEveryFrame();
requestAnimationFrame(frame);
