#!/usr/bin/env python3
"""
배포 URL 실측 점검 — 동네 한 바퀴 (2026-12-24 v0.2)

  1) 주요 페이지 HTTP 200 · 본문 · 메타
  2) /api/genrank (실시간 GenRank API v2) · 미션 · 빈 결과 · 400/405
  3) 페이지별 og:image — 로컬 out/ 의 모든 페이지(홈 1 · 미션 1 · 업종 23 · 가게 69)에 대해
     라이브 HTML 의 og:image 메타가 기대 URL 과 같은지 + 그 이미지 URL 이 HTTP 200 image/png 인지
  4) API 키(grk_) · 이메일 · 전화번호 노출 0건 (로컬 out/ 정적 자산 + 라이브 HTML/JS + API 응답)

사용:
  python3 tests/live_check.py [--base https://dongne-hanbakwi-pyeongtaek.netlify.app] [--workers 4]
"""

import argparse
import concurrent.futures
import json
import os
import re
import sys
import urllib.error
import urllib.parse
import urllib.request
from collections import Counter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "out")

LEAK_PATTERNS = [
    ("grk_ 키 접두", re.compile(r"grk_[A-Za-z0-9]")),
    ("이메일 주소", re.compile(r"[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}")),
    ("휴대전화 번호", re.compile(r"01[016789][-.\s]?\d{3,4}[-.\s]?\d{4}")),
    ("GENRANK_API_KEY 값/할당", re.compile(r"GENRANK_API_KEY\s*[=:]\s*['\"]?[A-Za-z0-9_\-]{8,}")),
    ("Bearer 토큰", re.compile(r"Bearer\s+[A-Za-z0-9_\-\.]{12,}")),
]

checks = []


def ok(name, cond, detail=""):
    checks.append((name, bool(cond), detail))
    print(("PASS " if cond else "FAIL ") + name + (f" — {detail}" if detail else ""))


def fetch(url, method="GET", timeout=30):
    req = urllib.request.Request(url, method=method, headers={"User-Agent": "dongne-live-check/1.0"})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as res:
            return res.status, dict(res.headers), res.read()
    except urllib.error.HTTPError as e:
        return e.code, dict(e.headers or {}), e.read() if hasattr(e, "read") else b""


def fetch_json(url, timeout=30):
    status, headers, body = fetch(url, timeout=timeout)
    try:
        return status, json.loads(body.decode("utf-8")), body.decode("utf-8", errors="replace")
    except Exception:
        return status, None, body.decode("utf-8", errors="replace")


META_OG = re.compile(r'<meta[^>]+property="og:image"[^>]+content="([^"]+)"')
META_TW = re.compile(r'<meta[^>]+name="twitter:image"[^>]+content="([^"]+)"')


def discover_pages():
    """로컬 out/ 의 index.html 들 → (URL path, 기대 og:image URL)"""
    pages = []
    for dirpath, _dirnames, filenames in os.walk(OUT):
        if "index.html" not in filenames:
            continue
        rel = os.path.relpath(dirpath, OUT).replace(os.sep, "/")
        if rel == "_not-found" or rel.startswith("404") or rel.startswith("_next"):
            continue
        if rel in ("stamps", "card"):
            continue
        with open(os.path.join(dirpath, "index.html"), "r", encoding="utf-8") as f:
            html = f.read()
        m = META_OG.search(html)
        tw = META_TW.search(html)
        if not m:
            continue
        path = "/" if rel == "." else f"/{rel}/"
        # 경로의 한글 등은 URL 인코딩
        quoted = urllib.parse.quote(path, safe="/%")
        pages.append((quoted, m.group(1), tw.group(1) if tw else ""))
    return pages


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--base", default="https://dongne-hanbakwi-pyeongtaek.netlify.app")
    ap.add_argument("--workers", type=int, default=4)
    args = ap.parse_args()
    base = args.base.rstrip("/")

    # 1) 주요 페이지
    for path, needle in [
        ("/", "동네 한 바퀴"),
        ("/mission/", "이번 주말, 평택 3곳만 다녀오세요"),
        ("/stamps/", "주말 3곳, 도장을 모아 완주하기"),
        ("/card/", "완주 카드"),
        ("/r/gg-pyeongtaek/places-cafes/", "이번 주 이름을 부른 곳"),
        ("/r/gg-pyeongtaek/places-cafes/" + urllib.parse.quote("메인스트리트-gg-pyeongtaek") + "/", "메인스트리트"),
        ("/sitemap.xml", "<urlset"),
        ("/robots.txt", "Sitemap:"),
    ]:
        status, _h, body = fetch(base + path)
        text = body.decode("utf-8", errors="replace")
        ok(f"HTTP 200 {path[:60]}", status == 200 and needle in text, f"status={status}")

    status, _h, _b = fetch(base + "/no-such-page-xyz/")
    ok("없는 주소 404", status == 404, f"status={status}")

    # 2) /api/genrank
    status, st, st_raw = fetch_json(base + "/api/genrank")
    ok("GET /api/genrank 200", status == 200 and st and st.get("ok") is True, f"status={status}")
    ok("상태 응답 source=live (Netlify 함수 + GENRANK_API_KEY)", st and st.get("source") == "live",
       json.dumps({k: (st or {}).get(k) for k in ["source", "edition", "calls", "latencyMs", "notice"]}, ensure_ascii=False))
    ok("상태 응답 apiBase=genrank.com/api/v2 · /runs 경로", st and st.get("apiBase") == "https://www.genrank.com/api/v2" and "/runs" in (st.get("apiPath") or ""))

    m_url = base + "/api/genrank?with=couple&theme=taste&seed=7&budget=any&transport=any"
    status, mj, m_raw = fetch_json(m_url)
    stops = ((mj or {}).get("mission") or {}).get("stops") or []
    ok("미션 응답 200 · source=live", status == 200 and mj and mj.get("source") == "live",
       json.dumps({k: (mj or {}).get(k) for k in ["source", "degraded", "edition", "calls", "latencyMs", "liveCategories"]}, ensure_ascii=False))
    ok("미션 실시간 응답(3개 업종 · stops 3 · 호출/캐시 기록)", mj and len(mj.get("liveCategories") or []) == 3 and len(stops) == 3 and isinstance(mj.get("calls"), int) and (mj.get("calls") >= 1 or mj.get("cachedCategories") == 3),
       f"liveCategories={len((mj or {}).get('liveCategories') or [])} calls={(mj or {}).get('calls')} cachedCategories={(mj or {}).get('cachedCategories')} stops={len(stops)}")
    ok("미션 각 stop 개별 GenRank 링크", len(stops) == 3 and all("genrank.com" in s.get("entityUrl", "") for s in stops))
    ok("미션 응답에 키·토큰 없음", ("grk_" not in m_raw) and ("Bearer" not in m_raw) and ("Authorization" not in m_raw) and ("GENRANK_API_KEY" not in m_raw))

    status, ej, _er = fetch_json(base + "/api/genrank?with=solo&theme=active&seed=3&budget=light&transport=any")
    estops = ((ej or {}).get("mission") or {}).get("stops")
    ok("빈 결과 조합 stops=[] · empty=true", status == 200 and estops == [] and ((ej or {}).get("mission") or {}).get("empty") is True)

    status, _b, _r = fetch(base + "/api/genrank?resource=bogus")
    ok("알 수 없는 resource → 400", status == 400, f"status={status}")
    status, _b, _r = fetch(base + "/api/genrank", method="POST")
    ok("POST → 405", status == 405, f"status={status}")

    # 3) 페이지별 og:image — 모든 페이지(94)
    pages = discover_pages()
    ok("og:image 페이지 수(홈 1·미션 1·업종 23·가게 69 = 94)", len(pages) == 94, f"{len(pages)} pages")
    og_urls = sorted({p[1] for p in pages})
    ok("og:image URL 모두 고유", len(og_urls) == len(pages) and len(set(og_urls)) == 94, f"{len(og_urls)} unique")

    html_fail = []
    img_cache = {}

    def check_page(page):
        path, expected_og, expected_tw = page
        status, _h, body = fetch(base + path)
        html = body.decode("utf-8", errors="replace")
        m = META_OG.search(html)
        t = META_TW.search(html)
        return path, status, (m.group(1) if m else ""), expected_og, (t.group(1) if t else ""), expected_tw

    def check_img(url):
        status, headers, body = fetch(url, method="GET")
        ctype = ""
        for k, v in headers.items():
            if k.lower() == "content-type":
                ctype = v
        return url, status, ctype, len(body)

    with concurrent.futures.ThreadPoolExecutor(max_workers=args.workers) as ex:
        for path, status, got, exp, got_tw, exp_tw in ex.map(check_page, pages):
            if status != 200 or got != exp or (exp_tw and got_tw != exp_tw):
                html_fail.append((path, status, got, exp, got_tw, exp_tw))
        ok("전체 94페이지 HTML og:image·twitter:image 메타 일치 · 200", len(html_fail) == 0,
           "; ".join(f"{p} {s} {g[:60]}" for p, s, g, _e, _gt, _et in html_fail[:5]))

        for url, status, ctype, size in ex.map(check_img, og_urls):
            img_cache[url] = (status, ctype, size)
    bad_img = [(u, s, c, n) for u, (s, c, n) in img_cache.items() if s != 200 or "image/png" not in c.lower() or n < 5000]
    ok("og:image 94장 HTTP 200 · image/png · 5KB 이상", len(bad_img) == 0, f"bad={len(bad_img)} {bad_img[:3]}")
    sizes = [v[2] for v in img_cache.values()]
    ok("og:image 크기 분포 기록", len(sizes) == 94, f"min={min(sizes)//1024}KB max={max(sizes)//1024}KB total={sum(sizes)//1024}KB")

    # 4) 노출 0건 스캔 — 로컬 out/ + 라이브 홈 HTML·JS + API 응답
    hits = Counter()
    scanned = 0
    for dirpath, _d, filenames in os.walk(OUT):
        for fn in filenames:
            if not fn.endswith((".html", ".js", ".css", ".json", ".txt", ".xml", ".svg")):
                continue
            fp = os.path.join(dirpath, fn)
            try:
                text = open(fp, "r", encoding="utf-8", errors="ignore").read()
            except Exception:
                continue
            scanned += 1
            for label, pat in LEAK_PATTERNS:
                if pat.search(text):
                    hits[f"{label} @ {os.path.relpath(fp, OUT)}"] += 1
    ok("로컬 out/ 정적 자산 노출 0건 (grk_·키·이메일·전화)", sum(hits.values()) == 0, f"scanned={scanned} files · {list(hits)[:3]}")

    live_hits = Counter()
    status, _h, body = fetch(base + "/")
    home_html = body.decode("utf-8", errors="replace")
    for label, pat in LEAK_PATTERNS:
        if pat.search(home_html):
            live_hits[label] += 1
    js_urls = sorted(set(re.findall(r'src="(/_next/static/[^"]+\.js)"', home_html)))
    for js in js_urls:
        _s, _hh, b = fetch(base + js)
        t = b.decode("utf-8", errors="ignore")
        for label, pat in LEAK_PATTERNS:
            if pat.search(t):
                live_hits[f"{label} @ {js}"] += 1
    for label, pat in LEAK_PATTERNS:
        if pat.search(m_raw) or pat.search(st_raw):
            live_hits[f"{label} @ /api/genrank"] += 1
    ok("라이브 HTML·JS 번들·API 응답 노출 0건", sum(live_hits.values()) == 0, f"js={len(js_urls)} · {list(live_hits)[:3]}")

    failed = [c for c in checks if not c[1]]
    print(f"\n총 {len(checks)}개 점검 · 통과 {len(checks) - len(failed)} · 실패 {len(failed)}")
    if failed:
        for name, _, detail in failed:
            print("  FAILED:", name, detail)
        sys.exit(1)


if __name__ == "__main__":
    main()
