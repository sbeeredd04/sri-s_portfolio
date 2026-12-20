"""Coastal gardens. Blender -b --python scripts/blender/tide_gardens.py.
The terminal survey is island local, leaves and materials export in one world batch.
"""

import sys
import json
import subprocess
import tempfile
from math import sin, cos, pi, tau
from random import Random
from pathlib import Path
from mathutils import Vector as V
import bpy

sys.path.insert(0, str(Path(__file__).parent))
import tide_home as studio
from tide_botany import leaf_atlas
from tide_home import (
    APP,
    PALETTE,
    Mesh,
    R,
    B,
    tube,
    turn,
    bevel,
    face,
    bake,
    fabric,
    paint,
    metal,
    oak,
    bulb,
    rock,
    matte,
)

for batch, *_ in studio.finishes:
    batch.vertices.clear()
    batch.faces.clear()
    batch.colors.clear()
sites, plans, fieldnotes_trees = json.loads(
    subprocess.check_output(
        [
            "node",
            "--input-type=module",
            "-e",
            "import {islands} from './app/lib/tide-survey.mjs';import {gardens,fieldnotesTrees} from './app/lib/tide-gardens.mjs';console.log(JSON.stringify([islands,gardens,fieldnotesTrees]))",
        ],
        cwd=APP,
    )
)
leaves, ground, soil, bark = Mesh(), Mesh(), Mesh(), Mesh()
studio.finishes.extend(
    [
        (bark, "Walnut cambium", 0.68, 0, 1, 0, "redwood-bark", 0.58),
        (leaves, "Coast live oak", 0.82, 0),
        (ground, "Decomposed granite", 0.9, 0, 1, 0, "dirt-trail", 2.92),
        (soil, "Leaf litter", 0.93, 0, 1, 0, "forest-floor", 1.77),
    ]
)
PALETTE.update(
    spruce="367755",
    ivy="5E904A",
    bay="77AB53",
    sagebrush="96B679",
    light="C0CF6E",
    juniper="518D64",
    reed="DCC178",
    earth="756249",
    seafoam="71C3AC",
)
rng = Random(856)
u = rng.uniform
pick = rng.choice
up = V((0, 1, 0))
uv = []
branch_uv = []


def direction(a):
    return V((cos(a), 0, sin(a)))


def cursor():
    return [(m, len(m.vertices)) for m, *_ in studio.finishes]


def transform(mark, fn):
    for m, j in mark:
        for i in range(j, len(m.vertices)):
            x, v, y = m.vertices[i]
            X, Y, Z = fn(x, y, -v)
            m.vertices[i] = (X, -Z, Y)


def spray(p, a, length, h, w, tone):
    # Fold the blade along a banked rib. Both sides meet the terminal
    # twig at the same point. Offset the margins on opposing sides of it.
    n = rng.randrange(6)
    side = direction(a + pi / 2)
    axis = direction(a) * length + up * h
    bank = sin(a * 4.77 + n) * 0.27
    for k in (-1, 0):
        pts = [(k, 0), (k, 1), (k + 1, 1), (k + 1, 0)]
        face(
            leaves,
            [
                p
                + axis * t
                + side * (w * b * (0.74 + 0.23 * t))
                + up * (w * (b * bank - abs(b) * (0.13 + 0.25 * t)))
                for b, t in pts
            ],
            tone,
        )
        uv.extend(
            [
                ((n % 3 + 0.5 + 0.49 * b) / 3, (n // 3 + 0.002 + 0.996 * t) / 2)
                for b, t in pts
            ]
        )


def branch(pts, radii, n):
    rows = []
    tang = (pts[1] - pts[0]).normalized()
    e = tang.orthogonal().normalized()
    for j, (p, r) in enumerate(zip(pts, radii)):
        tang = (pts[min(j + 1, len(pts) - 1)] - pts[max(j - 1, 0)]).normalized()
        d = tang.cross(e).normalized()
        e = d.cross(tang)
        rows.append(
            [
                p
                + r
                * (1 + 0.072 * sin(i * 17 + j * 0.49))
                * (cos(i * tau / n) * e + sin(i * tau / n) * d)
                for i in range(n)
            ]
        )
    # Wrap bark around each bole and carry the grain along the branch
    # instead of stretching a world projection over every horizontal limb.
    y = 0
    width = max(0.25, min(1.5, tau * radii[0] * 0.67))
    for j, (a, b) in enumerate(zip(rows, rows[1:])):
        tip = y + (pts[j + 1] - pts[j]).length * 0.71
        for i in range(n):
            face(bark, [a[i - 1], a[i], b[i], b[i - 1]], "cream")
            u0, u1 = width * i / n, width * (i + 1) / n
            branch_uv.extend([(u0, y), (u1, y), (u1, tip), (u0, tip)])
        y = tip
    face(bark, rows[-1], "timber")
    branch_uv.extend(
        [(0.5 + 0.2 * cos(i * tau / n), 0.5 + 0.2 * sin(i * tau / n)) for i in range(n)]
    )


def tree(x, y, z, h, span):
    drift = direction(u(0, tau))
    c = V((x, y, z))
    collar = c + drift * 0.21 + up * 3.17
    stem = [
        c - up * 0.49,
        c + up * 0.14,
        c + up * 1.25 - drift * 0.21,
        collar,
        collar + up * (h - 3.67) + drift * 0.41,
    ]
    branch(stem, [0.386, 0.251, 0.202, 0.165, 0.068], 9)
    for k in range(4):
        d = direction(k * 1.57)
        branch(
            [stem[2].lerp(stem[1], 0.69), stem[1] + d * 0.32, c + d * 0.71 - up * 0.16],
            [0.115, 0.093, 0.049],
            5,
        )
    phase = u(0, tau)
    for j in range(10):
        angle = phase + j * 2.39
        d = direction(angle)
        a = collar.lerp(stem[-1], j * 0.1)
        b = a + d * u(0.6, 0.94) + up * u(0.12, 0.72)
        r = u(0.74, 1.09) * span * (1 - 0.42 * j / 10)
        end = a + d * r + up * u(0.56, 1.39)
        mid = b.lerp(end, 0.53) + direction(angle + 1.58) * u(-0.43, 0.43)
        branch([a, b, mid, end], [0.113, 0.089, 0.061, 0.023], 6)
        for q in (-1, 0, 1):
            root = end
            if q:
                root = (
                    mid
                    + direction(angle + q * 1.08) * u(0.55, 0.94)
                    + up * u(0.08, 0.61)
                )
                branch([mid, root], [0.052, 0.015], 4)
            for k in range(4):
                spray(
                    root,
                    angle + k * 1.64,
                    u(0.62, 1.37),
                    u(0.08, 1.17),
                    u(0.59, 1.08),
                    pick(
                        ("spruce", "juniper", "ivy", "bay")
                        if j < 5
                        else ("bay", "light", "sagebrush", "ivy")
                    ),
                )


def shrubs(x, y, z, rx, rz, count):
    for i in range(count):
        a = 2.4 * i
        r = (i / count) ** 0.5
        p = V((x + (rx - 0.61) * r * cos(a), y, z + (rz - 0.61) * r * sin(a)))
        s = u(0.55, 1.04)
        tone = pick(("spruce", "juniper", "bay", "ivy", "light", "sagebrush"))
        for j in range(4):
            spray(p, a + 1.57 * j, 0.378 * s, u(0.32, 0.92) * s, 0.362 * s, tone)
        for j in range(6):
            v = direction(j + a) * 0.295
            w = direction(j + a + 1.57) * 0.023
            # Emerging sedge blades rise first and bow out at the tip.
            height = u(0.28, 0.69)
            hue = pick(("ivy", "leaf", "reed"))
            shoulder = p + v * 0.34 + up * (height * 0.76)
            face(matte, [p - w * 0.53, p + w * 0.53, shoulder + w, shoulder - w], hue)
            face(matte, [shoulder - w, shoulder + w, p + v + up * height], hue)


def level(x):
    row = plan["section"]
    t = min(max(0, (abs(x) - 38) * 4), len(row) - 1)
    i = min(int(t), len(row) - 2)
    return row[i] + (row[i + 1] - row[i]) * (t - i)


def grove(rect, i):
    left, r, b, f = rect
    x, z = (left + r) / 2, (b + f) / 2
    rx, rz = (r - left) / 2, (f - b) / 2
    # Hold the tree, lamp and cap stone level on a sloping foundation.
    foot = max(level(left), level(r))
    mark = cursor()
    rows = []
    for margin, y in (
        (0.124, 0),
        (0.043, 0.39),
        (0.086, 0.461),
        (0.242, 0.46),
        (0.245, 0.38),
    ):
        rows.append(
            [
                (
                    x + (rx - margin) * cos(t * tau / 28),
                    y if y else level(x + (rx - margin) * cos(t * tau / 28)) - foot - .025,
                    z + (rz - margin) * sin(t * tau / 28),
                )
                for t in range(28)
            ]
        )
    for j, (a, d) in enumerate(zip(rows, rows[1:])):
        for k in range(28):
            face(
                rock if not j else oak,
                [a[k - 1], d[k - 1], d[k], a[k]],
                "step" if not j else "oak",
            )
    face(soil, rows[-1][::-1], "white")
    shrubs(x, 0.384, z, rx - 0.17, rz - 0.17, round(rx * rz * 4.3))
    tree(x, 0.39, z, u(5.47, 8.24), min(2.31, rx + 0.18))
    if rz > 2 and rx > 1.35:
        tree(x + u(-0.65, 0.65), 0.39, z + rz * 0.59, u(4.65, 6.3), 1.4)
    if i == 2 and key != "home":
        for t in range(15):
            a = u(0, tau)
            p = V((x + 0.74 * cos(a), 0.38, z + 0.36 * sin(a)))
            spray(
                p,
                a,
                0.36,
                u(1.2, 2.21),
                0.441,
                pick(("bay", "juniper", "ivy", "sagebrush")),
            )
    # Low amber path light at the end of the planting.
    v = z + rz * 0.74
    turn(
        metal,
        (x, 0.34, v),
        [(0, 0.068), (0.47, 0.056), (0.54, 0.098), (0.59, 0.098)],
        "bronze",
        9,
    )
    turn(bulb, (x, 0.91, v), [(0, 0.081), (0.14, 0.081)], "white", 9)
    turn(metal, (x, 1.047, v), [(0, 0.127), (0.028, 0.127), (0.096, 0.034)], "brass", 9)
    transform(mark, lambda a, y, b: (a, y + foot, b))


def paving(site):
    w = site["wing"]
    for i in range(72):
        x = w * 47 - 9 + .25 * i
        u = x + .25
        # Retaining faces close the uphill cut at all exposed edges.
        for z in [-8,13.5]:
            face(rock, [(x,-.23,z),(u,-.23,z),(u,level(u),z),(x,level(x),z)][::1 if z>0 else -1],"step")
        for j in range(15):
            z = -8 + 21.5 * j / 15
            face(
                ground,
                [
                    (x, level(x), z),
                    (x, level(x), z + 21.5 / 15),
                    (u, level(u), z + 21.5 / 15),
                    (u, level(u), z),
                ],
                "linen",
            )

    x = w * 56
    face(rock,[(x,-.23,13.5),(x,-.23,-8),(x,level(x),-8),(x,level(x),13.5)][::w],"step")
    # Bent wood causeway. The outer tread follows the curve continuously.
    def step(t, k):
        if t < 5:
            return 38 + t, 10.8 - k
        if t < 5 + tau:
            a = (t - 5) / 4
            return 43 + (4 - k) * sin(a), 6.8 + (4 - k) * cos(a)
        return 47 - k, 6.8 - (t - 5 - tau)

    def p(t, k):
        x, z = step(t, k)
        return w * x, level(x)+0.009, z

    for i in range(79):
        t = i * 0.226
        for a, b in [(-1.233, -1.17), (-1.16, 1.16), (1.17, 1.233)]:
            face(
                oak,
                [p(t, a), p(t + 0.22, a), p(t + 0.22, b), p(t, b)][::w],
                pick(("oak", "cream", "linen")),
            )


def binoculars(x, z):
    # A pedestal viewing scope with wheel, pivot and paired optical barrels.
    start = cursor()
    turn(
        metal,
        (0, 0, 0),
        [
            (0, 0.299),
            (0.05, 0.299),
            (0.132, 0.131),
            (1.16, 0.092),
            (1.21, 0.167),
            (1.263, 0.169),
        ],
        "brass",
        18,
    )
    turn(
        paint,
        (0, 0.221, 0),
        [(0, 0.14), (0.085, 0.141), (0.129, 0.125), (0.842, 0.113), (0.86, 0.125)],
        "enamel",
    )
    for s in [-1, 1]:
        bevel(metal, (0.168 * s, 1.344, 0), (0.051, 0.327, 0.159), 0.019, "gold")
        R(metal, (0, 1.457, 0), (0.221 * s, 1.457, 0), 0.064, "bronze", 16)
        axle = cursor()
        for a, b, r, m, t in [
            (-0.287, -0.16, 0.091, metal, "brass"),
            (-0.29, -0.289, 0.076, paint, "indigo"),
            (-0.167, 0.14, 0.077, paint, "enamel"),
            (0.14, 0.161, 0.069, metal, "gold"),
            (0.16, 0.251, 0.039, paint, "ink"),
            (0.243, 0.263, 0.051, metal, "brass"),
            (0.264, 0.275, 0.039, paint, "rim"),
        ]:
            R(m, (s * 0.078, 1.479, a), (s * 0.078, 1.479, b), r, t, 18)
        transform(
            axle,
            lambda a, y, b: (
                a,
                1.479 + (y - 1.479) * 0.968 - 0.251 * b,
                0.251 * (y - 1.479) + 0.968 * b,
            ),
        )
    transform(
        start,
        lambda a, y, b: (
            x + 0.99595 * a - 0.08983 * b,
            y,
            z + 0.08983 * a + 0.99595 * b,
        ),
    )


def exhibit(x, z):
    bevel(rock, (x, 0.157, z), (4.232, 0.314, 0.834), 0.055, "step")
    bevel(oak, (x, 0.332, z), (4.16, 0.071, 0.76), 0.024, "oak")
    # Input, planner, tools and evaluation. The loops join one another at
    # illuminated nodes, with a separate feedback arc over the manifold.
    old = []
    for i, n in enumerate((1, 3, 5, 3, 1)):
        a = x + (i - 2) * 0.865
        R(
            metal,
            (a, 0.355, z - 0.297),
            (a, 1.42 + (n - 1) * 0.195, z - 0.297),
            0.038,
            "brass",
        )
        for j in range(n):
            y = 1.42 + (j - (n - 1) / 2) * 0.39
            v = z + sin(i * 1.55 + j) * 0.237
            R(metal, (a, y, v), (a, y, z - 0.297), 0.023, "bronze")
            turn(
                paint,
                (a, y, v),
                [
                    (-0.133, 0.045),
                    (-0.082, 0.101),
                    (0, 0.122),
                    (0.089, 0.098),
                    (0.133, 0.042),
                ],
                pick(("reef", "enamel", "teal")),
                12,
            )
            R(metal, (a, y, v + 0.092), (a, y, v + 0.141), 0.083, "gold", 14)
            R(bulb, (a, y, v + 0.142), (a, y, v + 0.144), 0.059, "white", 14)
            if i:
                for py, pv in old:
                    if abs(py - y) < 0.451:
                        tube(
                            metal,
                            [
                                (a - 0.865, py, pv),
                                (a - 0.5, py, pv),
                                (a - 0.374, y, v),
                                (a, y, v),
                            ],
                            0.018,
                            "brass",
                            5,
                        )
        old = [
            (1.42 + (k - (n - 1) / 2) * 0.39, z + sin(i * 1.55 + k) * 0.237)
            for k in range(n)
        ]
    tube(
        metal,
        [
            (x + 1.73 * cos(j * pi / 32), 1.42 + 1.192 * sin(j * pi / 32), z - 0.028)
            for j in range(33)
        ],
        0.021,
        "gold",
    )


def music(x, z):
    for s in [-1, 1]:
        a = x + s * 2.33
        bevel(oak, (a, 0.796, z), (0.716, 1.592, 0.77), 0.038, "oak")
        bevel(paint, (a, 0.814, z + 0.383), (0.637, 1.498, 0.039), 0.019, "ink")
        for y, r in [(0.412, 0.26), (1.011, 0.216), (1.392, 0.081)]:
            for b, e, t, k in [
                (0, 0.026, "brass", 1),
                (0.026, 0.047, "shadow", 0.92),
                (0.047, 0.064, "rim", 0.77),
                (0.064, 0.108, "ink", 0.389),
            ]:
                R(
                    metal if b == 0 else paint,
                    (a, y, z + 0.401 + b),
                    (a, y, z + 0.401 + e),
                    k * r,
                    t,
                    20,
                )
        for k in range(3):
            B(oak, (x + 1.581 * s, 0.058 + k * 0.409, z), (0.489, 0.065, 0.469), "oak")
        for j in [-1, 1]:
            B(oak, (x + 1.581 * s + 0.239 * j, 0.45, z), (0.034, 0.9, 0.456), "oak")
        for k in range(2):
            for j in range(18):
                B(
                    matte,
                    (x + 1.581 * s - 0.204 + j * 0.024, 0.244 + k * 0.409, z),
                    (0.022, 0.307 + 0.022 * sin(j), 0.326),
                    ("terra", "teal", "ivory", "linen", "indigo", "amber", "ink")[
                        j % 7
                    ],
                )
    bevel(oak, (x, 0.459, z), (2.535, 0.918, 0.812), 0.052, "oak")
    for j in range(59):
        B(
            paint,
            (x - 1.179 + j * 0.04, 0.492, z + 0.411),
            (0.017, 0.682, 0.018),
            "coffee",
        )
    bevel(paint, (x, 0.955, z), (0.789, 0.081, 0.577), 0.019, "ink")
    turn(metal, (x - 0.088, 0.995, z), [(0, 0.257), (0.036, 0.257)], "gold", 32)
    turn(paint, (x - 0.088, 1.031, z), [(0, 0.248), (0.013, 0.248)], "jet", 32)
    turn(matte, (x - 0.088, 1.044, z), [(0, 0.071), (0.002, 0.071)], "red", 18)
    tube(
        metal,
        [
            (x + 0.28, 1, z - 0.175),
            (x + 0.28, 1.092, z - 0.175),
            (x + 0.131, 1.068, z + 0.06),
        ],
        0.012,
        "gold",
    )
    for j in range(17):
        B(
            matte,
            (x - 0.88, 0.935 + j * 0.028, z),
            (0.464, 0.027, 0.459),
            pick(("red", "teal", "orange", "ivory", "indigo")),
        )
    for s in [-1, 1]:
        R(metal, (x + s * 2.332, 1.59, z), (x + s * 2.332, 3.43, z), 0.024, "bronze")
    cable = [
        (x + 2.332 * cos(j * pi / 16), 3.404 - 0.674 * sin(j * pi / 16) ** 2, z)
        for j in range(17)
    ]
    tube(paint, cable, 0.013, "ink", 4)
    for a, y, b in cable[1:-1]:
        R(metal, (a, y, b), (a, y - 0.09, b), 0.024, "brass")
        turn(
            bulb,
            (a, y - 0.12, b),
            [(-0.068, 0.012), (-0.021, 0.053), (0.024, 0.046), (0.049, 0.022)],
            "white",
            7,
        )


def reading(x, z):
    for k in [-1, 1]:
        for j in [-1, 1]:
            R(
                oak,
                (x + 1.39 * j, 0, z + k * 0.436),
                (x + 1.265 * j, 0.44, z + k * 0.349),
                0.061,
                "oak",
                9,
            )
    for i in range(10):
        bevel(oak, (x, 0.439, z + 0.46 - i * 0.103), (3.17, 0.107, 0.096), 0.012, "oak")
    for j in [-1, 1]:
        R(
            oak,
            (x + j * 1.2, 0.422, z - 0.393),
            (x + j * 1.2, 1.285, z - 0.56),
            0.052,
            "oak",
            8,
        )
        bevel(matte, (x + j * 0.518, 0.575, z), (0.995, 0.15, 0.77), 0.057, "seafoam")
    for k in range(6):
        bevel(
            oak,
            (x, 0.523 + k * 0.136, z - 0.434 - k * 0.024),
            (3.17, 0.124, 0.069),
            0.015,
            "oak",
        )
    for j in range(4):
        bevel(
            matte,
            (x - 1.288, 0.52 + 0.054 * j, z),
            (0.34, 0.053, 0.425),
            0.009,
            ("red", "teal", "orange", "indigo")[j],
        )
    for s in [-1, 1]:
        B(oak, (x + s * 0.163, 0.658, z), (0.326, 0.016, 0.395), "gold")
        bevel(matte, (x + s * 0.156, 0.686, z), (0.31, 0.04, 0.373), 0.01, "ivory")
        for j in range(13):
            B(
                matte,
                (x + s * 0.156, 0.708, z - 0.139 + 0.023 * j),
                (0.19 + 0.02 * cos(j), 0.003, 0.005),
                "gray",
            )
    turn(
        metal,
        (x + 1.261, 0.493, z),
        [(0, 0.095), (0.072, 0.132), (0.111, 0.091)],
        "gold",
    )
    turn(bulb, (x + 1.261, 0.602, z), [(0, 0.082), (0.204, 0.085)], "white")
    turn(
        metal,
        (x + 1.261, 0.807, z),
        [(0, 0.108), (0.036, 0.108), (0.077, 0.044)],
        "brass",
    )


for site in sites:
    key = site["id"]
    plan = plans[key]
    mark = cursor()
    paving(site)
    for i, rect in enumerate(plan["beds"]):
        grove(rect, i)
    focus = cursor()
    left, r, b, f = plan["blockers"][-1]
    {
        "home": binoculars,
        "foundry": exhibit,
        "after-hours": music,
        "fieldnotes": reading,
    }[key]((left + r) / 2, (b + f) / 2)
    transform(focus, lambda x, y, z: (x,y+plan["height"],z))
    if key == "fieldnotes":
        # Measured against Salt fractured granite. Drip lines point outwards
        # so no branch crosses the glazed reading room or the terrace rails.
        for x, z, y in fieldnotes_trees:
            start = cursor()
            tree(x, y - 0.22, z, u(6.1, 9.03), 2.46)
            transform(
                start,
                lambda a, h, d: (
                    max(12.96, a) if x > 12 else a,
                    h,
                    min(-9.57, d) if z < 0 else d,
                ),
            )
    c, s = round(cos(site["yaw"])), round(sin(site["yaw"]))
    transform(
        mark, lambda x, y, z: (site["x"] + c * x + s * z, y, site["z"] - s * x + c * z)
    )


def foliage(obj):
    mat = obj.data.materials[0]
    tree = mat.node_tree
    bs = tree.nodes.get("Principled BSDF")
    tex = tree.nodes.new("ShaderNodeTexImage")
    tex.image = leaf_atlas()
    tree.links.new(tex.outputs["Color"], bs.inputs["Base Color"])
    mask = tree.nodes.new("ShaderNodeMath")
    mask.operation = "GREATER_THAN"
    mask.inputs[1].default_value = 0.29
    tree.links.new(tex.outputs["Alpha"], mask.inputs[0])
    tree.links.new(mask.outputs[0], bs.inputs["Alpha"])
    layer = obj.data.uv_layers.new(name="Sprays")
    for i, v in enumerate(uv):
        layer.data[i].uv = v


def export():
    dest = APP / "public/tide/gardens.glb"
    bvh = studio.make_bvh()
    for m, *params in studio.finishes:
        if not m.faces:
            continue
        obj = m.object(params[0], fabric(*params), None)
        if m is leaves:
            foliage(obj)
        else:
            bake(obj, m, params[6] if len(params) > 6 else None, bvh)
        if m is bark:
            studio.continuous_normals(obj.data)
            for node in obj.data.materials[0].node_tree.nodes:
                if node.type == "TEX_IMAGE":
                    node.image.scale(256, 256)
            assert len(branch_uv) == len(obj.data.loops)
            for item, coords in zip(obj.data.uv_layers.active.data, branch_uv):
                item.uv = coords
    with tempfile.TemporaryDirectory() as folder:
        src = Path(folder) / "gardens.glb"
        bpy.ops.export_scene.gltf(
            filepath=str(src),
            export_format="GLB",
            export_yup=True,
            export_vertex_color="ACTIVE",
            export_all_vertex_colors=True,
            export_animations=False,
            export_image_format="WEBP",
            export_image_quality=90,
        )
        subprocess.run(
            [
                "node",
                "--input-type=module",
                "-e",
                """
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, weld, meshopt } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';
await MeshoptEncoder.ready;
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder':MeshoptEncoder});
const doc=await io.read(process.argv[1]);
await doc.transform(weld(),dedup(),prune({keepAttributes:true}),meshopt({encoder:MeshoptEncoder,level:'high',quantizePosition:16}));
await io.write(process.argv[2],doc);
""",
                str(src),
                str(dest),
            ],
            cwd=APP,
            check=True,
        )
    print(dest, dest.stat().st_size)


if __name__ == "__main__":
    export()
