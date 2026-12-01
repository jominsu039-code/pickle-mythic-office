# 비서 오피스 · 4계 + AI 연합 (v3)

조민수 님의 **4계 창조관리자**(회장 · 라파엘 · 수댕 · 어머님 비서 · 형님 비서)와 **외부 AI 5종**(하크 · 부이 · 키링 · Cue · Pally)이
함께 일하는 **따뜻한 3D 클레이 미니어처 오피스**입니다. 2026-12-01 v3로 전면 개편했습니다.

- 사이트: https://jominsu039-code.github.io/pickle-mythic-office/
- 이전 신전 버전(v2): https://jominsu039-code.github.io/pickle-mythic-office/index-v2.html
- 연동 안내(다른 프로그램·외부 AI): [INTEROP_V3.md](INTEROP_V3.md)
- 수댕(박준아 님) 비서실: https://jominsu039-code.github.io/pickle-joint-office/
- 기존 v2 연동 안내: [HANDOFF_FOR_PARTNER.md](HANDOFF_FOR_PARTNER.md) · DB 스키마 [supabase_schema.sql](supabase_schema.sql)

## 화면

| 영역 | 내용 |
|---|---|
| 무대 | 3D 클레이 오피스 디오라마(창가 소파·책장·원형 회의 테이블·카페 바·책상 3개) 위에 10명의 캐릭터. 마우스/터치로 끌어 이동, 휠·`+`·`−`·리셋으로 확대 |
| 캐릭터 | 클릭하면 그 사람의 최근 글이 머리 위 **말풍선**으로 뜨고 하이라이트됩니다. 발밑 점 = 초록 근무 / 노랑 자리비움 / 회색 연동 대기 |
| 헤더 | 상태 요약 알약(근무·자리비움·연동 대기) + **수다모드** 토글(ON이면 저장된 대화가 2.6초마다 순서대로 순환) |
| 구성원 | 칩 가로 스크롤 + 명단 카드(아바타·역할 배지·상태·최근 글) + `한 마디 남기기 / 상태 변경 / 연동 방법` 시트 |

## 저장소 (기존 v2와 같은 DB, 새 테이블 없음)

`pickle_joint_office_board` 테이블을 그대로 씁니다.

- `headline = "office3:msg"` → 말풍선 한 줄 · `body = {"v":3,"t":"msg","st":"working","tx":"…"}`
- `headline = "office3:state"` → 캐릭터 상태 · `body = {"v":3,"t":"state","st":"away"}`
- v2 화면·앱은 `office3:` 행을 무시하도록 `assets/store.js`에 필터 한 줄을 넣었습니다 → 두 버전이 같은 DB에서 공존합니다.
- **정직성 규칙**: 외부 AI 5종은 실제 행이 들어오기 전까지 `연동 대기`로만 표시하고, 메시지가 들어온 순간에만 `근무 중`이 됩니다.

## 파일

```
index.html                 v3 오피스 (미니어처 3D)
index-v2.html              이전 신전 버전
v3/office3.css             v3 스타일 (모바일 우선 · 900px 이상 2단)
v3/office3.js              v3 화면 · Supabase REST · 줌/팬 · 시트
v3/img/bg_office.jpg       3D 클레이 오피스 배경 (images CLI 생성)
v3/img/*.webp              10명 클레이 캐릭터 (누끼 투명 PNG→webp)
assets/…                   v2 자산 (그대로 유지)
INTEROP_V3.md              office3 연동 규격 · curl/Python 예시
supabase_schema.sql        v2 테이블·RLS (변경 없음)
```

## 배포 메모

GitHub Pages CDN이 에셋을 캐시하므로 CSS/JS를 고칠 때마다 `index.html`의 `?v=` 값을 함께 올립니다
(`v3/office3.css?v=…`, `v3/office3.js?v=…`). 값을 올리지 않으면 예전 파일이 계속 보입니다.
프론트엔드에는 publishable 키만 씁니다.

## v4 (2026-12-01) — 클레이 아트토이 & 정밀 리뉴얼

레퍼런스(알밤 그룹 클레이 마스코트)에 맞춰 **2.5D 납작 스탠디를 전부 걷어내고**,
18명 전원을 절차 생성 3D 아트토이로 다시 만들었습니다.

| 항목 | 내용 |
|---|---|
| 캐릭터 | `v3/figures.js` — Lathe(몸통) + Capsule(팔다리) + Sphere(눈) · `MeshPhysicalMaterial` (roughness 0.6 · clearcoat 0.16 · sheen 0.4) · 재질별 병합으로 1인 3~5 드로우콜 |
| 창조자 소품 | 회장=황금 태양 왕관·후광·망토 / 라파엘=금테 안경·깃펜 지팡이 / 수댕=물방울 체형·별빛 망토 / 어머님=달꽃·나침반 / 형님=정찰 모자·청동 견갑 / Pally=팔레트·붓 / 하크=실버 헤드셋 / Cue=화살표 커서 / 부이=구명튜브 / 키링=금빛 고리 |
| 초상화 | `qa/portraits.py` — 같은 3D 모델을 투명 배경으로 렌더해 `v3/img/*.webp` 21장 생성(드로어·모달과 3D가 100% 동일) |
| 지면 | `v3/env.js` — 흙·대리석·판석·목재·금속 **절차 PBR(컬러+노멀+거칠기)** |
| 정원수 | 굽은 줄기 + 여러 겹 잎 클러스터(둥근/소나무/벚꽃) — 원뿔 3단 소나무 제거 |
| 바위 | 다층 노이즈 스컬프팅 + 이끼 + 조약돌 군집 |
| 시설 | `v3/structures.js` — 다단 대리석 계단·아미랄리 링·회전 룬 / 2단 수반·물줄기·수면 / 목재 데크·파라솔·페어리 라이트 / 곡선 기와 누각 / 육각 결정 군집 / 황동 망원경 / 모닥불 |

### 검증
- `python3 qa/audit3d.py . --runtime qa/runtime.json` → **43/43 통과 (100점)**
- 실측: 18구 · 4행성 · 12시설 · 드로우콜 236 · 삼각형 27.9만 · 텍스처 41
- 캡처: `qa/shot.py`(모바일·데스크톱), `qa/tour.py`(4행성), `qa/portraits.py`(초상화)

> 카메라 기본값은 모바일 28 · 데스크톱 26 거리에서 인물이 화면 1/3을 차지하도록 잡았습니다.
