"""Original shoreline prototype hall and upper community workroom, Blender local metres."""

from math import cos, sin, pi
from pathlib import Path
import json

PLAN = json.loads(
    (
        Path(__file__).resolve().parents[2] / "app/lib/prototype-hall-layout.json"
    ).read_text()
)
PALETTE.update(
    hallZinc="416971",
    hallFascia="26464B",
    hallRib="B26D44",
    hallStone="BAAC97",
    hallIvory="E5D6B9",
    hallRail="46545D",
    hallUmber="705344",
    hallTile="638185",
    hallOchre="CCA672",
    hallMint="91ADA1",
    hallCreek="21538E",
    hallPine="557B65",
    hallBlue="436682",
    hallChalk="F1DBAA",
    hallWarm="D4A96C",
)


def flat_window(s, gl, a, b, y, low, high, divisions):
    frame(s, a, b, y, low, high, tone="hallRail", width=0.09)
    for i in range(1, divisions):
        x = a + (b - a) * i / divisions
        s.box((x, y, (low + high) / 2), (0.08, 0.12, high - low), "hallRail")
    s.box(((a + b) / 2, y, high - 0.51), (b - a, 0.11, 0.07), "hallRail")
    glass_quad(gl, a + 0.045, b - 0.045, y + 0.02, low + 0.045, high - 0.045)


def section(m, loop1, loop2, tone):
    for i, a in enumerate(loop1):
        j = (i + 1) % len(loop1)
        m.face([a, loop1[j], loop2[j], loop2[i]], tone)


def hall_build(s, t, gl, relief, route):
    s.box((0, 0, 0.10), (24, 10, 0.20), "hallStone")
    # Deep segmental western roof, a vertical daylight slot, then a smaller
    # descending eastern wing. A continuous 2.1 m high headspace survives
    # under the shortest beams. The front and sea-facing ribs are real frames.
    profiles = []
    for left, right, rise, drop in [(-12, 1.45, 4.84, 4.25), (1.65, 12, 6.92, -2.10)]:
        pts = []
        for j in range(17):
            u = j / 16
            z = (
                rise + drop * sin(u * pi / 2)
                if left < 0
                else rise + drop * (1 - cos(u * pi / 2))
            )
            pts.append((left + (right - left) * u, z))
        profiles.append(pts)
    for points in profiles:
        for (x0, h0), (x1, h1) in zip(points, points[1:]):
            low, top = -5.18, 5.18
            upper = [(x0, low, h0), (x1, low, h1), (x1, top, h1), (x0, top, h0)]
            lower = [(x, y, z - 0.18) for x, y, z in upper]
            s.face(upper, "hallZinc")
            s.face(list(reversed(lower)), "hallIvory")
            for side in [0, 2]:
                j = (side + 1) % 4
                s.face([upper[side], upper[j], lower[j], lower[side]], "hallFascia")
            for y in [-4.94, 0, 4.94]:
                # Strap the segmented laminated rib to the roof underside.
                s.face(
                    [
                        (x0, y - 0.095, h0 - 0.18),
                        (x1, y - 0.095, h1 - 0.18),
                        (x1, y - 0.095, h1 - 0.52),
                        (x0, y - 0.095, h0 - 0.52),
                    ],
                    "hallRib",
                )
                s.face(
                    [
                        (x0, y + 0.095, h0 - 0.52),
                        (x1, y + 0.095, h1 - 0.52),
                        (x1, y + 0.095, h1 - 0.18),
                        (x0, y + 0.095, h0 - 0.18),
                    ],
                    "hallRib",
                )
                s.face(
                    [
                        (x0, y - 0.095, h0 - 0.52),
                        (x1, y - 0.095, h1 - 0.52),
                        (x1, y + 0.095, h1 - 0.52),
                        (x0, y + 0.095, h0 - 0.52),
                    ],
                    "oak",
                )
        for k, (x, h) in enumerate(points):
            if k % 2 == 0:
                t.box((x, 0, h + 0.016), (0.031, 10.32, 0.031), "hallFascia")
    # Clerestory and transverse seam: stage light enters the west bay from the
    # east. Its glazing is transparent and its mullions tie back to the ridge.
    for i in range(6):
        y0 = -4.98 + 1.66 * i
        y1 = y0 + 1.66
        gl.face(
            [(1.55, y0, 7.04), (1.55, y1, 7.04), (1.55, y1, 8.96), (1.55, y0, 8.96)],
            "glass",
        )
        t.box((1.55, y0, 8), (0.12, 0.085, 2.08), "hallRail")
    for h in [6.98, 9.02]:
        s.box((1.55, 0, h), (0.26, 10.34, 0.14), "hallRib")
    for y, sign in [(-4.84, -1), (4.84, 1)]:
        if sign < 0:
            openings = [
                (-10.8, -7.72, 0.87, 3.88),
                (PLAN["doorX"] - 2.18, PLAN["doorX"] + 2.18, 0.2, 3.88),
                (-2.28, 0.86, 0.87, 3.88),
                (2.55, 7.15, 0.87, 3.88),
                (7.85, 10.98, 0.87, 3.88),
            ]
        else:
            openings = [
                (-10.84, -5.40, 0.86, 3.91),
                (-4.65, 0.85, 0.86, 3.91),
                (2.48, 6.82, 0.86, 3.91),
                (7.50, 10.96, 0.86, 3.91),
            ]
        wall(
            s,
            (-12, 12, 0.2, 4.18),
            (0, y, 0),
            (1, 0, 0),
            (0, sign, 0),
            openings,
            "hallStone",
            depth=0.32,
            interior="hallIvory",
            reveal="hallOchre",
        )
        for a, b, lo, hi in openings:
            if lo < 0.3:
                # Upper transom and two folded leaves stand beside the actual
                # 4 m clear approach. Their stile returns are visible from the ramp.
                flat_window(t, gl, a, b, y + 0.10, 2.87, hi, 2)
                for x in [a + 0.025, b - 0.025]:
                    t.box((x, y - 0.01, 1.57), (0.10, 0.16, 2.74), "hallRail")
                    t.box((x, y + 0.49, 1.57), (0.13, 0.86, 2.71), "hallZinc")
                    t.box((x, y + 0.57, 1.54), (0.21, 0.17, 0.067), "hallWarm")
            else:
                flat_window(t, gl, a, b, y - 0.03, lo, hi, 2)
                s.box(
                    ((a + b) / 2, y + sign * 0.16, lo - 0.07),
                    (b - a + 0.24, 0.30, 0.13),
                    "hallIvory",
                )
        for pts in profiles:
            for k, ((a, za), (b, zb)) in enumerate(zip(pts, pts[1:])):
                gl.face(
                    [(a, y, 4.22), (b, y, 4.22), (b, y, zb - 0.53), (a, y, za - 0.53)],
                    "glass",
                )
                if k % 2 == 0:
                    t.box(
                        (a, y, (za - 0.51 + 4.18) / 2),
                        (0.072, 0.13, za - 0.51 - 4.18),
                        "hallRail",
                    )
        s.box((0, y + sign * 0.015, 4.18), (24, 0.35, 0.17), "hallFascia")
        for x in [-11.52, -5.02, 1.55, 7.18, 11.55]:
            height = 8.90 if x == 1.55 else 4.08
            if x != -5.02 or sign > 0:
                s.box(
                    (x, y - sign * 0.38, height / 2 + 0.10),
                    (0.23, 0.32, height - 0.2),
                    "hallRib",
                )
        # Landward door hood tracks the original approach only, without an
        # in-path post. The seaward windows have a cast sill and copper storm lip.
        if sign < 0:
            s.bevel_box((-4.98, -4.95, 3.99), (4.76, 0.47, 0.095), 0.018, "hallZinc")
    for side in [-1, 1]:
        x = side * 11.84
        holes = [(-3.82, -0.33, 1.0, 3.70), (0.33, 3.82, 1.0, 3.70)]
        wall(
            s,
            (-4.68, 4.68, 0.2, 4.72),
            (x, 0, 0),
            (0, 1, 0),
            (side, 0, 0),
            holes,
            "hallStone",
            depth=0.32,
            interior="hallIvory",
        )
        for a, b, lo, hi in holes:
            gl.face([(x, a, lo), (x, b, lo), (x, b, hi), (x, a, hi)], "glass")
            for y in [a, (a + b) / 2, b]:
                t.box((x, y, (lo + hi) / 2), (0.10, 0.10, hi - lo), "hallRail")
    # Three open steel bents carry the long roof at its spring points. Near
    # views can see their actual paired chords and pierced web, rather than a
    # solid dark slab over the glazing.
    for y in [-4.42, 0, 4.42]:
        for pts in profiles:
            count = len(pts)
            for k in range(0, count - 1, 2):
                x, h = pts[k]
                u, v = pts[k + 2]
                t.rod((x, y, h - 0.48), (u, y, v - 0.83), 0.046, "hallRail", 5)
                t.rod((x, y, h - 0.84), (u, y, v - 0.84), 0.065, "hallFascia", 6)
    # A fabricated, waist-height contour table. Each solid tier has its own
    # visible edge. This illustrative watershed is wholly fictional.
    cx, h, cz = PLAN["bench"]
    by = -cz
    s.bevel_box(
        (cx, by, h), tuple(PLAN["benchSize"][i] for i in [0, 2, 1]), 0.045, "hallUmber"
    )
    for x in [cx - 1.51, cx + 1.51]:
        for y in [by - 0.79, by + 0.79]:
            t.box((x, y, 0.64), (0.115, 0.115, 0.88), "hallRail")
        t.rod((x, by - 0.79, 0.52), (x, by + 0.79, 0.52), 0.056, "hallRail", 6)
    floor = h + PLAN["benchSize"][1] / 2
    s.bevel_box((cx, by, floor + 0.041), (3.58, 1.93, 0.082), 0.018, "hallOchre")
    for i in range(6):
        rx = 1.39 - i * 0.14
        ry = 0.70 - i * 0.073
        ox = cx - 0.16 - i * 0.06
        oy = by + 0.01 + i * 0.028
        pts = []
        for j in range(28):
            a = j * 2 * pi / 28
            bias = 1 + 0.07 * sin(3 * a + i * 0.17) + 0.057 * cos(5 * a - 0.42)
            pts.append((ox + rx * bias * cos(a), oy + ry * bias * sin(a)))
        low = floor + 0.082 + i * 0.069
        top = low + 0.069
        lower = [(x, y, low) for x, y in pts]
        upper = [(x, y, top) for x, y in pts]
        section(relief, lower, upper, "hallOchre")
        relief.face(
            upper,
            ["hallMint", "hallPine", "hallMint", "hallPine", "hallOchre", "hallIvory"][
                i
            ],
        )

    # A printed catchment line on a public model, shown and hidden by the
    # visitor. Its top height is calculated against the exported solid tiers.
    def ridge_height(x, y):
        hh = floor + 0.082
        for f in relief.faces:
            if len(f) < 5:
                continue
            polygon = [relief.vertices[i] for i in f]
            inside = False
            for i, (a, b, _) in enumerate(polygon):
                c, d, _ = polygon[i - 1]
                if (b > y) != (d > y) and x < (c - a) * (y - b) / (d - b) + a:
                    inside = not inside
            if inside:
                hh = max(hh, polygon[0][2])
        return hh + 0.018

    def stream_pair(x, y, z, width):
        return [(x, y + width, z), (x, y - width, z)]

    def ribbon(start, end):
        route.face([start[0], end[0], end[1], start[1]], "hallCreek")

    # Drain the near slope so a standing visitor on either side can follow both
    # tributaries to their outlet. Fold the inlay down every real terrace edge.
    for branch in [1, -1]:
        width = 0.052 if branch == 1 else 0.035
        previous = None
        for k in range(33 if branch == 1 else 17):
            u = k / 32
            x = cx - 0.39 - 1.22 * u + 0.05 * sin(2 * pi * u)
            y = by + 0.16 * sin(5.3 * u) - 0.52 * u + max(0, 1 - 2 * u) * branch * 0.23
            h = ridge_height(x, y)
            if previous:
                px, py, ph = previous
                start = stream_pair(px, py, ph, width)
                if abs(ph - h) > 0.001:
                    lo, hi = 0, 1
                    for _ in range(10):
                        mid = (lo + hi) / 2
                        if (
                            abs(
                                ridge_height(px + (x - px) * mid, py + (y - py) * mid)
                                - ph
                            )
                            < 0.001
                        ):
                            lo = mid
                        else:
                            hi = mid
                    # Put the folded edge just outside the lip so it is visible
                    # against the physical sidewall in a distant portrait view.
                    cross_x = px + (x - px) * hi - 0.004
                    cross_y = py + (y - py) * hi
                    top = stream_pair(cross_x, cross_y, ph, width)
                    bottom = stream_pair(cross_x, cross_y, h, width)
                    ribbon(start, top)
                    ribbon(top, bottom)
                    start = bottom
                ribbon(start, stream_pair(x, y, h, width))
            previous = x, y, h
    # A section rack and paired assembly tables make the occupied interior
    # legible through all four sides, with the ramp and model aisle kept open.
    for x in [-9.62, 8.37]:
        s.bevel_box((x, 1.85, 1.12), (3.0, 1.16, 0.15), 0.026, "oak")
        for dx in [-1.20, 1.20]:
            t.box((x + dx, 1.85, 0.65), (0.14, 0.75, 0.91), "hallRail")
        for i in range(3):
            s.box(
                (x - 0.85 + i * 0.39, 1.93, 1.39),
                (0.075, 0.54, 0.40 + i * 0.085),
                "hallMint" if i == 0 else "hallZinc",
            )

    def roof_height_at(x):
        for pts in profiles:
            for (a, h), (b, v) in zip(pts, pts[1:]):
                if a <= x <= b:
                    return h + (v - h) * (x - a) / (b - a)
        return 7.2

    for x in [-10, -8, -2, 2, 6, 8, 10]:
        for y in [-3.12, 3.12]:
            s.box((x, y, 3.99), (0.77, 0.23, 0.10), "hallRail")
            s.box((x, y, 3.92), (0.68, 0.19, 0.035), "hallChalk")
            t.rod((x, y, 4.06), (x, y, roof_height_at(x) - 0.17), 0.017, "hallRail", 5)


def community_lights(s, t, gl, w, d, top):
    y = d / 2 - 0.24
    slots = [
        (-5.35, -2.68, 1.26, 3.27),
        (-2.18, 1.1, 1.26, 3.27),
        (-5.55, -0.71, 5.30, 9.12),
        (-0.17, 5.62, 5.30, 9.12),
    ]
    wall(
        s,
        (-w / 2, w / 2, 0.18, top),
        (0, y, 0),
        (1, 0, 0),
        (0, 1, 0),
        slots,
        "sand",
        depth=0.48,
        interior="plaster",
    )
    for a, b, lo, hi in slots:
        flat_window(t, gl, a, b, y - 0.03, lo, hi, 2 if lo < 4 else 3)
        s.bevel_box(
            ((a + b) / 2, y + 0.16, lo - 0.092),
            (b - a + 0.22, 0.29, 0.19),
            0.024,
            "concrete",
        )
        if lo > 4:
            for i in range(1, 5):
                x = a + (b - a) * i / 5
                # Timber exterior blades return to the jamb at a 20° rake.
                s.face(
                    [
                        (x - 0.12, y + 0.16, lo + 0.09),
                        (x + 0.04, y + 0.38, lo + 0.09),
                        (x + 0.04, y + 0.38, hi - 0.14),
                        (x - 0.12, y + 0.16, hi - 0.14),
                    ],
                    "hallZinc",
                )
            for xx in (a + 0.36, b - 0.36):
                t.box((xx, y - 0.99, 5.22), (0.13, 0.60, 0.48), "hallRail")
            s.bevel_box(
                ((a + b) / 2, y - 1.02, 5.47), (b - a - 0.68, 1.08, 0.11), 0.018, "oak"
            )
            for i in range(4):
                s.box(
                    (a + 0.98 + i * 0.48, y - 1.20, 5.67),
                    (0.085, 0.30, 0.28 + (i % 2) * 0.15),
                    "hallRib" if i % 2 else "hallMint",
                )


def community_roof(s, roof, gl, w, d, level):
    # Four slab pieces surround a real slot in the ceiling of the upper room.
    a, b = -4.94, 3.50
    y0, y1 = 4.34, 5.48
    for x0, x1, lo, hi in [
        (-w / 2, w / 2, -d / 2, y0),
        (-w / 2, w / 2, y1, d / 2),
        (-w / 2, a, y0, y1),
        (b, w / 2, y0, y1),
    ]:
        s.box(
            ((x0 + x1) / 2, (lo + hi) / 2, level - 0.1),
            (x1 - x0, hi - lo, 0.2),
            "concrete",
        )
    high = level + 2.18
    low = level + 0.32
    roof.face(
        [
            (a - 0.09, y0 - 0.12, low),
            (b + 0.09, y0 - 0.12, low),
            (b + 0.09, y1 + 0.13, high),
            (a - 0.09, y1 + 0.13, high),
        ],
        "hallZinc",
    )
    for x in [a, b]:
        roof.face(
            [(x, y0, level), (x, y1, level), (x, y1, high - 0.06), (x, y0, low - 0.06)],
            "hallIvory",
        )
    s.box(((a + b) / 2, y1, level + 0.12), (b - a, 0.17, 0.24), "hallUmber")
    flat_window(roof, gl, a, b, y1, level + 0.22, high - 0.11, 6)
    roof.box(
        ((a + b) / 2, y1 + 0.045, high - 0.046),
        (b - a + 0.18, 0.20, 0.098),
        "hallFascia",
    )
