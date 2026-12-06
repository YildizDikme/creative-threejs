import * as THREE from 'three';

/* ───────── easing ───────── */
export const ease = {
  linear: (t) => t,
  inOutCubic: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  outCubic: (t) => 1 - Math.pow(1 - t, 3),
  inCubic: (t) => t * t * t,
  outQuint: (t) => 1 - Math.pow(1 - t, 5),
  outExpo: (t) => (t === 1 ? 1 : 1 - Math.pow(2, -10 * t)),
  inOutExpo: (t) =>
    t === 0 ? 0 : t === 1 ? 1 : t < 0.5 ? Math.pow(2, 20 * t - 10) / 2 : (2 - Math.pow(2, -20 * t + 10)) / 2,
  outBack: (t, s = 1.70158) => 1 + (s + 1) * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2),
  inBack: (t, s = 1.70158) => (s + 1) * t * t * t - s * t * t,
  outElastic: (t) =>
    t === 0 || t === 1 ? t : Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * ((2 * Math.PI) / 3)) + 1,
};

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
/* kare-hızından bağımsız yumuşak takip */
export const damp = (a, b, lambda, dt) => lerp(a, b, 1 - Math.exp(-lambda * dt));

/* ───────── tween ───────── */
const tweens = new Set();
export function tween(duration, onUpdate, { easing = ease.inOutCubic, delay = 0 } = {}) {
  return new Promise((resolve) => {
    tweens.add({ t: -delay, duration, onUpdate, easing, resolve });
  });
}
export const wait = (s) => tween(s, () => {});
export function updateTweens(dt) {
  for (const tw of tweens) {
    tw.t += dt;
    if (tw.t < 0) continue;
    const p = clamp(tw.t / tw.duration);
    tw.onUpdate(tw.easing(p), p);
    if (p >= 1) {
      tweens.delete(tw);
      tw.resolve();
    }
  }
}

/* ───────── parçacıklar: toz + dolgu köpükleri ───────── */
export class Particles {
  constructor(scene, dustTex, { mobile }) {
    this.scene = scene;
    this.dust = [];
    this.peanuts = [];
    const dustMat = new THREE.SpriteMaterial({
      map: dustTex,
      color: 0xd9ccb4,
      transparent: true,
      depthWrite: false,
      opacity: 0,
    });
    const nDust = mobile ? 24 : 48;
    for (let i = 0; i < nDust; i++) {
      const s = new THREE.Sprite(dustMat.clone());
      s.visible = false;
      scene.add(s);
      this.dust.push({ s, life: 0, max: 1, vel: new THREE.Vector3(), size: 1 });
    }
    // köpük: kısa, kıvrık "S" parçalar
    const geo = new THREE.CapsuleGeometry(0.045, 0.09, 3, 8);
    const mat = new THREE.MeshStandardMaterial({ color: 0xf7f3ea, roughness: 0.85 });
    const nPea = mobile ? 18 : 36;
    for (let i = 0; i < nPea; i++) {
      const m = new THREE.Mesh(geo, mat);
      m.castShadow = !mobile;
      m.visible = false;
      scene.add(m);
      this.peanuts.push({ m, life: 0, vel: new THREE.Vector3(), spin: new THREE.Vector3(), resting: false });
    }
    this.dustI = 0;
    this.peaI = 0;
  }

  puff(pos, strength = 1) {
    const n = Math.round(3 + strength * 5);
    for (let i = 0; i < n; i++) {
      const p = this.dust[this.dustI++ % this.dust.length];
      const a = Math.random() * Math.PI * 2;
      const sp = (0.6 + Math.random() * 1.4) * (0.6 + strength);
      p.vel.set(Math.cos(a) * sp, 0.15 + Math.random() * 0.5, Math.sin(a) * sp);
      p.s.position.set(pos.x + Math.cos(a) * 0.3, 0.08, pos.z + Math.sin(a) * 0.3);
      p.size = 0.35 + Math.random() * 0.45 * (0.5 + strength);
      p.life = 0;
      p.max = 0.7 + Math.random() * 0.6;
      p.s.visible = true;
      p.peak = 0.25 + 0.35 * Math.min(1, strength);
    }
  }

  burst(origin, count = 12) {
    for (let i = 0; i < count; i++) {
      const p = this.peanuts[this.peaI++ % this.peanuts.length];
      const a = Math.random() * Math.PI * 2;
      const sp = 1 + Math.random() * 2.2;
      p.vel.set(Math.cos(a) * sp, 3.2 + Math.random() * 2.6, Math.sin(a) * sp * 0.7 + 0.6);
      p.spin.set(Math.random() * 12 - 6, Math.random() * 12 - 6, Math.random() * 12 - 6);
      p.m.position.copy(origin);
      p.m.position.x += (Math.random() - 0.5) * 0.5;
      p.m.position.z += (Math.random() - 0.5) * 0.4;
      p.m.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      p.m.scale.setScalar(0.8 + Math.random() * 0.5);
      p.m.visible = true;
      p.life = 0;
      p.resting = false;
    }
  }

  update(dt) {
    for (const p of this.dust) {
      if (!p.s.visible) continue;
      p.life += dt;
      const k = p.life / p.max;
      if (k >= 1) {
        p.s.visible = false;
        continue;
      }
      p.vel.multiplyScalar(Math.exp(-3.2 * dt));
      p.s.position.addScaledVector(p.vel, dt);
      const s = p.size * (0.6 + k * 1.4);
      p.s.scale.set(s, s, s);
      p.s.material.opacity = p.peak * Math.sin(Math.min(1, k * 3) * Math.PI * 0.5) * (1 - k);
    }
    for (const p of this.peanuts) {
      if (!p.m.visible) continue;
      p.life += dt;
      if (!p.resting) {
        p.vel.y -= 14 * dt;
        p.m.position.addScaledVector(p.vel, dt);
        p.m.rotation.x += p.spin.x * dt;
        p.m.rotation.y += p.spin.y * dt;
        p.m.rotation.z += p.spin.z * dt;
        if (p.m.position.y < 0.05) {
          p.m.position.y = 0.05;
          if (Math.abs(p.vel.y) > 1.2) {
            p.vel.y *= -0.35;
            p.vel.x *= 0.5;
            p.vel.z *= 0.5;
            p.spin.multiplyScalar(0.4);
          } else {
            p.resting = true;
            p.m.rotation.x = Math.PI / 2;
          }
        }
      }
      if (p.life > 4.5) {
        const s = p.m.scale.x - dt * 1.5;
        if (s <= 0.02) p.m.visible = false;
        else p.m.scale.setScalar(s);
      }
    }
  }
}
