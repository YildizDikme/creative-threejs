import './style.css';
import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { site, kutular, dolguKutular } from './content.js';
import { setupLights } from './lights.js';
import { SoundEngine } from './audio.js';
import { createKraftBumpMap, createStudioFloorTexture, setTextureScale } from './textures.js';
import { CardboardBox } from './cardboardBox.js';
import { PhysicsWorld } from './physics.js';
import { StudioCrane } from './crane.js';
import { CardOverlay } from './cardOverlay.js';

/* ─────────────────────────────────────────────────────────────
   ANTIGRAVITY KUTU — 12 KUTULU FİZİK YIĞINI + STÜDYO VİNCİ
   ───────────────────────────────────────────────────────────── */

const canvas = document.getElementById('scene');
const isCoarsePointer = window.matchMedia('(pointer: coarse)').matches;
const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
let reducedMotion = reducedMotionQuery.matches;
reducedMotionQuery.addEventListener('change', (e) => {
  reducedMotion = e.matches;
});

function isMobileViewport() {
  return window.innerWidth <= 768 || window.innerWidth / Math.max(1, window.innerHeight) < 0.85;
}

// 0) Yükleyici: ilerleme sayacı + çubuk (döngü içinde yumuşakça ilerler)
const loaderEl = document.getElementById('loader');
const loaderNum = document.getElementById('ld-num');
const loaderBar = document.getElementById('ld-bar');
const loading = { shown: 0, target: 0 };
function setLoad(v) {
  loading.target = Math.max(loading.target, v);
}
function tickLoader(dt) {
  if (!loaderEl.isConnected) return;
  loading.shown += (loading.target - loading.shown) * Math.min(1, dt * 7);
  if (loading.target - loading.shown < 0.004) loading.shown = loading.target;
  loaderNum.textContent = String(Math.round(loading.shown * 100)).padStart(3, '0');
  loaderBar.style.transform = `scaleX(${loading.shown})`;
}
const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r()));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// 1) HUD & içerik bağlama
const brandNameEl = document.getElementById('brand-name');
const brandRoleEl = document.getElementById('brand-role');
const hintTextEl = document.getElementById('hint-text');
const hintWrapEl = document.querySelector('.hud-bottom-left');
const cardFootNoteEl = document.querySelector('.card-foot-note');
const metaLocEl = document.getElementById('meta-location');
const metaYearEl = document.getElementById('meta-year');
const btnSound = document.getElementById('btn-sound');
const btnReset = document.getElementById('btn-reset');
const hoverTag = document.getElementById('hover-tag');
const hoverTagCode = document.getElementById('hover-tag-code');
const hoverTagTitle = document.getElementById('hover-tag-title');
const hoverTagAction = hoverTag.querySelector('.hover-tag-action');
const srBoxNav = document.getElementById('box-access');

const allBoxesData = [...kutular, ...dolguKutular];
document.getElementById('ld-count').textContent = String(allBoxesData.length);
const openedIds = new Set();

brandNameEl.textContent = site.ad;
brandRoleEl.textContent = site.unvan;
document.title = `${site.ad} / Kutu Arşivi`;

function syncMetaCounter() {
  metaLocEl.textContent = `${openedIds.size}/${kutular.length} kart açıldı`;
  metaYearEl.textContent = `${allBoxesData.length} kutu`;
}
syncMetaCounter();

function updateHintCopy() {
  const compact = isCoarsePointer || window.innerWidth <= 768;
  hintTextEl.textContent = compact ? site.ipucuDokunmatik : site.ipucuMasaustu;
  if (cardFootNoteEl) {
    cardFootNoteEl.textContent = compact
      ? 'EN için kağıdı aşağı kaydır · Kapatmak için dışarı dokun'
      : 'İngilizce için aşağı kaydır · Kapatmak için dışarı tıkla';
  }
  const resetText = compact ? 'Yeniden at' : 'Yeniden düşür';
  btnReset.querySelectorAll('.hud-btn-label').forEach((el) => {
    el.textContent = resetText;
  });
}
updateHintCopy();

// 2) Ses motoru
const sound = new SoundEngine();

function syncSoundButton() {
  btnSound.setAttribute('aria-pressed', sound.enabled ? 'true' : 'false');
  const compact = window.innerWidth <= 768;
  const text = compact ? 'Ses' : sound.enabled ? 'Ses açık' : 'Ses kapalı';
  btnSound.querySelectorAll('[data-label="sound"]').forEach((el) => {
    el.textContent = text;
  });
}
syncSoundButton();

btnSound.addEventListener('click', () => {
  sound.toggle();
  syncSoundButton();
});

// 3) Three.js Sahne & Renderer
const scene = new THREE.Scene();
scene.background = new THREE.Color('#ecece8');
scene.fog = new THREE.Fog('#ecece8', 25, 56);

const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: 'high-performance',
});
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.04;
renderer.outputColorSpace = THREE.SRGBColorSpace;

// PERFORMANS: telefonda dokular küçük, anizotropi düşük
const lowPower = isCoarsePointer || isMobileViewport();
setTextureScale(lowPower ? 0.6 : 1);
const maxAnisotropy = Math.min(lowPower ? 4 : 8, renderer.capabilities.getMaxAnisotropy());

// 4) Kamera (12 kutuluk yığını + mekanik vinci her ekranda ferah kadrajlar)
const camera = new THREE.PerspectiveCamera(34, window.innerWidth / window.innerHeight, 0.1, 100);
const cameraBasePos = new THREE.Vector3();
const cameraLookAt = new THREE.Vector3(0, 1.5, 0.05);
const cameraCurrentPos = new THREE.Vector3();
const cameraCurrentLook = new THREE.Vector3(0, 1.5, 0.05);

function configureCameraForViewport() {
  const aspect = window.innerWidth / Math.max(1, window.innerHeight);
  const mobile = isMobileViewport();

  if (mobile) {
    camera.fov = aspect < 0.56 ? 46 : 42;
    const distScale = THREE.MathUtils.clamp(0.64 / Math.max(0.42, aspect), 0.96, 1.3);
    cameraBasePos.set(0, 8.6 * distScale, 12.8 * distScale);
    cameraLookAt.set(0, 1.65, 0.1);
  } else {
    camera.fov = 34;
    const wideScale = aspect > 1.75 ? 0.98 : THREE.MathUtils.clamp(1.5 / aspect, 1.0, 1.24);
    cameraBasePos.set(0.35, 6.7 * wideScale, 12.8 * wideScale);
    cameraLookAt.set(0, 1.48, 0.05);
  }

  camera.aspect = aspect;
  camera.updateProjectionMatrix();
}

configureCameraForViewport();
cameraCurrentPos.copy(cameraBasePos);
cameraCurrentLook.copy(cameraLookAt);
camera.position.copy(cameraCurrentPos);
camera.lookAt(cameraCurrentLook);

// 5) Sade, kolay ayarlanabilir ışık kurulumu (src/lights.js)
setupLights(scene, { mobile: isMobileViewport(), renderer });

// 6) İsviçre Stüdyo Beton Zemin
let floorTexture = null; // fontlar yüklenince boot() içinde çizilir
const floorMaterial = new THREE.MeshStandardMaterial({
  color: '#ecece8',
  roughness: 0.94,
  metalness: 0.0,
});
const floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(38, 38), floorMaterial);
floorMesh.rotation.x = -Math.PI / 2;
floorMesh.position.y = 0;
floorMesh.receiveShadow = true;
scene.add(floorMesh);

// 7) Fizik dünyası + stüdyo vinci + 12 karton kutu
const physics = new PhysicsWorld({
  onImpact: (speed, pitch, boxToBox) => {
    sound.playImpact(speed, pitch, boxToBox);
  },
});

const crane = new StudioCrane({
  scene,
  world: physics.world,
  mobile: isMobileViewport(),
  onClank: (strength) => sound.playClank(strength),
  onWhoosh: (strength) => sound.playWhoosh(strength),
});

const sharedBumpMap = createKraftBumpMap();
sharedBumpMap.channel = 1; // kutu yüzleri atlas kullanır; kabartma orijinal UV'den (uv1) okunur
const entriesById = new Map();
const allBoxMeshes = [];

// Kutular kare kare kurulur: yükleyici akar, telefon donmaz
async function buildBoxes() {
  for (let index = 0; index < allBoxesData.length; index++) {
  const boxData = allBoxesData[index];
  await nextFrame();
  const cardboard = new CardboardBox(boxData, index, sharedBumpMap, maxAnisotropy);
  scene.add(cardboard.group);

  const entry = physics.addBox(cardboard, new THREE.Vector3(0, 10 + index, 0), 0);
  entriesById.set(boxData.id, entry);
  allBoxMeshes.push(...cardboard.interactiveMeshes);

  if (!boxData.dolgu) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'sr-box-btn';
    btn.textContent = `${boxData.baslik || boxData.etiket} kutusunu aç`;
    btn.addEventListener('click', () => {
      sound.unlock();
      openBoxWithCrane(entry);
    });
    srBoxNav.appendChild(btn);
  }
  // gizli başlar; şelale sırası gelince görünür
  physics.setBodyActive(entry, false);
  // dokuları şimdi GPU'ya yükle: düşüş anında takılma olmasın
  for (const tex of cardboard.gpuTextures()) renderer.initTexture(tex);
  setLoad(0.38 + ((index + 1) / allBoxesData.length) * 0.5);
  }
}

// Fontlar zaman aşımından sonra gelirse dokuları bir kez yeniden çiz
function refreshFontTextures() {
  const nextFloor = createStudioFloorTexture(site, maxAnisotropy);
  floorMaterial.map = nextFloor;
  floorMaterial.needsUpdate = true;
  if (floorTexture) floorTexture.dispose();
  floorTexture = nextFloor;
  for (const entry of physics.entries) {
    entry.box.refreshTextures();
  }
}

async function loadFonts() {
  const showNum = () => document.body.classList.add('fonts-ok');
  if (!document.fonts) {
    showNum();
    return true;
  }
  document.fonts.load('800 64px "Archivo"', '0123456789%').then(showNum, showNum);
  setTimeout(showNum, 1200);
  const fams = ['800 64px "Archivo"', '400 20px "Archivo"', '500 22px "IBM Plex Mono"', '400 22px "IBM Plex Mono"'];
  let done = 0;
  const all = Promise.all(
    fams.map((f) =>
      document.fonts
        .load(f, 'AaİşğÜ0')
        .catch(() => {})
        .finally(() => setLoad(0.04 + (++done / fams.length) * 0.24))
    )
  );
  return Promise.race([all.then(() => true), wait(2500).then(() => false)]);
}

// 8) Koreografili şelale düşüş planı (kutular birbirinin üstüne düşüp organik yığın kurar!)
function getCascadePlan(mobile) {
  if (mobile) {
    // Mobilde sıkı, katmanlı, birbirine çarpıp üst üste oturan 12 kutuluk kule yığını
    return [
      // Dalga 1: Arka taban dolgu kutuları
      { id: 'dolgu-shader', x: -1.4, z: -1.55, y: 5.6, delay: 0, yaw: 0.14 },
      { id: 'dolgu-kamera', x: 0.15, z: -1.65, y: 6.0, delay: 90, yaw: -0.1 },
      { id: 'dolgu-mesh', x: 1.55, z: -1.45, y: 5.8, delay: 170, yaw: 0.2 },
      // Dalga 2: Ön & orta ana bilgi kutuları (birbirine değip sekerek yerleşir)
      { id: 'hakkimda', x: -1.35, z: -0.15, y: 6.4, delay: 290, yaw: 0.18 },
      { id: 'projeler', x: 1.05, z: -0.1, y: 6.8, delay: 400, yaw: -0.12 },
      { id: 'dolgu-vektor', x: -1.6, z: 1.25, y: 6.5, delay: 500, yaw: 0.3 },
      { id: 'iletisim', x: -0.15, z: 1.2, y: 7.0, delay: 610, yaw: -0.16 },
      { id: 'dolgu-isik', x: 1.5, z: 1.2, y: 6.8, delay: 710, yaw: 0.24 },
      // Dalga 3: İkinci kat! Alt kutuların üstüne fiziksel olarak düşüp yığın kurarlar
      { id: 'webgl', x: -0.9, z: -0.95, y: 7.4, delay: 840, yaw: -0.22 },
      { id: 'fizik', x: 1.05, z: -0.85, y: 7.8, delay: 960, yaw: 0.19 },
      { id: 'dolgu-piksel', x: -1.1, z: 0.75, y: 7.5, delay: 1060, yaw: -0.32 },
      // Final tacı: Mat siyah "HANGİ MODEL?" en tepeden yığının üstüne iner!
      { id: 'model', x: 0.35, z: 0.45, y: 8.2, delay: 1200, yaw: 0.28 },
    ];
  }

  // Masaüstünde 3 dalgalı, arkadan öne ve yukarı doğru canlı fiziksel şelale
  return [
    // Dalga 1: Arka ve yan temel dolgu kutuları
    { id: 'dolgu-shader', x: -3.15, z: -1.65, y: 5.8, delay: 0, yaw: 0.18 },
    { id: 'dolgu-kamera', x: -1.05, z: -1.85, y: 6.1, delay: 80, yaw: -0.12 },
    { id: 'dolgu-mesh', x: 1.15, z: -1.8, y: 5.9, delay: 160, yaw: 0.15 },
    { id: 'dolgu-vektor', x: 3.15, z: -1.55, y: 6.2, delay: 240, yaw: -0.24 },
    // Dalga 2: Ön sahne ana bilgi kutuları (hafif yan temasa girip canlı sekme yapar)
    { id: 'hakkimda', x: -2.6, z: 0.05, y: 6.5, delay: 360, yaw: 0.2 },
    { id: 'projeler', x: -0.2, z: -0.15, y: 6.9, delay: 470, yaw: -0.1 },
    { id: 'iletisim', x: 2.35, z: 0.1, y: 6.7, delay: 580, yaw: -0.18 },
    { id: 'dolgu-isik', x: -3.3, z: 1.35, y: 6.4, delay: 670, yaw: 0.35 },
    { id: 'dolgu-piksel', x: 3.35, z: 1.25, y: 6.6, delay: 760, yaw: -0.28 },
    // Dalga 3: İkinci kat yığın (diğer kutuların üstüne düşüp gerçekçi piramit kurar!)
    { id: 'webgl', x: -1.55, z: -0.95, y: 7.5, delay: 890, yaw: -0.16 },
    { id: 'fizik', x: 1.35, z: -0.85, y: 7.8, delay: 1010, yaw: 0.22 },
    // Final tacı: Mat siyah "HANGİ MODEL?" yığının tam orta-ön tepesine düşer
    { id: 'model', x: 0.1, z: 0.72, y: 8.3, delay: 1160, yaw: 0.3 },
  ];
}

let dropTimers = [];

function clearDropTimers() {
  dropTimers.forEach((id) => clearTimeout(id));
  dropTimers = [];
}

let booted = false;

function startCascadeDrop({ silent = false } = {}) {
  if (!booted) return;
  clearDropTimers();
  crane.retractForDrop();

  if (openEntry || pickingEntry) {
    closeOpenBox(true);
  }
  if (!silent) {
    sound.playClickTick();
  }

  const mobile = isMobileViewport();
  const plan = getCascadePlan(mobile);
  const b = physics.bounds;

  // Tüm kutuları geçici olarak gizleyip sırayla yukarıdan bırak
  for (const entry of physics.entries) {
    if (entry.locked) physics.unlockBody(entry);
    physics.setBodyActive(entry, false);
  }

  plan.forEach((step, idx) => {
    const entry = entriesById.get(step.id);
    if (!entry) return;

    const launch = () => {
      const padX = entry.box.w * 0.52;
      const padZ = entry.box.d * 0.52;
      const jitterX = reducedMotion ? 0 : (Math.random() - 0.5) * 0.18;
      const jitterZ = reducedMotion ? 0 : (Math.random() - 0.5) * 0.18;
      const sx = THREE.MathUtils.clamp(step.x + jitterX, b.minX + padX, b.maxX - padX);
      const sz = THREE.MathUtils.clamp(step.z + jitterZ, b.minZ + padZ, b.maxZ - padZ);
      const sy = reducedMotion ? entry.box.h * 0.5 + 0.04 + (idx >= 9 ? 1.25 : 0) : step.y;

      entry.body.position.set(sx, sy, sz);
      entry.body.quaternion.setFromEuler(
        reducedMotion ? 0 : (Math.random() - 0.5) * 0.22,
        step.yaw + (reducedMotion ? 0 : (Math.random() - 0.5) * 0.18),
        reducedMotion ? 0 : (Math.random() - 0.5) * 0.22
      );
      entry.body.velocity.set(
        reducedMotion ? 0 : (Math.random() - 0.5) * 0.45,
        reducedMotion ? 0 : -2.6,
        reducedMotion ? 0 : (Math.random() - 0.5) * 0.45
      );
      entry.body.angularVelocity.set(
        reducedMotion ? 0 : (Math.random() - 0.5) * 1.4,
        reducedMotion ? 0 : (Math.random() - 0.5) * 1.6,
        reducedMotion ? 0 : (Math.random() - 0.5) * 1.4
      );
      entry.body.force.setZero();
      entry.body.torque.setZero();

      physics.setBodyActive(entry, true);
      entry.box.group.position.set(sx, sy, sz);
      entry.box.group.quaternion.set(
        entry.body.quaternion.x,
        entry.body.quaternion.y,
        entry.body.quaternion.z,
        entry.body.quaternion.w
      );
    };

    if (reducedMotion) {
      launch();
    } else {
      dropTimers.push(setTimeout(launch, step.delay));
    }
  });

  // Şelale oturduktan sonra mekanik vinç yukarıdan zarifçe iner
  dropTimers.push(
    setTimeout(() => {
      crane.descendToHome();
    }, reducedMotion ? 120 : 1550)
  );
}

// 9) Boyutlandırma ve dinamik görünmez duvar güncellemesi
// PERFORMANS: piksel oranı telefonda en fazla 1.5; FPS düşerse kendiliğinden kısılır
let dpr = 0;
let dprMax = 2;
let dprMin = 1;
const perf = { acc: 0, n: 0, slow: 0, fast: 0, raised: 0 };
function perfSample(raw) {
  // kısılmış / arka plandaki sekme ölçümü bozmasın
  if (!booted || raw <= 0 || raw > 0.1 || document.hidden) return;
  perf.acc += raw;
  perf.n++;
  if (perf.acc < 1) return;
  const fps = perf.n / perf.acc;
  perf.acc = 0;
  perf.n = 0;
  if (fps < 48) {
    perf.slow++;
    perf.fast = 0;
  } else if (fps > 57) {
    perf.fast++;
    perf.slow = 0;
  } else {
    perf.slow = 0;
    perf.fast = 0;
  }
  if (perf.slow >= 2 && dpr > dprMin) {
    dpr = Math.max(dprMin, +(dpr - 0.25).toFixed(2));
    renderer.setPixelRatio(dpr);
    perf.slow = 0;
  } else if (perf.fast >= 8 && dpr < dprMax && perf.raised < 1) {
    dpr = Math.min(dprMax, +(dpr + 0.25).toFixed(2));
    renderer.setPixelRatio(dpr);
    perf.raised++;
    perf.fast = 0;
  }
}

function handleResize() {
  const w = window.innerWidth;
  const h = Math.max(1, window.innerHeight);
  const mobile = isMobileViewport();
  dprMax = Math.min(window.devicePixelRatio || 1, mobile || isCoarsePointer ? 1.5 : 2);
  dprMin = Math.min(dprMax, mobile || isCoarsePointer ? 0.9 : 1);
  dpr = dpr === 0 ? dprMax : THREE.MathUtils.clamp(dpr, dprMin, dprMax);

  renderer.setPixelRatio(dpr);
  renderer.setSize(w, h, false);

  configureCameraForViewport();
  crane.configureForViewport(mobile);
  physics.updateBoundsFromCamera(camera);
  updateHintCopy();
  syncSoundButton();
}

handleResize();
window.addEventListener('resize', handleResize);

// 10) Kart arayüzü & vinçle kutu aç/kapat + dolgu kutu zıplatma
let openEntry = null;
let pickingEntry = null;
let cardRevealTimer = null;

const cardOverlay = new CardOverlay({
  onRequestClose: () => closeOpenBox(),
});

function hopFillerBox(entry) {
  if (!entry || entry.locked || !entry.active) return;
  const m = entry.body.mass;
  entry.body.applyImpulse(
    new CANNON.Vec3((Math.random() - 0.5) * 3.2 * m, 7.2 * m, (Math.random() - 0.5) * 3.2 * m)
  );
  entry.body.angularVelocity.set(
    (Math.random() - 0.5) * 6,
    (Math.random() - 0.5) * 5,
    (Math.random() - 0.5) * 6
  );
  sound.playWhoosh(0.45);
  sound.playImpact(2.4, entry.box.pitch, true);
}

function openBoxWithCrane(entry) {
  if (!entry || !entry.active) return;
  if (entry.box.data.dolgu) {
    hopFillerBox(entry);
    return;
  }
  if (openEntry === entry || pickingEntry === entry) return;
  if (openEntry) {
    closeOpenBox(true);
  }

  pickingEntry = entry;
  hintWrapEl.classList.add('is-quiet');
  setHoverTarget(null);

  physics.lockBody(entry);

  crane.startPickSequence(entry, {
    reducedMotion,
    onGrabbed: () => {
      sound.playImpact(2.6, entry.box.pitch, false);
    },
    onLifted: () => {
      if (pickingEntry !== entry) return;
      pickingEntry = null;
      openEntry = entry;

      openedIds.add(entry.box.data.id);
      syncMetaCounter();

      entry.box.beginOpen(entry.box.group.position, entry.box.group.quaternion, camera.position);
      sound.playOpen(entry.box.pitch);

      clearTimeout(cardRevealTimer);
      const delay = reducedMotion ? 0 : 210;
      cardRevealTimer = setTimeout(() => {
        if (openEntry === entry) {
          cardOverlay.show(entry.box.data);
        }
      }, delay);
    },
  });
}

function closeOpenBox(immediate = false) {
  clearTimeout(cardRevealTimer);

  if (pickingEntry) {
    const p = pickingEntry;
    pickingEntry = null;
    crane.cancelPick();
    physics.unlockBody(p);
  }

  if (!openEntry) return;
  const closing = openEntry;
  openEntry = null;

  cardOverlay.hide();
  closing.box.beginClose();
  if (!immediate) {
    sound.playClose(closing.box.pitch);
  }

  if (immediate || reducedMotion) {
    closing.box.openProgress = 0;
    closing.box.isOpen = false;
    closing.box.isTransitioning = false;
    physics.unlockBody(closing);
  }
}

btnReset.addEventListener('click', () => {
  sound.unlock();
  startCascadeDrop({ silent: false });
});

window.addEventListener('keydown', (e) => {
  if ((e.key === 'r' || e.key === 'R') && !e.metaKey && !e.ctrlKey && !e.altKey) {
    if (document.activeElement && ['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) {
      return;
    }
    sound.unlock();
    startCascadeDrop({ silent: false });
  }
});

// Açılış: fontlar → zemin → kutular → shader derleme → yükleyici kalkar → şelale
async function boot() {
  setLoad(0.04);
  const fontsOk = await loadFonts();
  await nextFrame();
  floorTexture = createStudioFloorTexture(site, maxAnisotropy);
  floorMaterial.map = floorTexture;
  floorMaterial.color.set('#ffffff');
  floorMaterial.needsUpdate = true;
  renderer.initTexture(floorTexture);
  renderer.initTexture(sharedBumpMap);
  setLoad(0.38);

  await buildBoxes();

  // shader'ları arka planda derle (gizli kutular + kartlar dahil)
  for (const entry of physics.entries) {
    entry.box.group.visible = true;
    entry.box.cardMesh.visible = true;
  }
  try {
    await renderer.compileAsync(scene, camera);
  } catch {
    renderer.compile(scene, camera);
  }
  for (const entry of physics.entries) {
    entry.box.cardMesh.visible = false;
    entry.box.group.visible = entry.active;
  }
  setLoad(1);
  if (!fontsOk && document.fonts) document.fonts.ready.then(refreshFontTextures);

  await wait(520);
  booted = true;
  loaderEl.classList.add('is-leaving');
  document.body.classList.add('is-ready');
  startCascadeDrop({ silent: true });
  setTimeout(() => loaderEl.remove(), 1000);
}
boot();

// 11) Sürükleme, fırlatma, vinç tutma ve tıklayarak açma
const raycaster = new THREE.Raycaster();
const pointerNdc = new THREE.Vector2();
const boxDragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -1.65);
const clawDragPlane = new THREE.Plane();
const planeHit = new THREE.Vector3();
const camWorldDir = new THREE.Vector3();

let hoverTarget = null;
let clawCandidateEntry = null;
let pointerNormX = 0;
let pointerNormY = 0;
let activePointer = null;

function updatePointerNdc(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
  pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  pointerNormX = pointerNdc.x;
  pointerNormY = pointerNdc.y;
}

function raycastScene(clientX, clientY) {
  updatePointerNdc(clientX, clientY);
  raycaster.setFromCamera(pointerNdc, camera);
  const targets = [...crane.interactiveMeshes, ...allBoxMeshes];
  const hits = raycaster.intersectObjects(targets, false);
  for (const hit of hits) {
    if (hit.object.userData.claw) {
      return { kind: 'claw', point: hit.point };
    }
    const boxId = hit.object.userData.boxId;
    const entry = entriesById.get(boxId);
    if (entry && entry.active) {
      return { kind: 'box', entry, point: hit.point };
    }
  }
  return null;
}

function positionHoverTag(clientX, clientY) {
  const x = Math.min(window.innerWidth - 235, clientX + 18);
  const y = Math.max(16, clientY - 40);
  hoverTag.style.transform = `translate3d(${x}px, ${y}px, 0)`;
}

function setHoverTarget(next, clientX = 0, clientY = 0) {
  if (hoverTarget?.kind === 'box' && hoverTarget.entry !== next?.entry) {
    hoverTarget.entry.box.setHovered(false);
  }
  hoverTarget = next;

  if (!next || openEntry || pickingEntry || isCoarsePointer) {
    canvas.classList.remove('is-hovering');
    hoverTag.classList.remove('is-visible');
    return;
  }

  canvas.classList.add('is-hovering');
  if (next.kind === 'claw') {
    hoverTagCode.textContent = 'VİNÇ-01';
    hoverTagTitle.textContent = 'PENÇE';
    hoverTagAction.textContent = 'Tut / Tıkla';
  } else if (next.kind === 'grab') {
    hoverTagCode.textContent = next.entry.box.data.kod || 'PKG';
    hoverTagTitle.textContent = next.entry.box.data.etiket || next.entry.box.data.baslik;
    hoverTagAction.textContent = 'Bırak: Kap';
  } else if (next.entry.box.data.dolgu) {
    hoverTagCode.textContent = next.entry.box.data.kod || 'REF';
    hoverTagTitle.textContent = next.entry.box.data.etiket;
    hoverTagAction.textContent = 'Zıplat / Fırlat';
  } else {
    next.entry.box.setHovered(true);
    hoverTagCode.textContent = next.entry.box.data.kod || 'PKG';
    hoverTagTitle.textContent = next.entry.box.data.etiket || next.entry.box.data.baslik;
    hoverTagAction.textContent = 'Vinçle aç';
  }

  hoverTag.classList.add('is-visible');
  positionHoverTag(clientX, clientY);
}

canvas.addEventListener('pointerdown', (e) => {
  if (e.button !== 0 && e.pointerType === 'mouse') return;
  if (openEntry || pickingEntry) return;

  sound.unlock();
  const hit = raycastScene(e.clientX, e.clientY);
  if (!hit) return;

  if (hit.kind === 'claw') {
    camera.getWorldDirection(camWorldDir);
    clawDragPlane.setFromNormalAndCoplanarPoint(camWorldDir, crane.group.position);
    activePointer = {
      kind: 'claw',
      pointerId: e.pointerId,
      pointerType: e.pointerType,
      downX: e.clientX,
      downY: e.clientY,
      startedDrag: false,
      targetPos: crane.group.position.clone(),
    };
  } else {
    const { entry } = hit;
    const liftY = Math.max(1.75, entry.body.position.y + 0.95);
    boxDragPlane.constant = -liftY;

    const target = new THREE.Vector3(entry.body.position.x, liftY, entry.body.position.z);
    const offset = new THREE.Vector3();
    updatePointerNdc(e.clientX, e.clientY);
    raycaster.setFromCamera(pointerNdc, camera);
    if (raycaster.ray.intersectPlane(boxDragPlane, planeHit)) {
      offset.set(entry.body.position.x - planeHit.x, 0, entry.body.position.z - planeHit.z);
    }

    activePointer = {
      kind: 'box',
      pointerId: e.pointerId,
      pointerType: e.pointerType,
      entry,
      downX: e.clientX,
      downY: e.clientY,
      startedDrag: false,
      liftY,
      dragOffset: offset,
      targetPos: target,
      history: [{ x: target.x, z: target.z, t: performance.now() }],
    };
  }

  try {
    canvas.setPointerCapture(e.pointerId);
  } catch {
    // ignore
  }
});

canvas.addEventListener('pointermove', (e) => {
  if (activePointer && e.pointerId === activePointer.pointerId) {
    const dist = Math.hypot(e.clientX - activePointer.downX, e.clientY - activePointer.downY);
    const dragThreshold = activePointer.pointerType === 'touch' ? 12 : 7;

    if (!activePointer.startedDrag && dist > dragThreshold) {
      activePointer.startedDrag = true;
      hintWrapEl.classList.add('is-quiet');
      setHoverTarget(null);
      canvas.classList.add('is-dragging');
      if (activePointer.kind === 'claw') {
        crane.beginUserDrag();
      } else {
        sound.playGrab(activePointer.entry.box.pitch);
      }
    }

    if (activePointer.startedDrag) {
      updatePointerNdc(e.clientX, e.clientY);
      raycaster.setFromCamera(pointerNdc, camera);

      if (activePointer.kind === 'claw') {
        if (raycaster.ray.intersectPlane(clawDragPlane, planeHit)) {
          const b = physics.bounds;
          planeHit.x = THREE.MathUtils.clamp(planeHit.x, b.minX + 0.5, b.maxX - 0.5);
          planeHit.y = THREE.MathUtils.clamp(planeHit.y, 0.75, crane.home.y - 1.0);
          planeHit.z = THREE.MathUtils.clamp(planeHit.z, b.minZ + 0.5, b.maxZ - 0.5);
          activePointer.targetPos.copy(planeHit);
        }
        if (clawCandidateEntry && !isCoarsePointer) {
          setHoverTarget({ kind: 'grab', entry: clawCandidateEntry }, e.clientX, e.clientY);
        } else {
          hoverTag.classList.remove('is-visible');
        }
      } else if (raycaster.ray.intersectPlane(boxDragPlane, planeHit)) {
        const b = physics.bounds;
        const margin = 0.6;
        const tx = THREE.MathUtils.clamp(
          planeHit.x + activePointer.dragOffset.x,
          b.minX + margin,
          b.maxX - margin
        );
        const tz = THREE.MathUtils.clamp(
          planeHit.z + activePointer.dragOffset.z,
          b.minZ + margin,
          b.maxZ - margin
        );

        activePointer.targetPos.set(tx, activePointer.liftY, tz);

        const now = performance.now();
        activePointer.history.push({ x: tx, z: tz, t: now });
        while (activePointer.history.length > 10 && now - activePointer.history[0].t > 110) {
          activePointer.history.shift();
        }
      }
    }
    return;
  }

  if (!isCoarsePointer && !openEntry && !pickingEntry) {
    const hit = raycastScene(e.clientX, e.clientY);
    setHoverTarget(hit, e.clientX, e.clientY);
  }
});

function finishPointerInteraction(e, cancelled = false) {
  if (!activePointer || e.pointerId !== activePointer.pointerId) return;

  const state = activePointer;
  activePointer = null;
  canvas.classList.remove('is-dragging');

  try {
    if (canvas.hasPointerCapture(e.pointerId)) {
      canvas.releasePointerCapture(e.pointerId);
    }
  } catch {
    // ignore
  }

  if (state.kind === 'claw') {
    if (state.startedDrag) {
      const candidate = crane.findBoxUnderClaw(physics.entries);
      if (clawCandidateEntry) {
        clawCandidateEntry.box.setHovered(false);
        clawCandidateEntry = null;
      }
      crane.endUserDrag();
      hoverTag.classList.remove('is-visible');
      if (candidate && !cancelled) {
        openBoxWithCrane(candidate);
      }
    } else if (!cancelled) {
      crane.clack();
    }
    return;
  }

  if (state.startedDrag) {
    const now = performance.now();
    const samples = state.history.filter((p) => now - p.t <= 120);
    let vx = 0;
    let vz = 0;

    if (samples.length >= 2) {
      const first = samples[0];
      const last = samples[samples.length - 1];
      const dtSec = Math.max(0.016, (last.t - first.t) / 1000);
      vx = (last.x - first.x) / dtSec;
      vz = (last.z - first.z) / dtSec;
    }

    const horizSpeed = Math.hypot(vx, vz);
    const maxThrow = 16.5;
    if (horizSpeed > maxThrow) {
      const scale = maxThrow / horizSpeed;
      vx *= scale;
      vz *= scale;
    }

    const clampedSpeed = Math.min(horizSpeed, maxThrow);
    const vy = clampedSpeed > 1.8 ? THREE.MathUtils.clamp(clampedSpeed * 0.24, 0.5, 3.8) : -0.35;

    state.entry.body.velocity.set(vx, vy, vz);
    state.entry.body.angularVelocity.set(
      THREE.MathUtils.clamp(vz * 0.42, -5.5, 5.5),
      THREE.MathUtils.clamp((vx - vz) * 0.28, -4.5, 4.5),
      THREE.MathUtils.clamp(-vx * 0.42, -5.5, 5.5)
    );
    if (clampedSpeed > 5.5) {
      sound.playWhoosh(Math.min(1, clampedSpeed / 14));
    }
    return;
  }

  if (!cancelled) {
    const endDist = Math.hypot(e.clientX - state.downX, e.clientY - state.downY);
    const clickMax = state.pointerType === 'touch' ? 14 : 9;
    if (endDist <= clickMax) {
      openBoxWithCrane(state.entry);
    }
  }
}

canvas.addEventListener('pointerup', (e) => finishPointerInteraction(e, false));
canvas.addEventListener('pointercancel', (e) => finishPointerInteraction(e, true));
canvas.addEventListener('pointerleave', () => {
  if (!activePointer) setHoverTarget(null);
});

// 12) Ana animasyon döngüsü
let lastFrameTime = performance.now();
let elapsed = 0;
let rafId = null;

const desiredCamPos = new THREE.Vector3();
const desiredLookAt = new THREE.Vector3();
const tmpEuler = new THREE.Euler();
const tmpQuat = new THREE.Quaternion();

function applyDragForce(dt) {
  if (!activePointer || !activePointer.startedDrag) return;

  if (activePointer.kind === 'claw') {
    crane.updateUserDrag(activePointer.targetPos);
    const cand = crane.findBoxUnderClaw(physics.entries);
    if (cand !== clawCandidateEntry) {
      if (clawCandidateEntry) clawCandidateEntry.box.setHovered(false);
      clawCandidateEntry = cand;
      if (clawCandidateEntry) {
        clawCandidateEntry.box.setHovered(true);
        sound.playClickTick();
      }
    }
    return;
  }

  const { entry, targetPos } = activePointer;
  const body = entry.body;

  const dx = targetPos.x - body.position.x;
  const dy = targetPos.y - body.position.y;
  const dz = targetPos.z - body.position.z;

  const gain = 14.5;
  const maxSpeed = 16.5;
  let vx = dx * gain;
  let vy = dy * 13.0;
  let vz = dz * gain;

  const spd = Math.hypot(vx, vy, vz);
  if (spd > maxSpeed) {
    const s = maxSpeed / spd;
    vx *= s;
    vy *= s;
    vz *= s;
  }

  body.velocity.set(vx, vy, vz);

  tmpQuat.set(body.quaternion.x, body.quaternion.y, body.quaternion.z, body.quaternion.w);
  tmpEuler.setFromQuaternion(tmpQuat, 'YXZ');

  const targetTiltX = THREE.MathUtils.clamp(vz * 0.032, -0.28, 0.28);
  const targetTiltZ = THREE.MathUtils.clamp(-vx * 0.032, -0.28, 0.28);

  const errX = targetTiltX - tmpEuler.x;
  const errZ = targetTiltZ - tmpEuler.z;
  body.angularVelocity.set(
    THREE.MathUtils.lerp(body.angularVelocity.x, errX * 8.5, Math.min(1, dt * 10)),
    body.angularVelocity.y * 0.9,
    THREE.MathUtils.lerp(body.angularVelocity.z, errZ * 8.5, Math.min(1, dt * 10))
  );
}

function animate(now) {
  rafId = requestAnimationFrame(animate);
  const raw = (now - lastFrameTime) / 1000;
  const dt = Math.min(raw, 0.05);
  lastFrameTime = now;
  perfSample(raw);
  tickLoader(dt);
  elapsed += dt;

  applyDragForce(dt);
  physics.step(dt);
  crane.update(dt);

  for (const entry of physics.entries) {
    if (!entry.active) continue;
    const finishedClosing = entry.box.update(dt, reducedMotion);
    if (finishedClosing) {
      physics.unlockBody(entry);
    }
  }

  const mobile = isMobileViewport();
  if (openEntry) {
    const bp = openEntry.box.group.position;
    if (mobile) {
      desiredCamPos.set(bp.x * 0.65, 6.2, bp.z + 5.9);
      desiredLookAt.set(bp.x, 0.45, bp.z + 1.15);
    } else {
      desiredCamPos.set(bp.x + 1.45, 5.2, bp.z + 6.4);
      desiredLookAt.set(bp.x + 1.25, 0.72, bp.z);
    }
  } else if (pickingEntry) {
    const bp = pickingEntry.box.group.position;
    desiredCamPos.set(
      THREE.MathUtils.lerp(cameraBasePos.x, bp.x * 0.45, 0.4),
      cameraBasePos.y * 0.92,
      cameraBasePos.z * 0.92
    );
    desiredLookAt.set(bp.x * 0.35, 1.5, bp.z * 0.35);
  } else {
    const driftX = reducedMotion ? 0 : Math.sin(elapsed * 0.42) * 0.14;
    const driftY = reducedMotion ? 0 : Math.cos(elapsed * 0.34) * 0.07;
    const parallaxX = reducedMotion || isCoarsePointer ? 0 : pointerNormX * 0.42;
    const parallaxZ = reducedMotion || isCoarsePointer ? 0 : pointerNormY * 0.24;

    desiredCamPos.set(
      cameraBasePos.x + driftX + parallaxX,
      cameraBasePos.y + driftY,
      cameraBasePos.z + parallaxZ
    );
    desiredLookAt.copy(cameraLookAt);
  }

  const camLerp = reducedMotion ? 1 : 1 - Math.exp(-dt * 4.6);
  cameraCurrentPos.lerp(desiredCamPos, camLerp);
  cameraCurrentLook.lerp(desiredLookAt, camLerp);
  camera.position.copy(cameraCurrentPos);
  camera.lookAt(cameraCurrentLook);

  renderer.render(scene, camera);
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  } else if (rafId === null) {
    lastFrameTime = performance.now();
    rafId = requestAnimationFrame(animate);
  }
});

rafId = requestAnimationFrame(animate);
