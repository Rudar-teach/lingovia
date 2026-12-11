"""Draw Lingovia's original travel illustrations. Requires Pillow and aggdraw."""

import math
import random
from pathlib import Path

import aggdraw
from PIL import Image, ImageDraw

DEST = Path(__file__).resolve().parents[1] / "frontend" / "public" / "art"
S = 2


class Canvas:
    def __init__(self, width, height, background=(0, 0, 0, 0)):
        self.im = Image.new("RGBA", (width * S, height * S), background)
        self.d = ImageDraw.Draw(self.im)

    def rect(self, box, color, radius=0):
        self.d.rounded_rectangle(tuple(round(v * S) for v in box), radius=radius * S, fill=color)

    def oval(self, box, color):
        self.d.ellipse(tuple(round(v * S) for v in box), fill=color)

    def poly(self, points, color):
        self.d.polygon([(round(x * S), round(y * S)) for x, y in points], fill=color)

    def line(self, points, color, width=2):
        self.d.line(
            [(round(x * S), round(y * S)) for x, y in points],
            fill=color,
            width=round(width * S),
            joint="curve",
        )

    def shape(self, ops, fill):
        path = aggdraw.Path()
        for cmd, *coords in ops:
            getattr(path, cmd)(*[n * S for n in coords])
        path.close()
        painter = aggdraw.Draw(self.im)
        painter.path(path, aggdraw.Brush(fill))
        painter.flush()

    def save(self, name):
        self.im.resize((self.im.width // S, self.im.height // S), Image.Resampling.LANCZOS).save(
            DEST / name, optimize=True
        )


def hill(c, pts, color):
    c.shape(
        [("moveto", *pts[0])]
        + [("curveto", *p) for p in pts[1:]]
        + [("lineto", 1000, 235), ("lineto", 0, 235)],
        color,
    )


def cypress(c, x, y, h, color, light):
    w = h * 0.13
    c.rect((x - 1, y - h / 2, x + 2, y), "#596642")
    c.shape(
        [
            ("moveto", x, y - h),
            ("curveto", x - w * 0.6, y - h * 0.85, x - w * 1.2, y - h * 0.5, x - w, y - h * 0.26),
            ("curveto", x - w * 0.75, y - h * 0.05, x + w * 0.8, y - h * 0.07, x + w, y - h * 0.3),
            ("curveto", x + w * 1.1, y - h * 0.48, x + w * 0.15, y - h * 0.95, x, y - h),
        ],
        color,
    )
    c.shape(
        [
            ("moveto", x, y - h * 0.91),
            (
                "curveto",
                x + w * 0.15,
                y - h * 0.48,
                x - w * 0.6,
                y - h * 0.36,
                x - w * 0.58,
                y - h * 0.29,
            ),
            ("curveto", x - w * 0.95, y - h * 0.48, x - w * 0.27, y - h * 0.8, x, y - h * 0.91),
        ],
        light,
    )


def town():
    c = Canvas(1000, 235, "#a3cba0")
    c.oval((780, 19, 845, 84), "#ffdc75")
    for x, y, k in [(576, 50, 0.7), (866, 30, 0.65), (733, 46, 0.28), (953, 59, 0.35)]:
        for a, b, r in [(0, 4, 11), (10, 0, 13), (27, 7, 8)]:
            c.oval((x + (a - r) * k, y + (b - r) * k, x + (a + r) * k, y + (b + r) * k), "#d6e5bc")
        c.rect((x - 9 * k, y + 6 * k, x + 35 * k, y + 13 * k), "#d6e5bc", 2)
    hill(
        c,
        [
            (0, 130),
            (160, 102, 235, 162, 420, 125),
            (570, 87, 650, 149, 787, 104),
            (870, 75, 947, 80, 1000, 97),
        ],
        "#86b890",
    )
    hill(
        c,
        [
            (0, 160),
            (290, 125, 400, 177, 610, 141),
            (713, 116, 810, 138, 888, 112),
            (943, 87, 969, 96, 1000, 103),
        ],
        "#72a779",
    )

    # Tile roofs and shaded walls of the hill town.
    def house(x, y, w, h, roof):
        c.rect((x, y, x + w, y + h), "#f8d59b")
        c.rect((x + w * 0.67, y, x + w, y + h), "#deaf77")
        c.poly(
            [(x - 3, y + 1), (x + 6, y - roof), (x + w * 0.74, y - roof), (x + w + 3, y + 1)],
            "#c46444",
        )
        for wx in [x + 5, x + w * 0.47]:
            c.rect((wx, y + 5, wx + 4, y + 12), "#6f7966", 1)
        c.rect((x + w * 0.39, y + h - 12, x + w * 0.39 + 6, y + h), "#8b8269", 2)

    for x, y, a, b, r in [
        (593, 136, 34, 22, 8),
        (623, 127, 40, 31, 12),
        (665, 131, 34, 29, 10),
        (793, 129, 38, 27, 11),
        (836, 130, 39, 28, 9),
        (881, 122, 30, 31, 9),
    ]:
        house(x, y, a, b, r)
    # Terracotta cathedral dome, lantern, bell tower.
    c.rect((704, 102, 777, 160), "#f8dfaa")
    c.rect((758, 102, 777, 160), "#d6b58a")
    c.shape(
        [
            ("moveto", 699, 104),
            ("curveto", 702, 81, 721, 72, 736, 57),
            ("curveto", 752, 73, 773, 82, 780, 104),
        ],
        "#d47c51",
    )
    c.shape(
        [
            ("moveto", 736, 58),
            ("curveto", 751, 76, 759, 91, 760, 104),
            ("lineto", 778, 104),
            ("curveto", 772, 82, 749, 65, 736, 58),
        ],
        "#b86445",
    )
    for x in [706, 718, 748, 766]:
        c.line([(736, 61), ((736 + x) / 2, 78), (x, 102)], "#edab75", 2)
    c.rect((700, 103, 780, 109), "#ffe8b7")
    c.rect((731, 51, 741, 62), "#e9c08c")
    c.poly([(729, 52), (736, 43), (743, 52)], "#a96c44")
    c.line([(736, 44), (736, 39)], "#917b50", 2)
    for x in [709, 722, 741, 755, 766]:
        c.rect((x, 117, x + 5, 132), "#8d9378", 2)
    c.rect((791, 82, 815, 155), "#f6ddb1")
    c.rect((807, 82, 815, 155), "#dab685")
    for y in [84, 101, 119]:
        c.rect((789, y, 816, y + 3), "#e6bf8e")
    for x in [795, 803]:
        c.rect((x, 90, x + 4, 98), "#777c66", 2)
    c.poly([(788, 82), (802, 59), (817, 82)], "#b96944")
    for x, y, a, b, r in [
        (643, 148, 40, 29, 11),
        (680, 140, 40, 28, 13),
        (725, 145, 40, 29, 10),
        (775, 150, 46, 31, 11),
        (830, 145, 52, 32, 12),
    ]:
        house(x, y, a, b, r)
    hill(c, [(0, 174), (190, 136, 400, 175, 592, 169), (720, 164, 830, 132, 1000, 149)], "#83a55c")
    hill(c, [(0, 200), (300, 149, 400, 186, 577, 197), (726, 214, 835, 148, 1000, 172)], "#557f55")
    for x, y, h in [
        (637, 176, 48),
        (656, 173, 36),
        (879, 153, 48),
        (897, 154, 37),
        (937, 155, 71),
        (955, 154, 58),
        (598, 193, 75),
    ]:
        cypress(c, x, y, h, "#3a7053", "#52875d")
    hill(c, [(0, 230), (240, 147, 410, 185, 600, 222), (752, 251, 855, 177, 1000, 179)], "#3b704f")
    # A country lane curves through the lower terraces.
    c.shape(
        [
            ("moveto", 855, 151),
            ("curveto", 900, 156, 881, 166, 848, 174),
            ("curveto", 788, 189, 820, 199, 895, 205),
            ("curveto", 942, 210, 954, 224, 969, 235),
            ("lineto", 915, 235),
            ("curveto", 926, 215, 873, 214, 837, 205),
            ("curveto", 768, 190, 798, 181, 838, 171),
            ("curveto", 871, 162, 890, 157, 855, 151),
        ],
        "#d0bc7c",
    )
    for x, y, h in [(978, 213, 97), (1000, 214, 82), (569, 221, 62)]:
        cypress(c, x, y, h, "#2f624d", "#437b55")
    # The left wash preserves contrast for live HTML lettering.
    fade = Image.new("RGBA", c.im.size)
    draw = ImageDraw.Draw(fade)
    for x in range(c.im.width):
        t = min(1, max(0, (x / S - 335) / 300))
        alpha = round(255 * (1 - t * t * (3 - 2 * t)))
        draw.line([(x, 0), (x, c.im.height)], fill=(39, 116, 77, alpha))
    c.im = Image.alpha_composite(c.im, fade)
    c.save("tuscany.webp")


def fox():
    c = Canvas(200, 200)
    c.oval((31, 174, 177, 189), "#d4dec7")
    # Tail with a cream brush, behind the hiking pack.
    c.shape(
        [
            ("moveto", 123, 154),
            ("curveto", 151, 152, 165, 136, 176, 103),
            ("curveto", 194, 149, 176, 184, 134, 178),
        ],
        "#df7934",
    )
    c.shape(
        [
            ("moveto", 166, 125),
            ("lineto", 173, 131),
            ("lineto", 177, 123),
            ("lineto", 184, 129),
            ("curveto", 184, 119, 178, 105, 176, 103),
        ],
        "#fff0cf",
    )
    c.rect((79, 102, 141, 164), "#b77923", 12)
    c.rect((105, 103, 143, 149), "#ecba50", 10)
    c.rect((116, 130, 145, 149), "#dba03d", 5)
    c.oval((60, 110, 126, 178), "#e98637")
    c.oval((65, 130, 111, 168), "#fff0d7")
    c.rect((63, 161, 78, 183), "#93512e", 6)
    c.rect((103, 160, 117, 182), "#93512e", 6)
    c.oval((59, 177, 80, 184), "#70452c")
    c.oval((102, 176, 125, 183), "#70452c")
    # Tilted ears and zigzag cheeks.
    c.shape(
        [
            ("moveto", 46, 66),
            ("lineto", 39, 21),
            ("curveto", 39, 15, 43, 16, 47, 19),
            ("lineto", 76, 40),
            ("curveto", 87, 36, 100, 36, 109, 38),
            ("lineto", 132, 11),
            ("curveto", 138, 7, 139, 13, 139, 18),
            ("lineto", 139, 60),
            ("curveto", 149, 68, 149, 78, 151, 83),
            ("lineto", 158, 90),
            ("lineto", 145, 95),
            ("lineto", 150, 99),
            ("curveto", 122, 129, 68, 138, 37, 106),
            ("lineto", 24, 101),
            ("lineto", 33, 93),
            ("lineto", 23, 91),
            ("curveto", 31, 82, 30, 75, 46, 66),
        ],
        "#ed8d3e",
    )
    c.poly([(45, 25), (51, 56), (66, 43)], "#924e37")
    c.poly([(132, 22), (114, 43), (132, 52)], "#924e37")
    c.shape(
        [
            ("moveto", 30, 95),
            ("curveto", 52, 81, 70, 91, 81, 102),
            ("curveto", 96, 85, 114, 80, 145, 88),
            ("lineto", 140, 97),
            ("lineto", 146, 98),
            ("curveto", 121, 129, 66, 138, 38, 105),
            ("lineto", 29, 101),
            ("lineto", 38, 97),
        ],
        "#fff3da",
    )
    for x, y in [(54, 76), (101, 68)]:
        c.oval((x, y, x + 13, y + 20), "#333d32")
        c.oval((x + 2, y + 2, x + 7, y + 8), "#fff6e5")
    c.oval((42, 94, 56, 99), "#edb38a")
    c.oval((114, 86, 129, 91), "#edb38a")
    c.shape(
        [
            ("moveto", 72, 98),
            ("curveto", 73, 93, 86, 92, 89, 96),
            ("curveto", 89, 101, 83, 106, 80, 106),
            ("curveto", 78, 106, 73, 102, 72, 98),
        ],
        "#3b4031",
    )
    c.shape(
        [
            ("moveto", 77, 109),
            ("curveto", 85, 112, 94, 108, 99, 103),
            ("curveto", 96, 118, 82, 120, 77, 109),
        ],
        "#7b4535",
    )
    c.poly([(50, 117), (83, 126), (123, 110), (120, 122), (83, 140), (59, 130)], "#297d63")
    c.poly([(78, 129), (69, 151), (84, 146), (89, 132)], "#41997a")
    c.line([(116, 121), (108, 141), (108, 152)], "#be883a", 6)
    c.oval((108, 132, 125, 152), "#ea8b3d")
    c.line([(40, 129), (42, 180)], "#8b744f", 4)
    c.oval((38, 126, 64, 143), "#e98838")
    c.save("pip.webp")


def ruins():
    c = Canvas(175, 104)
    c.oval((8, 86, 163, 95), "#dbe1c8")
    cypress(c, 142, 89, 65, "#81a382", "#a3bb91")
    cypress(c, 153, 90, 46, "#95ae8c", "#afc198")
    c.poly(
        [
            (22, 47),
            (40, 40),
            (61, 33),
            (71, 38),
            (70, 45),
            (84, 48),
            (91, 54),
            (109, 58),
            (123, 62),
            (123, 89),
            (23, 89),
        ],
        "#dabb8d",
    )
    c.poly([(22, 47), (40, 40), (61, 33), (61, 88), (22, 89)], "#ead4ad")
    for x, y in [(27, 54), (39, 50), (51, 46), (65, 54), (78, 58), (90, 62), (103, 65), (114, 67)]:
        c.rect((x, y, x + 6, y + 12), "#ae987b", 3)
    for x in [26, 39, 52, 66, 79, 92, 105, 117]:
        c.rect((x, 73, x + 6, 90), "#a99a7c", 3)
    c.line([(21, 70), (60, 61), (123, 73)], "#f2ddb9", 3)
    c.line([(20, 48), (60, 33), (70, 38)], "#f4dfbd", 3)
    c.oval((12, 82, 32, 91), "#a4b98f")
    c.oval((105, 85, 139, 93), "#b1c09b")
    c.save("ruins.webp")


def terrain():
    c = Canvas(850, 560, "#f5f7ed")
    rng = random.Random(7)
    for x in range(6, 850, 15):
        for y in range(6, 560, 15):
            c.oval((x, y, x + 0.65, y + 0.65), "#dce4d1")
    # Soft contour lines at the edges keep the skill markers legible.
    for cx, cy, rx, ry in [
        (30, 22, 172, 98),
        (856, 250, 158, 117),
        (-80, 415, 231, 145),
        (675, 595, 115, 64),
    ]:
        for size in [0.7, 0.89, 1.05, 1.24]:
            points = []
            for step in range(151):
                a = step * math.tau / 150
                ripple = 1 + 0.12 * math.sin(3 * a + 0.7) + 0.09 * math.cos(5 * a)
                points.append(
                    (cx + rx * size * ripple * math.cos(a), cy + ry * size * ripple * math.sin(a))
                )
            c.line(points, "#e2e9d8", 1.2)
    for x, y in [
        (80, 42),
        (152, 180),
        (48, 272),
        (126, 425),
        (220, 520),
        (708, 116),
        (673, 375),
        (552, 465),
        (798, 476),
        (476, 73),
    ]:
        for dx, dy in [(0, 0), (7, 3), (-7, 2)]:
            c.line(
                [(x + dx - 2, y + dy - 2), (x + dx, y + dy), (x + dx + 2, y + dy - 4)],
                "#b6c9a4",
                1.8,
            )
    for _ in range(30):
        x, y = rng.randrange(850), rng.randrange(560)
        c.oval((x, y, x + 2, y + 1), "#d4dfc7")
    c.save("terrain.webp")


def grove():
    c = Canvas(110, 85)
    c.oval((9, 70, 104, 80), "#d7dfc8")
    for x, y, h in [(41, 73, 59), (58, 75, 39), (77, 74, 65)]:
        cypress(c, x, y, h, "#7da387", "#a0bb94")
    c.oval((19, 68, 40, 75), "#b5bf9b")
    c.oval((86, 70, 98, 74), "#b6c59f")
    c.save("grove.webp")


if __name__ == "__main__":
    DEST.mkdir(parents=True, exist_ok=True)
    town()
    fox()
    ruins()
    grove()
    terrain()
