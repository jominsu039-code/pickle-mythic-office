/* ============================================================================
   창조자의 성소 3D — 아트토이 피규어 (절차 생성 · 단위 높이 1.0)
   ----------------------------------------------------------------------------
   · 레퍼런스(알밤 그룹 클레이 마스코트)처럼 통통하고 매끈한 클레이 체형
   · LatheGeometry(매끈한 몸통) + CapsuleGeometry(팔다리) + SphereGeometry(눈)
   · MeshPhysicalMaterial (매트 roughness 0.55~0.7 + 은은한 sheen/clearcoat)
   · 계급·인물별 '창조자 세계관' 소품만 정교하게 얹는다
   · 모든 파트는 재질별로 병합해 캐릭터당 드로우콜 4~6으로 유지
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
      roughness: o.rough ?? 0.6,
      metalness: 0,
      clearcoat: o.cc ?? 0.16,
      clearcoatRoughness: 0.46,
      sheen: o.sheen ?? 0.42,
      sheenRoughness: 0.68,
      sheenColor: base.clone().lerp(WHITE, 0.62),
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
      color: 0x08080e, roughness: 0.06, metalness: 0.0,
      clearcoat: 1, clearcoatRoughness: 0.03,
      emissive: 0xffffff, emissiveIntensity: 0.9,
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
  const list = geos.map((g) => (colored ? normalize(g.geo, g.color) : normalize(g)));
  return list.length === 1 ? list[0] : mergeGeometries(list, false);
}

/* ─────────────────────────────────────────── 체형 프로파일 */
const PROFILES = {
  // 레퍼런스 비율: 높이 1 대비 최대 폭 0.65 · 위로 갈수록 오므라드는 달걀형
  pear: [
    [0.000, 0.000], [0.105, 0.004], [0.180, 0.016], [0.238, 0.040], [0.280, 0.076],
    [0.306, 0.125], [0.320, 0.190], [0.326, 0.270], [0.327, 0.350], [0.323, 0.425],
    [0.315, 0.500], [0.303, 0.575], [0.286, 0.650], [0.263, 0.720], [0.234, 0.783],
    [0.198, 0.840], [0.152, 0.890], [0.098, 0.933], [0.045, 0.962], [0.000, 0.976],
  ],
  // 수댕 — 물방울: 위로 갈수록 뾰족
  drop: [
    [0.000, 0.000], [0.100, 0.004], [0.170, 0.018], [0.222, 0.046], [0.258, 0.090],
    [0.282, 0.150], [0.294, 0.225], [0.296, 0.300], [0.288, 0.375], [0.272, 0.450],
    [0.248, 0.522], [0.216, 0.592], [0.178, 0.658], [0.136, 0.720], [0.094, 0.780],
    [0.058, 0.838], [0.030, 0.892], [0.011, 0.938], [0.000, 0.968],
  ],
  // 회장 — 살짝 큰 머리·아담한 체형
  crown: [
    [0.000, 0.000], [0.110, 0.004], [0.188, 0.016], [0.246, 0.040], [0.289, 0.078],
    [0.315, 0.128], [0.330, 0.196], [0.336, 0.278], [0.337, 0.358], [0.333, 0.432],
    [0.325, 0.505], [0.312, 0.578], [0.294, 0.652], [0.270, 0.722], [0.240, 0.785],
    [0.202, 0.842], [0.155, 0.892], [0.100, 0.935], [0.046, 0.964], [0.000, 0.976],
  ],
};

function profilePts(shape, seg = 34) {
  const src = (PROFILES[shape] || PROFILES.pear).map(([x, y]) => new THREE.Vector2(x, y));
  const curve = new THREE.SplineCurve(src);
  let pts = curve.getPoints(seg).map((p) => new THREE.Vector2(Math.max(0, p.x), Math.max(0, p.y)));
  // 스플라인 오버슈트 정리 — 반지름·높이 모두 단조 증가 보정
  let maxY = 0;
  pts = pts.map((p) => {
    const y = Math.min(0.985, Math.max(maxY, p.y));
    maxY = y;
    return new THREE.Vector2(p.x, y);
  });
  pts[0].set(0, 0);
  pts[pts.length - 1].set(0, pts[pts.length - 1].y);
  return pts;
}

/** 높이 t(0~1)에서의 몸통 반지름 */
function radiusAt(pts, t) {
  for (let i = 1; i < pts.length; i++) {
    if (pts[i].y >= t) {
      const a = pts[i - 1], b = pts[i];
      const k = (t - a.y) / Math.max(1e-5, b.y - a.y);
      return a.x + (b.x - a.x) * k;
    }
  }
  return 0;
}

/* ─────────────────────────────────────────── 인물별 설정 */
const C = {
  gold: 0xf0b64a, goldDeep: 0xc98a26, goldLight: 0xffd98a,
  iron: 0x4b5563, silver: 0xd7dde6, bronze: 0xb9793f,
  navy: 0x24407a, dark: 0x22222c,
};

export const FIG_SPEC = {
  chairman: {
    color: 0xee9a2e, shape: "crown", accent: 0xffcf6b, cape: 0xa8631c,
    halo: 0xffd27a, aura: 0xffc46a,
  },
  raphael: {
    color: 0x9dbb95, shape: "pear", accent: 0x34d399, cape: 0x3f6b52,
    aura: 0x8fe8c0,
  },
  sudaeng: {
    color: 0x63a9e6, shape: "drop", accent: 0x9fdcff, cape: 0x243a7a,
    aura: 0x9fd7ff, starCape: true,
  },
  mother: {
    color: 0xf2928f, shape: "pear", accent: 0xffe3a8, cape: 0xa8526a,
    aura: 0xffd0d8,
  },
  brother: {
    color: 0x23928f, shape: "pear", accent: 0xf0c98a, cape: 0x214a63,
    aura: 0x7fe3d6,
  },
  pally: { color: 0x9acf96, shape: "pear", accent: 0xffc9dc, aura: 0xffc9dc },
  haq: { color: 0x8b4fc9, shape: "pear", accent: 0xc9b0ff, aura: 0xc9b0ff, metal: 0xd9dfe8 },
  cue: { color: 0x2a387f, shape: "pear", accent: 0xdfe6ff, aura: 0xb9c2ff },
  buoy: { color: 0x45adeb, shape: "pear", accent: 0xffa24a, aura: 0xbfe8ff },
  keyring: { color: 0xf0cc46, shape: "pear", accent: 0xf0c04a, aura: 0xf7e08a },
};

/* ─────────────────────────────────────────── 파트 빌더 */
/** 몸통 + 팔 + 발 + 눈 */
function buildBody(parts, spec, opts) {
  const pts = profilePts(spec.shape);
  parts.clay.push({ geo: new THREE.LatheGeometry(pts, opts.latheSeg, 0, Math.PI * 2), color: spec.color });

  const eyeY = spec.shape === "drop" ? 0.60 : 0.625;
  const R = radiusAt(pts, eyeY);
  const ex = 0.080, er = 0.059;
  const ez = Math.sqrt(Math.max(0.0025, R * R - ex * ex)) * 0.972;
  for (const s of [-1, 1]) {
    parts.eyes.push(place(
      new THREE.SphereGeometry(er, opts.eyeSeg, Math.round(opts.eyeSeg * 0.75)),
      s * ex, eyeY, ez - 0.020, 0, 0, 0, 1, 1.14, 0.82
    ));
  }

  /* 팔 — 몸 밖으로 살짝 내민 짧은 스텁 */
  const armY = 0.455, armR = radiusAt(pts, armY);
  for (const s of [-1, 1]) {
    parts.clay.push({
      geo: place(new THREE.CapsuleGeometry(0.072, 0.088, 3, opts.armSeg),
        s * (armR * 1.0), armY - 0.02, 0.045, 0.10, 0, s * 1.02),
      color: spec.color,
    });
  }

  /* 발 — 앞으로 살짝 내민 둥근 발 */
  for (const s of [-1, 1]) {
    parts.clay.push({
      geo: place(new THREE.SphereGeometry(0.086, opts.footSeg, Math.round(opts.footSeg * 0.7)),
        s * 0.105, 0.052, 0.155, 0, 0, 0, 1, 0.6, 1.25),
      color: spec.color,
    });
  }
}

const darker = (hex, k = 0.66) => new THREE.Color(hex).multiplyScalar(k).getHex();

/** 망토 — 등 뒤로 흘러내리는 천 (몸통에 붙어 미끝어지고 밑단만 퍼짐) */
function capeGeo(pts, o = {}) {
  const uSeg = o.uSeg ?? 20, vSeg = o.vSeg ?? 9;
  const phiStart = o.phiStart ?? Math.PI * 0.62, phiLen = o.phiLen ?? Math.PI * 0.76;
  const top = o.top ?? 0.855, bottom = o.bottom ?? 0.055;
  const pos = [], idx = [];
  for (let j = 0; j <= vSeg; j++) {
    const t = j / vSeg;
    const e = t * t * (3 - 2 * t);
    const y = top + (bottom - top) * e;
    const bodyR = radiusAt(pts, y) || 0.02;
    for (let i = 0; i <= uSeg; i++) {
      const k = i / uSeg;
      const phi = phiStart + k * phiLen;
      // 몸통 곡면을 따라가되 밑단으로 갈수록 조금씩 퍼진다
      const flare = 1.035 + 0.16 * Math.pow(t, 1.6);
      const fold = Math.sin(k * Math.PI * 6) * 0.010 * Math.pow(t, 1.4);
      const r = bodyR * flare + 0.018 + fold;
      // 밑단 양옆이 살짝 올라가는 곡선
      const hemLift = Math.sin(k * Math.PI) * 0.028 * t;
      pos.push(Math.sin(phi) * r, y + hemLift, Math.cos(phi) * r);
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

/** 망토 + 별빛 */
function buildCape(parts, spec, opts) {
  const pts = profilePts(spec.shape);
  parts.clay.push({ geo: capeGeo(pts, { uSeg: opts.capeSeg, vSeg: opts.capeSeg > 16 ? 9 : 6 }), color: spec.cape ?? darker(spec.color, 0.6) });
  if (spec.starCape) {
    for (let i = 0; i < 12; i++) {
      const k = (i * 0.618) % 1;
      const phi = Math.PI * 0.64 + k * Math.PI * 0.72;
      const y = 0.12 + ((i * 0.37) % 1) * 0.58;
      const r = (radiusAt(pts, y) || 0.02) * 1.05 + 0.030;
      parts.accent.push(place(
        new THREE.SphereGeometry(0.010 + (i % 3) * 0.0032, 5, 4),
        Math.sin(phi) * r, y, Math.cos(phi) * r
      ));
    }
  }
}

/** 회장 — 황금 태양 왕관 · 후광 · 망토 */
function buildChairman(parts, spec, opts) {
  buildCape(parts, spec, opts);
  const bandY = 0.900;
  const bandR = 0.130;
  // 왕관 띠 (머리에 맞춰 살짝 기운 자세)
  parts.metal.push(place(new THREE.CylinderGeometry(bandR, bandR * 1.05, 0.055, opts.ringSeg, 1, true), 0, bandY, 0, 0.05, 0, 0.06));
  parts.metal.push(place(new THREE.TorusGeometry(bandR, 0.012, 6, opts.ringSeg), 0, bandY + 0.028, 0, Math.PI / 2, 0, 0.06));
  parts.metal.push(place(new THREE.TorusGeometry(bandR * 1.03, 0.010, 6, opts.ringSeg), 0, bandY - 0.028, 0, Math.PI / 2, 0, 0.06));
  // 왕관 뾰족 5개 + 진주
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.32;
    const x = Math.sin(a) * bandR * 0.93, z = Math.cos(a) * bandR * 0.93;
    parts.metal.push(place(new THREE.ConeGeometry(0.026, 0.088, 5), x, bandY + 0.074, z, Math.cos(a) * -0.10, 0, Math.sin(a) * 0.10));
    parts.accent.push(place(new THREE.SphereGeometry(0.015, 8, 6), x * 1.03, bandY + 0.122, z * 1.03));
  }
  // 머리 뒤 후광 링 두 겹
  parts.accent.push(place(new THREE.TorusGeometry(0.250, 0.0085, 5, opts.ringSeg), 0, 0.760, -0.175));
  parts.accent.push(place(new THREE.TorusGeometry(0.305, 0.0045, 4, opts.ringSeg), 0, 0.760, -0.190));
  // 가심 브로치 (해 모양)
  parts.metal.push(place(new THREE.TorusGeometry(0.042, 0.011, 6, 20), 0, 0.545, 0.290, 0.16));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    parts.metal.push(place(new THREE.ConeGeometry(0.012, 0.048, 4), Math.sin(a) * 0.062, 0.545 + Math.cos(a) * 0.062, 0.286, 0.16, 0, -a));
  }
  parts.accent.push(place(new THREE.SphereGeometry(0.019, 9, 7), 0, 0.545, 0.298));
}

/** 라파엘 — 둥근 금테 안경 · 빛나는 깃펜 지팡이 */
function buildRaphael(parts, spec, opts) {
  const pts = profilePts(spec.shape);
  const eyeY = 0.625, R = radiusAt(pts, eyeY);
  const ez = Math.sqrt(Math.max(0.0025, R * R - 0.080 * 0.080)) * 0.99;
  const gr = 0.070;
  for (const s of [-1, 1]) {
    parts.metal.push(place(new THREE.TorusGeometry(gr, 0.0115, 7, opts.ringSeg), s * 0.081, eyeY, ez + 0.022, 0, 0, 0, 1, 0.95, 1));
  }
  parts.metal.push(place(new THREE.CylinderGeometry(0.007, 0.007, 0.040, 6), 0, eyeY + 0.010, ez + 0.024, 0, 0, Math.PI / 2));
  for (const s of [-1, 1]) {
    parts.metal.push(place(new THREE.CylinderGeometry(0.006, 0.006, 0.15, 5), s * 0.148, eyeY + 0.008, ez - 0.062, 0, s * 0.42, Math.PI / 2));
  }
  // 깃펜 지팡이 (오른손 앞)
  const sx = 0.330, sy = 0.470, sz = 0.215;
  parts.metal.push(place(new THREE.CylinderGeometry(0.011, 0.014, 0.46, 6), sx, sy, sz, 0.10, 0, 0.20));
  parts.clay2.push({ geo: place(new THREE.ConeGeometry(0.052, 0.22, 7), sx + 0.056, sy + 0.315, sz + 0.010, 0.10, 0, 0.26, 1, 1, 0.5), color: 0xf2f7ec });
  parts.clay2.push({ geo: place(new THREE.ConeGeometry(0.030, 0.16, 6), sx + 0.024, sy + 0.290, sz + 0.004, 0.10, 0, 0.20, 1, 1, 0.45), color: 0xdcebdd });
  parts.accent.push(place(new THREE.SphereGeometry(0.027, 10, 8), sx + 0.078, sy + 0.430, sz + 0.012));
  // 금테 연결 리본
  parts.accent.push(place(new THREE.SphereGeometry(0.014, 8, 6), sx + 0.010, sy + 0.230, sz + 0.008));
}

/** 수댕 — 머리 위 물방울 고리 · 별빛 망토 */
function buildSudaeng(parts, spec, opts) {
  parts.clay.push({ geo: place(new THREE.TorusGeometry(0.038, 0.012, 7, 18), 0, 0.995, 0), color: spec.color });
  buildCape(parts, spec, opts);
}

/** 어머님 — 달꽃 장식 · 황금 나침반 */
function buildMother(parts, spec, opts) {
  // 달꽃 (머리 왼쪽)
  const fx = -0.088, fy = 0.885, fz = 0.088;
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    parts.accent.push(place(
      new THREE.SphereGeometry(0.036, 8, 6),
      fx + Math.cos(a) * 0.040, fy + Math.sin(a) * 0.032, fz + Math.sin(a) * 0.010,
      0, 0, 0, 1, 1, 0.6
    ));
  }
  parts.accent.push(place(new THREE.SphereGeometry(0.021, 8, 6), fx, fy, fz + 0.016, 0, 0, 0, 1, 1, 0.7));
  // 나침반 목걸이 (가심에 바짝)
  parts.metal.push(place(new THREE.TorusGeometry(0.036, 0.008, 6, 20), 0, 0.555, 0.300, 0.20));
  parts.metal.push(place(new THREE.ConeGeometry(0.011, 0.052, 4), 0, 0.555, 0.306, 0.20));
  parts.metal.push(place(new THREE.CylinderGeometry(0.0035, 0.0035, 0.10, 4), 0, 0.615, 0.315, 0.42));
  buildCape(parts, spec, opts);
}

/** 형님 — 정찰 모자 · 청동 견갑 */
function buildBrother(parts, spec, opts) {
  // 야구 모자
  parts.clay2.push({ geo: place(new THREE.SphereGeometry(0.196, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), 0, 0.862, 0, 0, 0, 0, 1, 1.02, 1), color: 0x22375f });
  parts.clay2.push({ geo: place(new THREE.CylinderGeometry(0.196, 0.196, 0.030, 20), 0, 0.866, 0), color: 0x1c2d50 });
  parts.clay2.push({ geo: place(new THREE.CylinderGeometry(0.128, 0.128, 0.026, 18, 1, false, Math.PI * 0.02, Math.PI * 0.96), 0, 0.856, 0.160, -0.08, 0, 0, 1.05, 1, 1.55), color: 0x1c2d50 });
  // 청동 견갑 (왼어깨)
  parts.metal.push(place(new THREE.SphereGeometry(0.092, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), -0.238, 0.545, 0.02, 0, 0, 0.35, 1, 0.85, 1.05));
  parts.metal.push(place(new THREE.TorusGeometry(0.075, 0.010, 5, 14), -0.245, 0.560, 0.02, 0.25, 0.2, 0.4));
  buildCape(parts, spec, opts);
}

/** Pally — 목재 팔레트 & 작은 붓 */
function buildPally(parts, spec, opts) {
  const px = 0.335, py = 0.415, pz = 0.255;
  parts.clay2.push({ geo: place(new THREE.CylinderGeometry(0.098, 0.098, 0.026, 18), px, py, pz, 1.0, 0, 0.18, 1, 1, 0.92), color: 0xd2a469 });
  const dots = [0xf0718a, 0x6fc3e8, 0xf0d060, 0x9acf96];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    parts.accent.push(place(new THREE.SphereGeometry(0.019, 7, 5),
      px + Math.cos(a) * 0.046, py + 0.014, pz + Math.sin(a) * 0.042, 0, 0, 0, 1, 0.5, 1));
  }
  parts.accent.push(place(new THREE.SphereGeometry(0.014, 6, 5), px + 0.031, py + 0.014, pz + 0.006));
  parts.accent.push(place(new THREE.SphereGeometry(0.014, 6, 5), px - 0.027, py + 0.014, pz - 0.004));
  parts.accent.push(place(new THREE.SphereGeometry(0.014, 6, 5), px + 0.007, py + 0.014, pz + 0.042));
  // 붓
  parts.metal.push(place(new THREE.CylinderGeometry(0.008, 0.011, 0.21, 6), px - 0.030, py + 0.105, pz - 0.010, 0.12, 0, 0.34));
  parts.clay2.push({ geo: place(new THREE.ConeGeometry(0.024, 0.070, 7), px - 0.066, py + 0.205, pz - 0.014, 0.12, 0, 0.34), color: 0xf6efe2 });
}

/** 하크 — 메탈릭 헤드셋 */
function buildHaq(parts, spec, opts) {
  // 머리 위 밴드 (호)
  parts.metal.push(place(new THREE.TorusGeometry(0.185, 0.016, 6, 26, Math.PI), 0, 0.845, 0, 0, 0, 0));
  for (const s of [-1, 1]) {
    parts.metal.push(place(new THREE.CapsuleGeometry(0.040, 0.020, 3, 10), s * 0.185, 0.845, 0, 0, 0, Math.PI / 2, 1, 1, 0.85));
    parts.clay2.push({ geo: place(new THREE.CylinderGeometry(0.042, 0.042, 0.012, 14), s * 0.196, 0.845, 0, 0, 0, Math.PI / 2), color: 0xefe6da });
  }
  // 마이크 암
  parts.metal.push(place(new THREE.CylinderGeometry(0.0065, 0.0065, 0.16, 5), 0.150, 0.755, 0.150, 0.85, 0, -0.35));
  parts.accent.push(place(new THREE.SphereGeometry(0.019, 8, 6), 0.082, 0.690, 0.255));
}

/** Cue — 빛나는 화살표 커서 */
function buildCue(parts, spec, opts) {
  const cx = 0.245, cy = 0.475, cz = 0.300;
  parts.accent.push(place(new THREE.ConeGeometry(0.060, 0.165, 3), cx, cy + 0.070, cz, 0.35, 0, -0.62, 1, 1, 0.30));
  parts.accent.push(place(new THREE.BoxGeometry(0.034, 0.115, 0.022), cx + 0.030, cy - 0.048, cz - 0.020, 0.35, 0, -0.62));
  parts.accent.push(place(new THREE.BoxGeometry(0.032, 0.075, 0.021), cx + 0.062, cy - 0.100, cz - 0.038, 0.35, -0.7, -0.62));
}

/** 부이 — 주황/하양 구명튜브 */
function buildBuoy(parts, spec, opts) {
  const ry = 0.300, rr = 0.300;
  parts.accent.push(place(new THREE.TorusGeometry(rr, 0.058, 8, 34), 0, ry, 0, Math.PI / 2));
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    parts.clay2.push({ geo: place(new THREE.TorusGeometry(rr, 0.060, 8, 8, Math.PI * 0.30), 0, ry, 0, Math.PI / 2, a), color: 0xf7f4ee });
  }
}

/** 키링 — 머리 위 금빛 열쇠고리 */
function buildKeyring(parts, spec, opts) {
  parts.accent.push(place(new THREE.TorusGeometry(0.052, 0.0145, 7, 22), 0, 1.012, 0));
  parts.accent.push(place(new THREE.CylinderGeometry(0.012, 0.012, 0.045, 8), 0, 0.945, 0));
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
      roughness: 0.6, metalness: 0,
      clearcoat: 0.16, clearcoatRoughness: 0.46,
      sheen: 0.4, sheenRoughness: 0.68,
      sheenColor: c.clone().lerp(WHITE, 0.6),
      envMapIntensity: 0.9,
      side: THREE.DoubleSide,
    }));
  }
  return matCache.get(k);
}

/**
 * 아트토이 한 명을 만든다.
 * @param {string} type  FIG_SPEC 키
 * @param {object} opts  { h, inst, detail: 'full'|'lite' }
 * @returns {THREE.Group}  root — userData.parts 에 애니메이션용 참조
 */
export function buildArtToy(type, opts = {}) {
  const spec = FIG_SPEC[type] || FIG_SPEC.pally;
  const h = opts.h ?? 2.55;
  const lite = opts.detail === "lite";
  const q = {
    latheSeg: lite ? 24 : 34,
    eyeSeg: lite ? 12 : 16,
    armSeg: lite ? 6 : 9,
    footSeg: lite ? 6 : 10,
    capeSeg: lite ? 14 : 22,
    ringSeg: lite ? 12 : 24,
  };

  const parts = { clay: [], clay2: [], eyes: [], metal: [], accent: [] };
  buildBody(parts, spec, q);
  (BUILDERS[type] || buildPally)(parts, spec, q);
  for (const c of parts.clay2) {
    const entry = c && c.geo ? c : { geo: c };
    parts.clay.push({ geo: entry.geo, color: entry.color ?? darker(spec.color, 0.55) });
  }

  const root = new THREE.Group();
  const inner = new THREE.Group();       // 스쿼시·스트레치용
  root.add(inner);
  root.scale.setScalar(h);

  const meshes = {};
  const put = (name, merged, mat, cast) => {
    if (!merged) return;
    const m = new THREE.Mesh(merged, mat);
    m.castShadow = !!cast;
    m.receiveShadow = false;
    m.frustumCulled = false;
    inner.add(m);
    meshes[name] = m;
  };
  put("clay", mergeAll(parts.clay, true), clayBaseMat(spec.color), false);
  put("eyes", mergeAll(parts.eyes), eyeMat(), false);
  put("metal", mergeAll(parts.metal), metalMat(spec.metal ?? C.gold), false);
  put("accent", mergeAll(parts.accent), glowMat(spec.accent, 1.3), false);

  /* 호기 배지 */
  if (opts.inst) {
    const b = badgeSprite(opts.inst, opts.badgeTint || "#f1d69a");
    root.add(b);
    meshes.badge = b;
  }

  root.userData.parts = { inner, meshes, spec, height: h };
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
