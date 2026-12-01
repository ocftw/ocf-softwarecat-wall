# 把封閉怪獸身上的三塊鎖頭裝甲拆成獨立圖層，給大戰動畫用（鍵盤手攻擊時裝甲掉落）。
# 輸入：assets/cutouts/boss.webp（tools/cutout-cards.py 產生）
# 輸出：assets/boss/boss-base.webp（裝甲拆掉後的身體，凹槽平塗身體紫色）、lockL/lockR/lockC.webp
#       並印出每塊裝甲在身體圖上的位置（左、上、右、下，比例），填進 js/battle.js 的 LOCKS
# 需要 opencv-python。用法：python3 tools/boss-locks.py
import os, numpy as np, cv2
from PIL import Image
root = os.path.join(os.path.dirname(__file__), "..")
src = os.path.join(root, "assets", "cutouts", "boss.webp")
out = os.path.join(root, "assets", "boss")
os.makedirs(out, exist_ok=True)
OUT_W = 800  # 輸出寬度（畫面上最大約 470px，留兩倍給高解析螢幕）
im = np.array(Image.open(src).convert("RGBA"))
H, W = im.shape[:2]
sc = W / 700
boxes = {"lockL": (150, 225, 250, 330), "lockR": (425, 235, 530, 340), "lockC": (268, 300, 418, 448)}
rgb = im[..., :3].astype(int)
mx, mn = rgb.max(2), rgb.min(2)
metal = ((mx - mn) < 40) & (mx > 110)
base_mask = np.zeros((H, W), np.uint8)
cores = []
for name, b in boxes.items():
    x0, y0, x1, y1 = [int(v * sc) for v in b]
    m = np.zeros((H, W), np.uint8)
    m[y0:y1, x0:x1] = metal[y0:y1, x0:x1]
    # 框內所有夠大的金屬色塊取凸包（含鎖頭的鎖扣），再往外擴到黑色外框
    n, lab, st, _ = cv2.connectedComponentsWithStats(m)
    big = [i for i in range(1, n) if st[i, cv2.CC_STAT_AREA] > 150]
    m = np.isin(lab, big).astype(np.uint8) * 255
    pts = cv2.findNonZero(m); hull = cv2.convexHull(pts)
    m = np.zeros_like(m); cv2.fillPoly(m, [hull], 255)
    core = m.copy()
    m = cv2.dilate(m, np.ones((15, 15), np.uint8))
    cores.append(core)
    piece = im.copy(); piece[..., 3] = np.minimum(piece[..., 3], m)
    ys, xs = np.nonzero(m)
    bb = (xs.min(), ys.min(), xs.max() + 1, ys.max() + 1)
    pc = Image.fromarray(piece).crop(bb)
    pc = pc.resize((round(pc.width * OUT_W / W), round(pc.height * OUT_W / W)), Image.LANCZOS)
    pc.save(f"{out}/{name}.webp", quality=88, method=6)
    print(name, [round(v / W, 4) if i % 2 == 0 else round(v / H, 4) for i, v in enumerate(bb)])
    base_mask |= m
# 拆掉裝甲後露出的凹槽：平塗身體紫色，內縮一圈畫深紫色框
ring = cv2.dilate(base_mask, np.ones((31, 31), np.uint8)) & ~base_mask
rp = rgb[ring > 0]; rp = rp[(rp.max(1) > 60) & (rp[:, 2] > rp[:, 1] + 30)]
body = np.median(rp, 0).astype(np.uint8); print("body", body)
base = im.copy()
base[base_mask > 0, :3] = body
dark = np.array([40, 22, 60], np.uint8)
for c in cores:
    e = cv2.erode(c, np.ones((9, 9), np.uint8))
    edge = e & ~cv2.erode(e, np.ones((9, 9), np.uint8))
    base[edge > 0, :3] = dark
    inner = cv2.erode(e, np.ones((9, 9), np.uint8))
    sh = inner & ~cv2.erode(inner, np.ones((7, 7), np.uint8))
    base[(sh > 0), :3] = (body.astype(int) * 0.75).astype(np.uint8)
bi = Image.fromarray(base)
bi.resize((OUT_W, round(H * OUT_W / W)), Image.LANCZOS).save(f"{out}/boss-base.webp", quality=86, method=6)
