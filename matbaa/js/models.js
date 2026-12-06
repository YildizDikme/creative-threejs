// 3B modeller: açılımdan katlanan panel ağacı (kutular, çanta) ve kıvrılan bardak.
import * as THREE from 'three';
import { clamp, lerp, easeInOutCubic, easeOutCubic, polyArea, polyCentroid, uncovered, lerp2, polyBounds, unionBounds } from './util.js';

export const S = 0.01; // 1 mm = 0.01 sahne birimi
const DEG = Math.PI / 180;

// ---------------------------------------------------------------- panel geometrisi
// Üst yüz (baskı, y=0), alt yüz (iç, y=-t), kenarlar (kalınlık). 3 malzeme grubu.
function buildPanelGeometry(poly, tMM, pb, skipSegs, opts) {
  const t = tMM * S;
  const pos = [[], [], []], nor = [[], [], []], uv = [[], [], []];
  const push = (g, a, b, c, n, ua, ub, uc) => {
    const abx = b[0] - a[0], aby = b[1] - a[1], abz = b[2] - a[2];
    const acx = c[0] - a[0], acy = c[1] - a[1], acz = c[2] - a[2];
    const cx = aby * acz - abz * acy, cy = abz * acx - abx * acz, cz = abx * acy - aby * acx;
    if (cx * n[0] + cy * n[1] + cz * n[2] < 0) { [b, c] = [c, b]; [ub, uc] = [uc, ub]; }
    pos[g].push(...a, ...b, ...c); nor[g].push(...n, ...n, ...n); uv[g].push(...ua, ...ub, ...uc);
  };
  const tris = THREE.ShapeUtils.triangulateShape(poly.map((p) => new THREE.Vector2(p[0], p[1])), []);
  const P3 = (p, y) => [p[0] * S, y, p[1] * S];
  const uvP = (p) => [(p[0] - pb.x) / pb.w, 1 - (p[1] - pb.y) / pb.h];
  const uvI = (p) => [p[0] / opts.insideMM, -p[1] / opts.insideMM];
  for (const [i, j, k] of tris) {
    const a = poly[i], b = poly[j], c = poly[k];
    push(0, P3(a, 0), P3(b, 0), P3(c, 0), [0, 1, 0], uvP(a), uvP(b), uvP(c));
    push(1, P3(a, -t), P3(b, -t), P3(c, -t), [0, -1, 0], uvI(a), uvI(b), uvI(c));
  }
  const area = polyArea(poly);
  const n = poly.length;
  for (let i = 0; i < n; i++) {
    const p = poly[i], q = poly[(i + 1) % n];
    const dx = q[0] - p[0], dy = q[1] - p[1];
    const L = Math.hypot(dx, dy);
    if (L < 1e-6) continue;
    const nn = area > 0 ? [dy / L, -dx / L] : [-dy / L, dx / L];
    const N = [nn[0], 0, nn[1]];
    for (const [a0, a1] of uncovered(p, q, skipSegs)) {
      const A = lerp2(p, q, a0), B = lerp2(p, q, a1);
      const ua = (a0 * L) / opts.edgeMM, ub = (a1 * L) / opts.edgeMM;
      push(2, P3(A, 0), P3(B, 0), P3(B, -t), N, [ua, 1], [ub, 1], [ub, 0]);
      push(2, P3(A, 0), P3(B, -t), P3(A, -t), N, [ua, 1], [ub, 0], [ua, 0]);
    }
  }
  const geo = new THREE.BufferGeometry();
  const all = (arr) => new Float32Array([...arr[0], ...arr[1], ...arr[2]]);
  geo.setAttribute('position', new THREE.BufferAttribute(all(pos), 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(all(nor), 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(all(uv), 2));
  let start = 0;
  for (let g = 0; g < 3; g++) { const cnt = pos[g].length / 3; if (cnt) geo.addGroup(start, cnt, g); start += cnt; }
  geo.computeBoundingBox();
  return geo;
}

const _box = new THREE.Box3();
function meshBounds(meshes, target) {
  target.makeEmpty();
  for (const m of meshes) {
    if (!m.visible && !m.userData.alwaysBounds) continue;
    m.updateWorldMatrix(true, false);
    _box.copy(m.geometry.boundingBox).applyMatrix4(m.matrixWorld);
    target.union(_box);
  }
  return target;
}

// ---------------------------------------------------------------- katlanan model
export class FoldModel {
  constructor(spec, pb, mats) {
    this.spec = spec;
    this.group = new THREE.Group();
    this.nodes = new Map();
    this.list = [];
    this.meshes = [];
    const t = spec.thickness, tS = t * S;
    const byId = new Map(spec.panels.map((p) => [p.id, p]));
    const skip = new Map(spec.panels.map((p) => [p.id, []]));
    const isClean = (p) => Math.abs(p.fold) < 120 && !(p.pivot && (p.pivot[0] || p.pivot[1]));
    for (const p of spec.panels) if (p.parent && isClean(p)) { skip.get(p.id).push(p.hinge); skip.get(p.parent).push(p.hinge); }
    const opts = { insideMM: 140, edgeMM: spec.board === 'oluklu' ? 7 : 40 };
    const ordered = [], seen = new Set();
    const visit = (p) => { if (seen.has(p.id)) return; if (p.parent) visit(byId.get(p.parent)); seen.add(p.id); ordered.push(p); };
    spec.panels.forEach(visit);

    for (const p of ordered) {
      const node = { spec: p, pivot: new THREE.Group(), P: new THREE.Vector3(), axis: null, sign: 1, angle: 0, done: false };
      if (p.parent) {
        const parent = this.nodes.get(p.parent);
        const A = new THREE.Vector3(p.hinge[0][0] * S, 0, p.hinge[0][1] * S);
        const B = new THREE.Vector3(p.hinge[1][0] * S, 0, p.hinge[1][1] * S);
        const e = B.clone().sub(A).normalize();
        const pc = polyCentroid(byId.get(p.parent).poly);
        const cp = new THREE.Vector3(pc[0] * S, 0, pc[1] * S);
        const m = new THREE.Vector3(-e.z, 0, e.x);
        if (m.dot(cp.clone().sub(A)) < 0) m.negate();
        const [pp, dd] = p.pivot || [0, 0];
        node.P.copy(A).addScaledVector(m, pp * tS);
        node.P.y = -dd * tS;
        const cr = new THREE.Vector3().crossVectors(e, m.clone().negate());
        node.sign = cr.y < 0 ? 1 : -1;
        node.axis = e;
        node.pivot.position.copy(node.P).sub(parent.P);
        parent.pivot.add(node.pivot);
      } else {
        this.group.add(node.pivot);
      }
      const geo = buildPanelGeometry(p.poly, t, pb, skip.get(p.id), opts);
      const mesh = new THREE.Mesh(geo, mats.panel);
      mesh.position.copy(node.P).negate();
      mesh.castShadow = true; mesh.receiveShadow = true;
      mesh.userData.panelId = p.id;
      node.mesh = mesh;
      node.pivot.add(mesh);
      this.nodes.set(p.id, node);
      this.list.push(node);
      this.meshes.push(mesh);
    }
    const b = unionBounds(spec.panels.map((p) => polyBounds(p.poly)));
    this.sheetBounds = b;
    this.group.position.set(-(b.x + b.w / 2) * S, 0, -(b.y + b.h / 2) * S);

    // çanta sapları
    this.handles = [];
    if (spec.handles) {
      for (const h of spec.handles) {
        const node = this.nodes.get(h.panel);
        const r = 3.2;
        const um = (h.u1 + h.u2) / 2;
        const hp = new THREE.Group();
        hp.position.set(um * S, -(2 * t + r + 0.4) * S, 0);
        const half = (h.u2 - h.u1) / 2;
        const pts = [
          [-half, h.v], [-half, h.v * 0.2], [-half * 1.02, -h.arch * 0.35], [-half * 0.8, -h.arch * 0.82],
          [0, -h.arch], [half * 0.8, -h.arch * 0.82], [half * 1.02, -h.arch * 0.35], [half, h.v * 0.2], [half, h.v],
        ].map(([x, z]) => new THREE.Vector3(x * S, 0, z * S));
        const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
        const tube = new THREE.TubeGeometry(curve, 120, r * S, 12, false);
        const len = curve.getLength() / S;
        const uvA = tube.attributes.uv;
        for (let i = 0; i < uvA.count; i++) uvA.setX(i, uvA.getX(i) * len / 9);
        const mesh = new THREE.Mesh(tube, mats.cord);
        mesh.castShadow = true; mesh.receiveShadow = true;
        hp.add(mesh);
        hp.visible = false;
        node.mesh.add(hp);
        this.handles.push({ group: hp, arch: h.arch });
      }
    }
  }

  // b: katlama ilerlemesi (0..1), open: kapak açıklığı (0..1, yumuşatılmış), c: sunum fazı (0..1)
  setPose(b, open = 0, c = 0) {
    const events = [];
    for (const node of this.list) {
      const p = node.spec;
      if (!p.parent) continue;
      const lp = clamp((b - p.t0) / (p.t1 - p.t0));
      let a = p.fold * easeInOutCubic(lp);
      if (open > 0 && p.open !== undefined) a = lerp(a, p.open, open);
      node.angle = a;
      node.pivot.quaternion.setFromAxisAngle(node.axis, node.sign * a * DEG);
      const done = lp >= 1;
      if (done !== node.done) { if (done) events.push(p); node.done = done; }
    }
    for (const h of this.handles) {
      const k = easeOutCubic(clamp(c));
      h.group.visible = c > 0.001;
      h.group.position.z = (1 - k) * h.arch * 1.05 * S;
      h.group.rotation.x = open * 108 * DEG;
    }
    return events;
  }

  quatOf(id) {
    const q = new THREE.Quaternion();
    let node = this.nodes.get(id);
    const chain = [];
    while (node) { chain.unshift(node.pivot.quaternion); node = node.spec.parent ? this.nodes.get(node.spec.parent) : null; }
    for (const qq of chain) q.multiply(qq);
    return q;
  }

  // Kapalı, tam katlı durumda ön yüzün dış normali ve yukarı yönü (sayfa uzayında)
  finalBasis() {
    this.setPose(1, 0, 0);
    const q = this.quatOf(this.spec.frontFace);
    const front = new THREE.Vector3(0, 1, 0).applyQuaternion(q);
    const up = new THREE.Vector3(this.spec.frontUp[0], 0, this.spec.frontUp[1]).applyQuaternion(q);
    return { front, up };
  }

  // Her baskı yüzü için sanat eserinin dik duracağı açı (sonuç pozuna göre)
  faceSlots(Qfinal) {
    this.setPose(1, 0, 0);
    const slots = {};
    for (const node of this.list) {
      const p = node.spec;
      if (!p.face) continue;
      const q = Qfinal.clone().multiply(this.quatOf(p.id));
      const n = new THREE.Vector3(0, 1, 0).applyQuaternion(q);
      const upW = Math.abs(n.y) < 0.7 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(0, 0, n.y > 0 ? -1 : 1);
      const d = upW.applyQuaternion(q.clone().invert());
      let th = Math.atan2(d.x, -d.z);
      th = Math.round(th / (Math.PI / 2)) * (Math.PI / 2);
      const bb = polyBounds(p.poly);
      const odd = Math.abs(Math.round(th / (Math.PI / 2))) % 2 === 1;
      slots[p.face] = { id: p.id, cx: bb.x + bb.w / 2, cy: bb.y + bb.h / 2, rot: th, w: odd ? bb.h : bb.w, h: odd ? bb.w : bb.h };
    }
    return slots;
  }

  bounds(target) { return meshBounds(this.meshes, target); }

  dispose() {
    this.group.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
  }
}

// ---------------------------------------------------------------- bardak
export class CupModel {
  constructor(spec, pb, mats) {
    this.spec = spec;
    this.group = new THREE.Group();
    const { Ro, Ri, phi, a0, a1, apex, foot, R1 } = spec;
    this.kf = (2 * Math.PI) / phi;
    const sinF = 1 / this.kf, cosF = Math.sqrt(1 - sinF * sinF);
    const NA = 180, NR = 5;
    const psis = [];
    for (let i = 0; i <= NA; i++) psis.push(a0 + (a1 - a0) * (i / NA));
    const ii = psis.findIndex((a) => a > phi / 2);
    psis.splice(ii, 0, phi / 2);
    const rs = [];
    for (let j = 0; j <= NR; j++) rs.push(Ri + (Ro - Ri) * (j / NR));
    this.psis = psis; this.rs = rs;
    const nv = psis.length * rs.length;
    const position = new Float32Array(nv * 3), uv = new Float32Array(nv * 2);
    let k = 0;
    for (let j = 0; j < rs.length; j++) for (let i = 0; i < psis.length; i++, k++) {
      const u = apex[0] + rs[j] * Math.sin(psis[i]), v = apex[1] - rs[j] * Math.cos(psis[i]);
      uv[k * 2] = (u - pb.x) / pb.w; uv[k * 2 + 1] = 1 - (v - pb.y) / pb.h;
    }
    const index = [];
    const W = psis.length;
    for (let j = 0; j < rs.length - 1; j++) for (let i = 0; i < W - 1; i++) {
      const a = j * W + i, b = a + 1, c = a + W, d = c + 1;
      index.push(a, c, b, b, c, d);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(position, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setIndex(index);
    this.geo = geo;
    this.setCurl(0);
    // düz halde baskı yüzü +Y olmalı
    if (geo.attributes.normal.getY(0) < 0) {
      const idx = geo.index.array;
      for (let q = 0; q < idx.length; q += 3) { const tmp = idx[q + 1]; idx[q + 1] = idx[q + 2]; idx[q + 2] = tmp; }
      geo.index.needsUpdate = true;
      this.setCurl(0);
    }
    this.outer = new THREE.Mesh(geo, mats.print);
    this.outer.castShadow = true; this.outer.receiveShadow = true;
    this.inner = new THREE.Mesh(geo, mats.cupInside);
    this.inner.receiveShadow = true;
    this.group.add(this.outer, this.inner);
    this.meshes = [this.outer];

    // son poz çerçevesi: bardak ekseni (+Y = bardağın ağzı)
    const fr = new THREE.Group();
    fr.position.set(apex[0] * S, 0, apex[1] * S);
    fr.rotation.x = Math.PI;
    this.group.add(fr);
    const rimY = Ro * cosF, rimR = Ro * sinF;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(rimR * S, 2.1 * S, 14, 160), mats.rim);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = (rimY + 0.4) * S;
    rim.castShadow = true;
    const by = (Ri + foot) * cosF, br = (Ri + foot) * sinF;
    const bottom = new THREE.Mesh(new THREE.CylinderGeometry(br * S, br * S, 0.8 * S, 96), mats.cupInside2);
    bottom.position.y = by * S;
    const lid = makeLid(rimR, mats.lid, mats.lidDark);
    lid.position.y = rimY * S;
    fr.add(rim, bottom, lid);
    this.rim = rim; this.bottom = bottom; this.lid = lid; this.lidBaseY = rimY * S;
    this.frame = fr;
    const b = polyBounds(spec.panels[0].poly);
    this.sheetBounds = b;
    this.group.position.set(-(b.x + b.w / 2) * S, 0, -(b.y + b.h / 2) * S);
    this.curlDone = false; this.lidDone = false;
  }

  setCurl(e) {
    const { apex } = this.spec;
    const k = Math.exp(Math.log(this.kf) * e);
    const sa = 1 / k, ca = Math.sqrt(Math.max(0, 1 - sa * sa));
    const pos = this.geo.attributes.position.array;
    const half = this.spec.phi / 2;
    let n = 0;
    for (let j = 0; j < this.rs.length; j++) {
      const r = this.rs[j];
      for (let i = 0; i < this.psis.length; i++, n++) {
        const psi = this.psis[i];
        const f = psi > half + 1e-9 ? 1 - 0.012 * e : 1;
        const b = k * psi;
        pos[n * 3] = (apex[0] + r * sa * Math.sin(b) * f) * S;
        pos[n * 3 + 1] = -r * ca * S;
        pos[n * 3 + 2] = (apex[1] - r * sa * Math.cos(b) * f) * S;
      }
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.computeVertexNormals();
    this.geo.computeBoundingBox();
    this.geo.computeBoundingSphere();
  }

  setPose(b, open = 0, c = 0) {
    const events = [];
    const e = easeInOutCubic(clamp(b));
    if (e !== this._lastE) { this.setCurl(e); this._lastE = e; }
    const done = b >= 1;
    if (done !== this.curlDone) { if (done) events.push({ id: 'seam' }); this.curlDone = done; }
    const show = c > 0.001;
    const k = easeOutCubic(clamp(c / 0.6));
    this.rim.visible = show; this.bottom.visible = show;
    this.rim.scale.setScalar(lerp(0.96, 1, k));
    const kl = clamp((c - 0.25) / 0.75);
    this.lid.visible = kl > 0.001;
    const drop = (1 - easeOutCubic(kl)) * 70;
    this.lid.position.y = this.lidBaseY + (drop + open * 62) * S;
    this.lid.position.z = open * 22 * S;
    this.lid.rotation.x = open * 0.42;
    const ld = kl >= 1;
    if (ld !== this.lidDone) { if (ld) events.push({ id: 'lid' }); this.lidDone = ld; }
    return events;
  }

  finalBasis() {
    return { front: new THREE.Vector3(0, 0, -1), up: new THREE.Vector3(0, -1, 0) };
  }

  bounds(target) { return meshBounds(this.meshes, target); }

  dispose() { this.group.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); }
}

function makeLid(R, mat, dark) {
  const prof = [
    [0, 9.6], [R - 13, 9.6], [R - 10.5, 9.2], [R - 8.5, 5.2], [R - 6.5, 3.6], [R - 4, 4.2], [R - 2, 7.2],
    [R + 1.5, 7.6], [R + 3.6, 6.4], [R + 4.6, 3], [R + 4.6, -3.6], [R + 3.8, -4.6],
  ].map(([x, y]) => new THREE.Vector2(x * S, y * S));
  const g = new THREE.Group();
  const lathe = new THREE.LatheGeometry(prof, 128);
  const m = new THREE.Mesh(lathe, mat);
  m.castShadow = true; m.receiveShadow = true;
  g.add(m);
  // içme ağzı
  const shape = new THREE.Shape();
  const w = 9, h = 3.2;
  shape.absarc(-w / 2, 0, h / 2, Math.PI / 2, Math.PI * 1.5, false);
  shape.absarc(w / 2, 0, h / 2, -Math.PI / 2, Math.PI / 2, false);
  const hole = new THREE.Mesh(new THREE.ShapeGeometry(shape, 12), dark);
  hole.rotation.x = -Math.PI / 2;
  hole.scale.setScalar(S);
  hole.position.set(0, 9.65 * S, (R - 18) * S);
  // dışbükey içme çıkıntısı
  const bump = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), mat);
  bump.scale.set(15 * S, 3.2 * S, 9 * S);
  bump.position.set(0, 9.5 * S, (R - 18) * S);
  hole.position.y = (9.5 + 3.25) * S;
  g.add(bump, hole);
  return g;
}
