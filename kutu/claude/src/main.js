import './style.css';
import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { site, kutular } from './content.js';
import { setupLights } from './lights.js';
import {
  configureTextures, makeFloorTexture, makeBlobTexture, makeDustTexture,
} from './textures.js';
import { CardboardBox } from './box.js';
import { Crane } from './crane.js';
import { Card, L } from './card.js';
import { Sfx } from './audio.js';
import { ease, tween, wait, updateTweens, Particles, clamp, damp, lerp } from './fx.js';

/* ───────────────────────── ortam ───────────────────────── */
const coarse = matchMedia('(pointer: coarse)').matches;
const mobile = coarse || Math.min(innerWidth, innerHeight) < 600;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const BG = '#e9e3d8';

const app = document.getElementById('app');
const canvas = document.getElementById('scene');
const $ = (id) => document.getElementById(id);

/* kutu görünümleri */
const P = {
  kraft: { base: '#c49a6c', edge: '#9a7247', accent: '#d8432a' },
  kraftBlue: { base: '#c49a6c', edge: '#9a7247', accent: '#2c55d0' },
  dark: { base: '#b68858', edge: '#8a6239', accent: '#2c55d0' },
  darkRed: { base: '#b68858', edge: '#8a6239', accent: '#d8432a' },
  white: { base: '#e3d8c5', edge: '#b9a78a', accent: '#d8432a' },
  whiteBlue: { base: '#e3d8c5', edge: '#b9a78a', accent: '#2c55d0' },
  black: { base: '#2a2622', edge: '#181512', accent: '#a86f00', ink: '#efe5d3', stamp: '#e8b430' },
  small: { base: '#cda478', edge: '#a07a4e', accent: '#d8432a' },
};
const SPEC_BY_ID = {
  hakkimda: { w: 2.1, h: 1.45, d: 1.65, palette: P.kraft },
  projeler: { w: 2.6, h: 1.8, d: 1.95, palette: P.dark },
  iletisim: { w: 1.9, h: 1.3, d: 1.55, palette: P.white },
  model: { w: 1.05, h: 0.85, d: 0.95, palette: P.small, small: true },
  nedir: { w: 1.75, h: 1.25, d: 1.4, palette: P.black },
  surum: { w: 1.45, h: 1.05, d: 1.2, palette: P.kraftBlue },
  eksen: { w: 1.6, h: 1.15, d: 1.3, palette: P.whiteBlue },
  cizim: { w: 1.85, h: 1.3, d: 1.45, palette: P.darkRed },
  golge: { w: 1.35, h: 1.0, d: 1.15, palette: P.black },
  webgpu: { w: 1.55, h: 1.1, d: 1.25, palette: P.kraft },
  fizik: { w: 1.7, h: 1.2, d: 1.35, palette: P.white },
  dosyasiz: { w: 1.4, h: 1.0, d: 1.15, palette: P.dark },
};
const FALLBACK = [P.kraft, P.dark, P.white, P.black, P.kraftBlue, P.darkRed];
function specFor(i, section, portrait) {
  const s = SPEC_BY_ID[section.id] || { w: 1.6, h: 1.15, d: 1.3, palette: FALLBACK[i % FALLBACK.length] };
  const k = portrait ? 0.86 : 1; // dikey ekranda alan dar: koliler biraz küçülür
  return { ...s, w: s.w * k, h: s.h * k, d: s.d * k, small: !!s.small };
}

/* metin yardımcıları: {r} {calls} {kutu} canlı değerleri */
const fill = (str) => String(str ?? '')
  .replaceAll('{r}', THREE.REVISION)
  .replaceAll('{kutu}', String(kutular.length))
  .replaceAll('{calls}', String(stats.calls || '—'));
const stats = { calls: 0, tris: 0, fps: 60 };
function biText(node, v) {
  const t = L(v);
  node.textContent = '';
  const a = document.createElement('span');
  a.className = 'tr';
  a.textContent = fill(t.tr);
  node.append(a);
  if (t.en) {
    const b = document.createElement('span');
    b.className = 'en';
    b.lang = 'en';
    b.textContent = fill(t.en);
    node.append(b);
  }
}

/* ───────────────────────── HUD metinleri ───────────────────────── */
document.querySelectorAll('[data-site]').forEach((n) => (n.textContent = L(site[n.dataset.site]).tr));
biText($('hint'), coarse ? site.ipucuDokunmatik : site.ipucuMasaustu);
$('count').textContent = String(kutular.length).padStart(2, '0');
document.title = `${site.ad} — Portfolyo · Three.js`;
const clockEl = $('clock');
const tickClock = () => {
  try {
    clockEl.textContent = new Intl.DateTimeFormat('tr-TR', {
      hour: '2-digit', minute: '2-digit', timeZone: site.saatDilimi || undefined,
    }).format(new Date());
  } catch { clockEl.textContent = ''; }
};
tickClock();
setInterval(tickClock, 15000);

// film greni
{
  const c = document.createElement('canvas');
  c.width = c.height = 160;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(160, 160);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = Math.random() * 255;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  document.documentElement.style.setProperty('--grain', `url(${c.toDataURL()})`);
}

/* ───────────────────────── yükleyici ───────────────────────── */
const loader = {
  el: $('loader'),
  num: $('ld-num'),
  bar: document.querySelector('.ld-line i'),
  shown: 0,
  target: 0,
  set(v) { this.target = Math.max(this.target, v); },
  tick(dt) {
    this.shown = damp(this.shown, this.target, 6, dt);
    if (this.target - this.shown < 0.004) this.shown = this.target;
    const v = Math.round(this.shown * 100);
    this.num.textContent = String(v).padStart(3, '0');
    this.bar.style.transform = `scaleX(${this.shown})`;
  },
};

async function loadFonts() {
  if (!document.fonts) { app.classList.add('fonts-ok'); return; }
  const fams = ['48px "Caveat Brush"', '400 48px "Fraunces"', 'italic 300 48px "Fraunces"', '600 24px "IBM Plex Mono"', '500 24px "IBM Plex Mono"'];
  let done = 0;
  // sayaç rakamı Fraunces ile çizilir: font gelince (ya da en geç 1.2 sn sonra) görünür, zıplamaz
  const showNum = () => app.classList.add('fonts-ok');
  document.fonts.load(fams[1], '0123456789%').then(showNum, showNum);
  setTimeout(showNum, 1200);
  const all = Promise.all(fams.map((f) => document.fonts.load(f, 'AaİşğÜ?').catch(() => {}).finally(() => loader.set(0.1 + (++done / fams.length) * 0.4))));
  await Promise.race([all, new Promise((r) => setTimeout(r, 3500))]);
}

/* ───────────────────────── three ───────────────────────── */
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
/* piksel oranı: telefonda 1.5 tavan; kare süresi uzarsa kendiliğinden düşer (adaptif) */
const DPR_MAX = Math.min(devicePixelRatio, mobile ? 1.5 : 2);
const DPR_MIN = Math.min(DPR_MAX, mobile ? 0.9 : 1);
let dpr = DPR_MAX;
renderer.setPixelRatio(dpr);
renderer.setSize(innerWidth, innerHeight, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
configureTextures(renderer, { mobile });

const scene = new THREE.Scene();
scene.background = new THREE.Color(BG);
scene.fog = new THREE.Fog(BG, 24, 52);
const camera = new THREE.PerspectiveCamera(30, innerWidth / innerHeight, 0.1, 120);
setupLights(scene, { mobile });

/* ───────────────────────── fizik ───────────────────────── */
const world = new CANNON.World({ gravity: new CANNON.Vec3(0, -21, 0) });
world.allowSleep = true;
world.broadphase = new CANNON.SAPBroadphase(world);
world.solver.iterations = 14;
const physMat = new CANNON.Material('karton');
world.defaultContactMaterial.friction = 0.42;
world.defaultContactMaterial.restitution = 0.12;
world.addContactMaterial(new CANNON.ContactMaterial(physMat, physMat, {
  friction: 0.38, restitution: 0.14, contactEquationStiffness: 1e7, contactEquationRelaxation: 3,
}));

const floorBody = new CANNON.Body({ mass: 0, shape: new CANNON.Plane(), material: physMat });
floorBody.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
world.addBody(floorBody);

// görünmez duvarlar: kameranın gördüğü alana göre her boyutlanmada yeniden yerleşir
const walls = [0, 1, 2, 3].map(() => {
  const b = new CANNON.Body({ mass: 0, shape: new CANNON.Plane(), material: physMat });
  world.addBody(b);
  return b;
});

// sürükleme eklemi
const joint = new CANNON.Body({ mass: 0 });
joint.collisionFilterGroup = 0;
joint.collisionFilterMask = 0;
world.addBody(joint);

/* ───────────────────────── kamera & sınırlar ───────────────────────── */
const view = {
  basePos: new THREE.Vector3(),
  look: new THREE.Vector3(0, 0, 0.4),
  curPos: new THREE.Vector3(),
  curLook: new THREE.Vector3(),
  portrait: false,
};
const bounds = { near: 4, far: -4, nl: -6, nr: 6, fl: -6, fr: 6 }; // x değerleri yakın/uzak kenarda
const raycaster = new THREE.Raycaster();
const tmpV = new THREE.Vector3();

function frameCamera() {
  const w = innerWidth, h = innerHeight, aspect = w / h;
  view.portrait = aspect < 0.95;
  camera.aspect = aspect;
  camera.fov = view.portrait ? 40 : 30;
  const elev = THREE.MathUtils.degToRad(view.portrait ? 60 : 51);
  const W = view.portrait ? 7.2 : 13.8;
  const D = view.portrait ? 11.5 : 8.8;
  const vf = THREE.MathUtils.degToRad(camera.fov);
  const hf = 2 * Math.atan(Math.tan(vf / 2) * aspect);
  const distW = (W / 2) / Math.tan(hf / 2);
  const distD = ((D / 2) * Math.sin(elev)) / Math.tan(vf / 2);
  const dist = Math.max(distW, distD) + 1.5;
  view.look.set(0, 0, view.portrait ? 0.2 : 0.6);
  view.basePos.set(0, Math.sin(elev) * dist, Math.cos(elev) * dist).add(view.look);
  camera.position.copy(view.basePos);
  camera.lookAt(view.look);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();

  // görünen zemin yamuğu (kutu üstleri de sığsın diye y=0.9 düzleminde)
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.9);
  const hit = (x, y) => {
    raycaster.setFromCamera({ x, y }, camera);
    const p = new THREE.Vector3();
    return raycaster.ray.intersectPlane(plane, p) ? p : new THREE.Vector3(x * 8, 0, -y * 8);
  };
  const mx = view.portrait ? 0.86 : 0.93;
  const bottom = view.portrait ? -0.7 : -0.74;
  const top = view.portrait ? 0.62 : 0.66;
  const NL = hit(-mx, bottom), NR = hit(mx, bottom), FL = hit(-mx, top), FR = hit(mx, top);
  bounds.near = Math.min(NL.z, NR.z);
  bounds.far = Math.max(FL.z, FR.z);
  bounds.nl = NL.x; bounds.nr = NR.x; bounds.fl = FL.x; bounds.fr = FR.x;

  const setWall = (b, pos, normal) => {
    b.position.set(pos.x, 0, pos.z);
    b.quaternion.setFromVectors(new CANNON.Vec3(0, 0, 1), new CANNON.Vec3(normal.x, 0, normal.z));
  };
  setWall(walls[0], { x: 0, z: bounds.far }, { x: 0, z: 1 });
  setWall(walls[1], { x: 0, z: bounds.near }, { x: 0, z: -1 });
  // yan duvarlar yamuk kenarı boyunca, içe bakan normal
  const side = (A, B, inward) => {
    const dx = B.x - A.x, dz = B.z - A.z;
    let nx = -dz, nz = dx;
    const len = Math.hypot(nx, nz);
    nx /= len; nz /= len;
    if (nx * inward < 0) { nx = -nx; nz = -nz; }
    return { nx, nz };
  };
  const l = side({ x: bounds.nl, z: bounds.near }, { x: bounds.fl, z: bounds.far }, 1);
  const r = side({ x: bounds.nr, z: bounds.near }, { x: bounds.fr, z: bounds.far }, -1);
  setWall(walls[2], { x: bounds.nl, z: bounds.near }, { x: l.nx, z: l.nz });
  setWall(walls[3], { x: bounds.nr, z: bounds.near }, { x: r.nx, z: r.nz });

  // vinç: askı noktası kameranın üstünde (ekran dışında), pençe boş bir alanda asılı
  if (crane) {
    const [rx, rz] = view.portrait ? layoutPoint(0.5, 0.6) : layoutPoint(0.33, 0.78);
    crane.setRig({ restX: rx, restZ: rz, restY: view.portrait ? 3.4 : 3.2, anchorY: view.basePos.y + 4 });
  }
}

function xRange(z) {
  const t = clamp((z - bounds.near) / (bounds.far - bounds.near));
  return [lerp(bounds.nl, bounds.fl, t), lerp(bounds.nr, bounds.fr, t)];
}
function clampXZ(x, z, m) {
  const cz = clamp(z, bounds.far + m, bounds.near - m);
  const [a, b] = xRange(cz);
  return [clamp(x, a + m, b - m), cz];
}
function layoutPoint(u, v) {
  const z = lerp(bounds.far, bounds.near, v);
  const [a, b] = xRange(z);
  return [lerp(a, b, u), z];
}

/* ───────────────────────── zemin ───────────────────────── */
const floorGroup = new THREE.Group();
scene.add(floorGroup);
{
  const base = new THREE.Mesh(
    new THREE.PlaneGeometry(200, 200),
    new THREE.MeshStandardMaterial({ color: BG, roughness: 1 }),
  );
  base.rotation.x = -Math.PI / 2;
  base.position.y = -0.002;
  base.receiveShadow = true;
  floorGroup.add(base);
}

const blobTex = makeBlobTexture();
const dustTex = makeDustTexture();
const particles = new Particles(scene, dustTex, { mobile });
const sfx = new Sfx();
const crane = new Crane({ scene, world, sfx, mobile, renderer });

/* ───────────────────────── kutular ───────────────────────── */
const boxes = [];
let pickables = [];

const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r()));
async function buildScene() {
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(32, 32),
    new THREE.MeshStandardMaterial({
      map: makeFloorTexture({ name: site.ad, sehir: site.sehir, yil: site.yil, size: mobile ? 1536 : 2048, bg: BG, narrow: view.portrait }),
      roughness: 1,
    }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  floorGroup.add(floor);
  loader.set(0.62);

  for (let i = 0; i < kutular.length; i++) {
    const section = kutular[i];
    const spec = specFor(i, section, view.portrait);
    // her koliden sonra bir kare bekle: yükleyici akıcı kalsın, telefon donmasın
    await nextFrame();
    const box = new CardboardBox({
      spec, section, index: i, total: kutular.length, siteName: site.ad, world, scene, physMat, rev: THREE.REVISION,
    });
    box.spec = spec;
    const blob = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ color: 0x2a1c0e, alphaMap: blobTex, transparent: true, depthWrite: false, opacity: 0.3 }),
    );
    blob.rotation.x = -Math.PI / 2;
    blob.renderOrder = 1;
    scene.add(blob);
    box.setBlob(blob);
    boxes.push(box);
    loader.set(0.62 + ((i + 1) / kutular.length) * 0.33);
  }
  pickables = boxes.flatMap((b) => {
    const arr = [];
    b.group.traverse((o) => o.isMesh && o !== b.card && arr.push(o));
    return arr;
  }).concat(crane.parts);

  // ekran okuyucu / klavye için gizli bölüm listesi
  const nav = $('srnav');
  boxes.forEach((b) => {
    const btn = document.createElement('button');
    btn.textContent = L(b.section.baslik).tr;
    btn.addEventListener('click', () => openBox(b));
    nav.append(btn);
  });
}

// (u, v): u = soldan sağa, v = uzaktan yakına (0..1). Sıra = kutular dizisi.
const LAYOUT_WIDE = [
  [0.14, 0.5], [0.4, 0.5], [0.66, 0.5], [0.6, 0.86],
  [0.12, 0.12], [0.38, 0.12], [0.63, 0.12], [0.88, 0.12],
  [0.9, 0.5], [0.36, 0.86], [0.86, 0.86], [0.1, 0.86],
];
const LAYOUT_TALL = [
  [0.18, 0.36], [0.52, 0.36], [0.5, 0.64], [0.5, 0.92],
  [0.18, 0.06], [0.5, 0.06], [0.82, 0.06], [0.18, 0.64],
  [0.86, 0.36], [0.82, 0.92], [0.84, 0.64], [0.18, 0.92],
];

function placeForIntro() {
  const L = view.portrait ? LAYOUT_TALL : LAYOUT_WIDE;
  boxes.forEach((b, i) => {
    const [u, v] = L[i % L.length];
    let [x, z] = layoutPoint(u, v);
    [x, z] = clampXZ(x, z, Math.max(b.w, b.d) * 0.6);
    b.body.position.set(x, 12 + i * 1.3, z);
    b.body.quaternion.setFromEuler((Math.random() - 0.5) * 0.7, (Math.random() - 0.5) * 0.9, (Math.random() - 0.5) * 0.7);
    b.body.velocity.set(0, 0, 0);
    b.body.angularVelocity.set(0, 0, 0);
    b.body.sleep();
    b.sync();
  });
}

/* ───────────────────────── kart ───────────────────────── */
const card = new Card({ root: app, site, total: kutular.length, sfx, fill, onRequestClose: () => closeBox() });
const opened = new Set();

/* ───────────────────────── girdi ───────────────────────── */
const pointer = { x: 0, y: 0, ndc: new THREE.Vector2(), px: 0, py: 0, inside: false, moved: false };
let press = null;
let drag = null;
let hovered = null;
let hoverClaw = false;
let activeBox = null;
let introDone = false;
const DRAG_PX = coarse ? 10 : 6;

function setPointer(e) {
  pointer.x = e.clientX;
  pointer.y = e.clientY;
  pointer.ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  pointer.moved = true;
}

function pickBox(ndc) {
  raycaster.setFromCamera(ndc, camera);
  const hits = raycaster.intersectObjects(pickables, false);
  if (!hits.length) return null;
  const o = hits[0].object;
  if (o.userData.claw) return crane.visible ? { claw: true, point: hits[0].point } : null;
  return { box: o.userData.box, point: hits[0].point };
}

canvas.addEventListener('pointerdown', (e) => {
  sfx.unlock();
  if (!e.isPrimary || press || drag || !introDone) return;
  setPointer(e);
  const hit = pickBox(pointer.ndc);
  if (!hit) return;
  if (hit.claw) {
    if (crane.busy || activeBox) return;
    press = { id: e.pointerId, claw: true, x: e.clientX, y: e.clientY, t: performance.now(), point: hit.point.clone() };
  } else {
    if (hit.box.state !== 'idle') return;
    press = {
      id: e.pointerId, box: hit.box, x: e.clientX, y: e.clientY, t: performance.now(), point: hit.point.clone(),
    };
    hit.box.peekTarget = 1;
  }
  try { canvas.setPointerCapture(e.pointerId); } catch {}
  e.preventDefault();
});

canvas.addEventListener('pointermove', (e) => {
  if (!e.isPrimary) return;
  setPointer(e);
  pointer.inside = true;
  if (press && !drag && Math.hypot(e.clientX - press.x, e.clientY - press.y) > DRAG_PX) startDrag();
});

const endPress = (e, cancelled) => {
  if (!press || e.pointerId !== press.id) return;
  try { if (canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId); } catch {}
  const p = press;
  press = null;
  if (p.box) p.box.peekTarget = !coarse && hovered === p.box ? 1 : 0;
  if (drag) { endDrag(); return; }
  if (cancelled) return;
  const dt = performance.now() - p.t;
  const moved = Math.hypot(e.clientX - p.x, e.clientY - p.y);
  if (p.claw) {
    if (dt < 550 && moved <= DRAG_PX && !crane.busy) crane.clack();
    return;
  }
  const v = p.box.body.velocity.length() + p.box.body.angularVelocity.length() * 0.4;
  // tıklama = kısa, kıpırdamadan bas-bırak ve kutu sakin
  if (dt < 550 && moved <= DRAG_PX && v < 1.6) openBox(p.box);
};
canvas.addEventListener('pointerup', (e) => endPress(e, false));
canvas.addEventListener('pointercancel', (e) => endPress(e, true));
canvas.addEventListener('pointerleave', () => { pointer.inside = false; });
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

const dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const clawPlane = new THREE.Plane();
function startDrag() {
  if (press.claw) {
    if (crane.busy) return;
    // yatay düzlemde taşı: kamera yukarıdan baktığı için en doğal his bu
    clawPlane.set(new THREE.Vector3(0, 1, 0), -Math.max(2.6, Math.min(press.point.y, 3.6)));
    const hp = new CANNON.Vec3(press.point.x, press.point.y, press.point.z);
    joint.position.copy(hp);
    const local = crane.body.pointToLocalFrame(hp);
    const constraint = new CANNON.PointToPointConstraint(crane.body, local, joint, new CANNON.Vec3(0, 0, 0), 420);
    world.addConstraint(constraint);
    crane.dragged = true;
    crane.gripT = 1;
    crane.body.angularDamping = 0.85;
    sfx.clank(0.5);
    drag = { claw: true, constraint, samples: [], cand: null };
    app.classList.add('dragging');
    return;
  }
  const box = press.box;
  if (box.state !== 'idle') return;
  const body = box.body;
  body.wakeUp();
  const hp = new CANNON.Vec3(press.point.x, press.point.y, press.point.z);
  joint.position.copy(hp);
  const local = body.pointToLocalFrame(hp);
  const constraint = new CANNON.PointToPointConstraint(body, local, joint, new CANNON.Vec3(0, 0, 0), body.mass * 140);
  world.addConstraint(constraint);
  body.angularDamping = 0.55;
  body.linearDamping = 0.25;
  drag = {
    box, constraint, baseY: Math.max(press.point.y, box.h * 0.55), lift: 0, samples: [],
  };
  sfx.pickup();
  app.classList.add('dragging');
  tween(0.28, (e) => drag && (drag.lift = e), { easing: ease.outCubic });
}

function updateDrag() {
  if (!drag) return;
  if (drag.claw) {
    raycaster.setFromCamera(pointer.ndc, camera);
    if (!raycaster.ray.intersectPlane(clawPlane, tmpV)) return;
    const [x, z] = clampXZ(tmpV.x, tmpV.z, 0.4);
    tmpV.x = x; tmpV.z = z;
    tmpV.y = -clawPlane.constant;
    // halat en fazla maxLen uzar; makara açılır
    const d = tmpV.distanceTo(crane.anchor);
    if (d > crane.maxLen) tmpV.sub(crane.anchor).multiplyScalar(crane.maxLen / d).add(crane.anchor);
    crane.ropeLen = clamp(tmpV.distanceTo(crane.anchor) - Crane.CLAW_TOP * 0.3, crane.restLen, crane.maxLen);
    joint.position.set(tmpV.x, tmpV.y, tmpV.z);
    const cand = crane.candidate(boxes);
    if (cand !== drag.cand) {
      if (drag.cand) drag.cand.peekTarget = 0;
      if (cand) { cand.peekTarget = 1; sfx.tick(); }
      drag.cand = cand;
    }
    return;
  }
  const y = drag.baseY + drag.lift * (view.portrait ? 1.3 : 1.15);
  dragPlane.constant = -y;
  raycaster.setFromCamera(pointer.ndc, camera);
  if (!raycaster.ray.intersectPlane(dragPlane, tmpV)) return;
  const m = Math.max(drag.box.w, drag.box.d) * 0.45;
  const [x, z] = clampXZ(tmpV.x, tmpV.z, m);
  joint.position.set(x, y, z);
  const now = performance.now();
  drag.samples.push({ t: now, x, y, z });
  while (drag.samples.length > 2 && now - drag.samples[0].t > 110) drag.samples.shift();
}

function endDrag() {
  if (drag.claw) {
    world.removeConstraint(drag.constraint);
    crane.body.angularDamping = 0.5;
    crane.dragged = false;
    const cand = drag.cand;
    if (cand) cand.peekTarget = 0;
    drag = null;
    app.classList.remove('dragging');
    if (cand && cand.state === 'idle' && !activeBox) { openBox(cand); return; } // pençe kutunun üstünde bırakıldı → kap ve aç
    crane.gripT = 0.3;
    sfx.clank(0.6);
    crane.reelHome(1.2);
    return;
  }
  const { box, constraint, samples } = drag;
  world.removeConstraint(constraint);
  const body = box.body;
  body.angularDamping = 0.12;
  body.linearDamping = 0.08;
  // fırlatma: imlecin son ~100ms hızını kutuya aktar
  if (samples.length >= 2) {
    const a = samples[0], b = samples[samples.length - 1];
    const dt = Math.max(0.016, (b.t - a.t) / 1000);
    const vx = (b.x - a.x) / dt, vz = (b.z - a.z) / dt;
    const k = 0.75;
    body.velocity.x = lerp(body.velocity.x, vx, k);
    body.velocity.z = lerp(body.velocity.z, vz, k);
    body.velocity.y = Math.max(body.velocity.y, 0) + Math.min(5, Math.hypot(vx, vz) * 0.12);
    const sp = body.velocity.length();
    const MAX = 17;
    if (sp > MAX) body.velocity.scale(MAX / sp, body.velocity);
    // fırlatma yönünde takla
    const spin = Math.min(9, Math.hypot(vx, vz) * 0.45) / Math.sqrt(box.size);
    if (spin > 0.4) {
      const len = Math.hypot(vx, vz) || 1;
      body.angularVelocity.x += (vz / len) * spin;
      body.angularVelocity.z += (-vx / len) * spin;
      if (sp > 5) sfx.whoosh(Math.min(1, sp / 14));
    }
  }
  box.lastThrow = performance.now();
  drag = null;
  app.classList.remove('dragging');
}

/* ───────────────────────── aç / kapat ───────────────────────── */
const qTmp = new THREE.Quaternion();
const qUp = new THREE.Quaternion();

function cardScreenRect(box) {
  box.group.updateMatrixWorld(true);
  const xs = [], ys = [];
  for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    tmpV.set((sx * box.cardW) / 2, (sy * box.cardH) / 2, 0.006);
    box.card.localToWorld(tmpV);
    tmpV.project(camera);
    xs.push((tmpV.x * 0.5 + 0.5) * innerWidth);
    ys.push((-tmpV.y * 0.5 + 0.5) * innerHeight);
  }
  const left = Math.min(...xs), top = Math.min(...ys);
  return { left, top, width: Math.max(...xs) - left, height: Math.max(...ys) - top };
}

/* açılan kutu için boş, ekranın ortasına yakın bir yer bul */
function freeSpot(box) {
  const [cx, cz] = view.portrait ? layoutPoint(0.5, 0.6) : layoutPoint(0.5, 0.6);
  const m = Math.max(box.w, box.d) * 0.7;
  const r0 = Math.hypot(box.w, box.d) / 2;
  let best = null, bestScore = -Infinity;
  for (let iu = 0; iu <= 10; iu++) {
    for (let iv = 0; iv <= 10; iv++) {
      let [x, z] = layoutPoint(0.08 + iu * 0.084, 0.1 + iv * 0.085);
      [x, z] = clampXZ(x, z, m);
      let clear = Infinity;
      for (const o of boxes) {
        if (o === box) continue;
        const ro = Math.hypot(o.w, o.d) / 2;
        clear = Math.min(clear, Math.hypot(o.body.position.x - x, o.body.position.z - z) - ro - r0);
      }
      const ownDist = Math.hypot(box.body.position.x - x, box.body.position.z - z);
      const score = Math.min(clear, 1.2) * 4 - Math.hypot(x - cx, z - cz) * 0.5 - ownDist * 0.25;
      if (score > bestScore) { bestScore = score; best = [x, z]; }
    }
  }
  return best;
}

async function openBox(box) {
  if (activeBox || box.state !== 'idle' || drag) return;
  activeBox = box;
  box.state = 'busy';
  box.peekTarget = 0;
  app.classList.add('busy');
  setStatus(box);
  const body = box.body;
  world.bodies.forEach((b) => b.type === CANNON.Body.DYNAMIC && b.wakeUp());
  body.type = CANNON.Body.KINEMATIC;
  body.velocity.set(0, 0, 0);
  body.angularVelocity.set(0, 0, 0);

  // 1) vinç gelir, kutuyu kapar, kameraya çevirip öne indirir
  const p0 = new THREE.Vector3().copy(body.position);
  const [tx, tz] = freeSpot(box);
  const p1 = new THREE.Vector3(tx, box.h / 2, tz);
  focus.box = box;
  if (crane.visible && !crane.busy && !crane.dragged) {
    await crane.deliver(box, p1, { reduced: reducedMotion });
  } else {
    // vinç meşgulse: kutu kendi zıplar
    const q0 = new THREE.Quaternion().copy(body.quaternion);
    const hop = 0.9;
    sfx.whoosh(0.6);
    await tween(0.62, (e, raw) => {
      body.position.set(lerp(p0.x, p1.x, e), lerp(p0.y, p1.y, e) + Math.sin(raw * Math.PI) * hop, lerp(p0.z, p1.z, e));
      qTmp.slerpQuaternions(q0, qUp, ease.outBack(raw, 1.2));
      body.quaternion.set(qTmp.x, qTmp.y, qTmp.z, qTmp.w);
    }, { easing: ease.inOutCubic });
  }
  body.position.set(p1.x, p1.y, p1.z);
  body.quaternion.set(0, 0, 0, 1);
  particles.puff(p1, 0.35);

  // 2) bant yırtılır, kapaklar açılır
  box.lidOpening = true;
  sfx.tape();
  sfx.flap(0.25, 1.1);
  sfx.flap(0.55, 0.9);
  await tween(1.05, (e) => (box.lid = e), { easing: ease.linear });

  // 3) köpükler + kart yükselir
  tmpV.set(0, box.h / 2, 0).applyQuaternion(box.group.quaternion).add(box.group.position);
  particles.burst(tmpV, box.spec.small ? 7 : 12);
  sfx.pop();
  box.prepareCard();
  box.card.visible = true;
  const rise = box.h / 2 + box.cardH * 0.5 + 0.25;
  const tilt = -0.55;
  await tween(0.6, (e) => {
    box.card.position.y = lerp(box.cardRestY, rise, e);
    box.card.rotation.x = tilt * e;
    box.card.rotation.z = Math.sin(e * Math.PI) * 0.08;
  }, { easing: ease.outCubic });

  // 4) DOM kart devralır
  const rect = cardScreenRect(box);
  const p = card.open(box.section, box.index, box.spec.palette.accent, rect);
  requestAnimationFrame(() => (box.card.visible = false));
  await p;
  box.state = 'open';
  opened.add(box.section.id);
}

async function closeBox() {
  const box = activeBox;
  if (!box || box.state !== 'open') return;
  box.state = 'busy';
  const rect = cardScreenRect(box);
  await card.close(rect);
  box.card.visible = true;
  sfx.slide();
  await tween(0.45, (e) => {
    box.card.position.y = lerp(box.h / 2 + box.cardH * 0.5 + 0.25, box.cardRestY, e);
    box.card.rotation.x = -0.55 * (1 - e);
  }, { easing: ease.inCubic });
  box.card.visible = false;
  focus.box = null;
  box.lidOpening = false;
  sfx.flap(0, 0.9);
  sfx.flap(0.38, 1.05);
  await tween(0.8, (e) => (box.lid = 1 - e), { easing: ease.linear });
  sfx.thud(0.25, box.size);
  const body = box.body;
  body.type = CANNON.Body.DYNAMIC;
  body.velocity.set(0, 0, 0);
  body.angularVelocity.set(0, 0, 0);
  body.wakeUp();
  box.state = 'idle';
  activeBox = null;
  app.classList.remove('busy');
  setStatus(null);
}

/* ───────────────────────── HUD durumu & imleç ───────────────────────── */
const statusEl = $('status');
let statusBox = undefined;
function setStatus(box) {
  if (statusBox === box) return;
  statusBox = box;
  statusEl.classList.remove('swap');
  void statusEl.offsetWidth;
  statusEl.classList.add('swap');
  const n2 = (v) => String(v).padStart(2, '0');
  if (box) {
    const t = L(box.section.baslik);
    biText(statusEl, { tr: `${n2(box.index + 1)} — ${t.tr}`, en: t.en });
  } else if (opened.size) {
    biText(statusEl, { tr: `${n2(opened.size)}/${n2(kutular.length)} koli açıldı`, en: `${opened.size} opened` });
  } else {
    biText(statusEl, { tr: `${n2(kutular.length)} koli · sahnede`, en: `${kutular.length} boxes on stage` });
  }
}

const cursor = {
  el: $('cursor'),
  label: document.querySelector('#cursor .c-label'),
  x: innerWidth / 2, y: innerHeight / 2,
  state: '',
  set(state, text) {
    if (this.state === state) return;
    this.state = state;
    this.el.dataset.state = state;
    this.label.textContent = text || '';
  },
};
const fancyCursor = !coarse && !reducedMotion;
if (fancyCursor) app.classList.add('fancy-cursor');

/* ───────────────────────── döngü ───────────────────────── */
const focus = { box: null, amt: 0 };
const fixed = 1 / 60;
let last = performance.now();
let time = 0;
let ready = false;
const tmpLook = new THREE.Vector3();
const tmpPos = new THREE.Vector3();

/* performans: saniyelik ortalama FPS; düşükse piksel oranını kıs, ?stats ile göster */
const perf = { acc: 0, n: 0, slow: 0, fast: 0, raised: 0, el: null };
if (new URLSearchParams(location.search).has('stats')) {
  perf.el = document.createElement('div');
  perf.el.className = 'perf';
  app.append(perf.el);
}
function perfSample(raw) {
  // arka plandaki / kısılmış sekme (<10 fps) ölçümü bozmasın: o durumda suçlu GPU değil
  if (raw <= 0 || raw > 0.1 || document.hidden) return;
  perf.acc += raw;
  perf.n++;
  if (perf.acc < 1) return;
  const fps = perf.n / perf.acc;
  perf.acc = 0;
  perf.n = 0;
  stats.fps = fps;
  if (ready) {
    if (fps < 48) { perf.slow++; perf.fast = 0; } else if (fps > 57) { perf.fast++; perf.slow = 0; } else { perf.slow = 0; perf.fast = 0; }
    if (perf.slow >= 2 && dpr > DPR_MIN) {
      dpr = Math.max(DPR_MIN, +(dpr - 0.25).toFixed(2));
      renderer.setPixelRatio(dpr);
      perf.slow = 0;
    } else if (perf.fast >= 8 && dpr < DPR_MAX && perf.raised < 1) {
      dpr = Math.min(DPR_MAX, +(dpr + 0.25).toFixed(2));
      renderer.setPixelRatio(dpr);
      perf.raised++;
      perf.fast = 0;
    }
  }
}
function perfBadge(now) {
  if (!perf.el || now - (perf.shownAt || 0) < 500) return;
  perf.shownAt = now;
  perf.el.textContent = `${Math.round(stats.fps)} fps · ${stats.calls} draw calls · ${(stats.tris / 1000).toFixed(1)}k tris · dpr ${dpr} · three r${THREE.REVISION}`;
}

function loop(now) {
  const raw = (now - last) / 1000;
  last = now;
  perfSample(raw);
  frame(Math.min(0.05, raw));
  perfBadge(now);
  requestAnimationFrame(loop);
}

function frame(dt) {
  time += dt;
  updateTweens(dt);
  loader.tick(dt);

  if (ready) {
    updateDrag();
    world.step(fixed, dt, 4);
    crane.update(dt);

    for (const b of boxes) {
      const body = b.body;
      // ses + toz: hızdaki ani değişim = çarpma
      if (body.type === CANNON.Body.DYNAMIC && (!drag || drag.box !== b)) {
        const dvx = body.velocity.x - b.prevVel.x;
        const dvy = body.velocity.y - b.prevVel.y;
        const dvz = body.velocity.z - b.prevVel.z;
        const dv = Math.hypot(dvx, dvy, dvz);
        if (dv > 1.8) {
          sfx.thud(clamp((dv - 1.8) / 9), b.size);
          if (b.prevVel.y < -3 && dvy > 2.5) {
            tmpV.set(body.position.x, 0, body.position.z);
            particles.puff(tmpV, clamp((dvy - 2.5) / 10));
          }
        }
      }
      b.prevVel.copy(body.velocity);

      // güvenlik ağı: sahneden kaçanları geri getir
      if (body.type === CANNON.Body.DYNAMIC && b.state === 'idle' && (body.position.y < -3 || body.position.y > 40)) {
        const [x, z] = clampXZ(0, 0, 1);
        body.position.set(x, 8, z);
        body.velocity.set(0, 0, 0);
        body.angularVelocity.set(0, 0, 0);
      }
      b.update(dt, time);
      b.sync();
    }
    particles.update(dt);

    // üzerine gelme
    if (!coarse && !press && !drag && !activeBox && pointer.moved && pointer.inside && introDone) {
      pointer.moved = false;
      const hit = pickBox(pointer.ndc);
      hoverClaw = !!(hit && hit.claw && !crane.busy);
      const hb = hit && hit.box && hit.box.state === 'idle' ? hit.box : null;
      if (hb !== hovered) {
        if (hovered) hovered.peekTarget = 0;
        hovered = hb;
        if (hovered) { hovered.peekTarget = 1; sfx.tick(); }
        setStatus(hovered);
      }
    }
    if (activeBox || (!pointer.inside && !drag)) {
      hoverClaw = false;
      if (hovered) { hovered.peekTarget = 0; hovered = null; if (!activeBox) setStatus(null); }
    }
    if (drag && !drag.claw) setStatus(drag.box);
  }

  // kamera: hafif paralaks + açılan kutuya yaklaşma
  focus.amt = damp(focus.amt, focus.box ? 1 : 0, 3.2, dt);
  tmpPos.copy(view.basePos);
  tmpLook.copy(view.look);
  if (!coarse && !reducedMotion) {
    const px = pointer.inside ? pointer.ndc.x : 0, py = pointer.inside ? pointer.ndc.y : 0;
    tmpPos.x += px * 0.55 * (1 - focus.amt);
    tmpPos.y += py * 0.3 * (1 - focus.amt);
  }
  if (focus.box) {
    focus.at = focus.at || new THREE.Vector3();
    focus.at.copy(focus.box.group.position);
  }
  if (focus.at && focus.amt > 0.001) {
    const k = focus.amt;
    tmpLook.lerp(focus.at, 0.45 * k);
    tmpV.copy(focus.at).sub(tmpPos).multiplyScalar(0.2 * k);
    tmpPos.add(tmpV);
  }
  view.curPos.x = damp(view.curPos.x, tmpPos.x, 4, dt);
  view.curPos.y = damp(view.curPos.y, tmpPos.y, 4, dt);
  view.curPos.z = damp(view.curPos.z, tmpPos.z, 4, dt);
  view.curLook.x = damp(view.curLook.x, tmpLook.x, 4, dt);
  view.curLook.y = damp(view.curLook.y, tmpLook.y, 4, dt);
  view.curLook.z = damp(view.curLook.z, tmpLook.z, 4, dt);
  camera.position.copy(view.curPos);
  camera.lookAt(view.curLook);

  // imleç
  if (fancyCursor) {
    cursor.x = damp(cursor.x, pointer.x, 22, dt);
    cursor.y = damp(cursor.y, pointer.y, 22, dt);
    cursor.el.style.transform = `translate3d(${cursor.x}px, ${cursor.y}px, 0)`;
    if (card.isOpen) cursor.set('card');
    else if (drag && drag.claw) cursor.set(drag.cand ? 'drag' : 'hover', drag.cand ? 'Bırak · Drop' : 'Koliye götür · Over a box');
    else if (drag) cursor.set('drag', 'Fırlat · Throw');
    else if (hoverClaw) cursor.set('hover', 'Vinci tut · Grab');
    else if (hovered) cursor.set('hover', 'Aç · Open');
    else cursor.set('', '');
  }

  renderer.render(scene, camera);
  stats.calls = renderer.info.render.calls;
  stats.tris = renderer.info.render.triangles;
}

window.addEventListener('pointermove', (e) => {
  if (!fancyCursor) return;
  pointer.x = e.clientX;
  pointer.y = e.clientY;
}, { passive: true });

/* ───────────────────────── boyutlanma ───────────────────────── */
let resizeT = 0;
function onResize() {
  renderer.setSize(innerWidth, innerHeight, false);
  frameCamera();
  // dışarıda kalan kutuları içeri al
  for (const b of boxes) {
    if (b.state !== 'idle') continue;
    const p = b.body.position;
    const m = Math.max(b.w, b.d) * 0.55;
    const [x, z] = clampXZ(p.x, p.z, m);
    if (Math.abs(x - p.x) > 0.01 || Math.abs(z - p.z) > 0.01) {
      p.set(x, Math.max(p.y, b.h) + 0.5, z);
      b.body.velocity.set(0, 0, 0);
      b.body.wakeUp();
    }
  }
}
window.addEventListener('resize', () => {
  clearTimeout(resizeT);
  resizeT = setTimeout(onResize, 80);
});

/* ───────────────────────── ses düğmesi ───────────────────────── */
const soundBtn = $('sound');
const syncSoundBtn = () => {
  soundBtn.setAttribute('aria-pressed', String(sfx.enabled));
  soundBtn.querySelector('.lbl').textContent = sfx.enabled ? 'Ses açık · On' : 'Ses kapalı · Off';
  app.classList.toggle('muted', !sfx.enabled);
};
soundBtn.addEventListener('click', () => {
  sfx.unlock();
  sfx.setEnabled(!sfx.enabled);
  syncSoundBtn();
});
syncSoundBtn();

/* ───────────────────────── başlat ───────────────────────── */
async function intro() {
  loader.el.classList.add('leaving');
  ready = true;
  await wait(0.5);
  // kutular sırayla yağar
  boxes.forEach((b, i) => setTimeout(() => b.body.wakeUp(), i * 140));
  await wait(0.4 + boxes.length * 0.14 + 0.8);
  crane.enter();
  await wait(0.5);
  introDone = true;
  app.classList.add('live');
  setTimeout(() => loader.el.remove(), 1200);
}

(async function start() {
  frameCamera();
  view.curPos.copy(view.basePos).add(new THREE.Vector3(0, 3, 4));
  view.curLook.copy(view.look);
  requestAnimationFrame(loop);
  loader.set(0.06);
  await loadFonts();
  await new Promise((r) => setTimeout(r, 30));
  await buildScene();
  placeForIntro();
  for (const b of boxes) b.update(0, 0);
  // shader'ları arka planda derle (KHR_parallel_shader_compile): yükleyici donmasın
  loader.set(0.97);
  try { await renderer.compileAsync(scene, camera); } catch { renderer.compile(scene, camera); }
  loader.set(1);
  setStatus(null);
  await wait(0.7);
  app.classList.add('loaded');
  let entered = false;
  const go = (withSound) => {
    if (entered) return;
    entered = true;
    sfx.unlock();
    if (!withSound && sfx.enabled) sfx.setEnabled(false);
    if (withSound && !sfx.enabled) sfx.setEnabled(true);
    syncSoundBtn();
    intro();
  };
  $('enter-sound').addEventListener('click', () => go(true), { once: true });
  $('enter-mute').addEventListener('click', () => go(false), { once: true });
  $('enter-sound').focus({ preventScroll: true });
})();

// geliştirme sırasında konsoldan bakmak için
if (import.meta.env.DEV) {
  window.__kutu = {
    crane, boxes, world, camera, renderer, stats, openBox, closeBox,
    get drag() { return drag; },
    get activeBox() { return activeBox; },
    get dpr() { return dpr; },
    // gizli sekmede test için zamanı elle ilerlet
    advance(sec) { for (let t = 0; t < sec; t += 1 / 60) frame(1 / 60); },
  };
}
