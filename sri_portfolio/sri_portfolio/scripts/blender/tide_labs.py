"""Foundry furniture and lab partitions. Coordinates are in island-local metres."""

from functools import cache
import json
from math import pi, cos, sin, tau
import re
import subprocess

import tide_places as t


def finishes():
    t.PALETTE.update(
        vitrine="173B3C",
        coldRolled="627476",
        mint="8EE9CE",
        enamel="C3CEC8",
        panel="243339",
        rubber="0A171A",
        brightAlloy="CDD6D8",
        aperture="040B0D",
    )
    # Reuse the terminal lamps across the cabinets and the inspection rails.
    # Their broad spectrum stays cool against the warm warehouse lighting.
    for i, settings in enumerate(t.finishes):
        if settings[0] is t.blue:
            t.finishes[i] = (*settings[:6], (0.122, 0.764, 0.548), 1.16)


@cache
def lettering(title):
    sign = json.loads(
        subprocess.check_output(
            [
                "node",
                "--input-type=module",
                "-e",
                "import {matrixText} from './app/lib/matrix-text.mjs';"
                "console.log(JSON.stringify(matrixText(process.argv[1])))",
                title,
            ],
            cwd=t.APP,
        )
    )
    return sign["width"], [
        (float(col), float(row)) for col, row in re.findall(r"M([\d.]+) ([\d.]+)", sign["path"])
    ]


def lamp_type(title, x, y, z, pitch):
    # Same seven-row cut as the Foundry interface. The aperture discs are
    # flush with the etched face, baked into a single emissive batch.
    width, lamps = lettering(title)
    for u, v in lamps:
        px = x + (u - width / 2) * pitch
        py = y + (3.5 - v) * pitch
        t.P(
            t.blue,
            [
                (px + pitch * 0.393 * cos(j * tau / 8), py + pitch * 0.393 * sin(j * tau / 8), z)
                for j in range(8)
            ],
            "mint",
        )


def inspection_rail(cx, base, z, half, top, title):
    """One bent aluminium extrusion with a recessed diffuser under its crown."""
    corner = 0.237

    def track(inset, depth):
        r = corner - inset

        def side(s):
            return [(cx + s * (half - inset), base, z + depth)] + [
                (
                    cx + s * (half - corner + r * cos(j * pi / 24)),
                    top - corner + r * sin(j * pi / 24),
                    z + depth,
                )
                for j in range(13)
            ]

        return side(-1) + side(1)[::-1]

    outline = track(0, -0.072)
    for inset, offset, material, tone in [
        (0, 0.045, t.steel, "coldRolled"),
        (0.012, 0.057, t.metal, "brightAlloy"),
        (0.025, 0.057, t.ink, "panel"),
        (0.031, 0.057, t.blue, "mint"),
        (0.082, 0.057, t.ink, "vitrine"),
        (0.092, 0.046, t.metal, "coldRolled"),
        (0.092, -0.05, t.ink, "panel"),
        (0.082, -0.072, t.metal, "iron"),
        (0, -0.072, t.ink, "panel"),
    ]:
        nxt = track(inset, offset)
        t.sheet(material, [outline, nxt], tone)
        outline = nxt
    length = 2 * (half - corner) - 0.025
    t.bevel(t.metal, cx, top - 0.101, z - 0.009, length, 0.025, 0.104, 0.009, "iron")
    t.box(t.opal, cx, top - 0.118, z - 0.009, length - 0.062, 0.009, 0.061, "ivory")
    # Integral, overhanging visor with a small station identifier.
    t.bevel(t.ink, cx, top - 0.045, z + 0.086, 1.277, 0.199, 0.072, 0.022, "rubber")
    lamp_type(title, cx, top - 0.045, z + 0.124, 0.0174)
    for sign in (-1, 1):
        q = cx + sign * (half - 0.046)
        t.bevel(t.ink, q, base + 0.044, z, 0.159, 0.088, 0.199, 0.017, "rubber")
        t.box(t.metal, q, base + 0.043, z + 0.099, 0.117, 0.047, 0.007, "coldRolled")
        for s in (-1, 1):
            t.disk(t.ink, q + s * 0.035, base + 0.043, z + 0.101, 0.008, 0.004, "rubber", 6, "z")


def worktop(rect, top, main):
    """Rolled worktop with a hard wearing front edge and a rear cable channel."""
    left, right, back, front = rect
    x, z = (left + right) / 2, (back + front) / 2
    # Keep the existing quarter flight case clips recessed into the nose.
    front -= 0.002 if main else 0.026
    width = right - left

    def edge(inset, y):
        rim = []
        for i, (sx, sz) in enumerate([(right, back), (left, back), (left, front), (right, front)]):
            r = 0.118
            a = sx + (-r if sx == right else r)
            b = sz + (-r if sz == front else r)
            for j in range(6):
                th = pi * (i + j / 5) / 2
                rim.append((a + (r - inset) * cos(th), top - y, b - (r - inset) * sin(th)))
        return rim + [rim[0]]

    last = edge(0.058, 0.143)
    t.P(t.ink, last[:-1][::-1], "panel")
    for inset, dy, mat, c in [
        (0.021, 0.108, t.steel, "panel"),
        (0.021, 0.101, t.metal, "coldRolled"),
        (0, 0.097, t.metal, "brightAlloy"),
        (0, 0.039, t.ink, "rubber"),
        (0.008, 0.034, t.metal, "coldRolled"),
        (0.008, 0.012, t.metal, "brightAlloy"),
        (0.021, 0, t.steel, "enamel"),
    ]:
        new = edge(inset, dy)
        t.sheet(mat, [last, new], c, True)
        last = new
    # Sample the exporter’s contact shading under the actual equipment.
    rim = {round(pz, 6): abs(px - x) for px, _, pz in last}
    for i in range(13):
        rim[back + 0.179 + i * (front - back - 0.358) / 12] = width / 2 - 0.021
    t.sheet(
        t.steel,
        [
            [
                (x + dx, top, pz)
                for dx in [-span, *[(i - 12) * (width - 0.371) / 24 for i in range(25)], span]
            ]
            for pz, span in sorted(rim.items())
        ],
        "coldRolled",
    )
    # Punched ventilation slots are inked in the metal on both ends.
    for sign in (-1, 1):
        for k in range(18):
            pz = z + (k - 8.5) * 0.049
            px = x + sign * (width / 2 - 0.098)
            t.P(
                t.ink,
                [
                    (px + u, top + 0.001, pz + v)
                    for u, v in [
                        (-0.036, 0),
                        (-0.029, 0.009),
                        (0.029, 0.009),
                        (0.036, 0),
                        (0.029, -0.009),
                        (-0.029, -0.009),
                    ]
                ],
                "rubber",
            )


def cabinet(rect, top, sign):
    left, right, back, front = rect
    x = left + 0.568 if sign == -1 else right - 0.568
    z = (back + front) / 2
    # Twin powder coated load-bearing pedestals. Each door sits forward of
    # its carcass, with a recessed aluminium grip above the middle drawer.
    t.bevel(t.ink, x, 0.044, z, 0.76, 0.088, front - back - 0.311, 0.028, "rubber")
    cap = top - 0.143
    t.bevel(
        t.ink, x, (cap + 0.088) / 2, z, 0.914, cap - 0.088, front - back - 0.246, 0.049, "panel"
    )
    nose = front - 0.093
    travel = (cap - 0.121) / 3
    for i in range(3):
        y = 0.104 + travel * (i + 0.5)
        t.bevel(
            t.ink,
            x,
            y,
            nose - 0.014,
            0.842,
            travel - 0.014,
            0.036,
            0.013,
            "enamel" if i < 2 else "vitrine",
        )
        t.box(t.ink, x, y + 0.028, nose + 0.006, 0.343, 0.034, 0.005, "aperture")
        t.bevel(t.metal, x, y + 0.043, nose + 0.015, 0.354, 0.018, 0.028, 0.004, "coldRolled")
        t.box(
            t.blue if i == 2 else t.metal,
            x + sign * 0.34,
            y,
            nose + 0.006,
            0.036,
            0.009,
            0.005,
            "mint" if i == 2 else "coldRolled",
        )
    # Side vents for the equipment's air return.
    for i in range(10):
        t.box(
            t.ink,
            x + sign * 0.458,
            (cap + 0.088) / 2,
            z + (i - 4.5) * 0.071,
            0.006,
            cap - 0.29,
            0.023,
            "rubber",
        )


def bench(rect, top, main=False):
    worktop(rect, top, main)
    for sign in (-1, 1):
        cabinet(rect, top, sign)
    left, right, back, _ = rect
    mid = (left + right) / 2
    t.bevel(
        t.steel, mid, top - 0.216, back + 0.242, right - left - 2.05, 0.145, 0.161, 0.018, "panel"
    )
    t.box(t.blue, mid, top - 0.245, back + 0.325, right - left - 2.13, 0.011, 0.006, "mint")


def studio():
    finishes()
    bench(t.items[0], 0.921, True)
    inspection_rail(0, 0.921, -3.108, 1.416, 2.344, "01 / PROJECTS")
    # Mount each upright of the main screen assembly to the same rear rail.
    t.bevel(t.ink, 0, 1.723, -3.092, 2.737, 0.112, 0.103, 0.012, "rubber")
    for side in (-1, 1):
        t.box(t.metal, side * 0.571, 1.723, -3.014, 0.164, 0.157, 0.061, "coldRolled")
        # On the right the cable exits the protective rubber mat rather
        # than the metal directly. Both grommets meet the same strain relief.
        floor = 0.969 if side > 0 else 0.921
        t.disk(t.metal, side * 1.377, floor, -2.883, 0.059, 1.014 - floor, "coldRolled", 12)
        t.path(
            t.ink,
            [
                (side * 1.37, 1.707, -3.131),
                (side * 1.303, 1.541, -3.16),
                (side * 1.266, 1.101, -3.013),
                (side * 1.377, 1.005, -2.883),
            ],
            0.023,
            "rubber",
            8,
        )


def equipment_trays(plan):
    for left, right, back, front in plan["blockers"][13:]:
        x = (left + right) / 2
        z = (back + front) / 2
        length = front - back - 0.12
        t.bevel(t.ink, x, 2.545, z, 0.959, 0.078, length, 0.025, "rubber")
        for i in range(5):
            t.box(
                t.metal,
                x,
                2.621,
                back + 0.246 + i * (length - 0.372) / 4,
                0.853,
                0.089,
                0.057,
                "coldRolled",
            )
        for i in range(3):
            t.R(
                t.metal if i == 1 else t.steel,
                (x + (i - 1) * 0.273, 2.706, back + 0.087),
                (x + (i - 1) * 0.273, 2.706, front - 0.087),
                0.061,
                "brass" if i == 1 else "coldRolled",
                10,
            )
        t.bevel(t.steel, x, 2.804, z, 0.913, 0.075, length, 0.018, "panel")


def quarter(plan):
    finishes()
    systems, harness = plan["blockers"][11:13]
    bench(systems, 0.916)
    bench(harness, 0.804)
    a, b = plan["stops"]
    inspection_rail(a["stand"][0], 0.916, -3.263, 1.923, 2.466, "02 / SYSTEMS")
    inspection_rail(b["stand"][0], 3.1225, -3.421, 2.206, 3.544, "03 / HARNESS")
    equipment_trays(plan)
    trace_panel(plan["blockers"][3])


def trace_panel(rect):
    """On each lab face, inlaid traces illustrate one operation at that bench.

    Follow the upper and lower paths from left to right. Aether preserves both
    branches for comparison. A regression check runs one test on two revisions.
    """
    left, right, back, front = rect
    mid, z = (left + right) / 2, (back + front) / 2
    length = front - back
    for side, labels in [
        (-1, ("QUESTION", "BRANCH A", "BRANCH B", "COMPARE")),
        (1, ("TEST", "ORIGINAL", "PATCH", "REVIEW")),
    ]:
        starts = [(m, len(m.vertices)) for m, *_ in t.finishes]
        # Face is built toward +Z then rotated as a single assembly. Solid
        # returns hide the edges of the central partition from the entrance.
        t.bevel(t.ink, 0, 2.294, 0.066, length - 0.148, 4.588, 0.132, 0.026, "rubber")
        for s in (-1, 1):
            t.bevel(
                t.steel,
                s * (length / 2 - 0.143),
                2.294,
                0.137,
                0.133,
                4.588,
                0.144,
                0.017,
                "coldRolled",
            )
            t.box(t.blue, s * (length / 2 - 0.144), 2.294, 0.211, 0.014, 3.917, 0.006, "mint")
        for y in (0.213, 4.38):
            t.bevel(t.metal, 0, y, 0.153, length - 0.416, 0.18, 0.042, 0.015, "panel")
            t.box(t.metal, 0, y, 0.177, length - 0.515, 0.021, 0.008, "brightAlloy")
        for i in range(8):
            x = (i - 3.5) * 1.124
            t.bevel(t.steel, x, 2.295, 0.138, 1.114, 3.94, 0.025, 0.008, "panel")
            for y in (0.432, 4.153):
                for s in (-1, 1):
                    t.P(
                        t.metal,
                        [
                            (
                                x + s * 0.461 + 0.022 * cos(j * pi / 3),
                                y + 0.022 * sin(j * pi / 3),
                                0.152,
                            )
                            for j in range(6)
                        ],
                        "coldRolled",
                    )
        # Brass traces split at a shallow curve, with one short illuminated
        # section by each endpoint. All terminals meet their copper rails.
        for sign in (-1, 1):
            for level in (-1, 1):
                pts = []
                for j in range(27):
                    a = j / 26
                    pts.append(
                        (
                            sign * (2.612 - 1.921 * a),
                            2.295 + level * 0.79 * (a * a * (3 - 2 * a)),
                        )
                    )
                # Two bevels catch the light on a continuous raised inlay.
                # Its hidden back shares the wall. Leave it out of the mesh.
                t.sheet(
                    t.metal,
                    [
                        [(x, y + offset, d) for x, y in pts]
                        for offset, d in [(-0.019, 0.15), (0.0, 0.17), (0.019, 0.15)]
                    ],
                    "brass",
                    sign < 0,
                )
                t.sheet(
                    t.blue,
                    [[(x, y + delta, 0.171) for x, y in pts[7:16]] for delta in [-0.008, 0.008]],
                    "mint",
                    sign < 0,
                )
        for (x, y), title in zip([(-3.263, 2.295), (0, 3.085), (0, 1.505), (3.263, 2.295)], labels):
            t.bevel(t.metal, x, y, 0.179, 1.568, 0.522, 0.058, 0.024, "coldRolled")
            t.bevel(t.ink, x, y, 0.217, 1.508, 0.462, 0.031, 0.014, "aperture")
            lamp_type(title, x, y, 0.235, 0.0269)
        for mesh, start in starts:
            # Blender vertices are expressed as (X, -Z, Y).
            mesh.vertices[start:] = [
                (mid + side * (0.36 - depth), side * x - z, h)
                for x, depth, h in mesh.vertices[start:]
            ]
