"""A window onto the grove. The main library and sheltered reading terrace."""

from math import cos, sin, pi
from random import Random
import tide_places as t
from tide_folio import island, fluted_leg
from tide_bindery import _alcove, _planter, _vine


def garden_window(h):
    """Unbroken middle pane, deep return with a narrow lit inner lip."""
    t.PALETTE.update(tea="885D3F", bottle="112D28", champagne="DCB67D", chalk="D3CFC0")
    z = -7.765
    ends = [-11.575, -8.32, -5.32, 5.32, 8.32, 11.575]
    for left, r in zip(ends, ends[1:]):
        t.P(t.glass, [(left, 0, z), (r, 0, z), (r, h, z), (left, h, z)], "mist")
    for x in ends:
        t.box(t.ink, x, h / 2, z, 0.086, h, 0.12, "bottle")
    for y in (0.092, h - 0.092):
        t.box(t.ink, 0, y, z, 23.15, 0.184, 0.133, "bottle")

    def arch(r, depth):
        half = [(3.11 + r, 0.525, z + depth)]
        for i in range(27):
            a = pi * i / 52
            half.append((3.11 + r * cos(a), 2.315 + r * sin(a), z + depth))
        return half + [(-x, y, d) for x, y, d in reversed(half)]

    outline = arch(1.89, 0.06)
    for r, d, m, tone in [
        (1.89, 0.128, t.wood, "timber"),
        (1.89, 0.153, t.lamp, "ivory"),
        (1.89, 0.284, t.wood, "timberLight"),
        (1.92, 0.307, t.metal, "champagne"),
        (2.065, 0.307, t.ink, "workshopPaint"),
        (2.083, 0.289, t.ink, "bottle"),
        (2.083, 0.06, t.ink, "bottle"),
    ]:
        nxt = arch(r, d)
        t.sheet(m, [outline, nxt], tone)
        outline = nxt

    # A recessed planter at the sill screens the bare foundation from the desk.
    island(t.stone, 0, 0, -7.55, 10.48, 0.525, 0.322, 0.15, "chalk", 0.018)
    island(t.ink, 0, 0.525, -7.55, 9.96, 0.016, 0.26, 0.125, "oil")
    rng = Random(817)
    # Clusters of broad, folded fronds leave open stretches in front of the
    # viewfinder. Each blade turns down as it reaches the light.
    for center, scale in [
        (-4.27, 1.25),
        (-3.82, 0.86),
        (-2.67, 1.09),
        (-1.89, 0.66),
        (-1.53, 0.46),
        (-0.48, 0.33),
        (1.04, 0.49),
        (1.44, 0.68),
        (2.85, 1.37),
        (3.29, 0.78),
        (4.24, 1.19),
    ]:
        for j in range(15):
            x = center + rng.uniform(-0.201, 0.201)
            lean = rng.uniform(-0.43, 0.43) * scale
            height = rng.uniform(0.39, 0.78) * scale - 0.33 * abs(lean)
            depth = rng.uniform(-0.099, 0.083)
            width = rng.uniform(0.042, 0.102) * scale
            rows = []
            for u, w in [
                (0, 0.022),
                (0.24, 0.051),
                (0.49, 0.75),
                (0.73, 1),
                (0.92, 0.61),
                (1, 0.02),
            ]:
                rows.append(
                    [
                        (
                            x + lean * u**1.7 + s * w * width,
                            0.535 + height * sin(1.79 * u) - lean * w * width * s,
                            -7.55 + depth * u + abs(s) * w * width * 0.36,
                        )
                        for s in (-1, 0, 1)
                    ]
                )
            t.sheet(
                t.leaf,
                rows,
                rng.choice(["kelp", "olive", "coastSage", "bracken"]),
                True,
            )


def window_seat(side, rect):
    """Show the six prints on the proof beside the camera at exhibition scale."""
    left, right, back, front = rect
    starts = [(m, len(m.vertices)) for m, *_ in t.finishes]
    length, depth = front - back, right - left
    mid = length / 2
    # Continuous sill with a low drawer beneath each seat. Keep the sight
    # line through both windows open above the contact prints.
    t.box(t.ink, mid, 0.049, 0.415, length - 0.36, 0.098, 0.63, "bottle")
    t.box(t.ink, mid, 0.237, 0.405, length - 0.13, 0.278, 0.682, "bottle")
    for i in range(10):
        w = (length - 0.14) / 10
        x = 0.07 + (i + 0.5) * w
        t.bevel(t.ink, x, 0.237, 0.764, w - 0.01, 0.267, 0.036, 0.006, "workshopPaint")
        t.box(t.metal, x, 0.339, 0.788, 0.236, 0.009, 0.017, "champagne")
    island(
        t.wood,
        mid,
        0.376,
        0.431,
        length - 0.065,
        0.054,
        0.811,
        0.134,
        "timberLight",
        0.011,
    )
    for j in range(2):
        sign = 2 * j - 1
        x = mid + sign * (mid - 1.03)
        seed = j + 9 * side
        top = _alcove(x, 1.87, 5 if side == j else 4, seed)
        if side == j:
            _vine(x - sign * 0.41, top, seed + 10)
        _planter(mid + sign * 4.875, 0.86 if side == j else 1.05, seed)
        island(
            t.linen,
            mid + sign * 3.298,
            0.43,
            0.47,
            1.958,
            0.112,
            0.663,
            0.14,
            "roomLinen",
            0.04,
        )
        island(
            t.linen,
            mid + sign * 3.298,
            0.542,
            0.223,
            1.902,
            0.231,
            0.205,
            0.101,
            "coastLaurel",
            0.058,
        )

    # Thin bronze reveals around each matted landscape. Both sides use the
    # same print atlas as the desk, with no dedicated material or extra map.
    island(t.ink, mid, 0.43, 0.386, 4.377, 1.412, 0.483, 0.226, "workshopPaint", 0.019)
    island(t.wood, mid, 1.842, 0.386, 4.371, 0.044, 0.477, 0.22, "timberLight", 0.009)
    t.box(t.lamp, mid, 1.758, 0.631, 4.001, 0.014, 0.014, "ivory")
    for j in range(3):
        x = mid + (j - 1) * 1.287
        t.bevel(t.metal, x, 1.166, 0.651, 1.181, 0.698, 0.047, 0.011, "champagne")
        t.box(t.linen, x, 1.166, 0.68, 1.156, 0.675, 0.012, "paper")
        t.front(
            t.printed,
            x,
            1.166,
            0.688,
            1.061,
            0.511,
            (575 + 321 * j, 664 + 181 * side, 301, 144),
        )

    for mesh, k in starts:
        local = mesh.vertices[k:]
        assert all(0 <= x <= length and 0 <= -y <= depth for x, y, _ in local)
        if side:
            mesh.vertices[k:] = [(right + y, -back - x, z) for x, y, z in local]
        else:
            mesh.vertices[k:] = [(left - y, x - front, z) for x, y, z in local]


def stacks():
    for side, rect in enumerate(t.items[1:3]):
        window_seat(side, rect)

    for side, (left, right, back, front) in enumerate(t.items[3:5]):
        center, depth = (left + right) / 2, front - back
        bounds = [(m, len(m.vertices)) for m, *_ in t.finishes]
        sign = 1 if side else -1
        island(t.ink, center, 0, 0.38, 4.45, 0.08, 0.59, 0.24, "bottle")
        island(
            t.ink, center, 0.08, 0.39, 4.76, 0.302, 0.742, 0.29, "workshopPaint", 0.017
        )
        island(
            t.wood, center, 0.382, 0.4, 4.77, 0.048, 0.77, 0.312, "timberLight", 0.013
        )
        for j in range(2):
            x = center + sign * (1.38 - j * 1.81)
            seed = 3 + 4 * side + j
            top = _alcove(x, 1.77, 6 - j, seed)
            if j == 0:
                _vine(x, top, seed)
        _planter(center - sign * 1.828, 1.01, 18 + side)
        for mesh, k in bounds:
            assert all(
                left <= x <= right and 0 <= -y <= depth for x, y, _ in mesh.vertices[k:]
            )
            mesh.vertices[k:] = [(x, y - back, z) for x, y, z in mesh.vertices[k:]]


def desk_supports(rect, height):
    left, r, u, v = rect
    z = (u + v) / 2
    for x in [left + 0.58, r - 0.58]:
        island(t.ink, x, 0, z, 0.605, 0.062, 1.16, 0.30, "bottle")
        fluted_leg(x, z)
        island(t.metal, x, 0.7, z, 0.636, height - 0.7, 1.191, 0.315, "champagne")


def table(rect):
    left, r, u, v = rect
    x, z = (left + r) / 2, (u + v) / 2
    desk_supports(rect, 0.742)
    island(t.ink, x, 0.742, z, r - left - 0.142, 0.027, v - u - 0.142, 0.32, "bottle")
    island(t.stone, x, 0.769, z, r - left, 0.07, v - u, 0.4, "chalk", 0.017)


def task_light():
    # Turned metal cap and a frosted lower half with a rolled lip.
    x, z = 1.028, -3.44
    t.lathe(
        t.ink,
        x,
        1.703,
        z,
        [
            (0, 0.212),
            (0.01, 0.215),
            (0.043, 0.202),
            (0.089, 0.169),
            (0.124, 0.123),
            (0.149, 0.053),
            (0.16, 0.028),
        ],
        "bottle",
        48,
    )
    t.disk(t.metal, x, 1.698, z, 0.214, 0.008, "champagne", 48)
    t.lathe(
        t.opal, x, 1.674, z, [(0, 0.002), (0.007, 0.142), (0.024, 0.198)], "ivory", 48
    )


def pendant():
    """A suspended, elliptical timber light over the manuscript table."""
    _, _, u, v = t.items[0]
    z = (u + v) / 2

    def contour(y, r):
        return [
            (cos(pi * i / 48) * (2.22 + r), y, z + sin(pi * i / 48) * (0.59 + r))
            for i in range(97)
        ]

    last = contour(3.213, 0)
    for y, r, m, color in [
        (3.213, 0.048, t.opal, "ivory"),
        (3.213, 0.07, t.metal, "champagne"),
        (3.23, 0.087, t.wood, "timberLight"),
        (3.394, 0.087, t.wood, "timber"),
        (3.394, 0, t.ink, "bottle"),
        (3.213, 0, t.ink, "bottle"),
    ]:
        current = contour(y, r)
        t.sheet(m, [last, current], color)
        last = current
    for i in [13, 35, 61, 83]:
        x2 = cos(pi * i / 48) * (2.22 + 0.039)
        d2 = z + sin(pi * i / 48) * 0.629
        t.R(t.ink, (x2, 3.394, d2), (x2, 5.45, d2), 0.008, "bottle", 6)


def lookout(rect, side):
    """Two sheltered seats with a central tray for the reading terrace."""
    left, r, u, v = rect
    cx, cz = (left + r) / 2, (u + v) / 2
    length = v - u - 0.08
    island(t.ink, cx, 0, cz, 0.781, 0.105, length - 0.39, 0.34, "oil")
    island(t.lamp, cx, 0.105, cz, 0.8, 0.015, length - 0.368, 0.35, "gold")
    island(t.stone, cx, 0.12, cz, 1.1, 0.219, length - 0.05, 0.36, "sandstone", 0.021)
    island(t.wood, cx, 0.339, cz, 1.156, 0.066, length, 0.403, "timberLight", 0.016)
    back = cx - side * 0.445
    island(t.wood, back, 0.405, cz, 0.165, 0.47, length - 0.45, 0.082, "timber", 0.023)
    for j in [-1, 1]:
        center = cz + j * 0.862
        island(
            t.linen,
            cx + side * 0.086,
            0.405,
            center,
            0.86,
            0.117,
            1.29,
            0.155,
            "coastLaurel",
            0.039,
        )
        island(
            t.linen,
            back + side * 0.165,
            0.522,
            center,
            0.165,
            0.384,
            1.263,
            0.081,
            "workshopPaint",
            0.049,
        )
    island(
        t.wood, cx + side * 0.09, 0.405, cz, 0.78, 0.056, 0.374, 0.101, "walnut", 0.01
    )
