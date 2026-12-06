import * as THREE from 'three';
import { createBoxTextures } from './textures.js';

/* ─────────────────────────────────────────────────────────────
   4 KAPAKLI GERÇEKÇİ AÇILABİLİR OLUKLU MUKAVVA KUTU
   İçi boş 5 duvar + 2 iç toz kapağı + 2 dış ana kapak +
   içeriden yükselen 3B pamuk kağıt karttan oluşur.
   ───────────────────────────────────────────────────────────── */

export const BOX_PRESETS = {
  hakkimda: {
    size: [1.88, 1.1, 1.48],
    mass: 1.5,
    pitch: 1.0,
    baseColor: '#c99c6e',
    interiorColor: '#9b7148',
    isDark: false,
    tapeStyle: 'kraft',
    accentStamp: 'ARŞİV',
    seed: 101,
  },
  projeler: {
    size: [2.18, 1.22, 1.64],
    mass: 2.05,
    pitch: 0.84,
    baseColor: '#be8e5e',
    interiorColor: '#8d623b',
    isDark: false,
    tapeStyle: 'charcoal',
    accentStamp: 'SEÇKİ',
    seed: 202,
  },
  iletisim: {
    size: [1.56, 0.98, 1.38],
    mass: 1.2,
    pitch: 1.14,
    baseColor: '#d3ae83',
    interiorColor: '#a37b51',
    isDark: false,
    tapeStyle: 'orange',
    accentStamp: 'POSTA',
    seed: 303,
  },
  webgl: {
    size: [1.76, 1.04, 1.4],
    mass: 1.4,
    pitch: 1.05,
    baseColor: '#c49666',
    interiorColor: '#946a42',
    isDark: false,
    tapeStyle: 'orange',
    accentStamp: 'GPU',
    seed: 355,
  },
  fizik: {
    size: [1.54, 0.94, 1.32],
    mass: 1.15,
    pitch: 1.18,
    baseColor: '#d9c4a4',
    interiorColor: '#a79173',
    isDark: false,
    tapeStyle: 'charcoal',
    accentStamp: 'SES',
    seed: 377,
  },
  model: {
    size: [1.02, 0.82, 1.02],
    mass: 0.72,
    pitch: 1.42,
    baseColor: '#242321',
    interiorColor: '#161514',
    isDark: true,
    tapeStyle: 'orange',
    accentStamp: 'AI',
    seed: 404,
  },
  // Dolgu (fizik yığını) kutuları — farklı oran ve sıcak/açık karton tonları
  'dolgu-shader': {
    size: [1.62, 1.34, 1.22],
    mass: 1.65,
    pitch: 0.92,
    baseColor: '#ded9ce',
    interiorColor: '#b3ada0',
    isDark: false,
    tapeStyle: 'charcoal',
    accentStamp: null,
    seed: 501,
  },
  'dolgu-mesh': {
    size: [1.38, 1.18, 1.12],
    mass: 1.25,
    pitch: 1.08,
    baseColor: '#c79768',
    interiorColor: '#966b43',
    isDark: false,
    tapeStyle: 'kraft',
    accentStamp: null,
    seed: 502,
  },
  'dolgu-kamera': {
    size: [1.52, 1.26, 1.18],
    mass: 1.45,
    pitch: 0.96,
    baseColor: '#d5c1a3',
    interiorColor: '#a59071',
    isDark: false,
    tapeStyle: 'orange',
    accentStamp: null,
    seed: 503,
  },
  'dolgu-piksel': {
    size: [0.96, 0.78, 0.92],
    mass: 0.68,
    pitch: 1.46,
    baseColor: '#e2ddd3',
    interiorColor: '#b5afa2',
    isDark: false,
    tapeStyle: 'orange',
    accentStamp: null,
    seed: 504,
  },
  'dolgu-vektor': {
    size: [1.18, 0.9, 1.04],
    mass: 0.95,
    pitch: 1.26,
    baseColor: '#b88859',
    interiorColor: '#895f39',
    isDark: false,
    tapeStyle: 'kraft',
    accentStamp: null,
    seed: 505,
  },
  'dolgu-isik': {
    size: [1.06, 0.84, 0.98],
    mass: 0.82,
    pitch: 1.34,
    baseColor: '#dfd7c8',
    interiorColor: '#b1a898',
    isDark: false,
    tapeStyle: 'charcoal',
    accentStamp: null,
    seed: 506,
  },
};

function getPreset(boxData, index) {
  if (BOX_PRESETS[boxData.id]) return BOX_PRESETS[boxData.id];
  const fallbackList = Object.values(BOX_PRESETS);
  return fallbackList[index % fallbackList.length];
}

function easeOutBack(t, overshoot = 1.45) {
  const c3 = overshoot + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + overshoot * Math.pow(t - 1, 2);
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

/* ─── PERFORMANS: tek doku atlası + birleştirilmiş geometri ───
   Önceden her kutu 9 parça × 6 yüz = ~54 çizim çağrısı (+ gölgede bir o kadar) idi.
   Şimdi kutunun bütün yüz dokuları tek bir atlasta; gövde (taban + 4 duvar) tek mesh,
   her kapak tek mesh → kutu başına ~6 çizim çağrısı. Görünüş aynı: UV'ler atlas
   bölgesine taşınır, kabartma (bump) haritası orijinal UV'leri ikinci kanaldan (uv1) okur. */
const ATLAS_SLOTS = ['frontTex', 'backFlapTex', 'frontFlapTex', 'plainTex', 'innerTex', 'fluteTex'];
const FLUTE_REPEAT = 4;
const GUTTER = 6;

function layoutAtlas(textures) {
  const items = ATLAS_SLOTS.map((key) => {
    const img = textures[key].image;
    const reps = key === 'fluteTex' ? FLUTE_REPEAT : 1;
    return { key, img, reps, w: img.width * reps, h: img.height };
  });
  const W = Math.max(...items.map((i) => i.w));
  let x = 0;
  let y = 0;
  let rowH = 0;
  for (const it of items) {
    if (x > 0 && x + it.w > W) {
      x = 0;
      y += rowH + GUTTER;
      rowH = 0;
    }
    it.x = x;
    it.y = y;
    x += it.w + GUTTER;
    rowH = Math.max(rowH, it.h);
  }
  return { W, H: y + rowH, items };
}

function paintAtlas(ctx, layout) {
  ctx.clearRect(0, 0, layout.W, layout.H);
  for (const it of layout.items) {
    const cw = it.img.width;
    for (let r = 0; r < it.reps; r++) ctx.drawImage(it.img, it.x + r * cw, it.y);
    // kenarları 2px uzat: mipmap'te komşu bölge sızmasın
    ctx.drawImage(it.img, 0, 0, cw, 1, it.x, it.y - 2, it.w, 2);
    ctx.drawImage(it.img, 0, it.img.height - 1, cw, 1, it.x, it.y + it.h, it.w, 2);
  }
}

const _v = new THREE.Vector3();
const _n = new THREE.Vector3();
const _nm = new THREE.Matrix3();
const _m = new THREE.Matrix4();

/** parts: [{ geo: BoxGeometry, mats: [6 atlas anahtarı], pos }] → tek geometri */
function packAtlas(parts, rects) {
  const pos = [];
  const nor = [];
  const uv = [];
  const uv1 = [];
  const idx = [];
  for (const { geo, mats, pos: at } of parts) {
    _m.makeTranslation(at ? at.x : 0, at ? at.y : 0, at ? at.z : 0);
    _nm.getNormalMatrix(_m);
    const P = geo.attributes.position;
    const N = geo.attributes.normal;
    const U = geo.attributes.uv;
    const I = geo.index;
    for (const g of geo.groups) {
      const r = rects[mats[g.materialIndex]];
      const remap = new Map();
      for (let k = g.start; k < g.start + g.count; k++) {
        const vi = I.getX(k);
        let ni = remap.get(vi);
        if (ni === undefined) {
          ni = pos.length / 3;
          remap.set(vi, ni);
          _v.fromBufferAttribute(P, vi).applyMatrix4(_m);
          _n.fromBufferAttribute(N, vi).applyMatrix3(_nm).normalize();
          pos.push(_v.x, _v.y, _v.z);
          nor.push(_n.x, _n.y, _n.z);
          const u = U.getX(vi);
          const v = U.getY(vi);
          uv.push(r.u0 + u * (r.u1 - r.u0), r.v0 + v * (r.v1 - r.v0));
          uv1.push(u, v);
        }
        idx.push(ni);
      }
    }
    geo.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  out.setAttribute('uv1', new THREE.Float32BufferAttribute(uv1, 2));
  out.setIndex(idx);
  out.computeBoundingBox();
  out.computeBoundingSphere();
  return out;
}

export class CardboardBox {
  constructor(boxData, index, sharedBumpMap, maxAnisotropy = 8) {
    this.data = boxData;
    this.index = index;
    this.preset = getPreset(boxData, index);

    const [w, h, d] = this.preset.size;
    this.w = w;
    this.h = h;
    this.d = d;
    this.mass = this.preset.mass;
    this.pitch = this.preset.pitch;

    this.group = new THREE.Group();
    this.group.name = `box-${boxData.id}`;

    // Animation state
    this.openProgress = 0; // 0 = closed, 1 = fully open
    this.targetOpen = 0;
    this.hoverAmount = 0;
    this.targetHover = 0;
    this.isOpen = false;
    this.isTransitioning = false;
    this.reducedMotion = false;

    // Pose interpolation when opening (levels box cleanly upright!)
    this.openPoseFrom = {
      pos: new THREE.Vector3(),
      quat: new THREE.Quaternion(),
    };
    this.openPoseTo = {
      pos: new THREE.Vector3(),
      quat: new THREE.Quaternion(),
    };

    this.textures = createBoxTextures(boxData, this.preset, maxAnisotropy);
    this._maxAnisotropy = maxAnisotropy;
    this._buildAtlas();
    this._materials = {};
    this._buildGeometry(sharedBumpMap);
  }

  _buildAtlas() {
    const layout = layoutAtlas(this.textures);
    const canvas = document.createElement('canvas');
    canvas.width = layout.W;
    canvas.height = layout.H;
    this._atlasCtx = canvas.getContext('2d');
    paintAtlas(this._atlasCtx, layout);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = this._maxAnisotropy;
    this.atlasTex = tex;
    // her bölgenin UV dikdörtgeni (yarım piksel içeriden; CanvasTexture flipY → v ters)
    this.rects = {};
    for (const it of layout.items) {
      const k = it.key.replace('Tex', '');
      this.rects[k] = {
        u0: (it.x + 0.5) / layout.W,
        u1: (it.x + it.w - 0.5) / layout.W,
        v0: 1 - (it.y + it.h - 0.5) / layout.H,
        v1: 1 - (it.y + 0.5) / layout.H,
      };
    }
    this._atlasLayout = layout;
    // parça dokuları atlasa çizildi: GPU'ya hiç yüklenmesinler
    for (const key of ATLAS_SLOTS) this.textures[key].dispose();
  }

  /** GPU'ya önceden yüklenecek dokular */
  gpuTextures() {
    return [this.atlasTex, this.textures.innerCardTex];
  }

  refreshTextures() {
    const old = this.textures;
    const next = createBoxTextures(this.data, this.preset, this._maxAnisotropy);
    this.textures = next;
    const layout = layoutAtlas(next);
    for (const it of layout.items) {
      const prev = this._atlasLayout.items.find((p) => p.key === it.key);
      Object.assign(it, { x: prev.x, y: prev.y });
    }
    paintAtlas(this._atlasCtx, layout);
    this.atlasTex.needsUpdate = true;
    for (const key of ATLAS_SLOTS) next[key].dispose();
    if (this._materials.cardFaceMat) {
      this._materials.cardFaceMat.map = next.innerCardTex;
      this._materials.cardFaceMat.needsUpdate = true;
    }
    old.innerCardTex?.dispose?.();
  }

  _buildGeometry(bumpMap) {
    const { w, h, d } = this;
    const t = Math.min(0.044, Math.min(w, h, d) * 0.048); // cardboard thickness

    const mkMat = (map, roughness = 0.88, bumpScale = 0.014) =>
      new THREE.MeshStandardMaterial({
        map,
        bumpMap,
        bumpScale,
        roughness,
        metalness: 0.02,
      });

    // tek malzeme: bütün yüzler aynı atlası kullanır (eski 6 malzemenin ortalama değerleri)
    const atlasMat = mkMat(this.atlasTex, 0.87, 0.015);
    this._materials = { atlasMat };
    const rects = this.rects;
    // eski malzeme adları → atlas bölgeleri
    const plainMat = 'plain';
    const frontMat = 'front';
    const innerMat = 'inner';
    const fluteMat = 'flute';
    const backFlapMat = 'backFlap';
    const frontFlapMat = 'frontFlap';

    this.interactiveMeshes = [];
    const registerMesh = (mesh) => {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.userData.boxId = this.data.id;
      this.interactiveMeshes.push(mesh);
      return mesh;
    };

    // 1-5) Taban + 4 duvar: tek gövde, malzeme başına tek çizim çağrısı
    const wallH = h - t;
    const wallY = t * 0.5;
    const sideDepth = d - t * 2;
    const shell = registerMesh(
      new THREE.Mesh(packAtlas([
        // taban
        {
          geo: new THREE.BoxGeometry(w, t, d),
          mats: [plainMat, plainMat, innerMat, plainMat, plainMat, plainMat],
          pos: new THREE.Vector3(0, -h * 0.5 + t * 0.5, 0),
        },
        // ön duvar (+Z)
        {
          geo: new THREE.BoxGeometry(w, wallH, t),
          mats: [fluteMat, fluteMat, fluteMat, plainMat, frontMat, innerMat],
          pos: new THREE.Vector3(0, wallY, d * 0.5 - t * 0.5),
        },
        // arka duvar (-Z)
        {
          geo: new THREE.BoxGeometry(w, wallH, t),
          mats: [fluteMat, fluteMat, fluteMat, plainMat, innerMat, plainMat],
          pos: new THREE.Vector3(0, wallY, -d * 0.5 + t * 0.5),
        },
        // sol duvar (-X)
        {
          geo: new THREE.BoxGeometry(t, wallH, sideDepth),
          mats: [innerMat, plainMat, fluteMat, plainMat, fluteMat, fluteMat],
          pos: new THREE.Vector3(-w * 0.5 + t * 0.5, wallY, 0),
        },
        // sağ duvar (+X)
        {
          geo: new THREE.BoxGeometry(t, wallH, sideDepth),
          mats: [plainMat, innerMat, fluteMat, plainMat, fluteMat, fluteMat],
          pos: new THREE.Vector3(w * 0.5 - t * 0.5, wallY, 0),
        },
      ], rects), atlasMat)
    );
    this.group.add(shell);

    // Subtle interior liner cushion (dark architectural tissue inside box)
    const linerMat = new THREE.MeshStandardMaterial({
      color: this.preset.isDark ? 0x2f2d2a : 0x3b2c1d,
      roughness: 0.96,
      metalness: 0,
    });
    const linerMesh = new THREE.Mesh(
      new THREE.BoxGeometry(w - t * 2.4, t * 1.4, d - t * 2.4),
      linerMat
    );
    linerMesh.position.set(0, -h * 0.5 + t * 1.6, 0);
    linerMesh.receiveShadow = true;
    this.group.add(linerMesh);

    // 6) Two Inner Dust Flaps (hinged along -X and +X, sitting just below outer flaps)
    const dustThick = t * 0.62;
    const dustLen = Math.min(w * 0.37, d * 0.43);
    const dustDepth = d - t * 2.18;
    const dustY = h * 0.5 - dustThick * 0.65;

    this.leftDustPivot = new THREE.Group();
    this.leftDustPivot.position.set(-w * 0.5 + t * 0.5, dustY, 0);
    const leftDustMesh = registerMesh(
      new THREE.Mesh(packAtlas([{ geo: new THREE.BoxGeometry(dustLen, dustThick, dustDepth), mats: [fluteMat, fluteMat, plainMat, innerMat, fluteMat, fluteMat] }], rects), atlasMat)
    );
    leftDustMesh.position.set(dustLen * 0.5, 0, 0);
    this.leftDustPivot.add(leftDustMesh);
    this.group.add(this.leftDustPivot);

    this.rightDustPivot = new THREE.Group();
    this.rightDustPivot.position.set(w * 0.5 - t * 0.5, dustY, 0);
    const rightDustMesh = registerMesh(
      new THREE.Mesh(packAtlas([{ geo: new THREE.BoxGeometry(dustLen, dustThick, dustDepth), mats: [fluteMat, fluteMat, plainMat, innerMat, fluteMat, fluteMat] }], rects), atlasMat)
    );
    rightDustMesh.position.set(-dustLen * 0.5, 0, 0);
    this.rightDustPivot.add(rightDustMesh);
    this.group.add(this.rightDustPivot);

    // 7) Two Outer Main Flaps (hinged along +Z and -Z)
    const flapThick = t * 0.72;
    const flapDepth = d * 0.5 - 0.008;
    const flapWidth = w - 0.006;
    const outerY = h * 0.5 + flapThick * 0.45;

    // Back outer flap (-Z hinge, extends +Z toward center seam)
    this.backFlapPivot = new THREE.Group();
    this.backFlapPivot.position.set(0, outerY, -d * 0.5 + t * 0.4);
    const backFlapMesh = registerMesh(
      new THREE.Mesh(packAtlas([{ geo: new THREE.BoxGeometry(flapWidth, flapThick, flapDepth), mats: [fluteMat, fluteMat, backFlapMat, innerMat, fluteMat, fluteMat] }], rects), atlasMat)
    );
    backFlapMesh.position.set(0, 0, flapDepth * 0.5);
    this.backFlapPivot.add(backFlapMesh);
    this.group.add(this.backFlapPivot);

    // Front outer flap (+Z hinge, extends -Z toward center seam)
    this.frontFlapPivot = new THREE.Group();
    this.frontFlapPivot.position.set(0, outerY, d * 0.5 - t * 0.4);
    const frontFlapMesh = registerMesh(
      new THREE.Mesh(packAtlas([{ geo: new THREE.BoxGeometry(flapWidth, flapThick, flapDepth), mats: [fluteMat, fluteMat, frontFlapMat, innerMat, fluteMat, fluteMat] }], rects), atlasMat)
    );
    frontFlapMesh.position.set(0, 0, -flapDepth * 0.5);
    this.frontFlapPivot.add(frontFlapMesh);
    this.group.add(this.frontFlapPivot);

    // 8) Physical 3D Cotton Archival Card resting inside the box
    const cardW = Math.min(w * 0.76, 1.48);
    const cardH = Math.min(Math.max(h * 0.86, 0.92), 1.38);
    const cardThick = 0.022;
    const cardPaperMat = new THREE.MeshStandardMaterial({
      color: 0xfafaf7,
      roughness: 0.9,
      metalness: 0,
    });
    const cardFaceMat = new THREE.MeshStandardMaterial({
      map: this.textures.innerCardTex,
      roughness: 0.88,
      metalness: 0,
    });
    this._materials.cardFaceMat = cardFaceMat;

    this.cardMesh = new THREE.Mesh(new THREE.BoxGeometry(cardW, cardH, cardThick), [
      cardPaperMat,
      cardPaperMat,
      cardPaperMat,
      cardPaperMat,
      cardFaceMat,
      cardPaperMat,
    ]);
    this.cardMesh.castShadow = true;
    this.cardMesh.receiveShadow = true;
    this.cardRestY = -h * 0.14;
    this.cardLiftY = h * 0.5 + cardH * 0.58 + 0.16;
    this.cardMesh.position.set(0, this.cardRestY, 0);
    // Lay flat inside box when closed so it never pokes through walls!
    this.cardMesh.rotation.set(-Math.PI * 0.5, 0, 0);
    this.cardMesh.scale.set(0.82, 0.82, 0.82);
    this.cardMesh.visible = false;
    this.group.add(this.cardMesh);
  }

  /** Capture current physics pose and compute upright target pose facing camera */
  beginOpen(currentPos, currentQuat, cameraPos) {
    this.isOpen = true;
    this.targetOpen = 1;
    this.isTransitioning = true;

    this.openPoseFrom.pos.copy(currentPos);
    this.openPoseFrom.quat.copy(currentQuat);

    // Keep X/Z mostly where it sits (clamped gently toward stage center so flaps stay visible)
    const targetX = THREE.MathUtils.clamp(currentPos.x, -3.4, 3.4);
    const targetZ = THREE.MathUtils.clamp(currentPos.z, -2.5, 2.5);
    this.openPoseTo.pos.set(targetX, this.h * 0.5 + 0.002, targetZ);

    // Face front (+Z) gently toward the camera yaw so label & rising card read clearly
    const dx = cameraPos.x - targetX;
    const dz = cameraPos.z - targetZ;
    const yaw = Math.atan2(dx, dz) * 0.42; // subtle organic turn, not robotic
    this.openPoseTo.quat.setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
  }

  beginClose() {
    this.targetOpen = 0;
    this.isTransitioning = true;
  }

  setHovered(hovered) {
    this.targetHover = hovered ? 1 : 0;
  }

  /**
   * Advances flap/card & hover animations.
   * Returns true when a close transition just completed so physics can resume.
   */
  update(dt, reducedMotion = false) {
    this.reducedMotion = reducedMotion;

    // Smooth hover micro-peek
    const hoverSpeed = reducedMotion ? 20 : 9.5;
    this.hoverAmount += (this.targetHover - this.hoverAmount) * Math.min(1, dt * hoverSpeed);

    let finishedClosing = false;

    if (this.isTransitioning || Math.abs(this.openProgress - this.targetOpen) > 0.0005) {
      const speed = this.targetOpen > 0.5 ? 2.15 : 2.7;
      if (reducedMotion) {
        this.openProgress = this.targetOpen;
      } else {
        const dir = this.targetOpen > this.openProgress ? 1 : -1;
        this.openProgress = clamp01(this.openProgress + dir * dt * speed);
      }

      if (this.targetOpen === 1) {
        const poseT = reducedMotion ? 1 : easeOutCubic(clamp01(this.openProgress / 0.55));
        this.group.position.lerpVectors(this.openPoseFrom.pos, this.openPoseTo.pos, poseT);
        // Gentle tactile lift arc while righting itself if tipped over
        const liftArc = Math.sin(poseT * Math.PI) * 0.34;
        this.group.position.y += liftArc;
        this.group.quaternion.slerpQuaternions(this.openPoseFrom.quat, this.openPoseTo.quat, poseT);

        if (this.openProgress >= 0.999) {
          this.openProgress = 1;
          this.isTransitioning = false;
        }
      } else {
        // Closing
        if (this.openProgress <= 0.001) {
          this.openProgress = 0;
          this.isOpen = false;
          this.isTransitioning = false;
          finishedClosing = true;
        }
      }
    }

    // Apply flap rotations (staggered: outer flaps open first, inner dust flaps second)
    const p = this.openProgress;
    const hoverPeek = this.isOpen ? 0 : this.hoverAmount * 0.11;

    const outerT = clamp01(p / 0.58);
    const outerEased = reducedMotion ? outerT : easeOutBack(outerT, 0.95);
    const outerAngle = outerEased * 2.22 + hoverPeek;

    this.frontFlapPivot.rotation.x = outerAngle;
    this.backFlapPivot.rotation.x = -outerAngle;

    const innerT = clamp01((p - 0.16) / 0.54);
    const innerEased = reducedMotion ? innerT : easeOutBack(innerT, 0.75);
    const innerAngle = innerEased * 1.98;

    this.leftDustPivot.rotation.z = innerAngle;
    this.rightDustPivot.rotation.z = -innerAngle;

    // Apply 3D inner cotton card emergence
    const cardT = clamp01((p - 0.28) / 0.72);
    if (cardT > 0.01) {
      const cardEased = reducedMotion ? cardT : easeOutBack(cardT, 0.65);
      this.cardMesh.visible = true;
      this.cardMesh.position.y = THREE.MathUtils.lerp(this.cardRestY, this.cardLiftY, cardEased);
      this.cardMesh.position.z = THREE.MathUtils.lerp(0, 0.12, cardEased);
      // Stands upright and tilts subtly toward camera
      this.cardMesh.rotation.x = THREE.MathUtils.lerp(-Math.PI * 0.45, -0.26, easeOutCubic(cardT));
      const s = THREE.MathUtils.lerp(0.76, 1.0, easeOutCubic(cardT));
      this.cardMesh.scale.set(s, s, s);
    } else {
      this.cardMesh.visible = false;
    }

    return finishedClosing;
  }
}
