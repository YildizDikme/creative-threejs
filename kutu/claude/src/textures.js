import * as THREE from 'three';

/* Bütün dokular çalışma anında canvas'a çiziliyor: dışarıdan görsel yok.
   Kutu başına deterministik rastgelelik (seed) var, her kutu biraz farklı yıpranıyor. */

export const FONT_MARKER = '"Caveat Brush", "Marker Felt", "Comic Sans MS", cursive';
export const FONT_MONO = '"IBM Plex Mono", ui-monospace, Menlo, monospace';
export const FONT_SERIF = '"Fraunces", Georgia, serif';

export const INK = '#1b1813';
export const RED = '#d8432a';

let MAX_ANISO = 4;
let PPU = 230; // canvas pikseli / dünya birimi
let MAX_SIDE = 640;
let MOBILE = false;
export function configureTextures(renderer, { mobile }) {
  MOBILE = mobile;
  MAX_ANISO = Math.min(mobile ? 4 : 8, renderer.capabilities.getMaxAnisotropy());
  PPU = mobile ? 150 : 230;
  MAX_SIDE = mobile ? 400 : 640;
}

/* yüzeye yazılan mürekkep: açık kartonda koyu + multiply, siyah kolide açık + normal */
let SURF = { ink: INK, blend: 'multiply' };

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function canvasFor(wUnits, hUnits) {
  let cw = Math.round(wUnits * PPU);
  let ch = Math.round(hUnits * PPU);
  const s = Math.min(1, MAX_SIDE / Math.max(cw, ch));
  cw = Math.max(32, Math.round(cw * s));
  ch = Math.max(32, Math.round(ch * s));
  const c = document.createElement('canvas');
  c.width = cw;
  c.height = ch;
  return c;
}

export function toTexture(canvas) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = MAX_ANISO;
  t.needsUpdate = true;
  return t;
}

/* ───────── karton zemini ───────── */
function kraft(ctx, w, h, palette, r, { flutes = true, wear = 1 } = {}) {
  ctx.fillStyle = palette.base;
  ctx.fillRect(0, 0, w, h);

  // geniş, yumuşak lekeler
  for (let i = 0; i < 14; i++) {
    const x = r() * w, y = r() * h, rad = (0.2 + r() * 0.5) * Math.max(w, h);
    const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
    const dark = r() > 0.5;
    g.addColorStop(0, dark ? 'rgba(60,35,10,0.07)' : 'rgba(255,240,215,0.07)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }

  // oluklu karton izi (çok hafif yatay bantlar)
  if (flutes) {
    const step = Math.max(5, w / 90);
    for (let y = 0; y < h; y += step) {
      ctx.fillStyle = `rgba(70,45,20,${0.018 + r() * 0.012})`;
      ctx.fillRect(0, y, w, step * 0.45);
    }
  }

  // lifler
  const fibers = Math.round((w * h) / 260);
  for (let i = 0; i < fibers; i++) {
    const x = r() * w, y = r() * h, len = 2 + r() * 7, a = r() * Math.PI;
    ctx.strokeStyle = r() > 0.5 ? `rgba(70,40,15,${0.05 + r() * 0.1})` : `rgba(255,235,200,${0.05 + r() * 0.08})`;
    ctx.lineWidth = 0.6 + r() * 0.8;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
    ctx.stroke();
  }

  // kenar aşınması
  if (wear > 0) {
    const e = Math.min(w, h) * 0.18;
    const sides = [
      [0, 0, w, e, 0, 0, 0, e],
      [0, h - e, w, e, 0, h, 0, h - e],
      [0, 0, e, h, 0, 0, e, 0],
      [w - e, 0, e, h, w, 0, w - e, 0],
    ];
    for (const [x, y, ww, hh, x0, y0, x1, y1] of sides) {
      const g = ctx.createLinearGradient(x0, y0, x1, y1);
      g.addColorStop(0, `rgba(55,32,10,${0.16 * wear})`);
      g.addColorStop(1, 'rgba(55,32,10,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x, y, ww, hh);
    }
    // birkaç ezik / çizik
    for (let i = 0; i < 5; i++) {
      ctx.strokeStyle = `rgba(60,35,12,${0.08 + r() * 0.08})`;
      ctx.lineWidth = 1 + r() * 1.5;
      ctx.beginPath();
      const x = r() * w, y = r() * h;
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + (r() - 0.5) * 60, y + (r() - 0.5) * 60, x + (r() - 0.5) * 120, y + (r() - 0.5) * 40);
      ctx.stroke();
    }
  }
}

/* ───────── koli bandı ───────── */
function tape(ctx, x, y, w, h, r, { vertical = false, color = 'rgba(214,176,112,0.62)' } = {}) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  // tırtıklı uçlar
  const jag = (n, len, fixed, horizontalAxis) => {
    const pts = [];
    for (let i = 0; i <= n; i++) pts.push([i / n * len, (r() - 0.5) * 5]);
    return pts;
  };
  if (!vertical) {
    ctx.moveTo(x, y);
    ctx.lineTo(x + w, y);
    for (const [t, o] of jag(8, h)) ctx.lineTo(x + w + o, y + t);
    ctx.lineTo(x, y + h);
    for (const [t, o] of jag(8, h).reverse()) ctx.lineTo(x + o, y + t);
  } else {
    ctx.moveTo(x, y);
    for (const [t, o] of jag(8, w)) ctx.lineTo(x + t, y + o);
    ctx.lineTo(x + w, y + h);
    for (const [t, o] of jag(8, w).reverse()) ctx.lineTo(x + t, y + h + o);
  }
  ctx.closePath();
  ctx.fill();
  ctx.clip();
  // parlak çizgi + kırışıklar
  const g = vertical ? ctx.createLinearGradient(x, 0, x + w, 0) : ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, 'rgba(255,255,255,0)');
  g.addColorStop(0.28, 'rgba(255,250,235,0.32)');
  g.addColorStop(0.36, 'rgba(255,255,255,0.05)');
  g.addColorStop(0.85, 'rgba(120,80,30,0.12)');
  g.addColorStop(1, 'rgba(120,80,30,0.22)');
  ctx.fillStyle = g;
  ctx.fillRect(x - 10, y - 10, w + 20, h + 20);
  for (let i = 0; i < 9; i++) {
    ctx.strokeStyle = `rgba(255,255,255,${0.05 + r() * 0.12})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    if (!vertical) {
      const sx = x + r() * w;
      ctx.moveTo(sx, y);
      ctx.lineTo(sx + (r() - 0.5) * h * 1.4, y + h);
    } else {
      const sy = y + r() * h;
      ctx.moveTo(x, sy);
      ctx.lineTo(x + w, sy + (r() - 0.5) * w * 1.4);
    }
    ctx.stroke();
  }
  ctx.restore();
}

/* ───────── yıpranmış baskı (damga) ───────── */
function erode(ctx, x, y, w, h, r, amount = 0.5) {
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  const n = Math.round((w * h) / 90 * amount);
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = `rgba(0,0,0,${0.3 + r() * 0.7})`;
    const s = 0.6 + r() * 2.2;
    ctx.fillRect(x + r() * w, y + r() * h, s, s);
  }
  ctx.restore();
}

function stampText(ctx, text, cx, cy, size, color, rot, r, { box = true, font = FONT_MONO, weight = 600 } = {}) {
  const layer = document.createElement('canvas');
  ctx.save();
  ctx.font = `${weight} ${size}px ${font}`;
  const tw = ctx.measureText(text).width;
  ctx.restore();
  const pad = size * 0.5;
  layer.width = Math.ceil(tw + pad * 2 + 8);
  layer.height = Math.ceil(size * 1.9 + 8);
  const l = layer.getContext('2d');
  l.fillStyle = color;
  l.strokeStyle = color;
  l.font = `${weight} ${size}px ${font}`;
  l.textBaseline = 'middle';
  l.textAlign = 'center';
  l.fillText(text, layer.width / 2, layer.height / 2 + size * 0.05);
  if (box) {
    l.lineWidth = Math.max(2, size * 0.09);
    l.strokeRect(4, 4, layer.width - 8, layer.height - 8);
  }
  erode(l, 0, 0, layer.width, layer.height, r, 0.9);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.globalAlpha = 0.82;
  ctx.globalCompositeOperation = SURF.blend;
  ctx.drawImage(layer, -layer.width / 2, -layer.height / 2);
  ctx.restore();
}

/* ───────── keçeli kalem ───────── */
function marker(ctx, text, cx, cy, size, rot, { maxWidth = Infinity, color, align = 'center' } = {}) {
  const blend = color ? 'multiply' : SURF.blend;
  color = color || SURF.ink;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  let s = size;
  ctx.font = `${s}px ${FONT_MARKER}`;
  while (ctx.measureText(text).width > maxWidth && s > 10) {
    s *= 0.94;
    ctx.font = `${s}px ${FONT_MARKER}`;
  }
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.globalCompositeOperation = blend;
  ctx.fillStyle = color;
  ctx.globalAlpha = 0.5;
  ctx.fillText(text, 1.2, 1.2); // mürekkep dağılması
  ctx.globalAlpha = 0.9;
  ctx.fillText(text, 0, 0);
  ctx.restore();
  return s;
}

function arrowsUp(ctx, x, y, s, color = SURF.ink) {
  ctx.save();
  ctx.globalCompositeOperation = SURF.blend;
  ctx.globalAlpha = 0.78;
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = s * 0.09;
  for (const dx of [-s * 0.26, s * 0.26]) {
    ctx.beginPath();
    ctx.moveTo(x + dx, y - s * 0.5);
    ctx.lineTo(x + dx - s * 0.18, y - s * 0.18);
    ctx.lineTo(x + dx - s * 0.06, y - s * 0.18);
    ctx.lineTo(x + dx - s * 0.06, y + s * 0.3);
    ctx.lineTo(x + dx + s * 0.06, y + s * 0.3);
    ctx.lineTo(x + dx + s * 0.06, y - s * 0.18);
    ctx.lineTo(x + dx + s * 0.18, y - s * 0.18);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillRect(x - s * 0.46, y + s * 0.4, s * 0.92, s * 0.08);
  ctx.restore();
}

function umbrella(ctx, x, y, s, color = SURF.ink) {
  ctx.save();
  ctx.globalCompositeOperation = SURF.blend;
  ctx.globalAlpha = 0.75;
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = s * 0.07;
  ctx.beginPath();
  ctx.arc(x, y, s * 0.42, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y + s * 0.42);
  ctx.arc(x - s * 0.09, y + s * 0.42, s * 0.09, 0, Math.PI);
  ctx.stroke();
  for (const dx of [-0.32, -0.1, 0.14, 0.34]) {
    ctx.fillRect(x + dx * s - s * 0.12, y - s * 0.72 + (dx * 7 % 1) * s * 0.06, s * 0.03, s * 0.14);
  }
  ctx.restore();
}

function glass(ctx, x, y, s, color = SURF.ink) {
  ctx.save();
  ctx.globalCompositeOperation = SURF.blend;
  ctx.globalAlpha = 0.75;
  ctx.strokeStyle = color;
  ctx.lineWidth = s * 0.07;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(x - s * 0.26, y - s * 0.5);
  ctx.lineTo(x + s * 0.26, y - s * 0.5);
  ctx.quadraticCurveTo(x + s * 0.28, y - s * 0.02, x, y + s * 0.05);
  ctx.quadraticCurveTo(x - s * 0.28, y - s * 0.02, x - s * 0.26, y - s * 0.5);
  ctx.moveTo(x, y + s * 0.05);
  ctx.lineTo(x, y + s * 0.42);
  ctx.moveTo(x - s * 0.18, y + s * 0.44);
  ctx.lineTo(x + s * 0.18, y + s * 0.44);
  // çatlak
  ctx.moveTo(x - s * 0.06, y - s * 0.5);
  ctx.lineTo(x + s * 0.02, y - s * 0.32);
  ctx.lineTo(x - s * 0.04, y - s * 0.22);
  ctx.stroke();
  ctx.restore();
}

function barcode(ctx, x, y, w, h, r) {
  ctx.save();
  ctx.fillStyle = INK;
  let cx = x;
  while (cx < x + w) {
    const bw = 1 + Math.floor(r() * 3.2) * (w / 160);
    if (r() > 0.38) ctx.fillRect(cx, y, bw, h);
    cx += bw + w / 160;
  }
  ctx.restore();
}

function handHole(ctx, cx, cy, w, h) {
  ctx.save();
  const r = h / 2;
  ctx.beginPath();
  ctx.moveTo(cx - w / 2 + r, cy - h / 2);
  ctx.lineTo(cx + w / 2 - r, cy - h / 2);
  ctx.arc(cx + w / 2 - r, cy, r, -Math.PI / 2, Math.PI / 2);
  ctx.lineTo(cx - w / 2 + r, cy + h / 2);
  ctx.arc(cx - w / 2 + r, cy, r, Math.PI / 2, Math.PI * 1.5);
  ctx.closePath();
  ctx.fillStyle = '#2a1d10';
  ctx.fill();
  ctx.clip();
  const g = ctx.createLinearGradient(0, cy - h / 2, 0, cy + h / 2);
  g.addColorStop(0, 'rgba(0,0,0,0.55)');
  g.addColorStop(0.6, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(160,120,70,0.25)');
  ctx.fillStyle = g;
  ctx.fillRect(cx - w, cy - h, w * 2, h * 2);
  ctx.restore();
  // kesik kenarı
  ctx.save();
  ctx.strokeStyle = 'rgba(255,230,190,0.25)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx - w / 2 + r, cy + h / 2 + 1.5);
  ctx.lineTo(cx + w / 2 - r, cy + h / 2 + 1.5);
  ctx.stroke();
  ctx.restore();
}

function roundRect(ctx, x, y, w, h, rad) {
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

/* gönderi etiketi */
function shippingLabel(ctx, x, y, w, h, r, { no, total, title, sub, name, accent, fact }) {
  ctx.save();
  ctx.translate(x + w / 2, y + h / 2);
  ctx.rotate((r() - 0.5) * 0.05);
  ctx.translate(-w / 2, -h / 2);
  ctx.shadowColor = 'rgba(40,20,5,0.28)';
  ctx.shadowBlur = h * 0.04;
  ctx.shadowOffsetY = h * 0.012;
  ctx.fillStyle = '#f4efe5';
  roundRect(ctx, 0, 0, w, h, h * 0.03);
  ctx.fill();
  ctx.shadowColor = 'transparent';

  // kağıt dokusu
  for (let i = 0; i < (w * h) / 120; i++) {
    ctx.fillStyle = `rgba(90,70,40,${r() * 0.05})`;
    ctx.fillRect(r() * w, r() * h, 1.4, 1.4);
  }

  const pad = w * 0.06;
  const mono = Math.max(10, h * 0.075);
  ctx.fillStyle = INK;
  ctx.font = `600 ${mono}px ${FONT_MONO}`;
  ctx.textBaseline = 'top';
  ctx.fillText(`KOLİ ${String(no).padStart(2, '0')} / ${String(total).padStart(2, '0')}`, pad, pad);
  ctx.textAlign = 'right';
  ctx.fillStyle = accent;
  ctx.fillText(`● ${sub || (fact ? 'FACT' : 'PRIORITY')}`, w - pad, pad);
  ctx.textAlign = 'left';

  // ayırıcı
  ctx.fillStyle = INK;
  ctx.fillRect(pad, pad + mono * 1.6, w - pad * 2, Math.max(1.5, h * 0.008));

  // başlık (kalem)
  marker(ctx, title, w / 2, h * 0.52, h * 0.3, (r() - 0.5) * 0.06, { maxWidth: w - pad * 2.2, color: INK });

  // alt satır
  ctx.fillStyle = 'rgba(27,24,19,0.75)';
  ctx.font = `500 ${mono * 0.82}px ${FONT_MONO}`;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(`GÖNDEREN: ${name.toLocaleUpperCase('tr')}`, pad, h - pad - h * 0.19);
  barcode(ctx, pad, h - pad - h * 0.13, w * 0.5, h * 0.13, r);
  ctx.textAlign = 'right';
  ctx.font = `600 ${mono * 1.4}px ${FONT_MONO}`;
  ctx.fillStyle = INK;
  ctx.fillText(String(no).padStart(2, '0'), w - pad, h - pad);
  ctx.restore();
}

/* ───────── kutu yüzleri ───────── */
export function makeBoxAtlas({ w, h, d, palette, seed, no, total, title, sub, name, small, fact, rev = '' }) {
  const r = rng(seed);
  const f = {};
  const dark = !!palette.ink;
  SURF = dark ? { ink: palette.ink, blend: 'source-over' } : { ink: INK, blend: 'multiply' };
  const stampColor = palette.stamp || RED;
  const nn = String(no).padStart(2, '0');
  const tt = String(total).padStart(2, '0');

  // ÖN — etiket + işaretler
  {
    const c = canvasFor(w, h), ctx = c.getContext('2d');
    const W = c.width, H = c.height;
    kraft(ctx, W, H, palette, r);
    if (small) {
      // küçük kutu: kocaman soru işareti çıkartması
      const R = Math.min(W, H) * 0.3;
      ctx.save();
      ctx.translate(W * 0.5, H * 0.46);
      ctx.rotate(-0.12);
      ctx.shadowColor = 'rgba(40,20,5,0.3)';
      ctx.shadowBlur = R * 0.12;
      ctx.shadowOffsetY = R * 0.04;
      ctx.fillStyle = palette.accent;
      ctx.beginPath();
      ctx.arc(0, 0, R, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.fillStyle = '#fff6ea';
      ctx.font = `700 ${R * 1.35}px ${FONT_SERIF}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('?', 0, R * 0.08);
      ctx.restore();
      marker(ctx, title, W * 0.5, H * 0.86, H * 0.12, 0.02, { maxWidth: W * 0.85 });
    } else {
      const lw = W * 0.56, lh = Math.min(H * 0.5, lw * 0.62);
      shippingLabel(ctx, W * 0.08, H * 0.24, lw, lh, r, { no, total, title, sub, name, accent: palette.accent, fact });
      arrowsUp(ctx, W * 0.82, H * 0.2, Math.min(W, H) * 0.16);
      glass(ctx, W * 0.82, H * 0.5, Math.min(W, H) * 0.16);
      stampText(ctx, fact ? 'THREE.JS · BİLGİ / FACT' : 'DİKKAT · KIRILABİLİR', W * 0.7, H * 0.84, Math.min(W, H) * 0.055, stampColor, -0.06, r);
    }
    // üretici baskısı
    ctx.fillStyle = dark ? 'rgba(240,230,210,0.4)' : 'rgba(40,25,10,0.45)';
    ctx.font = `500 ${Math.max(8, H * 0.028)}px ${FONT_MONO}`;
    ctx.textBaseline = 'bottom';
    ctx.fillText('ÇİFT OLUKLU · DOUBLE WALL · 32 ECT ♻', W * 0.04, H * 0.965);
    f.front = c;
  }

  // ARKA — büyük kalem yazısı
  {
    const c = canvasFor(w, h), ctx = c.getContext('2d');
    const W = c.width, H = c.height;
    kraft(ctx, W, H, palette, r);
    marker(ctx, title, W * 0.5, H * 0.42, H * 0.25, (r() - 0.5) * 0.12, { maxWidth: W * 0.8 });
    if (sub) marker(ctx, sub.toLowerCase(), W * 0.5, H * 0.69, H * 0.11, 0.03, { maxWidth: W * 0.7 });
    // kalem altı çizgisi
    ctx.save();
    ctx.globalCompositeOperation = SURF.blend;
    ctx.strokeStyle = SURF.ink;
    ctx.globalAlpha = 0.8;
    ctx.lineWidth = H * 0.016;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(W * 0.26, H * 0.57);
    ctx.quadraticCurveTo(W * 0.5, H * 0.605, W * 0.74, H * 0.56);
    ctx.stroke();
    ctx.restore();
    stampText(ctx, `no. ${nn}`, W * 0.84, H * 0.86, H * 0.06, SURF.ink, 0.04, r, { box: false });
    f.back = c;
  }

  // YANLAR — tutma deliği + bant ucu + simgeler
  for (const side of ['left', 'right']) {
    const c = canvasFor(d, h), ctx = c.getContext('2d');
    const W = c.width, H = c.height;
    kraft(ctx, W, H, palette, r);
    handHole(ctx, W / 2, H * 0.3, W * 0.28, H * 0.09);
    tape(ctx, W * 0.5 - W * 0.09, -4, W * 0.18, H * 0.2 + r() * H * 0.06, r, { vertical: true });
    if (side === 'left') {
      umbrella(ctx, W * 0.26, H * 0.66, Math.min(W, H) * 0.16);
      arrowsUp(ctx, W * 0.5, H * 0.68, Math.min(W, H) * 0.16);
      glass(ctx, W * 0.74, H * 0.68, Math.min(W, H) * 0.16);
    } else {
      stampText(ctx, `${nn}/${tt}`, W * 0.5, H * 0.66, Math.min(W, H) * 0.12, SURF.ink, 0.05, r);
    }
    f[side] = c;
  }

  // ÜST — kapaklar boyunca bant + kalem yazısı
  {
    const c = canvasFor(w, d), ctx = c.getContext('2d');
    const W = c.width, H = c.height;
    kraft(ctx, W, H, palette, r);
    ctx.fillStyle = 'rgba(40,22,6,0.35)';
    ctx.fillRect(0, H / 2 - 1, W, 2);
    const th = H * 0.2;
    tape(ctx, -6, H / 2 - th / 2, W + 12, th, r);
    // ön yarıya kalem yazısı (canvas'ın alt yarısı = kutunun önü)
    marker(ctx, title, W * 0.5, H * 0.76, Math.min(H * 0.16, W * 0.13), (r() - 0.5) * 0.08, { maxWidth: W * 0.86 });
    if (sub) marker(ctx, sub.toLowerCase(), W * 0.5, H * 0.9, Math.min(H * 0.07, W * 0.06), 0.02, { maxWidth: W * 0.7 });
    // arka yarıya küçük not
    marker(ctx, small ? 'aç beni · open me' : `→ ${nn}`, small ? W * 0.5 : W * 0.24, H * 0.24, H * 0.09, -0.08, {});
    if (!small) stampText(ctx, fact ? `r${rev}` : 'ÜST', W * 0.8, H * 0.22, H * 0.06, stampColor, 0.1, r);
    f.top = c;
  }

  // ALT (nadiren görünür: düşük çözünürlük)
  {
    const c = document.createElement('canvas');
    c.width = Math.max(32, Math.round(w * PPU * 0.4));
    c.height = Math.max(32, Math.round(d * PPU * 0.4));
    const ctx = c.getContext('2d');
    kraft(ctx, c.width, c.height, palette, r, { wear: 0.4 });
    tape(ctx, -6, c.height / 2 - c.height * 0.1, c.width + 12, c.height * 0.2, r);
    f.bottom = c;
  }

  // iç yüzler, kapak altları, kenar: küçük renk/doku kareleri
  const S = MOBILE ? 96 : 128;
  const swatch = (tint, opts) => {
    const c = document.createElement('canvas');
    c.width = c.height = S;
    const ctx = c.getContext('2d');
    if (opts) kraft(ctx, S, S, palette, r, opts);
    if (tint) {
      ctx.globalCompositeOperation = 'multiply';
      ctx.fillStyle = tint;
      ctx.fillRect(0, 0, S, S);
    }
    return c;
  };
  f.inner = swatch(dark ? '#8f8578' : '#cfc2ad', { flutes: true, wear: 0.35 });
  f.innerDark = swatch(dark ? '#6d655b' : '#9c8f7b', { flutes: true, wear: 0.35 });
  f.plain = swatch(dark ? '#d8cfc2' : '#e8dccb', { flutes: false, wear: 0.35 });
  {
    const c = document.createElement('canvas');
    c.width = c.height = 16;
    const ctx = c.getContext('2d');
    ctx.fillStyle = palette.edge;
    ctx.fillRect(0, 0, 16, 16);
    f.edge = c;
  }
  SURF = { ink: INK, blend: 'multiply' };

  // ── atlas: satır satır yerleştir ──
  const G = 6; // taşma payı
  const rows = [
    ['front', 'back'],
    ['left', 'right', 'inner', 'innerDark'],
    ['top', 'bottom', 'plain', 'edge'],
  ];
  let AW = 0, AH = 0;
  const place = {};
  for (const row of rows) {
    let x = G, rh = 0;
    for (const k of row) {
      place[k] = { x, y: AH + G, w: f[k].width, h: f[k].height };
      x += f[k].width + G * 2;
      rh = Math.max(rh, f[k].height);
    }
    AW = Math.max(AW, x - G);
    AH += rh + G * 2;
  }
  const atlas = document.createElement('canvas');
  atlas.width = AW + G;
  atlas.height = AH;
  const actx = atlas.getContext('2d');
  actx.fillStyle = palette.edge;
  actx.fillRect(0, 0, atlas.width, atlas.height);
  const uv = {};
  for (const k in place) {
    const p = place[k];
    actx.drawImage(f[k], p.x - G, p.y - G, p.w + G * 2, p.h + G * 2); // taşma payı (mipmap sızmasın)
    actx.drawImage(f[k], p.x, p.y, p.w, p.h);
    // düz renk/doku karelerinin kenarından uzak dur
    const inset = k === 'front' || k === 'back' || k === 'left' || k === 'right' || k === 'top' || k === 'bottom' ? 0 : Math.min(p.w, p.h) * 0.25;
    uv[k] = {
      u0: (p.x + inset) / atlas.width,
      u1: (p.x + p.w - inset) / atlas.width,
      v0: 1 - (p.y + p.h - inset) / atlas.height,
      v1: 1 - (p.y + inset) / atlas.height,
    };
  }
  return { texture: toTexture(atlas), uv };
}

/* ───────── kutudan çıkan kart (3B önizleme) ───────── */
export function makeSlipTexture({ cw, ch, no, total, title, titleEn, ozet, accent }) {
  const c = document.createElement('canvas');
  const scale = 512 / cw;
  c.width = 512;
  c.height = Math.round(ch * scale);
  const ctx = c.getContext('2d');
  const W = c.width, H = c.height;
  const r = rng(no * 991);
  ctx.fillStyle = '#f3eee4';
  ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 2200; i++) {
    ctx.fillStyle = `rgba(90,70,40,${r() * 0.05})`;
    ctx.fillRect(r() * W, r() * H, 1.5, 1.5);
  }
  const pad = W * 0.08;
  ctx.fillStyle = INK;
  ctx.font = `600 ${W * 0.034}px ${FONT_MONO}`;
  ctx.textBaseline = 'top';
  ctx.fillText(`KOLİ ${String(no).padStart(2, '0')} / ${String(total).padStart(2, '0')}`, pad, pad);
  ctx.textAlign = 'right';
  ctx.fillStyle = accent;
  ctx.fillText('İÇERİK BEYANI', W - pad, pad);
  ctx.textAlign = 'left';
  ctx.fillStyle = INK;
  ctx.fillRect(pad, pad + W * 0.06, W - pad * 2, 2);
  ctx.font = `400 ${W * 0.13}px ${FONT_SERIF}`;
  ctx.fillText(title, pad, pad + W * 0.12, W - pad * 2);
  ctx.fillStyle = accent;
  ctx.font = `italic 300 ${W * 0.055}px ${FONT_SERIF}`;
  if (titleEn) ctx.fillText(titleEn, pad, pad + W * 0.27, W - pad * 2);
  ctx.fillStyle = 'rgba(27,24,19,0.6)';
  ctx.font = `400 ${W * 0.04}px ${FONT_SERIF}`;
  ctx.fillText(ozet || '', pad, pad + W * 0.37, W - pad * 2);
  // satır izleri
  ctx.fillStyle = 'rgba(27,24,19,0.12)';
  for (let i = 0; i < 7; i++) {
    const y = pad + W * 0.48 + i * W * 0.07;
    if (y > H - pad * 2.2) break;
    ctx.fillRect(pad, y, (W - pad * 2) * (0.55 + r() * 0.45), W * 0.016);
  }
  barcode(ctx, pad, H - pad - W * 0.06, W * 0.4, W * 0.06, r);
  return toTexture(c);
}

/* ───────── zemin ───────── */
export function makeFloorTexture({ name, sehir, yil, size = 2048, bg, narrow = false }) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const r = rng(42);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);
  // ince beton/kağıt gren
  const img = ctx.getImageData(0, 0, size, size);
  const px = img.data;
  for (let i = 0; i < px.length; i += 4) {
    const n = (r() - 0.5) * 10;
    px[i] += n; px[i + 1] += n; px[i + 2] += n * 0.9;
  }
  ctx.putImageData(img, 0, 0);
  // yumuşak lekeler
  for (let i = 0; i < 30; i++) {
    const x = r() * size, y = r() * size, rad = 80 + r() * 380;
    const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
    g.addColorStop(0, `rgba(120,100,70,${0.02 + r() * 0.03})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  }

  const U = size / 32; // 1 dünya birimi (zemin 32x32)
  const cx = size / 2, cy = size / 2;

  // arkadaki dev tipografi
  ctx.save();
  ctx.fillStyle = 'rgba(40,30,18,0.075)';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  let fs = U * 2.9;
  ctx.font = `italic 300 ${fs}px ${FONT_SERIF}`;
  while (ctx.measureText(name).width > U * (narrow ? 7.4 : 17) && fs > 20) {
    fs *= 0.95;
    ctx.font = `italic 300 ${fs}px ${FONT_SERIF}`;
  }
  ctx.fillText(name, cx, cy - U * 4.2);
  ctx.font = `500 ${U * (narrow ? 0.17 : 0.32)}px ${FONT_MONO}`;
  ctx.fillStyle = 'rgba(40,30,18,0.32)';
  const meta = `PORTFOLYO  ·  ${sehir.toLocaleUpperCase('tr')}  ·  ${yil}  ·  SEVKİYAT HAZIR`;
  ctx.fillText(meta, cx, cy - U * (narrow ? 3.75 : 3.3));
  ctx.restore();

  // yükleme alanı çizgileri (boyalı)
  ctx.save();
  ctx.strokeStyle = 'rgba(40,30,18,0.14)';
  ctx.setLineDash([U * 0.35, U * 0.25]);
  ctx.lineWidth = U * 0.035;
  ctx.strokeRect(cx - U * 9, cy - U * 2.7, U * 18, U * 8.4);
  ctx.setLineDash([]);
  // köşe kayıt işaretleri
  ctx.strokeStyle = 'rgba(40,30,18,0.35)';
  ctx.lineWidth = U * 0.03;
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const x = cx + sx * U * 9, y = cy + sy * U * 4.2 + U * 1.5;
    ctx.beginPath();
    ctx.moveTo(x - U * 0.3, y); ctx.lineTo(x + U * 0.3, y);
    ctx.moveTo(x, y - U * 0.3); ctx.lineTo(x, y + U * 0.3);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y, U * 0.14, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  // birkaç maskeleme bandı "X" işareti
  for (const [x, y, rot] of [[-6.5, 3.6, 0.2], [6.8, -1.4, -0.3], [-1.2, 4.6, 0.05]]) {
    ctx.save();
    ctx.translate(cx + x * U, cy + y * U);
    ctx.rotate(rot);
    for (const a of [Math.PI / 4, -Math.PI / 4]) {
      ctx.save();
      ctx.rotate(a);
      ctx.fillStyle = 'rgba(226,212,180,0.75)';
      ctx.fillRect(-U * 0.45, -U * 0.075, U * 0.9, U * 0.15);
      ctx.restore();
    }
    ctx.restore();
  }

  // kenarlar arka plan rengine erisin (dikiş görünmesin)
  const fadeW = size * 0.14;
  for (const [x0, y0, x1, y1, rx, ry, rw, rh] of [
    [0, 0, 0, fadeW, 0, 0, size, fadeW],
    [0, size, 0, size - fadeW, 0, size - fadeW, size, fadeW],
    [0, 0, fadeW, 0, 0, 0, fadeW, size],
    [size, 0, size - fadeW, 0, size - fadeW, 0, fadeW, size],
  ]) {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, bg);
    g.addColorStop(1, bg + '00');
    ctx.fillStyle = g;
    ctx.fillRect(rx, ry, rw, rh);
  }

  const t = toTexture(c);
  return t;
}

export function makeBlobTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(0,0,0,1)');
  g.addColorStop(0.45, 'rgba(0,0,0,0.55)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  return t;
}

export function makeDustTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,0.9)');
  g.addColorStop(0.5, 'rgba(255,255,255,0.35)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
