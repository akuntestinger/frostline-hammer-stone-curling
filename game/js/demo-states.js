// Quick scenarios: real, reachable game states used by the menu's
// "Hammer last stone" mode and by the ?shot=1..4 screenshot states.
// Every stone below sits where the physics could have left it; nothing
// is composited or faked for the camera.

import { HOUSE, SHEET, seededRandom } from './config.js';
import { createStone } from './physics.js';
import { createMatch } from './match-state.js';
import { makeFrostBurst } from './render-sheet.js';

function placedStone(team, x, y, handleAngle = 0.4) {
  const stone = createStone(team, x, y);
  stone.handleAngle = handleAngle;
  return stone;
}

function endScoresFrom(ember, north) {
  return ember.map((points, i) => ({ points: [points, north[i]] }));
}

// End 6, Emberfox down to the hammer stone, Northlight sitting shot.
// This is the menu quick scenario; the cover screenshot freezes the
// same end a few seconds later, mid-sweep.
export function quickScenarioHammerLastStone() {
  const game = createMatch({ mode: 'ai', totalEnds: 8 });
  game.screen = 'play';
  game.end = 6;
  game.hammer = 0;
  game.scores = [5, 4];
  game.endScores = endScoresFrom([0, 2, 0, 1, 2], [1, 0, 2, 1, 0]);
  game.thrown = [7, 8];
  game.turn = 0;
  game.phase = 'aim';
  game.stones = [
    placedStone(1, 828, 422, 0.9), // Northlight shot stone, near button
    placedStone(0, 780, 480, 2.1), // Emberfox counting second
    placedStone(1, 872, 488, 1.4),
    placedStone(0, 746, 396, 0.2),
    placedStone(1, 624, 386, 2.8), // Northlight guard
    placedStone(0, 652, 500, 1.1), // Emberfox guard
    placedStone(1, 902, 402, 0.6),
  ];
  game.message = 'HAMMER STONE — draw inside the teal stone!';
  game.messageUntil = 4;
  return game;
}

function curvedTrail(fromX, fromY, controlX, controlY, toX, toY, steps = 42) {
  const points = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = (1 - t) * (1 - t) * fromX + 2 * (1 - t) * t * controlX + t * t * toX;
    const y = (1 - t) * (1 - t) * fromY + 2 * (1 - t) * t * controlY + t * t * toY;
    points.push({ x, y });
  }
  return points;
}

// Screenshot 1 (cover): the hammer stone running, sweepers working.
function scenarioMidSweep() {
  const game = quickScenarioHammerLastStone();
  game.phase = 'sliding';
  game.thrown = [8, 8];
  const stone = placedStone(0, 562, 468, 1.9);
  stone.vx = 218;
  stone.vy = -21;
  stone.spin = 0.92;
  stone.delivered = true;
  game.stones.push(stone);
  game.shotTrail = curvedTrail(SHEET.hackX, SHEET.centreY, 330, 498, 562, 468);
  game.brushTrail = curvedTrail(300, 478, 470, 500, 606, 462);
  game.sweep = { active: true, quality: 0.92, stamina: 63 };
  game.message = '';
  game.messageUntil = 0;
  game.time = 12.35; // fixed brush-stroke phase for a stable render
  return game;
}

// Screenshot 2: aiming the draw, curl arc bending toward the button.
function scenarioAimingTheDraw() {
  const game = createMatch({ mode: 'ai', totalEnds: 8 });
  game.screen = 'play';
  game.end = 2;
  game.hammer = 1;
  game.scores = [1, 0];
  game.endScores = endScoresFrom([1], [0]);
  game.thrown = [2, 2];
  game.turn = 0;
  game.phase = 'aim';
  game.stones = [
    placedStone(0, 612, 398, 0.7), // Emberfox guard
    placedStone(1, 840, 454, 2.4), // Northlight in the house
    placedStone(0, 768, 400, 1.6),
    placedStone(1, 638, 526, 0.1), // Northlight guard
  ];
  // In-turn: aim below the button and let the curl climb back.
  game.aim = { angle: Math.atan2(38, HOUSE.x - SHEET.hackX), weight: 318, spinDir: -1 };
  game.ghostTrail = [];
  return game;
}

// Screenshot 3: the take-out, seen through the house camera.
function scenarioTakeoutHouseCam() {
  const game = createMatch({ mode: 'ai', totalEnds: 8 });
  game.screen = 'play';
  game.end = 5;
  game.hammer = 1;
  game.scores = [3, 4];
  game.endScores = endScoresFrom([0, 2, 0, 1], [1, 0, 2, 1]);
  game.thrown = [6, 5];
  game.turn = 0;
  game.phase = 'sliding';
  game.houseZoom = true;
  const shooter = placedStone(0, 774, 437, 2.9);
  shooter.vx = 238;
  shooter.vy = 14;
  shooter.spin = -0.92;
  shooter.delivered = true;
  const struck = placedStone(1, 811, 441, 0.5);
  struck.vx = 196;
  struck.vy = 9;
  game.stones = [
    struck,
    placedStone(0, 738, 524, 1.2),
    placedStone(1, 888, 390, 2.2),
    placedStone(0, 866, 512, 0.3),
    placedStone(1, 716, 372, 1.8),
    shooter,
  ];
  game.shotTrail = curvedTrail(SHEET.hackX, SHEET.centreY, 430, 468, 774, 437);
  game.brushTrail = curvedTrail(520, 462, 660, 458, 812, 430, 26);
  const burst = makeFrostBurst(793, 439, 1, seededRandom(7));
  for (const p of burst.particles) { p.x += p.vx * 0.16; p.y += p.vy * 0.16; p.r += 1.2; p.life = 0.95; }
  game.frostBursts = [burst];
  game.aim = { angle: 0.01, weight: 432, spinDir: -1 };
  game.message = 'TAKEOUT!';
  game.messageUntil = 99;
  game.time = 30;
  return game;
}

// Screenshot 4: final end scored, counting stones ringed in gold.
function scenarioFinalEndScoring() {
  const game = createMatch({ mode: 'ai', totalEnds: 8 });
  game.screen = 'matchEnd';
  game.end = 8;
  game.hammer = 1; // hammer has passed to Northlight
  game.scores = [7, 5];
  game.endScores = endScoresFrom(
    [0, 2, 0, 1, 2, 0, 0, 2],
    [1, 0, 2, 1, 0, 1, 0, 0],
  );
  game.thrown = [8, 8];
  game.turn = 0;
  game.phase = 'aim';
  const countingA = placedStone(0, 800, 427, 1.0);
  const countingB = placedStone(0, 848, 468, 2.6);
  game.stones = [
    countingA,
    countingB,
    placedStone(1, 878, 418, 0.4), // Northlight's best — beaten twice
    placedStone(1, 740, 494, 1.9),
    placedStone(0, 908, 502, 0.8),
    placedStone(1, 634, 404, 2.3), // guard
    placedStone(0, 668, 498, 1.5), // guard
  ];
  game.countingIds = [countingA.id, countingB.id];
  game.lastEndResult = { team: 0, points: 2, countingIds: game.countingIds };
  game.winner = 0;
  return game;
}

export function applyScreenshotScenario(n) {
  if (n === 1) return scenarioMidSweep();
  if (n === 2) return scenarioAimingTheDraw();
  if (n === 3) return scenarioTakeoutHouseCam();
  if (n === 4) return scenarioFinalEndScoring();
  return null;
}
