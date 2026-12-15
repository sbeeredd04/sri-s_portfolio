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
    hair="241715",
    lock="34211C",
    sun="43291F",
    strand="533328",
    ink="311D19",
    shirt="E79619",
    rib="A45117",
    welt="F7B848",
    zip="3E3127",
    saffron="F3AE33",
    ochre="E89B24",
    mustard="C3741F",
    crease="A25416",
    inner="503727",
    pants="414244",
    knee="393C40",
    seam="2C3035",
    pleat="505154",
    cuff="302C26",
    shoe="76482C",
    sole="29211F",
    lace="DEBB85",
    leather="945331",
    rand="3E3027",
    strap="1E252D",
    web="303C44",
    edge="56636A",
    pack="344551",
    fold="25333C",
    cord="90765B",
    buckle="111920",
    brass="CE9959",
    alloy="ACA490",
    tab="B46A36",
    flask="858576",
    rim="E3C8A0",
    stitch="DBD6BF",
    leather_edge="70432F",
    patch="A35728",
    palm="A96647",
    nail="D69B76",
    skin="B87756",
    waterline="8D4B39",
    lash="4A2A24",
    ear="984E39",
    shell="BA795B",
    brow="302020",
    lighter="4F352B",
    beard="342429",
    cream="E7D4B8",
    lip="AF5E47",
    rose="A35643",
    mouth="492327",
    nostril="4A2923",
    blush="A25B42",
    iris="743D25",
    caramel="8D4D24",
    umber="4C2721",
    shadow="C4AA96",
    pupil="160F10",
    spark="FFF9E9",
    sclera="F1E4D1",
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


# Tailored shell with a dropped back, a close waist and a slightly longer
# raglan cut at the rear of each shoulder. Units follow the metre-scale rig.
torso = [
    (0.879, 0.199, 0.144),
    (0.888, 0.203, 0.146),
    (0.906, 0.202, 0.144),
    (0.937, 0.196, 0.136),
    (0.986, 0.187, 0.125),
    (1.048, 0.178, 0.118),
    (1.106, 0.178, 0.115),
    (1.184, 0.187, 0.122),
    (1.28, 0.204, 0.132),
    (1.34, 0.211, 0.13),
    (1.382, 0.217, 0.119),
    (1.41, 0.21, 0.099),
    (1.437, 0.167, 0.077),
    (1.46, 0.099, 0.061),
]
sleeve = [
    (0.831, 0.277, 0.03, 0.039, 0.041),
    (0.836, 0.277, 0.03, 0.042, 0.044),
    (0.858, 0.277, 0.028, 0.044, 0.046),
    (0.867, 0.276, 0.028, 0.05, 0.051),
    (0.883, 0.276, 0.029, 0.053, 0.054),
    (0.943, 0.271, 0.025, 0.052, 0.055),
    (1.036, 0.262, 0.017, 0.059, 0.063),
    (1.101, 0.255, 0.01, 0.06, 0.067),
    (1.16, 0.245, 0.009, 0.061, 0.067),
    (1.244, 0.232, 0.009, 0.067, 0.076),
    (1.324, 0.217, 0.003, 0.074, 0.083),
    (1.368, 0.207, 0, 0.075, 0.081),
    (1.399, 0.196, 0, 0.073, 0.075),
    (1.421, 0.182, 0, 0.063, 0.063),
    (1.435, 0.165, 0, 0.051, 0.053),
    (1.444, 0.144, 0, 0.035, 0.041),
]


def chest(a, y, offset=0):
    w, d = section(torso, y)
    # Soft vertical fall, broken only by compression at the drawcord
    # and the short diagonals coming off the pocket zips.
    front, side = sin(a), abs(cos(a))
    waist = y - 0.972 - 0.042 * side - 0.009 * cos(a)
    drape = 0.0023 * cos(8 * a + 6 * y) + 0.0015 * sin(11 * a + 2 * y)
    drape += (
        0.006 * exp(-((waist / 0.026) ** 2))
        - 0.003 * exp(-(((waist - 0.03) / 0.022) ** 2))
    ) * side
    drape += 0.003 * exp(-(((waist - 0.124 + 0.05 * front) / 0.027) ** 2)) * side
    drape *= smooth(0.899, 0.953, y) * (1 - smooth(1.312, 1.455, y))
    h = y - 0.022 * max(0, -front) * exp(-(((y - 0.888) / 0.082) ** 2))
    k = 0.628 + 0.372 * smooth(0.915, 1.086, y)
    return (
        (w + offset + drape) * signed(cos(a), k),
        h,
        (d + offset + drape) * signed(front, k),
    )


def parka(m):
    # A waterproof placket follows the actual shell down to the hem.
    ys = sorted(set([y for y, *_ in torso] + [0.925 + i * 0.018 for i in range(24)]))
    loft(
        m,
        [[chest(tau * j / 32, y) for j in range(32)] for y in ys],
        trunk,
        lambda i: "rib"
        if ys[i] < 0.888
        else "mustard"
        if ys[i] < 0.906
        else "ochre"
        if ys[i] < 1.34
        else "inner"
        if ys[i] >= 1.437
        else "saffron",
    )
    hose(
        m,
        [chest(j * tau / 32, 0.906, 0.0006) for j in range(33)],
        0.0014,
        "crease",
        trunk,
        5,
    )
    for dx, r, t in [
        (0, 0.0059, "zip"),
        (-0.009, 0.0023, "welt"),
        (0.009, 0.0018, "mustard"),
    ]:
        hose(
            m,
            [(dx, h, z) for _, h, z in [chest(pi / 2, y, 0.003) for y in ys]],
            r,
            t,
            trunk,
            5,
        )
    pod(m, (0, 1.395, 0.123), (0.014, 0.033, 0.011), "buckle", single("Chest"), 0.4, 10)
    for s, side in [(1, "L"), (-1, "R")]:
        # Inset hand warmers and a short pull tab, high end toward the chest.
        for ds, tone, radius in [(0, "zip", 0.0034), (0.034, "welt", 0.003)]:
            path = [
                chest(
                    pi / 2 - s * (0.94 + ds - 0.43 * i / 14),
                    0.986 + 0.151 * i / 14,
                    0.002,
                )
                for i in range(15)
            ]
            hose(m, path, radius, tone, trunk, 5)
        x, y, z = path[-1]
        hose(
            m,
            [
                (x, y, z),
                (x, y - 0.009, z + 0.008),
                (x + 0.006 * s, y - 0.031, z + 0.012),
            ],
            0.004,
            "web",
            trunk,
            6,
            0.52,
        )

        def arm(i, x, y, z):
            f = 1 - smooth(1.035, 1.17, y)
            c = smooth(1.317, 1.424, y)
            return {
                "Forearm_" + side: f,
                "UpperArm_" + side: (1 - f) * (1 - c),
                "Chest": (1 - f) * c,
            }

        def limb(y, a, offset=0):
            x, z, w, d = section(sleeve, y)
            # Articulation darts travel into the inside of the elbow. The
            # back of the arm stays taut as the forearm swings forward.
            front = sin(a)
            outer = s * cos(a)
            elbow = y - 1.11 - 0.023 * outer - 0.006 * s
            cuff = y - 0.902 + 0.028 * front + 0.01 * s
            fold = 0.0016 * cos(6 * a + 6 * y) + 0.0012 * sin(5 * a - 8 * y)
            fold += ((front + 1) * 0.5) ** 1.4 * (
                0.005 * exp(-(((elbow + 0.035) / 0.024) ** 2))
                - 0.005 * exp(-((elbow / 0.021) ** 2))
                + 0.004 * exp(-(((elbow - 0.035) / 0.027) ** 2))
            )
            fold += 0.004 * exp(-((cuff / 0.022) ** 2)) - 0.002 * exp(
                -(((cuff - 0.032) / 0.024) ** 2)
            )
            fold *= smooth(0.861, 0.889, y) * (1 - smooth(1.30, 1.425, y))
            return (
                s * x + (w + fold + offset) * cos(a),
                y,
                z + (d + fold + offset) * front,
            )

        levels = sorted(
            set([y for y, *_ in sleeve] + [0.889 + i * 0.014 for i in range(36)])
        )
        loft(
            m,
            [[limb(y, tau * j / 16) for j in range(16)] for y in levels],
            arm,
            lambda i: "cuff"
            if levels[i] < 0.858
            else "mustard"
            if levels[i] < 0.883
            else "ochre"
            if levels[i] < 1.324
            else "saffron",
        )
        # Long bonded sleeve seams and a low-profile adjustment tab.
        for angle in (-pi / 2 + s * pi / 8, pi / 2 + s * pi / 4):
            hose(
                m,
                [limb(y, angle, 0.001) for y in levels[3:-8:2]],
                0.0011,
                "mustard",
                arm,
                5,
            )
        outside = 0 if s == 1 else pi
        hose(
            m,
            [limb(0.847, outside + s * (i - 6) * 0.145, 0.002) for i in range(12)],
            0.006,
            "web",
            arm,
            6,
            0.48,
        )
        pod(m, limb(0.847, outside, 0.005), (0.006, 0.008, 0.018), "tab", arm, 0.52, 8)
        # Left sleeve ticket pocket with a welded welt and two safety reflectors.
        if s == 1:
            hose(
                m,
                [limb(1.186 + i * 0.012, -pi / 8, 0.002) for i in range(11)],
                0.0036,
                "zip",
                arm,
                5,
            )
            pod(
                m,
                limb(1.294, -pi / 8, 0.005),
                (0.008, 0.025, 0.011),
                "web",
                arm,
                0.41,
                8,
            )
            for y in [1.213, 1.224]:
                hose(
                    m,
                    [limb(y + i * 0.001, -0.26 + i * 0.11, 0.0006) for i in range(7)],
                    0.0024,
                    "stitch",
                    arm,
                    5,
                )


def hood(m):
    # Read the opening as a single folded collar at shoulder height.
    # The front sits under the chin and the back folds toward the bag.
    rows = []
    for w, d, cz, y, sag, tone in [
        (0.111, 0.105, -0.010, 1.397, 0.038, "mustard"),
        (0.129, 0.120, -0.016, 1.42, 0.082, "ochre"),
        (0.143, 0.132, -0.020, 1.45, 0.097, "saffron"),
        (0.141, 0.128, -0.021, 1.462, 0.078, "ochre"),
        (0.136, 0.127, -0.022, 1.474, 0.057, "saffron"),
        (0.132, 0.121, -0.023, 1.492, 0.051, "welt"),
        (0.125, 0.114, -0.022, 1.498, 0.046, "mustard"),
        (0.116, 0.102, -0.024, 1.492, 0.041, "inner"),
        (0.079, 0.076, -0.009, 1.474, 0.031, "inner"),
        (0.066, 0.059, -0.003, 1.426, 0.009, "inner"),
    ]:
        ring = []
        for j in range(40):
            a = tau * j / 40
            back = max(0, -sin(a))
            front = max(0, sin(a))
            ease = 0.004 * sin(a * 5 + 12 * y) + 0.0025 * cos(7 * a - 13 * y)
            ring.append(
                (
                    (w + ease) * cos(a),
                    y
                    - 0.022 * front**4
                    - sag * back**2.2
                    + 0.006 * sin(a * 3 + 0.6)
                    - 0.003 * cos(a * 4),
                    cz + (d + ease) * sin(a) - 0.038 * back,
                )
            )
        rows.append((ring, tone))
    loft(m, [r for r, t in rows] + [rows[0][0]], trunk, lambda i: rows[i][1], False)
    hose(m, rows[6][0] + [rows[6][0][0]], 0.002, "welt", trunk, 5)
    for s in [-1, 1]:
        # Elastic cord tucked through a dark eyelet. Follow the collar
        # before the cord falls over the chest.
        cord = [
            (s * 0.068, 1.459, 0.077),
            (s * 0.067, 1.437, 0.093),
            (s * 0.06, 1.398, 0.115),
            (s * 0.054, 1.351, 0.131),
        ]
        hose(m, cord, 0.0024, "zip", trunk, 6)
        pod(m, cord[-1], (0.007, 0.019, 0.008), "buckle", trunk, 0.65, 8)


def straps(m):
    for s in [-1, 1]:
        path = [
            (0.095, 1.294, -0.169),
            (0.104, 1.39, -0.123),
            (0.128, 1.439, -0.076),
            (0.138, 1.449, -0.003),
            (0.132, 1.431, 0.061),
            (0.123, 1.391, 0.101),
            (0.112, 1.322, 0.116),
            (0.111, 1.241, 0.11),
            (0.144, 1.162, 0.088),
            (0.169, 1.127, 0.047),
            (0.178, 1.111, -0.011),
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
        for idx in (2, 4):
            hose(m, [r[idx] for r in rows], 0.0017, "edge", trunk, 5)
        pod(m, (s * 0.122, 1.211, 0.103), (0.047, 0.042, 0.019), "buckle", trunk)
        pod(m, (s * 0.122, 1.211, 0.114), (0.023, 0.038, 0.006), "edge", trunk)
        # The sternum strap curves over the parka and returns to the pads.
        hose(
            m,
            [
                (s * 0.116, 1.288, 0.128),
                (s * 0.084, 1.288, 0.129),
                (s * 0.048, 1.288, 0.137),
                (0, 1.288, 0.141),
            ],
            0.009,
            "web",
            trunk,
            8,
            0.6,
        )
    pod(m, (0, 1.288, 0.145), (0.038, 0.024, 0.014), "buckle", trunk, 0.38, 10)
    pod(m, (0.007, 1.288, 0.153), (0.005, 0.014, 0.003), "brass", trunk, 0.5, 8)


def backpack(m):
    straps(m)
    # Narrow shoulder yoke, bellied lower compartment and a double canvas boot.
    curve = [
        (0.968, 0.091, 0.038, -0.194),
        (0.976, 0.121, 0.066, -0.194),
        (0.993, 0.135, 0.078, -0.194),
        (1.018, 0.14, 0.081, -0.195),
        (1.09, 0.147, 0.081, -0.194),
        (1.158, 0.145, 0.08, -0.19),
        (1.244, 0.14, 0.076, -0.185),
        (1.295, 0.133, 0.069, -0.181),
        (1.329, 0.119, 0.058, -0.176),
        (1.341, 0.095, 0.048, -0.173),
        (1.345, 0.062, 0.031, -0.173),
    ]

    def bag(a, y, offset=0):
        w, d, z = section(curve, y)
        ease = 0.0015 * sin(5 * a + 12 * y) + 0.0018 * cos(8 * a - 31 * y)
        return (
            (w + offset + ease) * signed(cos(a), 0.48),
            y,
            z + (d + offset + ease) * signed(sin(a), 0.48),
        )

    levels = sorted(set([y for y, *_ in curve] + [1.03 + i * 0.018 for i in range(16)]))
    loft(
        m,
        [[bag(j * tau / 32, y) for j in range(32)] for y in levels],
        trunk,
        lambda i: "strap" if levels[i] < 1.018 else "pack",
    )
    hose(
        m, [bag(j * tau / 32, 1.018, 0.001) for j in range(33)], 0.0022, "web", trunk, 6
    )
    # Zipped outer pouch. Piping follows the continuous convex face.
    panel_curve = [
        (1.016, 0.081, 0.013),
        (1.024, 0.108, 0.021),
        (1.042, 0.12, 0.026),
        (1.114, 0.126, 0.031),
        (1.181, 0.122, 0.029),
        (1.214, 0.11, 0.025),
        (1.22, 0.092, 0.013),
    ]

    def pouch(a, y, offset=0):
        w, d = section(panel_curve, y)
        x = signed(cos(a), 0.42)
        dart = -0.003 * exp(-(((y - 1.054 + 0.019 * abs(x)) / 0.01) ** 2))
        return (
            (w + offset) * x,
            y,
            -0.269 + (d + offset + dart) * signed(sin(a), 0.42) + 0.013 * x * x,
        )

    lower = sorted(
        set([y for y, *_ in panel_curve] + [1.032 + i * 0.009 for i in range(20)])
    )
    loft(
        m,
        [[pouch(j * tau / 32, y) for j in range(32)] for y in lower],
        trunk,
        lambda i: "fold" if lower[i] < 1.042 else "pack",
    )
    for y, wire, r in [
        (1.043, "web", 0.002),
        (1.156, "strap", 0.004),
        (1.163, "edge", 0.0015),
    ]:
        hose(
            m, [pouch(j * tau / 32, y, 0.001) for j in range(16, 33)], r, wire, trunk, 6
        )
    # Curved storm flap follows the radius of the pack. Each cross section
    # includes the return beneath its leading edge and a full bound hem.
    lid = [
        (1.207, 0.104, -0.266, 0.017, "fold"),
        (1.2, 0.113, -0.293, 0.022, "strap"),
        (1.206, 0.118, -0.303, 0.023, "edge"),
        (1.211, 0.123, -0.303, 0.022, "pack"),
        (1.236, 0.131, -0.294, 0.015, "pack"),
        (1.273, 0.134, -0.281, 0.008, "pack"),
        (1.302, 0.131, -0.273, 0.006, "pack"),
        (1.326, 0.126, -0.259, 0.002, "pack"),
        (1.344, 0.118, -0.232, 0.0, "pack"),
        (1.35, 0.111, -0.204, 0.0, "web"),
        (1.347, 0.104, -0.176, 0.0, "fold"),
        (1.33, 0.099, -0.169, 0.0, "fold"),
    ]

    def canopy(i, u):
        y, w, z, bow, _ = lid[i]
        return (w * u, y + bow * u * u - 0.014 * u**6, z + 0.014 * u * u + 0.024 * u**6)

    # Arch over the top with a recessed underside. Compress the margins at
    # the sides to give each corner its own rounded return.
    rows = []
    for j in range(25):
        u = sin(pi * (j / 24 - 0.5))
        rows.append([canopy(i, u) for i in range(len(lid))])
    grid = [[m.vertex(p, trunk(0, *p)) for p in row] for row in rows]
    for a, b in zip(grid, grid[1:]):
        for i, (_, _, _, _, tone) in enumerate(lid):
            end = (i + 1) % len(lid)
            m.face([a[i], a[end], b[end], b[i]], tone)
    m.face(grid[0][::-1], "web")
    m.face(grid[-1], "web")
    for i, r, t in [(2, 0.002, "strap"), (3, 0.0013, "edge")]:
        hose(m, [p[i] for p in rows], r, t, trunk, 6)
    # Small stitched suspension span on the woven ochre label.
    pod(m, (0, 1.273, -0.282), (0.086, 0.052, 0.021), "leather_edge", trunk, 0.31, 16)
    pod(m, (0, 1.273, -0.286), (0.081, 0.046, 0.018), "patch", trunk, 0.28, 16)

    def thread(path, r=0.0013):
        hose(m, [(x, 1.273 + y, -0.2954) for x, y in path], r, "stitch", trunk, 5)

    thread([(-0.031, -0.007), (0.031, -0.007)])
    thread([(0.017 * i / 8, 0.011 * (i / 8) ** 2 - 0.002) for i in range(-8, 9)], 0.001)
    for s in [-1, 1]:
        thread([(s * 0.017, -0.013), (s * 0.017, 0.013)], 0.0017)
        thread([(s * 0.017, 0.009), (s * 0.024, 0.002), (s * 0.031, -0.003)], 0.001)
        # Webbing tracks the flap and ends in two brass cam locks.
        strap = [
            (s * 0.078, y, z)
            for y, z in [
                (1.289, -0.267),
                (1.282, -0.278),
                (1.264, -0.285),
                (1.23, -0.295),
                (1.204, -0.301),
                (1.176, -0.299),
                (1.136, -0.301),
                (1.109, -0.301),
                (1.072, -0.299),
                (1.061, -0.295),
                (1.052, -0.288),
            ]
        ]
        loft(
            m,
            [
                [
                    (
                        x + 0.012 * signed(cos(tau * j / 12), 0.38),
                        y,
                        z + 0.004 * signed(sin(tau * j / 12), 0.38),
                    )
                    for j in range(12)
                ]
                for x, y, z in reversed(strap)
            ],
            trunk,
            lambda i: "leather_edge" if i > 6 else "strap",
        )
        pod(
            m,
            (s * 0.078, 1.18, -0.304),
            (0.035, 0.045, 0.017),
            "buckle",
            trunk,
            0.43,
            12,
        )
        pod(
            m,
            (s * 0.078, 1.186, -0.313),
            (0.025, 0.009, 0.005),
            "brass",
            trunk,
            0.33,
            10,
        )
        pod(
            m, (s * 0.078, 1.137, -0.308), (0.017, 0.047, 0.009), "tab", trunk, 0.41, 10
        )
        for a in [-0.72, -0.13]:
            hose(
                m,
                [bag(a if s > 0 else pi - a, y, 0.001) for y in levels[2:-1]],
                0.0024,
                "strap",
                trunk,
                5,
            )
        # Gathered side sleeve opens wider at the top to accept the flask.
        side = []
        for y, w, d in [
            (1.015, 0.014, 0.029),
            (1.027, 0.026, 0.046),
            (1.053, 0.032, 0.053),
            (1.131, 0.036, 0.054),
            (1.151, 0.037, 0.056),
            (1.164, 0.036, 0.055),
        ]:
            side.append(
                [
                    (
                        s * 0.135 + w * signed(cos(j * tau / 16), 0.7),
                        y + 0.007 * sin(j * tau / 16),
                        -0.194 + d * signed(sin(j * tau / 16), 0.7),
                    )
                    for j in range(16)
                ]
            )
        loft(m, side, trunk, lambda i: "web" if i == 4 else "fold")
        hose(m, side[-1] + [side[-1][0]], 0.002, "edge", trunk, 5)
    m.rings(
        [
            (0.146, y, -0.194, r, r)
            for y, r in [
                (1.143, 0.023),
                (1.218, 0.026),
                (1.231, 0.024),
                (1.238, 0.017),
                (1.242, 0.017),
                (1.246, 0.021),
                (1.261, 0.021),
                (1.264, 0.018),
            ]
        ],
        16,
        trunk,
        lambda i: "flask" if i < 3 else "strap" if i > 4 else "alloy",
    )
    # Flat carry loop tucked behind the roll, under the hood.
    hose(
        m,
        [
            (-0.034, 1.318, -0.152),
            (-0.037, 1.34, -0.142),
            (-0.026, 1.352, -0.14),
            (0.026, 1.352, -0.14),
            (0.037, 1.34, -0.142),
            (0.034, 1.318, -0.152),
        ],
        0.007,
        "web",
        trunk,
        8,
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
            # The boot holds the cuff back. Fold the cloth diagonally,
            # with the loose fabric falling to the outside of each ankle.
            slack += 0.009 * exp(-((hem / 0.026) ** 2))
            slack += (
                0.006
                * (0.5 + 0.5 * outside)
                * exp(-(((hem - 0.075 + 0.042 * sin(a)) / 0.034) ** 2))
            )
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

        # An integral gusset on the outside of the thigh. Follow the cloth
        # around the leg so the flap and its topstitch stay flush in profile.
        def gusset(u, v, depth):
            y = 0.631 + 0.141 * v + 0.016 * u
            return cut(outseam + s * u * 0.74, y, depth)

        for flap in (False, True):
            heights = (
                (0.74, 0.78, 0.83, 0.98, 1.02) if flap else (0, 0.04, 0.12, 0.86, 0.97)
            )
            relief = (
                (0.009, 0.015, 0.016, 0.010, -0.002)
                if flap
                else (-0.002, 0.009, 0.012, 0.009, -0.002)
            )
            pattern = (-1, -0.91, -0.68, -0.34, 0, 0.34, 0.68, 0.91, 1)
            rows = []
            for v, d in zip(heights, relief):
                rows.append(
                    [gusset(u, v, d - 0.019 * abs(u) ** 16) for u in pattern]
                    + [gusset(u, v, -0.006) for u in reversed(pattern[1:-1])]
                )
            if s < 0:
                for row in rows:
                    row.reverse()
            loft(m, rows, leg, constant("pleat" if flap else "knee"), False)
        hose(
            m,
            [gusset(k / 10, 0.81, 0.016) for k in range(-8, 9)],
            0.0014,
            "seam",
            leg,
            5,
        )
        hose(
            m,
            [gusset(0.25, h, 0.017) for h in [0.78, 0.81, 0.9]],
            0.0035,
            "tab",
            leg,
            6,
        )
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

        # Rounded welt, leather toe and rubber heel counter follow the
        # boot last. Keep the outsole unchanged for the ground solver.
        def rim(a, y, rx, rz, z):
            return (0.093 * s + rx * cos(a), y, z + rz * sin(a))

        loft(
            m,
            [
                [rim(j * tau / 32, y, w, d, 0.039) for j in range(32)]
                for y, w, d in [
                    (0.016, 0.054, 0.137),
                    (0.021, 0.058, 0.141),
                    (0.027, 0.058, 0.141),
                    (0.031, 0.057, 0.14),
                    (0.034, 0.056, 0.139),
                ]
            ],
            foot,
            lambda i: ("sole", "rand", "leather", "rand")[i],
            False,
        )
        # Sewn toe cap and a folded heel pull visible from the chase view.
        hose(
            m,
            [
                (
                    s * 0.093 + 0.05 * cos(a * pi / 18),
                    0.037 + 0.048 * sin(a * pi / 18),
                    0.098,
                )
                for a in range(19)
            ],
            0.0018,
            "rand",
            foot,
            6,
        )
        hose(
            m,
            [
                (s * 0.093, y, z)
                for y, z in [
                    (0.087, -0.084),
                    (0.129, -0.092),
                    (0.152, -0.085),
                    (0.154, -0.077),
                    (0.135, -0.068),
                ]
            ],
            0.007,
            "tab",
            foot,
            8,
            0.48,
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
    (1.518, 0.009, 0.015, 0.048),
    (1.520, 0.023, 0.034, 0.038),
    (1.524, 0.034, 0.042, 0.036),
    (1.530, 0.042, 0.052, 0.03),
    (1.538, 0.049, 0.060, 0.024),
    (1.546, 0.056, 0.067, 0.016),
    (1.554, 0.061, 0.072, 0.011),
    (1.566, 0.066, 0.078, 0.006),
    (1.582, 0.072, 0.085, 0.001),
    (1.597, 0.076, 0.087, -0.001),
    (1.61, 0.077, 0.086, -0.003),
    (1.621, 0.077, 0.084, -0.003),
    (1.644, 0.077, 0.086, -0.004),
    (1.668, 0.076, 0.084, -0.005),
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
    tint("rose", front * (0.31 * cheek + 0.19 * nose))
    tint("blush", front * 0.54 * socket)
    edge = 1.547 + 0.021 * smooth(0.015, 0.064, x) + 0.052 * smooth(0.053, 0.075, x)
    stubble = smooth(1.506, 1.535, y) * (1 - smooth(edge - 0.008, edge + 0.010, y))
    tint("beard", (0.52 * stubble + 0.38 * lip) * smooth(-0.032, 0.023, z))
    return base


def facepoint(x, y, lift=0):
    w, d, z = section(face_profile, y)

    def mound(cx, cy, rx, ry):
        return exp(-(((abs(x) - cx) / rx) ** 2) - ((y - cy) / ry) ** 2)

    # Flatten the cheek planes near the nose and shape the jaw separately
    # from the chin so the mandible has a corner in three-quarter view.
    breadth = min(1, abs(x / w))
    z += d * math.sqrt(max(0, 1 - breadth**2))
    z += 0.0068 * mound(0.043, 1.598, 0.027, 0.018)
    z -= 0.001 * mound(0.053, 1.574, 0.016, 0.015)
    z += 0.003 * mound(0.041, 1.548, 0.019, 0.016)
    z -= 0.004 * mound(0.031, 1.619, 0.022, 0.011)
    z += 0.005 * mound(0.032, 1.633, 0.026, 0.009)
    z += 0.0058 * mound(0.012, 1.564, 0.019, 0.013)
    z -= 0.0028 * mound(0.028, 1.567, 0.005, 0.006)
    z += 0.0025 * mound(0, 1.534, 0.022, 0.012) - 0.002 * mound(0, 1.549, 0.017, 0.005)
    # One surface carries the nasal bridge, rounded lobule, alae and philtrum.
    z += 0.0105 * mound(0, 1.607, 0.011, 0.023)
    z += 0.011 * mound(0, 1.588, 0.0115, 0.0085)
    z += 0.0055 * mound(0.012, 1.585, 0.005, 0.005)
    z -= 0.002 * mound(0.009, 1.581, 0.004, 0.0029)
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
            (0, 1.454, -0.007, 0.061, 0.052),
            (0, 1.47, -0.008, 0.054, 0.047),
            (0, 1.494, -0.012, 0.045, 0.044),
            (0, 1.509, -0.014, 0.043, 0.044),
            (0, 1.522, -0.015, 0.044, 0.049),
            (0, 1.535, -0.012, 0.047, 0.056),
            (0, 1.552, -0.010, 0.052, 0.060),
            (0, 1.571, -0.005, 0.056, 0.057),
        ],
        24,
        neck,
        constant("skin"),
    )
    rows = []
    levels = [p[0] for p in face_profile if p[0] < 1.56 or p[0] > 1.645]
    levels += [1.56 + i * 0.003 for i in range(29)]
    for y in sorted(levels):
        w, d, z = section(face_profile, y)
        # More samples over the nose and mouth, fewer under the crop.
        row = [facepoint(w * signed(1 - 2 * j / 38, 1.26), y) for j in range(39)]
        row.extend(
            [
                (
                    w * cos(pi + pi * j / 12),
                    y,
                    z
                    + d * sin(pi + pi * j / 12)
                    - 0.010 * sin(pi * j / 12) ** 2 * (1 - smooth(1.53, 1.59, y)),
                )
                for j in range(1, 12)
            ]
        )
        # Sweep the angle of the mandible toward the ear. A perfectly
        # horizontal ring creates a shelf where the jaw meets the neck.
        rows.append(
            [
                (
                    x,
                    h
                    + 0.016
                    * (1 - smooth(0.003, 0.071, depth))
                    * smooth(1.517, 1.544, h)
                    * (1 - smooth(1.544, 1.59, h)),
                    depth,
                )
                for x, h, depth in row
            ]
        )
    start = len(m.verts)
    loft(m, rows, head, constant("skin"))
    m.face_range = range(start, len(m.verts))
    m.blink = {}
    m.look = {-1: {}, 1: {}}

    def sheet(fn, us, vs, tones, side=1):
        grid = [[m.vertex(fn(u, v), {"Head": 1}) for u in us] for v in vs]
        for k, (a, b) in enumerate(zip(grid, grid[1:])):
            for j in range(len(us) - 1):
                face = (a[j], a[j + 1], b[j + 1], b[j])
                m.face(face if side == 1 else face[::-1], tones[k])
        return grid

    for s in [-1, 1]:
        # The medial concha, helix and lobe follow a single tilted bowl.
        # Its recessed centre sits next to a shaded fold under the outer rim.
        hoops = []
        for radius, offset in [
            (0.09, 0.001),
            (0.32, 0.002),
            (0.60, 0.006),
            (0.74, 0.005),
            (0.86, 0.008),
            (1, 0.004),
            (1.04, -0.001),
            (0.82, -0.011),
        ]:
            loop = []
            for i in range(18):
                a = tau * i / 18
                v = sin(a) * radius
                depth = cos(a) * radius * (0.013 + 0.003 * v)
                if radius < 0.7:
                    depth += 0.005 * (1 - radius)
                    v -= 0.21 * (1 - radius)
                x = 0.0795 + 0.0055 * v + offset - 0.52 * depth
                y = 1.605 + 0.024 * v
                z = 0.008 + 0.91 * depth + offset * 0.52 - 0.005 * v
                loop.append(m.vertex((s * x, y, z), {"Head": 1}))
            hoops.append(loop)
        m.face(hoops[0][::-1] if s == 1 else hoops[0], "ear")
        for a, b, tone in zip(
            hoops, hoops[1:], ["ear", "shell", "shell", "shell", "skin", "shell", "ear"]
        ):
            for j in range(len(a)):
                face = (a[j - 1], a[j], b[j], b[j - 1])
                m.face(face if s == 1 else face[::-1], tone)
        hose(
            m,
            [
                (s * 0.079, 1.59, 0.015),
                (s * 0.082, 1.597, 0.013),
                (s * 0.085, 1.606, 0.009),
                (s * 0.088, 1.614, 0.005),
                (s * 0.086, 1.617, 0.008),
            ],
            [0.0005, 0.002, 0.0025, 0.002, 0.0003],
            "shell",
            head,
            6,
        )
        hose(
            m,
            [
                facepoint(
                    s * (0.006 + 0.0075 * j / 6),
                    1.58 + 0.0014 * sin(j * pi / 6),
                    0.00058,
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
                1.619 + 0.00165 * u + 0.0079 * v,
                0.0009 + 0.0039 * (1 - u * u) * (1 - 0.6 * v * v) + lift,
            )

        us = [-1 + 2 * j / 16 for j in range(17)]
        sheet(
            lambda u, v: lens(u, v * arc(u)),
            us,
            [-0.72, -0.38, 0, 0.47, 0.86],
            ["sclera", "sclera", "sclera", "shadow"],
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
                    raw = dv + ry * r * sin(a)

                    def dome(q):
                        v = max(-0.72 * arc(q), min(0.86 * arc(q), raw))
                        return lens(q, v, depth)

                    vertex = m.vertex(dome(u), {"Head": 1})
                    ring.append(vertex)
                    for direction, mapping in m.look.items():
                        mapping[vertex] = actor.V(*dome(u + direction * s * 0.18))
                loops.append(ring)
            a, b = loops
            m.face(a if s == 1 else a[::-1], tone)
            for j in range(n):
                k = (j + 1) % n
                face = (a[j], b[j], b[k], a[k])
                band = tone
                if tone == "iris":
                    if j >= n // 2:
                        band = "caramel"
                    elif j in (2, 3, 4, 5):
                        band = "umber"
                m.face(face if s == 1 else face[::-1], band)

        disc(-0.017, 0.18, 0.505, 1.08, 0.00055, "ink")
        disc(-0.017, 0.18, 0.454, 0.96, 0.00094, "iris")
        disc(-0.017, 0.17, 0.302, 0.62, 0.00128, "pupil")
        disc(-0.017 + s * 0.176, 0.44, 0.087, 0.176, 0.00167, "spark", 9)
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
            y = 1.636 + 0.0033 * sin(2.38 * (u + 0.72)) + 0.0012 * s + 0.0030 * v * end
            return facepoint(
                s * (0.034 + 0.023 * u), y, 0.00095 + 0.0007 * (1 - v * v) * end
            )

        sheet(
            brow, us, [-1, -0.6, 0.35, 0.85, 1], ["brow", "brow", "brow", "lighter"], s
        )

    # Cupid's bow and soft lower lip join the skin at both corners.
    def lip(u, v):
        bow = 0.00125 * exp(-(((abs(u) - 0.28) / 0.23) ** 2))
        center = 1.561 + 0.0048 * u * u + 0.0012 * u + 0.0005 * sin(abs(u) * tau)
        env = 1 - u * u
        y = center + env * (0.0037 + bow if v > 0 else 0.0046) * v
        z = 0.0001 + env * (0.0025 - 0.0025 * v * v + 0.0010 * sin(pi * abs(v)))
        return facepoint(0.028 * u, y, z)

    sheet(
        lip,
        [i / 15 for i in range(-15, 16)],
        [-1, -0.7, -0.35, -0.19, 0.19, 0.40, 0.75, 1],
        ["blush", "rose", "rose", "mouth", "lip", "lip", "lip"],
    )


def windswept(m):
    # Comb the roots into a compact, irregular hairline. All guides below
    # are in millimetres from the head centre, with +Z towards the nose.
    head = single("Head")

    def scalp(a, t):
        tip = (
            1.623
            + 0.057 * smooth(0.04, 0.85, sin(a))
            - 0.069 * smooth(0.01, 0.78, -sin(a))
            + 0.003 * sin(7 * a)
        )
        angle = t * math.acos((tip - 1.625) / 0.125)
        y = 1.625 + 0.125 * cos(angle)
        w, d, z = section(face_profile, y)
        fit = smooth(0.42, 1, t)
        rx = 0.085 * sin(angle)
        x = cos(a) * (rx + (w + 0.003 - rx) * fit)
        rz = 0.099 * sin(angle)
        depth = -0.01 + (z + 0.01) * fit + sin(a) * (rz + (d + 0.005 - rz) * fit)
        return (x, y, depth)

    loft(
        m,
        [[scalp(tau * i / 52, j / 10) for i in range(52)] for j in range(10, 0, -1)],
        head,
        constant("hair"),
    )

    def curl(points, width, seed, lengths=10):
        # Broad, swept planes taper through a half twist into fine points.
        # A shallow fold divides the ribbon into two different highlights.
        nodes = [Vector(p) for p in points]
        knots = [nodes[0], *nodes, nodes[-1]]
        rail = []
        for i in range(lengths + 1):
            u = i / lengths * (len(nodes) - 1)
            j = min(int(u), len(nodes) - 2)
            t = u - j
            a, b, c, d = knots[j : j + 4]
            rail.append(
                b
                + 0.5
                * t
                * (
                    (c - a)
                    + t * ((2 * a - 5 * b + 4 * c - d) + t * (3 * (b - c) + d - a))
                )
            )
        rows = []
        tone = ["lock", "lock", "sun", "hair", "lock"][seed % 5]
        side = None
        for i, p in enumerate(rail):
            t = i / lengths
            tangent = (rail[min(i + 1, lengths)] - rail[max(i - 1, 0)]).normalized()
            radial = Vector((p.x, p.y * 0.58, p.z + 9))
            frame = radial.cross(tangent).normalized()
            if side is not None:
                frame = side.lerp(frame, 0.22)
            side = tangent.cross(frame.cross(tangent)).normalized()
            n = tangent.cross(side)
            twist = 0.2 * sin(seed * 3.47) + sin(seed * 1.2) * t * t * 1.08
            u = cos(twist) * side + sin(twist) * n
            v = cos(twist) * n - sin(twist) * side
            radius = 0.18 + width * (0.22 + 0.78 * sin(pi * t) ** 0.65) * (
                1 - smooth(0.5 + 0.06 * cos(1.5 * seed), 1.04, t)
            )
            section_points = [
                (-1, -0.09),
                (-0.63, 0.39),
                (-0.21, 0.54),
                (0.04, 0.42),
                (0.49, 0.48),
                (1, 0.02),
                (0.12, -0.68),
            ]
            row = []
            for a, b in section_points:
                q = p + radius * (a * u + b * v)
                # Let the hairline curve above both ears.
                near_ear = smooth(67, 85, abs(q.x)) * (1 - smooth(9, 31, abs(q.z - 6)))
                q.y += near_ear * 20 * (1 - smooth(-11, 23, q.y))
                row.append(
                    m.vertex(
                        (q.x * 0.001, 1.625 + q.y * 0.001, q.z * 0.001), {"Head": 1}
                    )
                )
            rows.append(row)
        for i, (a, b) in enumerate(zip(rows, rows[1:])):
            for j in range(len(a)):
                k = (j + 1) % len(a)
                color = tone
                if j >= 5:
                    color = "hair"
                elif j == 1 and seed % 4 != 3 and (1 < i < lengths - 2):
                    color = "sun" if seed % 3 else "strand"
                m.face((a[j], b[j], b[k], a[k]), color)
        m.face(rows[0], "hair")
        m.face(rows[-1][::-1], tone)

    # Forelocks sweep up and over the part, then turn back on themselves.
    fringe = [
        (
            20,
            [
                (-50, 73, 34),
                (-37, 86, 67),
                (-7, 84, 89),
                (13, 64, 95),
                (9, 42, 93),
                (-3, 32, 89),
            ],
        ),
        (
            10,
            [(-46, 65, 50), (-31, 77, 77), (-15, 66, 89), (-22, 48, 91), (-12, 32, 83)],
        ),
        (
            24,
            [
                (-42, 83, 31),
                (-12, 111, 61),
                (28, 99, 84),
                (40, 73, 82),
                (33, 49, 79),
                (42, 38, 73),
            ],
        ),
        (20, [(-7, 75, 49), (44, 95, 59), (67, 71, 58), (67, 47, 52), (58, 33, 59)]),
        (14, [(38, 76, 44), (65, 69, 49), (78, 48, 42), (75, 26, 37), (81, 14, 32)]),
        (
            13,
            [(-33, 68, 29), (-52, 74, 57), (-59, 56, 58), (-57, 41, 69), (-45, 34, 69)],
        ),
        (
            19,
            [(-47, 64, 33), (-75, 67, 33), (-81, 49, 39), (-76, 27, 47), (-78, 16, 49)],
        ),
        (
            19,
            [
                (-64, 58, 14),
                (-69, 93, 34),
                (-52, 111, 50),
                (-25, 119, 58),
                (-13, 131, 46),
            ],
        ),
        (
            18,
            [(-56, 86, 29), (-38, 118, 42), (1, 137, 37), (26, 126, 27), (45, 125, 14)],
        ),
        (15, [(-41, 76, 45), (-21, 103, 75), (5, 109, 83), (30, 95, 88), (49, 92, 80)]),
        (21, [(1, 96, 36), (29, 123, 43), (61, 108, 52), (76, 87, 42), (85, 89, 33)]),
        (14, [(34, 84, 42), (60, 90, 58), (80, 75, 48), (92, 78, 29)]),
        (10, [(-50, 89, 24), (-68, 80, 50), (-85, 60, 44), (-95, 57, 33)]),
        (12, [(-17, 106, 4), (1, 135, 21), (29, 141, 16), (51, 136, 5)]),
        (10, [(-43, 102, 11), (-56, 123, 15), (-44, 138, 9), (-39, 144, -5)]),
    ]
    for i, (w, path) in enumerate(fringe):
        curl(path, w, i + 1, 14)

    # Overlapping waves fan out from the crown, turning behind each ear.
    def around(angle, y, r):
        return (r * cos(angle), y, -10 + 1.15 * r * sin(angle))

    for i in range(15):
        a = pi - 0.25 + (pi + 0.5) * i / 14
        f = sin(3.9 * i)
        g = cos(2.41 * i)
        y = -8 + 22 * g + 19 * (i == 14)
        curl(
            [
                around(a + 0.22, 91, 33),
                around(a + 0.28, 97 + g * 7, 66),
                around(a + 0.02, 75 + 11 * f, 90),
                around(a - 0.11 + 0.12 * f, 40 + 16 * f, 93 + 4 * g),
                around(a + 0.01, y + 9, 87 + 4 * f),
                around(a + 0.19, y + f * 10, 90 + 7 * g),
            ],
            17 + 4 * f,
            i + 17,
            12,
        )

    for i in range(13):
        a = pi - 0.14 + (pi + 0.28) * i / 12 + 0.06 * sin(i * 3)
        y = -12 + 38 * sin(a) + 13 * cos(2.01 * i) + 11 * (i == 12)
        f = sin(1.7 * i)
        curl(
            [
                around(a + 0.08, y + 79, 69),
                around(a + 0.20 + 0.08 * f, y + 53 + 9 * f, 92 + 4 * f),
                around(a + 0.07 * f, y + 22, 85 + 5 * f),
                around(a - 0.07 + 0.08 * f, y + 4, 78 + 7 * f),
                around(a + 0.15 + 0.12 * f, y - 15, 83 + 10 * f),
            ],
            15 + 3 * f,
            i + 34,
            10,
        )

    for i in range(9):
        a = pi + 0.51 + (pi - 1.02) * i / 8 + 0.12 * cos(1.31 * i)
        y = -53 + 29 * sin(a) + 5 * sin(1.65 * i)
        curl(
            [
                around(a + 0.12, y + 47, 56),
                around(a - 0.02, y + 34, 78 + 6 * cos(i)),
                around(a + 0.12 * cos(i * 2), y + 10, 68 + 5 * sin(i)),
                around(a - 0.08, y - 3, 65 + 7 * sin(i * 1.12)),
            ],
            13 + 2 * cos(i),
            i + 47,
            8,
        )

    for i in range(8):
        a = pi - 0.3 + (pi + 0.6) * i / 7
        curl(
            [
                (32, 89, 8),
                around(a + 0.56, 121, 28),
                around(a + 0.21, 125 + 13 * sin(i * 3.57), 55),
                around(a - 0.15, 108 + 6 * sin(i * 4.6), 75),
                around(a - 0.41, 93 + 16 * sin(i * 2.18), 86),
            ],
            16 + 5 * sin(i),
            i + 55,
            11,
        )

    # A few fine curls lift away from the larger masses at the silhouette.
    for i, guide in enumerate(
        [
            [(-46, 64, 53), (-40, 76, 65), (-25, 57, 83), (-35, 39, 81)],
            [(11, 70, 86), (43, 71, 88), (52, 49, 77), (50, 31, 70)],
            [(-70, 54, 26), (-89, 62, 28), (-97, 41, 24), (-104, 36, 13)],
            [(72, 48, 22), (93, 54, 3), (98, 36, -12), (107, 36, -22)],
            [(-39, 105, 15), (-31, 128, 22), (-10, 148, 17), (9, 148, 7)],
            [(51, 94, 11), (70, 112, 19), (88, 109, 5), (94, 99, -9)],
            [(-16, 58, -96), (4, 45, -126), (32, 18, -118), (24, 5, -121)],
            [(-48, 33, -78), (-68, 20, -91), (-74, -5, -82), (-89, -8, -72)],
            [(63, 10, -65), (73, -3, -81), (84, -22, -62), (96, -18, -56)],
            [(-65, 4, -30), (-70, -19, -42), (-67, -43, -46), (-58, -54, -32)],
        ]
    ):
        curl(guide, 5, 3 * i + 1, 7)
    for side in [-1, 1]:
        curl(
            [
                (side * x, y, z)
                for x, y, z in [(64, 48, 21), (82, 29, 21), (78, 6, 29), (76, -19, 26)]
            ],
            11,
            11,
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
    edge = 1.55 + 0.024 * ramp(0.015, 0.058, x) + 0.046 * ramp(0.055, 0.099, x)
    moustache = hill(0.011, 1.574, 0.012, 0.004)
    beard = (
        (1 - ramp(edge - 0.005, edge + 0.009, y))
        + 0.64 * moustache
        + 0.47 * hill(0, 1.55, 0.007, 0.004)
    )
    beard *= ramp(1.515, 1.529, y) * (1 - ramp(0.080, 0.118, x))
    noise = rng.random((size, size))
    flecks = ramp(0.88, 0.98, noise)
    rgb *= 1.0 - (0.18 * flecks * cheek + 0.008 * noise)[:, :, None]
    grain = ramp(0.72, 0.95, noise)
    strand = 0.67 * grain + 0.33 * np.roll(grain, 1, axis=0)
    rgb *= 1.0 - ((0.105 + 0.35 * strand) * beard)[:, :, None]
    # A soft upper lid shadow across the sclera and brow. A single consistent
    # catchlight stays just below the shaded edge.
    rgb *= 1.0 - (0.16 * hill(0.032, 1.626, 0.021, 0.0038))[:, :, None]
    image = bpy.data.images.new("Facial detail", width=size, height=size, alpha=False)
    image.pixels.foreach_set(pixels.ravel())
    image.pack()
    mat = mesh.materials[0].copy()
    mesh.materials[0] = mat
    mat.name = "Traveller skin"
    mat.node_tree.nodes.get("Principled BSDF").inputs["Roughness"].default_value = 0.63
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
            elif obj.name == "Tide_Curls":
                ao.append(max(0.56, 1 - amt * 0.065))
            else:
                ao.append(max(0.31, 1 - amt * 0.091))
        uv = (
            mesh.uv_layers.new(name="Pattern")
            if obj.data.materials[0].name
            not in ("SoftHuman_MattePalette", "Traveller hair")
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
    "Jog": (24, 9, 0.598, 0.261, 0.138, 21),
    "Run": (32, 7, 0.574, 0.25, 0.215, 14),
}


# Side-view pose sheet. Each arm key is an eighth of a stride, offset
# half a cycle from the opposite arm. The hip keys repeat on each step.
# Extra samples hold the passing leg long before the heel rises and
# let the trailing leg finish the push before the heel folds back.
# Pelvis height relative to bind (mm), shoulder extension and elbow flexion
# (degrees). The forearm lags the upper arm as it changes direction.
POSES = {
    # Hip keys follow contact, down, pass and up.
    "Walk": (
        (-29, -30, -26, -14, 1, -3, -12, -24.5),
        (24, 17, 3, -13, -18, -11, 4, 19),
        (18, 13, 12, 17, 21, 21, 18, 17),
    ),
    "Jog": (
        (-40, -54, -26, -18),
        (37, 25, 6, -9, -12, -4, 15, 32),
        (36, 32, 38, 47, 54, 53, 48, 41),
    ),
    "Run": (
        (-55, -76, -76, -45, -24, -16, -14, -31),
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
        forward = {"Walk": 0.018, "Jog": 0.025, "Run": 0.031}[gait]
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
        # Finish extension on the toe. Only then fold the heel toward the
        # seat, as the free leg overtakes the other one in flight.
        if run:
            angle += 16 * smooth(0, 0.19, u) * (1 - smooth(0.28, 0.73, u))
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
        sway = 0.005 + 0.007 * sin(a)
        drop = -0.00029 + 0.00008 * sin(a + 0.4)
        twist = -0.045 + 0.020 * sin(a - 0.6)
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
            (actor.V(sign * 0.104, 0.09, sign * 0.012), 0)
            if idle
            else step(shoes[side], side, phase, gait)
        )
        actor.solve_leg(rig, side, ankle, rotation)
        beat = phase * tau
        if idle:
            # A relaxed stance with the toes turned out and one shoulder
            # leading. The clavicles rise on the inhale, then release.
            turn("Foot_" + side, yaw, sign * (0.109 + 0.028 * sign))
            turn("Clavicle_" + side, lateral, -sign * (0.016 * sin(a) + 0.009 * sign))
            swing = 0.112 + 0.046 * sign + 0.025 * sin(a + sign)
            elbow = -0.216 - 0.048 * sign + 0.014 * cos(a + sign)
        else:
            # Opposite shoulder leads the advancing knee. The elbow folds
            # on recovery and opens on the backswing, trailing the shoulder.
            drive = beat + 0.12 * strength
            swing = math.radians(cyclic(shoulder, phase))
            elbow = -math.radians(cyclic(flexion, phase))
            turn("Clavicle_" + side, lateral, sign * 0.042 * sin(drive - 0.11))
        turn("UpperArm_" + side, pitch, swing)
        turn("Forearm_" + side, pitch, elbow)
        if not idle:
            # A slight outward toe angle on the walking contact fades as
            # the knee drives forward and the running track narrows.
            turn(
                "Foot_" + side, yaw, sign * (1 - strength) * (0.05 + 0.018 * sin(beat))
            )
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


def cloth_shapes(obj):
    """Cloth offsets in bind space, skinned along with the body at runtime."""
    obj.shape_key_add(name="Basis")

    def target(name, offset):
        key = obj.shape_key_add(name=name, from_mix=False)
        key.value = 0.0
        for point in key.data:
            x, back, y = point.co
            point.co += actor.V(*offset(x, y, back))

    if obj.name == "Human_Trousers":
        # Linear skinning pinches the front of the knee on deep flexion.
        # Restore lost volume over the patella and compress the back dart.
        for sign, side in [(1, "L"), (-1, "R")]:

            def fold(x, y, back):
                if x * sign < 0 or abs(y - 0.52) > 0.108:
                    return 0, 0, 0
                front = smooth(-0.034, 0.08, -back)
                cap = exp(-(((y - 0.52) / 0.042) ** 2))
                side = (x - sign * 0.093) / 0.076
                dart = exp(-(((y - 0.496 + 0.022 * side * sign) / 0.019) ** 2))
                return (
                    0.003 * side * cap,
                    0,
                    0.031 * cap * front**2 - 0.007 * dart * (1 - front),
                )

            target("Knee_" + side, fold)
        return

    hood = obj.name == "Storm_Hood"

    def free(x, y, back):
        if hood:
            return smooth(0.061, 0.166, back) * smooth(1.34, 1.448, y)
        return (
            (1 - smooth(0.86, 0.976, y))
            * (1 - smooth(0.2, 0.214, abs(x)))
            * smooth(-0.06, 0.1, back)
        )

    def lift(x, y, back):
        weight = free(x, y, back)
        return 0, (0.031 if hood else 0.018) * weight, -0.026 * weight

    def trail(x, y, back):
        weight = free(x, y, back)
        return 0.022 * weight, 0.079 * x * weight, 0

    target("Lift", lift)
    target("Trail", trail)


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
    hair = skin.copy()
    hair.name = "Traveller hair"
    hair.node_tree.nodes.get("Principled BSDF").inputs["Roughness"].default_value = 0.67
    for name, fn, mat in [
        ("Human_Shirt", parka, rain),
        ("Storm_Hood", hood, rain),
        ("Backpack", backpack, twill),
        ("Human_Trousers", tailoring, twill),
        ("Human_Hands", fingers, skin),
        ("Human_HeadAndNeck", portrait, skin),
        ("Tide_Curls", windswept, hair),
    ]:
        m = Skin()
        fn(m)
        m.object(name, rig, mat)
        if name in ("Human_Trousers", "Storm_Hood", "Human_Shirt"):
            cloth_shapes(bpy.data.objects[name])
        if name == "Tide_Curls":
            curls = bpy.data.objects[name]
            curls.shape_key_add(name="Basis")
            wind = curls.shape_key_add(name="Wind", from_mix=False)
            wind.value = 0.0
            for point in wind.data:
                x, back, y = point.co
                # Pin the hairline. The outer curls shear toward the nape
                # and lift slightly as the walker builds speed.
                free = smooth(1.665, 1.773, y)
                point.co += actor.V(
                    free * 0.003 * sin(61 * back),
                    free * (0.008 + 0.005 * sin(100 * x)),
                    -0.015 * free,
                )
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
            for direction, label in [(-1, "LookRight"), (1, "LookLeft")]:
                gaze = face.shape_key_add(name=label, from_mix=False)
                gaze.value = 0.0
                for index, position in m.look[direction].items():
                    gaze.data[index].co = position
            # Move the skin and the painted features together. A small
            # lift at the corner of the mouth pulls the cheek with it.
            smile = face.shape_key_add(name="Smile", from_mix=False)
            smile.value = 0.0
            for point in smile.data:
                x, back, y = point.co
                if back > -0.038 or not (1.542 < y < 1.612):
                    continue
                cheek = exp(
                    -(((abs(x) - 0.034) / 0.018) ** 2 + ((y - 1.588) / 0.012) ** 2)
                )
                corner = exp(
                    -(((abs(x) - 0.026) / 0.013) ** 2 + ((y - 1.567) / 0.011) ** 2)
                )
                point.co += actor.V(
                    0.0015 * math.copysign(corner, x),
                    0.0019 * corner + 0.0021 * cheek,
                    0.0016 * cheek,
                )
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
