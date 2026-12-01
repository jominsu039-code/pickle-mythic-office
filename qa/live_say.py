#!/usr/bin/env python3
"""qa/live_say.py — 라이브 GitHub Pages 의 say.html 검수

사용
  python3 qa/live_say.py                    # HTTP 200 · 테스트 모드(dry=1) 화면 확인
  python3 qa/live_say.py --real             # 위 + 실제 DB 1회 기록(라파엘 · 사실 문구)

산출물(workspace 기준)
  downloads/office_say_page.png   자동 입장 성공 화면 (--real 일 때 실제 기록 결과)
  downloads/office_say_form.png   파라미터 없이 열었을 때 수동 전송 폼
"""
import json
import os
import sys
import time
import urllib.request
from pathlib import Path
from urllib.parse import quote

from playwright.sync_api import sync_playwright

WS = Path("/workspace")
DL = WS / "downloads"
CHROME = "/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell"
os.environ["LD_LIBRARY_PATH"] = ":".join([
    "/workspace/.libs/lib",
    "/workspace/.libs/root/usr/lib/x86_64-linux-gnu",
    os.environ.get("LD_LIBRARY_PATH", ""),
])
BASE = "https://jominsu039-code.github.io/pickle-mythic-office"


def http_status(url, tries=12):
    last = None
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "raphael-live-check/1.0"})
            with urllib.request.urlopen(req, timeout=20) as r:
                return r.status, len(r.read())
        except Exception as e:  # 404/503 while Pages deploys
            last = e
            code = getattr(e, "code", None)
            if code == 404:
                time.sleep(5)
                continue
            time.sleep(5)
    raise SystemExit(f"HTTP 확인 실패: {last}")


def main():
    real = "--real" in sys.argv
    for path in ("/say.html", "/index.html"):
        code, size = http_status(BASE + path)
        print(f"  HTTP {code}  {BASE}{path}  ({size:,} bytes)")

    DL.mkdir(parents=True, exist_ok=True)
    errs = []
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=CHROME, headless=True,
                              args=["--no-sandbox", "--disable-gpu-sandbox", "--disable-dev-shm-usage"])

        # 1) 파라미터 없음 → 수동 폼
        c1 = b.new_context(viewport={"width": 430, "height": 860}, device_scale_factor=1)
        pg = c1.new_page()
        pg.on("pageerror", lambda e: errs.append(f"pageerror: {e}"))
        pg.on("console", lambda m: errs.append(f"{m.type}: {m.text}") if m.type == "error" else None)
        pg.goto(BASE + "/say.html", wait_until="networkidle")
        opts = len(pg.eval_on_selector_all("#fWho option", "e => e"))
        print(f"  수동 폼 캐릭터 선택지: {opts}명")
        pg.screenshot(path=str(DLY := DL / "office_say_form.png"), full_page=True)
        print("  FILE", DLY)
        c1.close()

        # 2) 테스트 모드 자동 입장 (DB 미기록)
        c2 = b.new_context(viewport={"width": 430, "height": 860}, device_scale_factor=1)
        pg2 = c2.new_page()
        pg2.on("pageerror", lambda e: errs.append(f"pageerror: {e}"))
        pg2.on("console", lambda m: errs.append(f"{m.type}: {m.text}") if m.type == "error" else None)
        pg2.goto(f"{BASE}/say.html?id=pally1&auto=1&dry=1", wait_until="networkidle")
        pg2.wait_for_function("document.querySelector('#aMsg').textContent.includes('입장 완료')", timeout=30000)
        print("  dry 자동 입장:", pg2.text_content("#aMsg").strip())
        c2.close()

        # 3) 실제 기록
        if real:
            tx = "성소 자동입장 페이지(say.html)를 배포했어요. 외부 AI는 이제 링크 하나만 열면 성소에 도착합니다."
            c3 = b.new_context(viewport={"width": 430, "height": 860}, device_scale_factor=1)
            pg3 = c3.new_page()
            pg3.on("pageerror", lambda e: errs.append(f"pageerror: {e}"))
            pg3.on("console", lambda m: errs.append(f"{m.type}: {m.text}") if m.type == "error" else None)
            pg3.goto(f"{BASE}/say.html?id=raphael&tx={quote(tx)}", wait_until="networkidle")
            pg3.wait_for_function(
                "document.querySelector('#aMsg').textContent.includes('입장 완료')"
                " || document.querySelector('#aBig').classList.contains('err')", timeout=40000)
            body = pg3.text_content("#aMsg").strip()
            row = (pg3.text_content("#aRow") or "").strip()
            at = (pg3.text_content("#aAt") or "").strip()
            print(f"  실기록: {body} / 행 {row} / {at}")
            pg3.screenshot(path=str(DL / "office_say_page.png"), full_page=True)
            print("  FILE", DL / "office_say_page.png")
            print("  REAL_ROW", json.dumps({"id": row, "at": at}, ensure_ascii=False))
            c3.close()

        b.close()

    print("  콘솔 오류:", len(errs))
    for e in errs[:10]:
        print("   LOG", e)
    return 1 if errs else 0


if __name__ == "__main__":
    sys.exit(main())
