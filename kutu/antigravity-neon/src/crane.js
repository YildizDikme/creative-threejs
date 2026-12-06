import * as THREE from 'three';
import * as CANNON from 'cannon-es';

/* ─────────────────────────────────────────────────────────────
   STÜDYO VİNCİ (3 Parmaklı Mekanik Pençe + Verlet Spiral Kablo)
   - Boştayken hafifçe salınır ve sahnenin üstünde asılı durur.
   - Fare ya da parmakla tutulup sürüklenebilir, kutulara çarpabilir.
   - Bir kutunun üstüne götürülüp bırakılırsa o kutuyu kapar ve açar.
   - Bir kutuya tıklandığında otomatik gelip kutuyu kavrar, kaldırır
     ve açılış animasyonuna devreder.
   ───────────────────────────────────────────────────────────── */

const Q_ID = new CANNON.Quaternion();

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}
function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}
function easeInQuad(t) {
  return t * t;
}
function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

export class StudioCrane {
  constructor({ scene, world, mobile = false, onClank, onWhoosh } = {}) {
    this.scene = scene;
    this.world = world;
    this.mobile = mobile;
    this.onClank = onClank || (() => {});
    this.onWhoosh = onWhoosh || (() => {});

    this.scale = mobile ? 1.18 : 1.32;
    this.clawTopLocalY = 0.24 * this.scale;
    this.grabOffsetY = 0.56 * this.scale; // pençe merkezinden parmak uçlarına
    this.topLocal = new CANNON.Vec3(0, this.clawTopLocalY, 0);

    // Askı noktası ve ip uzunluğu
    this.home = { x: 0.25, y: 8.6, z: -0.35 };
    this.restRopeLen = 4.25;
    this.maxRopeLen = 8.4;

    this.anchor = new THREE.Vector3(this.home.x, this.home.y, this.home.z);
    this.anchorTarget = this.anchor.clone();
    this.anchorPrev = this.anchor.clone();

    this.ropeLen = this.restRopeLen;
    this.ropeTargetLen = this.restRopeLen;

    this.grip = 0.32;
    this.gripTarget = 0.32;
    this.isDragging = false;

    // Otomatik kutu alma (pick) sekansı
    this.pickTask = null;
    this.pickCtl = { on: false, x: this.home.x, y: this.home.y - this.restRopeLen, z: this.home.z };

    this.interactiveMeshes = [];
    this.lastHitAt = 0;

    this._buildPhysics();
    this._buildVisuals();
    this._buildCoiledCable();
  }

  configureForViewport(mobile) {
    this.mobile = mobile;
    this.home.x = mobile ? 0.0 : 0.28;
    this.home.y = mobile ? 8.9 : 8.5;
    this.home.z = mobile ? -0.2 : -0.35;
    this.restRopeLen = mobile ? 4.35 : 4.2;
    if (!this.pickCtl.on && !this.isDragging) {
      this.anchorTarget.set(this.home.x, this.home.y, this.home.z);
      this.ropeTargetLen = this.restRopeLen;
    }
  }

  _buildPhysics() {
    this.body = new CANNON.Body({
      mass: 1.35,
      linearDamping: 0.14,
      angularDamping: 0.52,
      allowSleep: false,
    });
    this.body.addShape(new CANNON.Sphere(0.22 * this.scale), new CANNON.Vec3(0, 0, 0));
    this.body.addShape(new CANNON.Sphere(0.19 * this.scale), new CANNON.Vec3(0, -0.3 * this.scale, 0));
    this.body.position.set(
      this.home.x,
      this.home.y - this.restRopeLen - this.clawTopLocalY,
      this.home.z
    );
    this.body.userData = { kind: 'claw' };
    this.world.addBody(this.body);

    this.body.addEventListener('collide', (e) => {
      const v = Math.abs(e.contact.getImpactVelocityAlongNormal());
      if (v < 1.6) return;
      const now = performance.now();
      if (now - this.lastHitAt < 140) return;
      this.lastHitAt = now;
      this.onClank(Math.min(1, v / 8));
    });

    // Fizik adım öncesi/sonrası ip kısıtı & doğal salınım
    this._top = new CANNON.Vec3();
    this._rel = new CANNON.Vec3();
    this._w = new CANNON.Vec3();
    this._up = new CANNON.Vec3();

    this.world.addEventListener('preStep', () => {
      this.anchorPrev.copy(this.anchor);

      if (this.pickCtl.on) {
        const p = this.body.position;
        const inv = 60;
        this.body.velocity.set(
          (this.pickCtl.x - p.x) * inv,
          (this.pickCtl.y - p.y) * inv,
          (this.pickCtl.z - p.z) * inv
        );
        this.body.angularVelocity.setZero();
        this.body.quaternion.slerp(Q_ID, 0.14, this.body.quaternion);
        this.body.quaternion.normalize();
        this.anchor.set(this.pickCtl.x, this.home.y, this.pickCtl.z);
        this.ropeLen = Math.max(0.4, this.home.y - (this.pickCtl.y + this.clawTopLocalY));
        return;
      }

      // Gergin ipte pençe yukarı askıya hizalanır
      this.body.pointToWorldFrame(this.topLocal, this._top);
      const dx = this.anchor.x - this._top.x;
      const dy = this.anchor.y - this._top.y;
      const dz = this.anchor.z - this._top.z;
      const len = Math.hypot(dx, dy, dz);

      if (len > this.ropeLen * 0.98 && len > 1e-4) {
        this.body.quaternion.vmult(new CANNON.Vec3(0, 1, 0), this._up);
        const k = 9.5 / len;
        const c = 0.36;
        this.body.torque.x += k * (this._up.y * dz - this._up.z * dy) - c * this.body.angularVelocity.x;
        this.body.torque.y += k * (this._up.z * dx - this._up.x * dz) - c * this.body.angularVelocity.y;
        this.body.torque.z += k * (this._up.x * dy - this._up.y * dx) - c * this.body.angularVelocity.z;
      }

      // Boştayken çok hafif atölye esintisiyle canlı salınım
      if (!this.isDragging) {
        const t = this.world.time;
        this.body.force.x += Math.sin(t * 0.72) * 0.85 + Math.sin(t * 1.41 + 1.1) * 0.35;
        this.body.force.z += Math.sin(t * 0.53 + 2.0) * 0.32;
      }
    });

    this.world.addEventListener('postStep', () => {
      if (this.pickCtl.on) return;
      this.body.pointToWorldFrame(this.topLocal, this._top);
      let dx = this._top.x - this.anchor.x;
      let dy = this._top.y - this.anchor.y;
      let dz = this._top.z - this.anchor.z;
      const len = Math.hypot(dx, dy, dz);
      if (len <= this.ropeLen) return;

      dx /= len;
      dy /= len;
      dz /= len;
      const excess = len - this.ropeLen;
      this.body.position.x -= dx * excess;
      this.body.position.y -= dy * excess;
      this.body.position.z -= dz * excess;

      this._top.vsub(this.body.position, this._rel);
      this.body.angularVelocity.cross(this._rel, this._w);
      const inv = 60;
      const vax = (this.anchor.x - this.anchorPrev.x) * inv;
      const vay = (this.anchor.y - this.anchorPrev.y) * inv;
      const vaz = (this.anchor.z - this.anchorPrev.z) * inv;
      const v = this.body.velocity;
      const vr = (v.x + this._w.x - vax) * dx + (v.y + this._w.y - vay) * dy + (v.z + this._w.z - vaz) * dz;
      if (vr > 0) {
        v.x -= dx * vr;
        v.y -= dy * vr;
        v.z -= dz * vr;
      }
    });
  }

  _buildVisuals() {
    this.group = new THREE.Group();
    this.group.name = 'studio-crane-claw';
    this.scene.add(this.group);

    this.inner = new THREE.Group();
    this.inner.scale.setScalar(this.scale);
    this.group.add(this.inner);

    const steelMat = new THREE.MeshStandardMaterial({
      color: 0xe3e5e8,
      metalness: 0.94,
      roughness: 0.22,
    });
    const carbonMat = new THREE.MeshStandardMaterial({
      color: 0x181816,
      metalness: 0.35,
      roughness: 0.42,
    });
    const accentMat = new THREE.MeshStandardMaterial({
      color: 0xe03a1b,
      metalness: 0.12,
      roughness: 0.42,
    });

    const addPart = (mesh, x, y, z, parent = this.inner) => {
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.userData.claw = true;
      parent.add(mesh);
      this.interactiveMeshes.push(mesh);
      return mesh;
    };

    // Üst kanca boynu ve silindirik motor gövdesi
    addPart(new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.072, 0.12, 20), steelMat), 0, 0.2, 0);
    addPart(new THREE.Mesh(new THREE.CylinderGeometry(0.195, 0.195, 0.23, 36), carbonMat), 0, 0.06, 0);
    addPart(new THREE.Mesh(new THREE.CylinderGeometry(0.202, 0.202, 0.052, 36), accentMat), 0, 0.07, 0);
    addPart(new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.202, 0.015, 36), steelMat), 0, 0.18, 0);
    addPart(new THREE.Mesh(new THREE.CylinderGeometry(0.195, 0.115, 0.1, 36), steelMat), 0, -0.105, 0);
    addPart(new THREE.Mesh(new THREE.SphereGeometry(0.048, 16, 12), steelMat), 0, -0.165, 0);

    // 6 adet hassas cıvata detayı
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      addPart(
        new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 6), steelMat),
        Math.cos(a) * 0.198,
        0.135,
        Math.sin(a) * 0.198
      );
    }

    // 3 adet eklemli çelik pençe parmağı
    const fingerCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.095, -0.06, 0),
      new THREE.Vector3(0.17, -0.2, 0),
      new THREE.Vector3(0.155, -0.365, 0),
      new THREE.Vector3(0.065, -0.46, 0),
    ]);
    const fingerGeo = new THREE.TubeGeometry(fingerCurve, 28, 0.025, 10);

    this.fingers = [];
    for (let k = 0; k < 3; k++) {
      const yaw = new THREE.Group();
      yaw.rotation.y = (k / 3) * Math.PI * 2 + 0.52;
      yaw.position.y = -0.125;
      this.inner.add(yaw);

      const pivot = new THREE.Group();
      pivot.position.x = 0.108;
      yaw.add(pivot);

      addPart(new THREE.Mesh(fingerGeo, steelMat), 0, 0, 0, pivot);
      addPart(new THREE.Mesh(new THREE.SphereGeometry(0.038, 14, 10), carbonMat), 0, 0, 0, pivot);
      addPart(new THREE.Mesh(new THREE.SphereGeometry(0.032, 12, 10), accentMat), 0.065, -0.46, 0, pivot);
      this.fingers.push(pivot);
    }
  }

  _buildCoiledCable() {
    this.coilCfg = {
      samples: this.mobile ? 380 : 720,
      radial: 6,
      turns: this.mobile ? 64 : 88,
      R: 0.056,
      r: 0.016,
    };

    const S = this.coilCfg.samples + 1;
    const RS = this.coilCfg.radial;
    this.coilGeo = new THREE.BufferGeometry();
    this.coilGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(S * RS * 3), 3));
    this.coilGeo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(S * RS * 3), 3));

    const colors = new Float32Array(S * RS * 3);
    const indices = [];
    const cInk = new THREE.Color('#181816');
    const cPaper = new THREE.Color('#eceae3');
    const cAcc = new THREE.Color('#e03a1b');

    for (let i = 0; i < S; i++) {
      const band = Math.floor((i / this.coilCfg.samples) * 24);
      const c = band % 6 === 5 ? cAcc : band % 2 ? cPaper : cInk;
      for (let j = 0; j < RS; j++) {
        const o = (i * RS + j) * 3;
        colors[o] = c.r;
        colors[o + 1] = c.g;
        colors[o + 2] = c.b;
      }
      if (i < S - 1) {
        for (let j = 0; j < RS; j++) {
          const a = i * RS + j;
          const b = i * RS + ((j + 1) % RS);
          const c2 = a + RS;
          const d = b + RS;
          indices.push(a, c2, b, b, c2, d);
        }
      }
    }

    this.coilGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    this.coilGeo.setIndex(indices);
    this.coilGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 6, 0), 14);

    this.coilMesh = new THREE.Mesh(
      this.coilGeo,
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.4,
        metalness: 0.06,
      })
    );
    this.coilMesh.castShadow = true;
    this.coilMesh.frustumCulled = false;
    this.coilMesh.userData.claw = true;
    this.scene.add(this.coilMesh);
    this.interactiveMeshes.push(this.coilMesh);

    // Verlet ip düğümleri
    this.rn = 16;
    this.ropePts = Array.from({ length: this.rn + 1 }, () => new THREE.Vector3());
    this.ropePrev = Array.from({ length: this.rn + 1 }, () => new THREE.Vector3());
    this.ropePts.forEach((p, i) => {
      p.set(this.anchor.x, this.anchor.y - (this.ropeLen * i) / this.rn, this.anchor.z);
      this.ropePrev[i].copy(p);
    });

    this.ropeCurve = new THREE.CatmullRomCurve3(this.ropePts, false, 'centripetal');
    this._cp = Array.from({ length: S }, () => new THREE.Vector3());
    this._cq = Array.from({ length: S }, () => new THREE.Vector3());
    this._t = new THREE.Vector3();
    this._n = new THREE.Vector3();
    this._b = new THREE.Vector3();
    this._tmp = new THREE.Vector3();
    this._cv = new CANNON.Vec3();
  }

  /** Pençeye tıklayınca parmakları şaklat ve hafifçe salla */
  clack() {
    if (this.pickCtl.on) return;
    this.gripTarget = -0.08;
    this.onClank(0.8);
    this.body.applyImpulse(new CANNON.Vec3((Math.random() < 0.5 ? -1 : 1) * 3.0, 1.4, 0));
    clearTimeout(this._clackTimer);
    this._clackTimer = setTimeout(() => {
      if (!this.pickCtl.on && !this.isDragging) {
        this.gripTarget = 0.32;
        this.onClank(0.35);
      }
    }, 260);
  }

  beginUserDrag() {
    this.cancelPick();
    this.isDragging = true;
    this.gripTarget = 1.0;
    this.body.angularDamping = 0.84;
    this.onClank(0.5);
  }

  updateUserDrag(targetWorldPos) {
    if (!this.isDragging) return;
    // Kablo makara gibi aşağı çekilince uzar
    const dist = targetWorldPos.distanceTo(this.anchor);
    if (dist > this.maxRopeLen) {
      targetWorldPos.sub(this.anchor).multiplyScalar(this.maxRopeLen / dist).add(this.anchor);
    }
    this.ropeLen = THREE.MathUtils.clamp(dist - this.clawTopLocalY * 0.25, this.restRopeLen, this.maxRopeLen);
    this.ropeTargetLen = this.ropeLen;

    // Yaylı takip (kutuları fiziksel olarak itebilir!)
    const dx = targetWorldPos.x - this.body.position.x;
    const dy = targetWorldPos.y - this.body.position.y;
    const dz = targetWorldPos.z - this.body.position.z;
    const k = 15;
    this.body.velocity.set(
      THREE.MathUtils.clamp(dx * k, -14, 14),
      THREE.MathUtils.clamp(dy * k, -14, 14),
      THREE.MathUtils.clamp(dz * k, -14, 14)
    );
  }

  endUserDrag() {
    this.isDragging = false;
    this.body.angularDamping = 0.52;
    this.gripTarget = 0.32;
    this.ropeTargetLen = this.restRopeLen;
    this.anchorTarget.set(this.home.x, this.home.y, this.home.z);
    this.onClank(0.48);
  }

  /** Kutu şelalesi düşerken vinci yukarı çek, yığın oturunca indir */
  retractForDrop() {
    this.cancelPick();
    this.body.collisionResponse = false;
    this.anchorTarget.set(this.home.x - 1.1, this.home.y + 4.8, this.home.z);
    this.ropeTargetLen = 2.6;
    this.gripTarget = 0.25;
  }

  descendToHome() {
    this.anchorTarget.set(this.home.x, this.home.y, this.home.z);
    this.ropeTargetLen = this.restRopeLen;
    this.gripTarget = 0.65;
    setTimeout(() => {
      if (!this.pickCtl.on) {
        this.body.collisionResponse = true;
        if (!this.isDragging) {
          this.gripTarget = 0.32;
          this.onClank(0.36);
        }
      }
    }, 620);
  }

  /** Sürüklenen pençe uçlarının hemen altında alınabilecek bir bilgi kutusu var mı? */
  findBoxUnderClaw(entries) {
    const tip = this._tmp.set(0, -this.grabOffsetY, 0).applyQuaternion(this.group.quaternion).add(this.group.position);
    let best = null;
    let bestDist = Infinity;

    for (const entry of entries) {
      if (entry.locked || entry.box.data.dolgu || !entry.active) continue;
      const box = entry.box;
      const p = box.group.position;
      const topY = p.y + box.h * 0.5;
      const horiz = Math.hypot(tip.x - p.x, tip.z - p.z);
      const dy = tip.y - topY;
      const radius = Math.max(box.w, box.d) * 0.55 + 0.25;
      if (horiz < radius && dy > -0.65 && dy < 1.35 && horiz < bestDist) {
        best = entry;
        bestDist = horiz;
      }
    }
    return best;
  }

  /**
   * Bir kutu seçildiğinde vinç gelir, kutuyu kavrar, havaya kaldırır,
   * bırakıp açılış sekansına devreder ve yerine sallanarak döner.
   */
  startPickSequence(entry, { onGrabbed, onLifted, reducedMotion = false } = {}) {
    this.cancelPick();
    this.isDragging = false;

    if (reducedMotion) {
      onGrabbed?.();
      onLifted?.();
      return;
    }

    const boxPos = entry.box.group.position.clone();
    const topY = boxPos.y + entry.box.h * 0.5;
    const grabY = topY + this.grabOffsetY;
    const hoverY = Math.max(topY + 1.55, 3.6);
    const liftY = grabY + 1.05;

    this.pickCtl.on = true;
    this.pickCtl.x = this.body.position.x;
    this.pickCtl.y = this.body.position.y;
    this.pickCtl.z = this.body.position.z;

    this.body.type = CANNON.Body.KINEMATIC;
    this.body.collisionResponse = false;
    this.body.velocity.setZero();
    this.body.angularVelocity.setZero();

    const startPos = new THREE.Vector3(this.pickCtl.x, this.pickCtl.y, this.pickCtl.z);
    const nearBox = Math.hypot(startPos.x - boxPos.x, startPos.z - boxPos.z) < 0.95 && startPos.y < topY + 2.2;

    this.pickTask = {
      entry,
      stage: nearBox ? 'descend' : 'approach',
      t: 0,
      startPos,
      boxStartPos: boxPos.clone(),
      targetX: boxPos.x,
      targetZ: boxPos.z,
      hoverY,
      grabY,
      liftY,
      onGrabbed,
      onLifted,
      grabTriggered: false,
    };

    this.gripTarget = 1.0;
    this.onClank(0.32);
  }

  cancelPick() {
    if (!this.pickCtl.on && !this.pickTask) return;
    this.pickTask = null;
    this.pickCtl.on = false;
    this.body.type = CANNON.Body.DYNAMIC;
    this.body.collisionResponse = true;
    this.body.velocity.set(0, 1.2, 0);
    this.body.angularVelocity.setZero();
    this.anchorTarget.set(this.home.x, this.home.y, this.home.z);
    this.ropeTargetLen = this.restRopeLen;
    this.gripTarget = 0.32;
  }

  _finishPick() {
    const task = this.pickTask;
    this.pickTask = null;
    this.pickCtl.on = false;

    this.gripTarget = 0.85;
    this.onClank(0.45);

    // Pençe fiziğe geri dönüp sallanarak yerine çekilir
    this.body.type = CANNON.Body.DYNAMIC;
    this.body.velocity.set((this.home.x - this.body.position.x) * 0.6, 2.2, (this.home.z - this.body.position.z) * 0.6);
    this.body.angularVelocity.setZero();
    this.anchorTarget.set(this.home.x, this.home.y, this.home.z);
    this.ropeTargetLen = this.restRopeLen;

    setTimeout(() => {
      if (!this.pickCtl.on) {
        this.body.collisionResponse = true;
        if (!this.isDragging) this.gripTarget = 0.32;
      }
    }, 650);

    task?.onLifted?.();
  }

  _updatePick(dt) {
    const task = this.pickTask;
    if (!task) return;
    task.t += dt;

    if (task.stage === 'approach') {
      const dur = 0.38;
      const p = clamp01(task.t / dur);
      const e = easeInOutCubic(p);
      this.pickCtl.x = THREE.MathUtils.lerp(task.startPos.x, task.targetX, e);
      this.pickCtl.y = THREE.MathUtils.lerp(task.startPos.y, task.hoverY, e);
      this.pickCtl.z = THREE.MathUtils.lerp(task.startPos.z, task.targetZ, e);
      if (p >= 1) {
        task.stage = 'descend';
        task.t = 0;
        task.startPos.set(this.pickCtl.x, this.pickCtl.y, this.pickCtl.z);
      }
    } else if (task.stage === 'descend') {
      const dur = 0.24;
      const p = clamp01(task.t / dur);
      const e = easeInQuad(p);
      this.pickCtl.x = THREE.MathUtils.lerp(task.startPos.x, task.targetX, e);
      this.pickCtl.y = THREE.MathUtils.lerp(task.startPos.y, task.grabY, e);
      this.pickCtl.z = THREE.MathUtils.lerp(task.startPos.z, task.targetZ, e);
      if (p >= 1) {
        task.stage = 'clamp';
        task.t = 0;
        this.gripTarget = -0.06;
        this.onClank(0.85);
        if (!task.grabTriggered) {
          task.grabTriggered = true;
          task.onGrabbed?.();
        }
      }
    } else if (task.stage === 'clamp') {
      if (task.t >= 0.13) {
        task.stage = 'lift';
        task.t = 0;
        this.onWhoosh(0.6);
      }
    } else if (task.stage === 'lift') {
      const dur = 0.36;
      const p = clamp01(task.t / dur);
      const e = easeOutCubic(p);
      this.pickCtl.y = THREE.MathUtils.lerp(task.grabY, task.liftY, e);

      // Kutuyu pençeyle birlikte hafif salınarak kaldır!
      const liftDy = this.pickCtl.y - task.grabY;
      task.entry.box.group.position.set(
        task.boxStartPos.x,
        task.boxStartPos.y + liftDy,
        task.boxStartPos.z
      );
      if (p >= 1) {
        this._finishPick();
      }
    }
  }

  _updateRope(dt) {
    this.body.pointToWorldFrame(this.topLocal, this._cv);
    this.ropePts[0].copy(this.anchor);
    this.ropePts[this.rn].set(this._cv.x, this._cv.y, this._cv.z);

    const g = -14 * dt * dt;
    for (let i = 1; i < this.rn; i++) {
      const p = this.ropePts[i];
      const q = this.ropePrev[i];
      const vx = (p.x - q.x) * 0.94;
      const vy = (p.y - q.y) * 0.94;
      const vz = (p.z - q.z) * 0.94;
      q.copy(p);
      p.x += vx;
      p.y += vy + g;
      p.z += vz;
    }

    const seg = this.ropeLen / this.rn;
    for (let it = 0; it < 20; it++) {
      for (let i = 0; i < this.rn; i++) {
        const a = this.ropePts[i];
        const b = this.ropePts[i + 1];
        this._tmp.subVectors(b, a);
        const d = this._tmp.length() || 1e-6;
        const diff = (d - seg) / d;
        const wa = i === 0 ? 0 : i + 1 === this.rn ? 1 : 0.5;
        const wb = i + 1 === this.rn ? 0 : i === 0 ? 1 : 0.5;
        a.addScaledVector(this._tmp, diff * wa);
        b.addScaledVector(this._tmp, -diff * wb);
      }
    }
  }

  _updateCoil() {
    const N = this.coilCfg.samples;
    const RS = this.coilCfg.radial;
    for (let i = 0; i <= N; i++) {
      this.ropeCurve.getPoint(i / N, this._cp[i]);
    }

    this._n.set(1, 0, 0);
    for (let i = 0; i <= N; i++) {
      this._t.subVectors(this._cp[Math.min(N, i + 1)], this._cp[Math.max(0, i - 1)]).normalize();
      this._n.addScaledVector(this._t, -this._n.dot(this._t)).normalize();
      this._b.crossVectors(this._t, this._n);
      const th = (i / N) * this.coilCfg.turns * Math.PI * 2;
      const taper = Math.min(1, i / 14, (N - i) / 14);
      const R = this.coilCfg.R * taper;
      this._cq[i]
        .copy(this._cp[i])
        .addScaledVector(this._n, Math.cos(th) * R)
        .addScaledVector(this._b, Math.sin(th) * R);
    }

    const pos = this.coilGeo.attributes.position.array;
    const nor = this.coilGeo.attributes.normal.array;
    this._n.set(0, 0, 1);

    for (let i = 0; i <= N; i++) {
      this._t.subVectors(this._cq[Math.min(N, i + 1)], this._cq[Math.max(0, i - 1)]).normalize();
      this._n.addScaledVector(this._t, -this._n.dot(this._t));
      if (this._n.lengthSq() < 1e-8) {
        this._n.set(1, 0, 0).addScaledVector(this._t, -this._t.x);
      }
      this._n.normalize();
      this._b.crossVectors(this._t, this._n);

      for (let j = 0; j < RS; j++) {
        const ph = (j / RS) * Math.PI * 2;
        const c = Math.cos(ph);
        const s = Math.sin(ph);
        this._tmp.copy(this._n).multiplyScalar(c).addScaledVector(this._b, s);
        const o = (i * RS + j) * 3;
        nor[o] = this._tmp.x;
        nor[o + 1] = this._tmp.y;
        nor[o + 2] = this._tmp.z;
        pos[o] = this._cq[i].x + this._tmp.x * this.coilCfg.r;
        pos[o + 1] = this._cq[i].y + this._tmp.y * this.coilCfg.r;
        pos[o + 2] = this._cq[i].z + this._tmp.z * this.coilCfg.r;
      }
    }

    this.coilGeo.attributes.position.needsUpdate = true;
    this.coilGeo.attributes.normal.needsUpdate = true;
  }

  update(dt) {
    if (this.pickCtl.on) {
      this._updatePick(dt);
    } else if (!this.isDragging) {
      // Askı ve makara yumuşakça ev konumuna geri sarılır
      const k = 1 - Math.exp(-dt * 3.2);
      this.anchor.lerp(this.anchorTarget, k);
      this.ropeLen += (this.ropeTargetLen - this.ropeLen) * k;
    }

    this.group.position.set(this.body.position.x, this.body.position.y, this.body.position.z);
    this.group.quaternion.set(
      this.body.quaternion.x,
      this.body.quaternion.y,
      this.body.quaternion.z,
      this.body.quaternion.w
    );

    this.grip += (this.gripTarget - this.grip) * Math.min(1, dt * 15);
    const angle = THREE.MathUtils.lerp(-0.24, 0.72, this.grip);
    for (const f of this.fingers) {
      f.rotation.z = angle;
    }

    this._updateRope(dt);
    this._updateCoil();
  }
}
