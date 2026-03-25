"""
Generate PromptVault PNG icons using only Python stdlib (no Pillow required).
Creates a purple vault/shield shape with a lightning bolt inside.
Sizes: 16x16, 48x48, 128x128
"""

import struct
import zlib
import math
import os

# ── Colour palette ──────────────────────────────────────────
BG_TRANSPARENT = (0,   0,   0,   0)
PURPLE_DARK    = (44,  22,  98,  255)   # outer glow / shadow
PURPLE_MID     = (80,  50, 180,  255)   # shield fill
PURPLE_LIGHT   = (108, 92, 231, 255)    # accent
TEAL           = (0,  206, 201, 255)    # bolt colour
WHITE          = (255, 255, 255, 255)


# ── PNG writer (stdlib only) ─────────────────────────────────
def _png_chunk(chunk_type: bytes, data: bytes) -> bytes:
    c = chunk_type + data
    return struct.pack('>I', len(data)) + c + struct.pack('>I', zlib.crc32(c) & 0xFFFFFFFF)


def write_png(path: str, width: int, height: int, pixels):
    """
    pixels: flat list of (R, G, B, A) tuples, row-major (top-left to bottom-right)
    """
    raw = bytearray()
    for y in range(height):
        raw.append(0)  # filter byte: None
        for x in range(width):
            r, g, b, a = pixels[y * width + x]
            raw.extend([r, g, b, a])

    ihdr_data = struct.pack('>IIBBBBB', width, height, 8, 6, 0, 0, 0)
    idat_data = zlib.compress(bytes(raw), 9)

    with open(path, 'wb') as f:
        f.write(b'\x89PNG\r\n\x1a\n')
        f.write(_png_chunk(b'IHDR', ihdr_data))
        f.write(_png_chunk(b'IDAT', idat_data))
        f.write(_png_chunk(b'IEND', b''))


# ── Drawing helpers ──────────────────────────────────────────
def lerp_color(c1, c2, t):
    return tuple(int(a + (b - a) * t) for a, b in zip(c1, c2))


def blend(dst, src):
    """Alpha-composite src over dst (both RGBA tuples)."""
    sa = src[3] / 255.0
    da = dst[3] / 255.0
    out_a = sa + da * (1 - sa)
    if out_a == 0:
        return (0, 0, 0, 0)
    def ch(s, d):
        return int((s * sa + d * da * (1 - sa)) / out_a)
    return (ch(src[0], dst[0]), ch(src[1], dst[1]), ch(src[2], dst[2]), int(out_a * 255))


def distance(x1, y1, x2, y2):
    return math.sqrt((x2 - x1) ** 2 + (y2 - y1) ** 2)


def point_in_shield(px, py, cx, cy, r):
    """
    Checks if (px, py) is inside a shield shape centred at (cx, cy) with
    approximate radius r.  Shield = rounded-top rectangle + triangle bottom.
    Returns float 0..1 as coverage (1 = fully inside, smooth AA edge).
    """
    nx = (px - cx) / r
    ny = (py - cy) / r

    # Top half: circle-ish
    if ny < 0.1:
        d = math.sqrt(nx * nx + ny * ny)
        inside = 1.05 - d
    else:
        # Bottom half: tapers to a point
        taper = 1.0 - ny * 0.95
        half_w = max(taper, 0)
        dx = abs(nx)
        # Blend between rectangle and taper
        inside_x = half_w - dx + 0.05
        inside_y = 1.1 - ny
        inside = min(inside_x, inside_y)

    return max(0.0, min(1.0, inside * 6))


def point_in_bolt(px, py, cx, cy, r):
    """
    Lightning bolt (⚡) as a polygon, returns coverage 0..1.
    Bolt polygon defined in normalised (-1..1) coords, scaled by r*0.45.
    """
    s = r * 0.46
    # Bolt polygon (normalised):  top-right slant → midpoint → bottom tip
    poly = [
        ( 0.25, -0.90),
        (-0.05, -0.05),
        ( 0.28, -0.05),
        (-0.25,  0.90),
        ( 0.05,  0.05),
        (-0.28,  0.05),
    ]
    pts = [(cx + x * s, cy + y * s) for x, y in poly]
    return 1.0 if _point_in_polygon(px, py, pts) else 0.0


def _point_in_polygon(px, py, poly):
    n = len(poly)
    inside = False
    j = n - 1
    for i in range(n):
        xi, yi = poly[i]
        xj, yj = poly[j]
        if ((yi > py) != (yj > py)) and (px < (xj - xi) * (py - yi) / (yj - yi + 1e-9) + xi):
            inside = not inside
        j = i
    return inside


# ── Icon renderer ─────────────────────────────────────────────
def render_icon(size: int) -> list:
    pixels = [BG_TRANSPARENT] * (size * size)
    cx = size / 2.0
    cy = size / 2.0 - size * 0.04   # slightly above centre
    r  = size * 0.42

    for y in range(size):
        for x in range(size):
            px, py = x + 0.5, y + 0.5
            idx = y * size + x

            # ── Shield background (gradient: dark purple → accent purple) ──
            shield_cov = point_in_shield(px, py, cx, cy, r)
            if shield_cov > 0:
                # Vertical gradient
                t = max(0.0, min(1.0, (py - (cy - r)) / (2 * r)))
                base = lerp_color(PURPLE_LIGHT, PURPLE_DARK, t)
                base = (base[0], base[1], base[2], int(255 * shield_cov))
                pixels[idx] = blend(pixels[idx], base)

            # ── Subtle inner highlight (top-left rim) ──
            if shield_cov > 0:
                rim_cx = cx - r * 0.15
                rim_cy = cy - r * 0.35
                rim_r  = r * 0.70
                d = distance(px, py, rim_cx, rim_cy)
                rim_cov = max(0.0, 1.0 - abs(d - rim_r) / max(1.0, r * 0.07))
                rim_cov *= shield_cov * 0.35
                if rim_cov > 0:
                    rim_color = (200, 180, 255, int(255 * rim_cov))
                    pixels[idx] = blend(pixels[idx], rim_color)

            # ── Lightning bolt ──
            bolt_cov = point_in_bolt(px, py, cx, cy + size * 0.03, r)
            if bolt_cov > 0 and shield_cov > 0:
                bolt_color = (TEAL[0], TEAL[1], TEAL[2], int(255 * bolt_cov * shield_cov))
                pixels[idx] = blend(pixels[idx], bolt_color)

    return pixels


# ── Main ──────────────────────────────────────────────────────
if __name__ == '__main__':
    script_dir = os.path.dirname(os.path.abspath(__file__))
    icons_dir  = os.path.join(script_dir, 'icons')
    os.makedirs(icons_dir, exist_ok=True)

    for size in (16, 48, 128):
        pixels = render_icon(size)
        out    = os.path.join(icons_dir, f'icon{size}.png')
        write_png(out, size, size, pixels)
        print(f'Generated {out}  ({size}×{size})')

    print('All icons generated successfully.')
