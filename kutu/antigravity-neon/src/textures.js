import * as THREE from 'three';

/* ─────────────────────────────────────────────────────────────
   PROSEDÜREL YÜKSEK ÇÖZÜNÜRLÜKLÜ DOKU ÜRETİCİ
   Harici görsel indirmeden gerçekçi oluklu mukavva, kargo etiketi,
   barkod, koli bandı ve İsviçre stüdyo beton zemini üretir.
   ───────────────────────────────────────────────────────────── */

/* PERFORMANS: telefonda dokular daha küçük çizilir (GPU belleği ~%60 az).
   Çizim kodu mantıksal boyutlarla çalışmaya devam eder; ölçek ctx.scale ile uygulanır. */
let TEX_SCALE = 1;
export function setTextureScale(s) {
  TEX_SCALE = s;
}

function makeCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * TEX_SCALE));
  canvas.height = Math.max(1, Math.round(height * TEX_SCALE));
  const ctx = canvas.getContext('2d');
  if (TEX_SCALE !== 1) ctx.scale(canvas.width / width, canvas.height / height);
  return { canvas, ctx };
}

function finalizeTexture(canvas, { colorSpace = THREE.SRGBColorSpace, repeat = null, maxAnisotropy = 8 } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = colorSpace;
  tex.anisotropy = maxAnisotropy;
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeat[0], repeat[1]);
  }
  tex.needsUpdate = true;
  return tex;
}

/** Deterministic pseudo-random for crisp consistent fiber grain */
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Shared corrugated cardboard bump + roughness map */
export function createKraftBumpMap() {
  const { canvas, ctx } = makeCanvas(512, 512);
  const rand = mulberry32(4109);

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle horizontal corrugated flute ribbing beneath linerboard
  for (let y = 0; y < 512; y += 6) {
    const shade = 123 + Math.sin((y / 6) * Math.PI) * 9;
    ctx.fillStyle = `rgb(${shade}, ${shade}, ${shade})`;
    ctx.fillRect(0, y, 512, 3);
  }

  // Organic kraft paper fibers
  for (let i = 0; i < 4200; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const len = 3 + rand() * 14;
    const angle = (rand() - 0.5) * 0.45;
    const v = rand() > 0.5 ? 148 + rand() * 38 : 95 + rand() * 32;
    ctx.strokeStyle = `rgba(${v},${v},${v},0.22)`;
    ctx.lineWidth = 0.7 + rand() * 0.9;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(angle) * len, y + Math.sin(angle) * len);
    ctx.stroke();
  }

  // Fine speckle
  for (let i = 0; i < 6000; i++) {
    const v = 105 + Math.floor(rand() * 55);
    ctx.fillStyle = `rgba(${v},${v},${v},0.16)`;
    ctx.fillRect(rand() * 512, rand() * 512, 1.5, 1.5);
  }

  return finalizeTexture(canvas, { colorSpace: THREE.NoColorSpace, repeat: [1, 1], maxAnisotropy: 4 });
}

/** Corrugated flute edge texture (cut rim of cardboard walls) */
export function createFluteEdgeTexture(baseHex = '#b38556', dark = false) {
  const { canvas, ctx } = makeCanvas(256, 64);
  ctx.fillStyle = dark ? '#1d1c1a' : baseHex;
  ctx.fillRect(0, 0, 256, 64);

  // Top & bottom kraft liners
  ctx.fillStyle = dark ? '#2d2c29' : 'rgba(255, 240, 218, 0.22)';
  ctx.fillRect(0, 0, 256, 12);
  ctx.fillRect(0, 52, 256, 12);

  // Inner sinusoidal flute cavities
  for (let x = 0; x < 256; x += 14) {
    ctx.fillStyle = dark ? 'rgba(0,0,0,0.68)' : 'rgba(54, 34, 16, 0.48)';
    ctx.beginPath();
    ctx.ellipse(x + 7, 32, 4.8, 13, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  return finalizeTexture(canvas, { repeat: [4, 1], maxAnisotropy: 4 });
}

/** Architectural Swiss concrete gallery floor with debossed owner typography */
export function createStudioFloorTexture(site, maxAnisotropy = 8) {
  const size = 2048;
  const { canvas, ctx } = makeCanvas(size, size);
  const rand = mulberry32(9901);

  // Base cool architectural gallery concrete
  ctx.fillStyle = '#ecece8';
  ctx.fillRect(0, 0, size, size);

  // Very subtle tonal clouds (gallery concrete patina)
  for (let i = 0; i < 28; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 180 + rand() * 420;
    const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
    const tone = rand() > 0.5 ? 'rgba(255,255,255,0.22)' : 'rgba(198,196,188,0.16)';
    grad.addColorStop(0, tone);
    grad.addColorStop(1, 'rgba(236,236,232,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }

  // Fine mineral grain
  for (let i = 0; i < 28000; i++) {
    const v = rand() > 0.5 ? 255 : 155;
    ctx.fillStyle = `rgba(${v},${v},${v - 4},0.065)`;
    ctx.fillRect(rand() * size, rand() * size, 2, 2);
  }

  // Architectural drafting grid (subtle studio floor seams)
  ctx.strokeStyle = 'rgba(17, 17, 16, 0.042)';
  ctx.lineWidth = 2;
  const step = size / 8;
  for (let i = 1; i < 8; i++) {
    const p = i * step;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
  }

  // Registration crosshairs at studio grid intersections
  ctx.strokeStyle = 'rgba(17, 17, 16, 0.14)';
  ctx.lineWidth = 2;
  for (let gx = 2; gx <= 6; gx += 2) {
    for (let gy = 2; gy <= 6; gy += 2) {
      const cx = gx * step;
      const cy = gy * step;
      ctx.beginPath();
      ctx.moveTo(cx - 12, cy);
      ctx.lineTo(cx + 12, cy);
      ctx.moveTo(cx, cy - 12);
      ctx.lineTo(cx, cy + 12);
      ctx.stroke();
    }
  }

  // Giant architectural floor specimen typography (revealed when boxes are moved!)
  const displayName = (site?.ad || 'PORTFOLYO').toLocaleUpperCase('tr-TR');
  const displayRole = (site?.unvan || '').toLocaleUpperCase('tr-TR');
  const year = site?.yil || '2026';

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Fit name nicely inside central studio stage
  let fontSize = 156;
  ctx.font = `800 ${fontSize}px "Archivo", -apple-system, BlinkMacSystemFont, sans-serif`;
  while (ctx.measureText(displayName).width > size * 0.56 && fontSize > 68) {
    fontSize -= 6;
    ctx.font = `800 ${fontSize}px "Archivo", -apple-system, BlinkMacSystemFont, sans-serif`;
  }

  ctx.fillStyle = 'rgba(17, 17, 16, 0.068)';
  ctx.fillText(displayName, size * 0.5, size * 0.485);

  // Subtle monospaced dispatch line below floor title
  ctx.font = '500 26px "IBM Plex Mono", ui-monospace, monospace';
  ctx.fillStyle = 'rgba(17, 17, 16, 0.11)';
  const subLine = `${displayRole ? `${displayRole}  /  ` : ''}ARŞİV ${year}`;
  ctx.fillText(subLine, size * 0.5, size * 0.545);

  // Subtle floor zone stamp tucked cleanly below center specimen
  ctx.textAlign = 'center';
  ctx.font = '500 18px "IBM Plex Mono", ui-monospace, monospace';
  ctx.fillStyle = 'rgba(17, 17, 16, 0.11)';
  ctx.fillText('ZONE A-01  /  DISPATCH FLOOR', size * 0.5, size * 0.69);
  ctx.restore();

  return finalizeTexture(canvas, { maxAnisotropy });
}

/** Paint fibrous cardboard base onto a canvas */
function paintKraftBase(ctx, w, h, baseHex, seed, isDark = false) {
  const rand = mulberry32(seed);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, w, h);

  // Soft tonal paper variation
  const grad = ctx.createLinearGradient(0, 0, w, h);
  if (isDark) {
    grad.addColorStop(0, 'rgba(255,255,255,0.035)');
    grad.addColorStop(0.5, 'rgba(0,0,0,0)');
    grad.addColorStop(1, 'rgba(0,0,0,0.14)');
  } else {
    grad.addColorStop(0, 'rgba(255,244,226,0.11)');
    grad.addColorStop(0.5, 'rgba(0,0,0,0)');
    grad.addColorStop(1, 'rgba(78,48,22,0.09)');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle corrugated lines across board
  ctx.fillStyle = isDark ? 'rgba(255,255,255,0.015)' : 'rgba(62,38,18,0.028)';
  for (let y = 0; y < h; y += 8) {
    ctx.fillRect(0, y, w, 2);
  }

  // Recycled pulp fibers
  const fiberCount = Math.floor((w * h) / 170);
  for (let i = 0; i < fiberCount; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const len = 3 + rand() * 14;
    const a = (rand() - 0.5) * 0.6;
    if (isDark) {
      ctx.strokeStyle = rand() > 0.5 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.16)';
    } else {
      ctx.strokeStyle = rand() > 0.45 ? 'rgba(84,52,25,0.11)' : 'rgba(246,225,194,0.11)';
    }
    ctx.lineWidth = 0.8 + rand() * 0.9;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
    ctx.stroke();
  }

  // Soft fold-crease edge vignette so edges read as real folded board
  const edge = Math.min(w, h) * 0.045;
  ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(72,44,18,0.15)';
  ctx.lineWidth = edge * 0.55;
  ctx.strokeRect(edge * 0.2, edge * 0.2, w - edge * 0.4, h - edge * 0.4);
}

/** Draw crisp vector barcode */
function drawBarcode(ctx, x, y, w, h, color, seed) {
  const rand = mulberry32(seed);
  ctx.fillStyle = color;
  let cx = x;
  while (cx < x + w - 4) {
    const barW = rand() > 0.66 ? 5 : rand() > 0.35 ? 3 : 1.8;
    const gap = rand() > 0.55 ? 4 : 2.2;
    if (cx + barW <= x + w) {
      ctx.fillRect(cx, y, barW, h);
    }
    cx += barW + gap;
  }
}

/** Draw Swiss shipping pictograms (this side up + fragile + keep dry) */
function drawShippingIcons(ctx, x, y, size, color) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = Math.max(2, size * 0.07);
  ctx.lineCap = 'square';
  ctx.lineJoin = 'miter';

  // Icon 1: Two upward arrows over bar (This side up)
  const drawUpArrow = (ax) => {
    ctx.beginPath();
    ctx.moveTo(ax, y + size * 0.72);
    ctx.lineTo(ax, y + size * 0.14);
    ctx.moveTo(ax - size * 0.12, y + size * 0.32);
    ctx.lineTo(ax, y + size * 0.14);
    ctx.lineTo(ax + size * 0.12, y + size * 0.32);
    ctx.stroke();
  };
  drawUpArrow(x + size * 0.25);
  drawUpArrow(x + size * 0.68);
  ctx.fillRect(x + size * 0.08, y + size * 0.84, size * 0.78, size * 0.09);

  // Icon 2: Framed minimal box symbol
  const x2 = x + size * 1.18;
  ctx.strokeRect(x2 + size * 0.08, y + size * 0.14, size * 0.78, size * 0.74);
  ctx.beginPath();
  ctx.moveTo(x2 + size * 0.08, y + size * 0.38);
  ctx.lineTo(x2 + size * 0.86, y + size * 0.38);
  ctx.moveTo(x2 + size * 0.47, y + size * 0.14);
  ctx.lineTo(x2 + size * 0.47, y + size * 0.38);
  ctx.stroke();

  ctx.restore();
}

/** Draw kraft or reinforced packing tape strip along one edge of a flap */
function drawTapeStrip(ctx, x, y, w, h, tapeStyle) {
  ctx.save();
  if (tapeStyle === 'orange') {
    ctx.fillStyle = 'rgba(224, 58, 27, 0.92)';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    for (let i = 0; i < w; i += 18) {
      ctx.fillRect(x + i, y + 6, 8, 2);
    }
  } else if (tapeStyle === 'charcoal') {
    ctx.fillStyle = 'rgba(17, 17, 16, 0.84)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x, y + h * 0.5);
    ctx.lineTo(x + w, y + h * 0.5);
    ctx.stroke();
  } else {
    // Gummed kraft reinforced paper tape
    ctx.fillStyle = 'rgba(174, 134, 92, 0.78)';
    ctx.fillRect(x, y, w, h);
    // Subtle translucent sheen & fiber threads
    ctx.strokeStyle = 'rgba(255, 244, 224, 0.22)';
    ctx.lineWidth = 1.2;
    for (let ty = y + 8; ty < y + h; ty += 10) {
      ctx.beginPath();
      ctx.moveTo(x, ty);
      ctx.lineTo(x + w, ty);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/**
 * Generates all bespoke canvas textures for a single cardboard box.
 */
export function createBoxTextures(boxData, preset, maxAnisotropy = 8) {
  const { baseColor, interiorColor, isDark, tapeStyle, accentStamp, seed } = preset;
  const ink = isDark ? '#f3f1ec' : '#181614';
  const mutedInk = isDark ? 'rgba(243, 241, 236, 0.58)' : 'rgba(24, 22, 20, 0.56)';
  const label = (boxData.etiket || boxData.baslik || '').toLocaleUpperCase('tr-TR');
  const code = boxData.kod || 'PKG-00';
  const weight = boxData.agirlik || '1.0 KG';

  // 1) Plain exterior cardboard (left/right/back walls)
  const plainC = makeCanvas(512, 512);
  paintKraftBase(plainC.ctx, 512, 512, baseColor, seed + 11, isDark);
  // Subtle shipping marks in lower corner
  drawShippingIcons(plainC.ctx, 42, 392, 56, mutedInk);
  plainC.ctx.fillStyle = mutedInk;
  plainC.ctx.font = '500 22px "IBM Plex Mono", monospace';
  plainC.ctx.fillText(code, 376, 444);
  const plainTex = finalizeTexture(plainC.canvas, { maxAnisotropy });

  // 2) Interior recycled raw cardboard
  const innerC = makeCanvas(256, 256);
  paintKraftBase(innerC.ctx, 256, 256, interiorColor, seed + 22, isDark);
  const innerTex = finalizeTexture(innerC.canvas, { maxAnisotropy: 4 });

  // 3) Front hero wall texture (bold Swiss typography + thermal label)
  const frontC = makeCanvas(1024, 512);
  const fCtx = frontC.ctx;
  paintKraftBase(fCtx, 1024, 512, baseColor, seed + 33, isDark);

  // Subtle horizontal editorial divider
  fCtx.strokeStyle = isDark ? 'rgba(255,255,255,0.16)' : 'rgba(24,22,20,0.18)';
  fCtx.lineWidth = 3;
  fCtx.beginPath();
  fCtx.moveTo(56, 118);
  fCtx.lineTo(968, 118);
  fCtx.stroke();

  // Top metadata row
  fCtx.fillStyle = mutedInk;
  fCtx.font = '500 28px "IBM Plex Mono", monospace';
  fCtx.fillText(code, 56, 86);
  fCtx.textAlign = 'right';
  fCtx.fillText(weight, 968, 86);
  fCtx.textAlign = 'left';

  // Big crisp stenciled label on front face
  let frontSize = 112;
  fCtx.font = `800 ${frontSize}px "Archivo", sans-serif`;
  while (fCtx.measureText(label).width > 740 && frontSize > 54) {
    frontSize -= 4;
    fCtx.font = `800 ${frontSize}px "Archivo", sans-serif`;
  }
  fCtx.fillStyle = ink;
  fCtx.fillText(label, 52, 275);

  // Bottom bar: icons + accent stamp + barcode
  drawShippingIcons(fCtx, 56, 378, 74, mutedInk);

  if (accentStamp) {
    fCtx.save();
    fCtx.fillStyle = '#e03a1b';
    fCtx.fillRect(280, 392, 162, 50);
    fCtx.fillStyle = '#fafaf7';
    fCtx.font = '700 22px "IBM Plex Mono", monospace';
    fCtx.textAlign = 'center';
    fCtx.textBaseline = 'middle';
    fCtx.fillText(accentStamp, 361, 418);
    fCtx.restore();
  }

  drawBarcode(fCtx, 690, 386, 276, 60, ink, seed + 40);
  const frontTex = finalizeTexture(frontC.canvas, { maxAnisotropy });

  // 4) Back outer top flap (hinged at -Z, extends +Z toward seam -> seam is at bottom of canvas v=1)
  const backFlapC = makeCanvas(1024, 512);
  const bCtx = backFlapC.ctx;
  paintKraftBase(bCtx, 1024, 512, baseColor, seed + 55, isDark);

  // Crisp Swiss white thermal shipping label pasted slightly angled on the back flap
  bCtx.save();
  bCtx.translate(58, 44);
  const lblW = 450;
  const lblH = 310;
  bCtx.fillStyle = isDark ? '#f5f4ef' : '#fafaf6';
  bCtx.shadowColor = 'rgba(0,0,0,0.14)';
  bCtx.shadowBlur = 10;
  bCtx.shadowOffsetY = 4;
  bCtx.fillRect(0, 0, lblW, lblH);
  bCtx.shadowColor = 'transparent';

  // Label border & Swiss grid
  bCtx.strokeStyle = '#111110';
  bCtx.lineWidth = 4;
  bCtx.strokeRect(14, 14, lblW - 28, lblH - 28);
  bCtx.lineWidth = 2;
  bCtx.beginPath();
  bCtx.moveTo(14, 78);
  bCtx.lineTo(lblW - 14, 78);
  bCtx.moveTo(14, 198);
  bCtx.lineTo(lblW - 14, 198);
  bCtx.stroke();

  // Orange corner priority mark inside thermal label (only for openable info boxes)
  if (!boxData.dolgu) {
    bCtx.fillStyle = '#e03a1b';
    bCtx.fillRect(lblW - 118, 26, 90, 40);
    bCtx.fillStyle = '#fafaf7';
    bCtx.font = '700 22px "IBM Plex Mono", monospace';
    bCtx.fillText('AÇ', lblW - 88, 54);
  } else {
    bCtx.strokeStyle = '#111110';
    bCtx.lineWidth = 2;
    bCtx.strokeRect(lblW - 126, 26, 98, 40);
    bCtx.fillStyle = '#575752';
    bCtx.font = '600 18px "IBM Plex Mono", monospace';
    bCtx.fillText('STOK', lblW - 104, 53);
  }

  bCtx.fillStyle = '#111110';
  bCtx.font = '600 24px "IBM Plex Mono", monospace';
  bCtx.fillText(`${code}  /  ${weight}`, 32, 55);

  // Parcel title inside thermal label
  let lblSize = 54;
  bCtx.font = `800 ${lblSize}px "Archivo", sans-serif`;
  while (bCtx.measureText(label).width > lblW - 64 && lblSize > 30) {
    lblSize -= 2;
    bCtx.font = `800 ${lblSize}px "Archivo", sans-serif`;
  }
  bCtx.fillText(label, 32, 158);

  // Barcode inside label
  drawBarcode(bCtx, 32, 214, lblW - 64, 58, '#111110', seed + 77);
  bCtx.restore();

  // Subtle corner code on right side of back flap
  bCtx.fillStyle = mutedInk;
  bCtx.font = '500 28px "IBM Plex Mono", monospace';
  bCtx.textAlign = 'right';
  bCtx.fillText('ATÖLYE ARŞİVİ', 964, 102);
  bCtx.fillText(weight, 964, 146);
  bCtx.textAlign = 'left';

  // Seam half-tape strip at bottom edge (meets front flap)
  drawTapeStrip(bCtx, 0, 446, 1024, 66, tapeStyle);
  const backFlapTex = finalizeTexture(backFlapC.canvas, { maxAnisotropy });

  // 5) Front outer top flap (hinged at +Z, extends -Z toward seam -> seam is at top edge y=0)
  const frontFlapC = makeCanvas(1024, 512);
  const ffCtx = frontFlapC.ctx;
  paintKraftBase(ffCtx, 1024, 512, baseColor, seed + 88, isDark);

  // Matching seam half-tape strip at top edge
  drawTapeStrip(ffCtx, 0, 0, 1024, 66, tapeStyle);

  // Big crisp legible stencil title right on the front-facing top flap!
  let topTitleSize = 114;
  ffCtx.font = `800 ${topTitleSize}px "Archivo", sans-serif`;
  while (ffCtx.measureText(label).width > 900 && topTitleSize > 52) {
    topTitleSize -= 4;
    ffCtx.font = `800 ${topTitleSize}px "Archivo", sans-serif`;
  }
  ffCtx.fillStyle = ink;
  ffCtx.fillText(label, 54, 268);

  // Crisp Swiss index line + accent dot
  ffCtx.fillStyle = boxData.dolgu ? mutedInk : '#e03a1b';
  ffCtx.beginPath();
  ffCtx.arc(68, 368, 12, 0, Math.PI * 2);
  ffCtx.fill();

  ffCtx.fillStyle = mutedInk;
  ffCtx.font = '500 30px "IBM Plex Mono", monospace';
  ffCtx.fillText(boxData.dolgu ? `${code}   ·   ZIPLAT / FIRLAT` : `${code}   ·   TIKLA VE AÇ`, 98, 378);

  drawShippingIcons(ffCtx, 792, 336, 82, mutedInk);
  const frontFlapTex = finalizeTexture(frontFlapC.canvas, { maxAnisotropy });

  // 6) 3D Inner archival paper card texture (rises physically from inside the box!)
  const cardC = makeCanvas(512, 680);
  const cCtx = cardC.ctx;
  cCtx.fillStyle = '#fafaf7';
  cCtx.fillRect(0, 0, 512, 680);

  // Subtle cotton paper border
  cCtx.strokeStyle = 'rgba(17,17,16,0.14)';
  cCtx.lineWidth = 4;
  cCtx.strokeRect(18, 18, 476, 644);

  // Orange header mark
  cCtx.fillStyle = '#e03a1b';
  cCtx.fillRect(42, 46, 18, 18);
  cCtx.fillStyle = '#575752';
  cCtx.font = '500 22px "IBM Plex Mono", monospace';
  cCtx.fillText(`${code} / ${weight}`, 74, 62);

  // Title on 3D card
  let cardTitleSize = 54;
  cCtx.font = `800 ${cardTitleSize}px "Archivo", sans-serif`;
  const titleText = boxData.baslik || boxData.etiket;
  while (cCtx.measureText(titleText).width > 420 && cardTitleSize > 32) {
    cardTitleSize -= 2;
    cCtx.font = `800 ${cardTitleSize}px "Archivo", sans-serif`;
  }
  cCtx.fillStyle = '#111110';
  cCtx.fillText(titleText, 42, 152);

  // Horizontal rule
  cCtx.strokeStyle = '#111110';
  cCtx.lineWidth = 3;
  cCtx.beginPath();
  cCtx.moveTo(42, 184);
  cCtx.lineTo(470, 184);
  cCtx.stroke();

  // Abstract editorial text lines (clean graphic fidelity on the 3D rising card)
  cCtx.fillStyle = 'rgba(17,17,16,0.16)';
  const lineWidths = [390, 340, 410, 290, 0, 405, 365, 315, 380, 230];
  lineWidths.forEach((lw, idx) => {
    if (lw > 0) {
      cCtx.fillRect(42, 232 + idx * 34, lw, 11);
    }
  });

  const innerCardTex = finalizeTexture(cardC.canvas, { maxAnisotropy: 4 });
  const fluteTex = createFluteEdgeTexture(baseColor, isDark);

  return {
    plainTex,
    innerTex,
    frontTex,
    backFlapTex,
    frontFlapTex,
    innerCardTex,
    fluteTex,
  };
}
