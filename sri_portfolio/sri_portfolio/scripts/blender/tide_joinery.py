"""Details local to the six public wings. World coordinates in metres, Y up."""

from math import cos, pi, sin
from mathutils import Vector
from mathutils.geometry import delaunay_2d_cdt
import tide_places as t
from tide_places import P, R, box, bevel, lathe, disk, text, path


def finish_floor(bounds, fixtures, tint):
    # Sample indirect contact at the plinths instead of interpolating across
    # the full 23 m deck. One uninterrupted material, no coplanar shadow cards.
    a, b, u, v = bounds
    t.floor.box(((a + b) / 2, -(u + v) / 2, -0.119), (b - a, v - u, 0.238), tint, omit=("top",))
    t.floor.contacts = fixtures

    def cuts(lo, hi, ix):
        return sorted(
            set(
                [lo, hi]
                + [
                    round(x + off, 4)
                    for f in fixtures
                    for x in f[ix : ix + 2]
                    for off in (-0.52, -0.12, 0, 0.12, 0.52)
                    if lo < x + off < hi
                ]
            )
        )

    # Extra contact samples only at the legs. A regular grid at this pitch
    # would add hundreds of thousands of redundant triangles to the aisles.
    points = [(x, z) for x in cuts(a, b, 0) for z in cuts(u, v, 2)]
    # Floor construction runs last, so each leg sets its own footprint.
    supports = set()
    for mesh, *_ in t.finishes:
        if mesh not in (t.metal, t.ink, t.wood, t.steel):
            continue
        for x, y, h in mesh.vertices:
            if abs(h) < 0.002 and any(
                lx <= x <= rx and bz <= -y <= fz for lx, rx, bz, fz in fixtures
            ):
                supports.add((round(x / 0.086) * 0.086, round(-y / 0.086) * 0.086))
    for x, z in sorted(supports):
        points.append((x, z))
        for dx, dz in ((0.181, 0), (-0.181, 0), (0, 0.181), (0, -0.181)):
            points.append((x + dx, z + dz))
    vertices, _, faces, *_ = delaunay_2d_cdt([Vector(pt) for pt in points], [], [], 0, 0.002, False)
    for face in faces:
        P(t.floor, [(vertices[j].x, 0, vertices[j].y) for j in reversed(face)], tint)


def beam(x, y, z, width, ceiling, brass=False):
    # Folded reflector, recessed lens, suspension eyes and end caps.
    tone = "brass" if brass else "iron"
    for sign in [-1, 1]:
        cx = x + sign * width * 0.414
        R(t.metal, (cx, y + 0.115, z), (cx, ceiling, z), 0.011, tone, 8)
        disk(t.metal, cx, y + 0.114, z, 0.034, 0.063, tone, 12)
        bevel(t.metal, x + sign * width / 2, y + 0.061, z, 0.034, 0.14, 0.199, 0.015, tone)
    bevel(t.ink, x, y + 0.085, z, width, 0.092, 0.189, 0.026, "charcoal")
    box(t.metal, x, y + 0.054, z + 0.093, width, 0.062, 0.016, tone)
    box(t.opal, x, y + 0.014, z, width - 0.08, 0.05, 0.105, "ivory")


def foundry(plan, lights):
    for i, (p, *_) in enumerate(lights):
        beam(*p, 3.3 if i < 2 else 3.77, 6.57)
    x = plan["stops"][0]["stand"][0]
    # A single carrier assembly ties both displays to the two uprights.
    bevel(t.metal, x, 1.42, -3.45, 2.59, 0.078, 0.095, 0.019, "iron")
    for sign in (-1, 1):
        px = x + sign * 0.804
        box(t.metal, px, 1.638, -3.196, 1.548, 0.862, 0.002, "steel")
        for j in range(6):
            disk(
                t.ink,
                px - 0.327 + j * 0.062,
                1.205,
                -3.198,
                0.008,
                0.01,
                "iron",
                8,
                "z",
            )
        path(
            t.ink,
            [
                (px, 1.35, -3.464),
                (px, 1.23, -3.542),
                (px, 0.99, -3.55),
                (px, 0.916, -3.52),
            ],
            0.015,
            "oil",
        )
        disk(t.metal, px, 0.916, -3.52, 0.042, 0.009, "iron", 16)
        # Captive perimeter gasket, board standoffs, bus sockets and heat sinks.
        for z in (-2.864, -2.22):
            box(t.metal, x + sign * 0.258, 1.002, z, 0.493, 0.009, 0.007, "safety")
        for j in range(5):
            cx = x + sign * (0.075 + j * 0.087)
            for z in (-2.282, -2.802):
                box(t.ink, cx, 1.01, z, 0.062, 0.027, 0.046, "charcoal")
                box(t.metal, cx, 1.025, z, 0.026, 0.006, 0.032, "steel")
        for j in range(11):
            box(
                t.metal,
                x + sign * 0.515,
                1.034,
                -2.734 + j * 0.038,
                0.054,
                0.066,
                0.009,
                "steel",
            )
        for z in (-2.822, -2.249):
            disk(t.metal, x + sign * 0.57, 1.162, z, 0.021, 0.006, "brass", 6)
        box(t.metal, x + sign * 0.642, 1.125, -2.542, 0.014, 0.047, 0.683, "steel")
        for z in (-2.89, -2.194):
            box(t.metal, x + sign * 0.323, 1.123, z, 0.646, 0.046, 0.018, "iron")
    text(t.linen, "SYSTEMS", x, 1.124, -2.184, 0.278, 0.024, "ivory")
    # Aluminum flight-case channels frame the hardware and protect the edge.
    for left, r, b, f in plan["blockers"][11:13]:
        top = 0.916 if left < 19 else 0.804
        bevel(
            t.ink,
            (left + r) / 2,
            top - 0.066,
            f - 0.018,
            r - left - 0.08,
            0.075,
            0.016,
            0.007,
            "iron",
        )
        for s in (-1, 1):
            box(
                t.metal,
                (left + r) / 2,
                top - 0.066 + s * 0.026,
                f - 0.009,
                r - left - 0.14,
                0.006,
                0.007,
                "steel",
            )
            for idx in range(6):
                disk(
                    t.metal,
                    (left + r) / 2 + s * ((r - left) * 0.5 - 0.137 - 0.12 * idx),
                    top - 0.066,
                    f - 0.009,
                    0.012,
                    0.008,
                    "brass",
                    8,
                    "z",
                )


def recital(mid):
    # Pin block, paired string bridges and the inside of the piano lid.
    path(
        t.metal,
        [
            (mid + u, 1.328, z)
            for u, z in [
                (-1.089, -3.29),
                (-1.089, -4.71),
                (-0.91, -5.04),
                (-0.67, -5.22),
                (-0.37, -5.12),
                (0.12, -4.31),
                (0.972, -3.64),
                (0.972, -3.29),
                (-1.089, -3.29),
            ]
        ],
        0.032,
        "brass",
        10,
    )
    for i in range(4):
        x = mid - 0.858 + i * 0.46
        R(
            t.metal,
            (x, 1.323, -3.37),
            (x - 0.09, 1.323, -4.71 + i * 0.287),
            0.029,
            "brass",
            10,
        )
    for i in range(44):
        x = mid - 0.99 + i * 0.046
        disk(t.metal, x, 1.307, -3.412, 0.014, 0.061, "steel", 8)

    # A shaped music desk. The brass ledge and opening frame the strings.
    def coord(x, y):
        return (mid + x, 1.31 + y, -3.12 - 0.32 * y)

    for sign in (-1, 1):
        R(
            t.metal,
            coord(sign * 0.448, 0),
            coord(sign * 0.448, 0.32),
            0.019,
            "brass",
            10,
        )
    path(
        t.ink,
        [coord(0.449 * cos(i * pi / 24), 0.318 + 0.109 * sin(i * pi / 24)) for i in range(25)],
        0.028,
        "oil",
        10,
    )
    for i in range(7):
        R(
            t.ink,
            coord((i - 3) * 0.113, 0.05),
            coord((i - 3) * 0.113, 0.313),
            0.015,
            "oil",
            8,
        )
    for y in (0.05, 0.318):
        R(t.ink, coord(-0.45, y), coord(0.45, y), 0.022, "midnight", 10)
    bevel(t.wood, mid, 1.345, -3.064, 1.041, 0.039, 0.148, 0.016, "walnut")
    box(t.linen, mid, 1.179, -3.055, 2.04, 0.009, 0.019, "scarlet")
    # Recessed seam, domed seat buttons and a brass stretcher on the bench.
    for i in range(5):
        for j in [-1, 1]:
            disk(
                t.linen,
                mid - 0.4 + i * 0.2,
                0.61,
                -2.054 + j * 0.114,
                0.018,
                0.008,
                "upholstery",
                10,
            )
    bevel(t.wood, mid, 0.431, -2.054, 1.023, 0.055, 0.501, 0.024, "walnut")
    for sign in [-1, 1]:
        for k in (-1, 1):
            disk(
                t.metal,
                mid + 0.427 * sign,
                0,
                -2.054 + k * 0.18,
                0.034,
                0.062,
                "brass",
                12,
            )


def theatre(plan, lights):
    for p, *_ in lights[2:]:
        x, y, z = p
        lathe(
            t.metal,
            x,
            y,
            z,
            [(0, 0.27), (0.025, 0.286), (0.042, 0.281), (0.16, 0.171), (0.214, 0.127)],
            "brass",
            32,
        )
        disk(t.opal, x, y - 0.012, z, 0.255, 0.026, "gold", 28)
        disk(t.ink, x, y + 0.212, z, 0.087, 0.129, "iron", 20)
        R(t.metal, (x, y + 0.32, z), (x, 6.67, z), 0.014, "iron", 8)
    # Acoustic linings, not flat walls. Alternating gaps have a felt backing.
    for index, stop in enumerate(plan["stops"]):
        x = stop["stand"][0]
        side = 1 if index == 0 else -1
        rear = x + side * 5.36
        box(t.linen, rear, 2.28, -2.68, 0.043, 4.32, 9.32, "claret")
        for k in range(47):
            z = -7.29 + k * 0.199
            d = 0.072 + 0.105 * (0.5 + 0.5 * cos(k * 0.31))
            box(t.wood, rear - side * d / 2, 2.28, z, d, 4.33, 0.083, "walnut")
        for h in (0.16, 3.89, 4.38):
            box(t.metal, rear - side * 0.184, h, -2.68, 0.027, 0.045, 9.32, "brass")
        box(t.lamp, rear - side * 0.186, 0.206, -2.68, 0.021, 0.014, 9.32, "gold")
    # Theater aisles use a brass-edged runner with low pin lights.
    x = plan["stops"][0]["stand"][0]
    for sign in (-1, 1):
        u = x + sign * 1.062
        box(t.metal, u, 0.002, -1.658, 0.014, 0.003, 8.28, "brass")
        for i in range(8):
            disk(t.lamp, u, 0.004, 1.837 - i * 1.051, 0.039, 0.003, "gold", 12)
    for sign in (-1, 1):
        u = x + 4.49 * sign
        for j in (-1, 1):
            h = 2.274 + j * 1.052
            disk(t.metal, u, h, -7.36, 0.032, 0.79, "brass", 12, "z")
            lathe(
                t.metal,
                u,
                h,
                -6.58,
                [(0, 0.211), (0.036, 0.246), (0.102, 0.155)],
                "brass",
                18,
                "z",
            )
            disk(t.opal, u, h, -6.48, 0.138, 0.032, "gold", 18, "z")
