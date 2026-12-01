#!/usr/bin/env python3
"""qa/say_check.py — say.html 자동 입장 페이지 검수 (headless chromium)

사용
  python3 qa/say_check.py            # dry=1 테스트 모드만 (DB 쓰기 없음)
  python3 qa/say_check.py --real     # + 실제 DB 1회 기록(라파엘 · 사실 문구)

검사 항목
  1) 파라미터 없이 열면 수동 전송 폼 18명 + 문구/상태 입력이 보인다
  2) ?id&tx&dry=1 → 자동 전송 흐름이 '입장 완료'로 끝난다 (DB 쓰기 없음)
  3) 허용되지 않은 id → 거부 + 사용 가능한 id 안내
  4) 같은 탭 새로고침 → 중복 방지 문구
  5) 3D 성소 '연동' 탭 → 원클릭 복사 프롬프트 + 복사 버튼 동작
  6) 콘솔 오류 0
"""
import json
import os
import subprocess
import sys
import time
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
CHROME = "/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell"
os.environ["LD_LIBRARY_PATH"] = ":".join([
    "/workspace/.libs/lib",
    "/workspace/.libs/root/usr/lib/x86_64-linux-gnu",
    os.environ.get("LD_LIBRARY_PATH", ""),
])
PORT = 8809
BASE = f"http://127.0.0.1:{PORT}"
OUT = ROOT / "qa" / "out"

FAIL = []


def check(name, ok, detail=""):
    print(("  PASS  " if ok else "  FAIL  ") + name + (f" — {detail}" if detail else ""))
    if not ok:
        FAIL.append(name + (f" — {detail}" if detail else ""))


def serve():
    return subprocess.Popen(
        [sys.executable, "-m", "http.server", str(PORT), "--bind", "127.0.0.1"],
        cwd=str(ROOT), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
    )


def main():
    real = "--real" in sys.argv
    OUT.mkdir(parents=True, exist_ok=True)
    stamp = time.strftime("%m%d_%H%M%S")
    srv = serve()
    time.sleep(0.8)
    logs = []
    try:
        with sync_playwright() as p:
            b = p.chromium.launch(executable_path=CHROME, headless=True,
                                  args=["--no-sandbox", "--disable-gpu-sandbox"])
            ctx = b.new_context(viewport={"width": 430, "height": 900}, device_scale_factor=1,
                                permissions=["clipboard-read", "clipboard-write"])
            pg = ctx.new_page()
            pg.on("console", lambda m: logs.append(f"{m.type}: {m.text}") if m.type == "error" else None)
            pg.on("pageerror", lambda e: logs.append(f"pageerror: {e}"))

            # ── 1. 파라미터 없음 : 수동 폼 ──────────────────────────────
            pg.goto(f"{BASE}/say.html", wait_until="networkidle")
            opts = pg.eval_on_selector_all("#fWho option", "els => els.map(e => e.value)")
            check("수동 폼 캐릭터 18명", len(opts) == 18, f"{len(opts)}명")
            check("수동 폼 자동전송 안 함", pg.is_hidden("#autoCard"))
            pg.screenshot(path=str(OUT / f"say_form_{stamp}.png"), full_page=True)
            print("  FILE", OUT / f"say_form_{stamp}.png")

            # 폼에서 실제로 보내기 (dry 파라미터 없음 → 여기선 보내지 않고 전송 버튼 존재만 확인)
            check("전송 버튼 존재", pg.is_visible("#fSend"))

            # ── 2. dry 자동 전송 ───────────────────────────────────────
            pg.goto(f"{BASE}/say.html?id=pally1&tx={ '%EC%84%B1%EC%86%8C%EC%9E%85%EC%9E%A5%EC%99%84%EB%A3%8C' }&dry=1",
                    wait_until="networkidle")
            pg.wait_for_function("document.querySelector('#aMsg').textContent.includes('입장 완료')", timeout=15000)
            name = pg.text_content("#aName")
            pill = pg.text_content("#aPillTx")
            body = pg.text_content("#aMsg")
            check("dry 자동 입장 성공 표시", "성소 입장 완료" in body, body)
            check("이름 표시", name.strip() == "Pally 1호", name)
            check("상태 근무 중", pill.strip() == "근무 중", pill)
            check("테스트 모드 경고", "테스트 모드" in (pg.text_content("#aWarn") or ""))
            pg.screenshot(path=str(OUT / f"say_dry_ok_{stamp}.png"), full_page=True)
            print("  FILE", OUT / f"say_dry_ok_{stamp}.png")

            # ── 3. 잘못된 id ───────────────────────────────────────────
            pg.goto(f"{BASE}/say.html?id=hacker&tx=hi&dry=1", wait_until="networkidle")
            msg = pg.text_content("#aMsg")
            check("허용되지 않은 id 거부", "허용되지 않은 id" in (msg or "") and "pally1" in (msg or ""), (msg or "")[:80])
            pg.screenshot(path=str(OUT / f"say_bad_id_{stamp}.png"), full_page=True)

            # ── 4. 중복 방지 (같은 탭 새로고침) ───────────────────────
            pg.goto(f"{BASE}/say.html?id=cue1&tx={ '%EC%84%B1%EC%86%8C%EC%9E%85%EC%9E%A5%EC%99%84%EB%A3%8C' }&dry=1",
                    wait_until="networkidle")
            pg.wait_for_function("document.querySelector('#aMsg').textContent.includes('입장')", timeout=15000)
            first = pg.text_content("#aMsg")
            pg.reload(wait_until="networkidle")
            pg.wait_for_timeout(600)
            second = pg.text_content("#aMsg")
            check("첫 전송 성공", "입장 완료" in (first or ""), first)
            check("새로고침 시 중복 방지", "이미 성소에 입장" in (second or ""), second)
            pg.screenshot(path=str(OUT / f"say_dup_{stamp}.png"), full_page=True)

            # ── 5. 3D 성소 '연동' 탭 ──────────────────────────────────
            pg.close()   # 배경 탭은 rAF 가 멈춰 3D 페이지 로딩이 끝나지 않음 → 앞으로
            ctx3 = b.new_context(viewport={"width": 1280, "height": 860}, device_scale_factor=1,
                                 permissions=["clipboard-read", "clipboard-write"])
            pg3 = ctx3.new_page()
            pg3.on("pageerror", lambda e: logs.append(f"pageerror(index): {e}"))
            pg3.on("console", lambda m: logs.append(f"{m.type}: {m.text}") if m.type == "error" else None)
            pg3.bring_to_front()
            pg3.goto(f"{BASE}/index.html", wait_until="domcontentloaded", timeout=90000)
            pg3.wait_for_function("document.querySelector('#loading').classList.contains('done')", timeout=90000)
            pg3.evaluate("window.__sanctum && window.__sanctum.stop()")   # 소프트웨어 렌더 루프 정지 → 입력 반응 확보
            pg3.wait_for_timeout(400)
            pg3.click("#btnConnect", force=True, timeout=20000)
            pg3.wait_for_timeout(500)
            prompt = pg3.text_content("#cPrompt")
            check("연동 탭 프롬프트 문구", "아래 링크를 네 브라우저로 한 번만 열어줘" in (prompt or ""), (prompt or "")[:90])
            check("연동 탭 링크는 항상 공개 주소", "https://jominsu039-code.github.io/pickle-mythic-office/say.html?id=raphael&auto=1" in (prompt or ""), (prompt or "")[:140])
            href = pg3.get_attribute("#openSay", "href")
            check("입장 페이지 링크 href", (href or "").endswith("say.html?id=raphael&auto=1"), href)
            pg3.click("#copyPrompt", force=True, timeout=20000)
            pg3.wait_for_timeout(300)
            clip = pg3.evaluate("navigator.clipboard.readText()")
            check("프롬프트 복사가 클립보드에 들어감", clip.strip() == (prompt or "").strip(), clip[:80])
            shot3 = OUT / f"say_connect_tab_{stamp}.png"
            pg3.screenshot(path=str(shot3))
            print("  FILE", shot3)
            pg3.close()

            # ── 6. 실제 DB 1회 (--real) ───────────────────────────────
            if real:
                ctxr = b.new_context(viewport={"width": 430, "height": 900}, device_scale_factor=1)
                tx = "성소 자동입장 페이지(say.html)를 열었습니다. 외부 AI는 이 링크 하나로 입장합니다."
                from urllib.parse import quote
                pgr = ctxr.new_page()
                pgr.on("pageerror", lambda e: logs.append(f"pageerror(real): {e}"))
                pgr.goto(f"{BASE}/say.html?id=raphael&tx={quote(tx)}", wait_until="networkidle")
                pgr.wait_for_function("document.querySelector('#aMsg').textContent.includes('입장 완료')"
                                      " || document.querySelector('#aBig').classList.contains('err')", timeout=30000)
                body = pgr.text_content("#aMsg")
                row = pgr.text_content("#aRow")
                at = pgr.text_content("#aAt")
                ok = "입장 완료" in (body or "")
                check("실제 DB 기록 성공", ok, f"{body} / 행 {row} / {at}")
                if ok:
                    print("  REAL_ROW", json.dumps({"id": row, "at": at}, ensure_ascii=False))
                pgr.screenshot(path=str(OUT / f"say_real_{stamp}.png"), full_page=True)
                print("  FILE", OUT / f"say_real_{stamp}.png")

            b.close()
    finally:
        srv.terminate()

    print("\n콘솔 오류:", len(logs))
    for l in logs[:15]:
        print("  LOG", l)
    check("콘솔 오류 0", not logs, f"{len(logs)}건")
    print("\n결과:", "전부 통과" if not FAIL else f"실패 {len(FAIL)}건")
    for f in FAIL:
        print("  -", f)
    return 1 if FAIL else 0


if __name__ == "__main__":
    sys.exit(main())
