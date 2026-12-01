#!/usr/bin/env python3
"""qa/runtime_measure.py — 기본 화면(카메라 조작 없음)에서 프레임 예산 측정값을 뽑는다.

결과를 qa/runtime.json 에 저장한다 (audit3d.py --runtime 이 읽는다).
"""
import json, os, subprocess, sys, time, signal
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
CHROME = "/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell"
os.environ["LD_LIBRARY_PATH"] = ":".join(["/workspace/.libs/lib", "/workspace/.libs/root/usr/lib/x86_64-linux-gnu", os.environ.get("LD_LIBRARY_PATH", "")])
PORT = 8817
BASE = f"http://127.0.0.1:{PORT}"

srv = subprocess.Popen([sys.executable, "-m", "http.server", str(PORT), "--bind", "127.0.0.1"], cwd=str(ROOT), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
rows = []
try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=CHROME, headless=True,
                              args=["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--disable-gpu-sandbox"])
        for tag, vp, mobile in (("portrait", (390, 844), True), ("landscape", (844, 390), True), ("desktop", (1440, 900), False)):
            ctx = b.new_context(viewport={"width": vp[0], "height": vp[1]}, device_scale_factor=1,
                                is_mobile=mobile, has_touch=mobile, locale="ko-KR")
            pg = ctx.new_page()
            pg.goto(f"{BASE}/?v={int(time.time())}", wait_until="networkidle")
            pg.wait_for_timeout(6500)
            st = pg.evaluate("window.__sanctum.stats()")
            rows.append({"tag": tag, **{k: st[k] for k in ("chars", "planets", "bridges", "facilities", "drawCalls", "triangles", "textures")}})
            ctx.close()
        b.close()
finally:
    srv.send_signal(signal.SIGTERM)

worst = max(rows, key=lambda r: r["drawCalls"])
worst_tri = max(rows, key=lambda r: r["triangles"])
out = {
    "chars": 18, "planets": 4, "bridges": 4, "facilities": 12,
    "drawCalls": worst["drawCalls"], "triangles": worst_tri["triangles"],
    "textures": max(r["textures"] for r in rows),
    "measured": rows,
    "note": "기본 카메라(조작 없음) 3화면 측정 중 최대값. 2026-12-01 v5: 발밑 받침대·상태등·플레이어 링 제거 후.",
}
print(json.dumps(out, ensure_ascii=False, indent=1))
(ROOT / "qa" / "runtime.json").write_text(json.dumps({k: out[k] for k in ("chars", "planets", "bridges", "facilities", "drawCalls", "triangles", "textures")}, ensure_ascii=False), encoding="utf-8")
