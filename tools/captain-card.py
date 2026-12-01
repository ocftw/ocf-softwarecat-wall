# 開源隊長的角色卡：把裝備「未來之星」放進他高舉的拳頭裡（星星在拳頭後面，像被握住）。
# 輸入：source/cards/captain.webp（原始卡圖）、assets/props/future-star.webp（未來之星，tools/make-props.py 繪製）
# 輸出：assets/cards/captain.webp（寬 600，網站用）
# 用法：python3 tools/captain-card.py
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

root = os.path.join(os.path.dirname(__file__), "..")
card = Image.open(os.path.join(root, "source", "cards", "captain.webp")).convert("RGBA")
star = Image.open(os.path.join(root, "assets", "props", "future-star.webp")).convert("RGBA")

# 星星大小與位置（原始卡圖 1114×1412 的像素座標）
STAR_W, CX, CY, ROT = 350, 238, 292, -10
star = star.resize((STAR_W, round(star.height * STAR_W / star.width)), Image.LANCZOS).rotate(ROT, resample=Image.BICUBIC, expand=True)

# 拳頭遮罩：只取拳頭的白色部分（從拳頭中心灌水），再往外擴一圈把黑框包進來。
# 不用「非紅色」來找，否則拳頭旁的黃色驚嘆號也會被蓋回星星上面。
a = np.asarray(card.convert("RGB")).astype(int)
white = (a.min(axis=2) > 185)
m = Image.fromarray(np.where(white, 255, 0).astype("uint8"), "L").copy()
box = (130, 330, 380, 640)  # 只在拳頭附近找
clip = Image.new("L", m.size, 0); clip.paste(m.crop(box), box[:2])
ImageDraw.floodfill(clip, (250, 450), 128)
fist = Image.fromarray(np.where(np.asarray(clip) == 128, 255, 0).astype("uint8"), "L").filter(ImageFilter.MaxFilter(25)).filter(ImageFilter.GaussianBlur(1))

out = card.copy()
out.alpha_composite(star, (CX - star.width // 2, CY - star.height // 2))
out.paste(card, (0, 0), fist)  # 拳頭蓋回星星上
out = out.convert("RGB").resize((600, round(out.height * 600 / out.width)), Image.LANCZOS)
out.save(os.path.join(root, "assets", "cards", "captain.webp"), quality=84, method=6)
print("captain card", out.size)
