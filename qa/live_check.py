#!/usr/bin/env python3
"""qa/live_check.py — 라이브(GitHub Pages) 반영 확인.

  python3 qa/live_check.py [URL]
"""
import json, os, sys, time
from pathlib import Path
from playwright.sync_api import sync_playwright

CHROME = "/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell"
os.environ["LD_LIBRARY_PATH"] = ":".join(["/workspace/.libs/lib", "/workspace/.libs/root/usr/lib/x86_64-linux-gnu", os.environ.get("LD_LIBRARY_PATH", "")])
URL = sys.argv[1] if len(sys.argv) > 1 else "https://jominsu039-code.github.io/pickle-mythic-office/"
OUT = Path("/workspace/downloads")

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
  const joyStyle = getComputedStyle(document.getElementById('joy'));
  const src = [...document.querySelectorAll('script[type=module]')].map((s) => s.src).join(',');
  return {
    ready: true, chars: chars.length, attached,
    joy: joyStyle.display,
    joyRect: (() => { const r = document.getElementById('joy').getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width) }; })(),
    actionsDir: getComputedStyle(document.querySelector('.actions')).flexDirection,
    aspect: +S.camera.aspect.toFixed(3), fov: S.camera.fov,
    vw: innerWidth, vh: innerHeight,
    script: src,
    stats: S.stats(),
  };
}
"""

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROME, headless=True,
                          args=["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--disable-gpu-sandbox"])
    out = {}
    for tag, vp in (("live_land", (844, 390)), ("live_port", (390, 844))):
        ctx = b.new_context(viewport={"width": vp[0], "height": vp[1]}, device_scale_factor=1, is_mobile=True, has_touch=True, locale="ko-KR")
        pg = ctx.new_page()
        errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.on("console", lambda m: errs.append(f"console: {m.text}") if m.type == "error" else None)
        pg.goto(f"{URL}?v={int(time.time())}", wait_until="networkidle", timeout=90000)
        try:
            pg.wait_for_function("window.__sanctum && window.__sanctum.chars.size === 18", timeout=60000)
        except Exception as e:
            errs.append(f"wait: {e}")
        pg.wait_for_timeout(4500)
        res = pg.evaluate(CHECK)
        res["errors"] = errs[:8]
        shot = OUT / f"office_v5_{'landscape' if vp[0] > vp[1] else 'mobile'}.png"
        pg.evaluate("window.__sanctum && window.__sanctum.stop && window.__sanctum.stop()")
        pg.wait_for_timeout(300)
        pg.screenshot(path=str(shot), timeout=180000)
        res["shot"] = str(shot)
        out[tag] = res
        ctx.close()
    b.close()
print(json.dumps(out, ensure_ascii=False, indent=1))
