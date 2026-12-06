import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { tween, ease, lerp, clamp, damp } from './fx.js';

/* ─────────────────────────────────────────────────────────────
   VİNÇ — tavandan çelik halatla sarkan dört parmaklı pençe.
   Fizik: pençe tek gövde; halat "en fazla L uzunlukta ip" kısıtı
   (gevşeyebilir, uzamaz). Görünüm: uçları sabit Verlet zinciri
   etrafında örgülü çelik halat tüpü.
   ───────────────────────────────────────────────────────────── */

const CS = 1.55; // pençe ölçeği
const CLAW_TOP = 0.34 * CS; // gövde merkezinden halat bağlantısına
const TIP = 0.62 * CS; // kapalı parmak uçları merkezin bu kadar altında
const RN = 22; // halat düğüm sayısı
const SAMPLES = 90; // halat tüpü boyuna örnek
const RADIAL = 8;
const CABLE_R = 0.034;
const STEP = 60; // fizik sabit adımı 1/60

function hazardTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#f2b51d';
  g.fillRect(0, 0, 256, 64);
  g.fillStyle = '#16130f';
  for (let x = -64; x < 320; x += 48) {
    g.beginPath();
    g.moveTo(x, 64); g.lineTo(x + 24, 64); g.lineTo(x + 88, 0); g.lineTo(x + 64, 0);
    g.closePath(); g.fill();
  }
  // aşınma
  for (let i = 0; i < 500; i++) {
    g.fillStyle = `rgba(255,255,255,${Math.random() * 0.08})`;
    g.fillRect(Math.random() * 256, Math.random() * 64, 2, 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.repeat.set(2, 1);
  return t;
}

function cableTexture() {
  // örgülü çelik: çapraz damarlar
  const c = document.createElement('canvas');
  c.width = 64; c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#5d5f62';
  g.fillRect(0, 0, 64, 64);
  for (let i = -64; i < 128; i += 10) {
    const grd = g.createLinearGradient(i, 0, i + 10, 0);
    grd.addColorStop(0, '#2b2c2e');
    grd.addColorStop(0.45, '#a9adb2');
    grd.addColorStop(1, '#2b2c2e');
    g.strokeStyle = grd;
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(i, 64); g.lineTo(i + 64, 0);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

export class Crane {
  constructor({ scene, world, sfx, mobile, renderer }) {
    // metal yansıması yalnızca vinç malzemelerine (sahne ışığına dokunmaz)
    const pm = new THREE.PMREMGenerator(renderer);
    this.env = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    pm.dispose();
    this.scene = scene;
    this.world = world;
    this.sfx = sfx;
    this.anchor = new THREE.Vector3(0, 20, 0);
    this.anchorPrev = this.anchor.clone();
    this.rest = new THREE.Vector3(0, 3.6, 0); // pençenin dinlenme konumu
    this.ropeLen = 4;
    this.restLen = 4;
    this.maxLen = 8;
    this.grip = 0.3; // 1 = açık, 0 = kapalı
    this.gripT = 0.3;
    this.ctl = { on: false, x: 0, y: 0, z: 0 };
    this.held = null; // { box, hy, q0, q1, k }
    this.busy = false;
    this.dragged = false;
    this.lastHit = 0;
    this.visible = false;

    /* ── fizik gövdesi ── */
    const body = new CANNON.Body({ mass: 1.6, linearDamping: 0.14, angularDamping: 0.5 });
    body.addShape(new CANNON.Sphere(0.24 * CS), new CANNON.Vec3(0, 0, 0));
    body.addShape(new CANNON.Sphere(0.22 * CS), new CANNON.Vec3(0, -0.34 * CS, 0));
    body.allowSleep = false;
    body.collisionFilterGroup = 2;
    body.collisionFilterMask = 1;
    body.position.set(0, 30, 0);
    world.addBody(body);
    this.body = body;
    this.TOP_LOCAL = new CANNON.Vec3(0, CLAW_TOP, 0);

    body.addEventListener('collide', (e) => {
      const v = Math.abs(e.contact.getImpactVelocityAlongNormal());
      if (v < 2) return;
      const now = performance.now();
      if (now - this.lastHit < 150) return;
      this.lastHit = now;
      this.sfx.clank(Math.min(1, v / 9));
    });

    const _top = new CANNON.Vec3(), _rel = new CANNON.Vec3(), _w = new CANNON.Vec3(), _up = new CANNON.Vec3();
    const Y = new CANNON.Vec3(0, 1, 0);
    const Q_ID = new CANNON.Quaternion();
    world.addEventListener('preStep', () => {
      this.anchorPrev.copy(this.anchor);
      if (this.ctl.on) {
        const p = body.position;
        body.velocity.set((this.ctl.x - p.x) * STEP, (this.ctl.y - p.y) * STEP, (this.ctl.z - p.z) * STEP);
        body.angularVelocity.setZero();
        body.quaternion.slerp(Q_ID, 0.12, body.quaternion);
        body.quaternion.normalize();
        // askı noktası pençenin tam üstünde kalır, makara açılır/sarılır
        this.anchor.x = this.ctl.x;
        this.anchor.z = this.ctl.z;
        this.ropeLen = Math.max(0.5, this.anchor.y - (this.ctl.y + CLAW_TOP));
        return;
      }
      body.pointToWorldFrame(this.TOP_LOCAL, _top);
      const dx = this.anchor.x - _top.x, dy = this.anchor.y - _top.y, dz = this.anchor.z - _top.z;
      const len = Math.hypot(dx, dy, dz);
      if (len > this.ropeLen * 0.985 && len > 1e-4) {
        // gergin halatta pençe halata hizalanır
        body.quaternion.vmult(Y, _up);
        const k = 11 / len, c = 0.4;
        body.torque.x += k * (_up.y * dz - _up.z * dy) - c * body.angularVelocity.x;
        body.torque.y += k * (_up.z * dx - _up.x * dz) - c * body.angularVelocity.y;
        body.torque.z += k * (_up.x * dy - _up.y * dx) - c * body.angularVelocity.z;
      }
      // hafif esinti
      if (!this.dragged) {
        const t = world.time;
        body.force.x += Math.sin(t * 0.71) * 0.8 + Math.sin(t * 1.33 + 1) * 0.35;
        body.force.z += Math.sin(t * 0.49 + 2) * 0.3;
      }
    });
    world.addEventListener('postStep', () => {
      if (this.ctl.on) return;
      body.pointToWorldFrame(this.TOP_LOCAL, _top);
      let dx = _top.x - this.anchor.x, dy = _top.y - this.anchor.y, dz = _top.z - this.anchor.z;
      const len = Math.hypot(dx, dy, dz);
      if (len <= this.ropeLen) return;
      dx /= len; dy /= len; dz /= len;
      const ex = len - this.ropeLen;
      body.position.x -= dx * ex; body.position.y -= dy * ex; body.position.z -= dz * ex;
      _top.vsub(body.position, _rel);
      body.angularVelocity.cross(_rel, _w);
      const vax = (this.anchor.x - this.anchorPrev.x) * STEP;
      const vay = (this.anchor.y - this.anchorPrev.y) * STEP;
      const vaz = (this.anchor.z - this.anchorPrev.z) * STEP;
      const v = body.velocity;
      const vr = (v.x + _w.x - vax) * dx + (v.y + _w.y - vay) * dy + (v.z + _w.z - vaz) * dz;
      if (vr > 0) { v.x -= dx * vr; v.y -= dy * vr; v.z -= dz * vr; }
    });

    this._buildClaw(mobile);
    this._buildCable();
  }

  /* ───────── görünüm: pençe ───────── */
  _buildClaw(mobile) {
    const g = new THREE.Group();
    const inner = new THREE.Group();
    inner.scale.setScalar(CS);
    g.add(inner);
    this.scene.add(g);
    this.group = g;
    this.parts = [];

    const steel = new THREE.MeshStandardMaterial({ color: 0xd4d7db, metalness: 0.9, roughness: 0.3, envMap: this.env, envMapIntensity: 1.1 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x24211d, metalness: 0.5, roughness: 0.45, envMap: this.env, envMapIntensity: 0.6 });
    const orange = new THREE.MeshStandardMaterial({ color: 0xe0482a, metalness: 0.15, roughness: 0.5 });
    const hazard = new THREE.MeshStandardMaterial({ map: hazardTexture(), metalness: 0.2, roughness: 0.5, envMap: this.env, envMapIntensity: 0.4 });
    const add = (geo, mat, x, y, z, parent = inner) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.castShadow = true;
      m.receiveShadow = true;
      m.userData.claw = true;
      parent.add(m);
      this.parts.push(m);
      return m;
    };
    const seg = mobile ? 24 : 40;
    // halat soketi + kanca halkası
    add(new THREE.CylinderGeometry(0.045, 0.06, 0.12, 16), steel, 0, 0.3, 0);
    const ring = add(new THREE.TorusGeometry(0.06, 0.018, 10, 24), steel, 0, 0.37, 0);
    ring.rotation.y = Math.PI / 2;
    // makara bloğu: tehlike şeritli
    add(new THREE.CylinderGeometry(0.2, 0.2, 0.2, seg), hazard, 0, 0.14, 0);
    add(new THREE.CylinderGeometry(0.17, 0.2, 0.03, seg), steel, 0, 0.255, 0);
    add(new THREE.CylinderGeometry(0.215, 0.215, 0.05, seg), dark, 0, 0.02, 0);
    add(new THREE.CylinderGeometry(0.21, 0.13, 0.1, seg), orange, 0, -0.06, 0);
    add(new THREE.SphereGeometry(0.05, 16, 10), steel, 0, -0.12, 0);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      add(new THREE.SphereGeometry(0.014, 8, 6), steel, Math.cos(a) * 0.205, 0.045, Math.sin(a) * 0.205);
    }
    // parmaklar
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.1, -0.05, 0), new THREE.Vector3(0.19, -0.19, 0),
      new THREE.Vector3(0.18, -0.36, 0), new THREE.Vector3(0.08, -0.46, 0),
    ]);
    const fGeo = new THREE.TubeGeometry(curve, mobile ? 20 : 36, 0.03, 10);
    this.fingers = [];
    for (let k = 0; k < 4; k++) {
      const yaw = new THREE.Group();
      yaw.rotation.y = (k / 4) * Math.PI * 2 + Math.PI / 4;
      yaw.position.y = -0.1;
      inner.add(yaw);
      const pivot = new THREE.Group();
      pivot.position.x = 0.11;
      yaw.add(pivot);
      add(fGeo, steel, 0, 0, 0, pivot);
      add(new THREE.SphereGeometry(0.045, 14, 10), dark, 0, 0, 0, pivot);
      add(new THREE.CapsuleGeometry(0.036, 0.05, 4, 10), orange, 0.08, -0.46, 0, pivot);
      this.fingers.push(pivot);
    }
    // dokunmatikte kolay yakalansın diye görünmez geniş tutamak
    const hit = new THREE.Mesh(
      new THREE.SphereGeometry(mobile ? 0.62 : 0.42, 12, 8),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    hit.position.y = -0.12;
    hit.userData.claw = true;
    inner.add(hit);
    this.parts.push(hit);
    g.visible = false;
  }

  /* ───────── görünüm: çelik halat ───────── */
  _buildCable() {
    this.pts = Array.from({ length: RN + 1 }, () => new THREE.Vector3());
    this.prev = Array.from({ length: RN + 1 }, () => new THREE.Vector3());
    this.curve = new THREE.CatmullRomCurve3(this.pts, false, 'centripetal');
    const S = SAMPLES + 1;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(S * RADIAL * 3), 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(S * RADIAL * 3), 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(S * RADIAL * 2), 2));
    const idx = [];
    for (let i = 0; i < S - 1; i++) {
      for (let j = 0; j < RADIAL; j++) {
        const a = i * RADIAL + j, b = i * RADIAL + ((j + 1) % RADIAL), c = a + RADIAL, d = b + RADIAL;
        idx.push(a, c, b, b, c, d);
      }
    }
    geo.setIndex(idx);
    this.cableTex = cableTexture();
    this.cable = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
      map: this.cableTex, metalness: 0.85, roughness: 0.35, color: 0xffffff, envMap: this.env, envMapIntensity: 1.2,
    }));
    this.cable.castShadow = true;
    this.cable.frustumCulled = false;
    this.cable.visible = false;
    this.scene.add(this.cable);
    this._samp = Array.from({ length: S }, () => new THREE.Vector3());
    this._t = new THREE.Vector3();
    this._n = new THREE.Vector3();
    this._b = new THREE.Vector3();
    this._tmp = new THREE.Vector3();
    this._cv = new CANNON.Vec3();
  }

  resetRope() {
    this.body.pointToWorldFrame(this.TOP_LOCAL, this._cv);
    for (let i = 0; i <= RN; i++) {
      const k = i / RN;
      this.pts[i].set(
        lerp(this.anchor.x, this._cv.x, k), lerp(this.anchor.y, this._cv.y, k), lerp(this.anchor.z, this._cv.z, k),
      );
      this.prev[i].copy(this.pts[i]);
    }
  }

  /* kamera değişince: askı ekranın üstünde kalsın, pençe görünür bir boşlukta assın */
  setRig({ restX, restZ, restY, anchorY }) {
    this.rest.set(restX, restY, restZ);
    const newRest = anchorY - restY - CLAW_TOP;
    this.anchor.y = anchorY;
    this.anchorPrev.y = anchorY;
    this.maxLen = newRest + 5;
    if (!this.visible) {
      this.anchor.x = restX;
      this.anchor.z = restZ;
      this.restLen = newRest;
      return;
    }
    if (!this.busy && !this.dragged) {
      const ax = this.anchor.x, az = this.anchor.z, l0 = this.ropeLen;
      this.restLen = newRest;
      tween(0.9, (e) => {
        if (this.busy || this.dragged) return;
        this.anchor.x = lerp(ax, restX, e);
        this.anchor.z = lerp(az, restZ, e);
        this.ropeLen = lerp(l0, newRest, e);
      });
    } else {
      this.restLen = newRest;
    }
  }

  /* giriş: pençe yukarıdan sallanarak iner */
  async enter() {
    this.visible = true;
    this.group.visible = true;
    this.cable.visible = true;
    this.ropeLen = 1.2;
    this.body.position.set(this.anchor.x - 1.2, this.anchor.y - 1.2 - CLAW_TOP, this.anchor.z);
    this.body.velocity.set(0, 0, 0);
    this.resetRope();
    this.sfx.winch(1.4);
    const target = this.restLen;
    await tween(1.6, (e) => (this.ropeLen = lerp(1.2, target, e)), { easing: ease.inOutCubic });
    this.sfx.clank(0.45);
    this.gripT = 0.8;
    await tween(0.45, () => {});
    this.gripT = 0.3;
    this.sfx.clank(0.3);
  }

  /* pençe kontrolü devralır (kinematik) */
  take() {
    this.ctl.on = true;
    const p = this.body.position;
    this.ctl.x = p.x; this.ctl.y = p.y; this.ctl.z = p.z;
    this.body.type = CANNON.Body.KINEMATIC;
    this.body.collisionFilterMask = 0;
    this.body.velocity.setZero();
    this.body.angularVelocity.setZero();
  }

  /* fiziğe geri döner, yerine sallanarak sarılır */
  release() {
    if (!this.ctl.on) return;
    this.ctl.on = false;
    this.body.type = CANNON.Body.DYNAMIC;
    this.body.velocity.set(0, 1.2, 0);
    this.body.angularVelocity.setZero();
    this.reelHome(1.5);
    setTimeout(() => { if (!this.ctl.on) this.body.collisionFilterMask = 1; }, 1100);
  }

  reelHome(dur = 1.2) {
    const ax = this.anchor.x, az = this.anchor.z, l0 = this.ropeLen;
    const id = (this._reelId = (this._reelId || 0) + 1);
    this.sfx.winch(dur);
    return tween(dur, (e) => {
      if (this._reelId !== id || this.ctl.on || this.dragged) return;
      this.anchor.x = lerp(ax, this.rest.x, e);
      this.anchor.z = lerp(az, this.rest.z, e);
      this.ropeLen = lerp(l0, this.restLen, e);
    }, { easing: ease.inOutCubic });
  }

  /* ctl hedefini taşı */
  moveTo(x, y, z, dur, easing = ease.inOutCubic) {
    const x0 = this.ctl.x, y0 = this.ctl.y, z0 = this.ctl.z;
    return tween(dur, (e) => {
      this.ctl.x = lerp(x0, x, e);
      this.ctl.y = lerp(y0, y, e);
      this.ctl.z = lerp(z0, z, e);
    }, { easing });
  }

  /* kutunun dünya üstündeki en yüksek noktası (devrik de olsa) */
  static topOf(box) {
    const q = box.body.quaternion;
    const m = new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion(q.x, q.y, q.z, q.w));
    const e = m.elements;
    // dünya y yarı-yüksekliği = Σ |R[1][i]| * h_i
    const hy = Math.abs(e[1]) * box.w / 2 + Math.abs(e[5]) * box.h / 2 + Math.abs(e[9]) * box.d / 2;
    return { x: box.body.position.x, y: box.body.position.y + hy, z: box.body.position.z, hy };
  }

  /* sürüklenen pençenin parmak uçlarının altında alınabilecek kutu */
  candidate(boxes) {
    const tip = this._tmp.set(0, -TIP, 0).applyQuaternion(this.group.quaternion).add(this.group.position);
    let best = null, bd = 1e9;
    for (const b of boxes) {
      if (b.state !== 'idle') continue;
      const t = Crane.topOf(b);
      const dh = Math.hypot(tip.x - t.x, tip.z - t.z);
      const dy = tip.y - t.y;
      if (dh < Math.max(b.w, b.d) * 0.55 + 0.15 && dy > -0.5 && dh < bd) { best = b; bd = dh; }
    }
    return best;
  }

  /* kutuyu kap, kaldır, kameraya çevir, hedefe indir, bırak */
  async deliver(box, target, { reduced = false } = {}) {
    this.busy = true;
    this._reelId = (this._reelId || 0) + 1;
    this.take();
    const sp = reduced ? 1.6 : 1;
    const t0 = Crane.topOf(box);
    const grabY = t0.y + TIP;
    const cp = this.body.position;
    const near = Math.hypot(cp.x - t0.x, cp.z - t0.z) < 0.9 && cp.y < grabY + 1.8 && cp.y > grabY - 0.4;

    this.gripT = 1;
    this.sfx.clank(0.3);
    if (near) {
      await this.moveTo(t0.x, grabY, t0.z, 0.28 / sp, ease.outCubic);
    } else {
      const hoverY = Math.max(grabY + 1.3, Math.min(cp.y, grabY + 3));
      const dist = Math.hypot(cp.x - t0.x, cp.z - t0.z);
      this.sfx.winch(0.6);
      await this.moveTo(t0.x, hoverY, t0.z, clamp(0.45 + dist * 0.06, 0.5, 0.95) / sp);
      await this.moveTo(t0.x, grabY, t0.z, 0.32 / sp, ease.inCubic);
    }
    // kap
    this.gripT = -0.05;
    this.sfx.clank(0.85);
    this.sfx.thud(0.35, box.size);
    await tween(0.12, () => {});

    // kutu pençeye bağlanır
    const q0 = new THREE.Quaternion().copy(box.body.quaternion);
    const q1 = new THREE.Quaternion(); // dik, ön yüz kameraya
    this.held = { box, q0, q1, k: 0, hy0: t0.hy };
    box.body.type = CANNON.Body.KINEMATIC;
    box.body.velocity.setZero();
    box.body.angularVelocity.setZero();

    // kaldır + dön
    const liftY = Math.max(target.y + box.h + TIP + 1.4, grabY + 1.5);
    const midX = lerp(t0.x, target.x, 0.5), midZ = lerp(t0.z, target.z, 0.5);
    this.sfx.winch(0.7);
    const rot = tween(1.0 / sp, (e) => (this.held.k = e), { easing: ease.inOutCubic });
    await this.moveTo(midX, liftY, midZ, 0.55 / sp, ease.outCubic);
    await this.moveTo(target.x, liftY - 0.25, target.z, 0.45 / sp, ease.inOutCubic);
    await rot;
    // indir
    const setY = target.y + box.h + TIP;
    await this.moveTo(target.x, setY, target.z, 0.42 / sp, ease.inCubic);
    this.sfx.thud(0.5, box.size);
    // bırak
    this.held = null;
    this.gripT = 0.85;
    this.sfx.clank(0.5);
    await tween(0.1, () => {});
    this.release();
    this.busy = false;
  }

  /* pençeye tıklanınca: parmaklar şak diye kapanıp açılır, kol sallanır */
  clack() {
    this.gripT = -0.1;
    this.sfx.clank(0.8);
    this.body.applyImpulse(new CANNON.Vec3((Math.random() < 0.5 ? -1 : 1) * 3.4, 1.2, (Math.random() - 0.5) * 1.5));
    setTimeout(() => { this.gripT = 0.3; this.sfx.clank(0.35); }, 260);
  }

  /* her karede: görünüm + tutulan kutu */
  update(dt) {
    if (!this.visible) return;
    this.group.position.copy(this.body.position);
    this.group.quaternion.copy(this.body.quaternion);
    this.grip = damp(this.grip, this.gripT, 14, dt);
    const ang = lerp(-0.3, 0.78, this.grip);
    for (const f of this.fingers) f.rotation.z = ang;

    if (this.held) {
      const { box, q0, q1, k, hy0 } = this.held;
      const q = new THREE.Quaternion().slerpQuaternions(q0, q1, k);
      const hy = lerp(hy0, box.h / 2, k);
      const p = this.body.position;
      box.body.position.set(p.x, p.y - TIP - hy, p.z);
      box.body.quaternion.set(q.x, q.y, q.z, q.w);
    }
    this._updateCable(dt);
  }

  _updateCable(dt) {
    const pts = this.pts, prev = this.prev;
    this.body.pointToWorldFrame(this.TOP_LOCAL, this._cv);
    pts[0].copy(this.anchor);
    pts[RN].set(this._cv.x, this._cv.y, this._cv.z);
    const g = -16 * dt * dt;
    for (let i = 1; i < RN; i++) {
      const p = pts[i], q = prev[i];
      const vx = (p.x - q.x) * 0.94, vy = (p.y - q.y) * 0.94, vz = (p.z - q.z) * 0.94;
      q.copy(p);
      p.x += vx; p.y += vy + g; p.z += vz;
    }
    const seg = this.ropeLen / RN;
    const tmp = this._tmp;
    for (let it = 0; it < 24; it++) {
      for (let i = 0; i < RN; i++) {
        const a = pts[i], b = pts[i + 1];
        tmp.subVectors(b, a);
        const d = tmp.length() || 1e-6;
        const diff = (d - seg) / d;
        const wa = i === 0 ? 0 : i + 1 === RN ? 1 : 0.5;
        const wb = i + 1 === RN ? 0 : i === 0 ? 1 : 0.5;
        a.addScaledVector(tmp, diff * wa);
        b.addScaledVector(tmp, -diff * wb);
      }
    }
    // tüp
    const N = SAMPLES, S = this._samp;
    for (let i = 0; i <= N; i++) this.curve.getPoint(i / N, S[i]);
    const pos = this.cable.geometry.attributes.position.array;
    const nor = this.cable.geometry.attributes.normal.array;
    const uv = this.cable.geometry.attributes.uv.array;
    const t = this._t, n = this._n, b = this._b;
    n.set(1, 0, 0);
    let along = 0;
    for (let i = 0; i <= N; i++) {
      t.subVectors(S[Math.min(N, i + 1)], S[Math.max(0, i - 1)]).normalize();
      n.addScaledVector(t, -n.dot(t));
      if (n.lengthSq() < 1e-8) n.set(0, 0, 1).addScaledVector(t, -t.z);
      n.normalize();
      b.crossVectors(t, n);
      if (i > 0) along += S[i].distanceTo(S[i - 1]);
      for (let j = 0; j < RADIAL; j++) {
        const ph = (j / RADIAL) * Math.PI * 2, c = Math.cos(ph), s = Math.sin(ph);
        tmp.copy(n).multiplyScalar(c).addScaledVector(b, s);
        const o = (i * RADIAL + j) * 3;
        nor[o] = tmp.x; nor[o + 1] = tmp.y; nor[o + 2] = tmp.z;
        pos[o] = S[i].x + tmp.x * CABLE_R; pos[o + 1] = S[i].y + tmp.y * CABLE_R; pos[o + 2] = S[i].z + tmp.z * CABLE_R;
        const u = (i * RADIAL + j) * 2;
        uv[u] = j / RADIAL;
        uv[u + 1] = along / 0.22;
      }
    }
    const attrs = this.cable.geometry.attributes;
    attrs.position.needsUpdate = true;
    attrs.normal.needsUpdate = true;
    attrs.uv.needsUpdate = true;
  }

  static get TIP() { return TIP; }
  static get CLAW_TOP() { return CLAW_TOP; }
}
