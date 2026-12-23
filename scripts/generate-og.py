#!/usr/bin/env python3
"""
동네 한 바퀴 — 페이지별 og:image 생성기 (1200×630 PNG)

  public/og.png                         홈
  public/og/mission.png                 /mission/ (미션 만들기)
  public/og/category/{key}.png          업종 23개 (/r/gg-pyeongtaek/{key}/)
  public/og/place/{key}/{cardNo}.png    가게 상세 69개 (/r/gg-pyeongtaek/{key}/{slug}/)

모든 수치는 data/pyeongtaek.json(GenRank API v2 스냅샷)에서만 읽는다.

사용:
  python3 scripts/generate-og.py [--font-dir /workspace/fonts]

폰트: NanumMyeongjo-Bold.ttf(제목) · NanumGothic-Bold/Regular.ttf 또는 Pretendard OTF(본문)
      --font-dir 에 없으면 시스템 Noto CJK · /workspace/.fonts · /usr/share/fonts 를 찾는다.
"""

import argparse
import json
import math
import os
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "data", "pyeongtaek.json")
PUBLIC = os.path.join(ROOT, "public")
W, H = 1200, 630

PAPER = (243, 234, 215)
PAPER_HI = (251, 246, 234)
INK = (36, 28, 19)
INK_2 = (91, 75, 57)
INK_3 = (125, 107, 84)
LINE = (205, 187, 156)
STAMP = (178, 58, 44)
STAMP_DARK = (138, 40, 29)
PINE = (47, 75, 58)
PINE_SOFT = (223, 230, 218)


def find_font(candidates, font_dir):
    paths = []
    if font_dir:
        paths += [os.path.join(font_dir, c) for c in candidates]
    paths += [
        "/workspace/fonts/" + c for c in candidates
    ] + [
        "/workspace/assets-fonts/" + c for c in candidates
    ] + [
        "/usr/share/fonts/opentype/noto/" + c for c in candidates
    ] + [
        "/usr/share/fonts/truetype/nanum/" + c for c in candidates
    ]
    for p in paths:
        if os.path.exists(p):
            return p
    return None


def load_fonts(font_dir):
    serif = find_font(["NanumMyeongjo-Bold.ttf", "NotoSerifKR-Bold.otf", "NotoSerifCJKkr-Bold.otf"], font_dir)
    sans_b = find_font(
        ["Pretendard-Bold.otf", "NanumGothic-Bold.ttf", "NanumGothic-ExtraBold.ttf", "NotoSansCJKkr-Bold.otf"], font_dir
    )
    sans_r = find_font(
        ["Pretendard-Regular.otf", "NanumGothic-Regular.ttf", "NotoSansCJKkr-Regular.otf"], font_dir
    )
    if not serif:
        serif = sans_b
    if not sans_b:
        # 최후의 수단: 시스템 폰트 아무거나
        for p in ["/usr/share/fonts/pickle-hwp/NotoSansCJKkr-Regular.otf", "/usr/share/fonts/pickle-hwp/NotoSerifCJKkr-Regular.otf"]:
            if os.path.exists(p):
                sans_b = sans_r = serif = p
                break
    if not sans_r:
        sans_r = sans_b
    if not serif or not sans_b or not sans_r:
        raise SystemExit("한글 폰트를 찾지 못했습니다. --font-dir 로 NanumMyeongjo·Pretendard 가 있는 폴더를 지정하세요.")

    def F(path, size):
        return ImageFont.truetype(path, size)

    return {"serif": serif, "sans_b": sans_b, "sans_r": sans_r, "F": F}


def base_canvas():
    img = Image.new("RGB", (W, H), PAPER)
    d = ImageDraw.Draw(img)
    # 종이 점무늬
    for y in range(14, H, 22):
        for x in range(14, W, 22):
            d.ellipse((x, y, x + 2, y + 2), fill=(228, 216, 194))
    # 테두리 두 줄
    d.rectangle((26, 26, W - 27, H - 27), outline=INK, width=3)
    d.rectangle((36, 36, W - 37, H - 37), outline=LINE, width=1)
    return img, d


def fit_text(draw, text, font_path, size, max_width, min_size=26):
    """글자 수에 맞춰 폰트 크기를 줄인다."""
    s = size
    while s > min_size:
        f = ImageFont.truetype(font_path, s)
        if draw.textlength(text, font=f) <= max_width:
            return f
        s -= 2
    return ImageFont.truetype(font_path, min_size)


def wrap_text(draw, text, font, max_width, max_lines=2):
    lines = []
    cur = ""
    for ch in text:
        if ch == "\n":
            lines.append(cur)
            cur = ""
            continue
        test = cur + ch
        if draw.textlength(test, font=font) <= max_width:
            cur = test
        else:
            if cur:
                lines.append(cur)
            cur = ch
            if len(lines) >= max_lines:
                break
    if cur and len(lines) < max_lines:
        lines.append(cur)
    if len(lines) == max_lines and draw.textlength("".join(lines), font=font) < draw.textlength(text, font=font):
        # 말줄임
        last = lines[-1]
        while last and draw.textlength(last + "…", font=font) > max_width:
            last = last[:-1]
        lines[-1] = last + "…"
    return lines


def draw_chrome(draw, fonts, edition, right_label):
    F = fonts["F"]
    d = draw
    # 왼쪽 위 브랜드
    d.rectangle((70, 66, 86, 82), fill=STAMP)
    brand_f = F(fonts["serif"], 30)
    d.text((98, 60), "동네 한 바퀴", font=brand_f, fill=INK)
    brand_w = d.textlength("동네 한 바퀴", font=brand_f)
    d.text((98 + brand_w + 16, 68), "평택 · AI 추천 원정대", font=F(fonts["sans_b"], 20), fill=INK_2)
    # 오른쪽 위 에디션 스탬프
    stamp_text = right_label or f"GenRank.com · {edition}"
    f = F(fonts["sans_b"], 19)
    tw = d.textlength(stamp_text, font=f)
    x2 = W - 70
    x1 = x2 - tw - 30
    d.rounded_rectangle((x1, 56, x2, 96), radius=8, outline=STAMP, width=2)
    d.text((x1 + 15, 63), stamp_text, font=f, fill=STAMP_DARK)
    # 아래 구분선
    d.line((70, H - 92, W - 70, H - 92), fill=LINE, width=2)


def draw_footer(draw, fonts, left_text, right_text="출처: GenRank.com"):
    F = fonts["F"]
    d = draw
    d.text((70, H - 78), left_text, font=F(fonts["sans_r"], 21), fill=INK_2)
    f = F(fonts["sans_b"], 22)
    tw = d.textlength(right_text, font=f)
    d.text((W - 70 - tw, H - 80), right_text, font=f, fill=STAMP_DARK)


def save(img, rel_path):
    out = os.path.join(PUBLIC, rel_path)
    os.makedirs(os.path.dirname(out), exist_ok=True)
    img.save(out, "PNG", optimize=True)
    return out


def make_home(snap, fonts):
    F = fonts["F"]
    img, d = base_canvas()
    meta = snap["meta"]
    draw_chrome(d, fonts, meta["edition"], f"GenRank.com · {meta['edition']} 에디션")
    d.text((70, 138), f"평택 · 주말 원정 수첩 · {meta['editionLabel']}", font=F(fonts["sans_b"], 24), fill=STAMP_DARK)
    serif = fonts["serif"]
    d.text((68, 184), "평택에서 AI 6곳이", font=F(serif, 62), fill=INK)
    d.text((68, 262), "이번 주 이름을 부른 가게를,", font=F(serif, 62), fill=INK)
    d.text((68, 340), "주말 3곳 미션으로", font=F(serif, 62), fill=INK)
    # 빨간 밑줄 강조
    d.line((70, 424, 590, 424), fill=STAMP, width=6)
    total = sum(len(c["places"]) for c in snap["categories"])
    d.text(
        (70, 446),
        f"평택 {len(snap['categories'])}개 업종 × 상위 3곳 · 미션 카드 {total}장 · 방문 도장 · 완주 카드",
        font=F(fonts["sans_b"], 24),
        fill=INK_2,
    )
    draw_footer(d, fonts, f"측정 주 {meta['edition']} · 최근 4주 창 {meta['window']['from']} ~ {meta['window']['to']}")
    return save(img, "og.png")


def make_mission(snap, fonts):
    F = fonts["F"]
    meta = snap["meta"]
    img, d = base_canvas()
    draw_chrome(d, fonts, meta["edition"], f"GenRank.com · {meta['edition']} 에디션")
    d.text((70, 140), "주말 미션 생성기", font=F(fonts["sans_b"], 24), fill=STAMP_DARK)
    serif = fonts["serif"]
    d.text((68, 186), "이번 주말,", font=F(serif, 70), fill=INK)
    d.text((68, 272), "평택 3곳만 다녀오세요", font=F(serif, 70), fill=INK)
    d.line((70, 368, 600, 368), fill=STAMP, width=6)
    d.text((70, 392), "동행(혼자·연인·친구·가족) × 테마 5종 × 예산 × 이동수단", font=F(fonts["sans_b"], 25), fill=INK_2)
    d.text((70, 432), "→ /api/genrank 가 GenRank API v2 응답으로 3곳 코스를 계산", font=F(fonts["sans_r"], 23), fill=INK_2)
    d.text((70, 472), "실시간 연결 · 스냅샷 폴백 · 방문 도장 · 완주 카드 PNG", font=F(fonts["sans_b"], 23), fill=INK_2)
    draw_footer(d, fonts, f"측정 주 {meta['edition']} · 평택 23개 업종 상위 3곳")
    return save(img, "og/mission.png")


def make_category(snap, fonts, cat):
    F = fonts["F"]
    meta = snap["meta"]
    img, d = base_canvas()
    draw_chrome(d, fonts, meta["edition"], None)
    group_name = next((g["name"] for g in meta["groups"] if g["id"] == cat["group"]), cat["group"])
    d.text((70, 128), f"평택 · {group_name} · {meta['editionLabel']}", font=F(fonts["sans_b"], 23), fill=STAMP_DARK)
    serif = fonts["serif"]
    title = f"평택 {cat['short']}"
    f_title = fit_text(d, title, serif, 74, W - 140)
    d.text((68, 166), title, font=f_title, fill=INK)
    d.text(
        (70, 274),
        f"AI {cat['panelSize']}곳 중 이름을 부른 가게 상위 3곳 · 질문 “{cat['question']['text']}”",
        font=F(fonts["sans_r"], 23),
        fill=INK_2,
    )
    d.line((70, 314, W - 70, 314), fill=INK, width=2)

    y = 330
    for p in cat["places"][:3]:
        # 카드 번호 원
        d.ellipse((72, y, 116, y + 44), outline=STAMP, width=3)
        nf = F(fonts["serif"], 26)
        nt = str(p["cardNo"])
        d.text((94 - d.textlength(nt, font=nf) / 2, y + 5), nt, font=nf, fill=STAMP_DARK)
        # 가게 이름
        name_f = fit_text(d, p["name"], fonts["sans_b"], 30, 690, 22)
        d.text((136, y), p["name"], font=name_f, fill=INK)
        # AI 배지
        badge = f"AI {p['aiOutOf']}곳 중 {p['aiCount']}곳"
        bf = F(fonts["sans_b"], 19)
        bw = d.textlength(badge, font=bf)
        bx2 = W - 70
        d.rounded_rectangle((bx2 - bw - 24, y + 1, bx2, y + 33), radius=6, outline=STAMP, width=2)
        d.text((bx2 - bw - 12, y + 5), badge, font=bf, fill=STAMP_DARK)
        # 주간 변화
        d.text((136, y + 37), p["weekly"]["summary"], font=F(fonts["sans_r"], 18), fill=INK_3)
        y += 70

    draw_footer(d, fonts, f"측정 주 {meta['edition']} · 최근 4주 창 {cat['window']['from']} ~ {cat['window']['to']} · 자체 집계")
    return save(img, f"og/category/{cat['key']}.png")


def make_place(snap, fonts, cat, p):
    F = fonts["F"]
    meta = snap["meta"]
    img, d = base_canvas()
    draw_chrome(d, fonts, meta["edition"], None)
    d.text(
        (70, 128),
        f"평택 {cat['short']} · 미션 카드 {p['cardNo']} · {meta['editionLabel']}",
        font=F(fonts["sans_b"], 23),
        fill=STAMP_DARK,
    )
    serif = fonts["serif"]
    lines = wrap_text(d, p["name"], ImageFont.truetype(serif, 74), W - 140, 2)
    f_title = fit_text(d, max(lines, key=len) if lines else p["name"], serif, 74, W - 140, 40)
    y = 166
    for line in lines:
        d.text((68, y), line, font=f_title, fill=INK)
        y += 84

    # 큰 AI 언급 수
    stat = f"AI {p['aiOutOf']}곳 중 {p['aiCount']}곳이 이름을 불렀어요"
    d.text((70, 350), stat, font=F(fonts["sans_b"], 34), fill=INK)
    d.text((70, 400), f"총 언급 {p['mentions']}회 · {p['weekly']['summary']}", font=F(fonts["sans_r"], 23), fill=INK_2)
    if p["citations"]:
        cites = " · 함께 인용된 출처: " + ", ".join(c["domain"] for c in p["citations"][:3])
        f_c = F(fonts["sans_r"], 20)
        d.text((70, 438), cites[:70], font=f_c, fill=INK_3)
    # 오른쪽 아래 도장 모양
    stamp_txt = f"AI {p['aiCount']}/{p['aiOutOf']}"
    sf = F(fonts["serif"], 34)
    sw = d.textlength(stamp_txt, font=sf)
    cx, cy, r = W - 170, H - 190, 72
    d.ellipse((cx - r, cy - r, cx + r, cy + r), outline=STAMP, width=5)
    d.ellipse((cx - r + 12, cy - r + 12, cx + r - 12, cy + r - 12), outline=STAMP, width=2)
    d.text((cx - sw / 2, cy - 22), stamp_txt, font=sf, fill=STAMP_DARK)

    draw_footer(d, fonts, f"측정 주 {meta['edition']} · 최근 4주 창 {cat['window']['from']} ~ {cat['window']['to']} · genrank.com")
    return save(img, f"og/place/{cat['key']}/{p['cardNo']}.png")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--font-dir", default=os.environ.get("OG_FONT_DIR", ""))
    args = ap.parse_args()
    fonts = load_fonts(args.font_dir)
    with open(DATA, "r", encoding="utf-8") as f:
        snap = json.load(f)

    outs = [make_home(snap, fonts), make_mission(snap, fonts)]
    for cat in snap["categories"]:
        outs.append(make_category(snap, fonts, cat))
        for p in cat["places"]:
            outs.append(make_place(snap, fonts, cat, p))

    total = sum(os.path.getsize(p) for p in outs)
    print(f"생성 완료: {len(outs)}장 (홈 1 · 미션 1 · 업종 {len(snap['categories'])} · 가게 {sum(len(c['places']) for c in snap['categories'])}) · {total / 1024:.0f}KB")
    print("예:", os.path.relpath(outs[0], ROOT), os.path.relpath(outs[2], ROOT), os.path.relpath(outs[-1], ROOT))


if __name__ == "__main__":
    main()
