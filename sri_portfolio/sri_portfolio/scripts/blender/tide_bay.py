"""Tideglass terrain, sea stacks and boats. Run using Blender in background mode.

All authoring uses the same right-handed metre frame as the public walking
surface. Islands grow in local coordinates, then join common material batches.
"""

import json
import subprocess
import tempfile
import sys
from math import atan2, cos, exp, hypot, pi, sin, sqrt, tau
from pathlib import Path
from random import Random

import bpy
import numpy as np
from mathutils import Vector as V
from mathutils.bvhtree import BVHTree

sys.path.insert(0, str(Path(__file__).parent))
from tide_botany import leaf_atlas

app = Path(__file__).resolve().parents[2]
survey = json.loads(
    subprocess.check_output(
        [
            "node",
            "--input-type=module",
            "-e",
            "import {islands,bridges} from './app/lib/tide-survey.mjs';"
            "import {footprint} from './app/lib/tide-places.mjs';"
            "import {localEaves} from './app/lib/line-precipitation.mjs';"
            "import {moorings,towerLights} from './app/lib/tide-moorings.mjs';"
            "console.log(JSON.stringify({islands,bridges,footprint,moorings,towerLights,localEaves}))",
        ],
        cwd=app,
    )
)
rng = Random(5904)
u = rng.uniform
pick = rng.choice
up = V((0, 1, 0))
bpy.ops.wm.read_factory_settings(use_empty=True)


def tone(rgb, f):
    return tuple(v * f for v in rgb)


def mix(a, b, s):
    return tuple(x + (y - x) * s for x, y in zip(a, b))


def linear(rgb):
    return [min(1, max(0, c / 255)) ** 2.2 for c in rgb] + [1]


class Batch:
    def __init__(self, name, smooth=False, emit=None, metal=0.04):
        self.p = []
        self.c = []
        self.f = []
        self.uv = []
        self.name = name
        self.smooth = smooth
        self.emit = emit
        self.metal = metal

    def vert(self, p, c):
        self.p.append(V(p))
        self.c.append(c)
        return len(self.p) - 1

    def face(self, *idx):
        self.f.append(idx)

    def sheet(self, rows, close=False, flip=False):
        for a, b in zip(rows, rows[1:]):
            for i in range(len(a) - 1 + close):
                j = (i + 1) % len(a)
                q = (a[i], a[j], b[j], b[i])
                self.f.append(q[::-1] if flip else q)

    def box(self, x, y, z, sx, sy, sz, c):
        rows = []
        for dy, k in [(-0.5, 0.83), (0.5, 1)]:
            rows.append(
                [
                    self.vert(
                        (x + dx * sx / 2, y + dy * sy, z + dz * sz / 2), tone(c, k)
                    )
                    for dx, dz in [(-1, -1), (-1, 1), (1, 1), (1, -1)]
                ]
            )
        self.sheet(rows, True)
        self.face(*rows[0][::-1])
        self.face(*rows[1])

    def pipe(self, points, r, c, n=6):
        pts = list(map(V, points))
        rows = []
        tangent = (pts[1] - pts[0]).normalized()
        axis = tangent.orthogonal().normalized()
        for i, p in enumerate(pts):
            t = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
            v = t.cross(axis).normalized()
            axis = v.cross(t)
            rad = r[i] if isinstance(r, list) else r
            rows.append(
                [
                    self.vert(
                        p + rad * (axis * cos(tau * j / n) + v * sin(tau * j / n)), c
                    )
                    for j in range(n)
                ]
            )
        self.sheet(rows, True)
        self.face(*rows[0][::-1])
        self.face(*rows[-1])

    def make(self, tree, texture):
        mesh = bpy.data.meshes.new(self.name)
        mesh.from_pydata([(x, -z, y) for x, y, z in self.p], [], self.f)
        if self.smooth:
            mesh.polygons.foreach_set(
                "use_smooth", np.ones(len(mesh.polygons), dtype=bool)
            )
        mesh.update()
        mat = bpy.data.materials.new(self.name)
        mat.use_nodes = True
        mat.use_backface_culling = self not in (sedge, canvas, leaves, woods)
        nodes = mat.node_tree.nodes
        bs = nodes.get("Principled BSDF")
        bs.inputs["Metallic"].default_value = self.metal
        bs.inputs["Roughness"].default_value = 0.88 - 0.53 * self.metal
        bs.inputs["Base Color"].default_value = (1, 1, 1, 1)
        if self.emit:
            bs.inputs["Emission Color"].default_value = (*self.emit, 1)
            bs.inputs["Emission Strength"].default_value = 3.25
        if self in (leaves, sedge, woods):
            tex = nodes.new("ShaderNodeTexImage")
            tex.image = (
                leaf_atlas(conifer=True)
                if self == leaves
                else texture[2]
                if self == sedge
                else texture[3]
            )
            tex.image.pack()
            mat.node_tree.links.new(tex.outputs["Color"], bs.inputs["Base Color"])
            mask = nodes.new("ShaderNodeMath")
            mask.operation = "GREATER_THAN"
            mask.inputs[1].default_value = 0.25 if self is leaves else 0.34
            mat.node_tree.links.new(tex.outputs["Alpha"], mask.inputs[0])
            mat.node_tree.links.new(mask.outputs[0], bs.inputs["Alpha"])
            uv = mesh.uv_layers.new(name="Sprays")
            for i, loop in enumerate(mesh.loops):
                uv.data[i].uv = self.uv[loop.vertex_index]
        if self is wood:
            # Longitude follows the actual branch rather than world up.
            bark = nodes.new("ShaderNodeTexImage")
            bark.image = bpy.data.images.load(
                str(app / "public/station-materials/redwood-bark/color.webp")
            )
            bark.image.scale(256, 256)
            mat.node_tree.links.new(bark.outputs["Color"], bs.inputs["Base Color"])
            uv = mesh.uv_layers.new(name="Cambium")
            for i, loop in enumerate(mesh.loops):
                uv.data[i].uv = self.uv[loop.vertex_index]
        if self is towers:
            tex = nodes.new("ShaderNodeTexImage")
            tex.image = texture[4]
            mat.node_tree.links.new(tex.outputs["Color"], bs.inputs["Base Color"])
            bs.inputs["Roughness"].default_value = 0.285
            uv = mesh.uv_layers.new(name="Market Street")
            for i, loop in enumerate(mesh.loops):
                uv.data[i].uv = glazing_uv.get(loop.vertex_index, (0.002, 0.002))
        if self in (rock, shore, mainland, seawall):
            tex = nodes.new("ShaderNodeTexImage")
            tex.image = texture[5 if self is seawall else 0]
            normal = nodes.new("ShaderNodeNormalMap")
            normal.inputs["Strength"].default_value = 0.73
            bump = nodes.new("ShaderNodeTexImage")
            bump.image = texture[6 if self is seawall else 1]
            mat.node_tree.links.new(bump.outputs["Color"], normal.inputs["Color"])
            mat.node_tree.links.new(normal.outputs["Normal"], bs.inputs["Normal"])
            mat.node_tree.links.new(tex.outputs["Color"], bs.inputs["Base Color"])
            uv = mesh.uv_layers.new(name="Quartz")
            for poly in mesh.polygons:
                normal = poly.normal
                a, b = [(1, 2), (0, 2), (0, 1)][
                    max(range(3), key=lambda j: abs(normal[j]))
                ]
                if self is shore:
                    # Unwrap around the centre of headland(). Keep each face
                    # on one side of the azimuth seam so filtering stays local.
                    polar = atan2(poly.center.x - RIDGE_X, -poly.center.y - RIDGE_Z)
                for i in poly.loop_indices:
                    p = mesh.vertices[mesh.loops[i].vertex_index].co
                    if self is seawall:
                        # The bedding stays level as the quay bends. Unwrap
                        # the returns and the paving separately from the face.
                        s, t = self.uv[mesh.loops[i].vertex_index]
                        if abs(normal.z) > 0.7:
                            t = (quay(p.x) + p.y + 10) / 16
                        elif abs(normal.x) > 0.9:
                            s = (p.y + 4) / 64
                        uv.data[i].uv = s, t
                    elif self is shore:
                        xx, zz = p.x - RIDGE_X, -p.y - RIDGE_Z
                        radius = hypot(xx, zz)
                        angle = atan2(xx, zz)
                        angle -= tau * round((angle - polar) / tau)
                        uv.data[i].uv = (
                            angle * 100 / tau,
                            p.z * 0.077 + radius * 0.059,
                        )
                    elif self is mainland:
                        uv.data[i].uv = (
                            p.x * 0.075 + p.z * 0.021,
                            p.y * 0.075 + p.z * 0.038,
                        )
                    else:
                        uv.data[i].uv = (p[a] * 0.287, p[b] * 0.287 + p[a] * 0.055)
        mesh.materials.append(mat)
        colors = mesh.color_attributes.new(
            name="Ambient", type="BYTE_COLOR", domain="POINT"
        )
        # Bake local occlusion against the final crags and cypress wood.
        for i, (p, c) in enumerate(zip(self.p, self.c)):
            if tree and p.y > -5.4:
                amount = 0
                for d in rays:
                    dist = tree.ray_cast(p + d * 0.025, d, 1.65)[3]
                    if dist is not None:
                        amount += 1.0 - dist / 1.65
                c = tone(c, 1.0 - 0.42 * amount / len(rays))
            colors.data[i].color = linear(c)
        mesh.color_attributes.active_color = colors
        mesh.color_attributes.render_color_index = 0
        obj = bpy.data.objects.new(self.name, mesh)
        bpy.context.scene.collection.objects.link(obj)
        print(self.name, len(mesh.polygons), flush=True)


rock = Batch("Salt fractured granite")
sedge = Batch("Silky shore sedge", True)
leaves = Batch("Gale shaped sprays", True)
wood = Batch("Wind trained cypresses", True)
city = Batch("Bridge foundations")
iron = Batch("Vermilion span", metal=0.24)
gold = Batch("Amber windows", emit=(1, 0.43, 0.094))

shore = Batch("Far ridges", True)
woods = Batch("Wooded ridgelines", True)
village = Batch("Hillside houses")
panes = Batch("Hillside windows", emit=(1, 0.51, 0.19))
highway = Batch("Coastal highway")
stone = (120, 114, 109)
moss = (106, 109, 67)
cedar = (105, 77, 59)
needle = (109, 150, 109)
dark = (51, 56, 63)
shell = (222, 210, 180)


# Larger fractured outcrops support the ends of the distant span.
def crag(batch, x, y, z, rx, h, rz, c, n=7, tilt=0):
    rows = []
    start = u(-0.5, 0.5)
    offsets = [u(0.74, 1.23) for _ in range(n)]
    lean = u(-0.3, 0.3)
    for height, f, k in [
        (0, 0.92, 0.58),
        (0.48, 1, 0.83),
        (0.82, 0.79, 1),
        (0.97, 0.43, 1.09),
    ]:
        row = []
        for j in range(n):
            a = start + tau * j / n
            s = f * offsets[j] * u(0.87, 1.15)
            vx = rx * (cos(a) * s + height * lean)
            vy = h * (height + u(-0.09, 0.047)) + vx * tilt
            row.append(
                batch.vert(
                    (x + vx, y + vy, z - rz * sin(a) * s), tone(c, k * u(0.88, 1.09))
                )
            )
        rows.append(row)
    batch.sheet(rows, True)
    batch.face(*rows[-1])


def terrain_level(tree, x, z):
    point = tree.ray_cast(V((x, 80, z)), -up, 100)[0]
    if point is None:
        raise ValueError(f"No surface at {x}, {z}")
    return point.y


def spray(p, axis, side, c, cell):
    # Each curved bough carries a separate scale spray from the cypress atlas.
    # The midrib rises towards the sun while its margins fold downwards.
    rows = []
    for t in [0, 0.49, 1]:
        row = []
        for k in [-1, 0, 1]:
            arch = axis.length * (0.15 * sin(t * pi) - 0.065 * t * t)
            droop = side.length * abs(k) * (0.12 + 0.23 * t)
            at = p + axis * t + side * k * (0.73 + 0.26 * t) + up * (arch - droop)
            leaves.uv.append(
                (
                    (cell % 3 + 0.5 + 0.49 * k) / 3,
                    (cell // 3 + 0.002 + 0.996 * t) * 0.5,
                )
            )
            row.append(leaves.vert(at, tone(c, 0.73 + t * 0.57)))
        rows.append(row)
    leaves.sheet(rows)


foundation = survey["footprint"]
core_pads = [foundation, [-12, 12, 8, 13.5], [-20, 20, 9, 13], [-2.5, 2.5, 13.5, 23]]
palette = [
    (142, 135, 132),
    (117, 124, 132),
    (152, 144, 126),
    (169, 154, 131),
    (109, 112, 114),
]
species = {
    "home": [
        (15.01, 3.25, 10.7, 0.48),
        (-9, -13.62, 7.7, -0.84),
        (8.46, -13.52, 6.85, 0.81),
    ],
    "foundry": [(-14.78, -4.1, 8.73, -0.57), (11.67, -11.85, 5.31, 0.71)],
    "after-hours": [
        (15.01, -0.37, 12.91, 0.45),
        (-7.25, -13.87, 9.23, 0.26),
        (6.7, -13.65, 6.42, -0.86),
    ],
    "fieldnotes": [
        (-14.79, 3.42, 10.52, -0.5),
        (-14.84, -8.74, 6.1, -0.64),
        (14.66, -4.20, 9.45, 0.45),
        (4.63, -12.45, 8.1, 0.38),
    ],
}


def pad_distance(x, z):
    return min(
        sqrt(max(a - x, x - b, 0) ** 2 + max(c - z, z - d, 0) ** 2)
        for a, b, c, d in pads
    )


def clearance(x, z):
    d = pad_distance(x, z)
    for a, b, c, e in links:
        dx = c - a
        dz = e - b
        t = max(0, min(1, ((x - a) * dx + (z - b) * dz) / (dx * dx + dz * dz)))
        d = min(d, sqrt((x - a - t * dx) ** 2 + (z - b - t * dz) ** 2) - 2.15)
    return d


def shelf(x, z):
    # Low wind-scoured foreground opens the bay to the left of the entry.
    sand = sin(0.47 * x + 0.13 * z + salt) + cos(0.56 * z - 0.15 * x + salt) * 0.6
    r = sqrt((x / 17.54) ** 2 + ((z - 0.6) / 16.42) ** 2)
    v = 0.6 + 0.45 * sin(0.22 * x - 0.11 * z + salt) + 0.52 * sand
    wing_edge = sqrt(
        max(0, wing * x - 56, 11.9 - wing * x) ** 2 + max(0, z - 15, -9 - z) ** 2
    )
    edge = min(
        (r - 1.07) * 15, wing_edge - 1.29 - 0.71 * sin(x * 0.7 + z * 0.19 + salt)
    )
    return (
        min(
            1.15,
            v - 1.06 * max(0, edge + 1.14),
            -0.29 + 2 * max(0, clearance(x, z) - 0.18),
        )
        if not (-10 < x < -0.1 and z > 13.5)
        else min(-0.54 + v * 0.21, -max(0, edge))
    )


def bed():
    rows = []
    coords = [
        -24,
        -22,
        -21,
        -20,
        -18.7,
        -17.3,
        -16,
        -14.63,
        -13.47,
        -12,
        -10,
        -8,
        -6,
        -4,
        -2.5,
        0,
        2.5,
        4,
        6,
        8,
        10,
        12,
        13.5,
        14.65,
        16.1,
        17.4,
        18.55,
        20,
        21.2,
        22.3,
        23,
        24,
        25,
    ]
    depth = [
        -21,
        -19,
        -17.6,
        -16.3,
        -15,
        -13.6,
        -12.3,
        -11,
        -9.6,
        -8,
        -5,
        -2,
        2,
        6,
        8,
        9,
        11,
        13,
        13.5,
        14.75,
        16,
        17.3,
        18.6,
        20,
        21.6,
        23,
        24,
        25,
    ]
    coords = sorted(
        set(
            coords
            + [
                wing * v
                for v in [
                    11.9,
                    23,
                    25,
                    27,
                    29,
                    31,
                    33,
                    35,
                    37,
                    39,
                    42,
                    45,
                    48,
                    51,
                    54,
                    56,
                    59,
                    62,
                ]
            ]
        )
    )
    depth = sorted(set(depth + [-9, 15]))
    for z in depth[::-1]:
        row = []
        for x in coords:
            gap = clearance(x, z)
            if pad_distance(x, z) < 0.05:
                h = -0.09
            elif gap <= 0.6:
                h = -0.09 - 0.91 * max(0, pad_distance(x, z) - 0.3)
            else:
                h = max(-7.1, shelf(x, z) + u(-0.27, 0.12))
            if wing * x <= -23 or wing * x >= 62 or z >= 25 or z <= -21:
                h = -7.25
            c = tone((121, 119, 90) if h > -0.77 else (115, 116, 119), u(0.79, 1.11))
            row.append(rock.vert((x, h, z), c))
        rows.append(row)
    rock.sheet(rows)


def strata(x, z, rx, rz, top, c, base=-7.1, n=7):
    # Riven blocks have a convex crown, pitted shoulder, cool dark tidemark
    # and a single striation direction repeated across adjacent fractures.
    start = u(0, 0.85)
    skew = u(0.68, 1.0)
    dr = u(-0.28, 0.35)
    side = u(-0.22, 0.25)
    az = salt * 0.65 + u(-0.26, 0.24)
    points = []
    for j in range(n):
        a = start + tau * j / n + u(-0.11, 0.11)

        def bevel(q):
            return (1 if q > 0 else -1) * (abs(q) ** skew)

        points.append(
            (
                bevel(cos(a)) * u(0.82, 1.08),
                -bevel(sin(a)) * u(0.86, 1.11),
                u(-0.18, 0.13),
            )
        )
    rows = []
    high = top - base
    gap = clearance(x, z)
    if gap < 0.15:
        return
    for t, r in [(0, 1.04), (0.56, 1), (0.84, 0.9), (0.98, 0.66), (1, 0.27)]:
        row = []
        for vx, vz, k in points:
            dx = rx * (vx * r + dr * (t - 0.5) + u(-0.04, 0.04))
            dz = rz * (vz * r + side * (t - 0.5) + u(-0.04, 0.04))
            radial = sqrt(dx * dx + dz * dz)
            # A complete rock stays on its side of the protected walk.
            if top > -0.61:
                scale = min(1, (gap - 0.11) / max(radial, 0.001))
                dx *= scale
                dz *= scale
            px = x + cos(az) * dx + sin(az) * dz
            pz = z - sin(az) * dx + cos(az) * dz
            py = (
                base
                + high * t
                + min(rx, rz) * (0.19 * vx + 0.13 * vz + k + u(-0.051, 0.052))
            )
            if top <= -0.61:
                py = min(-0.19, py)
            shade = (
                0.39 if py < -4.58 else 0.69 if py < -3.88 else 0.85 + 0.19 * t
            ) * u(0.88, 1.065)
            color = (
                mix(c, (132, 133, 78), 0.39)
                if t > 0.92 and px > 1 and sin(0.6 * pz) > 0.27
                else c
            )
            row.append(rock.vert((px, py, pz), tone(color, shade)))
        rows.append(row)
    rock.sheet(rows, True)
    rock.face(*rows[-1])


def outcrops():
    for i in range(90):
        a = tau * i / 90
        r = 1 + u(-0.096, 0.081) + 0.039 * sin(a * 6 + salt)
        x = cos(a) * 17.38 * r
        z = sin(a) * 16.6 * r + 0.9
        if clearance(x, z) < 0.57:
            continue
        h = shelf(x, z)
        height = u(0.41, 1.49)
        if z > 13.2:
            height *= 0.55
        if z > 13.2 and x < 0:
            height *= 0.16
        strata(
            x, z, u(1.21, 2.72), u(1.11, 2.66), max(-4.84, h + height), pick(palette)
        )
    for _ in range(45):
        a = u(0, tau)
        r = u(1.07, 1.32)
        x = cos(a) * 17.4 * r
        z = sin(a) * 16.6 * r + 0.57
        if clearance(x, z) < 0.3:
            continue
        strata(x, z, u(0.65, 1.84), u(0.72, 2.18), u(-4.82, -2.84), pick(palette), n=6)
    # Angular clusters on both shoulders of the boardwalk.
    for k in [-1, 1]:
        for _ in range(18):
            x = k * u(3.14, 12)
            z = u(14.14, 17.11)
            h = max(-1.37, shelf(x, z))
            gain = u(0.27, 1.45) if k > 0 else u(0.054, 0.42)
            strata(
                x,
                z,
                u(0.51, 1.21),
                u(0.54, 1.36),
                min(1.34, h + gain),
                pick(palette),
                min(-1.88, h - 1),
                n=6,
            )
        for _ in range(12):
            x = k * u(12.88, 15.84)
            z = u(-8, 7.4)
            strata(
                x,
                z,
                u(0.78, 1.8),
                u(0.91, 1.94),
                u(0.38, 1.57),
                pick(palette),
                -1.86,
                n=6,
            )


def bark(points, radii, n=7):
    a = V((0, 0, 1))
    rows = []
    distance = 0
    for j, p in enumerate(points):
        if j:
            distance += (p - points[j - 1]).length
        t = (points[min(j + 1, len(points) - 1)] - points[max(0, j - 1)]).normalized()
        b = t.cross(a).normalized()
        a = b.cross(t)
        row = []
        for i in range(n):
            ang = tau * i / n + 0.086 * j
            color = (
                pick([(84, 63, 48), (106, 82, 67), (116, 96, 73)])
                if i % 3
                else (72, 60, 54)
            )
            # Across the rear seam, repeat the same folded portion of bark.
            wood.uv.append(
                (min(1.75, radii[0] * 2.37) * min(i, n - i) / n, distance * 0.58)
            )
            row.append(
                wood.vert(
                    p
                    + (a * cos(ang) + b * sin(ang))
                    * radii[j]
                    * (1 + 0.113 * sin(ang * 5 + 0.7 * j)),
                    tone(color, 1.93),
                )
            )
        rows.append(row)
    wood.sheet(rows, True)
    wood.face(*rows[-1])


def cypress(x, z, h, lean):
    # Monterey cypress. A flared bole divides below the wind line and sends
    # horizontal leaders toward the water. The outer sprays form a flat crown.
    ground = terrain_level(plate, x, z)
    p = V((x, ground, z))
    a = V((lean, 0, u(-0.45, 0.14))).normalized()
    b = a.cross(up)

    def reach(dx, y, dz=0):
        return p + h * (a * dx + up * y + b * dz)

    trunk = [
        reach(*q)
        for q in [
            (0, -0.13),
            (-0.011, 0.047),
            (0.014, 0.23, 0.029),
            (0.091, 0.39, 0.026),
            (0.14, 0.51),
            (0.13, 0.63, -0.02),
            (0.22, 0.81),
            (0.31, 0.9),
        ]
    ]
    bark(
        trunk,
        [h * t for t in [0.12, 0.07, 0.051, 0.046, 0.041, 0.034, 0.021, 0.009]],
        11,
    )
    for k in range(5):
        t = tau * k / 5
        d = (cos(t) * a + sin(t) * b) * h * 0.164
        q = p + d
        q.y = terrain_level(plate, q.x, q.z) - 0.081
        bark(
            [trunk[1] + 0.18 * d, p + d * 0.55 + up * 0.067, q],
            [h * 0.036, h * 0.021, 0.022],
            5,
        )
    for j in range(9):
        start = trunk[3 + j // 3]
        t = j * 2.4 + salt
        width = 0.58 - 0.024 * j
        direction = a * cos(t) + b * sin(t)
        q = reach(
            0.27 + cos(t) * width, 0.73 + 0.026 * j + u(-0.033, 0.027), sin(t) * width
        )
        pts = [
            start,
            start.lerp(q, 0.29) + up * 0.068 * h,
            start.lerp(q, 0.66) + direction * 0.056 * h,
            q,
        ]
        bark(pts, [h * v for v in (0.029, 0.024, 0.012, 0.006)], 5)
        for k in range(3):
            az = t + k * 2.1
            e = a * cos(az) + b * sin(az)
            tip = q + e * h * 0.146 + up * h * u(0.012, 0.079)
            fork = q.lerp(tip, 0.54) - up * 0.22
            bark([q, fork, tip], [h * 0.011, 0.042, 0.018], 4)
            for m in range(6):
                az2 = az + m * 2.412
                d = (
                    (a * cos(az2) + b * sin(az2) + up * u(-0.08, 0.46))
                    * h
                    * u(0.116, 0.219)
                )
                edge = (a * sin(az2) - b * cos(az2) + up * u(-0.21, 0.28)) * h * 0.129
                c = tone(needle, u(0.85, 1.47))
                spray(tip - d * 0.19, d, edge, c, rng.randrange(6))


def plant(x, z, h, c):
    gap = clearance(x, z)
    if gap < 0.17:
        return
    root = V((x, terrain_level(plate, x, z) - 0.03, z))
    if root.y < -2.5:
        return
    width = min(gap * 0.75, h * 0.93)
    for j in range(3):
        a = j * 1.07 + salt + 0.36 * sin(z)
        cell = rng.randrange(4)
        hor = V((cos(a), 0, sin(a))) * width
        high = h * u(0.84, 1.17)
        row = []
        for s, v in [(-1, 0), (1, 0), (1, 1), (-1, 1)]:
            pt = root + hor * s + up * high * v
            pt.x += width * v * 0.12
            sedge.uv.append(((cell + 0.503 + s * 0.487) * 0.25, 0.016 + v * 0.969))
            row.append(sedge.vert(pt, tone(c, u(0.82, 1.16) if v else 0.44)))
        sedge.face(*row)


def meadow():
    warm = [(217, 184, 109), (198, 161, 71), (194, 156, 84), (153, 143, 62)]
    cool = [(96, 123, 69), (142, 141, 67), (122, 139, 67), (127, 132, 88)]
    for j in range(131):
        a = u(0, tau)
        r = u(0.79, 1.05)
        x = 16.6 * r * cos(a)
        z = 16.27 * r * sin(a)
        if j < 28:
            x = pick([-1, 1]) * u(3, 11.6)
            z = u(14.12, 16.42)
        hue = pick(warm if sin(a * 6 + salt) > 0.02 else cool)
        for k in range(5):
            px = x + u(-0.63, 0.63)
            pz = z + u(-0.7, 0.7)
            plant(px, pz, u(0.26, 0.83) if x > 0 else u(0.24, 0.53), hue)


def to_local(a, b):
    dx = a - site["x"]
    dz = b - site["z"]
    return (cs * dx - sn * dz, sn * dx + cs * dz)


def build_atoll():
    global links, plate
    links = []
    for bridge in survey["bridges"]:
        if site["id"] not in [bridge["from"], bridge["to"]]:
            continue
        path = [to_local(*p) for p in bridge["path"]]
        for v, w in zip(path, path[1:]):
            links.append((*v, *w))
    batches = (rock, wood, leaves, sedge)
    start = {b: len(b.p) for b in batches}
    first = len(rock.f)
    bed()
    outcrops()
    if site["id"] == "home":
        for v in rock.p[start[rock] :]:
            if v.x < -12 and abs(v.z) < 7:
                v.y = min(
                    v.y,
                    -0.37
                    + 0.34 * (abs(v.z) / 7) ** 2
                    + 0.135 * sin(3.1 * v.x + 2 * v.z),
                )
    # Secondary headland behind the visiting deck. The cap has the same
    # surveyed height as the old terrace. Eroded shelves descend into the bay.
    rim = []
    for i in range(45):
        x = wing * (11.9 + i * 1.01)
        for z in [-9, 15]:
            d = 1 if z > 0 else -1
            rim.append((x, z + d * u(0.92, 3.15), u(1.15, 2.22), u(1, 2.58)))
    for i in range(23):
        rim.append((wing * u(57.6, 60.1), -9 + i * 1.08, u(1.39, 2.7), u(0.8, 1.9)))
    for x, z, rx, rz in rim:
        gap = clearance(x, z)
        if gap < 0.72:
            continue
        top = max(-3.85, shelf(x, z) + u(0.09, 1.61))
        strata(x, z, rx, rz, top, pick(palette), n=6)
        if rng.random() < 0.59:
            k = wing * 2 if abs(x) > 56 else 0
            strata(
                x + k,
                z + (0 if k else (-2 if z < 0 else 2)),
                rx * 0.71,
                rz * 0.72,
                u(-4.78, -2.6),
                pick(palette),
                n=5,
            )

    # Break up the edges of the bridge abutments with wave-washed shelves,
    # including those glimpsed in profile from neighboring landings.
    save = rng.getstate()
    for k in [-1, 1]:
        for i in range(12):
            x = k * u(15.4, 21.9)
            z = pick([u(6.52, 8.43), u(13.24, 15.24)])
            strata(
                x, z, u(1.23, 2.94), u(1.21, 2.3), u(-2.81, -0.81), pick(palette), n=6
            )
        for i in range(6):
            x = k * u(20.8, 22.88)
            z = u(7, 14)
            strata(
                x, z, u(1.51, 2.51), u(0.86, 1.78), u(-3.91, -1.37), pick(palette), n=5
            )
        for i in range(8):
            x = k * u(2.96, 4.7)
            z = u(17.6, 23.51)
            strata(
                x, z, u(0.91, 2.06), u(1.1, 2.41), u(-2.16, -0.76), pick(palette), n=6
            )
        for i in range(7):
            x = k * u(2.97, 4.62)
            z = u(15.33, 20.72)
            strata(
                x,
                z,
                u(0.7, 1.05),
                u(0.67, 1.2),
                u(-0.38, 0.14) + (0.62 if k > 0 else -0.23),
                pick(palette),
                -3.18,
                n=5,
            )
    for i in range(6):
        x = u(-4.17, 4.5)
        z = u(23.1, 24.3)
        strata(x, z, u(1.51, 2.44), u(1.45, 2.75), u(-3.81, -1.73), pick(palette), n=6)
    if site["id"] == "home":
        for v in rock.p[start[rock] :]:
            if v.x < -10 and 6.6 < v.z <= 8.99 and v.y > -0.09:
                v.y = -0.09 + (v.y + 0.09) * max(0.15, (v.z - 7.62) * 0.61)
    rng.setstate(save)
    plate = BVHTree.FromPolygons(rock.p, rock.f[first:])
    saved = species[site["id"]]
    trees = [(x, z, h, lean) for x, z, h, lean in saved if x * wing < 10.5]
    trees.extend(
        [
            (
                wing * (55.2 if site["id"] == "home" else 46.72),
                -10.74,
                7.43,
                wing * 0.81,
            ),
            (wing * 23.42, -10.79, 6.64, -wing * 0.59),
        ]
    )
    for x, z, h, lean in trees:
        i = len(wood.p)
        j = len(leaves.p)
        cypress(x, z, h, lean)
        # Turn shoreline branches away from the same surveyed roof limits
        # that shelter the occupied spaces in the precipitation shader.
        left, right, rear, _ = survey["localEaves"][site["id"]]

        def above(value, edge):
            gap = value - edge
            return value if gap >= 0.81 else edge + 0.81 * exp((gap - 0.81) / 0.81)

        for p in wood.p[i:] + leaves.p[j:]:
            if x * wing > 56:
                p.x = wing * above(p.x * wing, 56.4)
            elif z < -9:
                p.z = -above(-p.z, max(10.27, -rear))
            elif x >= right or x <= left:
                p.x = above(p.x, right) if x > 0 else -above(-p.x, -left)
                if p.z > 7.81:
                    p.z = 7.81 + 0.72 * (1 - exp(-0.9 * (p.z - 7.81)))
            else:
                p.z = -above(-p.z, -rear)
    meadow()
    for x, z, rx, rz in rim:
        for _ in range(6):
            plant(
                x + u(-0.59, 0.59),
                z + u(-0.72, 0.72),
                u(0.21, 0.63),
                pick([(108, 122, 68), (210, 161, 85), (183, 155, 93)]),
            )
    for k in [-1, 1]:
        for _ in range(45):
            x = k * u(2.83, 4.53)
            z = u(14.22, 20.91)
            plant(
                x,
                z,
                u(0.32, 0.68),
                pick([(154, 151, 67), (186, 169, 92), (153, 129, 57)]),
            )
    for b in batches:
        for p in b.p[start[b] :]:
            p.x, p.z = site["x"] + cs * p.x + sn * p.z, site["z"] - sn * p.x + cs * p.z


for i, site in enumerate(survey["islands"]):
    cs = round(cos(site["yaw"]))
    sn = round(sin(site["yaw"]))
    rng.seed(32898 + 7919 * i)
    salt = i * 2.4 + 0.319
    wing = site["wing"]
    pads = core_pads + [[11.9, 56, -9, 15] if wing > 0 else [-56, -11.9, -9, 15]]
    build_atoll()
# Suspension crossing in its own metre frame. Each member has an actual
# section, including the parabolic main cable, sockets and suspender rods.
orange = (219, 80, 42)
red = Batch("Beacon red", emit=(1, 0.054, 0.01))
a0, a1 = [V((x, 0, z)) for x, _, z in survey["towerLights"]]
lamp_y = survey["towerLights"][0][1]
length = (a1 - a0).length
along = (a1 - a0).normalized()
across = along.cross(up)


def at(s, d, h):
    return a0 + along * s + across * d + up * h


def beam(b, s, d, h, w, depth, height, c):
    rows = []
    for k in [-1, 1]:
        rows.append(
            [
                b.vert(
                    at(s + w * i * 0.5, d + depth * j * 0.5, h + k * height * 0.5),
                    tone(c, 0.88 + 0.12 * k),
                )
                for i, j in [(-1, -1), (-1, 1), (1, 1), (1, -1)]
            ]
        )
    b.sheet(rows, True)
    b.face(*rows[0][::-1])
    b.face(*rows[1])


for s in [0, length]:
    beam(city, s, 0, -5.27, 4.62, 7.2, 3.21, dark)
    beam(city, s, 0, -3.21, 3.21, 5.8, 1.15, stone)
    for d in [-1.94, 1.94]:
        for i, (bot, top, w) in enumerate(
            [(-2.67, 3.42, 1.39), (3.42, 11.7, 1.14), (11.7, 21.3, 0.98)]
        ):
            beam(iron, s, d, (bot + top) / 2, w, w * 0.77, top - bot, orange)
            for side in [-1, 1]:
                for t in [-0.33, 0.33]:
                    beam(
                        iron,
                        s + t * w,
                        d + w * 0.407 * side,
                        (bot + top) / 2,
                        w * 0.147,
                        0.085,
                        top - bot,
                        orange,
                    )
        beam(iron, s, d, 21.47, 0.72, 0.67, 0.34, orange)
        beam(red, s, d, 21.79, 0.39, 0.39, 0.39, shell)
        for h in [-2.35, 3.88, 9.56, 15.88, 21.26]:
            beam(gold, s, d, h, 1.09, 0.88, 0.096, shell)
    for h in [-0.21, 3.1, 9, 15.32, 20.58]:
        beam(iron, s, 0, h, 0.88, 3.84, 0.72, orange)
        for t in [-1, 1]:
            beam(iron, s, t * 1.44, h + 0.03, 0.89, 0.41, 1.18, orange)
for d in [-1.81, 1.81]:
    for edge in [-17, 0, length]:
        width = length if edge == 0 else 17
        cable = []
        count = 34 if edge == 0 else 11
        for j in range(count + 1):
            t = j / count
            k = t if edge < 0 else 1 - t
            y = 21.21 - 15.14 * 4 * t * (1 - t) if edge == 0 else 4.29 + 16.92 * k**1.5
            s = edge + width * t
            cable.append(at(s, d, y))
            if j > 0 and j < count:
                iron.pipe([at(s, d, 3.52), cable[-1]], 0.045, orange, 4)
            if j % 2 == 1:
                beam(gold, s, d, lamp_y, 0.235, 0.19, 0.21, shell)
            if j % 3 == 0:
                beam(gold, s, d, y, 0.185, 0.33, 0.21, shell)
        iron.pipe(cable, 0.136, orange, 7)
    beam(iron, length / 2, d, 3.41, length + 34, 0.29, 0.76, orange)
    beam(iron, length / 2, d, 3.94, length + 34, 0.12, 0.12, orange)
beam(city, length / 2, 0, 3.46, length + 34, 3.43, 0.36, dark)
# Granite footings and promontories carry both approach viaducts into the hills.
for side in [-1, 1]:
    s = -16.92 if side < 0 else length + 16.92
    beam(city, s, 0, -1.68, 3, 4.8, 11.07, stone)
    p = at(s, 0, 0)
    crag(rock, p.x, -8, p.z, 7.8, 10.7, 8.8, stone, 9)
    beam(city, s + side * 17, 0, 3.42, 34, 3.48, 0.44, dark)
    for k in range(1, 5):
        beam(city, s + side * 7.4 * k, 0, -1.41, 1.49, 3.27, 10.07, stone)
    # A blasted notch follows the grade of the approach. Ramps meet real
    # bedrock at the far end instead of terminating in empty space.
    rows = []
    for i in range(35):
        row = []
        distance = 3 * i
        for j in range(-16, 17):
            x = 2.2 * j
            h = 23.3 * sin(i * 0.048) - 8 - abs(x) * 0.54
            h += 1.67 * sin(0.95 * j + i * 0.24) + 2.38 * cos(0.44 * j - 0.31 * i)
            h += u(-0.69, 0.64)
            if abs(j) < 2:
                h = min(h, 3.32) if i < 11 else max(h, 3.61)
            color = mix(
                (126, 132, 125), (153, 139, 82), 0.5 + 0.43 * cos(0.47 * j - 0.49 * i)
            )
            row.append(
                shore.vert(
                    at(s + side * distance, x, max(-12, h)), tone(color, u(0.72, 1.09))
                )
            )
        rows.append(row)
    shore.sheet(rows, False, side < 0)
    # Low talus and weathered waterline skerries around the anchorages.
    for j in range(39):
        offset = u(0, 59)
        p = at(s + side * offset, -(4.7 + 0.32 * offset + u(-2.2, 3.6)), 0)
        crag(
            shore,
            p.x,
            -7.9,
            p.z,
            u(1.6, 4.8),
            u(3.21, 8.9),
            u(1.76, 4.33),
            pick(palette),
            6,
        )
    for sign in [-1, 1]:
        for i in range(5):
            along_s = s + side * (3 + i * 6.48)
            a = at(along_s, sign * 1.61, 3.53)
            iron.pipe([a, a + up * 1.15], 0.056, dark, 4)
            beam(gold, along_s, sign * 1.61, 4.68, 0.19, 0.19, 0.16, shell)
        iron.pipe(
            [at(s, sign * 1.71, 3.81), at(s + side * 34, sign * 1.71, 3.81)],
            0.086,
            orange,
            4,
        )


# Multiple overlapping contours, broad saddles and short rock faces break
# up the skyline. Each ridge has a different watershed, prevailing slope
# and aerial colour. The nearest shelf is graded to carry a coast road.
RIDGE_X, RIDGE_Z = -35, 10


def headland(k, a, t):
    contour = (
        8.9 * cos(3 * a + 0.71 * k)
        + 6.7 * sin(7 * a + 2 * k)
        + 3.6 * sin(14 * a + 0.54 * k)
        + 2.1 * cos(31 * a - 0.7 * k)
    )
    radius = [132, 171, 223][k] + contour + [77, 91, 101][k] * t
    radius += 2.1 * cos(a * 14 + 2.8 * t) + 0.83 * sin(a * 33 + 2.7 * t)
    if k == 0:
        radius += 14 * exp(-(((a - 4.71) / 0.36) ** 2))
    tall = [22, 38, 58][k]
    tall += (
        sin(a * 5.0 + 1.57 * k) * 9 + sin(a * 11.0 + k) * 3 + cos(a * 22.0 + k) * 2.2
    )
    tall += 0.92 * sin(a * 42 + 4.65 * k) + 0.45 * cos(a * 81 + 2 * k)
    tall *= 1 - 0.24 * exp(-(((a - 4.71) / 0.46) ** 2))
    side = 0.5 + 0.069 * sin(a * 6 + 0.59 * k) + 0.037 * sin(a * 24)
    fall = (t - side) / side if t < side else (t - side) / (1 - side)
    curve = max(0, 1 - fall * fall) ** 1.42
    folds = (
        2.56 * sin(a * 14 + 3 * t + k)
        + 1.12 * sin(42 * a + 13 * t)
        + 0.67 * sin(83 * a + 18 * t)
        + 0.44 * sin(156 * a + 29 * t)
    )
    # Longer ranges rise in asymmetric spurs with narrow incised ravines.
    # Keep the road bench and both bridge approaches at their surveyed height.
    arm = a * (9 - k) + sin(a * 4 + k) + t * 1.9
    cut = abs(sin(arm + 0.38 * sin(arm * 3 + t * 5.2)))
    ribs = abs(sin(a * 48 + 3 * sin(arm * 2) + 4 * t))
    erosion = (cut - 0.59) * (5 + 7 * k) + (ribs - 0.62) * (2 + 1.7 * k)
    h = -8 + (tall + folds + erosion) * curve
    if k == 0:
        grade = -1.04 + 1.15 * sin(a * 6) + 0.57 * cos(14 * a) + 0.66 * cos(3 * a)
        if t < 0.161:
            h = (
                grade
                - (0.161 - t) * (54 + 17 * cos(34 * a))
                + sin(64 * a + 2 * t) * (0.161 - t) * 6
            )
        elif t <= 0.199:
            h = grade
        elif t < 0.365:
            h = max(grade, h) * (t - 0.199) / 0.166 + grade * (0.365 - t) / 0.166
    return V((RIDGE_X + radius * sin(a), h, RIDGE_Z + radius * cos(a)))


sites = []
for k, segs, divisions in [
    (
        0,
        666,
        [
            0,
            0.052,
            0.105,
            0.135,
            0.161,
            0.199,
            0.226,
            0.281,
            0.336,
            0.387,
            0.43,
            0.47,
            0.507,
            0.55,
            0.594,
            0.643,
            0.733,
            1,
        ],
    ),
    (
        1,
        424,
        [0, 0.18, 0.24, 0.31, 0.38, 0.442, 0.486, 0.538, 0.585, 0.64, 0.72, 0.86, 1],
    ),
    (2, 366, [0, 0.23, 0.34, 0.42, 0.474, 0.53, 0.596, 0.68, 0.8, 1]),
]:
    rows = []
    for t in divisions:
        row = []
        for i in range(segs):
            a = tau * i / segs
            p = headland(k, a, t)
            if not (k == 0 and 0.161 <= t <= 0.199):
                p.y += u(-0.27, 0.28)
            wet = (
                0.5
                + 0.31 * sin(a * 11 + 4 * t)
                + 0.14 * sin(42 * a + 13 * t)
                + 0.15 * cos(a * 31 - t * 6)
            )
            exposed = mix(
                (99, 125, 92), (184, 147, 91), 0.5 + 0.5 * sin(8.3 * a + 7 * t)
            )
            c = mix(exposed, (52, 76, 68), max(0.04, min(1, wet)))
            if t < 0.16:
                c = mix((87, 91, 105), (149, 131, 115), 0.5 + 0.5 * cos(a * 12))
            # Darker wet ravines alternate with sun-dried, striated granite.
            spurs = sin(a * 23 + t * 7 + 0.66 * cos(a * 13))
            relief = sin(a * 103 + t * 17 + spurs * 2)
            if t >= 0.226:
                sandstone = mix((123, 112, 101), (200, 175, 141), 0.5 + relief * 0.46)
                c = mix(c, sandstone, min(0.94, max(0, spurs * 1.2 - 0.46 + k * 0.23)))
                pool = max(0, min(1, 0.42 - spurs * 0.63 + 0.15 * relief))
                c = mix(c, (52, 88, 76), pool * 0.73)
            c = mix(c, (96, 128, 165), [0.025, 0.23, 0.48][k])
            light = (
                0.99
                + 0.11 * cos(37 * a + 9 * t)
                + 0.12 * cos(79 * a + 13 * t)
                + u(-0.079, 0.079)
            )
            if t < 0.199 and k == 0:
                light *= 0.45 + 0.5 * t / 0.199
            row.append(shore.vert(p, tone(c, light)))
        rows.append(row)
    shore.sheet(rows, True, True)
    if k == 0:
        # The road and its integrated outer parapet are made from the same
        # vertices as the bench, so the contour remains connected.
        road = []
        for i in range(segs):
            front = shore.p[rows[4][i]]
            back = shore.p[rows[5][i]]
            road.append([front + up * 0.08, back + up * 0.08])
        for i, (a, b) in enumerate(road):
            c, d = road[(i + 1) % segs]
            highway.face(*[highway.vert(p, (75, 71, 68)) for p in [a, b, d, c]])
            highway.face(
                *[
                    highway.vert(p, (118, 108, 88))
                    for p in [a, a + up * 0.29, c + up * 0.29, c]
                ]
            )
            if i % 6 == 1:
                top = a + up * 1.66
                highway.pipe([a, top], 0.059, dark, 4)
                gold.box(top.x, top.y, top.z, 0.185, 0.18, 0.19, shell)
        for i in range(104):
            a = tau * i / 104 + u(-0.018, 0.018)
            p = headland(0, a, u(0.072, 0.111))
            crag(
                shore,
                p.x,
                -8.71,
                p.z,
                u(1.46, 3.56),
                u(3.42, 6.13),
                u(1.38, 3.21),
                tone(stone, u(0.84, 1.23)),
                6,
            )

distant = BVHTree.FromPolygons(shore.p, shore.f)


def facade(batch, points, c):
    batch.face(*[batch.vert(v, c) for v in points])


def cottage(a, t):
    p = headland(0, a, t)
    p.y = terrain_level(distant, p.x, p.z)
    if p.y < -2.8 or any((p - q).length_squared < 16 for q in sites):
        return
    sites.append(p)
    right = V((-cos(a), 0, sin(a)))
    fwd = V((-sin(a), 0, -cos(a)))
    w = u(1.37, 2.17)
    thickness = u(1.11, 1.48)
    n = 2 if rng.random() < 0.37 else 1
    height = 0.46 + 1.55 * n
    base = (
        min(
            terrain_level(distant, q.x, q.z)
            for q in [
                p + right * x + fwd * z
                for x in [-w, w]
                for z in [-thickness, thickness]
            ]
        )
        - 1
    )

    def wall(x, y, z):
        return p + right * x + fwd * z + up * y

    rows = []
    color = pick(
        [
            (203, 167, 124),
            (203, 180, 149),
            (146, 111, 91),
            (179, 180, 157),
            (137, 135, 124),
        ]
    )
    for h, k in [(base - p.y, 0.21), (0.12, 0.44), (0.18, 0.95), (height, 0.89)]:
        rows.append(
            [
                village.vert(wall(x, h, z), tone(color, k))
                for x, z in [
                    (-w, -thickness),
                    (-w, thickness),
                    (w, thickness),
                    (w, -thickness),
                ]
            ]
        )
    village.sheet(rows, True)
    roof = pick([(75, 65, 61), (109, 64, 52), (54, 71, 81)])
    for side in [-1, 1]:
        facade(
            village,
            [
                wall(x, height + dy, z * side)
                for x, z, dy in [
                    (-w - 0.19, 0, 0.82),
                    (-w - 0.19, thickness + 0.17, 0),
                    (w + 0.19, thickness + 0.17, 0),
                    (w + 0.19, 0, 0.82),
                ]
            ][::side],
            roof,
        )
        facade(
            village,
            [
                wall(w * side, height + dy, z)
                for dy, z in [(0, thickness), (0, -thickness), (0.82, 0)]
            ][::side],
            color,
        )
    # Ground the street frontage with stone shutters, a projecting sill
    # and shop doors on the lower level. One chimney breaks the roof.
    chimney = wall(-0.61 * w, height + 0.67, -thickness * 0.4)
    village.box(chimney.x, chimney.y, chimney.z, 0.32, 1.05, 0.35, (85, 76, 68))

    def panel(cx, y, half, h, depth, c):
        facade(
            village,
            [
                wall(cx + x, y + v, thickness + depth)
                for x, v in [(-half, 0), (half, 0), (half, h), (-half, h)]
            ],
            c,
        )

    panel(0, 0.12, w + 0.08, 0.19, 0.07, stone)
    for level in range(n):
        panel(0, height - 1.152 - level * 1.46, w + 0.068, 0.114, 0.083, (94, 81, 69))
        if level == n - 1:
            panel(0, 0.26, 0.364, 1.442, 0.022, (73, 64, 46))
        for x in [-0.63 * w, 0, 0.63 * w]:
            y = height - 1.045 - level * 1.46
            lit = rng.random() > 0.42
            panel(x, y - 0.061, 0.347, 0.715, 0.019, (62, 57, 49))
            face = [
                wall(x + dx, y + dy, thickness + 0.037)
                for dx, dy in [(-0.269, 0), (0.269, 0), (0.269, 0.62), (-0.269, 0.62)]
            ]
            facade(panes if lit else village, face, shell if lit else dark)
            panel(x, y, 0.028, 0.62, 0.044, (61, 56, 44))


for i in range(21):
    center = i * tau / 21 + u(-0.062, 0.062)
    for j in range(rng.randint(5, 13)):
        cottage(
            center + u(-0.093, 0.093),
            pick([0.248, 0.304, 0.352, 0.402]) + u(-0.012, 0.012),
        )


# Texture cutout stands subtend only a few pixels at navigation distances.
# Crossed, tinted crowns give the same ragged silhouette from high angles.
def grove(p, h):
    ground = distant.ray_cast(V((p.x, 70, p.z)), -up, 100)[0]
    if (
        ground is None
        or ground.y < -2.11
        or any((ground - q).length_squared < 11 for q in sites)
    ):
        return
    p.y = ground.y - 0.41
    # Mixed redwoods, firs and cypress, grouped by local wind exposure.
    cell = rng.randrange(4) + 4 * int(sin(p.x * 0.09 + p.z * 0.13) > 0.48)
    h *= 0.99 + 0.29 * sin(p.x * 0.24 + p.z * 0.17) + 0.15 * cos(p.z * 0.8)
    c = tone(
        pick([(66, 89, 67), (76, 97, 69), (57, 78, 62), (93, 100, 62)]), u(0.82, 1.3)
    )
    a = u(0, pi)
    for t in [a, a + pi * 0.5]:
        right = (
            V((cos(t), 0, sin(t)))
            * h
            * [0.35, 0.41, 0.31, 0.39, 0.54, 0.61, 0.47, 0.51][cell]
        )
        row = []
        for s, y in [(-1, 0), (1, 0), (1, 1), (-1, 1)]:
            woods.uv.append(((cell + 0.501 + 0.492 * s) / 8, 0.006 + y * 0.986))
            row.append(woods.vert(p + right * s + up * y * h, tone(c, 0.55 + 0.72 * y)))
        woods.face(*row)


for i in range(208):
    a = u(0, tau)
    k = 1 if i % 5 == 0 else 0
    t = u(0.277, 0.61)
    for j in range(10):
        grove(headland(k, a + u(-0.037, 0.037), t + u(-0.053, 0.053)), u(2.54, 6.91))
for side in [-1, 1]:
    for j in range(144):
        center = 0 if side < 0 else length
        grove(
            at(center + side * u(36, 105), pick([-1, 1]) * u(3.4, 22), 0), u(2.08, 5.92)
        )

# Continuous rocky headlands support each district back to the continental
# divide. The last section dives below the far ridge on the inland side.
mainland = Batch("Mainland waterfront", True)
seawall = Batch("Embarcadero stone")


def taper(x):
    return max(0, min(1, x))


def district(site):
    sign = site["wing"]
    cs = round(cos(site["yaw"]))
    sn = round(sin(site["yaw"]))
    root = V((site["x"], 0, site["z"]))
    axis = sign * V((cs, 0, -sn))
    cross = V((sn, 0, cs))
    rows = []
    outer = []
    reach = [55.95, 56.26, 57.6] + [59 + 3 * i for i in range(34)]
    for d in reach:
        row = []
        t = taper((d - 56) / 44)
        back = taper((d - 123) / 31)
        blend = taper((d - 56) / 6)
        for j in range(-13, 14):
            q = j / 13
            slope = 1.76 * sin(0.137 * d + 0.7 * sign) + 1.15 * cos(0.34 * d + 0.64 * j)
            half = 14 + 18 * t + 1.88 * sin(0.296 * d + site["z"] * 0.1 + q)
            v = 2.5 + q * half + sin(0.124 * d + q) * 6 * t
            height = 3.9 + 7 * t + 1.41 * sin(0.08 * d + j * 0.45)
            h = (height + slope + u(-0.49, 0.53)) * (1 - 0.73 * q * q)
            h = h * blend - 0.21 - 14 * taper((abs(q) - 0.73) / 0.27) - 20 * back
            p = root + d * axis + v * cross + up * h
            c = mix(
                (83, 115, 82), (190, 158, 97), 0.51 + 0.44 * sin(0.47 * j + 0.27 * d)
            )
            c = mix(c, (105, 106, 103), taper((abs(q) - 0.64) / 0.22))
            row.append(mainland.vert(p, tone(c, u(0.83, 1.042))))
            if abs(j) == 11 and d < 113:
                outer.append(p)
        rows.append(row)
    mainland.sheet(rows, False, sign < 0)
    for p in outer:
        if abs((p - root).dot(axis)) < 61:
            continue
        crag(
            mainland,
            p.x,
            -8.3,
            p.z,
            u(1.45, 3.71),
            u(4.9, 9.12),
            u(1.44, 3.82),
            pick(palette),
            6,
        )


for district_site in survey["islands"]:
    district(district_site)


# A long civil shoreline joins the two east-facing districts to the hilly
# downtown peninsula. The promenade runs to the foot of the eastern ridge.
def quay(x):
    return -43.8 + 7 * cos(0.047 * x) + 17.4 * taper((x - 43) / 36) + 2 * sin(0.187 * x)


def promenade(x):
    return 3.82 + 0.86 * sin((x - 39) * 0.083)


rows = []
for z in range(93, -136, -3):
    row = []
    for x in range(0, 145, 3):
        y = 3.3 + 1.51 * sin(0.097 * x - 0.046 * z) + 0.87 * sin(0.36 * x - 0.17 * z)
        edge = min(x - 4.96 + 2.24 * sin(z * 0.167) + 1.09 * cos(z * 0.42), quay(x) - z)
        ridge = (x - 65 + 3 * sin(0.143 * z)) if z < 84 else -8
        mask = max(edge, ridge)
        y -= 17 * taper(-mask / 6)
        y += 3.15 * taper((z + 16) / 39) + 2.4 * taper((-z - 88) / 32)
        y -= 24 * max(
            taper((x - 112) / 28), taper((-z - 106) / 24), taper((z - 75) / 16)
        )
        y += u(-0.23, 0.23)
        # Ease the land into the back of the promenade without raising the
        # sea floor, or cutting through the paving at its outer edge.
        if 3 <= x <= 63:
            grade = promenade(x) - 0.14
            band = taper((z - quay(x) + 5.8) / 3.1)
            y += (min(grade, y + 1.86) - y) * band * taper((quay(x) - z) / 1.2)
            y = min(y, grade + max(0, abs(z - quay(x)) - 3.5))
        c = mix(
            (132, 123, 104), (115, 135, 95), 0.48 + 0.46 * sin(0.173 * x + 0.14 * z)
        )
        row.append(
            mainland.vert((x, y, z), tone(c, 0.88 + 0.06 * sin(0.61 * x + 0.31 * z)))
        )
    rows.append(row)
mainland.sheet(rows)
# The background conifer cards use the actual new ridgelines as roots.
distant = BVHTree.FromPolygons(mainland.p, mainland.f)
for site in survey["islands"]:
    sign = site["wing"]
    cs = round(cos(site["yaw"]))
    sn = round(sin(site["yaw"]))
    for j in range(237):
        d = u(61, 123) * sign
        v = u(-16, 17)
        if site["x"] == 0 and d > 0 and v < -5:
            continue
        p = V((site["x"] + cs * d + sn * v, 0, site["z"] - sn * d + cs * v))
        grove(p, u(1.93, 6.82))

# Market Street skyline. Split the architectural sequence from the coastal
# random stream. Keep the state following the original 27,376 grid draws
# so changing the city never relocates the survey's rocks, trees or boats.
rng.getrandbits(27376 * 32)
grid = Random(619)
towers = Batch("Downtown glass", metal=0.54)
glazing_uv = {}
lights_west = Batch("Office lights", emit=(0.48, 0.274, 0.119))
lights_east = Batch("Studio lights", emit=(0.247, 0.341, 0.406))
lights_crown = Batch("Crown lights", emit=(0.208, 0.398, 0.532))


def curtain_wall(path):
    # Eight floors of eight structural bays repeat continuously. Each panel
    # includes the slab shadow, spandrel, anodized sash, return, half-drawn
    # interior blind and glancing reflection. Only lit offices need geometry.
    size = 512
    v, u = np.mgrid[0:size, 0:size] / 64
    s, t = u % 1, v % 1
    key = np.random.default_rng(512)
    room = (v // 1).astype(int), (u // 1).astype(int)
    gain = key.uniform(0.84, 1.13, (8, 8))[room]
    blind = key.choice([0.34, 0.59, 0.73, 0.87, 1, 1, 1, 1], (8, 8))[room]
    shade = 0.49 + 0.198 * t + 0.13 * np.cos(1.57 * u + 0.36 * np.cos(1.57 * v))
    shade += 0.04 * np.sin(6.28 * (u + 0.34 * np.cos(v * 0.785)))
    shade *= gain * np.clip(1.33 - 0.69 * t, 0.57, 1)
    shade += (t > blind) * (0.139 + 0.034 * np.cos(t * 97))
    shade[(t > 0.78) & (t < 0.834)] *= 0.72
    shade[t < 0.25] = 0.61
    shade[(t < 0.216) & (t > 0.132)] = 0.418
    shade[(np.minimum(s, 1 - s) < 0.087) | (abs(s - 0.5) < 0.033)] *= 0.51
    shade[(s < 0.037) | (abs(s - 0.508) < 0.012)] = 0.85
    shade[(t < 0.103) | (t > 0.908)] = 0.28
    shade[(t < 0.056) | (t > 0.974)] = 0.99
    shade[abs(t - 0.269) < 0.018] = 0.832
    image = np.ones((size, size, 4), dtype=np.float32)
    image[:, :, :3] = np.clip(shade[:, :, None], 0, 1)
    tex = bpy.data.images.new("Curtain wall", size, size)
    tex.filepath_raw = path
    tex.file_format = "PNG"
    tex.pixels.foreach_set(image.ravel())
    tex.save()
    return bpy.data.images.load(path)


steel = (165, 188, 196)
carbon = (39, 56, 69)
quartz = (236, 222, 189)


def tower(x, z, height, w, kind):
    base = terrain_level(distant, x, z)
    yaw = 0.18 if kind != "blade" else -0.34
    if kind == "spire":
        # Light quartz over a slender pinched shaft, with two projecting
        # elevator cores. The granite crown carries a fluted metal needle.
        color = (167, 186, 188)
        levels = [(0, 1), (0.13, 1), (0.71, 0.337), (0.748, 0.302)]
    elif kind == "round":
        color = (93, 161, 193)
        levels = [
            (0, 1),
            (0.26, 0.989),
            (0.53, 0.94),
            (0.76, 0.843),
            (0.884, 0.746),
            (0.921, 0.694),
        ]
    elif kind == "exchange":
        color = (103, 142, 138)
        levels = [
            (0, 1),
            (0.67, 1),
            (0.67, 0.847),
            (0.84, 0.847),
            (0.84, 0.612),
            (0.939, 0.612),
        ]
    elif kind == "loft":
        color = grid.choice([(170, 149, 128), (139, 151, 154), (135, 110, 99)])
        levels = [(0, 1), (0.95, 1)]
    elif kind == "blade":
        color = (90, 135, 157)
        # Complete the taper below the rake. A sloped lintel over a
        # tapering wall twists the final quad and cuts through its rooms.
        levels = [(0, 1), (0.61, 1), (0.8, 0.855), (1, 0.855)]
    else:
        color = grid.choice(
            [
                (95, 132, 150),
                (123, 149, 159),
                (94, 119, 137),
                (116, 156, 160),
                (127, 144, 162),
            ]
        )
        levels = [
            (0, 1),
            (0.56, 1),
            (0.56, 0.856),
            (0.81, 0.856),
            (0.81, 0.681),
            (0.98, 0.681),
        ]

    shape = [(-1, -1), (-1, 1), (1, 1), (1, -1)]
    if kind == "round":
        # The subtle squircle gives broad reflective faces between the
        # rolled steel corners, especially looking up from the overlook.
        shape = [(cos(a), -sin(a)) for a in (tau * i / 28 for i in range(28))]
        shape = [(s * (1 + 0.21 * t * t), t * (1 + 0.21 * s * s)) for s, t in shape]
    elif kind in ("spire", "blade"):
        chamfer = 0.877 if kind == "spire" else 0.56
        shape = [
            (-1, -chamfer),
            (-1, chamfer),
            (-chamfer, 1),
            (chamfer, 1),
            (1, chamfer),
            (1, -chamfer),
            (chamfer, -1),
            (-chamfer, -1),
        ]

    def pos(dx, dz, y):
        return V(
            (x + dx * cos(yaw) + dz * sin(yaw), y, z + dz * cos(yaw) - dx * sin(yaw))
        )

    def floor(t, s, margin=0):
        return [
            pos(
                dx * (s * w + margin),
                dz * (s * w + margin),
                base
                + t * height
                + (dx * (t - 0.8) * 7.94 if kind == "blade" and t > 0.8 else 0),
            )
            for dx, dz in shape
        ]

    def profile(batch, sections, cover=False):
        rows = [
            [batch.vert(p, c) for p in floor(t, s, margin)]
            for t, s, margin, c in sections
        ]
        batch.sheet(rows, True)
        if cover:
            batch.face(*rows[-1])

    def trim(t, scale, thickness, depth, c, batch=towers):
        start = t - thickness / height
        sections = [(start, scale, depth, tone(c, 0.52)), (t, scale, depth, c)]
        # Return the tower's projecting metal fins into the glass. From the
        # promenade the underside still reads against the sky at the lip.
        if kind in ("round", "spire") and batch is towers:
            sections.insert(0, (start, scale, -0.053, carbon))
            if t >= 0.92:
                sections.append((t, scale, -0.053, tone(c, 0.81)))
        profile(batch, sections)

    profile(towers, [(-5 / height, 1, 0, carbon), (0, 1, 0, carbon)])
    for (a, ra), (b, rb) in zip(levels, levels[1:]):
        if a == b:
            profile(towers, [(a, ra, 0, steel), (b, rb, 0, carbon)])
            trim(a, ra, 0.148, 0.068, steel)
            continue
        low, high = floor(a, ra), floor(b, rb)
        n = max(1, round((b - a) * height / (0.86 if kind != "loft" else 1.04)))
        for i in range(len(shape)):
            k = (i + 1) % len(shape)
            length = (low[k] - low[i]).length
            cols = max(1, round(length / (0.77 if kind != "loft" else 0.915)))
            reflection = (
                0.81 + 0.18 * cos(0.67 * i) + 0.19 * cos(i * 1.39)
                if kind == "round"
                else [0.77, 1, 0.84, 0.93][i % 4]
            )
            # Vertically graded glass reflects cool sky above the warm urban
            # shadow. Continuous physical slab edges break the wide panes.
            section = []
            for j in [0, n]:
                level = a if not j else b
                edge = low if not j else high
                hue = mix((39, 57, 71), color, 0.51 + 0.65 * level)
                row = []
                for idx, col in [(i, 0), (k, cols)]:
                    vertex = towers.vert(edge[idx], tone(hue, reflection))
                    glazing_uv[vertex] = ((col + i % 7) / 8, (j + i % 3) / 8)
                    row.append(vertex)
                section.append(row)
            towers.sheet(section)
            # Smaller rooms share a switched circuit in connected pairs.
            # Vertex phase varies along a neutral blue-grey axis so a dark
            # suite still matches its neighbours during the day.
            normal = (low[k] - low[i]).cross(up).normalized()
            if normal.x > 0.14 and normal.z < 0.11 or normal.z < -0.74:
                continue

            def surface(u, v):
                return (
                    low[i].lerp(low[k], u).lerp(high[i].lerp(high[k], u), v)
                    + normal * 0.024
                )

            for story in range(n):
                if grid.random() > (0.289 if kind == "round" else 0.386):
                    continue
                left = grid.randrange(cols)
                width = min(cols - left, grid.choice([1, 2, 2, 3]))
                batch = lights_west if grid.random() < 0.69 else lights_east
                value = grid.uniform(0.75, 1.19)
                room = tone((57, 78, 90), value)
                top = grid.choice([0.608, 0.756, 0.828])
                # Recesses behind the front street wall need no separate
                # lit geometry below the rooflines visible from the bay.
                if z < -62 and x > 21 and kind not in ("round", "spire", "exchange"):
                    if base + height * (a + (b - a) * story / n) < 12:
                        continue
                for bay in range(left, left + width):
                    # A recessed divider splits the two lights. Keep one
                    # phase across the whole suite so neither pane flickers.
                    for start, end in [(0.104, 0.46), (0.544, 0.89)]:
                        facade(
                            batch,
                            [
                                surface((bay + u) / cols, (story + v) / n)
                                for u, v in [
                                    (start, 0.354),
                                    (end, 0.354),
                                    (end, top),
                                    (start, top),
                                ]
                            ],
                            room,
                        )
        if kind not in ("spire", "loft"):
            for j in range(3, n, 3):
                h = a + (b - a) * j / n
                r = ra + (rb - ra) * j / n
                trim(h, r, 0.071, 0.054, steel)

    # Seal the roof and its stepped parapet. Corner pressure plates run
    # between setbacks rather than flashing across the rooftop terraces.
    top, cap = levels[-1]
    trim(top, cap, 0.178, 0.067, steel)
    profile(towers, [(top, cap, 0, carbon)], True)
    if kind == "round":
        for i in range(0, len(shape), 2):
            towers.pipe([floor(h, r, 0.021)[i] for h, r in levels], 0.034, steel, 4)
        profile(
            towers,
            [
                (top, cap, 0, carbon),
                (0.952, 0.647, 0, (74, 117, 137)),
                (0.986, 0.547, 0, (109, 156, 178)),
                (1, 0.502, 0, steel),
            ],
            True,
        )
        for j in range(13):
            t = j / 12
            rim = cap - 0.192 * (t * 0.57 + t * t * 0.43)
            trim(top + (1 - top) * t, rim, 0.097, 0.107, steel)
            if j in (1, 3, 6, 8, 11):
                trim(
                    top + (1 - top) * t - 0.0032, rim, 0.082, 0.055, steel, lights_crown
                )
    elif kind == "spire":
        profile(towers, [(top, cap, 0, quartz), (1, 0.018, 0, (255, 240, 207))], True)
        for j in range(1, 15):
            f = j / 15
            trim(
                top + (1 - top) * f,
                cap - f * (cap - 0.018),
                0.086,
                0.018,
                (167, 153, 129),
            )
        for i in range(8):
            towers.pipe(
                [floor(t, scale, 0.031)[i] for t, scale in levels], 0.075, quartz, 4
            )
        for sign in [-1, 1]:
            for depth in [-1, 1]:
                p = pos(sign * w * 0.515, depth * 0.461, base)
                towers.pipe(
                    [p + up * height * 0.385, p + up * height * 0.73], 0.33, quartz, 4
                )
            p = pos(sign * w * 0.515, 0, base)
            towers.box(
                p.x, p.y + height * 0.556, p.z, 0.699, height * 0.339, 1.271, quartz
            )
            for j in range(5):
                for k in [-1, 1]:
                    towers.pipe(
                        [
                            pos(w * (j * 0.34 - 0.85), w * sign, base + 0.23),
                            pos(
                                w * (j * 0.34 - 0.85 + k * 0.17),
                                w * sign,
                                base + 0.13 * height,
                            ),
                        ],
                        0.133,
                        quartz,
                        5,
                    )
        for j in range(24):
            t = 0.13 + 0.613 * j / 24
            trim(t, 1 - (t - 0.13) * 0.663 / 0.58, 0.14, 0.043, quartz)
        red.box(x, base + height + 0.092, z, 0.148, 0.203, 0.148, shell)
    elif kind == "exchange":
        # The Exchange: a warm stone shaft, grouped vertical flutes rising
        # past the roof line and three patinated bronze setbacks above it.
        limestone = (216, 188, 141)
        patina = (69, 127, 125)
        for start, end, scale in [
            (0, 0.675, 1),
            (0.67, 0.85, 0.847),
            (0.84, 0.95, 0.612),
        ]:
            bottom = floor(start, scale, 0.054)
            upper = floor(end, scale, 0.054)
            for i in range(4):
                for j in range(7):
                    t = j / 7
                    q = bottom[i].lerp(bottom[(i + 1) % 4], t)
                    r = upper[i].lerp(upper[(i + 1) % 4], t)
                    size = 0.152 if j == 0 else 0.091
                    towers.pipe(
                        [q, r, r + up * (0.45 if j == 0 else 0.23)],
                        [size, size, 0.019],
                        limestone,
                        4,
                    )
            trim(end, scale, 0.151, 0.131, limestone)
            trim(end - 0.012, scale, 0.113, 0.101, (156, 102, 61))
        profile(
            towers,
            [
                (top, cap, 0, carbon),
                (0.959, 0.52, 0, patina),
                (0.971, 0.52, 0, patina),
                (0.993, 0.293, 0, patina),
                (1.026, 0.293, 0, patina),
                (1.08, 0.06, 0, (179, 175, 127)),
            ],
            True,
        )
        trim(1.022, 0.297, 0.141, 0.023, limestone, lights_crown)
        iron.pipe(
            [V((x, base + 1.07 * height, z)), V((x, base + 1.124 * height, z))],
            0.043,
            (169, 138, 90),
            5,
        )
    else:
        if kind == "loft":
            for i in range(4):
                for t in (0.03, 0.33, 0.66) if i <= 1 else (0.03,):
                    p = floor(0, 1, 0.035)[i].lerp(floor(0, 1, 0.035)[(i + 1) % 4], t)
                    towers.pipe([p, p + up * top * height], 0.086, (182, 153, 129), 4)
            trim(top, cap, 0.164, 0.114, quartz)
        elif kind == "blade":
            for i in range(8):
                towers.pipe([floor(h, r, 0.017)[i] for h, r in levels], 0.05, steel, 4)
            trim(top, cap, 0.076, 0.103, steel, lights_crown)
        else:
            for i in range(4):
                towers.pipe([floor(h, r, 0.026)[i] for h, r in levels], 0.052, steel, 4)
            for rise, scale in [(0.56, 1), (0.81, 0.856)]:
                # Raised terrace curb, planting and railing on the bay side.
                left, right = floor(rise, scale, -0.19)[1:3]
                for v, size, c in [
                    (0.067, 0.084, carbon),
                    (0.22, 0.102, (65, 108, 79)),
                    (0.366, 0.026, steel),
                ]:
                    towers.pipe([left + up * v, right + up * v], size, c, 4)
                for v in (0, 0.5, 1):
                    q = left.lerp(right, v)
                    towers.pipe([q, q + up * 0.37], 0.025, steel, 4)
        if kind != "blade":
            p = pos(-w * 0.16, w * 0.017, base + top * height)
            towers.box(p.x, p.y + 0.306, p.z, w * 0.67, 0.61, w * 0.806, carbon)
            towers.box(p.x, p.y + 0.621, p.z, w * 0.705, 0.071, w * 0.832, steel)
            if height > 19:
                iron.pipe([p, p + up * 2.52], 0.045, dark, 4)
                red.box(p.x, p.y + 2.497, p.z, 0.117, 0.128, 0.117, shell)


landmarks = [(61, -64, 53, 5.18, "round"), (30, -72, 42, 4.11, "spire")]
for landmark in landmarks:
    tower(*landmark)
tower(42.75, -80.55, 30.2, 3.61, "exchange")
lots = Random(983)
for i in range(12):
    for j in range(8):
        x = 12 + 8.62 * i
        z = -36 - j * 8.91
        if z > quay(x) - 6 or lots.random() < 0.13 or (i == 4 and j == 5):
            continue
        if any(abs(x - p) < 10 and abs(z - q) < 10 for p, q, *_ in landmarks):
            continue
        h = (
            3.92
            + lots.uniform(1.7, 7.8)
            + lots.uniform(7, 24) * exp(-(((x - 56) / 43) ** 2) - ((z + 74) / 26) ** 2)
        )
        kind = "loft" if h < 12 else "blade" if (i + j) % 3 == 1 else "step"
        tower(x, z, h, lots.uniform(2.49, 3.18), kind)


def dressed_stone(folder):
    # One 64 m run of cut granite. Offset the joints every second course
    # and vary the length, mineral tint and tool marks on individual blocks.
    width, height = 1536, 384
    rng = np.random.default_rng(734)
    y, x = np.mgrid[0:height, 0:width] + 0.5
    course = (y // 16).astype(int)
    seams = 48 * np.arange(-1, 34) + 24 * (np.arange(24)[:, None] % 2)
    seams = seams + rng.uniform(-8, 8, seams.shape)
    block = np.vstack([np.searchsorted(row, x[0]) for row in seams])[course, x.astype(int)]
    dx = np.minimum(x - seams[course, block - 1], seams[course, block] - x)
    dy = np.minimum(y % 16, 16 - y % 16)
    grain = rng.normal(0, 1, x.shape)
    edge = np.minimum(dx, dy) + 0.19 * grain
    bevel = np.clip((edge - 0.64) / 2.3, 0, 1)
    stone = np.clip((edge - 0.38) / 1.09, 0, 1)
    # Broad mottling breaks up the sunlight and leaves the lower beds damp.
    def variation(scale):
        grid = rng.normal(size=(height // scale + 1, width // scale + 1))
        u, v = (x // scale).astype(int), (y // scale).astype(int)
        a, b = x / scale - u, y / scale - v
        return (
            (grid[v, u] * (1 - a) + grid[v, u + 1] * a) * (1 - b)
            + (grid[v + 1, u] * (1 - a) + grid[v + 1, u + 1] * a) * b
        )

    veins = variation(6)
    weathering = variation(48)
    gain = rng.uniform(0.62, 0.88, seams.shape)[course, block]
    tint = rng.uniform(-0.04, 0.04, seams.shape)[course, block]
    shade = gain + 0.032 * veins + 0.048 * weathering + 0.014 * grain
    shade *= 0.83 + 0.17 * np.clip((y - 100 + 6 * weathering) / 62, 0, 1)
    shade = 0.32 * (1 - stone) + shade * stone * (0.78 + 0.22 * bevel)
    color = np.stack((shade + tint, shade, shade - tint), axis=2)
    # Recessed mortar, chipped bevels and a gently uneven split face.
    gy, gx = np.gradient(0.93 * bevel + 0.14 * veins + 0.024 * grain)
    normal = np.stack((-gx, -gy, np.ones_like(gx)), axis=2)
    normal /= np.linalg.norm(normal, axis=2, keepdims=True)
    for kind, pixels in [("ashlar", color), ("mortar", normal * 0.5 + 0.5)]:
        tex = bpy.data.images.new(kind, width, height, alpha=False)
        tex.colorspace_settings.name = "Non-Color"
        tex.filepath_raw = folder + "/" + kind + ".png"
        tex.file_format = "PNG"
        rgba = np.ones((height, width, 4), dtype=np.float32)
        rgba[:, :, :3] = np.clip(pixels, 0, 1)
        tex.pixels.foreach_set(rgba.ravel())
        tex.save()
        image = bpy.data.images.load(tex.filepath_raw)
        if kind == "mortar":
            image.colorspace_settings.name = "Non-Color"
        yield image


# Each section shares its full profile with the next. A broad splayed toe
# meets the talus below the tide. The upper coping projects over a shadow
# recess and the promenade returns into solid ground at both ends.
def waterfront_wall():
    sections = []
    rails = [[], []]
    arc = 0
    for i in range(63):
        x = 6.0 + i * 0.9
        z, h = quay(x), promenade(x)
        if i:
            arc += hypot(0.9, z - quay(x - 0.9))
        profile = [
            (1.78, -7.3, (58, 71, 75)),
            (1.38, -4.28, (77, 91, 87)),
            (1.26, -3.72, (127, 131, 114)),
            (1.10, -3.62, (144, 147, 132)),
            (0.75, h - 0.57, (157, 154, 140)),
            (0.67, h - 0.48, (96, 100, 97)),
            (0.67, h - 0.33, (86, 88, 83)),
            (0.85, h - 0.33, (136, 133, 113)),
            (0.85, h - 0.09, (194, 183, 162)),
            (0.76, h, (219, 209, 187)),
            (-1.56, h, (171, 164, 147)),
            (-1.56, -7.3, (75, 85, 78)),
        ]
        sections.append([seawall.vert((x, y, z + d), c) for d, y, c in profile])
        seawall.uv.extend(((arc + 2) / 64, (y + 8.3) / 16) for d, y, c in profile)
        foot = V((x, h, z + 0.43))
        for rail, height in zip(rails, (0.48, 1.04)):
            rail.append(foot + up * height)
        if i % 2 == 0:
            village.pipe([foot, rails[1][-1]], 0.044, dark, 5)
        if i % 8 == 3:
            pole = foot - V((0, 0, 1.52))
            lamp = pole + up * 2.48
            village.pipe([pole, lamp], [0.076, 0.048], dark, 6)
            gold.box(x, lamp.y, lamp.z, 0.23, 0.31, 0.23, shell)
            village.box(x, lamp.y + 0.18, lamp.z, 0.34, 0.08, 0.34, dark)
    seawall.sheet(sections, True, True)
    seawall.face(*sections[0])
    seawall.face(*sections[-1][::-1])
    for rail in rails:
        village.pipe(rail, 0.042, dark, 5)


waterfront_wall()

# Pockets of firs and talus soften the foot of the seawall.
for i in range(67):
    z = -42 - i * 1.14
    x = 4.96 - 2.24 * sin(z * 0.167) - 1.09 * cos(z * 0.42)
    for j in range(2):
        grove(V((x + u(0.29, 1.84), 0, z + u(-0.52, 0.71))), u(1.81, 5.91))
    if i % 2:
        crag(
            mainland,
            x - 1.3,
            -8.13,
            z,
            u(1.73, 3.91),
            u(4.07, 9.71),
            u(1.78, 4.83),
            pick(palette),
            5,
        )
for i in range(47):
    x = 7 + i * 2.02
    z = quay(x)
    for j in range(3):
        grove(V((x + u(-1.38, 1.53), 0, z - u(2, 3.15))), u(1.4, 4.96))
    crag(
        mainland,
        x,
        -8.26,
        z + 2.3,
        u(1.77, 4.22),
        u(4.84, 8.07),
        u(2.09, 4.11),
        pick(palette),
        6,
    )

# Gaff cutters. Hull follows a pointed waterline and sails have real camber.
canvas = Batch("Champagne canvas", True)
cutters = Batch("Gaff cutters")


def cutter(x, z, a, size):
    right = V((cos(a), 0, -sin(a)))
    forward = right.cross(up)

    def loc(s, d, h):
        return V((x, -5, z)) + size * (s * forward + d * right + h * up)

    rows = []
    for s, w, h in [
        (-2.7, 0.5, 0.47),
        (-1.9, 0.84, 0.41),
        (-0.14, 0.92, 0.36),
        (1.15, 0.81, 0.39),
        (2.36, 0.39, 0.55),
        (3, 0, 0.67),
    ]:
        rows.append(
            [
                cutters.vert(loc(s, t * w, y), c)
                for t, y, c in [
                    (-1, h, shell),
                    (-0.91, h - 0.12, (143, 70, 40)),
                    (-0.62, -0.46, dark),
                    (0.62, -0.46, dark),
                    (0.91, h - 0.12, (143, 70, 40)),
                    (1, h, shell),
                ]
            ]
        )
    cutters.sheet(rows)
    cutters.face(*rows[0][::-1])
    cutters.face(*([r[0] for r in rows] + [r[-1] for r in reversed(rows)]))
    cutters.pipe([loc(0.26, 0, 0.28), loc(0.26, 0, 6.78)], size * 0.053, cedar, 5)
    for sign in [-1, 1]:
        cutters.pipe(
            [
                loc(-2.61, sign * 0.44, 0.51),
                loc(-1.91, sign * 0.84, 0.47),
                loc(-0.4, sign * 0.92, 0.41),
                loc(1.38, sign * 0.74, 0.46),
                loc(2.98, 0, 0.67),
            ],
            size * 0.047,
            cedar,
            4,
        )
        cutters.pipe(
            [loc(-0.11, sign * 0.82, 0.45), loc(0.26, 0, 6.38)], size * 0.017, dark, 3
        )
    cutters.pipe([loc(0.26, 0, 1.02), loc(-2.62, 0, 1.09)], size * 0.047, cedar, 5)
    for q, base, rise in [(0.19, -2.58, 6.53), (0.36, 2.92, 5.81)]:
        rows = []
        for t in [0, 0.5, 0.86, 0.99]:
            rows.append(
                [
                    canvas.vert(
                        loc(
                            q + (1 - t) * (base - q) * f,
                            0.39 * (1 - t) * sin(f * pi),
                            1.03 + (rise - 1.03) * t + f * 0.095,
                        ),
                        tone((241, 233, 216), 1 - 0.25 * sin(f * pi)),
                    )
                    for f in [0, 0.29, 0.7, 1]
                ]
            )
        canvas.sheet(rows, False, base < 0)


for position, rig in zip(
    survey["moorings"],
    [(0.52, 0.8), (0.41, 0.55), (-0.56, 0.82), (0.8, 1.1), (-0.9, 0.81)],
    strict=True,
):
    cutter(*position, *rig)


def grass_atlas(path):
    # Curved blades and seed heads are painted into a small alpha atlas.
    N = 128
    atlas = np.zeros((N, N * 4, 4), dtype=np.float32)
    atlas[:, :, :3] = 0.89
    for j in range(4):
        for _ in range(107):
            angle = u(-1.19, 1.23)
            foot = u(-0.11, 0.11)
            growth = u(0.39, 0.98) * (1 - 0.41 * abs(angle))
            seed = rng.random() < 0.14
            h = u(0.52, 0.84)
            steps = 119
            for i in range(steps):
                t = i / steps
                dx = (
                    foot
                    + 0.29 * t * sin(angle)
                    + 0.16 * t * t * sin(angle)
                    + 0.037 * t * t
                )
                x = int((j + max(0.041, min(0.96, 0.5 + dx))) * N)
                y = int((0.012 + growth * t) * N)
                brightness = min(1, h + 0.19 * t)
                if seed and t > 0.87:
                    atlas[y, x - 1 : x + 2] = (0.98, 0.98, 0.88, 1.0)
                else:
                    atlas[y, x] = (brightness, brightness, brightness, 1.0)
                    if t < 0.51:
                        atlas[y, x - 1] = (0.57, 0.58, 0.48, 1.0)
    tex = bpy.data.images.new("Coastal golden sedge", 4 * N, N, alpha=True)
    tex.filepath_raw = path
    tex.file_format = "PNG"
    tex.pixels.foreach_set(atlas.ravel())
    tex.save()
    return bpy.data.images.load(path)


def cedar_atlas(path):
    # A reproducible coastal conifer silhouette. Overlapping curled boughs
    # carry separate value bands so the crowns keep depth against the sky.
    n = 128
    image = np.zeros((n, 8 * n, 4), dtype=np.float32)
    y, x = np.mgrid[0:n, 0:n] / n
    for i in range(8):
        mask = image[:, n * i : n * (i + 1)]
        cx = 0.5 + 0.041 * np.sin(4 * y + i)
        if i >= 4:
            cx += (y - 0.5) * 0.15
        mask[(abs(x - cx) < 0.018 * (1 - y)) & (y < 0.931)] = (0.43, 0.37, 0.28, 1)
        for k in range(67):
            h = u(0.16 + 0.031 * i, 0.95)
            r = (1 - h) ** [0.86, 0.48, 0.68, 0.57, 0.26, 0.33, 0.42, 0.21][i] * u(
                0.13, 0.46
            )
            sign = 1 if k % 2 else -1
            axis = (x - cx) * sign / r
            c = u(0.46, 1.09)
            edge = 0.009 * np.sin(x * 103 + i * 7 + y * 12) + 0.004 * np.cos(
                x * 182 - 40 * y
            )
            foliage = (
                (axis >= -0.22)
                & (axis <= 1)
                & (
                    np.abs(y - h + 0.21 * r * axis + edge)
                    < 0.102 * (1 - 0.82 * axis) * (0.44 + 0.56 * r)
                )
            )
            mask[foliage] = (c * 0.86, c, c * 0.88, 1)
    tex = bpy.data.images.new("Coastal cypress stands", n * 8, n, alpha=True)
    tex.filepath_raw = path
    tex.file_format = "PNG"
    tex.pixels.foreach_set(image.ravel())
    tex.save()
    return bpy.data.images.load(path)


batches = [
    rock,
    wood,
    leaves,
    sedge,
    city,
    iron,
    gold,
    shore,
    red,
    cutters,
    canvas,
    woods,
    village,
    panes,
    highway,
    mainland,
    seawall,
    towers,
    lights_west,
    lights_east,
    lights_crown,
]
rays = [
    V((cos(i * 2.4), 0.24 + 0.27 * (i % 5), sin(i * 2.4))).normalized()
    for i in range(9)
]


def ao_tree():
    pts = []
    faces = []
    for b in [rock, wood]:
        start = len(pts)
        pts.extend(b.p)
        faces.extend([tuple(i + start for i in f) for f in b.f])
    return BVHTree.FromPolygons(pts, faces)


def build():
    with tempfile.TemporaryDirectory() as folder:
        raw = Path(folder) / "bay.glb"
        target = app / "public/tide/bay.glb"
        target.parent.mkdir(parents=True, exist_ok=True)
        base = app / "public/materials/mobile/granite-cliff"
        alb, nor = [
            bpy.data.images.load(str(base / (k + ".webp"))) for k in ["color", "normal"]
        ]
        nor.colorspace_settings.name = "Non-Color"
        alb.pack()
        nor.pack()
        texture = (
            alb,
            nor,
            grass_atlas(folder + "/sedge.png"),
            cedar_atlas(folder + "/woods.png"),
            curtain_wall(folder + "/glass.png"),
            *dressed_stone(folder),
        )
        tree = ao_tree()
        for batch in batches:
            batch.make(tree if batch in (rock, wood, leaves, sedge) else None, texture)
        bpy.ops.export_scene.gltf(
            filepath=str(raw),
            export_format="GLB",
            export_yup=True,
            export_animations=False,
            export_vertex_color="ACTIVE",
            export_all_vertex_colors=True,
            export_image_format="WEBP",
            export_image_quality=87,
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
                str(raw),
                str(target),
            ],
            cwd=app,
            check=True,
        )
        print("Tideglass", target.stat().st_size, "bytes")


if __name__ == "__main__":
    build()
