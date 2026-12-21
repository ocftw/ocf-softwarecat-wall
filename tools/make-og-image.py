"""產生社群分享預覽圖 assets/og-image.png（1200×630）。
開源隊長放在正中央：Slack、Discord、LINE 等小卡片會把圖裁成置中的正方形，角色仍能完整出現。"""
import math
from PIL import Image, ImageDraw, ImageFilter
W, H, S = 1200, 630, 2           # 先畫 2 倍再縮小，邊緣比較平滑
w, h = W * S, H * S
NAVY = (15, 25, 35)
bg = Image.new('RGB', (w, h), NAVY)
# 中央微亮的紫色光暈
glow = Image.new('L', (w, h), 0)
ImageDraw.Draw(glow).ellipse((w/2-700*S/2, h/2-520*S/2, w/2+700*S/2, h/2+520*S/2), fill=110)
glow = glow.filter(ImageFilter.GaussianBlur(160 * S))
bg = Image.composite(Image.new('RGB', (w, h), (45, 38, 120)), bg, glow)
# 放射光束（OCF 紫）
cx, cy = w / 2, h * 0.48
rays = Image.new('L', (w, h), 0); d = ImageDraw.Draw(rays)
for ang, spread in [(-160, 5), (-128, 4), (-62, 4.5), (-25, 6), (8, 4), (152, 5), (190, 4.5), (35, 3.5), (128, 3.5)]:
    a1, a2 = math.radians(ang - spread), math.radians(ang + spread)
    R = 2000 * S
    d.polygon([(cx, cy), (cx + R*math.cos(a1), cy + R*math.sin(a1)), (cx + R*math.cos(a2), cy + R*math.sin(a2))], fill=255)
# 光束越外圈越淡出，中心被角色擋住
fade = Image.new('L', (w, h), 0)
fd = ImageDraw.Draw(fade)
for r in range(0, 1400 * S, 8 * S):
    v = int(255 * min(1, r / (260 * S)) * max(0, 1 - r / (1150 * S)))
    fd.ellipse((cx - (1400*S - r), cy - (1400*S - r), cx + (1400*S - r), cy + (1400*S - r)), fill=int(255 * min(1, (1400*S - r) / (260*S)) * max(0, 1 - (1400*S - r) / (1150*S))))
rays = Image.composite(rays, Image.new('L', (w, h), 0), fade).filter(ImageFilter.GaussianBlur(3 * S))
purple = Image.new('RGB', (w, h), (100, 80, 220))
bg = Image.composite(purple, bg, rays.point(lambda v: int(v * 0.85)))
# 兩條淺藍弧線
arc = Image.new('L', (w, h), 0); ad = ImageDraw.Draw(arc)
ad.arc((-500*S, -900*S, 900*S, 180*S), 150, 205, fill=255, width=9*S)
ad.arc((150*S, 380*S, 2100*S, 1500*S), 205, 300, fill=255, width=9*S)
arc = arc.filter(ImageFilter.GaussianBlur(2 * S))
bg = Image.composite(Image.new('RGB', (w, h), (215, 220, 240)), bg, arc.point(lambda v: int(v * .75)))
bg = bg.resize((W, H), Image.LANCZOS).convert('RGBA')
# 角色置中
cat = Image.open('assets/cutouts/captain.webp').convert('RGBA')
ch = 560; cw = round(cat.width * ch / cat.height)
cat = cat.resize((cw, ch), Image.LANCZOS)
shadow = Image.new('RGBA', bg.size, (0, 0, 0, 0))
ImageDraw.Draw(shadow).ellipse((W/2 - 230, 560, W/2 + 230, 612), fill=(0, 0, 0, 110))
bg.alpha_composite(shadow.filter(ImageFilter.GaussianBlur(10)))
bg.alpha_composite(cat, (round(W/2 - cw/2 - 8), 40))
bg.convert('RGB').save('assets/og-image.png', optimize=True)
print('saved', cw, ch)
