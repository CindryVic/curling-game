// Sheet geometry and tuning for House & Hammer, in canvas pixels.
// The sheet runs left (hack) to right (house), seen from above.
export const VIEW = { width: 1280, height: 720 };
export const SHEET = {
  left: 70, right: 1210, top: 150, bottom: 610,
  hackX: 150, hogNearX: 330, hogFarX: 930,
  teeX: 1030, teeY: 380, houseOuter: 118,
  backX: 1158, centreY: 380,
};
export const STONE_R = 17;
export const STONES_PER_END = 8;
export const TEAMS = [
  { id: 0, name: 'Ember', short: 'EMB', color: '#e2483d', dark: '#8f231c', light: '#ffb3ab' },
  { id: 1, name: 'Fjord', short: 'FJO', color: '#2f7fd0', dark: '#174a7d', light: '#a9d4ff' },
];
// Weight is a 0..100 dial; it maps to a launch speed in px/s.
export const WEIGHT = { minSpeed: 210, maxSpeed: 640, draw: 51, guard: 38, takeout: 74 };
export const ICE = {
  friction: 104,         // px/s^2 rolling deceleration
  sweptFriction: 84,     // while the brush is down in front of the stone
  curlAccel: 9,          // lateral px/s^2 at full spin, grows as stone slows
  sweptCurlFactor: 0.45, // sweeping straightens the line
  restitution: 0.94,     // stone-on-stone bounciness
  stopSpeed: 7,
};
export const MODES = [
  { id: 'ai-easy', label: 'Vs AI · Club', aiSkill: 0.45 },
  { id: 'ai-hard', label: 'Vs AI · Skip', aiSkill: 0.92 },
  { id: '2p', label: '2 Players', aiSkill: 0 },
];
export const END_CHOICES = [1, 3, 5];
