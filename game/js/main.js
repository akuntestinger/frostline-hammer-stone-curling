// FROSTLINE — Hammer Stone. Boot, the fixed-timestep game loop, screen
// flow (menu → ends → scoring → match end), sweeping, replay and the
// house camera. Rules live in rules.js, physics in physics.js, the AI
// skip in ai-skip.js; this file only conducts them.

import {
  VIEW, SHEET, HOUSE, TEAMS, WEIGHT, clamp,
} from './config.js';
import {
  createStone, stepPhysics, simulateShot, allStonesAtRest, stoneSpeed,
} from './physics.js';
import { scoreEnd, nextHammer, isHogLineViolation } from './rules.js';
import {
  createMatch, createEnd, deliverStone, applyShotResult, advanceToNextEnd,
  isAiTurn,
} from './match-state.js';
import { chooseAiShotBySimulation } from './ai-skip.js';
import {
  prerenderBackground, drawStone, drawSweepTrail, drawShotTrail,
  drawSweepers, drawAimArc, drawFrostBursts, makeFrostBurst, roundRect,
} from './render-sheet.js';
import {
  drawTopBar, drawScoreboard, drawEndGrid, drawStonePips, drawWeightMeter,
  drawCurlAndSweep, drawHouseCam, drawTurnBanner, drawHintBar, drawMessage,
  drawMenu, drawEndOverlay, drawHelp, drawPaused, drawButton, RAIL,
} from './render-hud.js';
import {
  SweepInput, bindMouseAim, bindKeyboard, aimAngleToward, weightFromBar,
} from './input.js';
import { FrostlineAudio } from './audio.js';
import {
  quickScenarioHammerLastStone, applyScreenshotScenario,
} from './demo-states.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const background = prerenderBackground();
const audio = new FrostlineAudio();
const sweepInput = new SweepInput();

const params = new URLSearchParams(window.location.search);
const shotMode = Number(params.get('shot')) || 0;

let game;
if (shotMode >= 1 && shotMode <= 4) {
  game = applyScreenshotScenario(shotMode);
} else {
  game = createMatch();
  // A dressed sheet behind the menu: the hammer-end position.
  game.stones = quickScenarioHammerLastStone().stones;
  game.scores = [5, 4];
  game.end = 6;
  game.hammer = 0;
}
game.buttons = [];
game.hoverButton = null;
let previewStone = createStone(0, SHEET.hackX, SHEET.centreY);
let draggingWeight = false;
// Physical hold state for the two sweep inputs, tracked separately so
// holding SPACE straight through the delivery (or releasing one input
// while the other is still down) keeps the brush working.
let spaceHeld = false;
let mouseSweepHeld = false;
let aiDeliverAt = 0;
let aimArcCache = { key: '', path: [] };
let lastReplay = [];
let accumulator = 0;
let lastTimestamp = performance.now();

function showMessage(text, seconds = 2.2) {
  game.message = text;
  game.messageUntil = game.time + seconds;
}

function humanCanAct() {
  return game.screen === 'play' && !isAiTurn(game) && !game.paused && !game.help;
}

function humanCanSweep() {
  if (game.phase !== 'sliding') return false;
  const delivered = game.stones.find((s) => s.delivered);
  if (!delivered) return false;
  return game.mode === 'hotseat' || delivered.team === 0;
}

function startMatch(mode) {
  const { totalEnds, aiLevel } = game;
  game = createMatch({ mode, totalEnds, aiLevel });
  game.buttons = [];
  game.screen = 'play';
  createEnd(game);
  lastReplay = [];
  showMessage(mode === 'ai'
    ? 'EMBERFOX throws first — NORTHLIGHT has hammer'
    : 'EMBERFOX throws first — NORTHLIGHT has hammer', 3);
}

function startScenario() {
  const { aiLevel } = game;
  game = quickScenarioHammerLastStone();
  game.aiLevel = aiLevel;
  game.buttons = [];
  lastReplay = [];
}

// The brush is held while either sweep input is physically down and
// the sliding stone is one the human may sweep.
function refreshSweepHeld() {
  sweepInput.setHeld((spaceHeld || mouseSweepHeld) && humanCanSweep());
}

function deliver() {
  if (game.phase !== 'aim') return;
  audio.ensureStarted();
  audio.deliverWhoosh();
  deliverStone(game, game.aim);
  // Holding SPACE to deliver flows straight into sweeping; the player
  // does not have to release and press again.
  refreshSweepHeld();
}

function finishShot() {
  const delivered = game.stones.find((s) => s.delivered);
  if (delivered && delivered.inPlay && isHogLineViolation(delivered)) {
    delivered.inPlay = false;
    showMessage('HOG LINE — stone removed', 2.6);
  }
  lastReplay = game.replayFrames;
  audio.stopSweep();
  mouseSweepHeld = false;
  sweepInput.setHeld(false);
  game.sweep.active = false;
  game.sweep.quality = 0;
  const result = applyShotResult(game);
  if (result) {
    if (result.team >= 0) audio.scoreChime(result.points);
    if (game.screen === 'matchEnd') {
      showMessage(`${TEAMS[game.winner].name} takes the match!`, 4);
    }
  } else if (isAiTurn(game)) {
    game.aiThinkUntil = game.time + 0.85;
  }
}

function updateAi() {
  if (!isAiTurn(game) || game.phase !== 'aim') return;
  if (aiDeliverAt && game.time >= aiDeliverAt) {
    aiDeliverAt = 0;
    deliver();
    return;
  }
  if (!aiDeliverAt && game.time >= game.aiThinkUntil) {
    const choice = chooseAiShotBySimulation(game);
    game.aim = { ...choice.shot };
    aiDeliverAt = game.time + 0.75;
    if (choice.kind === 'takeout') showMessage('NORTHLIGHT calls the take-out…', 1.4);
    else if (choice.kind === 'guard') showMessage('NORTHLIGHT calls a guard…', 1.4);
    else showMessage('NORTHLIGHT calls the draw…', 1.4);
  }
}

// Sweep quality for this frame: the player's brush, or the AI sweepers
// digging in when their stone is dying short of the house.
function currentSweepQuality(dt) {
  const delivered = game.stones.find((s) => s.delivered);
  if (!delivered || game.sweep.stamina <= 0) return 0;
  if (game.mode === 'ai' && delivered.team === 1) {
    const dying = stoneSpeed(delivered) < 200 && delivered.x < HOUSE.x - 30;
    return dying ? 0.74 : 0;
  }
  return sweepInput.quality(dt);
}

function updateSliding(dt) {
  const quality = currentSweepQuality(dt);
  game.sweep.quality = quality;
  game.sweep.active = quality > 0;
  if (quality > 0) {
    game.sweep.stamina = Math.max(0, game.sweep.stamina - dt * 19);
    audio.startSweep();
  } else {
    audio.stopSweep();
  }
  const events = [];
  stepPhysics(game.stones, dt, { sweepQuality: quality, events });
  const delivered = game.stones.find((s) => s.delivered);
  if (delivered && delivered.inPlay) {
    const last = game.shotTrail[game.shotTrail.length - 1];
    if (!last || Math.hypot(delivered.x - last.x, delivered.y - last.y) > 9) {
      game.shotTrail.push({ x: delivered.x, y: delivered.y });
    }
    if (quality > 0) {
      const speed = stoneSpeed(delivered);
      const bx = delivered.x + (speed > 1 ? (delivered.vx / speed) * 46 : 46);
      const by = delivered.y + (speed > 1 ? (delivered.vy / speed) * 46 : 0);
      const lastBrush = game.brushTrail[game.brushTrail.length - 1];
      if (!lastBrush || Math.hypot(bx - lastBrush.x, by - lastBrush.y) > 7) {
        game.brushTrail.push({ x: bx, y: by });
      }
    }
  }
  for (const event of events) {
    if (event.type === 'collision') {
      audio.stoneClick(event.strength);
      if (event.strength > 0.14) {
        game.frostBursts.push(makeFrostBurst(event.x, event.y, event.strength));
      }
      if (event.struckTeam !== event.team && event.strength > 0.42) {
        showMessage('TAKEOUT!', 1.6);
      }
    } else if (event.type === 'out') {
      showMessage('Stone out of play', 1.5);
    }
  }
  // Replay snapshots at 30fps.
  if (game.replayFrames.length === 0
    || game.time - game.replayFrames[game.replayFrames.length - 1].t >= 1 / 30) {
    game.replayFrames.push({
      t: game.time,
      stones: game.stones.map((s) => ({
        id: s.id, team: s.team, x: s.x, y: s.y,
        handleAngle: s.handleAngle, inPlay: s.inPlay,
      })),
    });
  }
  if (allStonesAtRest(game.stones)) finishShot();
}

function updateBursts(dt) {
  for (const burst of game.frostBursts) {
    for (const p of burst.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.92;
      p.vy *= 0.92;
      p.life -= dt * 1.4;
    }
    burst.particles = burst.particles.filter((p) => p.life > 0);
  }
  game.frostBursts = game.frostBursts.filter((b) => b.particles.length > 0);
}

function update(dt) {
  if (shotMode) return; // screenshot states render one frozen frame
  if (game.paused || game.help) return;
  game.time += dt;
  updateBursts(dt);
  if (game.screen !== 'play') return;
  updateAi();
  if (game.phase === 'sliding') {
    accumulator += dt;
    const step = 1 / 120;
    while (accumulator >= step && game.phase === 'sliding') {
      updateSliding(step);
      accumulator -= step;
    }
  } else if (game.phase === 'replay') {
    game.replayIndex += dt * 30;
    if (game.replayIndex >= lastReplay.length) {
      game.phase = 'aim';
      if (isAiTurn(game)) game.aiThinkUntil = game.time + 0.5;
    }
  }
}

function aimArcPath() {
  const key = [
    game.turn, game.aim.angle.toFixed(4), Math.round(game.aim.weight),
    game.aim.spinDir, game.stones.length,
    game.stones.map((s) => `${Math.round(s.x)},${Math.round(s.y)}`).join(';'),
  ].join('|');
  if (aimArcCache.key === key) return aimArcCache.path;
  const stone = createStone(game.turn, SHEET.hackX, SHEET.centreY);
  stone.vx = Math.cos(game.aim.angle) * game.aim.weight;
  stone.vy = Math.sin(game.aim.angle) * game.aim.weight;
  stone.spin = game.aim.spinDir * 0.92;
  stone.delivered = true;
  const sim = simulateShot(game.stones, stone);
  aimArcCache = { key, path: sim.path };
  return sim.path;
}

function drawSheetContents() {
  if (game.phase === 'aim' && game.screen === 'play') {
    drawShotTrail(ctx, game.ghostTrail, '#5b7d88', 0.35);
  }
  drawSweepTrail(ctx, game.brushTrail);
  drawShotTrail(ctx, game.shotTrail, TEAMS[game.turn].colour, 0.45);

  let stonesToDraw = game.stones;
  if (game.phase === 'replay' && lastReplay.length) {
    const frame = lastReplay[Math.min(Math.floor(game.replayIndex), lastReplay.length - 1)];
    stonesToDraw = frame.stones;
    drawShotTrail(ctx, game.ghostTrail, TEAMS[game.turn].colour, 0.6);
  }
  for (const stone of stonesToDraw) {
    if (!stone.inPlay) continue;
    drawStone(ctx, stone, { counting: game.countingIds.includes(stone.id) });
  }
  // Gold measuring lines from counting stones to the button.
  if ((game.screen === 'endScore' || game.screen === 'matchEnd') && game.countingIds.length) {
    ctx.save();
    ctx.strokeStyle = 'rgba(245,179,1,0.85)';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([6, 5]);
    for (const stone of game.stones) {
      if (!game.countingIds.includes(stone.id)) continue;
      ctx.beginPath();
      ctx.moveTo(stone.x, stone.y);
      ctx.lineTo(HOUSE.x, HOUSE.y);
      ctx.stroke();
    }
    ctx.restore();
  }
  if (game.phase === 'aim' && game.screen === 'play') {
    drawAimArc(ctx, aimArcPath(), game.turn);
    previewStone.team = game.turn;
    previewStone.x = SHEET.hackX;
    previewStone.y = SHEET.centreY;
    previewStone.handleAngle = game.aim.spinDir * 0.7;
    drawStone(ctx, previewStone);
  }
  if (game.phase === 'sliding') {
    const delivered = game.stones.find((s) => s.delivered && s.inPlay);
    if (delivered && stoneSpeed(delivered) > 16 && !game.houseZoom) {
      drawSweepers(ctx, delivered, delivered.team,
        game.time * 13, game.sweep.active ? game.sweep.quality : 0.12);
    }
  }
  drawFrostBursts(ctx, game.frostBursts);
}

function render() {
  game.buttons = [];
  ctx.drawImage(background, 0, 0);
  if (game.houseZoom && game.screen !== 'menu') {
    ctx.save();
    ctx.beginPath();
    ctx.rect(SHEET.left - 12, SHEET.top - 12,
      SHEET.right - SHEET.left + 24, SHEET.bottom - SHEET.top + 24);
    ctx.clip();
    const centreX = (SHEET.left + SHEET.right) / 2;
    ctx.translate(centreX, SHEET.centreY);
    ctx.scale(1.92, 1.92);
    // Focus left of the button so the zoomed frame ends at the back
    // line instead of running off the sheet into empty surround; the
    // guards and the incoming line stay in frame with the house.
    ctx.translate(-(HOUSE.x - 80), -HOUSE.y);
    ctx.drawImage(background, 0, 0);
    drawSheetContents();
    ctx.restore();
    ctx.save();
    roundRect(ctx, SHEET.left + 16, SHEET.bottom - 52, 238, 38, 9);
    ctx.fillStyle = 'rgba(8,28,42,0.85)';
    ctx.fill();
    ctx.fillStyle = '#f5b301';
    ctx.font = '900 20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('● HOUSE CAM ×2', SHEET.left + 135, SHEET.bottom - 32);
    ctx.restore();
  } else {
    drawSheetContents();
  }

  if (game.screen === 'menu') {
    drawMenu(ctx, game);
  } else {
    drawTopBar(ctx, game);
    drawScoreboard(ctx, game);
    drawEndGrid(ctx, game);
    drawStonePips(ctx, game);
    drawWeightMeter(ctx, game);
    drawCurlAndSweep(ctx, game);
    if (game.phase === 'aim' && humanCanAct()) {
      drawButton(ctx, game, 'deliver', RAIL.x, 544, RAIL.width, 56,
        'DELIVER  [SPACE]', { colour: TEAMS[game.turn].dark, fontSize: 25 });
    } else if (game.phase === 'sliding' && humanCanSweep()) {
      drawButton(ctx, game, 'sweep-hold', RAIL.x, 544, RAIL.width, 56,
        game.sweep.active ? 'SWEEPING!' : 'HOLD TO SWEEP',
        { colour: game.sweep.active ? '#0e7c5c' : '#14384a', fontSize: 23 });
    } else if (game.phase === 'aim' && isAiTurn(game)) {
      drawButton(ctx, game, 'ai-wait', RAIL.x, 544, RAIL.width, 56,
        'AI SKIP THINKING…', { fontSize: 20 });
    }
    drawHouseCam(ctx, game);
    drawTurnBanner(ctx, game);
    if (!game.houseZoom) drawHintBar(ctx, game);
    drawMessage(ctx, game);
    if (game.screen === 'endScore' || game.screen === 'matchEnd') {
      drawEndOverlay(ctx, game);
    }
  }
  if (game.help) drawHelp(ctx, game);
  if (game.paused) drawPaused(ctx);
}

function frame(timestamp) {
  const dt = Math.min((timestamp - lastTimestamp) / 1000, 0.05);
  lastTimestamp = timestamp;
  update(dt);
  render();
  requestAnimationFrame(frame);
}

// ---- input wiring ----

function buttonAt(x, y) {
  return game.buttons.find((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
}

function pressButton(id) {
  audio.ensureStarted();
  if (id === 'menu-ai') startMatch('ai');
  else if (id === 'menu-hotseat') startMatch('hotseat');
  else if (id === 'menu-scenario') startScenario();
  else if (id.startsWith('menu-ends-')) game.totalEnds = Number(id.slice(10));
  else if (id === 'menu-ai-club') game.aiLevel = 'club';
  else if (id === 'menu-ai-pro') game.aiLevel = 'pro';
  else if (id === 'deliver' && humanCanAct()) deliver();
  else if (id === 'next-end') {
    advanceToNextEnd(game);
    if (isAiTurn(game)) game.aiThinkUntil = game.time + 0.9;
    showMessage(`END ${game.end} — ${TEAMS[game.hammer].name} has hammer`, 2.6);
  } else if (id === 'again') startMatch(game.mode);
  else if (id === 'to-menu') {
    const { totalEnds, aiLevel } = game;
    game = createMatch({ totalEnds, aiLevel });
    game.buttons = [];
    game.stones = quickScenarioHammerLastStone().stones;
    game.scores = [5, 4];
    game.end = 6;
    game.hammer = 0;
  } else if (id === 'close-help') game.help = false;
}

bindMouseAim(canvas, {
  onMove(pos) {
    const button = buttonAt(pos.x, pos.y);
    game.hoverButton = button ? button.id : null;
    canvas.style.cursor = button ? 'pointer' : 'crosshair';
    sweepInput.mouseMoved(pos.x, game.time);
    if (draggingWeight && game.weightBar) {
      game.aim.weight = weightFromBar(game.weightBar, pos.x);
    } else if (humanCanAct() && game.phase === 'aim' && pos.x < SHEET.right) {
      game.aim.angle = aimAngleToward(pos.x, pos.y);
    }
  },
  onDown(pos) {
    audio.ensureStarted();
    const button = buttonAt(pos.x, pos.y);
    if (button) {
      if (button.id === 'sweep-hold') {
        mouseSweepHeld = true;
        refreshSweepHeld();
      } else pressButton(button.id);
      return;
    }
    if (game.weightBar && pos.x >= game.weightBar.x && pos.x <= game.weightBar.x + game.weightBar.w
      && pos.y >= game.weightBar.y && pos.y <= game.weightBar.y + game.weightBar.h
      && humanCanAct() && game.phase === 'aim') {
      draggingWeight = true;
      game.aim.weight = weightFromBar(game.weightBar, pos.x);
      return;
    }
    if (humanCanSweep()) {
      mouseSweepHeld = true;
      refreshSweepHeld();
    }
  },
  onUp() {
    draggingWeight = false;
    mouseSweepHeld = false;
    refreshSweepHeld();
  },
  onWheel(deltaY) {
    if (humanCanAct() && game.phase === 'aim') {
      game.aim.weight = clamp(game.aim.weight - Math.sign(deltaY) * 7, WEIGHT.min, WEIGHT.max);
    }
  },
});

bindKeyboard({
  allowRepeat(key) {
    // SPACE repeats only count while a stone is sliding, where they
    // simply reaffirm the sweep hold; they never re-deliver.
    if (key === ' ') return game.phase === 'sliding';
    return ['a', 'd', 'w', 's', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']
      .includes(key.length === 1 ? key.toLowerCase() : key);
  },
  onKeyDown(rawKey, event) {
    if (rawKey === ' ') spaceHeld = true;
    const key = rawKey.length === 1 ? rawKey.toLowerCase() : rawKey;
    if (key === ' ' || key === 'ArrowUp' || key === 'ArrowDown') event.preventDefault();
    audio.ensureStarted();
    if (key === 'h') { game.help = !game.help; return; }
    if (key === 'm') {
      game.muted = !game.muted;
      audio.setMuted(game.muted);
      showMessage(game.muted ? 'Sound off' : 'Sound on', 1.2);
      return;
    }
    if (key === 'p' && game.screen === 'play') { game.paused = !game.paused; return; }
    if (game.screen === 'menu') {
      if (key === 'Enter' || key === ' ') startMatch('ai');
      return;
    }
    if (game.screen === 'endScore' && (key === 'Enter' || key === ' ')) {
      pressButton('next-end');
      return;
    }
    if (game.screen === 'matchEnd' && (key === 'Enter' || key === ' ')) {
      startMatch(game.mode);
      return;
    }
    if (key === 'c') { game.houseZoom = !game.houseZoom; return; }
    if (key === 'r' && game.phase === 'aim' && lastReplay.length > 4) {
      game.phase = 'replay';
      game.replayIndex = 0;
      return;
    }
    if (game.phase === 'sliding' && humanCanSweep()) {
      if (key === ' ') refreshSweepHeld();
      if (key === 'ArrowLeft' || key === 'a') sweepInput.arrowTap(-1, game.time);
      if (key === 'ArrowRight' || key === 'd') sweepInput.arrowTap(1, game.time);
      return;
    }
    if (!humanCanAct() || game.phase !== 'aim') return;
    if (key === ' ' || key === 'Enter') deliver();
    else if (key === 'a' || key === 'ArrowLeft') game.aim.angle -= 0.0035;
    else if (key === 'd' || key === 'ArrowRight') game.aim.angle += 0.0035;
    else if (key === 'w' || key === 'ArrowUp') {
      game.aim.weight = clamp(game.aim.weight + 4, WEIGHT.min, WEIGHT.max);
    } else if (key === 's' || key === 'ArrowDown') {
      game.aim.weight = clamp(game.aim.weight - 4, WEIGHT.min, WEIGHT.max);
    } else if (key === 'q') game.aim.spinDir = -1;
    else if (key === 'e') game.aim.spinDir = 1;
    game.aim.angle = clamp(game.aim.angle, -0.34, 0.34);
  },
  onKeyUp(rawKey) {
    if (rawKey === ' ') {
      spaceHeld = false;
      refreshSweepHeld();
    }
  },
});

// Never leave the brush stuck on if the window loses focus mid-hold.
window.addEventListener('blur', () => {
  spaceHeld = false;
  mouseSweepHeld = false;
  sweepInput.setHeld(false);
});

// Test hooks: the same functions the game itself uses, exposed so the
// rules and physics can be verified headlessly against the real build.
window.__frostline = {
  get game() { return game; },
  scoreEnd,
  nextHammer,
  stepPhysics,
  createStone,
  simulateShot,
  chooseAiShotBySimulation,
  applyScreenshotScenario,
  startMatch,
  deliver,
};

render();
requestAnimationFrame(frame);
