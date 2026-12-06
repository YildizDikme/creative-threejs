import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import * as C from './constants.js';
import { buildTurntable, placeTube } from './turntable.js';
import { createVinyl } from './vinyl.js';
import { buildGroove, mixMono, halfWidth } from './groove.js';
import { Deck } from './audio.js';
// Açılış plağı: sentez yerine hazır şarkı (hızlı açılış). Sentezlenen A yüzü yalnızca yedek.
import songUrl from './assets/first-light-particles.mp3?url';
const DEFAULT_SONG = { title: 'First Light Particles', url: songUrl };

const $ = (id) => document.getElementById(id);
const V3 = THREE.Vector3;
const Y = new V3(0, 1, 0);
const TAU = Math.PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = C.clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const easeIO = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const fmt = (s) => { s = Math.max(0, s); return `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`; };

// ---------------------------------------------------------------- renderer, scene
const canvas = $('stage');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
// PERFORMANS: plak yüzeyi ağır bir shader; piksel oranı telefonda ≤1.5, bilgisayarda ≤2,
// FPS düşerse kendiliğinden kısılır (aşağıda perfSample)
const LOW_POWER = matchMedia('(pointer: coarse)').matches || Math.min(screen.width, screen.height) < 820;
const DPR_MAX = Math.min(devicePixelRatio, LOW_POWER ? 1.5 : 2);
const DPR_MIN = Math.min(DPR_MAX, LOW_POWER ? 0.85 : 1);
let dpr = DPR_MAX;
renderer.setPixelRatio(dpr);
renderer.setSize(innerWidth, innerHeight, false);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x070708);
scene.fog = new THREE.Fog(0x070708, 1.3, 3.4);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.26;

const camera = new THREE.PerspectiveCamera(30, innerWidth / innerHeight, 0.001, 10);

const KEY0 = new V3(-0.55, 1.0, -0.45).normalize();
const RIM0 = new V3(0.8, 0.5, -0.75).normalize();
const key = new THREE.DirectionalLight(0xffe7cf, 3.1);
key.castShadow = true;
key.shadow.mapSize.set(LOW_POWER ? 1024 : 2048, LOW_POWER ? 1024 : 2048);
Object.assign(key.shadow.camera, { left: -0.42, right: 0.42, top: 0.42, bottom: -0.42, near: 0.2, far: 3 });
key.shadow.bias = -0.0003;
key.shadow.normalBias = 0.002;
key.shadow.radius = 4;
const rim = new THREE.DirectionalLight(0xbfd3ff, 1.25);
const ring = new THREE.DirectionalLight(0xffffff, 0);
scene.add(key, key.target, rim, rim.target, ring, ring.target);
scene.add(new THREE.HemisphereLight(0x2c3036, 0x050505, 0.25));

const tt = buildTurntable();
scene.add(tt.group);
const vinyl = createVinyl();
scene.add(vinyl.group);
const deck = new Deck();

// ---------------------------------------------------------------- state
const S = {
  motor: false, speed: 33, wp: 0, platAng: 0, cutSpin: false,
  wr: 0, phi: 0, hand: null,
  arm: { mode: 'rest', a: C.A_REST, av: 0, lift: C.LIFT_REST, target: C.A_REST, vy: 0, queue: [] },
  needle: { n: 0, free: false, q: [0, 0], skipCool: 0, lockTurn: -1, skips: [] },
  skid: null, skidRate: 0, scratches: [],
  groove: null, song: null,
  zoom: 0, zoomT: 0, azOff: 0, elOff: 0, hoverX: 0, hoverS: 0,
  cut: null, recLift: 0, recAnim: null,
  busy: true, audioJump: false, playingFor: 0, slowFor: 0, strobeA: 0, strobeB: 0, time: 0,
  src: 'tape', read: null, readT: 0,
  flags: { started: false, scratched: false, zoomed: false, slow: false, pressed: false, damagedAt: -1, stuck: false, groove: false },
};
const waiters = [];
const until = (cond) => new Promise((res) => waiters.push({ cond, res }));

// ---------------------------------------------------------------- record helpers
function toLocal(x, z) {
  const c = Math.cos(S.phi), s = Math.sin(S.phi);
  return [x * c - z * s, x * s + z * c];
}
const playing = () => S.arm.mode === 'play' && !S.needle.free;
const musicTime = () => (S.groove ? (S.needle.n - S.groove.nL) / C.RPS_CUT : 0);

function setNeedlePose() {
  const g = S.groove, A = S.arm;
  A.a = C.alphaForR(g.rOfN(S.needle.n));
  const [sx, sz] = C.stylusXZ(A.a);
  S.phi += C.wrapPi(C.angOf(sx, sz) - TAU * S.needle.n - S.phi);
}

function dropIntoGroove(amp) {
  const A = S.arm, N = S.needle, g = S.groove;
  A.mode = 'play';
  A.lift = 0;
  A.av = 0;
  N.free = false;
  const [sx, sz] = C.stylusXZ(A.a);
  const r = Math.hypot(sx, sz);
  let aLoc = ((C.angOf(sx, sz) - S.phi) / TAU) % 1;
  if (aLoc < 0) aLoc += 1;
  let n;
  if (r >= C.R_START) n = aLoc;
  else if (r <= g.rOfN(g.nLock) + 1e-5) n = Math.ceil(g.nLock) + aLoc;
  else {
    n = Math.round(g.nOfR(r) - aLoc) + aLoc;
    if (n < 0) n += 1;
  }
  N.n = n;
  N.lockTurn = -1;
  setNeedlePose();
  N.q = toLocal(...C.stylusXZ(A.a));
  S.audioJump = true;
  if (amp) deck.thump(amp);
}

function addScratch(p, q, depth, deep, width) {
  S.scratches.push({ x0: p[0], z0: p[1], x1: q[0], z1: q[1], depth, deep });
  vinyl.scratch(p[0], p[1], q[0], q[1], depth, width || (deep ? 2.6 : 1.3));
}
function addGouge(q, depth, deep, back = 0) {
  const r = Math.hypot(q[0], q[1]);
  const th = Math.atan2(-q[1], q[0]) - back;
  const cx = r * Math.cos(th), cz = -r * Math.sin(th);
  const dx = (cx / r) * 0.0009, dz = (cz / r) * 0.0009;
  addScratch([cx - dx, cz - dz], [cx + dx, cz + dz], depth, deep, deep ? 2.8 : 2);
}
function segX(p, q, s) {
  const d1x = q[0] - p[0], d1z = q[1] - p[1];
  const d2x = s.x1 - s.x0, d2z = s.z1 - s.z0;
  const den = d1x * d2z - d1z * d2x;
  if (Math.abs(den) < 1e-14) return false;
  const ex = s.x0 - p[0], ez = s.z0 - p[1];
  const t = (ex * d2z - ez * d2x) / den;
  const u = (ex * d1z - ez * d1x) / den;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1;
}

// ---------------------------------------------------------------- arm moves
function autoTo(alpha, end, delay = 0) {
  const A = S.arm;
  const wasDown = A.mode === 'play';
  A.mode = 'auto';
  A.av = 0;
  const dist = Math.abs(alpha - A.a);
  A.queue = [
    { k: 'wait', d: delay },
    { k: 'lift', to: C.LIFT_CUE, d: wasDown ? 0.3 : 0.2 },
    { k: 'swing', to: alpha, d: 0.45 + dist * 1.6 },
    { k: end === 'rest' ? 'rest' : 'lower', d: 0.35 },
  ];
  if (wasDown) deck.click(0.12, 0.0008);
}
function stepAuto(dt) {
  const A = S.arm;
  const s = A.queue[0];
  if (!s) { A.mode = 'rest'; return; }
  s.t = (s.t || 0) + dt;
  const f = s.d ? C.clamp(s.t / s.d, 0, 1) : 1;
  if (s.k === 'lift') { if (s.from == null) s.from = A.lift; A.lift = lerp(s.from, s.to, easeOut(f)); }
  else if (s.k === 'swing') { if (s.from == null) s.from = A.a; A.a = lerp(s.from, s.to, easeIO(f)); }
  else if (s.k === 'rest') { if (s.from == null) s.from = A.lift; A.lift = lerp(s.from, C.LIFT_REST, easeOut(f)); }
  else if (s.k === 'lower') { A.mode = 'cue'; A.queue = []; return; }
  if (f >= 1) {
    A.queue.shift();
    if (s.k === 'rest') { A.mode = 'rest'; A.queue = []; }
  }
}
const leadInAlpha = () => C.alphaForR(C.R_START - 0.0006);

function releaseArm() {
  const A = S.arm;
  const r = C.rForAlpha(A.a);
  const speed = Math.abs(A.av) * C.ARM_L;
  if (A.a < C.A_REST + 0.09 || r > C.R_EDGE - 0.0008) { autoTo(C.A_REST, 'rest'); return; }
  if (speed > 0.3) {
    // a hand can throw a 12 g arm only so fast: past ~0.55 m/s at the stylus the bearing and the wrist give
    const vmax = 0.55 / C.ARM_L;
    if (Math.abs(A.av) > vmax) A.av = Math.sign(A.av) * vmax;
    A.mode = 'fall'; A.vy = 0; return;
  }
  A.mode = 'cue';
}

function startSkid() {
  const A = S.arm;
  A.mode = 'skid';
  A.lift = 0;
  const q = toLocal(...C.stylusXZ(A.a));
  addGouge(q, 0.7, false);
  S.skid = { q, t: 0 };
  S.flags.damagedAt = S.time;
  deck.thump(0.9);
}
function stepSkid(dt) {
  const A = S.arm;
  A.av *= Math.exp(-dt / 0.06);
  A.a = C.clamp(A.a + A.av * dt, C.A_REST + 0.09, C.A_INNER);
  S.phi += S.wr * dt;
  const q = toLocal(...C.stylusXZ(A.a));
  const vr = Math.abs(A.av) * C.ARM_L;
  addScratch(S.skid.q, q, Math.min(1, 0.25 + vr), false);
  const g = S.groove;
  const pitch = g ? g.pitchOfN(g.nOfR(C.rForAlpha(A.a))) : 0.001;
  S.skidRate = Math.min(2500, vr / pitch + 60);
  S.skid.q = q;
  S.skid.t += dt;
  if (vr < 0.012 || S.skid.t > 0.7) {
    S.skidRate = 0;
    addGouge(q, 1, true, 0.035); // where it bit in, just behind the stylus
    dropIntoGroove(0.12);
  }
}

function nudge() {
  if (!playing()) return;
  S.needle.n += 2.3;
  setNeedlePose();
  S.needle.q = toLocal(...C.stylusXZ(S.arm.a));
  S.needle.skips = [];
  S.flags.stuck = false;
  S.audioJump = true;
  deck.thump(0.18);
}

// ---------------------------------------------------------------- physics
function step(dt) {
  S.time += dt;
  // platter: torque-limited motor, brake when off
  const target = S.motor || S.cutSpin ? -(S.speed === 45 && !S.cutSpin ? C.W45 : C.W33) : 0;
  if (S.motor || S.cutSpin) S.wp += C.clamp((target - S.wp) * 9, -7, 7) * dt;
  else { const b = 1.7 * dt; S.wp = Math.abs(S.wp) <= b ? 0 : S.wp - Math.sign(S.wp) * b; }
  S.platAng += S.wp * dt;

  // record: held by the hand, or carried by the mat's friction
  if (S.recLift > 0.0004) S.wr *= Math.exp(-dt * 10);
  else if (S.hand) S.wr = C.clamp((S.hand.phi - S.phi) * 42, -70, 70);
  else S.wr += (S.wp - S.wr) * (1 - Math.exp(-dt * 14));

  const A = S.arm;
  switch (A.mode) {
    case 'rest':
      A.a += (C.A_REST - A.a) * (1 - Math.exp(-dt * 12));
      A.lift += (C.LIFT_REST - A.lift) * (1 - Math.exp(-dt * 12));
      break;
    case 'held': {
      A.av += ((A.target - A.a) * 420 - A.av * 38) * dt;
      A.a = C.clamp(A.a + A.av * dt, C.A_REST, C.A_INNER);
      A.lift += (C.LIFT_HELD - A.lift) * (1 - Math.exp(-dt * 16));
      break;
    }
    case 'cue':
      A.av *= Math.exp(-dt * 18);
      A.a = C.clamp(A.a + A.av * dt, C.A_REST, C.A_INNER);
      A.lift = Math.max(0, A.lift - Math.max(A.lift * 3.4, 0.0011) * dt);
      if (A.lift <= 0) dropIntoGroove(0.22);
      break;
    case 'fall':
      A.vy += 9.8 * dt;
      A.lift -= A.vy * dt;
      A.a = C.clamp(A.a + A.av * dt, C.A_REST, C.A_INNER);
      if (A.lift <= 0) {
        if (Math.abs(A.av) * C.ARM_L > 0.22) startSkid();
        else dropIntoGroove(0.55);
      }
      break;
    case 'skid': stepSkid(dt); break;
    case 'auto': stepAuto(dt); break;
    case 'play': stepNeedle(dt); break;
  }
  if (A.mode !== 'play' && A.mode !== 'skid') S.phi += S.wr * dt;

  // cutting the lacquer (time-lapse)
  if (S.cut) {
    const c = S.cut;
    c.t += dt;
    const f = C.clamp(c.t / c.T, 0, 1);
    const g = S.groove;
    const r = f >= 1 ? C.R_LOCK - 0.0012 : g.rOfN(g.nLock * f);
    vinyl.uniforms.cutR.value = r;
    vinyl.uniforms.cutGlow.value = f < 1 ? smooth(0, 0.04, f) : Math.max(0, 1 - (c.t - c.T) / 0.6);
    const th = 2.55;
    vinyl.uniforms.cutPt.value.set(r * Math.cos(th), C.REC_Y, -r * Math.sin(th));
    if (f >= 1 && !c.resolved) { c.resolved = true; S.cutSpin = false; c.done(); }
    if (c.t > c.T + 0.6) { vinyl.uniforms.cutGlow.value = 0; S.cut = null; }
  }
  // lifting the record off the spindle / setting a new one down
  if (S.recAnim) {
    const a = S.recAnim;
    a.t += dt;
    const f = C.clamp(a.t / a.T, 0, 1);
    S.recLift = lerp(a.from, a.to, easeIO(f));
    if (f >= 1) { S.recAnim = null; a.done(); }
  }
}

function stepNeedle(dt) {
  const N = S.needle, g = S.groove;
  const dq = (-S.wr * dt) / TAU;
  if (N.free) {
    S.phi += S.wr * dt;
    if (dq > 0) dropIntoGroove(0);
    return;
  }
  N.n += dq;
  if (N.n < 0) { N.n = 0; N.free = true; S.phi += S.wr * dt; return; }
  if (N.n > g.nLock) {
    const turn = Math.floor(N.n - g.nLock);
    if (turn !== N.lockTurn) {
      if (N.lockTurn >= 0) deck.click(0.4, 0.0018, true);
      N.lockTurn = turn;
    }
    if (turn >= 3 && S.motor && !S.hand) { S.motor = false; autoTo(C.A_REST, 'rest', 0.1); return; }
  } else N.lockTurn = -1;
  setNeedlePose();
  N.skipCool -= dt;
  let q = toLocal(...C.stylusXZ(S.arm.a));
  for (const s of S.scratches) {
    if (!segX(N.q, q, s)) continue;
    deck.click(Math.min(0.9, 0.2 + s.depth * 0.7), s.deep ? 0.0014 : 0.0006, s.deep);
    if (s.deep && dq > 0 && N.skipCool <= 0 && N.n < g.nLock) {
      N.n -= 1;
      N.skipCool = 0.3;
      setNeedlePose();
      q = toLocal(...C.stylusXZ(S.arm.a));
      S.audioJump = true;
      N.skips.push(S.time);
      N.skips = N.skips.filter((t) => S.time - t < 8);
      if (N.skips.length >= 2) S.flags.stuck = true;
      break;
    }
  }
  N.q = q;
}

// ---------------------------------------------------------------- camera
const OV = { target: new V3(0.035, 0.0, 0.02), d: 0.86, az: -0.42, el: 0.58 };
// the microscope looks in from outside the record, grooves running across the frame
const MIC = { d: 0.0115, az: 1.3, el: 0.95 };
const camTarget = new V3();
const tipW = new V3();
function lerpAngle(a, b, t) { return a + C.wrapPi(b - a) * t; }
function updateCamera(dt) {
  S.zoom += (S.zoomT - S.zoom) * (1 - Math.exp(-dt * 4.5));
  const z = S.zoom;
  tt.tip.getWorldPosition(tipW);
  const toTip = smooth(0.0, 0.62, z);
  camTarget.copy(OV.target).lerp(tipW, toTip);
  const aspectBoost = Math.max(1, 1.25 / camera.aspect);
  const d = Math.exp(lerp(Math.log(OV.d * aspectBoost), Math.log(MIC.d), easeIO(z)));
  const thS = Math.atan2(-tipW.z, tipW.x);
  const w = smooth(0.18, 0.9, z);
  const az = lerpAngle(OV.az + S.azOff, thS + MIC.az + S.azOff * 0.25, w);
  const el = lerp(OV.el + S.elOff, MIC.el + S.elOff * 0.25, w);
  camera.position.set(
    camTarget.x + d * Math.sin(az) * Math.cos(el),
    camTarget.y + d * Math.sin(el),
    camTarget.z + d * Math.cos(az) * Math.cos(el),
  );
  camera.lookAt(camTarget);
  camera.near = Math.max(0.00004, d * 0.02);
  camera.far = d * 30 + 2.5;
  camera.updateProjectionMatrix();
  S.mag = (OV.d * aspectBoost) / d;
}

// ---------------------------------------------------------------- per-frame pose and uniforms
const tmpQ = new THREE.Quaternion();
const tmpV = new V3();
const radial = new V3();
const tipBase = new V3(0, -C.ARM_H, 0);
function applyPose(dt) {
  tt.armYaw.rotation.y = -S.arm.a;
  tt.armPitch.rotation.z = Math.asin(C.clamp(S.arm.lift / C.ARM_L, -0.3, 0.3));
  vinyl.group.rotation.y = S.phi % TAU;
  vinyl.group.position.y = C.REC_Y + S.recLift;

  // strobe: what the dots look like under 100 Hz light (still when the speed is exact)
  const rps = -S.wp / TAU;
  const drift = (count) => { const d = (rps * count) / 100; return ((d - Math.round(d)) * 100) / count; };
  S.strobeA += drift(180) * dt;
  S.strobeB += drift(133) * dt;
  tt.tA.offset.x = tt.eA.offset.x = -S.strobeA;
  tt.tB.offset.x = tt.eB.offset.x = -S.strobeB;

  // the diamond follows the groove's wiggle at the moment being played
  tt.group.updateMatrixWorld(true);
  let disp = 0;
  if (playing() && S.groove) {
    const g = S.groove;
    const hw = halfWidth(g.pitchOfN(S.needle.n));
    disp = 0.4 * hw * g.waveAt(musicTime());
  }
  const [sx, sz] = C.stylusXZ(S.arm.a);
  radial.set(sx, 0, sz).normalize();
  tt.head.getWorldQuaternion(tmpQ).invert();
  tmpV.copy(radial).applyQuaternion(tmpQ).multiplyScalar(disp);
  tt.tip.position.copy(tipBase).add(tmpV);
  placeTube(tt.cantilever, tt.canBase, tmpV.add(tipBase).add(new V3(0, 0.0004, 0)));

  const on = (m, v) => { m.material.emissiveIntensity = v; };
  on(tt.leds.power, S.motor ? 3 : 0.0);
  on(tt.leds.s33, S.speed === 33 ? 2.5 : 0);
  on(tt.leds.s45, S.speed === 45 ? 2.5 : 0);
  tt.startBtn.position.y = tt.startBtn.userData.restY - (S.pressT > S.time ? 0.0015 : 0);
}

const keyDir = new V3();
const rimDir = new V3();
const ringDir = new V3();
const a0 = new V3(), a1 = new V3(), h0 = new V3(), h1 = new V3();
function updateUniforms(dt) {
  S.hoverS += (S.hoverX - S.hoverS) * (1 - Math.exp(-dt * 2.5));
  keyDir.copy(KEY0).applyAxisAngle(Y, -S.hoverS * 0.75);
  rimDir.copy(RIM0);
  key.position.copy(keyDir).multiplyScalar(1.6);
  rim.position.copy(rimDir).multiplyScalar(1.6);
  const ringK = 1.3 * smooth(0.5, 0.95, S.zoom);
  ring.intensity = ringK;
  ring.position.copy(camera.position);
  ring.target.position.copy(tipW);
  ringDir.subVectors(camera.position, tipW).normalize();

  const u = vinyl.uniforms;
  u.recRot.value.setFromMatrix4(vinyl.group.matrixWorld);
  u.keyDir.value.copy(keyDir);
  u.keyCol.value.copy(key.color).multiplyScalar(key.intensity);
  u.rimDir.value.copy(rimDir);
  u.rimCol.value.copy(rim.color).multiplyScalar(rim.intensity);
  u.ringDir.value.copy(ringDir);
  u.ringCol.value.setRGB(ringK, ringK, ringK);
  const L = C.ARM_L;
  tt.armPitch.localToWorld(a0.set(-0.05, 0, 0));
  tt.armPitch.localToWorld(a1.set(L - 0.046, -0.0015, 0));
  tt.head.localToWorld(h0.set(-0.034, -0.009, 0));
  tt.head.localToWorld(h1.set(-0.004, -0.011, 0));
  u.shA0.value.copy(a0); u.shA1.value.copy(a1);
  u.shH0.value.copy(h0); u.shH1.value.copy(h1);
  u.recY.value = C.REC_Y + S.recLift;
  u.focusPt.value.copy(tipW);
  u.dofAmt.value = 0.03 * smooth(0.6, 1, S.zoom);
}

// ---------------------------------------------------------------- audio link
function sendAudio() {
  if (!deck.node) return;
  const down = playing() && S.recLift < 0.0004;
  const v = down ? -S.wr / C.W33 : 0;
  deck.state(musicTime(), v, down, S.arm.mode === 'skid' ? S.skidRate : 0, S.audioJump);
  S.audioJump = false;
}
function wake() {
  deck.start().catch((e) => console.warn('audio', e));
}

// ---------------------------------------------------------------- input
const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const plane = new THREE.Plane();
function setRay(e) {
  const rect = canvas.getBoundingClientRect();
  ndc.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
}
function rayToY(y) {
  plane.set(Y, -y);
  const p = new V3();
  return ray.ray.intersectPlane(plane, p) ? p : null;
}
function pick(e) {
  setRay(e);
  if (ray.intersectObjects(tt.pick, false).length) return { kind: 'arm' };
  const b = ray.intersectObjects(tt.buttons, false)[0];
  if (b) return { kind: 'button', action: b.object.userData.action };
  if (ray.intersectObject(vinyl.disc, false).length) return { kind: 'record' };
  return { kind: 'none' };
}

const flowV = new V3();
function flowPx(x, z) {
  flowV.set(x, C.REC_Y, z).project(camera);
  return [(flowV.x * 0.5 + 0.5) * innerWidth, (-flowV.y * 0.5 + 0.5) * innerHeight];
}
let drag = null;
canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  wake();
  canvas.setPointerCapture(e.pointerId);
  const h = pick(e);
  if (h.kind === 'arm' && !S.busy) {
    drag = { kind: 'arm', x: e.clientX, y: e.clientY, moved: false };
  } else if (h.kind === 'button') {
    press(h.action);
    drag = null;
  } else if (h.kind === 'record' && S.recLift < 0.0004) {
    const p = rayToY(C.REC_Y);
    drag = { kind: 'record', last: C.angOf(p.x, p.z), x: e.clientX, y: e.clientY };
    // under the microscope the plane mapping is too fine and too grazing: move the surface
    // 1:1 along the groove as it appears on screen (a tangent step of 0.5 mm, projected)
    if (S.zoom > 0.55) {
      const r = Math.max(0.02, Math.hypot(p.x, p.z));
      const k = 0.0005 / r;
      const a = flowPx(p.x, p.z), b = flowPx(p.x + p.z * k, p.z - p.x * k);
      const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy);
      // the eye is magnified, the hand is not: a pixel moves the record as far as it does at ×1
      if (L > 2) drag.micro = { ux: dx / L, uy: dy / L, radPerPx: (0.0005 * S.mag) / L / r };
    }
    S.hand = { phi: S.phi };
    canvas.style.cursor = 'grabbing';
  } else {
    drag = { kind: 'orbit', x: e.clientX, y: e.clientY };
  }
});
canvas.addEventListener('pointermove', (e) => {
  S.hoverX = (e.clientX / innerWidth) * 2 - 1;
  if (!drag) {
    const h = pick(e);
    canvas.style.cursor = h.kind === 'record' ? 'grab' : h.kind === 'arm' || h.kind === 'button' ? 'pointer' : 'default';
    return;
  }
  if (drag.kind === 'arm') {
    if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 4) {
      drag.moved = true;
      const A = S.arm;
      if (A.mode === 'play') deck.click(0.12, 0.0008);
      A.mode = 'held';
      A.target = A.a;
      A.queue = [];
    }
    if (drag.moved) {
      setRay(e);
      const p = rayToY(C.PIVOT_Y);
      if (p) {
        const a = Math.atan2(p.z - C.PIVOT_Z, p.x - C.PIVOT_X);
        S.arm.target = C.clamp(S.arm.a + C.wrapPi(a - S.arm.a), C.A_REST, C.A_INNER);
      }
    }
  } else if (drag.kind === 'record' && drag.micro) {
    const m = drag.micro;
    S.hand.phi += ((e.clientX - drag.x) * m.ux + (e.clientY - drag.y) * m.uy) * m.radPerPx;
    drag.x = e.clientX;
    drag.y = e.clientY;
  } else if (drag.kind === 'record') {
    setRay(e);
    const p = rayToY(C.REC_Y + S.recLift);
    if (p) {
      const ang = C.angOf(p.x, p.z);
      const dist = Math.hypot(p.x, p.z);
      S.hand.phi += C.wrapPi(ang - drag.last) * C.clamp(dist / 0.04, 0, 1);
      drag.last = ang;
    }
  } else if (drag.kind === 'orbit') {
    S.azOff = C.clamp(S.azOff - (e.clientX - drag.x) * 0.004, -1.3, 1.3);
    S.elOff = C.clamp(S.elOff + (e.clientY - drag.y) * 0.003, -0.42, 0.5);
    drag.x = e.clientX;
    drag.y = e.clientY;
  }
});
function endDrag() {
  if (!drag) return;
  if (drag.kind === 'arm') {
    if (drag.moved) releaseArm();
    else if (S.arm.mode === 'play') nudge();
  } else if (drag.kind === 'record') {
    S.hand = null;
    canvas.style.cursor = 'grab';
  }
  drag = null;
}
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);
canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  const k = e.ctrlKey ? 0.012 : 0.0011;
  S.zoomT = C.clamp(S.zoomT - e.deltaY * k, 0, 1);
}, { passive: false });

function press(action) {
  wake();
  if (action === 'start') { S.pressT = S.time + 0.15; startStop(); }
  else if (action === 's33') setSpeed(33);
  else if (action === 's45') setSpeed(45);
  else if (action === 'tape' || action === 'groove') setSource(action);
}
function setSource(v) {
  S.src = v;
  if (v === 'groove') S.flags.groove = true;
  deck.setSource(v === 'groove' ? 1 : 0);
  $('srcTape').setAttribute('aria-pressed', String(v === 'tape'));
  $('srcGroove').setAttribute('aria-pressed', String(v === 'groove'));
  S.readT = musicTime();
}
function setSpeed(v) {
  S.speed = v;
  $('s33').setAttribute('aria-pressed', String(v === 33));
  $('s45').setAttribute('aria-pressed', String(v === 45));
}
function startStop() {
  if (S.busy) return;
  if (!S.motor) {
    S.motor = true;
    S.flags.started = true;
    if (S.arm.mode === 'rest') autoTo(leadInAlpha(), 'play', 0.35);
  } else {
    S.motor = false;
    if (S.arm.mode !== 'rest' && S.arm.mode !== 'held') autoTo(C.A_REST, 'rest');
  }
}

$('start').addEventListener('click', () => press('start'));
$('s33').addEventListener('click', () => press('s33'));
$('s45').addEventListener('click', () => press('s45'));
$('srcTape').addEventListener('click', () => press('tape'));
$('srcGroove').addEventListener('click', () => press('groove'));
$('press').addEventListener('click', () => { wake(); $('file').click(); });
$('file').addEventListener('change', (e) => { const f = e.target.files[0]; if (f) pressFile(f); e.target.value = ''; });
addEventListener('keydown', (e) => {
  if (e.target.closest && e.target.closest('button') && (e.key === ' ' || e.key === 'Enter')) return;
  if (e.key === ' ') { e.preventDefault(); wake(); startStop(); }
  else if (e.key === '3') setSpeed(33);
  else if (e.key === '4' || e.key === '5') setSpeed(45);
  else if (e.key === 'Escape') S.zoomT = 0;
  else if (e.key === 'r' || e.key === 'R') freshCopy();
  else if (e.key === 'g' || e.key === 'G') { wake(); setSource(S.src === 'groove' ? 'tape' : 'groove'); }
});
addEventListener('dragover', (e) => { e.preventDefault(); document.body.classList.add('dragging'); });
addEventListener('dragleave', (e) => { if (e.relatedTarget == null) document.body.classList.remove('dragging'); });
addEventListener('drop', (e) => {
  e.preventDefault();
  document.body.classList.remove('dragging');
  const f = e.dataTransfer.files[0];
  if (f) { wake(); pressFile(f); }
});
addEventListener('resize', () => {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) deck.suspend();
  else { deck.resume(); S.audioJump = true; }
});

// ---------------------------------------------------------------- records
const BUILTIN_LABEL = (song) => ({
  arcTop: 'GROOVE  ·  A RECORD YOU CAN HOLD',
  arcBottom: 'COMPOSED NOTE BY NOTE AND PRESSED IN YOUR BROWSER',
  titleLines: ['STAR ON', 'A STRING'],
  side: 'A',
  tracks: song.tracks.map((t) => ({ name: t.name, time: fmt(t.dur) })),
});
function splitTitle(t) {
  if (t.length <= 13) return [t];
  const mid = t.length / 2;
  let best = -1;
  for (let i = 0; i < t.length; i++) if (t[i] === ' ' && (best < 0 || Math.abs(i - mid) < Math.abs(best - mid))) best = i;
  if (best < 0) return [t];
  return [t.slice(0, best), t.slice(best + 1)];
}
const USER_LABEL = (song) => ({
  arcTop: 'GROOVE  ·  YOUR PRESSING',
  arcBottom: `PRESSED IN YOUR BROWSER  ·  ${new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).toUpperCase()}`,
  titleLines: splitTitle(song.title.toUpperCase()),
  side: 'A',
  tracks: [{ name: song.title, time: fmt(song.duration) }],
});

function installRecord(song) {
  const g = buildGroove(mixMono(song.L, song.R), song.sr);
  S.groove = g;
  S.song = song;
  vinyl.setGroove(g);
  vinyl.clearDamage();
  S.scratches = [];
  S.flags.damagedAt = -1;
  S.flags.stuck = false;
  S.needle.skips = [];
  vinyl.uniforms.cutR.value = C.R_EDGE + 0.001;
  deck.load(song.L, song.R, song.sr);
  S.read = grooveSignal(g, song);
  deck.loadGroove(S.read.disp, g.waveRate, S.read.gain);
  return vinyl.drawLabel(song.label || (song.builtin ? BUILTIN_LABEL(song) : USER_LABEL(song)));
}
// What the stylus reads off the cut: the groove's sideways swing in metres, sample by sample,
// taken from the wave texture's own data and the same width rule the shader and the diamond use.
function grooveSignal(g, song) {
  const w = g.tWave.image.data, n = g.waveCount;
  const disp = new Float32Array(n);
  let sd = 0;
  for (let i = 0; i < n; i++) {
    const hw = halfWidth(g.pitchOfN(g.nL + (i / g.waveRate) * g.rps));
    disp[i] = 0.4 * hw * w[i];
    sd += disp[i] * disp[i];
  }
  // level-match the two sources (a fair A/B): same RMS as the tape's mono sum
  let st = 0;
  const L = song.L, R = song.R;
  for (let i = 0; i < L.length; i++) { const m = 0.5 * (L[i] + R[i]); st += m * m; }
  const gain = Math.sqrt(st / L.length) / Math.max(1e-12, Math.sqrt(sd / n));
  return { disp, gain };
}
const cutRecord = (T = 3.6) => new Promise((done) => { S.cut = { t: 0, T, done }; S.cutSpin = true; });
const moveRecord = (to, T) => new Promise((done) => { S.recAnim = { from: S.recLift, to, t: 0, T, done }; });

function status(text, p) {
  const el = $('status');
  el.textContent = text ? (p != null ? `${text} · ${Math.round(p * 100)}%` : text) : '';
  el.classList.toggle('on', !!text);
}

async function parkArm() {
  if (S.arm.mode === 'rest') return;
  if (S.arm.mode !== 'auto') autoTo(C.A_REST, 'rest');
  else S.arm.queue = [{ k: 'lift', to: C.LIFT_CUE, d: 0.2 }, { k: 'swing', to: C.A_REST, d: 0.9 }, { k: 'rest', d: 0.3 }];
  await until(() => S.arm.mode === 'rest');
}

async function pressFile(file) {
  if (S.busy) return;
  if (!/^audio\//.test(file.type) && !/\.(mp3|wav|m4a|aac|flac|ogg|opus|aiff?)$/i.test(file.name)) {
    status('That is not an audio file');
    setTimeout(() => status(''), 2500);
    return;
  }
  S.busy = true;
  S.flags.pressed = true;
  const title = file.name.replace(/\.[^.]+$/, '').replace(/[_]+/g, ' ').replace(/\s+/g, ' ').trim() || 'Untitled';
  status(`Reading ${title}`);
  let buf;
  try {
    buf = await new OfflineAudioContext(2, 1, 48000).decodeAudioData(await file.arrayBuffer());
  } catch (err) {
    status('Could not read that file');
    setTimeout(() => status(''), 2500);
    S.busy = false;
    return;
  }
  const maxLen = 25 * 60 * 48000;
  const len = Math.min(buf.length, maxLen);
  const L = buf.getChannelData(0).slice(0, len);
  const R = (buf.numberOfChannels > 1 ? buf.getChannelData(1) : buf.getChannelData(0)).slice(0, len);
  S.motor = false;
  status('Lifting the old record');
  await parkArm();
  S.hand = null;
  await moveRecord(0.11, 0.7);
  status(`Pressing ${title}`);
  await installRecord({ L, R, sr: 48000, duration: len / 48000, title, builtin: false });
  await moveRecord(0, 0.75);
  status('Cutting the groove · time-lapse');
  await cutRecord(3.4);
  status('');
  S.busy = false;
  S.motor = true;
  S.flags.started = true;
  autoTo(leadInAlpha(), 'play', 0.5);
}

async function freshCopy() {
  if (S.busy || !S.song || S.flags.damagedAt < 0) return;
  S.busy = true;
  const wasPlaying = S.motor;
  S.motor = false;
  await parkArm();
  await moveRecord(0.11, 0.6);
  vinyl.clearDamage();
  S.scratches = [];
  S.flags.damagedAt = -1;
  S.flags.stuck = false;
  await moveRecord(0, 0.6);
  S.busy = false;
  if (wasPlaying) { S.motor = true; autoTo(leadInAlpha(), 'play', 0.4); }
}

// ---------------------------------------------------------------- hints and readout
const HINTS = [
  ['stuck', () => S.flags.stuck, 'It skips. Click the arm to nudge it on.'],
  ['start', () => !S.busy && !S.flags.started && S.arm.mode === 'rest', 'Press Start, or carry the arm onto the record yourself.'],
  ['damaged', () => S.flags.damagedAt >= 0 && S.time - S.flags.damagedAt < 7, 'That scratch is in the vinyl now. Press R for a fresh copy.'],
  ['scratch', () => S.playingFor > 6 && !S.flags.scratched, 'Put your hand on the record. Pull it back, push it forward.'],
  ['zoom', () => S.flags.scratched && !S.flags.zoomed && playing(), 'Scroll into the groove.'],
  ['slow', () => S.zoom > 0.86 && !S.flags.slow, 'Hold the record and drag it slowly. That wave is the song you hear.'],
  ['groove', () => S.flags.slow && !S.flags.groove && S.zoom > 0.5, 'Switch to Groove: now the stylus reads the sound off the vinyl, not the tape.'],
  ['fling', () => S.flags.slow && S.zoom < 0.3 && S.flags.damagedAt < 0 && !S.flags.flingHint, 'Throw the arm onto the record and see what happens.'],
  ['press', () => (S.flags.slow || S.playingFor > 45) && !S.flags.pressed && S.zoom < 0.3, 'Drop any song on the page to press it into a record.'],
];
let hintId = null;
let uiT = 0;
function ui(dt) {
  if (playing() && Math.abs(S.wr) > 1) S.playingFor += dt;
  if (S.hand && Math.abs(S.wr - S.wp) > 1.5 && playing()) S.flags.scratched = true;
  if (S.zoom > 0.62) S.flags.zoomed = true;
  if (S.zoom > 0.82 && S.hand && Math.abs(S.wr) < 0.9 && Math.abs(S.wr) > 0.02 && playing()) S.slowFor += dt;
  if (S.slowFor > 1.5) S.flags.slow = true;
  uiT -= dt;
  if (uiT > 0) return;
  uiT = 0.12;

  const h = HINTS.find(([, c]) => c());
  const id = h ? h[0] : null;
  if (id !== hintId) {
    hintId = id;
    const el = $('hint');
    el.classList.remove('on');
    if (h) setTimeout(() => { if (hintId === id) { el.textContent = h[2]; el.classList.add('on'); } }, 350);
  }

  const rpm = (Math.abs(S.wr) * 60) / TAU;
  const g = S.groove;
  let l1 = `<b>${rpm.toFixed(1)}</b> <i>rpm</i>`;
  let l2 = '';
  if (playing() && g) {
    const r = g.rOfN(S.needle.n);
    l1 += ` · <b>${(Math.abs(S.wr) * r).toFixed(2)}</b> <i>m/s</i> under the stylus`;
    // the locked groove is a closed circle: it has no neighbour to be apart from
    if (S.needle.n <= g.nLock) l1 += ` · grooves <b>${(g.pitchOfN(S.needle.n) * 1000).toFixed(2)}</b> <i>mm</i> apart`;
    if (S.src === 'groove' && S.read) {
      // the widest swing the stylus actually read since the last update, in micrometres
      const t = musicTime(), d = S.read.disp;
      const a = Math.max(0, Math.floor(Math.min(t, S.readT) * g.waveRate));
      const b = Math.min(d.length - 1, Math.ceil(Math.max(t, S.readT) * g.waveRate), a + 16000);
      let pk = 0;
      for (let i = a; i <= b; i++) pk = Math.max(pk, Math.abs(d[i]));
      S.readT = t;
      l1 += ` · stylus swings <b>±${Math.round(pk * 1e6)}</b> <i>µm</i>`;
    }
    const t = musicTime();
    let where = '';
    if (t < 0) where = 'lead-in';
    else if (t > g.dur) where = 'run-out groove';
    else if (S.song.builtin) {
      const tr = S.song.tracks.findIndex((x) => t >= x.start && t <= x.start + x.dur + 1.5);
      where = tr >= 0 ? `A${tr + 1} ${S.song.tracks[tr].name}` : 'between songs';
    } else where = S.song.title;
    l2 = t > g.dur ? `${where} · <b>${fmt(g.dur)}</b> / ${fmt(g.dur)}` : `${where} · <b>${fmt(t)}</b> / ${fmt(g.dur)}`;
  } else l2 = S.song ? (S.song.builtin ? 'Star on a String · side A' : S.song.title) : '';
  l2 += ` · <b>×${S.mag < 10 ? S.mag.toFixed(1) : Math.round(S.mag)}</b>`;
  $('r1').innerHTML = l1;
  $('r2').innerHTML = l2;
  $('start').textContent = S.motor ? 'Stop' : 'Start';
  $('start').disabled = S.busy;
  $('press').disabled = S.busy;
}

// ---------------------------------------------------------------- loop
let lastT = performance.now() / 1000;
const perf = { acc: 0, n: 0, slow: 0, fast: 0, raised: 0 };
function perfSample(raw) {
  // arka plandaki / kısılmış sekme (<10 fps) ölçümü bozmasın; yükleme sırasında da ölçme
  if (S.busy || raw <= 0 || raw > 0.1 || document.hidden) return;
  perf.acc += raw;
  perf.n++;
  if (perf.acc < 1) return;
  const fps = perf.n / perf.acc;
  perf.acc = 0;
  perf.n = 0;
  if (fps < 50) { perf.slow++; perf.fast = 0; } else if (fps > 58) { perf.fast++; perf.slow = 0; } else { perf.slow = 0; perf.fast = 0; }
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
function frame(nowMs) {
  const now = nowMs / 1000;
  const raw = now - lastT;
  let dt = Math.min(0.1, Math.max(0, raw));
  lastT = now;
  perfSample(raw);
  const n = Math.max(1, Math.ceil(dt / (1 / 120)));
  for (let i = 0; i < n; i++) step(dt / n);
  sendAudio();
  applyPose(dt);
  scene.updateMatrixWorld();
  updateCamera(dt);
  camera.updateMatrixWorld();
  updateUniforms(dt);
  renderer.render(scene, camera);
  ui(dt);
  for (let i = waiters.length - 1; i >= 0; i--) if (waiters[i].cond()) { waiters[i].res(); waiters.splice(i, 1); }
  requestAnimationFrame(frame);
}

// ---------------------------------------------------------------- boot
// ---------------------------------------------------------------- intro (yükleyici + Play)
const intro = {
  el: $('intro'), bar: $('introBar'), step: $('introStep'), play: $('introPlay'),
  set(p, text) {
    this.bar.style.transform = `scaleX(${p})`;
    if (text != null) this.step.textContent = text;
  },
  hide() {
    this.el.classList.add('gone');
    setTimeout(() => this.el.remove(), 900);
  },
};

// Şarkıyı indir (ilerlemeyle) → çöz
async function fetchSong(url, onProgress) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const total = +res.headers.get('content-length') || 0;
  let bytes;
  if (total && res.body && res.body.getReader) {
    const reader = res.body.getReader();
    const parts = [];
    let got = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      parts.push(value);
      got += value.length;
      onProgress(got / total);
    }
    bytes = new Uint8Array(got);
    let o = 0;
    for (const p of parts) { bytes.set(p, o); o += p.length; }
  } else {
    bytes = new Uint8Array(await res.arrayBuffer());
  }
  return new OfflineAudioContext(2, 1, 48000).decodeAudioData(bytes.buffer);
}

const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r()));

// ---------------------------------------------------------------- boot
async function boot() {
  requestAnimationFrame(frame);
  let song;
  try {
    intro.set(0.02, 'Loading the song');
    const buf = await fetchSong(DEFAULT_SONG.url, (p) => intro.set(0.05 + p * 0.55, `Loading the song · ${Math.round(p * 100)}%`));
    intro.set(0.65, 'Pressing the record');
    await nextFrame();
    const len = Math.min(buf.length, 25 * 60 * 48000);
    const L = buf.getChannelData(0).slice(0, len);
    const R = (buf.numberOfChannels > 1 ? buf.getChannelData(1) : buf.getChannelData(0)).slice(0, len);
    const title = DEFAULT_SONG.title;
    song = {
      L, R, sr: 48000, duration: len / 48000, title, builtin: false,
      label: {
        arcTop: 'GROOVE  ·  A RECORD YOU CAN HOLD',
        arcBottom: 'DROP ANY SONG ON THE PAGE TO PRESS YOUR OWN',
        titleLines: splitTitle(title.toUpperCase()),
        side: 'A',
        tracks: [{ name: title, time: fmt(len / 48000) }],
      },
    };
  } catch (err) {
    // yedek: şarkı inmezse A yüzünü tarayıcıda besteleyip sentezle
    console.warn('default song failed, composing side A', err);
    const { composeSide } = await import('./side.js');
    const side = await composeSide((p) => intro.set(0.05 + p * 0.6, `Composing side A · ${Math.round(p * 100)}%`));
    song = { ...side, title: 'Star on a String', builtin: true };
  }
  await installRecord(song);
  // shader'ları şimdi derle: ilk kare takılmasın
  try { await renderer.compileAsync(scene, camera); } catch { renderer.compile(scene, camera); }
  intro.set(1, 'Ready');
  window.__groove.loaded = true;

  // Play: sesi aç (tarayıcı izni), perdeyi kaldır, oluğu kes, kolu indir ve çal
  intro.el.classList.add('ready');
  intro.play.disabled = false;
  intro.play.focus({ preventScroll: true });
  await new Promise((res) => intro.play.addEventListener('click', res, { once: true }));
  wake();
  intro.hide();
  status('Cutting the groove · time-lapse');
  await cutRecord(3.2);
  status('');
  S.busy = false;
  window.__groove.ready = true;
  // kullanıcı bu arada kendi şarkısını basmadıysa açılış plağı kendiliğinden çalar
  if (!S.flags.pressed) {
    S.motor = true;
    S.flags.started = true;
    autoTo(leadInAlpha(), 'play', 0.4);
  }
}

window.__groove = { MIC,
  S, deck, C, camera, tt, vinyl, ready: false,
  screenOf(v) { const p = v.clone().project(camera); return [(p.x * 0.5 + 0.5) * innerWidth, (-p.y * 0.5 + 0.5) * innerHeight]; },
  tip() { return tipW.clone(); },
};
boot().catch((e) => { console.error(e); status('Something went wrong: ' + e.message); });
