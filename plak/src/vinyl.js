// The record: one disc whose shader knows where every groove is.
// Far away it shows the sheen of the cut (quiet turns mirror-bright, loud turns dull),
// up close it draws the V-shaped groove wiggling with the actual song.
import * as THREE from 'three';
import * as C from './constants.js';

const vertexShader = /* glsl */ `
varying vec3 vLocal;
varying vec3 vWorld;
void main() {
  vLocal = position;
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const fragmentShader = /* glsl */ `
precision highp float;
precision highp int;
#define PI 3.141592653589793

uniform sampler2D tN; uniform float rLo; uniform float rHi;
uniform sampler2D tEnv; uniform float envCount;
uniform sampler2D tWave; uniform float waveRate; uniform float waveCount;
uniform float nL; uniform float nE; uniform float nLock; uniform float rLock; uniform float rStart;
uniform float rps; uniform float cutR; uniform float hasGroove;
uniform sampler2D tLabel; uniform float rLabel; uniform float rHole; uniform float rEdge;
uniform sampler2D tDamage;
uniform mat3 recRot;
uniform vec3 keyDir; uniform vec3 keyCol;
uniform vec3 rimDir; uniform vec3 rimCol;
uniform vec3 ringDir; uniform vec3 ringCol;
uniform vec3 shA0; uniform vec3 shA1; uniform float shAr;
uniform vec3 shH0; uniform vec3 shH1; uniform float shHr;
uniform float recY;
uniform vec3 focusPt; uniform float dofAmt;
uniform vec3 cutPt; uniform float cutGlow;
varying vec3 vLocal;
varying vec3 vWorld;

float fetch1(sampler2D t, int i) { return texelFetch(t, ivec2(i % 4096, i / 4096), 0).r; }

vec2 nAndPitch(float r) {
  float x = clamp((r - rLo) / (rHi - rLo), 0.0, 1.0) * 4095.0;
  int i = int(min(floor(x), 4094.0));
  float f = x - float(i);
  return mix(texelFetch(tN, ivec2(i, 0), 0).rg, texelFetch(tN, ivec2(i + 1, 0), 0).rg, f);
}
float envAt(float n) {
  float x = n * ${C.ENV_PER_TURN}.0;
  if (x < 0.0 || x > envCount - 2.0) return 0.0;
  int i = int(floor(x));
  return mix(fetch1(tEnv, i), fetch1(tEnv, i + 1), x - float(i));
}
float waveAt(float t) {
  float x = t * waveRate;
  if (x < 0.0 || x > waveCount - 2.0) return 0.0;
  int i = int(floor(x));
  return mix(fetch1(tWave, i), fetch1(tWave, i + 1), x - float(i));
}

float D_aniso(float ToH, float BoH, float NoH, float at, float ab) {
  float d = ToH * ToH / (at * at) + BoH * BoH / (ab * ab) + NoH * NoH;
  return 1.0 / (PI * at * ab * d * d);
}
float D_iso(float NoH, float a) {
  float a2 = a * a;
  float d = NoH * NoH * (a2 - 1.0) + 1.0;
  return a2 / (PI * d * d);
}
float V_smith(float NoL, float NoV, float a) {
  float a2 = a * a;
  float gv = NoL * sqrt(NoV * NoV * (1.0 - a2) + a2);
  float gl = NoV * sqrt(NoL * NoL * (1.0 - a2) + a2);
  return 0.5 / max(gv + gl, 1e-5);
}

// one light on the vinyl. landF blends a mirror-flat land with the anisotropic groove field.
vec3 light(vec3 N, vec3 T, vec3 B, vec3 V, vec3 L, vec3 col, float aT, float aB, float landF, float aIso, vec3 diff) {
  float NoL = dot(N, L);
  if (NoL <= 0.0) return vec3(0.0);
  float NoV = max(dot(N, V), 1e-4);
  vec3 H = normalize(L + V);
  float NoH = max(dot(N, H), 0.0);
  float VoH = max(dot(V, H), 0.0);
  float F = 0.04 + 0.96 * pow(1.0 - VoH, 5.0);
  float sa = D_aniso(dot(T, H), dot(B, H), NoH, aT, aB) * V_smith(NoL, NoV, sqrt(aT * aB));
  float si = D_iso(NoH, aIso) * V_smith(NoL, NoV, aIso);
  return col * NoL * (diff / PI + F * mix(sa, si, landF));
}

vec3 ambient(vec3 N, vec3 V, float rough, vec3 diff) {
  vec3 R = reflect(-V, N);
  float up = clamp(R.y * 0.5 + 0.5, 0.0, 1.0);
  vec3 env = mix(vec3(0.003), vec3(0.022, 0.023, 0.026), up * up);
  env += vec3(0.09, 0.085, 0.08) * pow(max(dot(R, normalize(vec3(-0.35, 0.85, -0.4))), 0.0), mix(80.0, 5.0, rough)) * mix(1.0, 0.25, rough);
  float F = 0.04 + 0.96 * pow(1.0 - max(dot(N, V), 0.0), 5.0);
  return env * F + diff * 0.03;
}

// soft shadow of a capsule (arm tube, headshell) on the record plane
float capsuleShadow(vec3 P, vec3 A, vec3 B, float rad, vec3 L) {
  vec3 a = A - L * ((A.y - recY) / L.y);
  vec3 b = B - L * ((B.y - recY) / L.y);
  vec2 pa = P.xz - a.xz;
  vec2 ba = b.xz - a.xz;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-12), 0.0, 1.0);
  float d = length(pa - ba * h);
  float height = max(mix(A.y, B.y, h) - recY, 0.0);
  float pen = 0.05 * height + 0.0003;
  return 1.0 - smoothstep(rad - pen, rad + pen, d);
}

void main() {
  vec2 p = vLocal.xz;
  float r = length(p);
  if (r > rEdge) discard;
  vec3 V = normalize(cameraPosition - vWorld);
  vec3 up = vec3(0.0, 1.0, 0.0);

  float shK = 1.0 - 0.88 * max(capsuleShadow(vWorld, shA0, shA1, shAr, keyDir), capsuleShadow(vWorld, shH0, shH1, shHr, keyDir));
  float shR = 1.0 - 0.6 * max(capsuleShadow(vWorld, shA0, shA1, shAr, rimDir), capsuleShadow(vWorld, shH0, shH1, shHr, rimDir));
  vec3 kC = keyCol * shK;
  vec3 rC = rimCol * shR;
  vec3 col;

  float theta = atan(-p.y, p.x);
  vec3 Rl = vec3(p.x, 0.0, p.y) / max(r, 1e-6);
  vec3 Tl = vec3(Rl.z, 0.0, -Rl.x);
  vec3 Tw = normalize(recRot * Tl);
  vec3 Bw = normalize(recRot * Rl);

  if (r < rLabel) {
    vec2 uv = vec2(0.5 + p.x / (2.0 * rLabel), 0.5 - p.y / (2.0 * rLabel));
    vec3 alb = texture2D(tLabel, uv).rgb;
    float hole = smoothstep(rHole - 0.0002, rHole + 0.0002, r);
    alb *= hole;
    col = light(up, Tw, Bw, V, keyDir, kC, 0.5, 0.5, 1.0, 0.55, alb)
        + light(up, Tw, Bw, V, rimDir, rC, 0.5, 0.5, 1.0, 0.55, alb)
        + light(up, Tw, Bw, V, ringDir, ringCol, 0.5, 0.5, 1.0, 0.55, alb)
        + ambient(up, V, 0.55, alb) * 1.2;
  } else {
    float a = fract(theta / (2.0 * PI));
    float fwA = min(fwidth(a), fwidth(fract(a + 0.5)));
    vec3 Nn = up;
    float landF = 1.0;
    float aT = 0.045;
    float aB = 0.045;
    float ao = 1.0;
    float resolved = 0.0;
    float envV = 0.0;
    vec3 diff = vec3(0.010);

    bool band = hasGroove > 0.5 && r <= rStart + 0.0003 && r >= cutR;
    bool locked = band && abs(r - rLock) < 0.0005;
    if (band && (r >= rLock - 0.0002 || locked)) {
      vec2 np = nAndPitch(r);
      float Nr = np.x;
      float pitch = max(np.y, 1e-5);
      float s = Nr - a;
      float k = floor(s + 0.5);
      float nc = k + a;
      float off = s - k;
      float fw = fwidth(Nr) + fwA;
      // footprint across the groove, from the continuous turn coordinate: fwidth(x) itself
      // jumps where the nearest turn changes, and its 2x2 quads draw that seam as dashes
      float fx = fw * pitch + 1e-7;
      float dz = abs(dot(vWorld - focusPt, normalize(cameraPosition - focusPt)));
      fw += dofAmt * dz / pitch;
      float hw = 0.5 * min(0.6 * pitch, 0.00045);
      float x;
      float slopeT = 0.0;
      bool valid = nc >= 0.0 && nc <= nLock + 0.02;
      if (locked) {
        pitch = 0.004; hw = 0.00016;
        x = r - rLock;
        fw = fwidth(r) / pitch + dofAmt * dz / pitch;
        fx = fwidth(r) + 1e-7;
        valid = true;
      } else {
        float tm = (nc - nL) / rps;
        float A = 0.4 * hw;
        float h = 1.0 / waveRate;
        float w0 = waveAt(tm);
        float dW = (waveAt(tm + h) - waveAt(tm - h)) / (2.0 * h);
        x = -off * pitch - A * w0;
        slopeT = A * dW / (2.0 * PI * r * rps);
      }
      resolved = valid ? 1.0 - smoothstep(0.045, 0.15, fw) : 0.0;
      envV = envAt(Nr);
      landF = clamp(1.0 - 2.0 * hw / pitch, 0.0, 1.0);
      aT = mix(0.03, 0.30, envV);
      aB = 0.85;
      diff = vec3(0.010 + 0.010 * envV);
      if (resolved > 0.001) {
        float b = 0.18 * hw;
        float ax = sqrt(x * x + b * b);
        float inG = 1.0 - smoothstep(hw - fx, hw + fx, ax);
        float dhdx = x / ax;
        float dhdy = -dhdx * slopeT;
        vec3 nl = normalize(vec3(0.0, 1.0, 0.0) - inG * (dhdx * Rl + dhdy * Tl));
        Nn = normalize(recRot * nl);
        ao = mix(1.0, 0.42, inG * (1.0 - clamp(ax / hw, 0.0, 1.0)));
      }
    }
    // far: the cut seen as a sheen
    vec3 far = light(up, Tw, Bw, V, keyDir, kC, aT, aB, landF, 0.06, diff)
             + light(up, Tw, Bw, V, rimDir, rC, aT, aB, landF, 0.06, diff)
             + light(up, Tw, Bw, V, ringDir, ringCol, aT, aB, landF, 0.06, diff)
             + ambient(up, V, mix(0.06, aT, 1.0 - landF), diff);
    // near: every wall of the groove
    vec3 near = vec3(0.0);
    if (resolved > 0.001) {
      near = (light(Nn, Tw, Bw, V, keyDir, kC, 0.1, 0.1, 1.0, 0.085, diff)
            + light(Nn, Tw, Bw, V, rimDir, rC, 0.1, 0.1, 1.0, 0.085, diff)
            + light(Nn, Tw, Bw, V, ringDir, ringCol, 0.1, 0.1, 1.0, 0.3, diff)
            + ambient(Nn, V, 0.085, diff)) * ao;
    }
    col = mix(far, near, resolved);

    // scratches catch light from every side
    float dmg = texture2D(tDamage, p / (2.0 * rEdge) + 0.5).r;
    col += dmg * (kC * 0.06 * max(keyDir.y, 0.0) + rC * 0.04 + ringCol * 0.05 + vec3(0.004));
  }

  if (cutGlow > 0.0) {
    float dg = length(vWorld.xz - cutPt.xz);
    col += cutGlow * vec3(1.0, 0.42, 0.12) * (exp(-dg * dg / 2.0e-6) * 5.0 + exp(-dg / 0.005) * 0.35);
    float bandW = smoothstep(0.0, 0.0004, r - cutR) * exp(-(r - cutR) / 0.0035);
    col += cutGlow * vec3(1.0, 0.36, 0.08) * bandW * 0.06;
  }

  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

function emptyTex(format) {
  const t = new THREE.DataTexture(new Float32Array(format === THREE.RGFormat ? 2 : 1), 1, 1, format, THREE.FloatType);
  t.needsUpdate = true;
  return t;
}

export function createVinyl() {
  const group = new THREE.Group();
  group.position.y = C.REC_Y;

  const labelCanvas = document.createElement('canvas');
  labelCanvas.width = labelCanvas.height = 1024;
  const tLabel = new THREE.CanvasTexture(labelCanvas);
  tLabel.colorSpace = THREE.SRGBColorSpace;
  tLabel.anisotropy = 8;

  const dmg = document.createElement('canvas');
  dmg.width = dmg.height = 1024;
  const dctx = dmg.getContext('2d');
  dctx.fillStyle = '#000';
  dctx.fillRect(0, 0, 1024, 1024);
  const tDamage = new THREE.CanvasTexture(dmg);
  tDamage.flipY = false;

  const uniforms = {
    tN: { value: emptyTex(THREE.RGFormat) }, rLo: { value: C.R_LOCK }, rHi: { value: C.R_START },
    tEnv: { value: emptyTex(THREE.RedFormat) }, envCount: { value: 0 },
    tWave: { value: emptyTex(THREE.RedFormat) }, waveRate: { value: 8000 }, waveCount: { value: 0 },
    nL: { value: 1 }, nE: { value: 1 }, nLock: { value: 1 }, rLock: { value: C.R_LOCK }, rStart: { value: C.R_START },
    rps: { value: C.RPS_CUT }, cutR: { value: 1 }, hasGroove: { value: 0 },
    tLabel: { value: tLabel }, rLabel: { value: C.R_LABEL }, rHole: { value: C.R_HOLE }, rEdge: { value: C.R_EDGE },
    tDamage: { value: tDamage },
    recRot: { value: new THREE.Matrix3() },
    keyDir: { value: new THREE.Vector3(0, 1, 0) }, keyCol: { value: new THREE.Color() },
    rimDir: { value: new THREE.Vector3(0, 1, 0) }, rimCol: { value: new THREE.Color() },
    ringDir: { value: new THREE.Vector3(0, 1, 0) }, ringCol: { value: new THREE.Color(0, 0, 0) },
    shA0: { value: new THREE.Vector3() }, shA1: { value: new THREE.Vector3() }, shAr: { value: 0.0045 },
    shH0: { value: new THREE.Vector3() }, shH1: { value: new THREE.Vector3() }, shHr: { value: 0.0095 },
    recY: { value: C.REC_Y },
    focusPt: { value: new THREE.Vector3() }, dofAmt: { value: 0 },
    cutPt: { value: new THREE.Vector3() }, cutGlow: { value: 0 },
  };

  const geo = new THREE.CircleGeometry(C.R_EDGE, 256);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader });
  const disc = new THREE.Mesh(geo, mat);
  disc.name = 'record';

  const edge = new THREE.Mesh(
    new THREE.CylinderGeometry(C.R_EDGE, C.R_EDGE, C.REC_T, 256, 1, true),
    new THREE.MeshPhysicalMaterial({ color: 0x060607, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.15 }),
  );
  edge.position.y = -C.REC_T / 2;
  edge.castShadow = true;
  group.add(disc, edge);

  let groove = null;
  function setGroove(g) {
    if (groove && groove !== g) groove.dispose();
    groove = g;
    const u = uniforms;
    u.tN.value = g.tN; u.rLo.value = g.rLo; u.rHi.value = g.rHi;
    u.tEnv.value = g.tEnv; u.envCount.value = g.envCount;
    u.tWave.value = g.tWave; u.waveRate.value = g.waveRate; u.waveCount.value = g.waveCount;
    u.nL.value = g.nL; u.nE.value = g.nE; u.nLock.value = g.nLock;
    u.hasGroove.value = 1;
  }

  function clearDamage() {
    dctx.globalCompositeOperation = 'source-over';
    dctx.fillStyle = '#000';
    dctx.fillRect(0, 0, 1024, 1024);
    tDamage.needsUpdate = true;
  }

  // a scratch in record coordinates (metres), depth 0..1
  function scratch(x0, z0, x1, z1, depth, width = 1.4) {
    const k = 1024 / (2 * C.R_EDGE);
    dctx.globalCompositeOperation = 'lighter';
    dctx.strokeStyle = `rgba(255,255,255,${C.clamp(depth, 0.08, 1)})`;
    dctx.lineWidth = width;
    dctx.lineCap = 'round';
    dctx.beginPath();
    dctx.moveTo((x0 + C.R_EDGE) * k, (z0 + C.R_EDGE) * k);
    dctx.lineTo((x1 + C.R_EDGE) * k, (z1 + C.R_EDGE) * k);
    dctx.stroke();
    tDamage.needsUpdate = true;
  }

  return {
    group, disc, uniforms, setGroove, clearDamage, scratch,
    drawLabel: (info) => drawLabel(labelCanvas, tLabel, info),
  };
}

// ---------------------------------------------------------------- label

const INK = '#16171a';
const PAPER = '#efe9dc';
const SIGNAL = '#ff4a1c';

function arcText(c, text, radius, center, size, outer, spacing, font) {
  c.save();
  c.translate(512, 512);
  c.font = font;
  c.textAlign = 'center';
  c.textBaseline = 'alphabetic';
  const chars = [...text];
  const widths = chars.map((ch) => c.measureText(ch).width + size * spacing);
  const total = widths.reduce((a, b) => a + b, 0);
  let a = outer ? center - total / radius / 2 : center + total / radius / 2;
  for (let i = 0; i < chars.length; i++) {
    const w = widths[i];
    c.save();
    if (outer) {
      const am = a + w / 2 / radius;
      c.rotate(am + Math.PI / 2);
      c.fillText(chars[i], 0, -radius);
      a += w / radius;
    } else {
      const am = a - w / 2 / radius;
      c.rotate(am - Math.PI / 2);
      c.fillText(chars[i], 0, radius);
      a -= w / radius;
    }
    c.restore();
  }
  c.restore();
}

function fitFont(c, text, weight, size, maxW, family) {
  let s = size;
  c.font = `${weight} ${s}px ${family}`;
  while (c.measureText(text).width > maxW && s > 20) {
    s -= 2;
    c.font = `${weight} ${s}px ${family}`;
  }
  return s;
}

async function drawLabel(canvas, tex, info) {
  try {
    await Promise.all([
      document.fonts.load('800 80px "Archivo Display"'),
      document.fonts.load('700 30px "Archivo Display"'),
    ]);
  } catch (e) { /* the fallback face still draws */ }
  const c = canvas.getContext('2d');
  const AR = '"Archivo Display", "Arial Narrow", Arial, sans-serif';
  const MONO = 'ui-monospace, "SF Mono", Menlo, monospace';
  if ('fontStretch' in c) c.fontStretch = 'condensed';
  c.clearRect(0, 0, 1024, 1024);
  c.save();
  c.beginPath();
  c.arc(512, 512, 512, 0, Math.PI * 2);
  c.clip();
  c.fillStyle = PAPER;
  c.fillRect(0, 0, 1024, 1024);
  // faint print ink, never perfectly even
  const g = c.createRadialGradient(512, 512, 60, 512, 512, 512);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(60,40,10,0.08)');
  c.fillStyle = g;
  c.fillRect(0, 0, 1024, 1024);

  c.strokeStyle = SIGNAL;
  c.lineWidth = 18;
  c.beginPath(); c.arc(512, 512, 488, 0, Math.PI * 2); c.stroke();
  c.strokeStyle = INK;
  c.lineWidth = 2;
  c.beginPath(); c.arc(512, 512, 462, 0, Math.PI * 2); c.stroke();
  c.beginPath(); c.arc(512, 512, 92, 0, Math.PI * 2); c.stroke();

  c.fillStyle = INK;
  arcText(c, info.arcTop, 420, -Math.PI / 2, 26, true, 0.32, `700 26px ${AR}`);
  arcText(c, info.arcBottom, 436, Math.PI / 2, 20, false, 0.28, `700 20px ${MONO}`);

  // title
  c.textAlign = 'center';
  c.textBaseline = 'alphabetic';
  const lines = info.titleLines;
  let y = lines.length > 1 ? 262 : 318;
  for (const line of lines) {
    const s = fitFont(c, line, 800, 96, 600, AR);
    c.fillText(line, 512, y);
    y += s * 0.92;
  }
  c.fillStyle = SIGNAL;
  c.fillRect(472, 362, 80, 7);

  c.fillStyle = INK;
  c.font = `800 52px ${AR}`;
  c.fillText('33⅓', 512 - 200, 530);
  c.font = `500 18px ${MONO}`;
  c.fillText('RPM', 512 - 200, 556);
  c.font = `800 92px ${AR}`;
  c.fillText(info.side, 512 + 200, 546);
  c.font = `500 18px ${MONO}`;
  c.fillText('SIDE', 512 + 200, 568);

  // track list
  let ty = 660;
  const lh = info.tracks.length > 3 ? 32 : 40;
  for (let i = 0; i < info.tracks.length; i++) {
    const t = info.tracks[i];
    c.textAlign = 'left';
    c.font = `500 22px ${MONO}`;
    c.fillText(String(i + 1), 512 - 250, ty);
    fitFont(c, t.name, 700, 30, 360, AR);
    c.fillText(t.name, 512 - 214, ty);
    c.textAlign = 'right';
    c.font = `500 22px ${MONO}`;
    c.fillText(t.time, 512 + 250, ty);
    ty += lh;
  }
  c.restore();
  tex.needsUpdate = true;
}
