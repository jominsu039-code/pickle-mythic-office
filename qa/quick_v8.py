#!/usr/bin/env python3
"""빠른 스모크 — 콘솔 오류·품질 상태·스크린샷 1장."""
import os, subprocess, sys, time, json
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
CHROME = "/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell"
os.environ["LD_LIBRARY_PATH"] = ":".join(["/workspace/.libs/lib", "/workspace/.libs/root/usr/lib/x86_64-linux-gnu", os.environ.get("LD_LIBRARY_PATH", "")])
PORT = 8891
W, H = (int(sys.argv[1]), int(sys.argv[2])) if len(sys.argv) > 2 else (780, 360)
OUT = ROOT / "qa" / "out" / (sys.argv[3] if len(sys.argv) > 3 else "v8_smoke")
srv = subprocess.Popen([sys.executable, "-m", "http.server", str(PORT), "--bind", "127.0.0.1"], cwd=str(ROOT), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
errs, logs = [], []
try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=CHROME, headless=True, args=["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--disable-gpu-sandbox","--disable-dev-shm-usage","--renderer-process-limit=1","--no-zygote","--single-process"])
        ctx = b.new_context(viewport={"width": W, "height": H}, device_scale_factor=1, is_mobile=True, has_touch=True, locale="ko-KR")
        pg = ctx.new_page()
        pg.add_init_script("window.__errs=[];addEventListener('error',e=>window.__errs.push((e.message||'')+' @'+(e.filename||'')+':'+(e.lineno||'')));addEventListener('unhandledrejection',e=>window.__errs.push('REJ '+(e.reason&&e.reason.message||e.reason)));")
        pg.on("console", lambda m: (errs if m.type == "error" else logs).append(m.text[:300]))
        pg.on("pageerror", lambda e: errs.append("PAGEERROR " + str(e)[:300]))
        pg.goto(f"http://127.0.0.1:{PORT}/index.html?noadapt=1&lite=1", wait_until="domcontentloaded")
        try:
            pg.wait_for_function("window.__sanctum && window.__sanctum.stats", timeout=45000)
        except Exception:
            print("CONSOLE ERRORS:", json.dumps(errs, ensure_ascii=False))
            print("CONSOLE LOGS:", json.dumps(logs[-12:], ensure_ascii=False))
            raise
        time.sleep(3)
        a = pg.evaluate("({drawn:window.__sanctum.diag().drawn, calls:window.__sanctum.stats().drawCalls, errs:window.__errs})")
        time.sleep(2)
        b2 = pg.evaluate("({drawn:window.__sanctum.diag().drawn, calls:window.__sanctum.stats().drawCalls, errs:window.__errs})")
        q = pg.evaluate("window.__sanctum.quality()")
        st = pg.evaluate("window.__sanctum.stats()")
        print(json.dumps({"a": a, "b": b2, "quality": q, "stats": st}, ensure_ascii=False, indent=1))
        OUT.parent.mkdir(parents=True, exist_ok=True)
        pg.evaluate("window.__sanctum.snap()")
        time.sleep(1.0)
        pg.screenshot(path=str(OUT) + ".png", timeout=120000)
        print("shot:", str(OUT) + ".png")
    print("ERRORS:", json.dumps(errs, ensure_ascii=False))
    print("LOGS:", json.dumps(logs[-8:], ensure_ascii=False))
finally:
    srv.terminate()
