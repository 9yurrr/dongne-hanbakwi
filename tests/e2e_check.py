#!/usr/bin/env python3
"""
동네 한 바퀴 E2E 점검 (2차 보완판)

로컬 서버(tests/local_server.mjs — 정적 빌드 out/ + /api/genrank 함수)를 실제 Chromium으로 열어
홈(실시간 연결 배지 · 인사이트 카드 · 지난 주 대비 변동 · 재방문 훅 · 업종 찾기 0건/초기화)
→ 미션(로딩 스켈레톤 · 느린 응답 안내 · 실시간 코스 · API 오류 배너/재시도 · 빈 결과/필터 초기화 · 다시 뽑기)
→ 방문 도장 → 완주 카드 → 가게 상세 → 업종 페이지(개별 GenRank 링크) → 페이지별 og:image → 404
→ /api/genrank 직접 점검 까지 확인하고 스크린샷을 남긴다.

사용:
  node tests/local_server.mjs --port 4173 &
  node tests/local_server.mjs --port 4174 --no-key &      # (선택) 스냅샷 폴백 확인용
  python3 tests/e2e_check.py [--base http://127.0.0.1:4173] [--snapshot-base http://127.0.0.1:4174] [--shots screenshots]
"""

import argparse
import json
import os
import sys
import time
import urllib.error
import urllib.request

from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DEFAULT_SHOTS = os.path.join(ROOT, "screenshots")
TEST_PHOTO = os.path.join(ROOT, "tests", "fixtures", "test-photo.jpg")
OG_BASE = "https://dongne-hanbakwi-pyeongtaek.netlify.app"


def http_json(url):
    with urllib.request.urlopen(url, timeout=30) as res:
        return res.status, json.loads(res.read().decode("utf-8"))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--base", default="http://127.0.0.1:4173")
    ap.add_argument("--snapshot-base", default="")
    ap.add_argument("--shots", default=DEFAULT_SHOTS)
    args = ap.parse_args()
    shots = args.shots if os.path.isabs(args.shots) else os.path.join(ROOT, args.shots)
    os.makedirs(shots, exist_ok=True)

    errors = []
    console_errors = []
    expected_404_window = {"on": False}
    expected_error_window = {"on": False}
    checks = []

    def on_console(m):
        if m.type != "error":
            return
        if expected_404_window["on"] and ("404" in m.text or "Failed to load resource" in m.text):
            return
        if expected_error_window["on"] and ("500" in m.text or "Failed to load resource" in m.text):
            return
        console_errors.append(f"{m.text} @ {m.location.get('url', '')}")

    def top(page):
        page.evaluate("window.scrollTo(0, 0)")
        page.wait_for_timeout(200)

    def ok(name, cond, detail=""):
        checks.append((name, bool(cond), detail))
        print(("PASS " if cond else "FAIL ") + name + (f" — {detail}" if detail else ""))
        if not cond:
            errors.append(f"check failed: {name} {detail}")

    def shot(page, filename, locator=None, full_page=False):
        path = os.path.join(shots, filename)
        if locator is not None:
            page.locator(locator).first.screenshot(path=path)
        else:
            page.screenshot(path=path, full_page=full_page)
        return path

    def wait_course_done(page, timeout=20000):
        """로딩 스켈레톤이 사라지고 결과(또는 빈 결과)가 나올 때까지."""
        page.wait_for_function(
            "() => !document.querySelector('.course-skeleton') && (document.querySelector('.course-result') || document.querySelector('.planner-empty'))",
            timeout=timeout,
        )
        page.wait_for_timeout(150)

    with sync_playwright() as p:
        browser = p.chromium.launch()

        # ---------------- 모바일 9:16 (390 x 844) ----------------
        ctx = browser.new_context(
            viewport={"width": 390, "height": 844},
            device_scale_factor=2,
            locale="ko-KR",
            accept_downloads=True,
        )
        page = ctx.new_page()
        page.on("console", on_console)
        page.on("pageerror", lambda e: console_errors.append(f"pageerror: {e}"))

        # 1) 홈 — 히어로 · 실시간 연결 배지 · 인사이트 · 변동 · 재방문 훅
        page.goto(args.base + "/", wait_until="networkidle")
        page.wait_for_timeout(300)
        ok("홈: 제목", "동네 한 바퀴" in page.title(), page.title())
        ok("홈: 첫 화면 한 줄", "이번 주" in page.inner_text("h1") and "이름을 부른 가게" in page.inner_text("h1"))
        ok("홈: 출처 표기", page.locator(".footer-edition", has_text="출처: GenRank.com").count() >= 1)
        ok("홈: 에디션 날짜", "2026-12-20" in page.inner_text("body"))
        ok("홈: 업종 ledger 23행", page.locator(".ledger-row").count() == 23, str(page.locator(".ledger-row").count()))
        ok("홈: 업종별 개별 GenRank 링크 23개", page.locator(".ledger-genrank[href*='genrank.com']").count() == 23,
           str(page.locator(".ledger-genrank").count()))

        # 실시간 API 연결 배지 (/api/genrank resource=status 실제 호출)
        page.wait_for_selector("[data-api-state='live'], [data-api-state='snapshot'], [data-api-state='error']", timeout=15000)
        badge_state = page.locator(".api-badge").get_attribute("data-api-state")
        ok("홈: /api/genrank 실시간 연결 배지", badge_state == "live", f"state={badge_state} · {page.inner_text('.api-badge')}")
        ok("홈: 배지에 최신 에디션 표시", "2026-12-20" in page.inner_text(".api-badge"), page.inner_text(".api-badge"))

        # 이번 주 발견(인사이트) 카드 — 스냅샷에서 자동 계산
        ok("홈: 인사이트 카드 5장", page.locator(".insight-card").count() == 5, str(page.locator(".insight-card").count()))
        ok("홈: 인사이트 계산 근거 표기 5개", page.locator(".insight-basis .insight-basis-mark").count() == 5)
        top_riser = page.locator("[data-insight='top-riser']").inner_text()
        ok("홈: 최대 상승 카드(평택 소풍정원 캠핑장 ▲3)", "평택 소풍정원 캠핑장" in top_riser and "▲3" in top_riser, top_riser[:120])
        ok("홈: 최대 상승 카드에 GenRank 링크", page.locator("[data-insight='top-riser'] a[href*='genrank.com']").count() >= 1)
        hidden = page.locator("[data-insight='hidden-strong']").inner_text()
        ok("홈: 숨은 강자 카드(리안헤어 평택역점)", "리안헤어 평택역점" in hidden and "2곳" in hidden, hidden[:120])
        split = page.locator("[data-insight='most-split-category']").inner_text()
        ok("홈: 가장 갈린 업종 카드(미용실 vs 동물병원)", "미용실" in split and "동물병원" in split, split[:120])
        ok("홈: 인사이트 카드 본문에 출처 문구", "GenRank.com" in page.inner_text("#insights"))

        # 지난 주 대비 변동
        ok("홈: 변동 리스트 8건(상승 5·하락 3)", page.locator(".mover-item").count() == 8, str(page.locator(".mover-item").count()))
        ok("홈: 변동 각 항목 GenRank 링크", page.locator(".mover-genrank[href*='genrank.com']").count() == 8)
        ok("홈: 변동 설명에 ▲·▼ 개수", "22곳" in page.inner_text("#weekly-movers") and "21곳" in page.inner_text("#weekly-movers"))

        # 재방문 훅 — 다음 에디션 D-day · 내 미션
        revisit_text = page.inner_text("#revisit")
        ok("홈: 다음 에디션 날짜(2026-12-27) 표시", "2026-12-27" in revisit_text, revisit_text[:160])
        ok("홈: D-day 칩 표시", page.locator(".dday-chip").inner_text().strip().startswith("D-"), page.locator(".dday-chip").inner_text())
        ok("홈: 내 미션 없음 안내", "아직 이번 주 미션을 만들지 않았어요" in page.inner_text("[data-revisit='mission']"))

        top(page)
        shot(page, "01_홈_모바일.png", full_page=True)
        shot(page, "02_홈_인사이트_모바일.png", locator="#insights")
        shot(page, "03_홈_변동_재방문_모바일.png", locator="#weekly-movers")

        # 새 에디션 배너 — 지난 방문 에디션이 다르면 안내
        page.evaluate("localStorage.setItem('dongne-hanbakwi.v1.lastSeenEdition', '2026-12-13')")
        page.reload(wait_until="networkidle")
        page.wait_for_selector("[data-revisit='new-edition']", timeout=5000)
        ok("홈: 새 에디션 배너(2026-12-13 → 2026-12-20)", "새 에디션이 나왔어요" in page.inner_text("[data-revisit='new-edition']"))
        shot(page, "04_홈_새에디션_배너_모바일.png", locator="#revisit")
        page.reload(wait_until="networkidle")
        page.wait_for_timeout(500)
        ok("홈: 새 에디션 배너는 한 번만", page.locator("[data-revisit='new-edition']").count() == 0)

        # 업종·가게 이름 찾기 — 0건 안내 + 초기화 버튼
        page.fill("#ledger-q", "메인스트리트")
        page.wait_for_timeout(150)
        ok("홈: 업종 찾기 1건", page.locator(".ledger-row").count() == 1, str(page.locator(".ledger-row").count()))
        page.fill("#ledger-q", "존재하지않는업종xyz")
        page.wait_for_timeout(150)
        ok("홈: 찾기 0건 안내", page.locator("[data-ledger-empty]").count() == 1)
        ok("홈: 찾기 0건 초기화 버튼", page.locator("[data-ledger-empty] button", has_text="검색어 지우기").count() == 1)
        shot(page, "05_홈_업종찾기_0건_모바일.png", locator=".ledger-wrap")
        page.locator("[data-ledger-empty] button").click()
        page.wait_for_timeout(150)
        ok("홈: 검색어 초기화 후 23행 복귀", page.locator(".ledger-row").count() == 23, str(page.locator(".ledger-row").count()))

        # 2) 미션 만들기 — 로딩 스켈레톤(응답 보류) → 실시간 결과
        page.goto(args.base + "/mission/", wait_until="networkidle")
        page.get_by_role("radio", name="연인").click()
        page.get_by_role("radio", name="카페 & 맛집 산책").click()
        page.wait_for_timeout(100)
        shot(page, "06_미션_필터4단계_모바일.png", full_page=True)

        held = []

        def hold_route(route):
            held.append(route)

        page.route("**/api/genrank?*", hold_route)
        page.get_by_role("button", name="이 선택으로 3곳 코스 만들기").click()
        page.wait_for_selector(".course-skeleton", timeout=5000)
        ok("미션: 로딩 스켈레톤 표시", page.locator(".course-skeleton .skeleton-card").count() == 3)
        ok("미션: 로딩 상태 문구", "불러와 3곳 코스를 계산" in page.inner_text(".course-skeleton"), page.inner_text(".skeleton-status"))
        shot(page, "07_미션_로딩_스켈레톤_모바일.png", locator=".course-skeleton")
        page.unroute("**/api/genrank?*", hold_route)
        for r in held:
            try:
                r.continue_()
            except Exception:
                pass
        wait_course_done(page)
        page.wait_for_selector("[data-source='live']", timeout=20000)
        ok("미션: 실시간 API 표시", "실시간 GenRank.com API v2" in page.inner_text("[data-source='live']"), page.inner_text("[data-source='live']"))
        ok("미션: 코스 3곳", page.locator(".course-stop").count() == 3, str(page.locator(".course-stop").count()))
        ok("미션: 코스 제목", "연인과 함께하는 카페 & 맛집 산책" in page.inner_text(".course-title"))
        ok("미션: 주소에 상태 반영", "with=couple" in page.url and "theme=taste" in page.url and "budget=any" in page.url and "transport=any" in page.url, page.url)
        ok("미션: 지도 링크", page.locator(".course-stop a[href*='map.naver.com']").count() == 3 and page.locator(".course-stop a[href*='map.kakao.com']").count() == 3)
        ok("미션: AI 배지", page.locator(".course-stop .ai-stamp.is-on").count() >= 3)
        ok("미션: 가게별 GenRank 링크 3개씩(총 9)", page.locator(".course-stop a[href*='genrank.com']").count() == 9,
           str(page.locator(".course-stop a[href*='genrank.com']").count()))
        ok("미션: 실시간 응답 문구(에디션·호출 수)", "에디션 2026-12-20" in page.inner_text("[data-source='live']") and ("회 호출" in page.inner_text("[data-source='live']") or "10분 캐시" in page.inner_text("[data-source='live']")))
        shot(page, "08_미션_실시간_코스_모바일.png", full_page=True)

        first_course = page.inner_text(".course-stops")
        page.get_by_role("button", name="다른 코스 다시 뽑기").click()
        wait_course_done(page)
        page.wait_for_selector("[data-source='live']", timeout=20000)
        second_course = page.inner_text(".course-stops")
        ok("미션: 다시 뽑기 결과 변화", first_course != second_course)

        # 3) 느린 응답(4.5초+) → 안내 + '저장된 스냅샷으로 먼저 보기'
        held2 = []

        def hold_route2(route):
            held2.append(route)

        page.route("**/api/genrank?*", hold_route2)
        page.get_by_role("button", name="다른 코스 다시 뽑기").click()
        page.wait_for_selector(".course-skeleton", timeout=5000)
        page.wait_for_timeout(4800)
        ok("미션: 느린 응답 안내 표시", page.locator("[data-slow='true']").count() == 1)
        ok("미션: 느린 응답 안내 문구", "평소보다 오래 걸리고 있어요" in page.inner_text("[data-slow='true']"), page.inner_text("[data-slow='true']")[:80])
        shot(page, "09_미션_느린응답_안내_모바일.png", locator=".course-skeleton")
        page.get_by_role("button", name="저장된 스냅샷으로 먼저 보기").click()
        page.wait_for_selector("[data-banner='snapshot']", timeout=5000)
        ok("미션: 스냅샷 먼저 보기 배너", "저장된 스냅샷" in page.inner_text("[data-banner='snapshot']"))
        ok("미션: 스냅샷 폴백 코스 3곳", page.locator(".course-stop").count() == 3)
        shot(page, "10_미션_스냅샷_폴백_모바일.png", locator=".course-result")
        page.unroute("**/api/genrank?*", hold_route2)
        for r in held2:
            try:
                r.continue_()
            except Exception:
                pass

        # 4) API 오류(500) → 오류 배너 + 재시도 버튼 → 재시도 성공
        def fail_route(route):
            route.fulfill(status=500, content_type="application/json", body='{"ok":false,"error":"simulated"}')

        page.route("**/api/genrank?*", fail_route)
        expected_error_window["on"] = True
        page.get_by_role("button", name="다른 코스 다시 뽑기").click()
        page.wait_for_selector("[data-banner='api-error']", timeout=10000)
        ok("미션: API 오류 배너", "GenRank.com API 응답을 받지 못했어요" in page.inner_text("[data-banner='api-error']"))
        ok("미션: API 오류 재시도 버튼", page.locator("[data-retry='api']").count() == 1)
        ok("미션: 오류 시 스냅샷 코스 폴백 표시", page.locator(".course-stop").count() == 3)
        shot(page, "11_미션_API오류_배너_모바일.png", locator=".planner")
        page.unroute("**/api/genrank?*", fail_route)
        expected_error_window["on"] = False
        page.locator("[data-retry='api']").first.click()
        wait_course_done(page)
        page.wait_for_selector("[data-source='live']", timeout=20000)
        ok("미션: 재시도 후 실시간 복귀", page.locator("[data-banner='api-error']").count() == 0 and page.locator("[data-source='live']").count() == 1)

        # 5) 필터 결과 0건 → 빈 결과 안내 + '필터 초기화'
        page.goto(args.base + "/mission/", wait_until="networkidle")
        page.get_by_role("radio", name="혼자").click()
        page.get_by_role("radio", name="건강 충전").click()
        page.get_by_role("radiogroup", name="예산").get_by_role("radio", name="가볍게").click()
        page.get_by_role("button", name="이 선택으로 3곳 코스 만들기").click()
        page.wait_for_selector("[data-empty='mission']", timeout=15000)
        ok("미션: 필터 0건 빈 결과 안내", "이 조건에 맞는 업종이 아직 없어요" in page.inner_text("[data-empty='mission']"))
        ok("미션: 빈 결과 초기화 버튼", page.locator("[data-reset='filters']").count() == 1)
        ok("미션: 빈 결과 안내에 조건 표시", "건강 충전" in page.inner_text("[data-empty='mission']") and "가볍게" in page.inner_text("[data-empty='mission']"))
        shot(page, "12_미션_빈결과_필터초기화_모바일.png", locator=".planner")
        page.locator("[data-reset='filters']").click()
        wait_course_done(page)
        page.wait_for_selector("[data-source='live']", timeout=20000)
        ok("미션: 필터 초기화 후 3곳 코스", page.locator(".course-stop").count() == 3, str(page.locator(".course-stop").count()))
        ok("미션: 초기화 후 예산 '상관없음'", page.get_by_role("radiogroup", name="예산").get_by_role("radio", name="상관없음").get_attribute("aria-checked") == "true")

        # 6) 도장판 시작 → 도장 3개 → 완주
        page.get_by_role("button", name="이 코스로 도장판 만들기").click()
        page.wait_for_url("**/stamps/**")
        page.wait_for_selector(".stamp-row")
        ok("도장판: 3행 표시", page.locator(".stamp-row").count() == 3, str(page.locator(".stamp-row").count()))

        page.locator(".stamp-row").nth(0).get_by_role("button", name="방문 도장 찍기").click()
        page.locator(".stamp-form textarea").fill("창가 자리 좋았음 — 테스트 메모")
        if os.path.exists(TEST_PHOTO):
            page.locator(".stamp-form input[type=file]").set_input_files(TEST_PHOTO)
            page.wait_for_selector(".stamp-photo-preview", timeout=10000)
        page.get_by_role("button", name="이 자리에서 도장 찍기").click()
        page.wait_for_timeout(400)
        ok("도장: 1/3 진행", "1 / 3 곳 완주" in page.inner_text(".board-progress-text"), page.inner_text(".board-progress-text"))
        ok("도장: 사진 저장", page.locator(".stamp-row.is-done .stamp-photo").count() >= 1)
        ok("도장: 메모 저장", "테스트 메모" in page.inner_text(".stamp-row.is-done"))

        for i in (1, 2):
            page.locator(".stamp-row").nth(i).get_by_role("button", name="방문 도장 찍기").click()
            page.locator(".stamp-form textarea").fill(f"도장 {i + 1} 메모")
            page.get_by_role("button", name="이 자리에서 도장 찍기").click()
            page.wait_for_timeout(350)

        ok("도장: 3/3 완주", "3 / 3 곳 완주" in page.inner_text(".board-progress-text"), page.inner_text(".board-progress-text"))
        ok("도장: 완주 배너", page.locator(".board-complete").count() == 1)
        top(page)
        shot(page, "13_방문도장_완주_모바일.png", full_page=True)

        # 7) 완주 카드
        page.get_by_role("button", name="완주 카드 만들기").click()
        page.wait_for_url("**/card/**")
        page.wait_for_selector("canvas.card-canvas")
        page.wait_for_timeout(900)
        canvas_info = page.evaluate(
            """() => {
                const c = document.querySelector('canvas.card-canvas');
                const ctx = c.getContext('2d');
                const d = ctx.getImageData(0, 0, c.width, c.height).data;
                let total = 0, nonBg = 0, dark = 0, red = 0;
                for (let i = 0; i < d.length; i += 16) {
                    const r = d[i], g = d[i+1], b = d[i+2];
                    total++;
                    if (Math.abs(r-244) > 14 || Math.abs(g-236) > 14 || Math.abs(b-220) > 14) nonBg++;
                    if (r < 110 && g < 100) dark++;
                    if (r > 150 && g < 90 && b < 80) red++;
                }
                return { w: c.width, h: c.height, total, nonBg, dark, red, nonBgRatio: +(nonBg/total).toFixed(4), darkRatio: +(dark/total).toFixed(4) };
            }"""
        )
        ok("완주카드: 캔버스 1080x1920", canvas_info["w"] == 1080 and canvas_info["h"] == 1920, str(canvas_info))
        ok("완주카드: 내용 그려짐(잉크·도장 픽셀)", canvas_info["nonBgRatio"] > 0.05 and canvas_info["darkRatio"] > 0.01 and canvas_info["red"] > 50, str(canvas_info))
        top(page)
        shot(page, "14_완주공유카드_모바일.png", full_page=True)

        download_path = os.path.join(ROOT, ".next", "e2e-download-check.png")
        os.makedirs(os.path.dirname(download_path), exist_ok=True)
        with page.expect_download(timeout=15000) as dl:
            page.get_by_role("button", name="PNG로 저장").click()
        download = dl.value
        download.save_as(download_path)
        ok("완주카드: PNG 다운로드", os.path.exists(download_path) and os.path.getsize(download_path) > 20000,
           f"{os.path.getsize(download_path) if os.path.exists(download_path) else 0} bytes")
        page.get_by_role("button", name="링크 복사").click()
        page.wait_for_timeout(400)
        copied_ok = "복사" in (page.inner_text(".card-message") if page.locator(".card-message").count() else "")
        ok("완주카드: 링크 복사 안내", copied_ok, page.inner_text(".card-message") if page.locator(".card-message").count() else "")

        share_url = page.locator("#share-url").input_value()
        ok("완주카드: 공유 링크 생성", "/card/?c=" in share_url, share_url[:90])
        ctx3 = browser.new_context(viewport={"width": 390, "height": 844}, locale="ko-KR")
        page3 = ctx3.new_page()
        page3.on("console", on_console)
        page3.on("pageerror", lambda e: console_errors.append(f"pageerror: {e}"))
        page3.goto(share_url, wait_until="networkidle")
        page3.wait_for_selector("canvas.card-canvas")
        page3.wait_for_timeout(700)
        fresh = page3.evaluate(
            """() => {
                const c = document.querySelector('canvas.card-canvas');
                const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
                let dark = 0;
                for (let i = 0; i < d.length; i += 16) { if (d[i] < 110 && d[i+1] < 100) dark++; }
                return { w: c.width, h: c.height, dark };
            }"""
        )
        ok("공유 링크: 새 기기에서도 카드 재현", fresh["w"] == 1080 and fresh["h"] == 1920 and fresh["dark"] > 100, str(fresh))
        ctx3.close()

        # 8) 홈 재방문 — 내 원정 미션 진행(3/3) 표시
        page.goto(args.base + "/", wait_until="networkidle")
        page.wait_for_timeout(600)
        revisit_mission = page.inner_text("[data-revisit='mission']")
        ok("재방문: 내 미션 제목 표시", "3곳 중" in revisit_mission and "도장 완료" in revisit_mission, revisit_mission[:140])
        ok("재방문: 도장 3곳 완료 표시", "3곳" in revisit_mission and "3곳" in revisit_mission.replace("3곳 중", "", 1))
        shot(page, "15_홈_재방문_내미션_모바일.png", locator="#revisit")

        # 9) 가게 상세 — 페이지별 og:image · 개별 GenRank 링크
        page.goto(args.base + "/r/gg-pyeongtaek/places-cafes/메인스트리트-gg-pyeongtaek/", wait_until="networkidle")
        ok("가게 상세: 이름", "메인스트리트" in page.inner_text("h1"))
        ok("가게 상세: AI 배지 6", page.locator(".ai-stamps--md .ai-stamp").count() == 6)
        ok("가게 상세: 언급한 AI", page.locator(".ai-stamps--md .ai-stamp.is-on").count() == 6)
        ok("가게 상세: 주간 변화 한 줄", page.locator(".weekly-line").count() == 1, page.inner_text(".weekly-line"))
        ok("가게 상세: 인용 출처", page.locator(".cite-list li").count() >= 1)
        ok("가게 상세: GenRank 링크 3개", page.locator(".genrank-links a[href*='genrank.com']").count() == 3)
        ok("가게 상세: 지도 링크", page.locator(".place-actions a[href*='map.naver.com']").count() == 1 and page.locator(".place-actions a[href*='map.kakao.com']").count() == 1)
        place_og = page.locator('meta[property="og:image"]').get_attribute("content") or ""
        ok("가게 상세: 고유 og:image", place_og == f"{OG_BASE}/og/place/places-cafes/1.png", place_og)
        place_tw = page.locator('meta[name="twitter:image"]').get_attribute("content") or ""
        ok("가게 상세: twitter:image 도 고유", place_tw.endswith("/og/place/places-cafes/1.png"), place_tw)
        page.get_by_role("button", name="메인스트리트 방문 도장 찍기").click()
        page.wait_for_selector(".visit-stamped")
        ok("가게 상세: 도장 찍기", page.locator(".visit-stamped").count() == 1)
        top(page)
        shot(page, "16_가게상세_모바일.png", full_page=True)

        # 10) 업종 페이지 — 카드마다 개별 GenRank 링크 + 페이지별 og:image
        page.goto(args.base + "/r/gg-pyeongtaek/places-cafes/", wait_until="networkidle")
        ok("업종: 미션 카드 3장", page.locator(".ticket").count() == 3)
        ok("업종: 카드별 GenRank 링크 3개씩(총 9)", page.locator(".ticket .ticket-genrank a[href*='genrank.com']").count() == 9,
           str(page.locator(".ticket .ticket-genrank a[href*='genrank.com']").count()))
        ok("업종: 카드에 가게 GenRank 링크", page.locator(".ticket .ticket-genrank a[href*='genrank.com/ko-kr/e/']").count() == 3)
        ok("업종: 공식 순위 링크", page.locator("a[href*='genrank.com/ko-kr/c/places-cafes/r/gg-pyeongtaek']").count() >= 1)
        ok("업종: 질문 링크", page.locator("a[href*='genrank.com/ko-kr/q/places-cafes--gg-pyeongtaek']").count() >= 1)
        cat_og = page.locator('meta[property="og:image"]').get_attribute("content") or ""
        ok("업종: 고유 og:image", cat_og == f"{OG_BASE}/og/category/places-cafes.png", cat_og)
        top(page)
        shot(page, "17_업종페이지_모바일.png", full_page=True)

        page.goto(args.base + "/r/gg-pyeongtaek/places-dining/", wait_until="networkidle")
        ok("업종(임시): 임시 집계 안내", page.locator(".notice-temp").count() == 1)
        ok("업종(임시): noindex", "noindex" in (page.locator('meta[name="robots"]').get_attribute("content") or ""))
        dining_og = page.locator('meta[property="og:image"]').get_attribute("content") or ""
        ok("업종(임시): 고유 og:image", dining_og == f"{OG_BASE}/og/category/places-dining.png", dining_og)

        # 홈·미션 og:image 고유성
        page.goto(args.base + "/mission/", wait_until="networkidle")
        mission_og = page.locator('meta[property="og:image"]').get_attribute("content") or ""
        ok("미션: 고유 og:image", mission_og == f"{OG_BASE}/og/mission.png", mission_og)
        page.goto(args.base + "/", wait_until="networkidle")
        home_og = page.locator('meta[property="og:image"]').get_attribute("content") or ""
        ok("홈: 고유 og:image", home_og == f"{OG_BASE}/og.png", home_og)
        ok("og:image 4종 모두 서로 다름", len({home_og, mission_og, cat_og, place_og}) == 4, str({home_og, mission_og, cat_og, place_og}))
        ctx.close()

        # ---------------- 데스크톱 1440 ----------------
        ctx2 = browser.new_context(viewport={"width": 1440, "height": 900}, locale="ko-KR")
        page2 = ctx2.new_page()
        page2.on("console", on_console)
        page2.on("pageerror", lambda e: console_errors.append(f"pageerror: {e}"))
        page2.goto(args.base + "/", wait_until="networkidle")
        page2.wait_for_timeout(400)
        page2.screenshot(path=os.path.join(shots, "18_홈_데스크톱.png"), full_page=False)

        # 공유된 미션 링크로 바로 열기 — /api/genrank 를 거쳐 같은 코스
        page2.goto(args.base + "/mission/?with=family&theme=outing&seed=7&budget=any&transport=any", wait_until="networkidle")
        wait_course_done(page2)
        page2.wait_for_selector("[data-source='live']", timeout=20000)
        ok("공유 미션 링크: 바로 코스 열림", page2.locator(".course-stop").count() == 3)
        ok("공유 미션 링크: 가족 나들이", "가족과 함께하는 주말 나들이" in page2.inner_text(".course-title"))
        ok("공유 미션 링크: 실시간 계산", page2.locator("[data-source='live']").count() == 1)

        # 404
        expected_404_window["on"] = True
        resp = page2.goto(args.base + "/없는-페이지/", wait_until="domcontentloaded")
        page2.wait_for_timeout(200)
        expected_404_window["on"] = False
        ok("없는 주소: 404", resp is not None and resp.status == 404, str(resp.status if resp else None))
        ctx2.close()

        # ---------------- /api/genrank 직접 점검 ----------------
        status_code, status_json = http_json(args.base + "/api/genrank")
        ok("API: GET /api/genrank 200", status_code == 200 and status_json.get("ok") is True)
        ok("API: 상태 응답 source=live · edition 2026-12-20", status_json.get("source") == "live" and status_json.get("edition") == "2026-12-20",
           json.dumps({k: status_json.get(k) for k in ["source", "edition", "calls", "latencyMs"]}, ensure_ascii=False))
        ok("API: 상태 응답에 GenRank API 경로 표기", status_json.get("apiBase") == "https://www.genrank.com/api/v2" and "/runs" in (status_json.get("apiPath") or ""))

        code_m, m_json = http_json(args.base + "/api/genrank?with=couple&theme=taste&seed=7&budget=any&transport=any")
        stops = (m_json.get("mission") or {}).get("stops") or []
        ok("API: 미션 응답 200 · source=live", code_m == 200 and m_json.get("source") == "live", str(m_json.get("source")))
        ok("API: 실시간 호출 수·지연 기록", isinstance(m_json.get("calls"), int) and "latencyMs" in m_json and (m_json.get("calls", 0) >= 1 or m_json.get("cachedCategories") == 3),
           f"calls={m_json.get('calls')} cachedCategories={m_json.get('cachedCategories')} latencyMs={m_json.get('latencyMs')}")
        code_f, f_json = http_json(args.base + "/api/genrank?with=family&theme=life&seed=5&budget=any&transport=any")
        f_stops = (f_json.get("mission") or {}).get("stops") or []
        ok("API: 새 업종 조합은 GenRank API 실시간 호출(calls>=1)", code_f == 200 and (f_json.get("calls") or 0) >= 1 and len(f_stops) == 3,
           f"source={f_json.get('source')} calls={f_json.get('calls')} latencyMs={f_json.get('latencyMs')} stops={len(f_stops)}")
        ok("API: 실시간 업종 3개로 계산", len(m_json.get("liveCategories") or []) == 3 and len(stops) == 3, str(m_json.get("liveCategories")))
        ok("API: 각 stop 에 개별 GenRank 링크", all("genrank.com" in s.get("entityUrl", "") and "genrank.com" in s.get("genrankCategoryRankUrl", "") and "genrank.com" in s.get("questionUrl", "") for s in stops))
        raw_text = json.dumps(m_json, ensure_ascii=False)
        ok("API: 응답에 API 키·토큰 없음", ("grk_" not in raw_text) and ("Bearer" not in raw_text) and ("GENRANK_API_KEY" not in raw_text) and ("Authorization" not in raw_text))

        code_e, e_json = http_json(args.base + "/api/genrank?with=solo&theme=active&seed=3&budget=light&transport=any")
        ok("API: 필터 0건 조합은 stops=[] · empty=true", code_e == 200 and len((e_json.get("mission") or {}).get("stops") or []) == 0 and (e_json.get("mission") or {}).get("empty") is True,
           f"stops={len((e_json.get('mission') or {}).get('stops') or [])} empty={(e_json.get('mission') or {}).get('empty')}")

        try:
            urllib.request.urlopen(args.base + "/api/genrank?resource=bogus", timeout=10)
            bogus_code = 200
        except urllib.error.HTTPError as e:
            bogus_code = e.code
        ok("API: 알 수 없는 resource → 400", bogus_code == 400, str(bogus_code))

        if args.snapshot_base:
            code_s, s_json = http_json(args.snapshot_base + "/api/genrank")
            ok("API(키 없음): 상태 source=snapshot · degraded", s_json.get("source") == "snapshot" and s_json.get("degraded") is True,
               json.dumps({k: s_json.get(k) for k in ["source", "degraded", "edition", "notice"]}, ensure_ascii=False)[:160])
            code_sm, sm_json = http_json(args.snapshot_base + "/api/genrank?with=couple&theme=taste&seed=7&budget=any&transport=any")
            sm_stops = (sm_json.get("mission") or {}).get("stops") or []
            ok("API(키 없음): 미션 source=snapshot 안전 폴백 · stops 3", code_sm == 200 and sm_json.get("source") == "snapshot" and sm_json.get("degraded") is True and len(sm_stops) == 3,
               f"source={sm_json.get('source')} stops={len(sm_stops)} notice={sm_json.get('notice')}")

        browser.close()

    # 콘솔 오류 점검
    real_console_errors = [e for e in console_errors if "favicon" not in e.lower()]
    ok("콘솔 오류 0건", len(real_console_errors) == 0, "; ".join(real_console_errors[:5]))

    failed = [c for c in checks if not c[1]]
    print(f"\n총 {len(checks)}개 점검 · 통과 {len(checks) - len(failed)} · 실패 {len(failed)}")
    if failed:
        for name, _, detail in failed:
            print("  FAILED:", name, detail)
        sys.exit(1)


if __name__ == "__main__":
    main()
