"""Tideglass traveller, authored in the original NightWalker metre bind pose.
Run blender -b --python-exit-code 1 --python scripts/blender/tide_walker.py.
"""

import math
import sys
import tempfile
import subprocess
from pathlib import Path
import bpy
from mathutils import Vector, Matrix, Quaternion
from mathutils.bvhtree import BVHTree
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_soft_human as actor
from build_soft_human import Skin, single, constant, smooth
from night_walker import curl, trunk

actor.PALETTE.update(
    hair="1B1619",
    lock="271D1C",
    sun="392523",
    strand="482F26",
    ink="241D1C",
    shirt="E5921E",
    rib="B45D16",
    welt="F1AE37",
    zip="53341C",
    saffron="F4A931",
    ochre="E18D1F",
    mustard="CF7617",
    crease="AF5812",
    inner="70411B",
    pants="504739",
    knee="494334",
    seam="3C352E",
    pleat="62594B",
    cuff="302C26",
    shoe="76482C",
    sole="29211F",
    lace="DEBB85",
    leather="945331",
    rand="3E3027",
    strap="2B2624",
    web="413935",
    edge="625850",
    pack="534C48",
    fold="413D38",
    cord="9F8A6F",
    buckle="1B1A1B",
    brass="DC9951",
    alloy="A69982",
    tab="C27831",
    flask="837B6E",
    rim="E3C8A0",
    stitch="B2A594",
    palm="A96647",
    nail="D69B76",
    skin="AE6D50",
    cream="E7D4B8",
    lip="924638",
    rose="B76552",
    mouth="4E2723",
    nostril="703A2E",
    blush="A25B42",
    iris="844929",
    pupil="1C1315",
    spark="FFF9E9",
    sclera="F6E6D3",
)
pi, tau, sin, cos, exp = math.pi, math.tau, math.sin, math.cos, math.exp


def signed(x, k):
    return math.copysign(abs(x) ** k, x)


def section(profile, y):
    for a, b in zip(profile, profile[1:]):
        if y <= b[0]:
            t = max(0, min(1, (y - a[0]) / (b[0] - a[0])))
            return [c + t * (d - c) for c, d in zip(a[1:], b[1:])]
    return profile[-1][1:]


def loft(m, points, weight, tone, cap=True):
    rows = []
    for i, row in enumerate(points):
        rows.append([m.vertex(p, weight(i, *p)) for p in row])
    n = len(rows[0])
    for i, (a, b) in enumerate(zip(rows, rows[1:])):
        for j in range(n):
            k = (j + 1) % n
            m.face((a[j], b[j], b[k], a[k]), tone(i))
    if cap:
        m.face(rows[0], tone(0))
        m.face(rows[-1][::-1], tone(len(rows) - 2))


def hose(m, points, r, tone, weight, n=7, flatten=1):
    pts = [Vector(p) for p in points]
    rows = []
    u = (pts[1] - pts[0]).orthogonal().normalized()
    for i, p in enumerate(pts):
        v = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        w = u.cross(v).normalized()
        u = v.cross(w).normalized()
        radius = r if isinstance(r, float) else r[i]
        rows.append(
            [
                p + radius * (u * cos(j * tau / n) + w * flatten * sin(j * tau / n))
                for j in range(n)
            ]
        )
    loft(m, rows, weight, constant(tone))


def pod(m, c, size, tone, weight=trunk, k=0.32, n=16, tilt=0):
    x, y, z = c
    w, h, d = [v / 2 for v in size]
    rows = []
    for a, b in [
        (-1, 0.76),
        (-0.913, 0.942),
        (-0.786, 1),
        (0.786, 1),
        (0.913, 0.942),
        (1, 0.76),
    ]:
        rows.append(
            [
                (
                    x + w * b * signed(cos(tau * j / n), k),
                    y + h * a + tilt * w * signed(cos(tau * j / n), k),
                    z + d * b * signed(sin(tau * j / n), k),
                )
                for j in range(n)
            ]
        )
    loft(m, rows, weight, constant(tone))


# Each ring is cut to the same landmarks as the shoulder, elbow and hand bones.
# Folds accumulate on the inside of the joint and diagonal grain slackens above the cuff.
torso = [
    (0.879, 0.199, 0.144),
    (0.89, 0.203, 0.147),
    (0.926, 0.201, 0.143),
    (0.94, 0.19, 0.128),
    (0.962, 0.192, 0.129),
    (1.03, 0.183, 0.123),
    (1.102, 0.187, 0.119),
    (1.184, 0.193, 0.124),
    (1.28, 0.206, 0.131),
    (1.357, 0.213, 0.124),
    (1.4, 0.211, 0.109),
    (1.44, 0.164, 0.079),
    (1.455, 0.093, 0.069),
]
sleeve = [
    (0.831, 0.277, 0.03, 0.039, 0.043),
    (0.839, 0.277, 0.03, 0.044, 0.045),
    (0.87, 0.277, 0.028, 0.046, 0.047),
    (0.878, 0.277, 0.026, 0.052, 0.057),
    (0.904, 0.276, 0.027, 0.057, 0.058),
    (0.951, 0.269, 0.025, 0.059, 0.061),
    (1.046, 0.264, 0.019, 0.063, 0.067),
    (1.101, 0.255, 0.014, 0.069, 0.073),
    (1.167, 0.243, 0.007, 0.071, 0.074),
    (1.274, 0.222, 0.002, 0.074, 0.078),
    (1.345, 0.208, 0.002, 0.075, 0.083),
    (1.39, 0.196, 0.001, 0.068, 0.072),
    (1.421, 0.175, 0, 0.06, 0.05),
    (1.44, 0.14, 0, 0.042, 0.037),
]


def chest(a, y, offset=0):
    w, d = section(torso, y)
    pleat = (
        0.0026 * sin(a * 10 + 9 * y)
        + 0.0021 * cos(a * 6 - 7 * y)
        + 0.003 * cos(a * 4 + 57 * y)
    ) * sin((y - 0.879) * pi / 0.576)
    pleat += (
        0.0051
        * exp(-(((y - 1) / 0.104) ** 2))
        * sin(96 * y + 4 * cos(2 * a) + 2 * sin(a * 5))
    )
    h = y - 0.014 * max(0, -sin(a)) * exp(-(((y - 0.888) / 0.082) ** 2))
    k = 0.628 + 0.372 * smooth(0.915, 1.086, y)
    return (
        (w + offset + pleat) * signed(cos(a), k),
        h,
        (d + offset + pleat) * signed(sin(a), k),
    )


def parka(m):
    ys = sorted(set([y for y, *_ in torso] + [0.9 + i * 0.012 for i in range(46)]))
    loft(
        m,
        [[chest(tau * j / 36, y) for j in range(36)] for y in ys],
        trunk,
        lambda i: "rib"
        if ys[i] < 0.89
        else "mustard"
        if ys[i] < 0.926
        else "ochre"
        if ys[i] < 1.36
        else "saffron",
    )
    for y, r, tone in [
        (0.895, 0.002, "welt"),
        (0.923, 0.0026, "crease"),
        (0.93, 0.0013, "saffron"),
    ]:
        hose(m, [chest(j * tau / 36, y, 0.001) for j in range(37)], r, tone, trunk, 5)
    # Short asymmetrical vents above the drawcord and around the underarms.
    for side in (-1, 1):
        for j in (0, 1):
            hose(
                m,
                [
                    chest(
                        -pi / 2 + side * (0.8 + 0.042 * i),
                        0.942 + j * 0.014 + 0.002 * i,
                        0.0015,
                    )
                    for i in range(10)
                ],
                0.0011,
                "rib",
                trunk,
                4,
            )
    # Full-length waterproof front zip. Double storm flap and rubber pull.
    for dx, r, t in [
        (0, 0.0065, "zip"),
        (-0.009, 0.002, "welt"),
        (0.009, 0.002, "mustard"),
    ]:
        hose(
            m,
            [(dx, h, z) for _, h, z in [chest(pi / 2, y, 0.005) for y in ys]],
            r,
            t,
            trunk,
            6,
        )
    pod(m, (0, 1.395, 0.128), (0.014, 0.032, 0.008), "buckle", single("Chest"))
    for s, side in [(1, "L"), (-1, "R")]:
        for offset, t in [(0.001, "crease"), (0.008, "saffron")]:
            hose(
                m,
                [
                    chest(
                        pi / 2 - s * (0.37 + 0.54 * j / 12),
                        1.012 + offset + 0.135 * j / 12,
                        0.005,
                    )
                    for j in range(13)
                ],
                0.0046,
                t,
                trunk,
                6,
            )

        def arm(i, x, y, z):
            f = 1 - smooth(1.035, 1.168, y)
            c = smooth(1.314, 1.419, y)
            return {
                "Forearm_" + side: f,
                "UpperArm_" + side: (1 - f) * (1 - c),
                "Chest": (1 - f) * c,
            }

        def limb(y, a, offset=0):
            x, z, w, d = section(sleeve, y)
            fold = (
                0.0072 * exp(-(((y - 1.105) / 0.084) ** 2))
                + 0.0059 * exp(-(((y - 0.916) / 0.052) ** 2))
                + 0.0027
            )
            fold *= 0.64 * sin(
                114 * y + 3.41 * sin(a) + 1.47 * cos(a * 3) + s
            ) + 0.36 * sin(176 * y + 3 * cos(a * 2) + s * 1.2)
            fold += 0.0025 * sin(a * 7 + 12 * y) * sin((y - 0.841) * pi / 0.606)
            fold *= smooth(0.869, 0.892, y)
            return (
                s * x + (w + fold + offset) * cos(a),
                y,
                z + (d + fold + offset) * sin(a),
            )

        levels = sorted(
            set([y for y, *_ in sleeve] + [0.874 + i * 0.0103 for i in range(55)])
        )
        loft(
            m,
            [[limb(y, tau * j / 21) for j in range(21)] for y in levels],
            arm,
            lambda i: "mustard" if levels[i] < 0.87 else "ochre",
        )
        for y, r, tone in [
            (0.84, 0.002, "crease"),
            (0.872, 0.0026, "welt"),
            (1.312, 0.0015, "mustard"),
        ]:
            hose(m, [limb(y, tau * j / 21, 0.001) for j in range(22)], r, tone, arm, 5)
        hose(
            m,
            [limb(y, -pi / 2 + 0.45 * s, 0.001) for y in levels[4::2]],
            0.0016,
            "mustard",
            arm,
            5,
        )
        pod(m, (s * 0.285, 0.855, -0.017), (0.054, 0.018, 0.008), "rib", arm)
        pod(m, (s * 0.302, 0.856, -0.02), (0.009, 0.012, 0.006), "zip", arm, 0.8, 8)
        # Waterproof taped sleeve pocket on the left.
        if s == 1:
            hose(
                m,
                [limb(1.176 + i * 0.011, -0.39, 0.0035) for i in range(12)],
                0.0036,
                "zip",
                arm,
                5,
            )
            pod(
                m,
                limb(1.279, -0.39, 0.008),
                (0.008, 0.03, 0.009),
                "alloy",
                arm,
                0.62,
                8,
            )


def hood(m):
    # Double skin around a real neck opening, falling into an asymmetric scoop
    # over the yoke. The compressed outer lip gathers into four radiating folds.
    rows = []
    for w, d, cz, y, sag, tone in [
        (0.14, 0.112, -0.027, 1.399, 0.089, "mustard"),
        (0.151, 0.128, -0.037, 1.416, 0.106, "ochre"),
        (0.155, 0.128, -0.042, 1.445, 0.132, "saffron"),
        (0.149, 0.118, -0.048, 1.46, 0.12, "mustard"),
        (0.156, 0.131, -0.047, 1.471, 0.101, "ochre"),
        (0.144, 0.109, -0.046, 1.492, 0.071, "saffron"),
        (0.132, 0.107, -0.044, 1.504, 0.064, "welt"),
        (0.121, 0.098, -0.043, 1.495, 0.066, "rib"),
        (0.084, 0.071, -0.014, 1.475, 0.049, "inner"),
        (0.072, 0.065, -0.008, 1.428, 0.03, "inner"),
    ]:
        ring = []
        for j in range(44):
            a = tau * j / 44
            back = max(0, -sin(a))
            corrugation = 0.0041 * sin(9 * a + 13 * y) + 0.006 * sin(5 * a + 21 * y)
            ring.append(
                (
                    (w + corrugation) * cos(a),
                    y
                    - 0.013
                    - 0.016 * max(0, sin(a)) ** 1.9
                    - sag * back**2.54
                    + 0.008 * sin(5 * a)
                    + 0.002 * cos(13 * a)
                    + 0.068 * back**1.24,
                    cz + (d + corrugation) * sin(a) - 0.031 * back,
                )
            )
        rows.append((ring, tone))
    loft(m, [r for r, t in rows] + [rows[0][0]], trunk, lambda i: rows[i][1], False)
    hose(m, rows[3][0] + [rows[3][0][0]], 0.0025, "rib", trunk, 5)
    hose(m, rows[6][0] + [rows[6][0][0]], 0.0038, "welt", trunk, 6)
    for s in [-1, 1]:
        hose(
            m,
            [
                (s * 0.071, 1.457, 0.065),
                (s * 0.066, 1.417, 0.116),
                (s * 0.061, 1.346, 0.132),
            ],
            0.0026,
            "inner",
            trunk,
            6,
        )
        pod(
            m,
            (s * 0.061, 1.344, 0.132),
            (0.008, 0.022, 0.009),
            "buckle",
            trunk,
            0.73,
            8,
        )


def straps(m):
    for s in [-1, 1]:
        path = [
            (0.095, 1.294, -0.169),
            (0.104, 1.39, -0.123),
            (0.128, 1.439, -0.076),
            (0.138, 1.449, -0.003),
            (0.132, 1.431, 0.061),
            (0.123, 1.391, 0.105),
            (0.112, 1.322, 0.122),
            (0.111, 1.241, 0.121),
            (0.144, 1.162, 0.088),
            (0.177, 1.127, 0.051),
            (0.185, 1.111, -0.011),
            (0.17, 1.087, -0.08),
            (0.129, 1.039, -0.152),
        ]
        # Each shoulder pad narrows to the cinch webbing below the arm.
        rows = []
        for i, (x, y, z) in enumerate(path):
            a, b = path[max(i - 1, 0)], path[min(i + 1, len(path) - 1)]
            t = Vector((s * (b[0] - a[0]), b[1] - a[1], b[2] - a[2])).normalized()
            p = Vector((s * x, y, z))
            u = Vector((s * max(0, 1 - max(i - 8, 0) * 0.271), max(0, i - 7) * 0.31, 0))
            u = (u - t * t.dot(u)).normalized()
            v = u.cross(t)
            rows.append(
                [
                    p
                    + u * signed(cos(j * tau / 12), 0.43) * (0.026 if i < 8 else 0.014)
                    + v * signed(sin(j * tau / 12), 0.43) * (0.012 if i < 8 else 0.005)
                    for j in range(12)
                ]
            )
        loft(m, rows, trunk, lambda i: "strap" if i < 8 else "web")
        for idx in (2, 4, 8, 10):
            hose(m, [r[idx] for r in rows], 0.0017, "edge", trunk, 5)
        pod(m, (s * 0.122, 1.211, 0.113), (0.047, 0.042, 0.019), "buckle", trunk)
        pod(m, (s * 0.122, 1.211, 0.124), (0.023, 0.038, 0.006), "edge", trunk)
        pod(m, (s * 0.056, 1.309, 0.145), (0.124, 0.019, 0.009), "web")
    pod(m, (0, 1.309, 0.15), (0.037, 0.025, 0.014), "buckle")
    pod(m, (0.005, 1.31, 0.158), (0.004, 0.017, 0.005), "brass")


def backpack(m):
    straps(m)
    curve = [
        (0.967, 0.095, 0.042, -0.195),
        (0.979, 0.131, 0.074, -0.194),
        (0.998, 0.141, 0.08, -0.194),
        (1.054, 0.146, 0.082, -0.193),
        (1.148, 0.148, 0.083, -0.195),
        (1.258, 0.146, 0.081, -0.185),
        (1.305, 0.14, 0.074, -0.179),
        (1.341, 0.128, 0.062, -0.174),
        (1.355, 0.108, 0.051, -0.173),
        (1.359, 0.064, 0.032, -0.173),
    ]

    def bag(a, y, offset=0):
        w, d, z = section(curve, y)
        facet = 0.0026 * sin(7 * a + 2.8 * sin(35 * y)) + 0.0021 * cos(
            11 * a + 5 * cos(19 * y)
        )
        return (
            (w + offset + facet) * signed(cos(a), 0.393),
            y,
            z + (d + offset + facet) * signed(sin(a), 0.393),
        )

    levels = sorted(
        set([y for y, *_ in curve] + [0.985 + 0.013 * i for i in range(29)])
    )
    loft(
        m,
        [[bag(j * tau / 36, y) for j in range(36)] for y in levels],
        trunk,
        lambda i: "strap" if levels[i] < 1.012 else "pack",
    )
    # Box pleated front sleeve, tuck flap, lid, recessed zipper and dual compression buckles.
    pod(m, (0, 1.128, -0.272), (0.238, 0.211, 0.063), "fold", trunk, 0.39, 24)
    pod(m, (0, 1.136, -0.287), (0.215, 0.177, 0.039), "pack", trunk, 0.31, 24)
    pod(m, (0, 1.269, -0.246), (0.274, 0.142, 0.078), "edge", trunk, 0.36, 24)
    pod(m, (0, 1.27, -0.252), (0.265, 0.124, 0.073), "pack", trunk, 0.33, 24)
    hose(
        m,
        [
            (-0.111, 1.197, -0.286),
            (-0.089, 1.192, -0.295),
            (0, 1.193, -0.297),
            (0.089, 1.192, -0.295),
            (0.111, 1.197, -0.286),
        ],
        0.003,
        "strap",
        trunk,
    )
    panel = []
    for j in range(13):
        row = []
        t = j / 12
        for i in range(17):
            a = i / 8 - 1
            x = 0.098 * a
            y = 1.065 + t * 0.126
            seam = exp(-((t - 0.35 + 0.25 * abs(a)) ** 2) * 180.0)
            dart = sin(pi * t) * cos(pi * a * 0.5)
            z = (
                -0.3095
                + 0.0015 * a * a
                + dart * (-0.008 + 0.0031 * seam - 0.0019 * sin(15 * t + 7 * a))
            )
            row.append(m.vertex((x, y, z), trunk(j, x, y, z)))
        panel.append(row)
    for a, b in zip(panel, panel[1:]):
        for i in range(16):
            m.face((a[i], b[i], b[i + 1], a[i + 1]), "pack")
    # Seam allowance wraps from the stretched face into the underlying
    # gusset, keeping folds and highlights continuous through hip rotation.
    for rim in [panel[0], panel[-1], [r[0] for r in panel], [r[-1] for r in panel]]:
        inset = []
        for idx in rim:
            v = m.verts[idx]
            inset.append(m.vertex((v.x, v.z, -0.298), m.weights[idx]))
        for i in range(1, len(rim)):
            m.face([rim[i - 1], rim[i], inset[i], inset[i - 1]], "fold")
    # Piped canvas outside pocket, gusset folds and two bartacks on the flap.
    for h, w in [(1.063, 0.089), (1.306, 0.105)]:
        z = -0.307 if h < 1.1 else -0.286
        hose(
            m,
            [
                (j * w / 8, h + 0.004 * cos(j * 0.43), z - 0.005 * (1 - (j / 8) ** 2))
                for j in range(-8, 9)
            ],
            0.0014,
            "edge",
            trunk,
            5,
        )
    for s in [-1, 1]:
        hose(
            m,
            [
                (s * 0.125, 1.266, -0.269),
                (s * 0.129, 1.237, -0.265),
                (s * 0.116, 1.198, -0.276),
                (s * 0.096, 1.189, -0.284),
            ],
            0.0024,
            "edge",
            trunk,
            5,
        )
        hose(
            m,
            [
                (s * 0.095, 1.282, -0.293),
                (s * 0.062, 1.262, -0.294),
                (s * 0.009, 1.257, -0.294),
            ],
            0.0015,
            "edge",
            trunk,
            4,
        )
        for k in range(2):
            hose(
                m,
                [
                    (s * 0.099, 1.084 + k * 0.019, -0.3),
                    (s * 0.079, 1.076 + k * 0.018, -0.31),
                    (s * 0.05, 1.061 + k * 0.014, -0.307),
                ],
                0.002,
                "fold",
                trunk,
                4,
            )
        for a in [-0.82, -0.122]:
            hose(
                m,
                [bag(a if s > 0 else pi - a, y, 0.001) for y in levels[2:-2:2]],
                0.0036,
                "strap",
                trunk,
                6,
            )
        hose(
            m,
            [
                (s * 0.079, 1.272, -0.284),
                (s * 0.079, 1.266, -0.307),
                (s * 0.079, 1.26, -0.311),
            ],
            0.008,
            "web",
            trunk,
            6,
        )
        pod(m, (s * 0.079, 1.187, -0.311), (0.018, 0.159, 0.009), "web")
        pod(m, (s * 0.079, 1.174, -0.317), (0.031, 0.041, 0.016), "buckle")
        pod(m, (s * 0.079, 1.179, -0.326), (0.021, 0.009, 0.006), "brass")
        pod(m, (s * 0.079, 1.135, -0.32), (0.016, 0.041, 0.009), "tab")
        pod(m, (s * 0.145, 1.102, -0.188), (0.047, 0.142, 0.134), "fold", trunk, 0.56)
        pod(m, (s * 0.15, 1.164, -0.188), (0.051, 0.017, 0.137), "edge", trunk, 0.57)
        pod(m, (s * 0.152, 1.248, -0.182), (0.009, 0.015, 0.116), "strap")
        pod(m, (s * 0.158, 1.248, -0.165), (0.008, 0.021, 0.028), "buckle")
        for dy in [0, 0.024]:
            hose(
                m,
                [
                    (s * 0.098, 1.004 + dy, -0.268),
                    (s * 0.118, 1.026 + dy, -0.285),
                    (s * 0.119, 1.087 + dy, -0.292),
                    (s * 0.113, 1.124 + dy, -0.298),
                ],
                0.002,
                "cord",
                trunk,
                5,
            )
    m.rings(
        [
            (0.142, y, -0.194, r, r)
            for y, r in [
                (1.158, 0.031),
                (1.23, 0.034),
                (1.237, 0.031),
                (1.246, 0.023),
                (1.251, 0.023),
                (1.256, 0.026),
                (1.275, 0.026),
                (1.278, 0.023),
            ]
        ],
        14,
        trunk,
        lambda i: "flask" if i < 3 else "strap" if i > 4 else "alloy",
    )
    pod(m, (0, 1.239, -0.293), (0.022, 0.042, 0.009), "leather")
    pod(m, (0, 1.238, -0.298), (0.006, 0.019, 0.005), "brass")
    hose(
        m,
        [
            (-0.034, 1.332, -0.144),
            (-0.038, 1.366, -0.145),
            (-0.023, 1.381, -0.145),
            (0.023, 1.381, -0.145),
            (0.038, 1.366, -0.145),
            (0.034, 1.332, -0.144),
        ],
        0.008,
        "web",
        trunk,
    )


def tailoring(m):
    # Extract the original travel trouser cuts, refine between their anatomical
    # landmarks and gather the lower legs into the boot shafts.
    source = bpy.data.objects["Human_Trousers"]
    for s, side in ((1, "L"), (-1, "R")):
        profile = []
        # The original side panels include a two-strip knee reinforcement.
        first = 0 if s == 1 else 12 * 12 + 2 * 5 * 2
        for row in range(11):
            vertices = [
                source.data.vertices[first + row * 12 + j].co for j in range(12)
            ]
            mid = sum(vertices, Vector()) / 12
            w = abs(vertices[0].x - mid.x)
            d = abs(vertices[3].y - mid.y)
            profile.append((mid.z, mid.x, -mid.y, w, d))
        profile.extend(
            [
                (0.941, s * 0.089, -0.007, 0.095, 0.094),
                (0.985, s * 0.088, -0.005, 0.087, 0.085),
            ]
        )

        def leg(i, x, y, z):
            a = smooth(0.436, 0.606, y)
            hip = smooth(0.883, 0.974, y)
            return {
                "Shin_" + side: 1 - a,
                "Thigh_" + side: a * (1 - hip),
                "Hips": a * hip,
            }

        def cut(a, y, raise_by=0):
            x, z, w, d = section(profile, y)
            slack = (
                0.009 * exp(-(((y - 0.172) / 0.065) ** 2))
                + 0.0085 * exp(-(((y - 0.519) / 0.101) ** 2))
                + 0.003
            )
            slack *= 0.62 * sin(
                107 * y + sin(a * 2) * 2.3 + 4 * cos(a) + s
            ) + 0.34 * cos(164 * y - 4 * sin(a) + 1.56 * s)
            slack += 0.0028 * sin(7 * a + 17 * y + s)
            slack += 0.006 + 0.003 * max(0, -sin(a))
            compression = smooth(0.127, 0.152, y)
            slack *= compression
            # Retain room for the opposing leg at the crotch.
            inward = max(0, -s * cos(a))
            slack *= 1 - inward**4 * smooth(0.48, 0.789, y)
            return (
                x + (w + slack + raise_by) * cos(a),
                y,
                z + (d + slack + raise_by) * sin(a),
            )

        levels = [0.118 + i * 0.012 for i in range(73)]
        loft(
            m,
            [[cut(j * tau / 20, y) for j in range(20)] for y in levels],
            leg,
            lambda i: "cuff"
            if i <= 2
            else "knee"
            if 0.475 < levels[i] < 0.575
            else "pants",
        )
        for y in [0.143, 0.166, 0.477, 0.578]:
            hose(
                m,
                [
                    cut(j * tau / 20, y + 0.009 * cos(j * tau / 20) * s, 0.0007)
                    for j in range(21)
                ],
                0.0018,
                "seam",
                leg,
                5,
            )
        hose(
            m,
            [cut(-pi / 2 - s * 0.6, y, 0.0007) for y in levels[2:56:2]],
            0.0014,
            "seam",
            leg,
            5,
        )
        pod(m, (s * 0.166, 0.715, -0.012), (0.043, 0.167, 0.127), "knee", leg, 0.42, 16)
        pod(
            m, (s * 0.175, 0.768, -0.014), (0.035, 0.055, 0.134), "pleat", leg, 0.35, 16
        )
        pod(m, (s * 0.177, 0.763, -0.083), (0.012, 0.025, 0.007), "cuff", leg, 0.62, 8)
        # Folded seat welt, pressed along the diagonal seam.
        for offset, t in [(0.002, "seam"), (0.006, "pleat")]:
            hose(
                m,
                [
                    cut(
                        -pi / 2 + s * (j / 10 - 0.37),
                        0.824 + 0.013 * j / 10 + offset,
                        0.003,
                    )
                    for j in range(11)
                ],
                0.0037,
                t,
                leg,
                6,
            )
        foot = single("Foot_" + side)
        m.rings(
            [
                (0.093 * s, y, z, w, d)
                for y, z, w, d in [
                    (0.066, 0.005, 0.051, 0.088),
                    (0.093, -0.011, 0.052, 0.073),
                    (0.123, -0.009, 0.051, 0.068),
                    (0.141, -0.009, 0.051, 0.067),
                    (0.147, -0.009, 0.048, 0.062),
                ]
            ],
            16,
            foot,
            lambda i: ("shoe", "shoe", "leather", "cuff")[min(i, 3)],
        )
        pod(m, (0.093 * s, 0.115, -0.077), (0.019, 0.055, 0.009), "leather", foot)
        m.rings(
            [
                (0.093 * s, y, 0.039, w, d)
                for y, w, d in [
                    (0.022, 0.056, 0.14),
                    (0.029, 0.057, 0.14),
                    (0.032, 0.055, 0.139),
                ]
            ],
            16,
            foot,
            constant("rand"),
        )
        for y, z0 in [(0.075, 0.144), (0.091, 0.117), (0.102, 0.094), (0.117, 0.069)]:
            for a in [-1, 1]:
                hose(
                    m,
                    [
                        (s * 0.093 - 0.026, y - 0.006 * a, z0 + 0.006 * a - 0.018),
                        (s * 0.093, y, z0),
                        (s * 0.093 + 0.026, y + 0.006 * a, z0 - 0.006 * a - 0.018),
                    ],
                    0.0026,
                    "lace",
                    foot,
                    6,
                )
        hose(
            m,
            [
                (
                    s * 0.093 + cos(a * pi / 18) * 0.051,
                    0.089,
                    -0.011 + sin(a * pi / 18) * 0.073,
                )
                for a in range(18, 37)
            ],
            0.002,
            "lace",
            foot,
            5,
        )
    # Retain the continuous pelvis and crotch topology between the two tapered legs.
    indices = {}
    for f in source.data.polygons:
        if min(source.data.vertices[i].co.z for i in f.vertices) < 0.871:
            continue
        for i in f.vertices:
            if i in indices:
                continue
            v = source.data.vertices[i]
            wt = {source.vertex_groups[g.group].name: g.weight for g in v.groups}
            indices[i] = m.vertex((v.co.x, v.co.z, -v.co.y), wt)
        m.face([indices[i] for i in f.vertices], "pants")
    # Taper the concealed waistband into the seam instead of allowing
    # the animated upper legs to break through the shell in full extension.
    for v in m.verts:
        under = smooth(0.805, 0.932, v.z)
        v.x *= 1 - 0.19 * under
        v.y *= 1 - 0.24 * under
    bpy.data.objects.remove(source, do_unlink=True)


def fingers(m):
    for s, side in [(1, "L"), (-1, "R")]:
        hand = single("Hand_" + side)
        m.rings(
            [
                (s * x, y, z, w, d)
                for x, y, z, w, d in [
                    (0.276, 0.775, 0.041, 0.016, 0.032),
                    (0.277, 0.791, 0.041, 0.021, 0.039),
                    (0.279, 0.822, 0.034, 0.024, 0.036),
                    (0.277, 0.849, 0.031, 0.026, 0.031),
                    (0.277, 0.866, 0.029, 0.029, 0.033),
                ]
            ],
            14,
            hand,
            constant("skin"),
        )
        for j, length in enumerate([0.051, 0.066, 0.073, 0.065]):
            z = 0.015 + j * 0.0176
            hose(
                m,
                [
                    (s * 0.283, 0.796, z),
                    (s * 0.28, 0.784, z + 0.001),
                    (s * 0.276, 0.776 - length * 0.42, z + 0.001),
                    (s * 0.265, 0.776 - length * 0.82, z + 0.001),
                    (s * 0.254, 0.776 - length, z + 0.001),
                ],
                [0.009, 0.0097, 0.0089, 0.0082, 0.0056],
                "skin",
                hand,
                8,
            )
        hose(
            m,
            [
                (s * 0.265, 0.837, 0.054),
                (s * 0.256, 0.814, 0.066),
                (s * 0.245, 0.793, 0.067),
                (s * 0.238, 0.773, 0.062),
            ],
            [0.014, 0.014, 0.011, 0.009],
            "palm",
            hand,
            8,
        )


# Facial surface shared by the bridge, eyelids and lip curves. Values are metres.
face_profile = [
    (1.524, 0.016, 0.039, 0.030),
    (1.528, 0.033, 0.055, 0.024),
    (1.538, 0.050, 0.068, 0.016),
    (1.553, 0.063, 0.076, 0.010),
    (1.578, 0.075, 0.083, 0.005),
    (1.598, 0.081, 0.085, 0.002),
    (1.621, 0.083, 0.082, 0.001),
    (1.644, 0.083, 0.082, -0.001),
    (1.668, 0.081, 0.080, -0.004),
    (1.695, 0.073, 0.073, -0.005),
    (1.719, 0.056, 0.056, -0.006),
    (1.732, 0.032, 0.032, -0.008),
    (1.74, 0.007, 0.007, -0.008),
]


def facepoint(x, y, lift=0):
    w, d, z = section(face_profile, y)

    def mound(cx, cy, rx, ry):
        return exp(-(((abs(x) - cx) / rx) ** 2) - ((y - cy) / ry) ** 2)

    z += d * math.sqrt(max(0, 1 - (x / w) ** 2))
    z += 0.0065 * mound(0.047, 1.596, 0.026, 0.017) - 0.0041 * mound(
        0.033, 1.620, 0.023, 0.012
    )
    z += 0.0028 * mound(0.032, 1.639, 0.027, 0.009)
    z += 0.013 * mound(0, 1.607, 0.009, 0.021) + 0.014 * mound(0, 1.59, 0.011, 0.010)
    z += 0.006 * mound(0.011, 1.587, 0.007, 0.006)
    z += 0.002 * mound(0, 1.565, 0.023, 0.007) + 0.003 * mound(0, 1.538, 0.018, 0.009)
    return (x, y, z + lift)


def portrait(m):
    head = single("Head")

    def neck(i, x, y, z):
        t = smooth(1.42, 1.49, y)
        return {"Chest": 1 - t, "Neck": t}

    m.rings(
        [
            (0, 1.41, 0, 0.058, 0.05),
            (0, 1.456, 0, 0.048, 0.043),
            (0, 1.496, -0.002, 0.044, 0.043),
            (0, 1.531, -0.003, 0.045, 0.044),
            (0, 1.555, 0.001, 0.051, 0.045),
        ],
        24,
        neck,
        constant("skin"),
    )
    rows = []
    for y in sorted(
        set([p[0] for p in face_profile] + [1.58 + i * 0.0035 for i in range(20)])
    ):
        w, d, z = section(face_profile, y)
        row = [facepoint(w * (1 - 2 * j / 32), y) for j in range(33)]
        row.extend(
            [
                (w * cos(pi + pi * j / 14), y, z + d * sin(pi + pi * j / 14))
                for j in range(1, 14)
            ]
        )
        rows.append(row)
    loft(m, rows, head, constant("skin"))
    for s in [-1, 1]:
        m.rings(
            [
                (s * x, y, z, w, d)
                for x, y, z, w, d in [
                    (0.075, 1.575, 0.002, 0.005, 0.008),
                    (0.081, 1.581, 0.002, 0.009, 0.013),
                    (0.084, 1.602, 0.002, 0.013, 0.014),
                    (0.085, 1.617, 0.001, 0.011, 0.012),
                    (0.084, 1.621, 0.001, 0.006, 0.008),
                ]
            ],
            12,
            head,
            constant("skin"),
        )
        hose(
            m,
            [
                (s * 0.093, 1.589, 0.009),
                (s * 0.094, 1.601, 0.009),
                (s * 0.093, 1.61, 0.007),
            ],
            [0.001, 0.004, 0.001],
            "blush",
            head,
        )
        hose(
            m,
            [
                facepoint(
                    s * (0.006 + 0.008 * j / 6),
                    1.583 + 0.0014 * sin(j * pi / 6),
                    0.0005,
                )
                for j in range(7)
            ],
            [0.0003, 0.0008, 0.001, 0.001, 0.001, 0.0008, 0.0003],
            "nostril",
            head,
            6,
        )

        # One curved cornea, with nested iris, limbal ring and pupils. Every
        # point on the lids samples this same surface, avoiding the old buried eye.
        def lens(u, v, lift=0):
            return facepoint(
                s * (0.033 + 0.019 * u),
                1.619 + 0.0011 * u + 0.0101 * v,
                0.0015 + 0.0049 * (1 - u * u) * (1 - 0.53 * v * v) + lift,
            )

        def arc(u):
            return max(0, 1 - u * u) ** 0.72

        def patch(fn, xs, ys, tone):
            grid = [[m.vertex(fn(x, y), {"Head": 1}) for x in xs] for y in ys]
            for a, b in zip(grid, grid[1:]):
                for j in range(len(xs) - 1):
                    inds = (a[j], a[j + 1], b[j + 1], b[j])
                    m.face(inds if s == 1 else inds[::-1], tone)

        us = [-1 + 2 * j / 16 for j in range(17)]
        patch(
            lambda u, v: lens(u, v * arc(u)),
            us,
            [-0.76, -0.41, 0, 0.45, 0.89],
            "sclera",
        )

        def disc(du, dv, rx, ry, depth, tone, n=18):
            loop = []
            for r in [0.02, 0.57, 1]:
                ring = []
                for j in range(n):
                    a = tau * j / n
                    u = du + rx * r * cos(a)
                    v = max(-0.76 * arc(u), min(0.89 * arc(u), dv + ry * r * sin(a)))
                    ring.append(m.vertex(lens(u, v, depth), {"Head": 1}))
                loop.append(ring)
            m.face(loop[0] if s == 1 else loop[0][::-1], tone)
            for a, b in zip(loop, loop[1:]):
                for j in range(n):
                    k = (j + 1) % n
                    inds = (a[j], b[j], b[k], a[k])
                    m.face(inds if s == 1 else inds[::-1], tone)

        disc(-0.06, 0.1, 0.462, 0.967, 0.0004, "ink")
        disc(-0.06, 0.1, 0.403, 0.848, 0.0008, "iris")
        disc(-0.06, 0.115, 0.268, 0.632, 0.0012, "pupil")
        disc(-0.06 + s * 0.166, 0.397, 0.106, 0.205, 0.00168, "spark", 10)
        disc(-0.06 - s * 0.231, -0.31, 0.052, 0.091, 0.00164, "cream", 9)
        for v, tone, r in [(0.9, "ink", 0.00178), (-0.762, "palm", 0.00115)]:
            hose(
                m,
                [lens(u, arc(u) * v, 0.00085) for u in us],
                [r * (0.42 + 0.58 * arc(u)) for u in us],
                tone,
                head,
                7,
            )
        hose(
            m,
            [
                facepoint(
                    s * (0.033 + 0.021 * u),
                    1.64 + 0.0054 * (1 - u * u) + 0.00035 * u,
                    0.0013,
                )
                for u in us
            ],
            [0.00055 + 0.00265 * (1 - u * u) ** 0.6 * (1 - 0.39 * u) for u in us],
            "lock",
            head,
            8,
        )
    # A shallow cupid's bow, rolled lower lip, upturned corners recessed into cheeks.
    for tone, dy, r, z in [
        ("lip", 0.002, 0.0025, 0.0014),
        ("rose", -0.0022, 0.0027, 0.0016),
        ("mouth", 0, 0.00115, 0.0034),
    ]:
        us = [i / 10 for i in range(-10, 11)]
        hose(
            m,
            [
                facepoint(
                    0.022 * u,
                    1.564
                    + 0.0045 * u * u
                    + dy * (1 - u * u)
                    + 0.00062 * sin(abs(u) * tau),
                    z * (1 - 0.82 * u * u),
                )
                for u in us
            ],
            [r * (1 - 0.76 * u * u) for u in us],
            tone,
            head,
            7,
        )


def windswept(m):
    # A wavy swept cap with a continuous crown and a short, tapered nape.
    # Build each lock against the scalp along its comb direction.
    def hair(a, t, depth=0):
        back = max(0, -sin(a))
        front = max(0, sin(a))
        end = 1.56 - 0.48 * front + 0.7 * back + 0.078 * cos(4 * a)
        angle = t * end
        b = a + 0.31 * (1 - t) + 0.066 * sin(5 * t + 3 * a)
        w = 0.095 + 0.003 * sin(12 * a + 2 * t) + 0.002 * sin(19 * a - 3 * t)
        r = sin(angle) * (w + depth)
        return Vector(
            (
                0.022 * (1 - t) + r * cos(b),
                1.628 + (0.13 + depth) * cos(angle),
                -0.005 + r * sin(b) * 1.065,
            )
        )

    rows = [[hair(a * tau / 48, t / 16) for a in range(48)] for t in range(16, 0, -1)]
    loft(m, rows, single("Head"), constant("hair"))
    for i in range(22):
        a = tau * i / 22
        end = 1.046 + 0.065 * cos(i * 5.1)
        front = max(sin(a), 0)
        if front > 0:
            end -= 0.056 * front
        path = []
        widths = []
        for j in range(15):
            u = j / 14
            t = 0.13 + (end - 0.13) * u
            path.append(
                hair(
                    a + 0.083 * sin(4.5 * u + a) + 0.082 * sin(7 * u - 1.5 * a),
                    t,
                    0.0004 + 0.003 * sin(2 * pi * u + i) - 0.006 * u**7,
                )
            )
            widths.append(
                0.0004 + (0.012 + 0.004 * sin(i * 4) ** 2) * sin(pi * u) ** 0.64
            )
        curl(m, path, widths, ["lock", "hair", "sun", "lock", "hair"][i % 5], 8)
    # Deliberate side part: soft, broad S curves laid from temple to temple.
    for i in range(6):
        path = []
        for j in range(17):
            t = j / 16
            x = -0.076 + 0.163 * t
            y = (
                1.697
                + 0.009 * i
                + 0.021 * sin(t * pi)
                - (0.052 + 0.002 * i) * t**3
                - (0.028 - 0.003 * i) * exp(-(((t - 0.66) / 0.19) ** 2))
            )
            z = 0.081 - 0.044 * ((t - 0.49) * 2) ** 2 - 0.009 * i + 0.006 * sin(t * pi)
            path.append(Vector((x, y, z)))
        curl(
            m,
            path,
            [0.0005 + 0.013 * sin(pi * j / 16) ** 0.7 for j in range(17)],
            ["hair", "lock", "sun", "lock", "hair", "lock"][i],
            8,
        )


def fabric(name, rough, repeat):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    tree = mat.node_tree
    bsdf = tree.nodes.get("Principled BSDF")
    bsdf.inputs["Roughness"].default_value = rough
    color = tree.nodes.new("ShaderNodeVertexColor")
    color.layer_name = "PaletteColor"
    tree.links.new(color.outputs[0], bsdf.inputs["Base Color"])
    # Banded ripstop grid over a fine alternating twill. Tangent space normals
    # stay attached to each garment through the whole animation.
    side = 128
    v, u = np.mgrid[:side, :side]
    texture = 0.4 * np.cos(pi * (u + v) * 0.5) + 0.18 * np.sin(pi * u * 0.25)
    texture += 0.88 * ((u % repeat == 0) | (v % repeat == 0))
    texture += np.random.default_rng(repeat).normal(0, 0.115, (side, side))
    x, y = np.gradient(texture)
    pixels = np.stack(
        (0.5 + x * 0.29, 0.5 + y * 0.29, np.ones_like(x) * 0.971, np.ones_like(x)),
        axis=-1,
    ).astype(np.float32)
    image = bpy.data.images.new(name + " grain", width=side, height=side, alpha=False)
    image.colorspace_settings.name = "Non-Color"
    image.pixels.foreach_set(np.clip(pixels, 0, 1).ravel())
    image.pack()
    node = tree.nodes.new("ShaderNodeTexImage")
    node.image = image
    n = tree.nodes.new("ShaderNodeNormalMap")
    n.inputs["Strength"].default_value = 0.37
    tree.links.new(node.outputs["Color"], n.inputs["Color"])
    tree.links.new(n.outputs[0], bsdf.inputs["Normal"])
    return mat


def bake(rig):
    verts = []
    faces = []
    for obj in rig.children:
        offset = len(verts)
        verts.extend(v.co.copy() for v in obj.data.vertices)
        faces.extend([offset + j for j in p.vertices] for p in obj.data.polygons)
    bvh = BVHTree.FromPolygons(verts, faces)
    sample = [
        Vector((cos(i * 2.399), sin(i * 2.399), 0.42 + 0.14 * i)).normalized()
        for i in range(8)
    ]
    for obj in rig.children:
        mesh = obj.data
        attr = mesh.color_attributes["PaletteColor"]
        ao = []
        for v in mesh.vertices:
            amt = 0
            q = v.normal.to_track_quat("Z", "Y")
            for s in sample:
                hit = bvh.ray_cast(v.co + v.normal * 0.0012, q @ s, 0.093)
                if hit[0] is not None:
                    amt += 1 - hit[3] / 0.093
            if obj.name == "Human_HeadAndNeck":
                ao.append(max(0.78, 1 - amt * 0.036))
            else:
                ao.append(max(0.31, 1 - amt * 0.091))
        uv = (
            mesh.uv_layers.new(name="Pattern")
            if obj.data.materials[0].name != "SoftHuman_MattePalette"
            else None
        )
        for f in mesh.polygons:
            axis = max(range(3), key=lambda j: abs(f.normal[j]))
            a, b = [(1, 2), (0, 2), (0, 1)][axis]
            for loop, idx in zip(f.loop_indices, f.vertices):
                p = mesh.vertices[idx].co
                if uv:
                    uv.data[loop].uv = ((p[a] + 0.46) * 0.42, (p[b] + 0.46) * 0.42)
                c = attr.data[loop].color
                attr.data[loop].color = (
                    c[0] * ao[idx],
                    c[1] * ao[idx],
                    c[2] * ao[idx],
                    1.0,
                )


# Each gait covers one complete left-to-left stride. Integral contact frames
# keep heel-strikes on samples for the clip mixer and the spatial audio.
GAITS = {
    "Walk": (28, 15, 0.609, 0.277, 0.074, 20),
    "Jog": (24, 9, 0.604, 0.261, 0.138, 28),
    "Run": (32, 8, 0.603, 0.256, 0.215, 37),
}


def step(shoe, side, t, gait):
    frames, contact, travel, lead, clearance, toe = GAITS[gait]
    k = contact / frames
    run = gait == "Run"
    heel = -5 if run else -9
    if t <= k:
        u = t / k
        z = lead - travel * u
        lift = 0
        angle = heel * (1 - smooth(0, 0.23, u)) + toe * smooth(0.58, 1, u)
    else:
        u = (t - k) / (1 - k)
        # The trailing heel folds up first, then the shin opens for landing.
        h = u if gait == "Walk" else smooth(0.11, 0.98, u)
        z = lead - travel + travel * smooth(0, 1, h)
        lift = (
            clearance * sin(pi * u) ** (2.4 if run else 1.45) * (1 + 0.25 * cos(pi * u))
        )
        angle = toe + (10 if gait == "Walk" else 26) * sin(pi * u) * (1 - u) ** 2
        angle += (heel - toe) * smooth(0.15, 0.91, u)
    pitch = math.radians(angle)
    sign = 1 if side == "L" else -1
    rest = actor.V(sign * 0.093, 0.09, 0)
    q = Quaternion((1, 0, 0), pitch)
    offset = -min((q @ (v - rest)).z for v in shoe.verts)
    return actor.V(sign * 0.083, offset + lift, z), pitch


def posture(rig, shoes, t, gait):
    for pb in rig.pose.bones:
        pb.matrix_basis = Matrix.Identity(4)
    bpy.context.view_layer.update()
    a = t * tau
    idle = gait == "Idle"
    strength = {"Idle": 0, "Walk": 0, "Jog": 0.54, "Run": 1}[gait]
    if idle:
        sway = 0.009 * sin(a)
        drop = -0.008 + 0.0018 * sin(a + 0.4)
        twist = 0.020 * sin(a - 0.6)
        roll = 0.01 * sin(a + 0.55)
        lean = 0.012 + 0.013 * sin(a)
    else:
        sway = (0.021 - 0.012 * strength) * sin(a)
        drop = (
            -0.044
            - 0.034 * strength
            - (0.019 + 0.013 * strength) * cos(2 * a - (0.53 + strength * 0.92))
        )
        twist = -0.063 * cos(a - 0.12)
        roll = (0.025 - 0.013 * strength) * sin(a + 0.4)
        lean = 0.038 + 0.129 * strength + 0.012 * sin(2 * a - 0.58)
    hip = rig.data.bones["Hips"]
    root = hip.head_local + actor.V(sway, drop, 0)
    actor.set_world(
        rig,
        "Hips",
        root,
        Quaternion((0, 0, 1), twist)
        @ Quaternion((0, 1, 0), roll)
        @ hip.matrix_local.to_quaternion(),
    )

    def turn(bone, axis, rads):
        actor.rotate_world(rig.pose.bones[bone], axis, rads)

    yaw = (0, 0, 1)
    pitch = (1, 0, 0)
    lateral = (0, 1, 0)
    turn("Spine", yaw, -twist * 0.87)
    turn("Chest", yaw, -twist * (0.63 + strength * 0.53))
    turn("Spine", pitch, lean * 0.65)
    turn("Chest", pitch, lean * 0.35)
    turn("Chest", lateral, -roll * 1.65)
    turn("Neck", pitch, -lean * 0.46)
    turn(
        "Head",
        yaw,
        0.072 * sin(a - 0.59) + 0.026 * sin(2 * a)
        if idle
        else twist * (0.41 + strength * 0.45),
    )
    turn(
        "Head",
        pitch,
        -lean * 0.33 + (0.016 * sin(a + 0.51) if idle else 0.018 * sin(a * 2 + 0.28)),
    )
    for side, sign, lag in [("L", 1, 0), ("R", -1, 0.5)]:
        phase = (t + lag) % 1
        ankle, rotation = (
            (actor.V(sign * 0.093, 0.09, 0), 0)
            if idle
            else step(shoes[side], side, phase, gait)
        )
        actor.solve_leg(rig, side, ankle, rotation)
        beat = phase * tau
        if idle:
            swing = 0.052 + 0.028 * sin(a + sign)
            elbow = -0.123 + 0.015 * cos(a + sign)
        else:
            swing = (
                0.103
                + strength * 0.413
                + (0.32 + 0.145 * strength) * cos(beat + 0.08 + strength * 0.28)
            )
            elbow = (
                -0.214
                - 1.022 * strength
                + (0.082 + 0.036 * strength) * cos(beat - 0.52)
            )
        turn("UpperArm_" + side, pitch, swing)
        turn("Forearm_" + side, pitch, elbow)
        turn("Forearm_" + side, yaw, -sign * (0.038 + 0.24 * strength))
        turn("Hand_" + side, pitch, 0.045 + 0.055 * sin(beat))
        turn("Hand_" + side, yaw, sign * 0.082)


def motion(rig, shoes, name, frames):
    rig.animation_data_create()
    anim = rig.animation_data
    action = bpy.data.actions.new(name)
    anim.action = action
    previous = {}
    for frame in range(frames + 1):
        posture(rig, shoes, (frame % frames) / frames, name)
        for bone in rig.pose.bones:
            q = bone.rotation_quaternion.copy()
            if bone.name in previous and q.dot(previous[bone.name]) < 0:
                q.negate()
            bone.rotation_quaternion = q
            previous[bone.name] = q
            for channel in ("rotation_quaternion", "location"):
                bone.keyframe_insert(channel, frame=frame, group=bone.name)
    slot = anim.action_slot
    anim.action = None
    track = anim.nla_tracks.new()
    track.name = name
    track.strips.new(name, 0, action).action_slot = slot
    track.mute = True
    return track


def assemble():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.fps = actor.FPS
    scene.frame_start = 0
    scene.frame_end = actor.IDLE_FRAMES
    root = bpy.data.objects.new("NightWalker", None)
    for name, (frames, contact, travel, *_) in GAITS.items():
        root[name.lower() + "Stride"] = travel * frames / contact
    root["metresPerSecond"] = root["walkStride"] * actor.FPS / GAITS["Walk"][0]
    root["units"] = "metres"
    scene.collection.objects.link(root)
    rig = actor.make_rig(root)
    shoes = actor.make_meshes(rig)
    skin = bpy.data.objects["Human_Shirt"].data.materials[0]
    for name in ["Human_Shirt", "Human_Hands", "Human_Hair", "Human_HeadAndNeck"]:
        bpy.data.objects.remove(bpy.data.objects[name], do_unlink=True)
    rain = fabric("Ochre ripstop", 0.51, 16)
    twill = fabric("Waxed canvas", 0.67, 32)
    for name, fn, mat in [
        ("Human_Shirt", parka, rain),
        ("Storm_Hood", hood, rain),
        ("Backpack", backpack, twill),
        ("Human_Trousers", tailoring, twill),
        ("Human_Hands", fingers, skin),
        ("Human_HeadAndNeck", portrait, skin),
        ("Tide_Curls", windswept, skin),
    ]:
        m = Skin()
        fn(m)
        m.object(name, rig, mat)
    bake(rig)
    tracks = [motion(rig, shoes, "Idle", actor.IDLE_FRAMES)]
    tracks.extend(motion(rig, shoes, name, values[0]) for name, values in GAITS.items())
    return rig, tracks


def build():
    rig, tracks = assemble()
    for t in tracks:
        t.mute = False
    with tempfile.TemporaryDirectory() as folder:
        src = Path(folder) / "walker.glb"
        dest = actor.APP / "public/tide/walker.glb"
        dest.parent.mkdir(exist_ok=True)
        bpy.ops.export_scene.gltf(
            filepath=str(src),
            export_format="GLB",
            export_yup=True,
            export_vertex_color="ACTIVE",
            export_all_vertex_colors=True,
            export_extras=True,
            export_animations=True,
            export_animation_mode="NLA_TRACKS",
            export_force_sampling=True,
            export_image_format="WEBP",
            export_frame_range=False,
            export_skins=True,
        )
        subprocess.run(
            [
                "node",
                "--input-type=module",
                "-e",
                """
import { NodeIO } from '@gltf-transform/core';
import { KHRTextureTransform, ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, weld, meshopt } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';
await MeshoptEncoder.ready;
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder':MeshoptEncoder});
const doc=await io.read(process.argv[1]);
const transforms=doc.createExtension(KHRTextureTransform);
for(const material of doc.getRoot().listMaterials()){
    material.getNormalTextureInfo()?.setExtension('KHR_texture_transform',transforms.createTransform().setScale([16,16]));
}
await doc.transform(weld(),dedup(),prune({keepLeaves:true,keepAttributes:true,keepExtras:true}),meshopt({encoder:MeshoptEncoder, level:"high",quantizePosition:16}));
await io.write(process.argv[2],doc);
""",
                str(src),
                str(dest),
            ],
            cwd=actor.APP,
            check=True,
        )


if __name__ == "__main__":
    build()
