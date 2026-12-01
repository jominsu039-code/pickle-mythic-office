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

const BUILDERS = {
  altar, fountain, cafe, pavilion, atelier, deck: observatory, fire: campfire,
  crystal: crystalGarden, garden, pool, rune: runeCircle, rail: railTerrace,
};

export function buildStructure(kind, base, mats) {
  const fn = BUILDERS[kind] || garden;
  const r = fn(base, mats);
  return typeof r === "number" ? r : 3.4;
}
