#!/usr/bin/env python3
"""qa/quick_check.py — 로드 후 콘솔 오류와 상태를 출력한다 (빠른 반복용)."""
import json, os, subprocess, sys, time, signal
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
CHROME = "/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell"
os.environ["LD_LIBRARY_PATH"] = ":".join(["/workspace/.libs/lib", "/workspace/.libs/root/usr/lib/x86_64-linux-gnu", os.environ.get("LD_LIBRARY_PATH", "")])
PORT = 8821
BASE = f"http://127.0.0.1:{PORT}"
W = int(sys.argv[1]) if len(sys.argv) > 1 else 1440
H = int(sys.argv[2]) if len(sys.argv) > 2 else 900
OUT = sys.argv[3] if len(sys.argv) > 3 else ""

srv = subprocess.Popen([sys.executable, "-m", "http.server", str(PORT), "--bind", "127.0.0.1"], cwd=str(ROOT), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=CHROME, headless=True,
                              args=["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--disable-gpu-sandbox"])
        ctx = b.new_context(viewport={"width": W, "height": H}, device_scale_factor=1, locale="ko-KR")
        pg = ctx.new_page()
        logs = []
        pg.on("console", lambda m: logs.append(f"{m.type}: {m.text}"))
        pg.on("pageerror", lambda e: logs.append(f"pageerror: {e}"))
        pg.goto(f"{BASE}/?v={int(time.time())}", wait_until="networkidle")
        pg.wait_for_timeout(6500)
        try:
            st = pg.evaluate("window.__sanctum ? window.__sanctum.stats() : null")
        except Exception as e:
            st = f"stats error {e}"
        print("STATS", json.dumps(st, ensure_ascii=False))
        for l in logs[:24]:
            print("LOG", l)
        if OUT:
            pg.screenshot(path=OUT, timeout=120000)
            print("FILE", OUT)
        b.close()
finally:
    srv.send_signal(signal.SIGTERM)
