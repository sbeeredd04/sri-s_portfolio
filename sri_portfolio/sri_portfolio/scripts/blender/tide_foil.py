"""Blender export for the six-seat Tideglass passenger hydrofoil.

Run blender -b --python scripts/blender/tide_foil.py from the application.
Build in metres using the survey axes. +Z is the bow, y=0 is sea level.
"""

from math import copysign, sin, cos, tau
from pathlib import Path

import bpy
from mathutils import Vector as V

app = Path(__file__).resolve().parents[2]
bpy.ops.wm.read_factory_settings(use_empty=True)


class Surface:
    def __init__(self, name, rgb, metal, rough, coat=0, emit=None, alpha=1):
        self.name = name
        self.positions = []
        self.faces = []
        self.material = bpy.data.materials.new(name)
        self.material.use_nodes = True
        bs = self.material.node_tree.nodes.get("Principled BSDF")
        bs.inputs["Base Color"].default_value = (*rgb, 1)
        bs.inputs["Metallic"].default_value = metal
        bs.inputs["Roughness"].default_value = rough
        bs.inputs["Coat Weight"].default_value = coat
        bs.inputs["Coat Roughness"].default_value = 0.115
        if emit:
            bs.inputs["Emission Color"].default_value = (*emit, 1)
            bs.inputs["Emission Strength"].default_value = 3.2
        self.material.use_backface_culling = True
        if alpha < 1:
            self.material.surface_render_method = "BLENDED"
            bs.inputs["Alpha"].default_value = alpha

    def loft(self, rows, closed=True, cap=True):
        ids = []
        for row in rows:
            ids.append(list(range(len(self.positions), len(self.positions) + len(row))))
            self.positions.extend(row)
        for a, b in zip(ids, ids[1:]):
            for i in range(len(a) - 1 + int(closed)):
                k = (i + 1) % len(a)
                self.faces.append((a[i], a[k], b[k], b[i]))
        if cap:
            self.faces.extend([ids[0][::-1], ids[-1]])

    def tube(self, points, r, segments=6):
        pts = [V(p) for p in points]
        axis = (pts[1] - pts[0]).orthogonal().normalized()
        rows = []
        for i, p in enumerate(pts):
            f = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
            b = f.cross(axis).normalized()
            axis = b.cross(f)
            rows.append(
                [
                    p
                    + r * (axis * cos(j * tau / segments) + b * sin(j * tau / segments))
                    for j in range(segments)
                ]
            )
        self.loft(rows)

    def finish(self):
        mesh = bpy.data.meshes.new(self.name)
        mesh.from_pydata([(x, -z, y) for x, y, z in self.positions], [], self.faces)
        mesh.update()
        mesh.materials.append(self.material)
        for poly in mesh.polygons:
            poly.use_smooth = True
        mesh.set_sharp_from_angle(angle=0.94)
        bpy.context.scene.collection.objects.link(bpy.data.objects.new(self.name, mesh))


shell = Surface("Iridescent ceramic", (0.88, 0.846, 0.745), 0.36, 0.223, 0.91)
carbon = Surface("Indigo keel", (0.027, 0.042, 0.052), 0.51, 0.264, 0.55)
trim = Surface("Satin bronze", (0.66, 0.34, 0.14), 0.79, 0.27, 0.34)
seat = Surface(
    "Saddle leather", (0.372, 0.137, 0.054), 0.03, 0.54, 0.2, emit=(0.098, 0.038, 0.007)
)
glass = Surface(
    "Smoked panoramic glass", (0.052, 0.168, 0.215), 0.27, 0.104, 0.88, alpha=0.49
)
gold = Surface("Cabin glow", (1, 0.61, 0.29), 0.02, 0.25, emit=(1, 0.51, 0.156))
tail = Surface(
    "Coral tail lights", (0.84, 0.036, 0.012), 0.02, 0.34, emit=(1, 0.046, 0.017)
)
layers = [shell, carbon, trim, seat, glass, gold, tail]

# Following the rising chine, the upper and lower shells share a narrow
# burnished belt. Rounded transom, long foredeck and raked, fine entry.
stations = [
    (-3.84, 0.087, 0.84, 0.14),
    (-3.80, 0.68, 0.86, 0.16),
    (-3.71, 1.005, 0.88, 0.19),
    (-3.46, 1.24, 0.89, 0.21),
    (-3.1, 1.379, 0.90, 0.235),
    (-2.5, 1.477, 0.90, 0.239),
    (-1.7, 1.54, 0.91, 0.238),
    (-0.7, 1.56, 0.92, 0.24),
    (0.48, 1.55, 0.934, 0.249),
    (1.45, 1.506, 0.948, 0.249),
    (2.19, 1.391, 0.965, 0.241),
    (2.72, 1.208, 0.98, 0.224),
    (3.20, 0.93, 1.014, 0.193),
    (3.57, 0.603, 1.063, 0.159),
    (3.85, 0.26, 1.106, 0.123),
    (3.96, 0.088, 1.134, 0.081),
    (3.98, 0.021, 1.14, 0.054),
]
upper = []
lower = []
for z, w, y, h in stations:
    curvature = min(1, w / 1.22)
    half = [
        (0, y + h + 0.12 * curvature),
        (0.41, y + h + 0.11 * curvature),
        (0.65, y + h + 0.08 * curvature),
        (0.88, y + 0.84 * h),
        (0.968, y + 0.49 * h),
        (0.998, y + 0.15 * h),
        (1, y),
    ]
    upper.append(
        [(x * w, q, z) for x, q in reversed(half)]
        + [(-x * w, q, z) for x, q in half[1:]]
    )
    belly = [
        (0, y - 0.62 * curvature),
        (0.38, y - 0.583 * curvature),
        (0.68, y - 0.44 * curvature),
        (0.846, y - 0.282 * curvature),
        (0.961, y - 0.111 * curvature),
        (1, y),
    ]
    lower.append(
        [(-x * w, q, z) for x, q in reversed(belly)]
        + [(x * w, q, z) for x, q in belly[1:]]
    )
shell.loft(upper)
carbon.loft(lower)


# Project every seam and vent onto the curved deck, using the same
# longitudinal sections as the hull so the trim never floats clear.
def deck(x, z):
    for low, high in zip(upper, upper[1:]):
        if low[0][2] <= z <= high[0][2]:
            t = (z - low[0][2]) / (high[0][2] - low[0][2])
            cross = [V(a).lerp(V(b), t) for a, b in zip(low, high)]
            for a, b in zip(cross, cross[1:]):
                if b.x <= x <= a.x:
                    return x, a.y + (b.y - a.y) * (x - a.x) / (b.x - a.x) + 0.003, z
    raise ValueError((x, z))


for d in [-1, 1]:
    trim.tube([(d * w, y + 0.002, z) for z, w, y, h in stations], 0.021)
    shell.tube(
        [
            (d * 0.821 * w, y - 0.305 * min(1, w / 1.22), z)
            for z, w, y, h in stations[3:-3]
        ],
        0.027,
    )
    gold.tube([(d * w, y + 0.038, z) for z, w, y, h in stations[-6:-1]], 0.021)
    tail.tube([(d * w, y + 0.038, z) for z, w, y, h in stations[1:6]], 0.023)
    # Vented motor intakes and rear louvres.
    for j in range(6):
        z = -3.432 + j * 0.086
        carbon.tube(
            [
                deck(d * x, z - k)
                for x, k in [
                    (0.409, 0),
                    (0.561, 0),
                    (0.708, 0.006),
                    (0.836, 0.029),
                    (0.884, 0.058),
                ]
            ],
            0.024,
            5,
        )
    for j in range(3):
        carbon.tube(
            [
                deck(d * (1.5 - 0.082 * t), 0.15 + j * 0.127 - 0.114 * t)
                for t in [0, 0.25, 0.5, 0.75, 1]
            ],
            0.016,
        )


def signed(x, n):
    return copysign(abs(x) ** n, x)


def ring(y, rx, rz, cz, off=0, count=40, n=0.676):
    return [
        (
            off + rx * signed(cos(tau * j / count), n),
            y,
            cz - rz * signed(sin(tau * j / count), n),
        )
        for j in range(count)
    ]


# Panoramic windscreen with continuous seals, separate A/B pillars and a
# deep rolled roof rim following the sweep into the bow.
canopy = [
    (1.225, 1.212, 2.424, -0.32),
    (1.34, 1.198, 2.36, -0.331),
    (1.546, 1.153, 2.133, -0.35),
    (1.768, 1.082, 1.844, -0.366),
    (1.958, 0.978, 1.508, -0.392),
    (2.05, 0.887, 1.307, -0.411),
]
glass.loft([ring(*q) for q in canopy], True, False)
carbon.loft(
    [
        ring(1.204, 1.254, 2.463, -0.32),
        ring(1.306, 1.231, 2.446, -0.32),
        ring(1.347, 1.207, 2.37, -0.331),
    ]
)
shell.loft(
    [
        ring(2.014, 0.944, 1.412, -0.411),
        ring(2.078, 0.912, 1.35, -0.411),
        ring(2.137, 0.805, 1.194, -0.41),
        ring(2.175, 0.54, 0.84, -0.41),
        ring(2.191, 0.217, 0.365, -0.41),
    ]
)
for j in [3, 8, 12, 17, 23, 26, 30, 34, 37]:
    arc = [ring(*q)[j] for q in canopy]
    carbon.tube(arc, 0.029 if j != 30 else 0.017)
    if j in [3, 17, 23, 37]:
        trim.tube([(x * 1.025, y, z) for x, y, z in arc], 0.011, 5)
for y, rx, rz, cz in [canopy[1], canopy[-1]]:
    loop = ring(y, rx, rz, cz)
    trim.tube(loop + loop[:1], 0.022)
for d in [-1, 1]:
    gold.tube(
        [
            (d * 0.807, 1.992, -1.263),
            (d * 0.841, 1.992, -0.52),
            (d * 0.833, 1.992, 0.46),
        ],
        0.023,
    )
    shell.tube([deck(d * 1.287, z) for z in [-1.27, -0.95, -0.32, 0.29, 0.64]], 0.014)
    # Seat backs, bolsters, adjustable headrests and pull rails.
    for j in range(3):
        z = -1.464 + j * 1.067
        x = d * 0.488
        seat.loft(
            [
                ring(y, w, b, z + s, x, 12, 0.559)
                for y, w, b, s in [
                    (1.277, 0.262, 0.11, 0),
                    (1.466, 0.325, 0.132, -0.036),
                    (1.666, 0.287, 0.104, -0.122),
                    (1.719, 0.232, 0.082, -0.134),
                ]
            ]
        )
        carbon.loft(
            [ring(y, 0.229, 0.08, z - 0.144, x, 12, 0.581) for y in [1.695, 1.776]]
        )
        seat.loft(
            [
                ring(y, w, b, z - 0.148, x, 12, 0.505)
                for y, w, b in [
                    (1.746, 0.193, 0.09),
                    (1.829, 0.216, 0.087),
                    (1.855, 0.17, 0.066),
                ]
            ]
        )
        trim.tube(
            [
                (x + k, y, z - 0.24)
                for k, y in [
                    (-0.211, 1.542),
                    (-0.189, 1.613),
                    (0.189, 1.613),
                    (0.211, 1.542),
                ]
            ],
            0.014,
            5,
        )
    carbon.tube(
        [(d * 0.684, 1.356, 1.351), (d * 0.39, 1.439, 1.294), (0, 1.43, 1.265)],
        0.097,
        8,
    )
    gold.tube([(d * 0.64, 1.389, 1.238), (d * 0.382, 1.444, 1.188)], 0.016)
    # Machinery access seams converge towards the forward coaming.
    trim.tube(
        [
            deck(d * x, z)
            for x, z in [
                (0.868, 1.694),
                (0.771, 1.966),
                (0.584, 2.36),
                (0.427, 2.70),
                (0.245, 3.18),
            ]
        ],
        0.009,
        5,
    )
    gold.tube([(d * 0.993, 1.357, z) for z in [-1.49, -1.19, -0.42, 0.86]], 0.015, 5)

# Dark inset solar panel with a rolled edge on top of the saloon.
carbon.loft(
    [
        ring(2.143, 0.688, 1.04, -0.41),
        ring(2.184, 0.634, 0.979, -0.41),
        ring(2.207, 0.454, 0.725, -0.41),
        ring(2.215, 0.237, 0.42, -0.41),
    ]
)
gold.tube([(-0.331, 2.173, -1.414), (0, 2.184, -1.438), (0.331, 2.173, -1.414)], 0.018)

# The three struts meet two cambered underwater wings. Their swept,
# foil-shaped sections are lofted from narrow trailing edges.
for center, spread in [(-2.37, 0.98), (2.21, 0)]:
    for side in [-1, 1] if spread else [0]:
        rows = []
        for y, w, chord, s, drift in [
            (-0.84, 0.07, 0.24, -0.312, 0.123),
            (-0.72, 0.071, 0.226, -0.287, 0.114),
            (0.018, 0.073, 0.198, -0.141, 0.076),
            (0.51, 0.112, 0.273, 0, 0),
            (0.817, 0.16, 0.329, 0.051, 0),
        ]:
            rows.append(
                [
                    (
                        side * (spread + drift) + w * (0.89 + 0.11 * cos(t)) * cos(t),
                        y,
                        center + s - chord * sin(t),
                    )
                    for t in [tau * j / 10 for j in range(10)]
                ]
            )
        carbon.loft(rows)
        shell.loft(
            [
                [
                    (
                        x * 1.004 + 0.007 * cos(tau * j / 10),
                        y,
                        z - 0.017 * sin(tau * j / 10),
                    )
                    for j, (x, y, z) in enumerate(r)
                ]
                for r in rows[1:4]
            ]
        )
    wing = []
    for x in [-1.78, -1.66, -1.30, -0.85, 0, 0.85, 1.3, 1.66, 1.78]:
        t = abs(x) / 1.8
        wing.append(
            [
                (
                    x,
                    -0.785
                    + 0.118 * t * t
                    + 0.045 * (1 - 0.58 * t * t) * cos(j * tau / 10),
                    center
                    - 0.267
                    - 0.18 * t * t
                    + 0.281 * (1 - 0.81 * t * t) * sin(j * tau / 10),
                )
                for j in range(10)
            ]
        )
    carbon.loft(wing)

for material in layers:
    material.finish()
target = app / "public/tide/foil.glb"
bpy.ops.export_scene.gltf(
    filepath=str(target),
    export_format="GLB",
    export_yup=True,
    export_animations=False,
    export_materials="EXPORT",
)
print(target.name, target.stat().st_size)
