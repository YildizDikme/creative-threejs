// Baskı kompozisyonu: açılım uzayında (mm) tek bir tuval.
// Aynı tuval hem 3B modelin baskı dokusu hem 2B dieline görünümüdür.
import { substrateCanvas } from './textures.js';

export const BLEED = 3;

export function printBounds(m2d) {
  const m = BLEED + 3;
  const b = m2d.bounds;
  return { x: b.x - m, y: b.y - m, w: b.w + 2 * m, h: b.h + 2 * m };
}

function cv(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, w); c.height = Math.max(1, h); return c; }

const tintCache = new WeakMap();
export function tint(img, color) {
  let m = tintCache.get(img);
  if (!m) { m = new Map(); tintCache.set(img, m); }
  if (m.has(color)) return m.get(color);
  const c = cv(img.width, img.height), ctx = c.getContext('2d');
  ctx.drawImage(img, 0, 0);
  ctx.globalCompositeOperation = 'source-in';
  if (color === 'foil-gold' || color.startsWith('foil')) {
    ctx.fillStyle = color;
  } else ctx.fillStyle = color;
  ctx.fillRect(0, 0, c.width, c.height);
  m.set(color, c);
  return c;
}

function polyPath(ctx, poly) {
  ctx.moveTo(poly[0][0], poly[0][1]);
  for (let i = 1; i < poly.length; i++) ctx.lineTo(poly[i][0], poly[i][1]);
  ctx.closePath();
}

function drawPlacement(ctx, m2d, art, mark, o) {
  const aw = art.width, ah = art.height;
  if (o.placement === 'desen') {
    const el = mark || art;
    const ew = el.width, eh = el.height;
    const size = 34 * (o.scale / 60);
    const fit = size / Math.max(ew, eh);
    const dw = ew * fit, dh = eh * fit;
    const step = size * 1.75;
    if (m2d.arc) {
      const { apex: [ax, ay], Ri, Ro, a0, a1, foot } = m2d.arc;
      let row = 0;
      const shift = (o.ox / 100) * step, vshift = (o.oy / 100) * step;
      for (let r = Ri + foot + step * 0.35 + vshift; r < Ro + 10 + step; r += step * 0.62, row++) {
        const da = step / r;
        for (let a = a0 - da * 2 + (row % 2) * da / 2 + shift / r; a < a1 + da; a += da) {
          ctx.save();
          ctx.translate(ax + r * Math.sin(a), ay - r * Math.cos(a));
          ctx.rotate(a);
          ctx.drawImage(el, -dw / 2, -dh / 2, dw, dh);
          ctx.restore();
        }
      }
    } else {
      const rot = m2d.heroRot || 0;
      const b = m2d.bounds;
      const cx = b.x + b.w / 2 + (o.ox / 100) * step, cy = b.y + b.h / 2 - (o.oy / 100) * step;
      const R = Math.hypot(b.w, b.h) / 2 + step;
      ctx.save();
      ctx.translate(cx, cy); ctx.rotate(rot);
      let row = 0;
      for (let y = -R; y <= R; y += step * 0.62, row++) {
        for (let x = -R + (row % 2) * step / 2; x <= R; x += step) ctx.drawImage(el, x - dw / 2, y - dh / 2, dw, dh);
      }
      ctx.restore();
    }
    return;
  }
  const list = o.placement === 'on' ? m2d.slotsOn : m2d.slotsAll;
  for (const s of list) {
    ctx.save();
    ctx.translate(s.cx, s.cy);
    ctx.rotate(s.rot);
    if (o.placement === 'tum') { ctx.beginPath(); ctx.rect(-s.w / 2, -s.h / 2, s.w, s.h); ctx.clip(); }
    const fit = Math.min(s.w / aw, s.h / ah) * (o.scale / 100);
    const dw = aw * fit, dh = ah * fit;
    const dx = (o.ox / 100) * s.w / 2, dy = -(o.oy / 100) * s.h / 2;
    ctx.drawImage(art, -dw / 2 + dx, -dh / 2 + dy, dw, dh);
    ctx.restore();
  }
}

// o: { art, mark, substrate:'kraft'|'white', zemin, placement, scale, ox, oy, foil:hex|null, res }
export function composePrint(m2d, o) {
  const pb = printBounds(m2d);
  const ppm = Math.min(o.res / Math.max(pb.w, pb.h), 10);
  const W = Math.round(pb.w * ppm), H = Math.round(pb.h * ppm);
  const c = cv(W, H), ctx = c.getContext('2d');
  const sx = W / pb.w, sy = H / pb.h;
  const toMM = (g) => g.setTransform(sx, 0, 0, sy, -pb.x * sx, -pb.y * sy);
  toMM(ctx);
  const sub = ctx.createPattern(substrateCanvas(o.substrate), 'repeat');
  sub.setTransform(new DOMMatrix().scale(140 / 512));
  ctx.fillStyle = sub;
  ctx.fillRect(pb.x, pb.y, pb.w, pb.h);
  if (o.zemin) {
    ctx.save();
    if (o.substrate === 'kraft') { ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = 0.96; }
    ctx.fillStyle = o.zemin;
    ctx.fillRect(pb.x, pb.y, pb.w, pb.h);
    ctx.restore();
  }
  const art = o.foil ? tint(o.art, o.foil) : o.art;
  const mark = o.mark ? (o.foil ? tint(o.mark, o.foil) : o.mark) : null;
  ctx.save();
  if (o.substrate === 'kraft' && !o.zemin && !o.foil) { ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = 0.94; }
  drawPlacement(ctx, m2d, art, mark, o);
  ctx.restore();
  // iç yüzeye bakan paneller: sadece çıplak karton
  ctx.fillStyle = sub;
  for (const p of m2d.panels) if (p.inner) { ctx.beginPath(); polyPath(ctx, p.poly); ctx.fill(); }
  // taşma payı dışını temizle
  const mask = cv(W, H), mc = mask.getContext('2d');
  toMM(mc);
  mc.fillStyle = '#000'; mc.strokeStyle = '#000'; mc.lineWidth = BLEED * 2; mc.lineJoin = 'round';
  for (const p of m2d.panels) { mc.beginPath(); polyPath(mc, p.poly); mc.fill(); mc.stroke(); }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'destination-in';
  ctx.drawImage(mask, 0, 0);
  ctx.globalCompositeOperation = 'source-over';

  // yaldız: metalik/pürüzlülük haritası (G = pürüzlülük, B = metal)
  let mr = null;
  if (o.foil) {
    const f = 0.5;
    mr = cv(Math.round(W * f), Math.round(H * f));
    const m = mr.getContext('2d');
    m.fillStyle = 'rgb(0,196,0)';
    m.fillRect(0, 0, mr.width, mr.height);
    m.setTransform(sx * f, 0, 0, sy * f, -pb.x * sx * f, -pb.y * sy * f);
    const sil = tint(o.art, 'rgb(0,52,255)');
    const silM = o.mark ? tint(o.mark, 'rgb(0,52,255)') : null;
    drawPlacement(m, m2d, sil, silM, o);
  }
  return { canvas: c, mr, pb, ppm };
}
