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

/* ═══════════════════════════════════════════ 성좌 회의 제단 */
function altar(base, mats) {
  const B = bk();
  steps(B, mats.marble, 5.9, 4.3, 3, 0.30);
  // 상단 금장 판
  B["gold"].push(put(new THREE.CylinderGeometry(4.28, 4.34, 0.10, 48), 0, 0.95, 0));
  B["marble"].push(put(new THREE.CylinderGeometry(4.12, 4.12, 0.16, 48), 0, 1.06, 0));
  // 계단 가장자리 금테
  for (const r of [5.92, 5.24, 4.34]) B["gold"].push(put(ring(r, 0.028, 56), 0, 0.905, 0, Math.PI / 2));
  // 중앙 룬 원반
  B["gold"].push(put(new THREE.CylinderGeometry(2.05, 2.05, 0.03, 40), 0, 1.15, 0));
  B["brass"].push(put(ring(2.20, 0.05, 44), 0, 1.16, 0, Math.PI / 2));
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    B["gold"].push(put(new THREE.BoxGeometry(0.09, 0.02, 0.30), Math.cos(a) * 2.38, 1.16, Math.sin(a) * 2.38, 0, -a, 0));
  }
  B["gold"].push(put(ring(2.62, 0.045, 48), 0, 1.16, 0, Math.PI / 2));
  B["gold"].push(put(ring(2.35, 0.035, 48), 0, 1.16, 0, Math.PI / 2));
  // 중앙 기둥 + 발광 구체 + 아미랄리 링 3겹
  B["gold"].push(put(lathe([[0.00, 0], [0.34, 0.02], [0.28, 0.10], [0.12, 0.26], [0.10, 1.55], [0.16, 1.62], [0.10, 1.70], [0.00, 1.72]], 20), 0, 1.14, 0));
  B["brass"].push(put(new THREE.SphereGeometry(0.30, 18, 14), 0, 3.22, 0));
  B[G(0xffe8bc, 1.5)].push(put(new THREE.SphereGeometry(0.17, 14, 12), 0, 3.22, 0));
  const rings = [];
  for (let i = 0; i < 3; i++) {
    const g = put(ring(1.32 + i * 0.36, 0.035, 56), 0, 3.15, 0, i === 0 ? 0.35 : i === 1 ? -0.5 : 1.1, i * 1.1, i === 2 ? 0.6 : 0);
    B["gold"].push(g);
    rings.push(g);
  }
  // 바깥 기둥 8개 + 등롱
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2;
    const px = Math.cos(a) * 6.55, pz = Math.sin(a) * 6.55;
    B["marble"].push(put(new THREE.CylinderGeometry(0.24, 0.30, 3.1, 12), px, 1.55, pz));
    B["gold"].push(put(new THREE.CylinderGeometry(0.34, 0.30, 0.16, 12), px, 3.14, pz));
    B["gold"].push(put(new THREE.CylinderGeometry(0.30, 0.26, 0.14, 12), px, 0.10, pz));
    lantern(B, mats, px, 3.34, pz, 1.25);
  }
  // 회의용 반원 벤치 (안쪽)
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.75;
    const bx = Math.cos(a) * 3.85, bz = Math.sin(a) * 3.85;
    B["marble"].push(put(new THREE.BoxGeometry(1.35, 0.14, 0.50), bx, 1.30, bz, 0, -a, 0));
    B["gold"].push(put(new THREE.BoxGeometry(1.40, 0.05, 0.55), bx, 1.38, bz, 0, -a, 0));
    for (const s2 of [-1, 1]) {
      B["marble"].push(put(new THREE.BoxGeometry(0.16, 0.26, 0.44), bx + Math.cos(a + 1.57) * 0.5 * s2, 1.16, bz + Math.sin(a + 1.57) * 0.5 * s2, 0, -a, 0));
    }
  }
  // 바닥 룬 링
  const runeGeo = [];
  for (let i = 0; i < 3; i++) {
    runeGeo.push(put(new THREE.RingGeometry(7.4 + i * 1.5, 7.62 + i * 1.5, 96), 0, 0.045 + i * 0.002, 0, -Math.PI / 2));
  }
  base.userData.rune = new THREE.Mesh(merge(runeGeo), new THREE.MeshBasicMaterial({
    color: 0xffd79a, transparent: true, opacity: 0.42, side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  base.add(base.userData.rune);
  const l = new THREE.PointLight(0xffd27a, 22, 30, 2);
  l.position.y = 3.4; base.add(l);
  bakeGroup(base, B, mats, true);
  return 6.9;
}

/* ═══════════════════════════════════════════ 별빛 분수대 */
function fountain(base, mats) {
  const B = bk();
  // 1단 수반
  B["marble"].push(put(lathe([[2.9, 0], [2.95, 0.10], [3.0, 0.55], [2.92, 0.62], [2.70, 0.58], [2.66, 0.12], [2.66, 0]], 40), 0, 0, 0));
  B["gold"].push(put(ring(2.96, 0.055, 52), 0, 0.60, 0, Math.PI / 2));
  // 기둥 + 2단 수반
  B["marble"].push(put(lathe([[0.34, 0.05], [0.40, 0.30], [0.30, 0.55], [0.26, 1.10], [0.36, 1.28], [0.24, 1.40], [0.24, 1.55]], 24), 0, 0, 0));
  B["marble"].push(put(lathe([[1.35, 1.52], [1.42, 1.60], [1.46, 1.86], [1.36, 1.92], [1.16, 1.88], [1.14, 1.58], [1.14, 1.52]], 32), 0, 0, 0));
  B["gold"].push(put(ring(1.44, 0.038, 40), 0, 1.90, 0, Math.PI / 2));
  // 꼭대기 별
  B["brass"].push(put(new THREE.OctahedronGeometry(0.34, 0), 0, 2.28, 0));
  B[G(0x9ff5cf, 1.6)].push(put(new THREE.SphereGeometry(0.20, 14, 12), 0, 2.28, 0));
  // 수면
  const water = new THREE.Mesh(new THREE.CircleGeometry(2.68, 48), mats.water.clone());
  water.rotation.x = -Math.PI / 2;
  water.position.y = 0.44;
  water.material.normalMap = mats.stone.normalMap;
  water.material.normalScale = new THREE.Vector2(0.35, 0.35);
  water.userData.dynamic = true;
  base.add(water);
  base.userData.water = water;
  // 물줄기 아크
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.7;
    const pts = [];
    for (let k = 0; k <= 8; k++) {
      const t = k / 8;
      const rad = 1.18 + t * 1.48;
      pts.push(new THREE.Vector3(
        Math.cos(a) * rad,
        1.86 + Math.sin(t * Math.PI) * 0.52 - t * 1.42,
        Math.sin(a) * rad
      ));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    B["water"].push(new THREE.TubeGeometry(curve, 10, 0.022, 4, false));
  }
  // 연꽃 · 별빛
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + 0.4, rr = 1.5 + (i % 3) * 0.35;
    B["leafA"].push(put(new THREE.CylinderGeometry(0.28, 0.28, 0.03, 12), Math.cos(a) * rr, 0.46, Math.sin(a) * rr, 0, 0, 0, 1, 1, 1));
    if (i % 2 === 0) B["leafC"].push(put(new THREE.SphereGeometry(0.14, 8, 6), Math.cos(a) * rr, 0.54, Math.sin(a) * rr, 0, 0, 0, 1, 0.6, 1));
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

/* ═══════════════════════════════════════════ 달빛 누각 */
function pavilion(base, mats) {
  const B = bk();
  // 기단 + 계단
  B["marble"].push(put(new THREE.CylinderGeometry(3.5, 3.62, 0.42, 8), 0, 0.21, 0, 0, Math.PI / 8, 0));
  B["marble"].push(put(new THREE.CylinderGeometry(3.1, 3.16, 0.16, 8), 0, 0.50, 0, 0, Math.PI / 8, 0));
  for (let i = 0; i < 3; i++) {
    B["marble"].push(put(new THREE.BoxGeometry(1.5 - i * 0.24, 0.14, 0.42), 0, 0.07 + i * 0.14, 3.55 - i * 0.42));
  }
  // 붉은 기둥 8개
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const px = Math.cos(a) * 2.55, pz = Math.sin(a) * 2.55;
    B["redLacquer"].push(put(new THREE.CylinderGeometry(0.15, 0.17, 3.0, 10), px, 2.05, pz));
    B["gold"].push(put(new THREE.CylinderGeometry(0.19, 0.17, 0.10, 10), px, 0.62, pz));
    B["gold"].push(put(new THREE.CylinderGeometry(0.20, 0.16, 0.12, 10), px, 3.56, pz));
    // 처마 밑 흔들리는 등롱
    B["brass"].push(put(new THREE.CylinderGeometry(0.008, 0.008, 0.34, 4), px * 0.92, 3.32, pz * 0.92));
    B[G(0xffc98a, 1.9)].push(put(new THREE.SphereGeometry(0.12, 9, 7), px * 0.92, 3.12, pz * 0.92));
  }
  // 곡선 처마 기와지붕 (위로 젖혀지는 라테 곡선)
  const roof = lathe([
    [3.62, 0.00], [3.44, 0.16], [3.10, 0.34], [2.62, 0.54], [2.06, 0.70],
    [1.48, 0.82], [0.92, 0.90], [0.40, 0.95], [0.0, 0.97],
  ], 44);
  B["roofTile"].push(put(roof, 0, 3.60, 0));
  // 지붕 골 (8줄) + 마루 기와
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    for (let k = 0; k < 5; k++) {
      const t = k / 4;
      const r = 3.5 - t * 3.2;
      const y = 3.62 + Math.pow(t, 1.35) * 0.86;
      B["roofTile"].push(put(new THREE.SphereGeometry(0.10, 6, 5), Math.cos(a) * r * 1.02, y + 0.04, Math.sin(a) * r * 1.02, 0, -a, 0, 1, 0.5, 1.6));
    }
    // 처마 끝 솟은 장식
    B["gold"].push(put(new THREE.ConeGeometry(0.09, 0.34, 6), Math.cos(a) * 3.5, 3.74, Math.sin(a) * 3.5, Math.cos(a) * -0.5, 0, Math.sin(a) * 0.5));
  }
  // 꼭대기 보주
  B["gold"].push(put(new THREE.SphereGeometry(0.22, 14, 10), 0, 4.70, 0));
  B["gold"].push(put(new THREE.ConeGeometry(0.13, 0.38, 8), 0, 4.98, 0));
  // 내부 바닥
  B["wood"].push(put(new THREE.CylinderGeometry(2.4, 2.4, 0.10, 24), 0, 0.60, 0));
  const l = new THREE.PointLight(0xffb977, 12, 14, 2);
  l.position.set(0, 2.4, 0); base.add(l);
  bakeGroup(base, B, mats, true);
  return 3.9;
}

/* ═══════════════════════════════════════════ 크리스탈 아틀리에 */
function atelier(base, mats) {
  const B = bk();
  const R = rng(311);
  // 작업대
  B["wood"].push(put(new THREE.BoxGeometry(4.6, 0.18, 2.2), 0, 1.00, 0));
  for (const dx of [-2.0, 2.0]) {
    B["wood"].push(put(new THREE.BoxGeometry(0.20, 0.92, 1.9), dx, 0.46, 0));
    B["wood"].push(put(new THREE.BoxGeometry(0.26, 0.10, 2.0), dx, 0.05, 0));
  }
  // 도구 · 미니어처 조각
  B["marble"].push(put(new THREE.SphereGeometry(0.30, 12, 10), -1.2, 1.28, 0.2, 0, 0, 0, 1, 1.25, 1));
  B["marble"].push(put(new THREE.SphereGeometry(0.16, 10, 8), -1.2, 1.62, 0.2, 0, 0, 0, 1, 1.3, 1));
  B["brass"].push(put(new THREE.CylinderGeometry(0.03, 0.04, 0.7, 6), 0.4, 1.44, 0.3, 0, 0, 0.5));
  B["cloth"].push(put(new THREE.CylinderGeometry(0.16, 0.18, 0.12, 10), 1.5, 1.15, -0.2));
  // 램프
  B["brass"].push(put(new THREE.CylinderGeometry(0.035, 0.045, 0.9, 6), 2.4, 1.55, -0.7, 0, 0, 0.3));
  B[G(0xffd0a0, 2.0)].push(put(new THREE.SphereGeometry(0.16, 12, 10), 2.65, 1.95, -0.7));
  B["brass"].push(put(new THREE.ConeGeometry(0.26, 0.24, 10, 1, true), 2.65, 2.10, -0.7));
  // 수정 군집은 별도 재질(투명) → 직접 메시
  const crys = [];
  for (let i = 0; i < 9; i++) {
    const a = R() * Math.PI * 2, rr = 1.9 + R() * 1.6;
    const hh = 1.0 + R() * 2.0;
    const w = 0.22 + R() * 0.16;
    crys.push(put(crystalShape(w, hh), Math.cos(a) * rr, hh * 0.34, Math.sin(a) * rr, (R() - 0.5) * 0.30, R() * 3, (R() - 0.5) * 0.30));
  }
  // 받침 바위
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    B["stone"].push(put(new THREE.IcosahedronGeometry(0.75 + R() * 0.3, 1), Math.cos(a) * 2.6, 0.28, Math.sin(a) * 2.6, R(), R() * 3, R(), 1, 0.62, 1));
  }
  bakeGroup(base, B, mats, true);
  const crystal = new THREE.Mesh(merge(crys), mats.crystal);
  crystal.castShadow = false;
  base.add(crystal);
  const l = new THREE.PointLight(0xc9b6ff, 12, 16, 2);
  l.position.set(0, 2.4, 0); base.add(l);
  return 3.6;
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
  // 낮은 생울타리 (둥근 덩어리 연속)
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    B["leafB"].push(put(new THREE.SphereGeometry(0.42, 8, 6), Math.cos(a) * 2.75, 0.26, Math.sin(a) * 2.75, 0, 0, 0, 1.25, 0.72, 1.25));
  }
  // 화단 안 꽃
  for (let i = 0; i < 22; i++) {
    const a = R() * 6.28, rr = 0.5 + R() * 1.9;
    B["leafC"].push(put(new THREE.SphereGeometry(0.13 + R() * 0.05, 6, 5), Math.cos(a) * rr, 0.20 + R() * 0.1, Math.sin(a) * rr, 0, 0, 0, 1, 0.85, 1));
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
