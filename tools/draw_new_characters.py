"""새 캐릭터 3종 그림 (2차 — 퀄리티 개선)
기존 캐릭터처럼: 두꺼운 남색 외곽선 · 셀 셰이딩(또렷한 그늘·밝은 면) · 광택 · 역동적인 자세
캔버스 W × (400 + TOP) 에 그린 뒤 높이 400px 로 줄임. 좌표는 줄이기 전 기준.
"""
import math, sys, json
import cairocffi as cairo
from PIL import Image, ImageFilter
import numpy as np

OUT = (0x1a / 255, 0x14 / 255, 0x33 / 255)
LW = 7.0
TOP = 50


def hx(h, a=1.0):
    h = h.lstrip('#')
    return (int(h[0:2], 16) / 255, int(h[2:4], 16) / 255, int(h[4:6], 16) / 255, a)


# ---------- 경로 (모두 new_sub_path 만 씀 → 여러 번 겹쳐 그려도 됨) ----------
def ell(c, cx, cy, rx, ry, rot=0.0):
    c.save(); c.translate(cx, cy); c.rotate(rot); c.scale(rx, ry)
    c.new_sub_path(); c.arc(0, 0, 1, 0, 2 * math.pi); c.close_path(); c.restore()


def rrect(c, x, y, w, h, r, rot=0.0, ox=None, oy=None):
    c.save()
    if rot:
        ox = x + w / 2 if ox is None else ox
        oy = y + h / 2 if oy is None else oy
        c.translate(ox, oy); c.rotate(rot); c.translate(-ox, -oy)
    r = min(r, w / 2, h / 2)
    c.new_sub_path()
    c.arc(x + w - r, y + r, r, -math.pi / 2, 0)
    c.arc(x + w - r, y + h - r, r, 0, math.pi / 2)
    c.arc(x + r, y + h - r, r, math.pi / 2, math.pi)
    c.arc(x + r, y + r, r, math.pi, 1.5 * math.pi)
    c.close_path()
    c.restore()


def poly(c, pts):
    c.new_sub_path()
    c.move_to(*pts[0])
    for p in pts[1:]:
        c.line_to(*p)
    c.close_path()


def blob(c, pts):
    """부드러운 닫힌 곡선 (Catmull-Rom → 베지어)"""
    n = len(pts)
    c.new_sub_path()
    c.move_to(*pts[0])
    for i in range(n):
        p0, p1, p2, p3 = pts[i - 1], pts[i], pts[(i + 1) % n], pts[(i + 2) % n]
        c1 = (p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6)
        c2 = (p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6)
        c.curve_to(*c1, *c2, *p2)
    c.close_path()


# ---------- 셀 셰이딩 칠하기 ----------
def cel(c, path, base, shade, light, sh=(10, 11), li=(-7, -8), lw=LW, spec=None, outline=True):
    """path: 경로를 그리는 함수. base 바탕 · shade 오른쪽 아래 그늘(또렷한 경계) · light 왼쪽 위 밝은 면 · spec 광택"""
    c.new_path()
    path()
    if outline:
        c.set_source_rgba(*OUT); c.set_line_width(lw * 2); c.set_line_join(cairo.LINE_JOIN_ROUND); c.stroke_preserve()
    c.set_source_rgba(*hx(base)); c.fill()
    c.save()
    c.new_path(); path(); c.clip()
    # 그늘: 원래 모양을 왼쪽 위로 옮긴 것 바깥 (= 오른쪽 아래 초승달)
    if shade:
        c.new_path(); c.rectangle(-2000, -2000, 5000, 5000)
        c.save(); c.translate(-sh[0], -sh[1]); path(); c.restore()
        c.set_fill_rule(cairo.FILL_RULE_EVEN_ODD)
        c.set_source_rgba(*hx(shade)); c.fill()
    # 밝은 면: 원래 모양을 오른쪽 아래로 옮긴 것 바깥 (= 왼쪽 위 초승달)
    if light:
        c.new_path(); c.rectangle(-2000, -2000, 5000, 5000)
        c.save(); c.translate(-li[0], -li[1]); path(); c.restore()
        c.set_fill_rule(cairo.FILL_RULE_EVEN_ODD)
        c.set_source_rgba(*hx(light)); c.fill()
    c.set_fill_rule(cairo.FILL_RULE_WINDING)
    if spec:
        for (x, y, rx, ry, rot, a) in spec:
            c.new_path(); ell(c, x, y, rx, ry, rot); c.set_source_rgba(1, 1, 1, a); c.fill()
    c.restore()
    c.new_path()


def line(c, pts, w, col, cap=cairo.LINE_CAP_ROUND, outline=True):
    c.new_path(); c.move_to(*pts[0])
    for p in pts[1:]:
        c.line_to(*p)
    c.set_line_cap(cap); c.set_line_join(cairo.LINE_JOIN_ROUND)
    if outline:
        c.set_source_rgba(*OUT); c.set_line_width(w + LW * 2); c.stroke_preserve()
    c.set_source_rgba(*hx(col)); c.set_line_width(w); c.stroke()


def glow(c, x, y, r, col, a=0.7):
    g = cairo.RadialGradient(x, y, 0, x, y, r)
    g.add_color_stop_rgba(0, *hx(col, a)); g.add_color_stop_rgba(1, *hx(col, 0))
    c.new_path(); c.arc(x, y, r, 0, 2 * math.pi); c.set_source(g); c.fill()


def eyes(c, cx, cy, s, look=(8, 2), brow=0.0, gap=1.05, squint=0.0):
    """하얀 큰 눈 두 개 (오른쪽을 봄). brow>0: 화난 눈썹(안쪽이 내려감), <0: 장난스러운 눈썹"""
    for i, dx in enumerate((-s * gap, s * gap)):
        ex, ey = cx + dx, cy
        rx, ry = s * 0.78, s * (0.95 - squint)
        c.new_path(); ell(c, ex, ey, rx, ry)
        c.set_source_rgba(*OUT); c.set_line_width(LW * 1.3); c.stroke_preserve()
        c.set_source_rgba(1, 1, 1, 1); c.fill()
        # 눈 아래쪽 살짝 그늘
        c.save(); c.new_path(); ell(c, ex, ey, rx, ry); c.clip()
        c.new_path(); ell(c, ex, ey + ry * 0.9, rx * 1.2, ry * 0.45); c.set_source_rgba(*hx('#c9cff2')); c.fill()
        px, py = ex + look[0], ey + look[1]
        c.new_path(); ell(c, px, py, s * 0.46, s * 0.58); c.set_source_rgba(*OUT); c.fill()
        c.new_path(); ell(c, px - s * 0.16, py - s * 0.2, s * 0.15, s * 0.17); c.set_source_rgba(1, 1, 1, 1); c.fill()
        c.new_path(); ell(c, px + s * 0.12, py + s * 0.2, s * 0.06, s * 0.06); c.set_source_rgba(1, 1, 1, 0.8); c.fill()
        c.restore()
    if brow:
        c.set_line_cap(cairo.LINE_CAP_ROUND)
        for sgn in (-1, 1):
            x0 = cx + sgn * s * gap
            inner = x0 - sgn * s * 0.7
            outer = x0 + sgn * s * 0.75
            yb = cy - s * 1.15
            c.new_path(); c.move_to(outer, yb - brow * 0.35); c.line_to(inner, yb + brow * 0.35)
            c.set_source_rgba(*OUT); c.set_line_width(s * 0.36); c.stroke()


def new(w):
    s = cairo.ImageSurface(cairo.FORMAT_ARGB32, w, 400 + TOP)
    c = cairo.Context(s)
    c.translate(0, TOP)
    c.set_line_join(cairo.LINE_JOIN_ROUND)
    return s, c


def finish(surf, path, pad_out=4):
    w, h = surf.get_width(), surf.get_height()
    surf.flush()
    a = np.frombuffer(bytes(surf.get_data()), dtype=np.uint8).reshape(h, surf.get_stride() // 4, 4)[:, :w]
    b, g, r, al = [a[..., i].astype(np.float32) for i in range(4)]
    safe = np.maximum(al, 1) / 255.0
    rgba = np.dstack([np.clip(r / safe, 0, 255), np.clip(g / safe, 0, 255), np.clip(b / safe, 0, 255), al]).astype(np.uint8)
    im = Image.fromarray(rgba, 'RGBA')
    mask = im.split()[3].point(lambda v: 255 if v > 20 else 0)
    grow = mask.filter(ImageFilter.MaxFilter(pad_out * 2 + 1)).filter(ImageFilter.GaussianBlur(0.8))
    base = Image.new('RGBA', (w, h), (0x1a, 0x14, 0x33, 0))
    base.putalpha(grow)
    base.alpha_composite(im)
    k = 400 / h
    base = base.resize((round(w * k), 400), Image.LANCZOS)
    print(path, base.size, base.getbbox())
    base.save(path)
    return k


def boot(c, x, y, rot, main, shade, light, cuff):
    """다리 + 신발 (rot: 다리 기울기)"""
    c.save(); c.translate(x, y); c.rotate(rot)
    cel(c, lambda: rrect(c, -17, -46, 34, 46, 14), '#3d3a78', '#27245a', '#5d5aa8', sh=(6, 6), li=(-4, -4))
    cel(c, lambda: rrect(c, -20, -50, 40, 14, 7), cuff, None, None)
    cel(c, lambda: blob(c, [(-24, -6), (-10, -18), (18, -18), (34, -8), (34, 8), (-24, 8)]), main, shade, light, sh=(6, 7), li=(-4, -4),
        spec=[(-6, -10, 9, 3, -0.1, 0.55)])
    c.restore()


# =========================================================
#  매그넷 — 전자석 로봇: 큰 산호빛 머리 · 머리 위 말굽자석 · 귀에 코일 · 전자파 건틀릿
# =========================================================
def magnet(path):
    W = 400
    s, c = new(W)
    M, D, L = '#ff6e4f', '#c63b2c', '#ffb39b'
    NAVY, NAVYD, NAVYL = '#3b3a86', '#26255e', '#6a68c4'
    hxc, hyc = 158, 168
    # 등 뒤 코일 배터리
    cel(c, lambda: rrect(c, 40, 196, 62, 104, 20, rot=-0.12), NAVY, NAVYD, NAVYL)
    for i, yy in enumerate((214, 238, 262)):
        c.new_path(); rrect(c, 46, yy, 50, 12, 6, rot=-0.12, ox=71, oy=248); c.set_source_rgba(*hx('#ffb347')); c.fill()
    glow(c, 70, 205, 16, '#7ef6ff', 0.6)
    # 뒷다리 (뒤로 뻗음)
    boot(c, 138, 370, 0.42, NAVY, NAVYD, NAVYL, M)
    # 몸
    cel(c, lambda: blob(c, [(108, 246), (150, 228), (205, 236), (228, 276), (214, 318), (165, 336), (118, 320), (100, 284)]),
        NAVY, NAVYD, NAVYL, spec=[(126, 262, 12, 6, -0.6, 0.35)])
    # 가슴판 + 번개 코어
    cel(c, lambda: blob(c, [(128, 258), (170, 248), (204, 262), (200, 298), (166, 310), (132, 298)]), M, D, L, sh=(6, 7), li=(-5, -5))
    glow(c, 166, 280, 24, '#ffe07a', 0.8)
    c.new_path(); poly(c, [(170, 262), (154, 284), (166, 284), (158, 302), (180, 276), (168, 276), (176, 262)])
    c.set_source_rgba(*OUT); c.set_line_width(5); c.stroke_preserve(); c.set_source_rgba(*hx('#fff2a8')); c.fill()
    # 앞다리 (앞으로 내딛음)
    boot(c, 196, 374, -0.22, NAVY, NAVYD, NAVYL, M)
    # 뒷팔 (몸 뒤)
    cel(c, lambda: ell(c, 112, 290, 22, 26, 0.3), NAVY, NAVYD, NAVYL)
    # 머리 위 말굽자석 (머리 뒤로 꽂힘)
    c.save(); c.translate(hxc + 26, 34); c.rotate(0.2)
    def ushape():
        c.new_sub_path(); c.arc(0, 0, 44, 0, math.pi); c.line_to(-44, -30); c.line_to(-18, -30); c.line_to(-18, 0)
        c.arc_negative(0, 0, 18, math.pi, 0); c.line_to(18, -30); c.line_to(44, -30); c.close_path()
    cel(c, ushape, '#ff3f4f', '#b51e35', '#ff8a8f', sh=(7, 8), li=(-5, -5), spec=[(-30, 14, 5, 12, 0.6, 0.55)])
    cel(c, lambda: (rrect(c, -46, -52, 30, 24, 4), rrect(c, 16, -52, 30, 24, 4)), '#eef1ff', '#a9b0dc', '#ffffff', sh=(5, 5), li=(-3, -3))
    glow(c, 0, -58, 26, '#7ef6ff', 0.5)
    c.restore()
    # 머리
    cel(c, lambda: ell(c, hxc, hyc, 114, 106), M, D, L, sh=(16, 18), li=(-11, -12),
        spec=[(hxc - 58, hyc - 56, 34, 16, -0.6, 0.85), (hxc - 86, hyc - 18, 8, 8, 0, 0.7)])
    # 볼 홍조
    c.new_path(); ell(c, hxc + 6, hyc + 44, 16, 9); c.set_source_rgba(*hx('#ff3d6a', 0.35)); c.fill()
    # 귀 전자석 코일 (왼쪽 = 화면 안쪽 귀만)
    cel(c, lambda: rrect(c, hxc - 128, hyc - 30, 36, 70, 14), '#e8ecff', '#a2a9d6', '#ffffff')
    for yy in (-18, -4, 10, 24):
        c.new_path(); rrect(c, hxc - 126, hyc + yy, 32, 8, 4); c.set_source_rgba(*hx('#d97a2b')); c.fill()
    # 얼굴 (오른쪽을 봄)
    eyes(c, hxc + 36, hyc + 8, 27, look=(10, 3), brow=14)
    c.new_path(); c.move_to(hxc + 26, hyc + 54); c.curve_to(hxc + 40, hyc + 66, hxc + 58, hyc + 64, hxc + 66, hyc + 50)
    c.set_source_rgba(*OUT); c.set_line_width(7); c.set_line_cap(cairo.LINE_CAP_ROUND); c.stroke()
    # 앞팔 + 전자파 건틀릿 (오른쪽으로 뻗음)
    cel(c, lambda: ell(c, 222, 286, 26, 22, -0.2), NAVY, NAVYD, NAVYL)
    c.save(); c.translate(282, 276); c.rotate(-0.08)
    cel(c, lambda: rrect(c, -46, -30, 74, 60, 22), M, D, L, spec=[(-24, -16, 14, 5, -0.1, 0.5)])
    cel(c, lambda: rrect(c, -40, -36, 16, 72, 7), NAVY, NAVYD, NAVYL)
    # 말굽 방출기 (오른쪽으로 벌어짐)
    def hshoe():
        c.new_sub_path(); c.arc(40, 0, 34, 0.5 * math.pi, 1.5 * math.pi); c.line_to(86, -34); c.line_to(86, -14)
        c.line_to(40, -14); c.arc_negative(40, 0, 14, 1.5 * math.pi, 0.5 * math.pi); c.line_to(86, 14); c.line_to(86, 34); c.close_path()
    cel(c, hshoe, '#ff3f4f', '#b51e35', '#ff8a8f', sh=(6, 7), li=(-4, -4))
    cel(c, lambda: (rrect(c, 80, -36, 24, 22, 4), rrect(c, 80, 14, 24, 22, 4)), '#eef1ff', '#a2a9d6', '#ffffff', sh=(4, 4), li=(-3, -3))
    # 전기 불꽃 (두 끝 사이)
    glow(c, 104, 0, 34, '#7ef6ff', 0.75)
    for k, col in ((9, '#1a1433'), (4.5, '#d8fbff')):
        c.new_path(); c.move_to(104, -16); c.line_to(114, -6); c.line_to(104, 0); c.line_to(116, 8); c.line_to(106, 16)
        c.set_source_rgba(*hx(col) if col != '#1a1433' else (*OUT, 1)); c.set_line_width(k); c.set_line_cap(cairo.LINE_CAP_ROUND); c.stroke()
    c.restore()
    k = finish(s, path)
    return {'foot': [round(166 * k), round((388 + TOP) * k)], 'muzzle': [round((282 + 112) * k), round((276 + TOP) * k)],
            'head': [round(hxc * k), round((hyc + TOP) * k), round(108 * k)]}


# =========================================================
#  봄버 — 폭탄 머리(불붙은 심지) · 고글 · 빨간 스카프 · 폭탄을 던지려는 자세
# =========================================================
def bomber(path):
    W = 400
    s, c = new(W)
    M, D, L = '#ffa037', '#c8650f', '#ffd38c'
    PUR, PURD, PURL = '#4a3170', '#2f1c4c', '#7a5aa8'
    hxc, hyc = 160, 176
    # 스카프 꼬리 (뒤로 날림)
    cel(c, lambda: blob(c, [(92, 250), (40, 236), (14, 262), (44, 270), (24, 296), (70, 284), (104, 272)]), '#ff4d5e', '#b82540', '#ff9aa6')
    # 등 폭탄 가방
    cel(c, lambda: rrect(c, 52, 210, 60, 96, 20, rot=-0.15), PUR, PURD, PURL)
    cel(c, lambda: ell(c, 72, 214, 20, 20), '#5a5590', '#2a2760', '#8a86c8')
    # 뒷다리
    boot(c, 140, 372, 0.38, PUR, PURD, PURL, M)
    # 몸
    cel(c, lambda: blob(c, [(110, 248), (156, 232), (206, 240), (226, 280), (210, 320), (164, 336), (120, 320), (102, 284)]), PUR, PURD, PURL,
        spec=[(128, 262, 12, 6, -0.6, 0.3)])
    # 벨트 + 작은 폭탄
    cel(c, lambda: rrect(c, 104, 296, 120, 22, 10, rot=0.05), '#2b1f3f', None, None)
    for bx in (132, 166, 200):
        cel(c, lambda: ell(c, bx, 306, 12, 12), '#3e3a6a', '#22204a', '#7c78c0', sh=(3, 3), li=(-3, -3), spec=[(bx - 4, 301, 3, 2, 0, 0.7)], lw=5)
    boot(c, 198, 376, -0.25, PUR, PURD, PURL, M)
    # 스카프 (목)
    cel(c, lambda: blob(c, [(104, 236), (160, 226), (214, 236), (210, 258), (160, 252), (108, 260)]), '#ff4d5e', '#b82540', '#ff9aa6')
    # 심지 + 불꽃
    line(c, [(hxc + 28, hyc - 100), (hxc + 40, hyc - 128), (hxc + 66, hyc - 134), (hxc + 76, hyc - 154)], 9, '#e8d9b8')
    fx, fy = hxc + 78, hyc - 160
    glow(c, fx, fy, 44, '#ffcf4a', 0.8)
    for rr, col in ((28, '#ff4d3a'), (19, '#ffa037'), (10, '#fff6c0')):
        c.new_path()
        pts = []
        for i in range(14):
            a = i / 14 * 2 * math.pi + 0.2
            R = rr * (1.0 if i % 2 == 0 else 0.52)
            pts.append((fx + math.cos(a) * R, fy + math.sin(a) * R * 1.1 - (6 if i % 2 == 0 and math.sin(a) < 0 else 0)))
        poly(c, pts)
        if rr == 28:
            c.set_source_rgba(*OUT); c.set_line_width(8); c.stroke_preserve()
        c.set_source_rgba(*hx(col)); c.fill()
    # 심지 꽂는 마개
    cel(c, lambda: rrect(c, hxc + 6, hyc - 118, 48, 30, 9, rot=0.18), '#9a96c8', '#5a5690', '#d0ccf2')
    # 머리
    cel(c, lambda: ell(c, hxc, hyc, 112, 106), M, D, L, sh=(16, 18), li=(-11, -12),
        spec=[(hxc - 56, hyc - 58, 32, 15, -0.6, 0.85), (hxc - 84, hyc - 22, 8, 8, 0, 0.7)])
    c.new_path(); ell(c, hxc + 4, hyc + 46, 15, 8); c.set_source_rgba(*hx('#ff3d6a', 0.35)); c.fill()
    # 고글 (이마)
    cel(c, lambda: rrect(c, hxc - 110, hyc - 66, 220, 24, 11, rot=0.06), '#3b2346', None, None)
    for gx, gy in ((hxc - 4, hyc - 58), (hxc + 60, hyc - 54)):
        cel(c, lambda: ell(c, gx, gy, 30, 26), '#c8d0ec', '#8088b8', '#ffffff', sh=(4, 4), li=(-3, -3))
        cel(c, lambda: ell(c, gx, gy, 21, 18), '#7fd8ff', '#3a8fd0', '#c8f2ff', sh=(5, 5), li=(-4, -4), spec=[(gx - 8, gy - 7, 7, 4, -0.5, 0.9)], lw=4)
    # 얼굴: 장난스러운 눈 + 이빨 보이는 웃음
    eyes(c, hxc + 34, hyc + 16, 25, look=(9, 3), brow=-10, squint=0.1)
    c.new_path(); c.move_to(hxc + 20, hyc + 52); c.curve_to(hxc + 34, hyc + 76, hxc + 64, hyc + 76, hxc + 76, hyc + 50); c.close_path()
    c.set_source_rgba(*OUT); c.set_line_width(6); c.stroke_preserve(); c.fill()
    c.new_path(); c.move_to(hxc + 30, hyc + 56); c.line_to(hxc + 66, hyc + 55); c.line_to(hxc + 64, hyc + 62); c.line_to(hxc + 32, hyc + 62); c.close_path()
    c.set_source_rgba(1, 1, 1, 1); c.fill()
    # 앞팔을 들어 폭탄을 던지려는 자세
    cel(c, lambda: ell(c, 222, 276, 24, 22, -0.4), PUR, PURD, PURL)
    cel(c, lambda: rrect(c, 226, 222, 34, 58, 16, rot=0.55), M, D, L)
    # 폭탄
    bx, by = 290, 226
    cel(c, lambda: ell(c, bx, by, 44, 42), '#4a4680', '#24214e', '#8f8bd0', sh=(9, 9), li=(-6, -6),
        spec=[(bx - 16, by - 18, 12, 7, -0.6, 0.8)])
    cel(c, lambda: rrect(c, bx + 16, by - 50, 24, 18, 5, rot=0.5), '#9a96c8', '#5a5690', '#d0ccf2', lw=5)
    line(c, [(bx + 30, by - 50), (bx + 40, by - 64), (bx + 52, by - 70)], 5, '#e8d9b8')
    glow(c, bx + 56, by - 74, 22, '#ffcf4a', 0.9)
    for rr, col in ((10, '#ff4d3a'), (5, '#fff6c0')):
        c.new_path(); ell(c, bx + 56, by - 74, rr, rr); c.set_source_rgba(*hx(col)); c.fill()
    cel(c, lambda: ell(c, 262, 246, 20, 17), M, D, L, lw=6)  # 손
    k = finish(s, path)
    return {'foot': [round(168 * k), round((390 + TOP) * k)], 'muzzle': [round(bx * k), round((by + TOP) * k)],
            'head': [round(hxc * k), round((hyc + TOP) * k), round(106 * k)]}


# =========================================================
#  레인저 — 청록 머리 · 사냥꾼 모자 · 조준경 외눈 · 망토 · 긴 저격총 (한쪽 무릎을 낮춘 조준 자세)
# =========================================================
def ranger(path):
    W = 430
    s, c = new(W)
    M, D, L = '#34d6bd', '#149480', '#a9fff0'
    SL, SLD, SLL = '#3c5d7e', '#243c56', '#6f94b8'
    hxc, hyc = 150, 178
    # 망토 (뒤로 날림)
    cel(c, lambda: blob(c, [(104, 226), (56, 246), (24, 300), (40, 340), (88, 330), (128, 344), (156, 300), (150, 240)]), SL, SLD, SLL)
    # 뒷다리 (무릎을 낮춤)
    boot(c, 128, 376, 0.95, SL, SLD, SLL, M)
    # 몸
    cel(c, lambda: blob(c, [(104, 250), (150, 236), (196, 244), (214, 282), (200, 322), (158, 336), (116, 322), (98, 286)]), M, D, L,
        spec=[(122, 264, 12, 6, -0.6, 0.35)])
    # 탄띠
    c.save(); c.new_path(); c.move_to(112, 252); c.line_to(200, 330)
    c.set_source_rgba(*OUT); c.set_line_width(26); c.set_line_cap(cairo.LINE_CAP_ROUND); c.stroke()
    c.move_to(112, 252); c.line_to(200, 330); c.set_source_rgba(*hx('#7a5232')); c.set_line_width(13); c.stroke()
    for t in (0.28, 0.48, 0.68):
        x, y = 112 + 88 * t, 252 + 78 * t
        c.new_path(); rrect(c, x - 6, y - 10, 12, 20, 3, rot=0.72); c.set_source_rgba(*hx('#ffd84d')); c.fill()
    c.restore()
    boot(c, 192, 378, -0.3, SL, SLD, SLL, M)
    # 머리
    cel(c, lambda: ell(c, hxc, hyc, 108, 100), M, D, L, sh=(15, 17), li=(-10, -11),
        spec=[(hxc - 56, hyc - 34, 28, 14, -0.6, 0.8)])
    # 모자 (뒤쪽 꼭지 + 챙)
    cel(c, lambda: blob(c, [(hxc - 114, hyc - 40), (hxc - 96, hyc - 112), (hxc - 20, hyc - 148), (hxc + 66, hyc - 128),
                              (hxc + 106, hyc - 56), (hxc + 30, hyc - 70), (hxc - 60, hyc - 62)]), SL, SLD, SLL,
        spec=[(hxc - 46, hyc - 120, 26, 9, -0.3, 0.45)])
    cel(c, lambda: blob(c, [(hxc + 20, hyc - 74), (hxc + 96, hyc - 92), (hxc + 168, hyc - 74), (hxc + 172, hyc - 56), (hxc + 96, hyc - 52), (hxc + 26, hyc - 54)]),
        SL, SLD, SLL, sh=(6, 7), li=(-4, -4))
    cel(c, lambda: rrect(c, hxc - 108, hyc - 72, 212, 16, 7, rot=0.04), '#ffd84d', '#c99a1f', '#fff2a8', sh=(3, 3), li=(-2, -2), lw=5)
    # 안테나
    line(c, [(hxc - 66, hyc - 118), (hxc - 96, hyc - 156)], 5, '#9aa3cc')
    glow(c, hxc - 98, hyc - 160, 18, '#7ef6ff', 0.8)
    cel(c, lambda: ell(c, hxc - 98, hyc - 160, 10, 10), '#9dfff0', '#34d6bd', '#ffffff', lw=5)
    # 바이저 + 눈 하나 + 조준경
    c.new_path(); rrect(c, hxc - 58, hyc - 22, 168, 58, 29, rot=0.03); c.set_source_rgba(*OUT); c.fill()
    ex, ey = hxc + 6, hyc + 8
    glow(c, ex, ey, 26, '#9dfff0', 0.5)
    c.new_path(); ell(c, ex, ey, 14, 17); c.set_source_rgba(*hx('#9dfff0')); c.fill()
    c.new_path(); ell(c, ex + 4, ey + 2, 7, 9); c.set_source_rgba(*OUT); c.fill()
    c.new_path(); ell(c, ex - 4, ey - 6, 4, 4); c.set_source_rgba(1, 1, 1, 1); c.fill()
    cel(c, lambda: ell(c, hxc + 72, hyc + 6, 34, 34), '#e8ecff', '#9aa1d0', '#ffffff', sh=(6, 6), li=(-4, -4))
    glow(c, hxc + 74, hyc + 6, 30, '#ff5a4f', 0.6)
    c.new_path(); ell(c, hxc + 74, hyc + 6, 21, 21); c.set_source_rgba(*hx('#ff4d4d')); c.fill()
    c.set_source_rgba(1, 1, 1, 0.9); c.set_line_width(3)
    c.new_path(); c.move_to(hxc + 56, hyc + 6); c.line_to(hxc + 92, hyc + 6); c.move_to(hxc + 74, hyc - 12); c.line_to(hxc + 74, hyc + 24); c.stroke()
    c.new_path(); ell(c, hxc + 66, hyc - 2, 5, 4); c.set_source_rgba(1, 1, 1, 0.9); c.fill()
    # 저격총 (오른쪽으로 길게)
    c.save(); c.translate(184, 290); c.rotate(-0.07)
    cel(c, lambda: blob(c, [(-50, -14), (20, -22), (46, -14), (46, 16), (10, 20), (-44, 26)]), '#8a6040', '#5c3d26', '#b8875e')  # 개머리
    cel(c, lambda: rrect(c, 36, -16, 140, 28, 9), '#5a6aa8', '#353f73', '#9aa6e0', spec=[(70, -9, 30, 3, 0, 0.5)])
    cel(c, lambda: rrect(c, 170, -10, 62, 16, 6), '#5a6aa8', '#353f73', '#9aa6e0', sh=(3, 3), li=(-2, -2))
    cel(c, lambda: rrect(c, 226, -14, 24, 24, 6), '#3a4378', '#252c58', '#7a86c8', sh=(3, 3), li=(-2, -2), lw=5)
    glow(c, 252, -2, 20, '#9dfff0', 0.7)
    cel(c, lambda: rrect(c, 60, -50, 92, 24, 11), M, D, L, sh=(4, 4), li=(-3, -3), spec=[(80, -44, 14, 3, 0, 0.6)])
    c.new_path(); ell(c, 152, -38, 8, 10); c.set_source_rgba(*hx('#c8fff4')); c.fill()
    for xx in (82, 130):
        c.new_path(); rrect(c, xx - 5, -28, 10, 14, 3); c.set_source_rgba(*OUT); c.fill()
    cel(c, lambda: rrect(c, 92, 10, 14, 30, 5, rot=0.2), '#353f73', None, None, lw=5)  # 손잡이
    c.restore()
    # 손
    cel(c, lambda: ell(c, 214, 304, 22, 19), M, D, L, lw=6)
    cel(c, lambda: ell(c, 270, 300, 18, 16), M, D, L, lw=6)
    k = finish(s, path)
    mx = 184 + 252 * math.cos(-0.07) - (-2) * math.sin(-0.07)
    my = 290 + 252 * math.sin(-0.07) + (-2) * math.cos(-0.07)
    return {'foot': [round(160 * k), round((392 + TOP) * k)], 'muzzle': [round(mx * k), round((my + TOP) * k)],
            'head': [round(hxc * k), round((hyc + TOP) * k), round(100 * k)]}


if __name__ == '__main__':
    out = sys.argv[1] if len(sys.argv) > 1 else '.'
    geo = {'magnet': magnet(out + '/magnet.png'), 'bomber': bomber(out + '/bomber.png'), 'ranger': ranger(out + '/ranger.png')}
    print(json.dumps(geo))
