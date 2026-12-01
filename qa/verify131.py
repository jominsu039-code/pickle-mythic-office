#!/usr/bin/env python3
"""qa/verify131.py — 1.3.1 검은화면 대응 최종 검수 (한 브라우저에서 3가지 상황).

1) 정상: 가로 폰 화면에서 3D 가 보이고, 말풍선이 상단 HUD 를 피하고, 버튼 글자가 중앙
2) 컨텍스트 소실: 검은 화면 대신 진단 배너
3) 후처리가 검게 깨진 상황: 화질 자동 강등으로 스스로 복구
"""
import json, os, subprocess, sys, time, functools, threading, http.server, socketserver
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
CHROME = "/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell"
os.environ["LD_LIBRARY_PATH"] = ":".join(["/workspace/.libs/lib", "/workspace/.libs/root/usr/lib/x86_64-linux-gnu", os.environ.get("LD_LIBRARY_PATH", "")])
PORT = 8893
UA = ("Mozilla/5.0 (Linux; Android 14; SM-A155N Build/UP1A.231005.007; wv) AppleWebKit/537.36 "
      "(KHTML, like Gecko) Version/4.0 Chrome/131.0.6778.135 Mobile Safari/537.36 CreatorSanctumApp/1.0")


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


srv = socketserver.TCPServer(("127.0.0.1", PORT), functools.partial(Quiet, directory=str(ROOT)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
OUT = ROOT / "qa" / "out"


def lum(path):
    r = subprocess.run([sys.executable, "-c",
        "from PIL import Image;import sys;im=Image.open(sys.argv[1]).convert('RGB');w,h=im.size;"
        "b=im.crop((int(w*.2),int(h*.25),int(w*.8),int(h*.8)));px=list(b.getdata());"
        "print(int(sum(sum(p)//3 for p in px)/len(px)), sum(1 for p in px if sum(p)//3>24)*100//len(px))", str(path)],
        capture_output=True, text=True)
    return r.stdout.strip()


try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=CHROME, headless=True,
                              args=["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader",
                                    "--enable-unsafe-swiftshader", "--disable-gpu-sandbox", "--renderer-process-limit=1"])
        ctx = b.new_context(viewport={"width": 780, "height": 360}, device_scale_factor=1,
                            is_mobile=True, has_touch=True, locale="ko-KR", user_agent=UA)
        pg = ctx.new_page()
        pg.goto(f"http://127.0.0.1:{PORT}/index.html?v=131&t={int(time.time())}", wait_until="load")
        pg.wait_for_function("window.__sanctum !== undefined", timeout=45000)
        time.sleep(9)

        state = pg.evaluate("""() => {
          const S = window.__sanctum, r = (e) => e.getBoundingClientRect();
          const hud = r(document.querySelector('.hud-top-left'));
          const bubs = [...document.querySelectorAll('#bubbles .bub.on')].map(e => {
            const x = r(e); return { t: e.querySelector('.tx').textContent.slice(0,16), x: x.x, y: x.y, w: x.width, h: x.height }; });
          const btns = ['actSprint','actJump','actTalk'].map(id => {
            const el = document.getElementById(id); const bx = r(el);
            const rg = document.createRange(); rg.selectNodeContents(el); const ix = rg.getBoundingClientRect();
            return { id, text: el.textContent.trim(), dx: +((ix.x+ix.width/2)-(bx.x+bx.width/2)).toFixed(2),
                     dy: +((ix.y+ix.height/2)-(bx.y+bx.height/2)).toFixed(2) }; });
          return { q: S.quality(), hudBottom: Math.round(hud.bottom), bubbles: bubs, btns,
                   diag: { hidden: document.getElementById('diag').hidden } };
        }""")
        print("① 정상:", json.dumps({k: state[k] for k in ("q", "hudBottom", "bubbles", "btns", "diag")}, ensure_ascii=False)[:700])
        overlap = 0
        for bb in state["bubbles"]:
            overlap += max(0, state["hudBottom"] - bb["y"]) * bb["w"]
        print("   말풍선↔상단HUD 겹친 넓이:", int(overlap), "px²")
        pg.evaluate("() => window.__sanctum.stop()")
        time.sleep(0.7)
        pg.screenshot(path=str(OUT / "v131_normal.png"), timeout=180000)
        print("   FILE", OUT / "v131_normal.png", "밝기/밝은픽셀%", lum(OUT / "v131_normal.png"))

        # ② 컨텍스트 소실
        pg.evaluate("() => window.__sanctum.start()")
        time.sleep(1.5)
        pg.evaluate("""() => { const c = document.querySelector('#scene');
            const gl = c.getContext('webgl2'); const e = gl.getExtension('WEBGL_lose_context'); if (e) e.loseContext(); }""")
        time.sleep(2.5)
        lost = pg.evaluate("""() => ({ lost: window.__sanctum.quality().lost,
            banner: document.getElementById('diag').hidden ? '' : document.getElementById('diag').querySelector('.dmsg').textContent,
            canvasOpacity: getComputedStyle(document.querySelector('#scene')).opacity })""")
        print("② 컨텍스트 소실:", json.dumps(lost, ensure_ascii=False)[:300])
        pg.screenshot(path=str(OUT / "v131_ctxlost.png"), timeout=180000)

        # ③ 후처리만 검게 깨진 상황 → 자동 강등 복구
        pg2 = ctx.new_page()
        pg2.goto(f"http://127.0.0.1:{PORT}/index.html?v=131b&t={int(time.time())}", wait_until="load")
        pg2.wait_for_function("window.__sanctum !== undefined", timeout=45000)
        time.sleep(4)
        pg2.evaluate("""() => { const S = window.__sanctum;
            S.composer.render = function () { const r = S.renderer; r.setRenderTarget(null); r.setClearColor(0x000000, 1); r.clear(true, true, true); }; }""")
        trace = []
        for i in range(20):
            time.sleep(1.5)
            q = pg2.evaluate("() => { const d = window.__sanctum.diag(); return { s: d.stage, ok: d.okDraw, n: d.drawn, r: d.reasons.slice(-1)[0] || '' }; }")
            trace.append(q)
            if q["ok"]:
                break
        print("③ 자동 복구 추적:", json.dumps(trace[-4:], ensure_ascii=False)[:400])
        pg2.evaluate("() => window.__sanctum.stop()")
        time.sleep(0.7)
        pg2.screenshot(path=str(OUT / "v131_recovered.png"), timeout=180000)
        print("   FILE", OUT / "v131_recovered.png", "밝기/밝은픽셀%", lum(OUT / "v131_recovered.png"))
        b.close()
finally:
    srv.shutdown()
