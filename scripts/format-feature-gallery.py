"""Frame the real 2x browser captures, preserving every source pixel."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

NAMES = ("models", "file-intelligence", "canvas-chart", "deep-research")
source = Path("raw-feature-screenshots")
dest = Path("feature-screenshots")
dest.mkdir(exist_ok=True)
for name in NAMES:
    with Image.open(source / f"{name}.png") as original:
        original.load()
        shot = original.convert("RGB")
    w, h = shot.size
    if not (500 <= w <= 2100 and 200 <= h <= 3600):
        raise ValueError(f"{name}: unexpected component size {w}x{h}")
    # A restrained jade-tinted matte with room for shadows. Do not round/mask
    # the screenshot itself, downsample it, crop it or overlay its text.
    pad = 64
    W, H = w + pad * 2, h + pad * 2
    matte = Image.new("RGB", (W, H))
    d = ImageDraw.Draw(matte)
    for y in range(H):
        t = y / max(1, H - 1)
        d.line((0, y, W, y), fill=(int(27 - 13*t), int(37 - 20*t), int(33 - 16*t)))
    shade = Image.new("RGBA", (W,H), (0,0,0,0))
    ImageDraw.Draw(shade).rectangle((pad-3,pad+8,pad+w+3,pad+h+13),fill=(0,0,0,145))
    matte = Image.alpha_composite(matte.convert("RGBA"), shade.filter(ImageFilter.GaussianBlur(19))).convert("RGB")
    draw = ImageDraw.Draw(matte)
    draw.rectangle((pad-2,pad-2,pad+w+1,pad+h+1),fill=(70,99,87))
    matte.paste(shot, (pad,pad))
    assert matte.crop((pad,pad,pad+w,pad+h)).tobytes() == shot.tobytes()
    matte.save(dest / f"{name}.png", optimize=True)
    print(f"{name}: preserved {w}x{h} capture; framed to {W}x{H}")
