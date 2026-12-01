/* ============================================================================
   비서 오피스 · 4계 + AI 연합 — v3
   ----------------------------------------------------------------------------
   · 무대    : 1000×667 월드 좌표 위에 배경(3D 클레이 오피스)과 10명의 클레이 캐릭터
   · 저장소  : Supabase  pickle_joint_office_board  (기존 v2 신전 테이블 그대로 사용)
               headline = "office3:msg"    → 말풍선 한 줄 (body = JSON {v,t,st,tx})
               headline = "office3:state"  → 캐릭터 상태  (body = JSON {v,t,st})
               v2 는 "office3:" 행을 무시하도록 store.js 에 한 줄 걸러내기를 넣었습니다.
   · 정직성  : 외부 AI 5종은 실제로 행이 들어오기 전에는 "연동 대기" 로만 표시합니다.
   ============================================================================ */

const CFG = {
  supabase: {
    url: "https://twoijxuzzfgaxzhuheaz.supabase.co",
    key: "sb_publishable_XFBM2DdIkGZ5ERWM7Le3xg_IOukg7AQ", // 공개(publishable) 키 — office3 행만 쓰기 가능
    board: "pickle_joint_office_board",
    agents: "pickle_joint_office_agents",
  },
  prefix: "office3:",
  pollMs: 4500,
  chatMs: 2600,
};

/* ────────────────────────────────────────────── 구성원 10명 */
const AGENTS = [
  {
    id: "chairman", name: "회장", owner: "조민수", role: "오너 · 왕관", badge: "회장", tone: "owner",
    group: "core", accent: "#E2A33F", x: 25.5, y: 67.4, size: 104, status: "working",
    desc: "4계 창조관리자를 총괄하는 자리",
  },
  {
    id: "raphael", name: "라파엘", owner: "조민수", role: "수석 비서 · 앱 · 수익화", badge: "수석 비서", tone: "aide",
    group: "core", accent: "#7EA980", x: 55.6, y: 81.0, size: 100, status: "working",
    desc: "앱 출시·심사·수익화, 쇼츠 제작을 맡습니다",
  },
  {
    id: "sudaeng", name: "수댕", owner: "박준아", role: "합동 비서 · 루틴 · 콘텐츠", badge: "합동 비서", tone: "joint",
    group: "core", accent: "#7FA8D4", x: 28.0, y: 79.6, size: 98, status: "working",
    desc: "박준아 님의 일상 루틴과 콘텐츠를 맡습니다",
  },
  {
    id: "mother", name: "어머님 비서", owner: "양경숙", role: "가족 비서 · 어머님", badge: "가족 비서", tone: "family",
    group: "core", accent: "#E8A292", x: 43.0, y: 52.7, size: 94, status: "working",
    desc: "양경숙 님의 비서 자리",
  },
  {
    id: "brother", name: "형님 비서", owner: "조민석", role: "가족 비서 · 형님", badge: "가족 비서", tone: "family",
    group: "core", accent: "#4E9B94", x: 65.8, y: 55.2, size: 94, status: "working",
    desc: "조민석 님의 비서 자리",
  },
  {
    id: "haq", name: "하크 AI", owner: "외부", role: "AI 연합 · 검색 · 리서치", badge: "AI 연합", tone: "ai",
    group: "ai", accent: "#9B7BC4", x: 72.9, y: 75.2, size: 96, status: "waiting",
    desc: "웹훅으로 연결하면 이 자리에서 답합니다",
  },
  {
    id: "buoy", name: "부이 AI", owner: "외부", role: "AI 연합 · 대화 · 요약", badge: "AI 연합", tone: "ai",
    group: "ai", accent: "#6FB4D8", x: 58.9, y: 48.8, size: 96, status: "waiting",
    desc: "웹훅으로 연결하면 이 자리에서 답합니다",
  },
  {
    id: "keyring", name: "키링 AI", owner: "외부", role: "AI 연합 · 알림 · 기억", badge: "AI 연합", tone: "ai",
    group: "ai", accent: "#DFBE58", x: 39.0, y: 87.9, size: 96, status: "waiting",
    desc: "웹훅으로 연결하면 이 자리에서 답합니다",
  },
  {
    id: "cue", name: "Cue AI", owner: "외부", role: "AI 연합 · 일정 · 정리", badge: "AI 연합", tone: "ai",
    group: "ai", accent: "#5A6296", x: 84.0, y: 68.4, size: 96, status: "waiting",
    desc: "웹훅으로 연결하면 이 자리에서 답합니다",
  },
  {
    id: "pally", name: "Pally AI", owner: "외부", role: "AI 연합 · 영상 · 제작", badge: "AI 연합", tone: "ai",
    group: "ai", accent: "#8FC6A6", x: 62.5, y: 90.8, size: 96, status: "waiting",
    desc: "웹훅으로 연결하면 이 자리에서 답합니다",
  },
];

const BY_ID = new Map(AGENTS.map((a) => [a.id, a]));
const ST_LABEL = { working: "근무 중", away: "자리비움", waiting: "연동 대기" };
const ST_TONE = { working: "work", away: "away", waiting: "wait" };
const W = 1000, H = 667;

/* ────────────────────────────────────────────── 상태 */
const S = {
  msgs: [],            // 오래된 → 최신
  states: {},          // id → {status, rowId, at}
  focus: {},           // agents 테이블의 실제 상태 문구 (라파엘·수댕)
  selected: null,
  chatOn: false,
  chatIdx: 0,
  chatTimer: null,
  lastSync: 0,
  online: true,
  busy: false,
};

/* ────────────────────────────────────────────── 작은 도구들 */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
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
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      Prefer: prefer,
    },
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
  const q = `${board}?select=id,author_id,author_name,headline,body,created_at&headline=like.${like}&order=created_at.desc&limit=200`;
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
  try {
    await pull();
    render();
  } catch (e) {
    S.online = false;
    if (!silent) toast("저장소 연결 실패 — " + e.message, true);
    render();
  } finally {
    S.busy = false;
  }
}

/* ────────────────────────────────────────────── 파생값 */
const statusOf = (id) => S.states[id]?.status || BY_ID.get(id)?.status || "waiting";
const latestOf = (id) => {
  for (let i = S.msgs.length - 1; i >= 0; i--) if (S.msgs[i].agent === id) return S.msgs[i];
  return null;
};
const focusOf = (id) => S.focus[id] || null;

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

function buildActors() {
  actorsEl.innerHTML = AGENTS.map((a, i) => `
    <button class="actor" type="button" data-id="${a.id}" style="left:${a.x}%;top:${a.y}%;--d:${(i * 0.37).toFixed(2)}s"
            aria-label="${esc(a.name)}">
      <span class="bubble" role="status"></span>
      <span class="glow"></span>
      <img src="v3/img/${a.id}.webp" alt="" width="${Math.round(a.size * 0.85)}" height="${a.size}" draggable="false" />
      <span class="feet"><i class="sdot"></i></span>
      <span class="nametag">${esc(a.name)}</span>
    </button>`).join("");

  $$(".actor", actorsEl).forEach((el) => {
    el.querySelector("img").style.height = BY_ID.get(el.dataset.id).size + "px";
    el.addEventListener("click", () => {
      if (dragMoved) return;
      select(el.dataset.id, { center: true });
    });
  });
}

/* ────────────────────────────────────────────── 줌 · 팬 */
let base = 1;
const view = { s: 1, x: 0, y: 0 };
let dragMoved = false;

function applyView() {
  world.style.transform = `translate3d(${view.x.toFixed(2)}px,${view.y.toFixed(2)}px,0) scale(${view.s.toFixed(4)})`;
  // 말풍선·이름표는 확대/축소와 반대로 보정해 화면에서 항상 같은 크기로 읽히게 합니다.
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
  const s2 = clamp(view.s * factor, base * 0.85, base * 3.4);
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
  // 무대보다 작으면 가운데 고정, 크면 가장자리가 벗어나지 않게
  view.x = w <= r.width ? (r.width - w) / 2 : clamp(view.x, r.width - w, 0);
  view.y = h <= r.height ? (r.height - h) / 2 : clamp(view.y, r.height - h, 0);
}
function centerOn(id) {
  const a = BY_ID.get(id);
  if (!a) return;
  const r = stage.getBoundingClientRect();
  const px = (a.x / 100) * W * view.s;
  const py = (a.y / 100) * H * view.s;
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
  ptr = { x: e.clientX, y: e.clientY, vx: view.x, vy: view.y, moved: false, id: e.pointerId };
  dragMoved = false;
});
/* 포인터 캡처를 쓰지 않습니다 — 캡처하면 클릭이 stage 로 옮겨가 캐릭터 클릭이 죽습니다. */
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
  if (S.selected === null) S.chatDesync = true;
  render();
  if (S.selected) {
    const chip = $(`.chip[data-id="${S.selected}"]`);
    chip?.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
    if (center) centerOn(S.selected);
  }
}

/* ────────────────────────────────────────────── 렌더 */
function render() {
  /* 요약 */
  const counts = { working: 0, away: 0, waiting: 0 };
  AGENTS.forEach((a) => counts[statusOf(a.id)]++);
  $("#cWork").textContent = counts.working;
  $("#cAway").textContent = counts.away;
  $("#cWait").textContent = counts.waiting;

  /* 캐릭터 */
  const bubbleSet = new Map();
  if (S.chatOn && S.msgs.length) {
    const m = S.msgs[S.chatIdx % S.msgs.length];
    bubbleSet.set(m.agent, m.text);
  } else {
    const seen = new Set();
    for (let i = S.msgs.length - 1; i >= 0 && bubbleSet.size < 4; i--) {
      const m = S.msgs[i];
      if (seen.has(m.agent)) continue;
      seen.add(m.agent);
      bubbleSet.set(m.agent, m.text);
    }
    if (S.selected && !bubbleSet.has(S.selected)) {
      const t = bubbleTextOf(S.selected);
      if (t) bubbleSet.set(S.selected, t);
    }
  }

  $$(".actor", actorsEl).forEach((el) => {
    const id = el.dataset.id;
    const st = statusOf(id);
    el.dataset.status = st;
    el.setAttribute("aria-label", `${BY_ID.get(id).name} · ${ST_LABEL[st]}`);
    const dot = el.querySelector(".feet .sdot");
    dot.className = "sdot " + ST_TONE[st];
    const tx = bubbleSet.get(id);
    const b = el.querySelector(".bubble");
    b.textContent = tx || "";
    el.classList.toggle("show-bubble", !!tx);
    el.classList.toggle("is-sel", S.selected === id);
  });

  renderChips(counts);
  renderList();
  renderSync();
}

function renderChips() {
  const bar = $("#chips");
  if (!bar.dataset.built) {
    bar.innerHTML = AGENTS.map((a) => `
      <button class="chip" type="button" role="tab" data-id="${a.id}" aria-selected="false">
        <span class="ava"><img src="v3/img/${a.id}.webp" alt="" draggable="false" /></span>
        <span>${esc(a.name)}</span>
        <i class="cd"></i>
      </button>`).join("");
    bar.dataset.built = "1";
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
  list.innerHTML = AGENTS.map((a) => {
    const st = statusOf(a.id);
    const m = latestOf(a.id);
    const f = focusOf(a.id);
    const text = m ? m.text : f ? f.text : "";
    const when = m ? ` · ${kstTime(m.at)}` : f ? ` · ${kstTime(f.at)}` : "";
    return `
      <li class="mrow ${S.selected === a.id ? "is-sel" : ""}" data-id="${a.id}">
        <span class="ava"><img src="v3/img/${a.id}.webp" alt="" draggable="false" /></span>
        <div class="mmain">
          <div class="mtop">
            <h3 class="mname">${esc(a.name)}</h3>
            <span class="mbadge" data-tone="${a.tone}">${esc(a.badge)}</span>
          </div>
          <p class="mstat"><i class="sdot ${ST_TONE[st]}"></i>${ST_LABEL[st]}<span style="font-weight:600;color:#AC9A87">${when}</span></p>
          <p class="mmsg ${text ? "" : "is-empty"}">${text ? esc(text) : "아직 남긴 말이 없어요"}</p>
          <div class="mactions">
            <button class="mbtn primary" type="button" data-act="write">한 마디 남기기</button>
            <button class="mbtn" type="button" data-act="state">상태 변경</button>
            <button class="mbtn" type="button" data-act="connect">연동 방법</button>
          </div>
        </div>
      </li>`;
  }).join("");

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
  if (!S.online) { el.textContent = "저장소 연결 실패 · 다시 시도 중"; el.style.color = "#B4634F"; return; }
  el.style.color = "";
  el.textContent = S.lastSync ? `Supabase 실시간 · ${kstTime(S.lastSync)} 동기화` : "Supabase 실시간 연결 중…";
}

/* ────────────────────────────────────────────── 수다모드 */
const chatBtn = $("#chatMode");
function setChatMode(on) {
  S.chatOn = on;
  chatBtn.setAttribute("aria-pressed", on ? "true" : "false");
  $("#chatModeTxt").textContent = on ? "ON" : "OFF";
  clearInterval(S.chatTimer);
  S.chatTimer = null;
  if (on) {
    if (!S.msgs.length) {
      toast("아직 저장된 대화가 없어요. ‘한 마디 남기기’로 시작해 보세요.", true);
      S.chatOn = false;
      chatBtn.setAttribute("aria-pressed", "false");
      $("#chatModeTxt").textContent = "OFF";
      render();
      return;
    }
    S.chatIdx = 0;
    S.selected = null;
    const step = () => {
      const m = S.msgs[S.chatIdx % S.msgs.length];
      S.selected = m.agent;
      render();
      centerOn(m.agent);
      S.chatIdx++;
    };
    step();
    S.chatTimer = setInterval(step, CFG.chatMs);
  } else {
    render();
  }
}
chatBtn.addEventListener("click", () => setChatMode(!S.chatOn));

/* ────────────────────────────────────────────── 시트(모달) */
const sheetWrap = $("#sheetWrap");
let sheetAgent = null;
let sheetStatus = "working";

function openSheet(id, viewName = "write", focusText = true) {
  sheetAgent = id;
  const a = BY_ID.get(id);
  sheetStatus = statusOf(id);
  $("#sheetAva").innerHTML = `<img src="v3/img/${id}.webp" alt="" />`;
  $("#sheetName").textContent = a.name;
  $("#sheetRole").textContent = `${a.role} · ${a.owner === "외부" ? "외부 AI" : a.owner + " 님"}`;

  $$(".stab").forEach((t) => t.classList.toggle("is-on", t.dataset.view === viewName));
  $$(".view").forEach((v) => v.classList.toggle("is-on", v.dataset.view === viewName));

  $$("#segStatus button").forEach((b) => b.classList.toggle("is-on", b.dataset.st === sheetStatus));
  const m = latestOf(id);
  $("#msgText").value = "";
  $("#msgText").placeholder = m ? `최근: ${m.text.slice(0, 30)}…` : "예) 오늘은 미니어처 오피스 다듬는 중이에요.";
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
  $("#connectLead").textContent = a.group === "ai"
    ? `${a.name}는 지금 ‘연동 대기’ 상태입니다. 아래 엔드포인트로 메시지를 보내면 이 캐릭터가 자동으로 ‘근무 중’이 되고 말풍선이 뜹니다.`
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
  resetView();
  render();
  refresh({ silent: false });

  window.addEventListener("resize", () => { clearTimeout(boot._r); boot._r = setTimeout(resetView, 180); });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) refresh(); });
  setInterval(() => { if (!document.hidden) refresh(); }, CFG.pollMs);

  const floor = $("#floor");
  if (floor.complete) document.body.dataset.ready = "1";
  else floor.addEventListener("load", () => { document.body.dataset.ready = "1"; });
}
boot();
