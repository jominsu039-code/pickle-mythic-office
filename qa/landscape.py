#!/usr/bin/env python3
"""qa/landscape.py — 발밑 원 제거 · 가로 모드 검증 (headless chromium)

확인하는 것
  1) 18명 피규어(회장 포함) 발밑에 링·원판·받침대 메시가 하나도 없다
  2) 844×390(가로) / 390×844(세로) 에서 캔버스·카메라·조이스틱·HUD 가 다시 맞춰진다
  3) 조이스틱 드래그로 앞/뒤/좌/우(가로 횡이동) 네 방향 모두 이동한다
  4) WASD 로도 같은 네 방향 이동
  5) 회전(resize) 직후에도 이동이 계속 된다

사용
  python3 qa/landscape.py [출력폴더]
"""
import json
import os
import signal
import subprocess
import sys
import time
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
CHROME = "/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell"
os.environ["LD_LIBRARY_PATH"] = ":".join([
    "/workspace/.libs/lib",
    "/workspace/.libs/root/usr/lib/x86_64-linux-gnu",
    os.environ.get("LD_LIBRARY_PATH", ""),
])
PORT = 8813
BASE = f"http://127.0.0.1:{PORT}"
OUT = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "qa" / "out"
OUT.mkdir(parents=True, exist_ok=True)

GROUND_PROBE = r"""
() => {
  const S = window.__sanctum;
  const T = S.THREE;
  const chars = [...S.chars.values()];
  const box = new T.Box3();
  const v = new T.Vector3();
  S.scene.updateMatrixWorld(true);

  // (a) 피규어 그룹 '안에' 달린 발밑 원판·링·받침대 — 반드시 0
  const attached = [];
  for (const c of chars) {
    c.root.traverse((o) => {
      if (!o.isMesh || !o.geometry) return;
      const g = o.geometry.type;
      if (!/Ring|Circle|Cylinder|Torus/.test(g)) return;
      box.setFromObject(o);
      const h = box.max.y - box.min.y;
      o.getWorldPosition(v);
      const rel = v.y - c.pos.y;
      if (h < 0.9 && rel < c.h * 0.14) attached.push({ fig: c.def.id, geo: g, rel: +rel.toFixed(2), h: +h.toFixed(2) });
    });
  }

  // (b) 바닥 그림자 외에 캐릭터 '발밑 바로 아래'에 깔린 다른 메시 (참고용)
  const under = [];
  S.scene.traverse((o) => {
    if (!o.isMesh || !o.geometry) return;
    if (chars.some((c) => c.root === o || c.root.getObjectById(o.id))) return;
    const g = o.geometry.type;
    if (!/Ring|Circle|Cylinder/.test(g)) return;
    o.getWorldPosition(v);
    for (const c of chars) {
      const d = Math.hypot(v.x - c.pos.x, v.z - c.pos.z);
      if (d < c.h * 0.25 && Math.abs(v.y - c.pos.y) < 0.2) { under.push({ fig: c.def.id, geo: g, d: +d.toFixed(2) }); break; }
    }
  });
  return { attached, under, chars: chars.length };
}
"""

MOVE_PROBE = r"""
async ([dx, dy, ms]) => {
  const S = window.__sanctum;
  const me = S.chars.get('chairman');
  const p0 = { x: me.pos.x, z: me.pos.z };
  const jo = document.getElementById('joy');
  const r = jo.getBoundingClientRect();
  const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  const tx = cx + dx * r.width * 0.34, ty = cy + dy * r.width * 0.34;
  const fire = (t, x, y) => jo.dispatchEvent(new PointerEvent(t, {
    bubbles: true, cancelable: true, pointerId: 91, pointerType: 'touch', isPrimary: true,
    clientX: x, clientY: y,
  }));
  fire('pointerdown', cx, cy);
  fire('pointermove', tx, ty);
  await new Promise((r2) => setTimeout(r2, 60));
  const inp = S.input();
  const joyState = { x: +S.joy.x.toFixed(2), y: +S.joy.y.toFixed(2), active: S.joy.active };
  S.step(24);                       // 프레임레이트와 무관하게 24스텝 전진
  await new Promise((r2) => setTimeout(r2, 60));
  fire('pointerup', tx, ty);
  await new Promise((r2) => setTimeout(r2, 120));
  return { input: { x: +inp.x.toFixed(2), y: +inp.y.toFixed(2) }, joy: joyState,
           move: { dx: +(me.pos.x - p0.x).toFixed(2), dz: +(me.pos.z - p0.z).toFixed(2) } };
}
"""

KEY_PROBE = r"""
async ([code, ms]) => {
  const S = window.__sanctum;
  const me = S.chars.get('chairman');
  const p0 = { x: me.pos.x, z: me.pos.z };
  window.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true }));
  await new Promise((r) => setTimeout(r, 60));
  const inp = S.input();
  S.step(24);
  await new Promise((r) => setTimeout(r, 60));
  window.dispatchEvent(new KeyboardEvent('keyup', { code, bubbles: true }));
  await new Promise((r) => setTimeout(r, 120));
  return { input: { x: +inp.x.toFixed(2), y: +inp.y.toFixed(2) },
           move: { dx: +(me.pos.x - p0.x).toFixed(2), dz: +(me.pos.z - p0.z).toFixed(2) } };
}
"""


def serve():
    return subprocess.Popen(
        [sys.executable, "-m", "http.server", str(PORT), "--bind", "127.0.0.1"],
        cwd=str(ROOT), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
    )


def dirs(v):
    m = v["move"]
    n = (m["dx"] ** 2 + m["dz"] ** 2) ** 0.5
    if n < 0.05:
        return "정지"
    parts = []
    if abs(m["dx"]) > 0.15 * n:
        parts.append("오른쪽" if m["dx"] > 0 else "왼쪽")
    if abs(m["dz"]) > 0.15 * n:
        parts.append("뒤" if m["dz"] > 0 else "앞")
    return "+".join(parts) or "미세"


def run(vw, vh, tag, shots):
    results = {}
    with sync_playwright() as p:
        b = p.chromium.launch(
            executable_path=CHROME, headless=True,
            args=["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader",
                  "--enable-unsafe-swiftshader", "--disable-gpu-sandbox"],
        )
        ctx = b.new_context(viewport={"width": vw, "height": vh}, device_scale_factor=1,
                            is_mobile=True, has_touch=True, locale="ko-KR")
        pg = ctx.new_page()
        errs = []
        pg.on("pageerror", lambda e: errs.append(f"pageerror: {e}"))
        pg.on("console", lambda m: errs.append(f"console.error: {m.text}") if m.type == "error" else None)
        pg.goto(f"{BASE}/?v={int(time.time())}", wait_until="networkidle")
        pg.wait_for_timeout(6000)

        # 무대 중앙(제단)에서 인물이 모인 곳으로 이동시켜 가까이서 확인
        pg.evaluate("window.__sanctum.move(0, 6)")
        pg.wait_for_timeout(600)
        pg.evaluate("window.__sanctum.cam.dist = 13; window.__sanctum.cam.userZoomed = true;")
        pg.wait_for_timeout(1400)

        results["viewport"] = pg.evaluate("({ w: innerWidth, h: innerHeight, cw: document.getElementById('scene').width, ch: document.getElementById('scene').height })")
        results["stats"] = pg.evaluate("window.__sanctum.stats()")
        results["ground"] = pg.evaluate(GROUND_PROBE)
        results["hud"] = pg.evaluate("""() => {
          const q = (s) => { const e = document.querySelector(s); if (!e) return null;
            const r = e.getBoundingClientRect(); const st = getComputedStyle(e);
            return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), display: st.display, visible: r.width > 0 && r.height > 0 }; };
          return { joy: q('#joy'), actions: q('.actions'), brand: q('.brand'), topRight: q('.hud-top-right'), talk: q('#talkCard') };
        }""")

        # 소프트웨어 렌더(headless)에서는 프레임이 느리므로 이동 검사 중에만 해상도를 낮춘다
        pg.evaluate("window.__sanctum.renderer.setPixelRatio(0.28)")
        pg.wait_for_timeout(300)

        # 조이스틱 4방향 (매번 같은 자리에서 출발)
        joy = {}
        for name, (dx, dy) in (("up", (0, -1)), ("down", (0, 1)), ("left", (-1, 0)), ("right", (1, 0))):
            pg.evaluate("window.__sanctum.move(0, 0)")
            pg.wait_for_timeout(150)
            v = pg.evaluate(MOVE_PROBE, [dx, dy, 3200])
            joy[name] = {"vec": v, "dir": dirs(v)}
            pg.wait_for_timeout(120)
        results["joystick"] = joy

        # WASD 4방향
        wasd = {}
        for name, code in (("W", "KeyW"), ("S", "KeyS"), ("A", "KeyA"), ("D", "KeyD")):
            pg.evaluate("window.__sanctum.move(0, 0)")
            pg.wait_for_timeout(150)
            v = pg.evaluate(KEY_PROBE, [code, 2600])
            wasd[name] = {"vec": v, "dir": dirs(v)}
            pg.wait_for_timeout(120)
        results["wasd"] = wasd
        pg.evaluate("window.__sanctum.renderer.setPixelRatio(1)")
        pg.wait_for_timeout(300)

        pg.evaluate("window.__sanctum.move(0, 6)")
        pg.evaluate("window.__sanctum.cam.userZoomed = false; window.__sanctum.cam.dist = 0;")
        pg.wait_for_timeout(300)
        pg.evaluate("window.__sanctum.cam.dist = innerWidth / innerHeight > 1.5 ? 22 : 28; window.__sanctum.cam.pitch = innerWidth / innerHeight > 1.5 ? 0.40 : 0.42;")
        pg.wait_for_timeout(1800)
        f = OUT / f"{tag}.png"
        pg.screenshot(path=str(f), timeout=180000)
        shots.append(str(f))

        # 캐릭터 클로즈업 (발밑 확인용)
        pg.evaluate("window.__sanctum.move(0, 2); window.__sanctum.cam.dist = 9; window.__sanctum.cam.userZoomed = true;")
        pg.wait_for_timeout(1600)
        f2 = OUT / f"{tag}_closeup.png"
        pg.screenshot(path=str(f2), timeout=180000)
        shots.append(str(f2))

        results["errors"] = errs[:12]
        b.close()
    return results


def rotate_check():
    """세로로 열었다가 가로로 회전 → 캔버스/조이스틱/이동이 다시 맞춰지는지."""
    with sync_playwright() as p:
        b = p.chromium.launch(
            executable_path=CHROME, headless=True,
            args=["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader",
                  "--enable-unsafe-swiftshader", "--disable-gpu-sandbox"],
        )
        ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=1,
                            is_mobile=True, has_touch=True, locale="ko-KR")
        pg = ctx.new_page()
        errs = []
        pg.on("pageerror", lambda e: errs.append(f"pageerror: {e}"))
        pg.goto(f"{BASE}/?v={int(time.time())}", wait_until="networkidle")
        pg.wait_for_timeout(5500)
        before = pg.evaluate("({ w: innerWidth, h: innerHeight, aspect: +__sanctum.camera.aspect.toFixed(3), fov: __sanctum.camera.fov })")
        pg.set_viewport_size({"width": 844, "height": 390})
        pg.wait_for_timeout(900)
        after = pg.evaluate("""() => ({ w: innerWidth, h: innerHeight,
            aspect: +__sanctum.camera.aspect.toFixed(3), fov: __sanctum.camera.fov,
            cw: document.getElementById('scene').width, ch: document.getElementById('scene').height,
            joy: (() => { const r = document.getElementById('joy').getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width) }; })(),
            joyVisible: getComputedStyle(document.getElementById('joy')).display })""")
        v = pg.evaluate(MOVE_PROBE, [1, 0, 700])
        f = OUT / "office_v5_rotate_landscape.png"
        pg.screenshot(path=str(f), timeout=180000)
        b.close()
    return {"before": before, "after": after, "moveAfterRotate": {"vec": v, "dir": dirs(v)}, "errors": errs[:8], "shot": str(f)}


def desktop_check():
    """데스크톱(마우스)에서는 조이스틱이 숨고 액션이 세로로 남는지."""
    with sync_playwright() as p:
        b = p.chromium.launch(
            executable_path=CHROME, headless=True,
            args=["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader",
                  "--enable-unsafe-swiftshader", "--disable-gpu-sandbox"],
        )
        ctx = b.new_context(viewport={"width": 1440, "height": 900}, device_scale_factor=1, locale="ko-KR")
        pg = ctx.new_page()
        errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.goto(f"{BASE}/?v={int(time.time())}", wait_until="networkidle")
        pg.wait_for_timeout(5000)
        out = pg.evaluate("""() => ({ joy: getComputedStyle(document.getElementById('joy')).display,
              actions: getComputedStyle(document.querySelector('.actions')).flexDirection,
              hint: getComputedStyle(document.querySelector('.hint-bar')).display,
              aspect: +__sanctum.camera.aspect.toFixed(3), fov: __sanctum.camera.fov })""")
        pg.screenshot(path=str(OUT / "office_v5_desktop.png"), timeout=180000)
        b.close()
    return {"desktop": out, "errors": errs[:5]}


if __name__ == "__main__":
    mode = sys.argv[2] if len(sys.argv) > 2 else "land"
    srv = serve()
    time.sleep(1.0)
    out = {}
    try:
        if mode == "land":
            out = run(844, 390, "office_v5_landscape", [])
        elif mode == "port":
            out = run(390, 844, "office_v5_mobile", [])
        elif mode == "desk":
            out = desktop_check()
        else:
            out = rotate_check()
        print(json.dumps(out, ensure_ascii=False, indent=1))
    finally:
        srv.send_signal(signal.SIGTERM)
