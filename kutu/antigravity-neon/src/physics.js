import * as CANNON from 'cannon-es';
import * as THREE from 'three';

/* ─────────────────────────────────────────────────────────────
   FİZİK DÜNYASI (cannon-es)
   Gerçekçi karton sürtünmesi, çarpışma ses tetikleri ve ekran
   boyutuna göre otomatik uyarlanan görünmez sahne duvarları.
   ───────────────────────────────────────────────────────────── */

export class PhysicsWorld {
  constructor({ onImpact } = {}) {
    this.onImpact = onImpact || (() => {});

    this.world = new CANNON.World({
      gravity: new CANNON.Vec3(0, -18.5, 0),
    });
    this.world.broadphase = new CANNON.SAPBroadphase(this.world);
    this.world.allowSleep = false;
    this.world.solver.iterations = 12;

    this.floorMat = new CANNON.Material('floor');
    this.boxMat = new CANNON.Material('cardboard');

    this.world.addContactMaterial(
      new CANNON.ContactMaterial(this.floorMat, this.boxMat, {
        friction: 0.56,
        restitution: 0.2,
        contactEquationStiffness: 1e7,
        contactEquationRelaxation: 3,
      })
    );

    this.world.addContactMaterial(
      new CANNON.ContactMaterial(this.boxMat, this.boxMat, {
        friction: 0.42,
        restitution: 0.28,
        contactEquationStiffness: 1e7,
        contactEquationRelaxation: 3,
      })
    );

    // Floor static plane (y = 0)
    this.floorBody = new CANNON.Body({
      type: CANNON.Body.STATIC,
      material: this.floorMat,
      shape: new CANNON.Plane(),
    });
    this.floorBody.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
    this.floorBody.userData = { kind: 'floor' };
    this.world.addBody(this.floorBody);

    // Invisible boundary walls + ceiling (updated dynamically from camera frustum!)
    this.walls = {
      left: this._createWall(0, Math.PI / 2, 0),
      right: this._createWall(0, -Math.PI / 2, 0),
      back: this._createWall(0, 0, 0),
      front: this._createWall(0, Math.PI, 0),
      ceiling: this._createWall(Math.PI / 2, 0, 0),
    };
    this.walls.ceiling.position.set(0, 9.5, 0);
    this.bounds = { minX: -6, maxX: 6, minZ: -4.5, maxZ: 4.5 };

    this.entries = [];
  }

  _createWall(rx, ry, rz) {
    const body = new CANNON.Body({
      type: CANNON.Body.STATIC,
      material: this.floorMat,
      shape: new CANNON.Plane(),
    });
    body.quaternion.setFromEuler(rx, ry, rz);
    body.userData = { kind: 'wall' };
    this.world.addBody(body);
    return body;
  }

  /**
   * Computes visible floor rectangle from the current camera and keeps all
   * boxes strictly inside screen bounds on both desktop and portrait mobile.
   */
  updateBoundsFromCamera(camera) {
    camera.updateMatrixWorld();
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const raycaster = new THREE.Raycaster();
    const ndcCorners = [
      new THREE.Vector2(-0.88, -0.82),
      new THREE.Vector2(0.88, -0.82),
      new THREE.Vector2(-0.88, 0.82),
      new THREE.Vector2(0.88, 0.82),
    ];

    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    const hit = new THREE.Vector3();

    for (const ndc of ndcCorners) {
      raycaster.setFromCamera(ndc, camera);
      if (raycaster.ray.intersectPlane(plane, hit)) {
        minX = Math.min(minX, hit.x);
        maxX = Math.max(maxX, hit.x);
        minZ = Math.min(minZ, hit.z);
        maxZ = Math.max(maxZ, hit.z);
      }
    }

    if (!Number.isFinite(minX)) return;

    // Clamp to tasteful studio margins so boxes remain clearly within frame
    const padX = Math.max(0.45, (maxX - minX) * 0.06);
    const padZ = Math.max(0.55, (maxZ - minZ) * 0.07);

    this.bounds = {
      minX: Math.max(-7.8, minX + padX),
      maxX: Math.min(7.8, maxX - padX),
      minZ: Math.max(-6.2, minZ + padZ),
      maxZ: Math.min(6.2, maxZ - padZ),
    };

    this.walls.left.position.set(this.bounds.minX, 0, 0);
    this.walls.right.position.set(this.bounds.maxX, 0, 0);
    this.walls.back.position.set(0, 0, this.bounds.minZ);
    this.walls.front.position.set(0, 0, this.bounds.maxZ);

    // Gently nudge any box that ended up outside after a window resize / orientation switch
    for (const entry of this.entries) {
      const b = entry.body;
      b.position.x = THREE.MathUtils.clamp(b.position.x, this.bounds.minX + 0.8, this.bounds.maxX - 0.8);
      b.position.z = THREE.MathUtils.clamp(b.position.z, this.bounds.minZ + 0.8, this.bounds.maxZ - 0.8);
    }
  }

  addBox(cardboardBox, initialPos, initialYaw = 0) {
    const halfExtents = new CANNON.Vec3(
      cardboardBox.w * 0.5,
      cardboardBox.h * 0.5,
      cardboardBox.d * 0.5
    );

    const body = new CANNON.Body({
      mass: cardboardBox.mass,
      material: this.boxMat,
      shape: new CANNON.Box(halfExtents),
      linearDamping: 0.2,
      angularDamping: 0.3,
    });

    body.position.set(initialPos.x, initialPos.y, initialPos.z);
    body.quaternion.setFromEuler(0, initialYaw, 0);
    body.userData = {
      kind: 'box',
      boxId: cardboardBox.data.id,
      pitch: cardboardBox.pitch,
    };

    body.addEventListener('collide', (event) => {
      const speed = Math.abs(event.contact.getImpactVelocityAlongNormal());
      if (speed > 0.72) {
        const otherKind = event.body?.userData?.kind;
        this.onImpact(speed, cardboardBox.pitch, otherKind === 'box');
      }
    });

    this.world.addBody(body);

    const entry = { box: cardboardBox, body, locked: false, active: true };
    this.entries.push(entry);
    return entry;
  }

  setBodyActive(entry, isActive) {
    if (entry.active === isActive) return;
    entry.active = isActive;
    entry.box.group.visible = isActive;
    if (isActive) {
      if (!this.world.bodies.includes(entry.body)) {
        this.world.addBody(entry.body);
      }
    } else if (this.world.bodies.includes(entry.body)) {
      this.world.removeBody(entry.body);
    }
  }

  lockBody(entry) {
    entry.locked = true;
    entry.body.type = CANNON.Body.KINEMATIC;
    entry.body.velocity.setZero();
    entry.body.angularVelocity.setZero();
    entry.body.updateMassProperties();
  }

  unlockBody(entry) {
    entry.locked = false;
    entry.body.type = CANNON.Body.DYNAMIC;
    entry.body.mass = entry.box.mass;
    entry.body.position.copy(entry.box.group.position);
    entry.body.quaternion.copy(entry.box.group.quaternion);
    entry.body.velocity.set(0, -0.25, 0);
    entry.body.angularVelocity.setZero();
    entry.body.updateMassProperties();
  }

  step(dt) {
    const clampedDt = Math.min(dt, 1 / 30);
    this.world.step(1 / 60, clampedDt, 3);

    for (const entry of this.entries) {
      if (!entry.active) continue;
      if (entry.locked) {
        // Keep kinematic physics collider synced with open box so other boxes bounce off it!
        entry.body.position.set(
          entry.box.group.position.x,
          entry.box.group.position.y,
          entry.box.group.position.z
        );
        entry.body.quaternion.set(
          entry.box.group.quaternion.x,
          entry.box.group.quaternion.y,
          entry.box.group.quaternion.z,
          entry.box.group.quaternion.w
        );
      } else {
        // Guard against any extreme NaN or tunneling
        if (entry.body.position.y < entry.box.h * 0.25 - 0.4) {
          entry.body.position.y = entry.box.h * 0.55;
          entry.body.velocity.y = Math.max(0, entry.body.velocity.y);
        }
        entry.box.group.position.set(
          entry.body.position.x,
          entry.body.position.y,
          entry.body.position.z
        );
        entry.box.group.quaternion.set(
          entry.body.quaternion.x,
          entry.body.quaternion.y,
          entry.body.quaternion.z,
          entry.body.quaternion.w
        );
      }
    }
  }
}
