# 동네 한 바퀴 — 평택 AI 추천 원정대

평택에 사는 사람이 금요일 밤 "주말에 동네에서 뭐 하지?" 고민될 때 여는, **AI 6곳이 이번 주 이름을 언급한 가게를 주말 3곳 미션으로 보여 주는 웹앱**입니다. 데이터 출처는 [GenRank.com](https://www.genrank.com/ko-kr) (2026-12-20 에디션).

> **공개 주소: https://dongne-hanbakwi-pyeongtaek.netlify.app/** (Netlify — 정적 사이트 `out/` + 서버 함수 `/api/genrank`)
>
> ⭐ 이 앱이 유용하면 스타로 남겨 주세요.

![홈 화면](screenshots/01_홈_모바일.png)

| 이번 주 발견한 의외의 사실 | 미션 만들기 (실시간 API) | 미션 — 로딩 · 오류 · 빈 결과 상태 |
| --- | --- | --- |
| ![인사이트](screenshots/02_홈_인사이트_모바일.png) | ![미션](screenshots/08_미션_실시간_코스_모바일.png) | ![상태 UI](screenshots/07_미션_로딩_스켈레톤_모바일.png) |

—

## 2차 보완에서 바뀐 것 (2026-12-24, v0.2)

예선 1차 심사(46.0/80)의 지적을 반영해 아래를 고쳤습니다. 자세한 목록은 [변경 기록](#변경-기록)에 있습니다.

| 심사 지적 | 보완 |
| --- | --- |
| 「GenRank.com API를 씀」 확인 불가 (탈락 사유) · 핵심 결과를 API 응답으로 만든다 0/2 | **서버 함수 `/api/genrank`** (`netlify/functions/genrank.mjs`)가 `https://www.genrank.com/api/v2` 를 **실시간 호출**해 코스를 계산. 프론트(홈 연결 배지 · 미션 생성기)가 이 엔드포인트를 실제로 조회. 키 없음/오류/지연 시 스냅샷 폴백 + `source: "live" \| "snapshot"` |
| 빈 결과·느린 응답·API 오류 안내 0/3 | **로딩 스켈레톤**, **느린 응답(4.5초+) 안내 + 스냅샷 먼저 보기**, **API 오류 배너 + 다시 시도**, **필터 0건 안내 + 초기화 버튼**, 스냅샷 폴백 배너 |
| 개별 자료 GenRank.com 링크 0.8/5 | **업종 원장 23행·미션 카드(티켓) 3곳·미션 코스 각 stop·인사이트 카드·변동 리스트**마다 그 자료가 나온 GenRank.com 페이지(가게 `/e/…` · 업종 `/c/…/r/gg-pyeongtaek` · 질문 `/q/…`)로 가는 개별 링크 |
| 페이지별 og:image 미확인 | **94장의 고유 og:image** — 홈 `og.png` · 미션 `og/mission.png` · 업종 23장 `og/category/{key}.png` · 가게 69장 `og/place/{key}/{cardNo}.png` (모두 1200×630, HTTP 200) |
| 독창성 1.5 · 데이터의 새 쓰임 2.5 · 다시 찾아올 이유 0.8 | 스냅샷에서 자동 계산한 **「이번 주 평택에서 발견한 의외의 사실」 카드 5장(계산 근거 명시)**, **「지난 주 대비 변동」**, **재방문 훅(이번 주 내 미션 이어 하기 · 다음 에디션 D-day · 새 에디션 배너)**, **예산·이동수단 필터**로 코스가 실제로 달라짐 |
| 모바일 완성도 증빙 부족 | 모바일 390×844 화면 캡처 17장 + 데스크톱 1장 (`screenshots/`), Playwright E2E 105개 점검 |

---

## 무엇을 하나요

1. **주말 3곳 미션 생성기 — 실시간 GenRank API v2** — 누구와 가는지(혼자·연인·친구·가족), 테마 5종, **예산(상관없음/가볍게/든든하게)**, **이동수단(상관없음/걸어서·대중교통/차로 이동)**을 고르면 `/api/genrank`가 GenRank API v2 응답으로 3곳 코스를 계산합니다. "다시 뽑기"를 누르면 다른 조합이 나오고, 코스 주소(`/mission/?with=…&theme=…&seed=…&budget=…&transport=…`)를 그대로 공유할 수 있습니다. 각 가게에는 네이버지도·카카오맵 검색 링크와 개별 GenRank.com 링크 3개가 붙습니다.
   - 예산·이동수단은 **업종 성격에 따른 편집 분류**입니다(실제 가격·거리를 조회하지 않음). 필터에 따라 후보 업종과 고르는 가게가 달라지고, 맞는 업종이 없으면 0건 안내 + 필터 초기화 버튼이 나옵니다(예: 혼자 × 건강 충전 × 가볍게).
2. **방문 도장·인증 게임** — 가게에 다녀온 뒤 도장을 찍습니다. 한 줄 메모와 사진(기기 안에서 최대 640px로 줄여 저장)은 선택이에요. 로그인 없이 브라우저 `localStorage`에 영구 저장되고, 3곳을 모두 채우면 도장판이 완성됩니다.
3. **완주 공유 카드** — 3곳을 완주하면 Canvas로 "이번 주말 평택 AI 원정대 완주 카드"(1080×1920, 9:16)를 그립니다. PNG로 저장하거나, 공유 링크(`/card/?c=…`)로 누구에게나 같은 카드를 보여 줄 수 있습니다.
4. **가게 상세 카드** — "이 가게를 언급한 AI 서비스" 배지(평택 지역 패널 6곳), 주간 변화 한 줄, AI 답변이 함께 인용한 출처 도메인 2~3개, GenRank.com 개별 페이지 링크(가게·업종 순위·질문), 페이지 고유 og:image.
5. **업종 페이지** — 평택 23개 업종마다 미션 카드 3장. 카드마다 그 가게의 GenRank.com 페이지·업종 순위·질문 페이지 링크가 붙습니다. 정식 공개 전 업종(`places-dining`)은 "임시 집계" 안내와 `noindex`로 표시합니다.
6. **이번 주 발견 · 지난 주 대비 변동 · 재방문 훅** — 홈에서
   - 「이번 주 평택에서 발견한 의외의 사실」 카드 5장: 최대 상승 가게(평택 소풍정원 캠핑장 ▲3), AI끼리 가장 갈린 업종(미용실 평균 2.0/6곳 ↔ 동물병원 6.0/6곳), 숨은 강자(리안헤어 평택역점 — AI 2곳이 8회 언급), 인용 1위 도메인(m.place.naver.com 228회), 이번 주 변동 요약(22곳 ▲ · 21곳 ▼ · 26곳 그대로). **모두 `data/pyeongtaek.json`에서 자동 계산하고 계산 근거를 카드에 적습니다.**
   - 「지난 주 대비 변동」: 지난주(2026-12-13) → 이번 주(2026-12-20) 이름을 부른 AI 수가 바뀐 곳 상승 5·하락 3 (각 항목 GenRank 링크).
   - 「다시 오면 달라지는 것」: 이번 주 내 미션(저장된 코스·도장 진행) 이어 하기, 다음 에디션(2026-12-27) D-day, 지난 방문과 에디션이 다르면 "새 에디션" 배너, 매주 새 측정이 끝나면 갱신된다는 안내.
   - 「업종·가게 이름으로 찾기」: 23개 업종 원장을 브라우저에서 거르고, 0건이면 안내 + "검색어 지우기" 초기화 버튼.
7. **실시간 연결 배지** — 첫 화면에서 `/api/genrank`(상태)를 호출해 `실시간 연결 · GenRank.com API v2 · 최신 에디션 2026-12-20 (276ms · 1회 호출)` 또는 `스냅샷 모드`를 보여 줍니다.

모든 화면 아래에는 `측정 주 2026-12-20 · 출처: GenRank.com · 2026-12-20 에디션`과 "AI 추천은 품질·판매 순위가 아닙니다" 안내가 붙습니다.

---

## GenRank.com API v2 호출 경로 (실시간)

### 1) 서버 함수 `/api/genrank` — `netlify/functions/genrank.mjs`

- 기본 URL `https://www.genrank.com/api/v2`, 모든 요청에 `language=ko`, 인증은 `Authorization: Bearer $GENRANK_API_KEY`.
- 키는 **환경변수 `GENRANK_API_KEY`로만** 읽습니다. 코드·스냅샷·응답·로그 어디에도 남기지 않으며, 응답에 키·토큰·헤더가 포함되지 않습니다.
- 서버 함수가 직접 호출하는 경로:

| 용도 | 경로 | 호출 시점 |
| --- | --- | --- |
| 연결 상태 확인 | `GET /runs?language=ko&weeks=2` | `GET /api/genrank` (홈 연결 배지) · 60초 메모리 캐시 |
| 지역 확인(평택시 `gg-pyeongtaek`) | `GET /regions?language=ko` | 첫 미션 요청 시 · 6시간 메모리 캐시 |
| 지역 질문 결과 | `GET /questions/{leaf}--gg-pyeongtaek/results?language=ko&region_id={id}` | 미션 요청 시 업종마다 |
| 지역 질문 주간 히스토리 | `GET /questions/{leaf}--gg-pyeongtaek/history?language=ko&region_id={id}&weeks=6` | 미션 요청 시 업종마다 |

- 미션 요청 1건 = 후보 업종 3개 × (results + history) + regions(캐시 전 1회) ≈ **최대 7콜**. 업종 집계는 10분 메모리 캐시로 쿼터를 보호합니다.
- 응답 예 (`GET /api/genrank?with=couple&theme=taste&seed=7&budget=any&transport=any`):

```json
{
  "ok": true,
  "resource": "mission",
  "apiBase": "https://www.genrank.com/api/v2",
  "source": "live",
  "degraded": false,
  "partial": false,
  "edition": "2026-12-20",
  "latencyMs": 1130,
  "calls": 7,
  "liveCategories": ["places-cafes", "places-dining", "services-events-florists"],
  "notice": null,
  "mission": {
    "title": "연인과 함께하는 카페 & 맛집 산책",
    "stops": [
      { "order": 1, "categoryShort": "카페·베이커리", "name": "메인스트리트", "aiCount": 6, "aiOutOf": 6,
        "entityUrl": "https://www.genrank.com/ko-kr/e/…", "genrankCategoryRankUrl": "https://www.genrank.com/ko-kr/c/places-cafes/r/gg-pyeongtaek", "questionUrl": "…" }
    ]
  }
}
```

- **`source`** 는 언제나 `"live"` 또는 `"snapshot"` 두 값 중 하나입니다.
  - `"live"`: 위 API v2 응답만으로 코스를 계산(`degraded: false`).
  - `"snapshot"`: 키 미설정 · API 시간 초과(5.5초) · HTTP 오류 · 한도 초과(429) · 응답 파싱 실패 시 **저장된 스냅샷 `data/pyeongtaek.json`** 으로 안전하게 폴백(`degraded: true`, `notice` 에 친절한 안내). 일부 업종만 실패하면 모자란 자리만 스냅샷으로 채웁니다(`partial: true`, `source: "snapshot"`).
- 상태 응답 예 (`GET /api/genrank`, 키 있음): `{ "source": "live", "edition": "2026-12-20", "methodologyVersion": "7.2", "calls": 1, "latencyMs": 276, "notice": null }`
- 키가 없을 때: `{ "source": "snapshot", "degraded": true, "edition": "2026-12-20", "calls": 0, "notice": "서버에 GENRANK_API_KEY가 설정되지 않아 …" }`
- `GET /api/genrank?resource=bogus` → 400, `POST` → 405. 다른 `resource` 는 `status`(기본) · `mission` 만 지원합니다.

### 2) 프론트엔드가 실제로 부르는 곳

| 화면 | 호출 | 표시 |
| --- | --- | --- |
| 홈 첫 화면 `src/components/LiveApiBadge.tsx` | `GET /api/genrank` (resource=status) | `실시간 연결 … (276ms · 1회 호출)` / `스냅샷 모드` + `다시 확인` / `실시간 API 확인 실패` + `다시 시도` |
| 미션 만들기 `src/components/MissionPlanner.tsx` | `GET /api/genrank?with={동행}&theme={테마}&seed={시드}&budget={예산}&transport={이동수단}` — 코스 만들기 · 다시 뽑기 · 공유 링크 열기 | 로딩 스켈레톤 → `✓ 실시간 GenRank.com API v2 응답으로 방금 계산했어요 · 에디션 2026-12-20 · API 7회 호출 · 1130ms` / 스냅샷 폴백 배너 + `실시간으로 다시 시도` / 오류 배너 + `다시 시도` |

- 응답을 아예 받지 못할 때(네트워크 오류·5xx)는 브라우저 안의 **같은 코어**(`lib/genrank-core.mjs` + `data/pyeongtaek.json`)로 코스를 만들어 화면이 비지 않게 하고, 오류 배너와 `다시 시도` 버튼을 보여 줍니다.
- `lib/genrank-core.mjs` 는 스크립트(`scripts/fetch-region.mjs`) · 서버 함수 · 브라우저가 **같은 집계·코스 규칙**을 쓰도록 한곳에 모은 코어입니다(의존성 없음).

### 3) 쓴 GenRank API v2 경로 전체 (배치 스크립트 포함)

`scripts/fetch-region.mjs`(평택 스냅샷 생성기)와 서버 함수가 함께 쓰는 경로:

| 용도 | 경로 |
| --- | --- |
| 지역 확인 (평택시 `gg-pyeongtaek`·`719468c2-bf01-4e5b-b5eb-7b9c644dc9b7`) | `GET /regions?language=ko` |
| 최신 완료 에디션 확인 | `GET /runs?language=ko&weeks=2` |
| 지역 패널(가중치 6곳) 확인 | `GET /models?language=ko&scope=regional` |
| 지역 질문 결과 (응답 원문·엔티티·인용·4주 셀) | `GET /questions/{leaf}--gg-pyeongtaek/results?language=ko&region_id={id}` |
| 지역 질문 주간 히스토리 (모델별 언급 여부·순위) | `GET /questions/{leaf}--gg-pyeongtaek/history?language=ko&region_id={id}&weeks=6` |

- 23개 업종: `places-cafes`, `places-dining`(임시 집계), `places-study-cafes`, `services-beauty-hair`, `services-beauty-nails`, `services-beauty-skincare`, `services-beauty-spa`, `services-beauty-barber`, `services-fitness-gyms`, `services-fitness-yoga`, `services-fitness-pt`, `services-health-dental`, `services-health-oriental`, `services-health-dermatology`, `places-campsites`, `places-golf-courses`, `services-fitness-golf`, `services-events-photography`, `services-events-florists`, `services-education-art`, `services-pets-grooming`, `services-pets-vets`, `services-auto-wash`.
- 사이트 HTML은 긁지 않았고, API 응답만 사용했습니다. 응답에는 업종별 상위 3곳(미션 카드)만 담습니다 — 지수 전체를 재배포하지 않습니다.

---

## 상태 처리 (로딩 · 느린 응답 · 오류 · 빈 결과)

| 상황 | 화면 | 코드 |
| --- | --- | --- |
| 응답을 기다리는 동안 | 3장의 **스켈레톤 카드** + `이번 주 평택 응답을 불러와 3곳 코스를 계산하고 있어요…` (`data-loading="mission"`) | `MissionPlanner.tsx` `.course-skeleton` |
| 4.5초 넘게 느릴 때 | `평소보다 오래 걸리고 있어요 (4.5초 이상).` + **`저장된 스냅샷으로 먼저 보기`** 버튼 (`data-slow="true"`) | `slow` 타이머 → `useSnapshotNow()` |
| API 응답 실패(5xx·네트워크) | **오류 배너** `GenRank.com API 응답을 받지 못했어요. 우선 저장된 스냅샷(2026-12-20 에디션)으로 코스를 만들었어요.` + **`다시 시도`** (`data-banner="api-error"`, `data-retry="api"`) | `catch` → 스냅샷 로컬 폴백 → `retry()` |
| 서버가 스냅샷으로 폴백 | **노란 배너** `지금은 스냅샷으로 보여 드려요. …` + **`실시간으로 다시 시도`** (`data-banner="snapshot"`) | 응답 `source:"snapshot"` · `notice` |
| 필터 결과 0건 | **빈 결과 안내** `이 조건에 맞는 업종이 아직 없어요.` + 조건 표시 + **`필터 초기화 (3곳 코스 다시 만들기)`** (`data-empty="mission"`, `data-reset="filters"`) | `buildCourse().empty` |
| 3곳을 못 채운 경우 | `조건에 맞는 업종이 N곳뿐이라 N곳 코스로 만들었어요.` (`data-shortened="mission"`) | `buildCourse().shortened` |
| 업종 찾기 0건 | `'…'에 맞는 업종이나 대표 가게를 찾지 못했어요.` + **`검색어 지우기 (전체 23개 업종 보기)`** (`data-ledger-empty`) | `CategoryLedger.tsx` |
| 홈 상태 배지 실패 | `실시간 API 확인 실패 — 저장된 스냅샷(2026-12-20 에디션)으로 표시 중이에요.` + **`다시 시도`** | `LiveApiBadge.tsx` |

---

## 이번 주 발견 · 재방문 훅 · 필터

### 「이번 주 평택에서 발견한 의외의 사실」 (자동 계산, `src/lib/insights.ts`)

| 카드 | 제목(2026-12-20 에디션) | 계산 근거(화면 표기) |
| --- | --- | --- |
| 01 이번 주 최대 상승 | 평택 소풍정원 캠핑장, 지난주보다 3곳 더 불렸어요 | `weekly.prevAi` 3 → `latestAi` 6 (▲3) — 69곳 중 최댓값(평택 소풍정원 캠핑장·동진골프앤피트니스클럽·그레이스짐 공동 3곳), 2026-12-13 → 2026-12-20 |
| 02 AI끼리 가장 갈린 업종 | '미용실' — AI끼리 가장 갈렸어요 (평균 2.0/6곳) | 정식 공개 업종 22개의 상위 3곳 `aiCount` 평균 최솟값(미용실·스파·치과 2.0)과 최댓값(동물병원 6.0) |
| 03 숨은 강자 | 리안헤어 평택역점, AI 2곳만 불렀는데 8회 언급 | `mentions ÷ aiCount = 8 ÷ 2 = 4.0` — 만장일치가 아닌 69곳 중 최댓값 (`cells_4w.mentions`) |
| 04 AI 답변의 인용 1위 | AI 답변은 'm.place.naver.com'을 가장 많이 함께 인용했어요 | `citations`(가게별 상위 3개 도메인) 합산 — m.place.naver.com 228회, map.naver.com 223회, blog.naver.com 195회 |
| 05 지난 주와 비교하면 | 69곳 중 22곳이 더 많이 불렸어요 | `weekly.delta` > 0 22곳 · < 0 21곳 · = 0 26곳, 최대 하락 미소로한의원 평택(5 → 1) |

수치는 모두 `data/pyeongtaek.json`(GenRank API v2 응답 집계)에서 계산하며, 코드에 값을 적어 두지 않았습니다. 에디션이 갱신되면 카드 문구와 숫자도 자동으로 바뀝니다.

### 「지난 주 대비 변동」 (`src/components/WeeklyMovers.tsx`)

- 상승 5곳(평택 소풍정원 캠핑장 ▲3 · 동진골프앤피트니스클럽 ▲3 · 그레이스짐 ▲3 · 호커스포커스로스터스 ▲2 · 평택사랑인한의원 ▲2), 하락 3곳(미소로한의원 평택 ▼4 · 디케이워시 고덕점 ▼3 · 멍브라운 ▼3) — 각 항목 가게 상세 링크 + GenRank 가게 페이지 링크.

### 「다시 오면 달라지는 것」 (재방문 훅, `src/components/WeeklyRevisit.tsx`)

- **이번 주 내 원정 미션**: 저장된 코스 제목 · `3곳 중 N곳 도장 완료` 진행 바 · `도장판 이어서 하기` / `도장판 · 완주 카드 보기` 링크 (localStorage만 사용, 로그인 없음).
- **다음 에디션 D-day**: 다음 측정 주(현재 에디션 + 7일 = 2026-12-27)까지 `D-3` 칩. 매주 새 측정이 끝나면 GenRank API v2를 다시 읽어 변동·인사이트가 새 숫자로 바뀐다고 안내.
- **새 에디션 배너**: 지난 방문 때의 에디션(`dongne-hanbakwi.v1.lastSeenEdition`)과 현재 에디션이 다르면 `새 에디션이 나왔어요` + `지난 주 대비 변동 보기` 버튼을 한 번 보여 줍니다.

### 예산 · 이동수단 필터 (`lib/genrank-core.mjs`)

- 동행 4 × 테마 5 × 예산 3 × 이동수단 3 = 180조합 중 **152조합 3곳 코스 · 16조합 2곳 · 12조합 0건**(빈 결과 안내 + 초기화로 연결).
- 예: `연인 × 카페 & 맛집 산책` → 상관없음: 카페 → 식당 → 꽃집 / 가볍게: 카페 → 꽃집 → 스터디카페 / 든든하게: 식당 → 사진 스튜디오 → 미용실. `친구 × 주말 나들이` → 차로: 캠핑장·스크린골프·골프장 / 걸어서: 사진 스튜디오·꽃집·미술학원.
- seed 해시에 `budget`·`transport`를 포함해, 같은 업종이 남아도 고르는 가게가 달라집니다. 후보 업종 순서는 `THEMES[].picks`(동행별 기본) → `THEMES[].pool`(같은 테마 후보) → `CATEGORIES[].budget`/`mobility` 태그로 거릅니다.

---

## 검색 노출 · 페이지별 og:image

- 정적 생성(SSG): 홈·미션·도장·카드 + 업종 23 + 가게 69 + `sitemap.xml`·`robots.txt`·404 (101개 정적 페이지). 첫 HTML에 본문 내용이 들어 있습니다(업종 원장·인사이트·변동·재방문 훅 모두 서버 렌더).
- **페이지별 고유 og:image 94장** (1200×630 PNG, `scripts/generate-og.py` 로 생성 · `public/og/`):

| 페이지 | 수 | og:image URL |
| --- | --- | --- |
| 홈 `/` | 1 | `https://dongne-hanbakwi-pyeongtaek.netlify.app/og.png` |
| 미션 `/mission/` | 1 | `…/og/mission.png` |
| 업종 `/r/gg-pyeongtaek/{leaf}/` | 23 | `…/og/category/{leaf}.png` (예: `/og/category/places-cafes.png`) |
| 가게 `/r/gg-pyeongtaek/{leaf}/{slug}/` | 69 | `…/og/place/{leaf}/{cardNo}.png` (예: `/og/place/places-cafes/1.png`) |

  각 페이지의 `og:image`·`og:image:width/height/alt`·`twitter:image` 가 그 페이지의 제목·가게 이름·AI 언급 수·측정 주·출처로 그려집니다. 모든 이미지 URL 은 배포 후 HTTP 200 을 실측 확인했습니다(아래 「배포 후 실측」).
- 페이지마다 `<title>`·description·정규 주소를 두고, 업종·가게마다 따로 열리는 주소(`/r/gg-pyeongtaek/{업종}` · `/r/gg-pyeongtaek/{업종}/{가게}`)를 가집니다.
- 정식 공개 전 업종은 `robots: noindex` + "임시 집계" 안내, 도장·카드 페이지(`/stamps/`, `/card/`)는 `noindex`입니다.

---

## 빠르게 실행하기

```bash
npm install
npm run dev               # http://localhost:3000 (정적 UI. /api/genrank 는 아래 로컬 서버로 확인)
npm run build             # 정적 내보내기 → out/
node tests/local_server.mjs --port 4173          # out/ + /api/genrank(함수) 로컬 서버
node tests/local_server.mjs --port 4174 --no-key # (선택) 키 없는 스냅샷 폴백 확인용
npm run og                # 페이지별 og:image 94장 재생성 (python3 + Pillow + 한글 폰트)
```

- Next.js(App Router, TypeScript) **정적 내보내기**(`output: 'export'`) + **Netlify Functions v2** 서버 함수 1개(`netlify/functions/genrank.mjs` → `/api/genrank`). `netlify.toml` 에 `publish = "out"`, `functions = "netlify/functions"` 를 둡니다.
- **로그인 없음 — 테스트 계정이 필요 없습니다.** 도장·메모·사진은 사용자의 브라우저에만 저장됩니다.

### 환경변수

| 이름 | 설정 위치 | 용도 |
| --- | --- | --- |
| `GENRANK_API_KEY` | Netlify 사이트 환경변수(Production) · 로컬 셸 · 배치 스크립트 | 서버 함수 `/api/genrank` 와 `scripts/fetch-region.mjs` 가 GenRank API v2 를 호출할 때만 씁니다. |

- 키는 **환경변수로만** 읽습니다. `.env` 파일·코드·JSON·로그·README 어디에도 저장하지 않으며, `.gitignore`가 `.env*`와 `data/raw/`를 막습니다. `.env.example`에는 빈 값만 있습니다.
- Netlify 에 설정하는 명령(값은 셸 변수로만 넘겨 기록에 남기지 않음): `netlify env:set GENRANK_API_KEY "$GENRANK_API_KEY" --site <SITE_ID> --context production --secret`
- 키가 없는 환경에서도 앱은 그대로 동작합니다(모든 결과가 `source: "snapshot"` 스냅샷 기준으로 표시).

### 평택 스냅샷·og 이미지 다시 만들기 (매주 월요일 오전)

```bash
GENRANK_API_KEY=... node scripts/fetch-region.mjs             # API 호출 (업종 23개 → 약 49콜)
GENRANK_API_KEY=... node scripts/fetch-region.mjs --reuse-raw  # 새 호출 없이 data/raw/ 로 재가공
python3 scripts/generate-og.py                                 # 페이지별 og:image 94장 재생성
npm run build                                                  # out/ 재빌드 (인사이트·변동·메타도 새 에디션으로)
netlify deploy --prod --no-build --dir=out --functions=netlify/functions --site <SITE_ID>  # 재배포
```

- 원본 API 응답은 `data/raw/`(gitignore)에만 두고, 공개 스냅샷 `data/pyeongtaek.json`에는 **업종별 상위 3곳의 미션 카드 정보(언급 AI 배지·인용 출처 요약·주간 변화)** 만 담습니다. 지수 전체를 재배포하지 않습니다.
- 호출 간격은 `X-RateLimit-Remaining`/`Reset` 헤더를 보고 스스로 조절하고, 429가 오면 `Retry-After`만큼 기다립니다. 일요일(KST)은 한도가 낮으므로(10/분·100/일) 갱신은 **월요일 오전**에 합니다.
- 미션 코스의 **실시간 경로(`/api/genrank`)** 는 별도 배포 없이도 GenRank API v2 의 최신 응답을 읽습니다(업종 10분 캐시). 정적 페이지(홈 인사이트·변동·업종·가게·og 이미지)는 위 스냅샷 갱신으로 새 에디션에 맞춥니다.

## 집계 방식과 한계

- **대상 셀**: `cells_4w.cells` (4주 창 `2026-11-29 ~ 2026-12-20`)에서 **현재 평택 지역 패널 6곳만** 사용합니다(네이버 AI 브리핑 · GPT · Claude · 구글 AI 개요 · Gemini · 네이버 AI탭). 응답의 `models[]`에 없는 은퇴 모델(예: Microsoft Copilot · Google AI Mode)은 자동으로 빠집니다.
- **자체 점수**: `Σ (모델 가중치 × mentions × (11 − mean_rank))` 로 정렬해 업종별 상위 3곳을 미션 카드로 담습니다. 점수는 화면에 내보내지 않고, 화면에는 "AI 6곳 중 N곳이 이름을 불렀어요"만 보여 줍니다.
- **주간 변화**: `history`의 모델별 `mentioned`에서 현재 패널 6곳만 골라, 지난주(`2026-12-13`)와 이번 주(`2026-12-20`)에 이름을 부른 AI 수를 비교한 한 줄 요약입니다.
- **인용 출처**: 이번 주 응답 중 이 가게를 언급한 AI 답변들이 함께 인용한 도메인을 세어 상위 3개를 보여 줍니다.
- **한계**: GenRank 공식 지역 점수 산식은 비공개라, 이 순서는 **자체 집계**입니다. 그래서 모든 카드·푸터에 "공식 순위는 GenRank.com에서 확인하세요" 링크를 함께 둡니다. 공식 순위와 순서가 다를 수 있는 업종이 있습니다.
- **1위 표기 규칙**: 1위 마크·배지는 만들지 않았고, 화면의 번호(1·2·3)는 "미션 카드 번호(우리 집계 순서)"입니다. "GenRank.com이 추천·인증·보증·선정했다"는 표현을 쓰지 않습니다.
- **예산·이동수단 분류**: 실제 가격·거리를 조회하지 않고 업종 성격으로 편집 분류한 태그(`budget: light|hearty`, `mobility: walk|car`)입니다. 화면에도 그렇게 적습니다.

## 점검 (E2E)

정적 빌드 + `/api/genrank` 함수를 로컬 서버로 띄워 실제 Chromium(Playwright)으로 **105개 항목**을 확인합니다: 홈(연결 배지·인사이트 5장·변동 8건·재방문 훅·새 에디션 배너·업종 찾기 0건/초기화) → 미션(4단계 필터·로딩 스켈레톤·느린 응답 4.5초 안내·스냅샷 먼저 보기·실시간 코스·다시 뽑기·API 500 오류 배너/재시도·필터 0건/초기화) → 방문 도장(사진·메모) → 완주 카드(PNG 다운로드·공유 링크 재현) → 홈 재방문(내 미션 3/3) → 가게 상세 → 업종 페이지(카드별 GenRank 링크) → 페이지별 og:image 4종 고유성 → 404 → `/api/genrank` 직접 점검(실시간·빈 결과·400·키 없음 스냅샷 폴백).

```bash
npm run build
node tests/local_server.mjs --port 4173 &                # 실시간(키 있음)
node tests/local_server.mjs --port 4174 --no-key &       # 스냅샷 폴백(키 없음)
python3 tests/e2e_check.py --base http://127.0.0.1:4173 --snapshot-base http://127.0.0.1:4174 --shots screenshots
```

- 최신 결과: **2026-12-24 · 105/105 통과 · 콘솔 오류 0건** (모바일 390×844 · 데스크톱 1440×900).
- 증빙 스크린샷: `screenshots/` (01 홈, 02 인사이트, 03 변동, 04 새 에디션 배너, 05 업종 찾기 0건, 06 미션 필터 4단계, 07 로딩 스켈레톤, 08 실시간 코스, 09 느린 응답 안내, 10 스냅샷 폴백, 11 API 오류 배너, 12 빈 결과/필터 초기화, 13 방문 도장, 14 완주 카드, 15 재방문 내 미션, 16 가게 상세, 17 업종 페이지, 18 홈 데스크톱).
- 이 실행 환경의 Chromium 은 시스템 라이브러리가 빠져 있어 `LD_LIBRARY_PATH=/workspace/work/debs/libs:…` 를 붙여 실행했습니다(다른 환경에서는 `playwright install-deps chromium`).
- 배포 후 실측 스크립트: `python3 tests/live_check.py --base https://dongne-hanbakwi-pyeongtaek.netlify.app` — 라이브 HTTP 200, `/api/genrank` 응답(`source:"live"`), og:image 94장 HTTP 200, `grk_`·API 키·이메일·전화번호 노출 0건 스캔.

## 폴더 구조

```
dongne-hanbakwi/
├─ data/
│  ├─ pyeongtaek.json        # 공개 스냅샷 (업종 23 × 상위 3곳 + AI 배지·출처 요약·주간 변화)
│  └─ raw/                   # GenRank 원본 응답 (gitignore — 재배포하지 않음)
├─ lib/
│  ├─ genrank-core.mjs       # 공용 코어 — 업종·테마·예산/이동수단 태그·집계·코스 선택 (스크립트·서버 함수·브라우저 공용)
│  └─ genrank-core.d.mts     # 타입 선언
├─ netlify/functions/
│  └─ genrank.mjs            # /api/genrank — GenRank API v2 실시간 호출 · 스냅샷 폴백 · source 표기
├─ netlify.toml              # publish=out, functions=netlify/functions, /api/genrank·/og 캐시 헤더
├─ scripts/
│  ├─ fetch-region.mjs       # GenRank API v2 → 스냅샷 생성기 (49콜, lib/genrank-core.mjs 사용)
│  └─ generate-og.py         # 페이지별 og:image 94장 생성 (1200×630 PNG)
├─ src/
│  ├─ app/                   # 홈, /mission, /stamps, /card, /r/[region]/[leaf]/[entity], sitemap, robots
│  ├─ components/            # MissionPlanner, LiveApiBadge, InsightCards, WeeklyMovers, WeeklyRevisit, CategoryLedger,
│  │                         # StampBoard, CompletionCard, PlaceTicket, AiMentionStamps …
│  └─ lib/                   # data.ts(스냅샷 접근), insights.ts(자동 계산), mission.ts(코스·쿼리), storage.ts(localStorage·공유 링크)
├─ public/
│  ├─ og.png                 # 홈 og:image
│  ├─ og/                    # mission.png · category/{leaf}.png(23) · place/{leaf}/{cardNo}.png(69)
│  └─ fonts/                 # Pretendard · NanumMyeongjo (woff2 부분집합)
├─ screenshots/              # 모바일·데스크톱 증빙 스크린샷 18장
├─ tests/
│  ├─ local_server.mjs       # out/ + /api/genrank 로컬 서버 (--no-key 로 폴백 확인)
│  ├─ e2e_check.py           # Playwright E2E 105항목
│  └─ live_check.py          # 배포 URL 실측(HTTP 200 · API · og:image · 키 노출 0건)
└─ out/                      # `npm run build` 정적 출력 (gitignore)
```

## 데이터 출처·라이선스

- 데이터: **GenRank.com** (GenRank API v2, 2026-12-20 에디션, 방법론 v7.2). 출처 표기: `Source: GenRank.com` / `출처: GenRank.com`.
- GenRank.com Data 이용 규칙에 따라 공개 응답을 자체 제품 화면에 사용하며, 지수 전체를 데이터베이스·사이트·데이터 상품으로 재배포하지 않습니다. 변형·재가중한 수치를 GenRank.com의 공식 결과인 것처럼 표시하지 않고, GenRank.com의 추천·보증을 암시하지 않습니다.
- 코드: MIT (`LICENSE`). 폰트: Pretendard(SIL OFL), NanumMyeongjo(NAVER, SIL OFL).

## 변경 기록

- **2026-12-21 · v0.1 (MVP)** — GenRank API v2 평택 스냅샷(23개 업종, 49콜) 생성. 홈·업종·가게 상세·미션 생성기·방문 도장·완주 카드(Canvas PNG)·공유 링크·정적 메타·사이트맵·robots 구현. E2E 41항목 통과.
- **2026-12-23 · v0.1 배포** — `https://dongne-hanbakwi-pyeongtaek.netlify.app/` 공개 배포(Netlify 정적 호스팅, 정적 출력 `out/` 그대로 업로드). `SITE_URL`(메타·canonical·og:image·sitemap·robots)을 배포 주소로 갱신. 배포 URL 대상 E2E 41/41 통과 · 콘솔 오류 0건 · API 키 노출 0건.
- **2026-12-24 · v0.2 (2차 보완 — 예선 심사 반영)**
  - ① 실시간 GenRank API v2 호출 경로 추가: `netlify/functions/genrank.mjs`(`/api/genrank`, Netlify Functions v2) + `lib/genrank-core.mjs` 공용 코어로 스크립트·서버 함수·브라우저 통합. 프론트의 홈 연결 배지(`LiveApiBadge`)와 미션 생성기(`MissionPlanner`)가 `/api/genrank`를 실제 호출. 키 미설정·시간 초과(5.5초)·HTTP 오류·429 시 스냅샷 폴백 + `source: "live" | "snapshot"`.
  - ② 상태 UI: 로딩 스켈레톤 · 느린 응답(4.5초+) 안내 + 스냅샷 먼저 보기 · API 오류 배너 + 다시 시도 · 스냅샷 폴백 배너 · 필터 0건 안내 + 초기화 · 업종 찾기 0건 + 초기화.
  - ③ 개별 GenRank.com 링크: 업종 원장 23행, 미션 카드(티켓) 3개씩, 미션 코스 stop 3개씩, 인사이트 카드, 변동 리스트.
  - ④ 페이지별 og:image 94장 (`scripts/generate-og.py`, `public/og/…`) + 각 페이지 `og:image`·`twitter:image` 메타.
  - ⑤ `src/lib/insights.ts` 자동 계산 인사이트 카드 5장(계산 근거 표기) · `WeeklyMovers` 지난 주 대비 변동 · `WeeklyRevisit` 재방문 훅(내 미션 이어 하기·다음 에디션 D-day·새 에디션 배너) · 예산/이동수단 필터로 코스 변화(180조합 중 152조합 3곳·16조합 2곳·12조합 0건).
  - ⑥ 모바일 스크린샷 18장(`screenshots/`) · README 갱신 · `tests/local_server.mjs`·`tests/e2e_check.py`(105항목)·`tests/live_check.py` 추가. Netlify 재배포(`GENRANK_API_KEY` 환경변수 설정) · 라이브 HTTP 200 · `/api/genrank` `source:"live"` · og:image 94장 200 · 키/개인정보 노출 0건 실측.
