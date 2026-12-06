/* Bütün sesler Web Audio ile anlık sentezleniyor — ses dosyası yok.
   Karton "tok" sesi = kısa, alçak bir sinüs + filtrelenmiş gürültü. */

export class Sfx {
  constructor() {
    this.ctx = null;
    this.enabled = localStorage.getItem('kutu-ses') !== '0';
    this.last = 0;
  }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.enabled ? 0.9 : 0;
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.ratio.value = 4;
      this.master.connect(comp).connect(this.ctx.destination);
      const len = this.ctx.sampleRate * 1.5;
      this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  setEnabled(on) {
    this.enabled = on;
    localStorage.setItem('kutu-ses', on ? '1' : '0');
    if (this.ctx) this.master.gain.setTargetAtTime(on ? 0.9 : 0, this.ctx.currentTime, 0.05);
  }

  get ready() {
    return this.ctx && this.enabled && this.ctx.state === 'running';
  }

  _noise({ t = 0, dur = 0.2, type = 'bandpass', freq = 800, freqEnd, q = 1, gain = 0.3, attack = 0.004 }) {
    const c = this.ctx, now = c.currentTime + t;
    const src = c.createBufferSource();
    src.buffer = this.noise;
    const f = c.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq, now);
    if (freqEnd) f.frequency.exponentialRampToValueAtTime(freqEnd, now + dur);
    f.Q.value = q;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(gain, now + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    src.connect(f).connect(g).connect(this.master);
    src.start(now, Math.random() * 1.0, dur + 0.05);
    return g;
  }

  _tone({ t = 0, dur = 0.2, freq = 120, freqEnd, type = 'sine', gain = 0.3, attack = 0.003 }) {
    const c = this.ctx, now = c.currentTime + t;
    const o = c.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, now);
    if (freqEnd) o.frequency.exponentialRampToValueAtTime(freqEnd, now + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(gain, now + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    o.connect(g).connect(this.master);
    o.start(now);
    o.stop(now + dur + 0.05);
  }

  /* çarpma: i = 0..1 şiddet, size = kutu boyu (büyük kutu daha pes) */
  thud(i, size = 1) {
    if (!this.ready) return;
    const now = this.ctx.currentTime;
    if (now - this.last < 0.03) return;
    this.last = now;
    i = Math.min(1, Math.max(0.05, i));
    const pitch = 1 / Math.sqrt(size);
    const v = 0.9 + Math.random() * 0.2;
    this._tone({ dur: 0.16 + i * 0.08, freq: 150 * pitch * v, freqEnd: 70 * pitch, gain: 0.55 * i });
    this._noise({ dur: 0.09 + i * 0.06, type: 'bandpass', freq: 520 * pitch * v, freqEnd: 260, q: 1.1, gain: 0.5 * i });
    this._noise({ dur: 0.05, type: 'highpass', freq: 2400, gain: 0.08 * i });
  }

  pickup() {
    if (!this.ready) return;
    this._noise({ dur: 0.12, type: 'bandpass', freq: 1800, freqEnd: 900, q: 0.9, gain: 0.12 });
    this._tone({ dur: 0.09, freq: 240, freqEnd: 330, type: 'triangle', gain: 0.05 });
  }

  whoosh(strength = 1) {
    if (!this.ready) return;
    this._noise({ dur: 0.35, type: 'bandpass', freq: 400, freqEnd: 1500, q: 0.7, gain: 0.12 * strength, attack: 0.1 });
  }

  /* bant yırtılması: hızlı genlik titreşimli tiz gürültü */
  tape() {
    if (!this.ready) return;
    const c = this.ctx, now = c.currentTime;
    const src = c.createBufferSource();
    src.buffer = this.noise;
    const f = c.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = 1.4;
    f.frequency.setValueAtTime(3200, now);
    f.frequency.exponentialRampToValueAtTime(1100, now + 0.32);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, now);
    let t = now;
    while (t < now + 0.32) {
      g.gain.setValueAtTime(0.05 + Math.random() * 0.32, t);
      t += 0.006 + Math.random() * 0.012;
    }
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.36);
    src.connect(f).connect(g).connect(this.master);
    src.start(now, 0, 0.4);
  }

  flap(t = 0, pitch = 1) {
    if (!this.ready) return;
    this._noise({ t, dur: 0.22, type: 'bandpass', freq: 700 * pitch, freqEnd: 240, q: 0.8, gain: 0.2 });
    this._tone({ t: t + 0.12, dur: 0.12, freq: 120 * pitch, freqEnd: 80, gain: 0.12 });
  }

  slide() {
    if (!this.ready) return;
    this._noise({ dur: 0.45, type: 'bandpass', freq: 2600, freqEnd: 5200, q: 1.6, gain: 0.1, attack: 0.08 });
  }

  pop() {
    if (!this.ready) return;
    for (let k = 0; k < 6; k++) {
      this._tone({ t: k * 0.035 + Math.random() * 0.02, dur: 0.05, freq: 600 + Math.random() * 900, freqEnd: 300, type: 'triangle', gain: 0.03 });
    }
  }

  /* metal pençe: inharmonik kısa çınlama */
  clank(i = 0.5) {
    if (!this.ready) return;
    i = Math.min(1, Math.max(0.05, i));
    const base = 520 + Math.random() * 90;
    for (const [m, g] of [[1, 0.14], [2.76, 0.07], [5.4, 0.035]]) {
      this._tone({ dur: 0.18 + i * 0.12, freq: base * m, type: 'sine', gain: g * i });
    }
    this._noise({ dur: 0.04, type: 'highpass', freq: 3500, gain: 0.12 * i });
  }

  /* makara motoru: alçak vızıltı */
  winch(dur = 1) {
    if (!this.ready) return;
    const c = this.ctx, now = c.currentTime;
    const o = c.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(70, now);
    o.frequency.linearRampToValueAtTime(96, now + dur * 0.3);
    o.frequency.linearRampToValueAtTime(82, now + dur);
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 420;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.045, now + 0.08);
    g.gain.setValueAtTime(0.045, now + Math.max(0.1, dur - 0.15));
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    o.connect(f).connect(g).connect(this.master);
    o.start(now);
    o.stop(now + dur + 0.05);
    // dişli tıkırtısı
    this._noise({ dur: Math.min(0.5, dur), type: 'bandpass', freq: 2200, q: 4, gain: 0.025, attack: 0.05 });
  }

  tick() {
    if (!this.ready) return;
    this._tone({ dur: 0.04, freq: 1800, freqEnd: 1200, type: 'sine', gain: 0.025 });
  }
}
