// Küçük matematik ve 2B geometri yardımcıları (birimler: mm)

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
export const easeInOutSine = (t) => -(Math.cos(Math.PI * t) - 1) / 2;
export const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

export const rect = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];

export function polyArea(p) {
  let a = 0;
  for (let i = 0; i < p.length; i++) {
    const [x1, y1] = p[i], [x2, y2] = p[(i + 1) % p.length];
    a += x1 * y2 - x2 * y1;
  }
  return a / 2;
}

export function polyCentroid(p) {
  let x = 0, y = 0;
  for (const q of p) { x += q[0]; y += q[1]; }
  return [x / p.length, y / p.length];
}

export function polyBounds(p) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of p) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

export function unionBounds(list) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const b of list) { x0 = Math.min(x0, b.x); y0 = Math.min(y0, b.y); x1 = Math.max(x1, b.x + b.w); y1 = Math.max(y1, b.y + b.h); }
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

// Köşeleri yuvarla: radii = { köşeIndeksi: yarıçap }
export function roundCorners(poly, radii, seg = 6) {
  const out = [];
  const n = poly.length;
  for (let i = 0; i < n; i++) {
    const r = radii[i];
    const P = poly[i];
    if (!r) { out.push(P); continue; }
    const A = poly[(i - 1 + n) % n], B = poly[(i + 1) % n];
    const u1 = norm([A[0] - P[0], A[1] - P[1]]), u2 = norm([B[0] - P[0], B[1] - P[1]]);
    const cos = clamp(u1[0] * u2[0] + u1[1] * u2[1], -1, 1);
    const th = Math.acos(cos);
    const d = r / Math.tan(th / 2);
    const T1 = [P[0] + u1[0] * d, P[1] + u1[1] * d];
    const T2 = [P[0] + u2[0] * d, P[1] + u2[1] * d];
    const bis = norm([u1[0] + u2[0], u1[1] + u2[1]]);
    const cd = r / Math.sin(th / 2);
    const C = [P[0] + bis[0] * cd, P[1] + bis[1] * cd];
    let a1 = Math.atan2(T1[1] - C[1], T1[0] - C[0]);
    let a2 = Math.atan2(T2[1] - C[1], T2[0] - C[0]);
    let da = a2 - a1;
    while (da > Math.PI) da -= Math.PI * 2;
    while (da < -Math.PI) da += Math.PI * 2;
    for (let k = 0; k <= seg; k++) {
      const a = a1 + da * (k / seg);
      out.push([C[0] + Math.cos(a) * r, C[1] + Math.sin(a) * r]);
    }
  }
  return out;
}

export function norm(v) { const l = Math.hypot(v[0], v[1]) || 1; return [v[0] / l, v[1] / l]; }

// p→q kenarında segs (doğrusal parçalar) tarafından kapsanmayan [t0,t1] aralıkları
export function uncovered(p, q, segs, eps = 0.05) {
  const dx = q[0] - p[0], dy = q[1] - p[1];
  const L2 = dx * dx + dy * dy, L = Math.sqrt(L2);
  if (L < 1e-6) return [];
  const cover = [];
  for (const [a, b] of segs) {
    const da = Math.abs((a[0] - p[0]) * dy - (a[1] - p[1]) * dx) / L;
    const db = Math.abs((b[0] - p[0]) * dy - (b[1] - p[1]) * dx) / L;
    if (da > eps || db > eps) continue;
    let ta = ((a[0] - p[0]) * dx + (a[1] - p[1]) * dy) / L2;
    let tb = ((b[0] - p[0]) * dx + (b[1] - p[1]) * dy) / L2;
    if (ta > tb) [ta, tb] = [tb, ta];
    ta = Math.max(0, ta); tb = Math.min(1, tb);
    if (tb - ta > 1e-6) cover.push([ta, tb]);
  }
  cover.sort((x, y) => x[0] - y[0]);
  const out = [];
  let cur = 0;
  for (const [a, b] of cover) {
    if (a > cur) out.push([cur, a]);
    cur = Math.max(cur, b);
  }
  if (cur < 1) out.push([cur, 1]);
  const minT = 0.3 / L;
  return out.filter(([a, b]) => b - a > minT);
}

export const lerp2 = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];

// yay noktaları: açı "yukarı"dan ölçülür (ψ). x = cx + r sinψ, y = cy - r cosψ
export function arcPts(cx, cy, r, a0, a1, n = 64) {
  const out = [];
  for (let i = 0; i <= n; i++) {
    const a = a0 + (a1 - a0) * (i / n);
    out.push([cx + r * Math.sin(a), cy - r * Math.cos(a)]);
  }
  return out;
}

export function hexToRgb(hex) {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export function luminance(hex) {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function fmtMM(v) { return `${Math.round(v)}`; }
