/* ============================================================================
   창조자의 성소 3D — 시설물 (정밀 모델링)
   ----------------------------------------------------------------------------
   제단 · 분수대 · 카페 · 누각 · 아틀리에 · 천문대 · 모닥불 · 수정 정원 …
   각 시설은 재질별 버킷에 지오메트리를 모아 병합한다 (드로우콜 절약).
   ============================================================================ */
import * as THREE from "three";
import { put, merge, bakeGroup, rng } from "./env.js";

/* ─────────────────────────────────────────── 공통 조각 */
/** 수정 결정 — 육각 기둥 + 뾰족한 끝 (병합용 지오메트리) */
function crystalShape(w, h) {
  const shaft = new THREE.CylinderGeometry(w * 0.86, w, h * 0.72, 6, 1);
  const tip = new THREE.ConeGeometry(w * 0.86, h * 0.32, 6, 1);
  tip.translate(0, h * 0.52, 0);
  return merge([shaft, tip]);
}
function ring(r, tube, seg = 40) { return new THREE.TorusGeometry(r, tube, 6, seg); }
function lathe(pts, seg = 32) { return new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg); }

/** 다단 계단 (원형) */
function steps(buckets, mat, r0, r1, n, h, y0 = 0) {
  for (let i = 0; i < n; i++) {
    const t = i / n;
    const r = r0 + (r1 - r0) * t;
    buckets[mat].push(put(new THREE.CylinderGeometry(r, r + 0.06, h, 44, 1), 0, y0 + h * (i + 0.5), 0));
  }
}

/** 등롱 (기둥 위 등불) */
function lantern(buckets, mats, x, y, z, s = 1, hex = 0xffd79a) {
  buckets["brass"].push(put(new THREE.CylinderGeometry(0.10 * s, 0.13 * s, 0.06 * s, 8), x, y, z));
  buckets["brass"].push(put(new THREE.CylinderGeometry(0.075 * s, 0.075 * s, 0.20 * s, 8, 1, true), x, y + 0.13 * s, z));
  buckets[G(hex, 1.9)].push(put(new THREE.SphereGeometry(0.085 * s, 10, 8), x, y + 0.14 * s, z));
  buckets["brass"].push(put(new THREE.ConeGeometry(0.10 * s, 0.10 * s, 8), x, y + 0.27 * s, z));
}

/** 재질 버킷 — 없는 키는 자동 생성 */
function bk(init = {}) {
  return new Proxy(init, {
    get(t, k) {
      if (typeof k === "string" && !(k in t)) t[k] = [];
      return t[k];
    },
    set(t, k, v) { t[k] = v; return true; },
  });
}

/** 발광 버킷 키 */
export const G = (hex, i = 1.6) => `glow:${hex}:${i}`;

/* 발광 재질 캐시 */
export const glowMats = new Map();
export function glowMat(hex, i = 1.6) {
  const k = `${hex}|${i}`;
  if (!glowMats.has(k)) {
    glowMats.set(k, new THREE.MeshStandardMaterial({
      color: hex, emissive: hex, emissiveIntensity: i, roughness: 0.45, metalness: 0.1,
    }));
  }
  return glowMats.get(k);
}

/* ═══════════════════════════════════════════ 부드러운 빛무늬 텍스처 */
let __glowTex = null;
function radialGlowTexture(size = 256) {
  if (__glowTex) return __glowTex;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const x = c.getContext("2d");
  const g = x.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, "rgba(255,206,132,0.95)");
  g.addColorStop(0.32, "rgba(255,178,96,0.45)");
  g.addColorStop(0.68, "rgba(226,142,60,0.16)");
  g.addColorStop(1, "rgba(160,90,30,0)");
  x.fillStyle = g;
  x.fillRect(0, 0, size, size);
  __glowTex = new THREE.CanvasTexture(c);
  __glowTex.colorSpace = THREE.SRGBColorSpace;
  return __glowTex;
}

/* ═══════════════════════════════════════════ 성좌 회의 제단 */
function altar(base, mats) {
  const B = bk();
  /* 5단 황금 테두리 지구라트 (steps() 는 버킷 키 문자열을 받는다) */
  steps(B, "brass", 6.9, 4.3, 5, 0.22);
  // 상단 금장 판
  B["gold"].push(put(new THREE.CylinderGeometry(4.28, 4.34, 0.10, 56), 0, 1.13, 0));
  B["gold"].push(put(new THREE.CylinderGeometry(4.16, 4.16, 0.05, 56), 0, 1.20, 0));
  B["bronze"].push(put(new THREE.CylinderGeometry(4.02, 4.02, 0.14, 56), 0, 1.28, 0));
  // 계단 가장자리 금테 + 난간 기둥
  const tierR = [6.90, 6.38, 5.86, 5.34, 4.82];
  for (let i = 0; i < tierR.length; i++) {
    const r = tierR[i];
    const topY = 0.22 * (i + 1);
    B["gold"].push(put(ring(r, 0.030, 72), 0, topY + 0.004, 0, Math.PI / 2));
    if (i > 0 && i < 4) {
      const n = 16;
      for (let k = 0; k < n; k++) {
        const a = (k / n) * Math.PI * 2 + i * 0.17;
        B["gold"].push(put(new THREE.CylinderGeometry(0.030, 0.042, 0.26, 4), Math.cos(a) * r, topY + 0.13, Math.sin(a) * r));
        B["gold"].push(put(new THREE.SphereGeometry(0.048, 5, 4), Math.cos(a) * r, topY + 0.28, Math.sin(a) * r));
      }
    }
  }
  // 중앙 룬 원반
  B["gold"].push(put(new THREE.CylinderGeometry(2.05, 2.05, 0.03, 44), 0, 1.33, 0));
  B["brass"].push(put(ring(2.20, 0.05, 48), 0, 1.34, 0, Math.PI / 2));
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    B["gold"].push(put(new THREE.BoxGeometry(0.09, 0.02, 0.30), Math.cos(a) * 2.38, 1.34, Math.sin(a) * 2.38, 0, -a, 0));
  }
  B["gold"].push(put(ring(2.62, 0.045, 52), 0, 1.34, 0, Math.PI / 2));
  B["gold"].push(put(ring(2.35, 0.035, 52), 0, 1.34, 0, Math.PI / 2));
  /* 중앙 첨탑 + 발광 코어 */
  B["gold"].push(put(lathe([[0.00, 0], [0.40, 0.02], [0.32, 0.12], [0.14, 0.30], [0.12, 1.95], [0.22, 2.05], [0.13, 2.16], [0.00, 2.20]], 24), 0, 1.32, 0));
  B["brass"].push(put(new THREE.SphereGeometry(0.34, 20, 16), 0, 3.72, 0));
  B[G(0xffeaba, 1.9)].push(put(new THREE.SphereGeometry(0.21, 16, 12), 0, 3.72, 0));
  /* 첨탑 위 황금 등롱 지붕 (팔각) */
  B["gold"].push(put(new THREE.CylinderGeometry(1.12, 1.12, 0.09, 8), 0, 4.36, 0));
  B["gold"].push(put(new THREE.ConeGeometry(1.06, 0.58, 8), 0, 4.66, 0));
  B["gold"].push(put(new THREE.TorusGeometry(1.10, 0.035, 4, 16), 0, 4.40, 0, Math.PI / 2));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    B[G(0xffd89a, 2.4)].push(put(new THREE.SphereGeometry(0.075, 6, 5), Math.cos(a) * 1.02, 4.26, Math.sin(a) * 1.02));
  }
  B[G(0xffe6b0, 2.6)].push(put(new THREE.SphereGeometry(0.17, 10, 8), 0, 5.06, 0));
  B["gold"].push(put(new THREE.ConeGeometry(0.09, 0.42, 6), 0, 5.30, 0));
  /* 회전 아미랄리 링 3겹 — 병합해 한 번에 돌린다 */
  const armGeo = [];
  const ringSpec = [
    [1.55, 0.055, 0.30, 0.0, 0.0],
    [1.86, 0.050, -0.42, 0.0, 0.9],
    [2.16, 0.048, 1.02, 0.9, 0.0],
  ];
  for (const [r, tube, rx, ry, rz] of ringSpec) {
    armGeo.push(put(ring(r, tube, 56), 0, 3.72, 0, rx, ry, rz));
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      armGeo.push(put(new THREE.SphereGeometry(0.050, 7, 6), Math.cos(a) * r, 3.72 + Math.sin(a) * r, 0, 0, 0, 0, rx, ry, rz));
    }
  }
  const arm = new THREE.Mesh(merge(armGeo), mats.goldBright);
  arm.userData.spin = 0.22;
  arm.castShadow = false;
  base.add(arm);
  /* 황금 기둥 8개 + 등롱 (제단을 감싸는 난간 기둥) */
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2;
    const px = Math.cos(a) * 6.55, pz = Math.sin(a) * 6.55;
    B["gold"].push(put(new THREE.CylinderGeometry(0.15, 0.19, 2.45, 10), px, 1.23, pz));
    B["gold"].push(put(new THREE.CylinderGeometry(0.24, 0.21, 0.14, 10), px, 2.46, pz));
    B["gold"].push(put(new THREE.CylinderGeometry(0.22, 0.19, 0.14, 10), px, 0.10, pz));
    lantern(B, mats, px, 2.62, pz, 1.05);
  }
  // 기둥 사이에 매다는 빛가닥 (아치 대신 금빛 등줄)
  for (let i = 0; i < 8; i++) {
    const a0 = (i / 8) * Math.PI * 2 + 0.2;
    const a1 = ((i + 1) / 8) * Math.PI * 2 + 0.2;
    for (let k = 0; k <= 5; k++) {
      const t = k / 5;
      const a = a0 + (a1 - a0) * t;
      const sag = Math.sin(t * Math.PI) * 0.34;
      B[G(0xffd79a, 2.2)].push(put(new THREE.SphereGeometry(0.055, 5, 4),
        Math.cos(a) * 6.55 * 0.985, 2.40 - sag, Math.sin(a) * 6.55 * 0.985));
    }
  }
  // 회의용 반원 벤치 (안쪽)
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.75;
    const bx = Math.cos(a) * 3.85, bz = Math.sin(a) * 3.85;
    B["marble"].push(put(new THREE.BoxGeometry(1.35, 0.14, 0.50), bx, 1.46, bz, 0, -a, 0));
    B["gold"].push(put(new THREE.BoxGeometry(1.40, 0.05, 0.55), bx, 1.54, bz, 0, -a, 0));
    for (const s2 of [-1, 1]) {
      B["marble"].push(put(new THREE.BoxGeometry(0.16, 0.26, 0.44), bx + Math.cos(a + 1.57) * 0.5 * s2, 1.32, bz + Math.sin(a + 1.57) * 0.5 * s2, 0, -a, 0));
    }
  }
  // 바닥 룬 링
  const runeGeo = [];
  for (let i = 0; i < 3; i++) {
    runeGeo.push(put(new THREE.RingGeometry(7.6 + i * 1.5, 7.82 + i * 1.5, 96), 0, 0.045 + i * 0.002, 0, -Math.PI / 2));
  }
  base.userData.rune = new THREE.Mesh(merge(runeGeo), new THREE.MeshBasicMaterial({
    color: 0xffc97a, transparent: true, opacity: 0.13, side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  base.add(base.userData.rune);
  const l = new THREE.PointLight(0xffd27a, 90, 48, 2);
  l.position.y = 4.4; base.add(l);
  /* 광장에 번지는 따뜻한 빛웅덩이 */
  const pool = new THREE.Mesh(new THREE.CircleGeometry(12, 48), new THREE.MeshBasicMaterial({
    map: radialGlowTexture(), transparent: true, opacity: 0.30, depthWrite: false,
    blending: THREE.AdditiveBlending, side: THREE.DoubleSide, color: 0xffc27a,
  }));
  pool.rotation.x = -Math.PI / 2;
  pool.position.y = 0.05;
  base.add(pool);
  bakeGroup(base, B, mats, true);
  return 7.2;
}

/* ═══════════════════════════════════════════ 별빛 분수대 */
function fountain(base, mats) {
  const B = bk();
  // 1단 수반 — 황금 테두리
  B["marble"].push(put(lathe([[2.9, 0], [2.95, 0.10], [3.0, 0.55], [2.92, 0.66], [2.70, 0.60], [2.66, 0.12], [2.66, 0]], 44), 0, 0, 0));
  B["gold"].push(put(ring(2.97, 0.065, 56), 0, 0.64, 0, Math.PI / 2));
  B["gold"].push(put(ring(3.02, 0.030, 56), 0, 0.20, 0, Math.PI / 2));
  // 수반 주위 황금 난간 기둥
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    B["gold"].push(put(new THREE.CylinderGeometry(0.035, 0.05, 0.30, 6), Math.cos(a) * 2.95, 0.80, Math.sin(a) * 2.95));
    B["gold"].push(put(new THREE.SphereGeometry(0.055, 7, 5), Math.cos(a) * 2.95, 0.97, Math.sin(a) * 2.95));
  }
  // 기둥 + 2단 수반
  B["marble"].push(put(lathe([[0.34, 0.05], [0.40, 0.30], [0.30, 0.55], [0.26, 1.10], [0.36, 1.28], [0.24, 1.40], [0.24, 1.55]], 24), 0, 0, 0));
  B["marble"].push(put(lathe([[1.35, 1.52], [1.42, 1.60], [1.46, 1.86], [1.36, 1.92], [1.16, 1.88], [1.14, 1.58], [1.14, 1.52]], 32), 0, 0, 0));
  B["gold"].push(put(ring(1.44, 0.038, 40), 0, 1.90, 0, Math.PI / 2));
  // 2단 수반의 청록 물
  const upper = new THREE.Mesh(new THREE.CircleGeometry(1.18, 28), mats.water.clone());
  upper.rotation.x = -Math.PI / 2;
  upper.position.y = 1.86;
  upper.material.envMapIntensity = 0.2;
  upper.material.color = new THREE.Color(0x083f3a);
  upper.material.clearcoat = 0.3;
  upper.userData.dynamic = true;
  base.add(upper);
  // 꼭대기 황금 별 (레퍼런스의 별 조형물)
  const starY = 2.62;
  B["brass"].push(put(new THREE.CylinderGeometry(0.05, 0.07, 0.62, 8), 0, 2.28, 0));
  B["gold"].push(put(new THREE.SphereGeometry(0.16, 12, 10), 0, 2.58, 0));
  const starGeo = [];
  starGeo.push(new THREE.OctahedronGeometry(0.46, 0));
  for (let i = 0; i < 2; i++) {
    const g = new THREE.OctahedronGeometry(0.30, 0);
    starGeo.push(put(g, 0, 0, 0, 0, 0, i ? Math.PI / 4 : -Math.PI / 4, 1, 1, 0.25));
  }
  B["goldBright"].push(put(merge(starGeo), 0, starY + 0.30, 0));
  B[G(0xffe6ae, 2.0)].push(put(new THREE.SphereGeometry(0.13, 12, 10), 0, starY + 0.30, 0));
  // 수면 — 청록 발광
  const water = new THREE.Mesh(new THREE.CircleGeometry(2.70, 52), mats.water.clone());
  water.rotation.x = -Math.PI / 2;
  water.position.y = 0.50;
  water.material.normalMap = mats.stone.normalMap;
  water.material.normalScale = new THREE.Vector2(0.35, 0.35);
  water.material.emissive = new THREE.Color(0x0a5a50);
  water.material.emissiveIntensity = 0.75;
  water.material.envMapIntensity = 0.18;
  water.material.roughness = 0.30;
  water.material.clearcoat = 0.35;
  water.material.color = new THREE.Color(0x083f3a);
  water.userData.dynamic = true;
  base.add(water);
  base.userData.water = water;
  // 물 아래 잔잔한 발광
  const glowDisc = new THREE.Mesh(new THREE.CircleGeometry(2.5, 40), new THREE.MeshBasicMaterial({
    color: 0x53e6d0, transparent: true, opacity: 0.20, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  glowDisc.rotation.x = -Math.PI / 2;
  glowDisc.position.y = 0.53;
  base.add(glowDisc);
  // 물줄기 아크
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.7;
    const pts = [];
    for (let k = 0; k <= 8; k++) {
      const t = k / 8;
      const rad = 1.18 + t * 1.52;
      pts.push(new THREE.Vector3(
        Math.cos(a) * rad,
        1.86 + Math.sin(t * Math.PI) * 0.55 - t * 1.36,
        Math.sin(a) * rad
      ));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    B[G(0x8ff7e2, 1.1)].push(new THREE.TubeGeometry(curve, 8, 0.020, 4, false));
  }
  // 연꽃 · 별빛
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + 0.4, rr = 1.5 + (i % 3) * 0.35;
    B["leafA"].push(put(new THREE.CylinderGeometry(0.28, 0.28, 0.03, 12), Math.cos(a) * rr, 0.53, Math.sin(a) * rr, 0, 0, 0, 1, 1, 1));
    if (i % 2 === 0) B[G(0xffd6e4, 1.2)].push(put(new THREE.SphereGeometry(0.12, 8, 6), Math.cos(a) * rr, 0.60, Math.sin(a) * rr, 0, 0, 0, 1, 0.6, 1));
  }
  const floats = [];
  for (let i = 0; i < 8; i++) {
    const a = Math.random() * 6.28, rr = Math.random() * 2.2;
    floats.push([Math.cos(a) * rr, 0.9 + Math.random() * 1.8, Math.sin(a) * rr]);
  }
  base.userData.floatSpots = floats;
  bakeGroup(base, B, mats, true);
  return 3.5;
}

/* ═══════════════════════════════════════════ 별빛 테라스 카페 */
function cafe(base, mats) {
  const B = bk();
  // 목재 데크 (팔각)
  B["wood"].push(put(new THREE.CylinderGeometry(3.9, 3.95, 0.22, 8), 0, 0.11, 0, 0, Math.PI / 8, 0));
  B["brass"].push(put(ring(3.92, 0.05, 8), 0, 0.215, 0, Math.PI / 2, Math.PI / 8));
  // 난간
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    B["wood"].push(put(new THREE.CylinderGeometry(0.06, 0.07, 0.85, 6), Math.cos(a) * 3.7, 0.6, Math.sin(a) * 3.7));
  }
  // 파라솔 2개
  for (let i = 0; i < 2; i++) {
    const a = i ? 2.4 : -0.8, px = Math.cos(a) * 1.5, pz = Math.sin(a) * 1.5;
    B["wood"].push(put(new THREE.CylinderGeometry(0.055, 0.065, 2.5, 8), px, 1.3, pz));
    B["cloth"].push(put(new THREE.ConeGeometry(1.55, 0.62, 12, 1, true), px, 2.5, pz));
    B["brass"].push(put(ring(0.09, 0.02, 12), px, 2.82, pz, Math.PI / 2));
    for (let k = 0; k < 8; k++) {
      const aa = (k / 8) * Math.PI * 2;
      B["brass"].push(put(new THREE.CylinderGeometry(0.014, 0.014, 1.5, 4), px + Math.cos(aa) * 0.75, 2.28, pz + Math.sin(aa) * 0.75, 0, 0, Math.cos(aa) * 1.1));
    }
  }
  // 둥근 테이블 + 의자
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.6, px = Math.cos(a) * 2.1, pz = Math.sin(a) * 2.1;
    B["wood"].push(put(new THREE.CylinderGeometry(0.62, 0.62, 0.08, 20), px, 0.74, pz));
    B["brass"].push(put(new THREE.CylinderGeometry(0.055, 0.075, 0.66, 8), px, 0.42, pz));
    B["brass"].push(put(new THREE.CylinderGeometry(0.30, 0.32, 0.04, 12), px, 0.10, pz));
    // 머그잔 + 커피포트
    B["cloth"].push(put(new THREE.CylinderGeometry(0.085, 0.07, 0.14, 10), px + 0.22, 0.86, pz + 0.10));
    B["brass"].push(put(ring(0.05, 0.012, 8), px + 0.22, 0.87, pz + 0.18, 0, Math.PI / 2, 0));
    if (i === 0) {
      B["brass"].push(put(new THREE.SphereGeometry(0.17, 12, 10), px - 0.16, 0.90, pz - 0.08, 0, 0, 0, 1, 0.85, 1));
      B["brass"].push(put(new THREE.ConeGeometry(0.05, 0.24, 7), px - 0.30, 0.94, pz - 0.14, 0, 0, 1.2));
      B["brass"].push(put(ring(0.07, 0.016, 8), px + 0.02, 0.90, pz - 0.02, 0, 1.2, 0));
    }
    for (let k = 0; k < 2; k++) {
      const aa = a + (k ? 0.9 : -0.9);
      const cx = px + Math.cos(aa) * 0.95, cz = pz + Math.sin(aa) * 0.95;
      B["wood"].push(put(new THREE.CylinderGeometry(0.20, 0.22, 0.08, 12), cx, 0.50, cz));
      B["wood"].push(put(new THREE.CylinderGeometry(0.03, 0.03, 0.42, 6), cx, 0.28, cz));
      B["wood"].push(put(new THREE.BoxGeometry(0.34, 0.36, 0.05), cx + Math.cos(aa) * 0.22, 0.66, cz + Math.sin(aa) * 0.22, 0, -aa, 0.12));
    }
  }
  // 카운터 바
  B["marble"].push(put(new THREE.BoxGeometry(2.4, 0.16, 0.7), -2.6, 0.92, 2.0));
  B["wood"].push(put(new THREE.BoxGeometry(2.3, 0.78, 0.6), -2.6, 0.5, 2.0));
  // 매달린 전구 줄 (페어리 라이트)
  const bulb = glowMat(0xffd9a0, 2.2);
  const lights = [];
  for (let i = 0; i < 14; i++) {
    const t = i / 13;
    const x = -3.4 + t * 6.4;
    const y = 2.05 - Math.sin(t * Math.PI) * 0.62;
    const z = -1.4 + Math.sin(t * Math.PI * 2) * 0.3;
    B[G(0xffd9a0, 2.2)].push(put(new THREE.SphereGeometry(0.075, 8, 6), x, y, z));
    lights.push([x, y, z]);
  }
  base.userData.lights = lights;
  const l = new THREE.PointLight(0xffb977, 14, 16, 2);
  l.position.set(-1, 2.2, 1); base.add(l);
  bakeGroup(base, B, mats, true);
  return 3.2;
}

/* ═══════════════════════════════════════════ 푸른 유리 돔 누각 */
function pavilion(base, mats) {
  const B = bk();
  // 기단 + 계단
  B["marble"].push(put(new THREE.CylinderGeometry(3.5, 3.62, 0.42, 8), 0, 0.21, 0, 0, Math.PI / 8, 0));
  B["marble"].push(put(new THREE.CylinderGeometry(3.15, 3.22, 0.16, 8), 0, 0.50, 0, 0, Math.PI / 8, 0));
  B["gold"].push(put(new THREE.TorusGeometry(3.24, 0.035, 5, 8), 0, 0.58, 0, Math.PI / 2, 0, Math.PI / 8));
  for (let i = 0; i < 3; i++) {
    B["marble"].push(put(new THREE.BoxGeometry(1.5 - i * 0.24, 0.14, 0.42), 0, 0.07 + i * 0.14, 3.55 - i * 0.42));
  }
  // 황금 기둥 8개 + 머리장식
  const colR = 2.62;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const px = Math.cos(a) * colR, pz = Math.sin(a) * colR;
    B["gold"].push(put(new THREE.CylinderGeometry(0.11, 0.14, 2.95, 10), px, 2.06, pz));
    B["gold"].push(put(new THREE.CylinderGeometry(0.20, 0.16, 0.14, 10), px, 0.66, pz));
    B["gold"].push(put(new THREE.CylinderGeometry(0.22, 0.20, 0.12, 10), px, 3.52, pz));
    // 처마 밑 흔들리는 등롱
    B["brass"].push(put(new THREE.CylinderGeometry(0.008, 0.008, 0.34, 4), px * 0.92, 3.32, pz * 0.92));
    B[G(0xffc98a, 1.9)].push(put(new THREE.SphereGeometry(0.12, 9, 7), px * 0.92, 3.12, pz * 0.92));
  }
  // 상단 황금 아치 링
  B["gold"].push(put(new THREE.TorusGeometry(colR, 0.075, 6, 48), 0, 3.58, 0, Math.PI / 2));
  B["gold"].push(put(new THREE.TorusGeometry(colR, 0.045, 5, 48), 0, 3.36, 0, Math.PI / 2));
  // 푸른 유리 돔 + 황금 늑재(meridian ribs) — 투명 메시는 별도
  const domeGeo = new THREE.SphereGeometry(2.80, 26, 16, 0, Math.PI * 2, 0, Math.PI * 0.5);
  const dome = new THREE.Mesh(domeGeo, mats.glassBlue);
  dome.position.y = 3.62;
  dome.castShadow = false;
  dome.userData.dynamic = true;
  base.add(dome);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    B["gold"].push(put(new THREE.TorusGeometry(2.82, 0.042, 4, 20, Math.PI), 0, 3.62, 0, 0, a, 0));
  }
  B["gold"].push(put(new THREE.TorusGeometry(2.30, 0.035, 4, 32), 0, 5.12, 0, Math.PI / 2));
  // 꼭대기 보주
  B["gold"].push(put(new THREE.SphereGeometry(0.26, 14, 10), 0, 6.44, 0));
  B["gold"].push(put(new THREE.ConeGeometry(0.15, 0.52, 8), 0, 6.86, 0));
  B[G(0xbfe6ff, 1.6)].push(put(new THREE.SphereGeometry(0.11, 10, 8), 0, 7.16, 0));
  // 내부 바닥
  B["wood"].push(put(new THREE.CylinderGeometry(2.4, 2.4, 0.10, 24), 0, 0.60, 0));
  // 빛나는 푸른 수정구 (돔 아래)
  B["brass"].push(put(new THREE.CylinderGeometry(0.42, 0.55, 0.30, 12), 0, 0.78, 0));
  B["brass"].push(put(new THREE.CylinderGeometry(0.16, 0.22, 0.72, 10), 0, 1.28, 0));
  B[G(0x8fd0ff, 2.6)].push(put(new THREE.SphereGeometry(0.52, 18, 14), 0, 2.10, 0));
  const orbHalo = new THREE.Mesh(new THREE.SphereGeometry(0.92, 16, 12), new THREE.MeshBasicMaterial({
    color: 0x7ec2ff, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  orbHalo.position.y = 2.10;
  orbHalo.userData.dynamic = true;
  base.add(orbHalo);
  base.userData.orbHalo = orbHalo;
  // 차 테이블 (레퍼런스의 찻상)
  const tx = -3.9, tz = 2.3;
  B["wood"].push(put(new THREE.CylinderGeometry(0.66, 0.66, 0.09, 20), tx, 0.76, tz));
  B["gold"].push(put(new THREE.TorusGeometry(0.67, 0.022, 4, 24), tx, 0.80, tz, Math.PI / 2));
  B["brass"].push(put(new THREE.CylinderGeometry(0.055, 0.075, 0.68, 8), tx, 0.40, tz));
  B["brass"].push(put(new THREE.CylinderGeometry(0.32, 0.34, 0.04, 12), tx, 0.06, tz));
  B["brass"].push(put(new THREE.SphereGeometry(0.17, 12, 10), tx - 0.10, 0.92, tz - 0.10, 0, 0, 0, 1, 0.86, 1));
  B["brass"].push(put(new THREE.ConeGeometry(0.05, 0.22, 7), tx - 0.26, 0.96, tz - 0.16, 0, 0, 1.2));
  for (const [cx, cz] of [[0.34, 0.12], [-0.30, 0.30], [0.06, -0.34]]) {
    B["cloth"].push(put(new THREE.CylinderGeometry(0.075, 0.062, 0.11, 10), tx + cx, 0.86, tz + cz));
  }
  for (const [a, s] of [[0.6, 1], [3.1, 1]]) {
    const cx = tx + Math.cos(a) * 1.02, cz = tz + Math.sin(a) * 1.02;
    B["wood"].push(put(new THREE.CylinderGeometry(0.21, 0.23, 0.08, 12), cx, 0.52, cz));
    B["wood"].push(put(new THREE.CylinderGeometry(0.03, 0.03, 0.44, 6), cx, 0.28, cz));
    B["wood"].push(put(new THREE.BoxGeometry(0.34, 0.38, 0.05), cx + Math.cos(a) * 0.22, 0.70, cz + Math.sin(a) * 0.22, 0, -a, 0.12));
  }
  const l = new THREE.PointLight(0x7fb4ff, 16, 18, 2);
  l.position.set(0, 2.4, 0); base.add(l);
  bakeGroup(base, B, mats, true);
  return 3.9;
}

/* ═══════════════════════════════════════════ 크리스탈 아틀리에 */
function atelier(base, mats) {
  const B = bk();
  const R = rng(311);
  // 원형 작업대 (대리석 상판 + 황금테)
  B["marble"].push(put(new THREE.CylinderGeometry(2.15, 2.15, 0.16, 32), 0, 1.02, 0));
  B["gold"].push(put(ring(2.18, 0.035, 40), 0, 1.10, 0, Math.PI / 2));
  B["wood"].push(put(new THREE.CylinderGeometry(1.05, 1.25, 0.94, 16), 0, 0.47, 0));
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    B["wood"].push(put(new THREE.CylinderGeometry(0.07, 0.10, 0.96, 8), Math.cos(a) * 1.85, 0.48, Math.sin(a) * 1.85));
  }
  // 도구 · 미니어처 조각
  B["marble"].push(put(new THREE.SphereGeometry(0.30, 12, 10), -0.9, 1.30, 0.2, 0, 0, 0, 1, 1.25, 1));
  B["marble"].push(put(new THREE.SphereGeometry(0.16, 10, 8), -0.9, 1.64, 0.2, 0, 0, 0, 1, 1.3, 1));
  B["brass"].push(put(new THREE.CylinderGeometry(0.03, 0.04, 0.7, 6), 0.4, 1.42, 0.4, 0, 0, 0.5));
  B["cloth"].push(put(new THREE.CylinderGeometry(0.16, 0.18, 0.12, 10), 1.4, 1.16, -0.3));
  // 램프
  B["brass"].push(put(new THREE.CylinderGeometry(0.035, 0.045, 0.9, 6), 1.9, 1.56, -1.3, 0, 0, 0.3));
  B[G(0xffd0a0, 2.0)].push(put(new THREE.SphereGeometry(0.16, 12, 10), 2.15, 1.96, -1.3));
  B["brass"].push(put(new THREE.ConeGeometry(0.26, 0.24, 10, 1, true), 2.15, 2.11, -1.3));
  // 큰 결정 군집 — 핑크·에메랄드를 따로 병합
  const pink = [], emerald = [];
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + 0.3;
    const rr = 2.6 + R() * 1.1;
    const hh = 2.2 + R() * 3.2;
    const w = 0.30 + R() * 0.26;
    pink.push(put(crystalShape(w, hh), Math.cos(a) * rr, hh * 0.36 + 0.35, Math.sin(a) * rr, (R() - 0.5) * 0.26, R() * 3, (R() - 0.5) * 0.26));
  }
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 1.1;
    const rr = 1.9 + R() * 0.9;
    const hh = 1.5 + R() * 2.4;
    const w = 0.26 + R() * 0.2;
    emerald.push(put(crystalShape(w, hh), Math.cos(a) * rr, hh * 0.36 + 0.3, Math.sin(a) * rr, (R() - 0.5) * 0.3, R() * 3, (R() - 0.5) * 0.3));
  }
  // 받침 바위
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    B["stone"].push(put(new THREE.IcosahedronGeometry(0.75 + R() * 0.3, 1), Math.cos(a) * 2.6, 0.26, Math.sin(a) * 2.6, R(), R() * 3, R(), 1, 0.62, 1));
  }
  // 결정 발치 반짝이
  for (let i = 0; i < 8; i++) {
    const a = R() * Math.PI * 2, rr = 1.6 + R() * 2.0;
    B[G(i % 2 ? 0xffb0e0 : 0x8ff0d0, 1.4)].push(put(new THREE.OctahedronGeometry(0.09, 0), Math.cos(a) * rr, 0.34 + R() * 0.4, Math.sin(a) * rr, 0, R() * 3, 0));
  }
  bakeGroup(base, B, mats, true);
  const pm = new THREE.Mesh(merge(pink), mats.crystalPink);
  pm.castShadow = false;
  base.add(pm);
  const em = new THREE.Mesh(merge(emerald), mats.crystalEmerald);
  em.castShadow = false;
  base.add(em);
  const l = new THREE.PointLight(0xffa6dd, 18, 20, 2);
  l.position.set(0, 2.6, 0); base.add(l);
  return 3.9;
}

/* ═══════════════════════════════════════════ 마법진 텍스처 (보라) */
let __mcTex = null;
function magicCircleTexture(size = 512) {
  if (__mcTex) return __mcTex;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const x = c.getContext("2d");
  const R = size / 2;
  const rr = rng(4242);
  x.translate(R, R);
  x.globalCompositeOperation = "lighter";
  x.lineCap = "round";
  // 안쪽 잔광
  const g = x.createRadialGradient(0, 0, R * 0.05, 0, 0, R);
  g.addColorStop(0, "rgba(170,130,255,0.34)");
  g.addColorStop(0.55, "rgba(120,80,255,0.14)");
  g.addColorStop(1, "rgba(80,50,210,0)");
  x.fillStyle = g;
  x.beginPath(); x.arc(0, 0, R, 0, 7); x.fill();
  // 동그라미 4겹
  x.strokeStyle = "rgba(198,162,255,0.92)";
  for (const [rad, lw] of [[0.965, 4], [0.905, 2], [0.615, 3], [0.560, 1.6]]) {
    x.lineWidth = lw;
    x.beginPath(); x.arc(0, 0, R * rad, 0, 7); x.stroke();
  }
  // 바깥 룬 글자 28자
  x.strokeStyle = "rgba(214,184,255,0.88)";
  x.lineWidth = 2.4;
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    const cx = Math.cos(a) * R * 0.835, cy = Math.sin(a) * R * 0.835;
    x.save();
    x.translate(cx, cy);
    x.rotate(a + Math.PI / 2);
    x.beginPath();
    const n = 2 + Math.floor(rr() * 3);
    for (let k = 0; k < n; k++) {
      const sx = (rr() - 0.5) * 16, sy = (rr() - 0.5) * 16;
      if (k === 0) x.moveTo(sx, sy); else x.lineTo(sx, sy);
    }
    x.stroke();
    x.restore();
  }
  // 7각 별 (칠각성)
  x.strokeStyle = "rgba(180,140,255,0.75)";
  x.lineWidth = 2.2;
  x.beginPath();
  for (let i = 0; i <= 7; i++) {
    const a = ((i * 3) / 7) * Math.PI * 2 - Math.PI / 2;
    const px = Math.cos(a) * R * 0.56, py = Math.sin(a) * R * 0.56;
    if (i === 0) x.moveTo(px, py); else x.lineTo(px, py);
  }
  x.stroke();
  // 안쪽 원 + 반짝임
  x.fillStyle = "rgba(212,182,255,0.95)";
  x.beginPath(); x.arc(0, 0, R * 0.045, 0, 7); x.fill();
  for (let i = 0; i < 14; i++) {
    const a = rr() * Math.PI * 2, d = R * (0.64 + rr() * 0.30);
    x.beginPath();
    x.arc(Math.cos(a) * d, Math.sin(a) * d, 1.8 + rr() * 2.2, 0, 7);
    x.fill();
  }
  __mcTex = new THREE.CanvasTexture(c);
  __mcTex.colorSpace = THREE.SRGBColorSpace;
  __mcTex.anisotropy = 4;
  return __mcTex;
}

/* ═══════════════════════════════════════════ 천문대 데크 */
function observatory(base, mats) {
  const B = bk();
  // 원형 데크
  B["marble"].push(put(new THREE.CylinderGeometry(4.9, 5.0, 0.30, 40), 0, 0.15, 0));
  B["brass"].push(put(ring(4.92, 0.05, 64), 0, 0.30, 0, Math.PI / 2));
  // 난간
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    B["brass"].push(put(new THREE.CylinderGeometry(0.05, 0.06, 1.0, 6), Math.cos(a) * 4.7, 0.80, Math.sin(a) * 4.7));
  }
  B["brass"].push(put(ring(4.7, 0.035, 72), 0, 1.30, 0, Math.PI / 2));
  // 황동 망원경
  const px = 0.6, pz = -0.4;
  B["brass"].push(put(new THREE.CylinderGeometry(0.30, 0.40, 3.4, 16), px, 2.55, pz, 0, 0.5, -0.62));
  B["brass"].push(put(new THREE.CylinderGeometry(0.44, 0.44, 0.18, 16), px + 0.95, 3.26, pz + 0.30, 0, 0.5, -0.62));
  B["brass"].push(put(new THREE.CylinderGeometry(0.34, 0.34, 0.16, 16), px - 0.85, 1.72, pz - 0.34, 0, 0.5, -0.62));
  B["iron"].push(put(new THREE.CylinderGeometry(0.12, 0.14, 0.5, 10), px - 0.05, 1.55, pz + 0.05));
  // 삼각대
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    B["iron"].push(put(new THREE.CylinderGeometry(0.055, 0.075, 1.9, 8), px + Math.cos(a) * 0.55, 0.95, pz + Math.sin(a) * 0.55, Math.sin(a) * 0.28, 0, -Math.cos(a) * 0.28));
  }
  // 회전 성좌의
  B["wood"].push(put(new THREE.TorusGeometry(0.62, 0.12, 8, 20, Math.PI), 2.4, 0.55, 1.2, 0, 1.1, 0));
  B["iron"].push(put(new THREE.CylinderGeometry(0.09, 0.11, 0.5, 8), 2.4, 0.32, 1.2));
  // 나무 벤치
  for (let i = 0; i < 2; i++) {
    const a = Math.PI * 0.85 + i * Math.PI * 0.55;
    const bx = Math.cos(a) * 3.5, bz = Math.sin(a) * 3.5;
    B["wood"].push(put(new THREE.BoxGeometry(1.9, 0.12, 0.55), bx, 0.72, bz, 0, -a, 0));
    B["iron"].push(put(new THREE.BoxGeometry(0.12, 0.42, 0.45), bx + Math.cos(a) * 0.7, 0.50, bz + Math.sin(a) * 0.7, 0, -a, 0));
    B["iron"].push(put(new THREE.BoxGeometry(0.12, 0.42, 0.45), bx - Math.cos(a) * 0.7, 0.50, bz - Math.sin(a) * 0.7, 0, -a, 0));
  }
  // 별빛 표식
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    B[G(0xbfd8ff, 1.2)].push(put(new THREE.SphereGeometry(0.05, 6, 5), Math.cos(a) * 3.9, 0.32, Math.sin(a) * 3.9));
  }
  bakeGroup(base, B, mats, true);
  /* 바닥 발광 보라 마법진 — 천천히 돈다 */
  const circle = new THREE.Mesh(new THREE.CircleGeometry(4.3, 56), new THREE.MeshBasicMaterial({
    map: magicCircleTexture(), transparent: true, opacity: 0.95, depthWrite: false,
    blending: THREE.AdditiveBlending, side: THREE.DoubleSide, color: 0xd8c4ff,
  }));
  circle.rotation.x = -Math.PI / 2;
  circle.position.y = 0.33;
  circle.userData.spin = 0.12;
  base.add(circle);
  /* 공중에 띄운 고서 2권 */
  const books = [];
  for (const [bx, by, bz, ph] of [[3.5, 3.9, -2.6, 0], [-3.3, 4.7, 2.4, 2.1]]) {
    const bg = new THREE.Group();
    const pages = [];
    for (const s of [-1, 1]) {
      const page = new THREE.BoxGeometry(0.80, 0.045, 0.58);
      pages.push(put(page, s * 0.40, 0.06, 0, 0, 0, s * 0.26));
    }
    const pageMesh = new THREE.Mesh(merge(pages), mats.cloth);
    pageMesh.castShadow = false;
    bg.add(pageMesh);
    // 책등은 페이지에 합치지 않고 생략 (재질 3→2 로 드로우콜 절약)
    const glowG = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.02, 0.66), new THREE.MeshBasicMaterial({
      color: 0xffe6b4, transparent: true, opacity: 0.30, blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    glowG.position.y = 0.10;
    bg.add(glowG);
    bg.position.set(bx, by, bz);
    bg.userData.dynamic = true;
    base.add(bg);
    books.push({ g: bg, base: by, ph, spin: 0.25 });
  }
  base.userData.books = books;
  return 4.6;
}

/* ═══════════════════════════════════════════ 모닥불 */
function campfire(base, mats) {
  const B = bk();
  const R = rng(77);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + R() * 0.2;
    B["stone"].push(put(new THREE.DodecahedronGeometry(0.26 + R() * 0.12, 0), Math.cos(a) * 1.35, 0.16, Math.sin(a) * 1.35, R(), R() * 3, R()));
  }
  // 장작 더미
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    B["wood"].push(put(new THREE.CylinderGeometry(0.10, 0.12, 1.5, 8), Math.cos(a) * 0.16, 0.30, Math.sin(a) * 0.16, Math.cos(a) * 0.55, -a, Math.sin(a) * 0.55));
  }
  B["iron"].push(put(new THREE.TorusGeometry(0.52, 0.045, 6, 18), 0, 0.52, 0, Math.PI / 2));
  // 불꽃
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.5, 10), glowMat(0xff8a3c, 3.4));
  flame.position.y = 0.95; flame.userData.dynamic = true; base.add(flame);
  const flame2 = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.95, 9), glowMat(0xffe9a8, 3.8));
  flame2.position.y = 1.05; flame2.userData.dynamic = true; base.add(flame2);
  base.userData.flame = flame; base.userData.flame2 = flame2;
  const l = new THREE.PointLight(0xff9152, 20, 22, 2);
  l.position.y = 1.6; base.add(l);
  base.userData.fireLight = l;
  // 통나무 의자
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.5;
    B["wood"].push(put(new THREE.CylinderGeometry(0.26, 0.28, 1.5, 10), Math.cos(a) * 2.7, 0.28, Math.sin(a) * 2.7, 0, -a, Math.PI / 2));
  }
  bakeGroup(base, B, mats, true);
  return 3.0;
}

/* ═══════════════════════════════════════════ 수정 정원 */
function crystalGarden(base, mats) {
  const B = bk();
  const R = rng(451);
  const crys = [];
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * Math.PI * 2 + R() * 0.2;
    const rr = 1.7 + R() * 1.3;
    const h = 1.0 + R() * 2.2;
    crys.push(put(crystalShape(0.16 + R() * 0.16, h), Math.cos(a) * rr, h * 0.34, Math.sin(a) * rr, (R() - 0.5) * 0.36, R() * 3, (R() - 0.5) * 0.36));
  }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    B["stone"].push(put(new THREE.IcosahedronGeometry(0.55 + R() * 0.25, 1), Math.cos(a) * 2.2, 0.20, Math.sin(a) * 2.2, R(), R() * 3, R(), 1, 0.55, 1));
    B["moss"].push(put(new THREE.SphereGeometry(0.30, 7, 5), Math.cos(a) * 2.2, 0.42, Math.sin(a) * 2.2, 0, 0, 0, 1.3, 0.3, 1.3));
  }
  bakeGroup(base, B, mats, true);
  const crystal = new THREE.Mesh(merge(crys), mats.crystal);
  crystal.castShadow = false;
  base.add(crystal);
  const l = new THREE.PointLight(0xa8b6ff, 9, 12, 2);
  l.position.set(0, 2.2, 0); base.add(l);
  return 3.4;
}

/* ═══════════════════════════════════════════ 빛의 정원 */
function garden(base, mats) {
  const B = bk();
  const R = rng(881);
  // 흙 화단 (살짝 솟은 둔덕)
  B["moss"].push(put(new THREE.SphereGeometry(2.9, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), 0, -0.10, 0, 0, 0, 0, 1, 0.16, 1));
  // 금빛 낮은 관목 테두리
  for (let i = 0; i < 30; i++) {
    const a = (i / 30) * Math.PI * 2;
    const key = i % 2 ? "leafGold" : "leafGold2";
    B[key].push(put(new THREE.IcosahedronGeometry(0.20 + R() * 0.10, 0),
      Math.cos(a) * 2.75, 0.24 + R() * 0.08, Math.sin(a) * 2.75, R() * 3, R() * 3, R() * 3, 1.25, 0.85, 1.25));
  }
  // 화단 안 꽃
  for (let i = 0; i < 22; i++) {
    const a = R() * 6.28, rr = 0.5 + R() * 1.9;
    B[G(i % 3 ? 0xffd9a0 : 0xffb0d8, 1.3)].push(put(new THREE.SphereGeometry(0.10 + R() * 0.05, 6, 5), Math.cos(a) * rr, 0.20 + R() * 0.1, Math.sin(a) * rr, 0, 0, 0, 1, 0.85, 1));
  }
  // 중앙 작은 나무 자리 표시용 돌
  B["stone"].push(put(new THREE.IcosahedronGeometry(0.5, 1), 0, 0.16, 0, 0, 0.6, 0, 1.1, 0.55, 1.1));
  bakeGroup(base, B, mats, true);
  return 3.4;
}

/* ═══════════════════════════════════════════ 별못 */
function pool(base, mats) {
  const B = bk();
  B["stone"].push(put(new THREE.TorusGeometry(3.3, 0.28, 8, 40), 0, 0.16, 0, Math.PI / 2));
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    B["stone"].push(put(new THREE.IcosahedronGeometry(0.22 + Math.random() * 0.12, 0), Math.cos(a) * 3.5, 0.14, Math.sin(a) * 3.5, 0, Math.random() * 3, 0));
  }
  B["moss"].push(put(new THREE.CircleGeometry(2.9, 18), 0, 0.02, 0, -Math.PI / 2));
  const water = new THREE.Mesh(new THREE.CircleGeometry(3.15, 40), mats.water.clone());
  water.rotation.x = -Math.PI / 2;
  water.position.y = 0.14;
  water.userData.dynamic = true;
  base.add(water);
  base.userData.water = water;
  bakeGroup(base, B, mats, true);
  return 3.8;
}

/* ═══════════════════════════════════════════ 성좌 룬 */
function runeCircle(base, mats) {
  const B = bk();
  const R = rng(613);
  B["marble"].push(put(new THREE.CylinderGeometry(3.6, 3.7, 0.10, 36), 0, 0.05, 0));
  for (let i = 0; i < 3; i++) {
    B["brass"].push(put(ring(2.1 + i * 0.55, 0.03, 64), 0, 0.12 + i * 0.004, 0, Math.PI / 2));
  }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    B["brass"].push(put(new THREE.CylinderGeometry(0.09, 0.11, 1.0, 6), Math.cos(a) * 3.1, 0.55, Math.sin(a) * 3.1));
    B[G(0xa78bfa, 1.6)].push(put(new THREE.OctahedronGeometry(0.13, 0), Math.cos(a) * 3.1, 1.16, Math.sin(a) * 3.1, 0, R() * 3, 0));
  }
  const glow = new THREE.Mesh(new THREE.RingGeometry(0.9, 2.0, 48), new THREE.MeshBasicMaterial({
    color: 0xa78bfa, transparent: true, opacity: 0.30, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  glow.rotation.x = -Math.PI / 2;
  glow.position.y = 0.11;
  glow.userData.spin = 0.14;
  base.add(glow);
  bakeGroup(base, B, mats, true);
  return 3.6;
}

/* ═══════════════════════════════════════════ 별빛 난간 */
function railTerrace(base, mats) {
  const B = bk();
  B["marble"].push(put(new THREE.CylinderGeometry(3.3, 3.4, 0.16, 24), 0, 0.08, 0));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    B["brass"].push(put(new THREE.CylinderGeometry(0.05, 0.06, 1.1, 6), Math.cos(a) * 3.0, 0.62, Math.sin(a) * 3.0));
  }
  B["brass"].push(put(ring(3.0, 0.035, 40), 0, 1.16, 0, Math.PI / 2));
  // 벤치 2개
  for (let i = 0; i < 2; i++) {
    const a = Math.PI * 0.25 + i * Math.PI;
    B["wood"].push(put(new THREE.BoxGeometry(1.8, 0.10, 0.5), Math.cos(a) * 1.9, 0.60, Math.sin(a) * 1.9, 0, -a, 0));
    B["brass"].push(put(new THREE.BoxGeometry(0.08, 0.5, 0.4), Math.cos(a) * 1.9 + Math.cos(a + 1.57) * 0.7, 0.34, Math.sin(a) * 1.9 + Math.sin(a + 1.57) * 0.7));
  }
  bakeGroup(base, B, mats, true);
  return 3.3;
}

/* ═══════════════════════════════════════════ 동적 요소 등록 */
function anim(base, obj, kind, o = {}) {
  if (!base.userData.anim) base.userData.anim = [];
  base.userData.anim.push({ obj, kind, ...o });
  return obj;
}

/* ═══════════════════════════════════════════ 창조자 대광장 */
function plaza(base, mats) {
  const B = bk();
  const R = rng(3301);
  /* 바닥 — 큰 원형 판석 + 겹친 금테 */
  B["terrace"].push(put(new THREE.CylinderGeometry(12.4, 12.6, 0.26, 96), 0, 0.13, 0));
  B["gold"].push(put(ring(12.35, 0.055, 96), 0, 0.27, 0, Math.PI / 2));
  B["gold"].push(put(ring(8.6, 0.035, 84), 0, 0.27, 0, Math.PI / 2));
  B["brass"].push(put(ring(4.9, 0.030, 64), 0, 0.27, 0, Math.PI / 2));
  /* 별자리 나침반 — 16갈래 금빛 선 */
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const len = i % 4 === 0 ? 11.2 : 7.4;
    B["gold"].push(put(new THREE.BoxGeometry(0.075, 0.02, len), Math.cos(a) * (len / 2 + 1.1), 0.275, Math.sin(a) * (len / 2 + 1.1), 0, -a, 0));
  }
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2 + 0.13;
    B[G(0xffe0a8, 1.5)].push(put(new THREE.SphereGeometry(0.048, 6, 5), Math.cos(a) * 10.2, 0.30, Math.sin(a) * 10.2));
  }
  /* 기둥 회랑 8개 */
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.39;
    const px = Math.cos(a) * 11.0, pz = Math.sin(a) * 11.0;
    B["marble"].push(put(new THREE.CylinderGeometry(0.44, 0.52, 5.4, 14), px, 2.70, pz));
    B["gold"].push(put(new THREE.CylinderGeometry(0.58, 0.46, 0.26, 14), px, 5.42, pz));
    B["gold"].push(put(new THREE.CylinderGeometry(0.62, 0.62, 0.16, 14), px, 0.30, pz));
    B["brass"].push(put(new THREE.BoxGeometry(1.05, 0.22, 1.05), px, 5.62, pz, 0, a, 0));
    lantern(B, mats, px, 5.80, pz, 1.5);
    /* 기둥 사이 뜬 별 */
    B[G(0xffd79a, 1.8)].push(put(new THREE.OctahedronGeometry(0.10, 0), px * 0.96, 4.2, pz * 0.96, 0, R() * 3, 0));
  }
  /* 중앙 단 — 3층 */
  steps(B, "marble", 4.4, 2.9, 3, 0.26);
  B["gold"].push(put(ring(2.86, 0.045, 56), 0, 0.80, 0, Math.PI / 2));
  B["gold"].push(put(ring(4.36, 0.045, 64), 0, 0.28, 0, Math.PI / 2));
  /* 중앙 기둥 + 떠 있는 별 */
  B["brass"].push(put(lathe([[0.34, 0], [0.40, 0.20], [0.30, 0.55], [0.24, 1.80], [0.34, 1.96], [0.22, 2.06], [0.22, 2.20]], 24), 0, 0.78, 0));
  B["gold"].push(put(new THREE.TorusGeometry(0.46, 0.045, 6, 32), 0, 2.94, 0, Math.PI / 2));
  /* 벤치 4개 */
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.8;
    const bx = Math.cos(a) * 6.9, bz = Math.sin(a) * 6.9;
    B["marble"].push(put(new THREE.BoxGeometry(2.6, 0.16, 0.66), bx, 0.62, bz, 0, -a, 0));
    B["gold"].push(put(new THREE.BoxGeometry(2.7, 0.05, 0.72), bx, 0.71, bz, 0, -a, 0));
    for (const s of [-1, 1]) {
      B["marble"].push(put(new THREE.BoxGeometry(0.20, 0.36, 0.56), bx + Math.cos(a + 1.57) * 1.05 * s, 0.44, bz + Math.sin(a + 1.57) * 1.05 * s, 0, -a, 0));
    }
  }
  bakeGroup(base, B, mats, true);
  /* 떠 있는 별 — 천천히 돌며 떠오른다 */
  const starGeo = [];
  starGeo.push(new THREE.OctahedronGeometry(0.62, 0));
  for (let i = 0; i < 3; i++) starGeo.push(put(new THREE.OctahedronGeometry(0.40, 0), 0, 0, 0, 0, 0, (i / 3) * Math.PI, 1, 1, 0.24));
  const star = new THREE.Mesh(merge(starGeo), mats.goldBright);
  star.position.y = 3.55;
  star.userData.dynamic = true;
  base.add(star);
  anim(base, star, "spin", { sp: 0.30 });
  anim(base, star, "float", { amp: 0.22, speed: 0.9, ph: 0 });
  const halo = new THREE.Mesh(new THREE.SphereGeometry(0.92, 16, 12), new THREE.MeshBasicMaterial({
    color: 0xffd79a, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  halo.position.y = 3.55;
  base.add(halo);
  anim(base, halo, "pulse", { amp: 0.10, speed: 1.7 });
  const l = new THREE.PointLight(0xffd488, 60, 40, 2);
  l.position.y = 3.6; base.add(l);
  return 12.4;
}

/* ═══════════════════════════════════════════ 회전 혼천의 천문대 */
function orrery(base, mats) {
  const B = bk();
  const R = rng(7717);
  /* 원형 대좌 — 3단 */
  steps(B, "terrace", 9.8, 7.8, 3, 0.30);
  B["gold"].push(put(ring(9.78, 0.060, 84), 0, 0.92, 0, Math.PI / 2));
  B["gold"].push(put(ring(7.82, 0.045, 72), 0, 0.62, 0, Math.PI / 2));
  /* 난간 */
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    B["brass"].push(put(new THREE.CylinderGeometry(0.055, 0.07, 1.15, 6), Math.cos(a) * 9.5, 1.48, Math.sin(a) * 9.5));
  }
  B["brass"].push(put(ring(9.5, 0.045, 84), 0, 2.05, 0, Math.PI / 2));
  /* 받침 기둥 — 다리 4개가 중앙을 받친다 */
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    B["brass"].push(put(new THREE.CylinderGeometry(0.16, 0.26, 3.4, 10), Math.cos(a) * 2.3, 2.6, Math.sin(a) * 2.3, Math.sin(a) * 0.10, 0, -Math.cos(a) * 0.10));
  }
  B["brass"].push(put(new THREE.CylinderGeometry(1.35, 1.55, 0.34, 28), 0, 0.94, 0));
  B["gold"].push(put(new THREE.CylinderGeometry(0.55, 0.72, 1.1, 20), 0, 1.55, 0));
  /* 황도 12궁 표식 */
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    B["gold"].push(put(new THREE.BoxGeometry(0.09, 0.02, 1.5), Math.cos(a) * 6.6, 0.94, Math.sin(a) * 6.6, 0, -a, 0));
    B[G(0xbfe0ff, 1.5)].push(put(new THREE.OctahedronGeometry(0.13, 0), Math.cos(a) * 6.6, 1.16, Math.sin(a) * 6.6, 0, R() * 3, 0));
  }
  /* 망원경 2대 */
  for (const [tx, tz, ry, tilt] of [[-6.2, 4.6, 0.5, 0.62], [6.4, -3.4, -0.7, 0.55]]) {
    B["brass"].push(put(new THREE.CylinderGeometry(0.26, 0.34, 3.0, 14), tx, 2.1, tz, 0, ry, tilt));
    B["brass"].push(put(new THREE.CylinderGeometry(0.38, 0.38, 0.20, 14), tx + Math.sin(ry) * 1.35, 3.28, tz + Math.cos(ry) * 1.35, 0, ry, tilt));
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      B["iron"].push(put(new THREE.CylinderGeometry(0.06, 0.08, 1.9, 6), tx + Math.cos(a) * 0.62, 0.95, tz + Math.sin(a) * 0.62, Math.sin(a) * 0.30, 0, -Math.cos(a) * 0.30));
    }
  }
  /* 벤치 */
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 1.4;
    B["wood"].push(put(new THREE.BoxGeometry(2.4, 0.14, 0.6), Math.cos(a) * 8.1, 1.14, Math.sin(a) * 8.1, 0, -a, 0));
    B["brass"].push(put(new THREE.BoxGeometry(0.10, 0.34, 0.5), Math.cos(a) * 8.1 + Math.cos(a + 1.57) * 0.9, 0.95, Math.sin(a) * 8.1 + Math.sin(a + 1.57) * 0.9));
  }
  bakeGroup(base, B, mats, true);

  /* ── 거대 다중 회전 고리 (각각 다른 축으로 돈다) ── */
  const rings = [
    { r: 5.5, tube: 0.07, tilt: 0.10, a: 0.0, sp: 0.20, beads: 18 },
    { r: 4.6, tube: 0.062, tilt: 1.05, a: 0.6, sp: -0.30, beads: 14 },
    { r: 3.8, tube: 0.055, tilt: 0.55, a: 1.7, sp: 0.42, beads: 10 },
  ];
  rings.forEach((spec, idx) => {
    const geos = [put(ring(spec.r, spec.tube, 72), 0, 0, 0, 0, 0, spec.tilt)];
    for (let i = 0; i < spec.beads; i++) {
      const a = (i / spec.beads) * Math.PI * 2;
      geos.push(put(new THREE.SphereGeometry(0.085, 7, 6), Math.cos(a) * spec.r, Math.sin(a) * spec.r, 0, 0, 0, spec.tilt));
    }
    const m = new THREE.Mesh(merge(geos), mats.goldBright);
    m.position.y = 4.05;
    m.rotation.y = spec.a;
    m.userData.dynamic = true;
    base.add(m);
    anim(base, m, "rock", { axis: idx === 1 ? "x" : idx === 2 ? "z" : "y", amp: idx === 1 ? 0.55 : 0.30, speed: 0.12 + idx * 0.05, ph: idx });
    anim(base, m, "spinAxis", { axis: idx === 1 ? "z" : "y", sp: spec.sp });
  });
  /* 중심 태양구 */
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.92, 22, 16), mats.goldBright);
  core.position.y = 4.05; core.userData.dynamic = true; base.add(core);
  const coreGlow = new THREE.Mesh(new THREE.SphereGeometry(1.25, 18, 14), new THREE.MeshBasicMaterial({
    color: 0xffe0a0, transparent: true, opacity: 0.26, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  coreGlow.position.y = 4.05; base.add(coreGlow);
  anim(base, coreGlow, "pulse", { amp: 0.12, speed: 1.5 });
  const l = new THREE.PointLight(0xffd48a, 130, 60, 2);
  l.position.y = 4.2; base.add(l);

  /* ── 성좌 투영 — 인스턴싱한 별 240개 (드로우콜 1) ── */
  const starGeo = new THREE.IcosahedronGeometry(0.085, 0);
  const starMat = new THREE.MeshBasicMaterial({
    color: 0xcfe4ff, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const N = 240;
  const inst = new THREE.InstancedMesh(starGeo, starMat, N);
  const m4 = new THREE.Matrix4(), qq = new THREE.Quaternion(), vv = new THREE.Vector3(), ss = new THREE.Vector3();
  for (let i = 0; i < N; i++) {
    const a = R() * Math.PI * 2;
    const rr = 6.5 + R() * 12.5;
    vv.set(Math.cos(a) * rr, 5.0 + R() * 11.0, Math.sin(a) * rr);
    const s = 0.5 + R() * 1.5;
    ss.set(s, s, s);
    m4.compose(vv, qq, ss);
    inst.setMatrixAt(i, m4);
  }
  inst.instanceMatrix.needsUpdate = true;
  inst.frustumCulled = false;
  base.add(inst);
  anim(base, inst, "spin", { sp: 0.03 });
  return 10.2;
}

/* ═══════════════════════════════════════════ 대도서관 아카이브 */
function library(base, mats) {
  const B = bk();
  const R = rng(5150);
  /* 바닥 */
  B["terrace"].push(put(new THREE.CylinderGeometry(10.4, 10.6, 0.24, 84), 0, 0.12, 0));
  B["gold"].push(put(ring(10.35, 0.05, 84), 0, 0.25, 0, Math.PI / 2));
  /* 곡선형 거대 서가 3면 (안쪽을 향한 아치) */
  const shelfColors = ["redLacquer", "cloth", "roofTile"];
  for (let k = 0; k < 3; k++) {
    const a0 = (k / 3) * Math.PI * 2 + 0.35, span = Math.PI * 0.52;
    for (let s = 0; s <= 12; s++) {
      const a = a0 + (s / 12) * span;
      const rr = 8.9;
      B["wood"].push(put(new THREE.BoxGeometry(0.34, 6.4, 1.48), Math.cos(a) * rr, 3.2, Math.sin(a) * rr, 0, -a + Math.PI / 2, 0));
      B["gold"].push(put(new THREE.BoxGeometry(0.42, 0.10, 1.54), Math.cos(a) * rr, 6.42, Math.sin(a) * rr, 0, -a + Math.PI / 2, 0));
      /* 선반 4줄 + 책 */
      for (let row = 0; row < 4; row++) {
        const y = 1.15 + row * 1.42;
        B["wood"].push(put(new THREE.BoxGeometry(0.62, 0.08, 1.30), Math.cos(a) * (rr - 0.22), y, Math.sin(a) * (rr - 0.22), 0, -a + Math.PI / 2, 0));
        for (let b = 0; b < 4; b++) {
          const off = -0.52 + b * 0.34;
          const h = 0.48 + R() * 0.30;
          B[shelfColors[(row + b + k) % 3]].push(put(new THREE.BoxGeometry(0.20, h, 0.186), Math.cos(a) * (rr - 0.30) + Math.cos(a + Math.PI / 2) * off, y + h * 0.5 + 0.05, Math.sin(a) * (rr - 0.30) + Math.sin(a + Math.PI / 2) * off, 0, -a + Math.PI / 2, 0));
        }
      }
    }
    /* 서가 위 아치 */
    for (let s = 0; s < 12; s++) {
      const a = a0 + ((s + 0.5) / 12) * span;
      B["gold"].push(put(new THREE.TorusGeometry(0.62, 0.055, 5, 16, Math.PI), Math.cos(a) * 8.9, 6.55, Math.sin(a) * 8.9, 0, -a + Math.PI / 2, 0));
    }
  }
  /* 중앙 홀로그램 단 */
  steps(B, "terrace", 3.5, 2.2, 2, 0.22);
  B["brass"].push(put(new THREE.CylinderGeometry(0.72, 0.92, 0.85, 20), 0, 0.86, 0));
  B["gold"].push(put(ring(1.02, 0.045, 40), 0, 1.32, 0, Math.PI / 2));
  /* 열람 테이블 4개 */
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.75;
    const tx = Math.cos(a) * 5.4, tz = Math.sin(a) * 5.4;
    B["wood"].push(put(new THREE.CylinderGeometry(1.05, 1.05, 0.12, 20), tx, 0.78, tz));
    B["brass"].push(put(new THREE.CylinderGeometry(0.16, 0.20, 0.72, 10), tx, 0.38, tz));
    B["cloth"].push(put(new THREE.BoxGeometry(0.46, 0.05, 0.34), tx + 0.28, 0.86, tz - 0.16, 0, 0.3, 0));
    for (const s of [-1, 1]) {
      B["wood"].push(put(new THREE.BoxGeometry(0.62, 0.10, 0.42), tx + Math.cos(a + 1.57) * 1.25 * s, 0.48, tz + Math.sin(a + 1.57) * 1.25 * s, 0, -a, 0));
    }
  }
  bakeGroup(base, B, mats, true);

  /* 중앙 홀로그램 구체 — 이중 링 + 코어 */
  const holo = new THREE.Mesh(new THREE.SphereGeometry(1.15, 24, 18), new THREE.MeshBasicMaterial({
    color: 0x9fd8ff, transparent: true, opacity: 0.20, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  holo.position.y = 2.75; base.add(holo);
  anim(base, holo, "pulse", { amp: 0.09, speed: 1.3 });
  const holoCore = new THREE.Mesh(new THREE.IcosahedronGeometry(0.52, 1), new THREE.MeshBasicMaterial({
    color: 0xd6f0ff, transparent: true, opacity: 0.75, wireframe: true,
  }));
  holoCore.position.y = 2.75; base.add(holoCore);
  anim(base, holoCore, "spin", { sp: 0.35 });
  anim(base, holoCore, "float", { amp: 0.10, speed: 1.1, ph: 0.4 });
  for (const [tilt, sp] of [[1.25, 0.5], [0.35, -0.35]]) {
    const m = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.022, 4, 56), new THREE.MeshBasicMaterial({
      color: 0xc8ecff, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    m.position.y = 2.75; m.rotation.x = tilt; m.userData.dynamic = true; base.add(m);
    anim(base, m, "spin", { sp });
  }
  const hl = new THREE.PointLight(0x9fd8ff, 45, 34, 2);
  hl.position.y = 2.9; base.add(hl);

  /* 떠다니는 룬 스크롤 8개 */
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.3;
    const scroll = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.72, 8), mats.cloth);
    scroll.rotation.z = Math.PI / 2;
    scroll.position.set(Math.cos(a) * 4.3, 1.8 + (i % 3) * 0.55, Math.sin(a) * 4.3);
    scroll.userData.dynamic = true;
    base.add(scroll);
    anim(base, scroll, "orbit", { cx: 0, cz: 0, r: 4.3, speed: 0.10 + (i % 3) * 0.03, ph: a, y: scroll.position.y });
    anim(base, scroll, "spinAxis", { axis: "y", sp: 0.8 });
    const g = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 5), glowMat(0x9fd8ff, 1.6));
    g.position.copy(scroll.position);
    base.add(g);
    anim(base, g, "orbit", { cx: 0, cz: 0, r: 4.3, speed: 0.10 + (i % 3) * 0.03, ph: a, y: scroll.position.y + 0.42 });
  }
  return 10.6;
}

/* ═══════════════════════════════════════════ 아티팩트 대장간 */
function forge(base, mats) {
  const B = bk();
  const R = rng(9241);
  /* 바닥 — 그을린 판석 */
  B["terrace"].push(put(new THREE.CylinderGeometry(8.6, 8.8, 0.22, 64), 0, 0.11, 0));
  B["gold"].push(put(ring(8.55, 0.045, 64), 0, 0.24, 0, Math.PI / 2));
  /* 화로 — 석조 돔 + 굴뚝 */
  B["stone"].push(put(new THREE.CylinderGeometry(3.0, 3.3, 1.5, 24), 0, 0.86, -3.4));
  B["stone"].push(put(new THREE.SphereGeometry(3.0, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.5), 0, 1.55, -3.4));
  B["iron"].push(put(new THREE.TorusGeometry(3.04, 0.10, 6, 32), 0, 1.58, -3.4, Math.PI / 2));
  B["stone"].push(put(new THREE.CylinderGeometry(1.15, 1.45, 4.2, 16), 1.9, 3.6, -4.6));
  B["iron"].push(put(new THREE.TorusGeometry(1.2, 0.10, 6, 18), 1.9, 5.62, -4.6, Math.PI / 2));
  /* 화구 — 앞쪽 입 */
  B["iron"].push(put(new THREE.BoxGeometry(2.4, 0.20, 1.4), 0, 1.90, -0.40, 0, 0, 0));
  B["brass"].push(put(new THREE.CylinderGeometry(0.85, 0.98, 0.44, 18, 1, true), 0, 1.30, -0.42, Math.PI / 2, 0, 0));
  B[G(0xff7a2c, 2.4)].push(put(new THREE.CircleGeometry(0.80, 20), 0, 1.30, -0.20, 0, 0, 0));
  /* 모루 */
  B["wood"].push(put(new THREE.CylinderGeometry(0.72, 0.82, 0.90, 12), 3.2, 0.56, 2.0));
  B["iron"].push(put(new THREE.BoxGeometry(1.75, 0.34, 0.62), 3.2, 1.20, 2.0, 0, 0.25, 0));
  B["iron"].push(put(new THREE.ConeGeometry(0.28, 1.05, 8), 4.24, 1.22, 2.16, 0, 0.25, Math.PI / 2));
  /* 공방 회전 룬 원 */
  B["brass"].push(put(ring(6.0, 0.05, 72), 0, 0.28, 0, Math.PI / 2));
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    B[G(0xffa050, 1.9)].push(put(new THREE.OctahedronGeometry(0.10, 0), Math.cos(a) * 6.0, 0.34, Math.sin(a) * 6.0, 0, R() * 3, 0));
  }
  /* 무기 걸이 */
  for (let i = 0; i < 3; i++) {
    const x = -5.4 + i * 0.85;
    B["iron"].push(put(new THREE.CylinderGeometry(0.09, 0.11, 2.6, 8), x, 1.42, 3.6));
    B["brass"].push(put(new THREE.SphereGeometry(0.14, 8, 6), x, 2.78, 3.6));
  }
  B["iron"].push(put(new THREE.BoxGeometry(3.4, 0.14, 0.22), -4.5, 2.62, 3.6));
  /* 잉곳 더미 */
  for (let i = 0; i < 7; i++) {
    const a = R() * 6.28, rr = 2.2 + R() * 1.6;
    B["goldBright"].push(put(new THREE.BoxGeometry(0.42, 0.16, 0.26), Math.cos(a) * rr, 0.30 + (i % 2) * 0.17, Math.sin(a) * rr - 1.2, 0, R() * 3, 0));
  }
  /* 물통 */
  B["wood"].push(put(new THREE.CylinderGeometry(0.85, 0.72, 1.0, 14, 1, true), -3.6, 0.72, -1.6));
  B["water"].push(put(new THREE.CircleGeometry(0.78, 18), -3.6, 1.16, -1.6, -Math.PI / 2));
  bakeGroup(base, B, mats, true);

  /* 화구 불꽃 */
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.95, 2.4, 14), glowMat(0xff7a2c, 3.2));
  flame.position.set(0, 1.9, -0.30); flame.userData.dynamic = true; base.add(flame);
  anim(base, flame, "flicker", { speed: 9, amp: 0.20 });
  const flame2 = new THREE.Mesh(new THREE.ConeGeometry(0.52, 1.6, 12), glowMat(0xffe9a8, 3.6));
  flame2.position.set(0, 2.0, -0.26); flame2.userData.dynamic = true; base.add(flame2);
  anim(base, flame2, "flicker", { speed: 13, amp: 0.16 });
  const fl = new THREE.PointLight(0xff8a44, 150, 52, 2);
  fl.position.set(0, 2.4, 0.9); base.add(fl);
  anim(base, fl, "flickerLight", { base: 110, amp: 28 });

  /* 불티 파티클 — 인스턴싱 (드로우콜 1) */
  const pGeo = new THREE.SphereGeometry(0.055, 6, 5);
  const pMat = new THREE.MeshBasicMaterial({ color: 0xffc069, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
  const PN = 90;
  const sparks = new THREE.InstancedMesh(pGeo, pMat, PN);
  const seeds = [];
  for (let i = 0; i < PN; i++) seeds.push({ a: Math.random() * 6.28, r: 0.3 + Math.random() * 1.1, sp: 0.6 + Math.random() * 1.4, ph: Math.random() * 6.28 });
  sparks.frustumCulled = false;
  base.add(sparks);
  base.userData.sparks = { mesh: sparks, seeds, m4: new THREE.Matrix4(), q: new THREE.Quaternion(), v: new THREE.Vector3(), s: new THREE.Vector3(1, 1, 1) };

  /* 회전 공방 — 떠 있는 공구 4개 */
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const tool = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.62, 0.12), mats.iron);
    tool.position.set(Math.cos(a) * 4.6, 2.1, Math.sin(a) * 4.6);
    tool.userData.dynamic = true;
    base.add(tool);
    anim(base, tool, "orbit", { cx: 0, cz: 0, r: 4.6, speed: 0.22, ph: a, y: 2.1 });
    anim(base, tool, "spinAxis", { axis: "x", sp: 0.9 });
  }
  return 8.8;
}

/* ═══════════════════════════════════════════ 수정 폭포 · 은하수 분수 광장 */
function cascade(base, mats) {
  const B = bk();
  const R = rng(6221);
  /* 광장 바닥 */
  B["terrace"].push(put(new THREE.CylinderGeometry(10.8, 11.0, 0.24, 88), 0, 0.12, 0));
  B["gold"].push(put(ring(10.75, 0.05, 88), 0, 0.25, 0, Math.PI / 2));
  B["brass"].push(put(ring(7.0, 0.035, 72), 0, 0.26, 0, Math.PI / 2));
  /* 은하수 별무리 바닥 — 나선 */
  for (let i = 0; i < 60; i++) {
    const t = i / 60;
    const a = t * Math.PI * 5.2;
    const rr = 1.6 + t * 7.6;
    B[G(i % 3 ? 0xbfe0ff : 0xffd6f0, 1.5)].push(put(new THREE.SphereGeometry(0.052, 5, 4), Math.cos(a) * rr, 0.28, Math.sin(a) * rr));
  }
  /* 절벽 — 뒤쪽을 감싸는 돌벽 + 수정 기둥 */
  for (let i = 0; i < 9; i++) {
    const a = Math.PI * 1.12 + (i / 8) * Math.PI * 0.76;
    const rr = 7.2 + R() * 1.8;
    const h = 4.2 + R() * 3.4;
    B["stone"].push(put(new THREE.DodecahedronGeometry(1.7 + R() * 1.1, 0), Math.cos(a) * rr, h * 0.40, Math.sin(a) * rr, R() * 0.4, R() * 3, R() * 0.4, 1.3, 1.7, 1.3));
    B["goldRock"].push(put(new THREE.ConeGeometry(0.5 + R() * 0.3, 1.6 + R(), 5), Math.cos(a) * rr, h * 0.92, Math.sin(a) * rr, R() * 0.5, R() * 3, R() * 0.5));
  }
  /* 수정 기둥 6개 — 발광 */
  const crysPts = [];
  for (let i = 0; i < 6; i++) {
    const a = Math.PI * 1.15 + (i / 6) * Math.PI * 0.70;
    const rr = 7.8 + (i % 2) * 1.2;
    const h = 3.4 + (i % 3) * 1.6;
    const x = Math.cos(a) * rr, z = Math.sin(a) * rr;
    crysPts.push([x, z, h]);
    B["crystal"].push(put(crystalShape(0.48 + (i % 2) * 0.18, h), x, h * 0.40, z, (R() - 0.5) * 0.18, R() * 3, (R() - 0.5) * 0.18));
    B[G(0x9fd8ff, 1.9)].push(put(new THREE.SphereGeometry(0.12, 6, 5), x, h * 0.94, z));
  }
  /* 물길 — 절벽 위에서 광장 분지로 흘러내리는 빛의 폭포 */
  const fallPts = [];
  for (let k = 0; k <= 16; k++) {
    const t = k / 16;
    const e = t * t;
    fallPts.push(new THREE.Vector3(Math.sin(t * Math.PI * 2) * 0.35, 7.1 - 6.5 * e, -6.6 + 2.6 * e));
  }
  const fallCurve = new THREE.CatmullRomCurve3(fallPts);
  B[G(0x9fe8ff, 1.5)].push(new THREE.TubeGeometry(fallCurve, 22, 0.42, 7, false));
  B[G(0xd8f4ff, 1.9)].push(new THREE.TubeGeometry(fallCurve, 22, 0.20, 6, false));
  /* 폭포 아래 물보라 고리 */
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    B[G(0xcdeaff, 1.5)].push(put(new THREE.SphereGeometry(0.13, 6, 5), Math.cos(a) * 1.6, 0.62, -4.0 + Math.sin(a) * 1.6));
  }
  /* 분지 */
  B["stone"].push(put(ring(3.2, 0.34, 48), 0, 0.34, -4.0, Math.PI / 2));
  const water = new THREE.Mesh(new THREE.CircleGeometry(3.05, 44), mats.water.clone());
  water.rotation.x = -Math.PI / 2;
  water.position.set(0, 0.42, -4.0);
  water.material.normalMap = mats.stone.normalMap;
  water.material.normalScale = new THREE.Vector2(0.4, 0.4);
  water.material.color = new THREE.Color(0x123a5c);
  water.material.emissive = new THREE.Color(0x1d5a86);
  water.material.emissiveIntensity = 0.85;
  water.material.envMapIntensity = 0.25;
  water.userData.dynamic = true;
  base.add(water);
  base.userData.water = water;
  /* 분수 물줄기 8개 (빛의 아치) */
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const pts = [];
    for (let k = 0; k <= 8; k++) {
      const t = k / 8;
      const rad = 1.2 + t * 2.4;
      pts.push(new THREE.Vector3(Math.cos(a) * rad, 1.0 + Math.sin(t * Math.PI) * 1.5 - t * 0.7, -4.0 + Math.sin(a) * rad));
    }
    B[G(0xbfe8ff, 1.15)].push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 10, 0.024, 4, false));
  }
  /* 벤치 4개 */
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.55;
    const bx = Math.cos(a) * 8.4, bz = Math.sin(a) * 8.4;
    B["marble"].push(put(new THREE.BoxGeometry(2.2, 0.14, 0.6), bx, 0.62, bz, 0, -a, 0));
    B["gold"].push(put(new THREE.BoxGeometry(2.3, 0.05, 0.66), bx, 0.71, bz, 0, -a, 0));
    B["marble"].push(put(new THREE.BoxGeometry(0.18, 0.34, 0.5), bx + Math.cos(a + 1.57) * 0.9, 0.44, bz + Math.sin(a + 1.57) * 0.9, 0, -a, 0));
  }
  bakeGroup(base, B, mats, true);
  /* 분지 위 떠오르는 빛 입자 — 인스턴싱 */
  const pGeo = new THREE.SphereGeometry(0.05, 5, 4);
  const pMat = new THREE.MeshBasicMaterial({ color: 0xcdeaff, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
  const PN = 70;
  const motes = new THREE.InstancedMesh(pGeo, pMat, PN);
  const seeds = [];
  for (let i = 0; i < PN; i++) seeds.push({ a: Math.random() * 6.28, r: 0.5 + Math.random() * 2.6, sp: 0.3 + Math.random() * 0.8, ph: Math.random() * 6.28 });
  motes.frustumCulled = false;
  base.add(motes);
  base.userData.motes = { mesh: motes, seeds, m4: new THREE.Matrix4(), q: new THREE.Quaternion(), v: new THREE.Vector3(), s: new THREE.Vector3(1, 1, 1), cy: 0.6, cz: -4.0 };
  const l = new THREE.PointLight(0xa8d8ff, 90, 46, 2);
  l.position.set(0, 3.2, -3.0); base.add(l);
  const l2 = new THREE.PointLight(0xbfe8ff, 30, 26, 2);
  l2.position.set(0, 1.2, -4.0); base.add(l2);
  return 11.2;
}

/* ═══════════════════════════════════════════ 결투 아레나 (v8 · 전투 구역)
   외곽 위성섬의 중심 — 12개 오벨리스크가 둘러싼 원형 투기장.
   가운데 보랏빛 룬 원이 돌고, 네 모서리 화로가 타오른다. */
function arena(base, mats) {
  const B = bk();
  const R = rng(9817);
  /* 바닥 — 2단 원형 투기장 */
  B["terrace"].push(put(new THREE.CylinderGeometry(15.0, 15.5, 0.34, 96), 0, 0.17, 0));
  B["brass"].push(put(ring(15.0, 0.07, 96), 0, 0.35, 0, Math.PI / 2));
  B["stone"].push(put(new THREE.CylinderGeometry(12.6, 12.8, 0.10, 96), 0, 0.39, 0));
  B["brass"].push(put(ring(12.6, 0.05, 96), 0, 0.45, 0, Math.PI / 2));
  B["brass"].push(put(ring(6.4, 0.04, 80), 0, 0.46, 0, Math.PI / 2));
  B["brass"].push(put(ring(2.2, 0.03, 64), 0, 0.46, 0, Math.PI / 2));

  /* 16갈래 룬 눈금 */
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const len = i % 4 === 0 ? 4.6 : 2.6;
    B["gold"].push(put(new THREE.BoxGeometry(0.07, 0.02, len), Math.cos(a) * (len / 2 + 3.2), 0.47, Math.sin(a) * (len / 2 + 3.2), 0, -a, 0));
  }

  /* 오벨리스크 12개 — 대리석 받침 + 청동 기둥 + 수정 끝 */
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + 0.26;
    const px = Math.cos(a) * 13.4, pz = Math.sin(a) * 13.4;
    B["marble"].push(put(new THREE.BoxGeometry(1.30, 0.55, 1.30), px, 0.60, pz, 0, -a, 0));
    B["bronze"].push(put(new THREE.CylinderGeometry(0.30, 0.42, 4.6, 4), px, 3.10, pz, 0, -a, 0));
    B["gold"].push(put(new THREE.TorusGeometry(0.38, 0.05, 4, 4), px, 5.30, pz, Math.PI / 2, 0, -a));
    B["crystalPink"].push(put(crystalShape(0.30, 1.5), px, 6.15, pz));
    B[G(0xc9a6ff, 1.5)].push(put(new THREE.OctahedronGeometry(0.16, 0), px, 6.35, pz, 0, R() * 3, 0));
  }

  /* 네 모서리 화로 */
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.8;
    const px = Math.cos(a) * 9.6, pz = Math.sin(a) * 9.6;
    B["bronze"].push(put(new THREE.CylinderGeometry(0.20, 0.30, 1.30, 8), px, 0.65, pz));
    B["brass"].push(put(lathe([[0.10, 0], [0.70, 0.10], [0.86, 0.42], [0.70, 0.46], [0.10, 0.40]], 18), px, 1.30, pz));
    B[G(0xffb066, 2.0)].push(put(new THREE.ConeGeometry(0.34, 0.95, 7), px, 2.05, pz));
    B[G(0xffe0a0, 2.6)].push(put(new THREE.ConeGeometry(0.18, 0.60, 6), px, 2.10, pz));
  }

  /* 깨진 아치 2기 */
  for (const s of [-1, 1]) {
    B["marble"].push(put(new THREE.TorusGeometry(4.0, 0.42, 8, 24, Math.PI * 0.78), s * 5.2, 4.4, -11.0, 0, 0, s * 0.35));
    B["marble"].push(put(new THREE.BoxGeometry(1.25, 4.4, 1.25), s * 8.6, 2.2, -11.0, 0, 0, 0));
    B["marble"].push(put(new THREE.BoxGeometry(1.25, 4.4, 1.25), s * 1.9, 2.2, -11.0));
  }

  /* 관중석 — 8개 돌 벤치 */
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.13;
    const px = Math.cos(a) * 17.6, pz = Math.sin(a) * 17.6;
    B["stone"].push(put(new THREE.BoxGeometry(3.6, 0.24, 1.10), px, 0.70, pz, 0, -a, 0));
    B["stone"].push(put(new THREE.BoxGeometry(3.6, 0.70, 0.28), px, 0.35, pz, 0, -a, 0));
  }

  /* 깃발 4기 */
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 1.55;
    const px = Math.cos(a) * 16.2, pz = Math.sin(a) * 16.2;
    B["iron"].push(put(new THREE.CylinderGeometry(0.07, 0.09, 6.2, 6), px, 3.1, pz));
    B["gold"].push(put(new THREE.SphereGeometry(0.13, 8, 6), px, 6.25, pz));
    B["cloth"].push(put(new THREE.PlaneGeometry(1.5, 1.05), px + Math.cos(a + 1.57) * 0.78, 5.35, pz + Math.sin(a + 1.57) * 0.78, 0, -a, 0));
  }

  bakeGroup(base, B, mats, true);

  /* 도는 룬 원반 (동적) */
  const rune = new THREE.Mesh(merge([
    put(ring(6.1, 0.035, 80), 0, 0, 0, Math.PI / 2),
    put(ring(4.9, 0.02, 72), 0, 0, 0, Math.PI / 2),
    ...[0, 1, 2, 3, 4, 5].map((i) => put(new THREE.BoxGeometry(0.10, 0.02, 2.2), Math.cos((i / 6) * Math.PI * 2) * 5.5, 0, Math.sin((i / 6) * Math.PI * 2) * 5.5, 0, -(i / 6) * Math.PI * 2, 0)),
  ]), mats.goldBright);
  rune.position.y = 0.50;
  rune.rotation.x = 0;
  base.add(rune);
  anim(base, rune, "spin", { sp: 0.16 });

  const halo = new THREE.Mesh(new THREE.RingGeometry(3.6, 6.2, 64), new THREE.MeshBasicMaterial({
    color: 0x9a6cff, transparent: true, opacity: 0.20, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  halo.rotation.x = -Math.PI / 2;
  halo.position.y = 0.52;
  base.add(halo);
  anim(base, halo, "pulse", { amp: 0.07, speed: 1.3 });
  const l = new THREE.PointLight(0xa678ff, 70, 34, 2);
  l.position.y = 3.0; base.add(l);
  anim(base, l, "flickerLight", { base: 70, amp: 26 });
  return 15.0;
}

/* ═══════════════════════════════════════════ 별빛 수련장 (v8)
   목재 마루 · 기와 지붕 · 나무 허수아비 3기 · 무기 걸이. */
function dojo(base, mats) {
  const B = bk();
  /* 마루 */
  B["wood"].push(put(new THREE.BoxGeometry(20.0, 0.42, 13.0), 0, 0.21, 0));
  for (let i = 0; i < 11; i++) {
    B["bronze"].push(put(new THREE.BoxGeometry(0.06, 0.02, 12.6), -9.4 + i * 1.88, 0.43, 0));
  }
  B["bronze"].push(put(new THREE.BoxGeometry(20.2, 0.10, 0.16), 0, 0.36, 6.45));
  B["bronze"].push(put(new THREE.BoxGeometry(20.2, 0.10, 0.16), 0, 0.36, -6.45));

  /* 지붕 기둥 4 + 기와 지붕 */
  for (const [px, pz] of [[-7.4, -3.4], [7.4, -3.4], [-7.4, 3.4], [7.4, 3.4]]) {
    B["wood"].push(put(new THREE.CylinderGeometry(0.24, 0.28, 5.6, 8), px, 3.0, pz));
    B["bronze"].push(put(new THREE.CylinderGeometry(0.34, 0.30, 0.16, 8), px, 0.52, pz));
  }
  B["roofTile"].push(put(new THREE.ConeGeometry(10.6, 2.5, 4, 1), 0, 7.0, 0, 0, Math.PI / 4, 0));
  B["roofTile"].push(put(new THREE.ConeGeometry(8.2, 1.1, 4, 1), 0, 8.3, 0, 0, Math.PI / 4, 0));
  B["gold"].push(put(new THREE.CylinderGeometry(0.12, 0.12, 0.20, 8), 0, 8.9, 0));
  B[G(0xffd79a, 1.8)].push(put(new THREE.SphereGeometry(0.20, 10, 8), 0, 9.1, 0));

  /* 허수아비 3기 — 나무 기둥 + 팔 + 짚 머리 + 과녁 */
  for (const [dx, dz] of [[-5.6, 4.6], [0.2, 5.0], [5.8, 4.4]]) {
    B["wood"].push(put(new THREE.CylinderGeometry(0.13, 0.16, 2.5, 7), dx, 1.65, dz));
    B["wood"].push(put(new THREE.CylinderGeometry(0.10, 0.10, 2.0, 6), dx, 2.35, dz, 0, 0, Math.PI / 2));
    B["bronze"].push(put(new THREE.SphereGeometry(0.32, 8, 6), dx, 2.95, dz));
    B["cloth"].push(put(new THREE.BoxGeometry(0.86, 1.15, 0.16), dx, 1.85, dz));
    B["redLacquer"].push(put(ring(0.30, 0.05, 20), dx, 1.95, dz + 0.10));
    B["redLacquer"].push(put(ring(0.16, 0.04, 16), dx, 1.95, dz + 0.10));
  }

  /* 무기 걸이 — 창 3 · 검 2 */
  B["wood"].push(put(new THREE.BoxGeometry(4.2, 0.18, 0.24), -6.8, 2.4, -4.9));
  B["wood"].push(put(new THREE.CylinderGeometry(0.10, 0.12, 2.2, 6), -8.4, 1.2, -4.9));
  B["wood"].push(put(new THREE.CylinderGeometry(0.10, 0.12, 2.2, 6), -5.2, 1.2, -4.9));
  for (let i = 0; i < 3; i++) {
    B["iron"].push(put(new THREE.CylinderGeometry(0.035, 0.035, 3.0, 5), -8.1 + i * 1.2, 2.6, -4.9, 0, 0, 0.10));
    B["iron"].push(put(new THREE.ConeGeometry(0.10, 0.42, 5), -8.1 + i * 1.2 + 0.15, 4.15, -4.9));
  }
  for (let i = 0; i < 2; i++) {
    B["gold"].push(put(new THREE.BoxGeometry(0.10, 1.4, 0.04), 6.0 + i * 1.3, 2.5, -4.9));
    B["bronze"].push(put(new THREE.BoxGeometry(0.52, 0.08, 0.10), 6.0 + i * 1.3, 1.78, -4.9));
  }

  /* 깃발 · 등롱 */
  for (const s of [-1, 1]) {
    B["wood"].push(put(new THREE.CylinderGeometry(0.09, 0.11, 6.4, 6), s * 9.6, 3.2, 5.8));
    B["cloth"].push(put(new THREE.PlaneGeometry(1.5, 3.0), s * 8.72, 4.4, 5.8, 0, Math.PI / 2, 0));
    B["gold"].push(put(new THREE.SphereGeometry(0.13, 8, 6), s * 9.6, 6.45, 5.8));
  }
  lantern(B, mats, -9.6, 1.3, 5.8, 1.5);
  lantern(B, mats, 9.6, 1.3, 5.8, 1.5);

  bakeGroup(base, B, mats, true);
  const l = new THREE.PointLight(0xffd79a, 46, 26, 2);
  l.position.set(0, 4.4, 0); base.add(l);
  return 10.2;
}

const BUILDERS = {
  altar, fountain, cafe, pavilion, atelier, deck: observatory, fire: campfire,
  crystal: crystalGarden, garden, pool, rune: runeCircle, rail: railTerrace,
  orrery, library, forge, cascade, plaza, arena, dojo,
};

export function buildStructure(kind, base, mats) {
  const fn = BUILDERS[kind] || garden;
  const r = fn(base, mats);
  return typeof r === "number" ? r : 3.4;
}
