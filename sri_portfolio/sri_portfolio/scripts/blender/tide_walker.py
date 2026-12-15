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
from night_walker import trunk

actor.PALETTE.update(
    hair="201A1C",
    lock="302321",
    sun="3A2926",
    strand="52372D",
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
    skin="B87756",
    waterline="8D4B39",
    lash="4A2A24",
    ear="984E39",
    shell="B76C4E",
    brow="392526",
    lighter="563729",
    beard="593F36",
    cream="E7D4B8",
    lip="843F35",
    rose="AB594B",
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
            # Tuck the top of the thigh inside the hem as the knee lifts.
            hip = smooth(0.786 - 0.056 * smooth(-0.01, 0.075, z), 0.91, y)
            return {
                "Shin_" + side: 1 - a,
                "Thigh_" + side: a * (1 - hip),
                "Hips": a * hip,
            }

        def cut(a, y, raise_by=0):
            x, z, w, d = section(profile, y)
            # Vertical twill drape. Only the back of the knee gathers.
            # Leave the kneecap taut, with a soft diagonal break above the boot.
            outside = s * cos(a)
            rear = (1 - sin(a)) * 0.5
            hollow = y - 0.517 - 0.024 * outside - 0.004 * s
            hem = y - 0.196 + 0.016 * outside + 0.012 * sin(a)
            slack = 0.005 + 0.002 * rear
            slack += 0.0017 * cos(5 * a + 4 * y + s) + 0.001 * sin(7 * a - 9 * y)
            slack += rear**2 * (
                0.003 * exp(-(((hollow + 0.033) / 0.027) ** 2))
                - 0.005 * exp(-((hollow / 0.021) ** 2))
                + 0.003 * exp(-(((hollow - 0.029) / 0.019) ** 2))
            )
            # A shallow dart falls away from the pocket without continuing
            # around the front of the leg.
            dart = y - 0.575 + 0.042 * sin(a) - 0.007 * s
            slack += max(0, outside) ** 2 * (
                0.0028 * exp(-(((dart + 0.026) / 0.024) ** 2))
                - 0.0028 * exp(-((dart / 0.019) ** 2))
            )
            slack += 0.0045 * exp(-((hem / 0.026) ** 2))
            slack -= 0.0025 * exp(-(((hem - 0.031) / 0.018) ** 2))
            slack *= smooth(0.14, 0.18, y)
            # Retain room for the opposing leg at the crotch.
            inward = max(0, -outside)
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
            lambda i: "cuff" if i <= 2 else "pants",
        )
        # A continuous outseam leads up to the pocket. No bands around the joint.
        outseam = 0 if s == 1 else pi
        hose(
            m,
            [cut(outseam - s * tau / 20, y, 0.0005) for y in levels[3:56]],
            0.0011,
            "seam",
            leg,
            5,
        )
        # Keep the pocket flap moving with its backing during high knee lifts.
        pocket = single("Thigh_" + side)
        pod(m, (s * 0.166, 0.703, -0.012), (0.043, 0.167, 0.127), "knee", pocket, 0.42, 16)
        pod(
            m, (s * 0.175, 0.756, -0.014), (0.035, 0.055, 0.134), "pleat", pocket, 0.35, 16
        )
        pod(m, (s * 0.177, 0.751, -0.083), (0.012, 0.025, 0.007), "cuff", pocket, 0.62, 8)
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


def fingers(m, curled=False):
    # Knuckles to fingertips, expressed as fractions of each finger's length.
    joints = (
        ((0.29, 0.38), (0.68, 0.34), (0.77, 0.09))
        if curled
        else ((0.06, 0.54), (0.23, 0.93), (0.39, 1.10))
    )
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
                    *[
                        (s * (0.28 - length * inward), 0.784 - length * down, z + 0.001)
                        for inward, down in joints
                    ],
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
                (s * 0.234, 0.787, 0.076) if curled else (s * 0.238, 0.773, 0.062),
            ],
            [0.014, 0.014, 0.011, 0.009],
            "palm",
            hand,
            8,
        )


# Facial surface shared by the bridge, eyelids and lip curves. Values are metres.
face_profile = [
    (1.521, 0.014, 0.024, 0.048),
    (1.524, 0.026, 0.042, 0.038),
    (1.531, 0.041, 0.058, 0.027),
    (1.543, 0.055, 0.067, 0.019),
    (1.555, 0.064, 0.074, 0.013),
    (1.565, 0.069, 0.080, 0.008),
    (1.578, 0.072, 0.084, 0.003),
    (1.598, 0.077, 0.086, -0.001),
    (1.621, 0.078, 0.084, -0.003),
    (1.644, 0.079, 0.086, -0.004),
    (1.668, 0.078, 0.084, -0.005),
    (1.695, 0.070, 0.075, -0.007),
    (1.719, 0.054, 0.057, -0.009),
    (1.732, 0.03, 0.031, -0.01),
    (1.738, 0.007, 0.007, -0.011),
]


def complexion(x, y, z, base):
    # The cheek, orbital and beard planes are painted directly on the skin.
    # A soft edge under the cheekbone keeps the jaw readable in backlight.
    x = abs(x)

    def tint(col, a):
        nonlocal base
        base = [b * (1 - a) + c * a for b, c in zip(base, actor.rgba(col))]

    front = smooth(0.018, 0.060, z)
    cheek = exp(-(((x - 0.043) / 0.021) ** 2 + ((y - 1.595) / 0.014) ** 2))
    socket = exp(-(((x - 0.033) / 0.023) ** 2 + ((y - 1.619) / 0.012) ** 2))
    lip = exp(-(((x - 0.008) / 0.014) ** 2 + ((y - 1.574) / 0.005) ** 2))
    nose = exp(-((x / 0.014) ** 2 + ((y - 1.587) / 0.008) ** 2))
    tint("rose", front * (0.51 * cheek + 0.32 * nose))
    tint("blush", front * 0.60 * socket)
    edge = 1.547 + 0.026 * smooth(0.02, 0.054, x) + 0.049 * smooth(0.049, 0.077, x)
    stubble = smooth(1.506, 1.535, y) * (1 - smooth(edge - 0.008, edge + 0.010, y))
    tint("beard", (0.59 * stubble + 0.44 * lip) * smooth(-0.04, 0.018, z))
    return base


def facepoint(x, y, lift=0):
    w, d, z = section(face_profile, y)

    def mound(cx, cy, rx, ry):
        return exp(-(((abs(x) - cx) / rx) ** 2) - ((y - cy) / ry) ** 2)

    z += d * math.sqrt(max(0, 1 - (x / w) ** 2))
    # Malar ridge, cheek, eye socket and a gentle slope into the brow.
    z += 0.0052 * mound(0.046, 1.601, 0.032, 0.023) - 0.005 * mound(
        0.031, 1.620, 0.023, 0.012
    )
    z += 0.004 * mound(0.033, 1.635, 0.027, 0.010) - 0.001 * mound(
        0.053, 1.57, 0.02, 0.013
    )
    z += 0.0023 * mound(0.014, 1.562, 0.022, 0.013)
    z -= 0.0021 * mound(0.023, 1.564, 0.005, 0.005) + 0.00036 * mound(
        0.025, 1.581, 0.009, 0.017
    )
    z += 0.0042 * mound(0, 1.537, 0.019, 0.01) - 0.0015 * mound(0, 1.549, 0.017, 0.004)
    # Bridge and tip are joined to the face instead of a separate nasal cap.
    z += 0.013 * mound(0, 1.606, 0.011, 0.028) + 0.012 * mound(0, 1.588, 0.011, 0.009)
    z += 0.0057 * mound(0.012, 1.585, 0.006, 0.0058) - 0.0016 * mound(
        0.008, 1.581, 0.004, 0.0029
    )
    z += 0.0012 * mound(0.004, 1.575, 0.0029, 0.005)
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
            (0, 1.534, -0.004, 0.046, 0.044),
            (0, 1.567, -0.005, 0.055, 0.048),
        ],
        24,
        neck,
        constant("skin"),
    )
    rows = []
    levels = [p[0] for p in face_profile if p[0] < 1.565 or p[0] > 1.645]
    levels += [1.56 + i * 0.003 for i in range(29)]
    for y in sorted(levels):
        w, d, z = section(face_profile, y)
        # More samples over the nose and mouth, fewer under the crop.
        row = [facepoint(w * signed(1 - 2 * j / 38, 1.26), y) for j in range(39)]
        row.extend(
            [
                (w * cos(pi + pi * j / 12), y, z + d * sin(pi + pi * j / 12))
                for j in range(1, 12)
            ]
        )
        rows.append(row)
    start = len(m.verts)
    loft(m, rows, head, constant("skin"))
    m.face_range = range(start, len(m.verts))
    m.blink = {}

    def sheet(fn, us, vs, tones, side=1):
        grid = [[m.vertex(fn(u, v), {"Head": 1}) for u in us] for v in vs]
        for k, (a, b) in enumerate(zip(grid, grid[1:])):
            for j in range(len(us) - 1):
                face = (a[j], a[j + 1], b[j + 1], b[j])
                m.face(face if side == 1 else face[::-1], tones[k])
        return grid

    for s in [-1, 1]:
        # A recessed concha, helix and tapered lobe.
        m.rings(
            [
                (s * x, y, z, w, d)
                for x, y, z, w, d in [
                    (0.073, 1.573, 0.003, 0.005, 0.006),
                    (0.077, 1.578, 0.005, 0.009, 0.01),
                    (0.079, 1.602, 0.001, 0.011, 0.013),
                    (0.083, 1.618, -0.001, 0.010, 0.011),
                    (0.081, 1.623, -0.002, 0.006, 0.008),
                ]
            ],
            12,
            head,
            constant("shell"),
        )
        hose(
            m,
            [
                (s * 0.081, 1.579, 0.012),
                (s * 0.088, 1.591, 0.010),
                (s * 0.092, 1.606, 0.006),
                (s * 0.09, 1.617, 0.006),
                (s * 0.085, 1.62, 0.008),
                (s * 0.078, 1.613, 0.012),
            ],
            [0.001, 0.002, 0.003, 0.003, 0.003, 0.001],
            "skin",
            head,
            7,
        )
        hose(
            m,
            [
                (s * 0.082, 1.588, 0.012),
                (s * 0.085, 1.599, 0.011),
                (s * 0.085, 1.610, 0.010),
            ],
            [0.001, 0.004, 0.001],
            "ear",
            head,
            6,
        )
        hose(
            m,
            [
                facepoint(
                    s * (0.006 + 0.0075 * j / 6),
                    1.58 + 0.0014 * sin(j * pi / 6),
                    0.00015,
                )
                for j in range(7)
            ],
            [0.00023, 0.00078, 0.001, 0.001, 0.001, 0.0007, 0.00025],
            "nostril",
            head,
            6,
        )

        def arc(u):
            return max(0, 1 - u * u) ** 0.70

        def lens(u, v, lift=0):
            return facepoint(
                s * (0.032 + 0.0168 * u),
                1.619 + 0.0016 * u + 0.00745 * v,
                0.0009 + 0.0046 * (1 - u * u) * (1 - 0.6 * v * v) + lift,
            )

        us = [-1 + 2 * j / 16 for j in range(17)]
        sheet(
            lambda u, v: lens(u, v * arc(u)),
            us,
            [-0.72, -0.38, 0, 0.47, 0.86],
            ["sclera"] * 4,
            s,
        )

        # The iris sits under both eyelids, with a single consistent catchlight.
        def disc(du, dv, rx, ry, depth, tone, n=16):
            loops = []
            for r in [0.52, 1]:
                ring = []
                for j in range(n):
                    a = tau * j / n
                    u = du + rx * r * cos(a)
                    v = max(-0.72 * arc(u), min(0.86 * arc(u), dv + ry * r * sin(a)))
                    ring.append(m.vertex(lens(u, v, depth), {"Head": 1}))
                loops.append(ring)
            a, b = loops
            m.face(a if s == 1 else a[::-1], tone)
            for j in range(n):
                k = (j + 1) % n
                face = (a[j], b[j], b[k], a[k])
                m.face(face if s == 1 else face[::-1], tone)

        disc(-0.017, 0.18, 0.459, 1.0, 0.00055, "ink")
        disc(-0.017, 0.18, 0.404, 0.88, 0.00094, "iris")
        disc(-0.017, 0.17, 0.266, 0.568, 0.00128, "pupil")
        disc(-0.017 + s * 0.145, 0.40, 0.086, 0.176, 0.00167, "spark", 9)
        disc(-0.017 - s * 0.23, -0.33, 0.043, 0.083, 0.00164, "cream", 8)
        # Roll both lids into the socket. Leave only a thin line at the lash.
        for sign in [-1, 1]:

            def lid(u, v):
                base = (0.86 if sign > 0 else -0.72) * arc(u)
                x, y, z = lens(u, base, 0.0013)
                y += sign * v * arc(u) * (0.006 if sign > 0 else 0.003)
                outer = facepoint(x, y, 0.00010)[2]
                return (x, y, z * (1 - v) + outer * v + 0.0012 * arc(u) * sin(pi * v))

            tones = [
                "lash" if sign > 0 else "waterline",
                "blush" if sign > 0 else "skin",
                "skin",
                "skin",
            ]
            layers = sheet(lid, us, [0, 0.19, 0.37, 0.72, 1], tones, s * sign)
            # The upper lid crosses most of the cornea. Its lash just laps
            # the rising lower rim. Leave the tear ducts and sockets fixed.
            for j, u in enumerate(us[1:-1], start=1):
                seam = -0.43 + 0.045 * s + 0.055 * u
                if sign > 0:
                    folds = [
                        (seam - 0.035, 0.0029),
                        (seam + 0.11, 0.003),
                        (-0.025, 0.0032),
                        (0.72, 0.00265),
                    ]
                else:
                    folds = [
                        (seam + 0.035, 0.00235),
                        (seam - 0.06, 0.00232),
                        (-0.665, 0.00208),
                        (-0.86, 0.00132),
                    ]
                for layer, (v, clearance) in zip(layers, folds):
                    lift = 0.0013 + (clearance - 0.0013) * arc(u)
                    m.blink[layer[j]] = actor.V(*lens(u, v * arc(u), lift))

        def brow(u, v):
            end = (1 - u * u) ** 0.55 * (1 - 0.33 * u)
            y = 1.635 + 0.0038 * sin(2.12 * (u + 0.76)) + 0.00032 * s + 0.0031 * v * end
            return facepoint(
                s * (0.033 + 0.0225 * u), y, 0.00095 + 0.0007 * (1 - v * v) * end
            )

        sheet(
            brow, us, [-1, -0.6, 0.35, 0.85, 1], ["brow", "brow", "brow", "lighter"], s
        )

    # Cupid's bow and soft lower lip join the skin at both corners.
    def lip(u, v):
        bow = 0.00125 * exp(-(((abs(u) - 0.28) / 0.23) ** 2))
        center = 1.562 + 0.0046 * u * u + 0.00130 * u + 0.0005 * sin(abs(u) * tau)
        env = 1 - u * u
        y = center + env * (0.0037 + bow if v > 0 else 0.0046) * v
        z = 0.0001 + env * (0.0031 - 0.0031 * v * v + 0.0010 * sin(pi * abs(v)))
        return facepoint(0.0245 * u, y, z)

    sheet(
        lip,
        [i / 10 for i in range(-10, 11)],
        [-1, -0.7, -0.35, -0.1, 0.1, 0.40, 0.75, 1],
        ["blush", "rose", "rose", "mouth", "lip", "lip", "lip"],
    )


def windswept(m):
    # Continuous tapered crop. The nape follows the jawline and the sides
    # stop above the ear. Lateral grooves follow the direction of the part.
    head = single("Head")

    def cap(a, t, depth=0):
        back = max(0, -sin(a))
        front = max(0, sin(a))
        end = (
            1.60
            - 0.458 * front**0.62
            + 0.76 * back
            + 0.033 * sin(9 * a)
            + 0.029 * sin(17 * a)
        )
        theta = end * t
        wave = (
            a
            + 0.53 * (1 - t)
            + 0.098 * sin(4 * a + 6 * t)
            + 0.12 * back * sin(5 * t + 0.35 * a)
        )
        r = 0.091 + 0.0023 * cos(7 * a + 5 * t) + 0.0013 * sin(18 * a - 3 * t) + depth
        return Vector(
            (
                0.009 * (1 - t) + r * sin(theta) * cos(wave),
                1.625 + (0.131 + depth) * cos(theta),
                -0.009 + r * sin(theta) * sin(wave) * 1.14,
            )
        )

    loft(
        m,
        [[cap(tau * j / 66, t / 15) for j in range(66)] for t in range(15, 0, -1)],
        head,
        constant("hair"),
    )

    # Open fan cross sections hide their roots in the undercut. A low
    # ridge and a feathered edge produce broad ribbons rather than cords.
    def wave(path, widths, normal, tone):
        grid = []
        for i, p in enumerate(path):
            tangent = (
                path[min(i + 1, len(path) - 1)] - path[max(0, i - 1)]
            ).normalized()
            cross = normal(p).cross(tangent).normalized()
            up = tangent.cross(cross)
            row = []
            for k, h in [
                (-1, -0.24),
                (-0.64, 0.17),
                (-0.27, 0.31),
                (0.01, 0.365),
                (0.34, 0.27),
                (0.79, 0.11),
                (1, -0.26),
            ]:
                row.append(m.vertex(p + widths[i] * (k * cross + h * up), {"Head": 1}))
            grid.append(row)
        for a, b in zip(grid, grid[1:]):
            for i in range(len(a) - 1):
                m.face((a[i], b[i], b[i + 1], a[i + 1]), tone)

    tones = ["lock", "hair", "sun", "lock", "hair", "lock"]
    for i in range(26):
        a = tau * i / 26
        front = max(sin(a), 0)
        end = 0.99 + 0.058 * sin(i * 4.8) - 0.07 * front
        path = []
        for j in range(12):
            u = j / 11
            path.append(
                cap(
                    a + 0.139 * sin(4 * u + 0.39 * i) + 0.081 * sin(8 * u + 0.83 * i),
                    0.11 + (end - 0.11) * u,
                    -0.003 * u**6 + 0.0028 * sin(7 * u + 3 * i),
                )
            )
        wave(
            path,
            [
                0.0002
                + (0.015 + 0.008 * sin(i * 1.3) ** 2) * max(0, sin(pi * j / 11)) ** 0.67
                for j in range(12)
            ],
            lambda p: p - Vector((0, 1.625, -0.009)),
            tones[i % 6],
        )

    def sweep(t, i):
        # Sweep from the left part to a feathered temple. Root and tip
        # continue beneath the base hair. Smaller waves break up the edge.
        x = -0.063 + 0.154 * t + 0.012 * i * t * (1 - t) + 0.005 * sin(3.1 * i + 4 * t)
        y = (
            1.685
            + 0.006 * i
            + 0.020 * sin(t * pi)
            - (0.034 + 0.002 * i) * t**3
            - (0.023 - 0.0012 * i) * exp(-(((t - 0.70 - 0.017 * sin(i)) / 0.225) ** 2))
            + 0.004 * sin(i * 3 + 8 * t)
        )
        z = 0.077 - 0.055 * ((t - 0.49) * 2) ** 2 - 0.0049 * i + 0.010 * sin(t * pi)
        p = Vector((x, y, z))
        # Project both ends to just underneath the scalp.
        norm = Vector((p.x - 0.005, p.y - 1.625, p.z + 0.009))
        distance = math.sqrt(
            (norm.x / 0.09) ** 2 + (norm.y / 0.13) ** 2 + (norm.z / 0.098) ** 2
        )
        base = Vector((0.005, 1.625, -0.009)) + norm * (
            (0.963 + (0.142 - 0.0005 * i * i) * sin(pi * t) ** 0.61) / distance
        )
        return base

    for i in range(9):
        path = [sweep(j / 14, i) for j in range(15)]
        wave(
            path,
            [0.0007 + 0.015 * max(0, sin(pi * j / 14)) ** 0.5 for j in range(15)],
            lambda p: Vector((p.x - 0.005, p.y - 1.63, p.z + 0.009)),
            tones[i % 6],
        )

    # Taper around the sideburns. Each temple narrows into the ear.
    for s in [-1, 1]:
        m.rings(
            [
                (s * x, y, z, w, d)
                for x, y, z, w, d in [
                    (0.073, 1.601, 0.026, 0.002, 0.002),
                    (0.075, 1.617, 0.023, 0.004, 0.006),
                    (0.075, 1.635, 0.018, 0.009, 0.017),
                    (0.071, 1.656, 0.020, 0.012, 0.024),
                    (0.066, 1.68, 0.016, 0.012, 0.025),
                ]
            ],
            10,
            head,
            constant("hair"),
        )
    # A short crescent nestles into the swept forehead wave at the part.
    for i in range(4):
        path = []
        for j in range(13):
            t = j / 12
            path.append(
                Vector(
                    (
                        -0.038 - 0.048 * t - 0.003 * i,
                        1.682 + 0.007 * i - 0.049 * t + 0.018 * sin(t * pi),
                        0.064 - 0.045 * t + 0.009 * sin(pi * t) - 0.004 * i,
                    )
                )
            )
        wave(
            path,
            [0.0004 + 0.013 * sin(pi * j / 12) ** 0.58 for j in range(13)],
            lambda p: Vector((p.x, p.y - 1.63, p.z + 0.009)),
            tones[i % 6],
        )


def skin_detail(mesh, face_range):
    # Wrap the portrait into the temples. Leave the nape, ears and neck clear.
    # UVs use the same physical units as the sculpt, down to the short stubble.
    size = 384
    rng = np.random.default_rng(73)
    yy, xx = np.mgrid[:size, :size]
    x = np.abs((xx + 0.5) / size - 0.5) * 0.265
    y = 1.51 + (yy + 0.5) / size * 0.20

    def hill(cx, cy, rx, ry):
        return np.exp(-(((x - cx) / rx) ** 2) - ((y - cy) / ry) ** 2)

    def ramp(a, b, r):
        t = np.clip((r - a) / (b - a), 0, 1)
        return t * t * (3 - 2 * t)

    pixels = np.ones((size, size, 4), dtype=np.float32)
    rgb = pixels[:, :, :3]
    cheek = hill(0.044, 1.6, 0.018, 0.012)
    edge = 1.544 + 0.03 * ramp(0.015, 0.051, x) + 0.039 * ramp(0.05, 0.090, x)
    moustache = hill(0.011, 1.574, 0.012, 0.004)
    beard = (
        (1 - ramp(edge - 0.005, edge + 0.009, y))
        + 0.55 * moustache
        + 0.47 * hill(0, 1.55, 0.007, 0.004)
    )
    beard *= ramp(1.515, 1.529, y) * (1 - ramp(0.080, 0.118, x))
    noise = rng.random((size, size))
    flecks = ramp(0.88, 0.98, noise)
    rgb *= 1.0 - (0.18 * flecks * cheek + 0.008 * noise)[:, :, None]
    grain = ramp(0.72, 0.95, noise)
    strand = 0.67 * grain + 0.33 * np.roll(grain, 1, axis=0)
    rgb *= 1.0 - ((0.07 + 0.455 * strand) * beard)[:, :, None]
    # A soft upper lid shadow across the sclera and brow. A single consistent
    # catchlight stays just below the shaded edge.
    rgb *= 1.0 - (0.25 * hill(0.032, 1.624, 0.021, 0.0028))[:, :, None]
    image = bpy.data.images.new("Facial detail", width=size, height=size, alpha=False)
    image.pixels.foreach_set(pixels.ravel())
    image.pack()
    mat = mesh.materials[0].copy()
    mesh.materials[0] = mat
    mat.name = "Traveller skin"
    tree = mat.node_tree
    tex = tree.nodes.new("ShaderNodeTexImage")
    tex.image = image
    tex.extension = "EXTEND"
    mix = tree.nodes.new("ShaderNodeMixRGB")
    mix.blend_type = "MULTIPLY"
    mix.inputs[0].default_value = 1
    color = tree.nodes.get("Principled BSDF").inputs["Base Color"]
    tree.links.new(color.links[0].from_socket, mix.inputs[1])
    tree.links.new(tex.outputs["Color"], mix.inputs[2])
    tree.links.new(mix.outputs[0], color)
    uv = mesh.uv_layers.new(name="Features")
    for coord in uv.data:
        coord.uv = (0.02, 0.97)
    for polygon in mesh.polygons:
        if polygon.vertices[0] not in face_range:
            continue
        # UVs extend to the lateral silhouette without crossing the rear seam.
        if (
            sum(mesh.vertices[v].co.y for v in polygon.vertices) / len(polygon.vertices)
            > -0.001
        ):
            continue
        for idx in polygon.loop_indices:
            loop = mesh.loops[idx]
            p = mesh.vertices[loop.vertex_index].co
            uv.data[loop.index].uv = (
                0.5 + math.atan2(p.x, max(0, -p.y)) * 0.31,
                max(0, min(1, (p.z - 1.51) / 0.20)),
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
                if obj.name == "Human_HeadAndNeck" and c[0] > 0.435 and c[1] < 0.22:
                    c = complexion(p.x, p.z, -p.y, c)
                attr.data[loop].color = (
                    c[0] * ao[idx],
                    c[1] * ao[idx],
                    c[2] * ao[idx],
                    1.0,
                )


# Each gait covers one complete left-to-left stride. Integral contact frames
# keep heel-strikes on samples for the clip mixer and the spatial audio.
GAITS = {
    "Walk": (28, 15, 0.595, 0.266, 0.074, 18),
    "Jog": (24, 9, 0.598, 0.261, 0.138, 25),
    "Run": (32, 7, 0.574, 0.25, 0.215, 37),
}


# Side-view pose sheet. Each column is an eighth of a stride. The ninth
# pose is the first again. The hips repeat on each step, while the arms
# take a full stride and the opposite side starts four columns later.
# Pelvis height relative to bind (mm), shoulder extension and elbow flexion
# (degrees). The forearm lags the upper arm as it changes direction.
POSES = {
    # Hip keys follow contact, down, pass and up.
    "Walk": (
        (-35, -34, -7, -16),
        (24, 17, 3, -13, -18, -11, 4, 19),
        (18, 13, 12, 17, 21, 21, 18, 17),
    ),
    "Jog": (
        (-44, -60, -29, -29),
        (37, 25, 6, -9, -12, -4, 15, 32),
        (36, 32, 38, 47, 54, 53, 48, 41),
    ),
    "Run": (
        (-65, -94, -50, -22),
        (56, 38, 9, -14, -16, 0, 30, 54),
        (72, 68, 76, 88, 96, 96, 87, 79),
    ),
}


def cyclic(keys, phase):
    """Periodic Catmull-Rom interpolation, including the last-to-first tangent."""
    n = len(keys)
    i, t = divmod((phase % 1) * n, 1)
    a, b, c, d = (keys[(int(i) + k) % n] for k in (-1, 0, 1, 2))
    return b + 0.5 * t * (
        c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a))
    )


def step(shoe, side, t, gait):
    frames, contact, travel, lead, clearance, toe = GAITS[gait]
    k = contact / frames
    run = gait == "Run"
    heel = -5 if run else -9
    if t <= k:
        u = t / k
        z = lead - travel * u
        lift = 0
        # Roll up onto the forefoot without pausing at the last contact
        # frame. The heel keeps rising as the toes leave the ground.
        push = max(0, (u - 0.62) / 0.38)
        angle = heel * (1 - smooth(0, 0.23, u)) + toe * push ** (
            3 if gait == "Walk" else 2
        )
    else:
        u = (t - k) / (1 - k)
        # The heel keeps travelling back after toe-off. Recover the leg
        # under the hip, extend the shin, then sweep the sole *back* before
        # contact. Cubic endpoints match the stance velocity on both sides.
        backward = {"Walk": 0.018, "Jog": 0.012, "Run": 0.019}[gait]
        forward = {"Walk": 0.023, "Jog": 0.032, "Run": 0.043}[gait]
        speed = travel * (1 - k) / k
        fold, reach = 3 * backward / speed, 3 * forward / speed
        # Hold the trailing heel back until the support leg has loaded.
        # Re-time only the free swing, leaving the landing velocity intact.
        v = (u - fold) / (1 - reach - fold)
        delay = {"Walk": 0.12, "Jog": 0.32, "Run": 0.58}[gait]
        h = smooth(0, 1, v - delay * v * (1 - v))
        z = lead - travel - backward + (travel + backward + forward) * h
        z += backward * max(0, 1 - u / fold) ** 3
        z -= forward * max(0, 1 - (1 - u) / reach) ** 3
        lift = (
            clearance
            * sin(pi * u) ** (2.15 if run else 1.45)
            * (1 + (0.04 if run else 0.26) * cos(pi * u))
        )
        angle = toe + (32 if gait == "Walk" else 36) * sin(pi * u) * (1 - u) ** 2
        angle += (heel - toe) * smooth(0.16, 0.89, u)
    pitch = math.radians(angle)
    sign = 1 if side == "L" else -1
    rest = actor.V(sign * 0.093, 0.09, 0)
    q = Quaternion((1, 0, 0), pitch)
    offset = -min((q @ (v - rest)).z for v in shoe.verts)
    # Narrow the track as pace increases. Swing wide enough to clear the
    # loaded calf, coming back in under the hips at the next heel strike.
    track = {"Walk": 0.081, "Jog": 0.075, "Run": 0.069}[gait]
    if t > k:
        track += 0.015 * sin(pi * u) ** 2
    return actor.V(sign * track, offset + lift, z), pitch


def posture(rig, shoes, t, gait):
    for pb in rig.pose.bones:
        pb.matrix_basis = Matrix.Identity(4)
    bpy.context.view_layer.update()
    a = t * tau
    idle = gait == "Idle"
    strength = {"Idle": 0, "Walk": 0, "Jog": 0.54, "Run": 1}[gait]
    if idle:
        # A planted ankle amplifies even a few mm of hip drop at the knee.
        # Shift weight laterally while keeping the relaxed bind-pose flexion.
        sway = 0.006 * sin(a)
        drop = -0.00015 + 0.00008 * sin(a + 0.4)
        twist = 0.020 * sin(a - 0.6)
        roll = 0.002 * sin(a + 0.55)
        lean = 0.012 + 0.013 * sin(a)
    else:
        sway = (0.021 - 0.012 * strength) * sin(a)
        hips, shoulder, flexion = POSES[gait]
        drop = cyclic(hips, t * 2) * 0.001
        twist = -(0.067 + 0.035 * strength) * cos(a + 0.14 * strength)
        roll = (0.031 - 0.013 * strength) * sin(a + 0.4)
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
    turn("Chest", yaw, -twist * (0.78 + strength * 0.42))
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
            # Opposite shoulder leads the advancing knee. The elbow folds
            # on recovery and opens on the backswing, trailing the shoulder.
            drive = beat + 0.12 * strength
            swing = math.radians(cyclic(shoulder, phase))
            elbow = -math.radians(cyclic(flexion, phase))
            turn("Clavicle_" + side, lateral, sign * 0.042 * sin(drive - 0.11))
        turn("UpperArm_" + side, pitch, swing)
        turn("Forearm_" + side, pitch, elbow)
        fold = 0 if idle else smooth(-0.08, 0.96, -cos(drive))
        turn("Forearm_" + side, yaw, -sign * (0.038 + 0.38 * strength * fold))
        turn("Hand_" + side, pitch, 0.045 + 0.055 * sin(beat) - 0.125 * strength)
        turn("Hand_" + side, yaw, sign * (0.082 - 0.25 * strength * fold))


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
        if name == "Human_Hands":
            # Both poses share the same knuckle rings. Curl the fingers
            # toward the palm without adding finger bones to the shared rig.
            folded = Skin()
            fingers(folded, curled=True)
            hands = bpy.data.objects[name]
            hands.shape_key_add(name="Basis")
            grip = hands.shape_key_add(name="Curl", from_mix=False)
            grip.value = 0.0
            for vertex, point in zip(grip.data, folded.verts, strict=True):
                vertex.co = point
        if name == "Human_HeadAndNeck":
            face_range = m.face_range
            face = bpy.data.objects[name]
            face.shape_key_add(name="Basis")
            blink = face.shape_key_add(name="Blink", from_mix=False)
            blink.value = 0.0
            for index, position in m.blink.items():
                blink.data[index].co = position
    bake(rig)
    skin_detail(bpy.data.objects["Human_HeadAndNeck"].data, face_range)
    tracks = [motion(rig, shoes, "Idle", actor.IDLE_FRAMES)]
    tracks.extend(motion(rig, shoes, name, values[0]) for name, values in GAITS.items())
    return rig, tracks


def build():
    rig, tracks = assemble()
    # The glTF vertex colour is multiplied by the colour texture at runtime.
    tree = bpy.data.materials["Traveller skin"].node_tree
    bsdf = tree.nodes.get("Principled BSDF")
    tree.links.new(
        next(n for n in tree.nodes if n.type == "TEX_IMAGE").outputs["Color"],
        bsdf.inputs["Base Color"],
    )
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
