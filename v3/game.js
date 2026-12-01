/* ============================================================================
   창조자의 성소 3D — 풀스크린 오픈월드
   ----------------------------------------------------------------------------
   · Three.js r187 (CDN import map)
   · 행성 4곳 · 빛의 다리 · 시설(제단/분수대/카페/아틀리에/누각/천문대/모닥불)
   · 플레이어 = 0계급 회장 (WASD / 조이스틱), 17명 NPC 자유 산책 + 수다모드
   · 실시간 DB : Supabase pickle_joint_office_board (office3:msg / office3:state)
   · 정직성    : 실제 DB 기록이 없는 구성원은 말을 지어내지 않고 산책만 합니다.
   ============================================================================ */
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { buildArtToy, FIG_SPEC, blobShadowTexture, badgeTexture } from "./figures.js";
import { makeMaterials, addGardenTree, addRock, addGrassPatch, bakeGroup, rng, put, merge } from "./env.js";
import { buildStructure } from "./structures.js";
import { addThrone, addGoldGrove, addHangingLanterns, makeOrbitRing } from "./artdeco.js";
import { initCombat, ATTACKS } from "./combat.js";

/* ─────────────────────────────────────────── 설정 */
const CFG = {
  supabase: {
    url: "https://twoijxuzzfgaxzhuheaz.supabase.co",
    key: "sb_publishable_XFBM2DdIkGZ5ERWM7Le3xg_IOukg7AQ",
    board: "pickle_joint_office_board",
    agents: "pickle_joint_office_agents",
  },
  prefix: "office3:",
  pollMs: 5000,
  talkEveryMs: 10000,
  talkMs: 7000,
  freshMs: 7 * 864e5,
};

const RANKS = {
  0: { label: "0계급 · 창조자", color: "#e2be6c", hex: 0xe2be6c },
  1: { label: "1계급 · 대현자", color: "#34d399", hex: 0x34d399 },
  2: { label: "2계급 · 4계 수호기사", color: "#8fb8e8", hex: 0x8fb8e8 },
  3: { label: "3계급 · 조형술사", color: "#f0a3c0", hex: 0xf0a3c0 },
  4: { label: "4계급 · 정령단", color: "#a78bfa", hex: 0xa78bfa },
};

/* ─────────────────────────────────────────── 행성 & 시설 (로컬 좌표)
   v7 — 섬 반지름·간격을 2~2.4배로 키운 대형 오픈월드 군도.
   섬마다 다층 테라스(tiers)와 그 단을 잇는 계단/경사로(ramps)를 갖는다. */
const PLANETS = {
  sun: {
    name: "창조자 행성", color: 0xe2be6c, ground: 0x6b5326, pos: new THREE.Vector3(0, 0, 0), r: 52,
    tiers: [{ r: 15.0, y: 4.4 }, { r: 25.0, y: 2.9 }, { r: 36.0, y: 1.4 }, { r: 52.0, y: 0 }],
    ramps: [0.45, 2.05, 3.62, 5.15],
  },
  knights: {
    name: "4계 기사단 행성", color: 0x8fb8e8, ground: 0x27324d, pos: new THREE.Vector3(-108, 7, -30), r: 38,
    tiers: [{ r: 9.0, y: 2.0 }, { r: 22.0, y: 1.0 }, { r: 38.0, y: 0 }],
    ramps: [0.95, 2.70, 4.45],
  },
  art: {
    name: "조형술사 행성", color: 0xf0a3c0, ground: 0x452b4c, pos: new THREE.Vector3(102, 9, -28), r: 34,
    tiers: [{ r: 14.0, y: 1.8 }, { r: 22.0, y: 0.9 }, { r: 34.0, y: 0 }],
    ramps: [0.60, 3.30],
  },
  spirit: {
    name: "정령단 행성", color: 0xa78bfa, ground: 0x2d2752, pos: new THREE.Vector3(4, 42, -162), r: 42,
    tiers: [{ r: 13.0, y: 2.6 }, { r: 26.0, y: 1.2 }, { r: 42.0, y: 0 }],
    ramps: [0.25, 1.95, 3.90, 5.45],
  },
  /* v8 — 외곽 위성 섬 3곳 (전투 아레나 · 수련장 · 외곽 광장) */
  arena: {
    name: "전투 아레나 행성", color: 0x9a6cff, ground: 0x2a1b3d, pos: new THREE.Vector3(0, 10, 124), r: 30,
    tiers: [{ r: 11.0, y: 1.8 }, { r: 20.0, y: 0.9 }, { r: 30.0, y: 0 }],
    ramps: [0.90, 2.90, 4.90],
  },
  training: {
    name: "수련장 행성", color: 0x7ee0c8, ground: 0x1e3a36, pos: new THREE.Vector3(126, 4, 66), r: 26,
    tiers: [{ r: 9.0, y: 1.6 }, { r: 17.0, y: 0.8 }, { r: 26.0, y: 0 }],
    ramps: [1.40, 3.90],
  },
  plaza: {
    name: "외곽 광장 행성", color: 0xf0c98a, ground: 0x4a3a24, pos: new THREE.Vector3(-130, 2, 56), r: 24,
    tiers: [{ r: 8.0, y: 1.4 }, { r: 16.0, y: 0.7 }, { r: 24.0, y: 0 }],
    ramps: [2.20, 5.00],
  },
};

const FACILITIES = {
  sun: [
    { id: "altar", name: "성좌 회의 제단", kind: "altar", x: 0, z: 0, scale: 1.55 },
    { id: "plaza", name: "창조자 대광장", kind: "plaza", x: 0, z: 25 },
    { id: "fountain", name: "별빛 분수대", kind: "fountain", x: -29, z: 4, scale: 1.55 },
    { id: "garden", name: "빛의 정원", kind: "garden", x: 28, z: 6, scale: 1.5 },
    { id: "cascade", name: "수정 폭포 광장", kind: "cascade", x: 24, z: -22 },
    { id: "walk", name: "별빛 산책 정자", kind: "pavilion", x: -33, z: 30, scale: 1.25 },
  ],
  knights: [
    { id: "cafe", name: "별빛 테라스 카페", kind: "cafe", x: 14, z: -6, scale: 1.5 },
    { id: "pavilion", name: "달빛 누각", kind: "pavilion", x: -16, z: -6, scale: 1.6 },
    { id: "pool", name: "별못", kind: "pool", x: -9, z: 18, scale: 1.5 },
    { id: "forge", name: "아티팩트 대장간", kind: "forge", x: 16, z: 15 },
    { id: "lookout", name: "기사단 망대", kind: "deck", x: 2, z: -26, scale: 1.3 },
  ],
  art: [
    { id: "atelier", name: "크리스탈 아틀리에", kind: "atelier", x: 0, z: 0, scale: 1.5 },
    { id: "library", name: "대도서관 아카이브", kind: "library", x: 16, z: -10 },
    { id: "crystal", name: "수정 정원", kind: "crystal", x: 15, z: 14, scale: 1.5 },
  ],
  spirit: [
    { id: "orrery", name: "회전 혼천의 천문대", kind: "orrery", x: 0, z: -4 },
    { id: "fire", name: "모닥불 카페테리아", kind: "fire", x: 16, z: 10, scale: 1.7 },
    { id: "rune", name: "성좌 룬", kind: "rune", x: 18, z: -18, scale: 1.6 },
    { id: "rail", name: "별빛 난간", kind: "rail", x: -18, z: 14, scale: 1.6 },
  ],
  arena: [
    { id: "ring", name: "결투 아레나", kind: "arena", x: 0, z: 0, scale: 1.15 },
    { id: "gate", name: "관전자 문", kind: "pavilion", x: 0, z: -25, scale: 1.15 },
    { id: "braziers", name: "횃불 성벽", kind: "fire", x: 20, z: 14, scale: 1.4 },
  ],
  training: [
    { id: "dojo", name: "별빛 수련장", kind: "dojo", x: -4, z: 2, scale: 1.35 },
    { id: "spring", name: "회복의 샘", kind: "pool", x: 14, z: 13, scale: 1.2 },
    { id: "shards", name: "수정 훈련석", kind: "crystal", x: -14, z: 13, scale: 1.1 },
  ],
  plaza: [
    { id: "market", name: "외곽 별빛 광장", kind: "plaza", x: 0, z: 0, scale: 1.45 },
    { id: "grove", name: "위성 정원", kind: "garden", x: -14, z: -12, scale: 1.3 },
  ],
};

/* ─────────────────────────────────────────── 다층 테라스 지형
   · tiers 는 바깥→안쪽 순서로 r 이 작아지며 y 가 높아진다
   · ramps 각도 부근에서만 단 경계를 부드럽게 이어(계단/경사로),
     그 밖의 경계는 벽으로 막아 걸어 올라가지 못하게 한다. */
const TAU = Math.PI * 2;
const RAMP_HALF = 0.085;   // 경사로 각폭(라디안)
const RAMP_BAND = 3.0;     // 경사로가 단 경계를 잇는 폭(반지름 방향)
function angDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= TAU;
  while (d < -Math.PI) d += TAU;
  return d;
}
function tierAt(def, d) {
  for (const t of def.tiers) if (d <= t.r) return t.y;
  return 0;
}
function terrainH(def, d, ang) {
  let y = tierAt(def, d);
  for (const ra of def.ramps || []) {
    if (Math.abs(angDiff(ang, ra)) > RAMP_HALF) continue;
    for (let k = 0; k < def.tiers.length - 1; k++) {
      const inner = def.tiers[k], outer = def.tiers[k + 1];
      const edge = inner.r;
      if (d > edge - RAMP_BAND && d < edge + RAMP_BAND) {
        const t = (d - (edge - RAMP_BAND)) / (2 * RAMP_BAND);
        return inner.y + (outer.y - inner.y) * (t * t * (3 - 2 * t));
      }
    }
    return y;
  }
  return y;
}
const terrainAt = (def, lx, lz) => terrainH(def, Math.hypot(lx, lz), Math.atan2(lz, lx));

/* 테라스 단과 계단을 실제 지오메트리로 올린다 (정적 → bakePlanets 가 병합) */
const TERRACE_MAT = { m: null };
function terraceMat() {
  if (TERRACE_MAT.m) return TERRACE_MAT.m;
  const map = MATS.stone.map.clone();
  map.needsUpdate = true;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(9, 9);
  const nm = MATS.stone.normalMap ? MATS.stone.normalMap.clone() : null;
  if (nm) { nm.needsUpdate = true; nm.wrapS = nm.wrapT = THREE.RepeatWrapping; nm.repeat.set(9, 9); }
  TERRACE_MAT.m = new THREE.MeshPhysicalMaterial({
    map, normalMap: nm, normalScale: new THREE.Vector2(0.8, 0.8),
    color: 0xf2cf92, roughness: 0.82, metalness: 0.0,
    specularIntensity: 0.22, envMapIntensity: 0.20,
    emissive: 0x7a5218, emissiveIntensity: 1.05,
  });
  TERRACE_MAT.m.name = "terrace";
  return TERRACE_MAT.m;
}
function buildTerraces(def, g) {
  const B = {};
  const push = (k, geo) => (B[k] = B[k] || []).push(geo);
  for (let i = 0; i < def.tiers.length - 1; i++) {
    const t = def.tiers[i];
    push("terrace", put(new THREE.CylinderGeometry(t.r, t.r + 0.60, t.y, 96, 1), 0, t.y / 2, 0));
    push("gold", put(new THREE.TorusGeometry(t.r, 0.055, 4, 96), 0, t.y + 0.01, 0, Math.PI / 2));
    push("brass", put(new THREE.TorusGeometry(t.r + 0.34, 0.035, 4, 96), 0, t.y * 0.55, 0, Math.PI / 2));
  }
  /* 계단 — 경사로 각도마다 단 경계를 잇는 계단 7단 + 금빛 난간 */
  for (const ang of def.ramps || []) {
    const dx = Math.cos(ang), dz = Math.sin(ang);
    for (let i = 0; i < def.tiers.length - 1; i++) {
      const inner = def.tiers[i], outer = def.tiers[i + 1];
      const edge = inner.r;
      const N = 7;
      for (let s = 0; s < N; s++) {
        const rc = edge + RAMP_BAND - 2 * RAMP_BAND * ((s + 0.5) / N);
        const y = terrainH(def, rc, ang);
        const w = 2 * RAMP_HALF * 1.18 * rc;
        const depth = (2 * RAMP_BAND / N) * 1.10;
        push("terrace", put(new THREE.BoxGeometry(w, 0.42, depth), dx * rc, y - 0.21, dz * rc, 0, -ang, 0));
        push("gold", put(new THREE.BoxGeometry(w * 0.98, 0.05, 0.16), dx * rc, y + 0.01, dz * (rc - depth * 0.5), 0, -ang, 0));
      }
    }
  }
  bakeGroup(g, B, { ...MATS, terrace: terraceMat() }, true);
}

const AGENTS = [
  { id: "raphael", name: "라파엘", owner: "조민수", role: "수석 아키텍트", rank: 1, group: "core", fig: "raphael", planet: "sun", status: "working" },
  { id: "sudaeng", name: "수댕", owner: "박준아", role: "4계 수호기사", rank: 2, group: "core", fig: "sudaeng", planet: "knights", status: "working" },
  { id: "mother", name: "어머님 비서", owner: "양경숙", role: "4계 수호기사", rank: 2, group: "core", fig: "mother", planet: "knights", status: "working" },
  { id: "brother", name: "형님 비서", owner: "조민석", role: "4계 수호기사", rank: 2, group: "core", fig: "brother", planet: "knights", status: "working" },
  ...[1, 2, 3, 4, 5].map((n) => ({ id: "pally" + n, name: "Pally " + n + "호", owner: "외부", role: "조형술사", rank: 3, group: "pally", fig: "pally", inst: n, planet: n === 5 ? "arena" : "art", status: "waiting" })),
  ...[1, 2, 3, 4].map((n) => ({ id: "haq" + n, name: "하크 " + n + "호", owner: "외부", role: "정령단 · 리서치", rank: 4, group: "haq", fig: "haq", inst: n, planet: n === 4 ? "training" : "spirit", status: "waiting" })),
  ...[1, 2].map((n) => ({ id: "cue" + n, name: "Cue " + n + "호", owner: "외부", role: "정령단 · 일정", rank: 4, group: "cue", fig: "cue", inst: n, planet: n === 2 ? "plaza" : "spirit", status: "waiting" })),
  { id: "buoy", name: "부이 AI", owner: "외부", role: "정령단 · 대화", rank: 4, group: "misc", fig: "buoy", planet: "plaza", status: "waiting" },
  { id: "keyring", name: "키링 AI", owner: "외부", role: "정령단 · 알림", rank: 4, group: "misc", fig: "keyring", planet: "spirit", status: "waiting" },
];

const ME = { id: "chairman", name: "회장", rank: 0, fig: "chairman", planet: "sun", group: "core", role: "창조자", owner: "조민수", status: "working" };
const ALL_AGENTS = [ME, ...AGENTS];
const BY_ID = new Map(ALL_AGENTS.map((a) => [a.id, a]));
const ST_LABEL = { working: "근무 중", away: "자리비움", waiting: "연동 대기" };
const ST_CLASS = { working: "work", away: "away", waiting: "wait" };
const FILTERS = [
  { id: "all", label: "전체", match: () => true },
  { id: "core", label: "4계", match: (a) => a.group === "core" },
  { id: "pally", label: "Pally", match: (a) => a.group === "pally" },
  { id: "haq", label: "하크", match: (a) => a.group === "haq" },
  { id: "cue", label: "Cue", match: (a) => a.group === "cue" },
  { id: "misc", label: "부이·키링", match: (a) => a.group === "misc" },
];

const S = {
  msgs: [], states: {}, focus: {}, selected: null, chatOn: true, talk: null,
  online: true, busy: false, lastSync: 0, filter: "all", near: null, sprint: false,
};

/* ─────────────────────────────────────────── 작은 도구 */
const avatarOf = (a) => `v3/img/${a.inst ? a.fig + a.inst : a.fig}.webp`;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
/* DOM 구성 헬퍼 — innerHTML 대신 노드를 만든다 */
const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
};
const el2 = el;
const avatarNode = (a) => {
  const img = document.createElement("img");
  img.src = avatarOf(a);
  img.alt = "";
  return img;
};
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const kstTime = (d) => new Date(d).toLocaleTimeString("ko-KR", { timeZone: "Asia/Seoul", hour: "2-digit", minute: "2-digit", hour12: false });
const statusOf = (id) => S.states[id]?.status || BY_ID.get(id)?.status || "waiting";
const latestOf = (id) => { for (let i = S.msgs.length - 1; i >= 0; i--) if (S.msgs[i].agent === id) return S.msgs[i]; return null; };
const focusOf = (id) => S.focus[id] || null;
const isActive = (id) => {
  const now = Date.now();
  const m = latestOf(id); if (m && now - m.at < CFG.freshMs) return true;
  const f = focusOf(id); if (f && f.at && now - f.at < CFG.freshMs) return true;
  return false;
};
const bubbleTextOf = (id) => { const m = latestOf(id); if (m) return m.text; const f = focusOf(id); return f ? f.text : ""; };

function toast(msg, isErr = false) {
  const el = $("#toast");
  el.textContent = msg;
  el.classList.toggle("err", !!isErr);
  el.classList.add("on");
  clearTimeout(toast._t);
  toast._t = setTimeout(() => el.classList.remove("on"), 2400);
}

/* say.html — 외부 AI 자동 입장 링크
   · 외부 AI 가 열어야 하므로 항상 공개 주소여야 한다.
     APK(127.0.0.1 로컬 서버)·로컬 테스트에서는 공개 Pages 주소를 쓴다. */
const SAY_PUBLIC_BASE = "https://jominsu039-code.github.io/pickle-mythic-office/";
const sayLink = (id) => {
  const loopback = ["localhost", "127.0.0.1", "0.0.0.0", "::1"].includes(location.hostname) || location.protocol === "file:";
  const base = loopback ? SAY_PUBLIC_BASE : location.origin + location.pathname.replace(/[^/]*$/, "");
  return `${base}say.html?id=${encodeURIComponent(id)}&auto=1`;
};
/* 클립보드가 막힌 브라우저(비보안·권한)용 대체 경로 */
async function copyText(t, okMsg) {
  try {
    await navigator.clipboard.writeText(t);
    toast(okMsg);
    return true;
  } catch {
    const ta = document.createElement("textarea");
    ta.value = t;
    ta.setAttribute("readonly", "readonly");
    ta.style.position = "fixed";
    ta.style.top = "-1000px";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand("copy"); } catch { ok = false; }
    ta.remove();
    toast(ok ? okMsg : "복사가 막혔어요 — 프롬프트를 길게 눌러 직접 선택해 주세요", !ok);
    return ok;
  }
}

/* ─────────────────────────────────────────── Supabase */
async function sb(path, { method = "GET", body, prefer = "return=representation" } = {}) {
  const { url, key } = CFG.supabase;
  const ac = new AbortController();
  const to = setTimeout(() => ac.abort(), 8000);
  let res;
  try {
    res = await fetch(`${url}/rest/v1/${path}`, {
      method,
      headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json", Prefer: prefer },
      body: body ? JSON.stringify(body) : undefined,
      signal: ac.signal,
    });
  } finally { clearTimeout(to); }
  if (!res.ok) {
    let m = `HTTP ${res.status}`;
    try { const j = await res.json(); m = j.message || j.hint || m; } catch { /* keep */ }
    throw new Error(m);
  }
  const t = await res.text();
  return t ? JSON.parse(t) : null;
}
async function pull() {
  const board = CFG.supabase.board;
  const like = encodeURIComponent(`${CFG.prefix}%`);
  const q = `${board}?select=id,author_id,author_name,headline,body,created_at&headline=like.${like}&order=created_at.desc&limit=240`;
  const [rows, agents] = await Promise.all([
    sb(q),
    sb(`${CFG.supabase.agents}?select=id,display_name,status,focus,updated_at&id=in.(raphael,selene)`).catch(() => []),
  ]);
  const msgs = [], states = {};
  for (const r of (rows || []).slice().reverse()) {
    let o = null;
    try { o = JSON.parse(r.body || "null"); } catch { continue; }
    if (!o || !BY_ID.has(r.author_id)) continue;
    if (r.headline === `${CFG.prefix}state`) states[r.author_id] = { status: o.st || "working", rowId: r.id, at: Date.parse(r.created_at) };
    else if (r.headline === `${CFG.prefix}msg`) {
      if (!o.tx) continue;
      msgs.push({ id: r.id, agent: r.author_id, text: String(o.tx).slice(0, 600), status: o.st || null, at: Date.parse(r.created_at) });
      if (o.st && !states[r.author_id]) states[r.author_id] = { status: o.st, rowId: null, at: Date.parse(r.created_at) };
    }
  }
  S.msgs = msgs; S.states = states;
  const map = { raphael: "raphael", selene: "sudaeng" };
  S.focus = {};
  for (const a of agents || []) {
    const id = map[a.id];
    if (id && a.status) S.focus[id] = { text: a.status, at: a.updated_at ? Date.parse(a.updated_at) : 0 };
  }
  S.lastSync = Date.now(); S.online = true;
}
async function refresh() {
  if (S.busy) return;
  S.busy = true;
  try { await pull(); renderHUD(); }
  catch (e) { S.online = false; renderHUD(); }
  finally { S.busy = false; }
}
async function putState(id, status) {
  const cur = S.states[id];
  const body = JSON.stringify({ v: 3, t: "state", st: status });
  if (cur && cur.rowId) {
    await sb(`${CFG.supabase.board}?id=eq.${cur.rowId}`, { method: "PATCH", body: { body } });
    cur.status = status;
    return;
  }
  const [row] = await sb(CFG.supabase.board, {
    method: "POST",
    body: [{ author_id: id, author_name: BY_ID.get(id).name, kind: "log", headline: "office3:state", body }],
  });
  S.states[id] = { status, rowId: row.id, at: Date.parse(row.created_at) };
}

/* ═══════════════════════════════════════════ 3D 무대 — GPU 진단 · 자동 복구
   ----------------------------------------------------------------------------
   안드로이드 WebView 는 GPU 메모리가 부족하거나 드라이버가 리셋되면
   WebGL 컨텍스트를 조용히 잃는다 → 3D 만 새까맣고 HUD 는 멀쩡한 '검은 화면'.
   그래서 이 화면은
     · 컨텍스트를 잃으면 스스로 재연결을 요청하고,
     · 실제로 그려졌는지 캔버스 픽셀을 읽어 확인하고(검으면 화질을 낮춰 재시도),
     · 끝까지 안 되면 화면 아래 배너에 '이유'를 적어 보여 준다.
   조용한 검은 화면은 이제 없다. */
const canvas = $("#scene");
const APP_UA = /CreatorSanctumApp/.test(navigator.userAgent);
const QS = new URLSearchParams(location.search);
const MOBILE = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
const NO_ADAPT = QS.has("noadapt");   // QA 캡처용: 자동 화질 조정 끔
const SNAP_KEEP = QS.has("snap");     // QA 캡처용: 마지막 프레임을 캔버스에 보존

const STAGES = ["최고 화질", "표준(블룸 끔)", "가벼움(직접 렌더)", "안전 모드"];
const diag = {
  aniso: 4,
  stage: QS.get("lite") === "1" ? 2 : 0,   // 0 최고 · 1 블룸 끔 · 2 직접 렌더 · 3 안전
  reasons: [], lost: 0, restored: 0, drawn: 0,
  blackProbes: 0, okDraw: false, fps: 0, gpu: "",
};
window.__sanctumDiag = diag;

function msgOf(e) {
  if (!e) return "알 수 없음";
  return String(e.message || e).slice(0, 180);
}
/* 네이티브(logcat)로도 남겨 사용자가 로그를 보내면 원인을 바로 안다 */
function reportNative(msg) {
  try {
    if (window.SanctumDiag && window.SanctumDiag.log) window.SanctumDiag.log(String(msg).slice(0, 400));
  } catch { /* 브리지 없음(웹) */ }
}

/* 화면 아래 진단 배너 — 검은 화면 대신 '왜' 를 보여 준다 */
function showDiag(msg, kind = "warn", sticky = false) {
  reportNative(msg);
  const el = $("#diag");
  if (!el) return;
  const m = el.querySelector(".dmsg");
  if (m) m.textContent = msg;
  el.dataset.kind = kind;
  el.hidden = false;
  clearTimeout(showDiag._t);
  if (!sticky) showDiag._t = setTimeout(() => { el.hidden = true; }, kind === "ok" ? 4200 : 7000);
  el.dataset.sticky = sticky ? "1" : "0";
}
$("#diagClose")?.addEventListener("click", () => { const d = $("#diag"); if (d) d.hidden = true; });

/* WebGLRenderer 생성 — 안드로이드 WebView 에서 검은 화면을 막는 설정으로 단계적 재시도 */
function createRenderer() {
  const base = {
    canvas,
    antialias: diag.stage === 0,
    powerPreference: diag.stage === 0 ? "high-performance" : "default",
    // WebView 는 프레임버퍼를 합성하는 순간 검게 나오는 사례가 있어 앱에서는 보존 버퍼를 쓴다.
    preserveDrawingBuffer: APP_UA || SNAP_KEEP,
    failIfMajorPerformanceCaveat: false,
    alpha: false,
    stencil: false,
  };
  const tries = [
    base,
    { ...base, antialias: false, powerPreference: "default" },
    { ...base, antialias: false, powerPreference: "default", preserveDrawingBuffer: true },
  ];
  let last = null;
  for (const opt of tries) {
    try { return new THREE.WebGLRenderer(opt); } catch (e) { last = e; }
  }
  throw last || new Error("WebGLRenderer 생성 실패");
}

let renderer;
try {
  renderer = createRenderer();
} catch (e) {
  showDiag("이 폰의 WebView 에서 3D(WebGL)를 열 수 없습니다 — " + msgOf(e)
    + " · Play 스토어에서 Android System WebView·Chrome 업데이트 후 다시 열어 주세요.", "err", true);
  throw e;
}

/* ─────────────────────────────────────────── 화질 (v8.0)
   v1.3.1 APK 는 앱(WebView)에서 픽셀비율을 1.5 로 잘라 두어 폰의 실제 해상도보다
   낮게 그린 뒤 늘려 보여 줬다 → 글자·얼굴·판석이 뭉개져 보였다.
   v8 은 기기의 devicePixelRatio 를 최대 2.5배까지 그대로 반영하고,
   HUD '화질' 메뉴에서 고화질(2.5×) · 균형(1.75×) · 절전(1.0×) 을 고를 수 있다.
   검은 화면 자동 복구(applyStage 강등)는 그대로 살아 있다 — 강등은 화질 '모드'가
   아니라 안전 단계(stage)로만 내려가고, 사용자가 고른 모드는 유지된다. */
let composer = null;
let bloomPass = null;
const QUALITY_MODES = {
  high: { label: "고화질", cap: 2.5, shadow: 2048, bloom: true, bloomScale: 0.85, aa: true },
  balanced: { label: "균형", cap: 1.75, shadow: 1536, bloom: true, bloomScale: 0.7, aa: true },
  saver: { label: "절전", cap: 1.0, shadow: 1024, bloom: false, bloomScale: 0.55, aa: false },
};
const QUAL = { mode: "high", stage: 0, fixed: false };
try {
  const q = localStorage.getItem("sanctum.quality");
  if (q && QUALITY_MODES[q]) QUAL.mode = q;
} catch { /* 사생활 보호 모드 등 */ }
const MAX_ANISO = (() => { try { return renderer.capabilities.getMaxAnisotropy() || 4; } catch { return 4; } })();
diag.aniso = MAX_ANISO;

/* 현재 모드·안전 단계에서 허용되는 픽셀비율 상한 */
function pixelCap() {
  const m = QUALITY_MODES[QUAL.mode];
  if (QUAL.stage >= 3) return Math.min(m.cap, 0.9);
  if (QUAL.stage === 2) return Math.min(m.cap, 1.5);   // 직접 렌더에서도 1.5배는 유지 — 흐려지지 않게
  if (QUAL.stage === 1) return Math.min(m.cap, 1.75);
  return m.cap;
}
function applyPixelRatio() {
  const want = Math.min(devicePixelRatio || 1, pixelCap());
  const pr = Math.max(0.75, want);
  renderer.setPixelRatio(pr);
  if (composer) {
    try { composer.setPixelRatio(pr); } catch { /* 구버전 */ }
  }
  return pr;
}
QUAL.dpr = applyPixelRatio();
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.02;
renderer.shadowMap.enabled = diag.stage < 2;
renderer.info.autoReset = false;
renderer.shadowMap.type = THREE.PCFShadowMap;
try {
  const gl = renderer.getContext();
  const dbg = gl && gl.getExtension("WEBGL_debug_renderer_info");
  diag.gpu = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)).slice(0, 90) : "";
  diag.webgl = gl ? gl.getParameter(gl.VERSION) : "";
} catch { /* 진단 전용 정보 */ }

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x0a0a1e, 0.00105);

/* 카메라 · 조명 */
function camDefaults() {
  const a = innerWidth / innerHeight;
  const portrait = a < 0.9;
  const wide = a > 1.9;
  // 가로로 눕힌 폰(예: 844×390)은 세로가 짧으니 같은 인물 크기를 유지하면서
  // 좌우를 넓게 보여 주도록 시야각·높이·거리를 따로 잡는다.
  const flat = a > 1.5 && innerHeight < 560;
  if (flat) return { fov: 48, pitch: 0.40, dist: 34 };
  return {
    fov: portrait ? 55 : a < 1.3 ? 51 : wide ? 40 : 45,
    pitch: portrait ? 0.42 : wide ? 0.36 : 0.40,
    dist: portrait ? 42 : wide ? 42 : 43,
  };
}
const camera = new THREE.PerspectiveCamera(48, innerWidth / innerHeight, 0.1, 4200);
function fitFov() {
  const d = camDefaults();
  camera.fov = d.fov;
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  camBaseFov = d.fov;
  return d;
}
let camBaseFov = 48;
fitFov();

scene.add(new THREE.HemisphereLight(0xb0a6d8, 0x2a1a0e, 0.30));
let key = new THREE.DirectionalLight(0xffd9a0, 7.4);
key.position.set(34, 58, 30);
key.castShadow = true;
key.shadow.mapSize.set(MOBILE ? 1024 : 2048, MOBILE ? 1024 : 2048);
key.shadow.camera.near = 1;
key.shadow.camera.far = 260;
key.shadow.camera.left = -95; key.shadow.camera.right = 95;
key.shadow.camera.top = 95; key.shadow.camera.bottom = -95;
key.shadow.bias = -0.0009;
key.shadow.normalBias = 0.55;
scene.add(key);
scene.add(key.target);
/* 그림자 해상도 — 화질 모드에 맞춘다 (고화질 2048: 폰에서도 또렷하게) */
key.shadow.mapSize.set(QUALITY_MODES[QUAL.mode].shadow, QUALITY_MODES[QUAL.mode].shadow);
const rim = new THREE.DirectionalLight(0x9d84ff, 2.0);
rim.position.set(-46, 30, -54);
scene.add(rim);
const warmFill = new THREE.PointLight(0xffa257, 24, 64, 2);
warmFill.position.set(0, 26, 0);
scene.add(warmFill);
const camLight = new THREE.PointLight(0xffe6c8, 38, 34, 2);
scene.add(camLight);
/* 성소 한가운데서 퍼지는 내리쬐는 금빛 — 바닥이 보랏빛으로 죽지 않게 */
const islandGlow = new THREE.PointLight(0xffb877, 260, 46, 2);
islandGlow.position.set(0, 13, 2);
scene.add(islandGlow);

/* ─────────────────────────────────────────── 후처리 · 화질 단계
   EffectComposer 는 기본으로 HalfFloat 렌더타깃을 쓴다. 그 확장이 없는 GPU 에서는
   프레임버퍼가 incomplete 가 되어 화면이 통째로 검게 나온다 → 지원 여부를 보고 타입을 고른다. */

function halfFloatOK() {
  try {
    const gl = renderer.getContext();
    if (!gl) return false;
    return !!(gl.getExtension("EXT_color_buffer_half_float") || gl.getExtension("EXT_color_buffer_float"));
  } catch { return false; }
}

function buildComposer() {
  if (composer) { try { composer.dispose(); } catch { /* 이미 정리됨 */ } }
  composer = null; bloomPass = null;
  if (diag.stage >= 2) return null;
  try {
    const pr = renderer.getPixelRatio() || 1;
    /* HalfFloat 는 일부 WebView GPU 에서 '확장은 있는데 프레임버퍼가 검게' 나온다
       (SwiftShader·일부 Mali 에서 실측). v8 은 기본을 8bit(UnsignedByte) 로 두어
       어떤 GPU 에서도 화면이 나오게 하고, 필요하면 ?rt=half 로만 시험한다. */
    const useHalf = QS.get("rt") === "half" && halfFloatOK();
    const rt = new THREE.WebGLRenderTarget(
      Math.max(1, Math.floor(innerWidth * pr)), Math.max(1, Math.floor(innerHeight * pr)),
      { type: useHalf ? THREE.HalfFloatType : THREE.UnsignedByteType, depthBuffer: true, stencilBuffer: false }
    );
    const c = new EffectComposer(renderer, rt);
    c.addPass(new RenderPass(scene, camera));
    /* 블룸 — v8 은 반경을 줄이고 켜는 픽셀을 올려 '번짐'보다 '광채'에 가깝게 (선명도 유지) */
    const mode = QUALITY_MODES[QUAL.mode];
    const bs = MOBILE ? Math.min(1, mode.bloomScale) : 1;
    const strength = MOBILE ? 0.38 : 0.42;
    bloomPass = new UnrealBloomPass(new THREE.Vector2(innerWidth * bs, innerHeight * bs), strength, 0.32, 0.90);
    bloomPass.enabled = diag.stage === 0 && mode.bloom;
    c.addPass(bloomPass);
    c.addPass(new OutputPass());
    c.setPixelRatio(pr);
    c.setSize(innerWidth, innerHeight);
    composer = c;
    return c;
  } catch (e) {
    diag.reasons.push("후처리 준비 실패: " + msgOf(e));
    reportNative("composer build failed: " + msgOf(e));
    composer = null;
    return null;
  }
}

/* 그림자·포그 설정이 바뀌면 재질을 다시 컴파일해야 반영된다 */
function refreshMaterials() {
  try {
    scene.traverse((o) => {
      const m = o.material;
      if (!m) return;
      for (const mat of (Array.isArray(m) ? m : [m])) if (mat) mat.needsUpdate = true;
    });
  } catch { /* 아직 비어 있는 무대 */ }
}

let __stageInit = false;
/* 화질 단계 — 0 최고 / 1 블룸 끔 / 2 직접 렌더 / 3 안전 */
function applyStage(n, why) {
  const next = Math.max(0, Math.min(3, n));
  const changed = !__stageInit || next !== diag.stage;
  __stageInit = true;
  diag.stage = next;
  QUAL.stage = next;
  if (why && changed) {
    if (diag.reasons[diag.reasons.length - 1] !== why) diag.reasons.push(why);
    reportNative("화질 " + next + "(" + STAGES[next] + ")로 전환: " + why);
  }
  const mode = QUALITY_MODES[QUAL.mode];
  QUAL.dpr = applyPixelRatio();
  renderer.setSize(innerWidth, innerHeight);
  const hadShadows = renderer.shadowMap.enabled;
  /* 그림자를 끄면 모든 재질을 다시 컴파일해야 해서(수십 초) 단계 2에서는 유지하고 해상도만 낮춘다 */
  renderer.shadowMap.enabled = next < 3;
  const shadowChanged = hadShadows !== renderer.shadowMap.enabled;
  if (key) {
    const s = next >= 2 ? 1024 : mode.shadow;
    if (key.shadow.mapSize.x !== s) {
      key.shadow.mapSize.set(s, s);
      try { if (key.shadow.map) { key.shadow.map.dispose(); key.shadow.map = null; } } catch { /* */ }
    }
  }
  if (next >= 2) { if (composer) buildComposer(); }        // buildComposer 가 정리하고 null 을 돌려준다
  else {
    if (!composer) buildComposer();
    if (bloomPass) bloomPass.enabled = next === 0 && mode.bloom;
    if (composer) { try { composer.setPixelRatio(QUAL.dpr); } catch { /* */ } composer.setSize(innerWidth, innerHeight); }
  }
  /* 그림자 on/off 가 바뀔 때만 셰이더를 다시 컴파일한다 (모든 재질 needsUpdate 는 수십 초 걸린다) */
  if (shadowChanged) refreshMaterials();
  if (changed && next > 0) {
    const perf = why && why.startsWith("프레임");
    const msg = perf
      ? `화면이 느려 ${STAGES[next]} 모드로 자동 조정했습니다 · ${why} (화질 메뉴에서 되돌릴 수 있어요)`
      : `3D 화면을 그리지 못해 ${STAGES[next]} 모드로 자동 전환했습니다` + (why ? ` · ${why}` : "");
    showDiag(msg, perf ? "info" : "info");
  }
}

/* 사용자가 고른 화질 모드 — 안전 단계를 풀고 그 모드로 다시 그린다 */
function applyQuality(mode, why = "사용자 선택") {
  if (!QUALITY_MODES[mode]) return QUAL.mode;
  QUAL.mode = mode;
  try { localStorage.setItem("sanctum.quality", mode); } catch { /* */ }
  __stageInit = false;
  applyStage(0, `${why}: ${QUALITY_MODES[mode].label}`);
  resetSelfCheck();
  reportNative(`화질 모드 ${mode} · dpr ${QUAL.dpr.toFixed(2)} · 그림자 ${QUALITY_MODES[mode].shadow}`);
  return QUAL.mode;
}

/* 실제 렌더 — 후처리가 터지면 그 자리에서 직접 렌더로 넘어간다 */
function drawScene() {
  if (diag.stage < 2 && composer) {
    try { composer.render(); diag.drawn++; return; }
    catch (e) {
      showDiag("후처리 렌더 오류 — 직접 렌더로 전환합니다 · " + msgOf(e), "err");
      applyStage(2, "후처리 렌더 오류: " + msgOf(e));
    }
  }
  renderer.render(scene, camera);
  diag.drawn++;
}

/* 캔버스 중심부를 실제로 읽어 '그려졌는지' 확인한다 (검은 화면 자가 진단) */
const probeBuf = new Uint8Array(24 * 24 * 4);
function canvasIsBlack() {
  let gl = null;
  try { gl = renderer && renderer.getContext(); } catch { return false; }
  if (!gl) return false;
  if (gl.isContextLost && gl.isContextLost()) return true;
  try {
    renderer.setRenderTarget(null);
    const w = gl.drawingBufferWidth | 0, h = gl.drawingBufferHeight | 0;
    if (!w || !h) return false;
    const bw = Math.min(24, w), bh = Math.min(24, h);
    const x = Math.max(0, (w - bw) >> 1), y = Math.max(0, (h - bh) >> 1);
    gl.readPixels(x, y, bw, bh, gl.RGBA, gl.UNSIGNED_BYTE, probeBuf);
    for (let i = 0; i < bw * bh * 4; i += 4) {
      if (probeBuf[i] > 3 || probeBuf[i + 1] > 3 || probeBuf[i + 2] > 3) return false;
    }
    return true;
  } catch { return false; }
}

const selfCheck = { t0: 0, probes: 0, at: [2500, 4500, 7000], fpsT: 0, fpsN: 0, down: 0, done: false };
function resetSelfCheck() {
  selfCheck.t0 = performance.now(); selfCheck.probes = 0;
  selfCheck.at = [2500, 4500, 7000];
  selfCheck.fpsT = selfCheck.t0; selfCheck.fpsN = 0; selfCheck.down = 0; selfCheck.done = false;
  diag.blackProbes = 0; diag.okDraw = false;
}

function giveUpBecauseBlack() {
  selfCheck.done = true;
  showDiag("3D 화면을 그리지 못했습니다 · GPU " + (diag.gpu || "확인 불가")
    + (diag.reasons.length ? " · " + diag.reasons.slice(-2).join(" / ") : ""), "err", true);
  reportNative("FATAL: 3D 캔버스 검음 · stage " + diag.stage + " · " + (diag.gpu || "gpu?") + " · " + diag.reasons.slice(-2).join(" / "));
}

function tickSelfCheck() {
  if (NO_ADAPT) return;
  const now = performance.now();
  if (!selfCheck.t0) resetSelfCheck();

  // ── 1) 캔버스가 정말 그려졌는지 (카메라이 자리를 잡고 프레임이 쌓인 뒤에 본다)
  if (!selfCheck.done && selfCheck.probes < selfCheck.at.length && now - selfCheck.t0 >= selfCheck.at[selfCheck.probes]) {
    if (diag.drawn < 24) return;            // 아직 그릴 시간이 없었다 — 검다고 단정하지 않는다
    selfCheck.probes++;
    let lostNow = false;
    try { lostNow = renderer.getContext().isContextLost(); } catch { /* */ }
    if (lostNow) { diag.blackProbes = 0; return; }   // 컨텍스트 소실은 화질 문제가 아니다(재연결 대기)
    if (!canvasIsBlack()) {
      diag.blackProbes = 0;
      if (!diag.okDraw && diag.stage > 0) showDiag(`3D 화면 복구 완료 · ${STAGES[diag.stage]} 모드`, "ok");
      diag.okDraw = true;
      selfCheck.done = true;               // 그려졌으니 감시를 끝낸다
    } else if (++diag.blackProbes >= 2) {
      diag.blackProbes = 0;
      if (diag.stage < 3) {
        applyStage(diag.stage + 1, "캔버스가 검은 화면");
        // 새 화질로 바뀌었으니 짧게 다시 확인한다
        selfCheck.t0 = now; selfCheck.probes = 0; selfCheck.at = [1800, 3800];
        return;
      }
      giveUpBecauseBlack();
      return;
    }
  }

  // ── 2) 프레임이 너무 느리면 화질을 한 단계 더 낮춘다
  selfCheck.fpsN++;
  if (now - selfCheck.fpsT >= 2000 && diag.drawn > 30) {
    diag.fps = Math.round(selfCheck.fpsN * 1000 / (now - selfCheck.fpsT));
    selfCheck.fpsT = now; selfCheck.fpsN = 0;
    if (diag.fps && diag.fps < 16 && diag.stage < 2) selfCheck.low = (selfCheck.low || 0) + 1;
    else selfCheck.low = 0;
    if (selfCheck.down < 2 && selfCheck.low >= 2 && diag.stage < 2) {
      selfCheck.down++;
      selfCheck.low = 0;
      applyStage(diag.stage + 1, `프레임 ${diag.fps}fps`);
    }
  }
}

/* GPU 컨텍스트를 잃으면(검은 화면) 스스로 재연결을 요청하고, 되돌아오면 다시 그린다 */
let __restoreTimer = 0;
/* WEBGL_lose_context 확장은 '컨텍스트를 잃기 전'에만 얻을 수 있다.
   잃은 뒤에 getExtension 하면 null 이라 복구 요청을 못 보낸다 → 미리 잡아 둔다. */
let __loseExt = null;
try { __loseExt = renderer.getContext().getExtension("WEBGL_lose_context"); } catch { /* */ }
function askRestore() {
  try {
    const gl = renderer.getContext();
    if (!gl || !gl.isContextLost()) return;
    const ext = __loseExt || gl.getExtension("WEBGL_lose_context");
    if (ext && ext.restoreContext) ext.restoreContext();
  } catch { /* */ }
}
canvas.addEventListener("webglcontextlost", (e) => {
  diag.lost++;
  try { e.preventDefault(); } catch { /* */ }
  // 컨텍스트를 잃은 캔버스는 하얗게 남는 기기가 있다 — 숨겨서 어두운 배경과 안내를 보여 준다
  canvas.style.opacity = "0";
  showDiag("GPU 컨텍스트가 끊겼습니다 — 3D 를 자동으로 다시 연결하는 중…", "warn", true);
  reportNative("webglcontextlost #" + diag.lost + " · " + (diag.gpu || "gpu?"));
  setTimeout(askRestore, 700);
  clearTimeout(__restoreTimer);
  __restoreTimer = setTimeout(askRestore, 2200);
  // 7초가 지나도 돌아오지 않으면 네이티브가 화면을 한 번 새로 띄울 수 있게 알린다
  setTimeout(() => {
    try {
      const gl = renderer.getContext();
      if (gl && gl.isContextLost()) reportNative("FATAL: WebGL 컨텍스트 복구 실패 · " + (diag.gpu || "gpu?"));
    } catch { /* */ }
  }, 7000);
}, false);
canvas.addEventListener("webglcontextrestored", () => {
  diag.restored++;
  canvas.style.opacity = "";
  reportNative("webglcontextrestored · stage " + diag.stage);
  buildComposer();
  onViewportChange();
  resetSelfCheck();
  showDiag("3D 화면을 다시 연결했습니다" + (diag.stage > 0 ? ` · ${STAGES[diag.stage]} 모드` : ""), "ok");
}, false);

/* 3D 가 안 뜨는 원인이 스크립트 오류면 그것도 화면에 적는다 */
addEventListener("error", (e) => {
  if (diag.okDraw) return;
  const msg = (e && (e.message || (e.error && e.error.message))) || "";
  if (!msg) return;
  diag.reasons.push("스크립트 오류: " + msg.slice(0, 160));
  reportNative("js error: " + msg.slice(0, 200));
  showDiag("3D 준비 중 오류: " + msg.slice(0, 160), "err", true);
});

buildComposer();
applyStage(diag.stage, null);

/* ═══════════════════════════════════════════ 우주 (생성형 성운 파노라마 + 천체 + 별 + 유성) ═══ */
/* 스카이 돔 텍스처는 images 도구로 만든 2:1 성운 파노라마(2048×1024 webp)를
   tools/make_sky.py 로 경량화한 것이다. 같은 그림을 환경맵(금속 반사)으로도 쓴다. */
const SKY_URL = "v3/img/sky_nebula.webp";
const spaceUniforms = { uTime: { value: 0 } };
let starUniforms = null;
const streakList = [];

(function skyDome() {
  const domeMat = new THREE.MeshBasicMaterial({
    color: 0xffffff, side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(2400, 48, 26), domeMat);
  dome.frustumCulled = false;
  scene.add(dome);

  const tl = new THREE.TextureLoader();
  tl.load(SKY_URL, (tex) => {
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = MAX_ANISO;      // 비스듬히 본 하늘도 뭉개지지 않게
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    domeMat.map = tex;
    domeMat.needsUpdate = true;
  }, undefined, () => { /* 실패해도 별·천체는 그대로 보인다 */ });

  /* 환경맵 — 성운 색이 금속·수정에 반사된다 */
  tl.load(SKY_URL, (tex) => {
    tex.mapping = THREE.EquirectangularReflectionMapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    try {
      const pmrem = new THREE.PMREMGenerator(renderer);
      pmrem.compileEquirectangularShader();
      const rt = pmrem.fromEquirectangular(tex);
      scene.environment = rt.texture;
      if ("environmentIntensity" in scene) scene.environmentIntensity = 0.40;
      tex.dispose();
      pmrem.dispose();
    } catch { /* 실패하면 캔버스 그라디언트 환경맵 유지 */ }
  }, undefined, () => {});
})();

/* 다층 별 (반짝임 셰이더) */
(function stars() {
  const layers = [
    { n: 1400, size: 2.6, radius: [1500, 1850], color: 0xffffff, op: 0.85 },
    { n: 900, size: 4.2, radius: [1350, 1750], color: 0xbfd4ff, op: 0.9 },
    { n: 380, size: 6.4, radius: [1200, 1650], color: 0xffe6b8, op: 1.0 },
  ];
  const vert = `
    attribute float aPhase;
    attribute float aScale;
    varying float vPhase;
    uniform float uTime;
    uniform float uSize;
    void main() {
      vPhase = aPhase;
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      gl_PointSize = uSize * aScale * (300.0 / -mv.z);
      gl_Position = projectionMatrix * mv;
    }`;
  const frag = `
    varying float vPhase;
    uniform float uTime;
    uniform vec3 uColor;
    uniform float uOpacity;
    void main() {
      vec2 c = gl_PointCoord - 0.5;
      float d = length(c);
      if (d > 0.5) discard;
      float core = smoothstep(0.5, 0.0, d);
      float tw = 0.65 + 0.35 * sin(uTime * 1.7 + vPhase * 6.283);
      gl_FragColor = vec4(uColor, core * tw * uOpacity);
    }`;
  const clock = { value: 0 };
  starUniforms = clock;
  for (const L of layers) {
    const pos = new Float32Array(L.n * 3);
    const phase = new Float32Array(L.n);
    const scale = new Float32Array(L.n);
    for (let i = 0; i < L.n; i++) {
      const r = L.radius[0] + Math.random() * (L.radius[1] - L.radius[0]);
      const th = Math.random() * Math.PI * 2;
      const ph = Math.acos(2 * Math.random() - 1);
      pos[i * 3] = r * Math.sin(ph) * Math.cos(th);
      pos[i * 3 + 1] = r * Math.cos(ph) * 0.85 + 30;
      pos[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th);
      phase[i] = Math.random();
      scale[i] = 0.5 + Math.random() * 0.9;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("aPhase", new THREE.BufferAttribute(phase, 1));
    g.setAttribute("aScale", new THREE.BufferAttribute(scale, 1));
    const m = new THREE.ShaderMaterial({
      vertexShader: vert, fragmentShader: frag,
      uniforms: { uTime: clock, uSize: { value: L.size }, uColor: { value: new THREE.Color(L.color) }, uOpacity: { value: L.op } },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    });
    const pts = new THREE.Points(g, m);
    pts.frustumCulled = false;
    scene.add(pts);
  }
})();

/* 원경 천체 — 토성형 고리 행성 · 초승달 · 가스 행성들 */
let celestial = null;
(function skyBodies() {
  const group = new THREE.Group();
  const makeBanded = (c1, c2, c3) => {
    const c = document.createElement("canvas"); c.width = 256; c.height = 128;
    const x = c.getContext("2d");
    for (let i = 0; i < 128; i++) {
      const t = i / 128;
      const mix = (a, b) => a + (b - a) * t;
      const band = Math.sin(t * 26 + Math.sin(t * 7) * 2) * 0.5 + 0.5;
      const r = Math.round(mix(c1[0], c2[0]) * (0.7 + band * 0.5));
      const g2 = Math.round(mix(c1[1], c2[1]) * (0.7 + band * 0.5));
      const b = Math.round(mix(c1[2], c2[2]) * (0.7 + band * 0.5));
      x.fillStyle = `rgb(${r},${g2},${b})`;
      x.fillRect(0, i * 2, 256, 2);
    }
    x.globalAlpha = 0.2; x.fillStyle = "#fff";
    for (let i = 0; i < 40; i++) x.fillRect(0, Math.random() * 128, 256, 1);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };

  const bodies = [
    { pos: [-860, 380, -1320], r: 92, spin: 0.02, tex: makeBanded([120, 90, 60], [210, 180, 130], [80, 60, 40]), ring: 2.1, tilt: 0.42, glowCol: 0xe8c48a },
    { pos: [900, 520, -1420], r: 64, spin: -0.016, tex: makeBanded([40, 70, 130], [90, 150, 200], [30, 50, 90]), ring: 1.8, tilt: -0.3, glowCol: 0x9fd7ff },
    { pos: [320, 760, -1720], r: 118, spin: 0.01, tex: makeBanded([90, 40, 90], [170, 90, 150], [60, 30, 70]), ring: 0, glowCol: 0xc9a0ff },
    { pos: [-1380, 150, -920], r: 42, spin: 0.03, tex: makeBanded([130, 70, 40], [220, 130, 90], [90, 40, 30]), ring: 0, glowCol: 0xffb27a },
    { pos: [1480, 210, -1080], r: 32, spin: -0.03, tex: makeBanded([40, 90, 90], [110, 180, 170], [30, 70, 70]), ring: 0, glowCol: 0x8fe8d0 },
  ];
  for (const b of bodies) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(b.r, 32, 24),
      new THREE.MeshStandardMaterial({ map: b.tex, roughness: 0.95, metalness: 0.05, emissive: new THREE.Color(b.glowCol).multiplyScalar(0.22), fog: false }));
    m.position.set(...b.pos);
    m.rotation.z = rand(-0.4, 0.4);
    group.add(m);
    if (b.ring) {
      const ringMat = new THREE.MeshBasicMaterial({ color: b.glowCol, transparent: true, opacity: 0.32, side: THREE.DoubleSide, fog: false, blending: THREE.AdditiveBlending });
      const ring = new THREE.Mesh(new THREE.RingGeometry(b.r * 1.4, b.r * b.ring, 96), ringMat);
      ring.rotation.x = Math.PI / 2 + b.tilt;
      ring.position.copy(m.position);
      group.add(ring);
      const ring2 = new THREE.Mesh(new THREE.RingGeometry(b.r * 1.5, b.r * (b.ring + 0.25), 96), ringMat.clone());
      ring2.material.opacity = 0.16;
      ring2.rotation.x = Math.PI / 2 + b.tilt * 0.9;
      ring2.position.copy(m.position);
      group.add(ring2);
    }
    // 대기 광
    const halo = new THREE.Mesh(new THREE.SphereGeometry(b.r * 1.06, 24, 18),
      new THREE.MeshBasicMaterial({ color: b.glowCol, transparent: true, opacity: 0.08, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    halo.position.copy(m.position);
    group.add(halo);
    b.mesh = m;
  }

  /* 초승달 */
  const moonG = new THREE.Group();
  const moon = new THREE.Mesh(new THREE.SphereGeometry(58, 32, 24), new THREE.MeshStandardMaterial({ color: 0xfff0cf, emissive: 0xffe6b0, emissiveIntensity: 0.55, roughness: 0.9, fog: false }));
  moonG.add(moon);
  const eclipse = new THREE.Mesh(new THREE.SphereGeometry(58, 32, 24), new THREE.MeshBasicMaterial({ color: 0x070a14, fog: false }));
  eclipse.position.set(24, 10, 27);
  moonG.add(eclipse);
  moonG.position.set(-420, 640, -1600);
  group.add(moonG);

  scene.add(group);
  celestial = { group, bodies, moonG };
})();

/* 유성 (가끔 스쳐 지나감) */
(function shootingStars() {
  const N = 4;
  for (let i = 0; i < N; i++) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(6), 3));
    const mat = new THREE.LineBasicMaterial({ color: 0xfff3d0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, fog: false });
    const line = new THREE.Line(geo, mat);
    line.frustumCulled = false;
    scene.add(line);
    streakList.push({
      line, period: rand(9, 22), offset: rand(0, 20), dur: rand(0.8, 1.5),
      from: new THREE.Vector3(), dir: new THREE.Vector3(), lastCycle: -1,
    });
  }
})();

/* 우주 업데이트 (별 반짝임·천체 자전·유성) */
function updateSpace(dt, t) {
  spaceUniforms.uTime.value = t;
  if (starUniforms) starUniforms.value = t;
  if (celestial) {
    for (const b of celestial.bodies) b.mesh.rotation.y += b.spin * dt;
    celestial.moonG.rotation.y += 0.015 * dt;
    celestial.group.rotation.y = Math.sin(t * 0.01) * 0.02;
  }
  for (const s of streakList) {
    const cyc = Math.floor((t + s.offset) / s.period);
    const ph = (t + s.offset) % s.period;
    if (ph < s.dur) {
      if (cyc !== s.lastCycle) {
        s.lastCycle = cyc;
        const a = rand(0, Math.PI * 2), r = 780 + Math.random() * 420;
        s.from.set(Math.cos(a) * r, 60 + Math.random() * 160, -Math.abs(Math.sin(a)) * r - 80);
        s.dir.set(rand(-1, 1), rand(-0.65, -0.2), rand(-0.4, 0.4)).normalize();
      }
      const k = ph / s.dur;
      const p0 = s.from, p1 = s.from.clone().addScaledVector(s.dir, 520);
      const a1 = p0.clone().lerp(p1, k);
      const a0 = p0.clone().lerp(p1, Math.max(0, k - 0.16));
      const arr = s.line.geometry.attributes.position.array;
      arr[0] = a1.x; arr[1] = a1.y; arr[2] = a1.z;
      arr[3] = a0.x; arr[4] = a0.y; arr[5] = a0.z;
      s.line.geometry.attributes.position.needsUpdate = true;
      s.line.material.opacity = Math.sin(k * Math.PI) * 0.95;
    } else if (s.line.material.opacity !== 0) {
      s.line.material.opacity = 0;
    }
  }
}

/* 부유하는 별가루 */
(function dust() {
  const N = 1400, pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    pos[i * 3] = rand(-420, 420);
    pos[i * 3 + 1] = rand(-60, 200);
    pos[i * 3 + 2] = rand(-480, 220);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const m = new THREE.PointsMaterial({ color: 0xffe6b0, size: 0.95, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending });
  scene.add(new THREE.Points(g, m));
})();

/* ─────────────────────────────────────────── 환경맵 · 재질 */
function makeEnvironment() {
  const c = document.createElement("canvas"); c.width = 1024; c.height = 512;
  const x = c.getContext("2d");
  const g = x.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, "#232a5c"); g.addColorStop(0.38, "#2e2560"); g.addColorStop(0.55, "#553b52"); g.addColorStop(1, "#120e22");
  x.fillStyle = g; x.fillRect(0, 0, 1024, 512);
  const s = x.createRadialGradient(280, 140, 0, 280, 140, 330);
  s.addColorStop(0, "rgba(255,240,205,1)"); s.addColorStop(0.3, "rgba(255,205,130,.5)"); s.addColorStop(1, "rgba(255,180,90,0)");
  x.fillStyle = s; x.fillRect(0, 0, 1024, 512);
  const t = new THREE.CanvasTexture(c);
  t.mapping = THREE.EquirectangularReflectionMapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const ENV = makeEnvironment();
scene.environment = ENV;
if ("environmentIntensity" in scene) scene.environmentIntensity = 0.45;

/* ═══════════════════════════════════════════ 재질 · 지형 (절차 PBR) ═══════════════════════════════════════════ */
const MATS = makeMaterials({
  ground: 0x7a5c33, marble: 0xf1e6d4, stone: 0x777263, wood: 0x8f6a44, metal: 0xd8b26a,
});
const M = {
  rock: MATS.stone,
  under: MATS.goldRock,
  gold: MATS.gold,
  goldDim: MATS.brass,
  wood: MATS.wood,
  stone: MATS.stone,
  marble: MATS.marble,
  glass: MATS.crystal,
};
if ("environmentIntensity" in scene) scene.environmentIntensity = 0.5;

/* ── 텍스처 이방성 최대치 (v8 화질) — 판석·대리석을 비스듬히 봐도 노멀·결이 뭉개지지 않는다 */
const anisoSeen = new Set();
function boostAniso(mat) {
  if (!mat) return;
  for (const k of ["map", "normalMap", "roughnessMap", "aoMap", "metalnessMap", "emissiveMap", "alphaMap"]) {
    const t = mat[k];
    if (!t || !t.isTexture || anisoSeen.has(t.uuid)) continue;
    anisoSeen.add(t.uuid);
    t.anisotropy = MAX_ANISO;
    t.needsUpdate = true;
  }
}
function boostSceneAniso() {
  for (const v of Object.values(MATS)) if (v && v.isMaterial) boostAniso(v);
  scene.traverse((o) => {
    const m = o.material;
    if (!m) return;
    for (const mat of (Array.isArray(m) ? m : [m])) boostAniso(mat);
  });
}

const glowCache = new Map();const glow = (hex, i = 1.6, op = 1) => {
  const k = `${hex}|${i}|${op}`;
  if (!glowCache.has(k)) {
    glowCache.set(k, new THREE.MeshStandardMaterial({ color: hex, emissive: hex, emissiveIntensity: i, roughness: 0.35, metalness: 0.3, transparent: op < 1, opacity: op, envMapIntensity: 1.1 }));
  }
  return glowCache.get(k);
};

/* 가짜 노이즈 (결정적) */
function noise3(x, y, z) {
  return Math.sin(x * 1.7 + z * 0.9) * Math.cos(y * 1.3 - x * 0.6) * 0.5 +
    Math.sin(y * 2.9 + z * 2.1) * 0.3 + Math.cos(x * 3.7 + y * 1.1) * 0.2;
}

/* ─────────────────────────────────────────── 행성 */
const floaters = [];
const planetObjs = new Map();
const planetData = new Map();

function buildPlanet(key_, def) {
  const g = new THREE.Group();
  g.position.copy(def.pos);

  /* 지면 — PBR 노멀·거칠기·AO */
  /* 지면 — 금빛 판석 (성소는 돌을 깔았다) */
  const topMat = new THREE.MeshPhysicalMaterial({
    map: MATS.stone.map, normalMap: MATS.stone.normalMap, roughnessMap: MATS.stone.roughnessMap,
    normalScale: new THREE.Vector2(0.9, 0.9),
    color: 0xb98a4e, roughness: 0.92, metalness: 0.0,
    specularIntensity: 0.16,
    emissive: 0x2a1808, emissiveIntensity: 0.75,
    envMapIntensity: 0.12,
  });
  const top = new THREE.Mesh(new THREE.CylinderGeometry(def.r, def.r * 0.985, 3.4, 96, 1), topMat);
  top.position.y = -1.7;
  top.receiveShadow = true;
  g.add(top);
  /* 바닥 타일 uv 반복 (지름에 맞춰) */
  for (const t of [topMat.map, topMat.normalMap, topMat.roughnessMap, topMat.aoMap]) {
    if (t) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(def.r * 0.85, def.r * 0.85); }
  }

  /* 테두리 절벽 (층층이 깎인 단구) */
  const cliff = new THREE.Mesh(new THREE.CylinderGeometry(def.r * 1.004, def.r * 0.93, 4.6, 96, 1, true), MATS.stone);
  cliff.position.y = -3.7;
  cliff.receiveShadow = true;
  g.add(cliff);

  /* 하부 — 결정질 절벽 + 매달린 수정 + 발광 코어 */
  const lathePts = [];
  const LY = 11;
  for (let i = 0; i <= LY; i++) {
    const tt = i / LY;
    const rad = def.r * (0.985 - 0.62 * Math.pow(tt, 0.85)) * (1 + (i % 2 ? 0.05 : -0.03));
    lathePts.push(new THREE.Vector2(Math.max(0.5, rad), -2.0 - tt * def.r * 0.92));
  }
  const underGeo = new THREE.LatheGeometry(lathePts, 30);
  const up = underGeo.attributes.position;
  const vv = new THREE.Vector3();
  for (let i = 0; i < up.count; i++) {
    vv.fromBufferAttribute(up, i);
    const n = noise3(vv.x * 0.14 + def.r, vv.y * 0.14, vv.z * 0.14);
    vv.x *= 1 + n * 0.09; vv.z *= 1 + n * 0.09;
    up.setXYZ(i, vv.x, vv.y, vv.z);
  }
  underGeo.computeVertexNormals();
  const under = new THREE.Mesh(underGeo, M.under);
  g.add(under);

  for (let i = 0; i < 1; i++) {
    const a = (i / 1) * Math.PI * 2 + Math.random();
    const rr = def.r * (0.3 + Math.random() * 0.35);
    const hh = 2 + Math.random() * 4;
    const shard = new THREE.Mesh(new THREE.ConeGeometry(0.5 + Math.random() * 0.5, hh, 5), M.glass);
    shard.position.set(Math.cos(a) * rr, -3 - def.r * (0.3 + Math.random() * 0.45), Math.sin(a) * rr);
    shard.rotation.set(Math.PI + rand(-0.2, 0.2), Math.random() * 3, rand(-0.2, 0.2));
    g.add(shard);
  }

  const core = new THREE.Mesh(new THREE.SphereGeometry(def.r * 0.12, 14, 10),
    new THREE.MeshBasicMaterial({ color: def.color, transparent: true, opacity: 0.30, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  core.position.y = -3 - def.r * 0.82;
  g.add(core);
  const coreGlow = new THREE.Mesh(new THREE.SphereGeometry(def.r * 0.26, 14, 10),
    new THREE.MeshBasicMaterial({ color: def.color, transparent: true, opacity: 0.06, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  coreGlow.position.copy(core.position);
  g.add(coreGlow);

  /* 금빛 상감 링 */
  for (const rr of [0.44]) {
    const inlay = new THREE.Mesh(new THREE.RingGeometry(def.r * rr, def.r * rr + 0.22, 128), M.gold);
    inlay.rotation.x = -Math.PI / 2; inlay.position.y = 0.03;
    g.add(inlay);
  }

  /* 테두리 금빛 띠 · 난간 · 기둥 · 등불 */
  const crown = new THREE.Mesh(new THREE.TorusGeometry(def.r * 0.995, 0.17, 4, 96), M.gold);
  crown.rotation.x = Math.PI / 2;
  crown.position.y = 0.10;
  g.add(crown);
  const crown2 = new THREE.Mesh(new THREE.TorusGeometry(def.r * 0.965, 0.09, 4, 96), M.goldDim);
  crown2.rotation.x = Math.PI / 2;
  crown2.position.y = 0.92;
  g.add(crown2);
  const rail = new THREE.Mesh(new THREE.TorusGeometry(def.r * 0.93, 0.12, 5, 96), M.goldDim);
  rail.rotation.x = Math.PI / 2; rail.position.y = 1.3;
  g.add(rail);
  const nP = 14;
  for (let i = 0; i < nP; i++) {
    const a = (i / nP) * Math.PI * 2 + 0.16;
    const px = Math.cos(a) * def.r * 0.93, pz = Math.sin(a) * def.r * 0.93;
    const pil = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.24, 1.3, 7), M.goldDim);
    pil.position.set(px, 0.65, pz);
    pil.castShadow = true;
    g.add(pil);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), glow(def.color, 1.8));
    tip.position.set(px, 1.44, pz);
    g.add(tip);
  }

  /* 테두리 바위 지대 */
  const rimRocks = {};
  for (let i = 0; i < 15; i++) {
    const a = (i / 15) * Math.PI * 2 + Math.random() * 0.24;
    const rr = def.r * (0.95 + Math.random() * 0.03);
    addRock(rimRocks, Math.cos(a) * rr, Math.sin(a) * rr, 0.7 + Math.random() * 0.9, MATS, 300 + i);
  }
  bakeGroup(g, rimRocks, MATS, true);

  /* 대기 헤일로 */
  const atmo = new THREE.Mesh(new THREE.RingGeometry(def.r * 0.99, def.r * 1.16, 96),
    new THREE.MeshBasicMaterial({ color: def.color, transparent: true, opacity: 0.13, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
  atmo.rotation.x = -Math.PI / 2;
  atmo.position.y = 0.02;
  g.add(atmo);

  /* 떠다니는 등불 */
  for (let i = 0; i < 2; i++) {
    const a = Math.random() * Math.PI * 2, rr = def.r * (0.25 + Math.random() * 0.62);    const l = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), glow(def.color, 3.2));    l.position.set(Math.cos(a) * rr, 4 + Math.random() * 5, Math.sin(a) * rr);
    l.userData.float = { base: l.position.y, ph: Math.random() * 6.28 };
    l.userData.dynamic = true;
    floaters.push(l);
    g.add(l);
  }

  scene.add(g);
  planetObjs.set(key_, g);
  planetData.set(key_, def);
  return g;
}
for (const [k, d] of Object.entries(PLANETS)) buildPlanet(k, d);
/* 테라스 단·계단 — 섬마다 지형을 층층이 올린다 */
for (const [k, d] of Object.entries(PLANETS)) buildTerraces(d, planetObjs.get(k));
MATS.terrace = terraceMat();

/* ─────────────────────────────────────────── 소품 (나무·바위·풀) */
function addTree(parent, x, z, s = 1, tone = 0xe2be6c, seed = 1, kind = "round") {
  return addGardenTree(parent, x, z, s, MATS, seed, kind);
}

function addLamp(parent, x, z, hex = 0xffd28a, y0 = 0) {
  const p = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.10, 1.7, 6), M.goldDim);
  p.position.set(x, y0 + 0.85, z); p.castShadow = true; parent.add(p);
  const cage = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.12, 8), M.gold);
  cage.position.set(x, y0 + 1.72, z); parent.add(cage);
  const b = new THREE.Mesh(new THREE.SphereGeometry(0.19, 12, 10), glow(hex, 1.0));
  b.position.set(x, y0 + 1.88, z); parent.add(b);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.18, 8), M.gold);
  cap.position.set(x, y0 + 2.06, z); parent.add(cap);
}

function scatterProps(key_, def, g) {
  const R = rng(1000 + def.r);
  const buckets = {};
  const nearFacility = (x, z) => FACILITIES[key_].some((f) => Math.hypot(f.x - x, f.z - z) < 6.2 * (f.scale || 1));
  /* 나무 — 시설을 피해 군락으로. 테라스 위에도 높이를 맞춰 세운다 */
  const emitShift = (tmp, x, z) => {
    const dy = terrainAt(def, x, z);
    for (const k of Object.keys(tmp)) {
      if (!buckets[k]) buckets[k] = [];
      for (const g of tmp[k]) { if (dy) g.translate(0, dy, 0); buckets[k].push(g); }
    }
  };
  let placed = 0, guard = 0;
  while (placed < (key_ === "sun" ? 34 : 24) && guard++ < 700) {
    const a = R() * Math.PI * 2;
    const rr = def.r * (0.26 + R() * 0.62);
    const x = Math.cos(a) * rr, z = Math.sin(a) * rr;
    if (nearFacility(x, z)) continue;
    /* 계단·단 경계 바로 위는 비운다 */
    if (Math.abs(terrainAt(def, x, z) - terrainAt(def, x + 1.2, z + 1.2)) > 0.6) continue;
    const kind = key_ === "sun" ? "gold" : key_ === "art" ? (R() > 0.45 ? "blossom" : "round") : key_ === "spirit" ? (R() > 0.6 ? "pine" : "round") : (R() > 0.35 ? "gold" : "pine");
    const tmp = {};
    addGardenTree(tmp, x, z, 0.50 + R() * 0.40, MATS, 2000 + placed * 17 + def.r, kind);
    emitShift(tmp, x, z);
    placed++;
  }
  /* 바위 */
  for (let i = 0; i < 30; i++) {
    const a = R() * Math.PI * 2, rr = def.r * (0.20 + R() * 0.74);
    const x = Math.cos(a) * rr, z = Math.sin(a) * rr;
    if (nearFacility(x, z)) continue;
    const tmp = {};
    addRock(tmp, x, z, 0.40 + R() * 0.70, MATS, 500 + i * 7 + def.r);
    emitShift(tmp, x, z);
  }
  /* 이끼 · 꽃 패치 */
  for (let i = 0; i < 34; i++) {
    const a = R() * Math.PI * 2, rr = def.r * (0.14 + R() * 0.78);
    const x = Math.cos(a) * rr, z = Math.sin(a) * rr;
    if (nearFacility(x, z)) continue;
    const tmp = {};
    addGrassPatch(tmp, x, z, 0.9 + R() * 1.9, MATS, 800 + i * 13 + def.r);
    emitShift(tmp, x, z);
  }
  bakeGroup(g, buckets, MATS, true);

  /* 길가 등불 — 바깥 링을 따라 */
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.4;
    const r0 = def.r * 0.80;
    addLamp(g, Math.cos(a) * r0, Math.sin(a) * r0, PLANET_COLORS[key_], terrainAt(def, Math.cos(a) * r0, Math.sin(a) * r0));
  }
}

/* ─────────────────────────────────────────── 시설 */
const facilityWorld = new Map();
const PLANET_COLORS = { sun: 0xe2be6c, knights: 0x8fb8e8, art: 0xf0a3c0, spirit: 0xa78bfa, arena: 0x9a6cff, training: 0x7ee0c8, plaza: 0xf0c98a };
const FOLIAGE = { sun: 0x6f8a3f, knights: 0x5a7d9c, art: 0xc98fb0, spirit: 0x7d6fb8, arena: 0x6a4f8f, training: 0x4f8f7d, plaza: 0x8f7a4f };

function spotsAround(cx, cz, radius, n = 4, jitter = 0.7) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rand(-0.3, 0.3);
    const rr = radius + rand(-jitter, jitter);
    out.push([cx + Math.cos(a) * rr, cz + Math.sin(a) * rr]);
  }
  return out;
}

function buildFacilities() {
  for (const [pid, list] of Object.entries(FACILITIES)) {
    const planet = PLANETS[pid], group = planetObjs.get(pid);
    for (const f of list) {
      const base = new THREE.Group();
      const fy = terrainAt(planet, f.x, f.z);
      const sc = f.scale ?? 1;
      base.position.set(f.x, fy, f.z);
      base.scale.setScalar(sc);
      group.add(base);
      const spotRadius = buildStructure(f.kind, base, MATS) * sc;

      /* 시설 앞 광장 — 판석 */
      const plazaR = Math.min(spotRadius * 0.86, 5.4 * sc);
      const plaza = new THREE.Mesh(new THREE.CircleGeometry(plazaR, 48), MATS.stone);
      plaza.rotation.x = -Math.PI / 2;
      plaza.position.y = 0.02 / sc + 0.02;
      plaza.receiveShadow = true;
      base.add(plaza);
      const plazaEdge = new THREE.Mesh(new THREE.RingGeometry(plazaR - 0.20 * sc, plazaR, 52), M.goldDim);
      plazaEdge.rotation.x = -Math.PI / 2;
      plazaEdge.position.y = 0.03 / sc + 0.03;
      base.add(plazaEdge);

      const worldPos = new THREE.Vector3(planet.pos.x + f.x, planet.pos.y + fy, planet.pos.z + f.z);
      const spotR = spotRadius + (f.kind === "altar" ? 1.2 : 1.7) * sc;
      const spotJitter = 0.8 * sc;
      /* 자리가 테라스 단을 벗어나면 시설 쪽으로 당겨 같은 높이에 세운다 */
      const spotVec = (x, z) => {
        let sx = x, sz = z;
        for (let i = 0; i < 8; i++) {
          if (Math.abs(terrainAt(planet, sx, sz) - fy) < 0.22) break;
          sx = sx * 0.88 + f.x * 0.12;
          sz = sz * 0.88 + f.z * 0.12;
        }
        return new THREE.Vector3(planet.pos.x + sx, planet.pos.y + terrainAt(planet, sx, sz), planet.pos.z + sz);
      };
      facilityWorld.set(`${pid}:${f.id}`, {
        pos: worldPos,
        name: f.name,
        ground: planet.pos.y + fy,
        spots: spotsAround(f.x, f.z, spotR, 6, spotJitter).map(([x, z]) => spotVec(x, z)),
        obj: base,
      });
    }
    scatterProps(pid, planet, group);
    buildPaths(pid, planet, group);
  }
}
buildFacilities();

/* ─────────────────────────────────────────── 성소 섬 꾸밈 (레퍼런스 아트) */
const SPINNERS = [];
const shiftBuckets = (b, dy) => {
  if (!dy) return b;
  for (const k of Object.keys(b)) for (const g of b[k]) g.translate(0, dy, 0);
  return b;
};
const mergeBuckets = (dst, src) => {
  for (const k of Object.keys(src)) {
    if (!dst[k]) dst[k] = [];
    for (const g of src[k]) dst[k].push(g);
  }
  return dst;
};
function decorateIslands() {
  /* 중앙 섬 — 뒤편 황금 왕좌 + 금빛 정원 + 섬 아래 등불 */
  const sun = PLANETS.sun, sunG = planetObjs.get("sun");
  const b = {};
  const avoid = FACILITIES.sun.map((f) => [f.x, f.z, (f.kind === "altar" ? 8.6 : 4.8) * (f.scale ?? 1)]);
  const thronePos = [0, -33];
  avoid.push([thronePos[0], thronePos[1], 6.5]);
  /* 왕좌는 테라스 위(y=terrainH)에 앉힌다 — 버킷을 임시로 모아 높이만큼 올린다 */
  const tb = {};
  addThrone(tb, MATS, thronePos[0], thronePos[1], Math.PI);
  shiftBuckets(tb, terrainAt(sun, thronePos[0], thronePos[1]));
  mergeBuckets(b, tb);
  addGoldGrove(b, MATS, sun, {
    seed: 913, count: 26, avoid, hedgeR: 11.6, hedgeN: 40, hedgeGap: 0.24,
    heightAt: (x, z) => terrainAt(sun, x, z),
  });
  addHangingLanterns(b, MATS, sun, { seed: 512, n: 22 });
  bakeGroup(sunG, b, MATS, true);

  /* 좌·우·위·외곽 섬 — 등불 + 정원 */
  for (const k of ["knights", "art", "spirit", "arena", "training", "plaza"]) {
    const def = PLANETS[k], g = planetObjs.get(k), bb = {};
    const av = FACILITIES[k].map((f) => [f.x, f.z, 4.8 * (f.scale ?? 1)]);
    if (k === "knights") addGoldGrove(bb, MATS, def, { seed: 311, count: 12, avoid: av, hedgeR: def.r * 0.52, hedgeN: 22, hedgeGap: 0.32, heightAt: (x, z) => terrainAt(def, x, z) });
    addHangingLanterns(bb, MATS, def, { seed: 700 + def.r, n: 14 });
    bakeGroup(g, bb, MATS, true);
  }

  /* 외곽 황금 궤도 링 — 섬을 크게 감싸며 돈다 */
  for (const [k, def] of Object.entries(PLANETS)) {
    const ring = makeOrbitRing(def, MATS, {
      scale: k === "sun" ? 1.22 : 1.16,
      tilt: k === "sun" ? 0.05 : 0.10,
      y: -1.2,
      spin: k === "sun" ? 0.022 : 0.035,
      beads: k === "sun" ? 46 : 28,
      halo: k === "sun" ? 0.16 : 0.12,
    });
    planetObjs.get(k).add(ring);
    SPINNERS.push(ring);
  }
}
decorateIslands();

/* 시설로 이어지는 판석 진입로 (제단 광장 → 섬 안쪽) */
function buildPaths(pid, def, g) {
  const list = FACILITIES[pid];
  const edgeMat = M.goldDim;
  for (const f of list) {
    const d = Math.hypot(f.x, f.z);
    if (d < 1.5) continue;
    const dirx = f.x / d, dirz = f.z / d;
    const len = 9 * (f.scale ?? 1);
    const midD = d;
    const ang = Math.atan2(dirx, dirz);
    const y = terrainAt(def, dirx * midD, dirz * midD) + 0.035;
    const road = new THREE.Mesh(new THREE.PlaneGeometry(2.6, len), MATS.stone);
    road.rotation.x = -Math.PI / 2;
    road.rotation.z = -ang;
    road.position.set(dirx * midD, y, dirz * midD);
    road.receiveShadow = true;
    g.add(road);
    for (const side of [-1, 1]) {
      const edge = new THREE.Mesh(new THREE.PlaneGeometry(0.12, len), edgeMat);
      edge.rotation.x = -Math.PI / 2;
      edge.rotation.z = -ang;
      edge.position.set(dirx * midD + Math.cos(ang) * side * 1.42, y + 0.012, dirz * midD - Math.sin(ang) * side * 1.42);
      g.add(edge);
    }
  }
}

/* ─────────────────────────────────────────── 정적 지오메트리 병합 */
function bakePlanets() {
  for (const g of planetObjs.values()) {
    g.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(g.matrixWorld).invert();
    const buckets = new Map();
    const picked = [];
    g.traverse((o) => {
      if (!o.isMesh || o.isInstancedMesh || o.userData.spin || o.userData.dynamic || o.userData.baked) return;
      // 도는/떠 있는 부모(궤도 링·고서 묶음) 아래는 합치지 않는다
      for (let p = o.parent; p && p !== g; p = p.parent) {
        if (p.userData.spin || p.userData.dynamic) return;
      }
      if (o.geometry.attributes.uv === undefined) return;
      const geo = o.geometry.clone();
      geo.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
      const ng = geo.index ? geo.toNonIndexed() : geo;
      const key = o.material.uuid;
      if (!buckets.has(key)) buckets.set(key, { mat: o.material, geos: [], cast: false });
      const b = buckets.get(key);
      b.geos.push(ng);
      b.cast = b.cast || o.castShadow;
      picked.push(o);
    });
    let fail = false;
    const made = [];
    for (const { mat, geos, cast } of buckets.values()) {
      const merged = geos.length === 1 ? geos[0] : mergeGeometries(geos, false);
      if (!merged) { fail = true; break; }
      const m = new THREE.Mesh(merged, mat);
      m.userData.baked = true;
      m.castShadow = cast;
      m.receiveShadow = true;
      made.push(m);
    }
    if (fail) continue;
    for (const o of picked) o.parent && o.parent.remove(o);
    for (const m of made) g.add(m);
  }
  /* 잔디·나무는 그림자 패스에서 제외 — 발밑 접지 그림자(블롭)가 있어 그림자가 비지 않는다 */
  const NO_SHADOW = new Set([MATS.leafGold, MATS.leafGold2, MATS.leafA, MATS.leafB, MATS.leafC, MATS.moss, MATS.bark]);
  for (const g of planetObjs.values()) g.traverse((o) => { if (o.isMesh && NO_SHADOW.has(o.material)) o.castShadow = false; });
}
bakePlanets();


/* ─────────────────────────────────────────── 황금 아치 다리 */
const bridges = [];
const bridgeParts = { deck: [], gold: [], brass: [], glow: [], star: [] };
const UP = new THREE.Vector3(0, 1, 0);
/* 다리 바닥 재질 — 발디딤이 위로 보이도록 사방면 */
const bridgeWalkMat = (() => {
  // 하늘 반사(보랏빛)가 발판을 물들이지 않도록 specular 를 낮춘 판석 재질
  const m = new THREE.MeshPhysicalMaterial({
    map: MATS.stone.map, normalMap: MATS.stone.normalMap, roughnessMap: MATS.stone.roughnessMap,
    normalScale: new THREE.Vector2(0.9, 0.9),
    color: 0xf0c884, roughness: 0.82, metalness: 0.0,
    specularIntensity: 0.20, envMapIntensity: 0.16,
    emissive: 0x8a5e1e, emissiveIntensity: 1.15,
    side: THREE.DoubleSide,
  });
  return m;
})();

/** 곡선을 따라 폭 halfW 인 띠 지오메트리 (노말은 위쪽으로 고정) */
function ribbonGeo(curve, halfW, N) {
  const pos = [], nrm = [], uvs = [], idx = [];
  const tan = new THREE.Vector3(), side = new THREE.Vector3();
  let run = 0;
  let prev = null;
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const p = curve.getPoint(t);
    curve.getTangent(t, tan);
    side.crossVectors(tan, UP).normalize();
    if (prev) run += p.distanceTo(prev);
    prev = p.clone();
    pos.push(p.x - side.x * halfW, p.y, p.z - side.z * halfW);
    pos.push(p.x + side.x * halfW, p.y, p.z + side.z * halfW);
    nrm.push(0, 1, 0, 0, 1, 0);
    uvs.push(0, run * 0.30, 1, run * 0.30);
  }
  for (let i = 0; i < N; i++) {
    const a = i * 2;
    idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(idx);
  return g;
}

function makeBridge(pa, pb, lift) {
  const a = PLANETS[pa], b = PLANETS[pb];
  const A = a.pos.clone(), B = b.pos.clone();
  const dir = new THREE.Vector3(B.x - A.x, 0, B.z - A.z).normalize();
  const start = new THREE.Vector3(A.x + dir.x * a.r * 0.93, a.pos.y + 0.28, A.z + dir.z * a.r * 0.93);
  const end = new THREE.Vector3(B.x - dir.x * b.r * 0.93, b.pos.y + 0.28, B.z - dir.z * b.r * 0.93);
  const span = start.distanceTo(end);
  const arches = Math.max(1, Math.round(span / 62));
  const lift2 = lift * (0.80 + span / 190);
  const W = 2.7;
  /* 여러 마디 아치 — 마디마다 볼록하게 솟는다 */
  const ctrl = [];
  const NC = arches * 3;
  for (let i = 0; i <= NC; i++) {
    const t = i / NC;
    const p = start.clone().lerp(end, t);
    p.y += lift2 * (0.55 * Math.sin(Math.PI * t) + 0.45 * Math.abs(Math.sin(Math.PI * t * arches)));
    ctrl.push(p);
  }
  const curve = new THREE.CatmullRomCurve3(ctrl, false, "catmullrom", 0.35);

  /* 다리 바닥 */
  bridgeParts.deck.push(ribbonGeo(curve, W, 120));

  /* 난간 · 기둥 · 등롱 · 별빛 줄 — 금빛 하나로 병합 */
  const goldGeos = [], glowGeos = [], brassGeos = [];
  const sample = (t) => {
    const p = curve.getPoint(t);
    const tan = curve.getTangent(t);
    const sd = new THREE.Vector3().crossVectors(tan, UP).normalize();
    return { p, sd };
  };
  const railPts = { [-1]: [], [1]: [] };
  const NP = 9;
  for (const s of [-1, 1]) {
    for (let i = 0; i <= 32; i++) {
      const { p, sd } = sample(i / 32);
      railPts[s].push(new THREE.Vector3(p.x + sd.x * (W - 0.10) * s, p.y + 1.02, p.z + sd.z * (W - 0.10) * s));
    }
    goldGeos.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(railPts[s]), 28, 0.042, 4, false));
    for (let i = 0; i <= NP; i++) {
      const { p, sd } = sample(i / NP);
      const px = p.x + sd.x * (W - 0.10) * s, pz = p.z + sd.z * (W - 0.10) * s;
      brassGeos.push(new THREE.CylinderGeometry(0.048, 0.062, 1.02, 6).translate(px, p.y + 0.51, pz));
      goldGeos.push(new THREE.SphereGeometry(0.075, 7, 5).translate(px, p.y + 1.06, pz));
      if (i % 3 === 1) {
        // 기둥 위 등롱
        glowGeos.push(new THREE.SphereGeometry(0.115, 9, 7).translate(px, p.y + 1.30, pz));
        brassGeos.push(new THREE.ConeGeometry(0.13, 0.12, 7).translate(px, p.y + 1.44, pz));
        brassGeos.push(new THREE.CylinderGeometry(0.015, 0.015, 0.18, 4).translate(px, p.y + 1.18, pz));
      }
    }
  }
  /* 다리 아래 금빛 테두리 띠 */
  for (const s of [-1, 1]) {
    const pts = [];
    for (let i = 0; i <= 30; i++) {
      const { p, sd } = sample(i / 30);
      pts.push(new THREE.Vector3(p.x + sd.x * W * s, p.y - 0.14, p.z + sd.z * W * s));
    }
    goldGeos.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.055, 4, false));
  }
  /* 별빛 줄 — 다리 위로 흐르는 별자리 실 */
  const starPts = [];
  for (let i = 0; i <= 40; i++) {
    const p = curve.getPoint(i / 40);
    starPts.push(new THREE.Vector3(p.x, p.y + 3.1 + Math.sin((i / 40) * Math.PI) * 0.65, p.z));
  }
  for (let i = 0; i < starPts.length - 1; i += 2) {
    bridgeParts.star.push(starPts[i], starPts[i + 1]);
  }
  for (let i = 1; i < 16; i++) {
    const p = starPts[i * 2] || starPts[i];
    glowGeos.push(new THREE.SphereGeometry(0.095, 6, 4).translate(p.x, p.y, p.z));
  }

  /* 아치 리브 — 바닥 밑으로 휘어진 금빛 아치 (마디마다) */
  for (let k = 0; k < arches; k++) {
    const ribPts = [];
    for (let s = 0; s <= 12; s++) {
      const t = (k + s / 12) / arches;
      const p = curve.getPoint(Math.min(1, t));
      ribPts.push(new THREE.Vector3(p.x, p.y - 0.30 - Math.sin((s / 12) * Math.PI) * 2.6, p.z));
    }
    goldGeos.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ribPts), 14, 0.13, 5, false));
    /* 아치 끝 기둥 */
    for (const t of [k / arches, (k + 1) / arches]) {
      const p = curve.getPoint(Math.min(1, Math.max(0, t)));
      brassGeos.push(new THREE.CylinderGeometry(0.16, 0.22, 2.4, 8).translate(p.x, p.y - 1.5, p.z));
      glowGeos.push(new THREE.SphereGeometry(0.16, 7, 6).translate(p.x, p.y - 2.85, p.z));
    }
  }

  bridgeParts.gold.push(...goldGeos);
  bridgeParts.brass.push(...brassGeos);
  bridgeParts.glow.push(...glowGeos);

  const samples = [];
  const N = 200;
  for (let i = 0; i <= N; i++) samples.push(curve.getPoint(i / N));
  const rec = { a: pa, b: pb, curve, samples };
  bridges.push(rec);
  return rec;
}
/* v8 — 황금 아치 다리 9개: 4섬 순환로 + 중앙 대로 + 외곽 위성섬으로 뻗는 길 */
makeBridge("sun", "knights", 7.0);
makeBridge("sun", "art", 6.6);
makeBridge("knights", "spirit", 8.0);
makeBridge("art", "spirit", 7.6);
makeBridge("sun", "spirit", 10.5);
makeBridge("sun", "arena", 8.4);
makeBridge("art", "training", 6.2);
makeBridge("knights", "plaza", 5.6);
makeBridge("arena", "training", 9.2);

/* 네 다리의 조각을 한 번에 병합 — 드로우콜 절약 */
(function bakeBridges() {
  const flat = (g) => (g.index ? g.toNonIndexed() : g);
  if (bridgeParts.deck.length) {
    const deck = new THREE.Mesh(mergeGeometries(bridgeParts.deck.map(flat), false), bridgeWalkMat);
    deck.receiveShadow = true;
    scene.add(deck);
  }
  const addMerged = (arr, mat, cast = false) => {
    if (!arr.length) return;
    const m = new THREE.Mesh(mergeGeometries(arr.map(flat), false), mat);
    m.castShadow = cast;
    scene.add(m);
  };
  addMerged(bridgeParts.gold, MATS.goldBright);
  addMerged(bridgeParts.brass, MATS.brass);
  addMerged(bridgeParts.glow, glow(0xffd79a, 2.6));
  if (bridgeParts.star.length) {
    scene.add(new THREE.LineSegments(
      new THREE.BufferGeometry().setFromPoints(bridgeParts.star),
      new THREE.LineBasicMaterial({ color: 0xffe2ab, transparent: true, opacity: 0.34, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })
    ));
  }
})();

/* ─────────────────────────────────────────── 지면 판정 */
const tmpV = new THREE.Vector3();
function planetOfPoint(x, z) {
  for (const [k, p] of Object.entries(PLANETS)) {
    const dx = x - p.pos.x, dz = z - p.pos.z;
    const d2 = dx * dx + dz * dz;
    const lim = p.r - 0.55;
    if (d2 <= lim * lim) {
      const d = Math.sqrt(d2);
      return { planet: k, y: p.pos.y + terrainH(p, d, Math.atan2(dz, dx)) };
    }
  }
  return null;
}
function nearestOnBridge(x, z) {
  let best = null;
  for (const b of bridges) {
    for (const s of b.samples) {
      const d = Math.hypot(s.x - x, s.z - z);
      if (!best || d < best.d) best = { d, p: s, bridge: b };
    }
  }
  return best && best.d < 2.8 ? best : null;
}
function groundAt(x, z) {
  const pl = planetOfPoint(x, z);
  if (pl) return { y: pl.y, planet: pl.planet };
  const nb = nearestOnBridge(x, z);
  if (nb) return { y: nb.p.y, bridge: nb.bridge, point: nb.p };
  return null;
}

/* ─────────────────────────────────────────── 캐릭터 (입체 3D 피규어) */
/* ═══════════════════════════════════════════ 3D 아트토이 피규어 ═══════════════════════════════════════════ */
/* 상태 색 — 발밑 원·받침대 없이 이름표 점과 호기 배지 테두리 색으로만 알린다. */
const ST_HEX = { working: "#74f0b4", away: "#94a6c8", waiting: "#ffc978" };
const BADGE_GOLD = "#f1d69a";

const SHADOW_TEX = blobShadowTexture();

const chars = new Map();   // id → {def, root, shadow, pos, ...}

function spawnChar(def, isPlayer = false) {
  const h = isPlayer ? 4.05 : 3.62;
  const type = FIG_SPEC[def.fig] ? def.fig : "pally";
  const detail = isPlayer ? "full" : "lite";
  const root = buildArtToy(type, { h, inst: def.inst, badgeTint: ST_HEX[def.status] || ST_HEX.waiting, detail, rank: def.rank ?? 2 });

  const fac = FACILITIES[def.planet][0];
  const fw = facilityWorld.get(`${def.planet}:${fac.id}`);
  // 회장은 제단 앞(카메라 쪽 +z) 자리에서 시작해, 첫 화면에 제단을 등지고 서지 않게 한다.
  const start = fw
    ? (isPlayer
        ? fw.spots.reduce((a, b) => (b.z > a.z ? b : a), fw.spots[0]).clone()
        : fw.spots[Math.floor(Math.random() * fw.spots.length)].clone())
    : new THREE.Vector3(0, 0, 0);
  root.position.copy(start);
  scene.add(root);

  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(h * 0.72, h * 0.52),
    new THREE.MeshBasicMaterial({ map: SHADOW_TEX, transparent: true, depthWrite: false, opacity: 0.85 }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(start.x, start.y + 0.03, start.z);
  scene.add(shadow);

  const rec = {
    def, root, sprite: root, shadow, isPlayer, h,
    pos: start.clone(), path: [], wait: Date.now() + rand(500, 6000),
    speed: isPlayer ? 9 : rand(2.2, 3.1), bobT: rand(0, 6), moving: false,
    walkPhase: rand(0, 6), facing: Math.PI, lastDot: def.status || "waiting",
  };
  chars.set(def.id, rec);
  return rec;
}

// 플레이어(회장) + 17명 NPC
spawnChar(ME, true);
for (const a of AGENTS) spawnChar(a, false);

/* 전투 스탯 — 계급이 높을수록 기본 공격이 세고, 레벨업으로 더 강해진다 */
for (const rec of chars.values()) {
  const base = [34, 30, 27, 24, 22][rec.def.rank] ?? 22;
  rec.lvl = 1; rec.exp = 0; rec.hpMax = 100; rec.hp = 100;
  rec.atk = base + (rec.isPlayer ? 4 : 0);
  rec.hunt = false; rec.huntPath = null;
}

/* 자율 전투 시스템 (v8) — 18명 고유 공격 · 적 4종 · EXP·레벨업 */
const combat = initCombat({
  scene, camera, chars, S, ME,
  groundAt, project, PLANETS, FACILITIES, terrainAt,
  route: planRoute,
  toast,
  inputMag: () => { const i = moveInput(); return Math.hypot(i.x, i.y); },
});

/* ─────────────────────────────────────────── 입력 */
const keys = new Set();
addEventListener("keydown", (e) => {
  if (e.target.tagName === "TEXTAREA" || e.target.tagName === "INPUT") return;
  keys.add(e.code);
  if (["KeyW", "KeyA", "KeyS", "KeyD", "Space"].includes(e.code)) e.preventDefault();
  if (e.code === "KeyE") tryInteract();
  if (e.code === "Space") hop();
});
addEventListener("keyup", (e) => keys.delete(e.code));

const camDef0 = camDefaults();
const cam = { yaw: 0.12, pitch: camDef0.pitch, dist: camDef0.dist, userZoomed: false };
const camTarget = new THREE.Vector3();

let drag = null;
let lastDown = null, movedFar = false;
const __dbg = { pd: 0, pu: 0, clicks: 0, picks: 0, hits: 0 };
canvas.addEventListener("pointerdown", (e) => {
  if (e.pointerType === "mouse" && e.button !== 0) return;
  __dbg.pd++;
  lastDown = { x: e.clientX, y: e.clientY, t: performance.now() };
  movedFar = false;
  drag = { x: e.clientX, y: e.clientY, moved: 0, id: e.pointerId, t: performance.now(), sx: e.clientX, sy: e.clientY };
  try { canvas.setPointerCapture(e.pointerId); } catch { /* noop */ }
});
canvas.addEventListener("pointermove", (e) => {
  if (!drag || e.pointerId !== drag.id) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  drag.moved += Math.abs(dx) + Math.abs(dy);
  if (drag.moved > 8) movedFar = true;
  drag.x = e.clientX; drag.y = e.clientY;
  cam.yaw -= dx * 0.0055;
  cam.pitch = clamp(cam.pitch + dy * 0.004, 0.12, 1.28);
});
canvas.addEventListener("pointerup", (e) => {
  __dbg.pu++;
  if (drag && e.pointerId === drag.id) drag = null;
});
canvas.addEventListener("pointercancel", () => { drag = null; });
canvas.addEventListener("click", (e) => {
  __dbg.clicks++;
  if (movedFar) return;
  if (lastDown && performance.now() - lastDown.t > 900) return;
  pickAt(e.clientX, e.clientY);
});
canvas.addEventListener("wheel", (e) => {
  e.preventDefault();
  cam.dist = clamp(cam.dist + e.deltaY * 0.06, 14, 220);
  cam.userZoomed = true;
}, { passive: false });

// 핀치 줌
let pinch = null;
canvas.addEventListener("touchstart", (e) => {
  if (e.touches.length === 2) {
    pinch = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
  }
}, { passive: true });
canvas.addEventListener("touchmove", (e) => {
  if (e.touches.length === 2 && pinch) {
    const d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
    cam.dist = clamp(cam.dist * (pinch / d), 14, 220);
    cam.userZoomed = true;
    pinch = d;
  }
}, { passive: true });
canvas.addEventListener("touchend", () => { pinch = null; }, { passive: true });

/* 가상 조이스틱 */
const joy = { x: 0, y: 0, active: false, id: null };
const joyEl = $("#joy"), nubEl = $("#joyNub");
function joyStart(e) {
  joy.active = true; joy.id = e.pointerId;
  try { joyEl.setPointerCapture?.(e.pointerId); } catch { /* 합성 포인터 등 캡처가 안 되는 경우 무시 */ }
  joyMove(e);
}
function joyMove(e) {
  if (!joy.active || e.pointerId !== joy.id) return;
  const r = joyEl.getBoundingClientRect();
  let dx = e.clientX - (r.left + r.width / 2);
  let dy = e.clientY - (r.top + r.height / 2);
  const max = r.width * 0.36;
  const len = Math.hypot(dx, dy);
  if (len > max) { dx = (dx / len) * max; dy = (dy / len) * max; }
  joy.x = dx / max; joy.y = dy / max;
  nubEl.style.transform = `translate(${dx}px,${dy}px)`;
}
function joyEnd(e) {
  if (e.pointerId !== joy.id) return;
  joy.active = false; joy.x = 0; joy.y = 0; joy.id = null;
  nubEl.style.transform = "translate(0,0)";
}
joyEl?.addEventListener("pointerdown", joyStart);
joyEl?.addEventListener("pointermove", joyMove);
joyEl?.addEventListener("pointerup", joyEnd);
joyEl?.addEventListener("pointercancel", joyEnd);

/* 이동 */
let hopT = -10;
function hop() { hopT = performance.now(); }

/* 질주 — PC Shift / 모바일 질주 버튼 (누르고 있는 동안) */
const sprinting = () => !!(S.sprint || keys.has("ShiftLeft") || keys.has("ShiftRight"));
const playerBoost = () => (sprinting() ? 2.05 : 1);

function moveInput() {
  let x = 0, y = 0;
  if (keys.has("KeyW") || keys.has("ArrowUp")) y -= 1;
  if (keys.has("KeyS") || keys.has("ArrowDown")) y += 1;
  if (keys.has("KeyA") || keys.has("ArrowLeft")) x -= 1;
  if (keys.has("KeyD") || keys.has("ArrowRight")) x += 1;
  x += joy.x; y += joy.y;
  const len = Math.hypot(x, y);
  return len > 1 ? { x: x / len, y: y / len } : { x, y };
}

const ZONE_TEXT = {
  sun: ["창조자 행성", "성좌 회의 제단 · 대광장 · 수정 폭포"],
  knights: ["4계 기사단 행성", "별빛 카페 · 달빛 누각 · 아티팩트 대장간"],
  art: ["조형술사 행성", "크리스탈 아틀리에 · 대도서관 아카이브"],
  spirit: ["정령단 행성", "회전 혼천의 천문대 · 모닥불 카페테리아"],
  arena: ["전투 아레나 행성", "결투 아레나 · 관전자 광장 · 횃불 성벽"],
  training: ["수련장 행성", "별빛 수련장 · 회복의 샘 · 수정 훈련석"],
  plaza: ["외곽 광장 행성", "외곽 별빛 광장 · 위성 정원"],
};
let curPlanet = null;
let zoneTimer = null;
function showZone(key_) {
  const el = $("#zoneBanner");
  if (!el || !ZONE_TEXT[key_]) return;
  const [name, sub] = ZONE_TEXT[key_];
  el.textContent = "";
  el.appendChild(document.createTextNode(name));
  el.appendChild(el2("span", null, sub));
  el.classList.add("on");
  clearTimeout(zoneTimer);
  zoneTimer = setTimeout(() => el.classList.remove("on"), 2600);
}

function updatePlayer(dt) {
  const me = chars.get(ME.id);
  const inp = moveInput();
  const mag = Math.hypot(inp.x, inp.y);
  if (mag < 0.06) { me.moving = false; return; }
  // 카메라 기준 방향
  const fwd = new THREE.Vector3(-Math.sin(cam.yaw), 0, -Math.cos(cam.yaw));
  const right = new THREE.Vector3(Math.cos(cam.yaw), 0, -Math.sin(cam.yaw));
  const dir = new THREE.Vector3().addScaledVector(fwd, -inp.y).addScaledVector(right, inp.x).normalize();
  const step = me.speed * playerBoost() * dt * Math.min(1, mag);

  const tryMove = (nx, nz) => {
    const g = groundAt(nx, nz);
    // 테라스 단은 0.62 이상 올라갈 수 없다 (계단·경사로로만 오른다). 내려가는 건 자유.
    if (g && g.y <= me.pos.y + 0.62) { me.pos.set(nx, g.y, nz); return true; }
    return false;
  };
  if (!tryMove(me.pos.x + dir.x * step, me.pos.z + dir.z * step)) {
    // 다리 위에서 벗어나지 않게 보정
    const nb = nearestOnBridge(me.pos.x + dir.x * step, me.pos.z + dir.z * step);
    if (nb) me.pos.set(nb.p.x, nb.p.y, nb.p.z);
    else {
      tryMove(me.pos.x + dir.x * step, me.pos.z);
      tryMove(me.pos.x, me.pos.z + dir.z * step);
    }
  }
  me.moving = true;
  me.facing = Math.atan2(dir.x, dir.z);
  const here = planetOfPoint(me.pos.x, me.pos.z);
  const pk = here ? here.planet : curPlanet;
  if (pk && pk !== curPlanet) { curPlanet = pk; showZone(pk); }
}

/* NPC 산책 · 시설 방문 */
function facilityOf(planet, id) { return facilityWorld.get(`${planet}:${id}`); }

/* 섬 안에서 테라스 단을 건너는 경로 — 가까운 경사로를 거쳐 간다 */
function planRoute(planetKey, from, to) {
  const def = PLANETS[planetKey];
  const cx = def.pos.x, cz = def.pos.z;
  const dFrom = Math.hypot(from.x - cx, from.z - cz);
  const dTo = Math.hypot(to.x - cx, to.z - cz);
  const hFrom = terrainH(def, dFrom, Math.atan2(from.z - cz, from.x - cx));
  const hTo = terrainH(def, dTo, Math.atan2(to.z - cz, to.x - cx));
  if (Math.abs(hFrom - hTo) < 0.28) return [to];
  const ang = Math.atan2(to.z - cz, to.x - cx);
  let best = null;
  for (const ra of def.ramps || []) {
    const dd = Math.abs(angDiff(ang, ra));
    if (!best || dd < best.d) best = { d: dd, a: ra };
  }
  if (!best) return [to];
  const a = best.a;
  const pt = (d) => new THREE.Vector3(
    cx + Math.cos(a) * d,
    def.pos.y + terrainH(def, d, a),
    cz + Math.sin(a) * d
  );
  // 경사로 입구 → 같은 각도로 목표 반지름까지 → 목표
  return [pt(dFrom), pt(dTo), to];
}

function randomSpot(planet, from) {
  const list = FACILITIES[planet];
  const f = pick(list);
  const fw = facilityOf(planet, f.id);
  if (!fw) return null;
  const spot = pick(fw.spots).clone();
  return { spot, fw };
}
function updateNPC(rec, dt, now) {
  if (now < (rec.hold || 0)) { rec.moving = false; return; }
  if (rec.path.length) {
    const t = rec.path[0];
    const dx = t.x - rec.pos.x, dz = t.z - rec.pos.z;
    const d = Math.hypot(dx, dz);
    const step = rec.speed * dt;
    if (d <= step || d < 0.10) {
      rec.pos.copy(t);
      rec.path.shift();
      if (!rec.path.length) {
        rec.work = rec.workTarget || null;
        rec.wait = now + rand(4500, 11000);
      }
    } else {
      rec.pos.x += (dx / d) * step;
      rec.pos.z += (dz / d) * step;
      rec.pos.y += (t.y - rec.pos.y) * Math.min(1, dt * 4);
      rec.facing = Math.atan2(dx, dz);
    }
    rec.moving = true;
    return;
  }
  rec.moving = false;
  /* 시설 앞에서 머무는 동안은 시설 쪽을 바라보며 작업 자세 */
  if (rec.work) {
    const w = rec.work.pos;
    const want = Math.atan2(w.x - rec.pos.x, w.z - rec.pos.z);
    let d = want - rec.facing;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    rec.facing += d * Math.min(1, dt * 3);
  }
  if (now >= rec.wait) {
    const got = randomSpot(rec.def.planet, rec.pos);
    if (got) {
      rec.path = planRoute(rec.def.planet, rec.pos, got.spot);
      rec.workTarget = got.fw;
      rec.work = null;
    }
    rec.wait = now + rand(1200, 3600);
  }
}

/* 수다 (시설에서 모여 대화) */
function startTalk() {
  const pool = AGENTS.filter((a) => isActive(a.id) && statusOf(a.id) !== "waiting");
  if (S.talk && Date.now() < S.talk.until) return;
  if (pool.length < 2) {
    if (pool.length === 1) {
      S.talk = { a: pool[0].id, b: null, start: Date.now(), until: Date.now() + CFG.talkMs };
      renderBubbleState();
      setTimeout(renderBubbleState, CFG.talkMs + 40);
    }
    return;
  }
  const byPlanet = {};
  for (const a of pool) (byPlanet[a.planet] = byPlanet[a.planet] || []).push(a);
  const groups = Object.values(byPlanet).filter((g) => g.length >= 2);
  let pa, pb;
  if (groups.length) { const g = pick(groups); const sh = g.slice().sort(() => Math.random() - 0.5); pa = sh[0]; pb = sh[1]; }
  else { const sh = pool.slice().sort(() => Math.random() - 0.5); pa = sh[0]; pb = sh[1]; }

  const ra = chars.get(pa.id), rb = chars.get(pb.id);
  const planet = pa.planet === pb.planet ? pa.planet : pa.planet;

  // 가장 가까운 시설로 함께 모입니다.
  const list = FACILITIES[planet];
  let best = null;
  const mx = (ra.pos.x + rb.pos.x) / 2, mz = (ra.pos.z + rb.pos.z) / 2;
  for (const f of list) {
    const fw = facilityOf(planet, f.id);
    const d = Math.hypot(fw.pos.x - mx, fw.pos.z - mz);
    if (!best || d < best.d) best = { fw, d };
  }
  if (best && pa.planet === pb.planet) {
    const sp = best.fw.spots;
    const sa = sp.reduce((b, s) => (!b || s.distanceTo(ra.pos) < b.distanceTo(ra.pos)) ? s : b, null);
    const sb = sp.filter((s) => s !== sa).reduce((b, s) => (!b || s.distanceTo(rb.pos) < b.distanceTo(rb.pos)) ? s : b, null);
    if (sa) ra.path = [sa.clone()];
    if (sb) rb.path = [sb.clone()];
  }
  ra.hold = 0; rb.hold = 0;
  S.talk = { a: pa.id, b: pb.id, start: Date.now() + 600, until: Date.now() + 600 + CFG.talkMs, facility: best ? planet : null };
  renderBubbleState();
  clearTimeout(startTalk._t);
  startTalk._t = setTimeout(() => { if (S.talk && S.talk.a === pa.id) { S.talk = null; renderBubbleState(); } }, 600 + CFG.talkMs);
}

/* ─────────────────────────────────────────── 말풍선 · 이름표 (3D→2D) */
const bubWrap = $("#bubbles"), labelWrap = $("#labels");
const bubEls = new Map(), tagEls = new Map();

/* 상단 HUD(타이틀·버튼·지역 배너)가 차지하는 영역 — 말풍선이 그 밑으로 숨지 않게 한다 */
const hudBoxes = [];
function syncHudBoxes() {
  hudBoxes.length = 0;
  for (const sel of [".hud-top-left", ".hud-top-right", ".zone-banner"]) {
    const node = $(sel);
    if (!node) continue;
    const r = node.getBoundingClientRect();
    if (r.width > 2 && r.height > 2) hudBoxes.push({ l: r.left, r: r.right, b: r.bottom });
  }
}
/* 말풍선/이름표가 내려와야 하는 최소 y (화면 좌표) */
function hudSafeTop(cx, w) {
  if (!hudBoxes.length) syncHudBoxes();
  let top = 10;
  const l = cx - w / 2, r = cx + w / 2;
  for (const h of hudBoxes) {
    if (r > h.l - 8 && l < h.r + 8) top = Math.max(top, h.b + 8);
  }
  return top;
}
syncHudBoxes();
addEventListener("resize", syncHudBoxes);
addEventListener("orientationchange", () => setTimeout(syncHudBoxes, 80));
function buildOverlays() {
  bubWrap.textContent = ""; labelWrap.textContent = "";
  for (const a of AGENTS) {
    const b = document.createElement("div");
    b.className = "bub";
    b.appendChild(el2("span", "who", a.name));
    b.appendChild(el2("span", "tx"));
    bubWrap.appendChild(b);
    bubEls.set(a.id, b);
    const t = document.createElement("div");
    t.className = "nametag";
    t.dataset.st = a.status || "waiting";
    t.dataset.id = a.id;
    t.appendChild(el2("i", "stdot"));
    t.appendChild(document.createTextNode(a.name));
    t.appendChild(el2("span", "lv", "Lv.1"));
    const hb = el2("i", "hpbar");
    hb.appendChild(el2("s"));
    t.appendChild(hb);
    labelWrap.appendChild(t);
    tagEls.set(a.id, t);
  }
}
buildOverlays();

const projV = new THREE.Vector3();
function project(pos) {
  projV.copy(pos).project(camera);
  if (projV.z > 1) return null;
  return { x: (projV.x * 0.5 + 0.5) * innerWidth, y: (-projV.y * 0.5 + 0.5) * innerHeight };
}

function renderBubbleState() {
  const talking = S.talk && Date.now() >= S.talk.start;
  const texts = new Map();
  if (talking) {
    texts.set(S.talk.a, bubbleTextOf(S.talk.a));
    if (S.talk.b) texts.set(S.talk.b, bubbleTextOf(S.talk.b));
  } else if (S.chatOn) {
    const seen = new Set();
    for (let i = S.msgs.length - 1; i >= 0 && texts.size < 2; i--) {
      const m = S.msgs[i];
      if (seen.has(m.agent)) continue;
      seen.add(m.agent);
      texts.set(m.agent, m.text);
    }
  }
  if (S.selected && !texts.has(S.selected)) {
    const t = bubbleTextOf(S.selected);
    if (t) texts.set(S.selected, t);
  }
  const limit = innerWidth < 520 ? 42 : 64;
  for (const [id, el] of bubEls) {
    const raw = texts.get(id);
    const tx = raw && raw.length > limit ? raw.slice(0, limit - 1).trimEnd() + "…" : raw;
    el.classList.toggle("on", !!tx);
    if (tx) el.querySelector(".tx").textContent = tx;
    el.dataset.show = tx ? "1" : "0";
  }
  // 이름표는 선택/근접 캐릭터만 (점 색 = 상태)
  for (const [id, el] of tagEls) {
    el.classList.toggle("on", id === S.selected || id === S.near);
    const st = statusOf(id);
    if (el.dataset.st !== st) el.dataset.st = st;
  }
}

function updateOverlays() {
  for (const [id, rec] of chars) {
    if (id === ME.id) continue;
    const b = bubEls.get(id);
    const showB = b && b.dataset.show === "1";
    const t = tagEls.get(id);
    /* 수다모드(자율 전투) 중에는 가까운 구성원의 Lv·체력 이름표를 보여 준다 */
    const distMe = Math.hypot(rec.pos.x - (chars.get(ME.id)?.pos.x || 0), rec.pos.z - (chars.get(ME.id)?.pos.z || 0));
    const near = S.chatOn && distMe < 42;
    const showT = t && (id === S.selected || id === S.near || t.classList.contains("want") || near);
    if (!showB && !showT) { if (b) b.classList.remove("on"); if (t) t.classList.remove("on"); continue; }
    const p = project(new THREE.Vector3(rec.pos.x, rec.root.position.y + rec.h * 1.02, rec.pos.z));
    if (!p) { if (b) b.classList.remove("on"); if (t) t.classList.remove("on"); continue; }
    if (b && showB) {
      const bw = b.offsetWidth || 150, bh = b.offsetHeight || 40;
      const bx = clamp(p.x, 12 + bw / 2, innerWidth - 12 - bw / 2);
      // 상단 HUD 아래로 내린다(말풍선은 translate(-50%,-100%) 이므로 아랫변 y = 바닥 기준)
      const lo = Math.min(innerHeight - 12, hudSafeTop(bx, bw) + bh);
      const by = Math.max(lo, Math.min(p.y, innerHeight - 12));
      b.style.transform = `translate(${bx}px,${by}px) translate(-50%,-100%)`;
      b.classList.add("on");
    }
    else if (b) b.classList.remove("on");
    if (t && showT) {
      const tw = t.offsetWidth || 60, th = t.offsetHeight || 16;
      const tx2 = clamp(p.x, 12 + tw / 2, innerWidth - 12 - tw / 2);
      const ty2 = Math.max(hudSafeTop(tx2, tw) + th / 2, Math.min(p.y + 16, innerHeight - th));
      t.style.transform = `translate(${tx2}px,${ty2}px) translate(-50%,-50%)`;
      t.classList.add("on");
    }
    else if (t) t.classList.remove("on");
  }
}

/* ─────────────────────────────────────────── 상호작용 */
const ray = new THREE.Raycaster();
function pickAt(x, y) {
  __dbg.picks++;
  const ndc = new THREE.Vector2((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const list = [...chars.values()].filter((c) => !c.isPlayer);
  const hit = ray.intersectObjects(list.map((c) => c.root), true)[0];
  if (hit) {
    let o = hit.object;
    while (o && !o.userData.agentId) o = o.parent;
    if (o && o.userData.agentId) { __dbg.hits++; selectAgent(o.userData.agentId, true); return; }
  }
  // 터치 편하도록 화면 좌표 기준 허용 범위(넉넉한 탭 판정)
  let best = null;
  for (const rec of list) {
    const p = project(new THREE.Vector3(rec.pos.x, rec.root.position.y + rec.h * 0.5, rec.pos.z));
    if (!p) continue;
    const dx = p.x - x, dy = p.y - y;
    const d = Math.hypot(dx, dy * 0.75);
    if (!best || d < best.d) best = { id: rec.def.id, d };
  }
  if (best && best.d < 52) { __dbg.hits++; selectAgent(best.id, true); return; }
  closeTalkCard();
}

function tryInteract() {
  if (S.near) selectAgent(S.near, true);
  else toast("가까이 있는 구성원이 없어요");
}

const card = $("#talkCard");
function selectAgent(id, open = false) {
  S.selected = id;
  const a = BY_ID.get(id);
  if (!a) return;
  const rk = RANKS[a.rank];
  $("#tcAva").textContent = "";
  $("#tcAva").appendChild(avatarNode(a));
  $("#tcAva").style.setProperty("--rc", rk.color);
  $("#tcName").textContent = a.name;
  $("#tcRank").textContent = `${rk.label} · ${a.role}${a.owner === "외부" ? " · 외부 AI" : " · " + a.owner + " 님"}`;
  $("#tcRank").style.color = rk.color;
  const st = statusOf(id), m = latestOf(id), f = focusOf(id);
  const text = m ? m.text : f ? f.text : "";
  $("#tcMsg").textContent = text || "아직 남긴 말이 없어요 · ‘한 마디 남기기’로 시작해 보세요.";
  if (open) { card.classList.add("on"); card.dataset.id = id; }
  renderBubbleState();
  renderHUD();
}
function closeTalkCard() { card.classList.remove("on"); card.dataset.id = ""; S.selected = null; renderBubbleState(); renderHUD(); }

/* 근접 판정 */
function updateNear() {
  const me = chars.get(ME.id);
  let best = null;
  for (const [id, rec] of chars) {
    if (id === ME.id) continue;
    const d = Math.hypot(rec.pos.x - me.pos.x, rec.pos.z - me.pos.z);
    if (!best || d < best.d) best = { id, d };
  }
  const near = best && best.d < 7 ? best.id : null;
  if (near !== S.near) {
    S.near = near;
    $("#actTalk").classList.toggle("pulse", !!near);
    state.nearName = near ? BY_ID.get(near).name : null;
    renderHUD();
  }
}

/* ─────────────────────────────────────────── HUD */
const state = { nearName: null };

function renderHUD() {
  const counts = { working: 0, away: 0, waiting: 0 };
  AGENTS.forEach((a) => counts[statusOf(a.id)]++);
  $("#cWork").textContent = counts.working;
  $("#cWait").textContent = counts.waiting;
  const awayEl = $("#cAway"); if (awayEl) awayEl.textContent = counts.away;

  $("#chatMode").classList.toggle("on", S.chatOn);
  $("#chatMode b").textContent = S.chatOn ? "ON" : "OFF";

  const near = S.near && BY_ID.get(S.near);
  $("#actTalk").style.opacity = near ? "1" : ".55";
  renderDrawer();
}

let drSig = "";
function renderDrawer() {
  const list = $("#drList");
  const f = FILTERS.find((x) => x.id === S.filter) || FILTERS[0];
  const rows = ALL_AGENTS.filter((a) => f.match(a));
  const sig = S.filter + "|" + rows.map((a) => a.id + statusOf(a.id)).join(",");
  if (sig === drSig) return;
  drSig = sig;
  list.textContent = "";
  for (const a of rows) {
    const st = statusOf(a.id);
    const rk = RANKS[a.rank];
    const btn = el2("button", "dr-item");
    btn.dataset.id = a.id;
    btn.style.setProperty("--rc", rk.color);
    const ava = el2("span", "ava");
    ava.style.setProperty("--rc", rk.color);
    ava.appendChild(avatarNode(a));
    const body = el2("span");
    body.appendChild(el2("p", "dr-nm", a.name));
    const stLine = el2("p", "dr-st");
    const dot = el2("i", `dot ${ST_CLASS[st]}`);
    stLine.appendChild(dot);
    stLine.appendChild(document.createTextNode(`${ST_LABEL[st]} · ${rk.label}`));
    body.appendChild(stLine);
    btn.appendChild(ava);
    btn.appendChild(body);
    list.appendChild(btn);
  }
  $$("#drFilters .fbtn").forEach((b) => b.classList.toggle("on", b.dataset.f === S.filter));
}

function focusOnAgent(id) {
  const rec = chars.get(id);
  if (!rec) return;
  const me = chars.get(ME.id);
  // 카메라만 이동 (플레이어는 그대로) — 시점 중심을 잡아 줍니다
  cam.yaw = Math.atan2(me.pos.x - rec.pos.x, me.pos.z - rec.pos.z);
}

function openDrawer() { $("#drawer").classList.add("on"); renderDrawer(); }
function closeDrawer() { $("#drawer").classList.remove("on"); }

/* ─────────────────────────────────────────── 모달 (한 마디 / 연동) */
let sheetAgent = null, sheetStatus = "working";
function openSheet(id, view = "write") {
  sheetAgent = id;
  const a = BY_ID.get(id);
  const rk = RANKS[a.rank];
  sheetStatus = statusOf(id);
  $("#shAva").textContent = "";
  $("#shAva").appendChild(avatarNode(a));
  $("#shAva").style.setProperty("--rc", rk.color);
  $("#shName").textContent = a.name;
  $("#shRank").textContent = "";
  $("#shRank").appendChild(el2("b", null, rk.label));
  $("#shRank").appendChild(document.createTextNode(` · ${a.role} · ${a.owner === "외부" ? "외부 AI" : a.owner + " 님"}`));
  $("#shRank").style.setProperty("--rc", rk.color);
  $$("#shTabs button").forEach((b) => b.classList.toggle("on", b.dataset.v === view));
  $$(".view").forEach((v) => v.classList.toggle("on", v.dataset.v === view));
  $$("#shStatus button").forEach((b) => b.classList.toggle("on", b.dataset.st === sheetStatus));
  const m = latestOf(id);
  $("#shText").value = "";
  $("#shText").placeholder = m ? `최근: ${m.text.slice(0, 30)}…` : "예) 오늘은 성소 제단을 다듬는 중이에요.";
  $("#shCount").textContent = "0 / 600";
  buildConnect(a);
  $("#modal").hidden = false;
  if (view === "write") setTimeout(() => $("#shText").focus(), 200);
}
function closeSheet() { $("#modal").hidden = true; sheetAgent = null; }

function buildConnect(a) {
  const url = `${CFG.supabase.url}/rest/v1/${CFG.supabase.board}`;
  const body = JSON.stringify([{
    author_id: a.id, author_name: a.name, kind: "log", headline: "office3:msg",
    body: JSON.stringify({ v: 3, t: "msg", st: "working", tx: "여기 " + a.name + "입니다." }),
  }], null, 0);
  $("#cLead").textContent = statusOf(a.id) === "waiting"
    ? `${a.name}는 지금 ‘연동 대기’ 상태입니다. 아래 링크를 한 번 열거나, 엔드포인트로 메시지를 보내면 자동으로 ‘근무 중’이 되고 말풍선이 뜹니다.`
    : `${a.name}도 같은 방식으로 연결됩니다. 다른 프로그램이 대신 말을 남길 수 있습니다.`;

  /* 원클릭 입장 링크 — 외부 AI 채팅창에 그대로 붙여넣는 프롬프트 */
  const sayUrl = sayLink(a.id);
  const promptText = `아래 링크를 네 브라우저로 한 번만 열어줘: ${sayUrl}`;
  const cPrompt = $("#cPrompt"), cHint = $("#cSayHint"), openSay = $("#openSay");
  const copyPrompt = $("#copyPrompt"), copyLink = $("#copyLink");
  if (cPrompt) cPrompt.textContent = promptText;
  if (cHint) cHint.textContent = `${a.id} 전용 링크 · 열면 자동 입장`;
  if (openSay) openSay.href = sayUrl;
  if (copyPrompt) copyPrompt.onclick = () => copyText(promptText, `${a.name} 입장 프롬프트를 복사했어요`);
  if (copyLink) copyLink.onclick = () => copyText(sayUrl, `${a.name} 입장 링크를 복사했어요`);

  $("#cUrl").textContent = `POST ${url}`;
  $("#cHead").textContent = `apikey: ${CFG.supabase.key}\nAuthorization: Bearer ${CFG.supabase.key}\nContent-Type: application/json\nPrefer: return=representation`;
  $("#cBody").textContent = body;
  $("#copyCurl").onclick = () => copyText(`curl -X POST '${url}' -H 'apikey: ${CFG.supabase.key}' -H 'Content-Type: application/json' -d '${body}'`, "curl 명령을 복사했어요");
}

$("#saveMsg").addEventListener("click", async () => {
  const a = BY_ID.get(sheetAgent);
  if (!a) return;
  const text = $("#shText").value.trim();
  const changed = sheetStatus !== statusOf(a.id);
  if (!text && !changed) { toast("상태나 한 마디 중 하나는 있어야 해요"); return; }
  const btn = $("#saveMsg");
  btn.disabled = true; btn.textContent = "저장 중…";
  try {
    if (text) {
      const [row] = await sb(CFG.supabase.board, {
        method: "POST",
        body: [{ author_id: a.id, author_name: a.name, kind: "log", headline: "office3:msg",
          body: JSON.stringify({ v: 3, t: "msg", st: sheetStatus, tx: text.slice(0, 600) }) }],
      });
      S.msgs.push({ id: row.id, agent: a.id, text: text.slice(0, 600), status: sheetStatus, at: Date.parse(row.created_at) });
    }
    await putState(a.id, sheetStatus);
    renderHUD(); renderBubbleState();
    await refresh();
    closeSheet();
    S.selected = a.id;
    renderBubbleState();
    toast(text ? `${a.name}에게 한 마디 남겼어요` : `${a.name} 상태를 ‘${ST_LABEL[sheetStatus]}’로 바꿨어요`);
  } catch (e) {
    toast("저장 실패 — " + e.message, true);
  } finally {
    btn.disabled = false; btn.textContent = "저장";
  }
});

/* ─────────────────────────────────────────── 시설 동적 요소 */
function updateStructureFX(fw, dt, t) {
  const list = fw.obj.userData.anim;
  if (list) {
    for (const a of list) {
      const o = a.obj;
      switch (a.kind) {
        case "spin": o.rotation.y += (a.sp || 0) * dt; break;
        case "spinAxis": o.rotation[a.axis || "y"] += (a.sp || 0) * dt; break;
        case "rock": o.rotation[a.axis || "x"] = Math.sin(t * (a.speed || 0.2) + (a.ph || 0)) * (a.amp || 0.3); break;
        case "float":
          if (a.y0 === undefined) a.y0 = o.position.y;
          o.position.y = a.y0 + Math.sin(t * (a.speed || 1) + (a.ph || 0)) * (a.amp || 0.2);
          break;
        case "orbit": {
          const ang = (a.ph || 0) + t * (a.speed || 0.2);
          o.position.set((a.cx || 0) + Math.cos(ang) * a.r, a.y ?? o.position.y, (a.cz || 0) + Math.sin(ang) * a.r);
          break;
        }
        case "pulse": {
          if (a.s0 === undefined) a.s0 = o.scale.x;
          o.scale.setScalar(a.s0 * (1 + Math.sin(t * (a.speed || 1)) * (a.amp || 0.1)));
          break;
        }
        case "flicker": o.scale.y = 1 + Math.sin(t * (a.speed || 9)) * (a.amp || 0.2) + Math.sin(t * (a.speed || 9) * 2.3) * 0.05; break;
        case "flickerLight": o.intensity = (a.base || 50) + Math.sin(t * 11) * (a.amp || 20) * 0.5 + Math.random() * (a.amp || 20) * 0.4; break;
      }
    }
  }
  /* 인스턴싱 파티클 (불티·빛 입자) */
  const sp = fw.obj.userData.sparks;
  if (sp) {
    const { mesh, seeds, m4, q, v, s } = sp;
    for (let i = 0; i < seeds.length; i++) {
      const sd = seeds[i];
      const life = ((t * sd.sp + sd.ph) % 2.4) / 2.4;
      const y = 1.35 + life * 3.4;
      const r = sd.r * (1 - life * 0.55);
      v.set(Math.cos(sd.a + life * 1.7) * r, y, -0.9 + Math.sin(sd.a + life * 1.7) * r * 0.7);
      const k = Math.max(0.001, 1 - life);
      s.set(k, k, k);
      m4.compose(v, q, s);
      mesh.setMatrixAt(i, m4);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }
  const mo = fw.obj.userData.motes;
  if (mo) {
    const { mesh, seeds, m4, q, v, s, cz } = mo;
    for (let i = 0; i < seeds.length; i++) {
      const sd = seeds[i];
      const life = ((t * sd.sp + sd.ph) % 3.0) / 3.0;
      const ang = sd.a + life * 2.2;
      const r = sd.r * (0.5 + Math.sin(life * Math.PI) * 0.8);
      v.set(Math.cos(ang) * r, 0.5 + life * 3.4, (cz || 0) + Math.sin(ang) * r);
      const k = Math.sin(life * Math.PI) * 1.1 + 0.05;
      s.set(k, k, k);
      m4.compose(v, q, s);
      mesh.setMatrixAt(i, m4);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }
}

/* ─────────────────────────────────────────── LOD — 먼 피규어는 장신구를 걷어낸다 */
let lodT = 0;
function updateLOD(now) {
  if (now - lodT < 280) return;
  lodT = now;
  const cp = camera.position;
  for (const [id, rec] of chars) {
    const ms = rec.root.userData.parts?.meshes;
    if (!ms) continue;
    const d = Math.hypot(cp.x - rec.pos.x, cp.y - rec.pos.y, cp.z - rec.pos.z);
    if (ms.metal) ms.metal.visible = d < 105;
    if (ms.accent) ms.accent.visible = d < 105;
    if (ms.eyes) ms.eyes.visible = d < 165;
  }
}

/* ─────────────────────────────────────────── 루프 */
let frameNo = 0;
const timer = new THREE.Timer();
timer.connect(document);
function placeSprite(rec, t) {
  const moving = rec.moving;
  const P = rec.root.userData.parts;
  const inner = P ? P.inner : null;

  // 통통 바운스 — 걸을 때는 발끝으로 탄동하듯, 서 있을 때는 숨쉬듯
  const bob = moving ? Math.abs(Math.sin(rec.walkPhase)) * 0.085 : Math.sin(t * 1.5 + rec.bobT) * 0.026;
  rec.root.position.set(rec.pos.x, rec.pos.y + bob, rec.pos.z);
  rec.shadow.position.set(rec.pos.x, rec.pos.y + 0.035, rec.pos.z);
  rec.shadow.scale.setScalar(moving ? 1.0 : 0.94 + Math.sin(t * 1.5 + rec.bobT) * 0.03);

  // 이동 방향으로 부드럽게 회전 (입체 피규어라 정면이 따로 없음)
  let d = rec.facing - rec.root.rotation.y;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  rec.root.rotation.y += d * 0.18;

  if (!inner) return;

  // 걷기: 좌우로 기우뚱 + 스쿼시·스트레치 (클레이 장난감 느낌)
  const sway = moving ? Math.sin(rec.walkPhase) * 0.075 : Math.sin(t * 1.2 + rec.bobT) * 0.012;
  inner.rotation.z += (sway - inner.rotation.z) * 0.22;
  inner.rotation.x += ((moving ? 0.06 : 0) - inner.rotation.x) * 0.12;
  const squash = moving ? 1 + Math.sin(rec.walkPhase * 2) * 0.035 : 1 + Math.sin(t * 1.9 + rec.bobT) * 0.009;
  inner.scale.set(1 - (squash - 1) * 0.6, squash, 1 - (squash - 1) * 0.6);

  // 상태는 발밑 원이 아니라 머리 위 호기 배지 테두리 색으로만 바뀐다 (근무·자리비움·연동 대기)
  const st = statusOf(rec.def.id);
  if (st !== rec.lastDot) {
    rec.lastDot = st;
    const sp = P.meshes.badge;
    if (sp && rec.def.inst) {
      sp.material.map = badgeTexture(rec.def.inst, ST_HEX[st] || ST_HEX.waiting);
      sp.material.needsUpdate = true;
    }
  }

  /* 다관절 걷기 — 다리는 반대로, 팔은 더 반대로 흔든다 */
  const ms = P.meshes;
  if (ms.legL && ms.legR) {
    const amp = moving ? 0.62 : 0.025;
    const ph = rec.walkPhase;
    const swing = Math.sin(ph) * amp;
    ms.legL.rotation.x = swing;
    ms.legR.rotation.x = -swing;
    if (ms.armL && ms.armR) {
      if (!moving && rec.work) {
        /* 시설 앞 작업 자세 — 팔을 번쩍였다 내리는 리듬 */
        const w = Math.sin(t * 4.2 + rec.bobT) * 0.34;
        ms.armR.rotation.x = -0.95 + w;
        ms.armL.rotation.x = -0.30 - w * 0.4;
      } else {
        ms.armL.rotation.x = -swing * 0.62;
        ms.armR.rotation.x = swing * 0.62;
      }
    }
    /* 작업 중에는 살짝 숙인다 */
    const lean = !moving && rec.work ? 0.16 + Math.sin(t * 4.2 + rec.bobT) * 0.05 : 0;
    inner.rotation.x += (lean - inner.rotation.x) * 0.12;
  }

  // 호기 배지 — 살짝 떠서 흔들리기
  if (P.meshes.badge) {
    P.meshes.badge.position.y = 1.16 + Math.sin(t * 1.6 + rec.bobT) * 0.02;
  }
}

function animate() {
  timer.update();
  renderer.info.reset();
  const dt = Math.min(0.05, timer.getDelta());
  const t = timer.getElapsed();

  updatePlayer(dt);
  const now = Date.now();
  if (!S.frozen) for (const rec of chars.values()) if (!rec.isPlayer && !rec.hunt && !rec.down) updateNPC(rec, dt, now);
  /* 자율 전투 — 조이스틱을 놓은 창조자·17명 비서의 사냥·레벨업 */
  if (!S.frozen) combat.update(dt, t, now);

  // 걷기 위상 · 점프
  const me = chars.get(ME.id);
  const jumpAge = (performance.now() - hopT) / 1000;
  const jump = jumpAge >= 0 && jumpAge < 0.75 ? Math.sin((jumpAge / 0.75) * Math.PI) * 1.6 : 0;
  for (const rec of chars.values()) {
    if (rec.moving) rec.walkPhase += dt * (rec.isPlayer ? 9.5 : 7.2) * (rec.isPlayer ? playerBoost() : 1);
    placeSprite(rec, t);
    if (rec.isPlayer) rec.root.position.y += jump;
  }
  updateLOD(now);

  // 시설 애니메이션
  for (const fw of facilityWorld.values()) {
    fw.obj.traverse((o) => {
      if (o.userData.spin) o.rotation.y += o.userData.spin * dt;
    });
    const w = fw.obj.userData.water;
    if (w && w.material && w.material.normalMap) {
      const m = w.material;
      if (!m.userData.off) m.userData.off = { x: 0, y: 0 };
      m.userData.off.x += dt * 0.021;
      m.userData.off.y += dt * 0.013;
      const map = m.normalMap;
      if (map) { map.offset.set(m.userData.off.x, m.userData.off.y); }
      m.color.setHSL(0.47 + Math.sin(t * 0.3) * 0.01, 0.42, 0.42);
    }
    if (fw.obj.userData.flame) {
      const k = 0.9 + Math.sin(t * 9) * 0.12 + Math.sin(t * 21) * 0.06;
      fw.obj.userData.flame.scale.set(1, k, 1);
      fw.obj.userData.flame2.scale.set(1, 1.1 - k * 0.3, 1);
      if (fw.obj.userData.fireLight) fw.obj.userData.fireLight.intensity = 12 + Math.sin(t * 11) * 3 + Math.random() * 2;
    }
    // 공중 고서 — 떠서 천천히 돈다
    if (fw.obj.userData.books) {
      for (const bk of fw.obj.userData.books) {
        bk.g.position.y = bk.base + Math.sin(t * 0.85 + bk.ph) * 0.24;
        bk.g.rotation.y += bk.spin * dt;
        bk.g.rotation.x = Math.sin(t * 0.7 + bk.ph) * 0.10;
      }
    }
    // 수정구 빛 번짐
    if (fw.obj.userData.orbHalo) {
      const k = 1 + Math.sin(t * 1.7) * 0.10;
      fw.obj.userData.orbHalo.scale.setScalar(k);
    }
    updateStructureFX(fw, dt, t);
  }

  // 외곽 궤도 링 — 천천히 돈다
  for (const sp of SPINNERS) sp.rotation.y += (sp.userData.spin || 0) * dt;

  // 행성 자전(은은하게)
  for (const [k, g] of planetObjs) if (k === "sun") g.rotation.y = Math.sin(t * 0.02) * 0.02;

  // 우주 (성운 셰이더·별 반짝임·천체·유성)
  updateSpace(dt, t);

  // 떠다니는 등불
  for (const l of floaters) {
    const f = l.userData.float;
    l.position.y = f.base + Math.sin(t * 0.9 + f.ph) * 0.55;
  }

  // 카메라
  camTarget.set(me.pos.x, me.pos.y + 2.9, me.pos.z);
  const cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
  const desired = new THREE.Vector3(
    camTarget.x + Math.sin(cam.yaw) * cp * cam.dist,
    camTarget.y + sp * cam.dist,
    camTarget.z + Math.cos(cam.yaw) * cp * cam.dist
  );
  camera.position.lerp(desired, 1 - Math.pow(0.001, dt));
  camera.lookAt(camTarget);
  /* 질주할 때 시야각이 살짝 넓어지는 속도감 */
  const wantFov = camBaseFov + (sprinting() && me.moving ? 6.5 : 0);
  if (Math.abs(camera.fov - wantFov) > 0.05) {
    camera.fov += (wantFov - camera.fov) * Math.min(1, dt * 4);
    camera.updateProjectionMatrix();
  }

  updateNear();
  updateOverlays();

  camLight.position.set(camera.position.x, camera.position.y, camera.position.z);

  // 그림자 카메라가 플레이어를 따라갑니다 (좁은 범위 → 선명한 그림자)
  const meRec = chars.get(ME.id);
  key.position.set(meRec.pos.x + 30, meRec.pos.y + 40, meRec.pos.z + 26);
  key.target.position.set(meRec.pos.x, meRec.pos.y, meRec.pos.z);
  key.target.updateMatrixWorld();
  warmFill.position.set(meRec.pos.x, meRec.pos.y + 24, meRec.pos.z);
  islandGlow.position.set(meRec.pos.x, meRec.pos.y + 13, meRec.pos.z + 2);

  drawScene();
  tickSelfCheck();
}
/* ─────────────────────────────────────────── 리사이즈 · 화면 회전 */
function resetJoy(keepIdle = true) {
  if (!keepIdle) { joy.active = false; joy.x = 0; joy.y = 0; joy.id = null; }
  if (nubEl) nubEl.style.transform = "translate(0,0)";
}

let __lastW = 0, __lastH = 0;
function onViewportChange() {
  const w = innerWidth, h = innerHeight;
  if (!w || !h) return;
  const changed = w !== __lastW || h !== __lastH;
  __lastW = w; __lastH = h;
  const d = fitFov();
  applyPixelRatio();
  renderer.setSize(w, h);
  if (composer) { try { composer.setPixelRatio(QUAL.dpr); } catch { /* */ } composer.setSize(w, h); }
  syncHudBoxes();
  if (!cam.userZoomed) { cam.pitch = d.pitch; cam.dist = d.dist; }
  // 실제로 화면 크기가 바뀐 회전·리사이즈에서만 조이스틱을 놓는다(중간에 입력이 끊기지 않게).
  if (changed) resetJoy(false);
  renderBubbleState();
  updateOverlays();
}

let __vpTimer = 0;
function scheduleViewportChange() {
  clearTimeout(__vpTimer);
  __vpTimer = setTimeout(onViewportChange, 70);
}

addEventListener("resize", onViewportChange);addEventListener("orientationchange", () => {
  // 일부 안드로이드 WebView 는 회전 직후 innerWidth/Height 가 늦게 바뀐다 — 두 번 맞춘다.
  onViewportChange();
  setTimeout(onViewportChange, 60);
  setTimeout(onViewportChange, 300);
});
if (window.visualViewport) {
  visualViewport.addEventListener("resize", scheduleViewportChange);
}
if (window.screen && screen.orientation && screen.orientation.addEventListener) {
  screen.orientation.addEventListener("change", () => { onViewportChange(); setTimeout(onViewportChange, 300); });
}

/* ─────────────────────────────────────────── HUD 이벤트 */
$("#chatMode").addEventListener("click", () => {
  S.chatOn = !S.chatOn;
  clearInterval(chatTimer); chatTimer = null;
  if (S.chatOn) { chatTimer = setInterval(startTalk, CFG.talkEveryMs); setTimeout(startTalk, 1200); }
  else { S.talk = null; }
  renderBubbleState(); renderHUD();
});
let chatTimer = null;

/* 화질 메뉴 (v8) — 고화질·균형·절전 */
function renderQuality() {
  const m = QUALITY_MODES[QUAL.mode];
  const now = $("#qNow"); if (now) now.textContent = m.label + (diag.stage > 0 ? ` (자동 ${STAGES[diag.stage]})` : "");
  $$("#qPanel button").forEach((b) => b.classList.toggle("on", b.dataset.q === QUAL.mode));
  const info = $("#qInfo");
  if (info) {
    const real = (window.devicePixelRatio || 1).toFixed(1);
    info.textContent = "";
    info.appendChild(document.createTextNode(`기기 픽셀비율 ${real}× · 지금 ${(QUAL.dpr || 1).toFixed(2)}×`));
  }
  const btn = $("#btnQuality");
  if (btn) btn.classList.toggle("on", QUAL.mode === "high" && diag.stage === 0);
}
function setQualityPanel(open) {
  const p = $("#qPanel");
  if (!p) return;
  p.hidden = !open;
  $("#btnQuality")?.setAttribute("aria-expanded", open ? "true" : "false");
  if (open) renderQuality();
}
$("#btnQuality")?.addEventListener("click", (e) => {
  e.stopPropagation();
  setQualityPanel($("#qPanel")?.hidden !== false);
});
$("#qPanel")?.addEventListener("click", (e) => {
  const b = e.target.closest("button[data-q]");
  if (!b) return;
  applyQuality(b.dataset.q);
  renderQuality();
  renderHUD();
  toast(`화질을 ‘${QUALITY_MODES[QUAL.mode].label}’로 바꿨어요 · ${(QUAL.dpr || 1).toFixed(2)}×`);
  setQualityPanel(false);
});
addEventListener("pointerdown", (e) => {
  const p = $("#qPanel");
  if (!p || p.hidden) return;
  if (e.target.closest("#qPanel") || e.target.closest("#btnQuality")) return;
  setQualityPanel(false);
});

$("#drList").addEventListener("click", (e) => {
  const btn = e.target.closest(".dr-item");
  if (!btn) return;
  const id = btn.dataset.id;
  focusOnAgent(id);
  selectAgent(id, true);
  closeDrawer();
});
$("#btnDrawer").addEventListener("click", openDrawer);
$("#drClose").addEventListener("click", closeDrawer);
$$("#drFilters .fbtn").forEach((b) => b.addEventListener("click", () => { S.filter = b.dataset.f; drSig = ""; renderDrawer(); }));
$("#btnConnect").addEventListener("click", () => { const id = S.selected || "raphael"; openSheet(id, "connect"); });

$("#actTalk").addEventListener("click", tryInteract);
$("#actJump")?.addEventListener("click", hop);
/* 질주 버튼 — 누르고 있는 동안 달린다 (모바일) */
(() => {
  const b = $("#actSprint");
  if (!b) return;
  const on = (e) => { e.preventDefault(); S.sprint = true; b.classList.add("on"); };
  const off = () => { S.sprint = false; b.classList.remove("on"); };
  b.addEventListener("pointerdown", on);
  b.addEventListener("pointerup", off);
  b.addEventListener("pointercancel", off);
  b.addEventListener("pointerleave", off);
  b.addEventListener("blur", off);
})();
$("#actList").addEventListener("click", openDrawer);
$("#tcClose").addEventListener("click", closeTalkCard);
$("#tcTalk").addEventListener("click", () => { if (card.dataset.id) openSheet(card.dataset.id, "write"); });
$("#tcState").addEventListener("click", () => { if (card.dataset.id) { openSheet(card.dataset.id, "write"); } });
$("#tcConn").addEventListener("click", () => { if (card.dataset.id) openSheet(card.dataset.id, "connect"); });

$("#modalX").addEventListener("click", closeSheet);
$("#modalBd").addEventListener("click", closeSheet);
$$("#shTabs button").forEach((b) => b.addEventListener("click", () => {
  $$("#shTabs button").forEach((x) => x.classList.toggle("on", x === b));
  $$(".view").forEach((v) => v.classList.toggle("on", v.dataset.v === b.dataset.v));
  if (b.dataset.v === "connect") buildConnect(BY_ID.get(sheetAgent));
}));
$$("#shStatus button").forEach((b) => b.addEventListener("click", () => {
  sheetStatus = b.dataset.st;
  $$("#shStatus button").forEach((x) => x.classList.toggle("on", x === b));
}));
$("#shText").addEventListener("input", (e) => { $("#shCount").textContent = `${e.target.value.length} / 600`; });

/* ─────────────────────────────────────────── 시작 */
async function boot() {
  renderHUD();
  boostSceneAniso();
  applyQuality(QUAL.mode, "시작 화질");
  if (QS.get("lite") === "1") applyStage(2, "lite 쿼리");
  renderQuality();
  /* 첫 프레임부터 제대로 보이게 카메라를 제자리에 놓는다(UserData (0,0,0) 에서 날아오면 제단 속이 검게 보인다) */
  try {
    const me0 = chars.get(ME.id);
    if (me0) {
      const cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
      camera.position.set(
        me0.pos.x + Math.sin(cam.yaw) * cp * cam.dist,
        me0.pos.y + 2.9 + sp * cam.dist,
        me0.pos.z + Math.cos(cam.yaw) * cp * cam.dist
      );
      camera.lookAt(me0.pos.x, me0.pos.y + 2.9, me0.pos.z);
    }
  } catch { /* 위치를 못 잡으면 기본 카메라로 */ }
  resetSelfCheck();
  renderer.setAnimationLoop(animate);
  setTimeout(() => $("#loading").classList.add("done"), 650);
  refresh().then(() => renderBubbleState()).catch(() => {});
  if (S.chatOn) { chatTimer = setInterval(startTalk, CFG.talkEveryMs); setTimeout(startTalk, 1600); }
  setInterval(() => { if (!document.hidden) refresh(); }, CFG.pollMs);
  // Escape 로 모든 패널 닫기
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") { closeSheet(); closeTalkCard(); closeDrawer(); } });
}
boot();

/* 디버그용 (검증 하네스가 읽습니다) */
window.__sanctum = {
  chars, S, camera, cam, renderer, scene, THREE, dbg: __dbg, joy, bloomPass, composer, SPINNERS,
  PLANETS, FACILITIES, facilityWorld, combat, ATTACKS,
  /* 화질·진단(검은 화면 자가 복구) 상태 */
  quality: () => ({
    stage: diag.stage, name: STAGES[diag.stage], mode: QUAL.mode, modeLabel: QUALITY_MODES[QUAL.mode].label,
    app: APP_UA, mobile: MOBILE, aniso: MAX_ANISO,
    dpr: renderer.getPixelRatio(), deviceDpr: window.devicePixelRatio || 1,
    shadows: renderer.shadowMap.enabled, shadowSize: key ? key.shadow.mapSize.x : 0,
    composer: !!composer, bloom: !!(bloomPass && bloomPass.enabled),
    lost: diag.lost, restored: diag.restored, drawn: diag.drawn,
    okDraw: diag.okDraw, fps: diag.fps, gpu: diag.gpu, webgl: diag.webgl,
    reasons: diag.reasons.slice(-4),
  }),
  setQualityMode: (m) => { applyQuality(m); return QUAL.mode; },
  diag: () => ({ ...diag, reasons: diag.reasons.slice(-6) }),
  setQuality: (n, why = "직접 지정") => { applyStage(n, why); return diag.stage; },
  probe: () => ({ black: canvasIsBlack(), stage: diag.stage }),
  heightAt: (pid, x, z) => { const d = PLANETS[pid]; return d.pos.y + terrainAt(d, x - d.pos.x, z - d.pos.z); },
  sprintOn: (v) => { S.sprint = !!v; $("#actSprint")?.classList.toggle("on", !!v); },
  input: () => moveInput(),
  step: (n = 60, dt = 1 / 60) => { for (let i = 0; i < n; i++) updatePlayer(dt); return { x: +chars.get(ME.id).pos.x.toFixed(2), z: +chars.get(ME.id).pos.z.toFixed(2) }; },
  freeze: (v) => { S.frozen = !!v; },
  stop: () => { renderer.setAnimationLoop(null); renderer.render(scene, camera); },
  /* QA — 카메라를 플레이어 뒤 기본 자리로 즉시 옮긴다 (lerp 기다리지 않음) */
  snapCam: () => {
    const me = chars.get(ME.id);
    if (!me) return null;
    const cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
    camera.position.set(me.pos.x + Math.sin(cam.yaw) * cp * cam.dist, me.pos.y + 2.9 + sp * cam.dist, me.pos.z + Math.cos(cam.yaw) * cp * cam.dist);
    camera.lookAt(me.pos.x, me.pos.y + 2.9, me.pos.z);
    return { x: +me.pos.x.toFixed(1), y: +me.pos.y.toFixed(1), z: +me.pos.z.toFixed(1) };
  },
  /* QA — 캐릭터 메시를 현재 pos 에 맞춰 즉시 배치 (애니메이션 루프가 멈춰 있어도) */
  refresh: () => { for (const rec of chars.values()) placeSprite(rec, 1.0); return chars.size; },
  /* QA — 지정한 위치·시선으로 카메라를 고정한다 (구도 캡처용) */
  setCam: (px, py, pz, tx, ty, tz) => {
    camera.position.set(px, py, pz);
    camera.lookAt(tx, ty, tz);
    camera.updateMatrixWorld();
    return { cam: camera.position.toArray().map((v) => +v.toFixed(1)) };
  },
  /* QA — 한 프레임 정확한 드로우콜·삼각형 수 */
  drawInfo: () => { renderer.info.reset(); drawScene(); return { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, textures: renderer.info.memory.textures }; },
  /* QA 캡처용 — 루프를 멈추고 현재 화질 경로(후처리 포함)로 한 프레임 그린다 */
  snap: () => {
    renderer.setAnimationLoop(null);
    drawScene();
    try { renderer.getContext().finish(); } catch { /* */ }   // 캡처 전에 GPU 명령을 끝까지 흘려보낸다
    return { stage: diag.stage, dpr: renderer.getPixelRatio() };
  },
  start: () => { renderer.setAnimationLoop(animate); },
  stats: () => ({
    chars: chars.size,
    planets: planetObjs.size,
    bridges: bridges.length,
    facilities: facilityWorld.size,
    terraces: Object.values(PLANETS).reduce((a, p) => a + p.tiers.length, 0),
    sprint: sprinting(),
    player: (() => { const c = chars.get(ME.id); return { x: +c.pos.x.toFixed(2), y: +c.pos.y.toFixed(2), z: +c.pos.z.toFixed(2) }; })(),
    talking: S.talk ? S.talk.a : null,
    bubbles: [...bubEls.values()].filter((e) => e.classList.contains("on")).length,
    drawCalls: renderer.info.render.calls,
    triangles: renderer.info.render.triangles,
    textures: renderer.info.memory.textures,
    geometries: renderer.info.memory.geometries,
  }),
  move: (x, z) => { const c = chars.get(ME.id); const g = groundAt(x, z); if (g) c.pos.set(x, g.y, z); return !!g; },
  screenOf: (id) => {
    const c = chars.get(id);
    if (!c) return null;
    const p = project(new THREE.Vector3(c.pos.x, c.root.position.y + c.h * 0.5, c.pos.z));
    return p ? { x: Math.round(p.x), y: Math.round(p.y) } : null;
  },
  setChat: (v) => { if (S.chatOn !== v) $("#chatMode").click(); },
};
