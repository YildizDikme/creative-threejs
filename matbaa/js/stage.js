// Sahne: renderer, stüdyo ışığı, temas gölgesi, kamera, mockup dışa aktarımı
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { HorizontalBlurShader } from 'three/addons/shaders/HorizontalBlurShader.js';
import { VerticalBlurShader } from 'three/addons/shaders/VerticalBlurShader.js';

export const SCENES = [
  { id: 'studyo', name: 'Stüdyo beyaz', base: '#E9E8E4', hi: '#FBFAF8', dark: false },
  { id: 'bej', name: 'Bej', base: '#E3D6C3', hi: '#F4ECE0', dark: false },
  { id: 'adacayi', name: 'Adaçayı', base: '#BFCBBB', hi: '#DCE4D7', dark: false },
  { id: 'pembe', name: 'Pudra', base: '#EBCFC8', hi: '#F8E9E4', dark: false },
  { id: 'gece', name: 'Gece mavisi', base: '#18243A', hi: '#2D3F5E', dark: true },
  { id: 'koyu', name: 'Koyu', base: '#141517', hi: '#2C2E33', dark: true },
];

// Gölge titremesi düzeltmesi: artık her zaman açık.
// (Video çekimi için eski, titreyen gölge ?eskigolge ile hâlâ görülebilir.)
export const GOLGE_FIX = !new URLSearchParams(location.search).has('eskigolge');

// PERFORMANS: telefon / dokunmatik cihazda daha hafif ayarlar
const LOW_POWER = matchMedia('(pointer: coarse)').matches || Math.min(screen.width, screen.height) < 820;

export class Stage {
  constructor(container) {
    this.container = container;
    const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, LOW_POWER ? 1.5 : 2));
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.NeutralToneMapping;
    r.toneMappingExposure = 1.0;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    // gölge haritası yalnızca ürün değişince yeniden çizilir (kamera dönerken değil)
    r.shadowMap.autoUpdate = false;
    r.shadowMap.needsUpdate = true;
    r.setClearColor(0x000000, 0);
    r.domElement.className = 'gl';
    container.prepend(r.domElement);
    this.renderer = r;

    this.scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(r);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.85;

    this.camera = new THREE.PerspectiveCamera(30, 1, 0.02, 400);
    this.camera.position.set(4, 3, 8);
    this.controls = new OrbitControls(this.camera, r.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.maxPolarAngle = Math.PI * 0.495;
    this.controls.minDistance = 0.4;
    this.controls.maxDistance = 60;
    this.controls.autoRotateSpeed = 1.6;

    // ışıklar
    const key = new THREE.DirectionalLight(0xffffff, 2.1);
    key.position.set(-4, 7, 5);
    key.castShadow = true;
    const ms = GOLGE_FIX && !LOW_POWER ? Math.min(4096, r.capabilities.maxTextureSize) : 2048;
    key.shadow.mapSize.set(ms, ms);
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.012;
    key.shadow.radius = 4;
    this.scene.add(key, key.target);
    this.key = key;
    const fill = new THREE.DirectionalLight(0xfff4e8, 0.55);
    fill.position.set(6, 3, 4);
    this.scene.add(fill);
    const rim = new THREE.DirectionalLight(0xe8f0ff, 0.9);
    rim.position.set(1, 4, -7);
    this.scene.add(rim);
    this.rimLight = rim;

    // zemin: yalnızca gölge alır, arka plan CSS gradyanıdır
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.ShadowMaterial({ opacity: 0.13 }));
    floor.rotation.x = -Math.PI / 2;
    // Ürünün tabanı y=0'da. Zemin ve temas gölgesi biraz altta durur ve derinlik yazmaz:
    // aynı düzlemde z-fighting (döndürürken gölge titremesi) olmaz.
    if (GOLGE_FIX) {
      floor.position.y = -0.003;
      floor.material.depthWrite = false;
      floor.renderOrder = 0;
    }
    floor.receiveShadow = true;
    this.scene.add(floor);
    this.floor = floor;

    this.world = new THREE.Group();     // konum (zemine oturtma)
    this.orient = new THREE.Group();    // yönelim (çevirme / sunum)
    this.world.add(this.orient);
    this.scene.add(this.world);

    this.initContactShadow();
    this.setScene(SCENES[0]);
    this.resize();
    new ResizeObserver(() => this.resize()).observe(container);
  }

  initContactShadow() {
    const res = LOW_POWER ? 512 : 1024;
    this.cs = {};
    const cs = this.cs;
    cs.group = new THREE.Group();
    if (GOLGE_FIX) cs.group.position.y = -0.006;
    this.scene.add(cs.group);
    cs.rt = new THREE.WebGLRenderTarget(res, res); cs.rt.texture.generateMipmaps = false;
    cs.rtBlur = new THREE.WebGLRenderTarget(res, res); cs.rtBlur.texture.generateMipmaps = false;
    const geo = new THREE.PlaneGeometry(1, 1).rotateX(Math.PI / 2);
    cs.plane = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: cs.rt.texture, transparent: true, depthWrite: false, opacity: 0.8 }));
    cs.plane.renderOrder = 1;
    cs.plane.scale.y = -1;
    cs.plane.position.y = GOLGE_FIX ? 0.004 : 0.0005; // düzeltmede dünya y = -0.002 (zeminin üstü, ürün tabanının altı)
    cs.group.add(cs.plane);
    cs.blurPlane = new THREE.Mesh(geo);
    cs.blurPlane.visible = false;
    cs.group.add(cs.blurPlane);
    cs.camera = new THREE.OrthographicCamera(-0.5, 0.5, 0.5, -0.5, 0, 1);
    cs.camera.rotation.x = Math.PI / 2;
    cs.group.add(cs.camera);
    cs.depth = new THREE.MeshDepthMaterial();
    cs.depth.userData.darkness = { value: 1.4 };
    cs.depth.onBeforeCompile = (shader) => {
      shader.uniforms.darkness = cs.depth.userData.darkness;
      shader.fragmentShader = `uniform float darkness;\n${shader.fragmentShader.replace(
        'gl_FragColor = vec4( vec3( 1.0 - fragCoordZ ), opacity );',
        'gl_FragColor = vec4( vec3( 0.0 ), ( 1.0 - fragCoordZ ) * darkness );')}`;
    };
    cs.depth.depthTest = false; cs.depth.depthWrite = false;
    cs.depth.side = THREE.DoubleSide;
    cs.hBlur = new THREE.ShaderMaterial(HorizontalBlurShader); cs.hBlur.depthTest = false;
    cs.vBlur = new THREE.ShaderMaterial(VerticalBlurShader); cs.vBlur.depthTest = false;
    this.fitContactShadow(4, 1.2);
  }

  fitContactShadow(size, height) {
    const cs = this.cs;
    cs.size = size;
    cs.plane.scale.set(size, -1, size);
    cs.blurPlane.scale.set(size, 1, size);
    cs.camera.left = -size / 2; cs.camera.right = size / 2; cs.camera.top = size / 2; cs.camera.bottom = -size / 2;
    cs.camera.near = 0; cs.camera.far = height;
    cs.camera.updateProjectionMatrix();
  }

  renderContactShadow() {
    const cs = this.cs, r = this.renderer;
    const prevAlpha = r.getClearAlpha();
    cs.plane.visible = false; this.floor.visible = false;
    const sm = r.shadowMap.enabled; r.shadowMap.enabled = false;
    this.scene.overrideMaterial = cs.depth;
    r.setClearColor(0x000000, 0);
    r.setRenderTarget(cs.rt);
    r.clear();
    r.render(this.scene, cs.camera);
    this.scene.overrideMaterial = null;
    const blur = (amount) => {
      cs.blurPlane.visible = true;
      cs.blurPlane.material = cs.hBlur; cs.hBlur.uniforms.tDiffuse.value = cs.rt.texture; cs.hBlur.uniforms.h.value = amount / 256;
      r.setRenderTarget(cs.rtBlur); r.render(cs.blurPlane, cs.camera);
      cs.blurPlane.material = cs.vBlur; cs.vBlur.uniforms.tDiffuse.value = cs.rtBlur.texture; cs.vBlur.uniforms.v.value = amount / 256;
      r.setRenderTarget(cs.rt); r.render(cs.blurPlane, cs.camera);
      cs.blurPlane.visible = false;
    };
    blur(1.6); blur(0.6);
    r.setRenderTarget(null);
    r.setClearAlpha(prevAlpha);
    r.shadowMap.enabled = sm;
    cs.plane.visible = true; this.floor.visible = true;
  }

  // Işıkları ve gölgeleri ürün boyutuna göre ayarla
  fitLights(radius, height) {
    const k = this.key;
    const d = Math.max(radius, 0.5);
    k.position.set(-0.55 * d * 4, 1.0 * d * 4 + height, 0.7 * d * 4);
    k.target.position.set(0, height * 0.3, 0);
    const c = k.shadow.camera;
    c.near = 0.1; c.far = d * 12 + height * 2;
    if (!GOLGE_FIX) {
      c.left = -d * 1.6; c.right = d * 1.6; c.top = d * 1.6; c.bottom = -d * 1.6;
      c.updateProjectionMatrix();
      k.shadow.normalBias = 0.004 * d;
      this.fitContactShadow(d * 4.2, Math.max(height * 0.75, d * 0.5));
      return;
    }
    this.shadowExtent = 0;
    this.setShadowExtent(d);
    this.fitContactShadow(d * 4.2, Math.max(height * 0.75, d * 0.5) + 0.006);
  }

  // Gölge haritası kadrajı: katlanmış üründe sıkı tutulur (daha ince doku → kenarlar kıpırdamaz)
  setShadowExtent(r) {
    if (!GOLGE_FIX) return;
    r = Math.max(r, 0.3);
    if (Math.abs(r - this.shadowExtent) < 1e-4) return;
    this.shadowExtent = r;
    const k = this.key, c = k.shadow.camera, e = r * 1.35;
    c.left = -e; c.right = e; c.top = e; c.bottom = -e;
    c.updateProjectionMatrix();
    k.shadow.normalBias = 0.0035 * r;
    if (k.shadow.map) k.shadow.needsUpdate = true;
  }

  // Yakın/uzak düzlemi mesafeye göre ayarla: derinlik hassasiyeti ~100 kat artar
  fitClipPlanes() {
    if (!GOLGE_FIX) return;
    const cam = this.camera;
    const dist = cam.position.distanceTo(this.controls.target);
    const near = Math.min(Math.max(dist * 0.02, 0.01), 2), far = dist * 10 + 20;
    if (Math.abs(near - cam.near) / cam.near > 0.05 || Math.abs(far - cam.far) / cam.far > 0.05) {
      cam.near = near; cam.far = far; cam.updateProjectionMatrix();
    }
  }

  setScene(sc) {
    this.sceneStyle = sc;
    this.container.style.setProperty('--scene-bg', `radial-gradient(ellipse 85% 75% at 50% 42%, ${sc.hi} 0%, ${sc.base} 70%)`);
    this.container.style.background = `radial-gradient(ellipse 85% 75% at 50% 42%, ${sc.hi} 0%, ${sc.base} 72%)`;
    this.cs.plane.material.opacity = sc.dark ? 0.95 : 0.72;
    this.floor.material.opacity = sc.dark ? 0.28 : 0.12;
    this.rimLight.intensity = sc.dark ? 1.8 : 0.9;
    this.scene.environmentIntensity = sc.dark ? 0.75 : 0.85;
    document.body.classList.toggle('dark-scene', sc.dark);
  }

  resize() {
    const w = this.container.clientWidth, h = this.container.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.size = { w, h };
    this.invalidate();
    if (this.onResize) this.onResize();
  }

  /* İsteğe bağlı çizim: sahne yalnızca bir şey değiştiğinde çizilir.
     objectChanged = ürün/malzeme değişti → temas gölgesi + gölge haritası da yenilenir.
     Yalnızca kamera döndüyse bu iki pahalı geçiş atlanır. */
  invalidate(objectChanged = true) {
    this.needsFrame = true;
    if (objectChanged) this.objectDirty = true;
  }

  render(objectChanged = true) {
    this.fitClipPlanes();
    if (objectChanged || this.objectDirty) {
      this.renderContactShadow();
      this.renderer.shadowMap.needsUpdate = true;
      this.objectDirty = false;
    }
    this.renderer.render(this.scene, this.camera);
    this.needsFrame = false;
  }

  async exportPNG(W, H, withBg) {
    const r = this.renderer;
    const pr = r.getPixelRatio();
    const prevAspect = this.camera.aspect;
    r.setPixelRatio(1);
    r.setSize(W, H, false);
    this.camera.aspect = W / H;
    this.camera.updateProjectionMatrix();
    this.render();
    const out = document.createElement('canvas');
    out.width = W; out.height = H;
    const c = out.getContext('2d');
    if (withBg) {
      const sc = this.sceneStyle;
      c.fillStyle = sc.base; c.fillRect(0, 0, W, H);
      const g = c.createRadialGradient(W / 2, H * 0.42, 0, W / 2, H * 0.42, Math.max(W, H) * 0.62);
      g.addColorStop(0, sc.hi); g.addColorStop(1, sc.base);
      c.fillStyle = g; c.fillRect(0, 0, W, H);
    }
    c.drawImage(r.domElement, 0, 0, W, H);
    r.setPixelRatio(pr);
    this.resize();
    this.camera.aspect = prevAspect;
    this.resize();
    this.render();
    return new Promise((res) => out.toBlob(res, 'image/png'));
  }
}
