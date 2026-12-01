#!/usr/bin/env python3
"""tools/make_sky.py — 생성한 성운 파노라마 → 스카이돔·환경맵 텍스처.

· 2:1 등장방형 유지, 2048×1024 리샘플
· 좌우 이음매 제거(양 끝에 같은 혼합 밴드)
· 톤: 살짝 어둡게 + 채도 보정
· 한쪽에 은은한 금빛 광휘 — 스카이돔의 '성소가 번지는 빛'이자
  금속 재질이 금빛으로 반사되게 하는 환경맵 광원
· webp 경량화
"""
from PIL import Image, ImageDraw, ImageFilter, ImageEnhance
import os, sys

SRC = sys.argv[1] if len(sys.argv) > 1 else "raw_sky3.png"
DST = sys.argv[2] if len(sys.argv) > 2 else "v3/img/sky_nebula.webp"

im = Image.open(SRC).convert("RGB")
W, H = 2048, 1024
im = im.resize((W, H), Image.LANCZOS)

# 좌우 이음매 감추기
k = 40
band = Image.blend(im.crop((0, 0, k, H)), im.crop((W - k, 0, W, H)), 0.5)
im.paste(band, (0, 0))
im.paste(band, (W - k, 0))

# 톤
im = ImageEnhance.Brightness(im).enhance(0.95)
im = ImageEnhance.Contrast(im).enhance(1.08)
im = ImageEnhance.Color(im).enhance(1.12)

# 은은한 금빛 광휘 (더하기)
glow = Image.new("RGB", (W, H), (0, 0, 0))
d = ImageDraw.Draw(glow)
cx, cy = int(W * 0.70), int(H * 0.60)
for (r, col) in [
    (int(W * 0.34), (16, 10, 4)),
    (int(W * 0.19), (24, 15, 6)),
    (int(W * 0.09), (34, 22, 9)),
    (int(W * 0.035), (48, 32, 14)),
]:
    d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=col)
glow = glow.filter(ImageFilter.GaussianBlur(W // 22))

px = im.load()
g = glow.load()
for y in range(H):
    row_px = [px[x, y] for x in range(W)]
    row_g = [g[x, y] for x in range(W)]
    for x in range(W):
        r, gg, b = row_px[x]
        gr, ggg, gb = row_g[x]
        px[x, y] = (min(255, r + gr), min(255, gg + ggg), min(255, b + gb))

im.save(DST, "WEBP", quality=86, method=6)
print(DST, im.size, f"{os.path.getsize(DST)/1024:.0f} KB")
