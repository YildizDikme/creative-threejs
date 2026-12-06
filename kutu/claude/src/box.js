import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { makeBoxAtlas, makeSlipTexture } from './textures.js';
import { ease, clamp, damp } from './fx.js';

const T = 0.03; // karton kalınlığı

/* BoxGeometry yüz sırası: +x, -x, +y, -y, +z, -z — her yüz 4 köşe.
   Her yüzün UV'sini atlastaki kendi dikdörtgenine taşıyoruz; böylece
   6 malzeme yerine tek malzeme → yüz başına ayrı çizim çağrısı yok. */
function slabGeo(w, h, d, rects, uvTop) {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv;
  for (let f = 0; f < 6; f++) {
    let r = rects[f];
    if (f === 2 && uvTop) r = uvTop;
    for (let k = 0; k < 4; k++) {
      const i = f * 4 + k;
      uv.setXY(i, r.u0 + uv.getX(i) * (r.u1 - r.u0), r.v0 + uv.getY(i) * (r.v1 - r.v0));
    }
  }
  g.clearGroups();
  return g;
}

export class CardboardBox {
  constructor({ spec, section, index, total, siteName, world, scene, physMat, rev }) {
    const { w, h, d, palette, small } = spec;
    this.w = w; this.h = h; this.d = d;
    this.section = section;
    this.index = index;
    this.size = Math.cbrt(w * h * d);
    this.state = 'idle'; // idle | busy | open
    this.lid = 0;
    this.lidOpening = true;
    this.peek = 0;
    this.peekTarget = 0;
    this.hoverT = 0;

    const { texture, uv } = makeBoxAtlas({
      w, h, d, palette, small,
      seed: 1000 + index * 7919,
      no: index + 1,
      total,
      title: section.etiket,
      sub: section.etiketEn,
      name: siteName,
      fact: section.tur === 'bilgi',
      rev,
    });
    this.material = new THREE.MeshStandardMaterial({ map: texture, roughness: 0.92, metalness: 0 });
    const E = uv.edge, I = uv.inner, ID = uv.innerDark;

    this.group = new THREE.Group();
    scene.add(this.group);

    // ── duvarlar: tek geometri ──
    const hw = w / 2, hh = h / 2, hd = d / 2;
    const parts = [];
    const put = (g, x, y, z) => { g.translate(x, y, z); parts.push(g); };
    put(slabGeo(w, h, T, [E, E, E, E, uv.front, I]), 0, 0, hd - T / 2);
    put(slabGeo(w, h, T, [E, E, E, E, I, uv.back]), 0, 0, -hd + T / 2);
    put(slabGeo(T, h, d - 2 * T, [uv.right, I, E, E, E, E]), hw - T / 2, 0, 0);
    put(slabGeo(T, h, d - 2 * T, [I, uv.left, E, E, E, E]), -hw + T / 2, 0, 0);
    put(slabGeo(w - 2 * T, T, d - 2 * T, [E, E, ID, uv.bottom, E, E]), 0, -hh + T / 2, 0);
    const walls = new THREE.Mesh(mergeGeometries(parts, false), this.material);
    parts.forEach((g) => g.dispose());
    walls.castShadow = true;
    walls.receiveShadow = true;
    this.group.add(walls);

    // ── kapaklar ── (pivot = menteşe)
    this.flaps = [];
    const top = uv.top;
    const vm = (top.v0 + top.v1) / 2;
    const topFront = { u0: top.u0, u1: top.u1, v0: top.v0, v1: vm };
    const topBack = { u0: top.u0, u1: top.u1, v0: vm, v1: top.v1 };

    const addFlap = ({ pos, axis, sign, geo, offset, rects, outer, delay }) => {
      const pivot = new THREE.Group();
      pivot.position.copy(pos);
      const mesh = new THREE.Mesh(slabGeo(...geo, rects), this.material);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.position.copy(offset);
      pivot.add(mesh);
      this.group.add(pivot);
      this.flaps.push({ pivot, axis, sign, outer, delay, mesh });
    };
    const yo = hh + T / 2 + 0.002; // dış kapaklar
    const yi = hh - T / 2; // iç kapaklar
    const innerLen = hw * 0.94;
    addFlap({
      pos: new THREE.Vector3(0, yo, hd), axis: 'x', sign: 1, outer: true, delay: 0,
      geo: [w, T, hd], offset: new THREE.Vector3(0, 0, -hd / 2),
      rects: [E, E, topFront, I, E, E],
    });
    addFlap({
      pos: new THREE.Vector3(0, yo, -hd), axis: 'x', sign: -1, outer: true, delay: 0.08,
      geo: [w, T, hd], offset: new THREE.Vector3(0, 0, hd / 2),
      rects: [E, E, topBack, I, E, E],
    });
    addFlap({
      pos: new THREE.Vector3(-hw + T, yi, 0), axis: 'z', sign: 1, outer: false, delay: 0,
      geo: [innerLen, T, d - 2.4 * T], offset: new THREE.Vector3(innerLen / 2, 0, 0),
      rects: [E, E, uv.plain, I, E, E],
    });
    addFlap({
      pos: new THREE.Vector3(hw - T, yi, 0), axis: 'z', sign: -1, outer: false, delay: 0.06,
      geo: [innerLen, T, d - 2.4 * T], offset: new THREE.Vector3(-innerLen / 2, 0, 0),
      rects: [E, E, uv.plain, I, E, E],
    });

    // ── içerideki kart ──
    let ch = Math.min(h * 0.86, 1.9);
    let cw = ch * 0.76;
    if (cw > w * 0.8) { cw = w * 0.8; ch = cw / 0.76; }
    this.cardW = cw; this.cardH = ch;
    // ön yüz dokusu ilk açılışta çizilir (yükleme süresi kısalsın)
    this._slip = {
      cw, ch, no: index + 1, total, title: section.baslik.tr ?? section.baslik, titleEn: section.baslik.en,
      ozet: section.ozet?.tr ?? section.ozet, accent: palette.accent,
    };
    const paper = new THREE.MeshStandardMaterial({ color: 0xf1ece2, roughness: 0.8 });
    this.cardFront = new THREE.MeshStandardMaterial({ color: 0xf1ece2, roughness: 0.75 });
    this.card = new THREE.Mesh(
      new THREE.BoxGeometry(cw, ch, 0.012),
      [paper, paper, paper, paper, this.cardFront, paper],
    );
    this.card.castShadow = true;
    this.cardRestY = -hh + T + ch / 2 + 0.01;
    this.card.position.set(0, this.cardRestY, 0);
    this.card.visible = false;
    this.group.add(this.card);

    // ── zemin temas gölgesi (ucuz AO) ──
    this.blob = null;

    // ── fizik ──
    this.body = new CANNON.Body({
      mass: 0.6 + w * h * d * 0.9,
      shape: new CANNON.Box(new CANNON.Vec3(hw, hh, hd)),
      material: physMat,
      linearDamping: 0.08,
      angularDamping: 0.12,
      allowSleep: true,
      sleepSpeedLimit: 0.12,
      sleepTimeLimit: 0.5,
    });
    this.body.userData = { box: this };
    world.addBody(this.body);
    this.prevVel = new CANNON.Vec3();

    this.group.traverse((o) => { if (o.isMesh) o.userData.box = this; });
  }

  prepareCard() {
    if (this.cardFront.map) return;
    this.cardFront.map = makeSlipTexture(this._slip);
    this.cardFront.color.set(0xffffff);
    this.cardFront.needsUpdate = true;
  }

  setBlob(mesh) {
    this.blob = mesh;
  }

  sync() {
    this.group.position.copy(this.body.position);
    this.group.quaternion.copy(this.body.quaternion);
    if (this.blob) {
      const y = this.body.position.y;
      const lift = clamp((y - this.h / 2) / 4);
      this.blob.position.set(this.body.position.x, 0.006, this.body.position.z);
      const s = Math.max(this.w, this.d) * (1.25 + lift * 0.8);
      this.blob.scale.set(s, s, s);
      this.blob.material.opacity = 0.34 * (1 - lift * 0.85);
    }
  }

  update(dt, time) {
    this.peek = damp(this.peek, this.peekTarget, 10, dt);
    const opening = this.lidOpening;
    for (const f of this.flaps) {
      // dış kapaklar önce açılır, iç kapaklar önce kapanır
      const span = 0.6;
      let local;
      if (f.outer) local = clamp((this.lid - f.delay * 0.5) / span);
      else local = clamp((this.lid - 0.38 - f.delay * 0.5) / span);
      const e = opening ? ease.outBack(local, 2.1) : ease.inOutCubic(local);
      const maxA = f.outer ? 2.35 : 2.05;
      let a = e * maxA;
      // fare üzerindeyken kapaklar hafifçe "nefes alır"
      if (f.outer) a += this.peek * (0.1 + Math.sin(time * 9 + f.delay * 30) * 0.035);
      if (f.axis === 'x') f.pivot.rotation.x = a * f.sign;
      else f.pivot.rotation.z = a * f.sign;
    }
  }
}
