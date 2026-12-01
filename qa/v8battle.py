#!/usr/bin/env python3
"""qa/v8battle.py — v8 자율 전투·레벨업·공격 이펙트 실측 (브라우저 재시도 포함).

  python3 qa/v8battle.py <tag>
결과: qa/out/<tag>_*.png + 콘솔 JSON
"""
import os, subprocess, sys, time, json
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
CHROME = "/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell"
os.environ["LD_LIBRARY_PATH"] = ":".join(["/workspace/.libs/lib", "/workspace/.libs/root/usr/lib/x86_64-linux-gnu", os.environ.get("LD_LIBRARY_PATH", "")])
PORT = 8896
TAG = sys.argv[1] if len(sys.argv) > 1 else "v8"
OUT = ROOT / "qa" / "out"
OUT.mkdir(parents=True, exist_ok=True)

srv = subprocess.Popen([sys.executable, "-m", "http.server", str(PORT), "--bind", "127.0.0.1"], cwd=str(ROOT), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
args = ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader",
        "--disable-gpu-sandbox", "--disable-dev-shm-usage", "--renderer-process-limit=1"]

def run_once(pw):
    errs = []
    b = pw.chromium.launch(executable_path=CHROME, headless=True, args=args)
    ctx = b.new_context(viewport={"width": 780, "height": 360}, device_scale_factor=1,
                        is_mobile=True, has_touch=True, locale="ko-KR")
    pg = ctx.new_page()
    pg.on("console", lambda m: errs.append(m.text[:200]) if m.type == "error" else None)
    pg.on("pageerror", lambda e: errs.append("PAGEERROR " + str(e)[:200]))
    pg.goto(f"http://127.0.0.1:{PORT}/index.html?noadapt=1&lite=1", wait_until="domcontentloaded")
    pg.wait_for_function("window.__sanctum && window.__sanctum.combat", timeout=60000)
    time.sleep(2)

    def snap(name):
        pg.evaluate("window.__sanctum.snap()")
        time.sleep(0.8)
        pg.screenshot(path=str(OUT / f"{TAG}_{name}.png"), timeout=120000)

    # 1) 창조자 주위에 적 5마리 소환 → 12초 자율 전투
    info = pg.evaluate("""() => {
      const S = window.__sanctum;
      S.cam.dist = 30; S.cam.pitch = 0.42;
      const ids = S.combat.spawnWave('sun', 5);
      const before = S.combat.stats();
      const after = S.combat.sim(12);
      return { ids, before, after };
    }""")
    print("BATTLE:", json.dumps(info, ensure_ascii=False)[:900])
    snap("battle")

    # 2) 18명 공격 이펙트 도감
    pg.evaluate("window.__sanctum.start()")
    n = pg.evaluate("window.__sanctum.combat.previewAll()")
    print("PREVIEW:", n)
    snap("attacks")

    # 3) 레벨업 — 여러 웨이브를 잡아 레벨이 오르는지
    pg.evaluate("window.__sanctum.start(); window.__sanctum.combat.clearPreview()")
    lv = pg.evaluate("""() => {
      const S = window.__sanctum;
      const out = [];
      for (let i = 0; i < 8; i++) { S.combat.spawnWave('sun', 4); S.combat.sim(7); out.push(S.combat.stats()); }
      return out;
    }""")
    print("LEVELS:", json.dumps(lv[-2:], ensure_ascii=False)[:1200])
    snap("levelup")
    print("ERRORS:", json.dumps(errs[:6], ensure_ascii=False))
    b.close()

ok = False
for attempt in range(4):
    try:
        with sync_playwright() as pw:
            run_once(pw)
        ok = True
        break
    except Exception as e:
        print(f"ATTEMPT {attempt} failed: {str(e)[:200]}", flush=True)
        time.sleep(4)
srv.terminate()
print("DONE" if ok else "FAILED")
