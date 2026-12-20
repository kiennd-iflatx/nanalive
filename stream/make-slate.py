# Draws stream/slate.png (1920x1080): the stand-by picture shown while the camera restarts. `python3 stream/make-slate.py`
from PIL import Image, ImageDraw, ImageFilter, ImageFont
import math
W, H = 1920, 1080
img = Image.new('RGB', (W, H))
px = img.load()
for y in range(H):
    for x in range(W):
        d = math.hypot((x - W * 0.5) / W, (y - H * 0.62) / H * 1.4)
        t = min(1, d * 1.6)
        px[x, y] = (int(74 - 58 * t), int(46 - 36 * t), int(26 - 20 * t))
glow = Image.new('RGB', (W, H), (0, 0, 0))
g = ImageDraw.Draw(glow)
cx, cy = W // 2, 330
g.ellipse((cx - 260, cy - 260, cx + 260, cy + 260), fill=(150, 80, 20))
glow = glow.filter(ImageFilter.GaussianBlur(120))
img = Image.composite(img, img, Image.new('L', (W, H), 255))
from PIL import ImageChops
img = ImageChops.add(img, glow)
d = ImageDraw.Draw(img)
d.rounded_rectangle((cx - 34, cy + 20, cx + 34, cy + 230), 10, fill=(244, 232, 205))      # candle
d.rounded_rectangle((cx - 34, cy + 20, cx - 12, cy + 230), 10, fill=(255, 246, 225))
d.rounded_rectangle((cx - 110, cy + 226, cx + 110, cy + 250), 12, fill=(120, 78, 40))     # dish
d.line((cx, cy + 20, cx, cy - 2), fill=(40, 28, 20), width=5)                              # wick
d.ellipse((cx - 22, cy - 80, cx + 22, cy + 14), fill=(255, 170, 40))                       # flame
d.ellipse((cx - 12, cy - 56, cx + 12, cy + 10), fill=(255, 226, 120))
f1 = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 60)
f2 = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 38)
def center(t, y, f, fill):
    w = d.textlength(t, font=f); d.text(((W - w) / 2, y), t, font=f, fill=fill)
center("Oops, the power went out at Nana's house…", 640, f1, (255, 226, 176))
center('She will be right back, hang on a moment!', 740, f2, (230, 190, 140))
img.save('stream/slate.png')
