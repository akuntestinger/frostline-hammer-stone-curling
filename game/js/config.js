// FROSTLINE — Hammer Stone: shared constants for the sheet, the house,
// the two teams and the match. Everything is in logical pixels on a
// 1280x800 canvas; the sheet runs horizontally, hack on the left,
// house on the right, scoreboard rail on the far right.

export const VIEW = { width: 1280, height: 800 };

export const SHEET = {
  left: 36,
  right: 988,
  top: 104,
  bottom: 776,
  centreY: 440,
  hackX: 118, // delivery point
  hogLineX: 548, // a delivered stone must cross this line
  backLineX: 962, // fully past this line a stone is out of play
};

export const HOUSE = {
  x: 812,
  y: SHEET.centreY,
  radius: 146, // 12-foot ring, drawn 292px across
  rings: [
    { radius: 146, fill: '#0e7c86' }, // outer ring, Northlight teal
    { radius: 108, fill: '#f4f8f7' }, // 8-foot, ice white
    { radius: 70, fill: '#d93a1e' }, // 4-foot, Emberfox vermillion
    { radius: 30, fill: '#f4f8f7' }, // button
  ],
};

export const STONE_RADIUS = 19;
export const STONES_PER_TEAM = 8;

// Ice physics, tuned so a draw to the button travels about four seconds.
export const ICE_FRICTION = 72; // px/s^2 of deceleration on clean ice
export const CURL_BASE = 2.2; // lateral accel at full speed
export const CURL_LATE = 11.5; // extra lateral accel as the stone dies
export const RESTITUTION = 0.92; // stone-on-stone bounce
export const STOP_SPEED = 4; // below this a stone is at rest

// Delivery weight is the stone's starting speed in px/s. The meter zones
// are calibrated by simulating unswept deliveries from the hack: below
// hogTop the stone stops short of the hog line and is removed, guard
// weight crosses the hog line and stops in front of the house, draw
// weight stops inside the house, and take-out weight arrives hard enough
// to remove a stone sitting on the button.
export const WEIGHT = { min: 170, max: 545, hogTop: 244, guardTop: 277, drawTop: 353 };

export const TEAMS = [
  {
    id: 0,
    name: 'EMBERFOX',
    short: 'EMB',
    colour: '#e8451f',
    dark: '#a82a10',
    light: '#ff8a5c',
    jacket: '#c93a17',
  },
  {
    id: 1,
    name: 'NORTHLIGHT',
    short: 'NOR',
    colour: '#0e9aa7',
    dark: '#075e66',
    light: '#5fd4dd',
    jacket: '#0b7d88',
  },
];

export const MATCH = {
  defaultEnds: 8,
  endChoices: [4, 8, 10],
  aiTeam: 1, // in solo mode the human skips Emberfox
};

// Deterministic RNG (mulberry32) so ice texture, frost sparkle and the
// screenshot scenarios render identically on every machine.
export function seededRandom(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function clamp(value, lo, hi) {
  return value < lo ? lo : value > hi ? hi : value;
}

export function distance(x1, y1, x2, y2) {
  return Math.hypot(x2 - x1, y2 - y1);
}
