#!/usr/bin/env python3
"""Slice newly generated 16-bit sprite sheets into transparent WebP strips.
Uses Pillow for JPEG decoding & WebP encoding. Handles chroma-key removal of #FF00FF magenta with
smooth anti-alias alpha feathering & magenta edge despill, uniform cell height
(320px), and consistent feet-baseline alignment.
"""
from pathlib import Path
from collections import deque

from PIL import Image, ImageDraw, ImageChops

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "src" / "assets" / "images"

def load_rgb(path):
    with Image.open(path) as image:
        rgb = image.convert("RGB")
    return rgb.tobytes(), rgb.width, rgb.height

def key_alpha(r, g, b):
    """Returns (r, g, b, a) with clean magenta chroma-key & edge despill."""
    # Magenta-ness score: high R and B, low G
    mg = min(r, b) - g
    if mg > 105 and r > 155 and b > 145:
        return (0, 0, 0, 0)
    if mg > 50 and r > 120 and b > 110:
        # Soft feather on compressed JPEG magenta edges + despill
        t = (mg - 50) / 55.0
        a = int(max(0, min(255, (1.0 - t) * 255)))
        if a == 0:
            return (0, 0, 0, 0)
        # Clamp excess magenta toward luminance to eliminate pink fringe
        lum = int(0.299 * r + 0.587 * g + 0.114 * b)
        r = int(r * (1 - t) + lum * t)
        b = int(b * (1 - t) + lum * t)
        return (r, g, b, a)
    # Slight despill on near-edge dark magenta tints
    if mg > 22 and g < 85:
        cap = g + 22
        if r > cap and b > cap:
            r = min(r, cap + 10)
            b = min(b, cap + 10)
    return (r, g, b, 255)

def build_rgba(raw, w, h):
    out = bytearray(w * h * 4)
    for i in range(w * h):
        si = i * 3
        di = i * 4
        r, g, b, a = key_alpha(raw[si], raw[si+1], raw[si+2])
        out[di] = r; out[di+1] = g; out[di+2] = b; out[di+3] = a
    return out

def crop_tight(rgba, w, h, box, keep_largest=False, clip=None):
    """Extract box (x0,y0,x1,y1), optionally stripping tiny neighbor fragments."""
    x0, y0, x1, y1 = [max(0, int(v)) for v in box]
    x1 = min(w, x1); y1 = min(h, y1)
    cw, ch = x1 - x0, y1 - y0
    buf = bytearray(cw * ch * 4)
    for y in range(ch):
        src_row = ((y0 + y) * w + x0) * 4
        dst_row = y * cw * 4
        buf[dst_row:dst_row + cw * 4] = rgba[src_row:src_row + cw * 4]

    if clip:
        mask = Image.new("L", (cw, ch))
        ImageDraw.Draw(mask).polygon([(x - x0, y - y0) for x, y in clip], fill=255)
        buf[3::4] = ImageChops.multiply(Image.frombytes("L", (cw, ch), bytes(buf[3::4])), mask).tobytes()

    if keep_largest:
        # Remove small stray fragments from neighboring frames along borders
        vis = bytearray(cw * ch)
        comps = []
        for idx in range(cw * ch):
            if vis[idx] or buf[idx * 4 + 3] == 0:
                continue
            q = deque([idx])
            vis[idx] = 1
            pixels = []
            while q:
                cur = q.popleft()
                pixels.append(cur)
                cx = cur % cw
                cy = cur // cw
                if cx > 0 and not vis[cur-1] and buf[(cur-1)*4+3] > 0:
                    vis[cur-1] = 1; q.append(cur-1)
                if cx + 1 < cw and not vis[cur+1] and buf[(cur+1)*4+3] > 0:
                    vis[cur+1] = 1; q.append(cur+1)
                if cy > 0 and not vis[cur-cw] and buf[(cur-cw)*4+3] > 0:
                    vis[cur-cw] = 1; q.append(cur-cw)
                if cy + 1 < ch and not vis[cur+cw] and buf[(cur+cw)*4+3] > 0:
                    vis[cur+cw] = 1; q.append(cur+cw)
            comps.append(pixels)
        if comps:
            max_len = max(len(c) for c in comps)
            for c in comps:
                # Keep main body plus substantial detached effects (slashes, weapon tips)
                if len(c) < max(450, max_len * 0.04):
                    for cur in c:
                        buf[cur * 4 + 3] = 0

    # Trim transparent margins
    minx, miny, maxx, maxy = cw, ch, -1, -1
    for y in range(ch):
        row = y * cw * 4
        for x in range(cw):
            if buf[row + x * 4 + 3] > 16:
                if x < minx: minx = x
                if x > maxx: maxx = x
                if y < miny: miny = y
                if y > maxy: maxy = y
    if maxx < minx:
        return bytearray(4), 1, 1
    tw = maxx - minx + 1
    th = maxy - miny + 1
    trimmed = bytearray(tw * th * 4)
    for y in range(th):
        sr = ((miny + y) * cw + minx) * 4
        dr = y * tw * 4
        trimmed[dr:dr + tw * 4] = buf[sr:sr + tw * 4]
    return trimmed, tw, th

def slice_generated(output):
    """Write the generated character art and return its manifest entries."""
    def save_strip_webp(name, frames, height=320, foot_pad=10, walk=False):
        scale = (height - foot_pad * 2) / max(fh for _, _, fh in frames)
        images = [
            Image.frombytes("RGBA", (fw, fh), bytes(pixels)).resize(
                (max(1, round(fw * scale)), max(1, round(fh * scale))),
                Image.Resampling.NEAREST,
            )
            for pixels, fw, fh in frames
        ]
        width = max(image.width for image in images) + 32
        strip = Image.new("RGBA", (width * len(images), height))
        for index, image in enumerate(images):
            strip.paste(image, (index * width + (width - image.width) // 2,
                                height - foot_pad - image.height))
        strip.save(output / f"{name}.webp", "WEBP", quality=90, method=6)
        if walk:
            # Offset the planted and lifted feet in opposite directions while keeping the torso intact.
            stand = images[0]
            split = round(stand.height * 0.76)
            walk_strip = Image.new("RGBA", (width * 6, height))
            for index, (stride, lift) in enumerate([(0, 0), (5, 5), (8, 2), (0, 0), (-5, 5), (-8, 2)]):
                width0, height0 = stand.size
                x = index * width + (width - width0) // 2
                y = height - foot_pad - height0 - lift // 2
                walk_strip.paste(stand.crop((0, 0, width0, split)), (x, y))
                for row in range(split, height0):
                    progress = (row - split) / max(1, height0 - split - 1)
                    for left, right, step in [(0, width0 // 2, -1), (width0 // 2, width0, 1)]:
                        walk_strip.paste(stand.crop((left, row, right, row + 1)),
                                         (x + left + round(stride * progress * step), y + row))
            walk_strip.save(output / f"{name}_walk.webp", "WEBP", quality=90, method=6)
            results[f"{name}_walk"] = {"frames": 6, "fw": width, "fh": height, "pixel": True}
        return {"frames": len(images), "fw": width, "fh": height, "pixel": True}

    results = {}

    # 1. Hero attack: windup, overhead, slash, lunge and recovery.
    raw, w, h = load_rgb(SRC / 'hero_attack_sheet_1797765148034.jpg')
    rgba = build_rgba(raw, w, h)
    results['hero_attack'] = save_strip_webp('hero_attack', [
        crop_tight(rgba, w, h, (15, 4, 290, 386), True),     # 0: crouch windup
        crop_tight(rgba, w, h, (335, 4, 595, 386), True),    # 1: overhead raise
        crop_tight(rgba, w, h, (615, 4, 938, 386), True),    # 2: slashing arc
        crop_tight(rgba, w, h, (8, 390, 598, 768), True),    # 3: extended lunge
        crop_tight(rgba, w, h, (740, 390, 1105, 768), True), # 4: low recovery
    ])

    # 2. Hero Combat Poses (guard/deflect, dodge dash, airborne hop, stagger)
    raw, w, h = load_rgb(SRC / 'hero_poses_sheet_1797765148656.jpg')
    rgba = build_rgba(raw, w, h)
    results['hero_poses'] = save_strip_webp('hero_poses', [
        crop_tight(rgba, w, h, (35, 110, 315, 620), True),    # 0: guard/deflect
        crop_tight(rgba, w, h, (365, 110, 690, 620), True),   # 1: dodge-step dash
        crop_tight(rgba, w, h, (725, 110, 1045, 620), True),  # 2: airborne hop
        crop_tight(rgba, w, h, (1075, 110, 1345, 620), True), # 3: posture stagger
    ])

    # 3. Ashen Footman (idle, windup, slash, recovery)
    raw, w, h = load_rgb(SRC / 'footman_sprite_sheet_1797765150453.jpg')
    rgba = build_rgba(raw, w, h)
    results['footman'] = save_strip_webp('footman', [
        crop_tight(rgba, w, h, (4, 30, 338, 720), True),      # 0: idle
        crop_tight(rgba, w, h, (339, 30, 682, 720), True),    # 1: windup
        crop_tight(rgba, w, h, (685, 30, 1068, 720), True),   # 2: slash
        crop_tight(rgba, w, h, (1064, 30, 1368, 720), True),  # 3: recovery
    ], walk=True)

    # 4. Hook-Spear Lancer (idle, coil windup, thrust lunge, recovery)
    raw, w, h = load_rgb(SRC / 'lancer_sprite_sheet_1797765151533.jpg')
    rgba = build_rgba(raw, w, h)
    results['lancer'] = save_strip_webp('lancer', [
        crop_tight(rgba, w, h, (6, 20, 348, 392), True),      # 0: idle
        crop_tight(rgba, w, h, (345, 20, 714, 392), True),    # 1: coil windup
        crop_tight(rgba, w, h, (715, 20, 1360, 392), True),   # 2: extended thrust lunge
        crop_tight(rgba, w, h, (992, 400, 1372, 766), True),  # 3: recovery
    ], walk=True)

    # 5. Matsuri, the Lantern Duelist (top row: idle, windup, fiery slash, Phase-2 raise)
    raw, w, h = load_rgb(SRC / 'boss_matsuri_sheet_1797765152915.jpg')
    rgba = build_rgba(raw, w, h)
    results['boss_matsuri'] = save_strip_webp('boss_matsuri', [
        crop_tight(rgba, w, h, (8, 4, 348, 386), True),       # 0: idle w/ lantern
        crop_tight(rgba, w, h, (349, 4, 704, 386), True),     # 1: high windup
        crop_tight(rgba, w, h, (705, 4, 1096, 386), True),    # 2: fiery-gold slash
        crop_tight(rgba, w, h, (1097, 4, 1374, 386), True,  # 3: Phase-2 ember lantern raise
                   [(1097, 4), (1374, 4), (1374, 276), (1292, 357), (1290, 386), (1097, 386)]),
        crop_tight(rgba, w, h, (360, 389, 704, 752), True), # 4: sweep windup
        crop_tight(rgba, w, h, (672, 389, 1044, 752), True),# 5: grab reach
    ], walk=True)

    # 6. Hollow Reaver (idle, overhead windup, cleave contact, planted recovery)
    raw, w, h = load_rgb(SRC / 'reaver_sprite_sheet_1797765151525.jpg')
    rgba = build_rgba(raw, w, h)
    results['reaver_heavy'] = save_strip_webp('reaver_heavy', [
        crop_tight(rgba, w, h, (4, 333, 367, 768), True,
                   [(4, 333), (63, 337), (165, 377), (185, 338), (207, 369), (224, 396),
                    (248, 418), (266, 420), (307, 446), (367, 447), (367, 767), (4, 767)]),
        crop_tight(rgba, w, h, (370, 0, 680, 560), True),
        crop_tight(rgba, w, h, (643, 384, 1070, 768), True,
                   [(643, 522), (756, 465), (797, 432), (817, 430), (844, 404),
                    (871, 384), (889, 422), (922, 390), (1070, 389), (1070, 767), (643, 767)]),
        crop_tight(rgba, w, h, (1071, 389, 1376, 768), True,
                   [(1071, 481), (1121, 438), (1172, 422), (1201, 398), (1215, 424),
                    (1250, 402), (1375, 410), (1375, 767), (1071, 767)]),
    ], walk=True)

    return results
