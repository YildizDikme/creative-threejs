/* ─────────────────────────────────────────────────────────────
   PROSEDÜREL KARTON & KAĞIT SES MOTORU (Web Audio API)
   Harici ses dosyası indirmez; çarpışma hızına ve kutunun
   kütlesine göre gerçek zamanlı karton sesi sentezler.
   ───────────────────────────────────────────────────────────── */

const STORAGE_KEY = 'antigravity-kutu-sound';

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.noiseBuffer = null;
    this.enabled = this._loadPreference();
    this.lastImpactAt = 0;
  }

  _loadPreference() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved === null ? true : saved === '1';
    } catch {
      return true;
    }
  }

  _ensureContext() {
    if (!this.enabled) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.noiseBuffer = this._createNoiseBuffer(this.ctx);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  _createNoiseBuffer(ctx) {
    const length = Math.floor(ctx.sampleRate * 0.6);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    // Hafif kahverengi/pembe filtrelenmiş kağıt gürültüsü
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.95 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2 + white * 0.18) * 1.45;
    }
    return buffer;
  }

  unlock() {
    if (!this.enabled) return;
    this._ensureContext();
  }

  setEnabled(value) {
    this.enabled = Boolean(value);
    try {
      localStorage.setItem(STORAGE_KEY, this.enabled ? '1' : '0');
    } catch {
      // ignore storage errors
    }
    if (this.enabled) {
      this._ensureContext();
    }
  }

  toggle() {
    this.setEnabled(!this.enabled);
    if (this.enabled) {
      this.playClickTick();
    }
    return this.enabled;
  }

  /**
   * Karton kutunun zemine veya başka bir kutuya çarpma sesi.
   * @param {number} impactSpeed - Çarpışma hızı (m/s)
   * @param {number} pitchFactor - Küçük kutular daha tiz (1.35), büyükler daha tok (0.82)
   * @param {boolean} boxToBox - İki kartonun birbirine çarpması daha boş/kuru tınlar
   */
  playImpact(impactSpeed, pitchFactor = 1.0, boxToBox = false) {
    if (!this.enabled || impactSpeed < 0.65) return;
    const nowMs = performance.now();
    if (nowMs - this.lastImpactAt < 38) return;
    this.lastImpactAt = nowMs;

    const ctx = this._ensureContext();
    if (!ctx) return;

    const t = ctx.currentTime;
    const strength = Math.min(1, (impactSpeed - 0.55) / 7.5);
    const gainLevel = Math.pow(strength, 1.35) * 0.42;

    // 1) İçi boş karton gövde tınısı (alçak darbeli osilatör)
    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    osc.type = 'triangle';
    const baseFreq = (boxToBox ? 132 : 96) * pitchFactor * (0.94 + Math.random() * 0.12);
    osc.frequency.setValueAtTime(baseFreq * 1.45, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(42, baseFreq * 0.58), t + 0.095);

    oscGain.gain.setValueAtTime(0.0001, t);
    oscGain.gain.linearRampToValueAtTime(gainLevel * 0.72, t + 0.004);
    oscGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.115);

    osc.connect(oscGain);
    oscGain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.13);

    // 2) Oluklu mukavva yüzey darbesi (bant geçiren gürültü)
    if (this.noiseBuffer) {
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime((boxToBox ? 640 : 420) * pitchFactor, t);
      filter.Q.setValueAtTime(boxToBox ? 1.7 : 1.2, t);

      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.0001, t);
      nGain.gain.linearRampToValueAtTime(gainLevel * 0.9, t + 0.005);
      nGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.085);

      noise.connect(filter);
      filter.connect(nGain);
      nGain.connect(ctx.destination);
      noise.start(t, Math.random() * 0.25, 0.11);
    }
  }

  /** Kutu tutulup kaldırıldığında kuru kağıt sürtünme sesi */
  playGrab(pitchFactor = 1.0) {
    const ctx = this._ensureContext();
    if (!ctx || !this.noiseBuffer) return;

    const t = ctx.currentTime;
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(980 * pitchFactor, t);
    filter.frequency.exponentialRampToValueAtTime(1650 * pitchFactor, t + 0.075);
    filter.Q.setValueAtTime(1.9, t);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.11, t + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.085);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(t, Math.random() * 0.2, 0.1);
  }

  /** Kapak açılma + içinden karton kartın kayarak çıkması */
  playOpen(pitchFactor = 1.0) {
    const ctx = this._ensureContext();
    if (!ctx || !this.noiseBuffer) return;

    const t = ctx.currentTime;

    // A) Karton kapak kat açılma pıtırtısı
    const popOsc = ctx.createOscillator();
    const popGain = ctx.createGain();
    popOsc.type = 'sine';
    popOsc.frequency.setValueAtTime(175 * pitchFactor, t);
    popOsc.frequency.exponentialRampToValueAtTime(78 * pitchFactor, t + 0.065);
    popGain.gain.setValueAtTime(0.0001, t);
    popGain.gain.linearRampToValueAtTime(0.16, t + 0.006);
    popGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
    popOsc.connect(popGain);
    popGain.connect(ctx.destination);
    popOsc.start(t);
    popOsc.stop(t + 0.09);

    // B) Kalın pamuk kartın yukarı kayma hışırtısı
    const slide = ctx.createBufferSource();
    slide.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1250, t + 0.06);
    filter.frequency.exponentialRampToValueAtTime(2800, t + 0.28);
    filter.Q.setValueAtTime(1.5, t + 0.06);

    const sGain = ctx.createGain();
    sGain.gain.setValueAtTime(0.0001, t + 0.06);
    sGain.gain.linearRampToValueAtTime(0.14, t + 0.13);
    sGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.31);

    slide.connect(filter);
    filter.connect(sGain);
    sGain.connect(ctx.destination);
    slide.start(t + 0.055, 0.08, 0.28);
  }

  /** Kartın içeri inip iki kapağın sırayla kapanma sesi */
  playClose(pitchFactor = 1.0) {
    const ctx = this._ensureContext();
    if (!ctx || !this.noiseBuffer) return;

    const t = ctx.currentTime;
    const taps = [0, 0.095];

    taps.forEach((offset, idx) => {
      const start = t + offset;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      const f = (idx === 0 ? 145 : 112) * pitchFactor;
      osc.frequency.setValueAtTime(f, start);
      osc.frequency.exponentialRampToValueAtTime(52, start + 0.065);

      g.gain.setValueAtTime(0.0001, start);
      g.gain.linearRampToValueAtTime(idx === 0 ? 0.11 : 0.16, start + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, start + 0.075);

      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.085);

      const n = ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const filt = ctx.createBiquadFilter();
      filt.type = 'bandpass';
      filt.frequency.setValueAtTime(idx === 0 ? 920 : 620, start);
      filt.Q.setValueAtTime(1.4, start);

      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.0001, start);
      ng.gain.linearRampToValueAtTime(0.09, start + 0.006);
      ng.gain.exponentialRampToValueAtTime(0.0001, start + 0.065);

      n.connect(filt);
      filt.connect(ng);
      ng.connect(ctx.destination);
      n.start(start, 0.1 + idx * 0.1, 0.08);
    });
  }

  /** Hafif mekanik tık (ses aç/kapat gibi arayüz aksiyonları) */
  playClickTick() {
    const ctx = this._ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, t);
    osc.frequency.exponentialRampToValueAtTime(220, t + 0.03);
    g.gain.setValueAtTime(0.06, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.032);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.036);
  }

  /** Metal vinç pençesi şaklama / çarpışma sesi */
  playClank(strength = 0.65) {
    const ctx = this._ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const amp = Math.min(1, Math.max(0.12, strength)) * 0.16;

    // İki uyumsuz metalik armonik (çelik pençe tınısı)
    const freqs = [780 + Math.random() * 90, 1480 + Math.random() * 140, 2320 + Math.random() * 180];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * 0.88, t + 0.11);

      const level = amp * (idx === 0 ? 0.75 : idx === 1 ? 0.45 : 0.25);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(level, t + 0.003);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.08 + idx * 0.025);

      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.14);
    });
  }

  /** Vinç kaldırma veya hızlı fırlatma hava hışırtısı */
  playWhoosh(strength = 0.55) {
    const ctx = this._ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filt = ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.setValueAtTime(360, t);
    filt.frequency.exponentialRampToValueAtTime(1180, t + 0.18);
    filt.Q.setValueAtTime(1.1, t);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(Math.min(0.16, strength * 0.14), t + 0.05);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);

    src.connect(filt);
    filt.connect(g);
    g.connect(ctx.destination);
    src.start(t, Math.random() * 0.15, 0.26);
  }
}
