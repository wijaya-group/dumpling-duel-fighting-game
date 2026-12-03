// DUMPLING DUEL — synthesized sound effects with WebAudio. No audio files:
// every sound is built from oscillators and filtered noise at play time.
// The context is created lazily on the first user gesture so headless runs
// and screenshot staging stay silent and error-free.
export class SoundBank {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
  }
  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return true;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.35;
      this.master.connect(this.ctx.destination);
      return true;
    } catch {
      return false;
    }
  }
  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.35;
    return this.muted;
  }
  tone(freq, dur, type = 'sine', vol = 0.5, slideTo = null) {
    if (!this.ctx || this.muted) return;
    try {
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
      gain.gain.setValueAtTime(vol, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(gain); gain.connect(this.master);
      osc.start(t); osc.stop(t + dur + 0.02);
    } catch { /* sound is garnish, never fatal */ }
  }
  noise(dur, vol = 0.4, filterFreq = 1200) {
    if (!this.ctx || this.muted) return;
    try {
      const t = this.ctx.currentTime;
      const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass'; filter.frequency.value = filterFreq; filter.Q.value = 0.8;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(vol, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      src.connect(filter); filter.connect(gain); gain.connect(this.master);
      src.start(t);
    } catch { /* sound is garnish, never fatal */ }
  }
  jab() { this.noise(0.07, 0.5, 900); this.tone(190, 0.08, 'square', 0.25, 90); }
  kick() { this.noise(0.11, 0.6, 500); this.tone(130, 0.12, 'square', 0.3, 60); }
  block() { this.tone(880, 0.06, 'triangle', 0.3, 660); this.noise(0.05, 0.25, 3200); }
  special() { this.noise(0.35, 0.4, 2400); this.tone(320, 0.3, 'sawtooth', 0.2, 980); }
  jump() { this.tone(280, 0.12, 'sine', 0.2, 560); }
  ko() {
    // A little gong: inharmonic partials ringing out.
    this.tone(196, 1.4, 'sine', 0.5);
    this.tone(294, 1.1, 'sine', 0.3);
    this.tone(392, 0.9, 'triangle', 0.2);
    this.noise(0.5, 0.3, 300);
  }
  round() { this.tone(523, 0.14, 'square', 0.25); this.tone(784, 0.22, 'square', 0.25); }
  cheer() { this.noise(0.9, 0.25, 1400); this.noise(0.7, 0.18, 900); }
  steam() { this.noise(0.5, 0.2, 3600); }
}
