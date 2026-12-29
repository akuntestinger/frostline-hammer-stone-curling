// The AI skip. It does not follow a script: for every turn it generates
// candidate shots (draws, guards and take-outs at several weights and
// both turns), simulates each one with the real physics, scores the
// resulting position, and plays the best. Difficulty is execution error,
// not stupidity — a pro skip simply misses by less.

import { HOUSE, SHEET, ICE_FRICTION, clamp, distance } from './config.js';
import { createStone, simulateShot } from './physics.js';
import { scoreEnd, isInHouse, stoneDistanceToButton } from './rules.js';

// How good is this position for `team`? Current points dominate, then
// shot-stone proximity, then guards protecting the house, then the
// danger of leaving the opponent an easy take-out.
export function evaluatePosition(stones, team, context = {}) {
  const result = scoreEnd(stones);
  let value = 0;
  if (result.team === team) value += 14 * result.points;
  if (result.team !== -1 && result.team !== team) value -= 14 * result.points;
  for (const stone of stones) {
    if (!stone.inPlay) continue;
    const dist = stoneDistanceToButton(stone);
    const mine = stone.team === team;
    if (isInHouse(stone)) {
      const closeness = 1 - dist / (HOUSE.radius + 20);
      value += (mine ? 1 : -1) * (1.2 + 3.2 * closeness * closeness);
    } else if (stone.x > SHEET.hogLineX && stone.x < HOUSE.x - 90
      && Math.abs(stone.y - SHEET.centreY) < 95) {
      value += mine ? 0.85 : -0.85; // a guard in front of the house
    }
  }
  // With the hammer and stones running out, blanking to keep hammer is
  // worth a little; without hammer, stealing is worth more.
  if (context.hammer === team && result.team === -1) value += 0.6;
  if (context.stonesLeft !== undefined && context.stonesLeft <= 1
    && result.team === team) value += 2;
  return value;
}

function speedToReach(dist) {
  return Math.sqrt(2 * ICE_FRICTION * Math.max(dist, 10));
}

// Candidate intents: where the stone should finish, or what it should hit.
function candidateTargets(stones, team) {
  const targets = [
    { kind: 'draw', x: HOUSE.x, y: HOUSE.y, pace: 1.0 },
    { kind: 'draw', x: HOUSE.x - 34, y: HOUSE.y - 40, pace: 0.99 },
    { kind: 'draw', x: HOUSE.x - 30, y: HOUSE.y + 46, pace: 0.99 },
    { kind: 'draw', x: HOUSE.x + 42, y: HOUSE.y + 18, pace: 1.01 },
    { kind: 'guard', x: HOUSE.x - 205, y: SHEET.centreY - 14, pace: 1.0 },
    { kind: 'guard', x: HOUSE.x - 178, y: SHEET.centreY + 52, pace: 1.0 },
  ];
  for (const stone of stones) {
    if (stone.inPlay && stone.team !== team && isInHouse(stone)) {
      targets.push({ kind: 'takeout', x: stone.x, y: stone.y, pace: 1.22 });
      targets.push({ kind: 'takeout', x: stone.x, y: stone.y, pace: 1.38 });
    }
  }
  return targets;
}

export function simulateCandidate(stones, team, shot) {
  const stone = createStone(team, SHEET.hackX, SHEET.centreY);
  stone.vx = Math.cos(shot.angle) * shot.weight;
  stone.vy = Math.sin(shot.angle) * shot.weight;
  stone.spin = shot.spinDir * 0.92;
  stone.delivered = true;
  return simulateShot(stones, stone);
}

// Choose a shot by simulating the candidate grid. `errorScale` widens
// the execution error for a club-level skip.
export function chooseAiShotBySimulation(game, random = Math.random) {
  const team = game.turn;
  const context = {
    hammer: game.hammer,
    stonesLeft: 8 - game.thrown[team],
  };
  let best = null;
  for (const target of candidateTargets(game.stones, team)) {
    const dist = distance(SHEET.hackX, SHEET.centreY, target.x, target.y);
    const baseAngle = Math.atan2(target.y - SHEET.centreY, target.x - SHEET.hackX);
    for (const spinDir of [1, -1]) {
      // Aim wide on the side opposite the curl, like a real skip calls it.
      for (const wide of [26, 40, 54]) {
        for (const pace of [0.985, 1.0, 1.02]) {
          const shot = {
            angle: baseAngle - spinDir * Math.atan2(wide, dist),
            weight: clamp(speedToReach(dist) * target.pace * pace, 175, 540),
            spinDir,
          };
          const sim = simulateCandidate(game.stones, team, shot);
          let value = evaluatePosition(sim.stones, team, context);
          if (!sim.delivered.inPlay) value -= 2.5; // rolled out: wasted stone
          if (!best || value > best.value) best = { shot, value, kind: target.kind };
        }
      }
    }
  }
  // Human error: the skip calls the right shot and misses by a little.
  const errorScale = game.aiLevel === 'pro' ? 0.35 : 1;
  const gauss = () => (random() + random() + random() - 1.5) / 1.5;
  best.shot.angle += gauss() * 0.011 * errorScale;
  best.shot.weight = clamp(best.shot.weight * (1 + gauss() * 0.028 * errorScale), 175, 540);
  return best;
}
