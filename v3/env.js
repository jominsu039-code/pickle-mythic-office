/* ============================================================================
   창조자의 성소 3D — 환경 (절차 PBR 텍스처 · 정원수 · 바위 · 시설)
   ----------------------------------------------------------------------------
   · 바닥·대리석·돌길·목재·금속에 Normal / Roughness / AO 를 절차 생성해 적용
   · 나무 = 굽은 줄기 + 여러 겹 잎 클러스터 · 바위 = 다층 노이즈 스컬프팅 + 이끼
   · 시설 = 다단 계단·아미랄리 링·2단 수반·파라솔·천체망원경·다면체 수정·곡선 누각
   ============================================================================ */
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

/* ─────────────────────────────────────────── 결정적 난수 */
export function rng(seed = 1) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

/* ─────────────────────────────────────────── 값 노이즈 (텍스처용) */
function vnoise2(x, y, seed) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const h = (a, b) => {
    let n = (a * 374761393 + b * 668265263 + seed * 1442695040) | 0;
    n = (n ^ (n >> 13)) * 1274126177;
    return ((n ^ (n >> 16)) & 0x7fffffff) / 0x7fffffff;
  };
  const a = h(ix, iy), b = h(ix + 1, iy), c = h(ix, iy + 1), d = h(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}
function fbm2(x, y, oct = 4, seed = 7) {
  let v = 0, amp = 0.5, f = 1;
  for (let i = 0; i < oct; i++) { v += amp * vnoise2(x * f, y * f, seed + i * 31); f *= 2.03; amp *= 0.5; }
  return v;
}

/* ─────────────────────────────────────────── 캔버스 유틸 */
function canvas(size) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  return c;
}
function toTex(c, { repeat = 1, srgb = false } = {}) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
/** 높이맵(Float32) → 노멀맵 */
function normalFromHeight(h, size, strength = 2.0) {
  const c = canvas(size), x = c.getContext("2d");
  const img = x.createImageData(size, size);
  const at = (i, j) => h[((j + size) % size) * size + ((i + size) % size)];
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const dx = (at(i + 1, j) - at(i - 1, j)) * strength;
      const dy = (at(i, j + 1) - at(i, j - 1)) * strength;
      const nx = -dx, ny = -dy, nz = 1;
      const len = Math.hypot(nx, ny, nz);
      const k = (j * size + i) * 4;
      img.data[k] = ((nx / len) * 0.5 + 0.5) * 255;
      img.data[k + 1] = ((ny / len) * 0.5 + 0.5) * 255;
      img.data[k + 2] = ((nz / len) * 0.5 + 0.5) * 255;
      img.data[k + 3] = 255;
    }
  }
  x.putImageData(img, 0, 0);
  return c;
}
function grayCanvas(fn, size) {
  const c = canvas(size), x = c.getContext("2d");
  const img = x.createImageData(size, size);
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const v = Math.max(0, Math.min(255, fn(i / size, j / size, i, j)));
      const k = (j * size + i) * 4;
      img.data[k] = img.data[k + 1] = img.data[k + 2] = v;
      img.data[k + 3] = 255;
    }
  }
  x.putImageData(img, 0, 0);
  return c;
}

/* ═══════════════════════════════════════════ PBR 텍스처 세트 */
const SZ = 256;

/** 흙·이끼 지면 */
export function groundMaps(baseHex = 0xb3a48a) {
  const base = new THREE.Color(baseHex);
  const h = new Float32Array(SZ * SZ);
  for (let j = 0; j < SZ; j++) {
    for (let i = 0; i < SZ; i++) {
      const u = i / SZ, v = j / SZ;
      h[j * SZ + i] = fbm2(u * 9, v * 9, 4, 3) * 0.7 + fbm2(u * 34, v * 34, 3, 11) * 0.3;
    }
  }
  const col = canvas(SZ), cx = col.getContext("2d");
  const img = cx.createImageData(SZ, SZ);
  for (let j = 0; j < SZ; j++) {
    for (let i = 0; i < SZ; i++) {
      const u = i / SZ, v = j / SZ;
      const n = h[j * SZ + i];
      const patch = fbm2(u * 3.2, v * 3.2, 3, 21);
      const grain = vnoise2(u * 190, v * 190, 5) * 0.5 + vnoise2(u * 90, v * 90, 9) * 0.5;
      const shade = 0.62 + n * 0.5 + grain * 0.16;
      const moss = Math.max(0, (patch - 0.52) * 2.4);
      const r = base.r * shade * 255 * (1 - moss * 0.45) + moss * 54;
      const g = base.g * shade * 255 * (1 - moss * 0.15) + moss * 74;
      const b = base.b * shade * 255 * (1 - moss * 0.35) + moss * 34;
      const k = (j * SZ + i) * 4;
      img.data[k] = Math.min(255, r);
      img.data[k + 1] = Math.min(255, g);
      img.data[k + 2] = Math.min(255, b);
      img.data[k + 3] = 255;
    }
  }
  cx.putImageData(img, 0, 0);
  const rough = grayCanvas((u, v, i, j) => 150 + (1 - h[j * SZ + i]) * 80 + vnoise2(u * 60, v * 60, 13) * 24, SZ);
  const ao = grayCanvas((u, v, i, j) => 170 + h[j * SZ + i] * 85, SZ);
  return {
    map: toTex(col, { repeat: 7, srgb: true }),
    normalMap: toTex(normalFromHeight(h, SZ, 1.6), { repeat: 7 }),
    roughnessMap: toTex(rough, { repeat: 7 }),
    aoMap: toTex(ao, { repeat: 7 }),
  };
}

/** 대리석 (제단·계단) */
export function marbleMaps(hex = 0xf1e6d4) {
  const base = new THREE.Color(hex);
  const h = new Float32Array(SZ * SZ);
  for (let j = 0; j < SZ; j++) {
    for (let i = 0; i < SZ; i++) {
      const u = i / SZ, v = j / SZ;
      h[j * SZ + i] = fbm2(u * 6, v * 6, 3, 41) * 0.8 + vnoise2(u * 150, v * 150, 43) * 0.2;
    }
  }
  const col = canvas(SZ), cx = col.getContext("2d");
  const img = cx.createImageData(SZ, SZ);
  for (let j = 0; j < SZ; j++) {
    for (let i = 0; i < SZ; i++) {
      const u = i / SZ, v = j / SZ;
      // 결: 사인파 + 노이즈로 흐르는 무늬
      const vein = Math.abs(Math.sin((u * 3 + v * 1.7 + fbm2(u * 4, v * 4, 3, 47) * 2.2) * Math.PI));
      const vv = Math.pow(1 - vein, 9);
      const shade = 0.93 + h[j * SZ + i] * 0.10 - vv * 0.30;
      const k = (j * SZ + i) * 4;
      img.data[k] = base.r * 255 * shade;
      img.data[k + 1] = base.g * 255 * shade;
      img.data[k + 2] = base.b * 255 * shade * 0.995;
      img.data[k + 3] = 255;
    }
  }
  cx.putImageData(img, 0, 0);
  const rough = grayCanvas((u, v, i, j) => 42 + h[j * SZ + i] * 46, SZ);
  return {
    map: toTex(col, { repeat: 1, srgb: true }),
    normalMap: toTex(normalFromHeight(h, SZ, 0.5), { repeat: 1 }),
    roughnessMap: toTex(rough, { repeat: 1 }),
  };
}

/** 판석 · 돌길 */
export function flagstoneMaps(hex = 0x7a7466) {
  const base = new THREE.Color(hex);
  const R = rng(97);
  // 보로노이 느낌의 판석 격자
  const cell = 9;
  const pts = [];
  for (let j = 0; j < cell; j++) for (let i = 0; i < cell; i++) pts.push([(i + R() * 0.7) / cell, (j + R() * 0.7) / cell, R()]);
  const h = new Float32Array(SZ * SZ);
  const stoneId = new Int16Array(SZ * SZ);
  for (let j = 0; j < SZ; j++) {
    for (let i = 0; i < SZ; i++) {
      const u = i / SZ, v = j / SZ;
      let d1 = 9, d2 = 9, id = 0;
      for (let k = 0; k < pts.length; k++) {
        let dx = Math.abs(u - pts[k][0]); dx = Math.min(dx, 1 - dx);
        let dy = Math.abs(v - pts[k][1]); dy = Math.min(dy, 1 - dy);
        const d = Math.hypot(dx, dy);
        if (d < d1) { d2 = d1; d1 = d; id = k; } else if (d < d2) d2 = d;
      }
      const edge = Math.min(1, (d2 - d1) * 34);
      const bump = fbm2(u * 40, v * 40, 3, 61) * 0.5;
      h[j * SZ + i] = edge * 0.75 + bump * 0.35;
      stoneId[j * SZ + i] = id;
    }
  }
  const col = canvas(SZ), cx = col.getContext("2d");
  const img = cx.createImageData(SZ, SZ);
  for (let j = 0; j < SZ; j++) {
    for (let i = 0; i < SZ; i++) {
      const u = i / SZ, v = j / SZ;
      const id = stoneId[j * SZ + i];
      const tone = 0.78 + pts[id][2] * 0.34;
      const grain = vnoise2(u * 120, v * 120, 71) * 0.14 + fbm2(u * 18, v * 18, 3, 73) * 0.18;
      const shade = Math.min(1.0, h[j * SZ + i] * 0.5 + 0.5) * tone + grain - 0.1;
      const k = (j * SZ + i) * 4;
      img.data[k] = Math.min(255, base.r * 255 * shade);
      img.data[k + 1] = Math.min(255, base.g * 255 * shade);
      img.data[k + 2] = Math.min(255, base.b * 255 * shade);
      img.data[k + 3] = 255;
    }
  }
  cx.putImageData(img, 0, 0);
  const rough = grayCanvas((u, v, i, j) => 190 - h[j * SZ + i] * 40, SZ);
  return {
    map: toTex(col, { repeat: 3, srgb: true }),
    normalMap: toTex(normalFromHeight(h, SZ, 3.2), { repeat: 3 }),
    roughnessMap: toTex(rough, { repeat: 3 }),
  };
}

/** 목재 데크 */
export function woodMaps(hex = 0x9c7248) {
  const base = new THREE.Color(hex);
  const h = new Float32Array(SZ * SZ);
  for (let j = 0; j < SZ; j++) {
    for (let i = 0; i < SZ; i++) {
      const u = i / SZ, v = j / SZ;
      const plank = Math.floor(v * 8);
      const seam = Math.abs(((v * 8) % 1) - 0.5) > 0.47 ? 1 : 0;
      h[j * SZ + i] = (0.5 + fbm2(u * 5 + plank * 3.1, v * 40, 3, 83) * 0.5) * (1 - seam * 0.85);
    }
  }
  const col = canvas(SZ), cx = col.getContext("2d");
  const img = cx.createImageData(SZ, SZ);
  for (let j = 0; j < SZ; j++) {
    for (let i = 0; i < SZ; i++) {
      const u = i / SZ, v = j / SZ;
      const plank = Math.floor(v * 8);
      const tone = 0.82 + ((plank * 37) % 11) / 40;
      const grain = fbm2(u * 3 + plank * 5, v * 60, 4, 89);
      const shade = (0.72 + grain * 0.5) * tone;
      const k = (j * SZ + i) * 4;
      img.data[k] = Math.min(255, base.r * 255 * shade);
      img.data[k + 1] = Math.min(255, base.g * 255 * shade);
      img.data[k + 2] = Math.min(255, base.b * 255 * shade);
      img.data[k + 3] = 255;
    }
  }
  cx.putImageData(img, 0, 0);
  const rough = grayCanvas((u, v, i2, j2) => 140 + h[j2 * SZ + i2] * 60, SZ);
  return {
    map: toTex(col, { repeat: 2, srgb: true }),
    normalMap: toTex(normalFromHeight(h, SZ, 1.4), { repeat: 2 }),
    roughnessMap: toTex(rough, { repeat: 2 }),
  };
}

/** 금속 (금·황동) — 미세 브러시 결 */
export function metalMaps(hex = 0xd8b26a) {
  const base = new THREE.Color(hex);
  const h = new Float32Array(SZ * SZ);
  for (let j = 0; j < SZ; j++) {
    for (let i = 0; i < SZ; i++) {
      const u = i / SZ, v = j / SZ;
      h[j * SZ + i] = fbm2(u * 220, v * 6, 3, 101) * 0.7 + vnoise2(u * 300, v * 40, 103) * 0.3;
    }
  }
  const col = canvas(SZ), cx = col.getContext("2d");
  const img = cx.createImageData(SZ, SZ);
  for (let j = 0; j < SZ; j++) {
    for (let i = 0; i < SZ; i++) {
      const n = h[j * SZ + i];
      const shade = 0.86 + n * 0.26;
      const k = (j * SZ + i) * 4;
      img.data[k] = Math.min(255, base.r * 255 * shade);
      img.data[k + 1] = Math.min(255, base.g * 255 * shade);
      img.data[k + 2] = Math.min(255, base.b * 255 * shade);
      img.data[k + 3] = 255;
    }
  }
  cx.putImageData(img, 0, 0);
  return {
    map: toTex(col, { repeat: 2, srgb: true }),
    normalMap: toTex(normalFromHeight(h, SZ, 0.8), { repeat: 2 }),
    roughnessMap: toTex(grayCanvas((u, v, i, j) => 60 + h[j * SZ + i] * 90, SZ), { repeat: 2 }),
  };
}

/* ─────────────────────────────────────────── 재질 모음 */
const STONE_NORMAL_HOLDER = { n: null };
export function makeMaterials(defs = {}) {
  const G = groundMaps(defs.ground ?? 0x6b5326);
  const MB = marbleMaps(defs.marble ?? 0xf1e6d4);
  const FS = flagstoneMaps(defs.stone ?? 0x7a7466);
  STONE_NORMAL_HOLDER.n = FS.normalMap;
  const WD = woodMaps(defs.wood ?? 0x9c7248);
  const MT = metalMaps(defs.metal ?? 0xd8b26a);

  const ground = new THREE.MeshStandardMaterial({
    ...G, color: 0xffffff, roughness: 1.0, metalness: 0.05,
    roughnessMap: G.roughnessMap, normalScale: new THREE.Vector2(0.85, 0.85),
    envMapIntensity: 0.35,
  });
  const marble = new THREE.MeshPhysicalMaterial({
    ...MB, color: 0xf3e3c6, roughness: 0.50, metalness: 0.05,
    clearcoat: 0.18, clearcoatRoughness: 0.45, normalScale: new THREE.Vector2(0.35, 0.35),
    envMapIntensity: 0.85,
  });
  const stone = new THREE.MeshStandardMaterial({
    ...FS, color: 0xffffff, roughness: 1.0, metalness: 0.06,
    normalScale: new THREE.Vector2(1.0, 1.0), envMapIntensity: 0.45,
  });
  const wood = new THREE.MeshStandardMaterial({
    ...WD, color: 0xffffff, roughness: 0.92, metalness: 0.04,
    normalScale: new THREE.Vector2(0.7, 0.7), envMapIntensity: 0.4,
  });
  const gold = new THREE.MeshStandardMaterial({
    ...MT, color: 0xffc964, metalness: 0.94, roughness: 0.19,
    normalScale: new THREE.Vector2(0.22, 0.22), envMapIntensity: 2.3,
    emissive: 0x4a2f06, emissiveIntensity: 0.5,
  });
  const brass = new THREE.MeshStandardMaterial({
    color: 0xc48a35, metalness: 0.95, roughness: 0.26, envMapIntensity: 2.0,
    emissive: 0x332006, emissiveIntensity: 0.45,
  });
  const iron = new THREE.MeshStandardMaterial({ color: 0x3a3f4d, metalness: 0.9, roughness: 0.45, envMapIntensity: 0.9 });
  const moss = new THREE.MeshStandardMaterial({ color: 0x5c6b3c, roughness: 0.95, metalness: 0.02, envMapIntensity: 0.3 });
  const leafA = new THREE.MeshStandardMaterial({ color: 0x8a7a35, roughness: 0.72, metalness: 0.10, envMapIntensity: 0.6 });
  const leafB = new THREE.MeshStandardMaterial({ color: 0x3f5d4a, roughness: 0.78, metalness: 0.10, envMapIntensity: 0.5 });
  const leafC = new THREE.MeshStandardMaterial({ color: 0xd7a0b4, roughness: 0.75, metalness: 0.08, envMapIntensity: 0.55 });
  /* 황금 잎 — 레퍼런스의 금빛 정원수 (각진 잎송이) */
  const leafGold = new THREE.MeshStandardMaterial({
    color: 0xd68e1c, roughness: 0.60, metalness: 0.20, flatShading: true,
    emissive: 0x6a3c04, emissiveIntensity: 0.55, envMapIntensity: 1.0,
  });
  const leafGold2 = new THREE.MeshStandardMaterial({
    color: 0xffc65a, roughness: 0.50, metalness: 0.18, flatShading: true,
    emissive: 0x8a5a0c, emissiveIntensity: 0.80, envMapIntensity: 1.1,
  });
  const leafTeal = new THREE.MeshStandardMaterial({ color: 0x3f8f86, roughness: 0.5, metalness: 0.35, emissive: 0x0d3b38, emissiveIntensity: 0.6, envMapIntensity: 1.1 });
  const bark = new THREE.MeshStandardMaterial({ color: 0x6b4a30, roughness: 0.9, metalness: 0.03, envMapIntensity: 0.35 });
  const water = new THREE.MeshPhysicalMaterial({
    color: 0x12655c, roughness: 0.12, metalness: 0.30,
    transparent: true, opacity: 0.92, envMapIntensity: 1.3,
    clearcoat: 1, clearcoatRoughness: 0.08,
    emissive: 0x0a4a44, emissiveIntensity: 0.55,
  });
  const crystal = new THREE.MeshPhysicalMaterial({
    color: 0xd2daff, roughness: 0.06, metalness: 0.12,
    transparent: true, opacity: 0.62,
    envMapIntensity: 2.2, clearcoat: 1, clearcoatRoughness: 0.04,
    emissive: 0x3b3f8a, emissiveIntensity: 0.45,
  });
  /* 반투명 결정 — 핑크·에메랄드 (아틀리에 수정 군집) */
  const crystalPink = new THREE.MeshPhysicalMaterial({
    color: 0xffa8dc, roughness: 0.05, metalness: 0.16, transparent: true, opacity: 0.72,
    envMapIntensity: 2.4, clearcoat: 1, clearcoatRoughness: 0.03,
    emissive: 0x8c1f5e, emissiveIntensity: 0.85,
  });
  const crystalEmerald = new THREE.MeshPhysicalMaterial({
    color: 0x7ff2ce, roughness: 0.05, metalness: 0.16, transparent: true, opacity: 0.72,
    envMapIntensity: 2.4, clearcoat: 1, clearcoatRoughness: 0.03,
    emissive: 0x0a6b52, emissiveIntensity: 0.85,
  });
  /* 푸른 유리 돔 (누각) — 투명도 기반이라 추가 렌더 패스가 없다 */
  const glassBlue = new THREE.MeshPhysicalMaterial({
    color: 0x9ed4ff, roughness: 0.04, metalness: 0.0, transparent: true, opacity: 0.30,
    clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 2.6,
    emissive: 0x1b4f9c, emissiveIntensity: 0.75, side: THREE.DoubleSide, depthWrite: false,
  });
  /* 어두운 청동 — 제단 단·광장의 바탕 */
  const bronze = new THREE.MeshStandardMaterial({
    color: 0x4a3419, roughness: 0.58, metalness: 0.50,
    emissive: 0x241404, emissiveIntensity: 0.55, envMapIntensity: 0.85,
  });
  const goldBright = new THREE.MeshStandardMaterial({
    color: 0xffd77e, metalness: 0.90, roughness: 0.14,
    emissive: 0x7a5414, emissiveIntensity: 1.0, envMapIntensity: 2.6,
  });
  const goldRock = new THREE.MeshStandardMaterial({
    color: 0x4a3620, roughness: 0.86, metalness: 0.45,
    emissive: 0x1c1206, emissiveIntensity: 0.5, envMapIntensity: 0.9,
  });
  const roofTile = new THREE.MeshStandardMaterial({
    color: 0x3e5a70, roughness: 0.55, metalness: 0.3, envMapIntensity: 0.9,
    normalMap: STONE_NORMAL_HOLDER.n || null, normalScale: new THREE.Vector2(0.6, 0.6),
  });
  const cloth = new THREE.MeshStandardMaterial({ color: 0xe8d9c2, roughness: 0.95, metalness: 0.0, side: THREE.DoubleSide, envMapIntensity: 0.4 });
  const redLacquer = new THREE.MeshStandardMaterial({ color: 0x9c3324, roughness: 0.48, metalness: 0.15, envMapIntensity: 0.7 });

  return {
    ground, marble, stone, wood, gold, brass, iron, moss, leafA, leafB, leafC, leafTeal,
    leafGold, leafGold2, bark, water, crystal, crystalPink, crystalEmerald, glassBlue,
    goldBright, goldRock, bronze, cloth, redLacquer, roofTile,
  };
}

/* ─────────────────────────────────────────── 지오메트리 유틸 */
const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3();
export function put(geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  _e.set(rx, ry, rz, "XYZ"); _q.setFromEuler(_e);
  _v.set(x, y, z); _s.set(sx, sy, sz);
  geo.applyMatrix4(_m4.compose(_v, _q, _s));
  return geo;
}
export function merge(geos) {
  if (!geos.length) return null;
  const list = geos.map((g) => {
    const q = g.index ? g.toNonIndexed() : g;
    if (!q.attributes.uv) {
      const n = q.attributes.position.count;
      q.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    }
    return q;
  });
  return list.length === 1 ? list[0] : mergeGeometries(list, false);
}
/** 이름 키 → 재질 (glow:0xRRGGBB:intensity 는 발광 재질) */
const glowCache = new Map();
export function glowMat(hex, i = 1.6) {
  const k = `glow:${hex}:${i}`;
  if (!glowCache.has(k)) {
    glowCache.set(k, new THREE.MeshStandardMaterial({
      color: hex, emissive: hex, emissiveIntensity: i, roughness: 0.45, metalness: 0.1,
    }));
  }
  return glowCache.get(k);
}
function resolveMat(key, mats) {
  if (key.startsWith("glow:")) {
    const [, hex, i] = key.split(":");
    return glowMat(parseInt(hex, 16), parseFloat(i));
  }
  return mats[key];
}

/** 재질별로 모아 병합한 메시 그룹을 부모에 붙인다 */
export function bakeGroup(parent, buckets, mats, castShadow = true) {
  for (const [key, geos] of Object.entries(buckets)) {
    if (!geos || !geos.length) continue;
    const mat = resolveMat(key, mats);
    if (!mat) continue;
    const m = merge(geos);
    if (!m) continue;
    const mesh = new THREE.Mesh(m, mat);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    parent.add(mesh);
  }
}

/* ═══════════════════════════════════════════ 정원수 · 바위 */
/** 잎 클러스터 (여러 겹의 둥근 덩어리) */
function leafClusters(geos, mats, cx, cy, cz, radius, count, R, tone = 0) {
  for (let i = 0; i < count; i++) {
    const a = R() * Math.PI * 2;
    const rr = radius * (0.30 + R() * 0.72);
    const yy = cy + (R() - 0.35) * radius * 0.85;
    const s = radius * (0.30 + R() * 0.28);
    const key = (R() < 0.45 ? "leafA" : R() < 0.85 ? "leafB" : "leafC");
    geos[key].push(put(new THREE.SphereGeometry(s, 7, 6), cx + Math.cos(a) * rr, yy, cz + Math.sin(a) * rr, 0, 0, 0, 1, 0.86, 1));
  }
}

/** 금빛 잎 덩어리 (두 톤 교차) */
function leafGoldClusters(geos, cx, cy, cz, radius, count, R) {
  for (let i = 0; i < count; i++) {
    const a = R() * Math.PI * 2;
    const rr = radius * (0.18 + R() * 0.80);
    const yy = cy + (R() - 0.45) * radius * 0.68;
    const s = radius * (0.16 + R() * 0.17);
    const key = R() < 0.55 ? "leafGold" : "leafGold2";
    if (!geos[key]) geos[key] = [];
    geos[key].push(put(new THREE.IcosahedronGeometry(s, 0), cx + Math.cos(a) * rr, yy, cz + Math.sin(a) * rr, R() * 3, R() * 3, R() * 3, 1, 0.9, 1));
  }
}

/** 굽은 줄기 + 풍성한 잎 — 동양 정원수 */
export function addGardenTree(buckets, x, z, s, mats, seed = 1, kind = "round") {
  const R = rng(seed);
  const base = { bark: [], leafA: [], leafB: [], leafC: [] };
  const off = (g) => put(g, x, 0, z);
  const push = (k, g) => base[k].push(off(g));
  const geos = { bark: [], leafA: [], leafB: [], leafC: [] };
  const H = 2.5 * s;
  // 굽은 줄기 — 3~4 마디
  let px = 0, pz = 0, py = 0;
  const segs = 4;
  for (let i = 0; i < segs; i++) {
    const t0 = i / segs, t1 = (i + 1) / segs;
    const r0 = (0.20 - t0 * 0.13) * s, r1 = (0.20 - t1 * 0.13) * s;
    const dx = (R() - 0.5) * 0.20 * s, dz = (R() - 0.5) * 0.20 * s;
    const len = (H * 1.05) / segs;
    const g = new THREE.CylinderGeometry(r1, r0, len * 1.12, 8, 1);
    const ang = Math.atan2(dx, len);
    geos.bark.push(put(g, px + dx * 0.5, py + len * 0.5, pz + dz * 0.5, Math.atan2(dz, len), 0, -ang));
    px += dx; pz += dz; py += len;
  }
  // 가지
  for (let i = 0; i < 3; i++) {
    const a = R() * Math.PI * 2;
    const y = H * (0.55 + R() * 0.35);
    const g = new THREE.CylinderGeometry(0.035 * s, 0.06 * s, 0.85 * s, 6, 1);
    geos.bark.push(put(g, px + Math.cos(a) * 0.24 * s, y + 0.16 * s, pz + Math.sin(a) * 0.24 * s, Math.cos(a) * 0.7, 0, -Math.sin(a) * 0.7));
  }
  // 잎 덩어리
  const crown = H * 0.98;
  if (kind === "pine") {
    for (let i = 0; i < 4; i++) {
      const y = crown - i * 0.42 * s;
      const rr = (0.95 - i * 0.16) * s;
      for (let k = 0; k < 3; k++) {
        const a = R() * Math.PI * 2;
        geos.leafB.push(put(new THREE.SphereGeometry(rr * (0.42 + R() * 0.16), 8, 6),
          px + Math.cos(a) * rr * 0.45, y, pz + Math.sin(a) * rr * 0.45, 0, 0, 0, 1.35, 0.42, 1.35));
      }
    }
  } else if (kind === "gold") {
    // 금빛 정원수 — 레퍼런스 중앙 섬의 황금 나무 (넓고 각진 잎송이)
    leafGoldClusters(geos, px, crown * 0.94, pz, 1.45 * s, 26, R);
    geos.leafGold2.push(put(new THREE.IcosahedronGeometry(0.34 * s, 0), px, crown + 0.26 * s, pz, 0.6, 0.9, 0));
  } else if (kind === "blossom") {
    leafClusters(geos, mats, px, crown, pz, 1.35 * s, 7, R);
    for (let i = 0; i < 5; i++) {
      const a = R() * Math.PI * 2, rr = 0.9 * s * R();
      geos.leafC.push(put(new THREE.SphereGeometry(0.34 * s, 8, 6),
        px + Math.cos(a) * rr, crown + (R() - 0.3) * 1.1 * s, pz + Math.sin(a) * rr, 0, 0, 0, 1.2, 0.75, 1.2));
    }
  } else {
    leafClusters(geos, mats, px, crown, pz, 1.25 * s, 7, R);
    geos.leafA.push(put(new THREE.SphereGeometry(0.62 * s, 10, 8), px, crown + 0.28 * s, pz, 0, 0, 0, 1.15, 0.8, 1.15));
  }
  for (const k of Object.keys(geos)) {
    if (!buckets[k]) buckets[k] = [];
    for (const g of geos[k]) buckets[k].push(put(g.clone(), x, 0, z));
  }
  return null;
}

/** 다층 노이즈로 깎은 바위 + 이끼 + 조약돌 */
export function addRock(buckets, x, z, s, mats, seed = 1, noShadow = true) {
  const R = rng(seed);
  const geos = { stone: [], moss: [] };
  const geo = new THREE.IcosahedronGeometry(1, 1);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const n1 = vnoise2(v.x * 1.7 + seed, v.z * 1.7, seed) - 0.5;
    const n2 = vnoise2(v.x * 4.1, v.y * 4.1 + seed, seed + 7) - 0.5;
    const n3 = vnoise2(v.y * 8.3, v.z * 8.3, seed + 13) - 0.5;
    const d = 1 + n1 * 0.42 + n2 * 0.16 + n3 * 0.07;
    v.multiplyScalar(d);
    v.y *= 0.66;
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  geos.stone.push(put(geo, 0, 0.22 * s, 0, 0, R() * 6.28, 0, s, s, s * (0.85 + R() * 0.3)));
  // 이끼 덩어리 (윗면에 붙는 납작한 조각)
  for (let i = 0; i < 3; i++) {
    const a = R() * Math.PI * 2;
    geos.moss.push(put(new THREE.SphereGeometry(s * (0.22 + R() * 0.16), 7, 5),
      Math.cos(a) * s * 0.34, s * (0.46 + R() * 0.16), Math.sin(a) * s * 0.30, 0, 0, 0, 1.2, 0.34, 1.2));
  }
  // 조약돌 군집
  for (let i = 0; i < 3; i++) {
    const a = R() * Math.PI * 2, rr = s * (0.85 + R() * 0.55);
    geos.stone.push(put(new THREE.IcosahedronGeometry(s * (0.09 + R() * 0.10), 0),
      Math.cos(a) * rr, s * 0.06, Math.sin(a) * rr, R(), R() * 6, R()));
  }
  for (const k of Object.keys(geos)) {
    if (!buckets[k]) buckets[k] = [];
    for (const g of geos[k]) buckets[k].push(put(g.clone(), x, 0, z));
  }
  return null;
}

/** 잔디·꽃 패치 */
export function addGrassPatch(buckets, x, z, r, mats, seed = 1) {
  const R = rng(seed);
  const geos = { moss: [], leafA: [], leafC: [] };
  for (let k = 0; k < 2; k++) {
    const a = R() * Math.PI * 2, d = r * 0.32 * R();
    geos.moss.push(put(new THREE.CircleGeometry(r * (0.55 + R() * 0.35), 11),
      Math.cos(a) * d, 0, Math.sin(a) * d, -Math.PI / 2, 0, 0));
  }
  for (let i = 0; i < 3; i++) {
    const a = R() * Math.PI * 2, rr = r * R() * 0.8;
    geos.leafA.push(put(new THREE.SphereGeometry(r * (0.10 + R() * 0.10), 5, 4),
      Math.cos(a) * rr, r * 0.10, Math.sin(a) * rr, 0, 0, 0, 1.1, 0.5, 1.1));
  }
  if (R() > 0.45) {
    for (let i = 0; i < 3; i++) {
      const a = R() * Math.PI * 2, rr = r * R() * 0.75;
      geos.leafC.push(put(new THREE.SphereGeometry(r * 0.055, 5, 4), Math.cos(a) * rr, r * 0.16, Math.sin(a) * rr));
    }
  }
  for (const k of Object.keys(geos)) {
    if (!buckets[k]) buckets[k] = [];
    for (const g of geos[k]) buckets[k].push(put(g.clone(), x, 0.02, z));
  }
  return null;
}
