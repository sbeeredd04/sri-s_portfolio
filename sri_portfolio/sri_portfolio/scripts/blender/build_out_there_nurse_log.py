"""A windthrown redwood with split heartwood, buttress roots and young growth."""

import json
import math
from pathlib import Path
import sys
from random import Random

import bpy
from mathutils import Vector

APP = Path(__file__).resolve().parents[2]
PLAN = json.loads((APP / "app/lib/nurse-log-layout.json").read_text())
A, B = [Vector(PLAN[key]) for key in ("breakEnd", "rootEnd")]
up = Vector((0, 1, 0))
axis = Vector((B.x - A.x, 0, B.z - A.z)).normalized()
side = up.cross(axis)
length = Vector((B.x - A.x, 0, B.z - A.z)).length
tau = math.tau
sin, cos = math.sin, math.cos
colors = {
    "furrow": "8B6A56",
    "bark": "AC8062",
    "scale": "B99172",
    "grey": "AF9D85",
    "sapwood": "CAA16E",
    "ring": "9C6244",
    "heart": "AE7955",
    "inside": "664736",
    "moss": "66724C",
    "mossTip": "85905D",
    "pine": "486550",
    "bud": "A0B67D",
    "needle": "678C6D",
    "bracket": "AD785B",
    "pores": "DEBB8D",
    "tip": "C3A67E",
    "crownEarth": "83684B",
    "crownClay": "92765A",
    "darkLoam": "4D4235",
    "duff": "716044",
    "litter": "8F7752",
    "humus": "584D39",
    "fern": "6F8958",
    "midrib": "8A9F62",
}
vertices, faces, tones, face_uv = [], [], [], []


def face(points, tone, uv=None):
    # Preserve metre-scale geometry in Blender's Z-up coordinate frame.
    start = len(vertices)
    vertices.extend((p.x, -p.z, p.y) for p in points)
    faces.append(tuple(range(start, start + len(points))))
    tones.append(tone)
    face_uv.append(uv or [(0.5, 0.995)] * len(points))


soil = json.loads(Path(sys.argv[sys.argv.index("--") + 3]).read_text())


def ground(d, c):
    rows = soil["rows"]
    u = min(len(rows) - 1, max(0, (d - soil["d0"]) / soil["ds"]))
    v = min(len(rows[0]) - 1, max(0, (c - soil["c0"]) / soil["cs"]))
    i = min(int(u), len(rows) - 2)
    j = min(int(v), len(rows[0]) - 2)
    f = u - i
    g = v - j
    return (1 - f) * ((1 - g) * rows[i][j] + g * rows[i][j + 1]) + f * (
        (1 - g) * rows[i + 1][j] + g * rows[i + 1][j + 1]
    )


def point(d, c, h):
    bank = ground(d, 0)
    # Low roots, fern crowns and decomposing litter follow the scanned
    # crossfall. Above them the woody core retains its own rigid section.
    contact = max(0, min(1, (0.31 - h) / 0.24))
    elevation = bank + contact * (ground(d, c) - bank)
    return A + axis * d + side * c + up * (elevation - A.y + h)


def tube(coords, radii, tone, sides=7):
    path = [point(*p) for p in coords]
    rings = []
    for i, p in enumerate(path):
        tangent = (path[min(i + 1, len(path) - 1)] - path[max(0, i - 1)]).normalized()
        normal = tangent.cross(up if abs(tangent.y) < 0.85 else side).normalized()
        secondary = tangent.cross(normal).normalized()
        rings.append(
            [
                p
                + radii[i]
                * (normal * cos(tau * j / sides) + secondary * sin(tau * j / sides))
                for j in range(sides)
            ]
        )
    for ring_index, (a, b) in enumerate(zip(rings, rings[1:])):
        for j in range(sides):
            n = (j + 1) % sides
            if tone in ("bark", "grey", "scale"):
                u = ring_index / (len(rings) - 1)
                v = u + 1 / (len(rings) - 1)
                uv = [
                    (0.23 + u * 0.26, 0.07 + 0.45 * j / sides),
                    (0.23 + u * 0.26, 0.07 + 0.45 * n / sides),
                    (0.23 + v * 0.26, 0.07 + 0.45 * n / sides),
                    (0.23 + v * 0.26, 0.07 + 0.45 * j / sides),
                ]
            else:
                uv = None
            face([a[j], a[n], b[n], b[j]], tone, uv)
    face(list(reversed(rings[0])), tone)
    face(rings[-1], "tip" if tone in ("bark", "grey", "scale") else tone)


def shoulder(u):
    return (
        0.34
        + 0.115 * u
        + 0.038 * sin(u * 2.7)
        + 0.068 * max((u - 0.73) / 0.27, 0) ** 1.7
    )


def end_offset(angle):
    # The natural break is oblique to the axis. Its brighter split face can be
    # seen broadside; individual ripped fibres extend as uneven fingers.
    return 0.60 * cos(angle) + 0.077 * sin(5 * angle + 0.5) + 0.068 * cos(11 * angle)


def surface(u, a, layer=1, raise_by=0):
    r = shoulder(u)
    long = a + 0.095 * sin(4.2 * u + 0.8) + 0.04 * sin(9 * u + 2 * a)
    ridges = (
        0.029 * sin(13 * long) + 0.012 * sin(23 * long + 0.4) + 0.021 * cos(3 * a + 0.4)
    )
    opening = (
        max(0, 1 - abs(a - 0.64) / 0.32) * max(0, sin((u + 0.04) * math.pi)) ** 1.8
    )
    torn = max(0, (u - 0.82) / 0.18) ** 2
    ragged_root = torn * (
        0.070 * sin(3 * a + 0.19) - 0.100 * max(0, cos(a - 1.96)) ** 3
    )
    radius = (r + ridges - 0.111 * opening + ragged_root) * layer + raise_by
    longitudinal = length * u + end_offset(a) * max(0, 1 - u / 0.20) ** 2 * layer
    longitudinal += torn * (0.06 * sin(3 * a + 1.3) + 0.065 * cos(2 * a - 0.45))
    # Narrow bands of redwood bark flatten where the trunk rests in the duff.
    y = max(-0.047, r - 0.069 + radius * sin(a))
    return point(longitudinal, 0.022 * sin(u * 6) + radius * cos(a), y)


N = 48
stations = [
    0,
    0.027,
    0.067,
    0.118,
    0.175,
    0.31,
    0.39,
    0.48,
    0.57,
    0.66,
    0.75,
    0.83,
    0.9,
    0.95,
    1,
]
for k, (lo, hi) in enumerate(zip(stations, stations[1:])):
    for j in range(N):
        a = tau * j / N
        b = tau * (j + 1) / N
        mid = (a + b) / 2
        u = (lo + hi) / 2
        ridge = sin(
            13 * (mid + 0.095 * sin(4.2 * u + 0.8) + 0.04 * sin(9 * u + 2 * mid))
        )
        tone = "furrow" if ridge < -0.63 else "scale" if ridge > 0.60 else "bark"
        if 0.14 < u < 0.73 and abs(mid - 0.64) < 0.28 * sin(u * math.pi):
            tone = "inside" if abs(mid - 0.64) < 0.085 else "heart"
        if 0.2 < u < 0.63 and 1.68 < mid < 2.1 and (j + k) % 6:
            tone = "grey"
        face(
            [surface(lo, a), surface(lo, b), surface(hi, b), surface(hi, a)],
            tone,
            [
                (lo, 0.015 + 0.723 * j / N),
                (lo, 0.015 + 0.723 * (j + 1) / N),
                (hi, 0.015 + 0.723 * (j + 1) / N),
                (hi, 0.015 + 0.723 * j / N),
            ],
        )

# Exposed end grain. The contours follow the same irregular break as the bark;
# off-centre rings and three radial shakes interrupt the uninterrupted circle.
radii = [
    0.001,
    0.15,
    0.18,
    0.31,
    0.34,
    0.49,
    0.52,
    0.66,
    0.69,
    0.79,
    0.83,
    0.91,
    0.96,
    1,
]
for i, (inside, outside) in enumerate(zip(radii, radii[1:])):
    tone = "ring" if i in (1, 3, 5, 7, 9) else "sapwood" if i >= 10 else "heart"
    for j in range(N):
        a = tau * j / N
        b = tau * (j + 1) / N
        pigment = (
            "inside"
            if (
                j in (5, 6) and outside < 0.82 or j in (26, 37) and 0.34 < inside < 0.96
            )
            else tone
        )
        face(
            [
                surface(0, b, inside),
                surface(0, b, outside),
                surface(0, a, outside),
                surface(0, a, inside),
            ],
            pigment,
        )


# The uprooted end contains soil, woody tissue and the recess left by a torn
# lateral root. An irregular constrained triangulation keeps ridges and tears
# local: no geometry or colour bands radiate from a common hub.
from mathutils.geometry import delaunay_2d_cdt

rng = Random(31)
rim = [surface(1, tau * j / N) for j in range(N)]
soil_base = ground(length, 0)
boundary = [((p - A).dot(side), p.y - soil_base) for p in rim]
socket = [
    (-0.24, 0.46),
    (-0.27, 0.55),
    (-0.21, 0.70),
    (-0.09, 0.76),
    (0.018, 0.71),
    (0.020, 0.60),
    (-0.046, 0.55),
    (-0.092, 0.44),
    (-0.17, 0.40),
]


def inside(p, polygon):
    x, y = p
    result = False
    for i, (a, b) in enumerate(polygon):
        c, d = polygon[i - 1]
        if (b > y) != (d > y) and x < (c - a) * (y - b) / (d - b) + a:
            result = not result
    return result


points = boundary + socket
for i in range(8):
    for j in range(7):
        c = -0.46 + i * 0.13 + rng.uniform(-0.034, 0.034)
        h = 0.04 + j * 0.13 + rng.uniform(-0.025, 0.025)
        if inside((c, h), boundary) and not inside((c, h), socket):
            points.append((c, h))
edge_loops = [list(range(N)), list(range(N, N + len(socket)))]
constraints = [
    (k, loop[(i + 1) % len(loop)]) for loop in edge_loops for i, k in enumerate(loop)
]
uvs, _, tris, original, _, _ = delaunay_2d_cdt(
    [Vector(p) for p in points], constraints, [edge_loops[0]], 1, 1e-6
)


def earth_face(c, h):
    # The soil is a shallow backed mass; the high third has peeled away.
    bump = (
        0.045
        + 0.034 * sin(c * 11 + h * 5)
        + 0.026 * cos(h * 15 - c * 6)
        + 0.021 * sin(c * 7 - h * 11)
    )
    return point(length + bump, c, h)


def soil_uv(c, h):
    return (max(0.015, min(0.985, 0.51 + 0.75 * c)), 0.773 + 0.178 * max(0, min(1, h)))


front = []
for coords, source in zip(uvs, original):
    rim_index = next((index for index in source if index < N), None)
    front.append(rim[rim_index] if rim_index is not None else earth_face(*coords))
for tri in tris:
    mid = sum((uvs[k] for k in tri), Vector((0, 0))) / 3
    if inside(mid, socket):
        continue
    c, h = mid
    pigment = "crownEarth" if h < 0.31 or sin(c * 10 + h * 7) > 0.12 else "crownClay"
    face([front[k] for k in tri], pigment, [soil_uv(*uvs[k]) for k in tri])
# A recessed, lopsided socket with a crumbling lip. The recess stops inside
# the bole rather than opening a view through its opposite side.
back = []
for i, (c, h) in enumerate(socket):
    depth = 0.14 + 0.035 * cos(i * 2.3)
    back.append(
        point(length - depth, -0.13 + 0.65 * (c + 0.13), 0.57 + 0.64 * (h - 0.57))
    )
for i, (c, h) in enumerate(socket):
    j = (i + 1) % len(socket)
    c2, h2 = socket[j]
    face(
        [earth_face(c, h), earth_face(c2, h2), back[j], back[i]],
        "inside",
        [soil_uv(c, h), soil_uv(c2, h2), soil_uv(c2, h2 - 0.07), soil_uv(c, h - 0.07)],
    )
face(back, "darkLoam", [soil_uv(c, h) for c, h in socket])
# Roots sweep individually across the dirt, apart from one another. The
# inner end of each disappears behind the surface instead of crossing it.
for path, width in [
    (
        [
            (4.38, 0.40, 0.56),
            (4.57, 0.30, 0.54),
            (4.54, 0.17, 0.40),
            (4.47, 0.09, 0.31),
        ],
        0.049,
    ),
    (
        [
            (4.37, -0.42, 0.31),
            (4.52, -0.32, 0.24),
            (4.56, -0.21, 0.18),
            (4.48, -0.10, 0.16),
        ],
        0.042,
    ),
    (
        [
            (4.40, 0.24, 0.80),
            (4.52, 0.16, 0.76),
            (4.54, 0.09, 0.69),
            (4.47, 0.07, 0.66),
        ],
        0.035,
    ),
]:
    tube(path, [width, width * 0.84, width * 0.51, width * 0.20], "grey", 5)

# Root sails grow out of the bole and bend in different planes. Each flared
# buttress divides into a returning root and a taper, leaving visible air holes.
roots = [
    (
        [
            (3.39, 0.25, 0.68),
            (3.87, 0.40, 0.83),
            (4.19, 0.51, 1.09),
            (4.43, 0.50, 1.40),
            (4.54, 0.36, 1.53),
        ],
        [0.17, 0.17, 0.115, 0.071, 0.027],
    ),
    (
        [
            (3.60, -0.22, 0.76),
            (4.04, -0.31, 0.93),
            (4.39, -0.43, 1.23),
            (4.55, -0.53, 1.37),
            (4.72, -0.60, 1.30),
        ],
        [0.15, 0.15, 0.105, 0.068, 0.025],
    ),
    (
        [
            (3.72, 0.37, 0.31),
            (4.00, 0.52, 0.39),
            (4.32, 0.64, 0.65),
            (4.54, 0.69, 0.83),
            (4.70, 0.61, 0.88),
        ],
        [0.15, 0.14, 0.105, 0.065, 0.027],
    ),
    (
        [
            (3.77, -0.35, 0.35),
            (4.14, -0.50, 0.53),
            (4.49, -0.60, 0.75),
            (4.7, -0.58, 0.89),
        ],
        [0.15, 0.14, 0.096, 0.032],
    ),
    (
        [
            (3.90, 0.06, 0.79),
            (4.21, 0.02, 1.01),
            (4.39, -0.03, 1.30),
            (4.48, 0.07, 1.51),
            (4.62, 0.12, 1.56),
        ],
        [0.17, 0.16, 0.11, 0.065, 0.026],
    ),
    (
        [
            (3.72, 0.03, 0.19),
            (4.12, 0.05, 0.10),
            (4.38, 0.35, 0.08),
            (4.59, 0.48, 0.005),
        ],
        [0.13, 0.135, 0.082, 0.03],
    ),
]
for i, (coords, widths) in enumerate(roots):
    tube(coords, widths, "grey" if i in (1, 3) else "bark", 9)
for path in [
    [(4.19, 0.51, 1.09), (4.30, 0.60, 1.26), (4.48, 0.63, 1.28)],
    [(4.39, -0.43, 1.23), (4.42, -0.47, 1.43), (4.58, -0.43, 1.49)],
    [(4.32, 0.64, 0.65), (4.49, 0.68, 0.64), (4.65, 0.64, 0.52)],
    [(4.39, -0.03, 1.30), (4.51, -0.12, 1.35), (4.58, -0.19, 1.29)],
]:
    tube(path, [0.061, 0.038, 0.012], "grey", 5)
# Hardened rootlets curl away from the torn fan, thin in silhouette. The
# downward extensions continue into the actual forest floor.
for path in [
    [(4.43, 0.50, 1.4), (4.47, 0.52, 1.49), (4.55, 0.52, 1.49), (4.63, 0.48, 1.44)],
    [
        (4.55, -0.53, 1.37),
        (4.57, -0.58, 1.48),
        (4.64, -0.59, 1.56),
        (4.72, -0.55, 1.55),
    ],
    [(4.48, 0.07, 1.51), (4.54, 0.03, 1.60), (4.60, 0.02, 1.59), (4.65, -0.01, 1.54)],
    [(4.32, 0.64, 0.65), (4.39, 0.71, 0.50), (4.48, 0.66, 0.39), (4.52, 0.60, 0.32)],
    [(4.01, 0.49, 0.37), (4.15, 0.61, 0.20), (4.27, 0.66, 0.11), (4.41, 0.64, -0.024)],
    [(3.78, 0.31, 0.29), (3.62, 0.49, 0.15), (3.44, 0.53, 0.085), (3.26, 0.63, -0.023)],
    [
        (4.13, -0.48, 0.51),
        (4.34, -0.63, 0.29),
        (4.46, -0.66, 0.16),
        (4.60, -0.59, -0.020),
    ],
]:
    tube(path, [0.054, 0.035, 0.021, 0.009], "grey", 6)
# Two bark-fringed branch sockets break the broad face of the bole.
tube(
    [(1.17, 0.24, 0.52), (1.09, 0.33, 0.59), (0.99, 0.40, 0.62), (0.94, 0.42, 0.67)],
    [0.115, 0.078, 0.05, 0.036],
    "bark",
    9,
)
tube(
    [(3.43, 0.32, 0.68), (3.49, 0.40, 0.79), (3.61, 0.42, 0.87)],
    [0.12, 0.066, 0.042],
    "grey",
    8,
)
# Broken cambium curls back from a split and shows the red undersurface.
for i in range(3):
    a = 0.30 + i * 0.14
    p = surface(0.09 + i * 0.045, a)
    q = surface(0.20 + i * 0.028, a + 0.05)
    tip = q + side * (0.055 + 0.022 * i) + up * (0.075 + 0.018 * i) - axis * 0.15
    face([p, q, tip], "sapwood")
    face([p, tip, p + up * 0.028], "ring")

# Moss settles on the dorsal seam. A few shelves at two bark fissures share
# one opaque material batch with the wood.
for off, count in [(0.29, 9), (0.59, 7)]:
    for k in range(count):
        u = off + k * 0.018
        w = 0.17 + 0.082 * sin(k * 1.3)
        a = 1.37 + 0.13 * sin(k * 0.7)
        face(
            [
                surface(u, a, 0.999, 0.014),
                surface(u, a + w, 1, 0.017),
                surface(u + 0.023, a + w * 0.73, 1, 0.020),
                surface(u + 0.023, a - 0.07, 1, 0.016),
            ],
            "moss" if k % 3 else "mossTip",
        )
for d, c, h, sz in [
    (1.25, 0.33, 0.35, 0.18),
    (1.41, 0.39, 0.48, 0.14),
    (1.57, 0.39, 0.39, 0.12),
    (3.03, 0.43, 0.47, 0.14),
]:
    base = point(d, c, h)
    rims = []
    for r, y in [(0, 0.038), (0.43, 0.047), (0.78, 0.022), (1, 0), (0.93, -0.024)]:
        rims.append(
            [
                base
                + axis * (sz * r * cos(j * math.pi / 12))
                + side * (sz * r * 0.80 * sin(j * math.pi / 12))
                + up * (y - 0.012 * r * cos(j * 1.18))
                for j in range(13)
            ]
        )
    for i, (first, second) in enumerate(zip(rims, rims[1:])):
        for u in range(12):
            face(
                [first[u], first[u + 1], second[u + 1], second[u]],
                ["bracket", "heart", "ring", "pores"][i],
            )

# The decaying bark bed follows the grade, disappearing below the wood and
# widening around the root toes. Irregular chips collect in its shaded edge.
rng = Random(4127)
for sign in [-1, 1]:
    sections = []
    for i in range(23):
        t = i / 22
        d = 0.04 + 4.45 * t
        spread = (0.34 + 0.19 * t + 0.12 * rng.random()) * (
            0.55 + 0.45 * sin(t * math.pi) ** 0.4
        )
        sections.append(
            (
                point(d, sign * 0.14, -0.008),
                point(d, sign * spread, 0.015 + rng.random() * 0.018),
            )
        )
    for i, (one, two) in enumerate(zip(sections, sections[1:])):
        face([one[0], two[0], two[1], one[1]], "duff" if i % 4 else "humus")
for i in range(31):
    d = rng.uniform(0.16, 4.27)
    c = (0.38 + 0.22 * rng.random()) * (1 if rng.random() > 0.25 else -1)
    h = 0.029 + rng.random() * 0.024
    span = rng.uniform(0.055, 0.19)
    w = rng.uniform(0.017, 0.049)
    face(
        [
            point(d - span, c, h),
            point(d + 0.026, c + w, h + 0.026),
            point(d + span, c + 0.018, h),
            point(d, c - w, h - 0.008),
        ],
        "litter" if i % 3 else "scale",
    )
# The asymmetrical fern rises from the humus with folded featherlike pinnae.
for d, c, angle in [(1.12, 0.50, -0.3), (2.42, 0.46, 0.34), (3.97, 0.49, 0.21)]:
    for frond in range(5):
        a = frond * 2.11 + angle
        du = 0.33 * cos(a)
        dc = 0.19 * sin(a)
        H = 0.18 + 0.052 * (frond % 3)

        def fern_pt(t):
            return point(d + du * t, c + dc * t, 0.014 + H * sin(t * 2.24))

        for j in range(1, 9):
            v = j / 10
            p = fern_pt(v)
            tip = fern_pt(v + 0.115)
            width = 0.061 * sin(v * math.pi) ** 0.72
            across = axis * (-sin(a)) + side * cos(a)
            for sign in [-1, 1]:
                end = p + across * (sign * width) + (tip - p) * 0.43 + up * 0.022
                middle = (
                    p + (tip - p) * 0.35 + across * (sign * width * 0.25) + up * 0.016
                )
                face([p, middle, end], "fern")
                face([middle, tip, end], "midrib")
        tube(
            [
                (d, c, 0.004),
                (d + du * 0.46, c + dc * 0.46, 0.014 + H * sin(0.46 * 2.24)),
                (d + du, c + dc, 0.014 + H * sin(2.24)),
            ],
            [0.009, 0.006, 0.002],
            "fern",
            4,
        )
# A single shade-grown seedling has a leaning leader and drooping boughs, each
# opening into separate flat, feathered sprays, rather than stacked cone rings.
d, c, h = 2.87, 0.08, 0.83
tube(
    [
        (d, c, h),
        (d + 0.03, c, h + 0.24),
        (d + 0.016, c - 0.045, h + 0.48),
        (d + 0.089, c - 0.07, h + 0.81),
        (d + 0.21, c - 0.044, h + 1.07),
        (d + 0.26, c - 0.047, h + 1.031),
    ],
    [0.034, 0.029, 0.020, 0.013, 0.007, 0.003],
    "grey",
    7,
)
for k in range(16):
    v = 0.18 + 0.047 * k
    a = 2.4 * k + 0.35
    dx, dz = cos(a), sin(a)
    reach = (0.45 - 0.34 * v) * (0.78 + 0.24 * sin(a * 2.3))
    shift = 0.13 * v * v
    start = point(d + shift, c - 0.046 * v, h + v)

    def branch_pt(t):
        return (
            start
            + axis * (dx * reach * t)
            + side * (dz * reach * t)
            + up * (0.047 * sin(t * math.pi) - 0.034 * t)
        )

    lateral = axis * (-dz) + side * dx
    for j in range(9):
        t = j / 10
        node = branch_pt(t)
        tip = branch_pt(t + 0.13)
        width = (0.034 + 0.028 * (1 - v)) * sin((t + 0.07) * math.pi) ** 0.65
        for sign in [-1, 1]:
            end = node + lateral * (sign * width) + (tip - node) * 0.52 - up * 0.015
            ridge = node + (tip - node) * 0.22 + up * 0.007
            face([node, ridge, end], "needle" if (j + k) % 3 else "pine")
            face([ridge, tip, end], "bud" if j > 6 else "needle")
bpy.ops.wm.read_factory_settings(use_empty=True)
mesh = bpy.data.meshes.new("Weathered redwood, roots and regrowth")
mesh.from_pydata(vertices, [], faces)
mesh.update()
uv_layer = mesh.uv_layers.new(name="Bark fibre")
for poly, coords in zip(mesh.polygons, face_uv):
    for index, uv in zip(poly.loop_indices, coords):
        uv_layer.data[index].uv = uv
obj = bpy.data.objects.new("Trail_NurseLog", mesh)
bpy.context.collection.objects.link(obj)
material = bpy.data.materials.new("Coastal wood and regrowth")
material.use_nodes = True
material.diffuse_color = (1, 1, 1, 1)
nodes = material.node_tree.nodes
shader = nodes.get("Principled BSDF")
shader.inputs["Roughness"].default_value = 0.94
attr = nodes.new("ShaderNodeVertexColor")
attr.layer_name = "Pigment"
albedo = nodes.new("ShaderNodeTexImage")
albedo.image = bpy.data.images.load(sys.argv[sys.argv.index("--") + 2])
albedo.image.pack()
blend = nodes.new("ShaderNodeMixRGB")
blend.blend_type = "MULTIPLY"
blend.inputs[0].default_value = 1
material.node_tree.links.new(attr.outputs["Color"], blend.inputs[1])
material.node_tree.links.new(albedo.outputs["Color"], blend.inputs[2])
material.node_tree.links.new(blend.outputs["Color"], shader.inputs["Base Color"])
mesh.materials.append(material)
color = mesh.color_attributes.new(name="Pigment", type="BYTE_COLOR", domain="CORNER")
for poly, tone in zip(mesh.polygons, tones):
    hx = colors[tone]
    swatch = tuple(int(hx[k : k + 2], 16) / 255 for k in [0, 2, 4]) + (1,)
    for i in poly.loop_indices:
        color.data[i].color_srgb = swatch
bpy.ops.export_scene.gltf(
    filepath=sys.argv[sys.argv.index("--") + 1],
    export_format="GLB",
    export_yup=True,
    export_vertex_color="ACTIVE",
    export_materials="EXPORT",
    export_cameras=False,
    export_lights=False,
)
