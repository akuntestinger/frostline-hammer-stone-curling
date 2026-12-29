// The scoring rules of curling, kept separate from physics and rendering
// so they can be unit-tested headlessly: only the team with the stone
// closest to the button scores, one point per stone closer than the
// opponent's best, and the hammer passes to the team that did not score.

import { HOUSE, SHEET, STONE_RADIUS, distance } from './config.js';

export function stoneDistanceToButton(stone) {
  return distance(stone.x, stone.y, HOUSE.x, HOUSE.y);
}

// A stone counts if any part of it touches the outer ring.
export function isInHouse(stone) {
  return stone.inPlay && stoneDistanceToButton(stone) <= HOUSE.radius + STONE_RADIUS;
}

export function crossedHogLine(stone) {
  return stone.x + STONE_RADIUS >= SHEET.hogLineX;
}

// Score a finished end. Returns { team, points, countingIds } where team
// is -1 for a blank end (nobody in the house, or an exact tie for shot
// stone, which scores nothing in real curling).
export function scoreEnd(stones) {
  const inHouse = stones
    .filter(isInHouse)
    .map((s) => ({ stone: s, dist: stoneDistanceToButton(s) }))
    .sort((a, b) => a.dist - b.dist);
  if (inHouse.length === 0) return { team: -1, points: 0, countingIds: [] };
  const best = inHouse[0];
  const tied = inHouse.length > 1 && Math.abs(inHouse[1].dist - best.dist) < 0.01
    && inHouse[1].stone.team !== best.stone.team;
  if (tied) return { team: -1, points: 0, countingIds: [] };
  const opponentBest = inHouse.find((e) => e.stone.team !== best.stone.team);
  const limit = opponentBest ? opponentBest.dist : Infinity;
  const counting = inHouse.filter(
    (e) => e.stone.team === best.stone.team && e.dist < limit,
  );
  return {
    team: best.stone.team,
    points: counting.length,
    countingIds: counting.map((e) => e.stone.id),
  };
}

// The hammer (last stone of the end) goes to the team that did not
// score. After a blank end the hammer stays where it was.
export function nextHammer(currentHammer, endResult) {
  if (endResult.team === -1 || endResult.points === 0) return currentHammer;
  return endResult.team === 0 ? 1 : 0;
}

// Who throws first in an end: always the team without the hammer.
export function firstThrower(hammer) {
  return hammer === 0 ? 1 : 0;
}

// A delivered stone that stops short of the hog line without touching
// another stone is removed, exactly as in the real game.
export function isHogLineViolation(stone) {
  return stone.delivered && !stone.touchedStone && !crossedHogLine(stone);
}
