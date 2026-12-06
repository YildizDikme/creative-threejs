// Örnek tasarımlar — tamamen kurgusal markalar, canvas ile çizilir.
const SANS = '"Avenir Next", "Futura", "Helvetica Neue", Helvetica, Arial, sans-serif';
const SERIF = '"Didot", "Bodoni 72", "Playfair Display", Georgia, "Times New Roman", serif';

function cv(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

function arcText(ctx, text, cx, cy, r, center, bottom = false, spacing = 1) {
  ctx.save();
  const chars = [...text];
  const widths = chars.map((c) => ctx.measureText(c).width * spacing);
  const total = widths.reduce((a, b) => a + b, 0);
  let a = center - (bottom ? -1 : 1) * (total / r) / 2;
  for (let i = 0; i < chars.length; i++) {
    const w = widths[i];
    const am = a + (bottom ? -1 : 1) * (w / 2) / r;
    ctx.save();
    ctx.translate(cx + Math.cos(am) * r, cy + Math.sin(am) * r);
    ctx.rotate(am + (bottom ? -Math.PI / 2 : Math.PI / 2));
    ctx.fillText(chars[i], 0, 0);
    ctx.restore();
    a += (bottom ? -1 : 1) * w / r;
  }
  ctx.restore();
}

function bean(ctx, x, y, s, rot, ink) {
  ctx.save();
  ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s, s);
  ctx.fillStyle = ink;
  ctx.beginPath(); ctx.ellipse(0, 0, 34, 50, 0, 0, Math.PI * 2); ctx.fill();
  ctx.globalCompositeOperation = 'destination-out';
  ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-2, -44); ctx.bezierCurveTo(-18, -16, 16, 14, 2, 44); ctx.stroke();
  ctx.restore();
}

// ---------------- KAVRUM kahve atölyesi
function kavrum(ink) {
  const S = 1024, c = cv(S, S), ctx = c.getContext('2d');
  const cx = S / 2, cy = S / 2;
  ctx.strokeStyle = ink; ctx.fillStyle = ink;
  ctx.lineWidth = 16; ctx.beginPath(); ctx.arc(cx, cy, 486, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(cx, cy, 448, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(cx, cy, 318, 0, Math.PI * 2); ctx.stroke();
  ctx.font = `600 58px ${SANS}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  arcText(ctx, 'KAHVE ATÖLYESİ', cx, cy, 384, -Math.PI / 2, false, 1.32);
  arcText(ctx, 'TAZE KAVRULMUŞ', cx, cy, 384, Math.PI / 2, true, 1.32);
  for (const a of [Math.PI, 0]) { ctx.beginPath(); ctx.arc(cx + Math.cos(a) * 384, cy + Math.sin(a) * 384, 11, 0, Math.PI * 2); ctx.fill(); }
  bean(ctx, cx, cy - 128, 1.25, -0.5, ink);
  ctx.font = `800 132px ${SANS}`;
  ctx.letterSpacing = '10px';
  ctx.fillText('KAVRUM', cx + 5, cy + 42);
  ctx.letterSpacing = '0px';
  ctx.fillRect(cx - 150, cy + 128, 300, 4);
  ctx.font = `italic 400 52px ${SERIF}`;
  ctx.fillText('İstanbul · 2026', cx, cy + 190);

  const m = cv(256, 256), mc = m.getContext('2d');
  bean(mc, 128, 128, 2.1, -0.5, ink);
  return { logo: c, mark: m };
}

// ---------------- bahçe organik çay
function sprig(ctx, x, y, s, ink) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.strokeStyle = ink; ctx.fillStyle = ink; ctx.lineCap = 'round';
  ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(0, 120); ctx.bezierCurveTo(4, 60, -6, 0, 10, -110); ctx.stroke();
  const leaf = (lx, ly, rot, l) => {
    ctx.save(); ctx.translate(lx, ly); ctx.rotate(rot);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.bezierCurveTo(l * 0.35, -l * 0.32, l * 0.8, -l * 0.25, l, 0); ctx.bezierCurveTo(l * 0.8, l * 0.25, l * 0.35, l * 0.32, 0, 0); ctx.fill();
    ctx.restore();
  };
  leaf(2, 60, -2.4, 86); leaf(4, 30, -0.7, 92); leaf(3, -10, -2.5, 84); leaf(6, -45, -0.55, 80); leaf(9, -108, -1.55, 70);
  ctx.restore();
}
function bahce(ink) {
  const W = 1400, H = 720, c = cv(W, H), ctx = c.getContext('2d');
  ctx.fillStyle = ink; ctx.textBaseline = 'alphabetic';
  sprig(ctx, 190, 340, 2.05, ink);
  ctx.font = `400 300px ${SERIF}`;
  ctx.textAlign = 'left';
  ctx.fillText('bahçe', 360, 420);
  ctx.font = `600 58px ${SANS}`;
  ctx.letterSpacing = '22px';
  ctx.fillText('ORGANİK ÇAY', 372, 560);
  ctx.letterSpacing = '0px';
  ctx.fillRect(372, 610, 600, 4);
  const m = cv(300, 420), mc = m.getContext('2d');
  sprig(mc, 150, 220, 1.55, ink);
  return { logo: c, mark: m };
}

// ---------------- MAYA ekşi mayalı fırın
function wheat(ctx, x, y, s, ink) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.strokeStyle = ink; ctx.fillStyle = ink; ctx.lineCap = 'round';
  ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(0, 150); ctx.lineTo(0, -120); ctx.stroke();
  for (let i = 0; i < 6; i++) {
    const yy = -100 + i * 34;
    for (const sd of [-1, 1]) {
      ctx.save(); ctx.translate(0, yy); ctx.rotate(sd * 0.55);
      ctx.beginPath(); ctx.ellipse(sd * 0, -22, 13, 27, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }
  ctx.beginPath(); ctx.ellipse(0, -132, 11, 24, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}
function maya(ink) {
  const W = 900, H = 1100, c = cv(W, H), ctx = c.getContext('2d');
  ctx.strokeStyle = ink; ctx.fillStyle = ink;
  const cx = W / 2;
  ctx.lineWidth = 12;
  ctx.beginPath(); ctx.moveTo(cx - 300, 760); ctx.lineTo(cx - 300, 330); ctx.arc(cx, 330, 300, Math.PI, 0); ctx.lineTo(cx + 300, 760); ctx.stroke();
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(cx - 272, 760); ctx.lineTo(cx - 272, 330); ctx.arc(cx, 330, 272, Math.PI, 0); ctx.lineTo(cx + 272, 760); ctx.stroke();
  wheat(ctx, cx, 420, 1.7, ink);
  ctx.textAlign = 'center';
  ctx.font = `800 190px ${SANS}`;
  ctx.letterSpacing = '28px';
  ctx.fillText('MAYA', cx + 14, 935);
  ctx.letterSpacing = '0px';
  ctx.font = `italic 400 64px ${SERIF}`;
  ctx.fillText('ekşi mayalı fırın', cx, 1040);
  const m = cv(220, 420), mc = m.getContext('2d');
  wheat(mc, 110, 230, 1.25, ink);
  return { logo: c, mark: m };
}

export const SAMPLE_DESIGNS = [
  { id: 'kavrum', name: 'Kavrum Kahve', draw: kavrum, zemin: '#1F3D36', darkInk: '#1F3D36', lightInk: '#F2E8D5' },
  { id: 'bahce', name: 'Bahçe Çay', draw: bahce, zemin: '#EDE5D3', darkInk: '#24533F', lightInk: '#F1EAD9' },
  { id: 'maya', name: 'Maya Fırın', draw: maya, zemin: '#B4532A', darkInk: '#6E2E14', lightInk: '#FBEBD8' },
];

const cache = new Map();
export function getDesign(id, ink) {
  const key = id + ink;
  if (!cache.has(key)) {
    const d = SAMPLE_DESIGNS.find((x) => x.id === id);
    cache.set(key, d.draw(ink));
  }
  return cache.get(key);
}
