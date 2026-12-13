"""Botanical textures for the coastal gardens and windward cypresses.

Generate individual leaves on woody forks at export time. The light comes from
above each stem, leaving shadowed interiors and visibly separated growing tips.
Coordinates are normalized to a single cell with a guard band for mipmapping.
"""

from math import cos, sin
from random import Random
import bpy
import numpy as np


def leaf_atlas(conifer=False):
    n = 208 if conifer else 192
    atlas = np.zeros((n * 2, n * 3, 4), dtype=np.float32)
    rand = Random(825 + int(conifer)).uniform
    for cell in range(6):
        tile = atlas[
            (cell // 3) * n : (cell // 3 + 1) * n, cell % 3 * n : (cell % 3 + 1) * n
        ]
        tile[:, :, :3] = (0.34, 0.41, 0.29)

        def paint(a, b, w, value, wood=False):
            x0, y0 = a
            x1, y1 = b
            dx, dy = x1 - x0, y1 - y0
            left = max(4, int((min(x0, x1) - w) * n))
            right = min(n - 4, int((max(x0, x1) + w) * n) + 1)
            bot = max(3, int((min(y0, y1) - w) * n))
            top = min(n - 4, int((max(y0, y1) + w) * n) + 1)
            if top <= bot or right <= left:
                return
            y, x = np.ogrid[bot:top, left:right]
            x, y = (x + 0.5) / n - x0, (y + 0.5) / n - y0
            norm = dx * dx + dy * dy
            t = (x * dx + y * dy) / norm
            side = (x * dy - y * dx) / (norm**0.5 * w)
            within = (t > 0) & (t < 1)
            if wood:
                shape = within & (abs(side) < (1 - 0.63 * t))
                tile[bot:top, left:right][shape] = (0.53, 0.36, 0.25, 1)
                return
            side += 0.23 * np.sin(t * 3.14159)
            # One ridge through the midrib. Serrations and curved, waxy margins.
            width = np.maximum(0, np.sin(np.clip(t, 0, 1) * 3.14159)) ** (
                0.83 if conifer else 0.63
            )
            shape = within & (abs(side) < width * (0.97 + 0.05 * np.sin(t * 34)))
            tint = value * (
                0.73
                + t[shape] * 0.28
                + 0.16 * (side[shape] > 0)
                + 0.22 * (abs(side[shape]) < 0.09)
            )
            patch = tile[bot:top, left:right]
            patch[shape, :3] = tint[:, None] * np.array([1.03, 1, 0.86])
            patch[shape, 3] = 1

        offset = rand(-0.048, 0.048)
        last = (0.5, 0.012)
        for j in range(11):
            origin = (
                0.5 + offset * j / 10 + 0.012 * sin(cell + j * 1.7),
                0.115 + j * 0.0725,
            )
            paint(last, origin, 0.016 - j * 0.001, 1, True)
            last = origin
            for side in (-1, 1):
                run = min(0.35, (0.18 + 0.2 * sin(0.53 + j * 0.41)) * rand(0.65, 1.21))
                run = max(0.042, run)
                end = (
                    origin[0] + side * run,
                    origin[1] + rand(0.09, 0.26) * (1 - j * 0.059),
                )
                paint(origin, end, 0.006, 0.5, True)
                angle = rand(0.52, 1.18)
                count = 16 if conifer else 12
                for m in range(count + 1):
                    q = (m + 0.5) / (count + 1)
                    pt = (
                        origin[0] * (1 - q) + end[0] * q,
                        origin[1] * (1 - q) + end[1] * q,
                    )
                    rot = angle + (1 if m % 2 else -1) * rand(0.36, 1.09)
                    length = rand(0.072, 0.137) * (1 - 0.038 * j)
                    tip = (pt[0] + side * length * cos(rot), pt[1] + length * sin(rot))
                    width = length * rand(0.13, 0.215) * (0.71 if conifer else 1.25)
                    value = (0.38 + q * 0.35 + j * 0.024) * rand(0.71, 1.18)
                    paint(pt, tip, width, value)
    img = bpy.data.images.new(
        "Cypress scales" if conifer else "Bay oak leaflets", n * 3, n * 2, alpha=True
    )
    img.pixels.foreach_set(atlas.ravel())
    img.pack()
    return img
