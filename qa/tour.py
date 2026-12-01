#!/usr/bin/env python3
"""qa/tour.py — 4개 행성을 돌며 근접 스크린샷을 찍는다."""
import json, sys, time, signal
from pathlib import Path
import os
sys.path.insert(0, "/workspace/work/pickle-mythic-office/qa")
from shot import serve, BASE, CHROME
from playwright.sync_api import sync_playwright

OUT = Path(sys.argv[1] if len(sys.argv) > 1 else "/workspace/work/pickle-mythic-office/qa/out")
OUT.mkdir(parents=True, exist_ok=True)
STAMP = time.strftime("%H%M%S")

SPOTS = [
    ("sun", 0, 8),
    ("knights", -48, -4),
    ("art", 46, -2),
    ("spirit", 2, -64),
]

srv = serve()
time.sleep(1.0)
try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=CHROME, headless=True,
                              args=["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader",
                                    "--enable-unsafe-swiftshader", "--disable-gpu-sandbox"])
        ctx = b.new_context(viewport={"width": 900, "height": 1300}, device_scale_factor=1)
        pg = ctx.new_page()
        errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.goto(f"{BASE}/?v={int(time.time())}", wait_until="networkidle")
        pg.wait_for_timeout(6000)
        for name, x, z in SPOTS:
            pg.evaluate("([x, z]) => window.__sanctum.move(x, z)", [x, z])
            pg.wait_for_timeout(2600)
            pg.evaluate("window.__sanctum.stop()")
            pg.wait_for_timeout(250)
            f = OUT / f"tour_{name}_{STAMP}.png"
            pg.screenshot(path=str(f), timeout=120000)
            print("FILE", f, pg.evaluate("window.__sanctum.stats()")["drawCalls"])
            pg.evaluate("window.__sanctum.start && window.__sanctum.start()")
        for e in errs[:10]:
            print("ERR", e)
        b.close()
finally:
    srv.send_signal(signal.SIGTERM)
