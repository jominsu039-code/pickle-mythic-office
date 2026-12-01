#!/usr/bin/env python3
"""audit3d.py — 창조자의 성소 3D · 모바일 오픈월드 정적 감사

용도
  1) Three.js r187 부트스트랩/API 규칙
  2) 모바일 풀스크린 UX(100dvh·touch-action·safe-area·터치 44px)
  3) 성능 예산(드로우콜 병합·픽셀비율·조명 수·에셋 용량)
  4) 정직성(가짜 대사 금지) · 견고성(타임아웃·로딩 해제·Escape)

사용
  python3 qa/audit3d.py [프로젝트경로] [--json] [--runtime qa/runtime.json]
  종료코드: P0가 하나라도 있으면 1

런타임 검사(--runtime)는 브라우저에서 아래를 실행해 저장한 JSON을 읽습니다.
  copy(JSON.stringify(window.__sanctum.stats()))
"""
from __future__ import annotations
import json
import re
import sys
from pathlib import Path

P0, P1, P2 = "P0", "P1", "P2"
CHECKS = []          # (rule, severity, ok, message, hint)
RUNTIME = None


def add(rule, sev, ok, msg, hint=""):
    CHECKS.append({"rule": rule, "sev": sev, "ok": bool(ok), "msg": msg, "hint": hint})


def read(p: Path) -> str:
    try:
        return p.read_text(encoding="utf-8")
    except Exception:
        return ""


def run(root: Path, runtime: dict | None):
    html = read(root / "index.html")
    css_game = read(root / "v3/game.css")
    js = read(root / "v3/game.js")
    all_css = css_game
    img_dir = root / "v3/img"

    # ── 1. 부트스트랩 · API ──────────────────────────────────────────────
    m = re.search(r'"three"\s*:\s*"([^"]+)"', html)
    three_ref = m.group(1) if m else ""
    vendored = (root / "v3/vendor/three/three.core.js").exists() and (root / "v3/vendor/three/three.module.js").exists()
    rev = ""
    if vendored:
        core = read(root / "v3/vendor/three/three.core.js")
        rm = re.search(r"REVISION = '(\d+)'", core)
        rev = rm.group(1) if rm else ""
    local_ref = three_ref.startswith("./") or three_ref.startswith("/")
    add("R01", P0, ("three@0.187.0" in three_ref) or (vendored and local_ref and rev == "187"),
        f"three 0.187 고정: {three_ref or '없음'}" + (f" · 내장 r{rev}" if vendored else ""),
        "import map 에 three@0.187.0 고정 또는 v3/vendor 에 r187 내장(오프라인·CDN 차단 대비)")
    add("R02", P1, bool(re.search(r'"three/addons/"', html)),
        "three/addons 경로 등록", "addons 유틸(mergeGeometries 등)용 import map 항목")

    deprecated = {
        "THREE.Clock": "THREE.Timer", "new THREE.Clock": "new THREE.Timer",
        "renderAsync": "render()", "THREE.PostProcessing": "THREE.RenderPipeline",
        "RGBELoader": "HDRLoader", "iridescenceThicknessRange": "iridescenceThicknessMinimum",
    }
    found = [k for k in deprecated if k in js]
    add("R03", P0, not found, f"폐기 API {len(found)}건" + (f": {found}" if found else ""),
        "r187 폐기 API 제거")

    add("R04", P0, "renderer.setAnimationLoop(" in js, "setAnimationLoop 사용", "rAF 직접 호출 대신")
    add("R05", P0, "new THREE.Timer()" in js and ".connect(document)" in js,
        "THREE.Timer + connect(document)", "탭 전환 시 delta 폭주 방지")
    add("R06", P0, ("setPixelRatio(" in js) and ("2.5" in js) and ("devicePixelRatio" in js),
        "픽셀비율 — 기기 DPR 최대 2.5배 반영", "devicePixelRatio 3~4 기기에서도 선명하게(상한 2.5)")

    # ── 2. 모바일 풀스크린 UX ─────────────────────────────────────────────
    vp = re.search(r'name="viewport"[^>]*content="([^"]+)"', html)
    vpc = vp.group(1) if vp else ""
    add("R07", P0, "viewport-fit=cover" in vpc and "user-scalable=no" in vpc,
        f"viewport meta: {vpc[:60]}", "노치·확대 방지")
    add("R08", P0, "100dvh" in all_css and "overflow:hidden" in all_css.replace(" ", ""),
        "100dvh + overflow:hidden", "모바일 주소창 대응")
    add("R09", P0, "touch-action:none" in all_css.replace(" ", ""),
        "touch-action:none", "스크롤 튕김 방지")
    add("R10", P1, "overscroll-behavior:none" in all_css.replace(" ", ""),
        "overscroll-behavior:none", "당겨서 새로고침 차단")
    add("R11", P1, "env(safe-area-inset" in all_css, "safe-area inset 사용", "홈 인디케이터 회피")
    add("R12", P0, 'id="scene"' in html and "position:fixed" in all_css,
        "캔버스 풀스크린 고정", "")

    def size_of(sel):
        mm = re.search(re.escape(sel) + r"\{([^}]*)\}", all_css)
        if not mm:
            return None
        body = mm.group(1)
        h = re.search(r"(?:height|min-height)\s*:\s*(\d+)px", body)
        w = re.search(r"(?:width|min-width)\s*:\s*(\d+)px", body)
        vals = [int(x) for x in (h.group(1) if h else None, w.group(1) if w else None) if x]
        return max(vals) if vals else None

    for sel, need in ((".abtn", 44), (".hbtn", 44), (".joy", 88), (".tc-btn", 40)):
        s = size_of(sel)
        add("R13", P0, s is not None and s >= need, f"{sel} 터치 크기 {s}px (≥{need})",
            "모바일 터치 타깃 확보")

    fs = re.search(r"textarea\{[^}]*font-size:\s*(\d+)px", all_css)
    add("R14", P1, fs is not None and int(fs.group(1)) >= 16,
        f"입력창 글자 {fs.group(1) if fs else '?'}px (≥16)", "iOS 자동 확대 방지")

    # ── 3. 성능 예산 ─────────────────────────────────────────────────────
    add("R15", P0, "mergeGeometries(" in js, "정적 지오메트리 병합", "드로우콜 예산 ≤300")
    add("R16", P1, "fog" in js.lower(), "안개/컬링 설정", "원경 오버드로 감소")

    lights = len(re.findall(r"new THREE\.(PointLight|DirectionalLight|HemisphereLight|SpotLight|AmbientLight)", js))
    add("R17", P1, lights <= 10, f"광원 {lights}개 (≤10)", "모바일 프래그먼트 비용")

    add("R18", P1, "SRGBColorSpace" in js, "텍스처 sRGB 지정", "색 왜곡 방지")

    if img_dir.exists():
        total = sum(f.stat().st_size for f in img_dir.glob("*") if f.is_file())
        add("R19", P1, total <= 4 * 1024 * 1024, f"에셋 용량 {total/1024/1024:.2f}MB (≤4MB)",
            "첫 로딩 3초 예산")
    else:
        add("R19", P0, False, "v3/img 없음", "")

    # ── 4. 정직성 · 견고성 ───────────────────────────────────────────────
    add("R20", P0, "AbortController" in js, "DB 요청 타임아웃", "네트워크 정지 시 멈춤 방지")
    add("R21", P0, "loading" in js and "classList.add(\"done\")" in js,
        "로딩 오버레이 해제 경로", "")
    add("R22", P1, "Escape" in js, "Escape 로 패널 닫기", "")
    add("R23", P1, "prefers-reduced-motion" in all_css, "모션 최소화 대응", "")

    # 가짜 대사: 에이전트별 고정 문구가 코드에 박혀 있는지
    fake = re.findall(r'tx:\s*"([^"]{6,})"', js)
    fake = [f for f in fake if "입니다" in f and "여기 " in f]
    add("R24", P0, len(fake) <= 1, f"고정 대사 리터럴 {len(fake)}건(연동 예시 1건 허용)",
        "실제 DB 기록만 말풍선에 사용")

    add("R25", P0, "/rest/v1/" in js and "office3:" in js, "Supabase 실시간 연동 유지", "")

    # ── 4b. 이번 리비전(입체 아트토이 · PBR) 검사 ──────────────────────
    figs = read(root / "v3/figures.js")
    env = read(root / "v3/env.js")
    structs = read(root / "v3/structures.js")
    add("R26", P0, "buildArtToy" in figs and "LatheGeometry" in figs and "CapsuleGeometry" in figs,
        "아트토이 입체 생성(라테+캡슐)", "평면 스탠디 금지")
    add("R27", P0, "MeshPhysicalMaterial" in figs and "sheen" in figs and "clearcoat" in figs,
        "클레이 재질(매트 roughness + sheen/clearcoat)", "")
    add("R28", P0, "buildStandee" not in js and "PlaneGeometry(bodyW" not in js,
        "평면 스탠디 제거", "캐릭터는 3D 지오메트리만")
    add("R29", P0, all(k in figs for k in ["chairman", "raphael", "sudaeng", "mother", "brother", "pally", "haq", "cue", "buoy", "keyring"]),
        "10종 아트토이 + 창조자 소품 정의", "")
    add("R30", P1, "normalMap" in env and "roughnessMap" in env and "normalFromHeight" in env,
        "지면·석판 절차 PBR(노멀·거칠기)", "")
    n_pot = len(list((root / "v3/img").glob("*.webp"))) if (root / "v3/img").exists() else 0
    add("R31", P0, n_pot >= 18, f"아트토이 초상화 {n_pot}장 (≥18)", "드로어·모달 아바타")
    add("R32", P1, "transmission" not in (env + structs), "투과 재질 미사용(추가 렌더패스 회피)", "")
    add("R33", P1, "crystalShape" in structs and ("glassBlue" in structs or "roofTile" in structs),
        "수정 결정·유리 돔 정밀 모델", "")

    # ── 4c. 발밑 원 제거 · 가로 모드 (2026-12-01 v5) ───────────────
    banned = [k for k in ("makePedestal", "PED_STYLE", "meRing", "makeStatusDot") if k in js]
    add("R34", P0, not banned, "피규어 발밑 원판·링·받침대·플레이어 링 제거" + (f" (남음: {banned})" if banned else ""),
        "접지 그림자만 남기고 발밑 원형 메시 금지")
    add("R35", P1, "orientation:landscape" in all_css.replace(" ", "") and "safe-area-inset-left" in all_css,
        "가로 모드 레이아웃(방향·좌우 노치 여백)", "폰을 눕혔을 때 HUD 재배치")
    add("R36", P1, "orientationchange" in js and "visualViewport" in js,
        "회전·뷰포트 변경 즉시 재계산", "resize 만으로는 늦게 반영되는 기기 대응")
    add("R37", P1, "pointer:coarse" in all_css.replace(" ", ""),
        "터치 기기는 폭과 무관하게 조이스틱 표시", "가로 844px 에서 조이스틱이 사라지지 않게")

    # ── 5. 런타임 측정값 ─────────────────────────────────────────────────
    # ── 6. v7 대형 오픈월드 ──────────────────────────────────────────────
    add("R38", P0, bool(re.search(r"sun: \{[^}]*r: 5[0-9]", js)) and js.count("tiers:") >= 7,
        "섬 확장(창조자 섬 반지름 52) + 7개 섬 다층 테라스 정의", "v8 오픈월드 규모")
    add("R39", P0, "buildTerraces" in js and "terrainH" in js and "RAMP_HALF" in js,
        "테라스 지형·계단 경사로 높이 함수", "단을 걸어 올라갈 수 있어야 한다")
    add("R40", P0, "sprintOn" in js and "ShiftLeft" in js and "playerBoost" in js,
        "질주(PC Shift · 모바일 버튼)", "")
    add("R41", P0, all(k in structs for k in ["function orrery", "function library", "function forge", "function cascade"]),
        "신규 대형 시설 4종(혼천의·대도서관·대장간·수정폭포)", "")
    add("R42", P1, "new THREE.InstancedMesh" in structs, "인스턴싱 파티클(성좌·불티·빛입자)", "드로우콜 절감")
    add("R43", P0, "function updateLOD" in js and ".visible = d <" in js, "거리 기반 LOD(장신구·눈알 감춤)", "")
    add("R44", P0, all(k in figs for k in ["legL", "legR", "armL", "armR", "RIG"]),
        "다관절 피규어(허벅지·정강이·팔 관절)", "")
    add("R45", P0, "buildRankGear" in figs and all(k in figs for k in ["rank === 0", "rank === 1", "rank === 2", "rank === 3"]),
        "0~4계급별 장신구 분기", "왕관·후광·견갑·홀로그램 패드·후드")
    add("R46", P1, "skirtGeo" in figs and "capeGeo" in figs, "로브·망토 주름 곡면", "")

    # ── 7. 검은 화면 안전장치 (2026-12-02 · WebView GPU 소실 대응) ────────
    add("R47", P0, "webglcontextlost" in js and "webglcontextrestored" in js and "restoreContext" in js,
        "GPU 컨텍스트 소실 감지·재연결", "검은 화면이 되면 스스로 복구를 요청해야 한다")
    add("R48", P0, "readPixels" in js and "canvasIsBlack" in js and "applyStage" in js and len(re.findall(r'STAGES\s*=\s*\[', js)) == 1,
        "캔버스 픽셀 검사 → 화질 자동 강등(단계)", "그렸는지 실제로 확인해야 조용한 검은 화면을 막을 수 있다")
    add("R49", P0, ('id="diag"' in html) and ('.diag{' in all_css.replace("\n", "").replace(" ", "")),
        "진단 배너 DOM + 스타일", "3D 실패 사유를 화면에 보여 준다")
    add("R50", P0, "composer.render()" in js and "renderer.render(scene, camera)" in js and "try { composer.render();" in js,
        "후처리 실패 시 직접 렌더 폴백", "후처리 한 줄에 목숨을 걸지 않는다")
    add("R51", P1, "halfFloatOK" in js and "EXT_color_buffer_float" in js,
        "HalfFloat 렌더타깃 지원 확인", "확장 없는 GPU 에서는 UnsignedByte 로 대체")
    add("R52", P0, "hudSafeTop" in js and "syncHudBoxes" in js,
        "말풍선이 상단 HUD(타이틀·버튼)를 피해 배치", "좌상단 겹침 방지")
    abtn = re.search(r"\.abtn\{([^}]*)\}", all_css.replace("\n", " "))
    ab = abtn.group(1) if abtn else ""
    add("R53", P1, "display:flex" in ab.replace(" ", "") and "justify-content:center" in ab.replace(" ", "")
        and "padding:0" in ab.replace(" ", "") and "line-height:1" in ab.replace(" ", ""),
        "액션 버튼 글자 중앙 정렬(flex·padding 0·행간 1)", "질주/점프 글씨 쏠림 방지")
    # 6 갈래 다리 · 16 시설
    if runtime:
        add("RT1", P0, runtime.get("chars") == 18, f"캐릭터 {runtime.get('chars')}명 (=18)", "")
        add("RT2", P0, runtime.get("drawCalls", 9999) <= 520, f"프레임 드로우콜 {runtime.get('drawCalls')} (≤520, 그림자·후처리 포함)", "v8 7섬 26시설 18구 기준")
        add("RT3", P1, runtime.get("triangles", 9e9) <= 1100000, f"삼각형 {runtime.get('triangles')} (≤110만·대형 오픈월드)", "")
        add("RT4", P1, runtime.get("textures", 999) <= 56, f"텍스처 {runtime.get('textures')}개 (≤56)", "")
        add("RT5", P0, runtime.get("planets") == 7, f"행성 {runtime.get('planets')}곳 (=7)", "")
        add("RT6", P0, runtime.get("facilities", 0) >= 26, f"시설 {runtime.get('facilities')}곳 (≥26)", "")
        add("RT7", P0, runtime.get("bridges") >= 9, f"빛의 다리 {runtime.get('bridges')}개 (≥9)", "")
        add("RT8", P1, runtime.get("terraces", 0) >= 20, f"테라스 단 {runtime.get('terraces')}개 (≥20)", "")

    # ── 8. v8 화질·공간·자율 전투 (2026-12-02) ──────────────────────
    combat = read(root / "v3/combat.js")
    add("R54", P0, "QUALITY_MODES" in js and all(k in js for k in ["고화질", "균형", "절전"]),
        "화질 모드 3단(고화질·균형·절전)", "HUD 화질 메뉴")
    add("R55", P0, "MAX_ANISO" in js and "getMaxAnisotropy" in js and "anisotropy = MAX_ANISO" in js,
        "텍스처 이방성 기기 최대치", "비스듬한 판석·대리석이 뭉개지지 않게")
    add("R56", P1, "c.setPixelRatio" in js or "composer.setPixelRatio" in js,
        "후처리 렌더타깃도 픽셀비율 동기화", "화질 전환 시 흐려짐 방지")
    add("R57", P0, "UnsignedByteType" in js and ('QS.get("rt") === "half"' in js),
        "후처리 렌더타깃 기본 8bit(검은 화면 회피)", "HalfFloat 미지원 GPU 대응")
    add("R58", P0, "shadow: 2048" in js and "shadowSize" in js,
        "고화질 그림자 2048", "")
    add("R59", P0, all(k in js for k in ["arena:", "training:", "plaza:"]) and "전투 아레나" in js,
        "외곽 위성섬 3곳(전투 아레나·수련장·외곽 광장)", "이동 공간 대확장")
    add("R60", P0, "function arena" in structs and "function dojo" in structs,
        "신규 시설 모델(결투 아레나·수련장)", "")
    add("R61", P0, "initCombat" in js and "combat.update" in js,
        "자율 전투 시스템 연결", "")
    n_atk = combat.count("label: \"")
    add("R62", P0, n_atk >= 18, f"18명 고유 공격 정의 {n_atk}건", "창조자+비서 18명 각자 이펙트")
    add("R63", P0, all(k in combat for k in ["어둠의 버그 정령", "공허 골렘", "노이즈 슬라임"]),
        "적 4종(버그·골렘·슬라임·망령)", "주기 리스폰")
    add("R64", P0, "expNeed" in combat and "lvl += 1" in combat and "Lv." in combat,
        "EXP·레벨업 루프", "")
    add("R65", P0, "S.chatOn" in combat and "me.hunt" in combat and "inputMag" in combat,
        "수다모드 ON 자율 사냥 + 직접 조종 우선", "")
    add("R66", P1, "el.className = \"dmg" in combat and "levelup" in combat and "hitFx" in combat,
        "데미지 숫자·히트 스파크·레벨업 팝업", "")
    add("R67", P0, "enemyTemplates" in combat and ".clone(true)" in combat,
        "적 모델 지오메트리 공유(리스폰 메모리 누수 방지)", "")
    add("R68", P1, ".lv" in all_css and "Lv.1" in js, "이름표 Lv 표시", "")
    add("R69", P1, "qpanel" in html and "btnQuality" in js, "HUD 화질 메뉴 DOM·배선", "")
    add("R70", P0, "hudSafeTop" in js and "syncHudBoxes" in js and ".actions{" in all_css.replace("\\n", ""),
        "말풍선 HUD 회피 · 우하단 액션 버튼 유지", "v8 에서도 좌상단 겹침·버튼 정렬 그대로")
    if runtime:
        add("RT9", P0, runtime.get("combatKills", 0) > 0,
            f"자율 전투 런타임 처치 {runtime.get('combatKills', 0)}건 (>0)", "적 처치·EXP 루프가 실제로 돈다")
        add("RT10", P1, runtime.get("maxLevel", 1) >= 2,
            f"레벨업 최고 Lv.{runtime.get('maxLevel', 1)} (≥2)", "")

def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    root = Path(args[0]).resolve() if args else Path(".").resolve()
    runtime = None
    if "--runtime" in sys.argv:
        rp = Path(sys.argv[sys.argv.index("--runtime") + 1])
        if rp.exists():
            runtime = json.loads(rp.read_text(encoding="utf-8"))
    run(root, runtime)

    order = {P0: 0, P1: 1, P2: 2}
    bad = sorted([c for c in CHECKS if not c["ok"]], key=lambda c: order[c["sev"]])
    ok = len(CHECKS) - len(bad)
    score = round(100 * ok / max(1, len(CHECKS)))
    print(f"\n🧭 3D 오픈월드 감사 · {root.name}")
    print(f"   항목 {len(CHECKS)}개 · 통과 {ok} · 실패 {len(bad)} · 점수 {score}/100")
    for sev in (P0, P1, P2):
        rows = [c for c in bad if c["sev"] == sev]
        if not rows:
            continue
        print(f"\n■ {sev} ({len(rows)})")
        for c in rows:
            print(f"  {c['rule']}  {c['msg']}")
            if c["hint"]:
                print(f"      → {c['hint']}")
    if "--json" in sys.argv:
        print(json.dumps({"score": score, "checks": CHECKS}, ensure_ascii=False, indent=1))
    return 1 if any(c["sev"] == P0 for c in bad) else 0


if __name__ == "__main__":
    sys.exit(main())
