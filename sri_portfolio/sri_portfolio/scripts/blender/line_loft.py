"""Night Line studio, in-world scale. Run blender -b --python scripts/blender/line_loft.py.
One joined mesh per finish, including actual glass, sill returns, transoms, handrails
and turned hardware. Vertex irradiance and ambient occlusion use the assembled mesh.
"""

import sys
import json
import random
import subprocess
import tempfile
from math import pi, cos, sin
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
            "import {loft} from './app/lib/line-loft.mjs';console.log(JSON.stringify(loft))",
        ],
        cwd=APP,
    )
)
x0, x1, z0, z1 = survey["footprint"]
Y = survey["floor"]
dx, _, dz = survey["door"]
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
paint, metal, bulb, oak, copper, rock, pane, lcd, pixel, slate, matte, bench = [Mesh() for _ in range(12)]
finishes = [
    (paint, "Blue enamel and joinery", 0.43, 0.13),
    (metal, "Rubbed brass", 0.28, 0.48),
    (bulb, "Filament opal", 0.24, 0, 1, 2.85),
    (oak, "Oiled walnut", 0.42, 0.02, 1, 0, "wood-table", 1.28),
    (copper, "Salted copper", 0.52, 0.27, 1, 0, "roof-metal", 2.15),
    (rock, "Dressed granite", 0.71, 0, 1, 0, "granite", 0.9),
    (pane, "Optical glass", 0.19, 0.06, 0.082),
    (lcd, "Night console", 0.31, 0.09, 1, 0.24),
    (pixel, "Signal", 0.29, 0.1, 1, 0.9),
    (slate, "Waxed timber", 0.52, 0, 1, 0, "wood-floor", 2.8),
    (matte, "Library pigments", 0.73, 0, 1, 0.079),
    (bench, "Walnut and lamp bounce", 0.36, 0, 1, 0, "wood-table", 1),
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
        rows.append([p + r * (cos(j * 2 * pi / n) * u + sin(j * 2 * pi / n) * w) for j in range(n)])
    for a, b in zip(rows, rows[1:]):
        for j in range(n):
            face(m, [a[j - 1], a[j], b[j], b[j - 1]], t)
    face(m, rows[0][::-1], t)
    face(m, rows[-1], t)


def turn(m, p, profile, t, n=16):
    x, y, z = p
    rows = [
        [(x + r * cos(i * 2 * pi / n), y + h, z + r * sin(i * 2 * pi / n)) for i in range(n)]
        for h, r in profile
    ]
    for a, b in zip(rows, rows[1:]):
        for i in range(n):
            face(m, [a[i - 1], b[i - 1], b[i], a[i]], t)
    face(m, rows[0], t)
    face(m, rows[-1][::-1], t)


def globe(p, r):
    x, y, z = p
    turn(bulb, p, [(sin(i * pi / 8) * r, max(0.002, r * cos(i * pi / 8))) for i in range(-4, 5)], "white", 14)
    turn(metal, (x, y + r, z), [(-0.013, r * 0.32), (0.026, r * 0.22), (0.04, r * 0.16)], "gold", 12)


def pendant(x, y, z, r, ceiling):
    globe((x, y, z), r)
    R(metal, (x, y + r, z), (x, ceiling, z), 0.016, "gold")
    turn(metal, (x, ceiling - 0.09, z), [(0, 0.03), (0.075, 0.115), (0.105, 0.115)], "gold")
    turn(metal, (x, y, z), [(-0.012, r * 1.01), (0.012, r * 1.01)], "gold", 16)


# Ring courses, from a shared radius through a continuous concave roof lip.
corner = 1.77
cx, cz = x0 + corner, z1 - corner


def path(d=0):
    north = max(z0 - 0.087, z0 - d)
    return [
        (x0 - d, north),
        *[(cx - (corner + d) * cos(i * pi / 32), cz + (corner + d) * sin(i * pi / 32)) for i in range(17)],
        (x1 + d, z1 + d),
        (x1 + d, north),
    ]


def band(m, profile, t, cap=False):
    # Each section describes a turned profile swept round the corner of the building.
    rows = [[(x, h, z) for x, z in path(d)] for h, d in profile]
    for a, b in zip(rows, rows[1:]):
        for i in range(len(a)):
            face(m, [a[i - 1], a[i], b[i], b[i - 1]], t)
    if cap:
        face(m, rows[0][::-1], t)
        face(m, rows[-1], t)


band(rock, [(-0.35, 0.01), (0.005, 0.01)], "shale", True)
band(oak, [(4.4, 0.13), (4.53, 0.36), (4.72, 0.4)], "oak", True)
band(slate, [(4.72, 0.37), (Y, 0.37)], "oak", True)
for y, h, d, t, m in [
    (3.71, 0.085, 0.14, "rim", paint),
    (3.8, 0.34, 0.08, "enamel", paint),
    (4.13, 0.085, 0.18, "gold", metal),
    (4.21, 0.16, 0.27, "enamel", paint),
    (4.36, 0.105, 0.36, "rim", paint),
    (4.55, 0.19, 0.41, "enamel", paint),
    (4.7, 0.075, 0.435, "gold", metal),
]:
    band(m, [(y, d - 0.13), (y + 0.012, d), (y + h, d), (y + h, -0.04)], t)
# Shell has real apertures. Wall behind shop windows is separately illuminated.
for y, h, t, m in [(2.22, 4.44, "shale", rock), (6.59, 3.68, "oak", oak)]:
    B(m, (14.875, y, -9), (0.25, h, 11.96), t)
    B(m, (10, y, -14.89), (9.97, h, 0.22), t)
for z in (-7.05, -4.95):
    B(oak, (6.2, 2.1, z), (2.06, 4.2, 0.13), "oak")
    for y in (0.17, 1.01, 2.7, 3.05):
        B(metal, (6.16, y, z), (2.04, 0.041, 0.18), "brass")
    for x in (5.29, 5.85, 6.41, 6.95):
        B(paint, (x, 1.85, z), (0.056, 3.67, 0.18), "coffee")


def lift(x, y, sign):
    B(oak, (x - sign * 1.1, y + 1.81, -6), (2.2, 3.62, 2.22), "oak")
    for i in (-1, 1):
        bevel(metal, (x + 0.015 * sign, y + 1.235, -6 + i * 0.396), (0.042, 2.46, 0.784), 0.012, "bronze")
        for j in (-1, 1):
            B(metal, (x + 0.04 * sign, y + 1.265, -6 + i * 0.396 + j * 0.325), (0.012, 2.25, 0.012), "gold")
        for h in (0.135, 2.393):
            B(metal, (x + 0.04 * sign, y + h, -6 + i * 0.396), (0.013, 0.014, 0.663), "gold")
        B(paint, (x + 0.04 * sign, y + 1.333, -6 + i * 0.846), (0.092, 2.666, 0.093), "ink")
    B(paint, (x + 0.04 * sign, y + 2.55, -6), (0.1, 0.16, 1.6), "shadow")
    B(bulb, (x + 0.098 * sign, y + 2.56, -6), (0.018, 0.032, 0.26), "white")
    B(metal, (x + 0.02 * sign, y + 1.16, -6.972), (0.056, 0.26, 0.115), "gold")
    R(bulb, (x + 0.04 * sign, y + 1.16, -6.972), (x + 0.059 * sign, y + 1.16, -6.972), 0.032, "white", 12)


lift(6.98, 0.005, -1)
lift(9.18, Y, 1)
pendant(5.96, 2.95, -6, 0.226, 4.42)


def column(x, z, r=0.185):
    turn(
        paint,
        (x, 0, z),
        [
            (0.008, r * 1.33),
            (0.25, r * 1.33),
            (0.33, r),
            (0.71, r),
            (0.775, r * 1.19),
            (0.84, r * 1.19),
            (0.911, r),
            (0.939, 0.91 * r),
            (3.35, 0.91 * r),
            (3.42, r),
            (3.56, r),
            (3.71, 1.26 * r),
            (3.98, 1.26 * r),
            (4.14, 1.63 * r),
            (4.31, 1.73 * r),
            (4.4, 2 * r),
        ],
        "enamel",
        16,
    )
    for h, a in [(0.24, 1.33), (0.815, 1.23), (3.42, 1.08), (3.71, 1.33), (4.09, 1.6)]:
        turn(metal, (x, h, z), [(-0.02, a * r), (0.005, a * r + 0.01), (0.042, a * r)], "brass", 16)
    for i in range(10):
        a = 2 * pi * i / 10
        u, v = x + r * 0.89 * cos(a), z + r * 0.89 * sin(a)
        R(paint, (u, 0.94, v), (u, 3.36, v), 0.019, "rim")
        tube(
            metal,
            [
                (x + r * k * cos(a), y, z + r * k * sin(a))
                for y, k in [(3.52, 1), (3.85, 1.38), (4.05, 1.54), (4.17, 1.76)]
            ],
            0.032,
            "brass",
            5,
        )


def sash(x, z, w, yaw, entry=False):
    # Local x is outwards against -X, local z along the display.
    def point(d, y, u):
        return x - d * cos(yaw) + u * sin(yaw), y, z + d * sin(yaw) + u * cos(yaw)

    def timber(m, d, y, u, a, b, c, t):
        box(m, point(d, y, u), (a, b, c), t, yaw)

    if not entry:
        timber(rock, -0.045, 0.34, 0, 0.24, 0.68, w, "shale")
        timber(paint, -0.06, 0.835, 0, 0.2, 0.33, w, "enamel")
        for y in (0.657, 0.99):
            timber(metal, 0.01, y, 0, 0.22, 0.054, w, "gold")
        timber(pane, -0.065, 2.31, 0, 0.015, 2.61, w, "mint")
        for k in (-0.23, 0.23):
            timber(paint, -0.036, 2.29, k * w, 0.072, 2.58, 0.044, "shadow")
        for y in (1.15, 2.34, 2.94):
            timber(paint, -0.027, y, 0, 0.074, 0.055, w, "shadow")
    else:
        timber(pane, -0.1, 3.21, 0, 0.021, 0.89, w, "mint")
        for k in (-0.27, 0, 0.27):
            timber(metal, -0.015, 3.21, k * w, 0.07, 0.86, 0.046, "gold")
    timber(paint, -0.04, 3.965, 0, 0.22, 0.93, w, "enamel")
    timber(paint, 0.064, 2.77, 0, 0.091, 0.076, w, "enamel")
    timber(metal, 0.117, 2.759, 0, 0.026, 0.026, w, "gold")
    for radius, depth, t, m in [(0.5, 0.119, "rim", paint), (0.456, 0.134, "brass", metal)]:
        arc = [
            point(depth, 2.78 + 0.889 * sin(i * pi / 18), radius * w * cos(i * pi / 18)) for i in range(19)
        ]
        tube(m, arc, 0.065 if radius == 0.5 else 0.034, t, 8)
        if radius == 0.5:
            for i in range(18):
                a, b = arc[i : i + 2]
                face(paint, [a, b, (b[0], 3.735, b[2]), (a[0], 3.735, a[2])], "enamel")
    for side in (-1, 1):
        u = w * side * 0.5
        timber(paint, -0.04, 1.845, u, 0.31, 3.68, 0.206, "enamel")
        timber(metal, 0.11, 1.41, u, 0.043, 2.79, 0.099, "gold")
    timber(metal, 0.148, 3.59, 0, 0.126, 0.276, 0.149, "brass")


for x, z, w, yaw in [
    (5, -6, 2.16, 0),
    (5, -8.54, 2.92, 0),
    (5, -11.25, 2.5, 0),
    (5, -13.75, 2.5, 0),
    (8.135, -3, 2.73, pi / 2),
    (10.865, -3, 2.73, pi / 2),
    (13.615, -3, 2.77, pi / 2),
]:
    sash(x, z, w, yaw, z == -6)
for z in (-4.92, -7.08, -10, -12.5, -14.84):
    column(5, z, 0.11 if z in (-4.92, -7.08) else 0.178)
for x in (6.77, 9.5, 12.23, 14.8):
    column(x, -3)
for i in range(3):
    a = pi / 6 * (i + 0.5)
    x, z = cx - 1.72 * cos(a), cz + 1.72 * sin(a)
    sash(x, z, 0.94, a)
for i in (-1, 1):
    z = dz + 1.14 * i
    tube(metal, [(4.874, 2.31, z), (4.594, 2.05, z), (4.42, 2.29, z)], 0.043, "gold", 8)
    turn(bulb, (4.42, 2.264, z), [(0, 0.096), (0.314, 0.156)], "white", 6)
    turn(metal, (4.42, 2.535, z), [(0, 0.172), (0.047, 0.206), (0.15, 0.068), (0.226, 0.018)], "gold", 6)
    for k in range(6):
        a = pi * k / 3
        R(
            metal,
            (4.42 + 0.097 * cos(a), 2.27, z + 0.097 * sin(a)),
            (4.42 + 0.161 * cos(a), 2.562, z + 0.161 * sin(a)),
            0.013,
            "bronze",
        )

# Top-storey sash window looks straight through to the bay. Balcony returns around studio.
band(paint, [(Y, -0.115), (Y + 0.32, -0.115), (Y + 0.32, 0.067), (Y, 0.067)], "enamel")
band(metal, [(Y + 0.31, -0.139), (Y + 0.354, -0.139), (Y + 0.354, 0.079), (Y + 0.31, 0.079)], "gold")
band(pane, [(Y + 0.35, -0.05), (8.38, -0.05)], "cold")
for y, d, w in [(7.34, 0.026, 0.042), (8.09, 0.016, 0.064), (8.28, 0.056, 0.133)]:
    band(paint, [(y, -0.12), (y + w, -0.12), (y + w, d), (y, d)], "coffee")
for y, t, m in [(5.28, "enamel", paint), (5.61, "brass", metal)]:
    band(m, [(y, 0.328), (y + 0.05, 0.328), (y + 0.05, 0.39), (y, 0.39)], t)
for x, z, yaw in (
    [(5, z, 0) for z in (-14.8, -13.62, -12.34, -11.06, -9.78, -7.22, -5.94, -4.77)]
    + [(cx - 1.77 * cos(a), cz + 1.77 * sin(a), a) for a in (pi / 8, pi / 4, 3 * pi / 8)]
    + [(x, -3, pi / 2) for x in (6.77, 8.1, 9.47, 10.81, 12.15, 13.49, 14.86)]
):
    box(paint, (x, 6.56, z), (0.19, 3.65, 0.072), "coffee", yaw)
    box(metal, (x - 0.096 * cos(yaw), 6.57, z + 0.096 * sin(yaw)), (0.014, 3.63, 0.025), "gold", yaw)
    R(
        metal,
        (x - 0.36 * cos(yaw), Y, z + 0.36 * sin(yaw)),
        (x - 0.36 * cos(yaw), 5.67, z + 0.36 * sin(yaw)),
        0.029,
        "brass",
    )
    tube(
        oak,
        [
            (x - d * cos(yaw), y, z + d * sin(yaw))
            for y, d in [(6.94, 0), (7.46, 0.07), (7.91, 0.31), (8.14, 0.66), (8.34, 1.06)]
        ],
        0.074,
        "oak",
        7,
    )
# Swept copper roof and external standing seams.
band(oak, [(8.27, -0.28), (8.19, 0.32), (8.23, 0.64), (8.39, 1.17), (8.46, 1.23)], "oak", True)
band(copper, [(8.44, 1.23), (8.54, 1.235), (8.65, 0.974), (8.77, 0.474), (8.82, -0.154)], "mint", True)
band(metal, [(8.41, 1.22), (8.46, 1.261), (8.518, 1.25)], "gold")
# Warm indirect cove under the copper lip.
band(pixel, [(8.205, 0.545), (8.229, 0.575)], "orange")
band(pixel, [(4.346, 0.307), (4.37, 0.324)], "orange")
for x, z, a in (
    [(5, -14.96 + i * 0.567, 0) for i in range(18)]
    + [(cx - 1.77 * cos(i * pi / 20), cz + 1.77 * sin(i * pi / 20), i * pi / 20) for i in range(11)]
    + [(6.77 + i * 0.565, -3, pi / 2) for i in range(1, 16)]
):
    tube(
        metal,
        [
            (x - d * cos(a), y, z + d * sin(a))
            for y, d in [(8.51, 1.23), (8.665, 0.974), (8.785, 0.474), (8.835, -0.154)]
        ],
        0.022,
        "brass",
    )
for h, d, w in [(8.82, 0.72, 0.72), (9.54, 0.9, 0.91), (9.68, 0.78, 0.8)]:
    B(rock, (12.6, h, -12.9), (d, 1.31 if h < 9 else 0.15, w), "pebble")


# Clerestory ribs inside the bay. Tapered laminations terminate on solid mullions.
def rib(x, z, flip, r):
    samples = [(x, 6.73 + r * sin(i * pi / 28), z + flip * r * (1 - cos(i * pi / 28))) for i in range(15)]
    for j, t, m in [(-0.015, "oak", oak), (0.102, "gold", metal), (0.132, "oak", oak)]:
        tube(m, [(x, y - j, v) for x, y, v in samples], 0.024 if m == metal else 0.092, t, 8)


for x in (5.27, 8.6, 11.64, 14.37):
    B(oak, (x, 8.205, -9), (0.21, 0.21, 11.4), "oak")
    for z, sign in [(-14.65, 1), (-3.36, -1)]:
        rib(x, z, sign, 1.41)
        bevel(oak, (x, 6.18, z), (0.237, 2.84, 0.198), 0.022, "oak")
for z, s in [(-6.67, -1), (-10.33, 1)]:
    rib(5.41, z, s, 1.41)
    bevel(oak, (5.41, 6.18, z), (0.201, 2.84, 0.19), 0.022, "oak")

book_colors = ["red", "ocher", "terra", "reef", "linen", "sand", "moss", "indigo", "salt", "gray"]


def shelf(x, y, z, width, count, angle=0):
    def part(m, u, h, v, d, w, span, t):
        box(
            m,
            (x + u * cos(angle) + v * sin(angle), y + h, z - u * sin(angle) + v * cos(angle)),
            (d, w, span),
            t,
            angle,
        )

    def page(u, h, v):
        return (x + u * cos(angle) + v * sin(angle), y + h, z - u * sin(angle) + v * cos(angle))

    part(oak, -0.16, 0.21 * count, 0, 0.04, 0.42 * count, width, "sand")
    for edge in [-1, 1]:
        part(oak, 0.011, 0.21 * count, edge * width * 0.5, 0.38, 0.42 * count, 0.059, "oak")
    for i in range(count + 1):
        part(oak, 0, 0.42 * i + 0.022, 0, 0.358, 0.044, width, "oak")
        part(metal, 0.184, 0.42 * i + 0.025, 0, 0.013, 0.009, width, "brass")
        if i == count:
            break
        v = -width * 0.5 + 0.036
        while v < width * 0.5 - 0.14:
            span = rand.uniform(0.039, 0.096)
            h = rand.uniform(0.205, 0.355)
            c = rand.choice(book_colors)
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
                        page(u - d, base + h * (edge + 1 < 3), v + span * (edge + 1 > 1)),
                        spine[edge + 1],
                    ],
                    "salt" if edge == 1 else c,
                )
            for t in (0.78, 0.864):
                face(
                    metal,
                    [
                        page(u + 0.002, base + h * t + a, v + b)
                        for a, b in [(0, 0.004), (0.009, 0.004), (0.009, span - 0.004), (0, span - 0.004)]
                    ],
                    "gold" if c not in ("ocher", "linen", "salt") else "bronze",
                )
            v += span + 0.008


shelf(5.59, Y, -6.406, 0.514, 7, pi / 2)
shelf(6.77, Y, -14.525, 2.53, 6, -pi / 2)
shelf(6.33, 0.005, -8.59, 2.73, 7, pi)
shelf(6.26, 0.005, -11.54, 2.78, 7, pi)
shelf(6.46, 0.005, -13.92, 1.41, 7, pi)
shelf(8.84, 0.005, -4.53, 2.68, 7, -pi / 2)
shelf(11.94, 0.005, -4.64, 2.67, 7, -pi / 2)
shelf(14.21, 0.005, -4.64, 1.36, 7, -pi / 2)
for x, z in [(5.8, -8.52), (5.75, -11.31), (5.75, -13.73), (8, -3.9), (10.9, -3.9), (13.59, -3.9)]:
    pendant(x, 3.15, z, 0.19, 4.41)
for x, z in [(6.25, -12.4), (8.46, -8.5), (11.46, -6.1), (13.39, -12.4)]:
    pendant(x, 7.55, z, 0.236, 8.27)

# The bench is routed from a single slab, with a concave wrist edge under the keyboard.
top = Y + 0.77


def profile(y, dx=0):
    return [(5.38 + dx, y, -10.22 + dx), (5.38 + dx, y, -6.78 - dx)] + [
        (6.546 - dx - 0.146 * cos(i * pi / 22 - pi / 2) ** 2, y, -6.78 - dx - i * (3.44 - dx * 2) / 22)
        for i in range(23)
    ]


for h, h1, a, b, t, m in [
    (-0.11, -0.096, 0.022, 0, "sand", oak),
    (-0.096, -0.028, 0, 0, "oak", oak),
    (-0.034, -0.025, -0.001, -0.001, "gold", metal),
    (-0.025, -0.014, 0, 0, "oak", oak),
    (-0.014, 0, 0, 0.012, "oak", oak),
]:
    low, hi = profile(top + h, a), profile(top + h1, b)
    for i in range(len(low)):
        face(m, [low[i - 1], low[i], hi[i], hi[i - 1]], t)
face(bench, profile(top, 0.012), "white")
face(oak, profile(top - 0.11, 0.022)[::-1], "oak")
for side in (-1, 1):
    z = -8.5 + side * 1.391
    for x in (5.628, 6.21):
        for shift in (-0.182, 0.182):
            turn(metal, (x, Y, z + shift), [(0, 0.046), (0.08, 0.05), (0.11, 0.04)], "gold", 10)
    bevel(oak, (5.95, Y + 0.37, z), (0.94, 0.58, 0.52), 0.014, "oak")
    for k in range(3):
        y = Y + 0.193 + k * 0.178
        bevel(oak, (6.431, y, z), (0.045, 0.171, 0.47), 0.008, "oak")
        R(metal, (6.455, y, z), (6.494, y, z), 0.017, "gold", 12)
        R(metal, (6.481, y, z), (6.512, y, z), 0.027, "brass", 12)

# Three chassis, swivel stands, fine bezel insets and a procedural luminous
# branching circuit drawing. All strokes and pads are actual surface geometry.
for k, (x, y, z) in enumerate(survey["screens"]):
    t = (k - 1) * 0.291
    c, s = cos(t), sin(t)

    def P(u, h, v):
        return x + c * u + s * v, y + h, z - s * u + c * v

    def component(m, u, h, v, d, w, span, tone):
        box(m, P(u, h, v), (d, w, span), tone, t)

    component(paint, -0.071, -0.391, 0, 0.221, 0.018, 0.334, "ink")
    component(metal, -0.071, -0.38, 0, 0.207, 0.005, 0.314, "cold")
    component(paint, -0.099, -0.207, 0, 0.044, 0.354, 0.085, "ink")
    component(metal, -0.075, -0.228, 0, 0.006, 0.263, 0.062, "rim")
    component(paint, -0.05, 0, 0, 0.041, 0.255, 0.235, "shadow")
    component(paint, -0.025, -0.003, 0, 0.043, 0.424, 0.719, "jet")
    component(lcd, 0, 0, 0, 0.008, 0.392, 0.701, "ink")
    component(bulb, 0.002, -0.207, -0.316, 0.014, 0.003, 0.012, "white")
    component(metal, 0.002, -0.206, 0, 0.012, 0.003, 0.032, "rim")
    for i in range(24):
        u, v = rand.uniform(-0.334, 0.334), rand.uniform(-0.186, 0.186)
        component(pixel, 0.006, v, u, 0.0008, 0.0016, 0.0015, "cold")
    for i in range(11):
        a = i * pi * 2 / 11
        prev = (0, 0)
        for step in range(1, 7):
            a += rand.uniform(-0.43, 0.43)
            w, v = prev[0] + 0.062 * cos(a), prev[1] + 0.049 * sin(a)
            if abs(w) > 0.332 or abs(v) > 0.183:
                break
            tone = ["gold", "blue", "sea"][k] if step <= 3 else "rim"
            # Planar strokes preserve the drawing at phone width without dark backfaces.
            A, D = prev
            e = 0.0018 if step < 3 else 0.001
            pts = [
                P(0.005, vv + sg * e * cos(a), ww - sg * e * sin(a))
                for ww, vv, sg in ((A, D, 1), (A, D, -1), (w, v, -1), (w, v, 1))
            ]
            face(pixel, pts, tone)
            r = 0.005 if step < 3 else 0.003
            face(pixel, [P(0.0055, v + r * sin(j * pi / 4), w + r * cos(j * pi / 4)) for j in range(8)], tone)
            prev = w, v
    for j, r in enumerate((0.036, 0.024, 0.009)):
        face(
            pixel,
            [P(0.0065 + j * 0.0012, r * sin(i * pi / 16), r * cos(i * pi / 16)) for i in range(32)],
            ["gold" if not k else "blue", "shadow", "white"][j],
        )

# Articulated brass task lamp and spinning deck on the right.
x, z = 6.135, -9.971
turn(metal, (x, top, z), [(0, 0.119), (0.016, 0.125), (0.042, 0.109), (0.059, 0.036)], "brass", 24)
elbows = [(x, top + 0.048, z), (x, top + 0.516, z - 0.032), (x - 0.098, top + 0.788, z + 0.336)]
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
    [(-0.16, 0.145), (-0.145, 0.139), (-0.071, 0.099), (-0.043, 0.062), (-0.041, 0.037), (-0.012, 0.031)],
    "brass",
    24,
)
turn(bulb, (x, y, z), [(-0.173, 0.136), (-0.16, 0.136)], "white", 24)
globe((x, y - 0.166, z), 0.049)
x, z = 5.736, -9.946
bevel(oak, (x, top + 0.052, z), (0.331, 0.104, 0.457), 0.013, "oak")
B(paint, (x, top + 0.104, z), (0.31, 0.01, 0.437), "ink")
for h, r, t, m in [
    (0.113, 0.154, "gold", metal),
    (0.126, 0.148, "jet", paint),
    (0.13, 0.045, "red", matte),
    (0.134, 0.005, "gold", metal),
]:
    turn(m, (x, h + top, z + 0.032), [(0, r), (0.009, r)], t, 32)
tube(
    metal,
    [
        (x - 0.098, top + 0.106, z - 0.161),
        (x - 0.098, top + 0.166, z - 0.161),
        (x + 0.056, top + 0.155, z - 0.159),
        (x + 0.1, top + 0.147, z - 0.106),
    ],
    0.007,
    "gold",
    8,
)

# Left side of the table, headphones on stand, mug and stitched journal.
x, z = 6.068, -7.17
turn(
    metal, (x, top, z), [(0, 0.086), (0.008, 0.092), (0.018, 0.073), (0.022, 0.013), (0.304, 0.009)], "brass"
)
R(metal, (x - 0.044, top + 0.306, z), (x + 0.044, top + 0.306, z), 0.016, "gold", 12)
for y, r, m, t in [(0.173, 0.125, paint, "jet"), (0.178, 0.132, metal, "gold")]:
    tube(m, [(x, top + y + r * sin(j * pi / 16), z + r * cos(j * pi / 16)) for j in range(17)], 0.009, t, 7)
for sign in (-1, 1):
    R(paint, (x, top + 0.119, z + sign * 0.128), (x, top + 0.186, z + sign * 0.128), 0.009, "jet", 8)
    for d0, d1, r, t, m in [
        (0.066, 0.091, 0.065, "coffee", paint),
        (0.092, 0.124, 0.062, "jet", paint),
        (0.124, 0.131, 0.05, "gold", metal),
        (0.131, 0.139, 0.043, "ink", paint),
    ]:
        R(m, (x, top + 0.109, z + sign * d0), (x, top + 0.109, z + sign * d1), r, t, 16)
for i, t in enumerate(["terra", "reef", "sand"]):
    x, z = 6.253, -7.513
    box(matte, (x, top + 0.013 + i * 0.027, z), (0.199, 0.026, 0.144), t, 0.025 * i)
    box(matte, (x + 0.002, top + 0.013 + i * 0.027, z), (0.2, 0.018, 0.138), "linen", 0.025 * i)
x, z = 6.09, -7.838
turn(
    matte,
    (x, top, z),
    [(0, 0.036), (0.006, 0.044), (0.095, 0.051), (0.1, 0.05), (0.099, 0.044), (0.087, 0.044)],
    "mint",
    18,
)
turn(paint, (x, top + 0.089, z), [(0, 0.044), (0.001, 0.044)], "coffee", 18)
tube(
    matte,
    [(x, top + 0.052 + 0.031 * sin(a * pi / 12), z + 0.043 + 0.034 * cos(a * pi / 12)) for a in range(-6, 7)],
    0.006,
    "mint",
)
# Keyboard resting beside a compact trackpad.
bevel(matte, (6.162, top + 0.007, -8.5), (0.141, 0.014, 0.396), 0.004, "ink")
for row in range(5):
    for col in range(14):
        if row == 4 and col in range(4, 9):
            continue
        z = -8.5 + (col - 6.5) * 0.027
        if row == 4 and col == 3:
            z += 0.0675
        B(
            paint,
            (6.11 + row * 0.026, top + 0.018, z),
            (0.023, 0.011, 0.159 if row == 4 and col == 3 else 0.023),
            "gray",
        )
bevel(metal, (6.155, top + 0.005, -8.861), (0.136, 0.01, 0.161), 0.004, "cold")

# Leather task chair. The gas column, spider and all five caster wheels meet the finished plane.
for i in range(5):
    a = i * pi * 2 / 5
    x, z = 6.924 + 0.281 * cos(a), -8.5 + 0.281 * sin(a)
    R(metal, (6.924, Y + 0.145, -8.5), (x, Y + 0.077, z), 0.026, "brass", 8)
    R(paint, (x, Y + 0.043, z - 0.024), (x, Y + 0.043, z + 0.024), 0.043, "jet", 16)
turn(metal, (6.924, Y, -8.5), [(0.114, 0.062), (0.233, 0.064), (0.244, 0.04), (0.408, 0.04)], "brass")
bevel(matte, (6.921, Y + 0.44, -8.5), (0.503, 0.116, 0.559), 0.05, "coffee")
bevel(matte, (6.916, Y + 0.495, -8.5), (0.516, 0.078, 0.568), 0.038, "terra")
for side in (-1, 1):
    z = -8.5 + side * 0.284
    tube(
        metal,
        [(6.83, Y + 0.408, z), (6.78, Y + 0.638, z), (7.158, Y + 0.638, z), (7.165, Y + 0.496, z)],
        0.014,
        "gold",
    )
    bevel(matte, (6.936, Y + 0.657, z), (0.312, 0.046, 0.077), 0.021, "terra")
bevel(oak, (7.193, Y + 0.712, -8.5), (0.049, 0.639, 0.561), 0.024, "oak")
bevel(matte, (7.142, Y + 0.737, -8.5), (0.073, 0.565, 0.518), 0.032, "terra")


# Potted broad-leaf philodendron and copper planter.
def plant(x, y, z, s):
    turn(
        metal,
        (x, y, z),
        [(0, 0.108 * s), (0.18 * s, 0.142 * s), (0.185 * s, 0.15 * s), (0.203 * s, 0.146 * s)],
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
        tube(paint, [origin, origin.lerp(base, 0.62) - 0.06 * s * tangent, base], 0.004 * s, "shade_leaf", 4)
        length = rand.uniform(0.192, 0.32) * s
        twist = rand.uniform(-0.8, 0.8)
        bend = rand.uniform(0.35, 1.035)
        tone = rand.choice(["fern", "fern", "shade_leaf", "new_leaf", "pine"])
        spans = []
        for k in range(11):
            t = k / 10
            q = base + length * (
                t * tangent + (0.16 * sin(t * pi) - bend * t * t) * up + twist * 0.21 * t * t * side
            )
            span = length * 0.256 * (0.006 + sin(t**0.72 * pi) ** 0.85)
            spans.append([q + span * (side * i + up * (twist * t * i - 0.31 * abs(i))) for i in (-1, 0, 1)])
        for a0, a1 in zip(spans, spans[1:]):
            for i in range(2):
                face(paint, [a0[i], a1[i], a1[i + 1], a0[i + 1]], tone)


plant(5.573, top, -6.971, 0.68)
plant(5.596, Y + 2.984, -6.406, 0.82)
plant(6.19, Y, -4.162, 1.22)
# An indoor tree occupies the rounded ground-floor display between the two shelves.
turn(oak, (6.16, 0.005, -4.266), [(0, 0.21), (0.038, 0.23), (0.79, 0.249), (0.84, 0.258)], "oak", 20)
turn(metal, (6.16, 0.841, -4.266), [(0, 0.274), (0.015, 0.274)], "gold", 20)
plant(6.16, 0.856, -4.266, 1.47)
pendant(5.89, 3.01, -4.23, 0.184, 4.41)


# Cast letters fixed to the fascia at the entry and on the elevator lintel.
def sign(text, p, width, height):
    text_curve = bpy.data.curves.new("Studio signage", "FONT")
    font = Path("/System/Library/Fonts/Supplemental/Georgia Bold.ttf")
    if font.exists():
        text_curve.font = bpy.data.fonts.load(str(font), check_existing=True)
    text_curve.body = text
    text_curve.resolution_u = 3
    text_curve.space_character = 1.063
    obj = bpy.data.objects.new("Type template", text_curve)
    bpy.context.collection.objects.link(obj)
    bpy.context.view_layer.update()
    mesh = obj.to_mesh()
    mid = Vector(obj.bound_box[0]).lerp(Vector(obj.bound_box[6]), 0.5)
    x, y, z = p
    pts = [
        (x, y + (v.co.y - mid.y) * height / obj.dimensions.y, z + (v.co.x - mid.x) * width / obj.dimensions.x)
        for v in mesh.vertices
    ]
    for tri in mesh.polygons:
        face(pixel, [pts[i] for i in tri.vertices], "gilt")
    obj.to_mesh_clear()
    bpy.data.objects.remove(obj, do_unlink=True)


bevel(paint, (4.877, 3.964, -6), (0.136, 0.314, 1.928), 0.022, "shadow")
sign("Sri's Studio", (4.804, 3.969, -6), 1.56, 0.215)
bevel(paint, (6.91, 2.79, -6), (0.082, 0.246, 1.578), 0.012, "shadow")
sign("Studio   ·   2", (6.865, 2.789, -6), 1.043, 0.125)

# Terrace recessed between the studio and the record shop.
B(rock, (10, -0.092, -1.86), (10, 0.184, 2.319), "shale")
for i in range(6):
    z = -2.8 + i * 0.378
    for j in range(8):
        B(rock, (5.64 + 1.24 * j, 0.013, z), (1.229, 0.026, 0.364), "cold")
bevel(copper, (10.88, 0.248, -1.86), (7.43, 0.442, 0.842), 0.055, "mint")
B(matte, (10.88, 0.483, -1.86), (7.33, 0.054, 0.786), "coffee")
for i in range(7):
    # Individual tuft lengths bend towards the bay.
    x = 7.75 + 0.991 * i
    for k in range(35):
        a = 2.399 * k
        h = rand.uniform(0.27, 0.67)
        center = Vector((x + 0.275 * cos(a), 0.507, -1.86 + 0.24 * sin(a)))
        tip = center + Vector((0.238 * cos(a) - 0.126, h, 0.221 * sin(a)))
        joint = center.lerp(tip, 0.67) + Vector((0, 0.17, 0))
        d = Vector((-0.027 * sin(a), 0, 0.027 * cos(a)))
        tone = rand.choice(["new_leaf", "pine", "fern", "leaf"])
        face(paint, [center - d, center + d, joint + d, joint - d], tone)
        face(paint, [joint - d, joint + d, tip], tone)

# A near-field listening position in the opposite bay. The settee faces a
# matching stereo pair with toe-in towards its centre, across a clear aisle.
listening_z = -11.56
for side in (-1, 1):
    for dz in (-0.92, 0.92):
        R(
            metal,
            (11.99 + side * 0.294, Y, listening_z + dz),
            (11.99 + side * 0.276, Y + 0.23, listening_z + dz),
            0.036,
            "brass",
        )
bevel(oak, (11.99, Y + 0.226, listening_z), (0.851, 0.163, 2.28), 0.041, "oak")
for side in (-1, 1):
    bevel(matte, (12.041, Y + 0.386, listening_z + side * 0.526), (0.706, 0.174, 1.044), 0.077, "teal")
    bevel(matte, (11.72, Y + 0.686, listening_z + side * 0.526), (0.165, 0.43, 1.044), 0.072, "teal")
    bevel(oak, (11.982, Y + 0.453, listening_z + side * 1.128), (0.771, 0.346, 0.123), 0.042, "oak")
bevel(oak, (11.589, Y + 0.537, listening_z), (0.114, 0.656, 2.285), 0.045, "oak")
for k in range(4):
    for side in (-1, 1):
        R(
            metal,
            (14.349 + 0.18 * side, Y, listening_z - 0.975 + 0.65 * k),
            (14.349 + 0.18 * side, Y + 0.164, listening_z - 0.975 + 0.65 * k),
            0.023,
            "brass",
        )
bevel(oak, (14.349, Y + 0.387, listening_z), (0.557, 0.458, 2.641), 0.024, "oak")
for i in range(5):
    z = listening_z + (i - 2) * 0.515
    B(paint, (14.067, Y + 0.389, z), (0.016, 0.356, 0.452), "coffee")
    for j in range(14):
        B(matte, (14.061, Y + 0.389, z + (j - 6.5) * 0.028), (0.067, 0.316, 0.022), rand.choice(book_colors))
bevel(metal, (14.331, Y + 0.696, listening_z), (0.42, 0.16, 0.542), 0.014, "cold")
for side in [-1, 1]:
    z = listening_z + 0.19 * side
    R(metal, (14.115, Y + 0.691, z), (14.077, Y + 0.691, z), 0.051, "gold", 16)
B(bulb, (14.108, Y + 0.7, listening_z), (0.014, 0.046, 0.196), "white")
for side in (-1, 1):
    z = listening_z + side * 0.988
    a = -side * 0.321

    def stereo(x, h):
        return (14.353 + cos(a) * x, Y + h, z - sin(a) * x)

    box(oak, stereo(0, 1.072), (0.376, 0.912, 0.391), "oak", a)
    box(paint, stereo(-0.193, 1.072), (0.02, 0.867, 0.354), "ink", a)
    for h, r in [(0.852, 0.138), (1.151, 0.112), (1.381, 0.071)]:
        for depth, radius, t, m in [
            (0.21, r, "brass", metal),
            (0.219, r * 0.898, "jet", paint),
            (0.234, r * 0.293, "cold", paint),
        ]:
            R(m, stereo(-depth + 0.015, h), stereo(-depth, h), radius, t, 16)
# A framed, layered brass waveform relief over the listening cabinet.
bevel(oak, (14.703, Y + 2.186, listening_z), (0.072, 1.083, 2.134), 0.023, "white")
B(matte, (14.66, Y + 2.186, listening_z), (0.018, 0.996, 2.04), "reef")
for i in range(81):
    t = (i - 40) / 40
    h = 0.068 + 0.69 * (1 - abs(t) ** 1.4) * abs(sin(t * 9.03) + 0.148 * sin(t * 63))
    B(metal, (14.64, Y + 2.185, listening_z + t * 0.932), (0.015, h, 0.012), "gold")


def fabric(name, rough, metallic, alpha=1, emission=0, texture=None, scale=None):
    mat = palette_material(name, rough, metallic, alpha)
    tree = mat.node_tree
    node = tree.nodes.get("Principled BSDF")
    if emission:
        # glTF emissive factors do not inherit COLOR_0. Keep the filament warm
        # while letting the point lights and baked indirect colour reach the oak.
        rgb = {
            "Filament opal": (1, 0.47, 0.117, 1),
            "Signal": (0.61, 0.41, 0.157, 1),
            "Night console": (0.048, 0.104, 0.19, 1),
            "Library pigments": (0.7, 0.29, 0.07, 1),
        }
        node.inputs["Emission Color"].default_value = rgb[name]
        node.inputs["Emission Strength"].default_value = emission
    if texture:

        def image(suffix):
            src = bpy.data.images.load(
                str(APP / "public/station-materials" / texture / (suffix + ".webp")), check_existing=True
            )
            if suffix != "color":
                src.colorspace_settings.name = "Non-Color"
            tex = tree.nodes.new("ShaderNodeTexImage")
            tex.image = src
            return tex.outputs["Color"]

        tree.links.new(image("color"), node.inputs["Base Color"])
        normal = tree.nodes.new("ShaderNodeNormalMap")
        tree.links.new(image("normal"), normal.inputs["Color"])
        normal.inputs["Strength"].default_value = 0.5
        tree.links.new(normal.outputs[0], node.inputs["Normal"])
    if alpha < 1:
        mat.surface_render_method = "BLENDED"
    return mat


def make_bvh():
    vertices = []
    faces = []
    for m, *_ in finishes:
        if m in (pane, bulb, pixel, lcd):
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
    w, h = 512, 176
    u, v = np.meshgrid((np.arange(w) + 0.5) / w, (np.arange(h) + 0.5) / h)
    X, Z = 6.565 - v * 1.21, -6.765 - u * 3.47
    src = bpy.data.images.load(
        str(APP / "public/station-materials/wood-table/color.webp"), check_existing=True
    )
    grain = np.array(src.pixels[:]).reshape(src.size[1], src.size[0], 4)
    albedo = grain[(v * src.size[1]).astype(int), (u * src.size[0] * 1.96).astype(int) % src.size[0], :3]
    ao = np.ones((h, w))
    # A circular emitter samples the underside of the shade at five positions.
    lamp = [
        Vector((6.037 + 0.092 * cos(j * pi / 2), 9.635 + 0.092 * sin(j * pi / 2), top + 0.556))
        for j in range(4)
    ] + [Vector((6.037, 9.635, top + 0.556))]
    visibility = np.zeros((h, w))
    samples = [Vector((cos(k * 2.399), sin(k * 2.399), 0.24 + 0.146 * k)).normalized() for k in range(13)]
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
    lamp_r = (X - 6.037) ** 2 + (Z + 9.635) ** 2
    amber = (0.73 * visibility + 0.27) / (0.69 + lamp_r * 2.23)
    gold = np.exp(-((X - 5.77) ** 2 + (Z + 7.18) ** 2) * 2.55)
    blue = np.exp(-((X - 5.932) ** 2 * 16 + (Z + 8.51) ** 2 * 1.6))
    emission = (
        albedo * (amber[:, :, None] * [2.21, 1.52, 0.69] + gold[:, :, None] * [0.96, 0.69, 0.42])
        + blue[:, :, None] * [0.012, 0.059, 0.112]
    ) * ao[:, :, None]
    pigment = albedo * ao[:, :, None] * [1.65, 1.22, 1.15]
    tree = mat.node_tree
    shader = tree.nodes.get("Principled BSDF")
    for values, label in [(pigment, "Base Color"), (emission, "Emission Color")]:
        image = bpy.data.images.new("Desk " + label, width=w, height=h, alpha=False)
        rgba = np.concatenate((np.clip(values, 0, 1), np.ones((h, w, 1))), axis=2).astype(np.float32)
        image.pixels.foreach_set(rgba.ravel())
        image.pack()
        node = tree.nodes.new("ShaderNodeTexImage")
        node.image = image
        tree.links.new(node.outputs["Color"], shader.inputs[label])
    shader.inputs["Emission Strength"].default_value = 0.88


def bake(obj, m, scale, bvh):
    data = obj.data
    if scale:
        uv = data.uv_layers.new(name="Grain")
    attr = data.color_attributes["PaletteColor"]
    if m is bench:
        tabletop(bvh, obj.data.materials[0])
    cache = {}
    directions = [Vector((cos(i * 2.4), sin(i * 2.4), 0.49 + (0.27 * i) % 1)).normalized() for i in range(9)]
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
                uv.data[loop].uv = ((p.y - 6.765) / 3.47, (6.565 - p.x) / 1.21)
                continue
            if scale:
                uv.data[loop].uv = (p[a] / scale, p[b] / scale)
            if m in (lcd, pixel, bulb, pane):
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
                ao = 1 - 0.68 * paths / len(rays)
                gain = 1 if not scale else 1.42
                warm = 0.24 if p.x > 5.12 and p.z < 8.3 and p.y > 3.12 else 0
                tint = (gain * ao * (1 + warm), gain * ao, gain * ao * (1 - warm * 0.6))
                cache[key] = tint
            attr.data[loop].color = (*[min(1, tint[i] * col[i]) for i in range(3)], 1)


def export():
    dest = APP / "public/night-line/loft.glb"
    bvh = make_bvh()
    for m, *params in finishes:
        if not m.faces:
            continue
        obj = m.object(params[0], fabric(*params), None)
        obj.data.calc_loop_triangles()
        print(params[0], len(obj.data.loop_triangles), "triangles", flush=True)
        bake(obj, m, params[6] if len(params) > 6 else None, bvh)
    with tempfile.TemporaryDirectory() as folder:
        src = Path(folder) / "loft.glb"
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
