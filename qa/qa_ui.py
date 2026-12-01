#!/usr/bin/env python3
"""qa/qa_ui.py — 가로 폰 화면 UI 검수: 말풍선↔상단 HUD 겹침, 액션 버튼 글자 정렬.

사용
  python3 qa/qa_ui.py [태그] [WxH ...]
결과: qa/out/ui_<태그>_<W>x<H>.png + 수치 리포트(겹침 px, 글자 잉크 중심 오차 px)
"""
import json, os, subprocess, sys, time
from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
CHROME = "/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell"
os.environ["LD_LIBRARY_PATH"] = ":".join(["/workspace/.libs/lib", "/workspace/.libs/root/usr/lib/x86_64-linux-gnu", os.environ.get("LD_LIBRARY_PATH", "")])
PORT = 8891

tag = sys.argv[1] if len(sys.argv) > 1 else "ui"
sizes = sys.argv[2:] or ["780x360", "844x390"]
UA = ("Mozilla/5.0 (Linux; Android 14; SM-A155N Build/UP1A.231005.007; wv) AppleWebKit/537.36 "
      "(KHTML, like Gecko) Version/4.0 Chrome/131.0.6778.135 Mobile Safari/537.36 CreatorSanctumApp/1.0")

srv = subprocess.Popen([sys.executable, "-m", "http.server", str(PORT), "--bind", "127.0.0.1"],
                       cwd=str(ROOT), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=CHROME, headless=True,
                              args=["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader",
                                    "--enable-unsafe-swiftshader", "--disable-gpu-sandbox", "--disable-dev-shm-usage", "--renderer-process-limit=1",
                                    "--disable-dev-shm-usage", "--js-flags=--max-old-space-size=1024"])
        for size in sizes:
            W, H = [int(v) for v in size.split("x")]
            ctx = b.new_context(viewport={"width": W, "height": H}, device_scale_factor=1,
                                is_mobile=True, has_touch=True, locale="ko-KR", user_agent=UA)
            pg = ctx.new_page()
            errs = []
            pg.on("pageerror", lambda e: errs.append(str(e)[:200]))
            pg.goto(f"http://127.0.0.1:{PORT}/?noadapt=1&ui={int(time.time())}", wait_until="domcontentloaded", timeout=120000)
            pg.wait_for_function("window.__sanctum !== undefined", timeout=45000)
            # 말풍선을 강제로 띄우고, 캐릭터를 화면 좌상단 쪽으로 몰아 HUD 와 겹칠 상황을 만든다
            pg.evaluate("""() => {
              const S = window.__sanctum;
              S.S.chatOn = true;
              S.S.msgs = [
                { agent: 'brother', text: '형님 비서 · 정기 루틴 5종 연동 완료 · retention-forge 실패 · 검증 완료(64/64)', at: Date.now() },
                { agent: 'raphael', text: '창조자님, 오늘의 루틴을 모두 마쳤습니다.', at: Date.now() },
              ];
              S.S.talk = { a: 'brother', b: null, start: Date.now() - 9999 };
            }""")
            time.sleep(3.2)
            info = pg.evaluate("""() => {
              const out = { bubbles: [], buttons: [], hud: {}, diag: null };
              const r = (el) => { const b = el.getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height, r: b.right, b: b.bottom }; };
              out.hud.tl = r(document.querySelector('.hud-top-left'));
              out.hud.tr = r(document.querySelector('.hud-top-right'));
              for (const b of document.querySelectorAll('#bubbles .bub')) {
                if (!b.classList.contains('on')) continue;
                out.bubbles.push({ text: b.querySelector('.tx').textContent.slice(0, 20), ...r(b) });
              }
              for (const id of ['actList', 'actSprint', 'actJump', 'actTalk']) {
                const el = document.getElementById(id);
                const box = r(el);
                // 글자(또는 아이콘)의 잉크 상자
                let ink = null;
                if (el.firstChild && el.firstChild.nodeType === 3) {
                  const rg = document.createRange(); rg.selectNodeContents(el);
                  const ib = rg.getBoundingClientRect();
                  ink = { x: ib.x, y: ib.y, w: ib.width, h: ib.height };
                } else {
                  const svg = el.querySelector('svg');
                  if (svg) { const ib = svg.getBoundingClientRect(); ink = { x: ib.x, y: ib.y, w: ib.width, h: ib.height }; }
                }
                out.buttons.push({ id, box, ink, text: el.textContent.trim().slice(0, 6),
                                   center: { x: box.x + box.w / 2, y: box.y + box.h / 2 } });
              }
              const d = document.getElementById('diag');
              out.diag = { hidden: d.hidden, text: d.querySelector('.dmsg').textContent };
              out.q = window.__sanctum.quality();
              return out;
            }""")
            out = ROOT / "qa" / "out" / f"ui_{tag}_{W}x{H}.png"
            pg.screenshot(path=str(out), timeout=120000)

            # ── 판정 ─────────────────────────────────────────────
            hud = info["hud"]
            print(f"\n== {W}x{H} · {out.name} · stage={info['q']['stage']} dpr={info['q']['dpr']} ==")
            for bb in info["bubbles"]:
                overlap_tl = max(0, min(bb["r"], hud["tl"]["r"]) - max(bb["x"], hud["tl"]["x"])) * \
                             max(0, min(bb["b"], hud["tl"]["b"]) - max(bb["y"], hud["tl"]["y"]))
                overlap_tr = max(0, min(bb["r"], hud["tr"]["r"]) - max(bb["x"], hud["tr"]["x"])) * \
                             max(0, min(bb["b"], hud["tr"]["b"]) - max(bb["y"], hud["tr"]["y"]))
                print(f"  말풍선 '{bb['text']}' rect=({bb['x']:.0f},{bb['y']:.0f},{bb['w']:.0f}x{bb['h']:.0f}) "
                      f"HUD겹침 tl={overlap_tl:.0f}px² tr={overlap_tr:.0f}px²")
            for bt in info["buttons"]:
                if not bt["ink"]:
                    print(f"  버튼 {bt['id']}: 잉크 없음"); continue
                cx, cy = bt["center"]["x"], bt["center"]["y"]
                icx = bt["ink"]["x"] + bt["ink"]["w"] / 2
                icy = bt["ink"]["y"] + bt["ink"]["h"] / 2
                print(f"  버튼 {bt['id']}({bt['text'] or 'svg'}): 글자상자중심-버튼중심 dx={icx-cx:+.1f}px dy={icy-cy:+.1f}px")
            if errs:
                print("  PAGEERROR:", errs[:2])
            ctx.close()
        b.close()
finally:
    srv.terminate()
