// Sentezlenmiş, ince ses efektleri (dosya yok): karton "tık", hışırtı, yerine oturma
let ctx = null, master = null, noiseBuf = null;

// ?sessiz veya ?mute=1 → AudioContext hiç oluşturulmaz (testler / sessiz sunum)
const qs = new URLSearchParams(location.search);
export const blocked = qs.has('sessiz') || qs.get('mute') === '1';

let stored = null;
try { stored = localStorage.getItem('baski-studyo-ses'); } catch { /* yok */ }
export let enabled = !blocked && stored !== '0';
export function setEnabled(v) {
  if (blocked) return;
  enabled = v;
  try { localStorage.setItem('baski-studyo-ses', v ? '1' : '0'); } catch { /* yok */ }
}

export function unlock() {
  if (blocked || !enabled) return;
  try {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain(); master.gain.value = 0.55;
      const comp = ctx.createDynamicsCompressor();
      master.connect(comp); comp.connect(ctx.destination);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') ctx.resume();
  } catch { /* ses yok */ }
}
const ready = () => enabled && ctx && ctx.state === 'running';

function noise(t, dur, freq, q, gain, type = 'bandpass') {
  const src = ctx.createBufferSource(); src.buffer = noiseBuf;
  const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f); f.connect(g); g.connect(master);
  src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.02);
  return f;
}
function tone(t, dur, f0, f1, gain, type = 'sine') {
  const o = ctx.createOscillator(); o.type = type;
  o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
}

export function crease(intensity = 1, heavy = false) {
  if (!ready()) return;
  const t = ctx.currentTime + 0.001;
  const v = 0.5 + Math.random() * 0.25;
  noise(t, 0.05, 1300 + Math.random() * 900, 1.1, 0.22 * intensity * v);
  noise(t, 0.018, 5200, 0.8, 0.06 * intensity, 'highpass');
  tone(t, heavy ? 0.16 : 0.09, heavy ? 150 : 210 + Math.random() * 40, heavy ? 55 : 90, (heavy ? 0.34 : 0.18) * intensity);
}

export function whoosh(dur = 0.6) {
  if (!ready()) return;
  const t = ctx.currentTime + 0.001;
  const src = ctx.createBufferSource(); src.buffer = noiseBuf;
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 0.9;
  f.frequency.setValueAtTime(320, t); f.frequency.exponentialRampToValueAtTime(1600, t + dur * 0.6); f.frequency.exponentialRampToValueAtTime(700, t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.09, t + dur * 0.45); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f); f.connect(g); g.connect(master);
  src.start(t); src.stop(t + dur + 0.05);
}

export function land() {
  if (!ready()) return;
  const t = ctx.currentTime + 0.001;
  tone(t, 0.22, 120, 48, 0.38);
  noise(t, 0.08, 700, 0.9, 0.12);
}

export function chime() {
  if (!ready()) return;
  const t = ctx.currentTime + 0.02;
  tone(t, 0.5, 1318, 1310, 0.035, 'sine');
  tone(t + 0.07, 0.6, 1975, 1970, 0.025, 'sine');
}

export function pop() {
  if (!ready()) return;
  const t = ctx.currentTime + 0.001;
  tone(t, 0.07, 520, 260, 0.12, 'triangle');
  noise(t, 0.03, 2600, 1.5, 0.05);
}

// doğrulama için: bağlam oluşturuldu mu?
export const hasContext = () => !!ctx;
