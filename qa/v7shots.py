#!/usr/bin/env python3
"""qa/v7shots.py — v7 검수: 기능 시험(질주·계단·NPC) + 시설별 화면 캡처.

사용
  python3 qa/v7shots.py <태그> func                 # 기능 시험만
  python3 qa/v7shots.py <태그> shots 이름1,이름2     # 지정 시설 캡처
"""
import os, subprocess, sys, time, signal, json
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
CHROME = "/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell"
os.environ["LD_LIBRARY_PATH"] = ":".join(["/workspace/.libs/lib", "/workspace/.libs/root/usr/lib/x86_64-linux-gnu", os.environ.get("LD_LIBRARY_PATH", "")])
PORT = 8851
tag = sys.argv[1] if len(sys.argv) > 1 else "v7"
mode = sys.argv[2] if len(sys.argv) > 2 else "func"
picks = set((sys.argv[3] if len(sys.argv) > 3 else "").split(",")) - {""}
OUT = ROOT / "qa" / "out"
OUT.mkdir(parents=True, exist_ok=True)

SHOTS = [
    ("altar_wide", 0, 18, 0.0, 0.44, 46),
    ("plaza", 0, 40, 0.0, 0.40, 40),
    ("cascade", 24, -10, 0.05, 0.36, 26),
    ("forge", -92, -3, 0.0, 0.38, 26),
    ("library", 118, -26, 0.0, 0.36, 28),
    ("orrery", 4, -150, 0.0, 0.40, 30),
    ("throne", 0, -18, 0.0, 0.38, 30),
    ("overview", 0, 20, 0.15, 0.62, 175),
]
if picks:
    SHOTS = [s for s in SHOTS if s[0] in picks]

srv = subprocess.Popen([sys.executable, "-m", "http.server", str(PORT), "--bind", "127.0.0.1"],
                       cwd=str(ROOT), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
errs = []

FUNC = """() => {
  const S = window.__sanctum, me = S.chars.get('chairman');
  const out = {};
  // 1) 걷기 vs 질주 — 바깥 링의 빈 땅에서 바깥쪽으로
  S.move(0, 30); S.cam.yaw = Math.PI;
  S.joy.x = 0; S.joy.y = -1;
  const p0 = { x: me.pos.x, z: me.pos.z };
  S.step(30, 1/60);
  const walk = Math.hypot(me.pos.x - p0.x, me.pos.z - p0.z);
  S.move(0, 30); S.cam.yaw = Math.PI;
  const p1 = { x: me.pos.x, z: me.pos.z };
  S.sprintOn(true);
  S.step(30, 1/60);
  const run = Math.hypot(me.pos.x - p1.x, me.pos.z - p1.z);
  S.sprintOn(false);
  S.joy.x = 0; S.joy.y = 0;
  out.walkHalfSec = +walk.toFixed(2);
  out.sprintHalfSec = +run.toFixed(2);
  out.sprintRatio = +(run / Math.max(0.01, walk)).toFixed(2);

  // 2) 경사로(계단)로 테라스 오르기 — 각도 0.45
  const ang = 0.45;
  S.move(Math.cos(ang) * 20, Math.sin(ang) * 20);
  const yBefore = +me.pos.y.toFixed(2);
  S.cam.yaw = Math.atan2(Math.cos(ang), Math.sin(ang));
  S.joy.x = 0; S.joy.y = -1;
  for (let i = 0; i < 240; i++) S.step(1, 1/60);
  S.joy.x = 0; S.joy.y = 0;
  out.stairFrom = yBefore;
  out.stairTo = +me.pos.y.toFixed(2);
  out.stairRadius = +Math.hypot(me.pos.x, me.pos.z).toFixed(2);

  // 3) 경사로가 아닌 방향은 벽
  const ang2 = 1.2;
  S.move(Math.cos(ang2) * 21, Math.sin(ang2) * 21);
  const wallBefore = +me.pos.y.toFixed(2);
  S.cam.yaw = Math.atan2(Math.cos(ang2), Math.sin(ang2));
  S.joy.x = 0; S.joy.y = -1;
  for (let i = 0; i < 240; i++) S.step(1, 1/60);
  S.joy.x = 0; S.joy.y = 0;
  out.wallFrom = wallBefore;
  out.wallTo = +me.pos.y.toFixed(2);
  out.wallRadius = +Math.hypot(me.pos.x, me.pos.z).toFixed(2);

  out.npcState = [...S.chars.values()].filter(c => !c.isPlayer).slice(0, 6)
    .map(c => ({ id: c.def.id, path: c.path.length, moving: !!c.moving, work: !!c.work, p: [+c.pos.x.toFixed(1), +c.pos.z.toFixed(1)] }));
  S.move(0, 20);
  return out;
}"""

try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=CHROME, headless=True,
                              args=["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader",
                                    "--enable-unsafe-swiftshader", "--disable-gpu-sandbox"])
        ctx = b.new_context(viewport={"width": 1360, "height": 820}, device_scale_factor=1, locale="ko-KR")
        pg = ctx.new_page()
        pg.on("pageerror", lambda e: errs.append("pageerror: " + str(e)[:300]))
        pg.on("console", lambda m: errs.append(f"{m.type}: {m.text[:200]}") if m.type == "error" else None)
        pg.goto(f"http://127.0.0.1:{PORT}/?v={int(time.time())}", wait_until="load", timeout=90000)
        pg.wait_for_function("window.__sanctum !== undefined", timeout=120000, polling=300)
        time.sleep(3)

        if mode == "func":
            print("FUNC", json.dumps(pg.evaluate(FUNC), ensure_ascii=False))
            time.sleep(8)
            nb = pg.evaluate("""() => [...window.__sanctum.chars.values()].filter(c => !c.isPlayer).slice(0, 6)
                .map(c => ({ id: c.def.id, path: c.path.length, moving: !!c.moving, p: [+c.pos.x.toFixed(1), +c.pos.z.toFixed(1)] }))""")
            print("NPC_AFTER", json.dumps(nb, ensure_ascii=False))
            print("SIMSECS", pg.evaluate("() => Math.round(window.__sanctum.renderer.info.render.frame)"))
            print("STATS", json.dumps(pg.evaluate("window.__sanctum.stats()"), ensure_ascii=False))
        else:
            for name, x, z, yaw, pitch, dist in SHOTS:
                ok = pg.evaluate(f"""() => {{
                  const S = window.__sanctum;
                  const moved = S.move({x}, {z});
                  S.cam.yaw = {yaw}; S.cam.pitch = {pitch}; S.cam.dist = {dist}; S.cam.userZoomed = true;
                  const c = S.chars.get('chairman');
                  const cp = Math.cos({pitch}), sp = Math.sin({pitch});
                  S.camera.position.set(c.pos.x + Math.sin({yaw}) * cp * {dist},
                                        c.pos.y + 2.9 + sp * {dist},
                                        c.pos.z + Math.cos({yaw}) * cp * {dist});
                  S.camera.lookAt(c.pos.x, c.pos.y + 2.9, c.pos.z);
                  return moved;
                }}""")
                time.sleep(1.6)
                st = pg.evaluate("window.__sanctum.stats()")
                pg.evaluate("window.__sanctum.stop()")
                time.sleep(0.4)
                path = OUT / f"{tag}_{name}.png"
                pg.screenshot(path=str(path), timeout=150000)
                print("SHOT", name, "ok=", ok, "player=", st["player"], "calls=", st["drawCalls"], "tris=", st["triangles"])
                pg.evaluate("window.__sanctum.start()")
                time.sleep(0.6)
        print("ERRORS", json.dumps(errs[:8], ensure_ascii=False))
        b.close()
finally:
    srv.send_signal(signal.SIGTERM)
