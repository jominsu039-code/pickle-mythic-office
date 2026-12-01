#!/usr/bin/env python3
"""qa/capture_live.py — 라이브 Pages 화면 캡처.

사용: python3 qa/capture_live.py <출력경로> <넓이> <높이> [--url URL] [--pitch p --dist d --x X --z Z]
"""
import json, os, sys, time
from pathlib import Path
from playwright.sync_api import sync_playwright

CHROME = "/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell"
os.environ["LD_LIBRARY_PATH"] = ":".join(["/workspace/.libs/lib", "/workspace/.libs/root/usr/lib/x86_64-linux-gnu", os.environ.get("LD_LIBRARY_PATH", "")])

out = Path(sys.argv[1])
W, H = int(sys.argv[2]), int(sys.argv[3])
args = sys.argv[4:]
URL = "https://jominsu039-code.github.io/pickle-mythic-office/"
opts = {}
i = 0
while i < len(args):
    if args[i] == "--url":
        URL = args[i + 1]; i += 2
    elif args[i].startswith("--"):
        opts[args[i][2:]] = args[i + 1]; i += 2
    else:
        i += 1

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROME, headless=True,
                          args=["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader",
                                "--enable-unsafe-swiftshader", "--disable-gpu-sandbox"])
    ctx = b.new_context(viewport={"width": W, "height": H}, device_scale_factor=1, locale="ko-KR",
                        is_mobile=H > W, has_touch=H > W)
    pg = ctx.new_page()
    errs = []
    pg.on("pageerror", lambda e: errs.append(f"pageerror: {e}"))
    pg.on("console", lambda m: errs.append(f"{m.type}: {m.text}") if m.type == "error" else None)
    pg.goto(URL + f"?v={int(time.time())}", wait_until="load", timeout=90000)
    pg.wait_for_function("window.__sanctum !== undefined", timeout=90000)
    time.sleep(6.0)
    js = []
    if "x" in opts and "z" in opts:
        js.append(f"__sanctum.move({opts['x']}, {opts['z']})")
    if "pitch" in opts:
        js.append(f"__sanctum.cam.pitch={opts['pitch']}; __sanctum.cam.userZoomed=true")
    if "dist" in opts:
        js.append(f"__sanctum.cam.dist={opts['dist']}; __sanctum.cam.userZoomed=true")
    if "yaw" in opts:
        js.append(f"__sanctum.cam.yaw={opts['yaw']}; __sanctum.cam.userZoomed=true")
    if js:
        pg.evaluate(";".join(js))
        pg.evaluate("""() => {
          const S = window.__sanctum, c = S.chars.get('chairman');
          const d = S.cam, cp = Math.cos(d.pitch), sp = Math.sin(d.pitch);
          S.camera.position.set(c.pos.x + Math.sin(d.yaw) * cp * d.dist,
                                c.pos.y + 2.2 + sp * d.dist,
                                c.pos.z + Math.cos(d.yaw) * cp * d.dist);
          S.camera.lookAt(c.pos.x, c.pos.y + 2.2, c.pos.z);
        }""")
        time.sleep(1.5)
    print("STATS", json.dumps(pg.evaluate("window.__sanctum.stats()"), ensure_ascii=False))
    print("VERSION", pg.evaluate("document.querySelector('script[type=module]').src"))
    pg.evaluate("window.__sanctum.stop()")
    time.sleep(0.9)
    out.parent.mkdir(parents=True, exist_ok=True)
    pg.screenshot(path=str(out), timeout=180000)
    print("FILE", out)
    for e in errs[:10]:
        print("LOG", e[:200])
    b.close()
