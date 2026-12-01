/* ============================================================================
   창조자의 성소 3D — 성소 섬 아트 데코
   ----------------------------------------------------------------------------
   레퍼런스(심우주 황금 성소)의 큰 요소만 따로 모았다.
     · 황금 왕좌 · 금빛 정원수 군락 · 섬 아래 매달린 등불 · 외곽 황금 궤도 링
   정적인 조각은 planet 그룹에 그대로 붙여 bakePlanets 가 재질별로 합치고,
   도는 조각만 userData.spin 을 달아 따로 남긴다(드로우콜 절약).
   ============================================================================ */
import * as THREE from "three";
import { put, merge, addGardenTree, rng } from "./env.js";

const GLOW = (hex, i = 1.8) => `glow:${hex}:${i}`;

/* ─────────────────────────────────────────── 황금 왕좌 */
/** 제단 뒤편에 놓이는 첨탑형 황금 왕좌 (로컬 +z 가 정면) */
export function addThrone(buckets, mats, x, z, rotY = 0) {
  const gold = [], goldB = [], marble = [], cloth = [], glow = [];
  const P = (g, lx = 0, ly = 0, lz = 0, rx = 0, ry = 0, rz = 0) =>
    put(g, lx, ly, lz, rx, ry, rz);
  // 단 (2단)
  marble.push(P(new THREE.CylinderGeometry(2.70, 2.80, 0.30, 8), 0, 0.15, 0, 0, Math.PI / 8, 0));
  marble.push(P(new THREE.CylinderGeometry(2.10, 2.20, 0.24, 8), 0, 0.42, 0, 0, Math.PI / 8, 0));
  gold.push(P(new THREE.TorusGeometry(2.72, 0.035, 5, 8), 0, 0.30, 0, Math.PI / 2, 0, Math.PI / 8));
  gold.push(P(new THREE.TorusGeometry(2.12, 0.032, 5, 8), 0, 0.54, 0, Math.PI / 2, 0, Math.PI / 8));
  // 앞 계단
  for (let i = 0; i < 2; i++) {
    marble.push(P(new THREE.BoxGeometry(1.7 - i * 0.3, 0.14, 0.44), 0, 0.07 + i * 0.14, 2.9 - i * 0.42));
  }
  // 좌석
  marble.push(P(new THREE.BoxGeometry(1.85, 0.34, 1.30), 0, 0.86, 0.05));
  gold.push(P(new THREE.BoxGeometry(1.95, 0.07, 1.40), 0, 1.06, 0.05));
  cloth.push(P(new THREE.BoxGeometry(1.55, 0.14, 1.00), 0, 1.10, 0.10));
  // 등받이 — 위로 갈수록 좁아지는 판
  gold.push(P(new THREE.BoxGeometry(1.95, 2.30, 0.22), 0, 2.25, -0.60));
  gold.push(P(new THREE.BoxGeometry(1.35, 1.20, 0.20), 0, 3.55, -0.60));
  cloth.push(P(new THREE.BoxGeometry(1.25, 1.95, 0.10), 0, 2.25, -0.47));
  // 등받이 위 아치 + 왕관 첨탑
  gold.push(P(new THREE.TorusGeometry(0.66, 0.09, 5, 22, Math.PI), 0, 4.10, -0.58));
  for (const [sx, h, yy] of [[0, 1.10, 4.66], [-0.72, 0.72, 4.30], [0.72, 0.72, 4.30], [-1.10, 0.50, 3.95], [1.10, 0.50, 3.95]]) {
    gold.push(P(new THREE.ConeGeometry(0.13, h, 6), sx, yy, -0.58));
    glow.push(P(new THREE.OctahedronGeometry(0.055, 0), sx, yy + h * 0.5, -0.58));
  }
  // 팔걸이
  for (const sx of [-1, 1]) {
    gold.push(P(new THREE.BoxGeometry(0.20, 0.62, 0.90), sx * 1.02, 1.24, 0.05));
    gold.push(P(new THREE.SphereGeometry(0.15, 10, 8), sx * 1.02, 1.56, 0.46));
    gold.push(P(new THREE.CylinderGeometry(0.11, 0.15, 0.60, 8), sx * 1.02, 0.90, 0.44));
  }
  // 발치 별빛
  for (const sx of [-1, 1]) {
    glow.push(P(new THREE.SphereGeometry(0.10, 8, 6), sx * 1.68, 0.62, 2.20));
  }
  const off = (arr, key) => {
    if (!buckets[key]) buckets[key] = [];
    for (const g of arr) buckets[key].push(put(g, x, 0, z, 0, rotY, 0));
  };
  off(gold, "goldDim");
  off(goldB, "goldBright");
  off(marble, "marble");
  off(cloth, "cloth");
  off(glow, GLOW(0xffd89a, 2.0));
  return { height: 5.2, radius: 2.9 };
}

/* ─────────────────────────────────────────── 금빛 정원수 군락 */
/** 중앙 섬 제단 주위의 황금 나무·낮은 생울타리·불씨꽃 */
export function addGoldGrove(buckets, mats, def, opts = {}) {
  const R = rng(opts.seed || 913);
  const avoid = opts.avoid || [];
  const near = (x, z) => avoid.some(([ax, az, ar]) => Math.hypot(ax - x, az - z) < (ar || 5));
  const count = opts.count ?? 12;
  const hAt = opts.heightAt || (() => 0);
  /* 테라스 높이를 반영해 버켓에 옮겨 담는다 */
  const emit = (tmp, x, z) => {
    const dy = hAt(x, z);
    for (const k of Object.keys(tmp)) {
      if (!buckets[k]) buckets[k] = [];
      for (const g of tmp[k]) {
        if (dy) g.translate(0, dy, 0);
        buckets[k].push(g);
      }
    }
  };
  let placed = 0, guard = 0;
  while (placed < count && guard++ < 400) {
    const a = R() * Math.PI * 2;
    const rr = def.r * (0.36 + R() * 0.50);
    const x = Math.cos(a) * rr, z = Math.sin(a) * rr;
    if (near(x, z)) continue;
    const tmp = {};
    addGardenTree(tmp, x, z, 0.40 + R() * 0.36, mats, 4100 + placed * 23, "gold");
    emit(tmp, x, z);
    placed++;
  }
  // 낮은 금빛 생울타리 — 제단을 감싸는 잔잎 덩어리
  const hr = opts.hedgeR ?? def.r * 0.52;
  const n = opts.hedgeN ?? 26;
  for (let i = 0; i < n * 2; i++) {
    const a = (i / (n * 2)) * Math.PI * 2;
    const skip = opts.hedgeGap && Math.abs(((a + Math.PI / 2) % (Math.PI * 2)) - Math.PI) < (opts.hedgeGap ?? 0.3);
    if (skip) continue;
    const x = Math.cos(a) * hr * (1 + (R() - 0.5) * 0.05);
    const z = Math.sin(a) * hr * (1 + (R() - 0.5) * 0.05);
    const key = R() < 0.5 ? "leafGold" : "leafGold2";
    if (!buckets[key]) buckets[key] = [];
    const dy = hAt(x, z);
    for (let k = 0; k < 2; k++) {
      buckets[key].push(put(new THREE.IcosahedronGeometry(0.13 + R() * 0.10, 0),
        x + (R() - 0.5) * 0.22, 0.14 + dy + R() * 0.14, z + (R() - 0.5) * 0.22, R() * 3, R() * 3, R() * 3, 1.2, 0.8, 1.2));
    }
  }
  // 불씨꽃
  for (let i = 0; i < 18; i++) {
    const a = R() * Math.PI * 2, rr = def.r * (0.25 + R() * 0.55);
    const x = Math.cos(a) * rr, z = Math.sin(a) * rr;
    if (near(x, z)) continue;
    const k = GLOW(R() < 0.5 ? 0xffc46a : 0xffe2a8, 1.5);
    if (!buckets[k]) buckets[k] = [];
    buckets[k].push(put(new THREE.SphereGeometry(0.07 + R() * 0.05, 6, 5), x, 0.22 + hAt(x, z) + R() * 0.16, z));
  }
}

/* ─────────────────────────────────────────── 섬 아래 매달린 등불 */
export function addHangingLanterns(buckets, mats, def, opts = {}) {
  const R = rng(opts.seed || 512);
  const n = opts.n ?? 12;
  const hex = opts.hex ?? 0xffd08a;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + R() * 0.22;
    const rr = def.r * (0.88 + R() * 0.08);
    const drop = 2.0 + R() * 7.0;
    const x = Math.cos(a) * rr, z = Math.sin(a) * rr;
    const tipY = -1.4 - drop;
    if (!buckets.brass) buckets.brass = [];
    buckets.brass.push(put(new THREE.CylinderGeometry(0.026, 0.026, drop, 4), x, -1.4 - drop / 2, z));
    buckets.brass.push(put(new THREE.CylinderGeometry(0.13, 0.17, 0.09, 8), x, tipY - 0.06, z));
    buckets.brass.push(put(new THREE.CylinderGeometry(0.115, 0.115, 0.30, 6, 1, true), x, tipY - 0.26, z));
    buckets.brass.push(put(new THREE.ConeGeometry(0.20, 0.22, 8), x, tipY - 0.50, z));
    const gk = GLOW(hex, 2.4);
    if (!buckets[gk]) buckets[gk] = [];
    buckets[gk].push(put(new THREE.SphereGeometry(0.20, 10, 8), x, tipY - 0.26, z));
  }
}

/* ─────────────────────────────────────────── 외곽 황금 궤도 링 */
/** 섬을 크게 감싸며 도는 금빛 링 + 구슬 (레퍼런스의 발광 궤도) */
export function makeOrbitRing(def, mats, opts = {}) {
  const scale = opts.scale ?? 1.16;
  const r = def.r * scale;
  const tilt = opts.tilt ?? 0.10;
  const color = opts.color ?? 0xffcf7a;
  const geos = [];
  geos.push(put(new THREE.TorusGeometry(r, 0.10, 4, 72), 0, 0, 0, Math.PI / 2));
  geos.push(put(new THREE.TorusGeometry(r + 0.34, 0.035, 3, 72), 0, 0, 0, Math.PI / 2));
  const beads = opts.beads ?? 16;
  for (let i = 0; i < beads; i++) {
    const a = (i / beads) * Math.PI * 2;
    const s = 0.10 + (i % 3) * 0.02;
    geos.push(put(new THREE.SphereGeometry(s, 6, 4), Math.cos(a) * r, 0, Math.sin(a) * r));
  }
  const group = new THREE.Group();
  const mesh = new THREE.Mesh(merge(geos), mats.goldBright);
  mesh.castShadow = false;
  group.add(mesh);
  group.position.y = opts.y ?? -0.6;
  group.rotation.z = tilt;
  group.userData.spin = opts.spin ?? 0.045;
  return group;
}

/* ─────────────────────────────────────────── 황금 난간 링 (섬 테두리) */
export function addRimBalustrade(buckets, mats, def, opts = {}) {
  const n = opts.n ?? 22;
  const y = opts.y ?? 0.0;
  const r = def.r * 0.955;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const a2 = ((i + 1) / n) * Math.PI * 2;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    const x2 = Math.cos(a2) * r, z2 = Math.sin(a2) * r;
    if (!buckets.brass) buckets.brass = [];
    buckets.brass.push(put(new THREE.CylinderGeometry(0.055, 0.075, 1.15, 6), x, y + 0.58, z));
    buckets.brass.push(put(new THREE.SphereGeometry(0.095, 8, 6), x, y + 1.20, z));
    if (!buckets.goldDim) buckets.goldDim = [];
    const len = Math.hypot(x2 - x, z2 - z);
    buckets.goldDim.push(put(new THREE.CylinderGeometry(0.016, 0.016, len, 4),
      (x + x2) / 2, y + 1.06, (z + z2) / 2, 0, -Math.atan2(z2 - z, x2 - x), -Math.PI / 2));
  }
}
