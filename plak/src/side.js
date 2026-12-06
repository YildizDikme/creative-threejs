// Side A — three short pieces, composed note by note and synthesised in the browser.
// Nothing is sampled: every drum, key and voice below is computed sample by sample,
// then a room (convolution) and a bus compressor glue the mix together.
const SR = 48000;
const TAU = Math.PI * 2;
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
const yieldUI = () => new Promise((r) => setTimeout(r, 0));

function prng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

class Biquad {
  constructor(type, f, q) { this.x1 = this.x2 = this.y1 = this.y2 = 0; this.set(type, f, q); }
  set(type, f, q) {
    const w = (TAU * Math.min(f, SR * 0.45)) / SR;
    const cs = Math.cos(w), al = Math.sin(w) / (2 * q);
    let b0, b1, b2;
    if (type === 'lp') { b0 = (1 - cs) / 2; b1 = 1 - cs; b2 = (1 - cs) / 2; }
    else if (type === 'hp') { b0 = (1 + cs) / 2; b1 = -(1 + cs); b2 = (1 + cs) / 2; }
    else { b0 = al; b1 = 0; b2 = -al; }
    const a0 = 1 + al;
    this.b0 = b0 / a0; this.b1 = b1 / a0; this.b2 = b2 / a0; this.a1 = (-2 * cs) / a0; this.a2 = (1 - al) / a0;
  }
  run(x) {
    const y = this.b0 * x + this.b1 * this.x1 + this.b2 * this.x2 - this.a1 * this.y1 - this.a2 * this.y2;
    this.x2 = this.x1; this.x1 = x; this.y2 = this.y1; this.y1 = y;
    return y;
  }
}
function blep(t, dt) {
  if (t < dt) { t /= dt; return t + t - t * t - 1; }
  if (t > 1 - dt) { t = (t - 1) / dt; return t * t + t + t + 1; }
  return 0;
}

// ---------------------------------------------------------------- one-shots
function kickS(rnd) {
  const n = Math.floor(0.6 * SR), o = new Float32Array(n);
  const hp = new Biquad('hp', 2600, 0.7);
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    ph += (TAU * (44 + 121 * Math.exp(-t / 0.021))) / SR;
    const env = t < 0.003 ? t / 0.003 : t < 0.04 ? 1 : Math.exp(-(t - 0.04) / 0.1);
    const click = t < 0.02 ? hp.run(rnd() * 2 - 1) * 0.17 * Math.exp(-t / 0.0024) : 0;
    o[i] = Math.sin(ph) * env * 0.95 + click;
  }
  return o;
}
function snareS(rnd) {
  const n = Math.floor(0.45 * SR), o = new Float32Array(n);
  const bp = new Biquad('bp', 2100, 0.65), hp = new Biquad('hp', 5200, 0.5);
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR, w = rnd() * 2 - 1;
    ph += (TAU * (165 + 40 * Math.exp(-t / 0.03))) / SR;
    const tri = (2 / Math.PI) * Math.asin(Math.sin(ph));
    o[i] = bp.run(w) * 1.1 * Math.exp(-t / 0.05) + hp.run(w) * 0.16 * Math.exp(-t / 0.027) + tri * 0.3 * Math.exp(-t / 0.032);
  }
  return o;
}
function clapS(rnd) {
  const n = Math.floor(0.5 * SR), o = new Float32Array(n);
  const bp = new Biquad('bp', 1250, 1.1), bt = new Biquad('bp', 1300, 0.9);
  for (let i = 0; i < n; i++) {
    const t = i / SR, w = rnd() * 2 - 1;
    let e = 0;
    for (const d of [0, 0.011, 0.023]) if (t >= d) e += Math.exp(-(t - d) / 0.0055);
    const tail = t >= 0.032 ? Math.exp(-(t - 0.032) / 0.06) * 0.26 : 0;
    o[i] = bp.run(w) * e * 0.9 + bt.run(w) * tail * 2.2;
  }
  return o;
}
function hatS(rnd, open) {
  const n = Math.floor((open ? 0.5 : 0.12) * SR), o = new Float32Array(n);
  const hp = new Biquad('hp', 7800, 0.7), hp2 = new Biquad('hp', 7800, 0.7);
  const tau = open ? 0.06 : 0.011;
  for (let i = 0; i < n; i++) o[i] = hp2.run(hp.run(rnd() * 2 - 1)) * Math.exp(-i / SR / tau) * (open ? 0.13 : 0.11) * 1.6;
  return o;
}
function bassS(midi) {
  const f = mtof(midi), n = Math.floor(2.2 * SR), o = new Float32Array(n);
  const lp = new Biquad('lp', 760, 0.707);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const env = t < 0.008 ? (t / 0.008) * 0.4 : 0.28 + 0.12 * Math.exp(-(t - 0.008) / 0.18);
    const tri = (2 / Math.PI) * Math.asin(Math.sin(TAU * 2 * f * t));
    o[i] = lp.run((Math.sin(TAU * f * t) + tri * 0.16) * env);
  }
  return o;
}
function rhodesS(midi) {
  const f = mtof(midi), n = Math.floor(3.4 * SR), o = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const beta = 1.5 * Math.exp(-t / 0.3) + 0.16;
    const env = t < 0.004 ? t / 0.004 : 0.375 + 0.625 * Math.exp(-(t - 0.004) / 0.9);
    const tine = 0.375 * Math.exp(-t / 0.07) * Math.sin(TAU * 7.03 * f * t);
    o[i] = (Math.sin(TAU * f * t + beta * Math.sin(TAU * f * t)) + tine) * env * 0.12;
  }
  return o;
}
function sawChord(notes, cents, dur, lpFn, envFn, len) {
  const n = Math.floor(len * SR), o = new Float32Array(n);
  const voices = [];
  for (const m of notes) for (const c of cents) voices.push({ dt: (mtof(m) * Math.pow(2, c / 1200)) / SR, p: Math.random() });
  const lp = new Biquad('lp', 2000, 1);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    let s = 0;
    for (const v of voices) {
      v.p += v.dt;
      if (v.p >= 1) v.p -= 1;
      s += 2 * v.p - 1 - blep(v.p, v.dt);
    }
    if ((i & 31) === 0) { const [fc, q] = lpFn(t); lp.set('lp', fc, q); }
    o[i] = lp.run(s) * envFn(t, dur);
  }
  return o;
}
const stabS = (notes, dur) => sawChord(notes, [-9, 8], dur,
  (t) => [650 + 3150 * Math.exp(-t / 0.07), 2],
  (t, d) => (t < 0.004 ? t / 0.004 : 1) * (t > d ? Math.exp(-(t - d) / 0.05) : 1) * 0.075, dur + 0.4);
const padS = (notes, dur) => sawChord(notes, [-11, 10], dur,
  () => [1100, 0.707],
  (t, d) => Math.min(1, t / 0.7) * (t > d ? Math.exp(-(t - d) / 0.5) : 1) * 0.03, dur + 2.6);
function aahS(midi, dur, rnd) {
  const f = mtof(midi), n = Math.floor((dur + 0.6) * SR), o = new Float32Array(n);
  const form = [[760, 7, 1.0], [1120, 9, 0.5], [2600, 11, 0.22], [3400, 12, 0.1]].map(([fr, q, a]) => ({ b: new Biquad('bp', fr, q), a }));
  const ph = [rnd(), rnd()];
  const det = [-7, 6];
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const vib = Math.min(1, t / 0.35) * 14 * Math.sin(TAU * 5.2 * t);
    let src = 0;
    for (let k = 0; k < 2; k++) {
      const dt = (f * Math.pow(2, (det[k] + vib) / 1200)) / SR;
      ph[k] += dt;
      if (ph[k] >= 1) ph[k] -= 1;
      src += 2 * ph[k] - 1 - blep(ph[k], dt);
    }
    let y = 0;
    for (const fm of form) y += fm.b.run(src) * fm.a;
    const env = (t < 0.035 ? t / 0.035 : 0.71 + 0.29 * Math.exp(-(t - 0.06) / 0.3)) * (t > dur ? Math.exp(-(t - dur) / 0.09) : 1);
    o[i] = y * env * 0.42;
  }
  return o;
}
function pluckS(midi) {
  const f = mtof(midi), n = Math.floor(0.6 * SR), o = new Float32Array(n);
  const lp = new Biquad('lp', 3400, 0.707);
  const dt = f / SR;
  let p = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    p += dt;
    if (p >= 1) p -= 1;
    const sq = (p < 0.5 ? 1 : -1) + blep(p, dt) - blep((p + 0.5) % 1, dt);
    if ((i & 31) === 0) lp.set('lp', 500 + 2900 * Math.exp(-t / 0.06), 0.707);
    o[i] = lp.run(sq) * 0.06 * Math.exp(-t / 0.11);
  }
  return o;
}

// ---------------------------------------------------------------- mixer
function bus(len) { return { L: new Float32Array(len), R: new Float32Array(len) }; }
function add(b, s, t0, gain, pan = 0, send = null, sendAmt = 0, rel = null) {
  const i0 = Math.round(t0 * SR);
  const a = ((pan + 1) * Math.PI) / 4;
  const gl = gain * Math.SQRT2 * Math.cos(a), gr = gain * Math.SQRT2 * Math.sin(a);
  const relAt = rel ? Math.round(rel.at * SR) : Infinity;
  const relTau = rel ? rel.tau * SR : 1;
  let end = s.length;
  if (rel) end = Math.min(end, relAt + Math.ceil(relTau * 7));
  const max = b.L.length;
  for (let i = 0; i < end; i++) {
    const j = i0 + i;
    if (j >= max) break;
    if (j < 0) continue;
    let v = s[i];
    if (i > relAt) v *= Math.exp(-(i - relAt) / relTau);
    b.L[j] += v * gl;
    b.R[j] += v * gr;
    if (send) { send.L[j] += v * gl * sendAmt; send.R[j] += v * gr * sendAmt; }
  }
}

function makeSession(len, rnd) {
  const dry = bus(len), send = bus(len), keys = bus(len), stabs = bus(len);
  const cache = new Map();
  const get = (k, make) => { if (!cache.has(k)) cache.set(k, make()); return cache.get(k); };
  const kit = {
    kick: kickS(rnd), snare: snareS(rnd), clap: clapS(rnd),
    hats: [0, 1, 2, 3].map(() => hatS(rnd, false)), open: [0, 1].map(() => hatS(rnd, true)),
  };
  const D = 0.9; // drum bus
  return {
    rnd, dry, send, keys, stabs, sweep: [],
    kick(t, v = 1) { add(dry, kit.kick, t, D * v); },
    snare(t, v = 1) { add(dry, kit.snare, t, D * v, 0, send, 0.35); },
    clap(t, v = 1) { add(dry, kit.clap, t, D * v, 0, send, 0.6); },
    hat(t, v = 1, open = false) {
      const s = open ? kit.open[(rnd() * 2) | 0] : kit.hats[(rnd() * 4) | 0];
      add(dry, s, t, D * v, 0.18);
    },
    bass(t, m, dur, v = 1) { add(dry, get('b' + m, () => bassS(m)), t, v, 0, null, 0, { at: dur, tau: 0.035 }); },
    rhodes(t, m, dur, v = 1) { add(keys, get('r' + m, () => rhodesS(m)), t, v, (rnd() * 2 - 1) * 0.3, null, 0, { at: dur, tau: 0.14 }); },
    stab(t, notes, dur, v = 1) { add(stabs, get('s' + notes.join() + dur.toFixed(3), () => stabS(notes, dur)), t, v); },
    pad(t, notes, dur, v = 1) { add(dry, get('p' + notes.join() + dur.toFixed(3), () => padS(notes, dur)), t, v, 0, send, 1); },
    aah(t, m, dur, v = 1) { add(dry, get('a' + m + dur.toFixed(3), () => aahS(m, dur, rnd)), t, v, 0, send, 0.5); },
    pluck(t, m, v = 1) { add(dry, get('k' + m, () => pluckS(m)), t, v, (rnd() * 2 - 1) * 0.45, send, 0.35); },
  };
}

// ---------------------------------------------------------------- pieces
const plumbLine = {
  name: 'Plumb Line', bpm: 84, bars: 16,
  play(S, T) {
    const beat = 60 / this.bpm, bar = beat * 4, st = beat / 4;
    const sw = (i) => (i % 2 ? st * 0.17 : 0);
    const chords = [
      { b: 38, n: [53, 57, 60, 64] },
      { b: 43, n: [53, 59, 64, 69] },
      { b: 36, n: [52, 55, 59, 62] },
      { b: 45, n: [55, 61, 64, 70] },
    ];
    const melody = [[0, 81, 2], [3, 79, 1], [4, 77, 3], [8, 74, 2], [10, 77, 2], [12, 76, 4]];
    for (let i = 0; i < this.bars; i++) {
      const t0 = T + i * bar;
      const ch = chords[i % 4];
      const last = i === this.bars - 1;
      ch.n.forEach((n, k) => S.rhodes(t0 + k * 0.011, n, last ? bar * 1.6 : bar * 0.62, 0.9));
      if (i % 2 === 1 && !last) ch.n.forEach((n, k) => S.rhodes(t0 + 10 * st + sw(10) + k * 0.009, n, bar * 0.3, 0.55));
      if (i >= 2 && i < 14) {
        S.kick(t0, 0.95);
        S.kick(t0 + 7 * st + sw(7), 0.55);
        S.kick(t0 + 10 * st, 0.8);
        S.snare(t0 + 4 * st + 0.012, 0.85);
        S.snare(t0 + 12 * st + 0.014, 0.9);
        for (let k = 0; k < 16; k += 2) S.hat(t0 + k * st + sw(k), k % 4 === 0 ? 0.55 : 0.35);
        if (i % 2) S.hat(t0 + 14 * st, 0.5, true);
        S.hat(t0 + 15 * st + sw(15), 0.22);
      }
      if (i >= 1 && i < 15) {
        S.bass(t0, ch.b, beat * 1.4, 0.95);
        S.bass(t0 + 10 * st + sw(10), ch.b + 7, beat * 0.8, 0.75);
        S.bass(t0 + 14 * st, ch.b + (i % 4 === 3 ? -1 : 2), beat * 0.4, 0.6);
      }
      if (i >= 4 && i < 12) for (const [s, n, d] of melody) if ((i % 2 === 0) === (s < 8)) S.rhodes(t0 + s * st + sw(s), n, d * st * 1.5, 0.7);
    }
    return this.bars * bar + 2.2;
  },
};

const ceiling = {
  name: 'Ceiling', bpm: 122, bars: 24,
  play(S, T) {
    const beat = 60 / this.bpm, bar = beat * 4, st = beat / 4;
    const prog = [
      { b: 45, n: [60, 64, 67, 71] },
      { b: 41, n: [57, 60, 64, 67] },
      { b: 36, n: [55, 59, 62, 64] },
      { b: 43, n: [55, 59, 62, 65] },
    ];
    S.sweep.push([T, 500], [T + 8 * bar, 5200], [T + 12 * bar, 5200], [T + 13 * bar, 900], [T + 14 * bar, 5200], [T + 22 * bar, 5200], [T + 24 * bar, 700]);
    for (let i = 0; i < this.bars; i++) {
      const t0 = T + i * bar;
      const ch = prog[Math.floor(i / 2) % 4];
      const breakdown = i === 12 || i === 13;
      if (i < 22 && !breakdown) for (let k = 0; k < 4; k++) S.kick(t0 + k * beat, 1);
      if (i >= 4 && i < 22) { S.clap(t0 + beat, 0.9); S.clap(t0 + 3 * beat, 0.95); }
      if (i >= 2) for (let k = 0; k < 16; k++) S.hat(t0 + k * st, k % 2 ? 0.18 : 0.12);
      if (i >= 4 && !breakdown) for (const k of [2, 6, 10, 14]) S.hat(t0 + k * st, 0.7, true);
      if (i >= 4 && i < 22 && !breakdown) for (const k of [2, 6, 10, 14]) S.bass(t0 + k * st, ch.b + (k === 10 ? 12 : 0), st * 1.6, 0.9);
      if (i >= 2) for (const k of [3, 6, 11, 14]) S.stab(t0 + k * st, ch.n, st * 1.4, breakdown ? 0.7 : 1);
    }
    return this.bars * bar + 2.0;
  },
};

const starOnAString = {
  name: 'Star on a String', bpm: 96, bars: 16,
  play(S, T) {
    const beat = 60 / this.bpm, bar = beat * 4, st = beat / 4;
    const chords = [
      { b: 40, n: [52, 55, 59, 62] },
      { b: 36, n: [48, 52, 55, 59] },
      { b: 43, n: [50, 55, 59, 62] },
      { b: 38, n: [50, 54, 57, 62] },
    ];
    const aahNotes = [64, 60, 67, 62];
    for (let i = 0; i < this.bars; i++) {
      const t0 = T + i * bar;
      const ch = chords[i % 4];
      S.pad(t0, ch.n, bar * 0.95, 0.9);
      if (i % 2 === 0) S.aah(t0, aahNotes[(i / 2) % 4], beat * 1.5, 1);
      if (i >= 2 && i < 15) {
        S.kick(t0, 1);
        S.kick(t0 + 10 * st, 0.85);
        S.kick(t0 + 7 * st, 0.4);
        S.snare(t0 + 4 * st, 0.95);
        S.snare(t0 + 12 * st, 1);
        for (const k of [7, 9, 15]) S.snare(t0 + k * st, 0.16);
        for (let k = 0; k < 16; k += 2) S.hat(t0 + k * st, k % 4 ? 0.3 : 0.5);
        if (i % 4 === 3) S.hat(t0 + 13 * st, 0.4);
      }
      if (i >= 2) {
        S.bass(t0, ch.b, beat * 1.2, 1);
        S.bass(t0 + 6 * st, ch.b, st * 1.5, 0.7);
        S.bass(t0 + 10 * st, ch.b + 7, beat, 0.85);
      }
      if (i >= 8 && i < 15) {
        const arp = ch.n.map((n) => n + 12);
        for (let k = 0; k < 16; k++) if (k % 3 !== 2) S.pluck(t0 + k * st, arp[(k + i) % 4], k % 4 === 0 ? 1 : 0.7);
      }
    }
    return this.bars * bar + 2.4;
  },
};

export const PIECES = [plumbLine, ceiling, starOnAString];

function roomIR(ctx, seconds, rnd) {
  const len = Math.floor(seconds * SR);
  const b = ctx.createBuffer(2, len, SR);
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c);
    for (let i = 0; i < len; i++) {
      const t = i / SR;
      d[i] = (rnd() * 2 - 1) * Math.exp(-t / (seconds * 0.22)) * (t < 0.012 ? t / 0.012 : 1);
    }
  }
  return b;
}

export async function composeSide(onProgress) {
  const head = 0.8, gap = 2.6;
  const lens = PIECES.map((p) => (p.bars * 240) / p.bpm + 2.6);
  const total = head + lens.reduce((a, b) => a + b, 0) + gap * (PIECES.length - 1) + 0.8;
  const len = Math.ceil(total * SR);
  const rnd = prng(20261202);
  const S = makeSession(len, rnd);
  const tracks = [];
  let t = head;
  for (let i = 0; i < PIECES.length; i++) {
    const p = PIECES[i];
    const l = p.play(S, t);
    tracks.push({ name: p.name, start: t, dur: (p.bars * 240) / p.bpm });
    t += l + gap;
    onProgress && onProgress((i + 1) / (PIECES.length + 1));
    await yieldUI();
  }

  // keys: tremolo; stabs: the filter sweep of "Ceiling"
  for (let i = 0; i < len; i++) {
    const g = 0.85 + 0.18 * Math.sin((TAU * 4.6 * i) / SR);
    const kl = S.keys.L[i] * g, kr = S.keys.R[i] * g;
    S.dry.L[i] += kl; S.dry.R[i] += kr;
    S.send.L[i] += kl * 0.45; S.send.R[i] += kr * 0.45;
  }
  const sw = S.sweep;
  const cutoff = (time) => {
    if (!sw.length || time <= sw[0][0]) return sw.length ? sw[0][1] : 5000;
    for (let k = 1; k < sw.length; k++) if (time <= sw[k][0]) {
      const [t0, f0] = sw[k - 1], [t1, f1] = sw[k];
      return t1 === t0 ? f1 : f0 + ((f1 - f0) * (time - t0)) / (t1 - t0);
    }
    return sw[sw.length - 1][1];
  };
  const fl = new Biquad('lp', 5000, 0.707), fr = new Biquad('lp', 5000, 0.707);
  for (let i = 0; i < len; i++) {
    if ((i & 63) === 0) { const c = cutoff(i / SR); fl.set('lp', c, 0.707); fr.set('lp', c, 0.707); }
    const l = fl.run(S.stabs.L[i]), r = fr.run(S.stabs.R[i]);
    S.dry.L[i] += l; S.dry.R[i] += r;
    S.send.L[i] += l * 0.3; S.send.R[i] += r * 0.3;
  }
  await yieldUI();

  // room and glue
  const ctx = new OfflineAudioContext(2, len, SR);
  const mk = (b) => { const ab = ctx.createBuffer(2, len, SR); ab.copyToChannel(b.L, 0); ab.copyToChannel(b.R, 1); const s = ctx.createBufferSource(); s.buffer = ab; return s; };
  const dry = mk(S.dry), wet = mk(S.send);
  const master = ctx.createGain();
  master.gain.value = 0.85;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -16; comp.ratio.value = 3; comp.attack.value = 0.008; comp.release.value = 0.18;
  const verb = ctx.createConvolver();
  verb.buffer = roomIR(ctx, 2.4, rnd);
  const vlp = ctx.createBiquadFilter();
  vlp.type = 'lowpass';
  vlp.frequency.value = 4200;
  const vg = ctx.createGain();
  vg.gain.value = 0.32;
  dry.connect(master);
  wet.connect(verb).connect(vlp).connect(vg).connect(master);
  master.connect(comp).connect(ctx.destination);
  dry.start(0);
  wet.start(0);
  const out = await ctx.startRendering();
  onProgress && onProgress(1);
  const L = out.getChannelData(0), R = out.getChannelData(1);
  let peak = 1e-6;
  for (let i = 0; i < len; i++) peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
  const k = 0.89 / peak;
  for (let i = 0; i < len; i++) { L[i] *= k; R[i] *= k; }
  return { L, R, sr: SR, duration: len / SR, tracks };
}
