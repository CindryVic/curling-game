// Curling rules: counting the house, the free-guard zone, hog-line faults,
// hammer passing and blank ends. All pure, all shared by game and AI.
import { SHEET, STONE_R, MATCH } from './config.js';
import { distToButton } from './physics.js';

export function inHouse(s) {
  return !s.out && distToButton(s) <= SHEET.houseR + STONE_R;
}
export function inFreeGuardZone(s) {
  return !s.out && s.y - STONE_R > SHEET.hogY && s.y < SHEET.teeY && !inHouse(s);
}

// Who is counting right now, and how many: every stone of the leading team
// closer to the button than the opponent's best stone.
export function countHouse(stones) {
  const live = stones.filter(inHouse).sort((a, b) => distToButton(a) - distToButton(b));
  if (!live.length) return { team: -1, points: 0, counting: [] };
  const team = live[0].team;
  const counting = [];
  for (const s of live) {
    if (s.team !== team) break;
    counting.push(s);
  }
  return { team, points: counting.length, counting };
}

// A delivered stone that never fully crosses the far hog line is removed,
// unless it touched another stone on the way (then play stands).
export function hogFault(delivered, crossedHog, touched) {
  return !delivered.out && !crossedHog && !touched;
}

// During the first five stones of an end, an opponent stone in the free-guard
// zone may not be removed from play. Returns the protected stone or null.
export function freeGuardViolation(before, after, throwingTeam, throwNumber) {
  if (throwNumber > MATCH.freeGuardStones) return null;
  for (const pre of before) {
    if (pre.team === throwingTeam || !inFreeGuardZone(pre)) continue;
    const now = after.find((s) => s.id === pre.id);
    if (!now || now.out) return pre;
  }
  return null;
}

// After an end: the team that did not score takes the hammer (last stone).
// A blank end keeps the hammer where it was.
export function nextHammer(scoringTeam, hammerTeam) {
  if (scoringTeam === -1) return hammerTeam;
  return scoringTeam === hammerTeam ? 1 - hammerTeam : hammerTeam;
}

export function endSummary(stones, hammerTeam) {
  const { team, points, counting } = countHouse(stones);
  return {
    scoringTeam: team,
    points,
    countingIds: counting.map((s) => s.id),
    blank: team === -1,
    hammerNext: nextHammer(team, hammerTeam),
  };
}

// Draw-challenge scoring: closer to the button is worth more, house or not.
export function drawPoints(stone) {
  const d = distToButton(stone);
  if (stone.out) return 0;
  if (d <= 0.3) return 5;
  if (d <= 0.61) return 4;
  if (d <= 1.22) return 3;
  if (d <= SHEET.houseR) return 2;
  if (d <= 2.6) return 1;
  return 0;
}
