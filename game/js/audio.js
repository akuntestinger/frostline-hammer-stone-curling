// Procedural WebAudio: granite clicks, brush hiss and a scoring chime,
// synthesised live so the game ships with no audio files and makes no
// network requests. Everything is created after the first user gesture.

export class FrostlineAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.sweepNodes = null;
  }

  ensureStarted() {
    if (this.ctx || typeof window === 'undefined' || !window.AudioContext) return;
    this.ctx = new window.AudioContext();
    const length = this.ctx.sampleRate;
    this.noiseBuffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
  }

  setMuted(muted) {
    this.muted = muted;
    if (muted) this.stopSweep();
  }

  stoneClick(strength) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1900 + strength * 900, t);
    osc.frequency.exponentialRampToValueAtTime(700, t + 0.07);
    gain.gain.setValueAtTime(0.05 + strength * 0.22, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.13);
    // Granite crunch under the click.
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 2600;
    const noiseGain = this.ctx.createGain();
    noiseGain.gain.setValueAtTime(strength * 0.16, t);
    noiseGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
    noise.connect(filter).connect(noiseGain).connect(this.ctx.destination);
    noise.start(t, Math.random() * 0.5);
    noise.stop(t + 0.09);
  }

  deliverWhoosh() {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(300, t);
    filter.frequency.linearRampToValueAtTime(900, t + 0.35);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.06, t + 0.12);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
    noise.connect(filter).connect(gain).connect(this.ctx.destination);
    noise.start(t, Math.random() * 0.5);
    noise.stop(t + 0.65);
  }

  startSweep() {
    if (!this.ctx || this.muted || this.sweepNodes) return;
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    noise.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 3400;
    filter.Q.value = 0.7;
    const gain = this.ctx.createGain();
    gain.gain.value = 0.0001;
    gain.gain.exponentialRampToValueAtTime(0.05, this.ctx.currentTime + 0.15);
    noise.connect(filter).connect(gain).connect(this.ctx.destination);
    noise.start();
    this.sweepNodes = { noise, gain };
  }

  stopSweep() {
    if (!this.sweepNodes) return;
    const { noise, gain } = this.sweepNodes;
    gain.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + 0.12);
    noise.stop(this.ctx.currentTime + 0.15);
    this.sweepNodes = null;
  }

  scoreChime(points) {
    if (!this.ctx || this.muted) return;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    for (let i = 0; i < Math.min(points + 1, notes.length); i++) {
      const t = this.ctx.currentTime + i * 0.13;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = notes[i];
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.12, t + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.6);
    }
  }
}
