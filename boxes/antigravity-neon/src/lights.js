import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export function setupLights(scene, { mobile = false, renderer = null } = {}) {
  const hemi = new THREE.HemisphereLight(0xfaf9f5, 0xb8b5ac, 1.2);
  hemi.position.set(0, 12, 0);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xfffcf6, 1.9);
  sun.position.set(-6.5, 14.5, 7.5);
  sun.castShadow = true;

  const shadowRes = mobile ? 1024 : 2048;
  sun.shadow.mapSize.set(shadowRes, shadowRes);
  sun.shadow.camera.left = -13;
  sun.shadow.camera.right = 13;
  sun.shadow.camera.top = 13;
  sun.shadow.camera.bottom = -13;
  sun.shadow.camera.near = 2;
  sun.shadow.camera.far = 36;
  sun.shadow.bias = -0.00035;
  sun.shadow.normalBias = 0.022;
  sun.shadow.radius = 3;

  scene.add(sun);

  if (renderer) {
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.42;
    pmrem.dispose();
  }

  return { hemi, sun };
}
