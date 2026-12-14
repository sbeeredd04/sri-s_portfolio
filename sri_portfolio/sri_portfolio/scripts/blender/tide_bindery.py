"""Fieldnotes wing. All dimensions in metres, relative to the surveyed furniture."""

from math import cos, sin, tau
from random import Random
from mathutils import Vector
from tide_places import box, bevel, lathe, disk, sheet, R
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


def _books(left, y, width, seed):
    """A run of sewn journals beside low stacks of larger folios."""
    rng = Random(seed)
    cloth = [
        "coastLaurel",
        "timberLight",
        "linen",
        "sage",
        "roomLinen",
        "workshopPaint",
    ]
    # Leave space between collections. Series share a height and a binding.
    x = left + (0.623 if seed % 2 else 0.20)
    for series in range(3):
        h = rng.uniform(0.221, 0.35)
        d = 0.7 * h
        tone = cloth[(series * 2 + seed) % len(cloth)]
        for _ in range(rng.randint(2, 4)):
            w = rng.uniform(0.042, 0.074)
            front = rng.uniform(0.525, 0.545)
            spine = [
                (x, front - d),
                (x, front - 0.01),
                (x + w * 0.23, front),
                (x + w * 0.77, front),
                (x + w, front - 0.01),
                (x + w, front - d),
            ]
            top = [(u, y + h, v) for u, v in spine]
            sheet(
                t.linen,
                [[(u, y, v) for u, v in spine + [spine[0]]], top + [top[0]]],
                tone,
                True,
            )
            t.P(t.linen, top, tone)
            # Page-block inset and foil stamp follow the flat of the spine.
            t.P(
                t.linen,
                [
                    (x + u, y + h + 0.001, front - v)
                    for u, v in [
                        (0.005, d - 0.006),
                        (0.005, 0.014),
                        (w - 0.005, 0.014),
                        (w - 0.005, d - 0.006),
                    ]
                ],
                "paper",
            )
            for f in (0.17, 0.78) if series != 1 else (0.74,):
                t.P(
                    t.metal,
                    [
                        (x + a * w, y + f * h + b, front + 0.001)
                        for a, b in [(0.24, 0), (0.76, 0), (0.76, 0.008), (0.24, 0.008)]
                    ],
                    "brass",
                )
            x += w + 0.004
    for k in range(2 + seed % 3):
        x = left + (0.37 if seed % 2 else width - 0.37) + 0.014 * cos(k * 3)
        tone = cloth[(seed - k) % len(cloth)]
        box(t.linen, x, y + 0.029, 0.433, 0.368, 0.044, 0.221, "paper")
        box(t.linen, x - 0.189, y + 0.029, 0.433, 0.010, 0.044, 0.24, tone)
        for b in (0.0035, 0.0545):
            box(t.linen, x, y + b, 0.433, 0.388, 0.007, 0.24, tone)
        y += 0.058


def _alcove(cx, width, levels, seed):
    """Continuous bent shell around a recessed oak-lined book niche."""
    spacing = 0.52
    base = 0.43
    top = base + 0.185 + spacing * levels

    def edge(inset, z):
        points = []
        for corner, (dx, dy) in enumerate([(1, -1), (1, 1), (-1, 1), (-1, -1)]):
            radius = 0.392 if dy > 0 else 0.147
            x = cx + dx * (width / 2 - radius)
            y = top - radius if dy > 0 else base + radius
            for i in range(8):
                a = (corner - 1 + i / 7) * tau / 4
                points.append((x + (radius - inset) * cos(a), y + (radius - inset) * sin(a), z))
        return points + points[:1]

    shell = edge(0, 0.068)
    t.P(t.ink, shell[:-1][::-1], "workshopPaint")
    for inset, z, mat, tone in [
        (0, 0.576, t.ink, "workshopPaint"),
        (0.017, 0.593, t.ink, "workshopPaint"),
        (0.073, 0.593, t.ink, "workshopPaint"),
        (0.086, 0.58, t.metal, "brass"),
        (0.091, 0.534, t.wood, "timber"),
        (0.091, 0.52, t.lamp, "gold"),
        (0.091, 0.158, t.wood, "timber"),
    ]:
        following = edge(inset, z)
        sheet(mat, [shell, following], tone, True)
        shell = following
    t.P(t.wood, shell[:-1], "walnut")
    # Low energy opal inlays share the existing emissive trim material.
    for k in range(levels):
        y = base + 0.091 + k * spacing
        if k:
            box(t.wood, cx, y - 0.024, 0.362, width - 0.182, 0.048, 0.408, "timber")
            box(t.metal, cx, y - 0.017, 0.568, width - 0.182, 0.024, 0.004, "bronze")
            box(t.lamp, cx, y - 0.052, 0.523, width - 0.267, 0.008, 0.039, "ivory")
            box(t.lamp, cx, y - 0.046, 0.567, width - 0.267, 0.006, 0.003, "ivory")
        _books(cx - width / 2, y, width, seed + k)
    return top


def _planter(x, scale, seed):
    # A thrown stoneware planter and a fan of broad leaves with folded midribs.
    rng = Random(seed)
    z = 0.413
    lathe(
        t.ceramic,
        x,
        0.43,
        z,
        [
            (0, 0.174),
            (0.038, 0.174),
            (0.117, 0.226),
            (0.248, 0.258),
            (0.426, 0.26),
            (0.453, 0.252),
            (0.453, 0.231),
            (0.406, 0.23),
        ],
        "sage",
        22,
    )
    disk(t.leaf, x, 0.837, z, 0.229, 0.008, "coastSoil", 22)
    for i in range(13):
        a = 2.4 * i + seed
        h = scale * (0.60 + 0.086 * i) * rng.uniform(0.91, 1.05)
        w = rng.uniform(0.084, 0.148)
        dx = cos(a) * (0.567 - 0.01 * i)
        dz = sin(a) * 0.251
        stem = (x + dx * 0.47, 0.845 + 0.57 * h, z + dz * 0.55)
        R(t.leaf, (x + dx * 0.23, 0.844, z + dz * 0.26), stem, 0.008, "coastLaurel", 5)
        sections = []
        for u in (0, 0.13, 0.32, 0.54, 0.72, 0.86, 1):
            extent = 0.001 + w * sin(tau * u / 2) ** 0.88
            bend = 0.43 * u + 0.082 * sin(u * tau / 2)
            twist = 0.48 * sin(a + u)
            sections.append(
                [
                    (
                        stem[0] + dx * 0.53 * u - j * extent * cos(twist),
                        stem[1] + h * bend + j * extent * dx,
                        stem[2] + dz * 0.45 * u + extent * (twist * j + 0.34 * abs(j)),
                    )
                    for j in (-1, 0, 1)
                ]
            )
        sheet(
            t.leaf,
            sections,
            rng.choice(["bracken", "kelp", "moss", "coastLaurel", "coastOlive"]),
        )


def _vine(x, y, seed):
    """Spilling from a ceramic pot set just behind the rolled edge."""
    z = 0.424
    lathe(t.ceramic, x, y, z, [(0, 0.102), (0.148, 0.136), (0.16, 0.134)], "linen", 16)
    disk(t.leaf, x, y + 0.16, z, 0.112, 0.005, "coastSoil", 16)
    rng = Random(seed)
    # Short shoots break the skyline above the trailing stems.
    for k in range(10):
        a = k * 2.4 + seed
        h = 0.17 + 0.09 * sin(k * 3.41)
        rows = []
        for u in (0, 0.26, 0.63, 1):
            radius = 0.21 * u
            span = 0.004 + 0.071 * sin(tau * u / 2)
            rows.append(
                [
                    (
                        x + radius * cos(a) + f * span * sin(a),
                        y + 0.16 + h * u + 0.047 * sin(tau * u / 2) - 0.017 * abs(f),
                        z + radius * sin(a) - f * span * cos(a),
                    )
                    for f in (-1, 0, 1)
                ]
            )
        sheet(t.leaf, rows, ["kelp", "coastSage", "bracken"][k % 3])
    for j in range(4):
        dx = (j - 1.5) * 0.143
        end = rng.uniform(0.4, 1.02)
        line = [(x, y + 0.165, z), (x + dx * 0.63, y + 0.255, 0.538)]
        for k in range(10):
            u = k / 9
            px = x + dx + sin(10 * u + 2 * j) * 0.031
            py = y + 0.156 - end * u
            pz = 0.678 + 0.04 * sin(5 * u + j)
            line.append((px, py, pz))
            s = (1 if k % 2 == 0 else -1) * (1 - 0.42 * u)
            rows = []
            for a, b in [(0, 0.003), (0.23, 0.046), (0.57, 0.04), (1, 0.002)]:
                rows.append(
                    [
                        (
                            px + s * a * 0.11 + b * f * 0.54,
                            py - abs(s) * a * 0.101 + b * f * s,
                            pz + 0.056 * a + 0.49 * b * abs(f),
                        )
                        for f in (-1, 0, 1)
                    ]
                )
            sheet(t.leaf, rows, rng.choice(["olive", "coastSage", "moss", "kelp"]), s < 0)
        t.path(t.leaf, line, 0.006, "coastLaurel", 4)


def archive_wall(j, rect):
    """Build in aisle-facing coordinates, then rotate the return wall as one piece."""
    left, right, back, front = rect
    length = front - back if j == 0 else right - left
    depth = right - left if j == 0 else front - back
    starts = [(m, len(m.vertices)) for m, *_ in t.finishes]
    # Continuous flush-front storage. The toe recess and reveals define a
    # single low window seat between the two taller open stacks.
    box(t.ink, length / 2, 0.051, 0.379, length - 0.32, 0.102, 0.54, "oil")
    box(t.ink, length / 2, 0.24, 0.386, length - 0.066, 0.276, 0.651, "coastLaurel")
    for k in range(9):
        pitch = (length - 0.066) / 9
        pos = 0.033 + (k + 0.5) * pitch
        bevel(
            t.ink,
            pos,
            0.237,
            0.727,
            pitch - 0.008,
            0.264,
            0.031,
            0.006,
            "workshopPaint",
        )
        box(t.metal, pos, 0.347, 0.751, 0.224, 0.008, 0.017, "brass")
    bevel(
        t.wood,
        length / 2,
        0.404,
        0.41,
        length - 0.038,
        0.052,
        0.74,
        0.017,
        "timberLight",
    )
    bevel(t.linen, length / 2, 0.483, 0.452, length - 6.22, 0.106, 0.584, 0.046, "sand")
    for side in range(2):
        size = 1.76 if side == j else 1.63
        levels = 5 if side == j else 4
        cx = length - (0.072 + size / 2) if side else 0.072 + size / 2
        seed = 11 * j + 61 * side
        top = _alcove(cx, size, levels, seed)
        _planter(length - 2.44 if side else 2.44, 1.08 if side == j else 0.83, seed)
        if side == j:
            _vine(cx + (0.37 if not side else -0.37), top, seed + 8)
    # Align both seats to the aisle, leaving the same reveal for a reader's knees.
    inset = depth - 0.85
    for mesh, start in starts:
        # Vertex data is in Blender's (X, -Z, Y) basis.
        end = mesh.vertices[start:]
        for x, z, h in end:
            assert 0 <= x <= length and 0 <= inset - z <= depth, (j, x, inset - z, h)
        if j == 0:
            mesh.vertices[start:] = [(left + inset - z, x - front, h) for x, z, h in end]
        else:
            mesh.vertices[start:] = [(left + x, z - inset - back, h) for x, z, h in end]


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
