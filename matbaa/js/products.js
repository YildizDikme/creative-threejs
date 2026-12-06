// Ürün tanımları: her ürün mm cinsinden bir açılım (dieline) üretir.
// Katlanan ürünlerde açılım = paneller ağacı (menteşe + katlama açısı).
// 3B model doğrudan bu açılımın katlanmış halidir; bu yüzden baskı her zaman
// doğru panele, doğru oranda oturur.
import { rect, roundCorners, uncovered, lerp2, polyBounds, unionBounds, arcPts } from './util.js';

const ICONS = {
  mailer: `<svg viewBox="0 0 40 34"><path d="M6 15l14 6 14-6v11l-14 6-14-6z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M6 15l14-6 14 6M20 21v11" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M20 9l-1-6 15 5 0 7" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" opacity=".55"/></svg>`,
  carton: `<svg viewBox="0 0 40 34"><path d="M13 8l8-4 7 3v21l-8 4-7-3z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M13 8l7 3 8-4M20 11v21" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M20 11l-3-8" fill="none" stroke="currentColor" stroke-width="1.6" opacity=".55"/></svg>`,
  koli: `<svg viewBox="0 0 40 34"><path d="M5 12l15-6 15 6v14l-15 6-15-6z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M5 12l15 6 15-6M20 18v14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M12.5 9l15 6" stroke="currentColor" stroke-width="3.2" opacity=".35"/></svg>`,
  cup: `<svg viewBox="0 0 40 34"><path d="M11 9h18l-2.5 22h-13z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M9.5 9h21M10.5 6.5h19l1 2.5h-21z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M12.5 17h15" stroke="currentColor" stroke-width="5" opacity=".25"/></svg>`,
  bag: `<svg viewBox="0 0 40 34"><path d="M9 12h22l-1 20H10z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M15 15c0-11 10-11 10 0" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><path d="M31 12l3 3-1 17-3 0" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" opacity=".55"/></svg>`,
  pizza: `<svg viewBox="0 0 40 34"><path d="M3 20l17-7 17 7-17 7z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M3 20v4l17 7 17-7v-4M20 27v4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><circle cx="20" cy="20" r="3.4" fill="none" stroke="currentColor" stroke-width="1.3" opacity=".5"/></svg>`,
};

// ---------------------------------------------------------------- postalama
function buildMailer({ w: W, d: D, h: H }, t = 2.5, kind = 'mailer') {
  const P = [];
  const add = (o) => P.push(o);
  add({ id: 'bottom', poly: rect(0, 0, W, D), face: 'bottom', label: 'ALT' });
  add({ id: 'front', parent: 'bottom', poly: rect(0, D, W, H), hinge: [[0, D], [W, D]], fold: 90, t0: 0, t1: 0.2, face: 'front', label: 'ÖN' });
  const f = 3 * t + 0.5;
  add({ id: 'frontIn', parent: 'front', poly: rect(f, D + H, W - 2 * f, H - t), hinge: [[f, D + H], [W - f, D + H]], fold: 180, pivot: [0, 1], t0: 0.56, t1: 0.76, inner: true });
  add({ id: 'back', parent: 'bottom', poly: rect(0, -H, W, H), hinge: [[0, 0], [W, 0]], fold: 90, t0: 0, t1: 0.2, face: 'back', label: 'ARKA' });
  add({ id: 'lid', parent: 'back', poly: rect(0, -H - D, W, D), hinge: [[0, -H], [W, -H]], fold: 90, open: -16, t0: 0.74, t1: 1, face: 'top', label: 'KAPAK' });
  const f2 = 3 * t + 1, tl = Math.max(15, H - 2 * t - 4);
  add({ id: 'lidTuck', parent: 'lid', poly: roundCorners(rect(f2, -H - D - tl, W - 2 * f2, tl), { 0: 7, 1: 7 }), hinge: [[f2, -H - D], [W - f2, -H - D]], fold: 90, pivot: [2, 0], open: 40, t0: 0.7, t1: 0.92 });
  add({ id: 'left', parent: 'bottom', poly: rect(-H, 0, H, D), hinge: [[0, 0], [0, D]], fold: 90, t0: 0.28, t1: 0.48, face: 'left', label: 'SOL' });
  add({ id: 'right', parent: 'bottom', poly: rect(W, 0, H, D), hinge: [[W, 0], [W, D]], fold: 90, t0: 0.28, t1: 0.48, face: 'right', label: 'SAĞ' });
  const g1 = t + 0.5, g2 = 2 * t + 0.5, hi = H - t;
  add({ id: 'leftIn', parent: 'left', poly: rect(-H - hi, g1, hi, D - g1 - g2), hinge: [[-H, g1], [-H, D - g2]], fold: 180, pivot: [0, 1.5], t0: 0.46, t1: 0.66, inner: true });
  add({ id: 'rightIn', parent: 'right', poly: rect(W + H, g1, hi, D - g1 - g2), hinge: [[W + H, g1], [W + H, D - g2]], fold: 180, pivot: [0, 1.5], t0: 0.46, t1: 0.66, inner: true });
  const L = Math.max(20, D / 2 - 8), eh = H - 2 * t - 1, ch = Math.min(12, eh * 0.3);
  const ear = { fold: 90, pivot: [1, 0], t0: 0.16, t1: 0.32, inner: true };
  add({ id: 'earBL', parent: 'back', poly: [[0, -eh], [0, 0], [-L, 0], [-L, -eh + ch]], hinge: [[0, -eh], [0, 0]], ...ear });
  add({ id: 'earBR', parent: 'back', poly: [[W, -eh], [W + L, -eh + ch], [W + L, 0], [W, 0]], hinge: [[W, -eh], [W, 0]], ...ear });
  add({ id: 'earFL', parent: 'front', poly: [[0, D], [0, D + eh], [-L, D + eh - ch], [-L, D]], hinge: [[0, D], [0, D + eh]], ...ear });
  add({ id: 'earFR', parent: 'front', poly: [[W, D], [W + L, D], [W + L, D + eh - ch], [W, D + eh]], hinge: [[W, D], [W, D + eh]], ...ear });

  const sx = Math.min(-L, -H - hi), ex = Math.max(W + L, W + H + hi);
  return {
    kind: 'fold', thickness: t, board: 'oluklu', panels: P,
    hero: 'top', frontUp: [0, 1], frontFace: 'front',
    chainH: { at: 'bottom', marks: [-H - hi, -H, 0, W, W + H, W + H + hi] },
    chainV: { at: 'right', marks: [-H - D - tl, -H - D, -H, 0, D, D + H, D + H + hi] },
    info: `${kind === 'pizza' ? 'Pizza kutusu' : 'FEFCO 0427 tipi'} · E-dalga ${t} mm`,
    extentHint: [sx, ex],
  };
}

// ---------------------------------------------------------------- ürün kutusu
function dustPoly(x, y, w, ds) {
  // taban kenarı (x,y)-(x+w,y); flap ds yönünde (negatif = yukarı)
  const s = Math.sign(ds), d = Math.abs(ds);
  const pts = [[x, y], [x + w, y], [x + w - 1.5, y + s * d * 0.55], [x + w - 6, y + s * d], [x + w * 0.32, y + s * d], [x + 1.5, y + s * d * 0.35]];
  return s < 0 ? pts : pts.slice().reverse();
}
function buildCarton({ w: W, d: D, h: H }) {
  const t = 0.7;
  const P = [];
  const add = (o) => P.push(o);
  const x1 = D, x2 = D + W, x3 = 2 * D + W, x4 = 2 * D + 2 * W;
  add({ id: 'front', poly: rect(x1, 0, W, H), face: 'front', label: 'ÖN' });
  add({ id: 'lside', parent: 'front', poly: rect(0, 0, D, H), hinge: [[x1, 0], [x1, H]], fold: 90, t0: 0, t1: 0.24, face: 'left', label: 'SOL' });
  add({ id: 'rside', parent: 'front', poly: rect(x2, 0, D, H), hinge: [[x2, 0], [x2, H]], fold: 90, t0: 0, t1: 0.24, face: 'right', label: 'SAĞ' });
  add({ id: 'back', parent: 'rside', poly: rect(x3, 0, W, H), hinge: [[x3, 0], [x3, H]], fold: 90, t0: 0.2, t1: 0.44, face: 'back', label: 'ARKA' });
  add({ id: 'glue', parent: 'back', poly: [[x4, 0], [x4 + 14, 6], [x4 + 14, H - 6], [x4, H]], hinge: [[x4, 0], [x4, H]], fold: 90, pivot: [1, 0], t0: 0.18, t1: 0.38, inner: true, label: 'TUTKAL' });
  const tk = Math.min(18, Math.max(10, D * 0.35));
  const dd = Math.min(D * 0.62, W * 0.5);
  add({ id: 'topLid', parent: 'back', poly: rect(x3, -D, W, D), hinge: [[x3, 0], [x4, 0]], fold: 90, open: -28, t0: 0.72, t1: 0.97, face: 'top', label: 'ÜST' });
  add({ id: 'topTuck', parent: 'topLid', poly: roundCorners(rect(x3 + 1, -D - tk, W - 2, tk), { 0: 5, 1: 5 }), hinge: [[x3 + 1, -D], [x4 - 1, -D]], fold: 90, pivot: [1, 0], open: 25, t0: 0.66, t1: 0.88 });
  add({ id: 'dustTL', parent: 'lside', poly: dustPoly(0, 0, D, -dd), hinge: [[0, 0], [D, 0]], fold: 90, pivot: [1, 0], open: 8, t0: 0.54, t1: 0.72, inner: true });
  add({ id: 'dustTR', parent: 'rside', poly: dustPoly(x2, 0, D, -dd), hinge: [[x2, 0], [x3, 0]], fold: 90, pivot: [1, 0], open: 8, t0: 0.54, t1: 0.72, inner: true });
  add({ id: 'botLid', parent: 'front', poly: rect(x1, H, W, D), hinge: [[x1, H], [x2, H]], fold: 90, t0: 0.6, t1: 0.84, face: 'bottom', label: 'ALT' });
  add({ id: 'botTuck', parent: 'botLid', poly: roundCorners(rect(x1 + 1, H + D, W - 2, tk), { 2: 5, 3: 5 }), hinge: [[x1 + 1, H + D], [x2 - 1, H + D]], fold: 90, pivot: [1, 0], t0: 0.56, t1: 0.78 });
  add({ id: 'dustBL', parent: 'lside', poly: dustPoly(0, H, D, dd), hinge: [[0, H], [D, H]], fold: 90, pivot: [1, 0], t0: 0.44, t1: 0.62, inner: true });
  add({ id: 'dustBR', parent: 'rside', poly: dustPoly(x2, H, D, dd), hinge: [[x2, H], [x3, H]], fold: 90, pivot: [1, 0], t0: 0.44, t1: 0.62, inner: true });
  return {
    kind: 'fold', thickness: t, board: 'karton', panels: P,
    hero: 'front', frontUp: [0, -1], frontFace: 'front',
    chainH: { at: 'bottom', marks: [0, x1, x2, x3, x4, x4 + 14] },
    chainV: { at: 'right', marks: [-D - tk, -D, 0, H, H + D, H + D + tk] },
    info: 'Ters sokma kapaklı (RTE) · 350 g/m² bristol',
  };
}

// ---------------------------------------------------------------- koli
function buildKoli({ l: L, w: W, h: H }) {
  const t = 4, s = 2.5, fh = W / 2, gw = 35;
  const P = [];
  const add = (o) => P.push(o);
  const xs = [0, L, L + W, 2 * L + W, 2 * L + 2 * W];
  add({ id: 'front', poly: rect(0, 0, L, H), face: 'front', label: 'ÖN' });
  add({ id: 'side1', parent: 'front', poly: rect(xs[1], 0, W, H), hinge: [[xs[1], 0], [xs[1], H]], fold: 90, t0: 0, t1: 0.2, face: 'right', label: 'SAĞ' });
  add({ id: 'back', parent: 'side1', poly: rect(xs[2], 0, L, H), hinge: [[xs[2], 0], [xs[2], H]], fold: 90, t0: 0.16, t1: 0.36, face: 'back', label: 'ARKA' });
  add({ id: 'side2', parent: 'back', poly: rect(xs[3], 0, W, H), hinge: [[xs[3], 0], [xs[3], H]], fold: 90, t0: 0.32, t1: 0.52, face: 'left', label: 'SOL' });
  add({ id: 'glue', parent: 'side2', poly: [[xs[4], 0], [xs[4] + gw, 10], [xs[4] + gw, H - 10], [xs[4], H]], hinge: [[xs[4], 0], [xs[4], H]], fold: 90, pivot: [1, 0], t0: 0.3, t1: 0.47, inner: true, label: 'TUTKAL' });
  const walls = [['front', 0, L, true], ['side1', xs[1], W, false], ['back', xs[2], L, true], ['side2', xs[3], W, false]];
  for (const [pid, x, w, major] of walls) {
    add({ id: pid + 'T', parent: pid, poly: rect(x + s, -fh, w - 2 * s, fh), hinge: [[x + s, 0], [x + w - s, 0]], fold: 90, pivot: [major ? 0 : 1, 0],
      open: major ? -30 : -12, t0: major ? 0.84 : 0.74, t1: major ? 1 : 0.88, inner: false });
    add({ id: pid + 'B', parent: pid, poly: rect(x + s, H, w - 2 * s, fh), hinge: [[x + s, H], [x + w - s, H]], fold: 90, pivot: [major ? 0 : 1, 0],
      t0: major ? 0.64 : 0.54, t1: major ? 0.8 : 0.68 });
  }
  return {
    kind: 'fold', thickness: t, board: 'oluklu', panels: P,
    hero: 'front', frontUp: [0, -1], frontFace: 'front',
    chainH: { at: 'bottom', marks: [...xs, xs[4] + gw] },
    chainV: { at: 'right', marks: [-fh, 0, H, H + fh] },
    info: 'FEFCO 0201 (RSC) · B-dalga 4 mm',
  };
}

// ---------------------------------------------------------------- kâğıt çanta
function buildBag({ w: W, d: D, h: H }) {
  const t = 0.35, hem = 40, gd = D / 2, dl = 9;
  const P = [];
  const add = (o) => P.push(o);
  const xs = [0, W, W + gd, W + D, 2 * W + D, 2 * W + D + gd, 2 * W + 2 * D];
  const gl = 20;
  add({ id: 'front', poly: rect(0, 0, W, H), face: 'front', label: 'ÖN' });
  add({ id: 'g1a', parent: 'front', poly: rect(xs[1], 0, gd, H), hinge: [[xs[1], 0], [xs[1], H]], fold: 90 + dl, t0: 0.18, t1: 0.4, label: 'KÖRÜK' });
  add({ id: 'g1b', parent: 'g1a', poly: rect(xs[2], 0, gd, H), hinge: [[xs[2], 0], [xs[2], H]], fold: -2 * dl, t0: 0.18, t1: 0.4 });
  add({ id: 'back', parent: 'g1b', poly: rect(xs[3], 0, W, H), hinge: [[xs[3], 0], [xs[3], H]], fold: 90 + dl, t0: 0.34, t1: 0.56, face: 'back', label: 'ARKA' });
  add({ id: 'g2a', parent: 'back', poly: rect(xs[4], 0, gd, H), hinge: [[xs[4], 0], [xs[4], H]], fold: 90 + dl, t0: 0.5, t1: 0.7, label: 'KÖRÜK' });
  add({ id: 'g2b', parent: 'g2a', poly: rect(xs[5], 0, gd, H), hinge: [[xs[5], 0], [xs[5], H]], fold: -2 * dl, t0: 0.5, t1: 0.7 });
  add({ id: 'glue', parent: 'g2b', poly: [[xs[6], 0], [xs[6] + gl, 4], [xs[6] + gl, H + 4], [xs[6], H]], hinge: [[xs[6], 0], [xs[6], H]], fold: 90 + dl, pivot: [1, 0], t0: 0.48, t1: 0.66, inner: true });
  // üst kıvrım (içe 180°)
  const bodies = [['front', 0, W], ['g1a', xs[1], gd], ['g1b', xs[2], gd], ['back', xs[3], W], ['g2a', xs[4], gd], ['g2b', xs[5], gd]];
  for (const [pid, x, w] of bodies) {
    add({ id: pid + 'H', parent: pid, poly: rect(x, -hem, w, hem), hinge: [[x, 0], [x + w, 0]], fold: 180, pivot: [0, 1], t0: 0, t1: 0.15, inner: true });
  }
  const bd = gd * Math.cos(dl * Math.PI / 180) + 7;
  add({ id: 'frontB', parent: 'front', poly: rect(0, H, W, bd), hinge: [[0, H], [W, H]], fold: 90, t0: 0.72, t1: 0.88, label: 'TABAN' });
  add({ id: 'backB', parent: 'back', poly: rect(xs[3], H, W, bd), hinge: [[xs[3], H], [xs[3] + W, H]], fold: 90, pivot: [1, 0], t0: 0.78, t1: 0.94 });
  for (const [pid, x] of [['g1a', xs[1]], ['g1b', xs[2]], ['g2a', xs[4]], ['g2b', xs[5]]]) {
    add({ id: pid + 'B', parent: pid, poly: [[x + 2, H], [x + gd - 2, H], [x + gd * 0.5, H + gd * 0.62]], hinge: [[x + 2, H], [x + gd - 2, H]], fold: 92, pivot: [2, 0], t0: 0.64, t1: 0.8 });
  }
  const arch = Math.min(H * 0.42, 125);
  return {
    kind: 'fold', thickness: t, board: 'kagit', panels: P,
    hero: 'front', frontUp: [0, -1], frontFace: 'front',
    handles: [
      { panel: 'front', u1: W * 0.32, u2: W * 0.68, v: hem - 12, arch },
      { panel: 'back', u1: xs[3] + W * 0.32, u2: xs[3] + W * 0.68, v: hem - 12, arch },
    ],
    chainH: { at: 'bottom', marks: [...xs, xs[6] + gl] },
    chainV: { at: 'right', marks: [-hem, 0, H, H + bd] },
    info: 'Körüklü kraft çanta · 100 g/m² · bükme ip sap',
  };
}

// ---------------------------------------------------------------- bardak
export const CUP_PRESETS = {
  '8oz': { top: 80, bottom: 56, h: 93 },
  '12oz': { top: 90, bottom: 60, h: 110 },
  '16oz': { top: 90, bottom: 60, h: 136 },
};
function buildCup({ top, bottom, h: H }) {
  const R1 = top / 2, R2 = Math.min(bottom / 2, R1 - 3);
  const s = Math.hypot(H, R1 - R2);
  const Ro = (R1 * s) / (R1 - R2), Ri = Ro - s;
  const phi = (2 * Math.PI * R1) / Ro;
  const omega = 8 / Ro;
  const rim = 4, foot = 7;
  const a0 = -phi / 2, a1 = phi / 2 + omega;
  const cx = 0, cy = 0;
  const outer = arcPts(cx, cy, Ro + rim, a0, a1, 96);
  const inner = arcPts(cx, cy, Ri, a1, a0, 96);
  const poly = [...outer, ...inner];
  const pt = (r, a) => [cx + r * Math.sin(a), cy - r * Math.cos(a)];
  return {
    kind: 'cup', R1, R2, H, s, Ro, Ri, phi, omega, rim, foot, a0, a1, apex: [cx, cy],
    panels: [{ id: 'wall', poly, face: 'wall', label: '' }],
    cutPaths: [outer, inner, [pt(Ri, a0), pt(Ro + rim, a0)], [pt(Ri, a1), pt(Ro + rim, a1)]],
    foldPaths: [arcPts(cx, cy, Ro, a0, a1, 96), arcPts(cx, cy, Ri + foot, a0, a1, 96), [pt(Ri, phi / 2), pt(Ro + rim, phi / 2)]],
    hero: 'front',
    info: `Yay açılımı · R₁ ${Math.round(Ro)} mm · R₂ ${Math.round(Ri)} mm · ${(phi * 180 / Math.PI).toFixed(1)}° + 8 mm bindirme`,
  };
}

// ---------------------------------------------------------------- liste
export const PRODUCTS = [
  { id: 'mailer', name: 'Postalama kutusu', tile: 'Postalama kutusu', icon: ICONS.mailer, kind: 'fold',
    params: [{ key: 'w', label: 'Genişlik', min: 120, max: 450, step: 5, def: 250 }, { key: 'd', label: 'Derinlik', min: 100, max: 360, step: 5, def: 180 }, { key: 'h', label: 'Yükseklik', min: 40, max: 180, step: 5, def: 80 }],
    open: ['Kapağı aç', 'Kapağı kapat'], defMaterial: 'mat', build: (p) => buildMailer(p) },
  { id: 'carton', name: 'Ürün kutusu', tile: 'Ürün kutusu', icon: ICONS.carton, kind: 'fold',
    params: [{ key: 'w', label: 'Genişlik', min: 40, max: 220, step: 5, def: 80 }, { key: 'd', label: 'Derinlik', min: 25, max: 160, step: 5, def: 60 }, { key: 'h', label: 'Yükseklik', min: 60, max: 320, step: 5, def: 190 }],
    open: ['Kapağı aç', 'Kapağı kapat'], defMaterial: 'lak', build: buildCarton },
  { id: 'koli', name: 'Koli', tile: 'Koli', icon: ICONS.koli, kind: 'fold',
    params: [{ key: 'l', label: 'Uzunluk', min: 150, max: 700, step: 10, def: 400 }, { key: 'w', label: 'Genişlik', min: 100, max: 500, step: 10, def: 300 }, { key: 'h', label: 'Yükseklik', min: 100, max: 600, step: 10, def: 280 }],
    open: ['Kapakları aç', 'Kapakları kapat'], defMaterial: 'kraft', build: buildKoli },
  { id: 'cup', name: 'Karton kahve bardağı', tile: 'Kahve bardağı', icon: ICONS.cup, kind: 'cup',
    params: [{ key: 'top', label: 'Ağız Ø', min: 70, max: 100, step: 1, def: 90 }, { key: 'bottom', label: 'Taban Ø', min: 45, max: 75, step: 1, def: 60 }, { key: 'h', label: 'Yükseklik', min: 70, max: 170, step: 1, def: 110 }],
    presets: CUP_PRESETS, open: ['Kapağı çıkar', 'Kapağı tak'], defMaterial: 'mat', build: buildCup },
  { id: 'bag', name: 'Kraft kâğıt çanta', tile: 'Kâğıt çanta', icon: ICONS.bag, kind: 'fold',
    params: [{ key: 'w', label: 'Genişlik', min: 160, max: 450, step: 5, def: 280 }, { key: 'd', label: 'Körük', min: 70, max: 200, step: 5, def: 120 }, { key: 'h', label: 'Yükseklik', min: 180, max: 480, step: 5, def: 330 }],
    open: ['Sapları indir', 'Sapları kaldır'], defMaterial: 'kraft', build: buildBag },
  { id: 'pizza', name: 'Pizza kutusu', tile: 'Pizza kutusu', icon: ICONS.pizza, kind: 'fold',
    params: [{ key: 'w', label: 'Genişlik', min: 200, max: 460, step: 5, def: 330 }, { key: 'd', label: 'Derinlik', min: 200, max: 460, step: 5, def: 330 }, { key: 'h', label: 'Yükseklik', min: 30, max: 70, step: 1, def: 42 }],
    open: ['Kapağı aç', 'Kapağı kapat'], defMaterial: 'kraft', build: (p) => buildMailer(p, 2.5, 'pizza') },
];
export const PRODUCT_BY_ID = Object.fromEntries(PRODUCTS.map((p) => [p.id, p]));

// ---------------------------------------------------------------- 2B açılım verisi
// Katlanan ürünler için kesim / katlama çizgilerini panellerden türetir.
export function dieline2D(spec) {
  if (spec.kind === 'cup') {
    const b = polyBounds(spec.panels[0].poly);
    return { bounds: b, panels: spec.panels, cuts: spec.cutPaths, folds: spec.foldPaths, chainH: { at: 'bottom', marks: [b.x, b.x + b.w] }, chainV: { at: 'right', marks: [b.y, b.y + b.h] } };
  }
  const byId = new Map(spec.panels.map((p) => [p.id, p]));
  const hingesOf = new Map(spec.panels.map((p) => [p.id, []]));
  const folds = [];
  for (const p of spec.panels) {
    if (!p.parent) continue;
    hingesOf.get(p.id).push(p.hinge);
    hingesOf.get(p.parent).push(p.hinge);
    folds.push(p.hinge);
  }
  const cuts = [];
  for (const p of spec.panels) {
    const hs = hingesOf.get(p.id);
    const n = p.poly.length;
    for (let i = 0; i < n; i++) {
      const a = p.poly[i], b = p.poly[(i + 1) % n];
      for (const [t0, t1] of uncovered(a, b, hs)) {
        const A = lerp2(a, b, t0), B = lerp2(a, b, t1);
        // daha önce çizilmiş kesimlerle çakışanları çıkar
        for (const [u0, u1] of uncovered(A, B, cuts)) cuts.push([lerp2(A, B, u0), lerp2(A, B, u1)]);
      }
    }
  }
  const bounds = unionBounds(spec.panels.map((p) => polyBounds(p.poly)));
  void byId;
  return { bounds, panels: spec.panels, cuts, folds, chainH: spec.chainH, chainV: spec.chainV };
}
