#!/usr/bin/env python3
"""qa/profile_scene.py — 씬 구성물의 삼각형·메시 수를 무거운 순으로 덤프한다.

사용: python3 qa/profile_scene.py
"""
import json, os, subprocess, sys, time, signal
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
CHROME = "/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell"
os.environ["LD_LIBRARY_PATH"] = ":".join(["/workspace/.libs/lib", "/workspace/.libs/root/usr/lib/x86_64-linux-gnu", os.environ.get("LD_LIBRARY_PATH", "")])
PORT = 8819
BASE = f"http://127.0.0.1:{PORT}"

srv = subprocess.Popen([sys.executable, "-m", "http.server", str(PORT), "--bind", "127.0.0.1"], cwd=str(ROOT), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
JS = r"""
() => {
  const S = window.__sanctum; const scene = S.scene; const THREE = S.THREE;
  const rows = []; let meshes = 0; let tris = 0;
  const label = (o) => {
    const p = [];
    let n = o;
    for (let i = 0; i < 6 && n; i++) { p.push(n.name || n.type); n = n.parent; }
    return p.join('<');
  };
  scene.traverse((o) => {
    if (!o.isMesh && !o.isPoints && !o.isLine) return;
    if (!o.visible) return;
    meshes++;
    const g = o.geometry;
    let t = 0;
    if (g) {
      const idx = g.index ? g.index.count : (g.attributes.position ? g.attributes.position.count : 0);
      t = Math.floor(idx / 3);
    }
    tris += t;
    rows.push({ t, type: o.type, mat: o.material && (o.material.type || '') + (o.material.transparent ? '*' : ''), label: label(o), cast: !!o.castShadow });
  });
  rows.sort((a, b) => b.t - a.t);
  const shadowCasters = rows.filter(r => r.cast).length;
  return { meshes, tris, shadowCasters, top: rows.slice(0, 26), byType: rows.reduce((m, r) => { m[r.type] = (m[r.type] || 0) + 1; return m; }, {}), stats: S.stats() };
}
"""
try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=CHROME, headless=True,
                              args=["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--disable-gpu-sandbox"])
        ctx = b.new_context(viewport={"width": 1440, "height": 900}, device_scale_factor=1, locale="ko-KR")
        pg = ctx.new_page()
        pg.goto(f"{BASE}/?v={int(time.time())}", wait_until="networkidle")
        pg.wait_for_timeout(6000)
        out = pg.evaluate(JS)
        print(json.dumps(out, ensure_ascii=False, indent=1))
        b.close()
finally:
    srv.send_signal(signal.SIGTERM)
