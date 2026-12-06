import * as THREE from 'three';

/* ─────────────────────────────────────────────────────────────
   IŞIK — bilerek sade tutuldu, buradan ayarlayabilirsin.
   Bir gökyüzü/zemin ışığı (yumuşak dolgu) + bir güneş (gölge).
   ───────────────────────────────────────────────────────────── */
export function setupLights(scene, { mobile = false } = {}) {
  // Genel dolgu: üstten sıcak beyaz, alttan zemin rengi yansıması
  const hemi = new THREE.HemisphereLight(0xfff6ea, 0xb9a98f, 1.35);
  scene.add(hemi);

  // Ana ışık + gölge
  const sun = new THREE.DirectionalLight(0xffffff, 1.9);
  sun.position.set(-6, 14, 7);
  sun.castShadow = true;
  sun.shadow.mapSize.set(mobile ? 1024 : 2048, mobile ? 1024 : 2048);
  sun.shadow.camera.left = -14;
  sun.shadow.camera.right = 14;
  sun.shadow.camera.top = 14;
  sun.shadow.camera.bottom = -14;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 40;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  sun.shadow.radius = 4; // PCFSoft'ta etkisiz; VSM'e geçersen yumuşaklık
  scene.add(sun);

  return { hemi, sun };
}
