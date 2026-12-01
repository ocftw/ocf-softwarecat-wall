# 把角色卡圖（含放射光背景）去背，輸出自拍動畫用的透明角色圖。
# 原理：角色外圍都有粗黑線框。從圖片四邊往內「灌水」把非黑色的背景填掉，
# 黑框擋住水，留下的就是角色；再只保留跟角色身體連在一起的那一塊（去掉編號與驚嘆號）。
#
# 用法：python3 tools/cutout-cards.py <原始卡圖資料夾>
#   資料夾內需有 freedom/security/captain/keyboard/global/boss 的 .webp 或 .png（建議用 1114×1412 原圖）
#   輸出 assets/cutouts/{id}.webp，並印出每張的尺寸
import sys, os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

IDS = ["freedom", "security", "captain", "keyboard", "global", "boss"]
DARK = 70        # RGB 三個值都低於這個就當作黑線
# 數位安全貓的盾牌是深青色框，門檻要放寬才擋得住；其他卡放寬會把深色放射光也當成線
DARK_BY_ID = {"security": 125, "boss": 42}  # 魔王卡的深紫放射光很暗，門檻要收緊
MAX_H = 900      # 輸出高度上限
root = os.path.join(os.path.dirname(__file__), "..")
src = sys.argv[1]
out = os.path.join(root, "assets", "cutouts")
os.makedirs(out, exist_ok=True)


def find(cid):
    for ext in (".webp", ".png", ".jpg"):
        p = os.path.join(src, cid + ext)
        if os.path.exists(p):
            return p
    raise SystemExit("找不到 " + cid)


for cid in IDS:
    img = Image.open(find(cid)).convert("RGB")
    a = np.asarray(img).astype(int)
    W, H = img.size
    dark = (a.max(axis=2) < DARK_BY_ID.get(cid, DARK))
    # 0 = 可灌水（非黑），255 = 黑線
    m = Image.fromarray(np.where(dark, 255, 0).astype("uint8"), "L").copy()
    # 從四邊所有非黑點灌水，填成 100
    for x in range(0, W, 4):
        for y in (0, H - 1):
            if m.getpixel((x, y)) == 0:
                ImageDraw.floodfill(m, (x, y), 100)
    for y in range(0, H, 4):
        for x in (0, W - 1):
            if m.getpixel((x, y)) == 0:
                ImageDraw.floodfill(m, (x, y), 100)
    fg = np.asarray(m) != 100
    # 只保留跟腰帶（畫面中央偏下）連在一起的那一塊
    f = Image.fromarray(np.where(fg, 255, 0).astype("uint8"), "L").copy()
    ys, xs = np.nonzero(fg[int(H * 0.55):int(H * 0.65), int(W * 0.4):int(W * 0.6)])
    seed = (int(W * 0.4) + int(np.median(xs)), int(H * 0.55) + int(np.median(ys)))
    ImageDraw.floodfill(f, seed, 200)
    keep = np.asarray(f) == 200
    alpha = Image.fromarray(np.where(keep, 255, 0).astype("uint8"), "L").filter(ImageFilter.GaussianBlur(0.6))
    rgba = img.convert("RGBA")
    rgba.putalpha(alpha)
    rgba = rgba.crop(alpha.point(lambda v: 255 if v > 8 else 0).getbbox())
    if rgba.height > MAX_H:
        rgba = rgba.resize((round(rgba.width * MAX_H / rgba.height), MAX_H), Image.LANCZOS)
    rgba.save(os.path.join(out, cid + ".webp"), quality=88, method=6)
    print(cid, rgba.size)
