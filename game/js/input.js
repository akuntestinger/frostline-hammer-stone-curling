// Mouse and keyboard input. Aiming, weight, curl, delivery and the
// sweeping brush all work from either device; main.js owns what the
// inputs mean in each game phase.

import { SHEET, WEIGHT, clamp } from './config.js';

// Tracks how hard the player is brushing: holding sweep gives a solid
// base quality, and fast brush movement (mouse wiggle or alternating
// arrow taps) adds the rest, like real sweepers digging in.
export class SweepInput {
  constructor() {
    this.held = false;
    this.wiggleEnergy = 0;
    this.lastX = null;
    this.lastArrow = 0;
    this.lastArrowAt = 0;
  }

  setHeld(held) {
    this.held = held;
    if (!held) this.wiggleEnergy = 0;
  }

  mouseMoved(x, now) {
    if (this.lastX !== null && this.held) {
      this.wiggleEnergy = clamp(
        this.wiggleEnergy + Math.abs(x - this.lastX) / 260, 0, 0.4,
      );
    }
    this.lastX = x;
    this.lastMoveAt = now;
  }

  arrowTap(direction, now) {
    if (this.held && direction !== this.lastArrow && now - this.lastArrowAt < 0.45) {
      this.wiggleEnergy = clamp(this.wiggleEnergy + 0.16, 0, 0.4);
    }
    this.lastArrow = direction;
    this.lastArrowAt = now;
  }

  // 0 when not sweeping; ~0.62 for a plain hold; up to 1 with rhythm.
  quality(dt) {
    this.wiggleEnergy = Math.max(0, this.wiggleEnergy - dt * 0.55);
    if (!this.held) return 0;
    return clamp(0.62 + this.wiggleEnergy, 0, 1);
  }
}

export function bindMouseAim(canvas, handlers) {
  const toGame = (event) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  };
  canvas.addEventListener('mousemove', (event) => handlers.onMove(toGame(event), event));
  canvas.addEventListener('mousedown', (event) => handlers.onDown(toGame(event), event));
  window.addEventListener('mouseup', (event) => handlers.onUp(toGame(event), event));
  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    handlers.onWheel(event.deltaY);
  }, { passive: false });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
}

export function bindKeyboard(handlers) {
  window.addEventListener('keydown', (event) => {
    if (event.repeat && !handlers.allowRepeat(event.key)) return;
    handlers.onKeyDown(event.key, event);
  });
  window.addEventListener('keyup', (event) => handlers.onKeyUp(event.key, event));
}

// Angle from the hack toward a point, clamped to sane delivery lines.
export function aimAngleToward(x, y) {
  const angle = Math.atan2(y - SHEET.centreY, Math.max(x - SHEET.hackX, 60));
  return clamp(angle, -0.34, 0.34);
}

export function weightFromBar(bar, x) {
  const t = clamp((x - bar.x) / bar.w, 0, 1);
  return WEIGHT.min + t * (WEIGHT.max - WEIGHT.min);
}
