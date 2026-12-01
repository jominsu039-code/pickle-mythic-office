#!/usr/bin/env python3
"""qa/feet.py — 피규어 발밑 확인용 근접 컷 (가로/세로)."""
import json, os, subprocess, sys, time, signal
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
CHROME = "/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell"
os.environ["LD_LIBRARY_PATH"] = ":".join(["/workspace/.libs/lib", "/workspace/.libs/root/usr/lib/x86_64-linux-gnu", os.environ.get("LD_LIBRARY_PATH", "")])
PORT = 8816
BASE = f"http://127.0.0.1:{PORT}"
OUT = ROOT / "qa" / "out"

srv = subprocess.Popen([sys.executable, "-m", "http.server", str(PORT), "--bind", "127.0.0.1"], cwd=str(ROOT), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=CHROME, headless=True,
                              args=["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--disable-gpu-sandbox"])
        for tag, vp in (("feet_land", (844, 390)), ("feet_port", (390, 844))):
            ctx = b.new_context(viewport={"width": vp[0], "height": vp[1]}, device_scale_factor=1, is_mobile=True, has_touch=True, locale="ko-KR")
            pg = ctx.new_page()
            pg.goto(f"{BASE}/?v={int(time.time())}", wait_until="networkidle")
            pg.wait_for_timeout(6000)
            # 열린 광장 바닥으로 이동 후, 낮은 각도로 발밑을 본다
            pg.evaluate("""() => {
              const S = window.__sanctum;
              S.move(-8, 0);
              S.cam.dist = 7; S.cam.pitch = 0.30; S.cam.yaw = 0.9; S.cam.userZoomed = true;
            }""")
            pg.wait_for_timeout(2200)
            f = OUT / f"{tag}.png"
            pg.screenshot(path=str(f), timeout=180000)
            print("FILE", f)
            ctx.close()
        b.close()
finally:
    srv.send_signal(signal.SIGTERM)
