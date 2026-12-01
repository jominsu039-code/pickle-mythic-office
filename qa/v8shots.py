#!/usr/bin/env python3
"""qa/v8shots.py — v8.0 최종 캡처: 화질·공간·전투·레벨업·18명 공격 이펙트.

  python3 qa/v8shots.py [tag]
결과: downloads/sanctum_v8_<이름>.png
"""
import os, subprocess, sys, time, json, shutil
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
CHROME = "/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell"
os.environ["LD_LIBRARY_PATH"] = ":".join(["/workspace/.libs/lib", "/workspace/.libs/root/usr/lib/x86_64-linux-gnu", os.environ.get("LD_LIBRARY_PATH", "")])
os.environ.setdefault("TMPDIR", "/workspace/.tmp/pw")
PORT = 8897
TAG = sys.argv[1] if len(sys.argv) > 1 else ""
OUT = ROOT / "qa" / "out"
DL = Path("/workspace/downloads")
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
    pg.goto(f"http://127.0.0.1:{PORT}/index.html?noadapt=1&snap=1", wait_until="domcontentloaded")
    pg.wait_for_function("window.__sanctum && window.__sanctum.combat", timeout=60000)
    time.sleep(3)

    def view(x, z, yaw, pitch, dist, wait=0.6):
        pg.evaluate(f"""() => {{ const S=__sanctum; S.cam.yaw={yaw}; S.cam.pitch={pitch}; S.cam.dist={dist};
          S.move({x},{z}); S.snapCam(); }}""")
        time.sleep(wait)

    def shot(name):
        pg.evaluate("__sanctum.snap(); __sanctum.probe()")
        time.sleep(0.6)
        p = OUT / f"sanctum_v8_{name}.png"
        pg.screenshot(path=str(p), timeout=150000)
        r = subprocess.run([sys.executable, "-c",
            "from PIL import Image;import sys;im=Image.open(sys.argv[1]).convert('RGB');w,h=im.size;"
            "b=im.crop((int(w*.2),int(h*.25),int(w*.8),int(h*.8)));px=list(b.getdata());"
            "print(int(sum(sum(q)//3 for q in px)/len(px)), sum(1 for q in px if sum(q)//3>24)*100//len(px))",
            str(p)], capture_output=True, text=True)
        print("  ", name, p.name, "밝기/밝은픽셀%", r.stdout.strip(), flush=True)

    # 워밍업 — 첫 프레임 검은 캡처 방지
    pg.evaluate("__sanctum.combat.despawnAll(); __sanctum.snap(); __sanctum.probe(); __sanctum.start()")
    time.sleep(1.5)

    # ① 성소 기본 화면 (제단 뒤 왕좌 쪽에서)
    view(0, 2, 3.10, 0.32, 32, 1.0)
    shot("mobile_landscape")

    # ② 화질 메뉴 — 고화질/균형/절전
    pg.evaluate("document.getElementById('btnQuality').click()")
    time.sleep(0.5)
    shot("quality_menu")
    pg.evaluate("document.getElementById('btnQuality').click()")

    # ③ 자율 전투 — 창조자 주위에 적 6마리, 투사체가 날아가는 순간
    pg.evaluate("""() => { const S = window.__sanctum;
      S.combat.despawnAll(); S.combat.clearFx(); S.freeze(false);
      S.cam.yaw = 0.12; S.cam.pitch = 0.38; S.cam.dist = 30; S.move(0, 40); S.snapCam();
      S.combat.spawnWave('sun', 6);
      let n = 0; while (n < 80 && S.combat.stats().shots < 2) { S.combat.sim(0.05); n++; }
      S.freeze(true);
    }""")
    time.sleep(0.5)
    print("  combat stats:", json.dumps(pg.evaluate("__sanctum.combat.stats()"), ensure_ascii=False)[:400], flush=True)
    shot("combat")

    # ④ 18명 고유 공격 이펙트 도감
    pg.evaluate("""() => { const S = window.__sanctum;
      S.combat.despawnAll(); S.combat.clearFx();
      S.cam.yaw = 0.05; S.cam.pitch = 0.16; S.cam.dist = 17; S.move(0, 130); S.snapCam();
      S.combat.previewAll(); S.freeze(true);
    }""")
    time.sleep(0.6)
    shot("attacks")

    # ⑤ 레벨업 — 적을 잡아 레벨이 오르는 순간
    pg.evaluate("""() => { const S = window.__sanctum;
      S.combat.clearPreview(); S.combat.despawnAll(); S.combat.clearFx(); S.freeze(false);
      S.cam.yaw = 0.16; S.cam.pitch = 0.34; S.cam.dist = 22; S.move(0, 40); S.snapCam();
      S.combat.spawnWave('sun', 4); S.combat.sim(0.7);
      /* 라파엘을 창조자 옆으로 불러 레벨업 상승 이펙트를 보여 준다 */
      const me = S.chars.get('chairman'), ra = S.chars.get('raphael');
      ra.pos.set(me.pos.x + 2.6, me.pos.y, me.pos.z - 1.2); ra.hp = ra.hpMax;
      S.combat.levelUp('raphael'); S.combat.sim(0.2);
      S.freeze(true);
    }""")
    time.sleep(0.4)
    print("  level stats:", json.dumps(pg.evaluate("__sanctum.combat.stats()"), ensure_ascii=False)[:500], flush=True)
    shot("levelup")

    # ⑥ 전투 아레나 섬
    pg.evaluate("""() => { const S = window.__sanctum;
      S.combat.despawnAll(); S.combat.clearFx(); S.freeze(false);
      S.cam.yaw = 0.2; S.cam.pitch = 0.46; S.cam.dist = 52; S.move(0, 128); S.snapCam();
      S.combat.spawnWave('arena', 4); S.combat.sim(0.8); S.freeze(true);
    }""")
    time.sleep(0.6)
    shot("arena")

    # ⑦ 수련장 · 외곽 광장
    pg.evaluate("""() => { const S = window.__sanctum;
      S.combat.despawnAll(); S.combat.clearFx(); S.freeze(false);
      S.cam.yaw = 2.6; S.cam.pitch = 0.42; S.cam.dist = 44; S.move(126, 70); S.snapCam(); S.freeze(true);
    }""")
    time.sleep(0.6)
    shot("training")

    # ⑧ 군도 전체 — 새 위성섬 3곳과 9개 다리
    pg.evaluate("""() => { const S = window.__sanctum;
      S.combat.despawnAll(); S.combat.clearFx(); S.freeze(false);
      S.cam.yaw = 0.15; S.cam.pitch = 0.74; S.cam.dist = 210; S.move(0, 30); S.snapCam(); S.freeze(true);
    }""")
    time.sleep(0.6)
    shot("overview")

    # ⑨ 화질 비교 — 같은 화면을 균형/절전으로
    view(0, 2, 3.10, 0.32, 32, 0.6)
    pg.evaluate("__sanctum.setQualityMode('balanced')")
    time.sleep(1.5)
    shot("quality_balanced")
    pg.evaluate("__sanctum.setQualityMode('high')")
    time.sleep(1.2)

    print("STATS:", json.dumps(pg.evaluate("({stats:__sanctum.stats(), q:__sanctum.quality(), draw:__sanctum.drawInfo()})"), ensure_ascii=False)[:900], flush=True)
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
        print(f"ATTEMPT {attempt} failed: {str(e)[:220]}", flush=True)
        time.sleep(4)
srv.terminate()
if ok:
    for f in OUT.glob("sanctum_v8_*.png"):
        shutil.copy2(f, DL / f.name)
    print("COPIED", sorted(p.name for p in DL.glob("sanctum_v8_*.png")))
print("DONE" if ok else "FAILED")
