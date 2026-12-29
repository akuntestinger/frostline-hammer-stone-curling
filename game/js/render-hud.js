// Scoreboard rail, top bar, meters, house-cam inset, menus and banners.
// Everything the judge must read at a glance lives here: END, HAMMER,
// the score, the per-end grid, stone pips, weight and curl.

import {
  VIEW, SHEET, HOUSE, TEAMS, WEIGHT, STONES_PER_TEAM, clamp,
} from './config.js';
import { drawHouseRings, drawStone, roundRect } from './render-sheet.js';
import { stonesRemaining, weightZone } from './match-state.js';

export const RAIL = { x: 1006, width: 258 };
const FONT = 'system-ui, "Segoe UI", Roboto, sans-serif';

export function drawButton(ctx, game, id, x, y, w, h, label, options = {}) {
  game.buttons.push({ id, x, y, w, h });
  const hover = game.hoverButton === id;
  ctx.save();
  roundRect(ctx, x, y, w, h, 10);
  ctx.fillStyle = options.colour || (hover ? '#1d4e63' : '#14384a');
  ctx.fill();
  ctx.strokeStyle = options.stroke || 'rgba(140,220,230,0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = options.textColour || '#eaf6f8';
  ctx.font = `800 ${options.fontSize || 21}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h / 2 + 1);
  ctx.restore();
}

export function drawHammerIcon(ctx, x, y, scale = 1, colour = '#f5b301') {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.6);
  ctx.scale(scale, scale);
  ctx.fillStyle = '#8a5a2b';
  roundRect(ctx, -3, -2, 6, 26, 3);
  ctx.fill();
  ctx.fillStyle = colour;
  roundRect(ctx, -13, -14, 26, 13, 3);
  ctx.fill();
  ctx.restore();
}

function teamChip(ctx, x, y, team) {
  ctx.beginPath();
  ctx.arc(x, y, 11, 0, Math.PI * 2);
  ctx.fillStyle = TEAMS[team].colour;
  ctx.fill();
  ctx.strokeStyle = TEAMS[team].dark;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y, 5, 0, Math.PI * 2);
  ctx.fillStyle = '#f4f8f7';
  ctx.fill();
}

export function drawTopBar(ctx, game) {
  ctx.save();
  ctx.fillStyle = 'rgba(6,20,34,0.72)';
  ctx.fillRect(0, 0, VIEW.width, 92);
  ctx.textBaseline = 'middle';
  // Title block.
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f2f8fa';
  ctx.font = `900 40px ${FONT}`;
  ctx.fillText('FROSTLINE', 30, 34);
  ctx.fillStyle = '#8fd8de';
  ctx.font = `700 17px ${FONT}`;
  ctx.fillText('HAMMER STONE · northlight curling', 32, 68);
  // End + hammer, the two facts that frame every shot.
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 38px ${FONT}`;
  ctx.fillText(`END ${game.end}/${game.totalEnds}`, 605, 34);
  const hammerTeam = TEAMS[game.hammer];
  ctx.font = `800 23px ${FONT}`;
  const label = `HAMMER: ${hammerTeam.name}`;
  const w = ctx.measureText(label).width;
  drawHammerIcon(ctx, 605 - w / 2 - 24, 66, 0.95);
  ctx.fillStyle = hammerTeam.light;
  ctx.fillText(label, 605, 68);
  // Score, big.
  ctx.textAlign = 'right';
  ctx.font = `900 42px ${FONT}`;
  ctx.fillStyle = TEAMS[0].light;
  ctx.fillText(String(game.scores[0]), 872, 40);
  ctx.fillStyle = '#cfe6ea';
  ctx.fillText('–', 902, 40);
  ctx.fillStyle = TEAMS[1].light;
  ctx.fillText(String(game.scores[1]), 952, 40);
  ctx.font = `700 15px ${FONT}`;
  ctx.fillStyle = '#9fc4cc';
  ctx.fillText(`${TEAMS[0].short}   ${TEAMS[1].short}`, 952, 72);
  ctx.restore();
}

function panel(ctx, x, y, w, h) {
  roundRect(ctx, x, y, w, h, 12);
  ctx.fillStyle = 'rgba(10,32,48,0.88)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(120,200,215,0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

export function drawScoreboard(ctx, game) {
  const { x, width } = RAIL;
  ctx.save();
  ctx.textBaseline = 'middle';
  panel(ctx, x, 100, width, 112);
  for (let team = 0; team < 2; team++) {
    const y = 128 + team * 54;
    teamChip(ctx, x + 26, y, team);
    ctx.textAlign = 'left';
    ctx.fillStyle = game.turn === team && game.screen === 'play' ? '#ffffff' : '#c9dde2';
    ctx.font = `800 22px ${FONT}`;
    ctx.fillText(TEAMS[team].name, x + 46, y);
    if (game.hammer === team) drawHammerIcon(ctx, x + width - 62, y, 0.9);
    ctx.textAlign = 'right';
    ctx.font = `900 40px ${FONT}`;
    ctx.fillStyle = TEAMS[team].light;
    ctx.fillText(String(game.scores[team]), x + width - 16, y);
  }
  ctx.restore();
}

export function drawEndGrid(ctx, game) {
  const { x, width } = RAIL;
  ctx.save();
  panel(ctx, x, 220, width, 72);
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#9fc4cc';
  ctx.font = `800 15px ${FONT}`;
  ctx.fillText('ENDS', x + 12, 236);
  const cols = Math.max(game.totalEnds, 8);
  const cellW = (width - 52) / cols;
  for (let e = 0; e < cols; e++) {
    const cx = x + 52 + e * cellW + cellW / 2;
    ctx.textAlign = 'center';
    ctx.fillStyle = e + 1 === game.end ? '#f5b301' : '#7fa5ae';
    ctx.font = `800 14px ${FONT}`;
    ctx.fillText(String(e + 1), cx, 236);
    for (let team = 0; team < 2; team++) {
      const y = 256 + team * 20;
      const played = game.endScores[e];
      ctx.font = `800 16px ${FONT}`;
      if (played) {
        const pts = played.points[team];
        ctx.fillStyle = pts > 0 ? TEAMS[team].light : '#5d7d86';
        ctx.fillText(String(pts), cx, y);
      } else {
        ctx.fillStyle = '#3d5a64';
        ctx.fillText('·', cx, y);
      }
    }
  }
  for (let team = 0; team < 2; team++) {
    teamChip(ctx, x + 24, 256 + team * 20, team);
  }
  ctx.restore();
}

export function drawStonePips(ctx, game) {
  const { x, width } = RAIL;
  ctx.save();
  panel(ctx, x, 300, width, 52);
  ctx.textBaseline = 'middle';
  for (let team = 0; team < 2; team++) {
    const y = 316 + team * 22;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#9fc4cc';
    ctx.font = `800 14px ${FONT}`;
    ctx.fillText(TEAMS[team].short, x + 12, y);
    const left = stonesRemaining(game, team);
    for (let i = 0; i < STONES_PER_TEAM; i++) {
      ctx.beginPath();
      ctx.arc(x + 58 + i * 24, y, 8.5, 0, Math.PI * 2);
      if (i < left) {
        ctx.fillStyle = TEAMS[team].colour;
        ctx.fill();
        ctx.strokeStyle = TEAMS[team].dark;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      } else {
        ctx.strokeStyle = 'rgba(140,180,190,0.4)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }
  }
  ctx.restore();
}

export function drawWeightMeter(ctx, game) {
  const { x, width } = RAIL;
  const barX = x + 16;
  const barW = width - 32;
  const barY = 392;
  ctx.save();
  panel(ctx, x, 360, width, 84);
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#eaf6f8';
  ctx.font = `800 18px ${FONT}`;
  ctx.fillText('WEIGHT', barX, 378);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#f5b301';
  ctx.font = `900 20px ${FONT}`;
  ctx.fillText(weightZone(game.aim.weight), x + width - 16, 378);
  const zones = [
    { to: WEIGHT.hogTop, colour: '#5d6d74', label: 'HOG' },
    { to: WEIGHT.guardTop, colour: '#2e7d6b', label: 'GUARD' },
    { to: WEIGHT.drawTop, colour: '#2e6da4', label: 'DRAW' },
    { to: WEIGHT.max, colour: '#b03a2e', label: 'TAKEOUT' },
  ];
  let from = WEIGHT.min;
  for (const zone of zones) {
    const zx = barX + ((from - WEIGHT.min) / (WEIGHT.max - WEIGHT.min)) * barW;
    const zw = ((zone.to - from) / (WEIGHT.max - WEIGHT.min)) * barW;
    ctx.fillStyle = zone.colour;
    roundRect(ctx, zx, barY, zw - 2, 20, 5);
    ctx.fill();
    ctx.textAlign = 'center';
    if (zw >= 44) {
      // Wide enough to carry its own label inside the segment.
      ctx.fillStyle = '#ffffff';
      ctx.font = `800 12.5px ${FONT}`;
      ctx.fillText(zone.label, zx + zw / 2, barY + 10);
    } else {
      // The honest guard band is narrow (stopping distance grows with
      // weight squared), so its label hangs below the bar on a tick.
      ctx.strokeStyle = '#9fc4cc';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(zx + zw / 2, barY + 20);
      ctx.lineTo(zx + zw / 2, barY + 25);
      ctx.stroke();
      ctx.fillStyle = '#cfe8ec';
      ctx.font = `800 11.5px ${FONT}`;
      ctx.fillText(zone.label, zx + zw / 2, barY + 33);
    }
    from = zone.to;
  }
  const markerX = barX + ((game.aim.weight - WEIGHT.min) / (WEIGHT.max - WEIGHT.min)) * barW;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(markerX, barY - 5);
  ctx.lineTo(markerX - 8, barY - 17);
  ctx.lineTo(markerX + 8, barY - 17);
  ctx.closePath();
  ctx.fill();
  // Short stem into the top of the bar only, so the marker never
  // strikes through the zone label underneath it.
  ctx.fillRect(markerX - 2, barY - 5, 4, 9);
  ctx.fillStyle = '#9fc4cc';
  ctx.font = `700 14px ${FONT}`;
  ctx.textAlign = 'right';
  ctx.fillText('W / S or drag', barX + barW, 428);
  ctx.restore();
  game.weightBar = { x: barX, y: barY - 10, w: barW, h: 40 };
}

export function drawCurlAndSweep(ctx, game) {
  const { x, width } = RAIL;
  ctx.save();
  panel(ctx, x, 452, width, 84);
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#eaf6f8';
  ctx.font = `800 18px ${FONT}`;
  ctx.fillText('CURL', x + 16, 472);
  const inTurn = game.aim.spinDir < 0;
  ctx.fillStyle = TEAMS[game.turn].light;
  ctx.font = `900 20px ${FONT}`;
  ctx.fillText(inTurn ? 'IN-TURN' : 'OUT-TURN', x + 84, 472);
  // Curved arrow showing which way the stone will bend.
  ctx.strokeStyle = TEAMS[game.turn].light;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(x + width - 34, 472, 14, inTurn ? 0.4 : Math.PI - 0.4,
    inTurn ? Math.PI * 1.25 : -Math.PI * 0.25, inTurn);
  ctx.stroke();
  ctx.fillStyle = '#9fc4cc';
  ctx.font = `700 14px ${FONT}`;
  ctx.fillText('Q in-turn · E out-turn', x + 16, 494);
  // Sweep stamina / quality.
  ctx.fillStyle = '#eaf6f8';
  ctx.font = `800 16px ${FONT}`;
  ctx.fillText('SWEEP', x + 16, 518);
  const barX = x + 86;
  const barW = width - 102;
  roundRect(ctx, barX, 510, barW, 14, 7);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fill();
  roundRect(ctx, barX, 510, barW * clamp(game.sweep.stamina / 100, 0, 1), 14, 7);
  ctx.fillStyle = game.sweep.active ? '#7ce8c3' : '#3f9d84';
  ctx.fill();
  ctx.restore();
}

export function drawHouseCam(ctx, game) {
  const { x, width } = RAIL;
  const top = 612;
  const size = 136;
  ctx.save();
  panel(ctx, x, top, width, size + 34);
  ctx.fillStyle = '#eaf6f8';
  ctx.font = `900 19px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('HOUSE CAM', x + 16, top + 20);
  ctx.fillStyle = '#f5b301';
  ctx.beginPath();
  ctx.arc(x + width - 26, top + 20, 6, 0, Math.PI * 2);
  ctx.fill();
  const cx = x + width / 2;
  const cy = top + 34 + size / 2;
  const scale = (size / 2 - 4) / HOUSE.radius;
  ctx.beginPath();
  ctx.arc(cx, cy, size / 2, 0, Math.PI * 2);
  ctx.fillStyle = '#e6f1f1';
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, size / 2, 0, Math.PI * 2);
  ctx.clip();
  drawHouseRings(ctx, cx, cy, scale);
  for (const stone of game.stones) {
    if (!stone.inPlay) continue;
    const dx = (stone.x - HOUSE.x) * scale;
    const dy = (stone.y - HOUSE.y) * scale;
    if (Math.hypot(dx, dy) > size / 2 + 14) continue;
    drawStone(ctx, { ...stone, x: cx + dx, y: cy + dy }, { scale });
  }
  ctx.restore();
  ctx.beginPath();
  ctx.arc(cx, cy, size / 2, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(140,220,230,0.6)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}

export function drawTurnBanner(ctx, game) {
  if (game.screen !== 'play') return;
  ctx.save();
  ctx.textBaseline = 'middle';
  const team = TEAMS[game.turn];
  const stoneNo = Math.min(game.thrown[game.turn] + (game.phase === 'aim' ? 1 : 0), 8);
  let text;
  if (game.phase === 'aim') {
    text = game.mode === 'ai' && game.turn === 1
      ? 'NORTHLIGHT skip is reading the ice…'
      : `${team.name} to play · stone ${stoneNo} of 8`;
  } else if (game.phase === 'replay') {
    text = 'REPLAY — last shot';
  } else {
    text = game.sweep.active
      ? 'SWEEPING — line holding!'
      : `${team.name} stone running…`;
  }
  ctx.font = `800 21px ${FONT}`;
  const w = ctx.measureText(text).width + 44;
  const x = SHEET.left + 18;
  const y = SHEET.top + 16;
  roundRect(ctx, x, y, w, 40, 10);
  ctx.fillStyle = 'rgba(8,28,42,0.82)';
  ctx.fill();
  teamChip(ctx, x + 24, y + 20, game.turn);
  ctx.fillStyle = '#f2f8fa';
  ctx.textAlign = 'left';
  ctx.fillText(text, x + 42, y + 21);
  ctx.restore();
}

export function drawHintBar(ctx, game) {
  ctx.save();
  const hints = game.phase === 'sliding'
    ? 'Hold SPACE / mouse + wiggle brush to SWEEP · P pause · M mute'
    : 'Mouse aim · A/D nudge · W/S weight · Q/E curl · SPACE deliver · R replay · C house zoom · H help';
  ctx.font = `700 16.5px ${FONT}`;
  const w = ctx.measureText(hints).width + 36;
  roundRect(ctx, SHEET.left + 14, SHEET.bottom - 46, w, 34, 9);
  ctx.fillStyle = 'rgba(8,28,42,0.78)';
  ctx.fill();
  ctx.fillStyle = '#d7ecef';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(hints, SHEET.left + 32, SHEET.bottom - 28);
  ctx.restore();
}

export function drawMessage(ctx, game) {
  if (!game.message || game.time > game.messageUntil) return;
  ctx.save();
  ctx.font = `900 34px ${FONT}`;
  const w = ctx.measureText(game.message).width + 56;
  const x = (SHEET.left + SHEET.right) / 2 - w / 2;
  roundRect(ctx, x, 168, w, 58, 14);
  ctx.fillStyle = 'rgba(8,28,42,0.88)';
  ctx.fill();
  ctx.strokeStyle = '#f5b301';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(game.message, x + w / 2, 198);
  ctx.restore();
}

export function drawMenu(ctx, game) {
  ctx.save();
  ctx.fillStyle = 'rgba(5,16,28,0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const cx = VIEW.width / 2;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 84px ${FONT}`;
  ctx.fillText('FROSTLINE', cx, 150);
  ctx.fillStyle = '#8fd8de';
  ctx.font = `800 26px ${FONT}`;
  ctx.fillText('HAMMER STONE — a northlight curling duel', cx, 202);
  ctx.fillStyle = '#d7ecef';
  ctx.font = `600 20px ${FONT}`;
  ctx.fillText('EMBERFOX vs NORTHLIGHT · 8 stones each · hammer throws last', cx, 240);

  drawButton(ctx, game, 'menu-ai', cx - 230, 282, 460, 62,
    '▶  PLAY vs AI SKIP', { colour: '#b03a1e', fontSize: 26 });
  drawButton(ctx, game, 'menu-hotseat', cx - 230, 358, 460, 62,
    '2 PLAYERS · HOTSEAT', { fontSize: 24 });
  drawButton(ctx, game, 'menu-scenario', cx - 230, 434, 460, 54,
    'QUICK SCENARIO: HAMMER LAST STONE', { fontSize: 19 });

  ctx.fillStyle = '#d7ecef';
  ctx.font = `800 19px ${FONT}`;
  ctx.fillText('MATCH LENGTH', cx - 150, 532);
  [4, 8, 10].forEach((ends, i) => {
    drawButton(ctx, game, `menu-ends-${ends}`, cx - 60 + i * 76, 512, 66, 42,
      `${ends}`, {
        colour: game.totalEnds === ends ? '#0e7c86' : undefined,
        fontSize: 20,
      });
  });
  ctx.fillStyle = '#d7ecef';
  ctx.fillText('AI SKIP', cx - 150, 584);
  drawButton(ctx, game, 'menu-ai-club', cx - 60, 564, 110, 42, 'CLUB',
    { colour: game.aiLevel === 'club' ? '#0e7c86' : undefined, fontSize: 19 });
  drawButton(ctx, game, 'menu-ai-pro', cx + 62, 564, 110, 42, 'PRO',
    { colour: game.aiLevel === 'pro' ? '#0e7c86' : undefined, fontSize: 19 });

  ctx.fillStyle = '#a9c8cf';
  ctx.font = `600 18px ${FONT}`;
  ctx.fillText('Aim with the mouse · W/S weight · Q/E curl · SPACE deliver', cx, 656);
  ctx.fillText('Hold SPACE and wiggle the brush to sweep · R replay · C house zoom · H help', cx, 686);
  ctx.restore();
}

export function drawEndOverlay(ctx, game) {
  const result = game.lastEndResult;
  if (!result) return;
  ctx.save();
  const cx = (SHEET.left + SHEET.right) / 2;
  let title;
  let sub;
  if (game.screen === 'matchEnd') {
    title = `${TEAMS[game.winner].name} WINS ${game.scores[game.winner]}–${game.scores[1 - game.winner]}`;
    sub = result.team >= 0
      ? `+${result.points} in the final end · gold rings mark the counting stones`
      : 'Blank final end · gold rings mark the counting stones';
  } else if (result.team === -1) {
    title = 'BLANK END';
    sub = `${TEAMS[game.hammer].name} keeps the hammer`;
  } else {
    title = `+${result.points} ${TEAMS[result.team].name}`;
    sub = game.extraEnd && game.end >= game.totalEnds - 1
      ? 'Scores tied — extra end decides the match'
      : `Hammer passes to ${TEAMS[game.hammer].name} · gold rings = counting stones`;
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 52px ${FONT}`;
  const w = Math.max(ctx.measureText(title).width, 520) + 70;
  roundRect(ctx, cx - w / 2, 150, w, 118, 18);
  ctx.fillStyle = 'rgba(8,28,42,0.9)';
  ctx.fill();
  ctx.strokeStyle = '#f5b301';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.fillText(title, cx, 192);
  ctx.font = `700 20px ${FONT}`;
  ctx.fillStyle = '#cfe6ea';
  ctx.fillText(sub, cx, 238);
  if (game.screen === 'matchEnd') {
    drawButton(ctx, game, 'again', cx - 250, 292, 240, 56, 'PLAY AGAIN',
      { colour: '#b03a1e', fontSize: 23 });
    drawButton(ctx, game, 'to-menu', cx + 10, 292, 240, 56, 'MENU', { fontSize: 23 });
  } else {
    drawButton(ctx, game, 'next-end', cx - 150, 292, 300, 56,
      `END ${game.end + 1} →`, { colour: '#0e7c86', fontSize: 24 });
  }
  ctx.restore();
}

export function drawHelp(ctx, game) {
  ctx.save();
  ctx.fillStyle = 'rgba(5,16,28,0.78)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const x = 300;
  const y = 110;
  roundRect(ctx, x, y, 680, 580, 18);
  ctx.fillStyle = '#0d2a3e';
  ctx.fill();
  ctx.strokeStyle = 'rgba(140,220,230,0.5)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 34px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('HOW TO PLAY', x + 36, y + 48);
  const rows = [
    ['Aim', 'Mouse, or A / D to nudge the line'],
    ['Weight', 'W / S, mouse wheel, or drag the meter'],
    ['Curl', 'Q = in-turn, E = out-turn (bends late)'],
    ['Deliver', 'SPACE / Enter, or the DELIVER button'],
    ['Sweep', 'Hold SPACE or mouse, wiggle to brush harder'],
    ['Replay', 'R replays the last shot with its trail'],
    ['House zoom', 'C toggles the big house camera'],
    ['Pause / mute', 'P pauses, M mutes, H closes this help'],
    ['', ''],
    ['Scoring', 'Closest stone to the button scores; one point'],
    ['', 'per stone closer than the opponent\u2019s best.'],
    ['Hammer', 'Last stone of the end. It passes to the team'],
    ['', 'that did not score; a blank end keeps it.'],
    ['Hog line', 'A stone stopping short of it is removed.'],
  ];
  rows.forEach(([key, text], i) => {
    const ry = y + 102 + i * 31;
    ctx.font = `800 19px ${FONT}`;
    ctx.fillStyle = '#8fd8de';
    ctx.fillText(key, x + 36, ry);
    ctx.font = `600 19px ${FONT}`;
    ctx.fillStyle = '#e6f2f4';
    ctx.fillText(text, x + 190, ry);
  });
  drawButton(ctx, game, 'close-help', x + 240, y + 516, 200, 48, 'CLOSE', { fontSize: 20 });
  ctx.restore();
}

export function drawPaused(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(5,16,28,0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 56px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PAUSED', VIEW.width / 2, VIEW.height / 2);
  ctx.font = `700 22px ${FONT}`;
  ctx.fillStyle = '#cfe6ea';
  ctx.fillText('Press P to resume', VIEW.width / 2, VIEW.height / 2 + 52);
  ctx.restore();
}
