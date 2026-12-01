#!/usr/bin/env python3
"""qa/sheet.py — 18명 아트토이 라인업 시트 + 최종 모바일/데스크톱 캡처."""
import sys, time, signal
from pathlib import Path
sys.path.insert(0, "/workspace/work/pickle-mythic-office/qa")
from shot import serve, BASE, CHROME
from playwright.sync_api import sync_playwright

OUT = Path("/workspace/downloads")
STAMP = time.strftime("%H%M%S")
ALL = "chairman,raphael,sudaeng,mother,brother,pally1,pally2,pally3,pally4,pally5,haq1,haq2,haq3,haq4,cue1,cue2,buoy,keyring"

srv = serve(); time.sleep(1)
try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=CHROME, headless=True,
                              args=["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader",
                                    "--enable-unsafe-swiftshader", "--disable-gpu-sandbox"])
        # 1) 18명 라인업 (9 × 2)
        pg = b.new_page(viewport={"width": 1600, "height": 900}, device_scale_factor=1)
        pg.goto(f"{BASE}/qa/figtest.html?list={ALL}&row=9&gap=1.55", wait_until="load")
        pg.wait_for_function("window.__ready === true", timeout=90000)
        pg.evaluate("window.__stop()")
        pg.wait_for_timeout(300)
        f1 = OUT / "office_v4_figures.png"
        pg.screenshot(path=str(f1), timeout=180000)
        print("FILE", f1)
        pg.close()

        # 2) 모바일 · 데스크톱 실화면
        for tag, vp, dsf, mobile in (("mobile", (390, 844), 3, True), ("desktop", (1440, 900), 2, False)):
            c = b.new_context(viewport={"width": vp[0], "height": vp[1]}, device_scale_factor=dsf,
                              is_mobile=mobile, has_touch=mobile, locale="ko-KR")
            pg = c.new_page()
            errs = []
            pg.on("pageerror", lambda e: errs.append(str(e)))
            pg.goto(f"{BASE}/?v={int(time.time())}", wait_until="load")
            pg.wait_for_timeout(6000)
            print(tag, pg.evaluate("window.__sanctum.stats()"))
            pg.evaluate("window.__sanctum.stop()")
            pg.wait_for_timeout(300)
            f = OUT / f"office_v4_{tag}.png"
            pg.screenshot(path=str(f), timeout=180000)
            print("FILE", f, "errors", errs[:3])
            c.close()
        b.close()
finally:
    srv.send_signal(signal.SIGTERM)
