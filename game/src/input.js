// Keyboard and mouse vocabulary for the sheet: aim, weight, turn, throw,
// sweep. main.js owns what each verb does; this file only names the keys.
export const KEYS = {
  aimLeft: ['ArrowLeft', 'a', 'A'],
  aimRight: ['ArrowRight', 'd', 'D'],
  weightUp: ['ArrowUp', 'w', 'W'],
  weightDown: ['ArrowDown', 's', 'S'],
  turnLeft: ['q', 'Q'],
  turnRight: ['e', 'E'],
  throwOrSweep: [' ', 'Enter'],
  ghost: ['p', 'P'],
  fast: ['f', 'F'],
  mute: ['m', 'M'],
  help: ['h', 'H'],
  restart: ['r', 'R'],
};

export function keyAction(key) {
  for (const [action, keys] of Object.entries(KEYS)) {
    if (keys.includes(key)) return action;
  }
  return null;
}

export function clampAim(aimX) {
  return Math.max(-2.2, Math.min(2.2, aimX));
}
export function clampWeight(speed) {
  return Math.max(3.1, Math.min(6.2, speed));
}
