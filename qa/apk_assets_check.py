#!/usr/bin/env python3
"""APK 에 내장된 웹 자산(assets/www)을 그대로 띄워 v5 동작을 확인한다."""
import functools, http.server, json, os, socketserver, threading, time
from pathlib import Path
from playwright.sync_api import sync_playwright

WWW = Path("/workspace/work/creator_sanctum_3d/android/app/src/main/assets/www")
CHROME = "/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell"
os.environ["LD_LIBRARY_PATH"] = ":".join(["/workspace/.libs/lib", "/workspace/.libs/root/usr/lib/x86_64-linux-gnu", os.environ.get("LD_LIBRARY_PATH", "")])
PORT = 8821

handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(WWW))
srv = socketserver.TCPServer(("127.0.0.1", PORT), handler)
srv.allow_reuse_address = True
threading.Thread(target=srv.serve_forever, daemon=True).start()
time.sleep(0.5)

CHECK = r"""
() => {
  const S = window.__sanctum;
  if (!S) return { ready: false };
  const chars = [...S.chars.values()];
  const T = S.THREE, box = new T.Box3(), v = new T.Vector3();
  S.scene.updateMatrixWorld(true);
  let attached = 0;
  for (const c of chars) c.root.traverse((o) => {
    if (!o.isMesh || !o.geometry) return;
    if (!/Ring|Circle|Cylinder|Torus/.test(o.geometry.type)) return;
    box.setFromObject(o); const h = box.max.y - box.min.y;
    o.getWorldPosition(v);
    if (h < 0.9 && v.y - c.pos.y < c.h * 0.14) attached++;
  });
  return { ready: true, chars: chars.length, attached,
           joy: getComputedStyle(document.getElementById('joy')).display,
           actions: getComputedStyle(document.querySelector('.actions')).flexDirection,
           aspect: +S.camera.aspect.toFixed(3), fov: S.camera.fov,
           drawCalls: S.stats().drawCalls };
}
"""

res = {}
try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=CHROME, headless=True,
                              args=["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--disable-gpu-sandbox"])
        for tag, vp in (("landscape", (844, 390)), ("portrait", (390, 844))):
            ctx = b.new_context(viewport={"width": vp[0], "height": vp[1]}, device_scale_factor=1,
                                is_mobile=True, has_touch=True, locale="ko-KR")
            pg = ctx.new_page()
            errs = []
            pg.on("pageerror", lambda e: errs.append(str(e)))
            pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
            pg.goto(f"http://127.0.0.1:{PORT}/index.html?v={int(time.time())}", wait_until="networkidle", timeout=90000)
            pg.wait_for_function("window.__sanctum && window.__sanctum.chars.size === 18", timeout=60000)
            pg.wait_for_timeout(4000)
            r = pg.evaluate(CHECK)
            r["errors"] = errs[:6]
            res[tag] = r
            ctx.close()
        b.close()
finally:
    srv.shutdown()
print(json.dumps(res, ensure_ascii=False, indent=1))
