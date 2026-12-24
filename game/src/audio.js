// Tiny WebAudio synth for Emberdelta Ferry. No audio files: every sound is
// an oscillator or filtered noise made on the spot, started only after the
// player's first key or click so browsers stay happy.

export class DeltaAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.ambientTimer = 0;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return true;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    return true;
  }

  tone(freq, dur, type = 'sine', gain = 0.16, slideTo = null, delay = 0) {
    if (this.muted || !this.ensure()) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.exponentialRampToValueAtTime(gain, t0 + 0.02);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(env).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  noise(dur, gain = 0.08, freq = 900, delay = 0) {
    if (this.muted || !this.ensure()) return;
    const t0 = this.ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = freq;
    const env = this.ctx.createGain();
    env.gain.value = gain;
    src.connect(filter).connect(env).connect(this.master);
    src.start(t0);
  }

  pearl() {
    this.tone(1180, 0.16, 'sine', 0.12, 1760);
  }

  discover() {
    this.tone(523, 0.22, 'triangle', 0.14);
    this.tone(784, 0.3, 'triangle', 0.14, null, 0.12);
  }

  deliver() {
    [659, 880, 1108, 1318].forEach((f, i) => this.tone(f, 0.34, 'triangle', 0.16, null, i * 0.1));
    this.noise(0.4, 0.04, 2400, 0.05);
  }

  board() {
    this.noise(0.35, 0.1, 700);
    this.tone(196, 0.3, 'sine', 0.14, 147);
  }

  land() {
    this.noise(0.22, 0.08, 1100);
    this.tone(392, 0.18, 'triangle', 0.1);
  }

  denied() {
    this.tone(220, 0.18, 'square', 0.05, 185);
  }

  bump() {
    this.noise(0.15, 0.09, 420);
    this.tone(98, 0.2, 'sine', 0.12, 73);
  }

  win() {
    [523, 659, 784, 1046, 1318, 1568].forEach((f, i) => this.tone(f, 0.55, 'triangle', 0.16, null, i * 0.14));
  }

  // Soft water lapping and a far heron cry, on a slow timer from the loop.
  ambient(dt, sailing) {
    if (this.muted || !this.ctx) return;
    this.ambientTimer -= dt;
    if (this.ambientTimer > 0) return;
    this.ambientTimer = sailing ? 1.6 : 3.4;
    this.noise(sailing ? 0.7 : 0.5, sailing ? 0.05 : 0.025, sailing ? 650 : 480);
    if (Math.random() < 0.22) this.tone(880 + Math.random() * 240, 0.28, 'sine', 0.025, 660);
  }
}
