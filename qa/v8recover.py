#!/usr/bin/env python3
"""qa/v8recover.py — 컨텍스트 소실 후 자동 복구를 15초까지 관찰."""
import os, subprocess, sys, time, json
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT = Path(__file__).resolve().parent.parent
CHROME = "/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell"
os.environ["LD_LIBRARY_PATH"] = ":".join(["/workspace/.libs/lib", "/workspace/.libs/root/usr/lib/x86_64-linux-gnu", os.environ.get("LD_LIBRARY_PATH", "")])
os.environ.setdefault("TMPDIR", "/workspace/.tmp/pw")
PORT = 8905
UA = ("Mozilla/5.0 (Linux; Android 14; SM-A155N Build/UP1A.231005.007; wv) AppleWebKit/537.36 "
      "(KHTML, like Gecko) Version/4.0 Chrome/131.0.6778.135 Mobile Safari/537.36 CreatorSanctumApp/1.0")
srv = subprocess.Popen([sys.executable, "-m", "http.server", str(PORT), "--bind", "127.0.0.1"], cwd=str(ROOT), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
args = ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader",
        "--disable-gpu-sandbox", "--disable-dev-shm-usage", "--renderer-process-limit=1"]
try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=CHROME, headless=True, args=args)
        ctx = b.new_context(viewport={"width": 780, "height": 360}, device_scale_factor=1, is_mobile=True, has_touch=True, locale="ko-KR", user_agent=UA)
        pg = ctx.new_page()
        errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)[:200]))
        pg.goto(f"http://127.0.0.1:{PORT}/?noadapt=0&snap=1&rec={int(time.time())}", wait_until="domcontentloaded")
        pg.wait_for_function("window.__sanctum !== undefined", timeout=60000)
        time.sleep(4)
        print("before", pg.evaluate("__sanctum.quality()")["lost"], flush=True)
        pg.evaluate("""() => { const c = document.querySelector('#scene'); const gl = c.getContext('webgl2');
            const e = gl.getExtension('WEBGL_lose_context'); if (e) e.loseContext(); }""")
        for i in range(12):
            time.sleep(1.4)
            q = pg.evaluate("({lost:__sanctum.quality().lost, restored:__sanctum.quality().restored, drawn:__sanctum.diag().drawn, stage:__sanctum.quality().stage, ctxLost:(()=>{try{return __sanctum.renderer.getContext().isContextLost()}catch(e){return 'err'}})()})")
            print(i, q, flush=True)
            if q["ctxLost"] is False and q["drawn"] > 100:
                break
        pg.evaluate("__sanctum.snap(); __sanctum.probe()")
        time.sleep(1)
        pg.screenshot(path=str(ROOT / "qa/out/v8_recovered.png"), timeout=150000)
        r = subprocess.run([sys.executable, "-c",
            "from PIL import Image;import sys;im=Image.open(sys.argv[1]).convert('RGB');w,h=im.size;"
            "b=im.crop((int(w*.2),int(h*.25),int(w*.8),int(h*.8)));px=list(b.getdata());"
            "print(int(sum(sum(q)//3 for q in px)/len(px)), sum(1 for q in px if sum(q)//3>24)*100//len(px))",
            str(ROOT / "qa/out/v8_recovered.png")], capture_output=True, text=True)
        print("BRIGHT", r.stdout.strip(), "ERR", errs[:3])
        b.close()
finally:
    srv.terminate()
