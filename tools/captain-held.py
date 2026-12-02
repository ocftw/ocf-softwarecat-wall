# 開源隊長「握著未來之星」的去背圖，給打字機旁、自拍、拍立得和小遊戲用（大戰動畫用原本空拳的 cutouts/captain.webp，
# 因為大絕招時星星會另外從拳頭上冒出來）。
# 星星位置與 tools/captain-card.py 相同，人物比例與 cutouts/captain.webp 相同。
# 輸入：source/cards/captain.webp、assets/props/future-star.webp
# 輸出：assets/cutouts/captain-star.webp，並印出新的寬高與臉／眼位置（填進 js/art.js 開源隊長的 cut）
# 用法：python3 tools/captain-held.py
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

root = os.path.join(os.path.dirname(__file__), "..")
card = Image.open(os.path.join(root, "source", "cards", "captain.webp")).convert("RGBA")
star = Image.open(os.path.join(root, "assets", "props", "future-star.webp")).convert("RGBA")
W, H = card.size
rgb = np.asarray(card.convert("RGB")).astype(int)

# 1. 人物去背（同 tools/cutout-cards.py：黑框擋住、從四邊灌水，留下跟腰帶連在一起的那一塊）
dark = rgb.max(axis=2) < 70
m = Image.fromarray(np.where(dark, 255, 0).astype("uint8"), "L").copy()
for x in range(0, W, 4):
    for y in (0, H - 1):
        if m.getpixel((x, y)) == 0:
            ImageDraw.floodfill(m, (x, y), 100)
for y in range(0, H, 4):
    for x in (0, W - 1):
        if m.getpixel((x, y)) == 0:
            ImageDraw.floodfill(m, (x, y), 100)
fg = np.asarray(m) != 100
f = Image.fromarray(np.where(fg, 255, 0).astype("uint8"), "L").copy()
ys, xs = np.nonzero(fg[int(H * 0.55):int(H * 0.65), int(W * 0.4):int(W * 0.6)])
ImageDraw.floodfill(f, (int(W * 0.4) + int(np.median(xs)), int(H * 0.55) + int(np.median(ys))), 200)
keep = Image.fromarray(np.where(np.asarray(f) == 200, 255, 0).astype("uint8"), "L").filter(ImageFilter.GaussianBlur(0.6))
b0 = keep.point(lambda v: 255 if v > 8 else 0).getbbox()  # 原本 cutouts/captain.webp 的範圍
scale = 900 / (b0[3] - b0[1])

# 2. 星星（同 tools/captain-card.py）
STAR_W, CX, CY, ROT = 350, 238, 292, -10
st = star.resize((STAR_W, round(star.height * STAR_W / star.width)), Image.LANCZOS).rotate(ROT, resample=Image.BICUBIC, expand=True)

# 3. 拳頭遮罩：星星要在拳頭後面
white = rgb.min(axis=2) > 185
wm = Image.fromarray(np.where(white, 255, 0).astype("uint8"), "L").copy()
box = (130, 330, 380, 640)
clip = Image.new("L", wm.size, 0); clip.paste(wm.crop(box), box[:2])
ImageDraw.floodfill(clip, (250, 450), 128)
fist = Image.fromarray(np.where(np.asarray(clip) == 128, 255, 0).astype("uint8"), "L").filter(ImageFilter.MaxFilter(25)).filter(ImageFilter.GaussianBlur(1))

person = card.copy(); person.putalpha(keep)
out = Image.new("RGBA", card.size, (0, 0, 0, 0))
out.alpha_composite(person)
out.alpha_composite(st, (CX - st.width // 2, CY - st.height // 2))
fist_layer = card.copy(); fist_layer.putalpha(Image.fromarray(np.minimum(np.asarray(fist), np.asarray(keep))))
out.alpha_composite(fist_layer)

b1 = out.getchannel("A").point(lambda v: 255 if v > 8 else 0).getbbox()
out = out.crop(b1)
out = out.resize((round(out.width * scale), round(out.height * scale)), Image.LANCZOS)
out.save(os.path.join(root, "assets", "cutouts", "captain-star.webp"), quality=88, method=6)

# 4. 臉／眼位置換算（原本以 cutouts/captain.webp 為準）
FACE, EYE = [0.55, 0.22, 0.36, 0.15], [0.63, 0.165]
w0, h0 = b0[2] - b0[0], b0[3] - b0[1]
w1, h1 = b1[2] - b1[0], b1[3] - b1[1]
fx = lambda v: round((b0[0] + v * w0 - b1[0]) / w1, 3)
fy = lambda v: round((b0[1] + v * h0 - b1[1]) / h1, 3)
print("size", out.size)
print("face", [fx(FACE[0]), fy(FACE[1]), round(FACE[2] * w0 / w1, 3), round(FACE[3] * h0 / h1, 3)])
print("eye", [fx(EYE[0]), fy(EYE[1])])
