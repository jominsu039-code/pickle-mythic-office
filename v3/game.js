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

/* ─────────────────────────────────────────── 행성 & 시설 (로컬 좌표) */
const PLANETS = {
  sun:     { name: "창조자 행성", color: 0xe2be6c, ground: 0x6b5326, pos: new THREE.Vector3(0, 0, 0),      r: 26 },
  knights: { name: "4계 기사단 행성", color: 0x8fb8e8, ground: 0x27324d, pos: new THREE.Vector3(-64, 3.5, -18), r: 18 },
  art:     { name: "조형술사 행성", color: 0xf0a3c0, ground: 0x452b4c, pos: new THREE.Vector3(62, 4.5, -16),  r: 16 },
  spirit:  { name: "정령단 행성", color: 0xa78bfa, ground: 0x2d2752, pos: new THREE.Vector3(2, 24, -98),     r: 21 },
};

const FACILITIES = {
  sun: [
    { id: "altar", name: "성좌 회의 제단", kind: "altar", x: 0, z: 0 },
    { id: "fountain", name: "별빛 분수대", kind: "fountain", x: -12.5, z: 8 },
    { id: "garden", name: "빛의 정원", kind: "garden", x: 12, z: 7.5 },
  ],
  knights: [
    { id: "cafe", name: "별빛 테라스 카페", kind: "cafe", x: 6, z: -2 },
    { id: "pavilion", name: "달빛 누각", kind: "pavilion", x: -7, z: -4.5 },
    { id: "pool", name: "별못", kind: "pool", x: -9.5, z: 7 },
  ],
  art: [
    { id: "atelier", name: "크리스탈 아틀리에", kind: "atelier", x: 2, z: 0 },
    { id: "crystal", name: "수정 정원", kind: "crystal", x: 8, z: -5.5 },
  ],
  spirit: [
    { id: "deck", name: "천문대 데크", kind: "deck", x: -7, z: -7 },
    { id: "fire", name: "모닥불", kind: "fire", x: 5, z: 4.5 },
    { id: "rune", name: "성좌 룬", kind: "rune", x: 9.5, z: -3 },
    { id: "rail", name: "별빛 난간", kind: "rail", x: -11, z: 4 },
  ],
};

const AGENTS = [
  { id: "raphael", name: "라파엘", owner: "조민수", role: "수석 아키텍트", rank: 1, group: "core", fig: "raphael", planet: "sun", status: "working" },
  { id: "sudaeng", name: "수댕", owner: "박준아", role: "4계 수호기사", rank: 2, group: "core", fig: "sudaeng", planet: "knights", status: "working" },
  { id: "mother", name: "어머님 비서", owner: "양경숙", role: "4계 수호기사", rank: 2, group: "core", fig: "mother", planet: "knights", status: "working" },
  { id: "brother", name: "형님 비서", owner: "조민석", role: "4계 수호기사", rank: 2, group: "core", fig: "brother", planet: "knights", status: "working" },
  ...[1, 2, 3, 4, 5].map((n) => ({ id: "pally" + n, name: "Pally " + n + "호", owner: "외부", role: "조형술사", rank: 3, group: "pally", fig: "pally", inst: n, planet: "art", status: "waiting" })),
  ...[1, 2, 3, 4].map((n) => ({ id: "haq" + n, name: "하크 " + n + "호", owner: "외부", role: "정령단 · 리서치", rank: 4, group: "haq", fig: "haq", inst: n, planet: "spirit", status: "waiting" })),
  ...[1, 2].map((n) => ({ id: "cue" + n, name: "Cue " + n + "호", owner: "외부", role: "정령단 · 일정", rank: 4, group: "cue", fig: "cue", inst: n, planet: "spirit", status: "waiting" })),
  { id: "buoy", name: "부이 AI", owner: "외부", role: "정령단 · 대화", rank: 4, group: "misc", fig: "buoy", planet: "spirit", status: "waiting" },
  { id: "keyring", name: "키링 AI", owner: "외부", role: "정령단 · 알림", rank: 4, group: "misc", fig: "keyring", planet: "spirit", status: "waiting" },
];

const ME = { id: "chairman", name: "회장", rank: 0, fig: "chairman", planet: "sun" };
const BY_ID = new Map(AGENTS.map((a) => [a.id, a]));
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
  online: true, busy: false, lastSync: 0, filter: "all", near: null,
};

/* ─────────────────────────────────────────── 작은 도구 */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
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

/* ═══════════════════════════════════════════ 3D 무대 */
const canvas = $("#scene");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.info.autoReset = false;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;
const MOBILE = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x0a0f1e, 0.0030);

/* 카메라 · 후처리 · 조명 */
function camDefaults() {
  const a = innerWidth / innerHeight;
  const portrait = a < 0.9;
  const wide = a > 1.9;
  return {
    fov: portrait ? 64 : a < 1.3 ? 56 : wide ? 42 : 48,
    pitch: portrait ? 0.56 : wide ? 0.46 : 0.54,
    dist: portrait ? 52 : wide ? 38 : 36,
  };
}
const camera = new THREE.PerspectiveCamera(48, innerWidth / innerHeight, 0.1, 1200);
function fitFov() {
  const d = camDefaults();
  camera.fov = d.fov;
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  return d;
}
fitFov();

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloomPass = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), MOBILE ? 0.2 : 0.24, 0.5, 0.92);
composer.addPass(bloomPass);
composer.addPass(new OutputPass());

scene.add(new THREE.HemisphereLight(0x9db4e8, 0x2a1f44, 0.55));
const key = new THREE.DirectionalLight(0xffe0b0, 3.6);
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
const rim = new THREE.DirectionalLight(0x86a6ff, 1.35);
rim.position.set(-46, 30, -54);
scene.add(rim);
const warmFill = new THREE.PointLight(0xffb066, 26, 60, 2);
warmFill.position.set(0, 26, 0);
scene.add(warmFill);
const camLight = new THREE.PointLight(0xffe6c8, 42, 34, 2);
scene.add(camLight);

/* ═══════════════════════════════════════════ 우주 (셰이더 성운 + 천체 + 별 + 유성) ═══════════════════════ */
const spaceUniforms = { uTime: { value: 0 } };
let starUniforms = null;
const streakList = [];
(function skyDome() {
  const vert = `
    varying vec3 vDir;
    void main() {
      vDir = position;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`;
  const frag = `
    precision highp float;
    varying vec3 vDir;
    uniform float uTime;

    float hash(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
    float vnoise(vec3 p){
      vec3 i = floor(p), f = fract(p);
      f = f*f*(3.0-2.0*f);
      float n000 = hash(i), n100 = hash(i+vec3(1,0,0)), n010 = hash(i+vec3(0,1,0)), n110 = hash(i+vec3(1,1,0));
      float n001 = hash(i+vec3(0,0,1)), n101 = hash(i+vec3(1,0,1)), n011 = hash(i+vec3(0,1,1)), n111 = hash(i+vec3(1,1,1));
      return mix(mix(mix(n000,n100,f.x), mix(n010,n110,f.x), f.y),
                 mix(mix(n001,n101,f.x), mix(n011,n111,f.x), f.y), f.z);
    }
    float fbm(vec3 p){
      float v = 0.0, a = 0.55;
      for (int i = 0; i < OCTAVES; i++) { v += a * vnoise(p); p *= 2.03; a *= 0.5; }
      return v;
    }

    void main() {
      vec3 d = normalize(vDir);
      float h = d.y;

      /* 기본 수직 그라디언트 (남색 → 보라 → 아래는 어둡게) */
      vec3 col = mix(vec3(0.006, 0.008, 0.022), vec3(0.020, 0.017, 0.050), smoothstep(-0.55, 0.85, h));
      col += vec3(0.020, 0.008, 0.038) * smoothstep(0.2, -0.4, h);

      /* 은하수 띠 — 기울어진 대원 */
      vec3 bandAxis = normalize(vec3(0.38, 0.62, -0.68));
      float band = exp(-pow(dot(d, bandAxis) * 3.1, 2.0));

      /* 성운 덩어리 */
      float n1 = fbm(d * 2.6 + vec3(0.0, 0.0, uTime * 0.006));
      float n2 = fbm(d * 5.2 - vec3(uTime * 0.004, 0.0, 0.0));
      float cloud = smoothstep(0.35, 0.95, n1 * 0.75 + n2 * 0.35);

      vec3 violet = vec3(0.42, 0.26, 0.78);
      vec3 teal   = vec3(0.10, 0.52, 0.62);
      vec3 gold   = vec3(0.72, 0.52, 0.20);

      col += violet * band * (0.30 + 0.7 * cloud) * 0.16;
      col += teal   * pow(cloud, 2.2) * (0.3 + 0.5 * band) * 0.10;
      col += gold   * band * smoothstep(0.5, 0.98, n2) * 0.09;
      col += vec3(0.02, 0.02, 0.06) * cloud * 0.35;

      /* 먼지 별가루 */
      float star = pow(vnoise(d * 420.0), 22.0);
      col += vec3(0.85, 0.88, 1.0) * star * 0.55;

      /* 지평선 근처 따뜻한 빛 */
      col += vec3(0.06, 0.038, 0.016) * smoothstep(0.05, -0.65, h);

      gl_FragColor = vec4(col, 1.0);
    }`;
  const fragSrc = frag.replace("OCTAVES", String(MOBILE ? 3 : 5));
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(760, 48, 32),
    new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: fragSrc, uniforms: spaceUniforms, side: THREE.BackSide, depthWrite: false, fog: false })
  );
  scene.add(dome);
})();

/* 다층 별 (반짝임 셰이더) */
(function stars() {
  const layers = [
    { n: 1400, size: 2.2, radius: [420, 520], color: 0xffffff, op: 0.85 },
    { n: 900, size: 3.6, radius: [380, 500], color: 0xbfd4ff, op: 0.9 },
    { n: 380, size: 5.4, radius: [340, 480], color: 0xffe6b8, op: 1.0 },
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
    { pos: [-320, 150, -520], r: 58, spin: 0.02, tex: makeBanded([120, 90, 60], [210, 180, 130], [80, 60, 40]), ring: 2.1, tilt: 0.42, glowCol: 0xe8c48a },
    { pos: [340, 210, -560], r: 40, spin: -0.016, tex: makeBanded([40, 70, 130], [90, 150, 200], [30, 50, 90]), ring: 1.8, tilt: -0.3, glowCol: 0x9fd7ff },
    { pos: [120, 300, -680], r: 74, spin: 0.01, tex: makeBanded([90, 40, 90], [170, 90, 150], [60, 30, 70]), ring: 0, glowCol: 0xc9a0ff },
    { pos: [-520, 60, -360], r: 26, spin: 0.03, tex: makeBanded([130, 70, 40], [220, 130, 90], [90, 40, 30]), ring: 0, glowCol: 0xffb27a },
    { pos: [560, 80, -420], r: 20, spin: -0.03, tex: makeBanded([40, 90, 90], [110, 180, 170], [30, 70, 70]), ring: 0, glowCol: 0x8fe8d0 },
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
  const moon = new THREE.Mesh(new THREE.SphereGeometry(34, 32, 24), new THREE.MeshStandardMaterial({ color: 0xfff0cf, emissive: 0xffe6b0, emissiveIntensity: 0.55, roughness: 0.9, fog: false }));
  moonG.add(moon);
  const eclipse = new THREE.Mesh(new THREE.SphereGeometry(34, 32, 24), new THREE.MeshBasicMaterial({ color: 0x070a14, fog: false }));
  eclipse.position.set(14, 6, 16);
  moonG.add(eclipse);
  moonG.position.set(-150, 250, -600);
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
        const a = rand(0, Math.PI * 2), r = 260 + Math.random() * 140;
        s.from.set(Math.cos(a) * r, 60 + Math.random() * 160, -Math.abs(Math.sin(a)) * r - 80);
        s.dir.set(rand(-1, 1), rand(-0.65, -0.2), rand(-0.4, 0.4)).normalize();
      }
      const k = ph / s.dur;
      const p0 = s.from, p1 = s.from.clone().addScaledVector(s.dir, 170);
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
  const N = 460, pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    pos[i * 3] = rand(-150, 150);
    pos[i * 3 + 1] = rand(-24, 76);
    pos[i * 3 + 2] = rand(-170, 70);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const m = new THREE.PointsMaterial({ color: 0xffe6b0, size: 0.42, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending });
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

function groundTexture() {
  const S = 1024;
  const c = document.createElement("canvas"); c.width = c.height = S;
  const x = c.getContext("2d");
  x.fillStyle = "#151220"; x.fillRect(0, 0, S, S);
  // 흙 알갱이
  for (let i = 0; i < 26000; i++) {
    const v = 60 + Math.random() * 120;
    x.fillStyle = `rgba(${v + 40},${v + 8},${v - 34},${0.05 + Math.random() * 0.2})`;
    x.beginPath(); x.arc(Math.random() * S, Math.random() * S, Math.random() * 3.2, 0, 7); x.fill();
  }
  // 큰 얼룩 (지면 색 변화)
  for (let i = 0; i < 60; i++) {
    const r = 40 + Math.random() * 130;
    const rg = x.createRadialGradient(Math.random() * S, Math.random() * S, 0, 0, 0, r);
    x.globalAlpha = 0.06 + Math.random() * 0.08;
    x.fillStyle = Math.random() > 0.5 ? "#6b5a2a" : "#3a2f52";
    x.beginPath(); x.arc(Math.random() * S, Math.random() * S, r, 0, 7); x.fill();
    x.globalAlpha = 1;
  }
  // 균열 · 금맥
  for (let i = 0; i < 34; i++) {
    x.strokeStyle = `rgba(226,190,108,${0.08 + Math.random() * 0.2})`;
    x.lineWidth = 0.8 + Math.random() * 2.2;
    x.beginPath();
    let px = Math.random() * S, py = Math.random() * S;
    x.moveTo(px, py);
    for (let k = 0; k < 6; k++) { px += (Math.random() - 0.5) * 120; py += (Math.random() - 0.5) * 120; x.lineTo(px, py); }
    x.stroke();
  }
  // 타일 격자
  x.strokeStyle = "rgba(232,200,120,.45)"; x.lineWidth = 2.6;
  for (let i = 0; i <= 8; i++) {
    const p = i * (S / 8);
    x.beginPath(); x.moveTo(p, 0); x.lineTo(p, S); x.stroke();
    x.beginPath(); x.moveTo(0, p); x.lineTo(S, p); x.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(6, 6);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
const GROUND_TEX = groundTexture();

const M = {
  rock: new THREE.MeshStandardMaterial({ color: 0x3a3b52, roughness: 0.92, metalness: 0.08, envMapIntensity: 0.6 }),
  under: new THREE.MeshStandardMaterial({ color: 0x3e3762, roughness: 0.95, metalness: 0.1, flatShading: true, envMapIntensity: 0.5 }),
  gold: new THREE.MeshStandardMaterial({ color: 0xe0b768, roughness: 0.22, metalness: 1, envMapIntensity: 1.25, emissive: 0x4a3208, emissiveIntensity: 0.5 }),
  goldDim: new THREE.MeshStandardMaterial({ color: 0xa88544, roughness: 0.38, metalness: 0.95, envMapIntensity: 1.0, emissive: 0x2a1d05, emissiveIntensity: 0.45 }),
  wood: new THREE.MeshStandardMaterial({ color: 0x5a422c, roughness: 0.8, metalness: 0.12, envMapIntensity: 0.5 }),
  stone: new THREE.MeshStandardMaterial({ color: 0x4a4f68, roughness: 0.85, metalness: 0.12, envMapIntensity: 0.7 }),
  glass: new THREE.MeshStandardMaterial({ color: 0xbfe8ff, roughness: 0.06, metalness: 0.1, transparent: true, opacity: 0.45, envMapIntensity: 1.4, emissive: 0x2a6a8a, emissiveIntensity: 0.5 }),
};

const glowCache = new Map();
const glow = (hex, i = 1.6, op = 1) => {
  const k = `${hex}|${i}|${op}`;
  if (!glowCache.has(k)) {
    glowCache.set(k, new THREE.MeshStandardMaterial({ color: hex, emissive: hex, emissiveIntensity: i, roughness: 0.35, metalness: 0.3, transparent: op < 1, opacity: op, envMapIntensity: 1.1 }));
  }
  return glowCache.get(k);
};

const leafMats = new Map();
function leafCache(tone) {
  if (!leafMats.has(tone)) {
    leafMats.set(tone, new THREE.MeshStandardMaterial({ color: tone, roughness: 0.72, metalness: 0.18, emissive: new THREE.Color(tone).multiplyScalar(0.16), flatShading: true, envMapIntensity: 0.7 }));
  }
  return leafMats.get(tone);
}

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

  /* 지면 */
  const topMat = new THREE.MeshStandardMaterial({
    map: GROUND_TEX, color: def.ground, roughness: 0.86, metalness: 0.18,
    emissive: new THREE.Color(def.color).multiplyScalar(0.11), envMapIntensity: 0.5,
  });
  const top = new THREE.Mesh(new THREE.CylinderGeometry(def.r, def.r * 0.985, 3.4, 96, 1), topMat);
  top.position.y = -1.7;
  top.receiveShadow = true;
  g.add(top);

  /* 테두리 절벽 */
  const cliff = new THREE.Mesh(new THREE.CylinderGeometry(def.r * 1.004, def.r * 0.9, 4.4, 96, 1, true), M.rock);
  cliff.position.y = -3.6;
  cliff.receiveShadow = true;
  g.add(cliff);

  /* 하부 — 결정질 절벽 + 매달린 수정 + 발광 코어 */
  const lathePts = [];
  const LY = 9;
  for (let i = 0; i <= LY; i++) {
    const tt = i / LY;
    const rad = def.r * (0.985 - 0.9 * Math.pow(tt, 1.18)) * (1 + (i % 2 ? 0.05 : -0.03));
    lathePts.push(new THREE.Vector2(Math.max(0.5, rad), -2.0 - tt * def.r * 1.02));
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
  const crystalMat = new THREE.MeshStandardMaterial({
    color: 0x4a4478, roughness: 0.3, metalness: 0.35, flatShading: true,
    emissive: new THREE.Color(def.color).multiplyScalar(0.16), emissiveIntensity: 1.0,
    envMapIntensity: 1.2, side: THREE.DoubleSide,
  });
  const under = new THREE.Mesh(underGeo, crystalMat);
  g.add(under);

  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + Math.random();
    const rr = def.r * (0.3 + Math.random() * 0.35);
    const hh = 2 + Math.random() * 4;
    const shard = new THREE.Mesh(new THREE.ConeGeometry(0.5 + Math.random() * 0.5, hh, 5), crystalMat);
    shard.position.set(Math.cos(a) * rr, -3 - def.r * (0.3 + Math.random() * 0.45), Math.sin(a) * rr);
    shard.rotation.set(Math.PI + rand(-0.2, 0.2), Math.random() * 3, rand(-0.2, 0.2));
    g.add(shard);
  }

  const core = new THREE.Mesh(new THREE.SphereGeometry(def.r * 0.3, 22, 16),
    new THREE.MeshBasicMaterial({ color: def.color, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  core.position.y = -3 - def.r * 0.78;
  g.add(core);
  const coreGlow = new THREE.Mesh(new THREE.SphereGeometry(def.r * 0.5, 20, 14),
    new THREE.MeshBasicMaterial({ color: def.color, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  coreGlow.position.copy(core.position);
  g.add(coreGlow);

  /* 금빛 상감 링 */
  for (const rr of [0.3, 0.55, 0.8]) {
    const inlay = new THREE.Mesh(new THREE.RingGeometry(def.r * rr, def.r * rr + 0.4, 128), new THREE.MeshStandardMaterial({
      color: 0xe2be6c, emissive: 0x8a6520, emissiveIntensity: 1.0, roughness: 0.3, metalness: 0.95, side: THREE.DoubleSide, envMapIntensity: 1.1,
    }));
    inlay.rotation.x = -Math.PI / 2; inlay.position.y = 0.03;
    inlay.receiveShadow = true;
    g.add(inlay);
  }

  /* 테두리 난간 · 기둥 · 등불 */
  const rail = new THREE.Mesh(new THREE.TorusGeometry(def.r * 0.93, 0.14, 8, 128), M.goldDim);
  rail.rotation.x = Math.PI / 2; rail.position.y = 1.3;
  g.add(rail);
  const nP = 12;
  for (let i = 0; i < nP; i++) {
    const a = (i / nP) * Math.PI * 2 + 0.16;
    const px = Math.cos(a) * def.r * 0.93, pz = Math.sin(a) * def.r * 0.93;
    const pil = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.24, 1.3, 7), M.goldDim);
    pil.position.set(px, 0.65, pz);
    pil.castShadow = true;
    g.add(pil);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.21, 10, 8), glow(def.color, 2.6));
    tip.position.set(px, 1.5, pz);
    g.add(tip);
  }

  /* 테두리 언덕 (지면 바깥쪽만, 걷는 영역은 평평) */
  for (let i = 0; i < 13; i++) {
    const a = (i / 13) * Math.PI * 2 + Math.random() * 0.24;
    const rr = def.r * (0.95 + Math.random() * 0.03);
    const h = 0.9 + Math.random() * 1.6;
    const mound = new THREE.Mesh(new THREE.IcosahedronGeometry(1.1 + Math.random() * 1.0, 1), M.rock);
    mound.position.set(Math.cos(a) * rr, -1.1 + Math.random() * 0.3, Math.sin(a) * rr);
    mound.scale.set(1.5, h * 0.32, 1.5);
    mound.rotation.y = Math.random() * 3;
    mound.castShadow = true; mound.receiveShadow = true;
    g.add(mound);
  }

  /* 대기 헤일로 — 행성 가장자리 광 */
  const atmo = new THREE.Mesh(new THREE.RingGeometry(def.r * 0.99, def.r * 1.16, 96),
    new THREE.MeshBasicMaterial({ color: def.color, transparent: true, opacity: 0.13, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
  atmo.rotation.x = -Math.PI / 2;
  atmo.position.y = 0.02;
  g.add(atmo);

  /* 떠다니는 등불 */
  for (let i = 0; i < 5; i++) {
    const a = Math.random() * Math.PI * 2, rr = def.r * (0.25 + Math.random() * 0.62);
    const l = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), glow(def.color, 3.2));
    l.position.set(Math.cos(a) * rr, 4 + Math.random() * 5, Math.sin(a) * rr);
    l.userData.float = { base: l.position.y, ph: Math.random() * 6.28 };
    l.userData.dynamic = true;
    floaters.push(l);
    g.add(l);
  }

  /* 행성 중심광 (따뜻한 반사) */


  scene.add(g);
  planetObjs.set(key_, g);
  planetData.set(key_, def);
  return g;
}
for (const [k, d] of Object.entries(PLANETS)) buildPlanet(k, d);

/* ─────────────────────────────────────────── 소품 (나무·바위·풀) */
function addTree(parent, x, z, s = 1, tone = 0xe2be6c) {
  const tr = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.075 * s, 0.14 * s, 1.3 * s, 6), M.wood);
  trunk.position.y = 0.75 * s;
  trunk.castShadow = true;
  tr.add(trunk);
  const leafMat = leafCache(tone);
  const tiers = [
    [0.5, 1.05, 1.45], [0.42, 0.95, 1.95], [0.33, 0.85, 2.4], [0.22, 0.7, 2.8],
  ];
  for (const [rad, hgt, yy] of tiers) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(rad * s, hgt * s, 7), leafMat);
    cone.position.y = yy * s;
    cone.castShadow = true;
    tr.add(cone);
  }
  tr.position.set(x, 0, z);
  tr.rotation.y = Math.random() * 3;
  parent.add(tr);
}

function addLamp(parent, x, z, hex = 0xffd28a) {
  const p = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 1.7, 6), M.goldDim);
  p.position.set(x, 0.85, z); p.castShadow = true; parent.add(p);
  const cage = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.3, 0.14, 8), M.gold);
  cage.position.set(x, 1.72, z); parent.add(cage);
  const b = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), glow(hex, 1.0));
  b.position.set(x, 1.9, z); parent.add(b);
}

function scatterProps(key_, def, g) {
  const tone = FOLIAGE[key_];
  // 바위 (인스턴스)
  const rockGeo = new THREE.DodecahedronGeometry(1, 0);
  const rockN = 26;
  const rocks = new THREE.InstancedMesh(rockGeo, M.rock, rockN);
  rocks.castShadow = true; rocks.receiveShadow = true;
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const sc = new THREE.Vector3();
  const pv = new THREE.Vector3();
  for (let i = 0; i < rockN; i++) {
    const a = Math.random() * Math.PI * 2;
    const rr = def.r * (0.55 + Math.random() * 0.41);
    const s = 0.28 + Math.random() * 0.75;
    pv.set(Math.cos(a) * rr, s * 0.35, Math.sin(a) * rr);
    q.setFromEuler(new THREE.Euler(Math.random(), Math.random() * 3, Math.random()));
    sc.set(s * (1 + Math.random() * 0.5), s, s * (1 + Math.random() * 0.5));
    rocks.setMatrixAt(i, m4.compose(pv, q, sc));
  }
  g.add(rocks);

  // 풀 · 수정 파편 (인스턴스)
  const grassGeo = new THREE.ConeGeometry(0.09, 0.6, 4);
  const grassN = 150;
  const grass = new THREE.InstancedMesh(grassGeo, leafCache(tone), grassN);
  for (let i = 0; i < grassN; i++) {
    const a = Math.random() * Math.PI * 2;
    const rr = def.r * (0.12 + Math.random() * 0.82);
    const h = 0.5 + Math.random() * 1.1;
    pv.set(Math.cos(a) * rr, h * 0.3, Math.sin(a) * rr);
    q.setFromEuler(new THREE.Euler((Math.random() - 0.5) * 0.3, Math.random() * 3, (Math.random() - 0.5) * 0.3));
    sc.set(1, h, 1);
    grass.setMatrixAt(i, m4.compose(pv, q, sc));
  }
  g.add(grass);
}

/* ─────────────────────────────────────────── 시설 */
const facilityWorld = new Map();
const PLANET_COLORS = { sun: 0xe2be6c, knights: 0x8fb8e8, art: 0xf0a3c0, spirit: 0xa78bfa };
const FOLIAGE = { sun: 0x66702f, knights: 0x35627f, art: 0x7d5170, spirit: 0x4f4382 };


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
      base.position.set(f.x, 0, f.z);
      group.add(base);
      let spotRadius = 2.6;
      const add = (mesh, cast = true) => { mesh.castShadow = cast; mesh.receiveShadow = true; base.add(mesh); return mesh; };

      if (f.kind === "altar") {
        add(new THREE.Mesh(new THREE.CylinderGeometry(4.6, 5.0, 0.55, 64), M.stone)).position.y = 0.28;
        add(new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3.8, 0.32, 64), M.gold)).position.y = 0.7;
        const orb = add(new THREE.Mesh(new THREE.SphereGeometry(0.55, 32, 24), glow(0xffd98a, 0.32)), false);
        orb.position.y = 3.3;
        for (let i = 0; i < 3; i++) {
          const ring = new THREE.Mesh(new THREE.TorusGeometry(1.55 + i * 0.46, 0.06, 8, 72), M.gold);
          ring.position.y = 3.3;
          ring.rotation.set(rand(0, 3), rand(0, 3), rand(0, 3));
          ring.userData.spin = 0.14 + i * 0.07;
          base.add(ring);
        }
        add(new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.5, 1.9, 12), M.goldDim)).position.y = 1.6;
        const l = new THREE.PointLight(0xffd27a, 14, 26, 2); l.position.y = 3.6; base.add(l);
        for (let i = 0; i < 2; i++) {
          const rune = new THREE.Mesh(new THREE.RingGeometry(6.4 + i * 1.7, 6.7 + i * 1.7, 96), new THREE.MeshBasicMaterial({
            color: i ? 0x8fe8c0 : 0xffe0a0, transparent: true, opacity: 0.55 - i * 0.18, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false,
          }));
          rune.rotation.x = -Math.PI / 2; rune.position.y = 0.06;
          rune.userData.spin = i ? -0.07 : 0.1;
          base.add(rune);
        }
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          const col = add(new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 2.7, 10), M.goldDim));
          col.position.set(Math.cos(a) * 4.9, 1.35, Math.sin(a) * 4.9);
          const cap = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), glow(0xffe6a8, 2.2));
          cap.position.set(Math.cos(a) * 4.9, 2.8, Math.sin(a) * 4.9);
          base.add(cap);
        }
        spotRadius = 5.6;
      }

      if (f.kind === "fountain") {
        add(new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.8, 0.8, 48, 1, true), M.gold)).position.y = 0.4;
        add(new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.5, 0.1, 48), M.stone)).position.y = 0.12;
        const water = new THREE.Mesh(new THREE.CircleGeometry(2.42, 48), new THREE.MeshStandardMaterial({ color: 0x1d6f5c, roughness: 0.15, metalness: 0.5, emissive: 0x0d4a3c, emissiveIntensity: 0.5, envMapIntensity: 1.4 }));
        water.rotation.x = -Math.PI / 2; water.position.y = 0.62; base.add(water);
        add(new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.42, 1.4, 12), M.gold)).position.y = 1.3;
        const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), glow(0x9ff5cf, 0.8));
        star.position.y = 2.5; base.add(star);
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * Math.PI * 2;
          add(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 0.9, 6), M.goldDim)).position.set(Math.cos(a) * 2.1, 0.85, Math.sin(a) * 2.1);
        }
        const l = new THREE.PointLight(0x34d399, 8, 16, 2); l.position.y = 1.8; base.add(l);
        spotRadius = 3.6;
      }

      if (f.kind === "garden") {
        addTree(base, -2.2, -1.4, 1.5, FOLIAGE.sun); addTree(base, 1.8, 1.3, 1.2, FOLIAGE.sun); addTree(base, 3.0, -1.8, 1.0, FOLIAGE.sun);
        add(new THREE.Mesh(new THREE.TorusGeometry(3.6, 0.2, 8, 64), M.goldDim)).rotation.x = Math.PI / 2;
        addLamp(base, -3.4, 2.2);
        const bench = add(new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.16, 0.6), M.wood));
        bench.position.set(0.6, 0.6, 2.6);
        spotRadius = 3.8;
      }

      if (f.kind === "cafe") {
        add(new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 0.14, 28), M.wood)).position.y = 1.06;
        add(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.16, 1.06, 10), M.goldDim)).position.y = 0.53;
        for (let i = 0; i < 3; i++) {
          const a = (i / 3) * Math.PI * 2;
          const st = add(new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.3, 0.55, 14), M.wood));
          st.position.set(Math.cos(a) * 2.0, 0.28, Math.sin(a) * 2.0);
        }
        for (let i = 0; i < 2; i++) {
          const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.1, 0.22, 12), glow(0xfff0c0, 0.7));
          cup.position.set(i * 0.55 - 0.28, 1.24, 0.22); base.add(cup);
        }
        addLamp(base, 0, -2.9, 0xffcf8a);
        addLamp(base, 2.6, -1.6, 0xffcf8a);
        spotRadius = 3.2;
      }

      if (f.kind === "pavilion") {
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
          const p = add(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 3.2, 10), M.goldDim));
          p.position.set(Math.cos(a) * 2.9, 1.7, Math.sin(a) * 2.9);
        }
        add(new THREE.Mesh(new THREE.ConeGeometry(4.0, 1.9, 8), M.gold)).position.y = 4.0;
        add(new THREE.Mesh(new THREE.CylinderGeometry(3.3, 3.4, 0.28, 32), M.stone)).position.y = 0.14;
        add(new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.12, 24), M.gold)).position.y = 0.35;
        spotRadius = 3.6;
      }

      if (f.kind === "pool") {
        const water = new THREE.Mesh(new THREE.CircleGeometry(3.2, 40), glow(0x4d7fd4, 1.2, 0.88));
        water.rotation.x = -Math.PI / 2; water.position.y = 0.14; base.add(water);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(3.3, 0.16, 8, 64), M.stone);
        ring.rotation.x = Math.PI / 2; ring.position.y = 0.12; ring.receiveShadow = true; base.add(ring);
        for (let i = 0; i < 3; i++) {
          const a = (i / 3) * Math.PI * 2;
          addLamp(base, Math.cos(a) * 3.9, Math.sin(a) * 3.9, 0x9fd7ff);
        }
        spotRadius = 3.8;
      }

      if (f.kind === "atelier") {
        const bench = add(new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.26, 2.4), M.wood));
        bench.position.y = 1.14;
        for (const dx of [-1.8, 1.8]) {
          add(new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.14, 2.0), M.goldDim)).position.set(dx, 0.57, 0);
        }
        for (let i = 0; i < 4; i++) {
          const c = new THREE.Mesh(new THREE.OctahedronGeometry(0.3 + i * 0.08, 0), glow([0xf0a3c0, 0x9ff5cf, 0xffd98a, 0xb9a3ff][i], 2.0));
          c.position.set(-1.3 + i * 0.9, 1.55 + (i % 2) * 0.1, 0.25);
          c.rotation.y = i; base.add(c);
        }
        addLamp(base, 0, -2.4, 0xffb3d4);
        add(new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.0, 0.12, 20), M.wood)).position.set(-2.9, 1.1, 0.4);
        spotRadius = 3.4;
      }

      if (f.kind === "crystal") {
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2 + rand(-0.2, 0.2);
          const h = 1.8 + Math.random() * 2.8;
          const c = new THREE.Mesh(new THREE.ConeGeometry(0.45 + Math.random() * 0.3, h, 6), glow([0xf0a3c0, 0x9ff5cf, 0xffd98a, 0xa78bfa][i % 4], 1.4, 0.96));
          c.position.set(Math.cos(a) * (1.9 + Math.random() * 1.1), h / 2, Math.sin(a) * (1.9 + Math.random() * 1.1));
          c.rotation.set(rand(-0.1, 0.1), rand(0, 3), rand(-0.12, 0.12));
          c.castShadow = true;
          base.add(c);
        }
        spotRadius = 3.8;
      }

      if (f.kind === "deck") {
        add(new THREE.Mesh(new THREE.CylinderGeometry(4.9, 5.1, 0.34, 40), M.stone)).position.y = 0.17;
        add(new THREE.Mesh(new THREE.TorusGeometry(4.9, 0.14, 8, 64), M.goldDim)).rotation.x = Math.PI / 2;
        add(new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.22, 2.8, 10), M.goldDim)).position.y = 1.5;
        const tube = add(new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.46, 3.6, 16), M.gold));
        tube.position.set(0.7, 3.3, -0.2); tube.rotation.z = -0.72; tube.rotation.y = 0.4;
        const lens = new THREE.Mesh(new THREE.CircleGeometry(0.44, 20), glow(0xbfe9ff, 1.6));
        lens.position.set(2.15, 4.15, 0.45); lens.rotation.y = 0.6; base.add(lens);
        for (let i = 0; i < 3; i++) {
          const a = (i / 3) * Math.PI * 2;
          const leg = add(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 2.5, 8), M.goldDim));
          leg.position.set(Math.cos(a) * 0.95, 1.2, Math.sin(a) * 0.95);
          leg.rotation.z = Math.cos(a) * 0.26; leg.rotation.x = -Math.sin(a) * 0.26;
        }
        for (let i = 0; i < 3; i++) {
          const b = add(new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.14, 0.55), M.wood));
          b.position.set(2.2 + i * 0.3, 0.45 + i * 0.32, -1.6 + i * 0.5);
          b.rotation.y = 0.4 + i * 0.2;
        }
        spotRadius = 4.4;
      }

      if (f.kind === "fire") {
        for (let i = 0; i < 11; i++) {
          const a = (i / 11) * Math.PI * 2;
          add(new THREE.Mesh(new THREE.DodecahedronGeometry(0.32, 0), M.stone)).position.set(Math.cos(a) * 1.55, 0.17, Math.sin(a) * 1.55);
        }
        const flame = new THREE.Mesh(new THREE.ConeGeometry(0.66, 1.6, 10), glow(0xff8a3c, 3.2));
        flame.position.y = 0.95; flame.userData.dynamic = true; base.add(flame);
        const flame2 = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.95, 10), glow(0xffe9a8, 3.6));
        flame2.position.y = 1.08; flame2.userData.dynamic = true; base.add(flame2);
        base.userData.flame = flame; base.userData.flame2 = flame2;
        const l = new THREE.PointLight(0xff9152, 18, 22, 2); l.position.y = 1.7; base.add(l);
        base.userData.fireLight = l;
        const log = add(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 2.2, 10), M.wood));
        log.rotation.z = Math.PI / 2; log.position.set(0, 0.22, 2.0);
        const log2 = add(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 2.0, 10), M.wood));
        log2.rotation.z = Math.PI / 2; log2.rotation.y = 1.2; log2.position.set(0.2, 0.22, -1.9);
        spotRadius = 3.0;
      }

      if (f.kind === "rune") {
        for (let i = 0; i < 3; i++) {
          const ring = new THREE.Mesh(new THREE.RingGeometry(2.2 + i * 0.6, 2.34 + i * 0.6, 96), new THREE.MeshBasicMaterial({
            color: 0xa78bfa, transparent: true, opacity: 0.6 - i * 0.15, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false,
          }));
          ring.rotation.x = -Math.PI / 2; ring.position.y = 0.07 + i * 0.01;
          ring.userData.spin = 0.22 - i * 0.06; base.add(ring);
        }
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * Math.PI * 2;
          add(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 1.1, 6), M.goldDim)).position.set(Math.cos(a) * 3.4, 0.55, Math.sin(a) * 3.4);
        }
        spotRadius = 3.4;
      }

      if (f.kind === "rail") {
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          add(new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 1.4, 8), M.goldDim)).position.set(Math.cos(a) * 3.3, 0.7, Math.sin(a) * 3.3);
        }
        add(new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.16, 0.7), M.wood)).position.set(0, 0.62, 2.6);
        spotRadius = 3.4;
      }

      /* 시설 앞 광장 */
      const plazaR = spotRadius + 0.9;
      const plaza = new THREE.Mesh(new THREE.CircleGeometry(plazaR, 40), new THREE.MeshStandardMaterial({
        color: 0x4f4a44, roughness: 0.88, metalness: 0.15, envMapIntensity: 0.5,
      }));
      plaza.rotation.x = -Math.PI / 2;
      plaza.position.y = 0.035;
      plaza.receiveShadow = true;
      base.add(plaza);
      const plazaEdge = new THREE.Mesh(new THREE.RingGeometry(plazaR - 0.22, plazaR, 44), M.goldDim);
      plazaEdge.rotation.x = -Math.PI / 2;
      plazaEdge.position.y = 0.05;
      base.add(plazaEdge);

      const worldPos = new THREE.Vector3(planet.pos.x + f.x, planet.pos.y, planet.pos.z + f.z);
      facilityWorld.set(`${pid}:${f.id}`, {
        pos: worldPos,
        spots: spotsAround(f.x, f.z, spotRadius, 4, 0.8).map(([x, z]) => new THREE.Vector3(planet.pos.x + x, planet.pos.y, planet.pos.z + z)),
        obj: base,
      });
    }
    scatterProps(pid, planet, group);
    buildPaths(pid, planet, group);
  }
}
buildFacilities();

/* 시설을 잇는 길 + 이끼 */
function buildPaths(pid, def, g) {
  const list = FACILITIES[pid];
  const hub = list.find((f) => f.kind === "altar") || list[0];
  const pathMat = new THREE.MeshStandardMaterial({ color: 0x6a6154, roughness: 0.92, metalness: 0.1, envMapIntensity: 0.4 });
  const edgeMat = M.goldDim;
  for (const f of list) {
    if (f === hub) continue;
    const dx = f.x - hub.x, dz = f.z - hub.z;
    const len = Math.hypot(dx, dz);
    if (len < 1) continue;
    const ang = Math.atan2(dx, dz);
    const road = new THREE.Mesh(new THREE.PlaneGeometry(1.7, len - 3), pathMat);
    road.rotation.x = -Math.PI / 2;
    road.rotation.z = -ang;
    road.position.set(hub.x + dx / 2, 0.04, hub.z + dz / 2);
    road.receiveShadow = true;
    g.add(road);
    for (const side of [-1, 1]) {
      const edge = new THREE.Mesh(new THREE.PlaneGeometry(0.14, len - 3), edgeMat);
      edge.rotation.x = -Math.PI / 2;
      edge.rotation.z = -ang;
      edge.position.set(hub.x + dx / 2 + Math.cos(ang) * side * 1.05, 0.055, hub.z + dz / 2 - Math.sin(ang) * side * 1.05);
      g.add(edge);
    }
  }
  /* 이끼 · 꽃 패치 */
  const mossMat = new THREE.MeshStandardMaterial({ color: 0x3f5a44, roughness: 0.95, metalness: 0.05, emissive: 0x12301f, emissiveIntensity: 0.5 });
  const bloomMat = new THREE.MeshStandardMaterial({ color: 0xe8c9f0, roughness: 0.6, metalness: 0.1, emissive: 0x6a3f7a, emissiveIntensity: 0.6 });
  for (let i = 0; i < 22; i++) {
    const a = Math.random() * Math.PI * 2;
    const rr = def.r * (0.18 + Math.random() * 0.68);
    const x = Math.cos(a) * rr, z = Math.sin(a) * rr;
    if (FACILITIES[pid].some((f) => Math.hypot(f.x - x, f.z - z) < 5.5)) continue;
    const patch = new THREE.Mesh(new THREE.CircleGeometry(0.8 + Math.random() * 1.6, 12), mossMat);
    patch.rotation.x = -Math.PI / 2;
    patch.position.set(x, 0.028, z);
    patch.receiveShadow = true;
    g.add(patch);
    if (Math.random() > 0.55) {
      for (let k = 0; k < 3; k++) {
        const fl = new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 5), bloomMat);
        fl.position.set(x + rand(-0.8, 0.8), 0.14, z + rand(-0.8, 0.8));
        g.add(fl);
      }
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
}
bakePlanets();


/* ─────────────────────────────────────────── 빛의 다리 */
const bridges = [];
function makeBridge(pa, pb, lift) {
  const a = PLANETS[pa], b = PLANETS[pb];
  const A = a.pos.clone(), B = b.pos.clone();
  const dir = new THREE.Vector3(B.x - A.x, 0, B.z - A.z).normalize();
  const start = new THREE.Vector3(A.x + dir.x * a.r * 0.96, a.pos.y + 0.35, A.z + dir.z * a.r * 0.96);
  const end = new THREE.Vector3(B.x - dir.x * b.r * 0.96, b.pos.y + 0.35, B.z - dir.z * b.r * 0.96);
  const m1 = start.clone().lerp(end, 0.34); m1.y += lift;
  const m2 = start.clone().lerp(end, 0.68); m2.y += lift * 0.92;
  const curve = new THREE.CatmullRomCurve3([start, m1, m2, end], false, "catmullrom", 0.35);
  const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 90, 0.34, 8, false),
    new THREE.MeshStandardMaterial({ color: 0xe2be6c, emissive: 0xa87c2a, emissiveIntensity: 1.1, roughness: 0.4, metalness: 0.7, transparent: true, opacity: 0.95 }));
  scene.add(tube);
  const glowTube = new THREE.Mesh(new THREE.TubeGeometry(curve, 90, 0.7, 8, false),
    new THREE.MeshBasicMaterial({ color: 0xffd897, transparent: true, opacity: 0.09, blending: THREE.AdditiveBlending, depthWrite: false }));
  scene.add(glowTube);

  // 다리 위 별빛 점 (한 번에 병합해 드로우콜 절감)
  const dotMat = glow(0xffe6a8, 2.4);
  const dotGeos = [];
  const n = 16;
  for (let i = 1; i < n; i++) {
    const p = curve.getPoint(i / n);
    const s = new THREE.SphereGeometry(0.13, 6, 6);
    s.translate(p.x, p.y + 0.45, p.z);
    dotGeos.push(s.toNonIndexed());
  }
  if (dotGeos.length) scene.add(new THREE.Mesh(mergeGeometries(dotGeos, false), dotMat));
  const samples = [];
  const N = 80;
  for (let i = 0; i <= N; i++) samples.push(curve.getPoint(i / N));
  const rec = { a: pa, b: pb, curve, samples, tube };
  bridges.push(rec);
  return rec;
}
makeBridge("sun", "knights", 5.5);
makeBridge("sun", "art", 5);
makeBridge("knights", "spirit", 6);
makeBridge("art", "spirit", 5.5);

/* ─────────────────────────────────────────── 지면 판정 */
const tmpV = new THREE.Vector3();
function planetOfPoint(x, z) {
  for (const [k, p] of Object.entries(PLANETS)) {
    const dx = x - p.pos.x, dz = z - p.pos.z;
    if (dx * dx + dz * dz <= (p.r - 0.7) * (p.r - 0.7)) return { planet: k, y: p.pos.y };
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
  return best && best.d < 2.0 ? best : null;
}
function groundAt(x, z) {
  const pl = planetOfPoint(x, z);
  if (pl) return { y: pl.y, planet: pl.planet };
  const nb = nearestOnBridge(x, z);
  if (nb) return { y: nb.p.y, bridge: nb.bridge, point: nb.p };
  return null;
}

/* ─────────────────────────────────────────── 캐릭터 (입체 3D 피규어) */
/* ═══════════════════════════════════════════ 3D 피규어 (절차 생성) ═══════════════════════════════════════════ */
const FMAT = (color, o = {}) => new THREE.MeshStandardMaterial({
  color, roughness: o.rough ?? 0.74, metalness: o.metal ?? 0.08,
  envMapIntensity: o.env ?? 0.9, emissive: o.emissive ?? 0x000000, emissiveIntensity: o.ei ?? 0,
  flatShading: !!o.flat, side: o.side ?? THREE.FrontSide,
  transparent: !!o.opacity, opacity: o.opacity ?? 1,
});
const GOLD_MAT = FMAT(0xe6c079, { rough: 0.24, metal: 1, env: 1.4, emissive: 0x6b4a0e, ei: 0.35 });

/* 등급별 · 인물별 아트 설정 */
const FIG_ART = {
  chairman: { robe: 0x332f45, trim: 0xe6c079, cloak: 0x2a2740, skin: 0xf0cfae, hair: 0x211d28, crown: "sun", cape: true, glow: 0xf6e0ab, accent: 0xffd27a },
  raphael: { robe: 0x2c7a5c, trim: 0xe6c079, cloak: 0x1e5943, skin: 0xf0cfae, hair: 0x2b2a33, glasses: true, staff: "quill", accent: 0x34d399 },
  sudaeng: { robe: 0x2f558c, trim: 0xd9c37a, cloak: 0x274070, skin: 0xf2d3b4, hair: 0x3a3550, knight: true, crest: 0x9fd7ff, accent: 0x8fb8e8 },
  mother: { robe: 0xe6e1d3, trim: 0xc8a85c, cloak: 0xd8d2c2, skin: 0xefd0b0, hair: 0xcfc6bb, knight: true, crest: 0xfff1c9, accent: 0xf0e2b8 },
  brother: { robe: 0x2a6660, trim: 0xb98a4e, cloak: 0x1f5350, skin: 0xe8c49e, hair: 0x2c2a26, knight: true, crest: 0x7fe3d6, accent: 0x4e9b94 },
  pally: { robe: 0x4d8168, trim: 0xe6c079, cloak: 0x376a54, skin: 0xf0cfae, hair: 0x332c3a, apron: true, brush: true, accent: 0xf0a3c0 },
  haq: { robe: 0x573f88, trim: 0xc9a6ff, cloak: 0x46326b, skin: 0xeccbae, hair: 0x2a2440, headset: true, accent: 0xa78bfa },
  cue: { robe: 0x333c6e, trim: 0x9fb0ff, cloak: 0x2b3460, skin: 0xefd0b0, hair: 0x241f33, staff: "cursor", accent: 0x8e97d8 },
  buoy: { robe: 0x3d7a9c, trim: 0xbfe8ff, cloak: 0x326483, skin: 0xf0d3b6, hair: 0x4a6f88, ring: true, accent: 0x6fb4d8 },
  keyring: { robe: 0x8a6b34, trim: 0xe6c079, cloak: 0x6e5626, skin: 0xf0cfae, hair: 0x3a2e14, hood: true, key: true, accent: 0xdfbe58 },
};

function buildFigure(art, id) {
  const root = new THREE.Group();
  const parts = {};

  const matRobe = FMAT(art.robe, { rough: 0.72, metal: 0.1 });
  const matTrim = FMAT(art.trim, { rough: 0.26, metal: 1, env: 1.35, emissive: art.trim, ei: 0.16 });
  const matSkin = FMAT(art.skin, { rough: 0.8, metal: 0.02, env: 0.6 });
  const matHair = FMAT(art.hair, { rough: 0.82, metal: 0.05 });
  const matCloak = FMAT(art.cloak, { rough: 0.85, metal: 0.06, side: THREE.DoubleSide });

  /* 다리 (로브 밑으로 보조) */
  const legGeo = new THREE.CapsuleGeometry(0.075, 0.46, 3, 8);
  const bootGeo = new THREE.BoxGeometry(0.17, 0.13, 0.29);
  const matBoot = FMAT(0x1a1622, { rough: 0.6, metal: 0.2 });
  for (const side of [-1, 1]) {
    const hip = new THREE.Group();
    hip.position.set(0.125 * side, 0.62, 0);
    const leg = new THREE.Mesh(legGeo, matRobe);
    leg.position.y = -0.24;
    leg.castShadow = true;
    hip.add(leg);
    const boot = new THREE.Mesh(bootGeo, matBoot);
    boot.position.set(0, -0.5, 0.05);
    boot.castShadow = true;
    hip.add(boot);
    root.add(hip);
    parts[side < 0 ? "legL" : "legR"] = hip;
  }

  /* 로브 스커트 (라테) */
  const pts = [];
  pts.push(new THREE.Vector2(0.001, 0.0));
  pts.push(new THREE.Vector2(0.34, 0.02));
  pts.push(new THREE.Vector2(0.32, 0.14));
  pts.push(new THREE.Vector2(0.26, 0.36));
  pts.push(new THREE.Vector2(0.225, 0.62));
  pts.push(new THREE.Vector2(0.2, 0.78));
  const skirt = new THREE.Mesh(new THREE.LatheGeometry(pts, 18), matRobe);
  skirt.castShadow = true; skirt.receiveShadow = true;
  root.add(skirt);

  /* 로브 밑단 금장 */
  const hem = new THREE.Mesh(new THREE.TorusGeometry(0.325, 0.022, 6, 28), matTrim);
  hem.rotation.x = Math.PI / 2; hem.position.y = 0.06;
  root.add(hem);
  const placket = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.62, 0.02), matTrim);
  placket.position.set(0, 0.42, 0.2);
  root.add(placket);

  /* 허리 띠 */
  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.205, 0.032, 8, 20), matTrim);
  belt.rotation.x = Math.PI / 2; belt.position.y = 0.79;
  root.add(belt);

  /* 몸통 */
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.185, 0.30, 4, 14), matRobe);
  torso.position.y = 0.99;
  torso.castShadow = true;
  root.add(torso);
  torso.userData.dyn = true;
  parts.torso = torso;

  /* 어깨 장식 */
  for (const side of [-1, 1]) {
    const sh = new THREE.Mesh(new THREE.SphereGeometry(0.105, 12, 10), matTrim);
    sh.position.set(0.2 * side, 1.19, 0);
    sh.scale.set(1, 0.8, 1);
    root.add(sh);
  }

  /* 팔 */
  const armGeo = new THREE.CapsuleGeometry(0.062, 0.4, 3, 8);
  for (const side of [-1, 1]) {
    const piv = new THREE.Group();
    piv.position.set(0.205 * side, 1.16, 0);
    const arm = new THREE.Mesh(armGeo, matRobe);
    arm.position.y = -0.22;
    arm.castShadow = true;
    piv.add(arm);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), matSkin);
    hand.position.y = -0.46;
    piv.add(hand);
    piv.rotation.z = side * 0.09;
    root.add(piv);
    parts[side < 0 ? "armL" : "armR"] = piv;
  }

  /* 망토 */
  if (art.cape || art.knight || art.apron === undefined) {
    const capePts = [new THREE.Vector2(0.001, 0.0), new THREE.Vector2(0.34, 0.02), new THREE.Vector2(0.3, 0.3), new THREE.Vector2(0.26, 0.62)];
    const cape = new THREE.Mesh(new THREE.LatheGeometry(capePts, 16, Math.PI * 0.15, Math.PI * 0.7), matCloak);
    cape.position.set(0, 0.62, -0.03);
    cape.castShadow = true;
    cape.userData.dyn = true;
    root.add(cape);
    parts.cape = cape;
  }

  /* 목 · 머리 */
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.1, 10), matSkin);
  neck.position.y = 1.27;
  root.add(neck);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.175, 22, 18), matSkin);
  head.position.y = 1.45;
  head.scale.set(0.94, 1.06, 0.96);
  head.castShadow = true;
  root.add(head);
  head.userData.dyn = true;
  parts.head = head;

  /* 머리카락 */
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.178, 20, 16, Math.PI * 0.15, Math.PI * 1.7, 0, Math.PI * 0.55), matHair);
  hair.position.set(0, 1.47, -0.012);
  hair.scale.set(1.0, 1.02, 1.02);
  root.add(hair);
  const fringe = new THREE.Mesh(new THREE.SphereGeometry(0.17, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.34), matHair);
  fringe.position.set(0, 1.55, -0.02);
  fringe.rotation.x = -0.28;
  root.add(fringe);

  /* 눈 (작은 구) */
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), FMAT(0x1d1a26, { rough: 0.3, metal: 0.1 }));
    eye.position.set(0.065 * side, 1.47, 0.158);
    root.add(eye);
    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.008, 6, 4), FMAT(0xffffff, { emissive: 0xffffff, ei: 0.8, rough: 0.2 }));
    glint.position.set(0.065 * side + 0.008, 1.478, 0.173);
    root.add(glint);
  }

  /* 계급별 장식 */
  if (art.crown === "sun") {
    const crown = new THREE.Group();
    crown.position.y = 1.58;
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.026, 8, 24), GOLD_MAT);
    band.rotation.x = Math.PI / 2; crown.add(band);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.16 + (i % 2) * 0.07, 6), GOLD_MAT);
      spike.position.set(Math.cos(a) * 0.16, 0.09, Math.sin(a) * 0.16);
      crown.add(spike);
    }
    const jewel = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 10), FMAT(0xffe6a8, { emissive: 0xffd27a, ei: 2.2, rough: 0.2, metal: 0.6 }));
    jewel.position.set(0, 0.06, 0.16);
    crown.add(jewel);
    root.add(crown);
    // 후광
    const halo = new THREE.Mesh(new THREE.RingGeometry(0.27, 0.31, 48), new THREE.MeshBasicMaterial({ color: 0xffe0a0, transparent: true, opacity: 0.32, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
    halo.position.set(0, 1.62, -0.22);
    root.add(halo);
    parts.halo = halo;
  }
  if (art.glasses) {
    for (const side of [-1, 1]) {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.012, 6, 16), GOLD_MAT);
      rim.position.set(0.068 * side, 1.47, 0.16);
      root.add(rim);
    }
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.012, 0.012), GOLD_MAT);
    bridge.position.set(0, 1.47, 0.165);
    root.add(bridge);
  }
  if (art.headset) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.185, 0.018, 6, 24, Math.PI), GOLD_MAT);
    band.position.y = 1.47; band.rotation.y = Math.PI / 2; band.rotation.z = Math.PI / 2;
    root.add(band);
    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.03, 12), FMAT(0xa78bfa, { emissive: 0xa78bfa, ei: 1.6, rough: 0.3, metal: 0.5 }));
      ear.position.set(0.175 * side, 1.47, 0);
      ear.rotation.z = Math.PI / 2;
      root.add(ear);
    }
  }
  if (art.knight) {
    /* 수호기사 견갑 + 흉갑 + 문장 */
    const plate = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.6), FMAT(art.trim, { rough: 0.3, metal: 0.95, env: 1.3 }));
    plate.position.y = 1.13; plate.scale.set(1.02, 0.8, 0.9);
    plate.rotation.x = Math.PI;
    root.add(plate);
    const crest = new THREE.Mesh(new THREE.CircleGeometry(0.06, 6), FMAT(art.crest, { emissive: art.crest, ei: 1.4, rough: 0.3, metal: 0.7, side: THREE.DoubleSide }));
    crest.position.set(0, 1.05, 0.19);
    root.add(crest);
    const shoulderL = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), FMAT(art.trim, { rough: 0.28, metal: 0.98, env: 1.3 }));
    shoulderL.position.set(-0.21, 1.19, 0); shoulderL.rotation.z = 0.4;
    root.add(shoulderL);
    const shoulderR = shoulderL.clone(); shoulderR.position.x = 0.21; shoulderR.rotation.z = -0.4;
    root.add(shoulderR);
  }
  if (art.apron) {
    const apron = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.42, 0.03), FMAT(0x2f5c48, { rough: 0.7, metal: 0.1 }));
    apron.position.set(0, 0.66, 0.19);
    apron.rotation.x = -0.06;
    root.add(apron);
    const trimLine = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.03, 0.032), FMAT(0xf0a3c0, { emissive: 0xf0a3c0, ei: 0.6, rough: 0.4, metal: 0.4 }));
    trimLine.position.set(0, 0.86, 0.195);
    root.add(trimLine);
  }
  if (art.hood) {
    const hood = new THREE.Mesh(new THREE.SphereGeometry(0.215, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.72), matRobe);
    hood.position.y = 1.47;
    hood.scale.set(1, 1.1, 1.05);
    root.add(hood);
    const face = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 12), FMAT(0x0d0b12, { rough: 1, metal: 0 }));
    face.position.set(0, 1.44, 0.075);
    root.add(face);
  }
  if (art.ring) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.02, 6, 28), FMAT(art.accent, { emissive: art.accent, ei: 1.8, rough: 0.3, metal: 0.7 }));
    ring.position.y = 0.95; ring.rotation.x = Math.PI / 2 + 0.15;
    root.add(ring);
    parts.orbit = ring;
  }

  /* 아티팩트 — 지팡이/붓/열쇠 */
  if (art.staff === "quill") {
    const staff = new THREE.Group();
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 1.15, 8), GOLD_MAT);
    rod.position.y = 0.05; staff.add(rod);
    const feather = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.34, 8), FMAT(0x9ff5cf, { emissive: 0x34d399, ei: 1.2, rough: 0.4, metal: 0.3 }));
    feather.position.y = 0.72; staff.add(feather);
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.05, 0), FMAT(0xc9ffe9, { emissive: 0x9ff5cf, ei: 2.2, rough: 0.2 }));
    gem.position.y = 0.54; staff.add(gem);
    staff.position.set(0.3, 0.62, 0.06);
    staff.rotation.z = 0.08;
    root.add(staff);
  }
  if (art.staff === "cursor") {
    const staff = new THREE.Group();
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.02, 1.1, 8), GOLD_MAT);
    rod.position.y = 0.05; staff.add(rod);
    const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.2, 4), FMAT(0xbfd0ff, { emissive: 0x8e97d8, ei: 1.8, rough: 0.25, metal: 0.4 }));
    arrow.position.y = 0.7; arrow.rotation.y = Math.PI / 4;
    staff.add(arrow);
    staff.position.set(0.3, 0.62, 0.05);
    staff.rotation.z = 0.06;
    root.add(staff);
  }
  if (art.brush) {
    const board = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.02, 14), FMAT(0xe8d9b0, { rough: 0.6 }));
    board.position.set(-0.3, 0.98, 0.1);
    board.rotation.set(0.5, 0, 0.3);
    root.add(board);
    const cols = [0xf0a3c0, 0x9ff5cf, 0xffd98a];
    cols.forEach((c, i) => {
      const blob = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 6), FMAT(c, { emissive: c, ei: 0.9, rough: 0.5 }));
      blob.position.set(-0.33 + i * 0.06, 1.0 + (i % 2) * 0.02, 0.12);
      root.add(blob);
    });
    const brush = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.02, 0.34, 6), GOLD_MAT);
    brush.position.set(0.28, 0.95, 0.08); brush.rotation.z = -0.25;
    root.add(brush);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), FMAT(0xf0a3c0, { emissive: 0xff9ec4, ei: 1.5, rough: 0.3 }));
    tip.position.set(0.33, 1.12, 0.1);
    root.add(tip);
  }
  if (art.key) {
    const key = new THREE.Group();
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.42, 8), GOLD_MAT);
    key.add(shaft);
    const bow = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.02, 6, 18), GOLD_MAT);
    bow.position.y = 0.24; key.add(bow);
    for (const dx of [-0.05, 0.05]) {
      const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.03), GOLD_MAT);
      tooth.position.set(dx, -0.19, 0); key.add(tooth);
    }
    key.position.set(0, 0.95, 0.22);
    key.rotation.z = 0.5;
    root.add(key);
  }

  /* 정적 파트를 재질별로 병합 (드로우콜 절감) */
  (function bakeFigure() {
    const buckets = new Map();
    const picked = [];
    for (const ch of [...root.children]) {
      if (!ch.isMesh || ch.userData.dyn) continue;
      const key = ch.material.uuid;
      if (!buckets.has(key)) buckets.set(key, { mat: ch.material, geos: [], cast: false });
      const b = buckets.get(key);
      const g = ch.geometry.clone();
      g.applyMatrix4(ch.matrix);
      b.geos.push(g.index ? g.toNonIndexed() : g);
      b.cast = b.cast || ch.castShadow;
      picked.push(ch);
    }
    const made = [];
    for (const { mat, geos } of buckets.values()) {
      const merged = geos.length === 1 ? geos[0] : mergeGeometries(geos, false);
      if (!merged) return;
      const m = new THREE.Mesh(merged, mat);
      m.castShadow = false;
      made.push(m);
    }
    for (const ch of picked) root.remove(ch);
    for (const m of made) root.add(m);
  })();

  root.userData.agentId = id;
  root.userData.parts = parts;
  root.traverse((o) => { if (o.isMesh) { o.castShadow = false; } });
  return root;
}


function shadowTexture() {
  const c = document.createElement("canvas"); c.width = c.height = 64;
  const x = c.getContext("2d");
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "rgba(0,0,0,.6)"); g.addColorStop(0.55, "rgba(0,0,0,.28)"); g.addColorStop(1, "rgba(0,0,0,0)");
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}
const SHADOW_TEX = shadowTexture();

const chars = new Map();   // id → {def, root, shadow, pos, ...}
const FIG_LOCAL_H = 1.62;

function spawnChar(def, isPlayer = false) {
  const h = isPlayer ? 3.15 : 2.72;
  const art = FIG_ART[def.fig] || FIG_ART.pally;
  const root = buildFigure(art, def.id);
  root.scale.setScalar(h / FIG_LOCAL_H);

  const fac = FACILITIES[def.planet][0];
  const fw = facilityWorld.get(`${def.planet}:${fac.id}`);
  const start = fw ? fw.spots[Math.floor(Math.random() * fw.spots.length)].clone() : new THREE.Vector3(0, 0, 0);
  root.position.copy(start);
  scene.add(root);

  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(h * 0.85, h * 0.42),
    new THREE.MeshBasicMaterial({ map: SHADOW_TEX, transparent: true, depthWrite: false, opacity: 0.9 }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(start.x, start.y + 0.03, start.z);
  scene.add(shadow);

  const rec = {
    def, root, sprite: root, shadow, isPlayer, h,
    pos: start.clone(), path: [], wait: Date.now() + rand(500, 6000),
    speed: isPlayer ? 9 : rand(2.2, 3.1), bobT: rand(0, 6), moving: false,
    walkPhase: rand(0, 6), facing: Math.PI,
  };
  chars.set(def.id, rec);
  return rec;
}

// 플레이어(회장) + 17명 NPC
spawnChar(ME, true);
for (const a of AGENTS) spawnChar(a, false);

/* 플레이어 발밑 금빛 링 */
const meRing = new THREE.Mesh(new THREE.RingGeometry(1.05, 1.42, 48),
  new THREE.MeshBasicMaterial({ color: 0xf6e0ab, transparent: true, opacity: 0.5, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
meRing.rotation.x = -Math.PI / 2;
scene.add(meRing);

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
  cam.dist = clamp(cam.dist + e.deltaY * 0.045, 16, 110);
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
    cam.dist = clamp(cam.dist * (pinch / d), 16, 110);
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
  joyEl.setPointerCapture?.(e.pointerId);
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
  sun: ["창조자 행성", "성좌 회의 제단 · 별빛 분수대"],
  knights: ["4계 기사단 행성", "별빛 테라스 카페 · 달빛 누각"],
  art: ["조형술사 행성", "크리스탈 아틀리에 · 수정 정원"],
  spirit: ["정령단 행성", "천문대 데크 · 모닥불"],
};
let curPlanet = null;
let zoneTimer = null;
function showZone(key_) {
  const el = $("#zoneBanner");
  if (!el || !ZONE_TEXT[key_]) return;
  const [name, sub] = ZONE_TEXT[key_];
  el.innerHTML = `${esc(name)}<span>${esc(sub)}</span>`;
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
  const step = me.speed * dt * Math.min(1, mag);

  const tryMove = (nx, nz) => {
    const g = groundAt(nx, nz);
    if (g) { me.pos.set(nx, g.y, nz); return true; }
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
function randomSpot(planet) {
  const list = FACILITIES[planet];
  const f = pick(list);
  const fw = facilityOf(planet, f.id);
  return fw ? pick(fw.spots).clone() : null;
}
function updateNPC(rec, dt, now) {
  if (now < (rec.hold || 0)) { rec.moving = false; return; }
  if (rec.path.length) {
    const t = rec.path[0];
    const dx = t.x - rec.pos.x, dz = t.z - rec.pos.z;
    const d = Math.hypot(dx, dz);
    const step = rec.speed * dt;
    if (d <= step || d < 0.08) { rec.pos.copy(t); rec.path.shift(); if (!rec.path.length) rec.wait = now + rand(2200, 6500); }
    else { rec.pos.x += (dx / d) * step; rec.pos.z += (dz / d) * step; rec.facing = Math.atan2(dx, dz); }
    rec.moving = true;
  } else if (now >= rec.wait) {
    const sp = randomSpot(rec.def.planet);
    if (sp) rec.path = [sp];
    rec.wait = now + rand(2600, 7000);
    rec.moving = false;
  } else rec.moving = false;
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
function buildOverlays() {
  bubWrap.innerHTML = ""; labelWrap.innerHTML = "";
  for (const a of AGENTS) {
    const b = document.createElement("div");
    b.className = "bub";
    b.innerHTML = `<span class="who">${esc(a.name)}</span><span class="tx"></span>`;
    bubWrap.appendChild(b);
    bubEls.set(a.id, b);
    const t = document.createElement("div");
    t.className = "nametag";
    t.textContent = a.name;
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
  // 이름표는 선택/근접 캐릭터만
  for (const [id, el] of tagEls) {
    el.classList.toggle("on", id === S.selected || id === S.near);
  }
}

function updateOverlays() {
  for (const [id, rec] of chars) {
    if (id === ME.id) continue;
    const b = bubEls.get(id);
    const showB = b && b.dataset.show === "1";
    const t = tagEls.get(id);
    const showT = t && (t.classList.contains("want") || id === S.selected || id === S.near);
    if (!showB && !showT) { if (b) b.classList.remove("on"); if (t) t.classList.remove("on"); continue; }
    const p = project(new THREE.Vector3(rec.pos.x, rec.root.position.y + rec.h * 1.02, rec.pos.z));
    if (!p) { if (b) b.classList.remove("on"); if (t) t.classList.remove("on"); continue; }
    if (b && showB) {
      const bw = b.offsetWidth || 150, bh = b.offsetHeight || 40;
      const bx = clamp(p.x, 12 + bw / 2, innerWidth - 12 - bw / 2);
      const by = clamp(p.y, bh + 12, innerHeight - 12);
      b.style.transform = `translate(${bx}px,${by}px) translate(-50%,-100%)`;
      b.classList.add("on");
    }
    else if (b) b.classList.remove("on");
    if (t && showT) {
      const tw = t.offsetWidth || 60, th = t.offsetHeight || 16;
      const tx2 = clamp(p.x, 12 + tw / 2, innerWidth - 12 - tw / 2);
      const ty2 = clamp(p.y + 16, th, innerHeight - th);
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
  $("#tcAva").innerHTML = `<img src="v3/img/${a.fig}.webp" alt="" />`;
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

function renderDrawer() {
  const list = $("#drList");
  const f = FILTERS.find((x) => x.id === S.filter) || FILTERS[0];
  const rows = AGENTS.filter((a) => f.match(a));
  list.innerHTML = rows.map((a) => {
    const st = statusOf(a.id);
    const rk = RANKS[a.rank];
    return `<button class="dr-item" data-id="${a.id}" style="--rc:${rk.color}">
      <span class="ava" style="--rc:${rk.color}"><img src="v3/img/${a.fig}.webp" alt="" /></span>
      <span>
        <p class="dr-nm">${esc(a.name)}</p>
        <p class="dr-st"><i class="dot ${ST_CLASS[st]}"></i>${ST_LABEL[st]} · ${esc(rk.label)}</p>
      </span>
    </button>`;
  }).join("");
  $$("#drList .dr-item").forEach((b) => b.addEventListener("click", () => {
    const id = b.dataset.id;
    focusOnAgent(id);
    selectAgent(id, true);
    closeDrawer();
  }));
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
  $("#shAva").innerHTML = `<img src="v3/img/${a.fig}.webp" alt="" />`;
  $("#shAva").style.setProperty("--rc", rk.color);
  $("#shName").textContent = a.name;
  $("#shRank").innerHTML = `<b>${esc(rk.label)}</b> · ${esc(a.role)} · ${a.owner === "외부" ? "외부 AI" : esc(a.owner) + " 님"}`;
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
    ? `${a.name}는 지금 ‘연동 대기’ 상태입니다. 아래 엔드포인트로 메시지를 보내면 자동으로 ‘근무 중’이 되고 말풍선이 뜹니다.`
    : `${a.name}도 같은 방식으로 연결됩니다. 다른 프로그램이 대신 말을 남길 수 있습니다.`;
  $("#cUrl").textContent = `POST ${url}`;
  $("#cHead").textContent = `apikey: ${CFG.supabase.key}\nAuthorization: Bearer ${CFG.supabase.key}\nContent-Type: application/json\nPrefer: return=representation`;
  $("#cBody").textContent = body;
  $("#copyCurl").onclick = async () => {
    try { await navigator.clipboard.writeText(`curl -X POST '${url}' -H 'apikey: ${CFG.supabase.key}' -H 'Content-Type: application/json' -d '${body}'`); toast("curl 명령을 복사했어요"); }
    catch { toast("복사가 막혀 있어요", true); }
  };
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

/* ─────────────────────────────────────────── 루프 */
let frameNo = 0;
const timer = new THREE.Timer();
timer.connect(document);
function placeSprite(rec, t) {
  const bob = rec.moving ? Math.abs(Math.sin(rec.walkPhase)) * 0.055 : Math.sin(t * 1.5 + rec.bobT) * 0.022;
  rec.root.position.set(rec.pos.x, rec.pos.y + bob, rec.pos.z);
  rec.shadow.position.set(rec.pos.x, rec.pos.y + 0.035, rec.pos.z);
  // 부드럽게 방향 전환
  let d = rec.facing - rec.root.rotation.y;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  rec.root.rotation.y += d * 0.2;

  const P = rec.root.userData.parts;
  if (!P) return;
  const moving = rec.moving;
  const sw = moving ? Math.sin(rec.walkPhase) * 0.62 : 0;
  if (P.legL) {
    P.legL.rotation.x = sw;
    P.legR.rotation.x = -sw;
    P.armL.rotation.x = -sw * 0.55;
    P.armR.rotation.x = sw * 0.55;
    P.armL.rotation.z = 0.09 + (moving ? 0.04 : 0);
    P.armR.rotation.z = -0.09 - (moving ? 0.04 : 0);
  }
  // 숨쉬기
  const breathe = 1 + Math.sin(t * 1.9 + rec.bobT) * 0.014;
  P.torso.scale.set(1, breathe, 1);
  P.head.position.y = 1.45 + Math.sin(t * 1.9 + rec.bobT) * 0.008;
  if (P.head) P.head.rotation.y = moving ? Math.sin(rec.walkPhase * 0.5) * 0.1 : Math.sin(t * 0.7 + rec.bobT) * 0.25;
  if (P.cape) P.cape.rotation.x = moving ? -0.06 + Math.sin(rec.walkPhase * 2) * 0.04 : 0;
  if (P.halo) P.halo.rotation.z += 0.004;
  if (P.orbit) P.orbit.rotation.z += 0.01;
}

function animate() {
  timer.update();
  renderer.info.reset();
  const dt = Math.min(0.05, timer.getDelta());
  const t = timer.getElapsed();

  updatePlayer(dt);
  const now = Date.now();
  if (!S.frozen) for (const rec of chars.values()) if (!rec.isPlayer) updateNPC(rec, dt, now);

  // 걷기 위상 · 점프
  const me = chars.get(ME.id);
  const jumpAge = (performance.now() - hopT) / 1000;
  const jump = jumpAge >= 0 && jumpAge < 0.75 ? Math.sin((jumpAge / 0.75) * Math.PI) * 1.6 : 0;
  for (const rec of chars.values()) {
    if (rec.moving) rec.walkPhase += dt * (rec.isPlayer ? 9.5 : 7.2);
    placeSprite(rec, t);
    if (rec.isPlayer) rec.root.position.y += jump;
  }

  // 시설 애니메이션
  for (const fw of facilityWorld.values()) {
    fw.obj.traverse((o) => {
      if (o.userData.spin) o.rotation.y += o.userData.spin * dt;
    });
    if (fw.obj.userData.flame) {
      const k = 0.9 + Math.sin(t * 9) * 0.12 + Math.sin(t * 21) * 0.06;
      fw.obj.userData.flame.scale.set(1, k, 1);
      fw.obj.userData.flame2.scale.set(1, 1.1 - k * 0.3, 1);
      if (fw.obj.userData.fireLight) fw.obj.userData.fireLight.intensity = 12 + Math.sin(t * 11) * 3 + Math.random() * 2;
    }
  }

  // 행성 자전(은은하게)
  for (const [k, g] of planetObjs) if (k === "sun") g.rotation.y = Math.sin(t * 0.02) * 0.02;

  // 플레이어 링
  const meRec = chars.get(ME.id);
  meRing.position.set(meRec.pos.x, meRec.pos.y + 0.07, meRec.pos.z);
  meRing.rotation.z += dt * 0.5;

  // 우주 (성운 셰이더·별 반짝임·천체·유성)
  updateSpace(dt, t);

  // 떠다니는 등불
  for (const l of floaters) {
    const f = l.userData.float;
    l.position.y = f.base + Math.sin(t * 0.9 + f.ph) * 0.55;
  }

  // 카메라
  camTarget.set(me.pos.x, me.pos.y + 2.2, me.pos.z);
  const cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
  const desired = new THREE.Vector3(
    camTarget.x + Math.sin(cam.yaw) * cp * cam.dist,
    camTarget.y + sp * cam.dist,
    camTarget.z + Math.cos(cam.yaw) * cp * cam.dist
  );
  camera.position.lerp(desired, 1 - Math.pow(0.001, dt));
  camera.lookAt(camTarget);

  updateNear();
  updateOverlays();

  camLight.position.set(camera.position.x, camera.position.y, camera.position.z);

  // 그림자는 3프레임마다 갱신 (비용 절감)
  frameNo = (frameNo + 1) % 3;
  if (frameNo === 0) renderer.shadowMap.needsUpdate = true;

  // 그림자 카메라가 플레이어를 따라갑니다 (좁은 범위 → 선명한 그림자)
  key.position.set(meRec.pos.x + 30, meRec.pos.y + 40, meRec.pos.z + 26);
  key.target.position.set(meRec.pos.x, meRec.pos.y, meRec.pos.z);
  key.target.updateMatrixWorld();
  warmFill.position.set(meRec.pos.x, meRec.pos.y + 24, meRec.pos.z);

  composer.render();
}

/* ─────────────────────────────────────────── 리사이즈 */
addEventListener("resize", () => {
  const d = fitFov();
  renderer.setSize(innerWidth, innerHeight);
  composer.setSize(innerWidth, innerHeight);
  if (!cam.userZoomed) { cam.pitch = d.pitch; cam.dist = d.dist; }
});

/* ─────────────────────────────────────────── HUD 이벤트 */
$("#chatMode").addEventListener("click", () => {
  S.chatOn = !S.chatOn;
  clearInterval(chatTimer); chatTimer = null;
  if (S.chatOn) { chatTimer = setInterval(startTalk, CFG.talkEveryMs); setTimeout(startTalk, 1200); }
  else { S.talk = null; }
  renderBubbleState(); renderHUD();
});
let chatTimer = null;

$("#btnDrawer").addEventListener("click", openDrawer);
$("#drClose").addEventListener("click", closeDrawer);
$$("#drFilters .fbtn").forEach((b) => b.addEventListener("click", () => { S.filter = b.dataset.f; renderDrawer(); }));
$("#btnConnect").addEventListener("click", () => { const id = S.selected || "raphael"; openSheet(id, "connect"); });

$("#actTalk").addEventListener("click", tryInteract);
$("#actJump").addEventListener("click", hop);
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
  chars, S, camera, cam, renderer, scene, THREE, dbg: __dbg,
  freeze: (v) => { S.frozen = !!v; },
  stats: () => ({
    chars: chars.size,
    planets: planetObjs.size,
    bridges: bridges.length,
    facilities: facilityWorld.size,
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
