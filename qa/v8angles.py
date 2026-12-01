#!/usr/bin/env python3
"""qa/v8angles.py — v8 구도 후보 캡처 (카메라 즉시 배치)."""
import os, subprocess, sys, time, json
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
CHROME = "/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell"
os.environ["LD_LIBRARY_PATH"] = ":".join(["/workspace/.libs/lib", "/workspace/.libs/root/usr/lib/x86_64-linux-gnu", os.environ.get("LD_LIBRARY_PATH", "")])
os.environ.setdefault("TMPDIR", "/workspace/.tmp/pw")
PORT = 8898
OUT = ROOT / "qa" / "out"
srv = subprocess.Popen([sys.executable, "-m", "http.server", str(PORT), "--bind", "127.0.0.1"], cwd=str(ROOT), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
args = ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader",
        "--disable-gpu-sandbox", "--disable-dev-shm-usage", "--renderer-process-limit=1"]
VIEWS = [
    ("a_default", 0, 12, 0.12, 0.40, 43),
    ("b_throne", 0, 2, 3.10, 0.36, 40),
    ("c_side", 22, 26, 2.30, 0.42, 44),
    ("d_wide", 0, 18, 0.30, 0.55, 95),
    ("e_arena", 0, 128, 0.20, 0.46, 52),
    ("f_overview", 0, 20, 0.10, 0.80, 210),
]
def once(pw):
    b = pw.chromium.launch(executable_path=CHROME, headless=True, args=args)
    ctx = b.new_context(viewport={"width": 780, "height": 360}, device_scale_factor=1, is_mobile=True, has_touch=True, locale="ko-KR")
    pg = ctx.new_page()
    pg.goto(f"http://127.0.0.1:{PORT}/index.html?noadapt=1&snap=1", wait_until="domcontentloaded")
    pg.wait_for_function("window.__sanctum && window.__sanctum.combat", timeout=60000)
    time.sleep(2)
    pg.evaluate("__sanctum.combat.despawnAll(); __sanctum.setQualityMode('high')")
    for name, x, z, yaw, pitch, dist in VIEWS:
        r = pg.evaluate(f"""() => {{ const S=__sanctum; S.cam.yaw={yaw}; S.cam.pitch={pitch}; S.cam.dist={dist};
          const ok=S.move({x},{z}); const p=S.snapCam(); S.snap(); S.probe(); return {{ok,p,probe:S.probe()}}; }}""")
        time.sleep(0.9)
        pg.screenshot(path=str(OUT / f"ang_{name}.png"), timeout=150000)
        print(name, r, flush=True)
    print("DRAW", pg.evaluate("__sanctum.drawInfo()"))
    b.close()
for i in range(3):
    try:
        with sync_playwright() as pw:
            once(pw)
        break
    except Exception as e:
        print("retry", i, str(e)[:150], flush=True); time.sleep(4)
srv.terminate()
