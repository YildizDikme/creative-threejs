// Baskı Stüdyo — canlı ambalaj önizleme
import * as THREE from 'three';
import { PRODUCTS, PRODUCT_BY_ID, dieline2D } from './products.js';
import { FoldModel, CupModel, S } from './models.js';
import { composePrint, printBounds } from './print.js';
import { drawDieline, dielineSVG, traceBleed } from './dieline.js';
import { Stage, SCENES } from './stage.js';
import { SAMPLE_DESIGNS, getDesign } from './designs.js';
import { substrateTexture, bumpTexture, fluteTexture, cordTexture } from './textures.js';
import { FIYAT_AYARLARI as FIY } from './config.js';
import * as sfx from './audio.js';
import { clamp, lerp, easeInOutCubic, easeOutCubic, luminance } from './util.js';

const $ = (s) => document.querySelector(s);

// ---------------------------------------------------------------- sabitler
const MATERIALS = [
  { id: 'kraft', name: 'Kraft', sw: 'radial-gradient(circle at 34% 30%, #d6ad80, #a57a4d 70%)' },
  { id: 'mat', name: 'Beyaz mat', sw: 'radial-gradient(circle at 34% 30%, #ffffff, #e7e5e0 75%)' },
  { id: 'lak', name: 'Parlak lak', sw: 'radial-gradient(circle at 32% 26%, #ffffff 0 14%, #f0eee9 30%, #c9c5bd 85%)' },
  { id: 'yaldiz', name: 'Metalik yaldız', sw: 'linear-gradient(135deg, #f9e7ae 0%, #c99a42 40%, #fff0bd 58%, #a6762d 100%)' },
  { id: 'soft', name: 'Soft-touch', sw: 'radial-gradient(circle at 34% 30%, #e9e6e1, #c9c5be 80%)' },
];
const FOILS = [
  { id: 'altin', name: 'Altın', c: '#E3B864' },
  { id: 'gumus', name: 'Gümüş', c: '#D8DCE2' },
  { id: 'bakir', name: 'Bakır', c: '#D58B5F' },
  { id: 'rose', name: 'Roze', c: '#EAB5A6' },
];
const ZEMINS = [null, '#1F3D36', '#151515', '#EDE5D3', '#B4532A', '#1F3A60', '#E8B9B1', '#F1C232', '#FFFFFF'];
const TA = 0.15, TB = 0.85; // zaman çizelgesi: çevirme | katlama | sunum
const FOLD_DUR = 5.4;

// ---------------------------------------------------------------- durum
const state = {
  product: 'mailer',
  params: Object.fromEntries(PRODUCTS.map((p) => [p.id, Object.fromEntries(p.params.map((q) => [q.key, q.def]))])),
  material: 'mat',
  foil: FOILS[0].c,
  placement: 'tum',
  scale: 60, ox: 0, oy: 0,
  zemin: '#1F3D36',
  design: 'kavrum',
  upload: null,
  scene: 'studyo',
  qty: 500, customQty: 2500, custom: false,
  autoRotate: false,
};

const stage = new Stage($('#viewport'));
const anisotropy = stage.renderer.capabilities.getMaxAnisotropy();
let cur = null;
const anim = { T: 0, target: 0, open: 0, openTarget: 0 };
const camTween = { active: false };
let printTimer = 0;
let silent = false;
let soundRun = false; // yalnızca kullanıcının başlattığı katlama/açma turu ses çıkarır

// ---------------------------------------------------------------- malzemeler
function substrateKind() { return state.material === 'kraft' ? 'kraft' : 'white'; }

function createMaterials() {
  const mats = {
    print: new THREE.MeshPhysicalMaterial({ color: 0xffffff }),
    inside: new THREE.MeshStandardMaterial({ roughness: 0.92 }),
    edge: new THREE.MeshStandardMaterial({ roughness: 0.95, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }),
    cord: new THREE.MeshStandardMaterial({ map: cordTexture(), roughness: 0.85 }),
    cupInside: new THREE.MeshStandardMaterial({ side: THREE.BackSide, roughness: 0.5 }),
    cupInside2: new THREE.MeshStandardMaterial({ roughness: 0.6 }),
    rim: new THREE.MeshPhysicalMaterial({ roughness: 0.5 }),
    lid: new THREE.MeshPhysicalMaterial({ roughness: 0.32, clearcoat: 0.4, clearcoatRoughness: 0.2, side: THREE.DoubleSide }),
    lidDark: new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.6 }),
  };
  mats.panel = [mats.print, mats.inside, mats.edge];
  return mats;
}

function configureMaterials(c) {
  const { mats, spec } = c;
  const sub = substrateKind();
  const p = mats.print;
  p.roughness = 0.72; p.metalness = 0; p.clearcoat = 0; p.clearcoatRoughness = 0; p.sheen = 0;
  p.bumpMap = null; p.roughnessMap = null; p.metalnessMap = null;
  if (state.material === 'kraft') {
    p.roughness = 0.9;
    const bt = c.bump || (c.bump = bumpTexture().clone());
    bt.repeat.set(c.pb.w / 140, c.pb.h / 140); bt.needsUpdate = true;
    p.bumpMap = bt; p.bumpScale = 1.6;
  } else if (state.material === 'lak') {
    p.roughness = 0.4; p.clearcoat = 1; p.clearcoatRoughness = 0.045;
  } else if (state.material === 'yaldiz') {
    p.roughness = 1; p.metalness = 1;
    if (c.mrTex) { p.roughnessMap = c.mrTex; p.metalnessMap = c.mrTex; }
  } else if (state.material === 'soft') {
    p.roughness = 0.95; p.sheen = 0.7; p.sheenRoughness = 0.7; p.sheenColor = new THREE.Color(0xffffff).multiplyScalar(0.18);
  }
  p.needsUpdate = true;
  const board = spec.board;
  const insideKind = board === 'oluklu' ? 'kraft' : board === 'karton' ? (sub === 'kraft' ? 'kraft' : 'grey') : sub;
  mats.inside.map = substrateTexture(insideKind);
  mats.inside.needsUpdate = true;
  if (board === 'oluklu') { mats.edge.map = fluteTexture(sub); mats.edge.color.set(0xffffff); }
  else if (board === 'karton') { mats.edge.map = null; mats.edge.color.set(sub === 'kraft' ? 0xa98057 : 0xe2ddd3); }
  else { mats.edge.map = null; mats.edge.color.set(sub === 'kraft' ? 0xb08559 : 0xf0eee9); }
  mats.edge.needsUpdate = true;
  const cupIn = sub === 'kraft' ? 'kraft' : 'white';
  mats.cupInside.map = substrateTexture(cupIn); mats.cupInside.needsUpdate = true;
  mats.cupInside2.map = substrateTexture(cupIn); mats.cupInside2.needsUpdate = true;
  mats.rim.color.set(state.zemin || (sub === 'kraft' ? '#b98d5f' : '#f6f5f1'));
  mats.rim.roughness = state.material === 'lak' ? 0.35 : 0.7;
  const darkLid = state.zemin && luminance(state.zemin) < 0.3;
  mats.lid.color.set(darkLid ? 0x1c1c1c : 0xf3f3f0);
  mats.lidDark.color.set(darkLid ? 0x050505 : 0x2a2a2a);
}

// ---------------------------------------------------------------- tasarım
function inkFor(d) {
  if (!state.zemin) return d.darkInk;
  return luminance(state.zemin) < 0.32 ? d.lightInk : d.darkInk;
}
function currentArt() {
  if (state.design === 'upload' && state.upload) return { logo: state.upload, mark: null };
  const d = SAMPLE_DESIGNS.find((x) => x.id === state.design) || SAMPLE_DESIGNS[0];
  return getDesign(d.id, inkFor(d));
}

// ---------------------------------------------------------------- ürün kurulumu
function computeSlotsCup(spec, m2d) {
  const { Ri, Ro, foot, phi, apex } = spec;
  const rc = Ri + foot + (Ro - Ri - foot) * 0.5;
  const hA = (Ro - Ri - foot) * 0.84;
  const mk = (a, w) => ({ cx: apex[0] + rc * Math.sin(a), cy: apex[1] - rc * Math.cos(a), rot: a, w, h: hA });
  m2d.slotsOn = [mk(0, phi * rc * 0.44)];
  m2d.slotsAll = [-1, 0, 1].map((k) => mk((k * phi) / 3, (phi * rc) / 3 * 0.9));
  m2d.arc = { apex, Ri, Ro, a0: spec.a0, a1: spec.a1, foot };
  m2d.heroRot = 0;
}

const _box = new THREE.Box3();
const _v = new THREE.Vector3();
const I = new THREE.Quaternion();

function measure(c, T, open = 0) {
  applyPoseTo(c, T, open, true);
  stage.world.position.set(0, 0, 0);
  stage.world.updateMatrixWorld(true);
  c.model.bounds(_box);
  const size = _box.getSize(new THREE.Vector3());
  return { box: _box.clone(), size, radius: size.length() / 2 };
}

function buildProduct(opts = {}) {
  const prod = PRODUCT_BY_ID[state.product];
  const spec = prod.build(state.params[prod.id]);
  const m2d = dieline2D(spec);
  const pb = printBounds(m2d);
  const mats = cur && cur.prod.id === prod.id && cur.mats ? cur.mats : createMaterials();
  const model = spec.kind === 'cup' ? new CupModel(spec, pb, mats) : new FoldModel(spec, pb, mats);
  const c = { prod, spec, m2d, pb, mats, model };
  // yönelimler
  const { front, up } = model.finalBasis();
  front.normalize(); up.normalize();
  const x = new THREE.Vector3().crossVectors(up, front).normalize();
  c.Qfinal = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().set(
    x.x, x.y, x.z, 0, up.x, up.y, up.z, 0, front.x, front.y, front.z, 0, 0, 0, 0, 1));
  const sb = model.sheetBounds;
  c.Qflip = new THREE.Quaternion().setFromAxisAngle(sb.w >= sb.h ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 0, 1), Math.PI);
  if (spec.kind === 'cup') computeSlotsCup(spec, m2d);
  else {
    const slots = model.faceSlots(c.Qfinal);
    m2d.slotsAll = Object.values(slots);
    m2d.slotsOn = [slots[spec.hero]].filter(Boolean);
    m2d.heroRot = slots[spec.hero] ? slots[spec.hero].rot : 0;
  }
  c.bleedLoops = traceBleed(m2d);

  // sahneye ekle
  if (cur) { stage.orient.remove(cur.model.group); cur.model.dispose(); if (cur.tex) cur.tex.dispose(); if (cur.mrTex) cur.mrTex.dispose(); }
  stage.orient.add(model.group);
  cur = c;

  // ölçümler (kamera ve ışık için)
  const flat = measure(c, 0);
  const fold = measure(c, 1);
  c.flatR = Math.max(flat.size.x, flat.size.z) * 0.55;
  c.foldR = fold.radius;
  c.foldH = fold.size.y;
  if (spec.handles) { const a = Math.max(...spec.handles.map((h) => h.arch)) * S; c.foldH += a; c.foldR = Math.hypot(fold.size.x, fold.size.y + a, fold.size.z) / 2; }
  c.anchorClosed = { cx: (fold.box.min.x + fold.box.max.x) / 2, cz: (fold.box.min.z + fold.box.max.z) / 2, minY: fold.box.min.y };
  stage.fitLights(Math.max(c.flatR, c.foldR), c.foldH);

  rebuildPrint(opts.fast);
  silent = true;
  applyPose(anim.T, easeInOutCubic(anim.open));
  silent = false;
  updateLabels();
  updateQuote();
}

function rebuildPrint(fast = false) {
  const c = cur;
  const art = currentArt();
  const foil = state.material === 'yaldiz' ? state.foil : null;
  const pr = composePrint(c.m2d, {
    art: art.logo, mark: art.mark, substrate: substrateKind(), zemin: state.zemin,
    placement: state.placement, scale: state.scale, ox: state.ox, oy: state.oy, foil,
    res: fast ? 1536 : 4096,
  });
  c.print = pr;
  if (c.tex) c.tex.dispose();
  if (c.mrTex) { c.mrTex.dispose(); c.mrTex = null; }
  const tex = new THREE.CanvasTexture(pr.canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  c.tex = tex;
  if (pr.mr) { c.mrTex = new THREE.CanvasTexture(pr.mr); c.mrTex.anisotropy = anisotropy; }
  c.mats.print.map = tex;
  configureMaterials(c);
  drawDL();
  updateThumb();
  if (fast) { clearTimeout(printTimer); printTimer = setTimeout(() => rebuildPrint(false), 260); }
}

// ---------------------------------------------------------------- poz
function phases(T) {
  return { a: clamp(T / TA), b: clamp((T - TA) / (TB - TA)), c: clamp((T - TB) / (1 - TB)) };
}
function applyPoseTo(c, T, open, measuring = false) {
  const { a, b, c: cc } = phases(T);
  const q = new THREE.Quaternion();
  if (T <= TA) q.slerpQuaternions(I, c.Qflip, easeInOutCubic(a));
  else if (T < TB) q.copy(c.Qflip);
  else q.slerpQuaternions(c.Qflip, c.Qfinal, easeInOutCubic(cc));
  stage.orient.quaternion.copy(q);
  return c.model.setPose(b, open, cc);
}

let lastPh = phases(0);
function applyPose(T, open) {
  const c = cur;
  const events = applyPoseTo(c, T, open);
  const ph = phases(T);
  // gölge kadrajı: düz / katlı halde sıkı, animasyon sırasında ikisini de kapsar
  stage.setShadowExtent(T >= 1 ? c.foldR * (open > 0.001 ? 1.3 : 1) : T <= 0 ? c.flatR : Math.max(c.flatR, c.foldR));
  let cx, cz, minY;
  if (T >= 1 && c.anchorClosed) ({ cx, cz, minY } = c.anchorClosed);
  else {
    stage.world.position.set(0, 0, 0);
    stage.world.updateMatrixWorld(true);
    c.model.bounds(_box);
    cx = (_box.min.x + _box.max.x) / 2; cz = (_box.min.z + _box.max.z) / 2; minY = _box.min.y;
  }
  const lift = Math.sin(Math.PI * ph.a) * c.flatR * 0.16 + Math.sin(Math.PI * ph.c) * c.foldR * 0.12;
  stage.world.position.set(-cx, -minY + lift, -cz);
  // sesler
  if (!sfx.enabled || silent || !soundRun) { lastPh = ph; return; }
  const fwd = anim.target > anim.T || (anim.target === anim.T && anim.target === 1);
  if (fwd) {
    if (lastPh.a === 0 && ph.a > 0) sfx.whoosh(0.7);
    if (lastPh.a < 1 && ph.a >= 1) sfx.land();
    for (const p of events) {
      if (p.id === 'lid') sfx.pop();
      else sfx.crease(p.face || p.id === 'seam' ? 1.1 : 0.7, !!p.face || p.id === 'seam');
    }
    if (lastPh.c < 1 && ph.c >= 1) { sfx.land(); setTimeout(sfx.chime, 60); }
  } else if (lastPh.a > 0 && ph.a === 0) sfx.land();
  lastPh = ph;
}

// ---------------------------------------------------------------- kamera
function fitDistance(radius) {
  const vf = (stage.camera.fov * Math.PI) / 180;
  const hf = 2 * Math.atan(Math.tan(vf / 2) * stage.camera.aspect);
  const f = Math.min(vf, hf);
  return radius / Math.sin(f / 2);
}
function shot(kind) {
  if (kind === 'flat') return { r: fitDistance(cur.flatR) * 0.95, el: 56, az: 0, ty: 0 };
  return { r: fitDistance(cur.foldR) * 1.3, el: 19, az: 30, ty: cur.foldH * 0.45 };
}
function camSph() {
  const t = stage.controls.target;
  const d = stage.camera.position.clone().sub(t);
  const r = d.length();
  return { r, el: (Math.asin(clamp(d.y / r, -1, 1)) * 180) / Math.PI, az: (Math.atan2(d.x, d.z) * 180) / Math.PI, ty: t.y };
}
function setCam(s) {
  const el = (s.el * Math.PI) / 180, az = (s.az * Math.PI) / 180;
  stage.controls.target.set(0, s.ty, 0);
  stage.camera.position.set(Math.cos(el) * Math.sin(az) * s.r, s.ty + Math.sin(el) * s.r, Math.cos(el) * Math.cos(az) * s.r);
}
function tweenCam(to, dur) {
  const from = camSph();
  let daz = to.az - from.az;
  while (daz > 180) daz -= 360;
  while (daz < -180) daz += 360;
  Object.assign(camTween, { active: true, from, to: { ...to, az: from.az + daz }, t: 0, dur });
}
stage.controls.addEventListener('start', () => { camTween.active = false; });

// ---------------------------------------------------------------- katlama kontrolü
function fold(to, user = false) {
  if (user) sfx.unlock();
  if (anim.T === to && anim.target === to) return;
  soundRun = user;
  anim.target = to;
  if (to === 0) anim.openTarget = 0;
  const remaining = Math.abs(to - anim.T);
  tweenCam(shot(to === 1 ? 'product' : 'flat'), FOLD_DUR * remaining * (to === 1 ? 0.98 : 0.8));
  updateButtons();
}

// ---------------------------------------------------------------- arayüz
function el(tag, cls, html) { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; }

function buildProductTiles() {
  const box = $('#products');
  box.innerHTML = '';
  for (const p of PRODUCTS) {
    const b = el('button', 'prod', `${p.icon}<span>${p.tile}</span>`);
    b.dataset.id = p.id;
    b.onclick = () => selectProduct(p.id);
    box.appendChild(b);
  }
}

function selectProduct(id) {
  if (state.product === id) return;
  state.product = id;
  anim.open = anim.openTarget = 0;
  if (anim.target !== anim.T) anim.T = anim.target;
  buildProduct();
  buildDims();
  syncUI();
  tweenCam(shot(anim.T >= 1 ? 'product' : 'flat'), 0.9);
  writeHashSoon();
}

function buildDims() {
  const prod = PRODUCT_BY_ID[state.product];
  const box = $('#dims');
  box.innerHTML = '';
  const pr = $('#presets');
  pr.innerHTML = '';
  if (prod.presets) {
    for (const [k, v] of Object.entries(prod.presets)) {
      const b = el('button', '', k);
      b.dataset.k = k;
      b.onclick = () => { Object.assign(state.params[prod.id], v); buildDims(); onDims(false); };
      pr.appendChild(b);
    }
  }
  for (const q of prod.params) {
    const row = el('div', 'dim-row');
    const lab = el('label', '', q.label);
    const rng = el('input'); rng.type = 'range'; rng.min = q.min; rng.max = q.max; rng.step = q.step; rng.value = state.params[prod.id][q.key];
    const numWrap = el('div', 'num');
    const num = el('input'); num.type = 'number'; num.min = q.min; num.max = q.max; num.step = q.step; num.value = rng.value;
    numWrap.append(num, el('span', '', 'mm'));
    const paint = () => rng.style.setProperty('--p', `${((rng.value - q.min) / (q.max - q.min)) * 100}%`);
    paint();
    rng.addEventListener('input', () => { num.value = rng.value; paint(); state.params[prod.id][q.key] = +rng.value; onDims(true); });
    rng.addEventListener('change', () => onDims(false));
    num.addEventListener('change', () => {
      const v = clamp(Math.round(+num.value / q.step) * q.step, q.min, q.max);
      num.value = v; rng.value = v; paint(); state.params[prod.id][q.key] = v; onDims(false);
    });
    row.append(lab, rng, numWrap);
    box.appendChild(row);
  }
  syncPresets();
}

function syncPresets() {
  const prod = PRODUCT_BY_ID[state.product];
  if (!prod.presets) return;
  const p = state.params[prod.id];
  for (const b of $('#presets').children) {
    const v = prod.presets[b.dataset.k];
    b.classList.toggle('active', Object.keys(v).every((k) => v[k] === p[k]));
  }
}

let dimsRaf = 0, dimsFast = true;
function onDims(fast) {
  dimsFast = dimsFast && fast;
  if (!fast) dimsFast = false;
  if (dimsRaf) return;
  dimsRaf = requestAnimationFrame(() => {
    dimsRaf = 0;
    const before = cur ? (anim.T >= 1 ? cur.foldR : cur.flatR) : 1;
    buildProduct({ fast: dimsFast });
    dimsFast = true;
    const after = anim.T >= 1 ? cur.foldR : cur.flatR;
    if (!camTween.active) {
      const s = camSph();
      s.r *= after / before;
      s.ty = anim.T >= 1 ? cur.foldH * 0.45 : 0;
      setCam(s);
    }
    syncPresets();
    writeHashSoon();
  });
}

function buildMaterials() {
  const box = $('#materials');
  for (const m of MATERIALS) {
    const b = el('button', 'mat', `<i style="background:${m.sw}"></i><span>${m.name}</span>`);
    b.dataset.id = m.id;
    b.onclick = () => { state.material = m.id; rebuildPrint(); syncUI(); updateQuote(); writeHashSoon(); };
    box.appendChild(b);
  }
  const fb = $('#foils');
  fb.appendChild(el('span', 'lbl', 'Yaldız rengi'));
  for (const f of FOILS) {
    const b = el('button', 'foil');
    b.style.background = `radial-gradient(circle at 32% 28%, #fff8, transparent 45%), ${f.c}`;
    b.title = f.name; b.dataset.c = f.c;
    b.onclick = () => { state.foil = f.c; rebuildPrint(); syncUI(); writeHashSoon(); };
    fb.appendChild(b);
  }
}

function buildZemin() {
  const box = $('#zemin');
  for (const z of ZEMINS) {
    const b = el('button', 'sw' + (z ? '' : ' none'));
    if (z) b.style.background = z;
    b.title = z ? z : 'Zemin yok (malzeme rengi)';
    b.dataset.z = z || '';
    b.onclick = () => { state.zemin = z; rebuildPrint(); syncUI(); writeHashSoon(); };
    box.appendChild(b);
  }
  const pick = el('label', 'sw pick');
  pick.title = 'Özel renk';
  const inp = el('input'); inp.type = 'color'; inp.value = '#2b6cb0';
  inp.addEventListener('input', () => { state.zemin = inp.value.toUpperCase(); rebuildPrint(true); syncUI(); });
  inp.addEventListener('change', () => { rebuildPrint(); writeHashSoon(); });
  pick.appendChild(inp);
  box.appendChild(pick);
}

function buildScenes() {
  const box = $('#scenes');
  for (const s of SCENES) {
    const b = el('button', 'scn');
    b.style.background = `radial-gradient(circle at 50% 35%, ${s.hi}, ${s.base})`;
    b.title = s.name; b.dataset.id = s.id;
    b.onclick = () => { state.scene = s.id; stage.setScene(s); syncUI(); writeHashSoon(); };
    box.appendChild(b);
  }
}

function buildSamples() {
  const box = $('#samples');
  box.appendChild(el('span', 'lbl', 'Örnek:'));
  for (const d of SAMPLE_DESIGNS) {
    const b = el('button', 'sample');
    b.dataset.id = d.id; b.title = d.name;
    const ink = luminance(d.zemin) < 0.32 ? d.lightInk : d.darkInk;
    b.style.backgroundColor = d.zemin;
    b.style.backgroundImage = `url(${getDesign(d.id, ink).logo.toDataURL()})`;
    b.onclick = () => { state.design = d.id; state.zemin = d.zemin; rebuildPrint(); syncUI(); writeHashSoon(); };
    box.appendChild(b);
  }
}

function updateThumb() {
  const t = $('#drop-thumb');
  const art = currentArt().logo;
  const c = document.createElement('canvas'); c.width = c.height = 120;
  const g = c.getContext('2d');
  const f = Math.min(96 / art.width, 96 / art.height);
  g.drawImage(art, 60 - (art.width * f) / 2, 60 - (art.height * f) / 2, art.width * f, art.height * f);
  t.style.backgroundImage = `url(${c.toDataURL()})`;
  t.style.backgroundColor = state.zemin || (state.material === 'kraft' ? '#c19a6b' : '#f4f3ef');
}

function syncUI() {
  for (const b of $('#products').children) b.classList.toggle('active', b.dataset.id === state.product);
  for (const b of $('#materials').children) b.classList.toggle('active', b.dataset.id === state.material);
  $('#foils').classList.toggle('show', state.material === 'yaldiz');
  for (const b of $('#foils').querySelectorAll('.foil')) b.classList.toggle('active', b.dataset.c === state.foil);
  for (const b of $('#placement').children) b.classList.toggle('active', b.dataset.v === state.placement);
  for (const b of $('#zemin').querySelectorAll('.sw')) {
    if (b.classList.contains('pick')) b.classList.toggle('active', !!state.zemin && !ZEMINS.includes(state.zemin));
    else b.classList.toggle('active', (b.dataset.z || null) === state.zemin);
  }
  for (const b of $('#scenes').children) b.classList.toggle('active', b.dataset.id === state.scene);
  for (const b of $('#samples').querySelectorAll('.sample')) b.classList.toggle('active', state.design === b.dataset.id);
  for (const [id, key, suf] of [['scale', 'scale', '%'], ['ox', 'ox', ''], ['oy', 'oy', '']]) {
    const r = $('#sl-' + id);
    r.value = state[key];
    $('#o-' + id).textContent = state[key] + suf;
    r.style.setProperty('--p', `${((r.value - r.min) / (r.max - r.min)) * 100}%`);
  }
  updateButtons();
  updateLabels();
}

function updateButtons() {
  const folded = anim.target === 1;
  $('#tb-fold-l').textContent = folded ? 'Düzleştir' : 'Katla';
  const prod = PRODUCT_BY_ID[state.product];
  $('#tb-lid-l').textContent = anim.openTarget ? prod.open[1] : prod.open[0];
  $('#tb-lid').disabled = !(anim.T >= 1 && anim.target === 1);
  $('#tb-rot').classList.toggle('on', state.autoRotate);
  $('#tb-snd').classList.toggle('muted', !sfx.enabled);
  $('#tb-snd').disabled = sfx.blocked;
  $('#tb-snd').title = sfx.blocked ? 'Ses bu bağlantıda kapalı (?sessiz)' : sfx.enabled ? 'Sesi kapat' : 'Sesi aç';
}

function dimsText() {
  const prod = PRODUCT_BY_ID[state.product];
  const p = state.params[prod.id];
  if (prod.id === 'cup') {
    const pre = Object.entries(prod.presets).find(([, v]) => v.top === p.top && v.bottom === p.bottom && v.h === p.h);
    return `${pre ? pre[0] + ' · ' : ''}Ø${p.top} / Ø${p.bottom} × ${p.h} mm`;
  }
  return prod.params.map((q) => p[q.key]).join(' × ') + ' mm';
}

function updateLabels() {
  if (!cur) return;
  const prod = PRODUCT_BY_ID[state.product];
  $('#vp-name').textContent = prod.name;
  $('#vp-dims').textContent = dimsText();
  const mat = MATERIALS.find((m) => m.id === state.material).name;
  const des = state.design === 'upload' ? 'Yüklenen tasarım' : SAMPLE_DESIGNS.find((d) => d.id === state.design).name;
  $('#crumb-text').textContent = `${prod.name} · ${des} · ${mat}`;
  const b = cur.m2d.bounds;
  $('#dl-sub').textContent = `açılım ${Math.round(b.w)} × ${Math.round(b.h)} mm · ${cur.spec.info}`;
}

// ---------------------------------------------------------------- dieline paneli
function drawDL() {
  if (!cur || !cur.print) return;
  if ($('#dieline').classList.contains('collapsed') || document.body.classList.contains('clean')) return;
  drawDieline($('#dl-canvas'), cur.m2d, cur.print, cur.bleedLoops);
}
new ResizeObserver(() => drawDL()).observe($('#dl-body'));
{
  const dl = $('#dieline');
  let drag = null;
  $('#dl-grip').addEventListener('pointerdown', (e) => {
    if (dl.classList.contains('collapsed')) return;
    drag = { y: e.clientY, h: dl.getBoundingClientRect().height };
    e.target.setPointerCapture(e.pointerId);
    dl.style.transition = 'none';
  });
  $('#dl-grip').addEventListener('pointermove', (e) => {
    if (!drag) return;
    const h = clamp(drag.h + (drag.y - e.clientY), 160, window.innerHeight * 0.75);
    document.documentElement.style.setProperty('--dl-h', h + 'px');
  });
  $('#dl-grip').addEventListener('pointerup', () => { drag = null; dl.style.transition = ''; drawDL(); });
  $('#dl-expand').onclick = () => {
    const big = window.innerHeight * 0.58;
    const curH = dl.getBoundingClientRect().height;
    dl.classList.remove('collapsed');
    document.documentElement.style.setProperty('--dl-h', (curH > big - 20 ? 320 : big) + 'px');
    $('#dl-expand').textContent = curH > big - 20 ? 'Büyüt' : 'Küçült';
    setTimeout(drawDL, 320);
  };
}
$('#dl-toggle').onclick = () => {
  $('#dieline').classList.toggle('collapsed');
  setTimeout(drawDL, 320);
};

// ---------------------------------------------------------------- teklif
const money = new Intl.NumberFormat('tr-TR', { style: 'currency', currency: FIY.paraBirimi, maximumFractionDigits: 2, minimumFractionDigits: 2 });
const money0 = new Intl.NumberFormat('tr-TR', { style: 'currency', currency: FIY.paraBirimi, maximumFractionDigits: 0 });
const num0 = new Intl.NumberFormat('tr-TR');
function tier(list, q) { let v = list[0][1]; for (const [min, val] of list) if (q >= min) v = val; return v; }
function addBusinessDays(d, n) { const x = new Date(d); while (n > 0) { x.setDate(x.getDate() + 1); const w = x.getDay(); if (w !== 0 && w !== 6) n--; } return x; }

function buildQuote() {
  const box = $('#q-qty');
  for (const q of [...FIY.hazirAdetler, 'Özel']) {
    const b = el('button', '', typeof q === 'number' ? num0.format(q) : q);
    b.dataset.q = q;
    b.onclick = () => {
      if (q === 'Özel') { state.custom = true; state.qty = state.customQty; }
      else { state.custom = false; state.qty = q; }
      updateQuote(); writeHashSoon();
    };
    box.appendChild(b);
  }
  $('#q-custom-in').addEventListener('input', (e) => {
    const v = Math.max(50, Math.round(+e.target.value || 0));
    state.customQty = v; state.qty = v; updateQuote();
  });
  $('#q-custom-in').addEventListener('change', writeHashSoon);
}

function updateQuote() {
  if (!cur) return;
  for (const b of $('#q-qty').children) {
    const q = b.dataset.q;
    b.classList.toggle('active', state.custom ? q === 'Özel' : +q === state.qty);
  }
  $('#q-custom').classList.toggle('show', state.custom);
  if (state.custom) $('#q-custom-in').value = state.customQty;
  const pc = FIY.urunler[state.product];
  const qty = Math.max(1, state.qty);
  const b = cur.m2d.bounds;
  const area = ((b.w * b.h) / 1e6) * (1 + FIY.fireOrani);
  const mult = FIY.malzemeCarpani[state.material];
  const disc = tier(FIY.adetIndirimi, qty);
  const variable = (area * (pc.m2Fiyat + FIY.baskiM2) * mult + (pc.adetEk || 0)) * disc;
  const setup = pc.kurulum * (state.material === 'yaldiz' ? 1.6 : 1);
  const unit = variable + setup / qty;
  const total = unit * qty;
  $('#q-unit').textContent = money.format(unit);
  $('#q-total').textContent = money0.format(total);
  $('#q-rows').innerHTML = `
    <div><span>Malzeme + baskı / adet</span><b>${money.format(variable)}</b></div>
    <div><span>Kalıp & hazırlık (tek sefer)</span><b>${money0.format(setup)}</b></div>
    <div><span>KDV dahil toplam (%${Math.round(FIY.kdvOrani * 100)})</span><b>${money0.format(total * (1 + FIY.kdvOrani))}</b></div>`;
  const days = pc.temelGun + FIY.malzemeEkGun[state.material] + tier(FIY.adetEkGun, qty);
  const d1 = addBusinessDays(new Date(), days), d2 = addBusinessDays(new Date(), days + 2);
  const fmt = (d) => d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' });
  $('#q-deliv').textContent = `${days}–${days + 2} iş günü · tahmini teslim ${fmt(d1)} – ${fmt(d2)}`;
}

// ---------------------------------------------------------------- yükleme
function trimCanvas(c) {
  const g = c.getContext('2d', { willReadFrequently: true });
  const { data, width: w, height: h } = g.getImageData(0, 0, c.width, c.height);
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (data[(y * w + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  if (x1 < 0 || (x0 === 0 && y0 === 0 && x1 === w - 1 && y1 === h - 1)) return c;
  const o = document.createElement('canvas'); o.width = x1 - x0 + 1; o.height = y1 - y0 + 1;
  o.getContext('2d').drawImage(c, -x0, -y0);
  return o;
}
function loadFile(file) {
  if (!file || !file.type.startsWith('image/')) { toast('Lütfen bir görsel dosyası seçin <small>PNG, JPG, SVG</small>'); return; }
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.onload = () => {
    let w = img.naturalWidth || 1024, h = img.naturalHeight || 1024;
    const f = Math.min(1, 2048 / Math.max(w, h));
    if (file.type === 'image/svg+xml') { const g = 2048 / Math.max(w, h); w *= g; h *= g; } else { w *= f; h *= f; }
    const c = document.createElement('canvas'); c.width = Math.round(w); c.height = Math.round(h);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    wake();
    URL.revokeObjectURL(url);
    state.upload = trimCanvas(c);
    state.design = 'upload';
    rebuildPrint(); syncUI();
    toast(`Tasarım yüklendi <small>${file.name} · yalnızca bu tarayıcıda</small>`);
  };
  img.onerror = () => toast('Görsel okunamadı');
  img.src = url;
}
$('#file').addEventListener('change', (e) => loadFile(e.target.files[0]));
let dragDepth = 0;
window.addEventListener('dragenter', (e) => { e.preventDefault(); dragDepth++; $('#viewport').classList.add('dragging'); $('#drop').classList.add('over'); });
window.addEventListener('dragleave', () => { if (--dragDepth <= 0) { dragDepth = 0; $('#viewport').classList.remove('dragging'); $('#drop').classList.remove('over'); } });
window.addEventListener('dragover', (e) => e.preventDefault());
window.addEventListener('drop', (e) => {
  e.preventDefault(); dragDepth = 0;
  $('#viewport').classList.remove('dragging'); $('#drop').classList.remove('over');
  const f = e.dataTransfer && e.dataTransfer.files[0];
  if (f) loadFile(f);
});

// ---------------------------------------------------------------- paylaşım (URL hash)
function stateToHash() {
  const prod = PRODUCT_BY_ID[state.product];
  const p = state.params[prod.id];
  const h = new URLSearchParams({
    u: state.product, o: prod.params.map((q) => p[q.key]).join('x'), m: state.material, y: state.placement,
    s: state.scale, x: state.ox, v: state.oy, z: state.zemin ? state.zemin.replace('#', '') : '-',
    d: state.design === 'upload' ? 'kavrum' : state.design, sh: state.scene, q: state.qty,
  });
  if (state.material === 'yaldiz') h.set('f', state.foil.replace('#', ''));
  return h.toString();
}
function applyHash(str) {
  const h = new URLSearchParams(str.replace(/^#/, ''));
  if (!h.has('u')) return false;
  const prod = PRODUCT_BY_ID[h.get('u')];
  if (!prod) return false;
  state.product = prod.id;
  const vals = (h.get('o') || '').split('x').map(Number);
  prod.params.forEach((q, i) => { if (Number.isFinite(vals[i]) && vals[i] > 0) state.params[prod.id][q.key] = clamp(vals[i], q.min, q.max); });
  if (MATERIALS.some((m) => m.id === h.get('m'))) state.material = h.get('m');
  if (['on', 'tum', 'desen'].includes(h.get('y'))) state.placement = h.get('y');
  const n = (k, a, b, d) => (h.has(k) && Number.isFinite(+h.get(k)) ? clamp(+h.get(k), a, b) : d);
  state.scale = n('s', 15, 140, state.scale); state.ox = n('x', -100, 100, state.ox); state.oy = n('v', -100, 100, state.oy);
  const z = h.get('z');
  if (z === '-') state.zemin = null; else if (/^[0-9a-f]{6}$/i.test(z || '')) state.zemin = '#' + z.toUpperCase();
  const f = h.get('f'); if (/^[0-9a-f]{6}$/i.test(f || '')) state.foil = '#' + f.toUpperCase();
  if (SAMPLE_DESIGNS.some((d) => d.id === h.get('d')) && state.design !== 'upload') state.design = h.get('d');
  const sc = SCENES.find((s) => s.id === h.get('sh')); if (sc) state.scene = sc.id;
  const q = Math.round(n('q', 1, 1e6, state.qty));
  state.qty = q; state.custom = !FIY.hazirAdetler.includes(q); if (state.custom) state.customQty = q;
  return true;
}
let hashTimer = 0, writingHash = false;
function writeHashSoon() {
  clearTimeout(hashTimer);
  hashTimer = setTimeout(() => { writingHash = true; history.replaceState(null, '', '#' + stateToHash()); setTimeout(() => { writingHash = false; }, 0); }, 250);
}
window.addEventListener('hashchange', () => {
  if (writingHash) return;
  if (applyHash(location.hash)) { stage.setScene(SCENES.find((s) => s.id === state.scene)); buildProduct(); buildDims(); syncUI(); tweenCam(shot(anim.T >= 1 ? 'product' : 'flat'), 0.9); toast('Yapılandırma bağlantıdan yüklendi'); }
});
$('#btn-share').onclick = async () => {
  const url = location.origin + location.pathname + '#' + stateToHash();
  history.replaceState(null, '', '#' + stateToHash());
  let ok = false;
  try { await navigator.clipboard.writeText(url); ok = true; }
  catch {
    // izin yoksa eski yöntem: gizli metin alanı + copy komutu
    const ta = document.createElement('textarea');
    ta.value = url; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;opacity:0;top:0;left:0';
    document.body.appendChild(ta); ta.select();
    try { ok = document.execCommand('copy'); } catch { ok = false; }
    ta.remove();
  }
  window.__lastShare = url;
  if (ok) toast('Bağlantı kopyalandı <small>ürün, ölçü, malzeme ve yerleşim dahil · görsel dahil değil</small>');
  else toast('Bağlantı adres çubuğunda — oradan kopyalayın <small>panoya erişim izni verilmedi</small>');
};

// ---------------------------------------------------------------- dışa aktarım
function download(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
function fileBase() {
  const prod = PRODUCT_BY_ID[state.product];
  const p = state.params[prod.id];
  return `baski-studyo_${prod.id}_${prod.params.map((q) => p[q.key]).join('x')}`;
}
async function exportPNG() {
  toast('Mockup hazırlanıyor <small>3840 × 2160</small>');
  stage.camera.clearViewOffset();
  await new Promise((r) => setTimeout(r, 30));
  const blob = await stage.exportPNG(3840, 2160, $('#png-bg').checked);
  applyViewShift();
  window.__lastPNG = blob;
  download(blob, `${fileBase()}_mockup.png`);
  toast(`Mockup indirildi <small>${(blob.size / 1e6).toFixed(1)} MB · ${$('#png-bg').checked ? 'arka planlı' : 'şeffaf'}</small>`);
}
function exportSVG() {
  const prod = PRODUCT_BY_ID[state.product];
  const svg = dielineSVG(cur.m2d, cur.print, cur.bleedLoops, {
    title: `${prod.name} · ${dimsText()}`,
    subtitle: `${cur.spec.info} · kesim (kırmızı), katlama (mavi kesikli), taşma payı 3 mm (pembe)`,
  });
  const blob = new Blob([svg], { type: 'image/svg+xml' });
  window.__lastSVG = svg;
  download(blob, `${fileBase()}_dieline.svg`);
  toast(`Dieline indirildi <small>SVG · Baskı / Taşma / Kesim / Katlama katmanları</small>`);
}
$('#btn-png').onclick = exportPNG;
$('#btn-svg').onclick = exportSVG;
$('#btn-svg2').onclick = exportSVG;

// ---------------------------------------------------------------- toast
let toastTimer = 0;
function toast(html) {
  const t = $('#toast');
  t.innerHTML = html;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
}

// ---------------------------------------------------------------- olaylar
$('#tb-fold').onclick = () => fold(anim.target === 1 ? 0 : 1, true);
$('#tb-lid').onclick = () => { sfx.unlock(); anim.openTarget = anim.openTarget ? 0 : 1; if (anim.openTarget) sfx.crease(0.9); updateButtons(); };
$('#tb-rot').onclick = () => { state.autoRotate = !state.autoRotate; stage.controls.autoRotate = state.autoRotate; updateButtons(); };
$('#tb-cam').onclick = () => tweenCam(shot(anim.T >= 1 ? 'product' : 'flat'), 0.9);
$('#tb-snd').onclick = () => { sfx.setEnabled(!sfx.enabled); sfx.unlock(); updateButtons(); toast(sfx.enabled ? 'Ses açık' : 'Ses kapalı'); };
for (const b of $('#placement').children) b.onclick = () => { state.placement = b.dataset.v; rebuildPrint(); syncUI(); writeHashSoon(); };
for (const id of ['scale', 'ox', 'oy']) {
  const r = $('#sl-' + id);
  r.addEventListener('input', () => { state[id] = +r.value; syncUI(); rebuildPrint(true); });
  r.addEventListener('change', () => { rebuildPrint(); writeHashSoon(); });
}
window.addEventListener('keydown', (e) => {
  if (e.target?.matches?.('input, textarea, [contenteditable]') || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === 'h' || e.key === 'H') {
    document.body.classList.toggle('clean');
    setTimeout(() => { applyViewShift(); drawDL(); }, 20);
  } else if (e.key === ' ') { e.preventDefault(); fold(anim.target === 1 ? 0 : 1, true); }
});

function applyViewShift() {
  const w = stage.size?.w || 1, h = stage.size?.h || 1;
  const shift = document.body.classList.contains('clean') || w < 900 ? 0 : 150;
  if (shift) stage.camera.setViewOffset(w, h, shift, 0, w, h); else stage.camera.clearViewOffset();
}
stage.onResize = applyViewShift;

// ---------------------------------------------------------------- döngü
let last = performance.now();
const fps = { frames: 0, t: 0, value: 0 };
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  fps.frames++; fps.t += dt;
  if (fps.t >= 1) { fps.value = fps.frames / fps.t; fps.frames = 0; fps.t = 0; }
  let dirty = false;
  if (anim.T !== anim.target) {
    const sp = anim.target === 1 ? 1 / FOLD_DUR : 1 / (FOLD_DUR * 0.8);
    anim.T = anim.target > anim.T ? Math.min(anim.target, anim.T + dt * sp) : Math.max(anim.target, anim.T - dt * sp);
    dirty = true;
    if (anim.T === anim.target) updateButtons();
  }
  if (anim.open !== anim.openTarget) {
    anim.open = anim.openTarget > anim.open ? Math.min(1, anim.open + dt / 0.9) : Math.max(0, anim.open - dt / 0.9);
    dirty = true;
  }
  if (dirty && cur) applyPose(anim.T, easeInOutCubic(anim.open));
  if (soundRun && anim.T === anim.target) soundRun = false; // tur bitti → boşta ses yok
  if (camTween.active) {
    camTween.t += dt / camTween.dur;
    const k = easeInOutCubic(clamp(camTween.t));
    const f = camTween.from, t = camTween.to;
    setCam({ r: lerp(f.r, t.r, k), el: lerp(f.el, t.el, k), az: lerp(f.az, t.az, k), ty: lerp(f.ty, t.ty, k) });
    if (camTween.t >= 1) camTween.active = false;
  }
  // isteğe bağlı çizim: ürün değiştiyse tam, yalnızca kamera değiştiyse hafif çizim
  const camMoved = stage.controls.update() || camTween.active;
  const busy = now < activeUntil;
  if (dirty || busy) stage.render(true);
  else if (camMoved || stage.needsFrame) stage.render(false);
  if (firstFrame) { firstFrame = false; hideLoader(); }
  requestAnimationFrame(loop);
}

// Kullanıcı bir şeye dokunduğunda kısa bir süre tam çizim yap: geciken doku/baskı
// güncellemeleri (ör. 260 ms'lik baskı yeniden çizimi, görsel yükleme) kaçmasın.
let activeUntil = performance.now() + 2500;
let firstFrame = true;
const wake = () => { activeUntil = performance.now() + 1500; };
for (const ev of ['pointerdown', 'pointerup', 'input', 'change', 'click', 'keydown', 'drop', 'wheel']) {
  document.addEventListener(ev, wake, { capture: true, passive: true });
}
window.addEventListener('hashchange', wake);

function hideLoader() {
  const el = document.getElementById('loader');
  if (!el) return;
  el.classList.add('gone');
  setTimeout(() => el.remove(), 700);
}

// ---------------------------------------------------------------- başlat
buildProductTiles();
buildMaterials();
buildZemin();
buildScenes();
buildSamples();
buildQuote();
const fromLink = applyHash(location.hash);
stage.setScene(SCENES.find((s) => s.id === state.scene));
stage.controls.autoRotate = state.autoRotate;
anim.T = anim.target = 0;
buildProduct();
buildDims();
syncUI();
applyViewShift();
setCam(shot('flat'));
requestAnimationFrame(loop);
setTimeout(() => fold(1), 900);
if (fromLink) setTimeout(() => toast('Yapılandırma bağlantıdan yüklendi <small>görseli ayrıca yükleyebilirsiniz</small>'), 400);

// hata ayıklama / doğrulama için
window.__studio = {
  setT(T, open = 0) {
    anim.T = anim.target = T; anim.open = anim.openTarget = open; camTween.active = false; soundRun = false;
    applyPose(T, easeInOutCubic(open)); updateButtons();
    setCam(T >= 1 ? shot('product') : T <= 0 ? shot('flat') : (() => { const a = shot('flat'), b = shot('product'), k = easeInOutCubic(T); return { r: lerp(a.r, b.r, k), el: lerp(a.el, b.el, k), az: lerp(a.az, b.az, k), ty: lerp(a.ty, b.ty, k) }; })());
    stage.controls.update(); stage.render();
  },
  frameCost(n = 30) {
    const t0 = performance.now();
    for (let i = 0; i < n; i++) { applyPose((i / n), 0); stage.render(); }
    stage.renderer.getContext().finish();
    return (performance.now() - t0) / n;
  },
  sfx, get soundRun() { return soundRun; }, state, anim, stage, get cur() { return cur; }, fold, selectProduct, fps, loadFile, exportPNG, exportSVG, stateToHash, S };
