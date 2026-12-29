// Match and end state: who throws, how many stones are left, what the
// scoreboard says. Rendering and input read this state; they never own it.

import { HOUSE, SHEET, STONES_PER_TEAM, WEIGHT } from './config.js';
import { createStone } from './physics.js';
import { firstThrower, scoreEnd, nextHammer } from './rules.js';

export function createMatch(options = {}) {
  return {
    screen: 'menu', // menu | play | endScore | matchEnd
    mode: options.mode || 'ai', // ai | hotseat
    totalEnds: options.totalEnds || 8,
    aiLevel: options.aiLevel || 'club', // club | pro
    end: 1,
    hammer: 1, // Northlight starts with hammer; the human throws first
    scores: [0, 0],
    endScores: [], // [{ points: [a, b] }] per finished end
    stones: [],
    thrown: [0, 0],
    turn: 0,
    phase: 'aim', // aim | sliding | replay
    aim: defaultAim(),
    sweep: { active: false, quality: 0, stamina: 100 },
    brushTrail: [], // frost ribbon left by the sweepers
    shotTrail: [], // path of the stone in flight
    ghostTrail: [], // path of the previous shot, shown while aiming
    replayFrames: [],
    replayIndex: 0,
    message: '',
    messageUntil: 0,
    lastEndResult: null,
    countingIds: [],
    frostBursts: [],
    paused: false,
    help: false,
    muted: false,
    houseZoom: false,
    time: 0,
    aiThinkUntil: 0,
    winner: -1,
    extraEnd: false,
  };
}

export function defaultAim() {
  // Point a touch wide of the button; the curl brings it back.
  const angle = Math.atan2(HOUSE.y - 34 - SHEET.centreY, HOUSE.x - SHEET.hackX);
  return { angle, weight: 312, spinDir: 1 };
}

export function createEnd(game) {
  game.stones = [];
  game.thrown = [0, 0];
  game.turn = firstThrower(game.hammer);
  game.phase = 'aim';
  game.brushTrail = [];
  game.shotTrail = [];
  game.ghostTrail = [];
  game.countingIds = [];
  game.lastEndResult = null;
  game.sweep = { active: false, quality: 0, stamina: 100 };
  game.aim = defaultAim();
  return game;
}

export function stonesRemaining(game, team) {
  return STONES_PER_TEAM - game.thrown[team];
}

export function isEndComplete(game) {
  return game.thrown[0] >= STONES_PER_TEAM && game.thrown[1] >= STONES_PER_TEAM;
}

export function isAiTurn(game) {
  return game.mode === 'ai' && game.turn === 1 && game.screen === 'play';
}

// Launch the current team's stone from the hack with the chosen aim.
export function deliverStone(game, shot) {
  const stone = createStone(game.turn, SHEET.hackX, SHEET.centreY);
  stone.vx = Math.cos(shot.angle) * shot.weight;
  stone.vy = Math.sin(shot.angle) * shot.weight;
  stone.spin = shot.spinDir * 0.92;
  stone.delivered = true;
  game.stones.push(stone);
  game.thrown[game.turn] += 1;
  game.phase = 'sliding';
  game.shotTrail = [{ x: stone.x, y: stone.y }];
  game.brushTrail = [];
  game.sweep.stamina = 100;
  game.replayFrames = [];
  return stone;
}

// After every stone rests: either hand the turn over, or score the end.
export function applyShotResult(game) {
  for (const stone of game.stones) stone.delivered = false;
  game.ghostTrail = game.shotTrail;
  if (isEndComplete(game)) {
    return finishEnd(game);
  }
  game.turn = game.turn === 0 ? 1 : 0;
  game.phase = 'aim';
  game.aim = defaultAim();
  return null;
}

export function finishEnd(game) {
  const result = scoreEnd(game.stones);
  game.lastEndResult = result;
  game.countingIds = result.countingIds;
  const points = [0, 0];
  if (result.team >= 0) {
    points[result.team] = result.points;
    game.scores[result.team] += result.points;
  }
  game.endScores.push({ points });
  game.hammer = nextHammer(game.hammer, result);
  if (game.end >= game.totalEnds) {
    if (game.scores[0] === game.scores[1]) {
      // Tied match: one extra end decides it, hammer rules still apply.
      game.totalEnds += 1;
      game.extraEnd = true;
      game.screen = 'endScore';
    } else {
      game.winner = game.scores[0] > game.scores[1] ? 0 : 1;
      game.screen = 'matchEnd';
    }
  } else {
    game.screen = 'endScore';
  }
  return result;
}

export function advanceToNextEnd(game) {
  game.end += 1;
  game.screen = 'play';
  return createEnd(game);
}

export function weightZone(weight) {
  if (weight < WEIGHT.hogTop) return 'HOG';
  if (weight < WEIGHT.guardTop) return 'GUARD';
  if (weight < WEIGHT.drawTop) return 'DRAW';
  return 'TAKEOUT';
}
