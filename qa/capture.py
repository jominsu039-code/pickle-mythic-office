#!/usr/bin/env python3
"""qa/capture.py — 화면 캡처 (애니메이션 루프를 멈춘 뒤 찍어야 빈 화면이 안 나온다).

사용
  python3 qa/capture.py <태그> [넓이 높이] [x z] [pitch] [dist] [yaw]
    · x z       : 플레이어를 그 자리로 옮김 (월드 좌표)
    · pitch/dist: 카메라 각도·거리 (넣지 않으면 기본값)
"""
import json, os, subprocess, sys, time, signal
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
CHROME = "/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell"
os.environ["LD_LIBRARY_PATH"] = ":".join(["/workspace/.libs/lib", "/workspace/.libs/root/usr/lib/x86_64-linux-gnu", os.environ.get("LD_LIBRARY_PATH", "")])
PORT = 8841

tag = sys.argv[1] if len(sys.argv) > 1 else "shot"
W = int(sys.argv[2]) if len(sys.argv) > 2 else 1440
H = int(sys.argv[3]) if len(sys.argv) > 3 else 900
mx = sys.argv[4] if len(sys.argv) > 4 else None
mz = sys.argv[5] if len(sys.argv) > 5 else None
pitch = sys.argv[6] if len(sys.argv) > 6 else None
dist = sys.argv[7] if len(sys.argv) > 7 else None
yaw = sys.argv[8] if len(sys.argv) > 8 else None

srv = subprocess.Popen([sys.executable, "-m", "http.server", str(PORT), "--bind", "127.0.0.1"],
                       cwd=str(ROOT), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=CHROME, headless=True,
                              args=["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader",
                                    "--enable-unsafe-swiftshader", "--disable-gpu-sandbox"])
        ctx = b.new_context(viewport={"width": W, "height": H}, device_scale_factor=1, locale="ko-KR")
        pg = ctx.new_page()
        errs = []
        pg.on("pageerror", lambda e: errs.append(f"pageerror: {e}"))
        pg.on("console", lambda m: errs.append(f"{m.type}: {m.text}") if m.type == "error" else None)
        pg.goto(f"http://127.0.0.1:{PORT}/?v={int(time.time())}", wait_until="load", timeout=60000)
        pg.wait_for_function("window.__sanctum !== undefined", timeout=60000)
        time.sleep(5.5)
        setup = []
        if mx is not None and mz is not None:
            setup.append(f"__sanctum.move({mx}, {mz})")
        if pitch:
            setup.append(f"__sanctum.cam.pitch = {pitch}; __sanctum.cam.userZoomed = true")
        if dist:
            setup.append(f"__sanctum.cam.dist = {dist}; __sanctum.cam.userZoomed = true")
        if yaw:
            setup.append(f"__sanctum.cam.yaw = {yaw}; __sanctum.cam.userZoomed = true")
        if setup:
            pg.evaluate(";".join(setup))
            # 카메라 lerp 를 기다리지 않고 바로 목표 자리로 옮긴다 (소프트웨어 렌더는 프레임이 느리다)
            pg.evaluate("""() => {
              const S = window.__sanctum, c = S.chars.get('chairman');
              const d = S.cam, cp = Math.cos(d.pitch), sp = Math.sin(d.pitch);
              S.camera.position.set(c.pos.x + Math.sin(d.yaw) * cp * d.dist,
                                    c.pos.y + 2.2 + sp * d.dist,
                                    c.pos.z + Math.cos(d.yaw) * cp * d.dist);
              S.camera.lookAt(c.pos.x, c.pos.y + 2.2, c.pos.z);
            }""")
            time.sleep(1.6)
        st = pg.evaluate("window.__sanctum.stats()")
        try:
            print("GROUNDCOLOR", pg.evaluate("""() => {
              let out=null; window.__sanctum.scene.traverse(o=>{ if (!out && o.isMesh && o.material && o.material.color && o.geometry && o.geometry.type==='CylinderGeometry' && o.geometry.parameters.height<5 && o.geometry.parameters.radiusTop>10) out={c:o.material.color.getHexString(), env:o.material.envMapIntensity, rough:o.material.roughness, mat:o.material.type}; });
              return out; }"""))
        except Exception as e:
            print("GROUNDCOLOR err", e)
        print("STATS", json.dumps(st, ensure_ascii=False))
        pg.evaluate("window.__sanctum.stop()")
        time.sleep(0.8)
        out = ROOT / "qa" / "out" / f"{tag}_{W}x{H}.png"
        pg.screenshot(path=str(out), timeout=180000)
        print("FILE", out)
        for e in errs[:12]:
            print("LOG", e[:220])
        b.close()
finally:
    srv.send_signal(signal.SIGTERM)
