// Stone physics: ice friction, the late-breaking curl, sweeping and
// elastic stone-on-stone collisions, integrated at a fixed substep so a
// hard take-out can never tunnel through a stone in the house.

import {
  SHEET, STONE_RADIUS, ICE_FRICTION, CURL_BASE, CURL_LATE,
  RESTITUTION, STOP_SPEED, clamp,
} from './config.js';

let nextStoneId = 1;

export function createStone(team, x, y) {
  return {
    id: nextStoneId++,
    team,
    x, y,
    vx: 0, vy: 0,
    spin: 0, // signed: + curls one way, - the other; set at delivery
    handleAngle: 0, // visual rotation of the handle
    inPlay: true,
    delivered: false, // true for the stone currently being thrown
    touchedStone: false, // has this delivery made contact yet?
  };
}

export function cloneStones(stones) {
  return stones.map((s) => ({ ...s }));
}

export function stoneSpeed(stone) {
  return Math.hypot(stone.vx, stone.vy);
}

export function isStoneAtRest(stone) {
  return stoneSpeed(stone) <= STOP_SPEED;
}

export function allStonesAtRest(stones) {
  return stones.every((s) => !s.inPlay || isStoneAtRest(s));
}

// How sweeping changes the ice under the delivered stone: hard sweeping
// melts a film of water, so friction drops (the stone travels farther)
// and the curl is held off (the line stays straighter). Quality is
// 0..1 from the player's brush work; see sweepInputQuality in input.js.
export function sweepEffect(quality) {
  const q = clamp(quality, 0, 1);
  return {
    frictionScale: 1 - 0.46 * q,
    curlScale: 1 - 0.68 * q,
  };
}

// Lateral acceleration from the stone's rotation. A curling stone runs
// nearly straight at speed and bends harder as it slows, which is what
// makes draw weight and turn choice matter near the house.
export function applyCurl(stone, dt, curlScale) {
  const speed = stoneSpeed(stone);
  if (speed < 1 || stone.spin === 0) return;
  const slowFactor = clamp(1 - speed / 560, 0, 1);
  const lateral = stone.spin * (CURL_BASE + CURL_LATE * slowFactor * slowFactor) * curlScale;
  // Perpendicular to travel, on the side the spin turns toward.
  const px = -stone.vy / speed;
  const py = stone.vx / speed;
  stone.vx += px * lateral * dt;
  stone.vy += py * lateral * dt;
}

function applyIceFriction(stone, dt, frictionScale) {
  const speed = stoneSpeed(stone);
  if (speed === 0) return;
  const decel = ICE_FRICTION * frictionScale;
  const next = speed - decel * dt;
  if (next <= STOP_SPEED) {
    stone.vx = 0;
    stone.vy = 0;
    return;
  }
  const scale = next / speed;
  stone.vx *= scale;
  stone.vy *= scale;
}

// Equal-mass elastic collision with a little energy loss. The struck
// stone takes the normal component of the incoming velocity (that is
// what makes take-outs, raises and ricochets emerge from the physics),
// and a whisper of spin transfers across the contact.
export function resolveStoneCollision(a, b, events) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const minDist = STONE_RADIUS * 2;
  const distSq = dx * dx + dy * dy;
  if (distSq === 0 || distSq >= minDist * minDist) return false;
  const dist = Math.sqrt(distSq);
  const nx = dx / dist;
  const ny = dy / dist;
  // Separate the overlap so stones never interpenetrate visually.
  const overlap = (minDist - dist) / 2;
  a.x -= nx * overlap;
  a.y -= ny * overlap;
  b.x += nx * overlap;
  b.y += ny * overlap;
  const relNormal = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
  if (relNormal <= 0) return false; // already separating
  const impulse = ((1 + RESTITUTION) / 2) * relNormal;
  a.vx -= impulse * nx;
  a.vy -= impulse * ny;
  b.vx += impulse * nx;
  b.vy += impulse * ny;
  const spinTransfer = clamp(relNormal / 900, 0, 0.35);
  b.spin = clamp(b.spin + a.spin * spinTransfer, -1, 1);
  a.touchedStone = true;
  b.touchedStone = true;
  if (events) {
    events.push({
      type: 'collision',
      x: a.x + nx * STONE_RADIUS,
      y: a.y + ny * STONE_RADIUS,
      strength: clamp(relNormal / 420, 0, 1),
      team: a.team,
      struckTeam: b.team,
    });
  }
  return true;
}

export function isOutOfPlay(stone) {
  return (
    stone.x - STONE_RADIUS > SHEET.backLineX ||
    stone.y - STONE_RADIUS < SHEET.top - 6 ||
    stone.y + STONE_RADIUS > SHEET.bottom + 6 ||
    stone.x + STONE_RADIUS < SHEET.left - 30
  );
}

// Advance every stone by dt. options.sweepQuality applies to the
// delivered stone only; options.events collects collisions for sound
// and frost bursts. Returns the events array.
export function stepPhysics(stones, dt, options = {}) {
  const events = options.events || null;
  const sweep = sweepEffect(options.sweepQuality || 0);
  for (const stone of stones) {
    if (!stone.inPlay || isStoneAtRest(stone)) continue;
    const isDelivered = stone.delivered;
    applyCurl(stone, dt, isDelivered ? sweep.curlScale : 1);
    applyIceFriction(stone, dt, isDelivered ? sweep.frictionScale : 1);
    stone.x += stone.vx * dt;
    stone.y += stone.vy * dt;
    stone.handleAngle += stone.spin * dt * 0.9;
    if (isOutOfPlay(stone)) {
      stone.inPlay = false;
      stone.vx = 0;
      stone.vy = 0;
      if (events) events.push({ type: 'out', x: stone.x, y: stone.y, team: stone.team });
    }
  }
  for (let i = 0; i < stones.length; i++) {
    if (!stones[i].inPlay) continue;
    for (let j = i + 1; j < stones.length; j++) {
      if (!stones[j].inPlay) continue;
      resolveStoneCollision(stones[i], stones[j], events);
    }
  }
  return events;
}

// Run a cloned position to rest with no sweeping. The AI skip and the
// aim-arc preview both plan with exactly the physics the real shot uses.
export function simulateShot(stones, delivered, maxSeconds = 14) {
  const sim = cloneStones(stones);
  const shot = { ...delivered };
  sim.push(shot);
  const dt = 1 / 120;
  const path = [{ x: shot.x, y: shot.y }];
  let t = 0;
  while (t < maxSeconds && !allStonesAtRest(sim)) {
    stepPhysics(sim, dt);
    t += dt;
    if (path.length < 400 && Math.round(t / dt) % 6 === 0) {
      path.push({ x: shot.x, y: shot.y });
    }
  }
  path.push({ x: shot.x, y: shot.y });
  return { stones: sim, delivered: shot, path };
}
