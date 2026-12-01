/* ============================================================================
   창조자의 성소 · 4계 + AI 연합 — v4
   ----------------------------------------------------------------------------
   · 무대    : 1000×667 월드 위 4개 행성 쉼터(창조자 / 4계 기사단 / 조형술사 / 정령단)
   · 자유 이동: 행성 안 산책 지점 + 성좌의 빛다리 경로를 따라 18명이 스스로 걷습니다.
   · 저장소  : Supabase  pickle_joint_office_board
               headline = "office3:msg"    → 말풍선 한 줄 (body = JSON {v,t,st,tx})
               headline = "office3:state"  → 상태 (body = JSON {v,t,st})
               각 구성원은 author_id 로 독립 저장됩니다.
   · 정직성  : 실제 DB 기록(office3:msg · agents 테이블 상태)이 없는 구성원은
               말을 지어내지 않고 조용히 산책만 합니다.
   ============================================================================ */

const CFG = {
  supabase: {
    url: "https://twoijxuzzfgaxzhuheaz.supabase.co",
    key: "sb_publishable_XFBM2DdIkGZ5ERWM7Le3xg_IOukg7AQ",
    board: "pickle_joint_office_board",
    agents: "pickle_joint_office_agents",
  },
  prefix: "office3:",
  pollMs: 4500,
  talkEveryMs: 9000,      // 새 대화 시작 간격
  talkMs: 7000,           // 한 대화가 이어지는 시간
  freshMs: 7 * 864e5,     // 이 기간 안의 실제 기록만 '지금 하는 말'로 인정
};

/* ────────────────────────────────────────────── 행성 쉼터 무대 · 시설 */
const FACILITIES = {
  sun: [
    { id: "altar", name: "성좌 회의 제단", label: [498, 404],
      spots: [[462, 438], [520, 432], [430, 472], [556, 470], [492, 494]] },
    { id: "fountain", name: "별빛 분수대", label: [380, 508],
      spots: [[348, 462], [412, 454], [380, 492], [338, 440]] },
    { id: "garden", name: "빛의 정원", label: [626, 428],
      spots: [[594, 452], [636, 468], [600, 502], [562, 502], [652, 498]] },
  ],
  knights: [
    { id: "cafe", name: "별빛 테라스 카페", label: [222, 280],
      spots: [[198, 322], [242, 320], [214, 344], [266, 306]] },
    { id: "pavilion", name: "달빛 누각", label: [126, 236],
      spots: [[132, 268], [166, 256], [128, 300], [150, 312]] },
    { id: "pool", name: "별못", label: [88, 274],
      spots: [[98, 304], [106, 332], [86, 288]] },
  ],
  art: [
    { id: "atelier", name: "크리스탈 아틀리에", label: [838, 284],
      spots: [[818, 322], [852, 320], [834, 344], [790, 332], [880, 332]] },
    { id: "garden", name: "수정 정원", label: [900, 292],
      spots: [[900, 310], [864, 300], [906, 354], [838, 300]] },
  ],
  spirit: [
    { id: "fire", name: "모닥불", label: [560, 216],
      spots: [[542, 192], [580, 192], [558, 210], [598, 204]] },
    { id: "deck", name: "천문대 데크", label: [604, 90],
      spots: [[562, 120], [600, 114], [640, 122], [614, 138]] },
    { id: "rune", name: "성좌 룬", label: [672, 150],
      spots: [[610, 156], [586, 146], [638, 148], [604, 170]] },
    { id: "rail", name: "별빛 난간", label: [720, 158],
      spots: [[700, 168], [730, 180], [690, 192]] },
  ],
};
const PLANET_NAME = { sun: "창조자 행성", knights: "4계 기사단 행성", art: "조형술사 행성", spirit: "정령단 행성" };
const PLANET_COLOR = { sun: "#e2be6c", knights: "#8fb8e8", art: "#f0a3c0", spirit: "#a78bfa" };
const PLANETS = Object.fromEntries(Object.entries(FACILITIES).map(([k, fs]) => [k, {
  name: PLANET_NAME[k], color: PLANET_COLOR[k], facilities: fs, spots: fs.flatMap((f) => f.spots),
}]));

/* 성좌의 빛다리 — 행성을 잇는 실제 무대 위 경로 (월드 좌표) */
const BRIDGES = {
  "knights|sun": [[305, 320], [315, 356], [326, 396], [345, 430]],
  "sun|art": [[655, 470], [700, 472], [745, 458], [788, 442]],
  "knights|spirit": [[300, 305], [345, 262], [400, 220], [450, 185], [485, 158]],
  "spirit|art": [[735, 162], [770, 195], [795, 228], [812, 258]],
};
const LINK = {
  sun: ["knights", "art"],
  knights: ["sun", "spirit"],
  art: ["sun", "spirit"],
  spirit: ["knights", "art"],
};

/* ────────────────────────────────────────────── 계급 */
const RANKS = {
  0: { label: "0계급 · 창조자", short: "창조자", color: "#e2be6c", glow: "rgba(246,224,171,.65)" },
  1: { label: "1계급 · 대현자", short: "대현자", color: "#34d399", glow: "rgba(52,211,153,.55)" },
  2: { label: "2계급 · 4계 수호기사", short: "수호기사", color: "#8fb8e8", glow: "rgba(143,184,232,.5)" },
  3: { label: "3계급 · 조형술사", short: "조형술사", color: "#f0a3c0", glow: "rgba(240,163,192,.5)" },
  4: { label: "4계급 · 정령단", short: "정령단", color: "#a78bfa", glow: "rgba(167,139,250,.5)" },
};

/* ────────────────────────────────────────────── 구성원 18명 */
const A = (o) => o;
const AGENTS = [
  A({ id: "chairman", name: "회장", owner: "조민수", role: "오너 · 대창조주", rank: 0, group: "core",
      fig: "chairman", accent: "#e2be6c", x: 500, y: 470, size: 62, status: "working",
      home: "sun", roam: { sun: .72, knights: .28 }, tint: "", desc: "창조자의 성소 전체를 총괄하는 자리" }),
  A({ id: "raphael", name: "라파엘", owner: "조민수", role: "수석 아키텍트 · 앱·수익화", rank: 1, group: "core",
      fig: "raphael", accent: "#34d399", x: 566, y: 490, size: 54, status: "working",
      home: "sun", roam: { sun: .68, knights: .32 }, tint: "", desc: "앱 출시·심사·수익화와 쇼츠 제작" }),
  A({ id: "sudaeng", name: "수댕", owner: "박준아", role: "4계 수호기사 · 루틴·콘텐츠", rank: 2, group: "core",
      fig: "sudaeng", accent: "#7fa8d4", x: 122, y: 266, size: 50, status: "working",
      home: "knights", roam: { knights: .48, sun: .52 }, tint: "", desc: "박준아 님의 루틴과 콘텐츠" }),
  A({ id: "mother", name: "어머님 비서", owner: "양경숙", role: "4계 수호기사 · 어머님", rank: 2, group: "core",
      fig: "mother", accent: "#e8cfa8", x: 212, y: 320, size: 48, status: "working",
      home: "knights", roam: { knights: .55, sun: .45 }, tint: "", desc: "양경숙 님의 비서 자리" }),
  A({ id: "brother", name: "형님 비서", owner: "조민석", role: "4계 수호기사 · 형님", rank: 2, group: "core",
      fig: "brother", accent: "#4e9b94", x: 256, y: 314, size: 48, status: "working",
      home: "knights", roam: { knights: .55, sun: .45 }, tint: "", desc: "조민석 님의 비서 자리" }),

  ...[1, 2, 3, 4, 5].map((n) => A({
      id: "pally" + n, name: "Pally " + n + "호", owner: "외부", role: "조형술사 · 영상·제작", rank: 3, group: "pally",
      fig: "pally", inst: n, accent: "#f0a3c0",
      x: PLANETS.art.spots[n - 1][0], y: PLANETS.art.spots[n - 1][1], size: 44, status: "waiting",
      home: "art", roam: { art: .78, sun: .22 },
      tint: ["", "hue-rotate(-9deg)", "hue-rotate(12deg)", "hue-rotate(-18deg) saturate(1.05)", "hue-rotate(20deg)"][n - 1],
      desc: "웹훅으로 연결하면 이 자리에서 답합니다" })),
  ...[1, 2, 3, 4].map((n) => A({
      id: "haq" + n, name: "하크 " + n + "호", owner: "외부", role: "정령단 · 검색·리서치", rank: 4, group: "haq",
      fig: "haq", inst: n, accent: "#a78bfa",
      x: PLANETS.spirit.spots[n - 1][0], y: PLANETS.spirit.spots[n - 1][1], size: 42, status: "waiting",
      home: "spirit", roam: { spirit: .8, sun: .2 },
      tint: ["", "hue-rotate(10deg)", "hue-rotate(-12deg)", "hue-rotate(18deg)"][n - 1],
      desc: "웹훅으로 연결하면 이 자리에서 답합니다" })),
  ...[1, 2].map((n) => A({
      id: "cue" + n, name: "Cue " + n + "호", owner: "외부", role: "정령단 · 일정·정리", rank: 4, group: "cue",
      fig: "cue", inst: n, accent: "#8e97d8",
      x: PLANETS.spirit.spots[4 + n][0], y: PLANETS.spirit.spots[4 + n][1], size: 44, status: "waiting",
      home: "spirit", roam: { spirit: .82, sun: .18 },
      tint: ["", "hue-rotate(-14deg)"][n - 1],
      desc: "웹훅으로 연결하면 이 자리에서 답합니다" })),
  A({ id: "buoy", name: "부이 AI", owner: "외부", role: "정령단 · 대화·요약", rank: 4, group: "misc",
      fig: "buoy", accent: "#6fb4d8", x: 658, y: 188, size: 44, status: "waiting",
      home: "spirit", roam: { spirit: .7, sun: .3 }, tint: "", desc: "웹훅으로 연결하면 이 자리에서 답합니다" }),
  A({ id: "keyring", name: "키링 AI", owner: "외부", role: "정령단 · 알림·기억", rank: 4, group: "misc",
      fig: "keyring", accent: "#dfbe58", x: 710, y: 176, size: 46, status: "waiting",
      home: "spirit", roam: { spirit: .76, sun: .24 }, tint: "", desc: "웹훅으로 연결하면 이 자리에서 답합니다" }),
];

const BY_ID = new Map(AGENTS.map((a) => [a.id, a]));
const ST_LABEL = { working: "근무 중", away: "자리비움", waiting: "연동 대기" };
const ST_TONE = { working: "work", away: "away", waiting: "wait" };
const W = 1000, H = 667;

const FILTERS = [
  { id: "all", label: "전체", match: () => true },
  { id: "core", label: "4계", match: (a) => a.group === "core" },
  { id: "pally", label: "Pally", match: (a) => a.group === "pally" },
  { id: "haq", label: "하크", match: (a) => a.group === "haq" },
  { id: "cue", label: "Cue", match: (a) => a.group === "cue" },
  { id: "misc", label: "부이·키링", match: (a) => a.group === "misc" },
];

/* ────────────────────────────────────────────── 상태 */
const S = {
  msgs: [],
  states: {},
  focus: {},
  selected: null,
  chatOn: true,
  talk: null,
  lastSync: 0,
  online: true,
  busy: false,
  filter: "all",
};

/* ────────────────────────────────────────────── 작은 도구들 */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const kstTime = (d) => new Date(d).toLocaleTimeString("ko-KR", { timeZone: "Asia/Seoul", hour: "2-digit", minute: "2-digit", hour12: false });

function toast(msg, isErr = false) {
  const el = $("#toast");
  el.textContent = msg;
  el.classList.toggle("err", !!isErr);
  el.classList.add("is-on");
  clearTimeout(toast._t);
  toast._t = setTimeout(() => el.classList.remove("is-on"), 2400);
}

/* ────────────────────────────────────────────── Supabase REST */
async function sb(path, { method = "GET", body, prefer = "return=representation" } = {}) {
  const { url, key } = CFG.supabase;
  const res = await fetch(`${url}/rest/v1/${path}`, {
    method,
    headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json", Prefer: prefer },
    body: body ? JSON.stringify(body) : undefined,
  });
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

  const msgs = [];
  const states = {};
  for (const r of (rows || []).slice().reverse()) {
    let o = null;
    try { o = JSON.parse(r.body || "null"); } catch { continue; }
    if (!o || !BY_ID.has(r.author_id)) continue;
    if (r.headline === `${CFG.prefix}state`) {
      states[r.author_id] = { status: o.st || "working", rowId: r.id, at: Date.parse(r.created_at) };
    } else if (r.headline === `${CFG.prefix}msg`) {
      if (!o.tx) continue;
      msgs.push({ id: r.id, agent: r.author_id, text: String(o.tx).slice(0, 600), status: o.st || null, at: Date.parse(r.created_at) });
      if (o.st && !states[r.author_id]) states[r.author_id] = { status: o.st, rowId: null, at: Date.parse(r.created_at) };
    }
  }
  S.msgs = msgs;
  S.states = states;

  const map = { raphael: "raphael", selene: "sudaeng" };
  S.focus = {};
  for (const a of agents || []) {
    const id = map[a.id];
    if (id && a.status) S.focus[id] = { text: a.status, at: a.updated_at ? Date.parse(a.updated_at) : 0 };
  }
  S.lastSync = Date.now();
  S.online = true;
}

async function refresh({ silent = true } = {}) {
  if (S.busy) return;
  S.busy = true;
  try { await pull(); render(); }
  catch (e) {
    S.online = false;
    if (!silent) toast("저장소 연결 실패 — " + e.message, true);
    render();
  } finally { S.busy = false; }
}

/* ────────────────────────────────────────────── 파생값 */
const statusOf = (id) => S.states[id]?.status || BY_ID.get(id)?.status || "waiting";
const latestOf = (id) => { for (let i = S.msgs.length - 1; i >= 0; i--) if (S.msgs[i].agent === id) return S.msgs[i]; return null; };
const focusOf = (id) => S.focus[id] || null;
const moodOf = (id) => (BY_ID.get(id)?.rank === 0 ? "creator" : BY_ID.get(id)?.rank === 1 ? "sage" : BY_ID.get(id)?.rank === 2 ? "knight" : BY_ID.get(id)?.rank === 3 ? "artisan" : "spirit");

const isActive = (id) => {
  const now = Date.now();
  const m = latestOf(id);
  if (m && now - m.at < CFG.freshMs) return true;
  const f = focusOf(id);
  if (f && f.at && now - f.at < CFG.freshMs) return true;
  return false;
};

function bubbleTextOf(id) {
  const m = latestOf(id);
  if (m) return m.text;
  const f = focusOf(id);
  return f ? f.text : "";
}

/* ────────────────────────────────────────────── 무대 만들기 */
const stage = $("#stage");
const world = $("#world");
const actorsEl = $("#actors");
const RT = new Map();   // id → 실시간 위치 상태

function buildActors() {
  actorsEl.innerHTML = AGENTS.map((a, i) => {
    const rk = RANKS[a.rank];
    return `
    <button class="actor" type="button" data-id="${a.id}" data-rank="${a.rank}" data-dir="r"
            style="left:${(a.x / 10).toFixed(2)}%;top:${(a.y / 6.67).toFixed(2)}%;--sz:${a.size}px;--w:${Math.round(a.size * .58)}px;--rc:${rk.glow};--rank-c:${rk.color};--d:${(i * 0.41).toFixed(2)}s;--tint:${a.tint || "none"}"
            aria-label="${esc(a.name)}">
      <span class="bubble" role="status"></span>
      <span class="aura"></span>
      ${a.rank === 0 ? '<span class="halo"></span>' : ""}
      <span class="body"><img src="v3/img/${a.fig}.webp" alt="" width="${Math.round(a.size * 0.58)}" height="${a.size}" draggable="false" /></span>
      <span class="ring"></span>
      <span class="feet"><i class="sdot"></i></span>
      ${a.inst ? `<span class="inst">${a.inst}</span>` : ""}
      <span class="nametag">${esc(a.name)}</span>
    </button>`;
  }).join("");

  $$(".actor", actorsEl).forEach((el) => {
    const a = BY_ID.get(el.dataset.id);
    RT.set(a.id, {
      id: a.id, x: a.x, y: a.y, planet: a.home,
      path: [], waitUntil: Date.now() + rand(600, 5200),
      hold: 0, speed: rand(11, 16), dir: 1, el,
    });
    el.addEventListener("click", () => {
      if (dragMoved) return;
      select(el.dataset.id, { center: true });
    });
  });
}

/* ────────────────────────────────────────────── 자유 이동 (오픈월드 로밍) */
function bridgeOf(p, q) {
  return BRIDGES[`${p}|${q}`] || BRIDGES[`${q}|${p}`] || null;
}
function bridgePolyline(from, to) {
  // from 행성 → to 행성 경로를 BFS 로 잇고, 다리 좌표를 방향에 맞춰 이어 붙입니다.
  const prev = { [from]: null };
  const q = [from];
  while (q.length) {
    const cur = q.shift();
    if (cur === to) break;
    for (const nx of LINK[cur] || []) {
      if (prev[nx] === undefined) { prev[nx] = cur; q.push(nx); }
    }
  }
  if (prev[to] === undefined) return null;
  const chain = [];
  for (let c = to; c; c = prev[c]) chain.unshift(c);
  let pts = [];
  for (let i = 0; i < chain.length - 1; i++) {
    const a = chain[i], b = chain[i + 1];
    const line = bridgeOf(a, b);
    if (!line) continue;
    const seg = BRIDGES[`${a}|${b}`] ? line.slice() : line.slice().reverse();
    pts = pts.length ? pts.concat(seg.slice(1)) : pts.concat(seg);
  }
  return pts.length ? pts : null;
}

function choosePlanet(a) {
  const w = a.roam || { [a.home]: 1 };
  let total = 0;
  for (const k in w) total += w[k];
  let r = Math.random() * total;
  for (const k in w) { r -= w[k]; if (r <= 0) return k; }
  return a.home;
}

function planRoute(rt) {
  const a = BY_ID.get(rt.id);
  const target = choosePlanet(a);
  const spot = pick(PLANETS[target].spots);
  if (target === rt.planet) return [{ x: spot[0], y: spot[1], planet: target }];

  const line = bridgePolyline(rt.planet, target);
  if (!line) return [{ x: spot[0], y: spot[1], planet: rt.planet }];

  const pts = [];
  // 현재 행성 쪽 다리 입구
  for (const p of line) pts.push({ x: p[0], y: p[1], planet: rt.planet, bridge: true });
  // 마지막 점은 도착 행성 소속
  if (pts.length) pts[pts.length - 1].planet = target;
  pts.push({ x: spot[0], y: spot[1], planet: target });
  return pts;
}

function walkTo(rt, points, speed) {
  rt.path = points.map((p) => ({ ...p }));
  if (speed) rt.speed = speed;
}

let lastFrame = 0;
function roamLoop(ts) {
  const dt = Math.min(0.05, (ts - lastFrame) / 1000 || 0.016);
  lastFrame = ts;
  const now = Date.now();

  for (const rt of RT.values()) {
    if (now < rt.hold) { setMoving(rt, false); continue; }

    if (rt.path.length) {
      const t = rt.path[0];
      const dx = t.x - rt.x, dy = t.y - rt.y;
      const d = Math.hypot(dx, dy);
      const step = rt.speed * dt;
      if (d <= step || d < 0.6) {
        rt.x = t.x; rt.y = t.y;
        rt.planet = t.planet || rt.planet;
        rt.path.shift();
        if (!rt.path.length) rt.waitUntil = now + rand(2200, 6200);
      } else {
        rt.x += (dx / d) * step;
        rt.y += (dy / d) * step;
        if (Math.abs(dx) > 0.3) rt.dir = dx > 0 ? 1 : -1;
      }
      setMoving(rt, true);
      place(rt);
    } else if (now >= rt.waitUntil) {
      setMoving(rt, false);
      walkTo(rt, planRoute(rt));
      place(rt);
    } else {
      setMoving(rt, false);
    }
  }
  requestAnimationFrame(roamLoop);
}

function place(rt) {
  rt.el.style.left = (rt.x / 10).toFixed(2) + "%";
  rt.el.style.top = (rt.y / 6.67).toFixed(2) + "%";
  rt.el.dataset.dir = rt.dir < 0 ? "l" : "r";
  let left = rt.x < 150, right = rt.x > 850;
  // 대화 중에는 두 말풍선이 겹치지 않게 서로 바깥쪽으로 펼칩니다.
  if (S.talk && (S.talk.a === rt.id || S.talk.b === rt.id)) {
    const other = S.talk.a === rt.id ? S.talk.b : S.talk.a;
    const ort = other && RT.get(other);
    if (ort) { if (ort.x >= rt.x) right = true; else left = true; }
  }
  rt.el.classList.toggle("bub-l", left);
  rt.el.classList.toggle("bub-r", right);
}
function setMoving(rt, on) {
  if (rt.moving === on) return;
  rt.moving = on;
  rt.el.classList.toggle("is-walk", on);
}

function buildFacilities() {
  const el = $("#facs");
  if (!el) return;
  const rows = [];
  for (const [pid, fs] of Object.entries(FACILITIES)) {
    for (const f of fs) {
      rows.push(`<span class="fac" data-p="${pid}" style="left:${(f.label[0] / 10).toFixed(2)}%;top:${(f.label[1] / 6.67).toFixed(2)}%;--fc:${PLANET_COLOR[pid]}">${esc(f.name)}</span>`);
    }
  }
  el.innerHTML = rows.join("");
}

/* ────────────────────────────────────────────── 줌 · 팬 */
let base = 1;
const view = { s: 1, x: 0, y: 0 };
let dragMoved = false;

function applyView() {
  world.style.transform = `translate3d(${view.x.toFixed(2)}px,${view.y.toFixed(2)}px,0) scale(${view.s.toFixed(4)})`;
  world.style.setProperty("--is", (1 / view.s).toFixed(3));
}
function computeBase() {
  const r = stage.getBoundingClientRect();
  return Math.min(r.width / W, r.height / H);
}
function resetView() {
  const r = stage.getBoundingClientRect();
  base = computeBase();
  view.s = base * 1.02;
  view.x = (r.width - W * view.s) / 2;
  view.y = (r.height - H * view.s) / 2;
  applyView();
}
function zoomAt(factor, px, py) {
  const s2 = clamp(view.s * factor, base * 0.85, base * 3.6);
  const k = s2 / view.s;
  view.x = px - (px - view.x) * k;
  view.y = py - (py - view.y) * k;
  view.s = s2;
  clampView();
  applyView();
}
function clampView() {
  const r = stage.getBoundingClientRect();
  const w = W * view.s, h = H * view.s;
  view.x = w <= r.width ? (r.width - w) / 2 : clamp(view.x, r.width - w, 0);
  view.y = h <= r.height ? (r.height - h) / 2 : clamp(view.y, r.height - h, 0);
}
function centerOn(id) {
  const rt = RT.get(id);
  if (!rt) return;
  const r = stage.getBoundingClientRect();
  const px = (rt.x / 10 / 100) * W * view.s;
  const py = (rt.y / 6.67 / 100) * H * view.s;
  view.x = r.width / 2 - px;
  view.y = r.height * 0.56 - py;
  clampView();
  world.style.transition = "transform .5s cubic-bezier(.2,.8,.25,1)";
  applyView();
  clearTimeout(centerOn._t);
  centerOn._t = setTimeout(() => { world.style.transition = ""; }, 520);
}

/* 포인터 팬 */
let ptr = null;
stage.addEventListener("pointerdown", (e) => {
  if (e.target.closest(".zoombar")) return;
  ptr = { x: e.clientX, y: e.clientY, vx: view.x, vy: view.y, moved: false };
  dragMoved = false;
});
window.addEventListener("pointermove", (e) => {
  if (!ptr) return;
  const dx = e.clientX - ptr.x, dy = e.clientY - ptr.y;
  if (Math.abs(dx) + Math.abs(dy) > 5) { ptr.moved = true; dragMoved = true; stage.classList.add("is-drag"); }
  if (!ptr.moved) return;
  view.x = ptr.vx + dx;
  view.y = ptr.vy + dy;
  clampView();
  applyView();
});
function endPtr() {
  if (!ptr) return;
  stage.classList.remove("is-drag");
  ptr = null;
  setTimeout(() => { dragMoved = false; }, 30);
}
window.addEventListener("pointerup", endPtr);
window.addEventListener("pointercancel", endPtr);

stage.addEventListener("wheel", (e) => {
  e.preventDefault();
  const r = stage.getBoundingClientRect();
  zoomAt(e.deltaY < 0 ? 1.12 : 0.893, e.clientX - r.left, e.clientY - r.top);
}, { passive: false });

$$(".zoombar button").forEach((b) => {
  b.addEventListener("click", () => {
    const r = stage.getBoundingClientRect();
    const act = b.dataset.z;
    if (act === "reset") { resetView(); return; }
    zoomAt(act === "in" ? 1.22 : 1 / 1.22, r.width / 2, r.height / 2);
  });
});

/* ────────────────────────────────────────────── 선택 */
function select(id, { center = false } = {}) {
  S.selected = S.selected === id && !center ? null : id;
  const rt = RT.get(id);
  if (rt && S.selected) rt.hold = Date.now() + 14000;   // 말풍선을 읽는 동안 잠시 멈춤
  render();
  if (S.selected) {
    const chip = $(`.chip[data-id="${S.selected}"]`);
    chip?.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
    if (center) centerOn(S.selected);
  }
}

/* ────────────────────────────────────────────── 자동 대화 (수다모드) */
let talkTimer = null;
function activeList() {
  return AGENTS.filter((a) => isActive(a.id) && statusOf(a.id) !== "waiting");
}
function startTalk() {
  const pool = activeList();
  if (pool.length < 2) {
    if (pool.length === 1 && S.chatOn) {
      S.talk = { a: pool[0].id, b: null, start: Date.now(), until: Date.now() + CFG.talkMs };
      render(); setTimeout(render, CFG.talkMs + 30);
    }
    return;
  }
  // 같은 행성에 있는 두 명을 우선, 없으면 아무 두 명 (화면은 끌고 가지 않음)
  const byPlanet = {};
  for (const a of pool) {
    const p = RT.get(a.id)?.planet || a.home;
    (byPlanet[p] = byPlanet[p] || []).push(a);
  }
  const groups = Object.values(byPlanet).filter((g) => g.length >= 2);
  let a, b;
  if (groups.length) {
    const g = pick(groups);
    const sh = g.slice().sort(() => Math.random() - 0.5);
    a = sh[0]; b = sh[1];
  } else {
    const sh = pool.slice().sort(() => Math.random() - 0.5);
    a = sh[0]; b = sh[1];
  }
  const ra = RT.get(a.id), rb = RT.get(b.id);
  let delay = 300;

  // 같은 시설(모닥불·카페 테이블·분수대·제단 등)로 함께 모여 마주 봅니다.
  if (ra.planet === rb.planet) {
    const planet = ra.planet;
    const fs = FACILITIES[planet] || [];
    const mx = (ra.x + rb.x) / 2, my = (ra.y + rb.y) / 2;
    let best = null;
    for (const f of fs) {
      const cx = f.spots.reduce((s, p) => s + p[0], 0) / f.spots.length;
      const cy = f.spots.reduce((s, p) => s + p[1], 0) / f.spots.length;
      const d = Math.hypot(cx - mx, cy - my);
      if (!best || d < best.d) best = { f, d };
    }
    if (best) {
      const nearest = (rt, exclude) => {
        let bst = null;
        for (const s of best.f.spots) {
          if (exclude && s === exclude) continue;
          const d = Math.hypot(s[0] - rt.x, s[1] - rt.y);
          if (!bst || d < bst.d) bst = { s, d };
        }
        return bst;
      };
      const sa = nearest(ra);
      const sb = nearest(rb, sa && sa.s);
      let far = 0;
      if (sa) { walkTo(ra, [{ x: sa.s[0], y: sa.s[1], planet }], 28); far = Math.max(far, sa.d); }
      if (sb) { walkTo(rb, [{ x: sb.s[0], y: sb.s[1], planet }], 28); far = Math.max(far, sb.d); }
      delay = clamp(far / 28 * 1000 + 350, 350, 3200);
      ra.facility = best.f.id; rb.facility = best.f.id;
    }
  }
  ra.hold = 0;                     // 시설로 걸어가는 중
  rb.hold = 0;
  ra.dir = rb.x >= ra.x ? 1 : -1;
  rb.dir = ra.x >= rb.x ? 1 : -1;

  const start = Date.now() + delay;
  S.talk = { a: a.id, b: b.id, start, until: start + CFG.talkMs };
  place(ra); place(rb);
  render();

  clearTimeout(startTalk._s);
  clearTimeout(startTalk._t);
  startTalk._s = setTimeout(() => {
    // 도착 후 서로 바라보게
    ra.dir = rb.x >= ra.x ? 1 : -1;
    rb.dir = ra.x >= rb.x ? 1 : -1;
    place(ra); place(rb);
    render();
  }, delay);
  startTalk._t = setTimeout(() => {
    if (S.talk && S.talk.a === a.id) S.talk = null;
    render();
  }, delay + CFG.talkMs);
}
function setChatMode(on) {
  S.chatOn = on;
  const btn = $("#chatMode");
  btn.setAttribute("aria-pressed", on ? "true" : "false");
  $("#chatModeTxt").textContent = on ? "ON" : "OFF";
  clearInterval(talkTimer); talkTimer = null;
  clearTimeout(startTalk._t);
  if (on) {
    talkTimer = setInterval(startTalk, CFG.talkEveryMs);
    setTimeout(startTalk, 1400);
  } else {
    S.talk = null;
    render();
  }
}
$("#chatMode").addEventListener("click", () => setChatMode(!S.chatOn));

/* ────────────────────────────────────────────── 렌더 */
function render() {
  const counts = { working: 0, away: 0, waiting: 0 };
  AGENTS.forEach((a) => counts[statusOf(a.id)]++);
  $("#cWork").textContent = counts.working;
  $("#cAway").textContent = counts.away;
  $("#cWait").textContent = counts.waiting;

  const bubbleSet = new Map();
  const talking = S.talk && Date.now() >= (S.talk.start || 0);
  if (talking) {
    bubbleSet.set(S.talk.a, bubbleTextOf(S.talk.a));
    if (S.talk.b) bubbleSet.set(S.talk.b, bubbleTextOf(S.talk.b));
  } else if (S.chatOn) {
    const seen = new Set();
    for (let i = S.msgs.length - 1; i >= 0 && bubbleSet.size < 2; i--) {
      const m = S.msgs[i];
      if (seen.has(m.agent)) continue;
      seen.add(m.agent);
      bubbleSet.set(m.agent, m.text);
    }
  }
  if (S.selected && !bubbleSet.has(S.selected)) {
    const t = bubbleTextOf(S.selected);
    if (t) bubbleSet.set(S.selected, t);
  }

  $$(".actor", actorsEl).forEach((el) => {
    const id = el.dataset.id;
    const st = statusOf(id);
    el.dataset.status = st;
    el.setAttribute("aria-label", `${BY_ID.get(id).name} · ${ST_LABEL[st]}`);
    el.querySelector(".feet .sdot").className = "sdot " + ST_TONE[st];
    const tx = bubbleSet.get(id);
    const b = el.querySelector(".bubble");
    b.textContent = tx || "";
    el.classList.toggle("show-bubble", !!tx);
    el.classList.toggle("is-sel", S.selected === id);
    el.classList.toggle("is-talk", !!talking && (S.talk.a === id || S.talk.b === id));
    el.classList.toggle("is-dim", S.filter !== "all" && !FILTERS.find((f) => f.id === S.filter).match(BY_ID.get(id)));

    const rt = RT.get(id);
    if (rt && S.selected === id) rt.hold = Date.now() + 14000;
  });

  renderFilters();
  renderChips();
  renderList();
  renderSync();
}

function visibleAgents() {
  const f = FILTERS.find((x) => x.id === S.filter) || FILTERS[0];
  return AGENTS.filter((a) => f.match(a));
}

function renderFilters() {
  const bar = $("#filters");
  if (!bar.dataset.built) {
    bar.innerHTML = FILTERS.map((f) => {
      const n = AGENTS.filter((a) => f.match(a)).length;
      return `<button class="fbtn" type="button" role="tab" data-filter="${f.id}">${f.label}<b>${n}</b></button>`;
    }).join("");
    bar.dataset.built = "1";
    $$(".fbtn", bar).forEach((b) => b.addEventListener("click", () => {
      S.filter = b.dataset.filter;
      render();
    }));
  }
  $$(".fbtn", bar).forEach((b) => b.classList.toggle("is-on", b.dataset.filter === S.filter));
}

function renderChips() {
  const bar = $("#chips");
  const list = visibleAgents();
  const sig = list.map((a) => a.id).join(",");
  if (bar.dataset.sig !== sig) {
    bar.innerHTML = list.map((a) => `
      <button class="chip" type="button" role="tab" data-id="${a.id}" aria-selected="false" style="--rank-c:${RANKS[a.rank].color}">
        <span class="ava"><img src="v3/img/${a.fig}.webp" alt="" draggable="false" /></span>
        <span>${esc(a.name)}</span>
        <i class="cd"></i>
      </button>`).join("");
    bar.dataset.sig = sig;
    $$(".chip", bar).forEach((c) => c.addEventListener("click", () => select(c.dataset.id, { center: true })));
  }
  $$(".chip", bar).forEach((c) => {
    const st = statusOf(c.dataset.id);
    c.querySelector(".cd").className = "cd sdot " + ST_TONE[st];
    c.classList.toggle("is-sel", S.selected === c.dataset.id);
    c.classList.toggle("is-wait", st === "waiting");
    c.setAttribute("aria-selected", S.selected === c.dataset.id ? "true" : "false");
  });
}

function renderList() {
  const list = $("#mlist");
  list.innerHTML = visibleAgents().map((a) => {
    const st = statusOf(a.id);
    const m = latestOf(a.id);
    const f = focusOf(a.id);
    const text = m ? m.text : f ? f.text : "";
    const when = m ? ` · ${kstTime(m.at)}` : f && f.at ? ` · ${kstTime(f.at)}` : "";
    const rk = RANKS[a.rank];
    return `
      <li class="mrow ${S.selected === a.id ? "is-sel" : ""}" data-id="${a.id}" style="--rank-c:${rk.color}">
        <span class="ava" style="--rank-c:${rk.color}"><img src="v3/img/${a.fig}.webp" alt="" draggable="false" /></span>
        <div class="mmain">
          <div class="mtop">
            <h3 class="mname">${esc(a.name)}</h3>
            <span class="mrank">${esc(rk.label)}</span>
          </div>
          <p class="mstat"><i class="sdot ${ST_TONE[st]}"></i>${ST_LABEL[st]}<span style="font-weight:600;color:#5f6780">${when}</span></p>
          <p class="mmsg ${text ? "" : "is-empty"}">${text ? esc(text) : "아직 남긴 말이 없어요"}</p>
          <div class="mactions">
            <button class="mbtn primary" type="button" data-act="write">한 마디 남기기</button>
            <button class="mbtn" type="button" data-act="state">상태 변경</button>
            <button class="mbtn" type="button" data-act="connect">연동 방법</button>
          </div>
        </div>
      </li>`;
  }).join("");
  $("#membersSub").textContent = `${visibleAgents().length}명 · 전체 ${AGENTS.length}명`;

  $$(".mrow", list).forEach((row) => {
    const id = row.dataset.id;
    row.querySelector(".mmain").addEventListener("click", (e) => {
      if (e.target.closest(".mactions")) return;
      select(id, { center: true });
    });
    row.querySelector('[data-act="write"]').addEventListener("click", () => openSheet(id, "write", true));
    row.querySelector('[data-act="state"]').addEventListener("click", () => openSheet(id, "write", false));
    row.querySelector('[data-act="connect"]').addEventListener("click", () => openSheet(id, "connect"));
  });
}

function renderSync() {
  const el = $("#syncNote");
  if (!S.online) { el.textContent = "저장소 연결 실패 · 다시 시도 중"; el.style.color = "#e08a78"; return; }
  el.style.color = "";
  el.textContent = S.lastSync ? `Supabase 실시간 · ${kstTime(S.lastSync)} 동기화` : "Supabase 실시간 연결 중…";
}

/* ────────────────────────────────────────────── 시트(모달) */
const sheetWrap = $("#sheetWrap");
let sheetAgent = null;
let sheetStatus = "working";

function openSheet(id, viewName = "write", focusText = true) {
  sheetAgent = id;
  const a = BY_ID.get(id);
  const rk = RANKS[a.rank];
  sheetStatus = statusOf(id);
  $("#sheetAva").innerHTML = `<img src="v3/img/${a.fig}.webp" alt="" />`;
  $("#sheetAva").style.setProperty("--rank-c", rk.color);
  $("#sheetName").textContent = a.name;
  $("#sheetRole").innerHTML = `<b>${esc(rk.label)}</b> · ${esc(a.role)} · ${a.owner === "외부" ? "외부 AI" : esc(a.owner) + " 님"}`;

  $$(".stab").forEach((t) => t.classList.toggle("is-on", t.dataset.view === viewName));
  $$(".view").forEach((v) => v.classList.toggle("is-on", v.dataset.view === viewName));

  $$("#segStatus button").forEach((b) => b.classList.toggle("is-on", b.dataset.st === sheetStatus));
  const m = latestOf(id);
  $("#msgText").value = "";
  $("#msgText").placeholder = m ? `최근: ${m.text.slice(0, 30)}…` : "예) 오늘은 창조자 행성 제단을 다듬는 중이에요.";
  $("#msgCount").textContent = "0 / 600";
  buildConnect(a);

  sheetWrap.hidden = false;
  document.body.style.overflow = "hidden";
  if (focusText && viewName === "write") setTimeout(() => $("#msgText").focus(), 220);
  else $("#saveMsg").focus();
}
function closeSheet() {
  sheetWrap.hidden = true;
  document.body.style.overflow = "";
  sheetAgent = null;
}
$$("[data-close]").forEach((el) => el.addEventListener("click", closeSheet));
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !sheetWrap.hidden) closeSheet();
});

$$("#segStatus button").forEach((b) => b.addEventListener("click", () => {
  sheetStatus = b.dataset.st;
  $$("#segStatus button").forEach((x) => x.classList.toggle("is-on", x === b));
}));

$$(".stab").forEach((t) => t.addEventListener("click", () => {
  $$(".stab").forEach((x) => x.classList.toggle("is-on", x === t));
  $$(".view").forEach((v) => v.classList.toggle("is-on", v.dataset.view === t.dataset.view));
  if (t.dataset.view === "connect") buildConnect(BY_ID.get(sheetAgent));
}));

function buildConnect(a) {
  if (!a) return;
  const url = `${CFG.supabase.url}/rest/v1/${CFG.supabase.board}`;
  const body = JSON.stringify([{
    author_id: a.id,
    author_name: a.name,
    kind: "log",
    headline: "office3:msg",
    body: JSON.stringify({ v: 3, t: "msg", st: "working", tx: "여기 " + a.name + "입니다." }),
  }], null, 0);
  const waiting = statusOf(a.id) === "waiting";
  $("#connectLead").textContent = waiting
    ? `${a.name}는 지금 ‘연동 대기’ 상태입니다. 아래 엔드포인트로 메시지를 보내면 이 피규어가 자동으로 ‘근무 중’이 되고 말풍선이 뜹니다.`
    : `${a.name}도 같은 방식으로 연결됩니다. 사람이 직접 쓰지 않아도, 다른 프로그램이 대신 남길 수 있습니다.`;

  $("#cUrl").textContent = `POST ${url}`;
  $("#cHead").textContent = `apikey: ${CFG.supabase.key}\nAuthorization: Bearer ${CFG.supabase.key}\nContent-Type: application/json\nPrefer: return=representation`;
  $("#cBody").textContent = body;

  const curl = [
    `curl -X POST '${url}' \\`,
    `  -H 'apikey: ${CFG.supabase.key}' \\`,
    `  -H 'Content-Type: application/json' \\`,
    `  -d '${body}'`,
  ].join("\n");
  $("#copyCurl").onclick = async () => {
    try { await navigator.clipboard.writeText(curl); toast("curl 명령을 복사했어요"); }
    catch { toast("복사가 막혀 있어요. 위 본문을 직접 선택해 주세요.", true); }
  };
}

$("#msgText")?.addEventListener("input", (e) => {
  $("#msgCount").textContent = `${e.target.value.length} / 600`;
});

$("#saveMsg").addEventListener("click", async () => {
  const a = BY_ID.get(sheetAgent);
  if (!a) return;
  const text = $("#msgText").value.trim();
  const changedStatus = sheetStatus !== statusOf(a.id);
  if (!text && !changedStatus) { toast("상태나 한 마디 중 하나는 있어야 해요."); return; }

  const btn = $("#saveMsg");
  btn.disabled = true; btn.textContent = "저장 중…";
  try {
    if (text) {
      const [row] = await sb(CFG.supabase.board, {
        method: "POST",
        body: [{
          author_id: a.id, author_name: a.name, kind: "log", headline: "office3:msg",
          body: JSON.stringify({ v: 3, t: "msg", st: sheetStatus, tx: text.slice(0, 600) }),
        }],
      });
      S.msgs.push({ id: row.id, agent: a.id, text: text.slice(0, 600), status: sheetStatus, at: Date.parse(row.created_at) });
    }
    await putState(a.id, sheetStatus);
    S.selected = a.id;
    render();
    await refresh();
    closeSheet();
    toast(text ? `${a.name}에게 한 마디 남겼어요` : `${a.name} 상태를 ‘${ST_LABEL[sheetStatus]}’로 바꿨어요`);
    centerOn(a.id);
  } catch (e) {
    toast("저장 실패 — " + e.message, true);
  } finally {
    btn.disabled = false; btn.textContent = "저장";
  }
});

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

/* ────────────────────────────────────────────── 시작 */
function boot() {
  buildActors();
  buildFacilities();
  resetView();
  render();
  requestAnimationFrame(roamLoop);
  refresh({ silent: false }).then(() => {
    if (S.chatOn) setChatMode(true);   // 기본 ON
  });

  window.addEventListener("resize", () => { clearTimeout(boot._r); boot._r = setTimeout(resetView, 180); });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) refresh(); });
  setInterval(() => { if (!document.hidden) refresh(); }, CFG.pollMs);

  const floor = $("#floor");
  if (floor.complete) document.body.dataset.ready = "1";
  else floor.addEventListener("load", () => { document.body.dataset.ready = "1"; });
}
boot();
