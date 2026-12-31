// Button & Broom — sheet geometry, teams and shot weights in one place.
// Coordinates are metres on a compressed sheet: x across (-2.375..2.375),
// y down-sheet from the hack (0) toward the far house. The tee is the button.

export const SHEET = {
  halfWidth: 2.375,
  hackY: 0,
  hogY: 16.0,          // far hog line: a delivered stone must cross it fully
  teeY: 22.4,          // button / tee line
  backY: 24.35,        // back line: stones fully past it are out
  houseR: 1.83,        // 12-foot ring
  rings: [1.83, 1.22, 0.61, 0.15],
  guardZoneTop: 22.4,  // free-guard zone runs hog line -> tee line, outside house
};

export const STONE_R = 0.22; // a touch large so handles read from above

export const TEAMS = [
  { id: 0, name: 'Ember', short: 'EMB', handle: '#c62f3b', handleDark: '#7e1620', soft: '#f3c1c5' },
  { id: 1, name: 'Honey', short: 'HON', handle: '#e9a13b', handleDark: '#96600f', soft: '#f7dfae' },
];

export const WEIGHTS = [
  { id: 'guard', label: 'Guard', speed: 3.55, hint: 'stops in front of the house' },
  { id: 'draw', label: 'Draw', speed: 3.95, hint: 'slides to the button' },
  { id: 'freeze', label: 'Freeze', speed: 4.12, hint: 'taps up and stays' },
  { id: 'hit', label: 'Hit', speed: 4.85, hint: 'removes a stone, shooter rolls' },
  { id: 'peel', label: 'Peel', speed: 5.9, hint: 'removes a guard, shooter leaves' },
];

export const PHYSICS = {
  friction: 0.34,       // m/s^2 on unswept ice
  sweptFriction: 0.72,  // multiplier while the brooms are down
  curl: 0.052,          // lateral accel scale; grows as the stone slows
  sweptCurl: 0.62,      // sweeping straightens the line
  restitution: 0.93,
  stopSpeed: 0.035,
  spinRate: 0.55,       // handle rotation, rad/s per unit of turn
};

export const MATCH = {
  ends: 4,
  stonesPerEnd: 8,      // per team, alternating
  freeGuardStones: 5,   // first five stones of the end are protected guards
  drawChallengeStones: 6,
};
