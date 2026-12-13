"""Fieldnotes wing. All dimensions in metres, relative to the surveyed furniture."""

from math import cos, sin, tau
from mathutils import Vector
from tide_places import box, bevel, lathe, disk, sheet, R, text
import tide_places as t
from tide_joinery import beam


def luminaires(lights):
    for i, (p, *_) in enumerate(lights[:2]):
        beam(*p, 2.85 if i == 0 else 3.92, 6.24, True)
    # A flared hood keeps the upper hemisphere dark at the telescope.
    for (x, y, z), *_ in lights[2:]:
        lathe(
            t.ink,
            x,
            0,
            z,
            [
                (0, 0.135),
                (0.038, 0.135),
                (0.079, 0.074),
                (0.161, 0.039),
                (y - 0.171, 0.032),
                (y - 0.129, 0.097),
                (y - 0.11, 0.107),
            ],
            "oil",
            20,
        )
        for h, r in [(0.045, 0.118), (y - 0.122, 0.108), (y + 0.087, 0.144)]:
            disk(t.metal, x, h, z, r, 0.018, "brass", 20)
        disk(t.opal, x, y - 0.105, z, 0.074, 0.191, "gold", 20)
        for k in range(4):
            a = tau * k / 4
            disk(
                t.metal,
                x + 0.087 * cos(a),
                y - 0.105,
                z + 0.087 * sin(a),
                0.009,
                0.197,
                "iron",
                8,
            )
        lathe(
            t.ink,
            x,
            y,
            z,
            [(0.101, 0.144), (0.116, 0.144), (0.17, 0.067), (0.18, 0.036)],
            "oil",
            24,
        )


def folios(shelf, length, level, bay, rng):
    span = length / 5
    # Work within the two stiles. An occasional stack interrupts the rhythm of
    # the upright volumes and leaves a gap for the reader's fingers.
    left = bay * span + 0.078
    width = span - 0.156
    stacked = (level + bay * 3) % 5 == 1
    count = 6 if stacked else 9
    weights = [rng.uniform(0.68, 1.32) for _ in range(count)]
    unit = (width - (0.51 if stacked else 0)) / sum(weights)
    bottom = 0.112 + level * 0.612
    palette = ["olive", "latte", "mist", "kelp", "claret", "cedar", "blue", "midnight"]
    for i, w in enumerate(weights):
        w *= unit
        a = left + 0.5 * w
        left += w
        h = rng.uniform(0.321, 0.51)
        d = rng.uniform(0.39, 0.51)
        cloth = rng.choice(palette)
        shelf(t.linen, a, bottom + h * 0.5, w - 0.009, h, d, cloth)
        # Exposed top of the page block and gilt bands only on the spine.
        shelf(t.linen, a, bottom + h + 0.002, w - 0.031, 0.005, d - 0.044, "paper")
        for f in [0.12, 0.82] if i % 3 else [0.18]:
            shelf(
                t.metal,
                a,
                bottom + h * f,
                w - 0.021,
                0.012,
                0.007,
                "brass",
                d / 2 + 0.003,
            )
        if i % 3 != 1:
            shelf(
                t.linen,
                a,
                bottom + h * 0.633,
                w - 0.032,
                h * 0.183,
                0.009,
                "paper" if cloth not in ["latte", "mist", "cedar"] else "oil",
                d / 2 + 0.004,
            )
    if stacked:
        for i in range(4):
            a = left + 0.262 + 0.018 * sin(bay + i)
            base = bottom + i * 0.099
            for side in [0.008, 0.091]:
                shelf(
                    t.linen, a, base + side, 0.434, 0.016, 0.504, palette[(bay + i) % 8]
                )
            shelf(t.linen, a, base + 0.0495, 0.413, 0.067, 0.471, "paper")
            shelf(
                t.linen,
                a - 0.21,
                base + 0.0495,
                0.021,
                0.091,
                0.51,
                palette[(bay + i) % 8],
            )


def platen(x, z):
    # The brass fence registers the paper against the bed without crossing
    # the relief print. A turned thrust shoe transmits the screw load.
    lathe(
        t.metal,
        x,
        1.347,
        z - 0.09,
        [(0, 0.144), (0.023, 0.144), (0.035, 0.112), (0.068, 0.086), (0.08, 0.086)],
        "brass",
        28,
    )
    for s in [-1, 1]:
        bevel(t.metal, x + s * 0.374, 0.976, z, 0.023, 0.023, 0.561, 0.006, "brass")
        for f in [-1, 1]:
            disk(t.ink, x + s * 0.374, 0.987, z + 0.237 * f, 0.008, 0.004, "iron", 8)
        for f in [-1, 1]:
            disk(
                t.metal, x + s * 0.645, 0.904, z + f * 0.405, 0.029, 0.012, "brass", 12
            )
            box(t.ink, x + s * 0.645, 0.916, z + f * 0.405, 0.031, 0.002, 0.004, "oil")
        disk(t.metal, x + s * 0.528, 1.63, z + 0.023, 0.041, 0.019, "brass", 8, "z")
    bevel(t.metal, x, 1.63, z + 0.028, 0.646, 0.109, 0.014, 0.006, "brass")
    text(t.ink, "FIELDNOTES", x, 1.63, z + 0.037, 0.494, 0.057, "oil")
    # Slightly offset bound signatures with a projecting cover and headband.
    for k, col in enumerate(["kelp", "latte", "claret", "cedar"]):
        bx = x - 1.296 + 0.018 * sin(k * 2)
        bz = z + 0.021 * cos(k * 2)
        y = 0.816 + k * 0.122
        for off in [0.009, 0.113]:
            bevel(t.linen, bx, y + off, bz, 0.624, 0.018, 0.59, 0.007, col)
        box(t.linen, bx + 0.018, y + 0.061, bz, 0.558, 0.086, 0.552, "paper")
        bevel(t.linen, bx - 0.289, y + 0.061, bz, 0.046, 0.118, 0.588, 0.021, col)
        for h in [0.043, 0.077]:
            box(t.linen, bx + 0.018, y + h, bz + 0.277, 0.558, 0.003, 0.003, "latte")
        box(t.linen, bx + 0.092, y + 0.041, bz + 0.299, 0.017, 0.004, 0.044, "scarlet")


def optics(cx, cz, point):
    # Physical lens surfaces are shallow spherical caps. Keep the retaining
    # bezel in front of the coated glass at both ends of the optical train.
    axis = (point(1) - point(0)).normalized()
    right = Vector((1, 0, 0.215)).normalized()
    up = right.cross(axis).normalized()

    def profile(origin, sign, sections):
        prev = None
        for depth, radius, mat, col in sections:
            row = [
                origin
                + sign * depth * axis
                + radius * (right * cos(tau * i / 32) + up * sin(tau * i / 32))
                for i in range(33)
            ]
            if prev is not None:
                sheet(mat, [prev, row], col, sign < 0)
            prev = row

    for sign, end, r in [(1, 1.135, 0.228), (-1, -0.918, 0.088)]:
        profile(
            point(end),
            sign,
            [
                (-0.006, r, t.metal, "brass"),
                (0.029, r, t.metal, "brass"),
                (0.034, r * 0.959, t.metal, "brass"),
                (0.034, r * 0.86, t.ink, "iron"),
                (0.006, r * 0.825, t.ink, "oil"),
                (0.01, r * 0.723, t.metal, "blue"),
                (0.015, r * 0.51, t.metal, "indigo"),
                (0.019, 0.0001, t.metal, "midnight"),
            ],
        )
    # Twin mounts for the finder leave a strip of daylight above the barrel.
    offset = up * 0.277
    for d in [-0.198, 0.169]:
        R(t.metal, point(d) + up * 0.172, point(d) + offset, 0.024, "brass", 10)
        R(
            t.metal,
            point(d - 0.018) + offset,
            point(d + 0.018) + offset,
            0.064,
            "brass",
            18,
        )
    for a, b, r, m, c in [
        (-0.425, -0.31, 0.038, t.metal, "brass"),
        (-0.31, 0.27, 0.048, t.ink, "oil"),
        (0.266, 0.342, 0.057, t.metal, "brass"),
        (0.341, 0.345, 0.044, t.metal, "indigo"),
    ]:
        R(m, point(a) + offset, point(b) + offset, r, c, 20)
    for side in [-1, 1]:

        def pivot(d):
            return (cx + side * d, 1.689, cz)

        for a, b, r, m, c, n in [
            (0.255, 0.281, 0.114, t.metal, "brass", 24),
            (0.281, 0.296, 0.096, t.ink, "iron", 24),
            (0.296, 0.335, 0.068, t.metal, "brass", 8),
        ]:
            R(m, pivot(a), pivot(b), r, c, n)
        for i in range(8):
            a = tau * i / 8
            R(
                t.metal,
                (cx + side * 0.28, 1.689 + 0.081 * cos(a), cz + 0.081 * sin(a)),
                (cx + side * 0.303, 1.689 + 0.081 * cos(a), cz + 0.081 * sin(a)),
                0.008,
                "steel",
                6,
            )
