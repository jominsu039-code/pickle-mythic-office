#!/usr/bin/env python3
"""qa/perf_probe.py — 프레임 시간을 항목별로 나눠 잰다 (swiftshader 기준)."""
import json, os, subprocess, sys, time, signal
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
CHROME = "/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell"
os.environ["LD_LIBRARY_PATH"] = ":".join(["/workspace/.libs/lib", "/workspace/.libs/root/usr/lib/x86_64-linux-gnu", os.environ.get("LD_LIBRARY_PATH", "")])
PORT = 8832

DIRECT = r"""
() => {
  const S = window.__sanctum;
  S.renderer.setAnimationLoop(null);
  S.renderer.render(S.scene, S.camera);           // warmup
  const t0 = performance.now();
  for (let i = 0; i < 5; i++) S.renderer.render(S.scene, S.camera);
  return +((performance.now() - t0) / 5).toFixed(0);
}
"""
FRAME = r"""
() => new Promise((r) => {
  let n = 0; const t0 = performance.now();
  const f = () => { if (++n < 10) requestAnimationFrame(f); else r(+((performance.now() - t0) / 10).toFixed(0)); };
  requestAnimationFrame(f);
})
"""

srv = subprocess.Popen([sys.executable, "-m", "http.server", str(PORT), "--bind", "127.0.0.1"], cwd=str(ROOT), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=CHROME, headless=True,
                              args=["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--disable-gpu-sandbox"])
        pg = b.new_page(viewport={"width": 900, "height": 600})
        pg.goto(f"http://127.0.0.1:{PORT}/?v=3", wait_until="load", timeout=60000)
        time.sleep(6)
        print("stats", json.dumps(pg.evaluate("window.__sanctum.stats()"), ensure_ascii=False))
        print("composer frame      ", pg.evaluate(FRAME), "ms")
        print("direct render       ", pg.evaluate(DIRECT), "ms")
        pg.evaluate("window.__sanctum.renderer.shadowMap.enabled=false")
        print("direct, shadows off ", pg.evaluate(DIRECT), "ms")
        pg.evaluate("(() => { const S=window.__sanctum; for (const c of S.chars.values()) { c.root.visible=false; } })()")
        print("direct, no figures  ", pg.evaluate(DIRECT), "ms")
        pg.evaluate("(() => { const S=window.__sanctum; S.scene.traverse(o=>{ if(o.isLight && o.type==='PointLight') o.visible=false; }); })()")
        print("direct, no pointlt  ", pg.evaluate(DIRECT), "ms")
        pg.evaluate("(() => { const S=window.__sanctum; S.scene.environment=null; S.scene.traverse(o=>{ if(o.material) o.material.needsUpdate=true; }); })()")
        print("direct, no envmap   ", pg.evaluate(DIRECT), "ms")
        b.close()
finally:
    srv.send_signal(signal.SIGTERM)
