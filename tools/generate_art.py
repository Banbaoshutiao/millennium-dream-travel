"""Generate the small pixel-art pieces used by 梦维行.

Inputs : assets/img/home-bg.jpg, test-character.png, hero-sheet.png
Outputs: assets/img/map.png (1600x900 pixel-art town) and assets/img/npc.png

The NPC sprite is derived directly from the supplied 测试角色1.png portrait:
its silhouette is downsampled, palette-reduced and given a one-pixel warm rim.
Run from the project root:  python tools/generate_art.py
"""

from __future__ import annotations

import math
import random
from pathlib import Path

from PIL import Image, ImageDraw, ImageEnhance, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parents[1]
IMG = ROOT / "assets" / "img"
W, H = 1600, 900

random.seed(20000101)


def mix(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))


def shade(c, f):
    return tuple(max(0, min(255, int(v * f))) for v in c)


FONT_CANDIDATES = [
    ROOT / "assets" / "fonts" / "fusion-pixel-12px-proportional-zh_hans.woff2",
    ROOT / "assets" / "fonts" / "fusion-pixel-12px-proportional-zh_hans.ttf",
    Path(r"C:\Windows\Fonts\simhei.ttf"),
    Path(r"C:\Windows\Fonts\simsun.ttc"),
]
FONT_PATH = next((p for p in FONT_CANDIDATES if p.exists()), None)
_font_cache: dict[int, ImageFont.FreeTypeFont] = {}


def font(size):
    if size not in _font_cache:
        if FONT_PATH:
            _font_cache[size] = ImageFont.truetype(str(FONT_PATH), size)
        else:
            _font_cache[size] = ImageFont.load_default()
    return _font_cache[size]


def fit_text(d, text, max_width, start=36, min_size=12):
    size = start
    while size > min_size:
        bb = d.textbbox((0, 0), text, font=font(size))
        if bb[2] - bb[0] <= max_width:
            return size
        size -= 2
    return min_size


img = Image.new("RGB", (W, H), (12, 20, 46))
d = ImageDraw.Draw(img)


def rect(x, y, w, h, fill, outline=None):
    d.rectangle((x, y, x + w - 1, y + h - 1), fill=fill, outline=outline)


def line(points, fill, width=1):
    d.line(points, fill=fill, width=width)


def text(center, s, size, fill, shadow=None, shadow_off=(2, 2)):
    f = font(size)
    bb = d.textbbox((0, 0), s, font=f)
    x = int(center[0] - (bb[2] - bb[0]) / 2 - bb[0])
    y = int(center[1] - (bb[3] - bb[1]) / 2 - bb[1])
    if shadow:
        d.text((x + shadow_off[0], y + shadow_off[1]), s, font=f, fill=shadow)
    d.text((x, y), s, font=f, fill=fill)


def brick_wall(x, y, w, h, base, mortar, step=14, col_step=26):
    rect(x, y, w, h, base)
    for row, yy in enumerate(range(y + step, y + h, step)):
        line([(x, yy), (x + w - 1, yy)], mortar)
        offset = (row % 2) * (col_step // 2)
        for xx in range(x + offset, x + w - 1, col_step):
            line([(xx, yy - step + 1), (xx, yy)], mortar)
    # quiet lighting on the wall
    rect(x, y, 4, h, shade(base, 1.16))
    rect(x + w - 5, y, 5, h, shade(base, 0.72))
    rect(x, y, w, 3, shade(base, 1.28))
    rect(x, y + h - 3, w, 3, shade(base, 0.66))


def lit_window(x, y, w, h, curtain=(166, 84, 105), lit=True, flowerbox=False, sill=True):
    frame = (35, 29, 54)
    rect(x - 4, y - 4, w + 8, h + 8, frame)
    rect(x - 2, y - 2, w + 4, h + 4, (92, 76, 114))
    if lit:
        rect(x, y, w, h, (236, 166, 95))
        rect(x + 3, y + 3, w - 6, h - 6, (255, 223, 144))
        rect(x + 3, y + 3, w - 6, max(6, h // 5), (255, 242, 189))
        rect(x + 3, y + h - 12, w - 6, 9, (235, 148, 93))
        cw = max(7, w // 5)
        rect(x + 3, y + 3, cw, max(12, h // 3), curtain)
        rect(x + w - cw - 3, y + 3, cw, max(12, h // 3), shade(curtain, 0.84))
        rect(x + 3 + cw, y + 3, 3, max(10, h // 4), shade(curtain, 1.25))
        rect(x + w - cw - 7, y + 3, 3, max(10, h // 4), shade(curtain, 1.15))
        # silhouette of a quiet lamp or a plant in some windows
        if (x // 7 + y // 5) % 3 == 0:
            rect(x + w - 18, y + h - 25, 3, 16, (111, 67, 71))
            rect(x + w - 24, y + h - 29, 15, 9, (249, 205, 122))
    else:
        rect(x, y, w, h, (22, 39, 73))
        rect(x + 3, y + 3, w - 6, h - 6, (28, 50, 90))
        # reflection streaks
        line([(x + 8, y + h - 5), (x + w // 2, y + 5)], (51, 76, 118), 3)
        line([(x + w // 2 + 10, y + h - 5), (x + w - 10, y + 9)], (45, 65, 102), 2)
        rect(x + 4, y + h - 15, w - 8, 7, (21, 34, 65))
    # mullions
    rect(x + w // 2 - 2, y, 4, h, frame)
    rect(x, y + h // 3 - 1, w, 3, frame)
    if sill:
        rect(x - 6, y + h + 4, w + 12, 5, (102, 88, 122))
        rect(x - 4, y + h + 9, w + 8, 4, (29, 28, 49))
    if flowerbox:
        rect(x - 4, y + h + 8, w + 8, 9, (86, 56, 58))
        rect(x - 2, y + h + 10, w + 4, 3, (127, 77, 64))
        for fx in range(x, x + w - 4, 8):
            rect(fx, y + h + 4, 7, 7, (50, 99, 76))
            rect(fx + 2, y + h + 2, 4, 5, (77, 137, 91))
            if (fx // 8) % 3 == 0:
                rect(fx + 3, y + h + 1, 4, 4, (247, 160, 173))


def aircon(x, y):
    rect(x, y, 30, 21, (172, 174, 189))
    rect(x + 2, y + 2, 26, 14, (202, 203, 211))
    rect(x + 4, y + 5, 22, 2, (114, 120, 146))
    rect(x + 4, y + 9, 22, 2, (114, 120, 146))
    rect(x, y + 21, 30, 3, (58, 55, 82))
    rect(x + 24, y + 17, 6, 6, (50, 48, 66))


# ---------------------------------------------------------------------------
# Sky, moon, far skyline
# ---------------------------------------------------------------------------
sky_stops = [(0, (12, 23, 62)), (110, (28, 58, 116)), (190, (78, 99, 157)), (250, (228, 142, 125))]
for yy in range(0, 270):
    col = sky_stops[-1][1]
    for (y0, c0), (y1, c1) in zip(sky_stops, sky_stops[1:]):
        if y0 <= yy <= y1:
            col = mix(c0, c1, (yy - y0) / max(1, y1 - y0))
            break
    rect(0, yy, W, 1, col)

for _ in range(85):
    sx, sy = random.randrange(0, W, 4), random.randrange(18, 175, 4)
    rect(sx, sy, 2 if random.random() < 0.8 else 4, 2, random.choice([(173, 204, 238), (229, 224, 206), (120, 164, 222)]))

# moon
for rr, col in [(54, (226, 204, 173)), (48, (255, 235, 200)), (36, (248, 221, 182))]:
    d.ellipse((1490 - rr, 88 - rr, 1490 + rr, 88 + rr), fill=col)
d.ellipse((1505 - 32, 80 - 32, 1505 + 32, 80 + 32), fill=mix((48, 82, 140), (99, 112, 164), 0.5))
for cx, cy, rw, rh in [(1440, 70, 22, 7), (1413, 106, 15, 5), (1532, 130, 19, 6), (120, 84, 28, 7), (170, 112, 20, 5)]:
    d.rounded_rectangle((cx - rw, cy - rh, cx + rw, cy + rh), radius=rh, fill=(109, 132, 181))
    d.rounded_rectangle((cx - rw + 7, cy - rh - 3, cx + rw - 8, cy + rh - 3), radius=rh, fill=(128, 149, 194))

# radio tower silhouette
tower = (610, 244)
for i in range(0, 86, 8):
    tw = max(2, 24 - i // 3)
    rect(tower[0] - tw // 2, tower[1] - i, tw, 4, (28, 39, 76))
    line([(tower[0] - 12 + i // 8, tower[1] - i), (tower[0] + 13 - i // 8, tower[1] - i - 8)], (35, 48, 91), 2)
rect(tower[0] - 2, 145, 4, 35, (47, 60, 102))
rect(tower[0] - 4, 142, 8, 6, (239, 92, 110))

# ferris wheel, faded into the skyline
fx, fy, fr = 1516, 172, 82
d.ellipse((fx - fr, fy - fr, fx + fr, fy + fr), outline=(94, 99, 157), width=3)
d.ellipse((fx - fr + 14, fy - fr + 14, fx + fr - 14, fy + fr - 14), outline=(74, 84, 141), width=2)
for k in range(12):
    ang = k * math.tau / 12
    ex, ey = fx + int(math.cos(ang) * fr), fy + int(math.sin(ang) * fr)
    line([(fx, fy), (ex, ey)], (78, 88, 146), 2)
    rect(ex - 4, ey - 4, 8, 8, (231, 176, 131) if k % 3 == 0 else (125, 121, 165))
d.ellipse((fx - 9, fy - 9, fx + 9, fy + 9), fill=(151, 132, 173))
line([(fx - 50, 274), (fx, fy)], (35, 44, 86), 4)
line([(fx + 48, 274), (fx, fy)], (35, 44, 86), 4)

# distant block silhouettes
far = [
    (0, 214, 70, 80), (75, 228, 62, 70), (140, 186, 58, 110), (202, 217, 48, 80),
    (444, 195, 56, 110), (512, 224, 38, 70), (550, 205, 54, 100), (660, 188, 42, 130),
    (1028, 210, 46, 100), (1350, 220, 56, 70), (1410, 198, 42, 100), (1460, 212, 44, 90),
]
for bx, by, bw, bh in far:
    rect(bx, by, bw, bh, (26, 38, 77))
    for wy in range(by + 12, by + bh - 8, 16):
        for wx in range(bx + 8, bx + bw - 7, 13):
            if random.random() < 0.48:
                rect(wx, wy, 5, 7, random.choice([(255, 207, 122), (133, 199, 219), (250, 173, 142)]))
rect(0, 256, W, 14, (20, 29, 60))

# ---------------------------------------------------------------------------
# Sidewalk, road, lower promenade
# ---------------------------------------------------------------------------
SIDEWALK = (104, 110, 136)
SIDEWALK_HI = (132, 134, 156)
SIDEWALK_LO = (81, 89, 120)
rect(0, 464, W, 96, SIDEWALK)
for row, yy in enumerate(range(464, 560, 24)):
    for xx in range(-24 + (row % 2) * 28, W, 56):
        tile_col = random.choice([(101, 107, 133), (108, 113, 139), (100, 105, 133), (111, 116, 140)])
        tile_col = mix(tile_col, (124, 120, 140), 0.12 if xx < 1000 else 0.04)
        rect(xx + 1, yy + 1, 54, 22, tile_col)
    line([(0, yy), (W, yy)], SIDEWALK_LO)
for xx in range(0, W, 56):
    line([(xx, 464), (xx + 24, 558)], mix(SIDEWALK_LO, SIDEWALK, 0.5))
# building lower shadow
for i in range(18):
    rect(0, 464 + i, W, 1, mix((39, 38, 67), (104, 110, 136), i / 18))
# small fallen leaves, cracks, paper scraps
for _ in range(70):
    x, y = random.randrange(8, W - 8, 4), random.randrange(488, 552, 4)
    c = random.choice([(86, 94, 121), (122, 117, 136), (74, 87, 113), (160, 138, 112)])
    rect(x, y, random.choice([4, 6, 8]), 2, c)
rect(0, 552, W, 6, (178, 177, 192))
rect(0, 558, W, 4, (32, 39, 66))
rect(0, 562, W, 2, (25, 31, 56))

ROAD = (43, 53, 82)
rect(0, 564, W, 230, ROAD)
# asphalt grain
for _ in range(620):
    x, y = random.randrange(0, W, 4), random.randrange(570, 790, 4)
    if random.random() < 0.8:
        rect(x, y, 4, 2, random.choice([(46, 56, 87), (39, 49, 77), (48, 58, 88), (40, 50, 78)]))
    else:
        rect(x, y, 8, 2, (36, 46, 73))
# subtle road highlight where lamps hit
for i in range(5):
    rect(0, 572 + i, W, 1, mix((32, 42, 68), ROAD, i / 6))
for i in range(7):
    rect(0, 787 - i, W, 1, mix((31, 39, 64), ROAD, i / 8))

# center dashed line
for x in range(20, W, 132):
    if not (488 < x + 40 < 660 or 1180 < x + 40 < 1350):
        rect(x, 674, 80, 8, (216, 194, 143))
        rect(x, 680, 80, 3, (150, 135, 104))


def crosswalk(x0):
    for i in range(7):
        xx = x0 + i * 22
        rect(xx, 576, 13, 202, (191, 188, 192))
        rect(xx, 576, 13, 6, (211, 204, 197))
        rect(xx + 10, 580, 3, 196, (142, 143, 160))
        # worn gaps
        for _ in range(11):
            yy = random.randrange(590, 768, 4)
            rect(xx + random.randrange(0, 10), yy, random.choice([2, 4]), 2, ROAD)


crosswalk(506)
crosswalk(1196)


def puddle(cx, cy, rx, ry, tint=(44, 86, 134)):
    d.ellipse((cx - rx, cy - ry, cx + rx, cy + ry), fill=tint)
    d.ellipse((cx - rx + 8, cy - ry + 3, cx + rx - 6, cy + ry - 5), fill=mix(tint, (91, 153, 188), 0.42))
    d.ellipse((cx - rx // 2, cy - ry // 2, cx + rx // 3, cy + ry // 3), fill=mix(tint, (165, 203, 213), 0.38))
    # reflected strips of shop light
    for i in range(4):
        ww = max(8, int(rx * (0.84 - i * 0.17)))
        rect(cx - ww // 2 + (i % 2) * 8, cy - 8 + i * 5, ww, 2, (255, 188, 153) if i % 2 else (108, 208, 215))


puddle(235, 718, 62, 23)
puddle(760, 646, 45, 18, (37, 75, 122))
puddle(1130, 738, 57, 21)
puddle(424, 621, 28, 11, (41, 73, 121))

# manhole cover
for i, c in enumerate([(26, 34, 58), (65, 72, 94), (49, 57, 81), (32, 40, 64)]):
    d.ellipse((895 - 19 + i * 2, 722 - 12 + i * 2, 895 + 19 - i * 2, 722 + 12 - i * 2), fill=c)
for dx in range(-12, 13, 6):
    rect(895 + dx, 716, 3, 12, (23, 31, 55))

# lower curb / promenade / railing
rect(0, 792, W, 48, (91, 100, 128))
rect(0, 792, W, 5, (156, 157, 177))
rect(0, 797, W, 4, (33, 42, 67))
for row, yy in enumerate(range(802, 842, 20)):
    for xx in range(-10 + row * 21, W, 44):
        rect(xx + 1, yy + 1, 42, 18, random.choice([(88, 97, 126), (94, 102, 131), (85, 94, 122)]))
    line([(0, yy), (W, yy)], (65, 77, 105))
rect(0, 842, W, 5, (164, 164, 185))
rect(0, 847, W, 10, (20, 29, 53))
rect(0, 856, W, 44, (15, 33, 65))
for _ in range(40):
    xx = random.randrange(0, W, 12)
    yy = random.randrange(864, 896, 4)
    rect(xx, yy, random.randint(2, 6) * 12, 2, random.choice([(19, 49, 85), (29, 70, 109), (45, 86, 127)]))
for xx in range(20, W, 110):
    rect(xx, 860, 4, 36, random.choice([(55, 103, 145), (110, 89, 140), (231, 166, 116)]))
    rect(xx + 12, 876, 44, 2, (52, 101, 139))

# railing posts
for xx in range(14, W, 74):
    rect(xx, 823, 4, 34, (30, 36, 65))
    rect(xx, 823, 4, 4, (132, 131, 160))
rect(0, 830, W, 4, (35, 42, 73))
rect(0, 841, W, 3, (29, 36, 65))

# ---------------------------------------------------------------------------
# Buildings
# ---------------------------------------------------------------------------

# ---------- 1. 千禧音像 (rose brick, left) ----------
L = (34, 208, 322, 256)
brick_wall(*L, (128, 86, 101), (108, 69, 86), step=16, col_step=30)
rect(26, 198, 338, 18, (50, 43, 78))
rect(30, 195, 330, 6, (85, 68, 108))
rect(34, 214, 322, 4, (167, 111, 119))
# roof tank and antenna
rect(274, 170, 46, 30, (44, 45, 79))
rect(270, 165, 54, 8, (76, 67, 104))
rect(283, 182, 28, 3, (85, 78, 113))
rect(276, 200, 5, 9, (43, 42, 70))
rect(312, 200, 5, 9, (43, 42, 70))
line([(86, 197), (86, 153)], (83, 80, 122), 3)
line([(70, 164), (104, 164)], (83, 80, 122), 3)
line([(75, 177), (97, 177)], (83, 80, 122), 2)
# upper windows
lit_window(64, 236, 54, 48, (166, 84, 105), lit=True, flowerbox=True)
lit_window(142, 236, 54, 48, (153, 100, 128), lit=False)
lit_window(220, 236, 54, 48, (175, 106, 113), lit=True)
lit_window(286, 250, 38, 35, (148, 92, 124), lit=False)
aircon(183, 297)
lit_window(64, 302, 54, 24, (155, 88, 112), lit=False, sill=False)
lit_window(142, 302, 54, 24, (178, 94, 112), lit=True, sill=False)
lit_window(220, 302, 54, 24, (143, 104, 135), lit=False, sill=False)
lit_window(286, 302, 38, 24, (160, 92, 112), lit=True, sill=False)
rect(50, 295, 282, 3, (82, 62, 93))
# sign
rect(54, 334, 282, 62, (73, 24, 52))
rect(57, 337, 276, 56, (128, 33, 75))
rect(62, 342, 266, 46, (74, 25, 51), outline=(249, 221, 166))
rect(66, 346, 258, 38, None, outline=(175, 99, 75))
text((195, 361), "千禧音像", 36, (255, 235, 168), (64, 17, 47), (3, 3))
text((195, 383), "TAPES  ·  CD  ·  VCD", 12, (255, 206, 153))
# tiny pixel music notes
rect(74, 359, 4, 13, (255, 206, 113))
rect(78, 359, 9, 4, (255, 206, 113))
rect(74, 369, 9, 4, (255, 206, 113))
rect(307, 355, 4, 13, (255, 206, 113))
rect(311, 355, 9, 4, (255, 206, 113))
rect(307, 365, 9, 4, (255, 206, 113))
# doorway frame
rect(54, 400, 282, 64, (59, 43, 71))
rect(62, 406, 154, 58, (33, 27, 49))
# display window: shelves and tapes
rect(67, 411, 144, 48, (205, 139, 89))
for iy in range(6):
    rect(67, 411 + iy * 4, 144, 4, mix((255, 224, 148), (205, 139, 89), iy / 6))
for shelf_y in (422, 436, 450):
    rect(69, shelf_y, 140, 3, (86, 52, 66))
for shelf_y in (412, 426, 440):
    xx = 73
    while xx < 202:
        bw = random.choice([5, 6, 7])
        bh = random.randrange(9, 14)
        col = random.choice([(68, 57, 112), (185, 71, 95), (47, 122, 132), (236, 190, 87), (224, 221, 205), (164, 88, 145)])
        rect(xx, shelf_y, bw, bh, col)
        rect(xx + 1, shelf_y + 2, max(2, bw - 2), 2, shade(col, 1.36))
        xx += bw + 2
# glass shine
line([(172, 414), (195, 454)], (255, 240, 192), 2)
line([(178, 414), (201, 454)], (255, 240, 192), 2)
rect(213, 414, 32, 44, (55, 45, 73))
rect(216, 417, 26, 29, (212, 182, 122))
text((229, 427), "新", 24, (143, 42, 61))
text((229, 445), "片", 24, (143, 42, 61))
# door
rect(252, 404, 58, 60, (69, 47, 65))
rect(257, 409, 48, 55, (239, 183, 107))
rect(261, 414, 18, 45, (245, 214, 145))
rect(283, 414, 17, 45, (229, 160, 99))
line([(273, 411), (273, 461)], (67, 44, 61), 3)
rect(295, 435, 4, 12, (250, 224, 153))
rect(261, 450, 40, 3, (99, 61, 65))
rect(317, 410, 15, 47, (52, 45, 73))
for i in range(5):
    rect(319, 414 + i * 8, 11, 4, i % 2 and (240, 168, 111) or (118, 77, 108))

# ---------- 2. 阿婆杂货 (slate-blue low block) ----------
C = (374, 224, 282, 240)
brick_wall(*C, (86, 94, 133), (68, 76, 113), step=15, col_step=28)
rect(368, 217, 294, 15, (37, 41, 77))
rect(372, 214, 286, 6, (72, 76, 116))
rect(374, 229, 282, 4, (119, 125, 158))
# small roof plants / clothesline
line([(382, 208), (382, 186)], (55, 57, 91), 3)
line([(638, 208), (638, 190)], (55, 57, 91), 3)
line([(382, 190), (638, 193)], (64, 68, 102), 2)
for xx, col in [(414, (225, 116, 130)), (455, (239, 199, 133)), (515, (132, 183, 186)), (566, (222, 209, 192)), (604, (131, 129, 183))]:
    rect(xx, 191, 22, 26, col)
    rect(xx + 2, 194, 18, 3, shade(col, 1.2))
    rect(xx + 8, 216, 6, 5, shade(col, 0.82))
lit_window(400, 247, 60, 48, (130, 141, 172), lit=True, flowerbox=True)
lit_window(492, 247, 60, 48, (172, 100, 120), lit=False)
lit_window(576, 247, 46, 48, (133, 111, 157), lit=True)
aircon(461, 300)
aircon(550, 296)
lit_window(400, 301, 60, 22, (150, 105, 135), lit=False, sill=False)
lit_window(492, 301, 60, 22, (190, 105, 123), lit=True, sill=False)
lit_window(576, 301, 46, 22, (129, 149, 183), lit=False, sill=False)
# sign
rect(390, 337, 250, 47, (18, 58, 67))
rect(393, 340, 244, 41, (27, 100, 108), outline=(236, 219, 173))
rect(397, 344, 236, 33, None, outline=(101, 165, 153))
text((515, 360), "阿婆杂货", 36, (255, 234, 184), (13, 52, 61), (3, 3))
# striped awning
for i, xx in enumerate(range(388, 646, 16)):
    rect(xx, 389, 16, 16, (236, 208, 167) if i % 2 == 0 else (157, 64, 81))
    rect(xx, 403, 16, 5, shade((236, 208, 167) if i % 2 == 0 else (157, 64, 81), 0.7))
rect(388, 389, 258, 3, (248, 229, 188))
rect(388, 408, 258, 5, (44, 39, 67))
# shop front window
rect(394, 411, 122, 50, (60, 48, 68))
rect(399, 415, 112, 43, (252, 209, 137))
for i in range(5):
    rect(399, 415 + i * 9, 112, 2, (237, 173, 107))
for yy in (428, 444):
    rect(400, yy, 111, 3, (117, 72, 68))
# jars
for jx in range(405, 505, 15):
    jh = 9 + (jx // 5) % 4
    rect(jx, 444 - jh, 10, jh, random.choice([(193, 84, 72), (110, 158, 118), (229, 169, 79), (182, 114, 151)]))
    rect(jx + 2, 444 - jh - 3, 6, 3, (74, 54, 68))
    rect(jx + 2, 445 - jh, 3, jh - 3, (252, 224, 169))
# shopkeeper silhouette
d.ellipse((469, 420, 483, 433), fill=(74, 55, 69))
rect(462, 433, 28, 24, (103, 67, 82))
rect(465, 444, 22, 12, (221, 184, 153))
# door
rect(526, 405, 68, 59, (63, 48, 68))
rect(531, 410, 58, 54, (223, 162, 105))
rect(535, 414, 22, 50, (245, 210, 147))
rect(561, 414, 24, 50, (189, 123, 88))
rect(556, 410, 4, 54, (70, 48, 63))
rect(567, 437, 3, 11, (251, 228, 163))
rect(533, 452, 54, 3, (116, 73, 72))
# right wall window / noticeboard
rect(602, 416, 42, 40, (64, 48, 65))
rect(606, 420, 34, 32, (203, 175, 123))
rect(610, 424, 26, 3, (124, 79, 78))
rect(610, 431, 18, 2, (124, 79, 78))
rect(610, 436, 24, 2, (124, 79, 78))
rect(610, 442, 14, 2, (124, 79, 78))

# ---------- 3. 新世纪网吧 (plum / neon) ----------
N = (680, 196, 348, 268)
brick_wall(*N, (65, 59, 108), (51, 46, 91), step=16, col_step=30)
rect(674, 187, 360, 19, (28, 26, 64))
rect(678, 184, 352, 7, (73, 62, 113))
rect(680, 206, 348, 4, (96, 84, 142))
# antenna
line([(981, 187), (981, 143)], (96, 103, 154), 3)
line([(970, 153), (992, 153)], (96, 103, 154), 3)
rect(978, 140, 6, 6, (242, 91, 120))
line([(716, 194), (716, 161)], (80, 78, 126), 2)
line([(716, 168), (735, 168)], (80, 78, 126), 2)
# windows
lit_window(706, 222, 58, 52, (140, 99, 148), lit=False)
lit_window(814, 222, 58, 52, (150, 98, 141), lit=True)
lit_window(922, 222, 58, 52, (135, 98, 151), lit=False)
aircon(776, 277)
aircon(884, 277)
lit_window(706, 291, 58, 21, (156, 104, 151), lit=True, sill=False)
lit_window(814, 291, 58, 21, (128, 110, 161), lit=False, sill=False)
lit_window(922, 291, 58, 21, (142, 100, 157), lit=False, sill=False)
# sign
rect(690, 322, 328, 70, (25, 17, 53))
rect(694, 326, 320, 60, (35, 24, 70), outline=(218, 86, 144))
rect(698, 330, 312, 52, None, outline=(77, 66, 125))
text((854, 348), "新世纪网吧", 36, (255, 138, 187), (51, 211, 220), (3, 3))
text((854, 373), "INTERNET CAFE  ·  2元/小时", 12, (139, 230, 228))
# neon dots along sign
for nx in range(706, 1004, 22):
    rect(nx, 331, 5, 3, (89, 227, 227) if (nx // 22) % 2 == 0 else (247, 119, 173))
rect(690, 392, 328, 72, (28, 24, 59))
rect(696, 398, 316, 64, (45, 35, 76))


def crt_window(x, y, w, h):
    rect(x - 3, y - 3, w + 6, h + 6, (83, 55, 105))
    rect(x, y, w, h, (18, 29, 69))
    rect(x + 3, y + 3, w - 6, h - 6, (21, 36, 82))
    # blue light wash
    for i in range(6):
        rect(x + 4, y + 4 + i * 7, w - 8, 5, mix((31, 59, 104), (17, 29, 68), i / 6))
    # desk light
    rect(x + 4, y + h - 19, w - 8, 4, (49, 63, 105))
    # monitors and tiny dreamers
    cols = 4
    for r in range(2):
        for c in range(cols):
            mx = x + 8 + c * ((w - 14) // cols)
            my = y + 9 + r * 18
            lit_col = (90, 222, 224) if (c + r) % 3 else (249, 127, 176)
            rect(mx, my, 12, 9, (67, 66, 109))
            rect(mx + 2, my + 2, 8, 5, lit_col)
            rect(mx + 5, my + 9, 2, 3, (45, 48, 88))
        if (r + x) % 2 == 0:
            d.ellipse((x + w - 35, y + 22 + r * 18, x + w - 21, y + 36 + r * 18), fill=(9, 17, 43))
            rect(x + w - 40, y + 35 + r * 18, 24, 13, (9, 17, 43))
    # screenshot scan lines
    for yy in range(y + 5, y + h - 4, 4):
        rect(x + 4, yy, w - 8, 1, (34, 66, 112))
    line([(x + 10, y + h - 8), (x + 26, y + 8)], (61, 91, 139), 2)


crt_window(704, 407, 96, 46)
crt_window(811, 407, 96, 46)
# door
rect(920, 399, 67, 64, (42, 37, 78))
rect(925, 404, 57, 58, (25, 71, 94))
for i in range(9):
    rect(928, 408 + i * 6, 51, 4, mix((72, 208, 211), (27, 92, 120), i / 9))
rect(943, 406, 3, 55, (29, 34, 71))
rect(968, 432, 4, 13, (253, 225, 158))
rect(920, 405, 4, 56, (90, 228, 226))
rect(987, 405, 4, 56, (241, 117, 176))
text((955, 430), "OPEN", 12, (232, 240, 219), (20, 65, 85))
# small CRT sticker on right
rect(998, 406, 13, 48, (35, 28, 67))
text((1004, 421), "24", 12, (251, 181, 115))
text((1004, 438), "H", 12, (251, 181, 115))

# ---------- 4. 梦溪邮电 (cool grey / lavender) ----------
P = (1048, 210, 412, 254)
brick_wall(*P, (105, 109, 143), (86, 92, 127), step=15, col_step=28)
rect(1043, 201, 422, 17, (38, 41, 78))
rect(1047, 198, 414, 6, (86, 86, 123))
rect(1048, 216, 412, 4, (139, 141, 167))
# rooftop billboard
rect(1141, 199, 6, 24, (47, 49, 84))
rect(1354, 199, 6, 24, (47, 49, 84))
rect(1108, 143, 286, 61, (32, 30, 68))
rect(1113, 148, 276, 51, (42, 35, 78), outline=(243, 197, 117))
rect(1117, 152, 268, 43, None, outline=(99, 75, 113))
text((1251, 166), "千禧年 · 新开始", 24, (255, 234, 174), (27, 23, 59), (2, 2))
text((1251, 188), "2000.01.01  —  00:00", 12, (125, 219, 223))
# upper windows
lit_window(1082, 242, 62, 50, (147, 119, 145), lit=True, flowerbox=True)
lit_window(1170, 242, 62, 50, (165, 99, 122), lit=False)
lit_window(1260, 242, 62, 50, (140, 113, 158), lit=True)
lit_window(1340, 242, 58, 50, (151, 108, 141), lit=False)
aircon(1231, 298)
aircon(1403, 291)
lit_window(1082, 303, 62, 20, (151, 111, 140), lit=False, sill=False)
lit_window(1170, 303, 62, 20, (167, 100, 120), lit=True, sill=False)
lit_window(1260, 303, 62, 20, (143, 116, 159), lit=False, sill=False)
lit_window(1340, 303, 58, 20, (157, 109, 138), lit=True, sill=False)
# sign
rect(1072, 334, 280, 60, (19, 59, 60))
rect(1076, 338, 272, 52, (27, 99, 92), outline=(243, 222, 170))
rect(1080, 342, 264, 44, None, outline=(102, 158, 128))
# envelope emblem
rect(1091, 352, 24, 17, (248, 227, 172))
line([(1092, 353), (1103, 363), (1114, 353)], (74, 117, 111), 2)
text((1231, 358), "梦溪邮电", 36, (255, 235, 183), (16, 54, 57), (3, 3))
text((1260, 382), "DREAM RIVER POST", 12, (186, 214, 181))
# post office front
rect(1064, 400, 380, 64, (47, 50, 87))
rect(1076, 407, 134, 50, (36, 58, 94))
rect(1081, 412, 124, 40, (89, 170, 186))
for i in range(5):
    rect(1081, 412 + i * 8, 124, 3, mix((174, 230, 224), (85, 161, 179), i / 5))
rect(1081, 440, 124, 12, (62, 105, 143))
for i in range(3):
    rect(1091 + i * 34, 419, 24, 16, (236, 228, 194))
    line([(1092 + i * 34, 420), (1103 + i * 34, 428), (1114 + i * 34, 420)], (123, 135, 150), 2)
line([(1195, 414), (1181, 452)], (195, 236, 232), 2)
rect(1160, 411, 4, 42, (35, 57, 91))
rect(1064, 400, 380, 5, (124, 122, 152))
rect(1216, 405, 3, 59, (18, 33, 61))
# door
rect(1228, 403, 62, 61, (39, 50, 86))
rect(1233, 408, 52, 56, (48, 96, 126))
rect(1238, 413, 42, 30, (110, 191, 198))
rect(1238, 446, 42, 14, (38, 73, 108))
rect(1255, 410, 3, 53, (27, 42, 79))
rect(1276, 434, 4, 11, (234, 214, 159))
rect(1293, 405, 3, 59, (18, 33, 61))
# right window
rect(1302, 407, 134, 50, (36, 58, 94))
rect(1307, 412, 124, 40, (95, 173, 185))
for i in range(5):
    rect(1307, 412 + i * 8, 124, 3, mix((165, 224, 219), (83, 156, 173), i / 5))
rect(1307, 440, 124, 12, (59, 102, 139))
for i in range(4):
    rect(1318 + i * 27, 423, 16, 15, random.choice([(230, 212, 172), (208, 147, 141), (238, 227, 201)]))
    rect(1321 + i * 27, 426, 10, 3, (130, 108, 116))
line([(1327, 414), (1315, 451)], (193, 233, 228), 2)
rect(1370, 412, 4, 41, (35, 57, 91))

# ---------- 5. 梦乡旅馆 (partly shown at the far right) ----------
F = (1480, 232, 120, 232)
brick_wall(*F, (103, 77, 107), (82, 60, 90), step=16, col_step=28)
rect(1475, 223, 125, 16, (35, 31, 66))
rect(1479, 220, 121, 6, (81, 63, 103))
lit_window(1496, 250, 40, 44, (158, 96, 141), lit=True)
lit_window(1542, 290, 40, 38, (122, 103, 151), lit=False)
rect(1488, 329, 104, 15, (38, 30, 68))
rect(1494, 339, 102, 49, (71, 31, 72), outline=(241, 169, 172))
text((1540, 362), "梦乡旅馆", 24, (255, 201, 186), (61, 23, 60), (2, 2))
rect(1488, 396, 112, 68, (46, 37, 70))
rect(1500, 406, 56, 57, (236, 173, 155))
rect(1506, 412, 44, 46, (173, 102, 137))
rect(1507, 435, 42, 5, (88, 52, 87))
rect(1520, 449, 16, 14, (236, 173, 155))
rect(1568, 408, 22, 56, (32, 27, 56))
rect(1572, 413, 14, 46, (92, 93, 137))
for i in range(4):
    rect(1573, 419 + i * 9, 12, 4, (227, 157, 142))

# ---------------------------------------------------------------------------
# Street furniture
# ---------------------------------------------------------------------------


def lamp_post(x, base_y=468, top_y=272):
    rect(x, top_y, 7, base_y - top_y + 8, (31, 34, 66))
    rect(x + 1, top_y, 3, base_y - top_y + 8, (76, 84, 124))
    rect(x - 5, base_y, 17, 10, (42, 44, 76))
    rect(x - 2, base_y + 10, 11, 4, (25, 29, 55))
    line([(x + 3, top_y + 2), (x + 18, top_y - 12)], (45, 50, 88), 5)
    rect(x + 16, top_y - 16, 36, 8, (41, 45, 82))
    rect(x + 22, top_y - 11, 26, 6, (255, 226, 156))
    rect(x + 27, top_y - 12, 16, 3, (255, 247, 206))


lamp_post(364, 468, 284)
lamp_post(1038, 468, 284)
lamp_post(1468, 468, 284)

# utility pole in the gap between the low block and the cafe
rect(663, 230, 8, 244, (26, 29, 58))
rect(665, 230, 3, 244, (65, 71, 105))
rect(647, 261, 40, 7, (37, 40, 72))
rect(650, 252, 5, 9, (111, 115, 150))
rect(678, 252, 5, 9, (111, 115, 150))
rect(648, 290, 38, 6, (37, 40, 72))
for xx in (652, 669, 683):
    rect(xx, 285, 4, 6, (110, 114, 148))


def wire(x0, y0, x1, y1, sag, col=(19, 25, 52), width=2):
    pts = []
    for i in range(0, 49):
        t = i / 48
        pts.append((int(x0 + (x1 - x0) * t), int(y0 + (y1 - y0) * t + math.sin(math.pi * t) * sag)))
    line(pts, col, width)


wire(667, 266, 1038, 285, 20)
wire(683, 266, 1038, 272, 26)
wire(664, 291, 1038, 300, 16)
wire(0, 310, 662, 265, 25, (22, 29, 58), 2)
wire(1042, 295, 1600, 270, 24, (22, 29, 58), 2)

# hanging string lights across the cafe corner
wire(690, 304, 1022, 304, 34, (35, 30, 64), 2)
for tt, col in [(0.14, (251, 179, 131)), (0.3, (126, 220, 219)), (0.46, (249, 142, 181)), (0.62, (245, 211, 139)), (0.78, (126, 220, 219)), (0.9, (249, 142, 181))]:
    lx = int(690 + (1022 - 690) * tt)
    ly = 304 + int(math.sin(math.pi * tt) * 34)
    rect(lx, ly, 6, 7, col)
    rect(lx + 2, ly - 4, 2, 6, (39, 34, 69))


def planter(x, y, w=66):
    rect(x, y, w, 17, (78, 50, 59))
    rect(x + 3, y + 3, w - 6, 5, (127, 77, 65))
    rect(x + 3, y + 13, w - 6, 8, (53, 38, 53))
    for ix in range(x + 5, x + w - 7, 11):
        hh = random.randrange(10, 24)
        rect(ix, y - hh, 8, hh, random.choice([(45, 93, 71), (59, 113, 82), (83, 127, 85)]))
        rect(ix + 2, y - hh - 4, 4, 6, (113, 155, 97))
        if (ix // 11) % 2 == 0:
            rect(ix + 2, y - hh - 7, 5, 5, random.choice([(247, 163, 163), (250, 214, 132), (215, 169, 226)]))


planter(22, 448, 34)
planter(334, 448, 34)
planter(1016, 448, 30)
planter(1600 - 40, 448, 32)

# bus stop marker
bx, by = 604, 512
rect(bx - 3, by - 46, 6, 46, (28, 32, 62))
rect(bx - 20, by - 73, 42, 32, (47, 74, 128))
rect(bx - 17, by - 70, 36, 26, (92, 130, 174), outline=(229, 229, 219))
text((bx + 1, by - 59), "梦溪", 12, (250, 235, 188))
rect(bx - 20, by - 45, 42, 4, (31, 46, 88))
rect(bx - 9, by - 3, 22, 6, (50, 55, 84))

# bicycle
bike_x, bike_y = 478, 521
for wheel_x in (bike_x - 30, bike_x + 32):
    d.ellipse((wheel_x - 16, bike_y - 16, wheel_x + 16, bike_y + 16), outline=(31, 34, 60), width=4)
    d.ellipse((wheel_x - 12, bike_y - 12, wheel_x + 12, bike_y + 12), outline=(109, 116, 150), width=2)
    rect(wheel_x - 2, bike_y - 14, 4, 28, (119, 123, 152))
    rect(wheel_x - 14, bike_y - 2, 28, 4, (119, 123, 152))
    rect(wheel_x - 3, bike_y - 3, 6, 6, (222, 209, 167))
line([(bike_x - 30, bike_y), (bike_x - 9, bike_y - 25), (bike_x + 15, bike_y - 25), (bike_x - 10, bike_y), (bike_x - 25, bike_y - 27), (bike_x - 30, bike_y)], (69, 178, 174), 4)
line([(bike_x + 15, bike_y - 25), (bike_x + 28, bike_y - 45), (bike_x + 43, bike_y - 45)], (77, 190, 182), 4)
line([(bike_x + 32, bike_y), (bike_x + 29, bike_y - 36), (bike_x + 21, bike_y - 43)], (74, 158, 167), 4)
rect(bike_x - 22, bike_y - 34, 21, 6, (79, 50, 66))
rect(bike_x - 14, bike_y - 28, 5, 4, (80, 55, 73))
rect(bike_x + 38, bike_y - 52, 17, 5, (41, 36, 63))
rect(bike_x + 41, bike_y - 56, 12, 5, (108, 79, 85))
# basket
rect(bike_x + 22, bike_y - 53, 21, 16, (152, 107, 78))
rect(bike_x + 25, bike_y - 50, 15, 3, (211, 165, 105))
rect(bike_x + 25, bike_y - 44, 15, 3, (211, 165, 105))

# green post box
mbx, mby = 1344, 509
rect(mbx - 22, mby - 54, 44, 56, (33, 49, 55))
rect(mbx - 19, mby - 51, 38, 48, (29, 104, 91))
rect(mbx - 19, mby - 51, 38, 5, (70, 151, 119))
rect(mbx - 15, mby - 43, 30, 5, (15, 48, 54))
rect(mbx - 12, mby - 32, 24, 25, (38, 124, 102))
text((mbx, mby - 19), "信", 24, (242, 221, 163), (19, 65, 57), (2, 2))
rect(mbx - 24, mby - 2, 48, 6, (31, 37, 59))
rect(mbx - 20, mby + 4, 40, 4, (16, 24, 45))

# little white-orange cat on the sidewalk
cx, cy = 1112, 478
rect(cx - 12, cy - 11, 24, 15, (226, 213, 186))
rect(cx - 10, cy - 14, 20, 5, (239, 228, 202))
rect(cx - 11, cy - 22, 8, 9, (226, 213, 186))
rect(cx + 1, cy - 22, 8, 9, (226, 213, 186))
rect(cx - 10, cy - 24, 4, 4, (214, 149, 112))
rect(cx + 4, cy - 24, 4, 4, (214, 149, 112))
rect(cx - 5, cy - 17, 3, 3, (58, 54, 74))
rect(cx + 4, cy - 17, 3, 3, (58, 54, 74))
rect(cx - 1, cy - 13, 3, 2, (205, 133, 119))
rect(cx + 11, cy - 8, 8, 4, (226, 213, 186))
rect(cx + 17, cy - 12, 4, 8, (226, 213, 186))
rect(cx - 8, cy - 5, 16, 4, (213, 150, 108))
rect(cx - 6, cy + 2, 5, 5, (240, 232, 211))
rect(cx + 2, cy + 2, 5, 5, (240, 232, 211))

# vending machine at the far right
vmx, vmy = 1502, 466
rect(vmx, vmy, 48, 70, (26, 30, 60))
rect(vmx + 3, vmy + 3, 42, 64, (55, 74, 119))
rect(vmx + 6, vmy + 6, 36, 32, (128, 209, 205))
for i in range(4):
    for j in range(2):
        rect(vmx + 10 + j * 15, vmy + 10 + i * 7, 9, 5, random.choice([(243, 174, 126), (250, 225, 157), (230, 127, 161), (191, 231, 223)]))
rect(vmx + 8, vmy + 43, 24, 4, (23, 35, 67))
rect(vmx + 36, vmy + 43, 6, 12, (226, 181, 105))
rect(vmx + 10, vmy + 54, 28, 7, (27, 35, 63))

# a little red fire hydrant
hx, hy = 320, 508
rect(hx - 8, hy - 18, 16, 22, (166, 55, 69))
rect(hx - 10, hy - 22, 20, 6, (216, 85, 93))
rect(hx - 4, hy - 29, 8, 8, (191, 68, 81))
rect(hx - 15, hy - 14, 8, 7, (193, 69, 83))
rect(hx + 8, hy - 14, 8, 7, (193, 69, 83))
rect(hx - 11, hy + 2, 22, 5, (84, 41, 57))

# taxi parked on the right side of the road
car_x, car_y = 1374, 677
d.ellipse((car_x + 10, car_y + 51, car_x + 152, car_y + 67), fill=(23, 31, 54))
rect(car_x + 4, car_y + 30, 138, 24, (23, 29, 54))
rect(car_x + 14, car_y + 14, 108, 42, (224, 178, 72))
rect(car_x + 30, car_y + 2, 74, 24, (236, 192, 91))
rect(car_x + 40, car_y + 6, 23, 15, (42, 67, 105))
rect(car_x + 67, car_y + 6, 25, 15, (51, 83, 122))
rect(car_x + 44, car_y + 8, 15, 10, (74, 112, 150))
rect(car_x + 72, car_y + 8, 15, 10, (82, 119, 155))
rect(car_x + 16, car_y + 26, 104, 4, (250, 220, 140))
rect(car_x + 94, car_y + 26, 26, 4, (31, 33, 58))
rect(car_x + 8, car_y + 40, 9, 13, (255, 233, 167))
rect(car_x + 129, car_y + 40, 9, 13, (229, 109, 111))
rect(car_x + 30, car_y + 49, 19, 9, (28, 30, 52))
rect(car_x + 31, car_y + 50, 17, 7, (92, 92, 118))
rect(car_x + 94, car_y + 49, 19, 9, (28, 30, 52))
rect(car_x + 95, car_y + 50, 17, 7, (92, 92, 118))
rect(car_x + 64, car_y - 4, 17, 7, (246, 226, 158))
text((car_x + 72, car_y + 39), "TAXI", 12, (81, 47, 55))

# foreground greenery and promenade benches
for sx, sy, sw in [(60, 824, 120), (300, 836, 78), (700, 820, 92), (1030, 836, 108), (1320, 824, 54), (1515, 838, 82)]:
    rect(sx, sy - 30, sw, 34, (22, 52, 63))
    for i in range(sx, sx + sw, 14):
        rect(i, sy - 38 - (i // 14) % 3 * 4, 16, 24, random.choice([(27, 66, 73), (35, 81, 78), (42, 91, 83)]))
        rect(i + 3, sy - 43 - (i // 14) % 3 * 4, 9, 9, random.choice([(49, 103, 83), (60, 117, 88)]))
for bx in (390, 1160):
    rect(bx, 806, 64, 7, (106, 70, 67))
    rect(bx, 813, 64, 4, (61, 45, 59))
    for lx in (bx + 5, bx + 55):
        rect(lx, 816, 4, 17, (37, 41, 65))
    rect(bx - 4, 798, 72, 9, (126, 86, 77))
    rect(bx, 798, 64, 3, (182, 130, 96))

# ---------------------------------------------------------------------------
# Light halos (soft dream glow composited over the crisp pixel base)
# ---------------------------------------------------------------------------
glow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
gd = ImageDraw.Draw(glow)


def halo(cx, cy, rx, ry, color, alpha):
    gd.ellipse((cx - rx, cy - ry, cx + rx, cy + ry), fill=(*color, alpha))


# shop signs and storefront spill
halo(855, 356, 235, 92, (255, 80, 168), 58)
halo(760, 420, 122, 60, (76, 226, 230), 46)
halo(900, 398, 86, 46, (88, 220, 233), 36)
halo(196, 386, 150, 78, (255, 169, 100), 38)
halo(516, 382, 146, 72, (255, 187, 112), 38)
halo(1176, 370, 176, 74, (88, 213, 199), 32)
halo(1250, 166, 150, 42, (255, 185, 114), 28)
halo(1540, 360, 72, 58, (246, 122, 156), 34)
# street lamps
for lx in (364, 1038, 1468):
    halo(lx + 35, 278, 88, 66, (255, 204, 123), 56)
    halo(lx + 35, 430, 120, 116, (255, 187, 113), 18)
# shop windows
halo(135, 436, 76, 48, (255, 206, 125), 28)
halo(456, 438, 62, 42, (255, 207, 132), 30)
halo(1125, 432, 64, 36, (117, 214, 220), 26)
halo(1362, 434, 64, 36, (117, 214, 220), 24)
# vending machine
halo(1526, 492, 54, 60, (92, 192, 213), 22)
# ferris wheel and moon
halo(1490, 88, 105, 105, (255, 224, 179), 38)
halo(1516, 172, 105, 100, (158, 118, 193), 16)

glow = glow.filter(ImageFilter.GaussianBlur(20))
img = Image.alpha_composite(img.convert("RGBA"), glow).convert("RGB")
d = ImageDraw.Draw(img)

# crisp final overlays: neon strips, lamp cores, glints
for nx, ny, nw, nh, nc in [
    (692, 327, 320, 4, (255, 134, 184)), (692, 384, 320, 3, (252, 134, 182)),
    (925, 402, 5, 59, (111, 239, 238)), (985, 402, 5, 59, (246, 123, 177)),
    (726, 400, 118, 3, (104, 230, 231)), (840, 400, 118, 3, (104, 230, 231)),
    (195, 335, 274, 2, (255, 201, 132)), (392, 338, 247, 2, (243, 224, 177)),
    (1074, 335, 281, 2, (232, 207, 157)),
]:
    rect(nx, ny, nw, nh, nc)
for lx in (364, 1038, 1468):
    rect(lx + 25, 289, 20, 4, (255, 245, 209))
    rect(lx + 21, 284, 28, 5, (255, 229, 164))

# drifting star/dream dust (static sparkles in the map)
for _ in range(110):
    x, y = random.randrange(20, W - 20, 4), random.randrange(214, 790, 4)
    if random.random() < 0.55:
        rect(x, y, 3, 3, (224, 224, 191))
    else:
        rect(x - 2, y, 7, 2, random.choice([(211, 166, 148), (131, 174, 207)]))

IMG.mkdir(parents=True, exist_ok=True)
img.save(IMG / "map.png", optimize=True)
print("wrote", IMG / "map.png", img.size)

# ---------------------------------------------------------------------------
# NPC sprite: derived from the supplied 测试角色1.png portrait
# ---------------------------------------------------------------------------
src = Image.open(IMG / "test-character.png").convert("RGBA")
alpha_box = src.getchannel("A").point(lambda a: 255 if a > 24 else 0).getbbox()
portrait = src.crop(alpha_box)
tw, th = 24, 44
# contain within 24x44 without losing the silhouette
scale = min(tw / portrait.width, th / portrait.height)
small = portrait.resize((max(1, round(portrait.width * scale)), max(1, round(portrait.height * scale))), Image.Resampling.LANCZOS)
canvas = Image.new("RGBA", (tw, th), (0, 0, 0, 0))
canvas.alpha_composite(small, ((tw - small.width) // 2, th - small.height))
rgb = ImageEnhance.Brightness(canvas.convert("RGB")).enhance(1.35)
rgb = ImageEnhance.Contrast(rgb).enhance(1.12)
rgb = ImageEnhance.Color(rgb).enhance(1.15)
quant = rgb.quantize(colors=18, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert("RGB")
quant.putalpha(canvas.getchannel("A"))
# one-pixel warm rim so the dark navy portrait reads against the dusk street
rim = Image.new("RGBA", (tw + 2, th + 2), (0, 0, 0, 0))
mask = quant.getchannel("A").point(lambda a: 255 if a > 80 else 0)
expanded = mask.filter(ImageFilter.MaxFilter(3))
rim_alpha = Image.eval(Image.composite(Image.new("L", mask.size, 255), Image.new("L", mask.size, 0), expanded), lambda v: int(v * 0.72))
rim_layer = Image.new("RGBA", (tw + 2, th + 2), (255, 224, 172, 0))
rim_layer.putalpha(Image.new("L", (tw + 2, th + 2), 0))
inner = Image.new("RGBA", (tw + 2, th + 2), (0, 0, 0, 0))
inner.alpha_composite(quant, (1, 1))
inner_mask = inner.getchannel("A").point(lambda a: 255 if a > 80 else 0)
dilated = inner_mask.filter(ImageFilter.MaxFilter(3))
outline = Image.new("RGBA", (tw + 2, th + 2), (255, 224, 172, 0))
outline.putalpha(Image.eval(dilated, lambda v: int(v * 0.58)))
outline.alpha_composite(inner)
outline.save(IMG / "npc.png", optimize=True)
print("wrote", IMG / "npc.png", outline.size)
