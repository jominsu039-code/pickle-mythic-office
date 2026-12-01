#!/usr/bin/env python3
"""걸을 수 있는 넓은 자리를 찾아 출력한다 (검증 스크립트용 좌표 탐색)."""
import json, os, subprocess, sys, time, signal
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
CHROME = "/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell"
os.environ["LD_LIBRARY_PATH"] = ":".join(["/workspace/.libs/lib", "/workspace/.libs/root/usr/lib/x86_64-linux-gnu", os.environ.get("LD_LIBRARY_PATH", "")])
PORT = 8815
BASE = f"http://127.0.0.1:{PORT}"
GRID = r"""
() => {
  const S = window.__sanctum, me = S.chars.get('chairman');
  const out = [];
  for (let x = -40; x <= 40; x += 4) for (let z = -40; z <= 40; z += 4) {
    const ok = S.move(x, z);
    if (!ok) continue;
    // 사방 3유닛이 모두 걸을 수 있는지
    const p0 = { x: me.pos.x, z: me.pos.z };
    let free = 0;
    for (const [dx, dz] of [[3,0],[-3,0],[0,3],[0,-3]]) { const g = S.move(x+dx, z+dz); if (g) free++; S.move(p0.x, p0.z); }
    if (free === 4) out.push({ x, z, alt: me.pos.y });
  }
  return out.slice(0, 30);
}
"""
srv = subprocess.Popen([sys.executable, "-m", "http.server", str(PORT), "--bind", "127.0.0.1"], cwd=str(ROOT), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=CHROME, headless=True,
                              args=["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--disable-gpu-sandbox"])
        pg = b.new_page(viewport={"width": 500, "height": 400})
        pg.goto(f"{BASE}/?v={int(time.time())}", wait_until="networkidle")
        pg.wait_for_timeout(5500)
        print(json.dumps(pg.evaluate(GRID), ensure_ascii=False))
        b.close()
finally:
    srv.send_signal(signal.SIGTERM)
