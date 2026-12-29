// Drawing the rink: an aurora night sheet pre-rendered once to an
// offscreen canvas, then stones, sweepers, brush trails and the aim arc
// drawn live from game state every frame.

import {
  VIEW, SHEET, HOUSE, STONE_RADIUS, TEAMS, seededRandom, clamp,
} from './config.js';

export function drawHouseRings(ctx, cx, cy, scale = 1) {
  for (const ring of HOUSE.rings) {
    ctx.beginPath();
    ctx.arc(cx, cy, ring.radius * scale, 0, Math.PI * 2);
    ctx.fillStyle = ring.fill;
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(cx, cy, HOUSE.radius * scale, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(20,50,60,0.35)';
  ctx.lineWidth = Math.max(1, 2 * scale);
  ctx.stroke();
  // Button cross.
  ctx.strokeStyle = 'rgba(20,50,60,0.55)';
  ctx.lineWidth = Math.max(1, 2.5 * scale);
  const arm = 16 * scale;
  ctx.beginPath();
  ctx.moveTo(cx - arm, cy); ctx.lineTo(cx + arm, cy);
  ctx.moveTo(cx, cy - arm); ctx.lineTo(cx, cy + arm);
  ctx.stroke();
}

function drawPine(ctx, x, y, h, colour) {
  ctx.fillStyle = colour;
  for (let i = 0; i < 3; i++) {
    const w = h * (0.42 - i * 0.1);
    const ty = y - h * (0.32 * i);
    ctx.beginPath();
    ctx.moveTo(x - w / 2, ty);
    ctx.lineTo(x + w / 2, ty);
    ctx.lineTo(x, ty - h * 0.42);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillRect(x - 2, y, 4, h * 0.14);
}

// The static rink: night sky, aurora, boards, pebbled ice, painted
// lines and the house. Pre-rendered so the frame loop stays cheap and
// the screenshot PNG stays small (flat areas, sparse texture).
export function prerenderBackground() {
  const canvas = document.createElement('canvas');
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  const ctx = canvas.getContext('2d');
  const rand = seededRandom(20261228);

  // Night surround.
  ctx.fillStyle = '#0a1a2e';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Aurora ribbons across the top strip only, never over the ice.
  const aurora = ['rgba(46,224,178,0.20)', 'rgba(64,180,255,0.16)', 'rgba(150,110,255,0.12)'];
  aurora.forEach((colour, band) => {
    ctx.beginPath();
    for (let x = 0; x <= VIEW.width; x += 32) {
      const y = 10 + band * 16 + Math.sin(x / 190 + band * 1.7) * 13;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    for (let x = VIEW.width; x >= 0; x -= 32) {
      const y = 34 + band * 16 + Math.sin(x / 190 + band * 1.7) * 13;
      ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = colour;
    ctx.fill();
  });
  // Stars.
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  for (let i = 0; i < 90; i++) {
    ctx.fillRect(rand() * VIEW.width, rand() * 78, 2, 2);
  }
  // Pine silhouettes in the top corners, outside the boards.
  for (let i = 0; i < 7; i++) drawPine(ctx, 18 + i * 26, 96, 34 + rand() * 26, '#071222');
  for (let i = 0; i < 5; i++) drawPine(ctx, 1130 + i * 30, 96, 30 + rand() * 24, '#071222');

  // Wooden boards around the sheet.
  ctx.fillStyle = '#5d4028';
  roundRect(ctx, SHEET.left - 14, SHEET.top - 14,
    SHEET.right - SHEET.left + 28, SHEET.bottom - SHEET.top + 28, 14);
  ctx.fill();
  ctx.fillStyle = '#6e4c30';
  roundRect(ctx, SHEET.left - 8, SHEET.top - 8,
    SHEET.right - SHEET.left + 16, SHEET.bottom - SHEET.top + 16, 10);
  ctx.fill();

  // Ice.
  const ice = ctx.createLinearGradient(0, SHEET.top, 0, SHEET.bottom);
  ice.addColorStop(0, '#eef6f5');
  ice.addColorStop(0.5, '#e2efef');
  ice.addColorStop(1, '#d8e9ec');
  ctx.fillStyle = ice;
  ctx.fillRect(SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top);
  // Pebbled texture + faint skate scratches, low contrast on purpose.
  ctx.fillStyle = 'rgba(120,160,170,0.10)';
  for (let i = 0; i < 620; i++) {
    const x = SHEET.left + rand() * (SHEET.right - SHEET.left);
    const y = SHEET.top + rand() * (SHEET.bottom - SHEET.top);
    ctx.beginPath();
    ctx.arc(x, y, 1.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(140,175,185,0.16)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 26; i++) {
    const x = SHEET.left + rand() * (SHEET.right - SHEET.left);
    const y = SHEET.top + rand() * (SHEET.bottom - SHEET.top);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 30 + rand() * 90, y + (rand() - 0.5) * 14);
    ctx.stroke();
  }

  // Painted lines.
  ctx.strokeStyle = 'rgba(30,90,110,0.5)';
  ctx.lineWidth = 3;
  line(ctx, SHEET.left, SHEET.centreY, SHEET.right, SHEET.centreY); // centre line
  ctx.strokeStyle = 'rgba(217,58,30,0.75)';
  ctx.lineWidth = 6;
  line(ctx, SHEET.hogLineX, SHEET.top, SHEET.hogLineX, SHEET.bottom); // hog line
  ctx.strokeStyle = 'rgba(30,90,110,0.65)';
  ctx.lineWidth = 4;
  line(ctx, HOUSE.x, SHEET.top, HOUSE.x, SHEET.bottom); // tee line
  line(ctx, SHEET.backLineX, SHEET.top, SHEET.backLineX, SHEET.bottom); // back line
  // Hack: two footholds at the delivery end.
  ctx.fillStyle = '#33555f';
  roundRect(ctx, SHEET.hackX - 26, SHEET.centreY - 30, 34, 12, 5); ctx.fill();
  roundRect(ctx, SHEET.hackX - 26, SHEET.centreY + 18, 34, 12, 5); ctx.fill();
  // Line labels, small but legible.
  ctx.fillStyle = 'rgba(30,80,95,0.8)';
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('HOG LINE', SHEET.hogLineX, SHEET.top + 22);
  ctx.fillText('TEE', HOUSE.x, SHEET.top + 22);
  ctx.fillText('BACK', SHEET.backLineX, SHEET.top + 22);
  ctx.fillText('HACK', SHEET.hackX - 8, SHEET.centreY - 44);

  drawHouseRings(ctx, HOUSE.x, HOUSE.y, 1);
  return canvas;
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function line(ctx, x1, y1, x2, y2) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

const speckleCache = new Map();
function specklesFor(stone) {
  if (!speckleCache.has(stone.id)) {
    const rand = seededRandom(stone.id * 7919);
    const dots = [];
    for (let i = 0; i < 26; i++) {
      const a = rand() * Math.PI * 2;
      const r = rand() * (STONE_RADIUS - 4);
      dots.push({ x: Math.cos(a) * r, y: Math.sin(a) * r, r: 0.8 + rand() * 1.4 });
    }
    speckleCache.set(stone.id, dots);
  }
  return speckleCache.get(stone.id);
}

// One granite stone with team-coloured handle, seen from above.
export function drawStone(ctx, stone, options = {}) {
  const scale = options.scale || 1;
  const r = STONE_RADIUS * scale;
  const team = TEAMS[stone.team];
  ctx.save();
  ctx.translate(stone.x, stone.y);
  // Shadow.
  ctx.beginPath();
  ctx.ellipse(4 * scale, 6 * scale, r, r * 0.92, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(15,40,55,0.30)';
  ctx.fill();
  // Granite body.
  const body = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.2, 0, 0, r);
  body.addColorStop(0, '#9fb2ba');
  body.addColorStop(0.7, '#6d828c');
  body.addColorStop(1, '#4c606a');
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = body;
  ctx.fill();
  ctx.strokeStyle = 'rgba(20,40,50,0.55)';
  ctx.lineWidth = 1.6 * scale;
  ctx.stroke();
  // Running band highlight.
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.86, Math.PI * 0.9, Math.PI * 1.65);
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 2.4 * scale;
  ctx.stroke();
  // Speckle.
  ctx.fillStyle = 'rgba(30,45,55,0.35)';
  for (const dot of specklesFor(stone)) {
    ctx.beginPath();
    ctx.arc(dot.x * scale, dot.y * scale, dot.r * scale, 0, Math.PI * 2);
    ctx.fill();
  }
  // Team ring + handle, rotating with the stone's turn.
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2);
  ctx.fillStyle = team.colour;
  ctx.fill();
  ctx.strokeStyle = team.dark;
  ctx.lineWidth = 1.6 * scale;
  ctx.stroke();
  ctx.rotate(stone.handleAngle);
  ctx.fillStyle = team.dark;
  roundRect(ctx, -r * 0.52, -r * 0.17, r * 1.04, r * 0.34, r * 0.16);
  ctx.fill();
  ctx.fillStyle = team.light;
  roundRect(ctx, -r * 0.52, -r * 0.17, r * 1.04, r * 0.15, r * 0.07);
  ctx.fill();
  ctx.restore();
  if (options.counting) {
    ctx.beginPath();
    ctx.arc(stone.x, stone.y, r + 7 * scale, 0, Math.PI * 2);
    ctx.strokeStyle = '#f5b301';
    ctx.lineWidth = 4 * scale;
    ctx.stroke();
  }
}

// The frost ribbon the brushes leave behind: wide, bright, unmistakable.
export function drawSweepTrail(ctx, points) {
  if (points.length < 2) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  points.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.strokeStyle = 'rgba(84,158,186,0.38)';
  ctx.lineWidth = 40;
  ctx.stroke();
  ctx.beginPath();
  points.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.strokeStyle = 'rgba(255,255,255,0.68)';
  ctx.lineWidth = 32;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(168,225,240,0.55)';
  ctx.lineWidth = 19;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 7;
  ctx.setLineDash([3, 9]);
  ctx.stroke();
  ctx.restore();
}

export function drawShotTrail(ctx, points, colour, alpha = 0.4) {
  if (points.length < 2) return;
  ctx.save();
  ctx.beginPath();
  points.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.strokeStyle = colour;
  ctx.globalAlpha = alpha;
  ctx.lineWidth = 3;
  ctx.setLineDash([2, 7]);
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.restore();
}

// Two sweepers working the ice just ahead of the stone, brushes stroking
// side to side. phase advances with time; quality widens the stroke.
export function drawSweepers(ctx, stone, team, phase, quality) {
  const speed = Math.hypot(stone.vx, stone.vy);
  const dirx = speed > 1 ? stone.vx / speed : 1;
  const diry = speed > 1 ? stone.vy / speed : 0;
  const perpx = -diry;
  const perpy = dirx;
  const stroke = Math.sin(phase) * (7 + 9 * quality);
  for (const side of [-1, 1]) {
    const brushX = stone.x + dirx * 44 + perpx * (side * 17 + stroke);
    const brushY = stone.y + diry * 44 + perpy * (side * 17 + stroke);
    const bodyX = stone.x + dirx * 26 + perpx * side * 58;
    const bodyY = stone.y + diry * 26 + perpy * side * 58;
    drawSweeperFigure(ctx, bodyX, bodyY, brushX, brushY, dirx, diry, team, phase + side);
    // Brush head: a wide bar across the line of travel.
    ctx.save();
    ctx.translate(brushX, brushY);
    ctx.rotate(Math.atan2(diry, dirx));
    ctx.fillStyle = '#2c4a56';
    roundRect(ctx, -6, -22, 12, 44, 4);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    for (let i = -16; i <= 16; i += 5) ctx.fillRect(4, i, 5, 3);
    ctx.restore();
  }
}

function drawSweeperFigure(ctx, x, y, brushX, brushY, dirx, diry, team, phase) {
  const lean = Math.sin(phase) * 3;
  ctx.save();
  // Shadow + trailing legs mid-stride.
  ctx.beginPath();
  ctx.ellipse(x + 4, y + 7, 17, 12, Math.atan2(diry, dirx), 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(15,40,55,0.28)';
  ctx.fill();
  ctx.strokeStyle = '#22303c';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x - dirx * 24 + lean, y - diry * 24 + 9);
  ctx.moveTo(x, y);
  ctx.lineTo(x - dirx * 20 - lean, y - diry * 20 - 10);
  ctx.stroke();
  // Arms reaching to the brush.
  ctx.strokeStyle = TEAMS[team].jacket;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(x + dirx * 6, y + diry * 6);
  ctx.lineTo(brushX, brushY);
  ctx.stroke();
  // Torso in the team jacket, leaning over the brush.
  ctx.beginPath();
  ctx.ellipse(x, y, 20, 15, Math.atan2(diry, dirx), 0, Math.PI * 2);
  ctx.fillStyle = TEAMS[team].jacket;
  ctx.fill();
  ctx.strokeStyle = TEAMS[team].dark;
  ctx.lineWidth = 2;
  ctx.stroke();
  // White chest stripe down the jacket.
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x - dirx * 14, y - diry * 14);
  ctx.lineTo(x + dirx * 14, y + diry * 14);
  ctx.stroke();
  // Head with team cap, face toward the brush.
  const headX = x + dirx * 17;
  const headY = y + diry * 17;
  ctx.beginPath();
  ctx.arc(headX, headY, 10, 0, Math.PI * 2);
  ctx.fillStyle = '#e8b98d';
  ctx.fill();
  ctx.strokeStyle = 'rgba(90,55,30,0.6)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(headX - dirx * 2, headY - diry * 2, 9,
    Math.atan2(diry, dirx) + 1.9, Math.atan2(diry, dirx) - 1.9);
  ctx.fillStyle = TEAMS[team].dark;
  ctx.fill();
  ctx.restore();
}

// Predicted path while aiming: the first part of the real simulated
// line, fading out so it teaches curl without giving away the stop point.
export function drawAimArc(ctx, path, team) {
  if (path.length < 2) return;
  const shown = Math.max(2, Math.floor(path.length * 0.74));
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 1; i < shown; i++) {
    const t = i / shown;
    ctx.beginPath();
    ctx.moveTo(path[i - 1].x, path[i - 1].y);
    ctx.lineTo(path[i].x, path[i].y);
    ctx.strokeStyle = TEAMS[team].colour;
    ctx.globalAlpha = 0.95 * (1 - t * 0.75);
    ctx.lineWidth = 5 - t * 2;
    ctx.setLineDash([10, 8]);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  const end = path[shown - 1];
  ctx.globalAlpha = 0.5;
  ctx.beginPath();
  ctx.arc(end.x, end.y, STONE_RADIUS, 0, Math.PI * 2);
  ctx.strokeStyle = TEAMS[team].colour;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();
}

export function drawFrostBursts(ctx, bursts) {
  ctx.save();
  for (const burst of bursts) {
    for (const p of burst.particles) {
      ctx.globalAlpha = clamp(p.life, 0, 1) * 0.9;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

export function makeFrostBurst(x, y, strength, rand = Math.random) {
  const particles = [];
  const count = Math.round(14 + strength * 30);
  for (let i = 0; i < count; i++) {
    const a = rand() * Math.PI * 2;
    const v = 30 + rand() * 150 * (0.4 + strength);
    particles.push({
      x, y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      r: 1.5 + rand() * 3,
      life: 0.7 + rand() * 0.6,
    });
  }
  return { particles };
}
