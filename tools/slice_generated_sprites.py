#!/usr/bin/env python3
"""Slice newly generated 16-bit sprite sheets into transparent WebP strips.
Uses ImageMagick (`convert`) for JPEG decoding & WebP encoding so no PIL
dependency is required. Handles chroma-key removal of #FF00FF magenta with
smooth anti-alias alpha feathering & magenta edge despill, uniform cell height
(320px), and consistent feet-baseline alignment.
"""
import subprocess
from pathlib import Path
from collections import deque

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "src" / "assets" / "images"
OUT = ROOT / "assets" / "sprites"

def load_rgb(path):
    raw = subprocess.check_output(['convert', str(path), '-depth', '8', 'rgb:-'])
    ident = subprocess.check_output(['identify', '-format', '%w %h', str(path)]).decode().strip()
    w, h = map(int, ident.split())
    return bytearray(raw), w, h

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

def crop_tight(rgba, w, h, box, keep_largest=False):
    """Extract box (x0,y0,x1,y1), optionally stripping tiny neighbor fragments."""
    x0, y0, x1, y1 = [max(0, int(v)) for v in box]
    x1 = min(w, x1); y1 = min(h, y1)
    cw, ch = x1 - x0, y1 - y0
    buf = bytearray(cw * ch * 4)
    for y in range(ch):
        src_row = ((y0 + y) * w + x0) * 4
        dst_row = y * cw * 4
        buf[dst_row:dst_row + cw * 4] = rgba[src_row:src_row + cw * 4]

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

def save_strip_webp(out_name, frames_data, out_h=320, foot_pad=10, quality=90):
    """Compose uniformly-sized cells aligned by feet baseline & horizontal center."""
    # Scale every frame uniformly relative to the tallest frame in the strip
    max_raw_h = max(fh for _, _, fh in frames_data)
    target_char_h = out_h - foot_pad * 2
    scale = target_char_h / max_raw_h

    scaled = []
    max_sw = 0
    for buf, fw, fh in frames_data:
        sw = max(1, round(fw * scale))
        sh = max(1, round(fh * scale))
        # Nearest-neighbor crisp resize via ImageMagick for pixel art!
        p = subprocess.Popen(
            ['convert', '-size', f'{fw}x{fh}', '-depth', '8', 'rgba:-',
             '-filter', 'point', '-resize', f'{sw}x{sh}!', '-depth', '8', 'rgba:-'],
            stdin=subprocess.PIPE, stdout=subprocess.PIPE
        )
        sbuf, _ = p.communicate(bytes(buf))
        scaled.append((sbuf, sw, sh))
        if sw > max_sw:
            max_sw = sw

    # Uniform cell width with clean side padding
    cell_w = max_sw + 16
    cell_h = out_h
    n = len(scaled)
    total_w = cell_w * n
    canvas = bytearray(total_w * cell_h * 4)

    for idx, (sbuf, sw, sh) in enumerate(scaled):
        ox = idx * cell_w + (cell_w - sw) // 2
        oy = cell_h - foot_pad - sh
        if oy < 0: oy = 0
        for y in range(sh):
            if oy + y >= cell_h: continue
            sr = y * sw * 4
            dr = ((oy + y) * total_w + ox) * 4
            canvas[dr:dr + sw * 4] = sbuf[sr:sr + sw * 4]

    out_path = OUT / f'{out_name}.webp'
    p = subprocess.Popen(
        ['convert', '-size', f'{total_w}x{cell_h}', '-depth', '8', 'rgba:-',
         '-quality', str(quality), '-define', 'webp:alpha-quality=100', str(out_path)],
        stdin=subprocess.PIPE
    )
    p.communicate(bytes(canvas))
    size_kb = out_path.stat().st_size / 1024
    print(f"WROTE {out_name}.webp: {n} frames of {cell_w}x{cell_h} (sheet {total_w}x{cell_h}, {size_kb:.1f} KB)")
    return n, cell_w, cell_h

def main():
    OUT.mkdir(parents=True, exist_ok=True)
    results = {}

    # 1. Hero Attack (6 crisp poses: windup, overhead, lunge slash, thrust follow-through, low crouch, ready)
    raw, w, h = load_rgb(SRC / 'hero_attack_sheet_1797765148034.jpg')
    rgba = build_rgba(raw, w, h)
    results['hero_attack'] = save_strip_webp('hero_attack', [
        crop_tight(rgba, w, h, (15, 4, 290, 386), True),     # 0: crouch windup
        crop_tight(rgba, w, h, (335, 4, 595, 386), True),    # 1: overhead raise
        crop_tight(rgba, w, h, (615, 4, 938, 386), True),    # 2: slashing arc
        crop_tight(rgba, w, h, (8, 390, 598, 768), True),    # 3: extended lunge
        crop_tight(rgba, w, h, (740, 390, 1105, 768), True), # 4: low recovery
        crop_tight(rgba, w, h, (1120, 390, 1362, 768), True) # 5: ready stance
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
    ])

    # 4. Hook-Spear Lancer (idle, coil windup, thrust lunge, recovery)
    raw, w, h = load_rgb(SRC / 'lancer_sprite_sheet_1797765151533.jpg')
    rgba = build_rgba(raw, w, h)
    results['lancer'] = save_strip_webp('lancer', [
        crop_tight(rgba, w, h, (6, 20, 348, 392), True),      # 0: idle
        crop_tight(rgba, w, h, (345, 20, 714, 392), True),    # 1: coil windup
        crop_tight(rgba, w, h, (715, 20, 1360, 392), True),   # 2: extended thrust lunge
        crop_tight(rgba, w, h, (992, 400, 1372, 766), True),  # 3: recovery
    ])

    # 5. Matsuri, the Lantern Duelist (top row: idle, windup, fiery slash, Phase-2 raise)
    raw, w, h = load_rgb(SRC / 'boss_matsuri_sheet_1797765152915.jpg')
    rgba = build_rgba(raw, w, h)
    results['boss_matsuri'] = save_strip_webp('boss_matsuri', [
        crop_tight(rgba, w, h, (8, 4, 348, 386), True),       # 0: idle w/ lantern
        crop_tight(rgba, w, h, (349, 4, 704, 386), True),     # 1: high windup
        crop_tight(rgba, w, h, (705, 4, 1096, 386), True),    # 2: fiery-gold slash
        crop_tight(rgba, w, h, (1097, 4, 1374, 386), True),   # 3: Phase-2 ember lantern raise
    ])

    # 6. Hollow Reaver (clean windup cleaver pose from upper-middle-left)
    raw, w, h = load_rgb(SRC / 'reaver_sprite_sheet_1797765151525.jpg')
    rgba = build_rgba(raw, w, h)
    results['reaver_heavy'] = save_strip_webp('reaver_heavy', [
        crop_tight(rgba, w, h, (370, 0, 680, 560), True),     # 0: massive odachi overhead windup
    ])

    print("MANIFEST:", results)

if __name__ == '__main__':
    main()
