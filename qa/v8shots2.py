#!/usr/bin/env python3
"""qa/v8shots2.py — v8.0 핵심 3컷 (전투·공격도감·레벨업) 정밀 구도."""
import os, subprocess, sys, time, json, shutil
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
CHROME = "/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell"
os.environ["LD_LIBRARY_PATH"] = ":".join(["/workspace/.libs/lib", "/workspace/.libs/root/usr/lib/x86_64-linux-gnu", os.environ.get("LD_LIBRARY_PATH", "")])
os.environ.setdefault("TMPDIR", "/workspace/.tmp/pw")
PORT = 8903
OUT = ROOT / "qa" / "out"
DL = Path("/workspace/downloads")
srv = subprocess.Popen([sys.executable, "-m", "http.server", str(PORT), "--bind", "127.0.0.1"], cwd=str(ROOT), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
args = ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader",
        "--disable-gpu-sandbox", "--disable-dev-shm-usage", "--renderer-process-limit=1"]

def run(pw):
    b = pw.chromium.launch(executable_path=CHROME, headless=True, args=args)
    ctx = b.new_context(viewport={"width": 780, "height": 360}, device_scale_factor=1, is_mobile=True, has_touch=True, locale="ko-KR")
    pg = ctx.new_page()
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)[:200]))
    pg.goto(f"http://127.0.0.1:{PORT}/index.html?noadapt=1&snap=1", wait_until="domcontentloaded")
    pg.wait_for_function("window.__sanctum && window.__sanctum.combat", timeout=60000)
    time.sleep(3)
    pg.evaluate("__sanctum.snap(); __sanctum.probe(); __sanctum.start()")
    time.sleep(1.5)

    def shot(name):
        pg.evaluate("__sanctum.snap(); __sanctum.probe()")
        time.sleep(0.5)
        p = OUT / f"sanctum_v8_{name}.png"
        pg.screenshot(path=str(p), timeout=150000)
        r = subprocess.run([sys.executable, "-c",
            "from PIL import Image;import sys;im=Image.open(sys.argv[1]).convert('RGB');w,h=im.size;"
            "b=im.crop((int(w*.2),int(h*.25),int(w*.8),int(h*.8)));px=list(b.getdata());"
            "print(int(sum(sum(q)//3 for q in px)/len(px)), sum(1 for q in px if sum(q)//3>24)*100//len(px))",
            str(p)], capture_output=True, text=True)
        print("  ", name, r.stdout.strip(), flush=True)

    # ── ① 전투: 창조자(0,44) 주위 적 6, 카메라 8m 옆에서 클로즈업
    pg.evaluate("""() => { const S=__sanctum; S.freeze(false);
      S.combat.despawnAll(); S.combat.clearFx();
      S.move(0, 44);
      S.combat.spawnWave('sun', 6);
      let n=0; while (n<40 && S.combat.stats().shots < 1) { S.combat.sim(0.05); n++; }
      const me=S.chars.get('chairman');
      S.refresh(); S.setCam(me.pos.x + 11, me.pos.y + 7.5, me.pos.z + 11, me.pos.x, me.pos.y + 2.2, me.pos.z);
      S.freeze(true);
    }""")
    print("  combat:", json.dumps(pg.evaluate("__sanctum.combat.stats()"), ensure_ascii=False)[:300], flush=True)
    shot("combat")

    # ── ② 18명 공격 도감: 아레나 바닥 위, 정면 부감
    pg.evaluate("""() => { const S=__sanctum; S.freeze(false);
      S.combat.despawnAll(); S.combat.clearFx(); S.combat.clearPreview();
      S.move(0, 124);
      const me=S.chars.get('chairman');
      S.setCam(me.pos.x, me.pos.y + 7.5, me.pos.z + 17, me.pos.x, me.pos.y + 5.2, me.pos.z - 2);
      S.combat.previewAll(); S.freeze(true);
    }""")
    shot("attacks")

    # ── ③ 레벨업: 라파엘을 창조자 앞에 세우고 상승 이펙트
    pg.evaluate("""() => { const S=__sanctum;
      S.combat.clearPreview(); S.combat.despawnAll(); S.combat.clearFx();
      S.move(0, 44); S.freeze(true);
      const me=S.chars.get('chairman'), ra=S.chars.get('raphael');
      ra.pos.set(me.pos.x + 1.6, me.pos.y, me.pos.z - 1.4); ra.hp = ra.hpMax; ra.facing = 3.1; ra.moving = false;
      S.combat.levelUp('raphael');
      S.refresh(); S.setCam(me.pos.x - 7.5, me.pos.y + 5.6, me.pos.z + 6.5, me.pos.x + 0.8, me.pos.y + 3.2, me.pos.z - 0.6);
    }""")
    print("  level:", json.dumps(pg.evaluate("__sanctum.combat.stats()"), ensure_ascii=False)[:300], flush=True)
    shot("levelup")
    print("ERR", errs[:3])
    b.close()

for i in range(4):
    try:
        with sync_playwright() as pw:
            run(pw)
        break
    except Exception as e:
        print("retry", i, str(e)[:160], flush=True); time.sleep(4)
srv.terminate()
for f in OUT.glob("sanctum_v8_*.png"):
    shutil.copy2(f, DL / f.name)
print("DONE")
