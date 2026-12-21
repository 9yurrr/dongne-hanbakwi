#!/usr/bin/env python3
"""
동네 한 바퀴 로컬 E2E 점검 — 정적 빌드(out/)를 실제 브라우저(Chromium)로 열어
홈 → 미션 생성 → 방문 도장 → 완주 카드 → 가게 상세까지 오류 0건인지 확인하고 스크린샷을 남긴다.

사용:
  python3 -m http.server 4173 --directory out &
  python3 tests/e2e_check.py [--base http://127.0.0.1:4173] [--shots ../downloads/...]
"""

import argparse
import os
import sys
import time

from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DEFAULT_SHOTS = os.path.abspath(
    os.path.join(ROOT, "..", "..", "downloads", "contest-proofs", "2027-01-11-genrank-2027", "mvp-screenshots")
)
TEST_PHOTO = os.path.join(ROOT, "tests", "fixtures", "test-photo.jpg")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--base", default="http://127.0.0.1:4173")
    ap.add_argument("--shots", default=DEFAULT_SHOTS)
    args = ap.parse_args()
    os.makedirs(args.shots, exist_ok=True)

    errors = []
    console_errors = []
    expected_404_window = {"on": False}
    checks = []

    def on_console(m):
        if m.type != "error":
            return
        if expected_404_window["on"] and "404" in m.text:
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

        # 1) 홈
        page.goto(args.base + "/", wait_until="networkidle")
        page.wait_for_timeout(300)
        ok("홈: 제목", "동네 한 바퀴" in page.title(), page.title())
        ok("홈: 첫 화면 한 줄", "이번 주" in page.inner_text("h1") and "이름을 부른 가게" in page.inner_text("h1"))
        ok("홈: 출처 표기", page.locator(".footer-edition", has_text="출처: GenRank.com").count() >= 1)
        ok("홈: 에디션 날짜", "2026-12-20" in page.inner_text("body"))
        ok("홈: 업종 ledger 23행", page.locator(".ledger-row").count() == 23, str(page.locator(".ledger-row").count()))
        top(page)
        page.screenshot(path=os.path.join(args.shots, "01_홈_모바일.png"), full_page=True)

        # 2) 미션 생성
        page.goto(args.base + "/mission/", wait_until="networkidle")
        page.get_by_role("radio", name="연인").click()
        page.get_by_role("radio", name="카페 & 맛집 산책").click()
        page.get_by_role("button", name="이 선택으로 3곳 코스 만들기").click()
        page.wait_for_selector(".course-result")
        page.wait_for_timeout(400)
        ok("미션: 코스 3곳", page.locator(".course-stop").count() == 3, str(page.locator(".course-stop").count()))
        ok("미션: 코스 제목", "연인과 함께하는 카페 & 맛집 산책" in page.inner_text(".course-title"))
        ok("미션: 주소에 상태 반영", "with=couple" in page.url and "theme=taste" in page.url, page.url)
        ok("미션: 지도 링크", page.locator(".course-stop a[href*='map.naver.com']").count() == 3 and page.locator(".course-stop a[href*='map.kakao.com']").count() == 3)
        ok("미션: AI 배지", page.locator(".course-stop .ai-stamp.is-on").count() >= 3)
        ok("미션: GenRank 링크", page.locator(".course-stop a[href*='genrank.com']").count() == 3)
        top(page)
        page.screenshot(path=os.path.join(args.shots, "02_미션생성_코스_모바일.png"), full_page=True)

        first_course = page.inner_text(".course-stops")
        page.get_by_role("button", name="다른 코스 다시 뽑기").click()
        page.wait_for_timeout(300)
        second_course = page.inner_text(".course-stops")
        ok("미션: 다시 뽑기 결과 변화", first_course != second_course)

        # 3) 도장판 시작
        page.get_by_role("button", name="이 코스로 도장판 만들기").click()
        page.wait_for_url("**/stamps/**")
        page.wait_for_selector(".stamp-row")
        ok("도장판: 3행 표시", page.locator(".stamp-row").count() == 3, str(page.locator(".stamp-row").count()))

        # 도장 1: 메모 + 사진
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

        # 도장 2, 3 (메모만)
        for i in (1, 2):
            page.locator(".stamp-row").nth(i).get_by_role("button", name="방문 도장 찍기").click()
            page.locator(".stamp-form textarea").fill(f"도장 {i + 1} 메모")
            page.get_by_role("button", name="이 자리에서 도장 찍기").click()
            page.wait_for_timeout(350)

        ok("도장: 3/3 완주", "3 / 3 곳 완주" in page.inner_text(".board-progress-text"), page.inner_text(".board-progress-text"))
        ok("도장: 완주 배너", page.locator(".board-complete").count() == 1)
        top(page)
        page.screenshot(path=os.path.join(args.shots, "03_방문도장_완주_모바일.png"), full_page=True)

        # 4) 완주 카드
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
        page.screenshot(path=os.path.join(args.shots, "04_완주공유카드_모바일.png"), full_page=True)

        # PNG 저장 다운로드 확인
        download_path = os.path.join(ROOT, ".next", "e2e-download-check.png")
        os.makedirs(os.path.dirname(download_path), exist_ok=True)
        with page.expect_download(timeout=15000) as dl:
            page.get_by_role("button", name="PNG로 저장").click()
        download = dl.value
        download.save_as(download_path)
        ok("완주카드: PNG 다운로드", os.path.exists(download_path) and os.path.getsize(download_path) > 20000,
           f"{os.path.getsize(download_path) if os.path.exists(download_path) else 0} bytes")
        share_href = page.evaluate("() => location.href")
        page.get_by_role("button", name="링크 복사").click()
        page.wait_for_timeout(400)
        copied_ok = "복사" in (page.inner_text(".card-message") if page.locator(".card-message").count() else "")
        ok("완주카드: 링크 복사 안내", copied_ok, page.inner_text(".card-message") if page.locator(".card-message").count() else "")

        # 공유 링크(?c=)를 새 컨텍스트(로컬 저장소 없음)에서 열어도 카드가 그려지는지 확인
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

        # 5) 가게 상세
        page.goto(args.base + "/r/gg-pyeongtaek/places-cafes/메인스트리트-gg-pyeongtaek/", wait_until="networkidle")
        ok("가게 상세: 이름", "메인스트리트" in page.inner_text("h1"))
        ok("가게 상세: AI 배지 6", page.locator(".ai-stamps--md .ai-stamp").count() == 6)
        ok("가게 상세: 언급한 AI", page.locator(".ai-stamps--md .ai-stamp.is-on").count() == 6)
        ok("가게 상세: 주간 변화 한 줄", page.locator(".weekly-line").count() == 1, page.inner_text(".weekly-line"))
        ok("가게 상세: 인용 출처", page.locator(".cite-list li").count() >= 1)
        ok("가게 상세: GenRank 링크", page.locator(".genrank-links a[href*='genrank.com']").count() == 3)
        ok("가게 상세: 지도 링크", page.locator(".place-actions a[href*='map.naver.com']").count() == 1 and page.locator(".place-actions a[href*='map.kakao.com']").count() == 1)
        page.get_by_role("button", name="메인스트리트 방문 도장 찍기").click()
        page.wait_for_selector(".visit-stamped")
        ok("가게 상세: 도장 찍기", page.locator(".visit-stamped").count() == 1)
        top(page)
        page.screenshot(path=os.path.join(args.shots, "05_가게상세_모바일.png"), full_page=True)

        # 6) 업종 페이지 + 임시 집계 표시
        page.goto(args.base + "/r/gg-pyeongtaek/places-cafes/", wait_until="networkidle")
        ok("업종: 미션 카드 3장", page.locator(".ticket").count() == 3)
        ok("업종: 공식 순위 링크", page.locator("a[href*='genrank.com/ko-kr/c/places-cafes/r/gg-pyeongtaek']").count() >= 1)
        ok("업종: 질문 링크", page.locator("a[href*='genrank.com/ko-kr/q/places-cafes--gg-pyeongtaek']").count() >= 1)
        top(page)
        page.screenshot(path=os.path.join(args.shots, "06_업종페이지_모바일.png"), full_page=True)

        page.goto(args.base + "/r/gg-pyeongtaek/places-dining/", wait_until="networkidle")
        ok("업종(임시): 임시 집계 안내", page.locator(".notice-temp").count() == 1)
        ok("업종(임시): noindex", 'noindex' in (page.locator('meta[name="robots"]').get_attribute("content") or ""))

        ctx.close()

        # ---------------- 데스크톱 1440 ----------------
        ctx2 = browser.new_context(viewport={"width": 1440, "height": 900}, locale="ko-KR")
        page2 = ctx2.new_page()
        page2.on("console", on_console)
        page2.on("pageerror", lambda e: console_errors.append(f"pageerror: {e}"))
        page2.goto(args.base + "/", wait_until="networkidle")
        page2.wait_for_timeout(300)
        page2.screenshot(path=os.path.join(args.shots, "07_홈_데스크톱.png"), full_page=False)

        # 공유된 미션 링크로 바로 열기
        page2.goto(args.base + "/mission/?with=family&theme=outing&seed=7", wait_until="networkidle")
        page2.wait_for_selector(".course-result")
        ok("공유 미션 링크: 바로 코스 열림", page2.locator(".course-stop").count() == 3)
        ok("공유 미션 링크: 가족 나들이", "가족과 함께하는 주말 나들이" in page2.inner_text(".course-title"))

        # 404 (의도적으로 없는 주소 → 이때 나는 404 콘솔 오류는 점검 대상에서 제외)
        expected_404_window["on"] = True
        resp = page2.goto(args.base + "/없는-페이지/", wait_until="domcontentloaded")
        page2.wait_for_timeout(200)
        expected_404_window["on"] = False
        ok("없는 주소: 404", resp is not None and resp.status == 404, str(resp.status if resp else None))
        ctx2.close()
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
