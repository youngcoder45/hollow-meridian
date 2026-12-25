#!/usr/bin/env python3
"""Verify compact sprite sheet dimensions, frame counts and asset references."""
import re
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
errors = []


def fail(msg):
    errors.append(msg)


manifest = (ROOT / "js" / "sprite-manifest.js").read_text(encoding="utf-8")
sheet_re = re.compile(
    r"(\w+):\s*\{\s*url:\s*'([^']+)',\s*frames:\s*(\d+),\s*fw:\s*(\d+),\s*fh:\s*(\d+)"
)
sheets = sheet_re.findall(manifest)
if not sheets:
    fail("No sprite sheets found in js/sprite-manifest.js")

for name, url, frames, fw, fh in sheets:
    frames, fw, fh = int(frames), int(fw), int(fh)
    path = ROOT / url
    if not path.exists():
        fail(f"{name}: missing {url}")
        continue
    im = Image.open(path).convert("RGBA")
    expected = (frames * fw, fh)
    if im.size != expected:
        fail(f"{name}: size {im.size} != expected {expected}")
    blank = []
    for i in range(frames):
        cell = im.crop((i * fw, 0, (i + 1) * fw, fh))
        if cell.getchannel("A").getbbox() is None:
            blank.append(i)
    if blank:
        fail(f"{name}: blank frames {blank}")
    size_kb = path.stat().st_size / 1024
    print(f"ok - {name}: {frames} frames of {fw}x{fh}, {size_kb:.1f} KB")

portrait_re = re.compile(r"(\w+):\s*'(assets/sprites/portrait_\w+\.webp)'")
portraits = portrait_re.findall(manifest)
if not portraits:
    fail("No portraits found in js/sprite-manifest.js")
for name, url in portraits:
    path = ROOT / url
    if not path.exists():
        fail(f"portrait {name}: missing {url}")
        continue
    im = Image.open(path)
    if im.size != (256, 256):
        fail(f"portrait {name}: size {im.size} != (256, 256)")
    print(f"ok - portrait {name}: {im.size[0]}x{im.size[1]}")

# Every asset path referenced by runtime files must exist.
asset_re = re.compile(r"assets/[A-Za-z0-9_./-]+\.(?:png|webp|jpg|jpeg|gif|svg|wav|ogg|mp3)")
for rel in ["index.html", "css/style.css", *[f"js/{p.name}" for p in (ROOT / "js").glob("*.js")]]:
    text = (ROOT / rel).read_text(encoding="utf-8")
    for m in asset_re.findall(text):
        if not (ROOT / m).exists():
            fail(f"{rel}: missing asset {m}")

if errors:
    print(f"FAIL ({len(errors)})")
    for e in errors:
        print(" - " + e)
    sys.exit(1)
print("All asset checks passed.")
