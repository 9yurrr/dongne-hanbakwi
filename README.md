# 동네 한 바퀴 — 평택 AI 추천 원정대

평택에 사는 사람이 금요일 밤 "주말에 동네에서 뭐 하지?" 고민될 때 여는, **AI 6곳이 이번 주 이름을 언급한 가게를 주말 3곳 미션으로 보여 주는 웹앱**입니다. 데이터 출처는 [GenRank.com](https://www.genrank.com/ko-kr) (2026-12-20 에디션).

> **공개 주소: https://dongne-hanbakwi-pyeongtaek.netlify.app/** (Netlify 무료 정적 호스팅, 2026-12-23 배포)

> ⭐ 이 앱이 유용하면 스타로 남겨 주세요.

![홈 화면](docs/screenshots/01-홈-모바일.png)

| 미션 코스 | 방문 도장 | 완주 카드 |
| --- | --- | --- |
| ![미션](docs/screenshots/02-미션-코스-모바일.png) | ![도장](docs/screenshots/03-방문도장-모바일.png) | ![완주 카드](docs/screenshots/04-완주카드-모바일.png) |

## 무엇을 하나요

1. **주말 3곳 미션 생성기** — 누구와 가는지(혼자·연인·친구·가족)와 테마(카페 & 맛집 산책 / 뷰티 리프레시 / 건강 충전 / 주말 나들이 / 생활 한 바퀴)를 고르면, AI가 이번 주 이름을 부른 평택 가게 3곳으로 코스가 짜입니다. 장소는 고를 때마다, "다시 뽑기"를 누를 때마다 달라지고, 코스 주소(`/mission/?with=…&theme=…&seed=…`)를 그대로 공유할 수 있습니다. 각 가게에는 네이버지도·카카오맵 검색 링크가 붙습니다.
2. **방문 도장·인증 게임** — 가게에 다녀온 뒤 도장을 찍습니다. 한 줄 메모와 사진(기기 안에서 최대 640px로 줄여 저장)은 선택이에요. 로그인 없이 브라우저 `localStorage`에 영구 저장되고, 3곳을 모두 채우면 도장판이 완성됩니다.
3. **완주 공유 카드** — 3곳을 완주하면 Canvas로 "이번 주말 평택 AI 원정대 완주 카드"(1080×1920, 9:16)를 그립니다. PNG로 저장하거나, 공유 링크(`/card/?c=…`)로 누구에게나 같은 카드를 보여 줄 수 있습니다. 카드에는 에디션·방문 장소·출처가 들어갑니다.
4. **가게 상세 카드** — "이 가게를 언급한 AI 서비스" 배지(평택 지역 패널 6곳), 주간 순위 변화 한 줄(지난주 → 이번 주, 이름을 부른 AI 수), AI 답변이 함께 인용한 출처 도메인 2~3개, GenRank.com 공식 페이지 링크(가게·업종·질문)를 보여 줍니다.
5. **업종 페이지** — 평택 23개 업종마다 이번 주 미션 카드 3장과 질문·공식 순위 링크. 정식 공개 전 업종(`places-dining`)은 "임시 집계" 안내와 `noindex`로 표시합니다.

모든 화면 아래에는 `측정 주 2026-12-20 · 출처: GenRank.com · 2026-12-20 에디션`과 "AI 추천은 품질·판매 순위가 아닙니다" 안내가 붙습니다.

## 빠르게 실행하기

```bash
npm install
npm run dev          # http://localhost:3000
npm run build        # 정적 내보내기 → out/
npm run preview      # out/ 을 http://localhost:4173 에서 미리 보기
```

- Next.js(App Router, TypeScript) 정적 내보내기(`output: 'export'`)입니다. 서버·DB·로그인이 없어 `out/` 폴더를 어떤 정적 호스팅에 올려도 그대로 동작합니다.
- **로그인 없음 — 테스트 계정이 필요 없습니다.** 도장·메모·사진은 사용자의 브라우저에만 저장됩니다.

### 환경변수

| 이름 | 용도 |
| --- | --- |
| `GENRANK_API_KEY` | 데이터 갱신 스크립트(`scripts/fetch-region.mjs`)가 GenRank API v2 를 호출할 때만 씁니다. |

- 키는 **환경변수로만** 읽습니다. `.env` 파일·코드·JSON·로그·README 어디에도 저장하지 않으며, `.gitignore`가 `.env*`와 `data/raw/`를 막습니다. `.env.example`에는 빈 값만 있습니다.
- 앱 자체(브라우저)는 GenRank API를 직접 호출하지 않습니다. 미리 받아 둔 공개 스냅샷 `data/pyeongtaek.json`만 읽습니다.

### 평택 스냅샷 다시 만들기

```bash
GENRANK_API_KEY=... node scripts/fetch-region.mjs            # API 호출 (업종 23개 → 약 49콜)
GENRANK_API_KEY=... node scripts/fetch-region.mjs --reuse-raw  # 새 호출 없이 data/raw/ 로 재가공
```

- 원본 API 응답은 `data/raw/`(gitignore)에만 두고, 공개 스냅샷 `data/pyeongtaek.json`에는 **업종별 상위 3곳의 미션 카드 정보(언급 AI 배지·인용 출처 요약·주간 변화)** 만 담습니다. 지수 전체를 재배포하지 않습니다.
- 호출 간격은 `X-RateLimit-Remaining`/`Reset` 헤더를 보고 스스로 조절하고, 429가 오면 `Retry-After`만큼 기다립니다.
- 일요일(KST)은 한도가 낮으므로(10/분·100/일) 갱신은 **월요일 오전**에 합니다. 새 주 측정이 끝나면(일요일 00:00 KST 시작 주) 다시 받아 `data/pyeongtaek.json`을 갱신하면 화면·메타·사이트맵이 함께 바뀝니다.

## 쓴 GenRank API v2 경로

기본 URL `https://www.genrank.com/api/v2`, 모든 요청에 `language=ko`, 인증은 `Authorization: Bearer $GENRANK_API_KEY`.

| 용도 | 경로 |
| --- | --- |
| 지역 확인 (평택시 `gg-pyeongtaek`·`719468c2-bf01-4e5b-b5eb-7b9c644dc9b7`) | `GET /regions?language=ko` |
| 최신 완료 에디션 확인 | `GET /runs?language=ko&weeks=2` |
| 지역 패널(가중치 6곳) 확인 | `GET /models?language=ko&scope=regional` |
| 지역 질문 결과 (응답 원문·엔티티·인용·4주 셀) | `GET /questions/{leaf}--gg-pyeongtaek/results?language=ko&region_id={id}` |
| 지역 질문 주간 히스토리 (모델별 언급 여부·순위) | `GET /questions/{leaf}--gg-pyeongtaek/history?language=ko&region_id={id}&weeks=6` |

- 23개 업종: `places-cafes`, `places-dining`(임시 집계), `places-study-cafes`, `services-beauty-hair`, `services-beauty-nails`, `services-beauty-skincare`, `services-beauty-spa`, `services-beauty-barber`, `services-fitness-gyms`, `services-fitness-yoga`, `services-fitness-pt`, `services-health-dental`, `services-health-oriental`, `services-health-dermatology`, `places-campsites`, `places-golf-courses`, `services-fitness-golf`, `services-events-photography`, `services-events-florists`, `services-education-art`, `services-pets-grooming`, `services-pets-vets`, `services-auto-wash`.
- 사이트 HTML은 긁지 않았고, API 응답만 사용했습니다.

## 집계 방식과 한계

- **대상 셀**: `cells_4w.cells` (4주 창 `2026-11-29 ~ 2026-12-20`)에서 **현재 평택 지역 패널 6곳만** 사용합니다(네이버 AI 브리핑 · GPT · Claude · 구글 AI 개요 · Gemini · 네이버 AI탭). 응답의 `models[]`에 없는 은퇴 모델(예: Microsoft Copilot · Google AI Mode)은 자동으로 빠집니다.
- **자체 점수**: `Σ (모델 가중치 × mentions × (11 − mean_rank))` 로 정렬해 업종별 상위 3곳을 미션 카드로 담습니다. 점수는 화면에 내보내지 않고, 화면에는 "AI 6곳 중 N곳이 이름을 불렀어요"만 보여 줍니다.
- **주간 변화**: `history`의 모델별 `mentioned`에서 현재 패널 6곳만 골라, 지난주(`2026-12-13`)와 이번 주(`2026-12-20`)에 이름을 부른 AI 수를 비교한 한 줄 요약입니다.
- **인용 출처**: 이번 주 응답 중 이 가게를 언급한 AI 답변들이 함께 인용한 도메인을 세어 상위 3개를 보여 줍니다.
- **한계**: GenRank 공식 지역 점수 산식은 비공개라, 이 순서는 **자체 집계**입니다(평택 카페에서 공식 1~3위 순서를 재현했지만 점수는 공식의 약 0.42배로 비례). 그래서 모든 카드·푸터에 "공식 순위는 GenRank.com에서 확인하세요" 링크를 함께 둡니다. 공식 순위와 순서가 다를 수 있는 업종이 있습니다.
- **1위 표기 규칙**: 1위 마크·배지는 만들지 않았고, 화면의 번호(1·2·3)는 "미션 카드 번호(우리 집계 순서)"입니다. "GenRank.com이 추천·인증·보증·선정했다"는 표현을 쓰지 않습니다.

## 검색 노출·안정성

- 정적 생성(SSG): 홈·미션·도장·카드 + 업종 23 + 가게 69 + `sitemap.xml`·`robots.txt`·404 (총 101개 정적 페이지). 첫 HTML에 본문 내용이 들어 있습니다.
- 페이지마다 `<title>`·description·`og:image`(`/og.png`, 1200×630)와 정규 주소를 두고, 업종·가게마다 따로 열리는 주소(`/r/gg-pyeongtaek/{업종}` · `/r/gg-pyeongtaek/{업종}/{가게}`)를 가집니다.
- 정식 공개 전 업종은 `robots: noindex` + "임시 집계" 안내, 도장·카드 페이지(`/stamps/`, `/card/`)는 `noindex`입니다.
- 빈 결과: 측정 전 업종·누락 업종은 "준비 중" 안내와 GenRank 링크로 대체합니다(`data/pyeongtaek.json`의 `missing` 배열). API 오류·한도 초과는 스크립트가 `Retry-After` 후 재시도하고, 실패한 업종은 목록에서 빼고 기록합니다.
- 화면의 모든 수치는 `data/pyeongtaek.json`(API 응답으로 만든 스냅샷)에서 나오며, 지어낸 값이 없습니다.

## 점검 (E2E)

정적 빌드를 실제 Chromium(Playwright)으로 열어 홈 → 미션 생성 → 방문 도장(사진·메모) → 완주 카드(PNG 다운로드·공유 링크) → 가게 상세 → 업종 페이지 → 공유 링크 재현 → 404 까지 41개 항목을 확인합니다. 콘솔 오류 0건.

```bash
npm run build
python3 -m http.server 4173 --directory out &
python3 tests/e2e_check.py          # 스크린샷은 downloads/contest-proofs/2027-01-11-genrank-2027/mvp-screenshots/ 로
```

- 최신 결과: **41/41 통과 · 콘솔 오류 0건** (2026-12-21, 모바일 390×844 · 데스크톱 1440×900).
- 증빙 스크린샷: `downloads/contest-proofs/2027-01-11-genrank-2027/mvp-screenshots/` (01 홈, 02 미션 코스, 03 방문 도장, 04 완주 카드, 05 가게 상세, 06 업종 페이지, 07 홈 데스크톱).

## 폴더 구조

```
dongne-hanbakwi/
├─ data/
│  ├─ pyeongtaek.json        # 공개 스냅샷 (업종 23 × 상위 3곳 + AI 배지·출처 요약·주간 변화)
│  └─ raw/                   # GenRank 원본 응답 (gitignore — 재배포하지 않음)
├─ scripts/fetch-region.mjs  # GenRank API v2 → 스냅샷 생성기
├─ src/
│  ├─ app/                   # 홈, /mission, /stamps, /card, /r/[region]/[leaf]/[entity], sitemap, robots
│  ├─ components/            # MissionPlanner, StampBoard, CompletionCard, PlaceTicket, AiMentionStamps …
│  └─ lib/                   # data.ts(스냅샷 접근), mission.ts(코스 생성), storage.ts(localStorage·공유 링크)
├─ public/fonts/             # Pretendard · NanumMyeongjo (woff2 부분집합)
├─ tests/e2e_check.py        # Playwright 점검 스크립트
└─ out/                      # `npm run build` 정적 출력 (gitignore)
```

## 데이터 출처·라이선스

- 데이터: **GenRank.com** (GenRank API v2, 2026-12-20 에디션, 방법론 v7.2). 출처 표기: `Source: GenRank.com` / `출처: GenRank.com`.
- GenRank.com Data 이용 규칙에 따라 공개 응답을 자체 제품 화면에 사용하며, 지수 전체를 데이터베이스·사이트·데이터 상품으로 재배포하지 않습니다. 변형·재가중한 수치를 GenRank.com의 공식 결과인 것처럼 표시하지 않고, GenRank.com의 추천·보증을 암시하지 않습니다.
- 코드: MIT (`LICENSE`). 폰트: Pretendard(SIL OFL), NanumMyeongjo(NAVER, SIL OFL).

## 변경 기록

- **2026-12-21 · v0.1 (MVP)** — GenRank API v2 평택 스냅샷(23개 업종, 49콜) 생성. 홈·업종·가게 상세·미션 생성기·방문 도장·완주 카드(Canvas PNG)·공유 링크·정적 메타·사이트맵·robots 구현. E2E 41항목 통과.
- **2026-12-23 · v0.1 배포** — `https://dongne-hanbakwi-pyeongtaek.netlify.app/` 공개 배포(Netlify 정적 호스팅, 정적 출력 `out/` 그대로 업로드). `SITE_URL`(메타·canonical·og:image·sitemap·robots)을 배포 주소로 갱신. 배포 URL 대상 E2E 41/41 통과 · 콘솔 오류 0건 · API 키 노출 0건.
