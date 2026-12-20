"""Curved writing desk and tilting electronic folio, in surveyed metres."""

from math import cos, sin, pi
import tide_places as t


def radius_skin(m, point, w, h, radius, layers, tone, top=None):
    """Extrude a rounded plan through its bevels in the object's local basis."""
    rings = []
    for z, inset in layers:
        ring = []
        for i, (a, b) in enumerate([(1, 1), (-1, 1), (-1, -1), (1, -1)]):
            for j in range(9):
                angle = pi * (i + j / 8) / 2
                ring.append(
                    point(
                        a * (w / 2 - radius) + (radius - inset) * cos(angle),
                        b * (h / 2 - radius) + (radius - inset) * sin(angle),
                        z,
                    )
                )
        rings.append(ring)
    for a, b in zip(rings, rings[1:]):
        for k in range(len(a)):
            t.P(m, [a[k - 1], a[k], b[k], b[k - 1]], tone)
    t.P(m, rings[0][::-1], tone)
    if top:
        top(m, rings[-1], tone)
    else:
        t.P(m, rings[-1], tone)


def writing_surface(m, rim, tone):
    # Carry the exporter’s baked occlusion across the stone under the lamp,
    # stylus and reader. Keep the entire curved perimeter stitched to its bevel.
    xs, y, zs = zip(*rim)
    x, z = (max(xs) + min(xs)) / 2, (max(zs) + min(zs)) / 2
    edges = {round(b - z, 7): abs(a - x) for a, _, b in rim}
    for v in (-0.49, -0.39, -0.32, -0.24, -0.125, 0, 0.13, 0.205, 0.265, 0.35, 0.419, 0.466, 0.503):
        edges[v] = max(xs) - x
    samples = [
        -1.45,
        -1.23,
        -1.11,
        -1.053,
        -0.97,
        -0.887,
        -0.77,
        -0.61,
        -0.519,
        -0.46,
        -0.37,
        -0.32,
        -0.195,
        0,
        0.195,
        0.32,
        0.37,
        0.46,
        0.519,
        0.61,
        0.765,
        0.86,
        0.945,
        1.11,
        1.27,
        1.39,
        1.54,
    ]
    rows = [
        [(x + u, y[0], z + v) for u in [-extent, *samples, extent]]
        for v, extent in sorted(edges.items())
    ]
    t.sheet(m, rows, tone)


def island(m, x, y, z, w, h, d, r, color, bevel=0.002, top=None):
    radius_skin(
        m,
        lambda u, v, t0: (x + u, y + t0, z - v),
        w,
        d,
        r,
        [(0, bevel), (bevel, 0), (h - bevel, 0), (h, bevel)],
        color,
        top,
    )


def journal(face):
    x, y, z = face["center"]
    w, h = face["width"], face["height"]
    c, s = cos(face["tilt"]), sin(face["tilt"])

    def local(u, v, t0):
        return (x + u, y + c * v + s * t0, z - s * v + c * t0)

    # A thin bronze reveal divides the two spun shells. A recessed black
    # gasket frames the paper. No extra display mesh in the WebGL scene.
    radius_skin(
        t.ink,
        local,
        w + 0.119,
        h + 0.121,
        0.069,
        [(-0.096, 0.05), (-0.089, 0.025), (-0.069, 0.004), (-0.052, 0), (-0.023, 0)],
        "eucalyptus",
    )
    radius_skin(
        t.metal, local, w + 0.121, h + 0.123, 0.069, [(-0.023, 0), (-0.017, 0)], "champagne"
    )
    radius_skin(
        t.ink,
        local,
        w + 0.119,
        h + 0.121,
        0.069,
        [(-0.017, 0), (-0.009, 0.004), (-0.006, 0.013)],
        "bottle",
    )
    radius_skin(
        t.metal, local, w + 0.039, h + 0.039, 0.019, [(-0.006, 0), (-0.004, 0.003)], "champagne"
    )
    radius_skin(t.ink, local, w + 0.027, h + 0.027, 0.013, [(-0.004, 0), (-0.002, 0.004)], "oil")
    t.label(
        t.dials,
        [local(a * w / 2, b * h / 2, 0) for a, b in [(-1, -1), (1, -1), (1, 1), (-1, 1)]],
        (1536 * 10 / 1220, 1024 * 10 / 2040, 1536 * 1200 / 1220, 1024 * 660 / 2040),
    )
    # Rear easel and continuous pivot. Feet clear the moving leaf at its
    # lowest point and the carriage is inset from the writing edge.
    island(t.ink, x, 0.8, z - 0.015, 1.026, 0.047, 0.56, 0.17, "bottle", 0.011)
    island(t.metal, x, 0.847, z - 0.015, 0.98, 0.008, 0.508, 0.154, "champagne")
    for sign in [-1, 1]:
        X = x + sign * 0.423
        t.R(t.ink, (X, 0.855, z - 0.111), local(sign * 0.423, 0, -0.142), 0.057, "eucalyptus", 20)
    t.R(t.ink, local(-0.54, 0, -0.143), local(0.54, 0, -0.143), 0.065, "bottle", 24)
    for sign in [-1, 1]:
        t.R(
            t.metal,
            local(sign * 0.54, 0, -0.143),
            local(sign * 0.554, 0, -0.143),
            0.058,
            "champagne",
            24,
        )


def mushroom(x, z):
    # Turned enamel hood with a rolled lower rim and an opal diffuser.
    t.lathe(
        t.ink,
        x,
        0.8,
        z,
        [
            (0, 0.179),
            (0.008, 0.19),
            (0.024, 0.19),
            (0.034, 0.176),
            (0.042, 0.092),
            (0.065, 0.036),
            (0.094, 0.024),
            (0.553, 0.021),
            (0.57, 0.048),
        ],
        "bottle",
        48,
    )
    t.disk(t.metal, x, 0.86, z, 0.033, 0.016, "champagne", 28)
    t.disk(t.metal, x, 1.339, z, 0.05, 0.019, "champagne", 32)
    t.lathe(
        t.opal,
        x,
        1.353,
        z,
        [(0, 0.078), (0.009, 0.162), (0.023, 0.229), (0.044, 0.278)],
        "ivory",
        48,
    )
    t.lathe(
        t.ink,
        x,
        1.395,
        z,
        [
            (0, 0.301),
            (0.014, 0.306),
            (0.046, 0.301),
            (0.09, 0.283),
            (0.134, 0.248),
            (0.169, 0.198),
            (0.193, 0.14),
            (0.206, 0.072),
            (0.209, 0.031),
        ],
        "celery",
        56,
    )
    t.disk(t.metal, x, 1.391, z, 0.3, 0.007, "champagne", 56)
    t.lathe(t.lamp, x, 1.381, z, [(0, 0.259), (0.006, 0.298), (0.01, 0.30)], "ivory", 56)
    t.disk(t.metal, x, 1.604, z, 0.032, 0.008, "champagne", 24)


def sprig(x, z):
    # Wheel-thrown stoneware with a tapered lip and a few pressed bay leaves.
    t.lathe(
        t.ceramic,
        x,
        0.8,
        z,
        [
            (0, 0.087),
            (0.014, 0.093),
            (0.019, 0.113),
            (0.047, 0.135),
            (0.091, 0.151),
            (0.183, 0.16),
            (0.246, 0.144),
            (0.304, 0.094),
            (0.322, 0.062),
            (0.343, 0.058),
            (0.361, 0.065),
            (0.376, 0.059),
            (0.376, 0.047),
            (0.33, 0.045),
        ],
        "oat",
        44,
    )
    t.disk(t.ink, x, 1.135, z, 0.045, 0.002, "bottle", 24)
    for i, (dx, h, dz) in enumerate(
        [(0.121, 0.61, -0.07), (-0.276, 0.48, 0.066), (0.014, 0.455, 0.123)]
    ):

        def stem(f):
            return x + f * (0.5 + 0.5 * f) * dx, 1.144 + h * f, z + f * dz

        t.path(t.leaf, [stem(j / 12) for j in range(13)], 0.005, "barkInk", 6)
        for j in range(9):
            u, v, w = stem(0.19 + 0.094 * j)
            th = j * 2.4 + i
            length = 0.16 - 0.008 * j
            rows = []
            for k in range(8):
                a = k / 7
                spread = (0.055 - 0.0025 * j) * sin(a * pi)
                rows.append(
                    [
                        (
                            u + length * a * cos(th) + b * spread * sin(th),
                            v
                            + length * (0.85 * a - 0.64 * a * a)
                            + 0.027 * sin(pi * a)
                            + b * 0.24 * spread,
                            w + length * a * sin(th) - b * spread * cos(th),
                        )
                        for b in (-1, 0, 1)
                    ]
                )
            t.sheet(t.leaf, rows, ["reef", "olive", "bracken", "moss"][j % 4], True)


def fluted_leg(x, z, size=1):
    # Wrap a continuous milled profile around both straight sections and
    # semicircular ends. Separate overlapping dowels shimmer in a moving camera.
    rim = []
    for sign in [1, -1]:
        for k in range(24):
            for u, r in [(0, 0.319), (0.17, 0.331), (0.74, 0.331)]:
                angle = pi * (k + u) / 24
                rim.append((sign * r * cos(angle), sign * (0.284 + r * sin(angle))))
        for k in range(13):
            for u, r in [(0, 0.319), (0.17, 0.331), (0.74, 0.331)]:
                rim.append((-sign * r, sign * (0.284 - 0.568 * (k + u) / 13)))
    low = [(x + a * size, 0.062, z + b * size) for a, b in rim]
    high = [(x + a * size, 0.7, z + b * size) for a, b in rim]
    for k in range(len(low)):
        t.P(t.wood, [low[k - 1], high[k - 1], high[k], low[k]], "walnut" if k % 3 != 2 else "tea")
    t.P(t.wood, low, "walnut")
    t.P(t.wood, high[::-1], "walnut")


def writing_table(rect, face):
    t.PALETTE.update(
        eucalyptus="394E77",
        bottle="151D32",
        champagne="B6C6DE",
        celery="899FC6",
        oat="DEDFE3",
        barkInk="64442F",
        tea="4B5B80",
        parchment="E8EBF3",
    )
    left, right, back, front = rect
    x, z = (left + right) / 2, (back + front) / 2
    w, d = right - left, front - back
    # Tambour supports with eased corners, a floating shadow line and a
    # honed cream mineral worktop. Everything shares the collider boundary.
    for side in [-1, 1]:
        a = x + side * 1.508
        island(t.ink, a, 0, z, 0.616, 0.062, 1.161, 0.276, "bottle")
        fluted_leg(a, z)
        island(t.ink, a, 0.7, z, 0.614, 0.039, 1.147, 0.266, "bottle")
    island(t.wood, x, 0.739, z, w - 0.046, 0.024, d - 0.046, 0.29, "tea", 0.006)
    island(t.metal, x, 0.763, z, w - 0.012, 0.006, d - 0.012, 0.29, "champagne")
    island(t.stone, x, 0.769, z, w, 0.031, d, 0.29, "parchment", 0.009, writing_surface)
    journal(face)
    mushroom(x + 1.105, z - 0.33)
    sprig(x - 0.973, z - 0.11)
    # Brass-clipped fountain stylus rests in a shallow leather tray.
    island(t.linen, x, 0.8, z + 0.475, 0.672, 0.015, 0.123, 0.061, "eucalyptus")
    a, b = x - 0.213, x + 0.193
    t.R(t.ink, (a, 0.833, z + 0.475), (b, 0.833, z + 0.475), 0.018, "bottle", 20)
    for u in [a, x + 0.11, b]:
        t.R(t.metal, (u, 0.833, z + 0.475), (u + 0.008, 0.833, z + 0.475), 0.019, "champagne", 20)
    t.R(t.metal, (b - 0.099, 0.855, z + 0.475), (b, 0.85, z + 0.475), 0.005, "champagne", 10)
    t.R(t.metal, (a - 0.049, 0.833, z + 0.475), (a, 0.833, z + 0.475), 0.009, "champagne", 12)
    # Cloth-bound pocket journals, with independent signatures and a ribbon.
    for k, col in enumerate(["bottle", "oat", "eucalyptus"]):
        px, pz = x + 1.102 + 0.037 * cos(k * 3), z + 0.234 + 0.022 * sin(k * 3)
        y = 0.8 + k * 0.071
        for v in [0, 0.063]:
            island(t.linen, px, y + v, pz, 0.52, 0.008, 0.36, 0.029, col)
        island(t.linen, px + 0.003, y + 0.008, pz, 0.488, 0.055, 0.337, 0.016, "birch")
        t.bevel(t.linen, px - 0.248, y + 0.035, pz, 0.023, 0.07, 0.348, 0.009, col)
        t.box(t.linen, px + 0.126, y + 0.028, pz + 0.176, 0.025, 0.002, 0.028, "scarlet")


def bay_window(mid, rect):
    """Three bays of glazing. A moulded oak reveal frames the sitting niche."""
    cx = (rect[0] + rect[1]) / 2
    z = rect[2] - 0.24
    ends = [mid - 5.493, cx - 2.34, cx + 2.34, mid + 5.493]
    for a, b in zip(ends, ends[1:]):
        t.P(t.glass, [(a, 0.17, z), (b, 0.17, z), (b, 4.55, z), (a, 4.55, z)], "mist")
    for x in ends:
        t.box(t.ink, x, 2.275, z, 0.118, 4.55, 0.143, "iron")
    for y, height in [(0.115, 0.23), (4.45, 0.2)]:
        t.box(t.ink, mid, y, z, 11.06, height, 0.14, "iron")

    def edge(side, r, depth):
        return [(cx + side * (1.1 + r), 0.19, z + depth)] + [
            (cx + side * (1.1 + r * cos(pi * j / 48)), 2.023 + r * sin(pi * j / 48), z + depth)
            for j in range(25)
        ]

    # Swept sections round both corners without a centre mullion.
    for side in [-1, 1]:
        outline = edge(side, 1.04, 0.054)
        for r, d, m, c in [
            (1.04, 0.112, t.wood, "timber"),
            (1.04, 0.135, t.opal, "ivory"),
            (1.04, 0.173, t.wood, "timberLight"),
            (1.057, 0.19, t.metal, "brass"),
            (1.184, 0.19, t.wood, "walnut"),
            (1.204, 0.172, t.wood, "timber"),
            (1.204, 0.054, t.wood, "timber"),
        ]:
            nxt = edge(side, r, d)
            t.sheet(m, [outline, nxt], c, side < 0)
            end = [outline[-1], nxt[-1], (cx, *nxt[-1][1:]), (cx, *outline[-1][1:])]
            t.P(m, end if side == 1 else end[::-1], c)
            outline = nxt


def headlands(rect):
    """A layered relief carries the folio landscape toward the open lookout."""
    left, right, back, front = rect
    # Set the partition back to keep the relief inside the original wall.
    back_skin = left + 0.155
    t.slab(t.wood, [back_skin, right, back, front], 2.321, 4.642, "walnut", 0.045)
    z = (back + front) / 2
    span = front - back - 0.18
    t.PALETTE.update(
        haze="CEDBEB",
        farHill="94B5DF",
        bayHill="566CA0",
        headland="344376",
        pineInk="242D52",
        apricot="EA955B",
    )
    t.bevel(t.stone, left + 0.135, 2.31, z, 0.04, 4.45, span, 0.016, "haze")
    # The sun sits behind the nearest ridge. Its rim catches light at dusk.
    for dx, r, c, finish in [(0.115, 0.672, "gold", t.lamp), (0.106, 0.648, "apricot", t.ink)]:
        t.R(finish, (left + dx, 2.88, z + 1.67), (left + dx - 0.009, 2.88, z + 1.67), r, c, 72)
    for i, c in enumerate(("farHill", "bayHill", "headland", "pineInk")):
        x = left + 0.084 - i * 0.021
        ridge = []
        for j in range(97):
            u = j / 96
            h = (
                2.85
                - 0.514 * i
                + 0.45 * sin(6.7 * u + 2.5 * i)
                + 0.25 * sin(13 * u + 0.9 * i)
                + 0.074 * cos(32 * u + i)
            )
            ridge.append((x, h, z + span * (u - 0.5)))
        for a, b in zip(ridge, ridge[1:]):
            t.P(t.ink, [(x, 0.18, a[2]), (x, 0.18, b[2]), b, a], c)
            t.P(t.metal, [a, b, (x + 0.021, b[1], b[2]), (x + 0.021, a[1], a[2])], "brass")
        # A fine illuminated edge ties the hills to the reading alcoves.
        if i == 2:
            t.sheet(
                t.lamp,
                [
                    [(x - 0.001, h - 0.013, w) for _, h, w in ridge],
                    [(x - 0.001, h, w) for _, h, w in ridge],
                ],
                "gold",
                True,
            )
    # Vertical returns close the edge visible from the promenade.
    for end in [back + 0.088, front - 0.088]:
        t.bevel(t.wood, left + 0.084, 2.31, end, 0.166, 4.54, 0.064, 0.019, "walnut")
    for h in [0.101, 4.535]:
        t.bevel(t.wood, left + 0.084, h, z, 0.166, 0.18, span, 0.018, "walnut")
        t.box(t.metal, left + 0.011, h, z, 0.02, 0.032, span, "brass")
