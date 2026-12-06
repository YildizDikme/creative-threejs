// Cuts a song into a spiral: where every second of it lies on the record,
// how wide the groove spacing is, how loud each turn is, and the wave itself.
import * as THREE from 'three';
import * as C from './constants.js';

const EPT = C.ENV_PER_TURN;
const W = C.TEXW;

function dataTex(arr, w, h, format) {
  const t = new THREE.DataTexture(arr, w, h, format, THREE.FloatType);
  t.minFilter = t.magFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.needsUpdate = true;
  return t;
}

function boxBlur(src, half) {
  const out = new Float32Array(src.length);
  let acc = 0;
  const n = src.length;
  for (let i = -half; i < n; i++) {
    const add = i + half < n ? src[i + half] : 0;
    const sub = i - half - 1 >= 0 ? src[i - half - 1] : 0;
    acc += add - sub;
    if (i >= 0) out[i] = acc / (2 * half + 1);
  }
  return out;
}

export function mixMono(L, R) {
  const m = new Float32Array(L.length);
  for (let i = 0; i < L.length; i++) m[i] = 0.5 * (L[i] + R[i]);
  return m;
}

export function buildGroove(mono, sr) {
  const dur = mono.length / sr;
  const rps = C.RPS_CUT;
  const LI = 1.3; // lead-in turns
  const LO = 2.5; // lead-out turns
  const nL = LI;
  const nE = LI + dur * rps;
  const nLock = nE + LO;
  const count = Math.ceil((nLock + 3) * EPT);

  // loudness of every 1/128 turn, in decibels mapped to 0..1
  const env = new Float32Array(count);
  const hopS = sr / (EPT * rps);
  for (let i = 0; i < count; i++) {
    const n = i / EPT;
    if (n < nL || n >= nE) continue;
    const s0 = Math.floor(((n - nL) / rps) * sr);
    const s1 = Math.min(mono.length, Math.floor(s0 + hopS));
    let acc = 0;
    for (let s = s0; s < s1; s++) acc += mono[s] * mono[s];
    const rms = Math.sqrt(acc / Math.max(1, s1 - s0));
    env[i] = C.clamp((20 * Math.log10(rms + 1e-9) + 50) / 44, 0, 1);
  }
  const slow = boxBlur(env, Math.round(0.35 * EPT * rps));

  // variable pitch, the way a cutting engineer sets it: loud passages get more room,
  // silences between songs are spread wide so they show as bright bands
  const iL = Math.round(nL * EPT);
  const iE = Math.round(nE * EPT);
  const iLock = Math.round(nLock * EPT);
  const w = new Float32Array(count);
  let sumW = 0;
  for (let i = iL; i < iE; i++) {
    w[i] = slow[i] < 0.12 ? 3.0 : 0.72 + 0.56 * slow[i];
    sumW += w[i];
  }
  const mean = sumW / Math.max(1, iE - iL);
  let base = (C.R_PROG - C.R_PROG_MIN) / Math.max(1e-6, sumW / EPT);
  base = Math.min(base, 0.0009 / mean); // never wider than 0.9 mm on average

  const R = new Float32Array(count + 1);
  R[0] = C.R_START;
  const pLI = (C.R_START - C.R_PROG) / LI;
  let pLO = 0;
  for (let i = 0; i < count; i++) {
    let p;
    if (i < iL) p = pLI;
    else if (i < iE) p = base * w[i];
    else if (i < iLock) {
      if (i === iE) pLO = (R[iE] - C.R_LOCK) / ((iLock - iE) / EPT);
      p = pLO;
    } else p = 0;
    R[i + 1] = Math.max(C.R_LOCK, R[i] - p / EPT);
  }

  const rOfN = (n) => {
    if (n <= 0) return C.R_START;
    const x = n * EPT;
    const i = Math.floor(x);
    if (i >= count) return C.R_LOCK;
    return R[i] + (R[i + 1] - R[i]) * (x - i);
  };
  const pitchOfN = (n) => {
    const i = C.clamp(Math.floor(n * EPT), 0, count - 1);
    return Math.max(1e-6, (R[i] - R[i + 1]) * EPT);
  };
  const nOfR = (r) => {
    if (r >= C.R_START) return 0;
    if (r <= R[iLock]) return nLock;
    let lo = 0;
    let hi = iLock;
    while (hi - lo > 1) {
      const m = (lo + hi) >> 1;
      if (R[m] >= r) lo = m;
      else hi = m;
    }
    const f = (R[lo] - r) / Math.max(1e-12, R[lo] - R[hi]);
    return (lo + f) / EPT;
  };

  // inverse table: radius → turn coordinate and local pitch, for the shader
  const NT = 4096;
  const rLo = C.R_LOCK;
  const rHi = C.R_START;
  const tab = new Float32Array(NT * 2);
  for (let q = 0; q < NT; q++) {
    const r = rLo + ((rHi - rLo) * q) / (NT - 1);
    const n = nOfR(r);
    tab[2 * q] = n;
    tab[2 * q + 1] = pitchOfN(n);
  }

  // the wave the groove wiggles with (low-passed and decimated, normalised)
  const waveRate = Math.min(8000, Math.floor(4.5e6 / dur));
  const wn = Math.ceil(dur * waveRate) + 2;
  const wRows = Math.ceil(wn / W);
  const wave = new Float32Array(wRows * W);
  const ratio = sr / waveRate;
  let peak = 1e-6;
  for (let k = 0; k < wn; k++) {
    const s0 = Math.floor(k * ratio);
    const s1 = Math.min(mono.length, Math.max(s0 + 1, Math.floor((k + 1) * ratio)));
    let a = 0;
    for (let s = s0; s < s1; s++) a += mono[s];
    const v = s1 > s0 ? a / (s1 - s0) : 0;
    wave[k] = v;
    if (Math.abs(v) > peak) peak = Math.abs(v);
  }
  for (let k = 0; k < wn; k++) wave[k] /= peak;

  const eRows = Math.ceil(count / W);
  const envData = new Float32Array(eRows * W);
  envData.set(env);

  const waveAt = (t) => {
    const x = t * waveRate;
    if (x < 0 || x > wn - 2) return 0;
    const i = Math.floor(x);
    return wave[i] + (wave[i + 1] - wave[i]) * (x - i);
  };

  return {
    dur, rps, nL, nE, nLock, base, mean,
    rOfN, pitchOfN, nOfR, waveAt,
    rLo, rHi,
    envCount: count, waveRate, waveCount: wn,
    tN: dataTex(tab, NT, 1, THREE.RGFormat),
    tEnv: dataTex(envData, W, eRows, THREE.RedFormat),
    tWave: dataTex(wave, W, wRows, THREE.RedFormat),
    dispose() { this.tN.dispose(); this.tEnv.dispose(); this.tWave.dispose(); },
  };
}

// half the groove's top width, used by the shader and by the stylus
export const halfWidth = (pitch) => 0.5 * Math.min(0.6 * pitch, 0.00045);
