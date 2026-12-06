// The deck: plinth, platter with strobe dots, a 9-inch arm with a red cartridge.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import * as C from './constants.js';

function dotsTexture(count) {
  const cv = document.createElement('canvas');
  cv.width = 4096;
  cv.height = 64;
  const c = cv.getContext('2d');
  c.fillStyle = '#9a9ea6';
  c.fillRect(0, 0, cv.width, cv.height);
  const w = cv.width / count;
  for (let i = 0; i < count; i++) {
    c.fillStyle = '#e9ecf2';
    c.fillRect(i * w + w * 0.18, 16, w * 0.64, 32);
    c.fillStyle = '#5d6168';
    c.fillRect(i * w + w * 0.82, 16, w * 0.18, 32);
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.anisotropy = 8;
  const e = document.createElement('canvas');
  e.width = 4096;
  e.height = 64;
  const ec = e.getContext('2d');
  ec.fillStyle = '#000';
  ec.fillRect(0, 0, e.width, e.height);
  ec.fillStyle = '#ff8a3c';
  for (let i = 0; i < count; i++) ec.fillRect(i * w + w * 0.18, 16, w * 0.64, 32);
  const et = new THREE.CanvasTexture(e);
  et.colorSpace = THREE.SRGBColorSpace;
  et.wrapS = THREE.RepeatWrapping;
  return [t, et];
}

function tubeBetween(a, b, radius, material, seg = 16) {
  const d = new THREE.Vector3().subVectors(b, a);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, 1, seg), material);
  m.userData.radius = radius;
  placeTube(m, a, b);
  return m;
}
const _up = new THREE.Vector3(0, 1, 0);
export function placeTube(m, a, b) {
  const d = new THREE.Vector3().subVectors(b, a);
  const len = d.length();
  m.position.copy(a).addScaledVector(d, 0.5);
  m.scale.set(1, len, 1);
  m.quaternion.setFromUnitVectors(_up, d.normalize());
}

export function buildTurntable() {
  const g = new THREE.Group();
  const M = {
    plinth: new THREE.MeshPhysicalMaterial({ color: 0x0d0e10, roughness: 0.55, clearcoat: 0.35, clearcoatRoughness: 0.35 }),
    well: new THREE.MeshStandardMaterial({ color: 0x0b0b0d, roughness: 0.7 }),
    alu: new THREE.MeshStandardMaterial({ color: 0xc6c9cf, roughness: 0.26, metalness: 1 }),
    brushed: new THREE.MeshStandardMaterial({ color: 0xb4b8bf, roughness: 0.38, metalness: 1 }),
    chrome: new THREE.MeshStandardMaterial({ color: 0xeef0f4, roughness: 0.07, metalness: 1 }),
    black: new THREE.MeshStandardMaterial({ color: 0x101113, roughness: 0.36, metalness: 0.55 }),
    rubber: new THREE.MeshStandardMaterial({ color: 0x19191b, roughness: 0.95 }),
    red: new THREE.MeshPhysicalMaterial({ color: 0xff4a1c, roughness: 0.3, clearcoat: 0.9, clearcoatRoughness: 0.18 }),
    diamond: new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.02, metalness: 0.1, clearcoat: 1, emissive: 0x223344, emissiveIntensity: 0.25 }),
    floor: new THREE.MeshStandardMaterial({ color: 0x0c0c0d, roughness: 0.93 }),
    pick: new THREE.MeshBasicMaterial({ visible: false }),
  };

  // floor and plinth
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), M.floor);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.089;
  floor.receiveShadow = true;
  g.add(floor);

  const plinth = new THREE.Mesh(new RoundedBoxGeometry(0.46, 0.075, 0.36, 6, 0.011), M.plinth);
  plinth.position.set(0.045, -0.0375, 0.012);
  plinth.castShadow = plinth.receiveShadow = true;
  g.add(plinth);
  for (const [x, z] of [[-0.15, -0.135], [0.24, -0.135], [-0.15, 0.16], [0.24, 0.16]]) {
    const f = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.026, 0.014, 32), M.black);
    f.position.set(x, -0.082, z);
    f.castShadow = true;
    g.add(f);
  }
  const well = new THREE.Mesh(new THREE.RingGeometry(0.1615, 0.168, 128), M.well);
  well.rotation.x = -Math.PI / 2;
  well.position.y = 0.0003;
  g.add(well);

  // platter: two strobe rows (180 dots for 33⅓, 133 for 45 under 100 Hz light)
  const platter = new THREE.Group();
  const [tA, eA] = dotsTexture(180);
  const [tB, eB] = dotsTexture(133);
  const rimMat = (t, e) => new THREE.MeshStandardMaterial({
    color: 0xffffff, map: t, roughness: 0.3, metalness: 1, emissive: 0xffffff, emissiveMap: e, emissiveIntensity: 0.07,
  });
  const rimA = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.0145, 160, 1, true), rimMat(tA, eA));
  rimA.position.y = 0.0265;
  const rimB = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.159, 0.0145, 160, 1, true), rimMat(tB, eB));
  rimB.position.y = 0.0118;
  const lip = new THREE.Mesh(new THREE.TorusGeometry(0.1598, 0.0012, 8, 160), M.chrome);
  lip.rotation.x = Math.PI / 2;
  lip.position.y = 0.034;
  const ptop = new THREE.Mesh(new THREE.CylinderGeometry(0.159, 0.159, 0.0004, 160), M.brushed);
  ptop.position.y = 0.0338;
  platter.add(rimA, rimB, lip, ptop);
  for (const m of [rimA, rimB, ptop]) { m.castShadow = true; m.receiveShadow = true; }
  g.add(platter);

  const mat = new THREE.Mesh(new THREE.CylinderGeometry(0.1575, 0.1575, 0.003, 160), M.rubber);
  mat.position.y = C.MAT_TOP - 0.0015;
  mat.receiveShadow = true;
  g.add(mat);

  const spindle = new THREE.Mesh(new THREE.CylinderGeometry(C.R_HOLE - 0.0001, C.R_HOLE - 0.0001, 0.016, 24), M.chrome);
  spindle.position.y = C.MAT_TOP + 0.008;
  const cap = new THREE.Mesh(new THREE.SphereGeometry(C.R_HOLE - 0.0001, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), M.chrome);
  cap.position.y = C.MAT_TOP + 0.016;
  g.add(spindle, cap);

  // strobe lamp at the front left of the platter
  const lampPos = new THREE.Vector3(-0.142, 0.012, 0.108);
  const lampBody = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.012, 0.024, 32), M.black);
  lampBody.position.copy(lampPos);
  const lens = new THREE.Mesh(
    new THREE.SphereGeometry(0.0075, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x2a0d02, emissive: 0xff6a1a, emissiveIntensity: 2.2, roughness: 0.3 }),
  );
  lens.position.copy(lampPos).add(new THREE.Vector3(0, 0.012, 0));
  const strobe = new THREE.PointLight(0xff7a2a, 0.035, 0.14, 2);
  strobe.position.copy(lampPos).add(new THREE.Vector3(0.008, 0.016, -0.006));
  g.add(lampBody, lens, strobe);

  // controls
  const btn = (w, d, x, z, matl) => {
    const b = new THREE.Mesh(new RoundedBoxGeometry(w, 0.008, d, 3, 0.0025), matl);
    b.position.set(x, 0.002, z);
    b.castShadow = true;
    b.userData.restY = 0.002;
    g.add(b);
    return b;
  };
  const startBtn = btn(0.05, 0.032, -0.146, 0.162, M.brushed);
  startBtn.userData.action = 'start';
  const s33 = btn(0.022, 0.014, -0.086, 0.168, M.black);
  s33.userData.action = 's33';
  const s45 = btn(0.022, 0.014, -0.058, 0.168, M.black);
  s45.userData.action = 's45';
  const led = (x, z) => {
    const m = new THREE.Mesh(
      new THREE.SphereGeometry(0.0013, 12, 8),
      new THREE.MeshStandardMaterial({ color: 0x220700, emissive: 0xff4a1c, emissiveIntensity: 0 }),
    );
    m.position.set(x, 0.0012, z);
    g.add(m);
    return m;
  };
  const leds = { power: led(-0.146, 0.138), s33: led(-0.086, 0.154), s45: led(-0.058, 0.154) };

  // tonearm base
  const baseA = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.036, 0.008, 64), M.black);
  baseA.position.set(C.PIVOT_X, 0.004, C.PIVOT_Z);
  const baseB = new THREE.Mesh(new THREE.CylinderGeometry(0.027, 0.027, 0.006, 64), M.brushed);
  baseB.position.set(C.PIVOT_X, 0.011, C.PIVOT_Z);
  const pillarH = C.PIVOT_Y - 0.008 - 0.014;
  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.0105, 0.0105, pillarH, 32), M.alu);
  pillar.position.set(C.PIVOT_X, 0.014 + pillarH / 2, C.PIVOT_Z);
  for (const m of [baseA, baseB, pillar]) { m.castShadow = true; g.add(m); }

  // cue lever (looks only)
  const cue = new THREE.Mesh(new RoundedBoxGeometry(0.006, 0.006, 0.026, 2, 0.002), M.brushed);
  cue.position.set(C.PIVOT_X - 0.044, 0.016, C.PIVOT_Z + 0.03);
  cue.castShadow = true;
  const cuePost = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.014, 16), M.black);
  cuePost.position.set(C.PIVOT_X - 0.044, 0.007, C.PIVOT_Z + 0.042);
  g.add(cue, cuePost);

  // arm rest
  const [rx, rz] = C.stylusXZ(C.A_REST);
  const restAt = new THREE.Vector3(C.PIVOT_X + (rx - C.PIVOT_X) * 0.7, 0, C.PIVOT_Z + (rz - C.PIVOT_Z) * 0.7);
  const restH = C.PIVOT_Y - 0.0045 + C.LIFT_REST * 0.7;
  const restPost = new THREE.Mesh(new THREE.CylinderGeometry(0.0042, 0.005, restH, 20), M.alu);
  restPost.position.set(restAt.x, restH / 2, restAt.z);
  const cradle = new THREE.Mesh(new RoundedBoxGeometry(0.014, 0.006, 0.01, 2, 0.002), M.rubber);
  cradle.position.set(restAt.x, restH - 0.002, restAt.z);
  restPost.castShadow = cradle.castShadow = true;
  g.add(restPost, cradle);

  // the arm: yaw at the pivot, pitch for lifting; +X local points at the stylus
  const armYaw = new THREE.Group();
  armYaw.position.set(C.PIVOT_X, C.PIVOT_Y, C.PIVOT_Z);
  const armPitch = new THREE.Group();
  armYaw.add(armPitch);
  g.add(armYaw);

  const L = C.ARM_L;
  const gimbal = new THREE.Mesh(new THREE.CylinderGeometry(0.0135, 0.0135, 0.018, 40), M.black);
  const gimbalRing = new THREE.Mesh(new THREE.TorusGeometry(0.0138, 0.0012, 8, 40), M.chrome);
  gimbalRing.rotation.x = Math.PI / 2;
  gimbalRing.position.y = 0.006;
  armYaw.add(gimbal, gimbalRing);

  const tube = tubeBetween(new THREE.Vector3(-0.05, 0, 0), new THREE.Vector3(L - 0.046, -0.0015, 0), 0.0042, M.alu, 24);
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.0062, 0.0062, 0.014, 24), M.black);
  collar.rotation.z = Math.PI / 2;
  collar.position.set(L - 0.046, -0.0015, 0);
  const cw = new THREE.Mesh(new THREE.CylinderGeometry(0.0165, 0.0165, 0.032, 48), M.black);
  cw.rotation.z = Math.PI / 2;
  cw.position.set(-0.07, 0, 0);
  const cwRing = new THREE.Mesh(new THREE.CylinderGeometry(0.0168, 0.0168, 0.003, 48), M.chrome);
  cwRing.rotation.z = Math.PI / 2;
  cwRing.position.set(-0.056, 0, 0);
  armPitch.add(tube, collar, cw, cwRing);

  // headshell rotates about the stylus point, so the stylus stays exactly at (L, -ARM_H)
  const head = new THREE.Group();
  head.position.set(L, 0, 0);
  head.rotation.y = -0.38;
  armPitch.add(head);
  const shell = new THREE.Mesh(new RoundedBoxGeometry(0.052, 0.003, 0.021, 2, 0.0012), M.black);
  shell.position.set(-0.022, -0.0028, 0);
  const finger = tubeBetween(new THREE.Vector3(-0.006, -0.002, 0.009), new THREE.Vector3(-0.004, 0.004, 0.028), 0.0011, M.chrome, 10);
  const cart = new THREE.Mesh(new RoundedBoxGeometry(0.021, 0.0142, 0.0165, 3, 0.0016), M.red);
  cart.position.set(-0.0145, -0.0114, 0);
  const screwA = new THREE.Mesh(new THREE.CylinderGeometry(0.0013, 0.0013, 0.0012, 12), M.chrome);
  screwA.position.set(-0.012, -0.0012, 0.0062);
  const screwB = screwA.clone();
  screwB.position.z = -0.0062;
  head.add(shell, finger, cart, screwA, screwB);
  for (const m of [tube, collar, cw, shell, cart, finger, gimbal]) m.castShadow = true;

  // cantilever and diamond: placed every frame so the tip can ride the groove
  const canBase = new THREE.Vector3(-0.0058, -0.0179, 0);
  const cantilever = tubeBetween(canBase, new THREE.Vector3(0, -C.ARM_H + 0.0004, 0), 0.00013, M.alu, 16);
  const tip = new THREE.Group();
  tip.position.set(0, -C.ARM_H, 0);
  const diamond = new THREE.Mesh(new THREE.ConeGeometry(0.00012, 0.0004, 8), M.diamond);
  diamond.rotation.x = Math.PI;
  diamond.position.y = 0.0002;
  tip.add(diamond);
  head.add(cantilever, tip);

  // invisible, fat shapes that make the arm easy to grab
  const pickTube = tubeBetween(new THREE.Vector3(-0.09, 0, 0), new THREE.Vector3(L - 0.03, -0.004, 0), 0.012, M.pick, 8);
  const pickHead = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.026, 0.04), M.pick);
  pickHead.position.set(-0.018, -0.01, 0.004);
  armPitch.add(pickTube);
  head.add(pickHead);

  return {
    group: g, platter, rimA, rimB, tA, tB, eA, eB, armYaw, armPitch, head, tip, cantilever, canBase,
    arm: { tube, cart }, pick: [pickTube, pickHead], buttons: [startBtn, s33, s45], startBtn, s33, s45, leds,
  };
}
