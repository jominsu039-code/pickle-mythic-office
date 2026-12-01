#!/usr/bin/env python3
"""qa/portraits.py — 3D 아트토이 초상화를 PNG(투명) → webp 로 뽑는다."""
import json, os, signal, subprocess, sys, time
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "qa"))
from shot import serve, BASE, CHROME  # noqa: E402

OUT = ROOT / "v3" / "img"

AGENTS = [
    ("chairman", 0), ("raphael", 0), ("sudaeng", 0), ("mother", 0), ("brother", 0),
    ("pally", 0), ("pally", 1), ("pally", 2), ("pally", 3), ("pally", 4), ("pally", 5),
    ("haq", 0), ("haq", 1), ("haq", 2), ("haq", 3), ("haq", 4),
    ("cue", 0), ("cue", 1), ("cue", 2),
    ("buoy", 0), ("keyring", 0),
]


def main():
    srv = serve()
    time.sleep(1.0)
    OUT.mkdir(parents=True, exist_ok=True)
    raws = ROOT / "qa" / "portrait_raw"
    raws.mkdir(exist_ok=True)
    try:
        with sync_playwright() as p:
            b = p.chromium.launch(executable_path=CHROME, headless=True,
                                  args=["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader",
                                        "--enable-unsafe-swiftshader", "--disable-gpu-sandbox"])
            pg = b.new_page(viewport={"width": 512, "height": 640}, device_scale_factor=1)
            pg.goto(f"{BASE}/qa/portrait.html", wait_until="networkidle")
            pg.wait_for_function("window.__ready === true", timeout=60000)
            pg.add_style_tag(content="html,body{background:transparent !important}")
            for i, (fig, inst) in enumerate(AGENTS):
                pg.evaluate("([t, n]) => window.__setFigure(t, n)", [fig, inst])
                name = f"{fig}{inst or ''}"
                pg.screenshot(path=str(raws / f"{name}.png"), omit_background=True, timeout=120000)
                print("shot", name)
            b.close()
    finally:
        srv.send_signal(signal.SIGTERM)

    # 후처리: 여백 트림 → 리사이즈 → webp
    from PIL import Image
    for fig, inst in AGENTS:
        name = f"{fig}{inst or ''}"
        src = raws / f"{name}.png"
        im = Image.open(src).convert("RGBA")
        bbox = im.getbbox()
        if bbox:
            im = im.crop(bbox)
        # 정사각 여백 추가 후 384 폭으로
        w, h = im.size
        pad = int(max(w, h) * 0.08)
        canvas = Image.new("RGBA", (w + pad * 2, h + pad * 2), (0, 0, 0, 0))
        canvas.paste(im, (pad, pad), im)
        scale = 360 / canvas.width
        canvas = canvas.resize((int(canvas.width * scale), int(canvas.height * scale)), Image.LANCZOS)
        canvas.save(OUT / f"{name}.webp", "WEBP", quality=88, method=6)
        print("webp", name, canvas.size)


if __name__ == "__main__":
    main()
