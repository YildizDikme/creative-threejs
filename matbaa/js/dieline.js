// 2B dieline görünümü + baskıya hazır SVG dışa aktarımı
import { BLEED } from './print.js';
import { polyBounds } from './util.js';

const COL = { cut: '#E0245E', fold: '#1E88E5', bleed: '#C026D3', dim: '#77736C' };

function polyPath(ctx, poly, X, Y) {
  ctx.moveTo(X(poly[0][0]), Y(poly[0][1]));
  for (let i = 1; i < poly.length; i++) ctx.lineTo(X(poly[i][0]), Y(poly[i][1]));
  ctx.closePath();
}

// ---------------------------------------------------------------- taşma payı çevre çizgisi
// Panellerin 3 mm genişletilmiş birleşiminin dış hattı (raster + marching squares).
export function traceBleed(m2d) {
  const ppm = 2.5;
  const b = m2d.bounds, m = BLEED + 2;
  const W = Math.ceil((b.w + 2 * m) * ppm) + 2, H = Math.ceil((b.h + 2 * m) * ppm) + 2;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  const ox = b.x - m - 1 / ppm, oy = b.y - m - 1 / ppm;
  ctx.setTransform(ppm, 0, 0, ppm, -ox * ppm, -oy * ppm);
  ctx.fillStyle = '#000'; ctx.strokeStyle = '#000'; ctx.lineWidth = BLEED * 2; ctx.lineJoin = 'round';
  for (const p of m2d.panels) {
    ctx.beginPath(); ctx.moveTo(p.poly[0][0], p.poly[0][1]);
    for (const q of p.poly) ctx.lineTo(q[0], q[1]);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  const data = ctx.getImageData(0, 0, W, H).data;
  const v = (i, j) => (i < 0 || j < 0 || i >= W || j >= H ? 0 : data[(j * W + i) * 4 + 3] > 127 ? 1 : 0);
  // kenar orta noktaları: yatay kenar (i,j)-(i+1,j) = 'h', dikey (i,j)-(i,j+1) = 'v'
  const segs = [];
  const E = (t, i, j) => `${t}${i},${j}`;
  for (let j = -1; j < H; j++) for (let i = -1; i < W; i++) {
    const a = v(i, j), bb = v(i + 1, j), cc = v(i + 1, j + 1), d = v(i, j + 1);
    const idx = a | (bb << 1) | (cc << 2) | (d << 3);
    if (idx === 0 || idx === 15) continue;
    const top = E('h', i, j), right = E('v', i + 1, j), bottom = E('h', i, j + 1), left = E('v', i, j);
    const table = {
      1: [[left, top]], 2: [[top, right]], 3: [[left, right]], 4: [[right, bottom]], 5: [[left, top], [right, bottom]],
      6: [[top, bottom]], 7: [[left, bottom]], 8: [[bottom, left]], 9: [[bottom, top]], 10: [[top, right], [bottom, left]],
      11: [[bottom, right]], 12: [[right, left]], 13: [[right, top]], 14: [[top, left]],
    };
    for (const s of table[idx]) segs.push(s);
  }
  const adj = new Map();
  segs.forEach((s, k) => { for (const e of s) { if (!adj.has(e)) adj.set(e, []); adj.get(e).push(k); } });
  const used = new Uint8Array(segs.length);
  const pt = (e) => {
    const t = e[0]; const [i, j] = e.slice(1).split(',').map(Number);
    const px = (t === 'h' ? i + 0.5 : i) + 0.5, py = (t === 'v' ? j + 0.5 : j) + 0.5;
    return [ox + px / ppm, oy + py / ppm];
  };
  const loops = [];
  for (let k = 0; k < segs.length; k++) {
    if (used[k]) continue;
    used[k] = 1;
    const loop = [segs[k][0]];
    let cur = segs[k][1];
    let guard = 0;
    while (cur !== loop[0] && guard++ < 1e6) {
      loop.push(cur);
      const nx = adj.get(cur).find((q) => !used[q]);
      if (nx === undefined) break;
      used[nx] = 1;
      cur = segs[nx][0] === cur ? segs[nx][1] : segs[nx][0];
    }
    if (loop.length > 8) loops.push(simplify(loop.map(pt), 0.12));
  }
  return loops;
}

function simplify(pts, tol) {
  if (pts.length < 4) return pts;
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    const [x1, y1] = pts[a], [x2, y2] = pts[b];
    const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1;
    let md = 0, mi = -1;
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs((pts[i][0] - x1) * dy - (pts[i][1] - y1) * dx) / L;
      if (d > md) { md = d; mi = i; }
    }
    if (md > tol) { keep[mi] = 1; stack.push([a, mi], [mi, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}

// ---------------------------------------------------------------- ekranda çizim
export function drawDieline(cnv, m2d, print, bleedLoops) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const W = cnv.clientWidth, H = cnv.clientHeight;
  if (!W || !H) return;
  if (cnv.width !== Math.round(W * dpr) || cnv.height !== Math.round(H * dpr)) { cnv.width = Math.round(W * dpr); cnv.height = Math.round(H * dpr); }
  const ctx = cnv.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);
  const b = m2d.bounds;
  const ml = 30, mr = 64, mt = 22, mb = 40;
  const sc = Math.min((W - ml - mr) / b.w, (H - mt - mb) / b.h);
  const ox = ml + (W - ml - mr - b.w * sc) / 2 - b.x * sc;
  const oy = mt + (H - mt - mb - b.h * sc) / 2 - b.y * sc;
  const X = (u) => ox + u * sc, Y = (v) => oy + v * sc;

  // gölge
  ctx.save();
  ctx.shadowColor = 'rgba(30,25,15,.18)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 6;
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  for (const p of m2d.panels) polyPath(ctx, p.poly, X, Y);
  ctx.fill();
  ctx.restore();

  // baskı
  const pb = print.pb;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(print.canvas, X(pb.x), Y(pb.y), pb.w * sc, pb.h * sc);

  // taşma payı
  ctx.save();
  ctx.strokeStyle = COL.bleed; ctx.lineWidth = 1.1; ctx.setLineDash([1.5, 2.5]);
  for (const loop of bleedLoops) { ctx.beginPath(); polyPath(ctx, loop, X, Y); ctx.stroke(); }
  ctx.restore();

  const stroke = (paths, color, dash, w) => {
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = w + 2;
    for (const p of paths) { ctx.beginPath(); ctx.moveTo(X(p[0][0]), Y(p[0][1])); for (const q of p) ctx.lineTo(X(q[0]), Y(q[1])); ctx.stroke(); }
    ctx.strokeStyle = color; ctx.lineWidth = w; ctx.setLineDash(dash);
    for (const p of paths) { ctx.beginPath(); ctx.moveTo(X(p[0][0]), Y(p[0][1])); for (const q of p) ctx.lineTo(X(q[0]), Y(q[1])); ctx.stroke(); }
    ctx.restore();
  };
  stroke(m2d.folds, COL.fold, [5, 4], 1.3);
  stroke(m2d.cuts, COL.cut, [], 1.4);

  // panel etiketleri
  ctx.save();
  ctx.font = '700 10px -apple-system, "SF Pro Text", Helvetica, Arial, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const p of m2d.panels) {
    if (!p.label) continue;
    const bb = polyBounds(p.poly);
    if (bb.w * sc < 34 || bb.h * sc < 16) continue;
    const x = X(bb.x + bb.w / 2), y = Y(bb.y + bb.h / 2);
    const tw = ctx.measureText(p.label).width + 10;
    ctx.fillStyle = 'rgba(20,20,20,.55)';
    roundRect(ctx, x - tw / 2, y - 8, tw, 16, 8); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.fillText(p.label, x, y + 0.5);
  }
  ctx.restore();

  // ölçü zincirleri
  ctx.save();
  ctx.strokeStyle = COL.dim; ctx.fillStyle = '#5A564F'; ctx.lineWidth = 1;
  ctx.font = '500 10.5px -apple-system, "SF Pro Text", Helvetica, Arial, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (m2d.chainH) {
    const mk = [...m2d.chainH.marks].sort((a, c) => a - c);
    const y = Y(b.y + b.h) + 18;
    ctx.beginPath(); ctx.moveTo(X(mk[0]), y); ctx.lineTo(X(mk[mk.length - 1]), y); ctx.stroke();
    for (const m of mk) { ctx.beginPath(); ctx.moveTo(X(m), y - 4); ctx.lineTo(X(m), y + 4); ctx.stroke(); }
    for (let i = 0; i < mk.length - 1; i++) {
      const w = (mk[i + 1] - mk[i]) * sc;
      if (w < 24) continue;
      const lbl = `${Math.round(mk[i + 1] - mk[i])}`;
      const x = (X(mk[i]) + X(mk[i + 1])) / 2;
      const tw = ctx.measureText(lbl).width + 6;
      ctx.fillStyle = '#F7F6F3'; ctx.fillRect(x - tw / 2, y - 7, tw, 14);
      ctx.fillStyle = '#5A564F'; ctx.fillText(lbl, x, y);
    }
  }
  if (m2d.chainV) {
    const mk = [...m2d.chainV.marks].sort((a, c) => a - c);
    const x = X(b.x + b.w) + 20;
    ctx.beginPath(); ctx.moveTo(x, Y(mk[0])); ctx.lineTo(x, Y(mk[mk.length - 1])); ctx.stroke();
    for (const m of mk) { ctx.beginPath(); ctx.moveTo(x - 4, Y(m)); ctx.lineTo(x + 4, Y(m)); ctx.stroke(); }
    ctx.textAlign = 'left';
    for (let i = 0; i < mk.length - 1; i++) {
      const h = (mk[i + 1] - mk[i]) * sc;
      if (h < 13) continue;
      const lbl = `${Math.round(mk[i + 1] - mk[i])}`;
      const y = (Y(mk[i]) + Y(mk[i + 1])) / 2;
      ctx.fillStyle = '#F7F6F3'; ctx.fillRect(x + 6, y - 7, ctx.measureText(lbl).width + 4, 14);
      ctx.fillStyle = '#5A564F'; ctx.fillText(lbl, x + 8, y);
    }
  }
  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

// ---------------------------------------------------------------- SVG
// Baskı katmanına gömülecek görsel: en fazla 300 dpi. Taşma alanı içinde baskı her zaman
// opak (zemin + malzeme dokusu), dışı ise vektör clipPath ile kesildiği için JPEG yeterli.
// İç bölgede yarı saydam piksel bulunursa (beklenmez) PNG'ye geri döner.
const MAX_PPM = 300 / 25.4;
function artworkDataURL(print) {
  const src = print.canvas;
  const k = Math.min(1, MAX_PPM / print.ppm);
  const W = Math.max(1, Math.round(src.width * k)), H = Math.max(1, Math.round(src.height * k));
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(src, 0, 0, W, H);
  // saydamlık testi: tamamen saydam (dış) ve tamamen opak (iç) dışındaki piksellerin oranı
  const d = ctx.getImageData(0, 0, W, H).data;
  let partial = 0, total = 0;
  for (let i = 3; i < d.length; i += 4 * 7) { total++; if (d[i] > 8 && d[i] < 247) partial++; }
  if (partial / total > 0.02) return c.toDataURL('image/png');
  ctx.globalCompositeOperation = 'destination-over';
  ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, W, H);
  return c.toDataURL('image/jpeg', 0.9);
}

export function dielineSVG(m2d, print, bleedLoops, meta) {
  const b = m2d.bounds, M = 18;
  const vb = [b.x - M, b.y - M, b.w + 2 * M, b.h + 2 * M];
  const f = (n) => +n.toFixed(3);
  const line = (pts) => 'M' + pts.map((p) => `${f(p[0])} ${f(p[1])}`).join(' L');
  const pb = print.pb;
  const img = artworkDataURL(print);
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const L = (id, label, attrs, body) => `  <g id="${id}" inkscape:groupmode="layer" inkscape:label="${esc(label)}" ${attrs}>\n${body}\n  </g>`;
  const dims = [];
  if (m2d.chainH) {
    const mk = [...m2d.chainH.marks].sort((a, c) => a - c);
    const y = b.y + b.h + 9;
    dims.push(`    <path d="M${f(mk[0])} ${f(y)} L${f(mk[mk.length - 1])} ${f(y)}" stroke="#666" stroke-width="0.2" fill="none"/>`);
    for (let i = 0; i < mk.length - 1; i++) {
      dims.push(`    <path d="M${f(mk[i])} ${f(y - 2)} L${f(mk[i])} ${f(y + 2)}" stroke="#666" stroke-width="0.2"/>`);
      dims.push(`    <text x="${f((mk[i] + mk[i + 1]) / 2)}" y="${f(y - 1.2)}" text-anchor="middle">${Math.round(mk[i + 1] - mk[i])}</text>`);
    }
  }
  if (m2d.chainV) {
    const mk = [...m2d.chainV.marks].sort((a, c) => a - c);
    const x = b.x + b.w + 9;
    dims.push(`    <path d="M${f(x)} ${f(mk[0])} L${f(x)} ${f(mk[mk.length - 1])}" stroke="#666" stroke-width="0.2" fill="none"/>`);
    for (let i = 0; i < mk.length - 1; i++) {
      dims.push(`    <text x="${f(x + 1.5)}" y="${f((mk[i] + mk[i + 1]) / 2 + 1.2)}">${Math.round(mk[i + 1] - mk[i])}</text>`);
    }
  }
  dims.push(`    <text x="${f(b.x)}" y="${f(b.y - 8)}" font-size="4.2" font-weight="bold">${esc(meta.title)}</text>`);
  dims.push(`    <text x="${f(b.x)}" y="${f(b.y - 3)}">${esc(meta.subtitle)}</text>`);
  return `<?xml version="1.0" encoding="UTF-8"?>
<!-- Baskı Stüdyo · ${esc(meta.title)} · ölçüler mm · kesim=kırmızı, katlama=mavi kesikli, taşma payı=${BLEED} mm -->
<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape"
  width="${f(vb[2])}mm" height="${f(vb[3])}mm" viewBox="${vb.map(f).join(' ')}">
  <title>${esc(meta.title)} — dieline</title>
  <defs>
    <clipPath id="tasmaKlip" clipPathUnits="userSpaceOnUse"><path clip-rule="evenodd" d="${bleedLoops.map((l) => line(l) + ' Z').join(' ')}"/></clipPath>
  </defs>
${L('Baski', 'Baskı (artwork)', '', `    <image x="${f(pb.x)}" y="${f(pb.y)}" width="${f(pb.w)}" height="${f(pb.h)}" preserveAspectRatio="none" clip-path="url(#tasmaKlip)" xlink:href="${img}" href="${img}"/>`)}
${L('Tasma', `Taşma payı ${BLEED} mm (bleed)`, `fill="none" stroke="#EC008C" stroke-width="0.25" stroke-dasharray="1 1"`, bleedLoops.map((l) => `    <path d="${line(l)} Z"/>`).join('\n'))}
${L('Kesim', 'Kesim (cut)', `fill="none" stroke="#FF0000" stroke-width="0.25" stroke-linecap="round"`, m2d.cuts.map((p) => `    <path d="${line(p)}"/>`).join('\n'))}
${L('Katlama', 'Katlama / bigi (crease)', `fill="none" stroke="#00A0E3" stroke-width="0.25" stroke-dasharray="3 1.5"`, m2d.folds.map((p) => `    <path d="${line(p)}"/>`).join('\n'))}
${L('Olculer', 'Ölçüler (basılmaz)', `font-family="Helvetica, Arial, sans-serif" font-size="3.2" fill="#555"`, dims.join('\n'))}
</svg>
`;
}
