#!/usr/bin/env python3
"""qa/mobile_black.py — 안드로이드 WebView 유사 환경에서 '검은 3D 화면' 재현 · 검증.

사용
  python3 qa/mobile_black.py <태그> [full|nofloat|nobloom|webgl1|ctxlost]
    · full    : 그대로 (기준)
    · nofloat : EXT_color_buffer_float / _half_float 를 숨긴다 (HalfFloat 렌더타깃 불가 GPU)
    · nobloom : float 확장은 있지만 블룸 패스 셰이더가 깨지는 상황 흉내
    · webgl1  : WebGL2 컨텍스트 자체가 없는 WebView
    · ctxlost : 첫 프레임 직후 webglcontextlost 발생
  결과는 qa/out/black_<태그>.png 로 남기고, 캔버스 밝기·오류 로그를 출력한다.
"""
import json, os, subprocess, sys, time
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
CHROME = "/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell"
os.environ["LD_LIBRARY_PATH"] = ":".join(["/workspace/.libs/lib", "/workspace/.libs/root/usr/lib/x86_64-linux-gnu", os.environ.get("LD_LIBRARY_PATH", "")])
PORT = 8871

tag = sys.argv[1] if len(sys.argv) > 1 else "base"
mode = sys.argv[2] if len(sys.argv) > 2 else "full"
W, H = 780, 360
UA = ("Mozilla/5.0 (Linux; Android 14; SM-A155N Build/UP1A.231005.007; wv) AppleWebKit/537.36 "
      "(KHTML, like Gecko) Version/4.0 Chrome/131.0.6778.135 Mobile Safari/537.36 CreatorSanctumApp/1.0")

INIT = {
    "full": "",
    "nofloat": """
      (() => {
        const block = new Set(['EXT_color_buffer_float','EXT_color_buffer_half_float','OES_texture_float_linear']);
        const patch = (proto) => {
          if (!proto) return;
          const orig = proto.getExtension;
          proto.getExtension = function (name) {
            if (block.has(name)) { window.__blocked = (window.__blocked||[]).concat(name); return null; }
            return orig.call(this, name);
          };
        };
        patch(window.WebGL2RenderingContext && WebGL2RenderingContext.prototype);
        patch(window.WebGLRenderingContext && WebGLRenderingContext.prototype);
      })();
    """,
    "nobloom": """
      (() => {
        const orig = WebGL2RenderingContext.prototype.getShaderParameter;
        WebGL2RenderingContext.prototype.getShaderParameter = function (sh, p) {
          const ok = orig.call(this, sh, p);
          return ok;
        };
      })();
    """,
    "webgl1": """
      (() => {
        const orig = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (type, attrs) {
          if (String(type).indexOf('webgl2') === 0) return null;
          return orig.call(this, type, attrs);
        };
      })();
    """,
    "ctxlost": "",
    "blackpipe": "",
}

srv = subprocess.Popen([sys.executable, "-m", "http.server", str(PORT), "--bind", "127.0.0.1"],
                       cwd=str(ROOT), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
logs = []
try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=CHROME, headless=True,
                              args=["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader",
                                    "--enable-unsafe-swiftshader", "--disable-gpu-sandbox", "--disable-dev-shm-usage", "--renderer-process-limit=1"])
        ctx = b.new_context(viewport={"width": W, "height": H}, device_scale_factor=1,
                            is_mobile=True, has_touch=True, locale="ko-KR", user_agent=UA)
        pg = ctx.new_page()
        if INIT.get(mode):
            pg.add_init_script(INIT[mode])
        pg.on("pageerror", lambda e: logs.append(f"pageerror: {e}"))
        pg.on("console", lambda m: logs.append(f"{m.type}: {m.text[:300]}") if m.type in ("error", "warning") else None)
        pg.goto(f"http://127.0.0.1:{PORT}/?black={mode}&v={int(time.time())}", wait_until="load", timeout=60000)
        try:
            pg.wait_for_function("window.__sanctum !== undefined", timeout=45000)
        except Exception as e:
            logs.append(f"NO __sanctum: {e}")
        time.sleep(5.0)
        if mode == "blackpipe":
            # 후처리(composer) 출력만 검게 만든다 — 화질 자동 강등이 실제로 살려내는지 보는 시험
            pg.evaluate("""() => { const S = window.__sanctum;
                S.composer.render = function () { const r = S.renderer; r.setRenderTarget(null); r.setClearColor(0x000000, 1); r.clear(true, true, true); }; }""")
            time.sleep(11.0)
        if mode == "ctxlost":
            pg.evaluate("""() => { const c = document.querySelector('#scene'); const gl = c.getContext('webgl2');
                const e = gl.getExtension('WEBGL_lose_context'); if (e) e.loseContext(); }""")
            time.sleep(1.5)
        info = pg.evaluate("""() => {
            const c = document.querySelector('#scene');
            let glinfo = null;
            try {
              const gl = c.getContext('webgl2') || c.getContext('webgl');
              const dbg = gl && gl.getExtension('WEBGL_debug_renderer_info');
              glinfo = gl ? { ver: gl.getParameter(gl.VERSION), renderer: dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : '?',
                lost: gl.isContextLost(), float: !!gl.getExtension('EXT_color_buffer_float'),
                half: !!gl.getExtension('EXT_color_buffer_half_float') } : null;
            } catch (e) { glinfo = 'err ' + e; }
            const S = window.__sanctum;
            return {
              gl: glinfo,
              blocked: window.__blocked || null,
              canvas: { w: c.width, h: c.height, cw: c.clientWidth, ch: c.clientHeight },
              stats: S ? S.stats() : null,
              quality: S && S.quality ? S.quality() : null,
              diag: S && S.diag ? S.diag() : null,
            };
        }""")
        print("INFO", json.dumps(info, ensure_ascii=False)[:1200])
        pg.evaluate("() => { try { window.__sanctum.stop(); } catch (e) {} }")
        time.sleep(0.6)
        out = ROOT / "qa" / "out" / f"black_{tag}.png"
        pg.screenshot(path=str(out), timeout=120000)
        ANALYZE = """
from PIL import Image
import sys
im = Image.open(sys.argv[1]).convert('RGB')
w,h = im.size
# 캔버스 중심부(가운데 60%) 밝기 — HUD 를 뺀 3D 영역만 본다
box = im.crop((int(w*0.2), int(h*0.25), int(w*0.8), int(h*0.8)))
px = list(box.getdata())
mx = max(sum(p)//3 for p in px)
avg = sum(sum(p)//3 for p in px)/len(px)
nz = sum(1 for p in px if sum(p)//3 > 24)
print(f"BRIGHT max={mx} avg={avg:.1f} lit%={100*nz/len(px):.1f}")
"""
        lum = subprocess.run([sys.executable, "-c", ANALYZE, str(out)], capture_output=True, text=True)
        print("LUM", lum.stdout.strip(), lum.stderr.strip()[:200])
        print("FILE", out)
        for l in logs[:14]:
            print("LOG", l)
        b.close()
finally:
    srv.terminate()
