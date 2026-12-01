#!/usr/bin/env python3
"""qa/runtime_v8.py — v8 런타임 측정: 기본 시점 드로우콜 + 자율 전투 처치/레벨."""
import os, subprocess, sys, time, json
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
CHROME = "/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell"
os.environ["LD_LIBRARY_PATH"] = ":".join(["/workspace/.libs/lib", "/workspace/.libs/root/usr/lib/x86_64-linux-gnu", os.environ.get("LD_LIBRARY_PATH", "")])
os.environ.setdefault("TMPDIR", "/workspace/.tmp/pw")
PORT = 8904
srv = subprocess.Popen([sys.executable, "-m", "http.server", str(PORT), "--bind", "127.0.0.1"], cwd=str(ROOT), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
args = ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader",
        "--disable-gpu-sandbox", "--disable-dev-shm-usage", "--renderer-process-limit=1"]

def once(pw):
    b = pw.chromium.launch(executable_path=CHROME, headless=True, args=args)
    ctx = b.new_context(viewport={"width": 780, "height": 360}, device_scale_factor=1, is_mobile=True, has_touch=True, locale="ko-KR")
    pg = ctx.new_page()
    pg.goto(f"http://127.0.0.1:{PORT}/index.html?noadapt=1&snap=1", wait_until="domcontentloaded")
    pg.wait_for_function("window.__sanctum && window.__sanctum.combat", timeout=60000)
    time.sleep(3)
    out = pg.evaluate("""() => {
      const S = window.__sanctum;
      S.combat.despawnAll();
      S.move(0, 12); S.cam.yaw = 0.12; S.cam.pitch = 0.40; S.cam.dist = 43; S.snapCam();
      S.refresh();
      const di = S.drawInfo();
      const st = S.stats();
      S.combat.spawnWave('sun', 6);
      const c1 = S.combat.sim(12);
      const lv = Math.max(...Object.values(c1.levels), c1.player.lv);
      return { chars: st.chars, planets: st.planets, bridges: st.bridges, facilities: st.facilities,
               terraces: st.terraces, drawCalls: di.calls, triangles: di.triangles, textures: di.textures,
               combatKills: c1.kills, maxLevel: lv, levels: c1.levels, playerLv: c1.player.lv };
    }""")
    print(json.dumps(out, ensure_ascii=False, indent=1))
    (ROOT / "qa" / "runtime.json").write_text(json.dumps(out, ensure_ascii=False))
    print("quality", json.dumps(pg.evaluate("__sanctum.quality()"), ensure_ascii=False)[:300])
    b.close()

for i in range(4):
    try:
        with sync_playwright() as pw:
            once(pw)
        break
    except Exception as e:
        print("retry", i, str(e)[:160], flush=True); time.sleep(4)
srv.terminate()
