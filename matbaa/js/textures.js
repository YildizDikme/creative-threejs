// Prosedürel yüzey dokuları: kraft lif, beyaz karton, gri arka, oluklu kesit, bükme ip
import * as THREE from 'three';

function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

function noiseFill(ctx, size, base, amp, seed) {
  const img = ctx.createImageData(size, size);
  const r = rng(seed);
  // düşük frekanslı lekeler için kaba ızgara
  const g = 16, grid = [];
  for (let i = 0; i < g * g; i++) grid.push(r() * 2 - 1);
  const sample = (x, y) => {
    const gx = (x / size) * g, gy = (y / size) * g;
    const x0 = Math.floor(gx), y0 = Math.floor(gy), fx = gx - x0, fy = gy - y0;
    const at = (i, j) => grid[((j % g + g) % g) * g + ((i % g + g) % g)];
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const a = at(x0, y0) + (at(x0 + 1, y0) - at(x0, y0)) * sx;
    const b = at(x0, y0 + 1) + (at(x0 + 1, y0 + 1) - at(x0, y0 + 1)) * sx;
    return a + (b - a) * sy;
  };
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const n = (r() * 2 - 1) * amp + sample(x, y) * amp * 0.7;
    const i = (y * size + x) * 4;
    img.data[i] = base[0] + n; img.data[i + 1] = base[1] + n * 0.92; img.data[i + 2] = base[2] + n * 0.8; img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
}

function fibers(ctx, size, count, colors, seed, lenMax = 14) {
  const r = rng(seed);
  for (let i = 0; i < count; i++) {
    const x = r() * size, y = r() * size, a = r() * Math.PI, l = 2 + r() * lenMax;
    ctx.strokeStyle = colors[Math.floor(r() * colors.length)];
    ctx.globalAlpha = 0.05 + r() * 0.22;
    ctx.lineWidth = 0.4 + r() * 1.1;
    for (const ox of [-size, 0, size]) for (const oy of [-size, 0, size]) {
      const px = x + ox, py = y + oy;
      if (px < -lenMax || px > size + lenMax || py < -lenMax || py > size + lenMax) continue;
      ctx.beginPath();
      ctx.moveTo(px - Math.cos(a) * l / 2, py - Math.sin(a) * l / 2);
      ctx.quadraticCurveTo(px + (r() - 0.5) * 3, py + (r() - 0.5) * 3, px + Math.cos(a) * l / 2, py + Math.sin(a) * l / 2);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
}

function makeCanvas(size) { const c = document.createElement('canvas'); c.width = c.height = size; return c; }

const cache = {};
export function substrateCanvas(kind) {
  if (cache[kind]) return cache[kind];
  const size = 512;
  const c = makeCanvas(size), ctx = c.getContext('2d');
  if (kind === 'kraft') {
    noiseFill(ctx, size, [188, 142, 96], 7, 11);
    fibers(ctx, size, 2600, ['#7d5530', '#8f6338', '#d9b384', '#e6c79d', '#6b4626'], 7, 16);
  } else if (kind === 'grey') {
    noiseFill(ctx, size, [214, 210, 201], 5, 21);
    fibers(ctx, size, 1300, ['#a9a59c', '#c4c0b6', '#eeebe4'], 9, 10);
  } else { // white
    noiseFill(ctx, size, [247, 246, 242], 2.2, 31);
    fibers(ctx, size, 500, ['#e7e4dd', '#ffffff'], 13, 8);
  }
  cache[kind] = c;
  return c;
}

const texCache = {};
export function substrateTexture(kind, repeatMM = 140) {
  const key = kind + repeatMM;
  if (texCache[key]) return texCache[key];
  const t = new THREE.CanvasTexture(substrateCanvas(kind));
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.userData.mm = repeatMM;
  texCache[key] = t;
  return t;
}

export function bumpTexture() {
  if (texCache.bump) return texCache.bump;
  const t = new THREE.CanvasTexture(substrateCanvas('kraft'));
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  texCache.bump = t;
  return t;
}

// Oluklu mukavva kenar kesiti (dalga)
export function fluteTexture(kind = 'kraft') {
  const key = 'flute' + kind;
  if (texCache[key]) return texCache[key];
  const w = 128, h = 64;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  const liner = kind === 'kraft' ? '#b88b5b' : '#f1efe9';
  ctx.fillStyle = '#5b3d22'; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#7a5532';
  ctx.beginPath(); ctx.moveTo(0, h);
  for (let x = 0; x <= w; x++) ctx.lineTo(x, h / 2 + Math.sin((x / w) * Math.PI * 4) * h * 0.3);
  ctx.lineTo(w, h); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#c9a070'; ctx.lineWidth = 5;
  ctx.beginPath();
  for (let x = 0; x <= w; x++) { const y = h / 2 + Math.sin((x / w) * Math.PI * 4) * h * 0.3; x ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
  ctx.stroke();
  ctx.fillStyle = '#c9a070'; ctx.fillRect(0, h - 9, w, 9);
  ctx.fillStyle = liner; ctx.fillRect(0, 0, w, 9);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.userData.mm = 7; // bir dalga periyodu ≈ 3.5 mm → 2 dalga / 7 mm
  texCache[key] = t;
  return t;
}

export function cordTexture() {
  if (texCache.cord) return texCache.cord;
  const w = 64, h = 64;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#a97c4c'; ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#7c5630'; ctx.lineWidth = 7;
  for (let i = -2; i < 4; i++) { ctx.beginPath(); ctx.moveTo(i * 24, h); ctx.lineTo(i * 24 + h, 0); ctx.stroke(); }
  ctx.strokeStyle = 'rgba(235,200,150,.45)'; ctx.lineWidth = 2;
  for (let i = -2; i < 4; i++) { ctx.beginPath(); ctx.moveTo(i * 24 + 10, h); ctx.lineTo(i * 24 + 10 + h, 0); ctx.stroke(); }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  texCache.cord = t;
  return t;
}
