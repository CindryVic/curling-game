// House & Hammer — sheet geometry, teams and tuning in one place.
// The sheet is drawn left (hack) to right (house) on a 1280x720 canvas.
export const W = 1280;
export const H = 720;
export const SHEET = { x: 56, y: 118, w: 1168, h: 512 };
export const HACK = { x: 150, y: 374 };
export const HOUSE = { x: 1024, y: 374, r12: 112, r8: 76, r4: 40, button: 15 };
export const HOG_X = 786;          // far hog line: a stone must fully cross it
export const TEE_X = HOUSE.x;
export const BACK_X = 1168;        // back line
export const STONE_R = 13;
export const STONES_PER_END = 8;   // per team, alternating
export const FRICTION = 54;        // px/s^2 of ice deceleration, unswept
export const CURL_K = 7.2;         // lateral curl acceleration at draw weight
export const SWEEP_FRICTION = 0.52;
export const SWEEP_CURL = 0.42;
export const TEAMS = [
  { id: 0, name: 'CRIMSON', short: 'CRI', handle: '#d7263d', dark: '#8f1626', light: '#ff8fa3' },
  { id: 1, name: 'AZURE', short: 'AZU', handle: '#1769c9', dark: '#0d3f7d', light: '#8fc7ff' },
];
export const DIFFICULTIES = {
  club: { label: 'CLUB', angleErr: 0.011, weightErr: 0.045, sweepSkill: 0.35 },
  pro: { label: 'PRO', angleErr: 0.009, weightErr: 0.035, sweepSkill: 0.65 },
  world: { label: 'WORLD', angleErr: 0.003, weightErr: 0.014, sweepSkill: 0.9 },
};
// Weight presets: launch speed in px/s for each named shot.
export const WEIGHTS = {
  guard: { label: 'GUARD', speed: 284 },
  draw: { label: 'DRAW', speed: 316 },
  freeze: { label: 'FREEZE', speed: 324 },
  takeout: { label: 'TAKEOUT', speed: 505 },
  peel: { label: 'PEEL', speed: 575 },
};
export function distToButton(s) {
  return Math.hypot(s.x - HOUSE.x, s.y - HOUSE.y);
}
export function inHouse(s) {
  return distToButton(s) <= HOUSE.r12 + STONE_R;
}
export function inFreeGuardZone(s) {
  return s.x > HOG_X && s.x < TEE_X && !inHouse(s) &&
    s.y > SHEET.y + STONE_R && s.y < SHEET.y + SHEET.h - STONE_R;
}
