/* ============================================================================
   창조자의 성소 3D — v8.0 자율 전투 · 18명 고유 공격 이펙트 · 레벨업
   ----------------------------------------------------------------------------
   · 창조자(0계급) + 비서 17명 = 18명 각자의 고유 공격(투사체·히트·데미지 팝업)
   · 성소 외곽·전투 아레나에 적 4종(어둠의 버그 정령·공허 골렘·노이즈 슬라임·그림자 망령)
   · 수다모드 ON 이면 조이스틱을 놓은 창조자와 비서들이 스스로 적을 찾아 싸우고
     EXP 를 얻어 레벨업한다 (Lv 표시 · 상승 이펙트 · 공격력/체력 강화)
   · 정직성 규칙은 그대로: 전투 대사는 지어내지 않는다 (말풍선은 DB 기록만).
   ============================================================================ */
import * as THREE from "three";

/* ─────────────────────────────────────────── 18명 고유 공격 */
export const ATTACKS = {
  chairman: { label: "황금 태양검", kind: "sunwave", color: 0xffd76a, range: 19, cd: 1.10, dmg: 34 },
  raphael: { label: "별빛 마법진", kind: "star", color: 0x9fe8ff, range: 21, cd: 1.20, dmg: 30 },
  sudaeng: { label: "문워터 커터", kind: "blade", color: 0x8ff0d0, range: 17, cd: 1.30, dmg: 28 },
  mother: { label: "달꽃 화염", kind: "flame", color: 0xffc86a, range: 17, cd: 1.45, dmg: 28 },
  brother: { label: "청동 창격", kind: "spear", color: 0xa8c8ff, range: 19, cd: 1.35, dmg: 29 },
  pally1: { label: "크리스탈 샤드", kind: "crystal", color: 0xff9ad5, range: 17, cd: 1.45, dmg: 25 },
  pally2: { label: "먹붓 물방울", kind: "brush", color: 0xffd27a, range: 16, cd: 1.55, dmg: 24 },
  pally3: { label: "홀로그램 큐브", kind: "holo", color: 0x8fe8ff, range: 19, cd: 1.45, dmg: 25 },
  pally4: { label: "별가루", kind: "stardust", color: 0xe0b0ff, range: 17, cd: 1.35, dmg: 24 },
  pally5: { label: "무지개 프리즘", kind: "prism", color: 0xffb0a0, range: 19, cd: 1.45, dmg: 26 },
  haq1: { label: "번개 창", kind: "bolt", color: 0x9fd8ff, range: 20, cd: 1.30, dmg: 25 },
  haq2: { label: "냉기 결정", kind: "frost", color: 0xbfe8ff, range: 19, cd: 1.40, dmg: 25 },
  haq3: { label: "음파 고리", kind: "sonic", color: 0xc9b0ff, range: 17, cd: 1.45, dmg: 24 },
  haq4: { label: "데이터 파동", kind: "data", color: 0x7dffc0, range: 19, cd: 1.35, dmg: 25 },
  cue1: { label: "별빛 화살", kind: "star", color: 0xffe0a0, range: 20, cd: 1.35, dmg: 23 },
  cue2: { label: "시간 회오리", kind: "sonic", color: 0xa0ffe0, range: 18, cd: 1.45, dmg: 23 },
  buoy: { label: "물방울 포탄", kind: "bubble", color: 0x8fd8ff, range: 17, cd: 1.50, dmg: 22 },
  keyring: { label: "황금 열쇠", kind: "key", color: 0xffd76a, range: 17, cd: 1.45, dmg: 22 },
};

/* ─────────────────────────────────────────── 적 4종 */
const ENEMY_TYPES = {
  bug: {
    name: "어둠의 버그 정령", hp: 52, speed: 3.4, dmg: 5, atkCd: 1.5, exp: 28, r: 1.0, h: 1.3, fly: 0.9,
    body: 0x2b1550, glow: 0xc04bff, scale: 1.0,
  },
  golem: {
    name: "공허 골렘", hp: 180, speed: 1.7, dmg: 12, atkCd: 2.1, exp: 78, r: 1.9, h: 3.4, fly: 0,
    body: 0x1a2233, glow: 0x67e8f9, scale: 1.0,
  },
  slime: {
    name: "노이즈 슬라임", hp: 86, speed: 2.3, dmg: 7, atkCd: 1.7, exp: 40, r: 1.25, h: 1.5, fly: 0.35,
    body: 0x0f4038, glow: 0x53ffc4, scale: 1.0,
  },
  wraith: {
    name: "그림자 망령", hp: 110, speed: 2.9, dmg: 9, atkCd: 1.8, exp: 56, r: 1.1, h: 2.6, fly: 1.3,
    body: 0x241a3d, glow: 0x8b5cf6, scale: 1.0,
  },
};

/* 적 출현 구역 — 섬마다 외곽, 아레나는 중앙 (총 18마리 상한) */
const ZONES = [
  { planet: "sun", max: 3, types: ["bug", "slime", "golem"], ring: [0.55, 0.86], every: [7, 12] },
  { planet: "knights", max: 2, types: ["bug", "slime"], ring: [0.55, 0.86], every: [9, 15] },
  { planet: "art", max: 2, types: ["slime", "bug"], ring: [0.55, 0.86], every: [9, 15] },
  { planet: "spirit", max: 2, types: ["wraith", "bug"], ring: [0.55, 0.86], every: [9, 15] },
  { planet: "arena", max: 5, types: ["bug", "golem", "slime", "wraith"], ring: [0.30, 0.72], every: [5, 9], battle: true },
  { planet: "training", max: 2, types: ["bug", "wraith"], ring: [0.5, 0.85], every: [9, 15] },
  { planet: "plaza", max: 2, types: ["slime", "bug"], ring: [0.5, 0.85], every: [9, 15] },
];

/* ─────────────────────────────────────────── 작은 도구 */
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; };
const expNeed = (lv) => 60 + (lv - 1) * 55;

/* ─────────────────────────────────────────── 투사체 모양 */
const geoCache = new Map();
const matCache = new Map();
function geo(key, make) {
  if (!geoCache.has(key)) geoCache.set(key, make());
  return geoCache.get(key);
}
function basicMat(hex, op = 1, blend = false) {
  const k = `${hex}|${op}|${blend}`;
  if (!matCache.has(k)) {
    matCache.set(k, new THREE.MeshBasicMaterial({
      color: hex, transparent: op < 1 || blend, opacity: op,
      blending: blend ? THREE.AdditiveBlending : THREE.NormalBlending,
      depthWrite: !blend, toneMapped: false,
    }));
  }
  return matCache.get(k);
}
function lineMat(hex, op = 0.9) {
  const k = `l|${hex}|${op}`;
  if (!matCache.has(k)) matCache.set(k, new THREE.LineBasicMaterial({ color: hex, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false }));
  return matCache.get(k);
}

function buildShot(kind, color) {
  const g = new THREE.Group();
  const core = basicMat(color, 1, false);
  const glow = basicMat(color, 0.55, true);
  const add = (geoObj, mat) => { const m = new THREE.Mesh(geoObj, mat); g.add(m); return m; };
  switch (kind) {
    case "sunwave": {
      add(geo("sunwave", () => new THREE.TorusGeometry(0.95, 0.16, 6, 22, Math.PI * 1.15)), core).rotation.z = Math.PI * 0.42;
      add(geo("sunwaveG", () => new THREE.TorusGeometry(0.95, 0.34, 5, 22, Math.PI * 1.15)), glow).rotation.z = Math.PI * 0.42;
      add(geo("sunDisc", () => new THREE.CircleGeometry(0.52, 20)), glow);
      break;
    }
    case "star": {
      add(geo("star", () => new THREE.OctahedronGeometry(0.42, 0)), core).rotation.z = Math.PI / 4;
      add(geo("starRing", () => new THREE.TorusGeometry(0.62, 0.045, 4, 22)), glow).rotation.x = Math.PI / 2;
      break;
    }
    case "blade": {
      add(geo("blade", () => new THREE.TorusGeometry(0.82, 0.075, 4, 18, Math.PI * 0.85)), core);
      add(geo("bladeG", () => new THREE.TorusGeometry(0.82, 0.20, 4, 18, Math.PI * 0.85)), glow);
      break;
    }
    case "spear": {
      const m = add(geo("spearShaft", () => new THREE.CylinderGeometry(0.055, 0.075, 2.0, 6)), core);
      m.rotation.x = Math.PI / 2;
      const t = add(geo("spearTip", () => new THREE.ConeGeometry(0.20, 0.62, 6)), core);
      t.rotation.x = Math.PI / 2; t.position.z = 1.15;
      add(geo("spearGlow", () => new THREE.CylinderGeometry(0.16, 0.16, 2.2, 6)), glow).rotation.x = Math.PI / 2;
      break;
    }
    case "flame": {
      add(geo("flameBall", () => new THREE.SphereGeometry(0.44, 10, 8)), core);
      const tail = add(geo("flameTail", () => new THREE.ConeGeometry(0.34, 1.1, 7)), glow);
      tail.rotation.x = -Math.PI / 2; tail.position.z = -0.72;
      break;
    }
    case "crystal": {
      const c = add(geo("crys", () => new THREE.OctahedronGeometry(0.40, 0)), core);
      c.scale.set(0.7, 1.7, 0.7);
      add(geo("crysG", () => new THREE.OctahedronGeometry(0.56, 0)), glow).scale.set(0.8, 1.5, 0.8);
      break;
    }
    case "brush": {
      add(geo("ink", () => new THREE.SphereGeometry(0.46, 9, 7)), core).scale.set(1.2, 0.8, 1);
      const t = add(geo("inkTail", () => new THREE.ConeGeometry(0.24, 0.8, 6)), glow);
      t.rotation.x = -Math.PI / 2; t.position.z = -0.55;
      break;
    }
    case "holo": {
      add(geo("holo", () => new THREE.BoxGeometry(0.62, 0.62, 0.62)), glow);
      const w = new THREE.LineSegments(geo("holoW", () => new THREE.EdgesGeometry(new THREE.BoxGeometry(0.72, 0.72, 0.72))), lineMat(0xffffff, 0.9));
      g.add(w);
      break;
    }
    case "stardust": {
      for (let i = 0; i < 5; i++) {
        const s = add(geo("dust" + (i % 3), () => new THREE.OctahedronGeometry(0.16 + (i % 3) * 0.05, 0)), i % 2 ? glow : core);
        s.position.set(rand(-0.35, 0.35), rand(-0.3, 0.3), rand(-0.5, 0.2));
      }
      break;
    }
    case "prism": {
      add(geo("prism", () => new THREE.IcosahedronGeometry(0.46, 0)), glow);
      add(geo("prismCore", () => new THREE.OctahedronGeometry(0.26, 0)), core);
      break;
    }
    case "bolt": {
      const pts = [];
      for (let i = 0; i <= 6; i++) pts.push(new THREE.Vector3(rand(-0.22, 0.22), rand(-0.22, 0.22), -1.0 + i * 0.33));
      const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), lineMat(0xffffff, 0.95));
      g.add(l);
      add(geo("boltCore", () => new THREE.SphereGeometry(0.24, 8, 6)), core);
      break;
    }
    case "frost": {
      const a = add(geo("frost", () => new THREE.ConeGeometry(0.22, 1.1, 5)), core); a.rotation.x = Math.PI / 2;
      const b2 = add(geo("frost", () => new THREE.ConeGeometry(0.22, 1.1, 5)), glow); b2.rotation.x = Math.PI / 2; b2.rotation.z = 0.6; b2.scale.setScalar(0.7);
      break;
    }
    case "sonic": {
      add(geo("sonic", () => new THREE.TorusGeometry(0.52, 0.075, 5, 24)), core).rotation.x = Math.PI / 2;
      add(geo("sonic2", () => new THREE.TorusGeometry(0.30, 0.05, 4, 20)), glow).rotation.x = Math.PI / 2;
      break;
    }
    case "data": {
      add(geo("dataBox", () => new THREE.BoxGeometry(0.44, 0.44, 0.44)), core);
      for (let i = 0; i < 3; i++) {
        const b2 = add(geo("dataBit", () => new THREE.BoxGeometry(0.12, 0.12, 0.12)), glow);
        b2.position.set(rand(-0.35, 0.35), rand(-0.3, 0.3), rand(-0.5, -0.2));
      }
      break;
    }
    case "bubble": {
      add(geo("bubble", () => new THREE.SphereGeometry(0.46, 12, 10)), glow);
      add(geo("bubbleC", () => new THREE.SphereGeometry(0.24, 10, 8)), core);
      break;
    }
    case "key": {
      add(geo("keyRing", () => new THREE.TorusGeometry(0.28, 0.075, 5, 16)), core);
      const shaft = add(geo("keyShaft", () => new THREE.BoxGeometry(0.09, 0.72, 0.09)), core);
      shaft.position.y = -0.42;
      const tooth = add(geo("keyTooth", () => new THREE.BoxGeometry(0.26, 0.10, 0.09)), core);
      tooth.position.set(0.10, -0.74, 0);
      add(geo("keyGlow", () => new THREE.TorusGeometry(0.40, 0.10, 4, 16)), glow);
      break;
    }
    default: add(geo("dot", () => new THREE.SphereGeometry(0.3, 8, 6)), core);
  }
  return g;
}

/* ─────────────────────────────────────────── 적 모델
   적이 리스폰될 때마다 지오메트리를 새로 만들면 GPU 메모리가 계속 늘어난다.
   타입별 '원형'을 한 번만 만들어 clone(지오메트리·재질 공유) 한다. */
const enemyTemplates = new Map();
function buildEnemyMesh(type) {
  if (!enemyTemplates.has(type)) enemyTemplates.set(type, makeEnemyTemplate(type));
  return enemyTemplates.get(type).clone(true);
}
function makeEnemyTemplate(type) {
  const T = ENEMY_TYPES[type];
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: T.body, roughness: 0.45, metalness: 0.35, clearcoat: 0.5, clearcoatRoughness: 0.3,
    emissive: T.glow, emissiveIntensity: 0.16, envMapIntensity: 0.8,
  });
  const glowMat = new THREE.MeshBasicMaterial({ color: T.glow, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const add = (geoObj, mat) => { const m = new THREE.Mesh(geoObj, mat); g.add(m); return m; };

  if (type === "bug") {
    const parts = [new THREE.IcosahedronGeometry(0.72, 1)];
    for (const s of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const leg = new THREE.CylinderGeometry(0.045, 0.03, 1.15, 4);
        leg.rotateZ(s * 0.9);
        leg.rotateY(-0.35 + i * 0.35);
        leg.translate(s * 0.72, -0.12, -0.25 + i * 0.28);
        parts.push(leg);
      }
      const horn = new THREE.ConeGeometry(0.1, 0.62, 4);
      horn.rotateZ(s * 0.5);
      horn.translate(s * 0.24, 0.78, 0.42);
      parts.push(horn);
    }
    // 병합 (BufferGeometryUtils 없이 group 유지: 3 드로우콜 이하)
    const body = add(new THREE.IcosahedronGeometry(0.72, 1), bodyMat);
    body.scale.set(1.15, 0.82, 1.0);
    for (const s of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.03, 1.15, 4), bodyMat);
        leg.rotation.z = s * 0.9; leg.rotation.y = -0.35 + i * 0.35;
        leg.position.set(s * 0.62, -0.10, -0.22 + i * 0.26);
        g.add(leg);
      }
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.55, 4), bodyMat);
      horn.position.set(s * 0.22, 0.70, 0.40); horn.rotation.z = s * 0.45;
      g.add(horn);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), glowMat);
      eye.position.set(s * 0.24, 0.12, 0.58);
      g.add(eye);
    }
    const core = add(new THREE.SphereGeometry(0.26, 8, 6), glowMat);
    core.position.set(0, 0.02, 0.30);
    parts.length = 0;
  } else if (type === "golem") {
    const torso = add(new THREE.DodecahedronGeometry(1.25, 0), bodyMat);
    torso.scale.set(1.05, 1.25, 0.95); torso.position.y = 1.75;
    const head = add(new THREE.BoxGeometry(0.62, 0.52, 0.58), bodyMat);
    head.position.y = 3.0;
    for (const s of [-1, 1]) {
      const arm = add(new THREE.BoxGeometry(0.52, 1.6, 0.52), bodyMat);
      arm.position.set(s * 1.35, 1.7, 0); arm.rotation.z = s * 0.18;
      const leg = add(new THREE.BoxGeometry(0.62, 1.0, 0.62), bodyMat);
      leg.position.set(s * 0.52, 0.5, 0);
      const eye = add(new THREE.SphereGeometry(0.10, 8, 6), glowMat);
      eye.position.set(s * 0.18, 3.02, 0.30);
      const crack = add(new THREE.BoxGeometry(0.05, 1.0, 0.05), glowMat);
      crack.position.set(s * 0.42, 1.85, 0.62); crack.rotation.z = 0.25;
    }
    const core = add(new THREE.SphereGeometry(0.34, 10, 8), glowMat);
    core.position.set(0, 1.95, 0.72);
  } else if (type === "slime") {
    const body = add(new THREE.SphereGeometry(1.05, 14, 10), bodyMat);
    body.scale.set(1.25, 0.85, 1.15); body.position.y = 0.82;
    const inner = add(new THREE.SphereGeometry(0.58, 10, 8), glowMat);
    inner.position.y = 0.78;
    for (const s of [-1, 1]) {
      const eye = add(new THREE.SphereGeometry(0.16, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }));
      eye.position.set(s * 0.32, 0.98, 0.80);
      const pupil = add(new THREE.SphereGeometry(0.075, 8, 6), new THREE.MeshBasicMaterial({ color: 0x120818, toneMapped: false }));
      pupil.position.set(s * 0.34, 0.98, 0.94);
    }
  } else {
    /* wraith — 떠 있는 후드 망령 */
    const hood = add(new THREE.ConeGeometry(0.85, 1.9, 9), bodyMat);
    hood.position.y = 1.45;
    const tail = add(new THREE.ConeGeometry(0.7, 1.1, 8), bodyMat);
    tail.position.y = 0.35; tail.rotation.x = Math.PI;
    for (const s of [-1, 1]) {
      const eye = add(new THREE.SphereGeometry(0.11, 8, 6), glowMat);
      eye.position.set(s * 0.20, 1.62, 0.62);
      const hand = add(new THREE.SphereGeometry(0.16, 8, 6), glowMat);
      hand.position.set(s * 0.86, 1.05, 0.18);
    }
    const halo = add(new THREE.TorusGeometry(0.92, 0.05, 4, 20), glowMat);
    halo.position.y = 2.30; halo.rotation.x = Math.PI / 2;
  }
  g.userData.type = type;
  return g;
}

/* ─────────────────────────────────────────── 본체 */
export function initCombat(ctx) {
  const {
    scene, camera, chars, S, ME, groundAt, project, PLANETS, FACILITIES, terrainAt, route, toast, inputMag,
  } = ctx;

  const people = [...chars.values()];
  const layer = document.getElementById("fx") || (() => { const d = document.createElement("div"); d.id = "fx"; document.body.appendChild(d); return d; })();

  const state = {
    enemies: [], shots: [], hits: [], dmgEls: [], tags: new Map(),
    kills: 0, killsBy: {}, totalSpawned: 0, lastZoneTry: {},
    player: { lv: 1, exp: 0, kills: 0 },
    battle: false, noSpawn: false,
  };

  /* 화면 밖/멀리 있는 적 라벨은 DOM 을 재사용한다 */
  function tagFor(e) {
    let t = state.tags.get(e.id);
    if (!t) {
      const wrap = document.createElement("div");
      wrap.className = "etag";
      const b = document.createElement("b");
      const bar = document.createElement("i");
      const s = document.createElement("s");
      bar.appendChild(s);
      wrap.appendChild(b); wrap.appendChild(bar);
      layer.appendChild(wrap);
      t = { wrap, b, s };
      state.tags.set(e.id, t);
    }
    return t;
  }

  /* 이름표의 Lv 뱃지 (game.js 가 만든 .nametag) */
  function syncNameTags() {
    for (const rec of people) {
      const val = rec.lvl || rec.lvl === 0 ? rec.lvl : 1;
      const el = document.querySelector(`#labels .nametag[data-id="${rec.def.id}"] .lv`);
      if (el && el.textContent !== `Lv.${val}`) {
        el.textContent = `Lv.${val}`;
        el.classList.add("up");
        setTimeout(() => el.classList.remove("up"), 720);
      }
      const hpEl = document.querySelector(`#labels .nametag[data-id="${rec.def.id}"] .hpbar s`);
      if (hpEl) hpEl.style.width = `${Math.round(100 * clamp(rec.hp / rec.hpMax, 0, 1))}%`;
    }
  }

  /* 데미지 숫자 */
  function popup(worldPos, text, cls = "") {
    if (state.dmgEls.length > 26) {
      const old = state.dmgEls.shift();
      old.el.remove();
      old.dead = true;
    }
    const el = document.createElement("div");
    el.className = "dmg " + cls;
    el.textContent = text;
    layer.appendChild(el);
    const pr = project(worldPos);
    if (pr) { el.style.left = `${pr.x}px`; el.style.top = `${pr.y}px`; }
    state.dmgEls.push({ el, pos: worldPos.clone(), t: 0, dx: rand(-14, 14) });
  }
  function popText(worldPos, text, cls = "") {
    const el = document.createElement("div");
    el.className = "levelup";
    el.textContent = text;
    layer.appendChild(el);
    const pr = project(worldPos);
    if (pr) { el.style.left = `${pr.x}px`; el.style.top = `${pr.y}px`; }
    state.dmgEls.push({ el, pos: worldPos.clone(), t: 0, dx: rand(-6, 6), rise: 34, cls: "lv" });
  }

  /* 히트 이펙트 — 고리 + 섬광 */
  function hitFx(pos, color, scale = 1) {
    if (state.hits.length > 26) {
      const old = state.hits.shift();
      scene.remove(old.g);
      old.g.traverse((o) => { if (o.material && !o.material.userData?.shared) o.material.dispose?.(); });
    }
    const g = new THREE.Group();
    const ring = new THREE.Mesh(
      geo("hitRing", () => new THREE.RingGeometry(0.42, 0.62, 26)),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })
    );
    ring.rotation.x = -Math.PI / 2;
    g.add(ring);
    const flash = new THREE.Mesh(geo("hitFlash", () => new THREE.SphereGeometry(0.30, 10, 8)),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    g.add(flash);
    g.position.copy(pos);
    scene.add(g);
    state.hits.push({ g, ring, flash, t: 0, life: 0.42, scale });
  }

  /* ── 적 스폰 */
  let enemySeq = 0;
  function spawnEnemy(planetKey, type, at) {
    const def = PLANETS[planetKey];
    if (!def) return null;
    const T = ENEMY_TYPES[type] || ENEMY_TYPES.bug;
    let x, z;
    if (at) { x = at.x; z = at.z; } else {
      const zone = ZONES.find((zz) => zz.planet === planetKey) || { ring: [0.5, 0.85] };
      for (let i = 0; i < 14; i++) {
        const a = Math.random() * Math.PI * 2;
        const rr = def.r * rand(zone.ring[0], zone.ring[1]);
        x = def.pos.x + Math.cos(a) * rr;
        z = def.pos.z + Math.sin(a) * rr;
        const near = (FACILITIES[planetKey] || []).some((f) => Math.hypot(def.pos.x + f.x - x, def.pos.z + f.z - z) < 7.5 * (f.scale || 1));
        if (!near) break;
      }
    }
    const gAt = groundAt(x, z);
    if (!gAt) return null;
    const mesh = buildEnemyMesh(type);
    const y = gAt.y + (T.fly || 0);
    mesh.position.set(x, y, z);
    mesh.scale.setScalar(T.scale);
    scene.add(mesh);
    const lvl = 1 + Math.floor(state.kills / 12);
    const e = {
      id: "enemy" + (++enemySeq), type, planet: planetKey, pos: new THREE.Vector3(x, y, z),
      home: new THREE.Vector3(x, y, z), mesh, hp: Math.round(T.hp * (1 + (lvl - 1) * 0.12)), hpMax: Math.round(T.hp * (1 + (lvl - 1) * 0.12)),
      speed: T.speed, dmg: T.dmg, atkCd: T.atkCd, exp: T.exp, r: T.r, h: T.h, fly: T.fly || 0,
      lvl, atkAt: 0, hurtT: 0, dead: false, wander: Math.random() * 6.28, wanderT: 0, target: null,
    };
    state.enemies.push(e);
    state.totalSpawned++;
    return e;
  }

  function pickType(zone) { return pick(zone.types); }

  function seedZones() {
    for (const z of ZONES) {
      const n = z.planet === "arena" ? 2 : 1;
      for (let i = 0; i < n; i++) spawnEnemy(z.planet, pickType(z));
    }
  }

  function zoneCount(planetKey) { return state.enemies.filter((e) => !e.dead && e.planet === planetKey).length; }

  /* ── 적 이동 */
  function moveEnemy(e, tx, tz, dt, speed) {
    const dx = tx - e.pos.x, dz = tz - e.pos.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.05) return;
    const step = Math.min(d, speed * dt);
    const nx = e.pos.x + (dx / d) * step, nz = e.pos.z + (dz / d) * step;
    const g = groundAt(nx, nz);
    if (g && (!g.planet || g.planet === e.planet)) {
      e.pos.x = nx; e.pos.z = nz;
      e.pos.y += (g.y + e.fly - e.pos.y) * Math.min(1, dt * 5);
    } else {
      /* 단 경계에 막히면 옆으로 미끄러진다 */
      const side = Math.random() < 0.5 ? 1 : -1;
      const sx = e.pos.x + (-dz / d) * side * step, sz = e.pos.z + (dx / d) * side * step;
      const g2 = groundAt(sx, sz);
      if (g2 && (!g2.planet || g2.planet === e.planet)) {
        e.pos.x = sx; e.pos.z = sz;
        e.pos.y += (g2.y + e.fly - e.pos.y) * Math.min(1, dt * 5);
      }
    }
    e.mesh.rotation.y = Math.atan2(dx, dz);
  }

  /* ── 캐릭터 → 적 공격 */
  function fire(rec, spec, target) {
    const from = new THREE.Vector3(rec.pos.x, rec.pos.y + rec.h * 0.62, rec.pos.z);
    const to = new THREE.Vector3(target.pos.x, target.pos.y + target.h * 0.55, target.pos.z);
    const mesh = buildShot(spec.kind, spec.color);
    mesh.position.copy(from);
    mesh.lookAt(to);
    scene.add(mesh);
    const dist = from.distanceTo(to);
    const sp = 30 + Math.random() * 8;
    state.shots.push({ mesh, from, to, target, t: 0, dur: Math.max(0.10, dist / sp), spec, rec, trail: 0 });
    rec.attackT = 0.34;
    rec.facing = Math.atan2(to.x - rec.pos.x, to.z - rec.pos.z);
  }

  function damageEnemy(e, amount, byRec, spec) {
    if (e.dead) return;
    const crit = Math.random() < 0.18;
    const dmg = Math.round(amount * (crit ? 1.6 : 1) * rand(0.92, 1.08));
    e.hp -= dmg;
    e.hurtT = 0.22;
    e.target = byRec;
    const p = new THREE.Vector3(e.pos.x, e.pos.y + e.h * 0.7, e.pos.z);
    popup(p, String(dmg), crit ? "crit" : "");
    hitFx(new THREE.Vector3(e.pos.x, e.pos.y + e.h * 0.45, e.pos.z), spec.color, crit ? 1.4 : 1);
    if (e.hp <= 0) killEnemy(e, byRec, spec);
  }

  function killEnemy(e, byRec, spec) {
    e.dead = true;
    e.mesh.visible = false;
    scene.remove(e.mesh);
    const t = state.tags.get(e.id);
    if (t) { t.wrap.remove(); state.tags.delete(e.id); }
    /* 폭발 — 큰 고리 + 파편 */
    hitFx(new THREE.Vector3(e.pos.x, e.pos.y + e.h * 0.5, e.pos.z), spec.color, 2.6);
    hitFx(new THREE.Vector3(e.pos.x, e.pos.y + e.h * 0.5, e.pos.z), 0xffffff, 1.6);
    state.kills++;
    state.killsBy[byRec?.def?.id || "?"] = (state.killsBy[byRec?.def?.id || "?"] || 0) + 1;

    /* 경험치 · 레벨업 */
    if (byRec && !byRec.isPlayer) {
      const def = byRec.def;
      const sp = ATTACKS[def.id] || ATTACKS.raphael;
      const gain = Math.round(e.exp * (1 + (byRec.lvl - 1) * 0.08));
      byRec.exp = (byRec.exp || 0) + gain;
      popup(new THREE.Vector3(byRec.pos.x, byRec.pos.y + byRec.h * 1.05, byRec.pos.z), "+" + gain + " EXP", "exp");
      while (byRec.exp >= expNeed(byRec.lvl)) {
        byRec.exp -= expNeed(byRec.lvl);
        byRec.lvl += 1;
        byRec.hpMax = Math.round(100 + byRec.lvl * 22);
        byRec.hp = byRec.hpMax;
        byRec.atk = (byRec.atk || sp.dmg) + 4;
        popText(new THREE.Vector3(byRec.pos.x, byRec.pos.y + byRec.h * 1.2, byRec.pos.z), `Lv.${byRec.lvl} 상승!`);
        levelBurst(byRec.pos, spec.color);
      }
    } else if (byRec && byRec.isPlayer) {
      state.player.kills++;
      const gain = e.exp;
      state.player.exp += gain;
      popup(new THREE.Vector3(byRec.pos.x, byRec.pos.y + byRec.h * 1.05, byRec.pos.z), "+" + gain + " EXP", "exp");
      while (state.player.exp >= expNeed(state.player.lv)) {
        state.player.exp -= expNeed(state.player.lv);
        state.player.lv += 1;
        popText(new THREE.Vector3(byRec.pos.x, byRec.pos.y + byRec.h * 1.3, byRec.pos.z), `창조자 Lv.${state.player.lv}!`);
        levelBurst(byRec.pos, 0xffd76a);
      }
      byRec.lvl = state.player.lv;
    }
    onStats();
  }

  function levelBurst(pos, color) {
    for (let i = 0; i < 3; i++) hitFx(new THREE.Vector3(pos.x, pos.y + 0.8 + i * 0.7, pos.z), color, 2.0 + i * 0.4);
  }

  /* ── 캐릭터 체력 */
  function damageChar(rec, amount) {
    if (!rec || rec.down) return;
    rec.hp -= amount;
    popup(new THREE.Vector3(rec.pos.x, rec.pos.y + rec.h * 0.9, rec.pos.z), "-" + amount, "hurt");
    hitFx(new THREE.Vector3(rec.pos.x, rec.pos.y + rec.h * 0.5, rec.pos.z), 0xff6b6b, 0.9);
    if (rec.hp <= 0) {
      rec.hp = 0;
      rec.down = true;
      rec.downUntil = Date.now() + 3600;
      rec.hunt = false;
      popText(new THREE.Vector3(rec.pos.x, rec.pos.y + rec.h * 1.1, rec.pos.z), "기절 — 잠시 후 복귀");
    }
  }

  /* ── 캐릭터 이동 (사냥) */
  function huntStep(rec, target, dt, speed) {
    const dist = Math.hypot(target.pos.x - rec.pos.x, target.pos.z - rec.pos.z);
    const spec = ATTACKS[rec.def.id] || ATTACKS.raphael;
    if (dist <= spec.range * 0.9) { rec.moving = false; return true; }
    const here = groundAt(rec.pos.x, rec.pos.z);
    const pk = (here && here.planet) || rec.def.planet;
    const from = new THREE.Vector3(rec.pos.x, rec.pos.y, rec.pos.z);
    const to = target.pos;
    if (!rec.huntPath || !rec.huntPath.length || !rec.huntGoal || rec.huntGoal.distanceTo(to) > 7) {
      rec.huntGoal = to.clone();
      rec.huntPath = (pk === target.planet) ? route(pk, from, to) : [to.clone()];
      if (rec.huntPath && rec.huntPath.length) rec.huntPath.shift(); // 첫 점은 현재 위치
    }
    let tx = to.x, tz = to.z;
    if (rec.huntPath && rec.huntPath.length) {
      const w = rec.huntPath[0];
      if (Math.hypot(w.x - rec.pos.x, w.z - rec.pos.z) < 1.1) rec.huntPath.shift();
      const next = rec.huntPath[0] || to;
      tx = next.x; tz = next.z;
    }
    const dx = tx - rec.pos.x, dz = tz - rec.pos.z;
    const d = Math.hypot(dx, dz) || 1;
    const step = Math.min(d, speed * dt);
    const nx = rec.pos.x + (dx / d) * step, nz = rec.pos.z + (dz / d) * step;
    const g = groundAt(nx, nz);
    if (g && g.y <= rec.pos.y + 0.7) {
      rec.pos.set(nx, g.y, nz);
      rec.facing = Math.atan2(dx, dz);
      rec.moving = true;
    } else {
      rec.huntPath = null;
      rec.moving = false;
    }
    return false;
  }

  /* ── 메인 업데이트 */
  let lastStatsT = 0;
  function onStats() {
    const now = performance.now();
    if (now - lastStatsT < 220) return;
    lastStatsT = now;
    const k = document.getElementById("cKills");
    const l = document.getElementById("cLv");
    if (k) k.textContent = String(state.kills);
    if (l) l.textContent = "Lv." + state.player.lv;
    const pill = document.querySelector(".pill.combat");
    if (pill) pill.classList.toggle("hot", state.battle);
  }

  function update(dt, t, now) {
    const me = chars.get(ME.id);
    state.battle = !!(S.chatOn && state.enemies.some((e) => !e.dead));

    /* 1) 적 출현 타이머 */
    if (!state.noSpawn) for (const z of ZONES) {
      const last = state.lastZoneTry[z.planet] || 0;
      const every = z.every[0] + (z.every[1] - z.every[0]) * Math.random();
      if (now - last > every * 1000 && zoneCount(z.planet) < z.max) {
        state.lastZoneTry[z.planet] = now;
        spawnEnemy(z.planet, pickType(z));
      }
    }

    /* 2) 적 AI */
    for (const e of state.enemies) {
      if (e.dead) continue;
      e.hurtT = Math.max(0, e.hurtT - dt);
      /* 대상 — 같은 섬에 있는 가장 가까운 사람 (창조자 우선) */
      let best = null, bestD = 1e9;
      for (const rec of people) {
        if (rec.down) continue;
        const pl = groundAt(rec.pos.x, rec.pos.z);
        if (!pl || pl.planet !== e.planet) continue;
        const d = Math.hypot(rec.pos.x - e.pos.x, rec.pos.z - e.pos.z);
        if (d < bestD) { bestD = d; best = rec; }
      }
      e.target = best;
      const chase = S.chatOn && best && bestD < 30;
      if (chase) {
        const reach = e.r + 2.4;
        if (bestD > reach) {
          moveEnemy(e, best.pos.x, best.pos.z, dt, e.speed * (bestD < 12 ? 1.15 : 1));
        } else if (now >= e.atkAt) {
          e.atkAt = now + e.atkCd * 1000;
          e.mesh.scale.setScalar(1.18);
          setTimeout(() => { if (e.mesh) e.mesh.scale.setScalar(1.0); }, 120);
          damageChar(best, Math.max(2, Math.round(e.dmg * rand(0.85, 1.15))));
        }
      } else {
        /* 배회 */
        e.wanderT -= dt;
        if (e.wanderT <= 0) {
          e.wanderT = rand(2.2, 5.0);
          const a = Math.random() * Math.PI * 2;
          const rr = rand(2, 9);
          e.wanderGoal = new THREE.Vector3(e.home.x + Math.cos(a) * rr, e.home.y, e.home.z + Math.sin(a) * rr);
        }
        if (e.wanderGoal) moveEnemy(e, e.wanderGoal.x, e.wanderGoal.z, dt, e.speed * 0.35);
      }
      /* 몸 흔들림 · 피격 스쿼시 */
      const bob = Math.sin(t * 2.4 + e.wander) * (e.fly ? 0.22 : 0.05);
      e.mesh.position.set(e.pos.x, e.pos.y + bob + (e.fly ? Math.sin(t * 1.4 + e.wander) * 0.18 : 0), e.pos.z);
      const hurt = e.hurtT > 0 ? 1 + e.hurtT * 0.9 : 1;
      const sq = 1 / Math.sqrt(hurt);
      e.mesh.scale.set(hurt, sq, hurt);
      if (e.type === "slime") {
        const s = 1 + Math.sin(t * 3.2 + e.wander) * 0.07;
        e.mesh.scale.multiply(new THREE.Vector3(1 / s, s, 1 / s));
      }
      if (e.type === "wraith") e.mesh.rotation.y += dt * 0.4;
    }

    /* 3) 창조자 — 입력이 없고 수다모드면 스스로 싸운다 */
    if (me && me.down && now > (me.downUntil || 0)) {
      me.down = false; me.hp = me.hpMax;
      const altar = (FACILITIES.sun || [])[0];
      if (altar) {
        const g = groundAt(altar.x, altar.z);
        if (g) me.pos.set(altar.x, g.y, altar.z);
      }
      popText(new THREE.Vector3(me.pos.x, me.pos.y + me.h * 1.2, me.pos.z), "창조자 복귀");
    }
    if (me && !me.down) {
      const inputActive = inputMag() > 0.08;
      const spec = ATTACKS.chairman;
      if (!me.hunt && me.hp < me.hpMax) me.hp = Math.min(me.hpMax, me.hp + dt * 9);
      if (!S.chatOn) { me.hunt = false; }
      else {
        const myPl = (groundAt(me.pos.x, me.pos.z) || {}).planet || "sun";
        let target = null, td = 1e9;
        for (const e of state.enemies) {
          if (e.dead || e.planet !== myPl) continue;
          const d = Math.hypot(e.pos.x - me.pos.x, e.pos.z - me.pos.z);
          if (d < td) { td = d; target = e; }
        }
        if (target && td < 34 && !inputActive) {
          me.hunt = true;
          const reached = huntStep(me, target, dt, 6.4);
          if (reached && now >= (me.atkAt || 0)) {
            me.atkAt = now + spec.cd * 1000;
            fire(me, spec, target);
          }
        } else {
          me.hunt = false;
          if (target && td < 34 && now >= (me.atkAt || 0) && inputActive) {
            /* 직접 조종 중에도 사거리 안이면 자동 사격(이동은 내가 우선) */
            if (td < spec.range) { me.atkAt = now + spec.cd * 1000; fire(me, spec, target); }
          }
        }
      }
    }

    /* 4) 비서 17명 자율 사냥 */
    for (const rec of people) {
      if (rec.isPlayer) continue;
      if (rec.down) {
        if (now > rec.downUntil) {
          rec.down = false; rec.hp = rec.hpMax;
          popText(new THREE.Vector3(rec.pos.x, rec.pos.y + rec.h * 1.1, rec.pos.z), "복귀");
        }
        rec.hunt = false;
        continue;
      }
      /* 대화 중에는 말풍선을 깨지 않는다 */
      const talking = S.talk && (S.talk.a === rec.def.id || S.talk.b === rec.def.id) && now < S.talk.until;
      if (!S.chatOn || talking) { rec.hunt = false; continue; }
      const spec = ATTACKS[rec.def.id] || ATTACKS.raphael;
      let target = null, td = 1e9;
      for (const e of state.enemies) {
        if (e.dead) continue;
        const pl = groundAt(e.pos.x, e.pos.z);
        if (!pl || pl.planet !== rec.def.planet) continue;
        const d = Math.hypot(e.pos.x - rec.pos.x, e.pos.z - rec.pos.z);
        if (d < td) { td = d; target = e; }
      }
      if (target && td < 30) {
        rec.hunt = true;
        const reached = huntStep(rec, target, dt, rec.speed * 2.1 + 1.2);
        if (reached && now >= (rec.atkAt || 0)) {
          rec.atkAt = now + spec.cd * 1000;
          fire(rec, spec, target);
        }
      } else {
        rec.hunt = false;
      }
      /* 체력 회복 (전투 중이 아닐 때) */
      if (!rec.hunt && rec.hp < rec.hpMax) rec.hp = Math.min(rec.hpMax, rec.hp + dt * 6);
    }

    /* 5) 투사체 */
    for (let i = state.shots.length - 1; i >= 0; i--) {
      const s = state.shots[i];
      s.t += dt;
      const k = Math.min(1, s.t / s.dur);
      const e = s.target;
      if (e && !e.dead) s.to.set(e.pos.x, e.pos.y + e.h * 0.55, e.pos.z);
      const px = s.from.x + (s.to.x - s.from.x) * k;
      const pz = s.from.z + (s.to.z - s.from.z) * k;
      const py = s.from.y + (s.to.y - s.from.y) * k + Math.sin(k * Math.PI) * 0.9;
      s.mesh.position.set(px, py, pz);
      s.mesh.rotation.z += dt * 9;
      s.mesh.rotation.y += dt * 5;
      if (k >= 1) {
        scene.remove(s.mesh);
        state.shots.splice(i, 1);
        if (e && !e.dead) {
          const by = s.rec;
          const base = (by.atk || s.spec.dmg) + ((by.lvl || 1) - 1) * 3;
          damageEnemy(e, base, by, s.spec);
        } else {
          hitFx(new THREE.Vector3(px, py, pz), s.spec.color, 0.8);
        }
        continue;
      }
      if (s.t > 6) { scene.remove(s.mesh); state.shots.splice(i, 1); }
    }

    /* 6) 히트 이펙트 */
    for (let i = state.hits.length - 1; i >= 0; i--) {
      const h = state.hits[i];
      h.t += dt;
      const k = h.t / h.life;
      h.ring.scale.setScalar(1 + k * 3.2 * h.scale);
      h.ring.material.opacity = 0.9 * (1 - k);
      h.flash.scale.setScalar((1 - k) * 2.1 * h.scale + 0.2);
      h.flash.material.opacity = 0.85 * (1 - k);
      if (k >= 1) {
        scene.remove(h.g);
        h.ring.material.dispose(); h.flash.material.dispose();
        state.hits.splice(i, 1);
      }
    }

    /* 7) DOM — 데미지 숫자·적 이름표 */
    for (let i = state.dmgEls.length - 1; i >= 0; i--) {
      const d = state.dmgEls[i];
      d.t += dt;
      const pr = project(new THREE.Vector3(d.pos.x, d.pos.y + d.t * (d.rise ? 2.2 : 1.4), d.pos.z));
      if (!pr || d.t > 1.1) { d.el.remove(); state.dmgEls.splice(i, 1); continue; }
      d.el.style.left = `${pr.x + d.dx}px`;
      d.el.style.top = `${pr.y}px`;
      d.el.style.opacity = String(clamp(1.35 - d.t * 1.5, 0, 1));
    }
    for (const e of state.enemies) {
      if (e.dead) continue;
      const tg = tagFor(e);
      const pr = project(new THREE.Vector3(e.pos.x, e.pos.y + e.h + 1.15, e.pos.z));
      const dist = Math.hypot(camera.position.x - e.pos.x, camera.position.z - e.pos.z);
      if (!pr || dist > 90) { tg.wrap.classList.remove("on"); continue; }
      tg.wrap.classList.add("on");
      tg.wrap.style.transform = `translate(${pr.x}px,${pr.y}px) translate(-50%,-50%)`;
      const nm = ENEMY_TYPES[e.type].name + (e.lvl > 1 ? ` Lv.${e.lvl}` : "");
      if (tg.b.textContent !== nm) tg.b.textContent = nm;
      tg.s.style.width = `${Math.max(0, Math.round(100 * e.hp / e.hpMax))}%`;
    }

    /* 8) 이름표 Lv · 체력 (초당 4회) */
    if (!update._tagT || now - update._tagT > 260) { update._tagT = now; syncNameTags(); }

    /* 9) 죽은 적 정리 */
    if (state.enemies.length > 40) state.enemies = state.enemies.filter((e) => !e.dead);
    onStats();
  }

  /* 초기 스폰 — 화면이 뜨고 조금 뒤 */
  setTimeout(seedZones, 2600);
  setTimeout(() => { if (zoneCount("arena") < 4) spawnEnemy("arena", "golem"); }, 6200);

  return {
    update,
    state,
    spawn: (planet, type, at) => spawnEnemy(planet, type, at),
    spawnWave: (planet = "sun", n = 4) => {
      const zone = ZONES.find((z) => z.planet === planet) || ZONES[0];
      const out = [];
      for (let i = 0; i < n; i++) {
        const e = spawnEnemy(planet, pickType(zone));
        if (e && chars.get("chairman")) {
          const me = chars.get("chairman");
          const a = (i / n) * Math.PI * 2;
          e.pos.set(me.pos.x + Math.cos(a) * 7, me.pos.y, me.pos.z + Math.sin(a) * 7);
          e.mesh.position.copy(e.pos);
          e.home.copy(e.pos);
        }
        if (e) out.push(e.id);
      }
      return out;
    },
    killAll: () => { for (const e of state.enemies) if (!e.dead) killEnemy(e, chars.get("chairman"), ATTACKS.chairman); },
    /* QA — 시간을 빨리 감아 전투·레벨업 루프를 검증한다 (기본: 자동 리스폰 끔) */
    sim: (sec = 10, dt = 1 / 60, opts = {}) => {
      const t0 = Date.now();
      const steps = Math.min(3600, Math.round(sec / dt));
      const prev = state.noSpawn;
      state.noSpawn = opts.spawn !== true;
      for (let i = 0; i < steps; i++) update(dt, i * dt, t0 + i * dt * 1000);
      state.noSpawn = prev;
      return { kills: state.kills, levels: Object.fromEntries(people.map((r) => [r.def.id, r.lvl || 1])), player: { ...state.player }, enemies: state.enemies.filter((e) => !e.dead).length };
    },
    /* QA — 한 명을 레벨업시켜 상승 이펙트를 확인한다 */
    levelUp: (id = "chairman") => {
      const rec = chars.get(id);
      if (!rec) return null;
      const spec = ATTACKS[rec.def.id] || ATTACKS.raphael;
      if (rec.isPlayer) {
        state.player.lv += 1;
        rec.lvl = state.player.lv;
        popText(new THREE.Vector3(rec.pos.x, rec.pos.y + rec.h * 1.3, rec.pos.z), `창조자 Lv.${state.player.lv}!`);
        levelBurst(rec.pos, 0xffd76a);
      } else {
        rec.lvl = (rec.lvl || 1) + 1;
        rec.hpMax = Math.round(100 + rec.lvl * 22);
        rec.hp = rec.hpMax;
        rec.atk = (rec.atk || spec.dmg) + 4;
        popText(new THREE.Vector3(rec.pos.x, rec.pos.y + rec.h * 1.2, rec.pos.z), `Lv.${rec.lvl} 상승!`);
        levelBurst(rec.pos, spec.color);
      }
      onStats();
      return { id, lv: rec.lvl };
    },
    /* QA — 18명 고유 공격 이펙트를 한 화면에 늘어놓는다 (도감 컷) */
    previewAll: () => {
      (state.preview || []).forEach((m) => scene.remove(m));
      state.preview = [];
      const camPos = camera.position.clone();
      const dir = new THREE.Vector3();
      camera.getWorldDirection(dir);
      const right = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0)).normalize();
      const center = camPos.clone().addScaledVector(dir, 16);
      Object.entries(ATTACKS).forEach(([id, spec], i) => {
        const col = i % 6, row = Math.floor(i / 6);
        const m = buildShot(spec.kind, spec.color);
        m.position.copy(center)
          .addScaledVector(right, (col - 2.5) * 2.5)
          .add(new THREE.Vector3(0, (1 - row) * 2.3, 0));
        m.lookAt(camPos);
        m.scale.setScalar(1.5);
        m.userData.previewName = id;
        scene.add(m);
        state.preview.push(m);
      });
      return state.preview.length;
    },
    clearPreview: () => { (state.preview || []).forEach((m) => scene.remove(m)); state.preview = []; },
    /* QA — 화면의 데미지 숫자·히트 이펙트를 치운다 */
    clearFx: () => {
      for (const d of state.dmgEls) d.el.remove();
      state.dmgEls.length = 0;
      for (const h of state.hits) scene.remove(h.g);
      state.hits.length = 0;
      for (const [id, t] of state.tags) { t.wrap.remove(); }
      state.tags.clear();
      return true;
    },
    /* QA — 모든 적을 조용히 치운다 (구도 잡기용) */
    despawnAll: () => {
      for (const e of state.enemies) {
        if (e.dead) continue;
        e.dead = true;
        scene.remove(e.mesh);
        const t = state.tags.get(e.id);
        if (t) { t.wrap.remove(); state.tags.delete(e.id); }
      }
      state.enemies = state.enemies.filter((e) => !e.dead);
      for (const s of state.shots) scene.remove(s.mesh);
      state.shots.length = 0;
      return true;
    },
    stats: () => ({
      enemies: state.enemies.filter((e) => !e.dead).length,
      shots: state.shots.length,
      kills: state.kills,
      totalSpawned: state.totalSpawned,
      player: { ...state.player },
      levels: Object.fromEntries(people.map((r) => [r.def.id, r.lvl || 1])),
      hunting: people.filter((r) => r.hunt).map((r) => r.def.id),
      hp: Object.fromEntries(people.filter((r) => (r.hp || 0) < (r.hpMax || 100)).map((r) => [r.def.id, Math.round(r.hp)])),
    }),
  };
}
