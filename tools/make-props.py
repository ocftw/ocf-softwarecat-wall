# 畫自拍道具（向量繪圖，比照角色卡的粗黑框、平塗配色）。
# 用法：python3 tools/make-props.py  → assets/props/{id}.webp，並印出每張的寬高（填進 js/art.js 的 PROPS）
#
# 畫法：每個物件先用黑色畫一次「放大的外框」，再用顏色填滿；
# 多個零件疊在一起時外框會自然合併，看起來像一筆畫出來的。
import os
from PIL import Image, ImageDraw, ImageFont

SS = 4            # 超取樣倍數，畫完再縮小，邊緣比較平滑
LW = 22           # 外框粗細（實際看到約一半）
INK = (15, 25, 35, 255)
root = os.path.join(os.path.dirname(__file__), "..")
out = os.path.join(root, "assets", "props")
FONT = "/System/Library/Fonts/STHeiti Medium.ttc"


def S(v):
    return [c * SS for c in v] if isinstance(v, (list, tuple)) else v * SS


def pts(p):
    return [(x * SS, y * SS) for x, y in p]


class Pen:
    def __init__(self, w=400, h=400):
        self.im = Image.new("RGBA", (w * SS, h * SS), (0, 0, 0, 0))
        self.d = ImageDraw.Draw(self.im)

    # 一組零件：先畫黑框再上色
    def group(self, ops):
        for kind, g, fill in ops:
            self._shape(kind, g, INK, LW)
        for kind, g, fill in ops:
            self._shape(kind, g, fill, 0)

    def _shape(self, kind, g, fill, lw):
        d = self.d
        if kind == "poly":
            p = pts(g)
            d.polygon(p, fill=fill)
            if lw:
                d.line(p + [p[0]], fill=fill, width=lw * SS, joint="curve")
                r = lw * SS / 2
                for x, y in p:
                    d.ellipse([x - r, y - r, x + r, y + r], fill=fill)
        elif kind == "ell":
            x0, y0, x1, y1 = g
            e = lw / 2
            d.ellipse(S([x0 - e, y0 - e, x1 + e, y1 + e]), fill=fill)
        elif kind == "rr":
            (x0, y0, x1, y1), r = g
            e = lw / 2
            d.rounded_rectangle(S([x0 - e, y0 - e, x1 + e, y1 + e]), radius=(r + e) * SS, fill=fill)

    # 不加外框的細節
    def fill(self, kind, g, fill):
        self._shape(kind, g, fill, 0)

    def line(self, p, fill=INK, w=6):
        self.d.line(pts(p), fill=fill, width=int(w * SS), joint="curve")

    def text(self, xy, s, size, fill, anchor="mm"):
        f = ImageFont.truetype(FONT, size * SS)
        self.d.text(S(xy), s, font=f, fill=fill, anchor=anchor)

    def done(self, rot=0):
        im = self.im
        if rot:
            im = im.rotate(rot, resample=Image.BICUBIC, expand=True)
        im = im.resize((im.width // SS, im.height // SS), Image.LANCZOS)
        return im.crop(im.getchannel("A").point(lambda v: 255 if v > 6 else 0).getbbox())


def save(name, im, max_side=360):
    k = max_side / max(im.size)
    if k < 1:
        im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
    im.save(os.path.join(out, name + ".webp"), quality=90, method=6)
    print(name, im.size)


# 1. 巨人肩膀上的一片肉：帶骨大肉
def meat():
    p = Pen()
    bone = (255, 248, 232, 255)
    p.group([("ell", (16, 150, 64, 198), bone), ("ell", (16, 196, 64, 244), bone),
             ("ell", (336, 150, 384, 198), bone), ("ell", (336, 196, 384, 244), bone),
             ("rr", ((40, 178, 360, 218), 8), bone)])
    p.group([("ell", (78, 96, 322, 300), (184, 67, 44, 255))])
    p.fill("ell", (92, 106, 296, 268), (214, 101, 72, 255))
    p.fill("ell", (118, 126, 182, 162), (255, 214, 190, 255))
    for x in (150, 205, 260):  # 烤痕
        p.line([(x - 26, 236), (x + 22, 150)], (126, 42, 26, 255), 9)
    return p.done(18)


# 2. RMS 的臺灣特色拖鞋：一雙藍白拖
def slipper():
    p = Pen(260, 420)
    blue, white = (45, 108, 223, 255), (247, 247, 242, 255)
    # 鞋底（俯視）：前寬後窄的圓角形
    sole = [(130, 18), (178, 26), (210, 60), (222, 120), (214, 190), (196, 260), (186, 320), (176, 372), (150, 400), (110, 400), (84, 372), (74, 320), (64, 260), (46, 190), (38, 120), (50, 60), (82, 26)]
    p.group([("poly", sole, blue)])
    inner = [(x * 0.86 + 130 * 0.14, y * 0.9 + 210 * 0.1) for x, y in sole]
    p.fill("poly", inner, white)
    # 鞋帶：橫跨前段的寬藍帶
    p.group([("poly", [(30, 96), (230, 96), (236, 178), (24, 178)], blue)])
    p.fill("poly", [(40, 104), (220, 104), (222, 120), (38, 120)], (118, 164, 240, 255))
    return p.done()


def slippers():
    a = slipper()
    im = Image.new("RGBA", (560, 520), (0, 0, 0, 0))
    l = a.rotate(14, resample=Image.BICUBIC, expand=True)
    r = a.rotate(-8, resample=Image.BICUBIC, expand=True)
    im.alpha_composite(l, (10, 30))
    im.alpha_composite(r, (200, 0))
    return im.crop(im.getchannel("A").getbbox())


def book(cover, spine, draw_cover):
    p = Pen(420, 440)
    paper = (250, 246, 236, 255)
    p.group([("rr", ((84, 56, 356, 404), 10), paper)])
    for y in range(80, 400, 18):
        p.line([(340, y), (352, y)], (200, 192, 176, 255), 3)
    p.group([("rr", ((60, 36, 334, 388), 14), cover)])
    p.fill("rr", ((60, 36, 98, 388), 14), spine)
    p.line([(98, 44), (98, 380)], INK, 6)
    draw_cover(p)
    return p


# 3. Linus 的核心運動寶典：黃色封面＋啞鈴
def kernel_book():
    def cover(p):
        p.text((216, 112), "核心運動", 50, INK)
        p.text((216, 172), "寶典", 46, INK)
        dark, light = (43, 43, 43, 255), (120, 120, 120, 255)
        p.group([("rr", ((150, 268, 282, 284), 6), light),
                 ("rr", ((128, 230, 156, 322), 8), dark), ("rr", ((276, 230, 304, 322), 8), dark),
                 ("rr", ((112, 248, 130, 304), 6), dark), ("rr", ((302, 248, 320, 304), 6), dark)])
        p.fill("rr", ((134, 236, 142, 312), 3), (110, 110, 110, 255))
        p.fill("rr", ((282, 236, 290, 312), 3), (110, 110, 110, 255))
    return book((242, 194, 48, 255), (214, 158, 26, 255), cover).done(-8)


# 4. Raymond 的教堂與市集：酒紅封面＋教堂與市集帳篷
def cathedral_book():
    def cover(p):
        p.text((216, 100), "教堂與市集", 42, (255, 241, 200, 255))
        gold, wine = (245, 197, 66, 255), (90, 22, 50, 255)
        # 教堂：尖塔＋主堂
        p.group([("poly", [(150, 150), (176, 214), (124, 214)], gold),
                 ("rr", ((126, 212, 174, 330), 2), gold),
                 ("poly", [(170, 246), (226, 246), (226, 330), (170, 330)], gold),
                 ("poly", [(166, 250), (198, 214), (230, 250)], gold)])
        p.fill("ell", (140, 236, 160, 266), wine)
        p.fill("rr", ((140, 250, 160, 278), 0), wine)
        p.fill("ell", (188, 278, 208, 300), wine)
        p.fill("rr", ((188, 290, 208, 330), 0), wine)
        # 市集帳篷：紅白條紋屋頂
        red, white = (222, 58, 70, 255), (255, 250, 240, 255)
        p.group([("poly", [(242, 236), (276, 196), (310, 236)], red),
                 ("rr", ((248, 236, 304, 330), 2), white)])
        p.fill("poly", [(262, 236), (276, 200), (290, 236)], white)
        p.fill("rr", ((248, 236, 304, 254), 0), red)
        p.fill("rr", ((262, 236, 276, 254), 0), white)
        p.fill("rr", ((290, 236, 304, 254), 0), white)
        p.line([(248, 254), (304, 254)], INK, 5)
        p.fill("rr", ((256, 284, 296, 330), 0), (245, 197, 66, 255))
        p.line([(256, 284), (296, 284)], INK, 5)
    return book((122, 40, 72, 255), (92, 26, 52, 255), cover).done(6)


# 5. 鈦合金裝甲的海底纜線：一段鎧裝纜線＋橫切面
def cable():
    p = Pen(420, 300)
    steel, hi, dark = (142, 154, 168, 255), (205, 214, 224, 255), (94, 107, 120, 255)
    p.group([("rr", ((30, 110, 340, 190), 40), steel)])
    p.fill("rr", ((46, 122, 330, 140), 9), hi)
    for x in range(70, 320, 38):  # 鎧裝環
        p.line([(x, 112), (x - 6, 188)], dark, 7)
        p.line([(x + 6, 116), (x, 184)], hi, 3)
    # 橫切面：外鎧裝、銅層、絕緣層、光纖
    p.group([("ell", (296, 96, 384, 204), (110, 122, 136, 255))])
    p.fill("ell", (306, 108, 374, 192), (205, 214, 224, 255))
    p.fill("ell", (314, 118, 366, 182), (232, 160, 58, 255))
    p.fill("ell", (322, 128, 358, 172), (30, 34, 44, 255))
    for (x, y, c) in [(334, 140, (0, 145, 218)), (346, 140, (60, 200, 90)), (340, 152, (255, 77, 154)), (332, 160, (255, 200, 60)), (348, 160, (255, 255, 255))]:
        p.fill("ell", (x - 5, y - 5, x + 5, y + 5), c + (255,))
    return p.done(24)


# 6. 切斷監控審查的 USB：紫色隨身碟＋打叉的監視眼
def usb():
    p = Pen(300, 420)
    purple, metal = (100, 80, 220, 255), (215, 220, 240, 255)
    p.group([("rr", ((104, 30, 196, 140), 6), metal), ("rr", ((70, 130, 230, 390), 28), purple)])
    p.fill("rr", ((122, 62, 142, 90), 2), (60, 66, 90, 255))
    p.fill("rr", ((158, 62, 178, 90), 2), (60, 66, 90, 255))
    p.fill("rr", ((84, 144, 104, 376), 10), (140, 124, 240, 255))
    p.group([("ell", (136, 346, 164, 374), (60, 44, 160, 255))])
    # 監視眼（杏仁形）＋紅色斜線
    import math
    eye = []
    for i in range(32):
        a = i / 32 * 2 * math.pi
        eye.append((150 + 62 * math.cos(a), 250 + 40 * math.sin(a) * abs(math.sin(a)) ** 0.2))
    p.group([("poly", eye, (255, 255, 255, 255))])
    p.fill("ell", (128, 228, 172, 272), (15, 25, 35, 255))
    p.fill("ell", (140, 236, 154, 250), (255, 255, 255, 255))
    p.line([(96, 300), (204, 200)], INK, 24)
    p.line([(96, 300), (204, 200)], (206, 0, 88, 255), 12)
    return p.done(-18)


if __name__ == "__main__":
    os.makedirs(out, exist_ok=True)
    save("meat", meat())
    save("slippers", slippers())
    save("kernel-book", kernel_book())
    save("cathedral-book", cathedral_book())
    save("cable", cable())
    save("usb", usb())
