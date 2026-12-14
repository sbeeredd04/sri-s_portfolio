"""Two private homes on the public promenade. Coordinates are metres, Y up."""

from math import cos, pi, sin
from random import Random
from mathutils import Vector
from tide_home import (
    B,
    R,
    PALETTE,
    Mesh,
    face,
    bevel,
    tube,
    turn,
    pendant,
    paint,
    metal,
    bulb,
    oak,
    copper,
    rock,
    pane,
    matte,
    finishes,
)

render = Mesh()
finishes.append((render, "Lime render", 0.78, 0, 1, 0, "plaster", 1.68))
PALETTE.update(
    lime="FFF6E2",
    clay="BE8065",
    warmgrey="B8ACA1",
    textile="ECE2CD",
    smoke="648487",
    wax="BD956F",
    iron="303739",
    reed="C6A161",
    kelp="415F46",
    laurel="6E874E",
    celery="A8B87A",
)
rng = Random(8152)


def corner(l, r, back, front, radius):
    """Continuous street edge, starting on the return above the café."""
    cx, cz = l + radius, front - radius
    return (
        [(l, back)]
        + [
            (cx - radius * cos(pi * i / 24), cz + radius * sin(pi * i / 24))
            for i in range(13)
        ]
        + [(r, front)]
    )


def wrap(m, path, low, high, color):
    for (x, z), (u, v) in zip(path, path[1:]):
        face(m, [(x, low, z), (u, low, v), (u, high, v), (x, high, z)], color)


def plate(m, l, r, back, front, radius, y, thickness, color):
    rim = corner(l, r, back, front, radius) + [(r, back)]
    wrap(m, rim + rim[:1], y, y + thickness, color)
    # Triangulated caps retain a continuous corner UV and avoid an n-gon
    # fanning along the silhouette when Draco or Meshopt welds the vertex ring.
    for a, b in zip(rim[:-2], rim[1:-1]):
        for height, points in [(y, [b, a, rim[-1]]), (y + thickness, [a, b, rim[-1]])]:
            face(m, [(x, height, z) for x, z in points], color)


def ledge(l, r, z, y, radius, finish, color, back=-6.78):
    """Chamfered fascia, metal weather cap and a sheltered oak soffit."""
    plate(oak, l + 0.045, r - 0.045, back, z - 0.045, radius - 0.045, y, 0.075, "oak")
    plate(finish, l, r, back, z, radius, y + 0.075, 0.188, color)
    plate(
        copper,
        l - 0.012,
        r + 0.012,
        back - 0.012,
        z + 0.012,
        radius + 0.012,
        y + 0.263,
        0.032,
        "iron",
    )
    cove = corner(l + 0.134, r - 0.15, z - radius - 0.38, z - 0.134, radius - 0.134)
    tube(bulb, [(x, y - 0.004, v) for x, v in cove], 0.012, "buff", 6)


def leaves(x, y, z, width):
    """Planted balcony with trailing vines. Blades fold at the midrib."""
    bevel(rock, (x, y + 0.20, z), (width, 0.40, 0.42), 0.034, "warmgrey")
    B(matte, (x, y + 0.403, z), (width - 0.08, 0.018, 0.346), "coffee")
    for j in range(round(width * 14)):
        root = x + (j + 0.48) * width / round(width * 14) - width / 2
        droop = rng.uniform(0.18, 0.55)
        stem = [(root, y + 0.404, z + 0.058)]
        for k in range(13):
            t = k / 12
            u = root + 0.054 * sin(t * 6 + j)
            v = z + 0.058 + 0.19 * min(1, t * 4)
            h = y + 0.44 + 0.17 * sin(min(t * 4, 1) * pi) - max(t - 0.25, 0) * droop
            a = rng.uniform(-0.76, 0.76) + (-1 if k % 2 else 1) * 1.1
            s = rng.uniform(0.07, 0.136)
            dx, dz = s * sin(a), s * cos(a)
            p = (u, h, v)
            stem.append(p)
            tip = (u + dx, h + (0.085 if k < 4 else -0.112), v + dz)
            mid = (u + dx * 0.56, (tip[1] + h) * 0.5 + 0.032, v + dz * 0.56)
            col = rng.choice(["pine", "laurel", "kelp", "fern", "celery"])
            for side in [-0.36, 0.36]:
                edge = (
                    u + dx * 0.48 - dz * side,
                    mid[1] - 0.027,
                    v + dz * 0.48 + dx * side,
                )
                face(
                    matte, [p, mid, tip, edge] if side < 0 else [edge, tip, mid, p], col
                )

        tube(matte, stem[:5] + stem[5::3] + stem[-1:], 0.005, "pine", 4)


def railing(l, r, z, y, radius):
    path = corner(l, r, z - radius - 0.53, z, radius)
    path.append((r, z - radius - 0.53))
    wrap(pane, path, y + 0.1, y + 0.98, "smoke")
    for h, rad, tone in [(0.99, 0.026, "brass"), (0.09, 0.021, "charcoal")]:
        tube(metal, [(x, y + h, v) for x, v in path], rad, tone, 8)
    for x, v in [
        path[0],
        path[1],
        path[7],
        path[-3],
        path[-2],
        path[-1],
        *((l + radius + (r - l - radius) * i / 3, z) for i in [1, 2]),
    ]:
        B(paint, (x, y + 0.49, v), (0.032, 0.98, 0.032), "charcoal")


def curtain(x, z, y, h, w, along=False):
    path = []
    for i in range(31):
        u = w * i / 30
        v = 0.047 * cos(i * pi / 2.5)
        path.append((x + v, z + u) if along else (x + u, z + v))
    wrap(matte, path, y + 0.046, y + h, "textile")


def room(l, r, z, y, h, shade, bounce, index):
    """Inhabited three-metre-deep corner room with a private return to the rear."""
    back = z - 3.06
    x = (l + r) * 0.5
    w = r - l
    cy = y + h * 0.5
    radius = 0.91 if index else 0.63
    # Full-width back wall. The lit surface is recessed inside the room.
    B(render, (x, cy, (back - 6.56) / 2), (w, h, back + 6.56), shade)
    B(
        bounce,
        (x, cy, back + 0.011),
        (w - 0.18, h - 0.06, 0.02),
        "wax" if index == 1 else "warmgrey",
    )
    B(oak, (r - 0.087, cy, z - 1.53), (0.174, h, 3.06), "oak")
    profile = corner(l, r - 0.11, back, z, radius)
    wrap(pane, profile, y + 0.046, y + h - 0.046, "white")
    for offset in [0.046, h - 0.046]:
        wrap(paint, profile, y + offset - 0.046, y + offset + 0.046, "iron")
    for u, v in [
        profile[0],
        profile[1],
        profile[-2],
        profile[-1],
        (l, back + 0.94),
        (l + radius + (w - radius) * 0.48, z),
    ]:
        B(paint, (u, cy, v), (0.058, h, 0.061), "charcoal")
        B(metal, (u - 0.025, cy, v + 0.028), (0.012, h, 0.012), "brass")
    curtain(l + 0.14, back + 0.065, y, h, 0.65, True)
    curtain(r - 0.985, z - 0.16, y, h, 0.77)
    # The two apartments have different screened sides and hanging lights.
    for k in range(10 if index == 1 else 7):
        u, v = (
            (r - 0.20 - k * 0.128, z + 0.045)
            if index == 1
            else (l - 0.038, back + 0.115 + k * 0.146)
        )
        B(
            oak,
            (u, cy, v),
            (0.046, h, 0.171) if index == 1 else (0.145, h, 0.054),
            "oak",
        )
    # Slab-front credenza with shadow line, books, a ceramic vase and a framed
    # relief print of the bay or the desert behind the lamp.
    B(paint, (x, y + 0.099, back + 0.38), (w * 0.69, 0.198, 0.47), "ink")
    bevel(oak, (x, y + 0.424, back + 0.39), (w * 0.73, 0.49, 0.58), 0.023, "oak")
    for i in range(4):
        B(
            oak,
            (x + (i - 1.5) * w * 0.179, y + 0.423, back + 0.69),
            (w * 0.179 - 0.013, 0.444, 0.032),
            "wax",
        )
    for i in range(5):
        B(
            matte,
            (x - 0.36, y + 0.695 + i * 0.052, back + 0.41),
            (0.32 + i * 0.013, 0.052, 0.226),
            ["linen", "terra", "teal", "linen", "iron"][i],
        )
    turn(
        matte,
        (x + 0.58, y + 0.669, back + 0.45),
        [(0, 0.085), (0.08, 0.15), (0.26, 0.115), (0.34, 0.058), (0.38, 0.058)],
        "teal",
        14,
    )
    bevel(oak, (x - 0.12, y + 1.71, back + 0.063), (1.51, 1.25, 0.081), 0.012, "coffee")
    B(matte, (x - 0.12, y + 1.71, back + 0.107), (1.447, 1.19, 0.01), "linen")
    B(
        matte,
        (x - 0.12, y + 1.71, back + 0.114),
        (1.22, 0.98, 0.009),
        "smoke" if index else "clay",
    )
    R(
        matte,
        (x + 0.118, y + 1.885, back + 0.119),
        (x + 0.118, y + 1.885, back + 0.125),
        0.181,
        "buff",
        24,
    )
    # Three coloured paper cuts, each with its own silhouette and shadow gap.
    inks = ("teal", "pine", "iron") if index else ("terra", "plum", "coffee")
    for layer, tone in enumerate(inks):
        depth = back + 0.13 + 0.005 * layer
        ridge = []
        for step in range(25):
            t = step / 24
            u = x - 0.73 + 1.22 * t
            height = 1.65 - 0.134 * layer + 0.074 * sin(t * 8 + layer * 2 + index)
            height += 0.039 * sin(13 * t + layer - 1)
            ridge.append(((u, y + 1.22, depth), (u, y + height, depth)))
        for (a, b), (c, d) in zip(ridge, ridge[1:]):
            face(matte, [a, c, d, b], tone)
    pendant(l + 1.29, y + h - 0.84, z - 0.9, 0.213, y + h)
    if index == 0:
        pendant(l + 1.72, y + h - 1.18, z - 0.9, 0.123, y + h)


def entrance(x, side, card, lantern, bounce):
    # Recess, sidelight, door jambs, drained sill and fluted oak pivot leaf.
    z = 3.97
    B(paint, (x, 1.455, z - 0.07), (1.78, 2.91, 0.17), "ink")
    for d in [-0.85, 0.85]:
        B(oak, (x + d, 1.455, 4.238), (0.119, 2.91, 0.59), "oak")
    B(oak, (x, 2.695, 4.23), (1.62, 0.43, 0.56), "wax")
    B(bounce, (x - 0.665 * side, 1.253, z + 0.062), (0.201, 2.385, 0.012), "warmgrey")
    for i in range(5):
        B(
            metal,
            (x - (0.585 + i * 0.04) * side, 1.253, z + 0.104),
            (0.015, 2.385, 0.039),
            "bronze",
        )
    B(oak, (x + 0.075 * side, 1.24, z + 0.061), (1.232, 2.39, 0.084), "oak")
    for i in range(13):
        B(
            oak,
            (x + (0.16 - i * 0.052) * side, 1.236, z + 0.12),
            (0.033, 2.352, 0.048),
            "oak",
        )
    handle = x + 0.509 * side
    R(metal, (handle, 0.649, z + 0.194), (handle, 1.685, z + 0.194), 0.023, "gilt", 10)
    for height in [0.714, 1.62]:
        R(
            metal,
            (handle, height, z + 0.098),
            (handle, height, z + 0.194),
            0.019,
            "brass",
            8,
        )
    B(metal, (x + 0.075 * side, 0.077, z + 0.148), (1.23, 0.09, 0.02), "bronze")
    B(bulb, (x, 2.475, 4.276), (1.316, 0.014, 0.024), "buff")
    bevel(rock, (x, 0.006, 4.563), (1.569, 0.012, 1.14), 0.004, "plinth")
    for i in range(9):
        B(paint, (x, 0.013, 4.621 + i * 0.044), (1.26, 0.002, 0.013), "iron")
    marker = x + 1.12 * side
    lantern(marker, 1.927, 4.493)
    B(metal, (marker, 1.438, 4.518), (0.257, 0.295, 0.052), "brass")
    card((marker, 1.438, 4.547), 0.235, 0.274, "west" if side == 1 else "east")


def laurel(x, z, side):
    """Stoneware, understory and a pruned bay with a three-branch crown."""
    # The pot sits on the paver. Its lip and foot are turned back into the clay.
    turn(
        rock,
        (x, 0, z),
        [
            (0, 0.241),
            (0.017, 0.25),
            (0.045, 0.25),
            (0.068, 0.279),
            (0.171, 0.316),
            (0.314, 0.345),
            (0.472, 0.347),
            (0.517, 0.342),
            (0.535, 0.351),
            (0.549, 0.349),
            (0.558, 0.335),
            (0.558, 0.304),
            (0.504, 0.293),
        ],
        "lime",
        28,
    )
    turn(metal, (x, 0.509, z), [(0, 0.344), (0.011, 0.347)], "bronze", 28)
    turn(matte, (x, 0.505, z), [(0, 0.298), (0.009, 0.298)], "coffee")
    up = Vector((0, 1, 0))
    base = Vector((x, 0.51, z))

    def blade(root, angle, size, lean, shade):
        along = Vector((cos(angle), 0, sin(angle)))
        across = along.cross(up)
        tip = root + size * (along + up * lean)
        mid = root.lerp(tip, 0.46) + up * 0.18 * size
        width = across * size * 0.224
        face(matte, [root, mid - width, tip, mid + width], shade)

    for i in range(64):
        a = i * 2.4
        root = base + Vector((cos(a), 0, sin(a))) * rng.uniform(0.08, 0.238)
        blade(
            root,
            a,
            rng.uniform(0.088, 0.168),
            rng.uniform(-0.09, 0.81),
            rng.choice(["kelp", "moss", "fern"]),
        )
    for j in range(3):
        a = 2 * pi * j / 3 + side * 0.65
        outward = Vector((cos(a), 0, sin(a)))
        height = (1.48, 1.21, 1.045)[j]

        def branch(t):
            return (
                base
                + outward * (0.034 + 0.22 * t * t)
                + up * (height * t)
                + Vector((side * 0.069 * sin(t * 5), 0, -0.042 * sin(t * 5)))
            )

        # Taper along a gently curved spine with irregular radial sections.
        rings = []
        for i in range(10):
            t = i / 9
            offset = 0.013 + 0.033 * (1 - t) ** 1.5
            rings.append(
                [
                    branch(t) + Vector((cos(k * pi / 4), 0, sin(k * pi / 4))) * offset
                    for k in range(8)
                ]
            )
        for row, other in zip(rings, rings[1:]):
            for k in range(8):
                face(oak, [row[k - 1], other[k - 1], other[k], row[k]], "warmgrey")
        for k in range(8):
            angle = a + 2.4 * k
            start = branch(0.35 + 0.085 * k)
            direction = Vector((cos(angle), 0, sin(angle)))
            end = start + direction * (0.23 - 0.011 * k) + up * rng.uniform(0.217, 0.36)
            tube(
                oak,
                [start, start.lerp(end, 0.41) + direction * 0.058, end],
                0.012,
                "warmgrey",
                5,
            )
            for i in range(5):
                b = angle + i * 2.4
                root = start.lerp(end, 0.94 - i * 0.084) + direction * 0.028
                twig = Vector(
                    (0.118 * cos(b), rng.uniform(0.093, 0.194), 0.112 * sin(b))
                )
                R(matte, root, root + twig, 0.005, "kelp", 4)
                for step in range(9):
                    t = 0.16 + 0.105 * step
                    blade(
                        root + t * twig,
                        b + step * 2.4,
                        rng.uniform(0.083, 0.14),
                        rng.uniform(-0.44, 0.95),
                        rng.choice(
                            ["pine", "kelp", "fern", "laurel", "celery"]
                            if step > 5
                            else ["pine", "fern", "kelp"]
                        ),
                    )


def residences(card, bounce, lantern):
    for l, r, x, side, planter, shade in [
        (21.09, 26.47, 25.03, 1, 22.65, "lime"),
        (26.56, 30.93, 27.82, -1, 29.7, "clay"),
    ]:
        w = r - l
        B(render, ((l + r) / 2, 1.463, -1.402), (w, 2.926, 10.53), shade)
        # Solid masonry returns on both sides of the door.
        for a, b in [(l, x - 0.832), (x + 0.832, r)]:
            B(render, ((a + b) / 2, 1.459, 4.174), (b - a, 2.918, 0.641), shade)
            B(rock, ((a + b) / 2, 0.135, 4.51), (b - a, 0.27, 0.058), "plinth")
        entrance(x, side, card, lantern, bounce)
        width = (x - 0.995 - l - 0.146) if side == 1 else (r - 0.15 - x - 1.04)
        u = l + 0.146 + width * 0.5 if side == 1 else r - 0.15 - width * 0.5
        B(paint, (u, 1.461, 4.511), (width, 2.222, 0.028), "iron")
        B(bounce, (u, 1.461, 4.531), (width - 0.14, 2.084, 0.014), "wax")
        curtain(u - width / 2 + 0.11, 4.607, 0.459, 1.997, width - 0.22)
        wrap(
            pane, [(u - width / 2, 4.688), (u + width / 2, 4.688)], 0.44, 2.52, "smoke"
        )
        for v in [0.389, 2.544]:
            bevel(copper, (u, v, 4.629), (width + 0.065, 0.089, 0.255), 0.014, "iron")
        for i in range(3):
            B(
                paint,
                (u + (i - 1) * (width - 0.049) / 2, 1.459, 4.68),
                (0.056, 2.102, 0.086),
                "iron",
            )
        for i in range(7):
            B(
                oak,
                (u - side * (width / 2 - 0.092 - i * 0.098), 1.459, 4.717),
                (0.036, 2.092, 0.139),
                "oak",
            )
        laurel(planter, 5.367, side)

    # Low pale corner house. Balcony returns over the café with a warm cove.
    ledge(21.088, 26.497, 5.824, 2.906, 1.232, render, "lime")
    room(21.249, 26.366, 4.611, 3.201, 2.894, "lime", bounce, 0)
    railing(21.203, 26.384, 5.704, 3.201, 1.117)
    leaves(24.855, 3.201, 5.362, 2.446)
    ledge(21.056, 26.489, 5.234, 6.095, 1.176, render, "lime")
    plate(copper, 21.211, 26.369, -6.55, 4.98, 1.07, 6.39, 0.107, "iron")
    # Full-height vertical screen, with a return around the rear corner.
    for i in range(38):
        B(oak, (21.16, 4.645, -6.444 + i * 0.212), (0.173, 2.883, 0.067), "oak")
    # Taller, narrower bronze house. Deep planted terrace below the penthouse.
    ledge(26.538, 30.97, 5.042, 2.906, 0.828, copper, "iron")
    room(26.686, 30.879, 4.692, 3.201, 2.874, "clay", bounce, 1)
    ledge(26.524, 30.982, 5.314, 6.075, 1.19, copper, "iron")
    railing(26.656, 30.876, 5.192, 6.37, 1.064)
    leaves(28.17, 6.37, 4.836, 2.254)
    room(26.757, 30.835, 3.839, 6.37, 2.738, "lime", bounce, 2)
    ledge(26.494, 30.988, 4.345, 9.108, 1.135, copper, "iron")
    plate(render, 26.631, 30.832, -6.54, 4.11, 1.041, 9.403, 0.103, "clay")
    for i in range(24):
        B(oak, (26.664, 7.748, -6.407 + i * 0.301), (0.208, 2.716, 0.084), "wax")
