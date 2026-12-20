// Aurora Skylanes — all sound is synthesized with WebAudio; no audio files.

export class Sfx {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engine = null;
  }
  ensure() {
    if (this.ctx) { if (this.ctx.state === "suspended") this.ctx.resume(); return; }
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();
      osc.type = "sawtooth"; osc2.type = "square";
      filter.type = "lowpass"; filter.frequency.value = 420;
      gain.gain.value = 0;
      osc.connect(filter); osc2.connect(filter); filter.connect(gain); gain.connect(this.ctx.destination);
      osc.start(); osc2.start();
      this.engine = { osc, osc2, gain, filter };
    } catch { this.ctx = null; }
  }
  setEngine(throttle, speedKt, flying) {
    if (!this.engine) return;
    const t = this.ctx.currentTime;
    const freq = 52 + throttle * 88 + speedKt * 0.12;
    this.engine.osc.frequency.setTargetAtTime(freq, t, 0.08);
    this.engine.osc2.frequency.setTargetAtTime(freq * 1.5 + 3, t, 0.08);
    this.engine.filter.frequency.setTargetAtTime(320 + throttle * 900, t, 0.1);
    this.engine.gain.gain.setTargetAtTime(this.muted || !flying ? 0 : 0.016 + throttle * 0.05, t, 0.12);
  }
  tone(freq, dur = 0.18, type = "sine", vol = 0.16, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator(), gain = this.ctx.createGain();
    osc.type = type; osc.frequency.value = freq;
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain); gain.connect(this.ctx.destination);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
  }
  click() { this.tone(880, 0.07, "triangle", 0.1); }
  ring(combo = 1) {
    const base = 660 + combo * 60;
    this.tone(base, 0.22, "sine", 0.2);
    this.tone(base * 1.5, 0.3, "sine", 0.16, 0.07);
  }
  thud() { this.tone(72, 0.3, "sine", 0.3); }
  crash() {
    this.tone(55, 0.55, "sawtooth", 0.28);
    this.tone(38, 0.7, "square", 0.2, 0.05);
  }
  fanfare(won) {
    const notes = won ? [523, 659, 784, 1047] : [392, 330, 262];
    notes.forEach((n, i) => this.tone(n, 0.34, "triangle", 0.18, i * 0.14));
  }
}
