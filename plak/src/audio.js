// The cartridge: reads the song at whatever speed the record really moves,
// backwards too, and adds what a stylus on vinyl adds — surface noise, ticks, the thump of a drop.
// Two sources, like a cutting lathe's monitor switch: TAPE is the master the record was cut from,
// GROOVE is what the stylus reads off the cut itself (its sideways swing, from the very numbers
// the shader draws the groove with).
const WORKLET = /* js */ `
class Deck extends AudioWorkletProcessor {
  constructor() {
    super();
    this.L = null; this.R = null; this.n = 0; this.bsr = 48000;
    this.pos = 0; this.vel = 0; this.tgt = 0; this.tv = 0;
    this.down = 0; this.g = 0;
    this.xL = 0; this.xR = 0; this.yL = 0; this.yR = 0;
    this.lp = 0; this.lx = 0;
    this.thump = -1; this.thumpA = 0;
    this.clicks = [];
    this.skid = 0; this.skidAcc = 0;
    this.seed = 22695477;
    this.tick = 0;
    this.G = null; this.gn = 0; this.grate = 8000; this.gGain = 1;
    this.mix = 0; this.mixT = 0;
    this.port.onmessage = (e) => this.msg(e.data);
  }
  rnd() { this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0; return this.seed / 4294967296; }
  msg(m) {
    if (m.type === 'load') { this.L = m.L; this.R = m.R; this.n = m.L.length; this.bsr = m.sr; }
    else if (m.type === 'groove') { this.G = m.data; this.gn = m.data.length; this.grate = m.rate; this.gGain = m.gain; }
    else if (m.type === 'src') this.mixT = m.g;
    else if (m.type === 's') {
      if (m.jump) { this.pos = m.t; this.vel = m.v; }
      this.tgt = m.t; this.tv = m.v; this.down = m.d; this.skid = m.k;
    }
    else if (m.type === 'thump') { this.thump = 0; this.thumpA = m.a; }
    else if (m.type === 'click') this.clicks.push({ t: 0, a: m.a, d: m.dur || 0.0006, lp: m.lp ? 1 : 0, s: 0, pan: 0.5 });
  }
  at(b, x) {
    const i = Math.floor(x), f = x - i, n = this.n;
    const y0 = i > 0 && i - 1 < n ? b[i - 1] : 0;
    const y1 = i >= 0 && i < n ? b[i] : 0;
    const y2 = i + 1 >= 0 && i + 1 < n ? b[i + 1] : 0;
    const y3 = i + 2 >= 0 && i + 2 < n ? b[i + 2] : 0;
    const c1 = 0.5 * (y2 - y0);
    const c2 = y0 - 2.5 * y1 + 2 * y2 - 0.5 * y3;
    const c3 = 0.5 * (y3 - y0) + 1.5 * (y1 - y2);
    return ((c3 * f + c2) * f + c1) * f + y1;
  }
  soft(x) {
    const a = Math.abs(x);
    return a < 0.82 ? x : Math.sign(x) * (0.82 + 0.18 * Math.tanh((a - 0.82) / 0.18));
  }
  process(_, outputs) {
    const o = outputs[0], oL = o[0], oR = o[1] || o[0];
    const sr = sampleRate;
    for (let j = 0; j < oL.length; j++) {
      // follow the record: feed-forward speed plus a gentle pull toward where it really is
      this.tgt += this.tv / sr;
      let err = this.tgt - this.pos;
      if (Math.abs(err) > 0.3) { this.pos = this.tgt; err = 0; }
      const cmd = this.tv + err * 24;
      this.vel += (cmd - this.vel) * 0.0035;
      this.pos += this.vel / sr;
      this.g += ((this.down ? 1 : 0) - this.g) * (this.down ? 0.01 : 0.004);

      let l = 0, r = 0;
      // the monitor switch crossfades in ~35 ms, so flipping it never clicks
      const m = (this.mix += (this.mixT - this.mix) * 0.0006);
      if (this.g > 1e-5) {
        if (this.L && m < 0.999) {
          const x = this.pos * this.bsr;
          if (x > -4 && x < this.n + 4) { l = this.at(this.L, x) * (1 - m); r = this.at(this.R, x) * (1 - m); }
        }
        if (this.G && m > 0.001) {
          // straight lines between samples: the stylus traces the groove exactly as the shader draws it
          const x = this.pos * this.grate;
          const i = Math.floor(x);
          if (i >= 0 && i + 1 < this.gn) {
            const s = (this.G[i] + (this.G[i + 1] - this.G[i]) * (x - i)) * this.gGain * m;
            l += s; r += s;
          }
        }
        l *= this.g; r *= this.g;
      }
      // surface noise scales with how fast the groove passes the stylus
      const sp = this.down ? Math.min(Math.abs(this.vel), 4) : 0;
      if (sp > 0.002) {
        const w = this.rnd() * 2 - 1;
        this.lp += (w - this.lp) * 0.3;
        const hiss = (this.lp - this.lx) * 0.0055 * sp;
        this.lx = this.lp;
        l += hiss; r += hiss * 0.85;
        if (this.rnd() < (2.4 * sp) / sr) this.clicks.push({ t: 0, a: Math.pow(this.rnd(), 3) * 0.3 + 0.015, d: 0.0002 + this.rnd() * 0.0006, lp: 0, s: 0, pan: this.rnd() });
        if (this.rnd() < (0.18 * sp) / sr) this.clicks.push({ t: 0, a: 0.12 + this.rnd() * 0.2, d: 0.0025, lp: 1, s: 0, pan: this.rnd() });
      }
      if (this.skid > 0) {
        this.skidAcc += this.skid / sr;
        while (this.skidAcc >= 1) { this.skidAcc -= 1; this.clicks.push({ t: 0, a: 0.22 + this.rnd() * 0.25, d: 0.0005, lp: 0, s: 0, pan: this.rnd() }); }
        const n = (this.rnd() * 2 - 1) * 0.06;
        l += n; r += n;
      }
      for (let c = this.clicks.length - 1; c >= 0; c--) {
        const k = this.clicks[c];
        let s = (this.rnd() * 2 - 1) * Math.exp(-k.t / k.d) * k.a;
        if (k.lp) { k.s += (s - k.s) * 0.08; s = k.s * 4; }
        l += s * (1.15 - 0.3 * k.pan); r += s * (0.85 + 0.3 * k.pan);
        k.t += 1 / sr;
        if (k.t > k.d * 9) this.clicks.splice(c, 1);
      }
      if (this.thump >= 0) {
        const t = this.thump;
        const s = this.thumpA * (Math.sin(2 * Math.PI * 47 * t) * Math.exp(-t / 0.075) + (this.rnd() * 2 - 1) * Math.exp(-t / 0.004) * 0.45);
        l += s; r += s;
        this.thump += 1 / sr;
        if (this.thump > 0.6) this.thump = -1;
      }
      // DC blocker: a still stylus makes no sound
      const yl = l - this.xL + 0.9995 * this.yL; this.xL = l; this.yL = yl;
      const yr = r - this.xR + 0.9995 * this.yR; this.xR = r; this.yR = yr;
      oL[j] = this.soft(yl);
      if (oR !== oL) oR[j] = this.soft(yr);
    }
    if (++this.tick % 6 === 0) this.port.postMessage({ pos: this.pos, vel: this.vel });
    return true;
  }
}
registerProcessor('deck', Deck);
`;

export class Deck {
  constructor() {
    this.ctx = null;
    this.node = null;
    this.pending = null;
    this.pos = 0;
    this.vel = 0;
    this._starting = null;
    this.pendingG = null;
    this.src = 0;
  }
  get live() { return !!this.node && this.ctx.state === 'running'; }
  start() {
    if (this._starting) return this._starting.then(() => this.ctx.state !== 'running' && this.ctx.resume());
    this._starting = (async () => {
      this.ctx = new AudioContext({ latencyHint: 'interactive' });
      const url = URL.createObjectURL(new Blob([WORKLET], { type: 'text/javascript' }));
      await this.ctx.audioWorklet.addModule(url);
      this.node = new AudioWorkletNode(this.ctx, 'deck', { numberOfInputs: 0, outputChannelCount: [2] });
      this.node.port.onmessage = (e) => { this.pos = e.data.pos; this.vel = e.data.vel; };
      this.out = this.ctx.createGain();
      this.out.gain.value = 0.92;
      this.node.connect(this.out).connect(this.ctx.destination);
      if (this.pending) this.load(...this.pending);
      if (this.pendingG) this.loadGroove(...this.pendingG);
      this.setSource(this.src);
      if (this.ctx.state !== 'running') await this.ctx.resume();
    })();
    return this._starting;
  }
  load(L, R, sr) {
    if (!this.node) { this.pending = [L, R, sr]; return; }
    this.pending = null;
    this.node.port.postMessage({ type: 'load', L: L.slice(), R: R.slice(), sr });
  }
  // disp: the groove's sideways swing in metres, one value per wave sample; gain levels it to the tape
  loadGroove(disp, rate, gain) {
    if (!this.node) { this.pendingG = [disp, rate, gain]; return; }
    this.pendingG = null;
    this.node.port.postMessage({ type: 'groove', data: disp.slice(), rate, gain });
  }
  setSource(g) {
    this.src = g;
    if (this.node) this.node.port.postMessage({ type: 'src', g });
  }
  state(t, v, down, skid, jump) {
    if (this.node) this.node.port.postMessage({ type: 's', t, v, d: down ? 1 : 0, k: skid, jump: !!jump });
  }
  thump(a) { if (this.node) this.node.port.postMessage({ type: 'thump', a }); }
  click(a, dur, lp) { if (this.node) this.node.port.postMessage({ type: 'click', a, dur, lp }); }
  suspend() { if (this.ctx && this.ctx.state === 'running') this.ctx.suspend(); }
  resume() { if (this.ctx && this.ctx.state !== 'running') this.ctx.resume(); }
}
