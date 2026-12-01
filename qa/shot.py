#!/usr/bin/env python3
"""qa/shot.py — 창조자의 성소 3D 검수 스크린샷 (headless chromium)

사용
  python3 qa/shot.py fig            # 피규어 시트
  python3 qa/shot.py live           # 실제 index.html 모바일/데스크톱
"""
import sys, json, subprocess, time, os, signal
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
CHROME = "/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell"
os.environ["LD_LIBRARY_PATH"] = ":".join([
    "/workspace/.libs/lib",
    "/workspace/.libs/root/usr/lib/x86_64-linux-gnu",
    os.environ.get("LD_LIBRARY_PATH", ""),
])
PORT = 8807
BASE = f"http://127.0.0.1:{PORT}"


def serve():
    return subprocess.Popen(
        [sys.executable, "-m", "http.server", str(PORT), "--bind", "127.0.0.1"],
        cwd=str(ROOT), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
    )


def fig_shots(out_dir: Path):
    out_dir.mkdir(parents=True, exist_ok=True)
    stamp = time.strftime("%H%M%S")
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=CHROME, headless=True,
                              args=["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader",
                                    "--enable-unsafe-swiftshader", "--disable-gpu-sandbox"])
        pg = b.new_page(viewport={"width": 1500, "height": 620}, device_scale_factor=1)
        errs = []
        pg.on("console", lambda m: errs.append(f"{m.type}: {m.text}") if m.type in ("error", "warning") else None)
        pg.on("pageerror", lambda e: errs.append(f"pageerror: {e}"))
        for name, q in (("figs_10", ""), ("figs_closeup", "?list=chairman,raphael,sudaeng,pally&row=4")):
            pg.goto(f"{BASE}/qa/figtest.html{q}", wait_until="networkidle")
            pg.wait_for_function("window.__ready === true", timeout=60000)
            pg.evaluate("window.__stop()")
            pg.wait_for_timeout(250)
            pg.screenshot(path=str(out_dir / f"{name}_{stamp}.png"), timeout=120000)
            print(name, json.dumps(pg.evaluate("window.__stats()"), ensure_ascii=False))
            print("FILE", out_dir / f"{name}_{stamp}.png")
        for e in errs[:20]:
            print("LOG", e)
        b.close()


def live_shots(out_dir: Path, url: str | None = None):
    out_dir.mkdir(parents=True, exist_ok=True)
    base = url or BASE
    stamp = time.strftime("%H%M%S")
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=CHROME, headless=True,
                              args=["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader",
                                    "--enable-unsafe-swiftshader", "--disable-gpu-sandbox"])
        errs = []
        for tag, vp, dsf, mobile in (("mobile", (390, 844), 2, True), ("desktop", (1440, 900), 1, False)):
            c = b.new_context(viewport={"width": vp[0], "height": vp[1]}, device_scale_factor=dsf,
                              is_mobile=mobile, has_touch=mobile, locale="ko-KR")
            pg = c.new_page()
            pg.on("pageerror", lambda e: errs.append(f"pageerror: {e}"))
            pg.on("console", lambda m: errs.append(f"{m.type}: {m.text}") if m.type == "error" else None)
            pg.goto(f"{base}/?v={int(time.time())}", wait_until="networkidle")
            pg.wait_for_timeout(5200)
            try:
                print(tag, json.dumps(pg.evaluate("window.__sanctum.stats()"), ensure_ascii=False))
                pg.evaluate("window.__sanctum && window.__sanctum.stop && window.__sanctum.stop()")
            except Exception:
                pass
            pg.wait_for_timeout(300)
            pg.screenshot(path=str(out_dir / f"live_{tag}_{stamp}.png"), timeout=180000)
            print("FILE", out_dir / f"live_{tag}_{stamp}.png")
            c.close()
        for e in errs[:20]:
            print("LOG", e)
        b.close()


if __name__ == "__main__":
    mode = sys.argv[1] if len(sys.argv) > 1 else "fig"
    out = Path(sys.argv[2]) if len(sys.argv) > 2 else ROOT / "qa" / "out"
    srv = serve()
    time.sleep(1.0)
    try:
        if mode == "fig":
            fig_shots(out)
        else:
            live_shots(out, sys.argv[3] if len(sys.argv) > 3 else None)
    finally:
        srv.send_signal(signal.SIGTERM)
