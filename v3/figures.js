/* ============================================================================
   창조자의 성소 3D — v3 아트토이 피규어 (절차 생성 · 단위 높이 1.0)
   ----------------------------------------------------------------------------
   · v2 의 '구·원기둥 결합' 느낌을 버리고, 곡면 실루엣 + 다관절 체형으로 다시 지었습니다.
       머리(라테 곡면) · 목 · 몸통 · 로브(주름) · 다리(허벅지·무릎·정강이·발) ·
       팔(어깨·팔꿈치·손) · 망토(겨드랑이에서 흘러내리는 주름)
   · 얼굴은 입체 표정: 눈알 + 눈썹 + 콧날 + 입(미소 곡선) + 볼터치
   · 0~4계급별 장신구를 다르게 얹습니다.
       0계급 창조자 — 태양 7점 왕관 · 두 겹 후광 · 홀
       1계급 대현자  — 후드 · 룬 링 후광 · 별 지팡이 · 안경
       2계급 수호기사 — 양어깨 견갑 · 흉갑 · 허리 검 · 투구 날개
       3계급 조형술사 — 홀로그램 패드 · 등 붓깃 · 앞치마
       4계급 정령단  — 깊은 후드 · 궤도 정령구 · 망토 룬
   · 발밑 원판/링/받침대는 넣지 않습니다 (접지 그림자만).
   · 재질별 병합으로 피규어 한 명 = 6~8 드로우콜.
   ============================================================================ */
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

/* ─────────────────────────────────────────── 재질 */
const WHITE = new THREE.Color(0xffffff);
const matCache = new Map();
const mkey = (...a) => a.join("|");

/** 매트 클레이 — 반짝임은 낮게, 표면은 매끈하게 */
export function clayMat(hex, o = {}) {
  const k = mkey("c", hex, o.rough ?? "", o.side ?? "", o.cc ?? "", o.sheen ?? "");
  if (!matCache.has(k)) {
    const base = new THREE.Color(hex);
    matCache.set(k, new THREE.MeshPhysicalMaterial({
      color: base,
      roughness: o.rough ?? 0.62,
      metalness: 0,
      clearcoat: o.cc ?? 0.14,
      clearcoatRoughness: 0.48,
      sheen: o.sheen ?? 0.26,
      sheenRoughness: 0.72,
      sheenColor: base.clone().lerp(WHITE, 0.42),
      envMapIntensity: 0.9,
      side: o.side ?? THREE.FrontSide,
    }));
  }
  return matCache.get(k);
}

/** 반들반들한 눈알 — emissiveMap 으로 흰 하이라이트 점을 구워 드로우콜 0**/
let eyeHighlightTex = null;
function eyeGlintTexture() {
  if (eyeHighlightTex) return eyeHighlightTex;
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const x = c.getContext("2d");
  x.fillStyle = "#000"; x.fillRect(0, 0, 128, 128);
  const dot = (cx, cy, r, a) => {
    const g = x.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, `rgba(255,255,255,${a})`);
    g.addColorStop(0.45, `rgba(255,255,255,${a * 0.75})`);
    g.addColorStop(1, "rgba(255,255,255,0)");
    x.fillStyle = g; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill();
  };
  // 정면(+Z)은 u=0.25 · 위쪽은 v 작음 (flipY)
  dot(34, 40, 15, 1.0);
  dot(96, 52, 7, 0.4);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  eyeHighlightTex = t;
  return t;
}
export function eyeMat() {
  if (!matCache.has("eye")) {
    matCache.set("eye", new THREE.MeshPhysicalMaterial({
      color: 0x0a0a12, roughness: 0.06, metalness: 0.0,
      clearcoat: 1, clearcoatRoughness: 0.03,
      emissive: 0xffffff, emissiveIntensity: 0.85,
      emissiveMap: eyeGlintTexture(),
      envMapIntensity: 1.6, specularIntensity: 1,
    }));
  }
  return matCache.get("eye");
}

export function metalMat(hex, rough = 0.26) {
  const k = mkey("m", hex, rough);
  if (!matCache.has(k)) {
    matCache.set(k, new THREE.MeshStandardMaterial({
      color: hex, metalness: 0.95, roughness: rough, envMapIntensity: 1.25,
    }));
  }
  return matCache.get(k);
}

export function glowMat(hex, strength = 1.5) {
  const k = mkey("g", hex, strength);
  if (!matCache.has(k)) {
    matCache.set(k, new THREE.MeshStandardMaterial({
      color: hex, emissive: hex, emissiveIntensity: strength,
      roughness: 0.4, metalness: 0.1, envMapIntensity: 0.8,
    }));
  }
  return matCache.get(k);
}

/* ─────────────────────────────────────────── 도형 유틸 */
const M4 = new THREE.Matrix4();
const Q = new THREE.Quaternion();
const E = new THREE.Euler();
const V3 = new THREE.Vector3();
const S3 = new THREE.Vector3();

/** 위치/회전/크기를 지오메트리에 직접 구워 넣는다 */
function place(geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  E.set(rx, ry, rz, "XYZ");
  Q.setFromEuler(E);
  V3.set(x, y, z);
  S3.set(sx, sy, sz);
  geo.applyMatrix4(M4.compose(V3, Q, S3));
  return geo;
}

/** 병합용 정규화: position/normal/uv/color 만 남기고 비인덱스로 */
function normalize(geo, color) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  for (const name of Object.keys(g.attributes)) {
    if (!["position", "normal", "uv", "color"].includes(name)) g.deleteAttribute(name);
  }
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.uv) {
    const n = g.attributes.position.count;
    g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  }
  if (color !== undefined) {
    const c = new THREE.Color(color);
    const n = g.attributes.position.count;
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
    g.setAttribute("color", new THREE.BufferAttribute(arr, 3));
  }
  g.morphAttributes = {};
  g.clearGroups();
  return g;
}

function mergeAll(geos, colored = false) {
  if (!geos.length) return null;
  const list = geos.map((g) => (colored ? normalize(g.geo ?? g, g.color) : normalize(g.geo ?? g)));
  return list.length === 1 ? list[0] : mergeGeometries(list, false);
}

/** 부드러운 라테 곡면 — 제어점을 스플라인으로 이어 단조 증가 보정 */
function smoothLathe(points, seg = 28) {
  const src = points.map(([x, y]) => new THREE.Vector2(x, y));
  const curve = new THREE.SplineCurve(src);
  let pts = curve.getPoints(seg).map((p) => new THREE.Vector2(Math.max(0, p.x), p.y));
  let last = -1;
  pts = pts.map((p) => { const y = Math.max(last, p.y); last = y; return new THREE.Vector2(p.x, y); });
  pts[0].set(0, points[0][1]);
  pts[pts.length - 1].set(0, points[points.length - 1][1]);
  return pts;
}
function latheGeo(points, seg, phiStart = 0, phiLen = Math.PI * 2) {
  return new THREE.LatheGeometry(smoothLathe(points, seg), seg, phiStart, phiLen);
}
const darker = (hex, k = 0.66) => new THREE.Color(hex).multiplyScalar(k).getHex();
const lighter = (hex, k = 0.3) => new THREE.Color(hex).lerp(WHITE, k).getHex();

/* ─────────────────────────────────────────── 체형 (단위 높이 1.0) */
export const RIG = {
  footY: 0.0,
  hipY: 0.335,
  waistY: 0.45,
  chestY: 0.545,
  shoulderY: 0.605,
  shoulderX: 0.212,
  neckY: 0.675,
  headY: 0.805,        // 머리 중심
  headR: 0.163,
  headTop: 0.965,
  handY: 0.415,
  eyeY: 0.800,
  eyeX: 0.063,
};

/* 몸통 — 어깨로 갈수록 살짝 넓어지고 목에서 오므라든다 */
const TORSO = [
  [0.000, 0.300], [0.120, 0.302], [0.170, 0.318], [0.192, 0.348], [0.200, 0.392],
  [0.204, 0.440], [0.207, 0.492], [0.205, 0.540], [0.196, 0.578], [0.176, 0.612],
  [0.140, 0.640], [0.098, 0.660], [0.056, 0.672], [0.000, 0.676],
];
/* 머리 — 둥근 볼과 살짝 좁아지는 턱 */
const HEAD = [
  [0.000, 0.638], [0.042, 0.642], [0.086, 0.656], [0.118, 0.680], [0.142, 0.712],
  [0.156, 0.752], [0.163, 0.800], [0.160, 0.848], [0.148, 0.890], [0.124, 0.926],
  [0.086, 0.952], [0.042, 0.966], [0.000, 0.970],
];
function headRadiusAt(y) {
  let r = 0;
  for (let i = 0; i < HEAD.length; i++) {
    if (HEAD[i][1] >= y) {
      const a = HEAD[Math.max(0, i - 1)], b = HEAD[i];
      const k = (y - a[1]) / Math.max(1e-5, b[1] - a[1]);
      return a[0] + (b[0] - a[0]) * k;
    }
    r = HEAD[i][0];
  }
  return r;
}

/* ─────────────────────────────────────────── 로브 · 망토 곡면 */
/** 로브 스커트 — 세로 주름(fold)과 밑단 물결(hem wave)이 있는 곡면 */
function skirtGeo(o = {}) {
  const yTop = o.yTop ?? 0.465, yHem = o.yHem ?? 0.132;
  const rTop = o.rTop ?? 0.204, rHem = o.rHem ?? 0.262;
  const folds = o.folds ?? 6, depth = o.depth ?? 0.020;
  const uSeg = o.uSeg ?? 30, vSeg = o.vSeg ?? 9;
  const pos = [], idx = [];
  for (let j = 0; j <= vSeg; j++) {
    const t = j / vSeg;
    const e = Math.pow(t, 1.25);
    const y = yTop + (yHem - yTop) * e;
    const r = rTop + (rHem - rTop) * Math.pow(t, 1.1);
    for (let i = 0; i <= uSeg; i++) {
      const a = (i / uSeg) * Math.PI * 2;
      const fold = Math.sin(a * folds) * depth * (0.18 + 0.82 * t);
      const hem = t > 0.86 ? Math.sin(a * folds + 1.2) * 0.016 * ((t - 0.86) / 0.14) : 0;
      const rr = r + fold;
      pos.push(Math.sin(a) * rr, y + hem, Math.cos(a) * rr);
    }
  }
  for (let j = 0; j < vSeg; j++) {
    for (let i = 0; i < uSeg; i++) {
      const a = j * (uSeg + 1) + i, b = a + 1, c = a + uSeg + 1, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** 망토 — 등 뒤로 흘러내리며 결이 잡힌 천 (어깨에서 밑단으로 갈수록 퍼짐) */
function capeGeo(o = {}) {
  const uSeg = o.uSeg ?? 22, vSeg = o.vSeg ?? 10;
  const phiStart = o.phiStart ?? Math.PI * 0.58, phiLen = o.phiLen ?? Math.PI * 0.84;
  const top = o.top ?? 0.640, bottom = o.bottom ?? 0.105;
  const flare = o.flare ?? 1.16;
  const pos = [], idx = [];
  for (let j = 0; j <= vSeg; j++) {
    const t = j / vSeg;
    const e = t * t * (3 - 2 * t);
    const y = top + (bottom - top) * e;
    // 몸통(로브) 곡면을 따라가되 밑으로 갈수록 퍼진다
    const bodyR = y > 0.47 ? 0.205 - (y - 0.47) * 0.55 : 0.205 + (0.47 - y) * 0.42;
    for (let i = 0; i <= uSeg; i++) {
      const k = i / uSeg;
      const phi = phiStart + k * phiLen;
      const spread = 1.0 + (flare - 1.0) * Math.pow(t, 1.5);
      const fold = Math.sin(k * Math.PI * 5 + 0.6) * 0.018 * Math.pow(t, 1.2);
      const r = bodyR * spread + 0.020 + fold;
      const hemLift = Math.sin(k * Math.PI) * 0.045 * t * t;
      pos.push(Math.sin(phi) * r, y + hemLift, Math.cos(phi) * r);
    }
  }
  for (let j = 0; j < vSeg; j++) {
    for (let i = 0; i < uSeg; i++) {
      const a = j * (uSeg + 1) + i, b = a + 1, c = a + uSeg + 1, d = c + 1;
      idx.push(a, b, c, b, d, c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/* ─────────────────────────────────────────── 인물별 설정 */
const C = {
  gold: 0xf0b64a, goldDeep: 0xc98a26, goldLight: 0xffd98a,
  iron: 0x4b5563, silver: 0xd7dde6, bronze: 0xb9793f,
  navy: 0x24407a, dark: 0x22222c,
};

export const FIG_SPEC = {
  chairman: {
    color: 0xf2a94e, robe: 0x9a5418, trim: 0xffd98a, cape: 0x7d3f10, hair: 0x53300f,
    accent: 0xffcf6b, aura: 0xffc46a, face: { mouth: 0.028, brow: 0.16, eye: 1.06 },
  },
  raphael: {
    color: 0xadc9a4, robe: 0x2c5b47, trim: 0x8ef0c4, cape: 0x20463a, hair: 0x24443a,
    accent: 0x34d399, aura: 0x8fe8c0, face: { mouth: 0.024, brow: 0.06, eye: 1.0 },
  },
  sudaeng: {
    color: 0x8ec8f2, robe: 0x27479a, trim: 0xa9e4ff, cape: 0x1b2f66, hair: 0x2a3d7c,
    accent: 0x9fdcff, aura: 0x9fd7ff, starCape: true, face: { mouth: 0.030, brow: 0.10, eye: 1.12 },
  },
  mother: {
    color: 0xf5aca6, robe: 0x8b3c5a, trim: 0xffe3a8, cape: 0x6f2f4b, hair: 0x6d2b46,
    accent: 0xffe3a8, aura: 0xffd0d8, face: { mouth: 0.030, brow: 0.02, eye: 1.0 },
  },
  brother: {
    color: 0x66c4bb, robe: 0x1e5666, trim: 0xf0c98a, cape: 0x143b47, hair: 0x12303a,
    accent: 0xf0c98a, aura: 0x7fe3d6, face: { mouth: 0.022, brow: 0.22, eye: 0.96 },
  },
  pally: {
    color: 0xb4d9aa, robe: 0x4a7850, trim: 0xffc9dc, cape: 0x38603e, hair: 0x3a5c40,
    accent: 0xffc9dc, aura: 0xffc9dc, face: { mouth: 0.026, brow: 0.08, eye: 1.02 },
  },
  haq: {
    color: 0xa88ad8, robe: 0x40245e, trim: 0xc9b0ff, cape: 0x301a4a, hair: 0x2a153f,
    accent: 0xc9b0ff, aura: 0xc9b0ff, metal: 0xd9dfe8, face: { mouth: 0.020, brow: 0.14, eye: 1.0 },
  },
  cue: {
    color: 0x8fa2e8, robe: 0x23306e, trim: 0xdfe6ff, cape: 0x1a2552, hair: 0x1a2552,
    accent: 0xdfe6ff, aura: 0xb9c2ff, face: { mouth: 0.022, brow: 0.10, eye: 1.04 },
  },
  buoy: {
    color: 0x6cc2f0, robe: 0x1f6f96, trim: 0xffa24a, cape: 0x1a5a7a, hair: 0x1a5a7a,
    accent: 0xffa24a, aura: 0xbfe8ff, face: { mouth: 0.032, brow: 0.06, eye: 1.10 },
  },
  keyring: {
    color: 0xf3d465, robe: 0x9a7418, trim: 0xfff0a8, cape: 0x7a5a10, hair: 0x6f520c,
    accent: 0xffe58a, aura: 0xf7e08a, face: { mouth: 0.026, brow: 0.12, eye: 1.0 },
  },
};

/* ─────────────────────────────────────────── 몸체 빌더 */
const P = (parts, arr, geo, color) => parts[arr].push({ geo, color });

function buildHead(parts, spec, q) {
  const { headY, headR } = RIG;
  /* 목 */
  P(parts, "clay", place(new THREE.CylinderGeometry(0.062, 0.072, 0.070, q.seg, 1), 0, RIG.neckY - 0.010, 0), darker(spec.color, 0.92));
  /* 머리 */
  P(parts, "clay", latheGeo(HEAD, q.headSeg), spec.color);

  /* 눈두덩 — 눈이 파묻히지 않도록 살짝 도드라진 곡면 */
  const eyeY = RIG.eyeY, eyeX = RIG.eyeX;
  const eyeR = headRadiusAt(eyeY);
  const eyeZ = Math.sqrt(Math.max(0.002, eyeR * eyeR - eyeX * eyeX));
  const browY = eyeY + 0.060;
  const browR = headRadiusAt(browY);
  const browZ = Math.sqrt(Math.max(0.002, browR * browR - eyeX * eyeX));
  for (const s of [-1, 1]) {
    parts.eyes.push(place(
      new THREE.SphereGeometry(0.040, q.eyeSeg, Math.max(6, Math.round(q.eyeSeg * 0.7))),
      s * eyeX, eyeY, eyeZ - 0.008, 0, 0, 0, 1, 1.05 * (spec.face?.eye ?? 1), 0.72
    ));
    /* 눈썹 — 또렷하게 보이는 입체 띠 */
    P(parts, "clay", place(
      new THREE.CapsuleGeometry(0.0095, 0.042, 2, Math.max(4, Math.round(q.seg * 0.45))),
      s * (eyeX + 0.004), browY, browZ - 0.010,
      0.14, 0, Math.PI / 2 + s * (spec.face?.brow ?? 0.1)
    ), darker(spec.hair, 0.82));
    /* 볼터치 — 납작한 곡면 패치 */
    P(parts, "clay", place(
      new THREE.SphereGeometry(0.038, Math.max(6, q.seg - 6), Math.max(5, q.seg - 8)),
      s * 0.104, eyeY - 0.056, eyeZ - 0.028, 0, 0, 0, 1, 0.60, 0.30
    ), new THREE.Color(spec.color).lerp(new THREE.Color(0xff7f96), 0.45).getHex());
  }
  /* 콧날 — 콧등과 콧방울 */
  P(parts, "clay", place(new THREE.SphereGeometry(0.0145, Math.max(6, q.seg - 8), Math.max(5, q.seg - 10)),
    0, eyeY - 0.030, eyeZ + 0.014, 0.18, 0, 0, 0.9, 1.15, 1.0), darker(spec.color, 1.02));
  P(parts, "clay", place(new THREE.SphereGeometry(0.019, Math.max(6, q.seg - 8), Math.max(5, q.seg - 10)),
    0, eyeY - 0.046, eyeZ + 0.008, 0, 0, 0, 1.15, 0.8, 0.9), darker(spec.color, 0.98));
  /* 입 — 미소 곡선 (입꼬리가 올라간다) */
  const mouthR = spec.face?.mouth ?? 0.026;
  const mouthY = eyeY - 0.078;
  const mouthZ = Math.sqrt(Math.max(0.002, headRadiusAt(mouthY) ** 2 - 0.002));
  P(parts, "clay", place(
    new THREE.TorusGeometry(mouthR, 0.0068, 5, Math.max(8, q.seg)),
    0, mouthY + mouthR * 0.30, mouthZ - 0.006, -0.22, 0, Math.PI * 1.12
  ), darker(spec.color, 0.42));

  /* 헤어 캡 — 정수리·뒤통수를 덮고 이마선은 눈썹 위로 */
  const hairCap = new THREE.SphereGeometry(headR + 0.013, q.headSeg, Math.max(8, q.headSeg - 6),
    0, Math.PI * 2, 0, Math.PI * 0.46);
  P(parts, "clay", place(hairCap, 0, headY + 0.020, -0.008, -0.20, 0, 0), spec.hair);
  /* 옆머리 결 — 귀 앞을 따라 흐른다 */
  for (const s of [-1, 1]) {
    P(parts, "clay", place(new THREE.CapsuleGeometry(0.024, 0.080, 2, Math.max(5, q.seg - 4)),
      s * 0.138, headY + 0.006, -0.026, 0.16, 0, s * 0.18), darker(spec.hair, 0.92));
  }
  /* 뒷머리 덩어리 */
  P(parts, "clay", place(new THREE.SphereGeometry(0.112, Math.max(7, q.seg - 4), Math.max(6, q.seg - 6)),
    0, headY + 0.010, -0.096, 0, 0, 0, 1.05, 1.0, 0.78), darker(spec.hair, 0.92));
  /* 앞머리 — 이마 위쪽만 덮는 짧은 물결 (눈썹은 드러낸다) */
  for (let i = -2; i <= 2; i++) {
    const t = i / 2;
    P(parts, "clay", place(new THREE.SphereGeometry(0.040, Math.max(6, q.seg - 6), Math.max(5, q.seg - 8)),
      t * 0.062, headY + 0.112 - Math.abs(t) * 0.014, 0.104 - Math.abs(t) * 0.020,
      0.36, 0, t * 0.22, 1, 0.62, 0.55), darker(spec.hair, 0.98));
  }
  /* 귀 */
  for (const s of [-1, 1]) {
    P(parts, "clay", place(new THREE.SphereGeometry(0.030, Math.max(5, q.seg - 8), Math.max(4, q.seg - 10)),
      s * 0.158, headY - 0.010, 0.006, 0, 0, 0, 0.55, 1.0, 0.9), darker(spec.color, 0.96));
  }
}

function buildTorso(parts, spec, q) {
  /* 몸통 — 옷(로브) 색으로 덮는다 */
  P(parts, "clay", latheGeo(TORSO, q.headSeg), spec.robe);
  /* 목선 아래 드러나는 피부 (V 넥) */
  P(parts, "clay", place(new THREE.SphereGeometry(0.085, q.seg, Math.max(6, q.seg - 4)),
    0, 0.632, 0.072, 0.30, 0, 0, 1.0, 0.92, 0.62), spec.color);
  /* 가슴 여밈 — 세로 금장 띠 */
  P(parts, "metal", place(new THREE.BoxGeometry(0.026, 0.150, 0.014), 0.030, 0.540, 0.196, 0.06, 0, -0.10));
  /* 허리 띠 */
  P(parts, "clay", place(new THREE.TorusGeometry(0.198, 0.020, 6, q.seg + 6), 0, 0.474, 0, Math.PI / 2), darker(spec.robe, 0.76));
  P(parts, "metal", place(new THREE.TorusGeometry(0.198, 0.0085, 5, q.seg + 6), 0, 0.456, 0, Math.PI / 2));
  /* 허리 버클 */
  parts.accent.push(place(new THREE.OctahedronGeometry(0.024, 0), 0.012, 0.470, 0.198, 0, 0.78, 0, 1, 1.2, 0.6));
  /* 로브 스커트 */
  P(parts, "clay", skirtGeo({
    yTop: 0.470, yHem: 0.132, rTop: 0.196, rHem: 0.262,
    folds: 6, depth: 0.028, uSeg: q.seg + 8, vSeg: q.lite ? 7 : 10,
  }), spec.robe);
  /* 밑단 금장 띠 */
  P(parts, "metal", place(new THREE.TorusGeometry(0.296, 0.0085, 5, q.seg + 10), 0, 0.132, 0, Math.PI / 2));
  /* 가슴 장식 — 계급 문장 자리 (작은 마름모) */
  P(parts, "metal", place(new THREE.OctahedronGeometry(0.024, 0), 0.030, 0.566, 0.198, 0, 0.78, 0, 1, 1.3, 0.5));
  /* 어깨 깃 — 목 뒤를 감싸는 얇은 카라 (가슴을 덮지 않는다) */
  P(parts, "clay", place(new THREE.TorusGeometry(0.128, 0.020, 6, q.seg + 6, Math.PI * 1.10),
    0, 0.628, -0.020, Math.PI / 2 - 0.10, 0, Math.PI * 0.95), darker(spec.robe, 0.82));
  P(parts, "metal", place(new THREE.TorusGeometry(0.140, 0.0075, 4, q.seg + 6, Math.PI * 1.05),
    0, 0.620, -0.020, Math.PI / 2 - 0.10, 0, Math.PI * 0.975), spec.trim);
}

function buildCape(parts, spec, q) {
  P(parts, "clay", capeGeo({ uSeg: q.seg + 6, vSeg: q.lite ? 7 : 11 }), spec.cape ?? darker(spec.robe, 0.8));
  /* 망토 깃(카라) — 어깨를 덮지 않고 목 뒤만 받친다 */
  P(parts, "clay", place(new THREE.TorusGeometry(0.116, 0.020, 5, q.seg + 2, Math.PI * 1.05),
    0, 0.646, -0.036, Math.PI / 2 - 0.30, 0, Math.PI * 0.95), darker(spec.cape ?? spec.robe, 0.9));
  if (spec.starCape) {
    for (let i = 0; i < 14; i++) {
      const k = (i * 0.618) % 1;
      const phi = Math.PI * 0.62 + k * Math.PI * 0.76;
      const y = 0.12 + ((i * 0.37) % 1) * 0.46;
      const t = (0.64 - y) / 0.57;
      const r = (0.205 + t * 0.13) + 0.030;
      parts.accent.push(place(
        new THREE.SphereGeometry(0.0085 + (i % 3) * 0.0026, 5, 4),
        Math.sin(phi) * r, y, Math.cos(phi) * r
      ));
    }
  }
}

function buildLeg(parts, spec, side, q) {
  const key = side < 0 ? "legL" : "legR";
  const g = [];
  const thigh = new THREE.CapsuleGeometry(0.079, 0.088, 3, Math.max(5, q.limbSeg));
  g.push(place(thigh, 0, -0.082, 0.004));
  g.push(place(new THREE.SphereGeometry(0.077, Math.max(5, q.limbSeg), Math.max(4, q.limbSeg - 1)), 0, -0.146, 0.006, 0, 0, 0, 1, 0.9, 1));
  const shin = new THREE.CapsuleGeometry(0.066, 0.086, 3, Math.max(5, q.limbSeg));
  g.push(place(shin, 0, -0.228, 0.010));
  /* 발 — 앞으로 길게 나온 둥근 발 + 발등 */
  g.push(place(new THREE.SphereGeometry(0.076, Math.max(6, q.limbSeg + 1), Math.max(5, q.limbSeg)),
    0, -0.296, 0.052, 0, 0, 0, 1.0, 0.55, 1.60));
  g.push(place(new THREE.SphereGeometry(0.055, Math.max(5, q.limbSeg), Math.max(4, q.limbSeg - 1)),
    0, -0.262, 0.058, 0, 0, 0, 1.0, 0.70, 1.10));
  for (const geo of g) P(parts, key, geo, spec.color);
  return key;
}

function buildArm(parts, spec, side, q) {
  const key = side < 0 ? "armL" : "armR";
  const g = [];
  /* 어깨 → 팔꿈치 (옷 소매 색) */
  g.push(place(new THREE.CapsuleGeometry(0.062, 0.092, 3, Math.max(5, q.limbSeg)), 0, -0.066, 0.004, 0.10, 0, 0));
  /* 팔꿈치 */
  g.push(place(new THREE.SphereGeometry(0.058, Math.max(5, q.limbSeg), Math.max(4, q.limbSeg - 1)), 0, -0.124, 0.010));
  /* 팔꿈치 → 손목 (살짝 앞으로) */
  g.push(place(new THREE.CapsuleGeometry(0.050, 0.086, 3, Math.max(5, q.limbSeg)), 0, -0.186, 0.030, 0.22, 0, 0));
  /* 손 — 맨살 */
  g.push(place(new THREE.SphereGeometry(0.058, Math.max(5, q.limbSeg + 1), Math.max(4, q.limbSeg)),
    0, -0.242, 0.052, 0, 0, 0, 1, 0.95, 1.05));
  g.forEach((geo, i) => P(parts, key, geo, i === g.length - 1 ? spec.color : spec.robe));
  return key;
}

/* ─────────────────────────────────────────── 계급 장신구 (0~4) */
function buildRankGear(parts, spec, q, rank) {
  const accent = spec.accent;
  if (rank === 0) {
    /* 태양 7점 왕관 */
    const bandY = 0.930, bandR = 0.148;
    P(parts, "metal", place(new THREE.CylinderGeometry(bandR, bandR * 1.03, 0.048, q.seg + 8, 1, true), 0, bandY, 0));
    P(parts, "metal", place(new THREE.TorusGeometry(bandR, 0.0105, 5, q.seg + 8), 0, bandY + 0.026, 0, Math.PI / 2));
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + 0.22;
      const x = Math.sin(a) * bandR * 0.94, z = Math.cos(a) * bandR * 0.94;
      const tall = i % 2 === 0 ? 0.115 : 0.078;
      P(parts, "metal", place(new THREE.ConeGeometry(0.026, tall, 5), x, bandY + 0.030 + tall * 0.5, z,
        Math.cos(a) * -0.08, 0, Math.sin(a) * 0.08));
      parts.accent.push(place(new THREE.SphereGeometry(0.0145, 7, 6), x * 1.02, bandY + 0.034 + tall, z * 1.02));
    }
    /* 두 겹 후광 */
    parts.accent.push(place(new THREE.TorusGeometry(0.252, 0.0075, 5, q.seg + 14), 0, 0.812, -0.205, 0.16));
    parts.accent.push(place(new THREE.TorusGeometry(0.312, 0.0040, 4, q.seg + 14), 0, 0.812, -0.220, 0.16));
    /* 홀 — 오른손 */
    const hx = 0.332, hy = 0.320, hz = 0.176;
    P(parts, "metal", place(new THREE.CylinderGeometry(0.010, 0.013, 0.44, 6), hx, hy + 0.03, hz, 0.05, 0, 0.13));
    parts.accent.push(place(new THREE.OctahedronGeometry(0.040, 0), hx + 0.040, hy + 0.286, hz + 0.008, 0, 0, 0, 1, 1.25, 1));
    parts.accent.push(place(new THREE.TorusGeometry(0.050, 0.0055, 4, 16), hx + 0.040, hy + 0.286, hz + 0.008, Math.PI / 2.7));
  } else if (rank === 1) {
    /* 학자의 넓은 챙모자 — 후드 대신 머리 위에 얹어 표정을 가리지 않는다 */
    P(parts, "metal", place(new THREE.CylinderGeometry(0.120, 0.132, 0.050, q.seg + 6), 0, 0.938, -0.006));
    P(parts, "metal", place(new THREE.CylinderGeometry(0.232, 0.232, 0.012, q.seg + 10), 0, 0.916, -0.006));
    P(parts, "metal", place(new THREE.TorusGeometry(0.132, 0.008, 4, q.seg + 8), 0, 0.918, -0.006, Math.PI / 2));
    /* 룬 링 후광 */
    parts.accent.push(place(new THREE.TorusGeometry(0.238, 0.0065, 4, q.seg + 16), 0, 0.868, -0.196, 0.24));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      parts.accent.push(place(new THREE.SphereGeometry(0.0125, 5, 4),
        Math.sin(a) * 0.238, 0.868 + Math.cos(a) * 0.238 * 0.98, -0.196));
    }
    /* 별 지팡이 */
    const sx = 0.305, sy = 0.330, sz = 0.155;
    P(parts, "metal", place(new THREE.CylinderGeometry(0.010, 0.013, 0.62, 6), sx, sy + 0.05, sz, 0.05, 0, 0.12));
    parts.accent.push(place(new THREE.OctahedronGeometry(0.050, 0), sx + 0.036, sy + 0.400, sz + 0.010, 0, 0.5, 0, 1, 1.4, 1));
    /* 원형 안경 */
    const eyeZ = 0.152;
    for (const s of [-1, 1]) {
      P(parts, "metal", place(new THREE.TorusGeometry(0.049, 0.0072, 5, q.seg + 4), s * 0.063, 0.800, eyeZ - 0.002, 0, 0, 0, 1, 0.98, 1));
    }
    P(parts, "metal", place(new THREE.CylinderGeometry(0.005, 0.005, 0.030, 5), 0, 0.804, eyeZ, 0, 0, Math.PI / 2));
  } else if (rank === 2) {
    /* 양어깨 견갑 — 어깨 끝을 덮는 납작한 곡면 */
    for (const s of [-1, 1]) {
      P(parts, "metal", place(new THREE.SphereGeometry(0.092, q.seg, Math.max(6, q.seg - 4),
        0, Math.PI * 2, 0, Math.PI * 0.55), s * 0.220, 0.616, 0.004, 0, 0, s * 0.52, 1.0, 0.46, 1.08));
      /* 투구 날개 — 뒤쪽으로 젖혀진 깃 */
      parts.accent.push(place(new THREE.ConeGeometry(0.016, 0.110, 4), s * 0.078, 0.952, -0.028, 0.40, 0, s * -0.42, 0.8, 1, 0.28));
    }
    /* 흉갑 */
    P(parts, "metal", place(new THREE.SphereGeometry(0.176, q.seg, Math.max(7, q.seg - 2),
      0, Math.PI * 0.78, Math.PI * 0.16, Math.PI * 0.54), 0, 0.545, 0.006, 0, 0, 0, 1, 0.72, 1.02));
    /* 허리 검 — 칼집과 손잡이가 보이게 */
    P(parts, "metal", place(new THREE.BoxGeometry(0.030, 0.26, 0.048), -0.196, 0.300, 0.070, 0.16, 0, 0.26));
    P(parts, "clay", place(new THREE.BoxGeometry(0.034, 0.10, 0.050), -0.204, 0.438, 0.078, 0.16, 0, 0.26), 0x2a1a10);
    P(parts, "metal", place(new THREE.BoxGeometry(0.100, 0.020, 0.040), -0.198, 0.386, 0.076, 0.16, 0, 0.26));
    parts.accent.push(place(new THREE.SphereGeometry(0.017, 6, 5), -0.204, 0.478, 0.080));
  } else if (rank === 3) {
    /* 홀로그램 패드 — 오른손 앞에 떠 있는 발광 판 */
    const px = 0.290, py = 0.470, pz = 0.190;
    parts.accent.push(place(new THREE.BoxGeometry(0.150, 0.005, 0.110), px, py, pz, -0.42, 0.24, 0));
    for (let i = 0; i < 3; i++) {
      parts.accent.push(place(new THREE.BoxGeometry(0.112, 0.004, 0.008), px + 0.006, py + 0.014 + i * 0.026, pz - 0.030, -0.42, 0.24, 0));
    }
    /* 등 붓깃 */
    for (const s of [-1, 1]) {
      P(parts, "metal", place(new THREE.CylinderGeometry(0.007, 0.009, 0.30, 5), s * 0.055, 0.560, -0.180, -0.55, 0, s * 0.35));
      parts.accent.push(place(new THREE.ConeGeometry(0.040, 0.130, 6), s * 0.120, 0.700, -0.268, 0.45, 0, s * 0.42, 1, 1, 0.5));
    }
    /* 앞치마 — 허리 아래 짧은 천 */
    P(parts, "clay", place(new THREE.BoxGeometry(0.176, 0.150, 0.022), 0, 0.372, 0.208, 0.05), darker(spec.robe, 0.72));
    P(parts, "metal", place(new THREE.TorusGeometry(0.026, 0.005, 4, 12, Math.PI), 0, 0.302, 0.220, 0.05));
  } else {
    /* 깊은 후드 — 얼굴은 열어 두고 뒤·옆을 감싸는 소매 */
    P(parts, "clay", place(new THREE.SphereGeometry(0.190, q.headSeg, Math.max(8, q.headSeg - 6),
      0, Math.PI * 2, 0, Math.PI * 0.74), 0, 0.806, -0.046, -0.30, 0, 0, 1, 1.06, 1.04), darker(spec.robe, 0.78));
    /* 후드 끝 고깔 */
    P(parts, "clay", place(new THREE.ConeGeometry(0.070, 0.170, 8), 0, 0.930, -0.150, -0.75, 0, 0), darker(spec.robe, 0.68));
    /* 궤도 정령구 3개 */
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      parts.accent.push(place(new THREE.SphereGeometry(0.030, 7, 6),
        Math.sin(a) * 0.255, 0.880 + Math.cos(a) * 0.070, -0.060 + Math.cos(a) * 0.130));
    }
    /* 망토 룬 3개 */
    for (let i = 0; i < 3; i++) {
      parts.accent.push(place(new THREE.TorusGeometry(0.020, 0.0045, 4, 12), -0.05 + i * 0.05, 0.250 + i * 0.085, -0.300, 0.35));
    }
    /* 별 지팡이(짧은 홀) */
    P(parts, "metal", place(new THREE.CylinderGeometry(0.009, 0.011, 0.34, 5), 0.286, 0.395, 0.160, 0.10, 0, 0.14));
    parts.accent.push(place(new THREE.SphereGeometry(0.032, 8, 6), 0.316, 0.596, 0.176));
  }
}

/* ─────────────────────────────────────────── 인물별 소품 */
/** 회장 — 태양 브로치 · 케이프 여밈 (왕관·후광·홀은 계급 장신구가 담당) */
function buildChairman(parts, spec, q) {
  P(parts, "metal", place(new THREE.TorusGeometry(0.046, 0.010, 6, 20), 0, 0.552, 0.208, 0.16));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    P(parts, "metal", place(new THREE.ConeGeometry(0.011, 0.040, 4),
      Math.sin(a) * 0.066, 0.552 + Math.cos(a) * 0.066, 0.204, 0.16, 0, -a));
  }
  parts.accent.push(place(new THREE.SphereGeometry(0.018, 8, 6), 0, 0.552, 0.222));
}

/** 라파엘 — 깃펜 장식 어깨 브로치 (안경·후광·지팡이는 계급 장신구) */
function buildRaphael(parts, spec, q) {
  P(parts, "clay", place(new THREE.ConeGeometry(0.052, 0.200, 7), 0.196, 0.760, -0.130, -0.30, 0, 0.85, 1, 1, 0.5), 0xe8f4e4);
  P(parts, "clay", place(new THREE.ConeGeometry(0.034, 0.150, 6), 0.216, 0.724, -0.138, -0.28, 0, 0.80, 1, 1, 0.45), 0xcfe6cd);
  parts.accent.push(place(new THREE.SphereGeometry(0.020, 8, 6), 0.182, 0.826, -0.118));
}

/** 수댕 — 물방울 머리 장식 · 별빛 망토 */
function buildSudaeng(parts, spec, q) {
  parts.accent.push(place(new THREE.TorusGeometry(0.034, 0.0105, 6, 16), 0, 0.985, 0.008, 0.10));
  P(parts, "clay", place(new THREE.ConeGeometry(0.026, 0.070, 8), 0, 1.020, 0.006), spec.accent);
}

/** 어머님 — 달꽃 머리 장식 · 나침반 목걸이 */
function buildMother(parts, spec, q) {
  const fx = -0.098, fy = 0.900, fz = 0.078;
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    P(parts, "clay", place(new THREE.SphereGeometry(0.036, 7, 6),
      fx + Math.cos(a) * 0.038, fy + Math.sin(a) * 0.030, fz + Math.sin(a) * 0.010,
      0, 0, 0, 1, 1, 0.62), 0xfff0d2);
  }
  parts.accent.push(place(new THREE.SphereGeometry(0.019, 8, 6), fx, fy, fz + 0.018, 0, 0, 0, 1, 1, 0.7));
  P(parts, "metal", place(new THREE.TorusGeometry(0.032, 0.007, 5, 18), 0, 0.548, 0.212, 0.22));
  P(parts, "metal", place(new THREE.ConeGeometry(0.010, 0.046, 4), 0, 0.548, 0.220, 0.22));
  P(parts, "metal", place(new THREE.CylinderGeometry(0.0032, 0.0032, 0.090, 4), 0, 0.598, 0.226, 0.42));
}

/** 형님 — 정찰 야구모자 · 어깨 표장 */
function buildBrother(parts, spec, q) {
  P(parts, "clay", place(new THREE.SphereGeometry(0.172, q.headSeg, Math.max(8, q.headSeg - 6),
    0, Math.PI * 2, 0, Math.PI * 0.52), 0, 0.900, 0, 0, 0, 0, 1, 1.06, 1), 0x1e3358);
  P(parts, "clay", place(new THREE.CylinderGeometry(0.172, 0.172, 0.030, q.seg + 6), 0, 0.902, 0), 0x18294a);
  P(parts, "clay", place(new THREE.CylinderGeometry(0.116, 0.116, 0.024, q.seg + 2, 1, false, Math.PI * 0.02, Math.PI * 0.96),
    0, 0.892, 0.146, -0.10, 0, 0, 1.08, 1, 1.60), 0x18294a);
  parts.accent.push(place(new THREE.SphereGeometry(0.014, 6, 5), 0, 0.934, 0.150));
}

/** Pally — 목재 팔레트 & 붓 */
function buildPally(parts, spec, q) {
  const px = 0.300, py = 0.336, pz = 0.215;
  P(parts, "clay", place(new THREE.CylinderGeometry(0.100, 0.100, 0.024, q.seg + 4), px, py, pz, 1.02, 0, 0.18, 1, 1, 0.92), 0xd2a469);
  const dots = [0xf0718a, 0x6fc3e8, 0xf0d060, 0x9acf96];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    parts.accent.push(place(new THREE.SphereGeometry(0.018, 6, 5),
      px + Math.cos(a) * 0.046, py + 0.013, pz + Math.sin(a) * 0.042, 0, 0, 0, 1, 0.5, 1));
  }
  P(parts, "metal", place(new THREE.CylinderGeometry(0.007, 0.010, 0.20, 5), px - 0.036, py + 0.096, pz - 0.012, 0.12, 0, 0.30));
  P(parts, "clay", place(new THREE.ConeGeometry(0.022, 0.066, 6), px - 0.070, py + 0.190, pz - 0.016, 0.12, 0, 0.30), 0xf6efe2);
}

/** 하크 — 메탈릭 헤드셋 */
function buildHaq(parts, spec, q) {
  P(parts, "metal", place(new THREE.TorusGeometry(0.176, 0.014, 5, q.seg + 8, Math.PI), 0, 0.876, 0));
  for (const s of [-1, 1]) {
    P(parts, "metal", place(new THREE.CapsuleGeometry(0.038, 0.018, 3, 8), s * 0.176, 0.876, 0, 0, 0, Math.PI / 2, 1, 1, 0.85));
    P(parts, "clay", place(new THREE.CylinderGeometry(0.040, 0.040, 0.012, 12), s * 0.188, 0.876, 0, 0, 0, Math.PI / 2), 0xefe6da);
  }
  P(parts, "metal", place(new THREE.CylinderGeometry(0.006, 0.006, 0.150, 5), 0.146, 0.788, 0.140, 0.85, 0, -0.35));
  parts.accent.push(place(new THREE.SphereGeometry(0.018, 7, 6), 0.080, 0.726, 0.232));
}

/** Cue — 빛나는 화살표 커서 */
function buildCue(parts, spec, q) {
  const cx = 0.250, cy = 0.420, cz = 0.280;
  parts.accent.push(place(new THREE.ConeGeometry(0.058, 0.160, 3), cx, cy + 0.078, cz, 0.35, 0, -0.62, 1, 1, 0.30));
  parts.accent.push(place(new THREE.BoxGeometry(0.032, 0.110, 0.020), cx + 0.030, cy - 0.040, cz - 0.018, 0.35, 0, -0.62));
  parts.accent.push(place(new THREE.BoxGeometry(0.030, 0.070, 0.019), cx + 0.060, cy - 0.090, cz - 0.034, 0.35, -0.7, -0.62));
}

/** 부이 — 주황/하양 구명튜브 */
function buildBuoy(parts, spec, q) {
  const ry = 0.300, rr = 0.286;
  parts.accent.push(place(new THREE.TorusGeometry(rr, 0.052, 7, q.seg + 14), 0, ry, 0, Math.PI / 2));
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    P(parts, "clay", place(new THREE.TorusGeometry(rr, 0.054, 7, 8, Math.PI * 0.30), 0, ry, 0, Math.PI / 2, a), 0xf7f4ee);
  }
}

/** 키링 — 머리 위 금빛 열쇠고리 */
function buildKeyring(parts, spec, q) {
  parts.accent.push(place(new THREE.TorusGeometry(0.050, 0.0135, 6, 20), 0, 1.010, 0));
  P(parts, "metal", place(new THREE.CylinderGeometry(0.011, 0.011, 0.042, 7), 0, 0.952, 0));
}

/** 호기 배지 (#1~#5) */
export function badgeTexture(n, tint = "#f1d69a") {
  const c = document.createElement("canvas");
  c.width = c.height = 96;
  const x = c.getContext("2d");
  x.clearRect(0, 0, 96, 96);
  const r = 24;
  x.beginPath();
  x.moveTo(6 + r, 4); x.arcTo(92, 4, 92, 92, r); x.arcTo(92, 92, 4, 92, r);
  x.arcTo(4, 92, 4, 4, r); x.arcTo(4, 4, 92, 4, r); x.closePath();
  x.fillStyle = "rgba(12,15,24,.86)"; x.fill();
  x.lineWidth = 5; x.strokeStyle = tint; x.stroke();
  x.fillStyle = tint; x.font = "700 50px system-ui, -apple-system, sans-serif";
  x.textAlign = "center"; x.textBaseline = "middle";
  x.fillText(String(n), 48, 52);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const BADGE_CACHE = new Map();
export function badgeSprite(n, tint) {
  const k = n + tint;
  if (!BADGE_CACHE.has(k)) BADGE_CACHE.set(k, badgeTexture(n, tint));
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: BADGE_CACHE.get(k), transparent: true, depthWrite: false }));
  s.scale.setScalar(0.17);
  s.position.set(0, 1.20, 0);
  return s;
}

/* ─────────────────────────────────────────── 조립 */
const BUILDERS = {
  chairman: buildChairman, raphael: buildRaphael, sudaeng: buildSudaeng, mother: buildMother,
  brother: buildBrother, pally: buildPally, haq: buildHaq, cue: buildCue, buoy: buildBuoy,
  keyring: buildKeyring,
};

/** 정점 색만 쓰는 클레이 재질 (캐릭터당 1개) */
export function clayBaseMat(tint) {
  const k = mkey("cb", tint);
  if (!matCache.has(k)) {
    const c = new THREE.Color(tint);
    matCache.set(k, new THREE.MeshPhysicalMaterial({
      color: 0xffffff, vertexColors: true,
      roughness: 0.60, metalness: 0,
      clearcoat: 0.15, clearcoatRoughness: 0.46,
      sheen: 0.24, sheenRoughness: 0.72,
      sheenColor: c.clone().lerp(WHITE, 0.40),
      envMapIntensity: 0.9,
      side: THREE.DoubleSide,
    }));
  }
  return matCache.get(k);
}

/**
 * 아트토이 한 명을 만든다.
 * @param {string} type  FIG_SPEC 키
 * @param {object} opts  { h, inst, badgeTint, detail: 'full'|'lite', rank: 0~4 }
 * @returns {THREE.Group}  root — userData.parts 에 애니메이션용 참조
 */
export function buildArtToy(type, opts = {}) {
  const spec = FIG_SPEC[type] || FIG_SPEC.pally;
  const h = opts.h ?? 2.55;
  const lite = opts.detail === "lite";
  const rank = Math.max(0, Math.min(4, opts.rank ?? 2));
  const q = {
    lite,
    seg: lite ? 18 : 26,
    headSeg: lite ? 18 : 28,
    eyeSeg: lite ? 11 : 16,
    limbSeg: lite ? 7 : 11,
  };

  const parts = {
    clay: [], eyes: [], metal: [], accent: [],
    armL: [], armR: [], legL: [], legR: [],
  };
  buildLeg(parts, spec, -1, q);
  buildLeg(parts, spec, 1, q);
  buildTorso(parts, spec, q);
  buildHead(parts, spec, q);
  buildCape(parts, spec, q);
  if (!lite) { buildArm(parts, spec, -1, q); buildArm(parts, spec, 1, q); }
  buildRankGear(parts, spec, q, rank);
  (BUILDERS[type] || buildPally)(parts, spec, q);

  const root = new THREE.Group();
  const inner = new THREE.Group();       // 스쿼시·스트레치용
  root.add(inner);
  root.scale.setScalar(h);

  const clayMatInst = clayBaseMat(spec.color);
  const meshes = {};
  const add = (name, merged, mat, cast = false) => {
    if (!merged) return null;
    const m = new THREE.Mesh(merged, mat);
    m.castShadow = !!cast;
    m.receiveShadow = false;
    m.frustumCulled = true;
    inner.add(m);
    meshes[name] = m;
    return m;
  };

  add("clay", mergeAll(parts.clay, true), clayMatInst, false);
  add("legL", mergeAll(parts.legL, true), clayMatInst, false);
  add("legR", mergeAll(parts.legR, true), clayMatInst, false);
  if (!lite) {
    add("armL", mergeAll(parts.armL, true), clayMatInst, false);
    add("armR", mergeAll(parts.armR, true), clayMatInst, false);
  }
  add("eyes", mergeAll(parts.eyes), eyeMat(), false);
  add("metal", mergeAll(parts.metal), metalMat(spec.metal ?? C.gold), false);
  add("accent", mergeAll(parts.accent), glowMat(spec.accent, 1.3), false);

  /* 다리·팔은 관절(피벗)에 매달아 걷기 모션을 준다 */
  if (meshes.legL) meshes.legL.position.set(-0.086, RIG.hipY, 0);
  if (meshes.legR) meshes.legR.position.set(0.086, RIG.hipY, 0);
  if (meshes.armL) { meshes.armL.position.set(-RIG.shoulderX, RIG.shoulderY, 0.004); meshes.armL.rotation.z = -0.20; }
  if (meshes.armR) { meshes.armR.position.set(RIG.shoulderX, RIG.shoulderY, 0.004); meshes.armR.rotation.z = 0.20; }

  /* 호기 배지 */
  if (opts.inst) {
    const b = badgeSprite(opts.inst, opts.badgeTint || "#f1d69a");
    root.add(b);
    meshes.badge = b;
  }

  root.userData.parts = { inner, meshes, spec, height: h, rank };
  root.userData.type = type;
  return root;
}

/* 발밑 접지 그림자 텍스처 (한 번만 생성) */
let shadowTex = null;
export function blobShadowTexture() {
  if (shadowTex) return shadowTex;
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const x = c.getContext("2d");
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "rgba(0,0,0,.55)");
  g.addColorStop(0.5, "rgba(0,0,0,.24)");
  g.addColorStop(1, "rgba(0,0,0,0)");
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  shadowTex = new THREE.CanvasTexture(c);
  return shadowTex;
}
