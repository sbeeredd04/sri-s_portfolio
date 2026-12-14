"""Tideglass. Run blender -b --python-exit-code 1 --python scripts/blender/tide_home.py.
World metres, Y up. Mesh construction and the furniture joinery share the
Night Line library conventions. No photographic background or exterior plates.
"""

import sys
import json
import random
import subprocess
import tempfile
from math import pi, cos, sin, atan2, exp
from pathlib import Path
import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

sys.path.insert(0, str(Path(__file__).parent))
from build_home_architecture import APP, Mesh, PALETTE, B, R, palette_material

bpy.ops.wm.read_factory_settings(use_empty=True)
survey = json.loads(
    subprocess.check_output(
        [
            "node",
            "--input-type=module",
            "-e",
            "import {home} from './app/lib/tide-home.mjs';console.log(JSON.stringify(home))",
        ],
        cwd=APP,
    )
)
Y = 0
rand = random.Random(44)
PALETTE.update(
    shadow="132730",
    enamel="23414A",
    rim="496470",
    reef="356262",
    ink="161D26",
    cold="839498",
    gold="E7AA58",
    brass="C48848",
    gilt="F6CE7E",
    bronze="87502D",
    trim="AD6038",
    russet="883E29",
    coffee="492518",
    honey="D08347",
    buff="FFD591",
    teal="336963",
    linen="F4E6C8",
    pine="2C573A",
    leaf="7EA352",
    brown="7C503C",
    terra="9D4F3E",
    salt="E1C897",
    mint="8FB2A5",
    pebble="D4BC98",
    jet="101215",
    ivory="FFFFEC",
    black="010101",
    white="FFFFFF",
    oak="FBE1C3",
    shale="818596",
    ocher="F6BB71",
    red="B4523B",
    indigo="355675",
    gray="6D7078",
    moss="73855E",
    fern="548652",
    shade_leaf="315C39",
    new_leaf="88AC62",
    blue="68C5DC",
    orange="FFAC49",
    sea="66B49F",
    sand="B0805A",
)
paint, metal, bulb, oak, copper, rock, pane, lcd, slate, matte, bench = [
    Mesh() for _ in range(11)
]
finishes = [
    (paint, "Graphite and joinery", 0.43, 0.13),
    (metal, "Rubbed brass", 0.225, 0.7),
    (bulb, "Filament opal", 0.24, 0, 1, 2.85),
    (oak, "Oiled walnut", 0.42, 0.02, 1, 0, "wood-table", 1.28),
    (copper, "Brushed titanium", 0.295, 0.60, 1, 0, "roof-metal", 2.15),
    (rock, "Dressed granite", 0.66, 0, 1, 0, "granite", 0.9),
    (pane, "Optical glass", 0.117, 0.19, 0.109),
    (lcd, "Night console", 0.31, 0.09, 1, 0.24),
    (slate, "Waxed timber", 0.31, 0, 1, 0, "wood-floor", 1.49),
    (matte, "Library pigments", 0.58, 0, 1, 0.023),
    (bench, "Walnut and lamp bounce", 0.287, 0, 1, 0, "wood-table", 1),
]


# Vertical y, camera looking down -z from the promenade.
def face(m, pts, tone):
    m.face([(x, -z, y) for x, y, z in pts], tone)


def bevel(m, p, s, r, t):
    m.bevel_box((p[0], -p[2], p[1]), (s[0], s[2], s[1]), r, t)


def box(m, point, size, t, yaw=0):
    if not yaw:
        B(m, point, size, t)
        return
    x, y, z = point
    n = len(m.vertices)
    B(m, (0, 0, 0), size, t)
    c, s = cos(yaw), sin(yaw)
    for i in range(n, len(m.vertices)):
        u, v, w = m.vertices[i]
        m.vertices[i] = (x + u * c - v * s, -z + u * s + v * c, y + w)


def tube(m, pts, r, t, n=6):
    # Sweep a continuous section through bends. No hidden internal end caps.
    v = [Vector(p) for p in pts]
    tangent = (v[1] - v[0]).normalized()
    u = tangent.orthogonal().normalized()
    rows = []
    for i, p in enumerate(v):
        tangent = (v[min(i + 1, len(v) - 1)] - v[max(0, i - 1)]).normalized()
        w = tangent.cross(u).normalized()
        u = w.cross(tangent).normalized()
        rows.append(
            [
                p + r * (cos(j * 2 * pi / n) * u + sin(j * 2 * pi / n) * w)
                for j in range(n)
            ]
        )
    for a, b in zip(rows, rows[1:]):
        for j in range(n):
            face(m, [a[j - 1], a[j], b[j], b[j - 1]], t)
    face(m, rows[0][::-1], t)
    face(m, rows[-1], t)


def turn(m, p, profile, t, n=16):
    x, y, z = p
    rows = [
        [
            (x + r * cos(i * 2 * pi / n), y + h, z + r * sin(i * 2 * pi / n))
            for i in range(n)
        ]
        for h, r in profile
    ]
    for a, b in zip(rows, rows[1:]):
        for i in range(n):
            face(m, [a[i - 1], b[i - 1], b[i], a[i]], t)
    face(m, rows[0], t)
    face(m, rows[-1][::-1], t)


def globe(p, r):
    x, y, z = p
    turn(
        bulb,
        p,
        [(sin(i * pi / 8) * r, max(0.002, r * cos(i * pi / 8))) for i in range(-4, 5)],
        "white",
        14,
    )
    turn(
        metal,
        (x, y + r, z),
        [(-0.013, r * 0.32), (0.026, r * 0.22), (0.04, r * 0.16)],
        "gold",
        12,
    )


def pendant(x, y, z, r, ceiling):
    globe((x, y, z), r)
    R(metal, (x, y + r, z), (x, ceiling, z), 0.016, "gold")
    turn(
        metal,
        (x, ceiling - 0.09, z),
        [(0, 0.03), (0.075, 0.115), (0.105, 0.115)],
        "gold",
    )
    turn(metal, (x, y, z), [(-0.012, r * 1.01), (0.012, r * 1.01)], "gold", 16)


book_colors = ["reef", "linen", "parchment", "shade", "pebble", "terra", "smoke"]
PALETTE.update(
    lacquer="1E3A3B",
    warmStone="F1DDC4",
    saddle="9E5234",
    bottle="284B45",
    biscuit="D5A671",
)


def shelf(x, y, z, width, count, angle=0):
    def part(m, u, h, v, d, w, span, t):
        box(
            m,
            (
                x + u * cos(angle) + v * sin(angle),
                y + h,
                z - u * sin(angle) + v * cos(angle),
            ),
            (d, w, span),
            t,
            angle,
        )

    def page(u, h, v):
        return (
            x + u * cos(angle) + v * sin(angle),
            y + h,
            z - u * sin(angle) + v * cos(angle),
        )

    part(paint, -0.16, 0.21 * count, 0, 0.04, 0.42 * count, width, "lacquer")
    for edge in [-1, 1]:
        part(
            oak,
            0.011,
            0.21 * count,
            edge * width * 0.5,
            0.38,
            0.42 * count,
            0.059,
            "coffee",
        )
    for i in range(count + 1):
        part(oak, 0, 0.42 * i + 0.022, 0, 0.358, 0.044, width, "oak")
        part(metal, 0.184, 0.42 * i + 0.025, 0, 0.013, 0.009, width, "brass")
        if i == count:
            break
        # Leave some daylight between short runs of linen spines. Alternate
        # the end with a horizontal folio stack and a turned stoneware piece.
        base = 0.42 * i + 0.044
        side = (round(x * 8) + i) % 2
        pile = (int(abs(x) * 2) + i) % 3 == 0
        gap = 0.44 if pile else 0.26
        reserve = width * 0.5 - gap * 0.5 - 0.04
        center = reserve if side else -reserve
        if pile:
            for k in range(4):
                part(
                    matte,
                    0.023,
                    base + 0.024 + 0.05 * k,
                    center,
                    0.234,
                    0.047,
                    0.331 + 0.026 * sin(k * 2),
                    ["parchment", "lacquer", "terra", "pebble"][k],
                )
        elif i % 2:
            turn(
                matte,
                page(0.013, base, center),
                [
                    (0, 0.062),
                    (0.021, 0.079),
                    (0.12, 0.089),
                    (0.178, 0.054),
                    (0.188, 0.034),
                    (0.238, 0.032),
                ],
                "terra" if i % 3 else "warmStone",
                10,
            )
        v = -width * 0.5 + 0.041 + (0 if side else gap)
        end = width * 0.5 - 0.034 - (gap if side else 0)
        count0 = 0
        while v < end - 0.062:
            span = min(end - v, rand.uniform(0.046, 0.092))
            h = rand.uniform(0.205, 0.355)
            c = book_colors[(int(abs(x) * 7) + i * 3 + count0 // 3) % len(book_colors)]
            count0 += 1
            d = rand.uniform(0.165, 0.238)
            base = 0.42 * i + 0.044
            # Spines, covers and page blocks. Omit concealed backs and bottoms.
            u = 0.035 + d * 0.5
            spine = [
                page(u, base, v),
                page(u, base + h, v),
                page(u, base + h, v + span),
                page(u, base, v + span),
            ]
            face(matte, spine, c)
            for edge in (0, 1, 2):
                face(
                    matte,
                    [
                        spine[edge],
                        page(u - d, base + h * (edge > 0), v + span * (edge > 1)),
                        page(
                            u - d, base + h * (edge + 1 < 3), v + span * (edge + 1 > 1)
                        ),
                        spine[edge + 1],
                    ],
                    "salt" if edge == 1 else c,
                )
            for t in [0.18, 0.224] if count0 % 4 == 0 else [0.78]:
                face(
                    metal,
                    [
                        page(u + 0.002, base + h * t + a, v + b)
                        for a, b in [
                            (0, 0.004),
                            (0.009, 0.004),
                            (0.009, span - 0.004),
                            (0, span - 0.004),
                        ]
                    ],
                    "gold" if c not in ("ocher", "linen", "salt") else "bronze",
                )
            v += span + 0.008


# Potted broad-leaf philodendron and copper planter.
def plant(x, y, z, s):
    turn(
        metal,
        (x, y, z),
        [
            (0, 0.108 * s),
            (0.18 * s, 0.142 * s),
            (0.185 * s, 0.15 * s),
            (0.203 * s, 0.146 * s),
        ],
        "brass",
        18,
    )
    turn(matte, (x, y + 0.204 * s, z), [(0, 0.132 * s), (0.002, 0.133 * s)], "coffee")
    for i in range(17):
        a = i * 2.399
        # Arcing petioles and folded, tapering blades with a lighter midrib.
        reach = rand.uniform(0.12, 0.21) * s
        height = rand.uniform(0.39, 0.61) * s
        origin = Vector((x, y + 0.2 * s, z))
        tangent = Vector((cos(a), 0, sin(a)))
        side = Vector((-sin(a), 0, cos(a)))
        up = Vector((0, 1, 0))
        base = origin + reach * tangent + (height - 0.2 * s) * up
        tube(
            paint,
            [origin, origin.lerp(base, 0.62) - 0.06 * s * tangent, base],
            0.004 * s,
            "shade_leaf",
            4,
        )
        length = rand.uniform(0.192, 0.32) * s
        twist = rand.uniform(-0.8, 0.8)
        bend = rand.uniform(0.35, 1.035)
        tone = rand.choice(["fern", "fern", "shade_leaf", "new_leaf", "pine"])
        spans = []
        for k in range(11):
            t = k / 10
            q = base + length * (
                t * tangent
                + (0.16 * sin(t * pi) - bend * t * t) * up
                + twist * 0.21 * t * t * side
            )
            span = length * 0.256 * (0.006 + sin(t**0.72 * pi) ** 0.85)
            spans.append(
                [
                    q + span * (side * i + up * (twist * t * i - 0.31 * abs(i)))
                    for i in (-1, 0, 1)
                ]
            )
        for a0, a1 in zip(spans, spans[1:]):
            for i in range(2):
                face(paint, [a0[i], a1[i], a1[i + 1], a0[i + 1]], tone)


PALETTE.update(
    shell="F9EADB",
    pearl="DBCBB8",
    smoke="9CA7BB",
    shade="413126",
    oak="FFF1D9",
    cognac="944622",
    champagne="E8C9AB",
    gasket="201C1C",
    parchment="F8E7C8",
)


# Horizontal plan constructed from the same ten segments per quarter as the collider.
def outline(r):
    out = []
    for k, (cx, cz) in enumerate([(7, 3), (-7, 3), (-7, -3), (7, -3)]):
        out.extend(
            (cx + r * cos((i + k * 10) * pi / 20), cz + r * sin((i + k * 10) * pi / 20))
            for i in range(11)
        )
        if k % 2 == 0:
            out.extend(
                (x * (1 - k), cz + (1 - k) * r)
                for x in [5.35, 3.7, 2.05, -2.05, -3.7, -5.35]
            )
        else:
            out.extend((cx + (k - 2) * r, z * (2 - k)) for z in [2.72, -2.72])
    return out


def ring(m, profile, tone):
    rows = [[(x, y, z) for x, z in outline(r)] for r, y in profile]
    for a, b in zip(rows, rows[1:]):
        for i in range(len(a)):
            face(m, [a[i - 1], b[i - 1], b[i], a[i]], tone)


ring(
    rock,
    [
        (4.78, -0.68),
        (4.78, -0.23),
        (4.98, -0.205),
        (5, -0.14),
        (5, -0.04),
        (4.98, -0.019),
    ],
    "shell",
)
ring(metal, [(4.98, -0.019), (4.98, 0), (4.79, 0)], "brass")
ring(bulb, [(4.806, -0.239), (4.806, -0.222)], "white")


# Board grain and contact tint use separate vertices across the plane.
def grid(m, perimeter, heights, tone, res=8):
    rows = [
        [
            (x * i / res, heights(x * i / res, z * i / res, i / res), z * i / res)
            for x, z in perimeter
        ]
        for i in range(res + 1)
    ]
    for j, (a, b) in enumerate(zip(rows, rows[1:])):
        for i in range(len(a)):
            pts = [a[i - 1], a[i], b[i], b[i - 1]] if j else [a[i], b[i], b[i - 1]]
            face(m, pts[::-1] if m is oak else pts, tone)


grid(slate, outline(4.79), lambda *_: 0, "oak", 11)


# Cambered gull wing, asymmetrical long west eave. Continuous soffit into a folded titanium nose.
def ciel(x, z):
    return (
        5.01
        + 0.00485 * x * x
        + 0.004 * z * z
        - 0.033 * x
        + 0.0029 * x * z
        + 0.12 * sin(0.29 * x - 0.31 * z)
    )


def project(p):
    x, z = p
    return x * 1.231 - 1.62 + 0.074 * z, z * 1.254 - 0.144 * x - 0.13


span = [project(p) for p in outline(5)]
grid(oak, span, lambda x, z, f: ciel(x, z), "oak", 15)
grid(
    copper,
    span,
    lambda x, z, f: ciel(x, z)
    + 0.143
    + 1.21 * (1 - f**3)
    + 1.56 * exp(-((x - 6) ** 2 + (z + 2) ** 2) * 0.032) * (1 - f),
    "shell",
    22,
)


def eave(p, f=1, dy=0):
    x, z = p[0] * f, p[1] * f
    return (x, ciel(x, z) + dy, z)


for f, g, h, h1, m, t in [
    (0.995, 1, 0.001, 0.04, metal, "champagne"),
    (1, 1.001, 0.04, 0.105, metal, "pearl"),
    (1.001, 1, 0.105, 0.143, metal, "shell"),
    (0.997, 1, 0, 0, metal, "brass"),
    (0.994, 0.996, -0.004, -0.004, bulb, "white"),
    (0.932, 0.934, -0.006, -0.006, metal, "bronze"),
]:
    for i, p in enumerate(span):
        q = span[i - 1]
        face(m, [eave(q, f, h), eave(q, g, h1), eave(p, g, h1), eave(p, f, h)], t)
for idx, p in enumerate(span):
    if idx % 2:
        continue
    pts = []
    for j in range(6, 23):
        f = j / 22
        x, z = p[0] * f, p[1] * f
        pts.append(
            eave(
                p,
                f,
                0.143
                + 1.21 * (1 - f**3)
                + 1.56 * exp(-((x - 6) ** 2 + (z + 2) ** 2) * 0.032) * (1 - f),
            )
        )
    tube(metal, pts, 0.011, "pearl", 4)

perim = outline(4.92)
for i, (x, z) in enumerate(perim):
    u, v = perim[i - 1]
    h, k = ciel(x, z), ciel(u, v)
    portal = z > 7.8 and x * u < 0
    base = 3.34 if portal else 0.049
    face(pane, [(u, base, v), (u, k, v), (x, h, z), (x, base, z)], "glass")
    a = atan2(-(z - v), x - u)
    w = ((x - u) ** 2 + (z - v) ** 2) ** 0.5
    box(metal, (x, h / 2, z), (0.086, h + 0.031, 0.127), "gasket", a)
    box(metal, (x, h / 2, z), (0.027, h, 0.149), "brass", a)
    box(
        metal,
        ((u + x) / 2, base * 0.5 if not portal else base, (v + z) / 2),
        (w, 0.07 if not portal else 0.12, 0.138),
        "bronze",
        a,
    )
    R(metal, (x, h - 0.063, z), (u, k - 0.063, v), 0.103, "gasket", 8)
    R(
        bulb,
        (x * 0.985, h - 0.124, z * 0.98),
        (u * 0.985, k - 0.124, v * 0.98),
        0.018,
        "white",
        6,
    )
for s in [-1, 1]:
    x = 3.12 * s
    B(pane, (x, 1.665, 7.79), (2.14, 3.258, 0.022), "glass")
    for t in [2.045, 4.19]:
        B(metal, (t * s, 1.66, 7.79), (0.083, 3.3, 0.068), "gasket")
    for y in [0.05, 3.274]:
        B(metal, (x, y, 7.79), (2.14, 0.068, 0.074), "brass")
    for ext in [-1, 1]:
        a = 2.175 * s
        tube(
            metal,
            [
                (a, 1.02, 7.79),
                (a, 1.02, 7.79 + ext * 0.093),
                (a, 1.06, 7.79 + ext * 0.122),
                (a, 1.84, 7.79 + ext * 0.122),
                (a, 1.875, 7.79 + ext * 0.093),
                (a, 1.875, 7.79),
            ],
            0.024,
            "gold",
            10,
        )
for z in (7.778, 7.892):
    B(metal, (0, 0.006, z), (8.524, 0.012, 0.023), "cold")
    B(metal, (0, 3.304, z), (8.524, 0.053, 0.071), "brass")
B(bulb, (0, 3.29, 8.01), (4.21, 0.015, 0.013), "white")


# Laminated tree columns. Each fan has a tapered, continuously changing section.
# Its curved haunches spring out over head height and finish under the soffit.
def fan(x, z, a, sgn, count, spread):
    d = Vector((cos(a), 0, sin(a)))
    across = Vector((-sin(a), 0, cos(a)))
    up = Vector((0, 1, 0))
    for j in range(count):
        j0 = j - (count - 1) / 2
        base = Vector((x, 0.034, z)) + d * 0.376 * j0
        R(metal, base - 0.034 * up, base + 0.086 * up, 0.186, "bronze", 12)
        for side in [-1, 1]:
            p = base + across * 0.315 * side
            turn(metal, (p.x, 0, p.z), [(0, 0.089), (0.041, 0.083)], "brass")
            turn(bulb, (p.x, 0.04, p.z), [(0, 0.058), (0.02, 0.058)], "white")
        rows = []
        for i in range(29):
            t = i / 28
            q = (
                base
                + d * (sgn * spread + j0 * 0.94) * t**3.76
                + across * (0.28 * j0 * t**2)
            )
            y = ciel(q.x, q.z)
            q += up * (y * (1 - (1 - t) ** 1.42))
            w = 0.141 + 0.108 * sin(pi * t) + 0.145 * t * t
            b = 0.201 + 0.133 * sin(pi * t)
            profile = [
                (-0.97, -0.95),
                (-0.84, -1),
                (-0.2, -1),
                (0.2, -1),
                (0.83, -1),
                (0.97, -0.95),
                (0.97, 0.95),
                (0.84, 1),
                (0.2, 1),
                (-0.2, 1),
                (-0.84, 1),
                (-0.97, 0.95),
            ]
            rows.append([q + d * w * u + across * b * v for u, v in profile])
        for r, r1 in zip(rows, rows[1:]):
            for k in range(len(r)):
                face(
                    oak,
                    [r[k - 1], r[k], r1[k], r1[k - 1]],
                    "honey" if k in (3, 9) else "oak" if k not in (0, 6) else "sand",
                )


for s in [-1, 1]:
    fan(s * 5.57, 7.16, 0, -s, 4, 3.53)
    for t in [-1, 1]:
        fan(s * 9.27, t * 5.52, -s * t * 0.77, -s, 2, 2.7)
# Lit stacks, brass book rails, circulating reading lamps.
for s in [-1, 1]:
    for j in range(3):
        x = (3.24 + j * 1.386) * s
        shelf(x, 0, -7.38, 1.305, 9, -pi / 2)
        for i in range(1, 10):
            B(bulb, (x, 0.42 * i - 0.009, -7.201), (1.275, 0.01, 0.012), "white")
    B(oak, (4.62 * s, 3.872, -7.356), (4.24, 0.117, 0.56), "oak")
    B(bulb, (4.62 * s, 3.817, -7.074), (4.11, 0.025, 0.015), "white")
    for x, z, d in [
        (4.54 * s, -4.5, 3.38),
        (4.72 * s, 3.91, 3.31),
        (7.45 * s, 1.77, 2.98),
    ]:
        pendant(x, d, z, 0.127, ciel(x, z))

nook = -1.084
shelf(-11.047, 0, -2.584, 1.143, 8, nook)
plant(-11.047, 3.404, -2.584, 0.91)
for i in range(1, 9):
    box(
        bulb,
        (-11.047 + 0.186 * cos(nook), 0.42 * i - 0.008, -2.584 - 0.186 * sin(nook)),
        (0.019, 0.01, 1.117),
        "white",
        nook,
    )
# A near-field listening position in the opposite bay. The settee faces a
# matching stereo pair with toe-in towards its centre, across a clear aisle.
listening_z = -1.19
for side in (-1, 1):
    for dz in (-0.92, 0.92):
        R(
            metal,
            (4.54 + side * 0.294, Y, listening_z + dz),
            (4.54 + side * 0.276, Y + 0.23, listening_z + dz),
            0.036,
            "brass",
        )
bevel(oak, (4.54, Y + 0.226, listening_z), (0.851, 0.163, 2.28), 0.041, "oak")
for side in (-1, 1):
    bevel(
        matte,
        (4.591, Y + 0.386, listening_z + side * 0.526),
        (0.706, 0.174, 1.044),
        0.077,
        "linen",
    )
    bevel(
        matte,
        (4.27, Y + 0.686, listening_z + side * 0.526),
        (0.165, 0.43, 1.044),
        0.072,
        "linen",
    )
    bevel(
        oak,
        (4.532, Y + 0.453, listening_z + side * 1.128),
        (0.771, 0.346, 0.123),
        0.042,
        "oak",
    )
    # Bolsters retain the projecting seat depth and clear the centre cushion.
    end = listening_z + side * 1.026
    a = 4.526
    R(matte, (a, 0.599, end), (a, 0.599, end - 0.35 * side), 0.123, "saddle", 24)
    for d in [0.026, 0.322]:
        R(
            matte,
            (a, 0.599, end - side * d),
            (a, 0.599, end - side * (d + 0.009)),
            0.124,
            "pebble",
            24,
        )
    R(
        matte,
        (a, 0.599, end - side * 0.35),
        (a, 0.599, end - side * 0.359),
        0.028,
        "coffee",
        14,
    )
bevel(oak, (4.139, Y + 0.537, listening_z), (0.114, 0.656, 2.285), 0.045, "oak")
for k in range(4):
    for side in (-1, 1):
        R(
            metal,
            (9.349 + 0.18 * side, Y, listening_z - 0.975 + 0.65 * k),
            (9.349 + 0.18 * side, Y + 0.164, listening_z - 0.975 + 0.65 * k),
            0.023,
            "brass",
        )
bevel(oak, (9.349, Y + 0.387, listening_z), (0.557, 0.458, 2.641), 0.024, "oak")
for i in range(5):
    z = listening_z + (i - 2) * 0.515
    B(paint, (9.067, Y + 0.389, z), (0.016, 0.356, 0.452), "coffee")
    if i % 2:
        bevel(paint, (9.049, 0.389, z), (0.042, 0.356, 0.452), 0.017, "lacquer")
        bevel(metal, (9.023, 0.446, z), (0.014, 0.023, 0.168), 0.005, "champagne")
    for j in range(0 if i % 2 else 14):
        B(
            matte,
            (9.061, Y + 0.389, z + (j - 6.5) * 0.028),
            (0.067, 0.316, 0.022),
            rand.choice(book_colors),
        )
bevel(metal, (9.331, Y + 0.696, listening_z), (0.42, 0.16, 0.542), 0.014, "cold")
for side in [-1, 1]:
    z = listening_z + 0.19 * side
    R(metal, (9.115, Y + 0.691, z), (9.077, Y + 0.691, z), 0.051, "gold", 16)
B(bulb, (9.108, Y + 0.7, listening_z), (0.014, 0.046, 0.196), "white")
for side in (-1, 1):
    z = listening_z + side * 0.988
    a = -side * 0.321

    def stereo(x, h):
        return (9.353 + cos(a) * x, Y + h, z - sin(a) * x)

    from tide_era import era300

    R(metal, stereo(0, 0.616), stereo(0, 0.632), 0.134, "ink", 28)
    R(metal, stereo(0, 0.632), stereo(0, 1.055), 0.023, "cold", 20)
    R(metal, stereo(0, 1.055), stereo(0, 1.071), 0.091, "ink", 24)
    era300(
        matte,
        bulb,
        stereo(0, 1.071),
        a - pi / 2,
        "ivory",
        "pebble",
        "ink",
        "white",
        distant=True,
    )


# One wool rug with woven curves influenced by the concentric ceiling
# lights. Each colour occupies a separate band on a single finished plane.
def weave(radius, angle):
    return (
        6.562 + radius * 2.91 * cos(angle),
        0.006,
        -1.19 + radius * 2.358 * sin(angle),
    )


outer = []
band = "coffee"
for r, tone in [
    (1, "coffee"),
    (0.986, "biscuit"),
    (0.956, "lacquer"),
    (0.921, "mint"),
    (0.912, "lacquer"),
    (0.902, "mint"),
    (0.892, "lacquer"),
    (0.824, "reef"),
    (0.649, "bottle"),
    (0.622, "warmStone"),
    (0.6, "lacquer"),
]:
    edge = [weave(r, j * pi / 36) for j in range(72)]
    if outer:
        for k in range(72):
            face(matte, [outer[k], outer[k - 1], edge[k - 1], edge[k]], band)
    outer = edge
    band = tone
face(matte, outer[::-1], band)


# Local jig for the desk hardware, in metres. Move the assembled joinery as a unit.
def cursor():
    return [(m, len(m.vertices)) for m, *_ in finishes]


def shift(start, x, y, z):
    for m, i in start:
        m.vertices[i:] = [(a + x, b - z, c + y) for a, b, c in m.vertices[i:]]


desk = cursor()
top = 0.77


def profile(y, dx=0):
    # Rounded ends with a shallow recess at the typist. Preserve the entire
    # surveyed front and the light bake's local grain coordinates.
    row = []
    for i, (x, z) in enumerate(
        [(6.36, -6.961), (5.56, -6.961), (5.56, -10.039), (6.36, -10.039)]
    ):
        for j in range(10):
            a = (i + j / 9) * pi / 2
            row.append((x + (0.18 - dx) * cos(a), y, z + (0.18 - dx) * sin(a)))
    for i in range(1, 41):
        t = i / 41
        row.append((6.54 - dx - 0.124 * sin(t * pi) ** 4, y, -10.039 + t * 3.078))
    return row[::-1]


for h, h1, a, b, m, tone in [
    (-0.127, -0.118, 0.072, 0.06, paint, "lacquer"),
    (-0.118, -0.048, 0.06, 0.044, paint, "lacquer"),
    (-0.048, -0.04, 0.044, 0.013, metal, "champagne"),
    (-0.04, -0.032, 0.013, 0, oak, "oak"),
    (-0.032, -0.009, 0, 0, oak, "oak"),
    (-0.009, 0, 0, 0.009, oak, "oak"),
]:
    lo, hi = profile(top + h, a), profile(top + h1, b)
    for i in range(len(lo)):
        face(m, [lo[i - 1], lo[i], hi[i], hi[i - 1]], tone)
face(bench, profile(top, 0.009), "white")
face(oak, profile(top - 0.127, 0.072)[::-1], "oak")
# Streamlined pedestals in graphite, with inlaid pulls across the cut ends.
for side in (-1, 1):
    z = -8.5 + side * 1.344
    bevel(paint, (5.924, 0.058, z), (0.754, 0.116, 0.438), 0.015, "ink")
    bevel(paint, (5.924, 0.376, z), (0.89, 0.534, 0.54), 0.053, "lacquer")
    for k in range(3):
        y = 0.211 + k * 0.163
        bevel(oak, (6.379, y, z), (0.042, 0.158, 0.457), 0.016, "oak")
        bevel(metal, (6.409, y + 0.042, z), (0.021, 0.018, 0.242), 0.007, "champagne")

# Articulated brass task lamp on the right.
x, z = 6.24, -10.048
turn(
    metal,
    (x, top, z),
    [(0, 0.119), (0.016, 0.125), (0.042, 0.109), (0.059, 0.036)],
    "brass",
    24,
)
elbows = [
    (x, top + 0.048, z),
    (x, top + 0.516, z - 0.032),
    (x - 0.098, top + 0.788, z + 0.093),
]
for d in (-0.022, 0.022):
    tube(metal, [(u + d, v, w) for u, v, w in elbows], 0.011, "gold", 10)
for u, v, w in elbows:
    R(paint, (u - 0.042, v, w), (u + 0.042, v, w), 0.037, "jet", 14)
    R(metal, (u - 0.047, v, w), (u + 0.047, v, w), 0.024, "brass", 14)
    R(metal, (u + 0.047, v, w), (u + 0.05, v, w), 0.012, "gold", 10)
x, y, z = elbows[-1]
turn(
    metal,
    (x, y, z),
    [
        (-0.16, 0.145),
        (-0.145, 0.139),
        (-0.071, 0.099),
        (-0.043, 0.062),
        (-0.041, 0.037),
        (-0.012, 0.031),
    ],
    "brass",
    24,
)
turn(bulb, (x, y, z), [(-0.173, 0.136), (-0.16, 0.136)], "white", 24)
globe((x, y - 0.166, z), 0.049)
for i, t in enumerate(["cognac", "reef", "sand"]):
    x, z = 5.79, -6.993
    box(matte, (x, top + 0.013 + i * 0.027, z), (0.199, 0.026, 0.144), t, 0.025 * i)
    box(
        matte,
        (x + 0.002, top + 0.013 + i * 0.027, z),
        (0.2, 0.018, 0.138),
        "linen",
        0.025 * i,
    )
x, z = 6.214, -7.987
turn(
    matte,
    (x, top, z),
    [
        (0, 0.036),
        (0.006, 0.044),
        (0.095, 0.051),
        (0.1, 0.05),
        (0.099, 0.044),
        (0.087, 0.044),
    ],
    "linen",
    18,
)
turn(paint, (x, top + 0.089, z), [(0, 0.044), (0.001, 0.044)], "coffee", 18)
tube(
    matte,
    [
        (
            x,
            top + 0.052 + 0.031 * sin(a * pi / 12),
            z + 0.043 + 0.034 * cos(a * pi / 12),
        )
        for a in range(-6, 7)
    ],
    0.006,
    "linen",
)
# Keyboard resting beside a compact trackpad.
bevel(matte, (6.162, top + 0.007, -8.5), (0.154, 0.014, 0.405), 0.004, "ink")
for row in range(5):
    for col in range(14):
        if row == 4 and col in range(4, 9):
            continue
        z = -8.5 + (col - 6.5) * 0.027
        if row == 4 and col == 3:
            z += 0.0675
        bevel(
            paint,
            (6.11 + row * 0.026, top + 0.018, z),
            (0.023, 0.011, 0.159 if row == 4 and col == 3 else 0.023),
            0.0021,
            "ivory" if col > 0 and col < 13 and row != 4 else "brass",
        )
bevel(metal, (6.155, top + 0.005, -8.861), (0.185, 0.01, 0.188), 0.004, "ink")

# Leather task chair. The gas column, spider and all five caster wheels meet the finished plane.
for i in range(5):
    a = i * pi * 2 / 5
    x, z = 6.924 + 0.281 * cos(a), -8.5 + 0.281 * sin(a)
    R(metal, (6.924, Y + 0.145, -8.5), (x, Y + 0.077, z), 0.026, "brass", 8)
    R(paint, (x, Y + 0.043, z - 0.024), (x, Y + 0.043, z + 0.024), 0.043, "jet", 16)
turn(
    metal,
    (6.924, Y, -8.5),
    [(0.114, 0.062), (0.233, 0.064), (0.244, 0.04), (0.408, 0.04)],
    "brass",
)
bevel(matte, (6.921, Y + 0.44, -8.5), (0.503, 0.116, 0.559), 0.05, "coffee")
bevel(matte, (6.916, Y + 0.495, -8.5), (0.516, 0.078, 0.568), 0.038, "cognac")
for side in (-1, 1):
    z = -8.5 + side * 0.284
    tube(
        metal,
        [
            (6.83, Y + 0.408, z),
            (6.78, Y + 0.638, z),
            (7.158, Y + 0.638, z),
            (7.165, Y + 0.496, z),
        ],
        0.014,
        "gold",
    )
    bevel(matte, (6.936, Y + 0.657, z), (0.312, 0.046, 0.077), 0.021, "cognac")


# Moulded walnut shell. Its rolled leather inset and seams follow the same
# continuous lumbar curve. The back widens above the armrests.
def spine(u, v, depth):
    width = 0.247 + 0.051 * sin(v * pi * 0.77)
    h = 0.407 + 0.653 * v - 0.051 * u**6 * sin(v * pi / 2)
    return (
        7.165 + 0.073 * v - 0.096 * u * u - 0.044 * sin(v * pi) + depth,
        h,
        -8.5 + u * width,
    )


layers = [
    (1, 0, 1, 0.032, oak, "oak"),
    (1, 0, 1, 0, oak, "oak"),
    (0.94, 0.04, 0.97, -0.01, metal, "champagne"),
    (0.92, 0.06, 0.962, -0.046, matte, "saddle"),
    (0.89, 0.08, 0.95, -0.055, matte, "saddle"),
]


def shell_points(u, v, layer):
    w, a, b, d, _, _ = layer
    return spine(u * w, a + (b - a) * v, d)


us = [i / 10 for i in range(-10, 11)]
vs = [i / 10 for i in range(11)]
loop = (
    [(u, 0) for u in us[:-1]]
    + [(1, v) for v in vs[:-1]]
    + [(u, 1) for u in us[:0:-1]]
    + [(-1, v) for v in vs[:0:-1]]
)
for i, layer0 in enumerate(layers):
    m, tone = layer0[4:]
    if i in (0, len(layers) - 1):
        for a, b in zip(us, us[1:]):
            for c, d in zip(vs, vs[1:]):
                pts = [
                    shell_points(u, v, layer0)
                    for u, v in [(a, c), (a, d), (b, d), (b, c)]
                ]
                face(m, pts if not i else pts[::-1], tone)
    if i:
        for j, uv in enumerate(loop):
            face(
                m,
                [
                    shell_points(*key, layer)
                    for key, layer in [
                        (loop[j - 1], layers[i - 1]),
                        (uv, layers[i - 1]),
                        (uv, layer0),
                        (loop[j - 1], layer0),
                    ]
                ],
                tone,
            )


# Mouse with a swept dome, recessed scroll wheel and central seam.
turn(
    paint,
    (6.155, top + 0.01, -8.861),
    [(0, 0.032), (0.008, 0.036), (0.026, 0.032), (0.032, 0.023), (0.035, 0.009)],
    "gasket",
)
R(metal, (6.142, top + 0.044, -8.865), (6.142, top + 0.044, -8.857), 0.007, "brass", 12)
turn(oak, (6.214, top, -7.987), [(0, 0.073), (0.007, 0.071)], "oak")
# Brass armillary on a spun plinth next to the drafting folio.
x, z = 5.762, -7.39
turn(
    metal,
    (x, top, z),
    [
        (0, 0.15),
        (0.016, 0.152),
        (0.029, 0.143),
        (0.082, 0.143),
        (0.085, 0.127),
        (0.092, 0.074),
        (0.108, 0.057),
        (0.12, 0.071),
        (0.135, 0.031),
        (0.181, 0.029),
    ],
    "gold",
    32,
)
turn(paint, (x, top, z), [(0.063, 0.1435), (0.067, 0.1435)], "bronze", 32)
p = Vector((x, top + 0.342, z))
for i, (a, b, r, w, t) in enumerate(
    [
        (0.31, 0.15, 0.185, 0.01, "brass"),
        (1.18, 0.61, 0.16, 0.009, "gold"),
        (0.57, 1.21, 0.144, 0.012, "gold"),
        (2.27, -0.87, 0.178, 0.005, "brass"),
    ]
):
    u = Vector((sin(a), 0, cos(a)))
    v = Vector((cos(a) * sin(b), cos(b), -sin(a) * sin(b)))
    pts = [p + r * (u * cos(j * pi / 24) + v * sin(j * pi / 24)) for j in range(49)]
    tube(metal, pts, w, t, 8)
    if i == 0:
        for j in range(0, 48, 4):
            o = pts[j]
            R(
                metal,
                o - 0.012 * (u.cross(v)),
                o + 0.012 * (u.cross(v)),
                0.008,
                "gold",
                8,
            )
R(metal, p - 0.175 * v, p + 0.175 * v, 0.006, "brass", 10)
turn(
    metal,
    p,
    [
        (0.042 * sin(i * pi / 12), max(0.001, 0.042 * cos(i * pi / 12)))
        for i in range(-6, 7)
    ],
    "gold",
    18,
)
x, z = 5.921, -7.726
turn(
    metal,
    (x, top, z),
    [(0, 0.053), (0.109, 0.051), (0.115, 0.054), (0.119, 0.045), (0.024, 0.046)],
    "brass",
    18,
)
for j in range(7):
    a = j * 2.399
    q = Vector(
        (x + 0.041 * cos(a), top + rand.uniform(0.156, 0.229), z + 0.041 * sin(a))
    )
    R(
        matte,
        (x + 0.024 * cos(a), top + 0.026, z + 0.024 * sin(a)),
        q,
        0.006,
        rand.choice(["ink", "brown", "black", "terra"]),
        6,
    )
    R(metal, q, q + Vector((0, 0.008, 0)), 0.006, "gold", 6)


# Open stitching, bowed pages and a scaled arch study on the spread.
def sheet(a, b, s):
    return (
        6.219 + a,
        top + 0.022 + 0.015 * sin(b * pi / 0.242) ** 0.66,
        -7.473 + s * b,
    )


for s in [-1, 1]:
    bevel(
        matte,
        (6.219, top + 0.005, -7.473 + 0.121 * s),
        (0.323, 0.01, 0.24),
        0.004,
        "coffee",
    )
    for j in range(16):
        b = j * 0.0145
        c = b + 0.0145
        face(
            matte,
            [
                sheet(a, u, s)
                for a, u in [(-0.154, b), (0.154, b), (0.154, c), (-0.154, c)]
            ],
            "parchment",
        )
        for a in [-0.154, 0.154]:
            start, h = sheet(a, b, s), sheet(a, c, s)
            face(
                matte,
                [start, h, (h[0], top + 0.01, h[2]), (start[0], top + 0.01, start[2])],
                "pebble",
            )
    for j in range(4):
        pts = []
        for i in range(21):
            b = 0.021 + i * 0.009
            a = -0.053 + 0.022 * j - (0.084 - 0.012 * j) * sin(i * pi / 20) ** 1.42
            A, h, Z = sheet(a, b, s)
            pts.append((A, h + 0.0014, Z))
        tube(matte, pts, 0.001, "gray", 4)
    for i in range(10):
        b = 0.021 + i * 0.02
        A, h, Z = sheet(0, b, s)
        R(
            matte,
            (A + 0.012, h + 0.0008, Z),
            (A - 0.051 - 0.057 * sin(i * pi / 9), h + 0.0008, Z),
            0.0009,
            "gray",
            4,
        )
    for j, w in enumerate([0.174, 0.15, 0.083]):
        tube(
            matte,
            [
                (a, h + 0.0013, z)
                for a, h, z in [
                    sheet(0.057 + j * 0.018, 0.019 + i * w / 10, s) for i in range(11)
                ]
            ],
            0.00085,
            "brown",
            4,
        )
R(
    paint,
    (6.063, top + 0.033, -7.473),
    (6.328, top + 0.033, -7.473),
    0.007,
    "gasket",
    10,
)
R(metal, (6.213, top + 0.033, -7.473), (6.229, top + 0.033, -7.473), 0.0075, "gold", 10)
shift(desk, -16.8, 0, 8.5)


# Bent, slender ultrawide and secondary portrait display.
# Screen survey gives both ray targets on the curved surface and portrait centre.
atlas_uv = []
A, B0, C = survey["screens"]
for portrait in (False, True):
    yaw = 0.37 if portrait else 0
    w, h, n = (0.437, 0.731, 1) if portrait else (1.386, 0.557, 36)
    x, y, z = C if portrait else [A[0] - 0.36**2 * 0.211, A[1], (A[2] + B0[2]) / 2]

    def P(u, a, v):
        u += 0 if portrait else 0.211 * v * v
        return x + u * cos(yaw) - v * sin(yaw), y + a, z + u * sin(yaw) + v * cos(yaw)

    def body(m, u, a, v, d, e, length, t):
        box(m, P(u, a, v), (d, e, length), t, -yaw)

    pedestal = y - top - 0.0225
    body(
        paint,
        -0.057,
        top + 0.009 - y,
        0,
        0.256,
        0.018,
        0.276 if portrait else 0.425,
        "ink",
    )
    body(
        metal,
        -0.057,
        top + 0.020 - y,
        0,
        0.239,
        0.005,
        0.264 if portrait else 0.413,
        "cold",
    )
    body(paint, -0.097, -pedestal / 2, 0, 0.058, pedestal, 0.098, "ink")
    body(metal, -0.065, -pedestal / 2, 0, 0.009, pedestal, 0.071, "rim")
    body(paint, -0.047, 0, 0, 0.066, 0.269, 0.208, "ink")
    for i in range(n):
        a, b = w * (0.5 - i / n), w * (0.5 - (i + 1) / n)
        outline_screen = [
            (0, -h / 2 - 0.018),
            (-0.046, -h / 2 - 0.018),
            (-0.046, h / 2 + 0.014),
            (0, h / 2 + 0.014),
            (0, h / 2),
            (0.001, h / 2),
            (0.001, -h / 2),
            (0, -h / 2),
        ]
        for j, p in enumerate(outline_screen):
            if j == 6:
                continue
            q = outline_screen[j - 1]
            face(paint, [P(*p, a), P(*p, b), P(*q, b), P(*q, a)], "gasket")
        face(
            lcd,
            [
                P(0.002, h / 2, a),
                P(0.002, -h / 2, a),
                P(0.002, -h / 2, b),
                P(0.002, h / 2, b),
            ],
            "white",
        )
        u, w0, v = (1116, 312, 520) if portrait else (0, 1098, 441)
        atlas_uv.append(
            [
                ((u + j * w0 / n) / 1428, 1 - k * v / 520)
                for j, k in ((i, 0), (i, 1), (i + 1, 1), (i + 1, 0))
            ]
        )
    for sign in (-1, 1):
        body(
            paint,
            -0.022,
            -0.002,
            sign * (w * 0.5 + 0.0065),
            0.048,
            h + 0.032,
            0.014,
            "gasket",
        )
    body(metal, 0.004, -h * 0.5 - 0.009, 0, 0.004, 0.004, 0.041, "cold")
    body(bulb, 0.004, -h * 0.5 - 0.009, 0.039 - w * 0.5, 0.004, 0.003, 0.009, "white")


# Low brass book lights repeat the soffit's sweep. Suspended loops leave a clear
# uninterrupted view above the centre aisle.
for s in [-1, 1]:
    x, z = s * 4.7, -0.58
    y, w, length = 3.94, 2.95, 4.27
    arc = [
        (x + w * cos(i * pi / 44), y, z + length * sin(i * pi / 44)) for i in range(89)
    ]
    tube(metal, arc, 0.045, "brass", 7)
    tube(bulb, [(a, b - 0.037, c) for a, b, c in arc], 0.016, "white", 5)
    for a, b, c in arc[11::22]:
        R(metal, (a, b, c), (a, ciel(a, c), c), 0.008, "brass", 5)
    # The archive rests under a single projecting valance, with a warm wall wash.
    for j in range(13):
        B(oak, (s * (2.558 + 0.344 * j), 4.178, -7.377), (0.325, 0.5, 0.069), "sand")
    B(metal, (s * 4.62, 4.428, -7.228), (4.47, 0.044, 0.44), "brass")
    B(bulb, (s * 4.62, 4.398, -7.06), (4.396, 0.016, 0.038), "white")
    for x in [3.98, 5.36]:
        B(oak, (x * s, 1.918, -7.198), (0.061, 3.836, 0.146), "oak")


# Windswept, hand-pruned indoor olive. Branchlets are individual, folded leaves.
def olive(x, z, s):
    o = Vector((x, 0, z))
    up = Vector((0, 1, 0))
    turn(
        rock,
        o,
        [
            (0, 0.291 * s),
            (0.044 * s, 0.32 * s),
            (0.48 * s, 0.407 * s),
            (0.571 * s, 0.415 * s),
            (0.584 * s, 0.357 * s),
        ],
        "parchment",
        20,
    )
    turn(metal, o, [(0.491 * s, 0.411 * s), (0.515 * s, 0.414 * s)], "gold", 24)
    turn(matte, o, [(0.584 * s, 0.352 * s), (0.59 * s, 0.357 * s)], "coffee")
    trunk = [
        o + s * Vector(q)
        for q in [
            (0, 0.585, 0),
            (-0.097, 0.924, 0.03),
            (0.107, 1.345, 0.059),
            (0.062, 1.78, -0.123),
            (-0.136, 2.112, -0.061),
        ]
    ]
    for j in range(4):
        R(oak, trunk[j], trunk[j + 1], s * (0.076 - j * 0.012), "sand", 7)
    for i in range(13):
        a = i * 2.399
        base = trunk[1 + i % 4]
        d = Vector((cos(a), 0, sin(a)))
        mid = base + s * (d * rand.uniform(0.08, 0.242) + up * 0.226)
        crown = mid + s * (d * rand.uniform(0.106, 0.225) + up * 0.114)
        tube(oak, [base, mid, crown], s * 0.0173, "sand", 5)
        for j in range(6):
            tangent = Vector((cos(j), rand.uniform(0.09, 1), sin(j))).normalized()
            tip = crown + s * 0.188 * tangent
            R(paint, crown, tip, 0.006 * s, "pine", 4)
            for k in range(7):
                rot = k * 2.399 + i + j
                r = crown.lerp(tip, 0.18 + 0.12 * k)
                v = s * Vector((cos(rot), rand.uniform(-0.39, 0.94), sin(rot)))
                normal = v.cross(up)
                a1 = r + 0.065 * v
                b1 = r + 0.133 * v - up * 0.012
                e = a1 + normal * 0.025
                f = a1 - normal * 0.025
                face(
                    paint,
                    [r, e, b1, f],
                    rand.choice(["fern", "shade_leaf", "pine", "leaf", "moss"]),
                )


olive(-10.94, 2.75, 0.844)
olive(8.84, 1.534, 1.013)
potted = cursor()
olive(0, 0, 0.363)
shift(potted, -11.176, top, -1.517)
# Bowed window-side roof haunches frame the desk vista.
for sign in [-1, 1]:
    for layer in [-1, 1]:
        spans = []
        for i in range(29):
            t = i / 28
            x = -11.638 + layer * 0.087
            z = sign * (3.4 - 3.4 * t**2.12)
            y = ciel(x, z) - 0.03 - 2.36 * (1 - t) ** 2
            q = Vector((x, y, z))
            w = Vector((0, -0.12 * t, -sign * 0.13 * (1 - t)))
            b = Vector((0.073, 0, 0))
            spans.append([q - w - b, q + w - b, q + w + b, q - w + b])
        for a, b in zip(spans, spans[1:]):
            for k in range(4):
                face(oak, [a[k - 1], a[k], b[k], b[k - 1]], "oak")
        x = -11.638 + layer * 0.087
        B(
            oak,
            (x, (ciel(x, sign * 3.4) - 2.34) * 0.5, 3.4 * sign),
            (0.146, ciel(x, sign * 3.4) - 2.34, 0.257),
            "oak",
        )


def console(mat):
    """Draw the two actual display surfaces in one private emission atlas."""
    svg = [
        '<svg width="1428" height="520" xmlns="http://www.w3.org/2000/svg"><rect width="1428" height="520" fill="#10141f"/>'
    ]
    put = svg.append

    def text(x, y, title, size=12, col="b4c5db"):
        put(
            f'<text x="{x}" y="{y}" font-size="{size}" font-family="Menlo,monospace" fill="#{col}">{title}</text>'
        )

    # The ultrawide shows a worked Software Factory example. The portrait
    # display compares the real change from the same example in Fieldnotes.
    def path(d, stroke, width):
        put(
            f'<path d="{d}" fill="none" stroke="#{stroke}" stroke-width="{width}" stroke-linecap="round"/>'
        )

    def title(x, y, label, size, tone):
        put(
            f'<text x="{x}" y="{y}" font-size="{size}" font-family="Helvetica" font-weight="600" fill="#{tone}">{label}</text>'
        )

    put('<rect width="1428" height="520" fill="#102124"/>')
    text(46, 53, "SRI    /    FOUNDRY", 21, "e6bc8d")
    title(42, 133, "Software Factory", 66, "fff3dc")
    text(808, 53, "01    /    EXAMPLE", 19, "c3dcd5")
    path("M48 166H1055", "355152", 2)
    for j in range(8):
        put(
            f'<circle cx="{952 + 12 * j}" cy="{115 - 21 * sin(0.74 * j)}" r="4" fill="#d9a268"/>'
        )
    path("M115 282H239C311 282 267 229 352 229H630Q704 229 704 280", "dba26e", 5)
    path("M239 282C311 282 267 335 352 335H630Q704 335 704 282H981", "8ecdbd", 5)
    for x, y, label, color in [
        (115, 282, "Edit", "faf3dd"),
        (422, 229, "Original", "e3a978"),
        (422, 335, "Patch", "8ecdbd"),
        (704, 282, "Test", "faf3dd"),
        (981, 282, "Review", "faf3dd"),
    ]:
        put(
            f'<circle cx="{x}" cy="{y}" r="19" fill="#102124" stroke="#{color}" stroke-width="4"/>'
        )
        put(f'<circle cx="{x}" cy="{y}" r="7" fill="#{color}"/>')
        title(x - 8 * len(label), y + 55, label, 32, color)
    text(1145, 55, "02   /   TEST", 19, "e6bc8d")
    title(1141, 118, "Note search", 36, "fff3dc")
    path("M1144 152H1398", "355152", 2)
    for i, (label, content, tone) in enumerate(
        [
            ("INPUT", "“  Bay  ”", "fff3dc"),
            ("ORIGINAL", "“  bay  ”", "e3a978"),
            ("PATCH", "“bay”", "8ecdbd"),
        ]
    ):
        y = 203 + 106 * i
        text(1145, y, label, 19, tone)
        text(1144, y + 47, content, 37, tone)
    put("</svg>")
    with tempfile.TemporaryDirectory() as folder:
        dest = Path(folder) / "display.png"
        subprocess.run(
            [
                "node",
                "-e",
                "require('sharp')(require('fs').readFileSync(0)).png().toFile(process.argv[1])",
                str(dest),
            ],
            input="".join(svg).encode(),
            cwd=APP,
            check=True,
        )
        tree = mat.node_tree
        tex = tree.nodes.new("ShaderNodeTexImage")
        tex.image = bpy.data.images.load(str(dest))
        tex.image.pack()
        node = tree.nodes.get("Principled BSDF")
        tree.links.new(tex.outputs[0], node.inputs["Emission Color"])
        tree.links.new(tex.outputs[0], node.inputs["Base Color"])
        node.inputs["Emission Strength"].default_value = 0.77


def fabric(name, rough, metallic, alpha=1, emission=0, texture=None, scale=None):
    mat = palette_material(name, rough, metallic, alpha)
    tree = mat.node_tree
    node = tree.nodes.get("Principled BSDF")
    if emission:
        # glTF emissive factors do not inherit COLOR_0. Keep the filament warm
        # while letting the point lights and baked indirect colour reach the oak.
        rgb = {
            "Filament opal": (1, 0.47, 0.117, 1),
            "Night console": (0.048, 0.104, 0.19, 1),
            "Library pigments": (0.7, 0.29, 0.07, 1),
        }
        node.inputs["Emission Color"].default_value = rgb[name]
        node.inputs["Emission Strength"].default_value = emission
    if texture:

        def image(suffix):
            src = bpy.data.images.load(
                str(APP / "public/station-materials" / texture / (suffix + ".webp")),
                check_existing=True,
            )
            if suffix != "color":
                src.colorspace_settings.name = "Non-Color"
            tex = tree.nodes.new("ShaderNodeTexImage")
            tex.image = src
            return tex.outputs["Color"]

        if texture == "roof-metal":
            # Neutral brushed alloy uses the directional normal only. Verdigris
            # would shift the reflected sunset towards green.
            node.inputs["Base Color"].default_value = (0.79, 0.72, 0.62, 1)
        else:
            tree.links.new(image("color"), node.inputs["Base Color"])
        if texture in ("wood-table", "wood-floor", "roof-metal"):
            # Pack perceptual roughness and metalness. One map, no extra surface pass.
            src = bpy.data.images.load(
                str(APP / "public/station-materials" / texture / "arm.webp"),
                check_existing=True,
            )
            src.colorspace_settings.name = "Non-Color"
            h, w = src.size[1], src.size[0]
            ch = np.array(src.pixels[:]).reshape(h, w, 4)[..., 1]
            ch = (ch - ch.mean()) / max(0.03, ch.std())
            values = np.stack(
                (
                    np.ones_like(ch),
                    np.clip(rough + 0.058 * ch, 0.15, 0.76),
                    np.full_like(ch, metallic),
                    np.ones_like(ch),
                ),
                axis=-1,
            ).astype(np.float32)
            tex = tree.nodes.new("ShaderNodeTexImage")
            packed = bpy.data.images.new(
                name + " polish", width=w, height=h, alpha=False
            )
            packed.colorspace_settings.name = "Non-Color"
            packed.pixels.foreach_set(values.ravel())
            packed.scale(256, 256)
            packed.pack()
            tex.image = packed
            split = tree.nodes.new("ShaderNodeSeparateColor")
            tree.links.new(tex.outputs["Color"], split.inputs[0])
            tree.links.new(split.outputs["Green"], node.inputs["Roughness"])
            tree.links.new(split.outputs["Blue"], node.inputs["Metallic"])
        normal = tree.nodes.new("ShaderNodeNormalMap")
        tree.links.new(image("normal"), normal.inputs["Color"])
        normal.inputs["Strength"].default_value = {
            "redwood-bark": 1.2,
            "wood-table": 0.59,
            "roof-metal": 0.18,
            "wood-floor": 0.38,
        }.get(texture, 0.5)
        tree.links.new(normal.outputs[0], node.inputs["Normal"])
    if alpha < 1:
        mat.surface_render_method = "BLENDED"
    return mat


def make_bvh():
    vertices = []
    faces = []
    for m, *_ in finishes:
        if m in (pane, bulb, lcd):
            continue
        off = len(vertices)
        vertices.extend(m.vertices)
        faces.extend([[i + off for i in f] for f in m.faces])
    return BVHTree.FromPolygons(vertices, faces)


def tabletop(bvh, mat):
    """Vertex spacing is too coarse for a keyboard-sized contact shadow.
    Integrate direct penumbra and diffuse fill over the routed surface. The bake
    is in local UV space, so it also works when walking around the bench.
    """
    w, h = 912, 320
    u, v = np.meshgrid((np.arange(w) + 0.5) / w, (np.arange(h) + 0.5) / h)
    X, Z = (-10.22) - v * 1.23, 1.735 - u * 3.47
    src = bpy.data.images.load(
        str(APP / "public/station-materials/wood-table/color.webp"), check_existing=True
    )
    grain = np.array(src.pixels[:]).reshape(src.size[1], src.size[0], 4)
    albedo = grain[
        (v * src.size[1]).astype(int),
        (u * src.size[0] * 1.96).astype(int) % src.size[0],
        :3,
    ]
    # Wavy cut through annual rings. Knots perturb the bands and darken
    # heartwood locally. The vein field is continuous over the whole slab.
    vein = (
        v
        + 0.027 * np.sin(16 * u + 4 * v)
        + 0.018 * np.sin(25 * u + 8 * v)
        + 0.007 * np.cos(43 * u - 5 * v)
    )
    knot = np.zeros_like(v)
    for ku, kv, size in [
        (0.204, 0.167, 0.119),
        (0.69, 0.62, 0.121),
        (0.847, 0.091, 0.118),
        (0.508, 0.78, 0.122),
        (0.091, 0.88, 0.072),
    ]:
        q = (((u - ku) * 2.06) ** 2 + ((v - kv) * 1.47) ** 2) ** 0.5 / size
        vein += 0.034 * np.exp(-q * q * 0.26) * np.sin(8.1 * q) * np.exp(-q * 0.55)
        knot += np.exp(-q * q * 5.34) + 0.28 * np.exp(-q * q * 1.24) * np.cos(21 * q)
    rings = (
        vein * 154
        + 0.68 * np.sin(vein * 38 + u * 15)
        + 0.52 * np.sin(vein * 193 - u * 32)
    )
    dark = (
        0.79
        + 0.106 * np.cos(rings)
        + 0.048 * np.sin(rings * 1.9)
        + 0.082 * np.cos(vein * 49)
        - 0.51 * knot
    )
    rng = np.random.default_rng(97)
    pores = rng.normal(0, 0.047, size=u.shape)
    albedo = np.maximum(0.001, albedo * np.maximum(0.086, dark + pores)[..., None])
    ao = np.ones((h, w))
    # A circular emitter samples the underside of the shade at five positions.
    lamp = [
        Vector(
            (
                (-10.658) + 0.092 * cos(j * pi / 2),
                1.455 + 0.092 * sin(j * pi / 2),
                top + 0.556,
            )
        )
        for j in range(4)
    ] + [Vector(((-10.658), 1.455, top + 0.556))]
    visibility = np.zeros((h, w))
    samples = [
        Vector((cos(k * 2.399), sin(k * 2.399), 0.24 + 0.146 * k)).normalized()
        for k in range(13)
    ]
    for r in range(h):
        for c in range(w):
            p = Vector((X[r, c], -Z[r, c], top + 0.0011))
            for direction in samples:
                hit = bvh.ray_cast(p, direction, 0.43)
                if hit[0] is not None:
                    ao[r, c] -= 0.073 * (1 - hit[-1] / 0.43) ** 1.84
            for light in lamp:
                ray = light - p
                if bvh.ray_cast(p, ray, ray.length)[0] is None:
                    visibility[r, c] += 0.2
    ao = np.maximum(0.034, ao**1.46)
    # Wood bounce falls off with distance and borrows the neighbouring
    # screen's cooler hue. The moving key light remains a runtime light.
    lamp_r = (X - (-10.658)) ** 2 + (Z + 1.455) ** 2
    amber = (0.73 * visibility + 0.27) / (0.69 + lamp_r * 2.23)
    gold = np.exp(-((X - (-11.03)) ** 2 + (Z - 1.04) ** 2) * 2.55)
    blue = np.exp(-((X - (-10.868)) ** 2 * 16 + (Z + 0.01) ** 2 * 1.6))
    emission = (
        albedo
        * (
            amber[:, :, None] * [1.76, 1.23, 0.57]
            + gold[:, :, None] * [0.48, 0.38, 0.21]
        )
        + blue[:, :, None] * [0.012, 0.059, 0.112]
    ) * ao[:, :, None]
    pigment = albedo * ao[:, :, None] * [1.65, 1.22, 1.15]
    tree = mat.node_tree
    shader = tree.nodes.get("Principled BSDF")
    for values, label in [(pigment, "Base Color"), (emission, "Emission Color")]:
        image = bpy.data.images.new("Desk " + label, width=w, height=h, alpha=False)
        rgba = np.concatenate(
            (np.clip(values, 0, 1), np.ones((h, w, 1))), axis=2
        ).astype(np.float32)
        image.pixels.foreach_set(rgba.ravel())
        image.pack()
        node = tree.nodes.new("ShaderNodeTexImage")
        node.image = image
        tree.links.new(node.outputs["Color"], shader.inputs[label])
    shader.inputs["Emission Strength"].default_value = 0.88


def continuous_normals(data):
    # Material batches share positions but retain hard seams at the machined edges.
    by_position = {}
    for f in data.polygons:
        for idx in f.vertices:
            by_position.setdefault(tuple(data.vertices[idx].co), []).append(
                f.normal.copy()
            )
    normals = [None] * len(data.loops)
    for f in data.polygons:
        for loop, idx in zip(f.loop_indices, f.vertices):
            adjacent = by_position[tuple(data.vertices[idx].co)]
            a = sum((n for n in adjacent if n.dot(f.normal) > 0.888), Vector())
            normals[loop] = tuple(a.normalized())
    data.normals_split_custom_set(normals)


def bake(obj, m, scale, bvh):
    data = obj.data
    if m in (oak, metal, copper, paint, matte):
        continuous_normals(data)
    if m is lcd:
        uv = data.uv_layers.new(name="Atlas")
        for f, corners in zip(data.polygons, atlas_uv):
            for loop, pair in zip(f.loop_indices, corners):
                uv.data[loop].uv = pair
        console(obj.data.materials[0])
        return
    if scale:
        uv = data.uv_layers.new(name="Grain")
    attr = data.color_attributes["PaletteColor"]
    if m is bench:
        tabletop(bvh, obj.data.materials[0])
    cache = {}
    directions = [
        Vector((cos(i * 2.4), sin(i * 2.4), 0.49 + (0.27 * i) % 1)).normalized()
        for i in range(9)
    ]
    # Cosine-weighted short paths from every unique face vertex. Nearby oak and
    # brass bias indirect light warm. Glass is excluded from indirect occlusion.
    for f, col in zip(data.polygons, m.colors):
        n = f.normal
        if scale:
            axis = max(range(3), key=lambda i: abs(n[i]))
            a, b = [(1, 2), (0, 2), (1, 0)][axis]
        q = n.to_track_quat("Z", "Y")
        rays = [q @ v for v in directions]
        for loop, idx in zip(f.loop_indices, f.vertices):
            p = data.vertices[idx].co
            if m is bench:
                uv.data[loop].uv = ((p.y + 1.735) / 3.47, ((-10.22) - p.x) / 1.23)
                continue
            if scale:
                if (
                    m is oak
                    and p.z > 1.1
                    and (p.y < -5.05 or p.x < -11.37)
                    and abs(n.z) < 0.8
                ):
                    uv.data[loop].uv = (p.z / scale, p[a] / scale)
                else:
                    uv.data[loop].uv = (p[a] / scale, p[b] / scale)
            if m in (lcd, bulb, pane):
                continue
            key = (*p, *n)
            tint = cache.get(key)
            if tint is None:
                origin = p.lerp(f.center, 0.008) + n * 0.005
                paths = 0
                for v in rays:
                    hit, normal, _, d = bvh.ray_cast(origin, v, 0.78)
                    if hit is not None:
                        paths += 1 - d / 0.78
                ao = 1 - 0.81 * paths / len(rays)
                gain = 1 if not scale else 1.42
                warm = 0.14 + 0.33 * exp(
                    -((abs(p.x) - 5.54) ** 2 + (p.y + 7.17) ** 2 + p.z**2) * 0.51
                )
                if m is oak and p.z > 3.9:
                    gain *= 1.4
                if m is slate:
                    gain *= 1.24
                if m is copper:
                    gain *= 1.09
                if m is oak and p.y < -6.3:
                    wash = exp(-((abs(p.x) - 5.48) ** 2 * 0.48 + (p.z - 0.48) ** 2))
                    gain *= 1 + 1.6 * wash
                    warm += 0.45 * wash
                tint = (gain * ao * (1 + warm), gain * ao, gain * ao * (1 - warm * 0.6))
                cache[key] = tint
            attr.data[loop].color = (*[min(1, tint[i] * col[i]) for i in range(3)], 1)


def export():
    dest = APP / "public/tide/home.glb"
    bvh = make_bvh()
    for m, *params in finishes:
        if not m.faces:
            continue
        obj = m.object(params[0], fabric(*params), None)
        obj.data.calc_loop_triangles()
        print(params[0], len(obj.data.loop_triangles), "triangles", flush=True)
        bake(obj, m, params[6] if len(params) > 6 else None, bvh)
    with tempfile.TemporaryDirectory() as folder:
        src = Path(folder) / "home.glb"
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
