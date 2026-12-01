"""
從募款主視覺 PSD 匯出五位角色的原始圖案（透明 WebP）與拍立得自拍照。
角色圖案完全沿用 PSD 圖層，不重繪；自拍照只是在原圖後面加上背景並裁切構圖。

用法（需要 ImageMagick 與 Pillow）：
  python3 tools/export-psd.py <PSD 路徑>

PSD 圖層對應（ImageMagick 圖層索引：圖層名稱）：
  14 宣導者              → freedom  網路自由貓
  15 圖層 83 + 16 盾牌線稿 → security 數位安全貓
  18 支持者 + 19 星星線稿 → captain  開源隊長
  12 新群組（章魚）       → keyboard 人權鍵盤手
  17 連動者              → global   國際連線貓
"""
import math
import os
import subprocess
import sys
import tempfile

from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_CHAR = os.path.join(ROOT, "assets", "characters")
OUT_SELFIE = os.path.join(ROOT, "assets", "selfies")

LAYERS = {
    "freedom": [14],
    "security": [15, 16],
    "captain": [18, 19],
    "keyboard": [12],
    "global": [17],
}

# 自拍構圖：focal = 角色圖上要放在畫面焦點的位置（比例），zoom = 放大倍數，rot = 傾斜角度
SELFIE = {
    "freedom": dict(bg=("#1d5fa8", "#6cc6f2"), focal=(0.50, 0.42), zoom=1.15, rot=-6),
    "security": dict(bg=("#7a2f6a", "#f1a3cc"), focal=(0.58, 0.48), zoom=1.25, rot=5),
    "captain": dict(bg=("#7c1119", "#ff6b4f"), focal=(0.50, 0.36), zoom=1.55, rot=-3),
    "keyboard": dict(bg=("#14572a", "#5fd17e"), focal=(0.45, 0.33), zoom=1.25, rot=6),
    "global": dict(bg=("#9a5a00", "#ffd447"), focal=(0.55, 0.42), zoom=1.12, rot=-7),
}
SIZE = 640


def hex_rgb(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def export_character(psd, cid, tmp):
    args = ["magick"] + [f"{psd}[{i}]" for i in LAYERS[cid]] + [
        "-background", "none", "-layers", "merge", "+repage", "-trim", "+repage", f"PNG32:{tmp}"]
    subprocess.run(args, check=True)
    img = Image.open(tmp).convert("RGBA")
    img.save(os.path.join(OUT_CHAR, f"{cid}.webp"), "WEBP", quality=90, method=6)
    return img


def make_selfie(cid, char):
    cfg = SELFIE[cid]
    a, b = hex_rgb(cfg["bg"][0]), hex_rgb(cfg["bg"][1])
    bg = Image.new("RGBA", (SIZE, SIZE))
    px = bg.load()
    for y in range(SIZE):
        for x in range(SIZE):
            t = (x + y) / (2 * SIZE)
            px[x, y] = tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3)) + (255,)
    # 孔版網點
    dots = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    d = ImageDraw.Draw(dots)
    step = 22
    for gy in range(-SIZE, SIZE * 2, step):
        for gx in range(-SIZE, SIZE * 2, step):
            ang = math.radians(30)
            x = gx * math.cos(ang) - gy * math.sin(ang)
            y = gx * math.sin(ang) + gy * math.cos(ang)
            if 0 <= x < SIZE and 0 <= y < SIZE:
                d.ellipse([x - 4, y - 4, x + 4, y + 4], fill=(255, 255, 255, 50))
    bg = Image.alpha_composite(bg, dots)
    # 斜向光線
    beam = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    ImageDraw.Draw(beam).polygon([(0, SIZE), (SIZE * 0.5, SIZE * 0.45), (SIZE, SIZE)], fill=(255, 255, 255, 28))
    bg = Image.alpha_composite(bg, beam)

    # 角色：等比縮放、旋轉，把焦點放在畫面中央偏上
    scale = cfg["zoom"] * SIZE / max(char.width, char.height)
    c = char.resize((round(char.width * scale), round(char.height * scale)), Image.LANCZOS)
    fx, fy = cfg["focal"][0] * c.width, cfg["focal"][1] * c.height
    rotated = c.rotate(cfg["rot"], resample=Image.BICUBIC, expand=True)
    # 旋轉後焦點位置
    cx, cy = c.width / 2, c.height / 2
    r = math.radians(-cfg["rot"])
    rx = cx + (fx - cx) * math.cos(r) - (fy - cy) * math.sin(r) + (rotated.width - c.width) / 2
    ry = cy + (fx - cx) * math.sin(r) + (fy - cy) * math.cos(r) + (rotated.height - c.height) / 2
    ox, oy = round(SIZE * 0.5 - rx), round(SIZE * 0.44 - ry)
    layer = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    layer.paste(rotated, (ox, oy), rotated)
    out = Image.alpha_composite(bg, layer).convert("RGB")
    out.save(os.path.join(OUT_SELFIE, f"{cid}.webp"), "WEBP", quality=86, method=6)


# 從角色原圖切出道具（座標是裁切後角色圖的像素）。
# 自拍道具已改用 tools/make-props.py 繪製；這裡只剩大戰動畫開源隊長丟出的未來之星（彩色星星）。
# box = 裁切範圍 (左, 上, 右, 下)；mask = 額外遮罩，用來去掉旁邊的手或身體
OUT_PROP = os.path.join(ROOT, "assets", "props")
PROPS = {
    "star": dict(src="captain", box=(0, 0, 404, 296)),
}


def export_prop(pid, chars):
    cfg = PROPS[pid]
    src = chars[cfg["src"]]
    img = src.copy()
    if "mask" in cfg:
        kind, geo = cfg["mask"]
        m = Image.new("L", img.size, 0)
        d = ImageDraw.Draw(m)
        if kind == "ellipse":
            d.ellipse(geo, fill=255)
        else:
            d.polygon(geo, fill=255)
        alpha = Image.composite(img.getchannel("A"), Image.new("L", img.size, 0), m)
        img.putalpha(alpha)
    img = img.crop(cfg["box"])
    bbox = img.getchannel("A").getbbox()
    if bbox:
        img = img.crop(bbox)
    img.save(os.path.join(OUT_PROP, f"{pid}.webp"), "WEBP", quality=90, method=6)
    return img.size


def main():
    if len(sys.argv) < 2:
        sys.exit("用法：python3 tools/export-psd.py <PSD 路徑>")
    psd = sys.argv[1]
    os.makedirs(OUT_CHAR, exist_ok=True)
    os.makedirs(OUT_SELFIE, exist_ok=True)
    os.makedirs(OUT_PROP, exist_ok=True)
    chars = {}
    with tempfile.TemporaryDirectory() as td:
        for cid in LAYERS:
            char = export_character(psd, cid, os.path.join(td, f"{cid}.png"))
            chars[cid] = char
            make_selfie(cid, char)
            print(cid, char.size)
    for pid in PROPS:
        print("prop", pid, export_prop(pid, chars))


if __name__ == "__main__":
    main()
