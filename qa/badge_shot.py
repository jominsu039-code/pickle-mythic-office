#!/usr/bin/env python3
"""조형술사 행성(Pally 5명) 근처로 가서 호기 배지(상태 색) 확인 컷을 찍는다."""
import functools, http.server, json, os, socketserver, threading, time
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path("/workspace/work/pickle-mythic-office")
CHROME = "/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell"
os.environ["LD_LIBRARY_PATH"] = ":".join(["/workspace/.libs/lib", "/workspace/.libs/root/usr/lib/x86_64-linux-gnu", os.environ.get("LD_LIBRARY_PATH", "")])
PORT = 8822

handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(ROOT))
srv = socketserver.TCPServer(("127.0.0.1", PORT), handler)
threading.Thread(target=srv.serve_forever, daemon=True).start()
time.sleep(0.5)

try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=CHROME, headless=True,
                              args=["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--disable-gpu-sandbox"])
        ctx = b.new_context(viewport={"width": 844, "height": 390}, device_scale_factor=2, is_mobile=True, has_touch=True, locale="ko-KR")
        pg = ctx.new_page()
        pg.goto(f"http://127.0.0.1:{PORT}/index.html?v={int(time.time())}", wait_until="networkidle", timeout=90000)
        pg.wait_for_function("window.__sanctum && window.__sanctum.chars.size === 18", timeout=60000)
        pg.wait_for_timeout(3500)
        info = pg.evaluate("""() => {
          const S = window.__sanctum;
          let sprites = 0;
          S.scene.traverse((o) => { if (o.isSprite) sprites++; });
          // 조형술사 행성에 있는 피규어 위치로 순간이동
          const pall = [...S.chars.values()].filter((c) => c.def.id.startsWith('pally'));
          const p0 = pall[0].pos;
          S.move(p0.x + 4, p0.z + 6);
          S.cam.dist = 12; S.cam.pitch = 0.34; S.cam.yaw = 2.5; S.cam.userZoomed = true;
          return { sprites, pall: pall.map((c) => [c.def.id, +c.pos.x.toFixed(1), +c.pos.z.toFixed(1)]) };
        }""")
        pg.wait_for_timeout(2500)
        f = ROOT / "qa" / "out" / "v5_badges_land.png"
        pg.screenshot(path=str(f), timeout=180000)
        print(json.dumps({"info": info, "file": str(f)}, ensure_ascii=False))
        ctx.close()
        b.close()
finally:
    srv.shutdown()
