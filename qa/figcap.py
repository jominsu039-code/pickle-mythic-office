#!/usr/bin/env python3
"""qa/figcap.py — 아트토이 피규어 검수 컷 (figtest.html 캡처)

사용
  python3 qa/figcap.py <태그> [넓이 높이] [list=a,b,c] [row=5] [gap=1.2]
"""
import os, subprocess, sys, time, signal
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
CHROME = "/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell"
os.environ["LD_LIBRARY_PATH"] = ":".join(["/workspace/.libs/lib", "/workspace/.libs/root/usr/lib/x86_64-linux-gnu", os.environ.get("LD_LIBRARY_PATH", "")])
PORT = 8846

tag = sys.argv[1] if len(sys.argv) > 1 else "fig"
W = int(sys.argv[2]) if len(sys.argv) > 2 else 1600
H = int(sys.argv[3]) if len(sys.argv) > 3 else 700
q = "&".join(sys.argv[4:])

srv = subprocess.Popen([sys.executable, "-m", "http.server", str(PORT), "--bind", "127.0.0.1"],
                       cwd=str(ROOT), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=CHROME, headless=True,
                              args=["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader",
                                    "--enable-unsafe-swiftshader", "--disable-gpu-sandbox"])
        ctx = b.new_context(viewport={"width": W, "height": H}, device_scale_factor=1, locale="ko-KR")
        pg = ctx.new_page()
        errs = []
        pg.on("pageerror", lambda e: errs.append(f"pageerror: {e}"))
        pg.on("console", lambda m: errs.append(f"{m.type}: {m.text}") if m.type in ("error", "warning") else None)
        url = f"http://127.0.0.1:{PORT}/qa/figtest.html?v={int(time.time())}"
        if q:
            url += "&" + q
        else:
            url += "?dpr=1"
        pg.goto(url, wait_until="load", timeout=60000)
        pg.wait_for_function("window.__ready === true", timeout=90000, polling=250)
        time.sleep(1.2)
        pg.evaluate("window.__stop && window.__stop()")
        time.sleep(0.8)
        out = ROOT / "qa" / "out" / f"{tag}_{W}x{H}.png"
        pg.screenshot(path=str(out), timeout=180000)
        print("FILE", out)
        for e in errs[:10]:
            print("LOG", e[:240])
        b.close()
finally:
    srv.send_signal(signal.SIGTERM)
