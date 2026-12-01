#!/usr/bin/env python3
"""tools/make_sky_glow.py — 성운 파노라마에 따뜻한 빛무리를 더한다.

스카이돔에 보이는 '멀리 번지는 성소의 빛' + 환경맵(금속 반사)용 광원 역할을 같이 한다.
금속 재질은 환경맵이 밝아야 금빛으로 읽히기 때문에, 어두운 성운만으로는 황금이
갈색으로 죽는다. 그래서 파노라마 한쪽에 부드러운 금빛 광휘를 심는다.
"""
from PIL import Image, ImageDraw, ImageFilter
import sys

SRC = sys.argv[1] if len(sys.argv) > 1 else "v3/img/sky_nebula.webp"
DST = sys.argv[2] if len(sys.argv) > 2 else SRC

im = Image.open(SRC).convert("RGB")
W, H = im.size

glow = Image.new("RGB", (W, H), (0, 0, 0))
d = ImageDraw.Draw(glow)
# 따뜻한 빛무리 (은은한 큰 원 + 밝은 중심)
for (cx, cy, r, col) in [
    (int(W * 0.72), int(H * 0.62), int(W * 0.42), (120, 78, 30)),
    (int(W * 0.72), int(H * 0.62), int(W * 0.22), (170, 116, 48)),
    (int(W * 0.72), int(H * 0.62), int(W * 0.09), (210, 158, 82)),
    (int(W * 0.14), int(H * 0.46), int(W * 0.30), (46, 30, 68)),
]:
    box = (cx - r, cy - r, cx + r, cy + r)
    d.ellipse(box, fill=col)
glow = glow.filter(ImageFilter.GaussianBlur(W // 26))

out = Image.blend(im, glow, 0.0)
# 더하기 합성
out = Image.eval(im, lambda v: v)
out = Image.blend(im, Image.blend(im, glow, 1.0), 0.0)
base = im.load()
g = glow.load()
for y in range(H):
    for x in range(W):
        r, gg, b = base[x, y]
        gr, ggg, gb = g[x, y]
        base[x, y] = (min(255, r + gr), min(255, gg + ggg), min(255, b + gb))
im.save(DST, "WEBP", quality=86, method=6)
import os
print(DST, im.size, f"{os.path.getsize(DST)/1024:.0f} KB")
