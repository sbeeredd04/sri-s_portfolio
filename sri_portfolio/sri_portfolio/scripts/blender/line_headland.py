"""Western bluff and headlands. Run with Blender --background --python line_headland.py.
Coordinates throughout are the site's metre frame, Y up and uphill towards -Z.
"""

import json
import subprocess
import tempfile
from math import cos, exp, pi, sin, sqrt, tau
from pathlib import Path
from random import Random

import bpy
import numpy as np
from mathutils import Vector as V
from mathutils.bvhtree import BVHTree

app = Path(__file__).resolve().parents[2]
# Keep the retaining wall, the building pad and the walking surface in register.
survey = json.loads(
    subprocess.check_output(
        [
            "node",
            "--input-type=module",
            "-e",
            "import {islandViews,bellPivot,cutterMoorings} from './app/lib/line-islands.mjs';"
            "import {road} from './app/lib/night-walk.mjs';"
            "import {loft} from './app/lib/line-loft.mjs';"
            "console.log(JSON.stringify({...road, views:islandViews,bellPivot,cutterMoorings, inland:loft.footprint[1]}))",
        ],
        cwd=app,
    )
)
rng = Random(5904)
u = rng.uniform
pick = rng.choice
up = V((0, 1, 0))
bpy.ops.wm.read_factory_settings(use_empty=True)


def grade(z):
    return survey["grade"] * max(0, survey["brow"] - z)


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
                    self.vert((x + dx * sx / 2, y + dy * sy, z + dz * sz / 2), tone(c, k))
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
                [self.vert(p + rad * (axis * cos(tau * j / n) + v * sin(tau * j / n)), c) for j in range(n)]
            )
        self.sheet(rows, True)
        self.face(*rows[0][::-1])
        self.face(*rows[-1])

    def make(self, tree, texture):
        mesh = bpy.data.meshes.new(self.name)
        mesh.from_pydata([(x, -z, y) for x, y, z in self.p], [], self.f)
        if self.smooth:
            mesh.polygons.foreach_set("use_smooth", np.ones(len(mesh.polygons), dtype=bool))
        mesh.update()
        mat = bpy.data.materials.new(self.name)
        mat.use_nodes = True
        mat.use_backface_culling = self not in (green, canvas, leaves, glazing)
        nodes = mat.node_tree.nodes
        bs = nodes.get("Principled BSDF")
        bs.inputs["Metallic"].default_value = self.metal
        bs.inputs["Roughness"].default_value = 0.88 - 0.53 * self.metal
        bs.inputs["Base Color"].default_value = (1, 1, 1, 1)
        if self.emit:
            bs.inputs["Emission Color"].default_value = (*self.emit, 1)
            bs.inputs["Emission Strength"].default_value = 9 if self == lens else 4.7
        if self == glazing:
            tex = nodes.new("ShaderNodeTexImage")
            tex.image = texture[2]
            mat.node_tree.links.new(tex.outputs["Color"], bs.inputs["Emission Color"])
            bs.inputs["Emission Strength"].default_value = 1.17
            bs.inputs["Roughness"].default_value = 0.24
            uv = mesh.uv_layers.new(name="Pane")
            for i, loop in enumerate(mesh.loops):
                uv.data[i].uv = self.uv[loop.vertex_index]
        if self == leaves:
            tex = nodes.new("ShaderNodeTexImage")
            tex.image = bpy.data.images.load(str(app / "public/materials/home-oak-leaves.webp"))
            tex.image.pack()
            mat.node_tree.links.new(tex.outputs["Color"], bs.inputs["Base Color"])
            mask = nodes.new("ShaderNodeMath")
            mask.operation = "GREATER_THAN"
            mask.inputs[1].default_value = 0.34
            mat.node_tree.links.new(tex.outputs["Alpha"], mask.inputs[0])
            mat.node_tree.links.new(mask.outputs[0], bs.inputs["Alpha"])
            uv = mesh.uv_layers.new(name="Sprays")
            for i, loop in enumerate(mesh.loops):
                uv.data[i].uv = self.uv[loop.vertex_index]
        if self == rock:
            tex = nodes.new("ShaderNodeTexImage")
            tex.image = texture[0]
            normal = nodes.new("ShaderNodeNormalMap")
            normal.inputs["Strength"].default_value = 0.73
            bump = nodes.new("ShaderNodeTexImage")
            bump.image = texture[1]
            mat.node_tree.links.new(bump.outputs["Color"], normal.inputs["Color"])
            mat.node_tree.links.new(normal.outputs["Normal"], bs.inputs["Normal"])
            mat.node_tree.links.new(tex.outputs["Color"], bs.inputs["Base Color"])
            uv = mesh.uv_layers.new(name="Quartz")
            for poly in mesh.polygons:
                normal = poly.normal
                a, b = [(1, 2), (0, 2), (0, 1)][max(range(3), key=lambda j: abs(normal[j]))]
                for i in poly.loop_indices:
                    p = mesh.vertices[mesh.loops[i].vertex_index].co
                    uv.data[i].uv = (p[a] * 0.33, p[b] * 0.33 + p[a] * 0.08)
        mesh.materials.append(mat)
        colors = mesh.color_attributes.new(name="Ambient", type="BYTE_COLOR", domain="POINT")
        # Bake occlusion from the actual bluff, crags, trees and buildings.
        for i, (p, c) in enumerate(zip(self.p, self.c)):
            if tree and -67 < p.z < 24 and p.y > -6:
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
green = Batch("Salt marsh", True)
leaves = Batch("Gale shaped sprays", True)
wood = Batch("Wind trained cypresses", True)
city = Batch("Hill town")
iron = Batch("Vermilion span", metal=0.31)
gold = Batch("Amber windows", emit=(1, 0.43, 0.094))
lens = Batch("Fresnel lens", emit=(1, 0.81, 0.47))
shore = Batch("Far ridges", True)
stone = (120, 114, 109)
moss = (106, 109, 67)
cedar = (105, 77, 59)
needle = (91, 126, 83)
dark = (51, 56, 63)
shell = (222, 210, 180)


# The two edges share the exact asphalt profile at the retaining wall.
def width(z):
    return 3.2 + 1.3 * sin(0.34 * z) + 0.76 * sin(0.91 * z) + 7 * exp(-(((z + 60) / 11) ** 2))


def road():
    rows = []
    for z in range(survey["max"] + 4, survey["min"] - 7, -1):
        h = grade(z) - 0.25 - 2 * max(0, z - survey["max"])
        w = width(z)
        path = [
            (-7 - w * 1.5, -8, stone),
            (-6.4 - w, -4.7, stone),
            (-6.4 - 0.5 * w, h - 2.7, stone),
            (-6.2 - 0.28 * w, h - 0.8, stone),
            (-6.1 - 0.16 * w, h - 0.15, moss),
        ]
        left = [
            rock.vert((x + u(-0.25, 0.24), y + u(-0.42, 0.34), z + u(-0.32, 0.32)), tone(c, u(0.65, 1.12)))
            for x, y, c in path
        ]
        core = [rock.vert((x, h, z), stone) for x in (survey["cliff"], survey["front"], survey["inland"])]
        right = [
            rock.vert((x + u(-0.2, 0.35), y + u(-0.5, 0.35), z + u(-0.32, 0.32)), tone(c, u(0.67, 1.1)))
            for x, y, c in [
                (16, h - 0.4, moss),
                (16 + w, h - 1, moss),
                (18 + w, h - 4, stone),
                (21 + w, -6, stone),
                (24 + w, -9, stone),
            ]
        ]
        rows.append(left + core + right)
    rock.sheet(rows)
    rock.face(*rows[0][::-1])
    rock.face(*rows[-1])


road()


def crag(batch, x, y, z, rx, h, rz, c, n=7, tilt=0):
    rows = []
    start = u(-0.5, 0.5)
    offsets = [u(0.74, 1.23) for _ in range(n)]
    lean = u(-0.3, 0.3)
    for height, f, k in [(0, 0.92, 0.58), (0.48, 1, 0.83), (0.82, 0.79, 1), (0.97, 0.43, 1.09)]:
        row = []
        for j in range(n):
            a = start + tau * j / n
            s = f * offsets[j] * u(0.87, 1.15)
            vx = rx * (cos(a) * s + height * lean)
            vy = h * (height + u(-0.09, 0.047)) + vx * tilt
            row.append(batch.vert((x + vx, y + vy, z - rz * sin(a) * s), tone(c, k * u(0.88, 1.09))))
        rows.append(row)
    batch.sheet(rows, True)
    batch.face(*rows[-1])


for j in range(113):
    z = u(survey["min"] - 1, survey["max"])
    h = grade(z)
    e = u(0.43, 1.4)
    w = width(z) * e
    x = -7.3 - w * 0.61
    top = h + u(-0.6, 0.34) - e**2 * (h + 4) * 0.64
    crag(
        rock,
        x,
        -7,
        z,
        min(1.2 + w * 0.52, (-6 - x) * 0.61),
        max(1, top + 7),
        u(1, 3),
        tone(stone, u(0.73, 1.14)),
        6,
        0.19,
    )
for j in range(70):
    z = u(survey["min"] + 1, survey["max"])
    x = pick([-1, 1])
    crag(
        rock,
        -9 - width(z) - u(1, 4) if x < 0 else 19 + width(z),
        -7,
        z,
        u(0.42, 1.5),
        u(1.8, 4.9),
        u(0.71, 3.2),
        tone(stone, u(0.62, 1.08)),
        5,
    )


# Query the triangles instead of sampling a second terrain approximation.
# These points anchor the roots, ledge grasses and far coast footings.
def terrain_level(tree, x, z):
    point = tree.ray_cast(V((x, 80, z)), -up, 100)[0]
    if point is None:
        raise ValueError(f"No surface at {x}, {z}")
    return point.y


bluff = BVHTree.FromPolygons(rock.p, rock.f)


# Trunks with twisted lateral forks and overlapping horizontal spray fans.
def spray(p, axis, side, c, cell):
    # A folded leaflet fan from the original local coastal foliage atlas.
    # The midrib rises towards the sun while its margins fold downwards.
    rows = []
    for t in [0, 0.49, 1]:
        row = []
        for k in [-1, 0, 1]:
            at = p + axis * t + side * k + up * (0.05 * sin(t * pi) - 0.07 * abs(k))
            leaves.uv.append(
                ((cell % 3 + 0.5 + 0.472 * k) * 0.25, 1 - (cell // 3 + 0.967 - 0.94 * t) * 0.5)
            )
            row.append(leaves.vert(at, tone(c, 0.65 + t * 0.44)))
        rows.append(row)
    leaves.sheet(rows)


def cypress(x, y, z, h):
    def at(a, b, c):
        return V((x + h * a, y + h * b, z + h * c))

    trunk = [
        at(0, -0.13, 0),
        at(0.001, 0.14, 0),
        at(-0.065, 0.32, 0.03),
        at(-0.15, 0.48, 0.005),
        at(-0.14, 0.61, -0.04),
        at(-0.21, 0.72, 0.0),
        at(-0.27, 0.83, 0.0),
    ]
    trunk[0].y = min(trunk[0].y, terrain_level(bluff, x, z) - 0.09)
    wood.pipe(trunk, [h * q for q in [0.088, 0.048, 0.04, 0.035, 0.024, 0.018, 0.009]], cedar, 8)
    for j in range(9):
        i = 2 + j // 3
        a = j * 2.4 + sin(z) * 0.85
        d = V((cos(a) * 0.74 - 0.31, 0, sin(a))) * h * (0.52 - 0.016 * j)
        p = trunk[i]
        q = p + d * 0.88 + up * h * (0.16 + u(0.036, 0.13) + 0.063 * (j % 3))
        b = p + d * 0.27 + up * h * 0.12
        wood.pipe(
            [p, b, b * 0.5 + q * 0.5 - up * 0.18, q - up * 0.22, q],
            [h * r for r in [0.019, 0.013, 0.011, 0.006, 0.002]],
            tone(cedar, u(0.7, 1.06)),
            6,
        )
        for k in range(4):
            a1 = a + k * 1.51
            offset = V((cos(a1), u(0.1, 0.75), sin(a1))) * h * 0.165
            tip = q + offset
            wood.pipe([q - up * 0.27, q + offset * 0.65 - up * 0.10, tip], [0.055, 0.027, 0.008], cedar, 4)
            for sprig in range(5):
                az = a1 + sprig * 1.8
                rng.random()  # Reserve the original twig seed to keep the village deterministic.
                rad = h * u(0.085, 0.154)
                c = tone(needle, u(0.84, 1.32))
                for turn in range(3):
                    a2 = az + (turn - 1) * 0.96
                    edge = V((-sin(a2), u(-0.37, 0.46), cos(a2))) * rad * 0.78
                    axis = V((cos(a2) - 0.24, u(-0.04, 0.48), sin(a2))) * rad * 1.21
                    slot = rng.randrange(6)
                    if (sprig + turn) % 3:
                        spray(tip - axis * 0.17, axis, edge, c, slot)


for z, h in [(17, 6.7), (0.39, 6.45), (-37.6, 4.36), (-55, 5.4)]:
    cypress(-7.1, grade(z) - 0.39, z, h)
for p in leaves.p + wood.p:
    if p.x > -5.96:
        p.x = -5.96 + 0.17 * (1 - exp(-5 * (p.x + 5.96)))
for i in range(220):
    z = u(-64, 20)
    x = -6.0 - u(0, 0.18)
    reach = u(0.18, 0.75)
    c = pick([(173, 127, 66), (132, 129, 62), (101, 109, 67), (164, 137, 96)])
    y = terrain_level(bluff, x, z) - 0.036
    if reach > 0.36:
        for j in range(4):
            a = j * 1.57 + 0.5
            edge = V((sin(a) * 0.31, 0, -cos(a) * 0.31))
            axis = V((0.38 * cos(a) - 0.53, u(0.78, 1.29), 0.45 * sin(a))) * reach
            spray(V((x, y, z)), axis, edge, tone(c, 1.29), rng.randrange(6))
    for j in range(16):
        a = u(0, tau)
        p = V((x, y, z)) + V((cos(a), 0, sin(a))) * 0.1
        p.y = terrain_level(bluff, p.x, p.z) - 0.038
        t = V((sin(a), 0, -cos(a))) * u(0.009, 0.028)
        q = p + V((cos(a) * 0.45 - 0.55, u(0.65, 1.34), sin(a) * 0.53)) * reach
        m = (p + q) * 0.5 + up * reach * 0.16
        green.face(
            green.vert(p - t, tone(c, 0.43)),
            green.vert(p + t, tone(c, 0.46)),
            green.vert(m + t, c),
            green.vert(m - t, c),
        )
        green.face(green.vert(m - t, c), green.vert(m + t, c), green.vert(q, tone(c, 1.21)))


# The island curls into a high saddle overlooking the channel.
def hill(x, z):
    r = sqrt(((x - 4) / 28) ** 2 + ((z + 84) / 25) ** 2)
    return (
        15.1
        - 20.9 * r**2
        + 1.12 * sin(0.24 * x - 0.18 * z)
        + 0.53 * cos(0.45 * z + 0.26 * x)
        + 2.9 * exp(-(((x + 3) / 9) ** 2) - ((z + 74) / 9) ** 2)
    )


def high(x, z):
    if survey["min"] <= z <= survey["max"] and survey["cliff"] <= x <= survey["inland"]:
        return min(grade(z) - 0.25, hill(x, z))
    return hill(x, z)


def mound(x0, z0, n, m, f):
    rows = []
    for j in range(m + 1):
        row = []
        for i in range(n + 1):
            x = x0 + i
            z = z0 - j
            h = max(-12, f(x, z))
            c = mix(stone, moss, min(1, max(0, 0.32 + sin(0.2 * x + z * 0.31) * 0.41 + h * 0.033)))
            row.append(rock.vert((x, h, z), tone(c, u(0.82, 1.14))))
        rows.append(row)
    rock.sheet(rows)


mound(-27, -55, 64, 59, high)


# Cottages step independently down the contour, with slate roof ridges,
# foundation skirts and randomly occupied windows on all inhabited slopes.
def villa(x, z, h, w, d, levels):
    wall = pick([(146, 131, 113), (160, 152, 139), (104, 124, 128), (158, 115, 86), (107, 107, 99)])
    e = h + levels * 1.34
    city.box(x, (h - 5 + e) * 0.5, z, w, e - h + 5, d, wall)
    city.box(x, e, z, w + 0.15, 0.14, d + 0.16, dark)
    city.box(x, e - 0.12, z, w + 0.083, 0.095, d + 0.08, tone(wall, 1.37))
    city.box(x, h - 0.94, z, w + 0.068, 1.77, d + 0.054, tone(stone, 0.91))
    if levels > 1:
        city.box(x, e - 1.34, z, w + 0.084, 0.087, d + 0.09, tone(wall, 1.41))
    for dx in [-1, 1]:
        city.box(
            x + dx * (w * 0.5 - 0.079), (h + e) * 0.5, z + d * 0.5, 0.14, e - h, 0.09, tone(wall, 1.21)
        )
    roof = tone(pick([dark, (127, 66, 45), (62, 77, 75)]), u(0.84, 1.21))
    ring = []
    for dz in [1, -1]:
        ring.append(
            [
                city.vert((x + t * (w / 2 + 0.05), e + 0.04 + dp, z + dz * (d / 2 + 0.06)), roof)
                for t, dp in [(-1, 0), (0, 0.72), (1, 0)]
            ]
        )
    city.sheet(ring)
    city.face(*ring[0][::-1])
    city.face(*ring[1])
    if z > -77:
        # Recessed entry with painted casing and porch lamp.
        front = z + d / 2
        city.box(x, h + 0.47, front + 0.057, 0.56, 1.03, 0.101, cedar)
        city.box(x, h + 0.1, front + 0.18, 0.79, 0.14, 0.34, stone)
        city.box(x, h + 1.06, front + 0.14, 0.74, 0.08, 0.24, tone(wall, 1.29))
        gold.box(x, h + 0.84, front + 0.12, 0.27, 0.24, 0.029, shell)
        for k in [-1, 1]:
            city.box(x + k * 0.28, h + 0.5, front + 0.086, 0.06, 1, 0.08, shell)
    if rng.random() < 0.38:
        city.box(x + w * 0.24, e + 0.51, z + d * 0.2, 0.29, 0.87, 0.31, wall)
    for k in range(levels):
        wy = e - 0.72 - 1.34 * k
        for t in [-0.26, 0.26]:
            for az in [0, 0.5 * pi, pi]:
                a = cos(az)
                b = sin(az)
                wx = x + w * t * a - (w * 0.5 + 0.03) * b
                wz = z + (d * 0.5 + 0.03) * a + d * t * b
                m = gold if rng.random() < 0.69 else city
                if az == 0:
                    city.box(wx, wy - 0.36, wz, 0.61, 0.095, 0.21, tone(wall, 1.4))
                    for dx in [-1, 1]:
                        city.box(wx + dx * 0.292, wy, wz, 0.087, 0.72, 0.09, dark)
                    city.box(wx, wy, wz + 0.022, 0.035, 0.62, 0.04, dark)
                m.face(
                    *[
                        m.vert((wx + q * a, wy + dy, wz + q * b), dark if m == city else shell)
                        for q, dy in [(-0.22, -0.31), (0.22, -0.31), (0.22, 0.31), (-0.22, 0.31)]
                    ]
                )


groves = []
for j in range(10):
    for i in range(11):
        x = -16 + 4 * i + u(-0.21, 0.21)
        z = -63 - 4 * j + u(-0.2, 0.2)
        h = hill(x, z)
        if z > -68 or h < 1.4 or (x + 6) ** 2 + (z + 74) ** 2 < 35 or x < 0 and z < -82 and z > -94:
            continue
        if rng.random() < 0.86:
            villa(x, z, h, u(2.6, 3.46), u(2.4, 3.3), pick([1, 1, 2, 2, 3]))
        else:
            for a in range(4):
                p = x + u(-1.3, 1.3)
                q = z + u(-1.3, 1.3)
                groves.append((p, hill(p, q) - 0.47, q, u(2, 4), tone(needle, u(0.74, 1.16))))
# Small windbreaks are planted just below the village, with wide coastal crowns.
for x, y, z, h, c in groves:
    wood.pipe([(x, y, z), (x - 0.32, y + 0.73 * h, z)], [0.14, 0.038], cedar, 5)
    for j in range(4):
        a = j * 2.4 + z
        tip = V((x - 0.35 + 0.64 * cos(a), y + h * (0.51 + 0.104 * j), z + 0.68 * sin(a)))
        wood.pipe([(x - 0.21, y + 0.46 * h, z), tip], [0.07, 0.025], cedar, 4)
        for k in range(4):
            t = k * 1.57 + a
            spray(
                tip + V((-0.31 * cos(t), 0, -0.31 * sin(t))),
                V((cos(t), 0.44, sin(t))) * 1.45,
                V((-sin(t), 0.18, cos(t))) * 1.05,
                c,
                k,
            )
for _ in range(51):
    x = u(-14, 12)
    z = u(-69.52, -67.4)
    if -5.4 < x < -2:
        continue
    y = max(hill(x, z), grade(z) - 0.39 if -6.2 < x < 15 else -9)
    for j in range(4):
        t = 1.57 * j + z
        spray(
            V((x, y - 0.05, z)),
            V((cos(t) - 0.5, u(0.67, 1.42), sin(t))),
            V((-sin(t), 0.11, cos(t))) * 0.8,
            tone(needle, u(0.98, 1.5)),
            j,
        )

for j in range(50):
    x = u(-24, 24)
    z = u(-104, -66)
    if hill(x, z) < 4 and hill(x, z) > -7:
        crag(rock, x, -8, z, u(2, 5), 10 + hill(x, z), u(2, 5), tone(stone, u(0.68, 0.97)), 5)

# The lantern house is built ring by ring. Watch rail, copper roof, finial.
bl, xl, zl = hill(-6, -74), -6, -74


def roundel(batch, y0, y1, r0, r1, c, n=24):
    batch.pipe([(xl, y0, zl), (xl, y1, zl)], [r0, r1], c, n)


roundel(city, bl - 3, bl + 0.58, 2.34, 2.13, dark)
roundel(city, bl + 0.41, bl + 0.55, 2.27, 2.27, shell)
roundel(city, bl + 1.12, bl + 1.19, 1.77, 1.763, tone(stone, 1.2))
roundel(city, bl + 6.65, bl + 6.74, 1.18, 1.15, dark)
roundel(city, bl + 0.58, bl + 0.89, 1.91, 1.87, shell)
roundel(city, bl + 0.89, bl + 7, 1.76, 1.06, shell)
for j in range(4):
    y = bl + 1.59 + j * 1.34
    z = zl + 1.69 - j * 0.156
    city.box(xl, y, z, 0.34, 0.72, 0.14, dark)
    gold.box(xl, y, z + 0.076, 0.215, 0.547, 0.031, shell)
    city.box(xl, y, z + 0.111, 0.25, 0.045, 0.038, dark)
    city.box(xl, y - 0.37, z + 0.026, 0.44, 0.089, 0.26, shell)
    city.box(xl - 1.69 + j * 0.156, y, zl, 0.14, 0.72, 0.34, dark)
    gold.box(xl - 1.76 + j * 0.156, y, zl, 0.042, 0.52, 0.21, shell)
for y, r in [(1.05, 1.766), (2.18, 1.645), (6.23, 1.19), (6.87, 1.123)]:
    roundel(city, bl + y, bl + y + 0.093, r, r - 0.013, shell)
roundel(city, bl + 7.75, bl + 7.82, 1.06, 1.06, (141, 93, 38))
roundel(city, bl + 9.04, bl + 9.11, 1.02, 1.02, (141, 93, 38))
roundel(city, bl + 6.96, bl + 7.35, 1.1, 1.64, shell)
roundel(city, bl + 7.34, bl + 7.48, 1.74, 1.74, dark)
roundel(city, bl + 7.48, bl + 7.91, 1, 1, dark)
roundel(lens, bl + 7.91, bl + 9.18, 0.91, 0.91, shell, 12)
roundel(city, bl + 9.18, bl + 9.38, 1.14, 1.13, dark)
roundel(city, bl + 9.38, bl + 10.18, 1.13, 0.18, (101, 66, 44))
roundel(city, bl + 10.18, bl + 10.84, 0.12, 0.04, dark, 8)
rail = []
for j in range(13):
    a = tau * j / 12
    x, z = cos(a), sin(a)

    def post(r, h):
        return (xl + x * r, bl + h, zl + z * r)

    rail.append(post(1.59, 8.08))
    city.pipe([post(1.59, 7.48), rail[-1]], 0.042, dark, 4)
    city.pipe([post(0.93, 7.91), post(0.93, 9.18)], 0.063, dark, 5)
    city.pipe([post(1.114, 9.4), post(0.17, 10.19)], 0.026, (191, 132, 60), 4)
    city.pipe([post(1.08, 6.74), post(1.58, 7.36)], 0.092, dark, 5)
    if j % 2 == 0:
        gold.pipe([post(1.63, 7.39), post(1.63, 7.48)], 0.097, shell, 4)
city.pipe(rail, 0.035, dark, 4)

# Suspension crossing in its own metre frame. Each member has an actual
# section, including the parabolic main cable, sockets and suspender rods.
orange = (219, 80, 42)
red = Batch("Beacon red", emit=(1, 0.054, 0.01))
a0 = V((-69, 0, -89))
a1 = V((-25, 0, -87))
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
                    at(s + w * i * 0.5, d + depth * j * 0.5, h + k * height * 0.5), tone(c, 0.88 + 0.12 * k)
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
        for i, (bot, top, w) in enumerate([(-2.67, 3.42, 1.39), (3.42, 11.7, 1.14), (11.7, 21.3, 0.98)]):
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
                beam(gold, s, d, 4.07, 0.235, 0.19, 0.21, shell)
            if j % 3 == 0:
                beam(gold, s, d, y, 0.185, 0.33, 0.21, shell)
        iron.pipe(cable, 0.136, orange, 7)
    beam(iron, length / 2, d, 3.41, length + 34, 0.29, 0.76, orange)
    beam(iron, length / 2, d, 3.94, length + 34, 0.12, 0.12, orange)
beam(city, length / 2, 0, 3.46, length + 34, 3.43, 0.36, dark)
for s in [-16.92, length + 16.92]:
    beam(city, s, 0, -1.81, 3, 4.6, 11.54, stone)
    p = at(s, 0, 0)
    crag(rock, p.x, -8, p.z, 7.8, 10.7, 8.8, stone, 9)

# Far mountain silhouettes have depth, two overlapping ranges around the bay.
# The far anchorage runs into the shoulder of an inhabited peninsula.
# Upturned ridges follow the suspended roadway toward the far coast.
rows = []
for j in range(28):
    row = []
    s = -12.5 - j * 3.8
    for i in range(-19, 20):
        d = i * 3.65
        r = sqrt(((s + 72) / 56) ** 2 + (d / 62) ** 2)
        h = (
            17
            - 23 * r * r
            + 2.1 * sin(0.28 * d + 0.15 * s)
            + 3.1 * cos(0.17 * d - 0.14 * s)
            + u(-1.1, 0.71)
        )
        if abs(d) < 7 and j > 1:
            h = max(h, 3.42 - abs(d) * 0.22)
        if abs(d) < 5 and 1 < j < 9:
            h = min(h, 3.47)
        color = mix(
            (78, 88, 77), (137, 137, 95), min(1, max(0, 0.51 + 0.35 * cos(0.19 * d + 0.42 * s) + 0.09 * h))
        )
        row.append(shore.vert(at(s, d, max(-12, h)), tone(color, u(0.68, 1.13))))
    rows.append(row)
shore.sheet(rows, False, True)
beam(city, -29.11, 0, 3.53, 24.4, 3.41, 0.25, dark)
for s in (-19, -24, -31, -36):
    beam(city, s, 0, 1.02, 1.43, 3.2, 4.91, stone)
for d in [-1.72, 1.72]:
    beam(iron, -29.11, d, 3.71, 24.4, 0.14, 0.43, orange)
    for j in range(6):
        beam(gold, -19 - 3.71 * j, d, 4.03, 0.21, 0.25, 0.24, shell)
for i in range(57):
    d = u(-44, 44)
    if abs(d) < 5:
        continue
    p = at(-23 - 0.42 * abs(d) + u(-6, 5), d, 0)
    crag(rock, p.x, -7.5, p.z, u(2, 8), u(4.1, 13.4), u(2, 6), tone(stone, u(0.62, 0.86)), 5)


# Overlapping blue and green ranges. The near spurs fall into the water
# and the inner ridge bends away to keep the entire shipping channel open.
def ridge(layer, a, t):
    channel = exp(-(((a - 3.74) / 0.37) ** 2))
    radius = (129 if layer == 0 else 190) + 23 * channel
    s = a + 0.021 * sin(5 * a + t * 4) + 0.008 * cos(21 * a + 2 * t)
    r = (
        radius
        + (t - 0.42) * 56
        + 8 * sin(5 * a + 0.64 * layer)
        + 3.1 * sin(31 * a)
        + 1.3 * sin(55 * a + t * 2.4)
    )
    relief = (
        17
        + 6 * sin(7 * s + layer)
        + 4 * cos(16 * s + layer * 1.92)
        + 1.04 * sin(33 * a + layer)
        + 1.29 * sin(53 * a + t * 3)
        + 0.68 * sin(78 * a)
    )
    hz = (relief + layer * 20) * (1 - 0.19 * channel)
    # Eroded shoulders replace the sharp triangular cross-sections.
    near = max(0, 1 - ((t - 0.46) * 2.25) ** 2) ** 1.62
    y = -8 + near * hz * (0.76 + 0.12 * cos(a * 7) + 0.076 * sin(6 * s - 2 * t))
    if t > 0 and t < 0.7:
        y += 2.1 * sin(a * 29 + t * 7) + 0.99 * sin(a * 67 + t * 12) + 0.54 * cos(a * 137 + 7 * t)
    return V((sin(a) * r, y, cos(a) * r))


for layer in (0, 1):
    rows = []
    n = 429 if layer == 0 else 305
    for t in [0, 0.12, 0.21, 0.29, 0.37, 0.425, 0.46, 0.55, 0.9]:
        row = []
        for i in range(n):
            a = tau * i / n
            p = ridge(layer, a, t)
            p.y += u(-0.45, 0.67)
            c = (
                mix((28, 55, 57), (96, 111, 74), 0.5 + 0.37 * sin(5 * a + 2 * t))
                if layer == 0
                else (117, 142, 161)
            )
            row.append(
                shore.vert(
                    p, tone(c, u(0.87, 1.13) + 0.24 * sin(17 * a + 0.7 * t) + 0.17 * sin(9 * t + 31 * a))
                )
            )
        rows.append(row)
    shore.sheet(rows, True, True)

# A few fishing hamlets make the lower contour readable at night. Sample
# the final ridge under each stilt house and leave the steepest spurs clear.
foothills = BVHTree.FromPolygons(shore.p, shore.f)
occupied = []
for j in range(28):
    start = u(0, tau)
    if 3.62 < start < 4.36:
        continue
    for i in range(14):
        a = start + u(-0.088, 0.088)
        p = ridge(0, a, u(0.123, 0.35))
        x, z = p.x, p.z
        if any((x - px) ** 2 + (z - pz) ** 2 < 5.1 for px, pz in occupied):
            continue
        h = terrain_level(foothills, x, z)
        if h < -4.2:
            continue
        dz = 0 if abs(sin(a)) > abs(cos(a)) else (1 if z < 0 else -1)
        dx = 0 if dz else (1 if x < 0 else -1)
        front = V((dx, 0, dz))
        right = front.cross(up)
        base = V((x, 0, z))
        levels = []
        for i, k in ((-1, -1), (-1, 1), (1, -1), (1, 1)):
            q = base + front * i * 0.65 + right * k * 0.77
            levels.append(terrain_level(foothills, q.x, q.z))
        low = min(levels) - 0.071
        top = max(levels) + 1.17
        if top - low > 3.33:
            continue
        occupied.append((x, z))
        wall = pick([(128, 106, 86), (73, 79, 73), (173, 147, 124)])
        shore.box(x, (top + low) * 0.5, z, 1.54, top - low, 1.54, wall)
        rows = []
        for s in [1, -1]:
            row = [
                shore.vert(
                    base + front * s * 0.84 + right * t * 0.84 + up * (top + (0 if t else 0.49)),
                    (72, 52, 41),
                )
                for t in [-1, 0, 1]
            ]
            rows.append(row)
        shore.sheet(rows, False, True)
        shore.face(*rows[0])
        shore.face(*rows[1][::-1])
        for offset in [-0.38, 0.38]:
            q = base + front * 0.789 + right * offset + up * (top - 0.77)
            gold.face(
                gold.vert(q - right * 0.17, shell),
                gold.vert(q - right * 0.17 + up * 0.46, shell),
                gold.vert(q + right * 0.17 + up * 0.46, shell),
                gold.vert(q + right * 0.17, shell),
            )
# Short tree-line spurs conceal the hard transition from cliff to grass.
for j in range(306):
    a = u(0, tau)
    p = ridge(0, a, u(0.29, 0.46))
    h = u(0.9, 2.75)
    p.y = terrain_level(foothills, p.x, p.z)
    if p.y < 0 or any((p.x - x) ** 2 + (p.z - z) ** 2 < 4 for x, z in occupied):
        continue
    p.y -= 0.63
    right = V((cos(a), 0, -sin(a)))
    out = right.cross(up)
    c = tone((32, 59, 54), u(0.73, 1.27))
    base = [
        shore.vert(p + (right * cos(tau * i / 4) + out * sin(tau * i / 4)) * h * 0.48, c) for i in range(4)
    ]
    top = shore.vert(p + up * h, tone(c, 1.36))
    shoulder = [
        shore.vert(
            p
            + up * h * (0.76 + 0.10 * sin(a + i))
            + (right * cos(tau * i / 4) + out * sin(tau * i / 4)) * h * 0.37,
            tone(c, 1.16),
        )
        for i in range(4)
    ]
    shore.sheet([base, shoulder], True, True)
    for i in range(4):
        shore.face(shoulder[i], shoulder[i - 1], top)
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
        cutters.pipe([loc(-0.11, sign * 0.82, 0.45), loc(0.26, 0, 6.38)], size * 0.017, dark, 3)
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
    survey["cutterMoorings"],
    [(0.52, 0.8), (0.41, 0.55), (-0.56, 0.82), (0.8, 1.1), (-0.9, 0.81)],
    strict=True,
):
    cutter(*position, *rig)


# The three shoremarks can be visited independently. Their terrain is merged
# with the existing cliff buffers. The bell rotates independently of its frame.
rng.seed(4931)
harbor = Batch("Harbor joinery", metal=0.09)
chime = Batch("Harbor bell", metal=0.56)
glazing = Batch("Harbor glass", metal=0.17)
anchors = {v["id"]: V(v["anchor"]) for v in survey["views"]}
waterline = -5.0
boot = anchors["boathouse"]
bell = anchors["bell"]
arch = anchors["arch"]
basalt = (94, 95, 97)
sandstone = (159, 139, 112)
brass = (207, 145, 67)
weathered = (101, 63, 46)
enamel = (174, 57, 39)
patina = (62, 110, 106)
indigo = (36, 58, 67)


# Horizontal granite beds stained by the tide, broken with tilted shelves.
def stack(x, z, w, d, h, c=stone, steps=13):
    rows = []
    phase = u(-0.3, 0.3)
    corr = [u(0.86, 1.14) for _ in range(steps)]
    for y, r, k in [
        (-2, 1.1, 0.38),
        (0.08, 1, 0.56),
        (0.32, 0.99, 0.86),
        (h * 0.71, 0.85, 0.96),
        (h * 0.9, 0.74, 1.13),
        (h, 0.52, 1.21),
    ]:
        row = []
        for i in range(steps):
            a = phase + tau * i / steps
            v = corr[i] * u(0.94, 1.06) * r
            f = y + (u(-0.18, 0.15) + 0.15 * sin(a * 3 + 0.42)) * (h * 0.43 if y > 0.4 else 0.63)
            row.append(
                rock.vert(
                    (x + w * (v * cos(a) - 0.15 * f / h), waterline + f, z - d * v * sin(a)),
                    tone(c, k * u(0.86, 1.08)),
                )
            )
        rows.append(row)
    rock.sheet(rows, True)
    rock.face(*rows[-1])


def skerry(x, z, rx, rz, h, n):
    stack(x, z, rx, rz, h, stone, 18)
    for i in range(n):
        a = tau * i / n + u(-0.15, 0.15)
        t = u(0.74, 1.15)
        r = u(1.1, 2.64)
        crag(
            rock,
            x + rx * t * cos(a),
            -7,
            z + rz * t * sin(a),
            r,
            2 + u(0.29, 0.84) * h / t,
            r * 0.71,
            pick((stone, basalt, sandstone)),
            6,
            u(-0.26, 0.21),
        )


# Cove shelter and two stacks landward of the bell. Keep the boat slip open.
outcrop_start = len(rock.p)
skerry(boot.x - 12.21, boot.z, 7.45, 10.3, 6.63, 16)
# Keep the inside edge of the landing clear of the cliff. Constrain all
# vertices on the front side of the bed so no face can enter the slip.
for v in rock.p[outcrop_start:]:
    v.x = min(v.x, boot.x - 6.97)
outcrop_start = len(rock.p)
stack(boot.x - 5, boot.z - 8, 5, 3.7, 3.04, basalt)
for v in rock.p[outcrop_start:]:
    v.z = min(v.z, boot.z - 4.93)
skerry(bell.x, bell.z, 6.7, 5.4, 5.1, 12)
stack(bell.x - 6.4, bell.z + 1.15, 3.1, 3.51, 3.9, basalt)
stack(bell.x + 6, bell.z - 2, 3.7, 3.63, 2.54, sandstone)
# The sea arch is a swept tube with an eroded inner vault, not a blocked port.
for k in [-1, 1]:
    skerry(arch.x + 9.2 * k, arch.z, 5.74, 5.2, 7.3 - k * 2.1, 11)
rows = []
for i in range(22):
    a = pi * i / 21
    row = []
    for j in range(11):
        b = tau * j / 11
        q = cos(b) * u(2.26, 3.32)
        x = cos(a) * (7.08 + q)
        y = sin(a) * (7.24 + q * 0.88) - 0.46 + u(-0.19, 0.19)
        z = sin(b) * u(2.25, 3.24) - 0.81 * cos(2 * a)
        row.append(rock.vert(arch + V((x, y, z)), tone(sandstone, (0.73 + 0.27 * cos(b)) * u(0.76, 1.14))))
    rows.append(row)
rock.sheet(rows, True, True)
# Intertidal stacks trailing away from the larger islands.
for p in (arch + V((-14, 0, 5)), boot + V((-16, 0, -11)), bell + V((12, 0, -4))):
    for i in range(6):
        stack(p.x + u(-3, 3), p.z + u(-1.8, 1.8), u(0.8, 1.85), u(0.91, 2.22), u(0.56, 2.1), basalt, 6)
state = rng.getstate()
stack(boot.x - 7.5, boot.z + 6.52, 1.78, 1.6, 3.47, basalt, 8)
stack(boot.x - 6.72, boot.z + 5.91, 1.48, 1.14, 1.96, stone, 7)
rng.setstate(state)
island_surface = BVHTree.FromPolygons(rock.p, rock.f)


def coastal_pine(x, z, h, lean):
    y = terrain_level(island_surface, x, z)
    assert y > waterline
    base = V((x, y, z))
    dz = u(-0.12, 0.12)
    bole = [
        base + h * V((lean * a, b, dz * (b + 0.07)))
        for a, b in [(0.0, -0.15), (-0.06, 0.17), (0.13, 0.4), (0.65, 0.64), (1, 0.83)]
    ]
    wood.pipe(bole, [h * w for w in [0.083, 0.044, 0.034, 0.025, 0.009]], cedar, 7)
    for n in range(6):
        a = n * 2.4 + z
        p = bole[2 + n // 3]
        v = V((cos(a) + lean, 0.0, sin(a))) * h * 0.34
        q = p + v + up * h * (0.11 + 0.06 * (n % 3))
        wood.pipe(
            [p, p + v * 0.37 + up * h * 0.13, q - up * h * 0.04, q],
            [h * s for s in (0.022, 0.015, 0.009, 0.002)],
            tone(cedar, 0.84),
            4,
        )
        for j in range(7):
            t = a + j * 2.4
            d = V((cos(t), u(0.04, 0.41), sin(t))) * h * u(0.17, 0.34)
            edge = V((-sin(t), u(-0.23, 0.46), cos(t))) * h * 0.173
            spray(q - d * 0.12, d, edge, tone(needle, u(0.83, 1.36)), rng.randrange(6))


for args in [
    (boot.x - 9, boot.z + 3.4, 6.4, 0.37),
    (boot.x - 13, boot.z + 1, 4.3, 0.29),
    (boot.x - 8.9, boot.z - 3.1, 5.2, 0.36),
    (bell.x - 5.2, bell.z, 4.1, -0.41),
    (arch.x - 8.8, arch.z + 0.9, 5.5, 0.31),
    (arch.x - 11, arch.z - 1.6, 3.4, 0.43),
    (arch.x + 9.3, arch.z, 4.6, 0.29),
]:
    coastal_pine(*args)
for p, x0, z0, extent in [
    (boot, -10.5, 0, 6.7),
    (arch, -9.2, 0, 4.2),
    (arch, 9.2, 0, 4.7),
    (bell, 0.0, 0, 5.6),
]:
    for _ in range(24):
        t = u(0, tau)
        r = extent * u(0.41, 1.1)
        x = p.x + x0 + r * cos(t)
        z = p.z + z0 + r * sin(t)
        if p == boot and x > boot.x - 8:
            continue
        hit = island_surface.ray_cast(V((x, 32, z)), -up, 64)[0]
        if hit is None or hit.y < waterline + 0.53:
            continue
        for j in range(3):
            a = t + j * 2.1
            spray(
                hit - up * 0.06,
                V((cos(a) * 0.94, u(0.52, 1.1), sin(a) * 0.94)),
                V((-sin(a), 0, cos(a))) * 0.68,
                pick(((98, 133, 66), (151, 143, 65), (176, 129, 69))),
                rng.randrange(6),
            )


# A working boat shed. The open tidal slip continues under the barrel roof.
def fit(p, x, y, z, w, h, d, c, material=harbor):
    material.box(p.x + x, p.y + y, p.z + z, w, h, d, c)


def rail(p, start, end, r, c, material=harbor, n=5):
    material.pipe([p + V(start), p + V(end)], r, c, n)


def shed(x, y, z, w, h, d, c, material=harbor):
    fit(boot, x, y, z, w, h, d, c, material)


def pane(x, y, z, w, h, seed, side=False):
    # Every sash has its own patch of the emission atlas. Keep a texel gutter.
    axis = V((1, 0, 0)) if side else V((0, 0, -1))
    corners = []
    for a, b in [(0, 0), (1, 0), (1, 1), (0, 1)]:
        loc = boot + V((x, y, z)) + up * h * (b - 0.5) + axis * w * (a - 0.5)
        corners.append(glazing.vert(loc, (97, 61, 34)))
        glazing.uv.append(((seed % 8 + 0.05 + 0.9 * a) / 8, ((seed // 8) % 2 + 0.025 + 0.95 * b) / 2))
    glazing.face(*corners)


def pier(x, z, top):
    rail(boot, (x, -4.18, z), (x, top, z), 0.145, weathered, n=8)
    for y in [-0.31, top - 0.12]:
        rail(boot, (x, y - 0.041, z), (x, y + 0.04, z), 0.154, indigo, n=8)
    rail(boot, (x, top, z), (x, top + 0.063, z), 0.154, brass, n=8)


for k in [-1, 1]:
    # A braced timber wharf flanks the water lane. The boarding fingers
    # are different lengths and mooring bollards remain above deck level.
    extent = 6.1 if k > 0 else 3.48
    for z in [2.19, 4.4]:
        shed((extent - 6.8) / 2, -0.21, k * z, 6.8 + extent, 0.29, 0.2, weathered)
    for j in range(13):
        # Staggered plank ends meet over two transverse joists.
        woodtone = tone((169, 114, 74), u(0.72, 1.24))
        seam = 1.19 if j % 2 else -1.84
        for start, end in [(-6.8, seam), (seam, extent)]:
            shed(
                (start + end) / 2,
                -0.05,
                k * (2.03 + j * 0.203),
                end - start - 0.018,
                0.1,
                0.192,
                tone(woodtone, 1 if start < -4 else 0.89),
            )
    for x in [1.19, -1.84, extent - 0.09]:
        shed(x, -0.176, k * 3.24, 0.168, 0.182, 2.68, weathered)
    shed(extent - 0.018, -0.158, k * 3.24, 0.09, 0.18, 2.66, cedar)
    for x in [0.88, extent - 0.47]:
        z = k * 2.11
        shed(x, 0.032, z, 0.32, 0.064, 0.169, indigo)
        for side in [-1, 1]:
            rail(boot, (x + side * 0.064, 0.063, z), (x + side * 0.097, 0.18, z), 0.043, brass, n=6)
        rail(boot, (x - 0.251, 0.182, z), (x + 0.251, 0.182, z), 0.043, brass, n=6)
        rail(boot, (x, 0.182, z), (x, -0.159, 1.735 * k), 0.026, shell)
        for h0, h1, r0, r1, color in [
            (-0.148, -0.282, 0.052, 0.139, indigo),
            (-0.282, -0.797, 0.139, 0.139, shell),
            (-0.797, -0.899, 0.139, 0.074, indigo),
        ]:
            rail(boot, (x, h0, k * 1.735), (x, h1, k * 1.735), [r0, r1], color, n=8)
    # A reefed mooring line rests on the boards beside the cleat.
    coil = []
    for j in range(51):
        a = j * tau / 16
        r = 0.16 + j * 0.0038
        coil.append(boot + V((0.94 + r * cos(a), 0.029, k * (2.66 + r * 0.78 * sin(a)))))
    coil.extend([boot + V((1.074, 0.029, k * 2.29)), boot + V((0.914, 0.13, k * 2.11))])
    harbor.pipe(coil, 0.025, (200, 149, 92), 4)
    for x in [-6, -3.3, -0.46, 2.55, extent]:
        for z in [2.19, 4.4]:
            high = 0.63 if x > 1 else -0.12
            pier(x, k * z, high)
        rail(boot, (x, -1.33, k * 2.19), (x, -0.12, k * 4.4), 0.087, cedar)
    for x in [-6, -3.3, -0.21]:
        shed(x, 1.84, k * 3.26, 0.21, 3.68, 0.23, weathered)
        rail(boot, (x, 2.42, k * 3.29), (x, 3.71, k * 2.09), 0.104, weathered)
    for j in range(27):
        x = -6.12 + j * 0.226
        for height, h in [(0.68, 1.36), (3.1, 1.02)]:
            shed(x, height, k * 3.18, 0.217, h, 0.12, tone(enamel, u(0.79, 1.12)))
    for j in range(10):
        pane(-5.7285 + 0.563 * j, 2, k * 3.151, 0.526, 1.28, j + 6, True)
        shed(-6.01 + j * 0.563, 2, k * 3.11, 0.048, 1.32, 0.09, dark)
    shed(-3.1, 1.97, k * 3.11, 6.21, 0.086, 0.083, weathered)
    for j in range(11):
        shed(-6.01 + j * 0.563, 2, k * 3.201, 0.059, 1.32, 0.107, dark)
    for y in [1.31, 1.97, 2.65, 3.52]:
        shed(-3.1, y, k * 3.24, 6.26, 0.087, 0.19, shell)
    shed(-0.14, 1.77, k * 2.63, 0.13, 3.54, 1.17, enamel)
    for j in range(6):
        shed(-0.036, 1.78, k * (2.1 + j * 0.211), 0.103, 3.56, 0.028, weathered)
    for z in [2.02, 3.26]:
        shed(0.022, 1.78, k * z, 0.13, 3.56, 0.114, shell)
    for y in [0.19, 3.34]:
        shed(0.05, y, k * 2.64, 0.137, 0.112, 1.27, shell)
    rail(boot, (0.114, 0.21, k * 2.11), (0.114, 3.29, k * 3.16), 0.063, shell)
    rail(boot, (0.04, 3.06, k * 2.62), (0.57, 3.06, k * 2.62), 0.046, dark)
    rail(boot, (0.55, 2.76, k * 2.62), (0.55, 3.01, k * 2.62), 0.127, shell, gold, 8)
    rail(boot, (0.55, 3.01, k * 2.62), (0.55, 3.17, k * 2.62), [0.247, 0.071], dark, n=8)
    # A pair of elevated timber navigation lamps at the landing.
    x = extent
    z = 4.4 * k
    rail(boot, (x, 0.61, z), (x, 1.33, z), 0.061, indigo)
    rail(boot, (x, 1.33, z), (x, 1.62, z), 0.135, shell, gold, 8)
    rail(boot, (x, 1.62, z), (x, 1.81, z), [0.198, 0.043], indigo, n=8)
shed(-6.21, 1.92, 0, 0.2, 5.48, 6.45, cedar)
for j in range(7):
    pane(-6.04, 1.86, -1.62 + j * 0.54, 0.501, 1.67, j * 3)
for j in range(8):
    shed(-5.97, 1.86, -1.89 + 0.54 * j, 0.081, 1.81, 0.081, indigo)
shed(-5.97, 1.86, 0, 0.081, 0.099, 4.1, indigo)
shed(-0.24, 3.61, 0, 0.63, 0.31, 6.92, weathered)
shed(0.083, 3.58, 0, 0.09, 0.081, 6.74, brass)


def roof(x, t):
    z = t * 3.92
    return boot + V((x, 5.59 - 2.19 * t * t + 0.29 * exp(-(((x - 0.43) / 1.59) ** 2)), z))


rows = []
for x in [-6.98, -4.53, -2, -0.54, 0.72]:
    arc = [roof(x, j / 10) for j in range(-10, 11)]
    for q in [0.05, -0.11]:
        if x in [-6.98, 0.72]:
            harbor.pipe([p + up * q for p in arc], 0.116, brass if q > 0 else weathered, 6)
    rows.append([harbor.vert(p, tone(patina, u(0.77, 1.16))) for p in arc])
harbor.sheet(rows)
# The soffit has its own thickness and inner color.
inner = [[harbor.vert(harbor.p[i] - up * 0.069, weathered) for i in row[::-1]] for row in rows]
harbor.sheet(inner)
for j in [0, -1]:
    harbor.sheet([[row[j] for row in rows], [row[-j - 1] for row in inner]], False, j < 0)
for j in range(-10, 11):
    harbor.pipe([roof(x, j / 10) + up * 0.019 for x in [-6.98, -4.53, -2, -0.54, 0.72]], 0.028, indigo, 4)
# Fanlight follows the front rib, with individual muntins and a lifting beam.
for j in range(-7, 8):
    z = j * 0.414
    h = roof(-0.13, z / 3.92).y - boot.y - 3.83
    pane(-0.16, 3.72 + h / 2, z, 0.389, h, j + 7)
    shed(-0.067, 3.72 + h / 2, z + 0.199, 0.109, h + 0.119, 0.041, dark)
shed(-0.011, 4.33, 0, 0.124, 0.074, 5.92, dark)
shed(-0.65, 4.04, 0, 4.64, 0.217, 0.21, weathered)
rail(boot, (1.46, 4.02, 0), (1.46, 1.33, 0), 0.027, indigo)
rail(boot, (1.46, 1.29, 0), (1.46, 1.53, 0), 0.117, brass)
# Copper ship's bell suspended inside an open oak frame. A small harbor
# light above the cap marks the channel even in the nighttime scene.
fit(bell, 0, -1.14, 0, 3.58, 2.23, 3.53, basalt)
fit(bell, 0, 0.021, 0, 3.87, 0.139, 3.87, sandstone)
for k in [-1, 1]:
    for n in [-1, 1]:
        rail(bell, (1.41 * k, 0, 1.41 * n), (0.94 * k, 5.17, 0.94 * n), 0.171, weathered, n=7)
        rail(bell, (1.3 * k, 0.74, 1.3 * n), (-1.06 * k, 3.79, 1.06 * n), 0.083, enamel)
        rail(bell, (1.3 * k, 0.74, 1.3 * n), (1.06 * k, 3.79, -1.06 * n), 0.083, enamel)
        for y, d in [(0.56, 1.36), (3.72, 1.06), (5.16, 0.95)]:
            fit(bell, k * d, y, n * d, 0.42, 0.113, 0.42, brass)
    fit(bell, 0, 3.71, k * 1.06, 2.49, 0.17, 0.23, weathered)
    fit(bell, k * 1.06, 3.71, 0, 0.23, 0.17, 2.49, weathered)
    fit(bell, 0, 5.16, k * 0.93, 2.49, 0.18, 0.23, weathered)
pivot = V(survey["bellPivot"])
fit(pivot, 0, 0, 0, 0.291, 0.281, 2.17, indigo)
for y, r, h, w in [
    (5.04, 0.16, 4.83, 0.33),
    (4.83, 0.34, 4.47, 0.42),
    (4.47, 0.42, 4.19, 0.59),
    (4.19, 0.61, 4.12, 0.62),
    (4.12, 0.089, 3.86, 0.089),
]:
    rail(pivot, (0, y - 5.09, 0), (0, h - 5.09, 0), [r, w], brass, chime, 14)
for y, r, h, w, c in [
    (5.21, 2.24, 5.34, 2.24, cedar),
    (5.34, 2.25, 6.65, 0.56, patina),
    (6.65, 0.61, 6.76, 0.61, brass),
    (7.39, 0.75, 7.83, 0.121, indigo),
]:
    rail(bell, (0, y, 0), (0, h, 0), [r, w], c, n=8)
rail(bell, (0, 6.76, 0), (0, 7.39, 0), 0.47, shell, lens, 10)
for j in range(8):
    a = tau * j / 8
    rail(bell, (0.5 * cos(a), 6.72, 0.5 * sin(a)), (0.5 * cos(a), 7.45, 0.5 * sin(a)), 0.046, indigo)


# Granitic striations use nested periodic fields, mapped to the dominant face.
def salt(path):
    N = 512
    y, x = np.mgrid[:N, :N] / N
    rng = np.random.default_rng(1313)

    def field(F, G, X=x, Y=y):
        f = rng.normal(0, 1, (F, G))
        a = X * G
        b = Y * F
        i = np.floor(a).astype(int) % G
        j = np.floor(b).astype(int) % F
        k = (i + 1) % G
        next_j = (j + 1) % F
        s = a % 1
        t = b % 1
        return (1 - t) * (f[j, i] * (1 - s) + f[j, k] * s) + t * (f[next_j, i] * (1 - s) + f[next_j, k] * s)

    warp = y + 0.03 * field(5, 6) + 0.009 * field(14, 12)
    veins = field(49, 13, x, warp) + 0.28 * field(110, 52)
    base = field(3, 4) * 0.09 + field(7, 10) * 0.08 + field(16, 19) * 0.076 + field(39, 42) * 0.063
    value = np.clip(
        0.79 + base + 0.078 * veins + 0.105 * rng.normal(size=(N, N)) + 0.087 * np.exp(-16 * veins**2),
        0.13,
        1,
    )
    img = bpy.data.images.new("Quartz and schist", N, N, alpha=False)
    img.filepath_raw = path
    img.file_format = "JPEG"
    pix = np.ones((N, N, 4))
    pix[:, :, :3] = value[:, :, None]
    img.pixels.foreach_set(pix.astype(np.float32).ravel())
    img.save()
    albedo = bpy.data.images.load(path)
    albedo.pack()
    # Flake edges in the normal map follow the same quartz veins as the pigment.
    height = base * 8 + 0.21 * veins + 0.055 * rng.normal(size=(N, N))
    gx = np.roll(height, 1, 1) - np.roll(height, -1, 1)
    gy = np.roll(height, 1, 0) - np.roll(height, -1, 0)
    n = np.dstack([gx, gy, np.ones_like(gx)])
    pix[:, :, :3] = 0.5 + 0.5 * n / np.linalg.norm(n, axis=2, keepdims=True)
    normal = bpy.data.images.new("Schist normal", N, N, alpha=False)
    normal.colorspace_settings.name = "Non-Color"
    normal.filepath_raw = path[:-4] + "-normal.jpg"
    normal.file_format = "JPEG"
    normal.pixels.foreach_set(pix.astype(np.float32).ravel())
    normal.save()
    normal.pack()
    return albedo, normal


def atelier(path):
    # Sixteen uneven pools of amber light on sanded glass. Dark glazing bars
    # remain actual geometry so their edges stay sharp from oblique angles.
    y, x = np.mgrid[:128, :256]
    pane = x // 32 + (y // 64) * 8
    u = (x % 32) / 32
    v = (y % 64) / 64
    spot = np.exp(
        -((u - 0.53 + 0.29 * np.sin(pane * 3.3)) ** 2 * 2 + (v - 0.32 + 0.16 * np.cos(pane)) ** 2 * 4.8)
    )
    shade = np.minimum(1, 0.54 + 0.57 * np.sin(np.pi * u) ** 0.66) * (0.82 + 0.18 * np.sin(np.pi * v))
    lamp = (0.46 + 0.52 * spot) * (0.86 + 0.14 * np.sin(pane * 2.8)) * shade
    lamp += np.random.default_rng(131).normal(0, 0.011, lamp.shape)
    rgba = np.ones((128, 256, 4))
    rgba[:, :, 0] = lamp
    rgba[:, :, 1] = lamp * (0.49 + 0.29 * spot)
    rgba[:, :, 2] = lamp * (0.21 + 0.21 * spot)
    image = bpy.data.images.new("Wharf lantern", 256, 128, alpha=False)
    image.filepath_raw = path
    image.file_format = "JPEG"
    image.pixels.foreach_set(np.clip(rgba, 0, 1).astype(np.float32).ravel())
    image.save()
    light = bpy.data.images.load(path)
    light.pack()
    return light


batches = [
    rock,
    harbor,
    chime,
    glazing,
    cutters,
    green,
    leaves,
    wood,
    city,
    iron,
    gold,
    lens,
    shore,
    red,
    canvas,
]
rays = [V((cos(i * 2.4), 0.28 + 0.3 * (i % 4), sin(i * 2.4))).normalized() for i in range(9)]


def ao_tree():
    pts = []
    faces = []
    for b in [rock, harbor, city, wood, green]:
        start = len(pts)
        pts.extend(b.p)
        faces.extend([tuple(i + start for i in f) for f in b.f])
    return BVHTree.FromPolygons(pts, faces)


def build():
    with tempfile.TemporaryDirectory() as folder:
        raw = Path(folder) / "headland.glb"
        target = app / "public/night-line/headland.glb"
        texture = (*salt(folder + "/granite.jpg"), atelier(folder + "/wharf.jpg"))
        tree = ao_tree()
        for batch in batches:
            batch.make(tree if batch in (rock, harbor, wood, green, leaves) else None, texture)
        bpy.ops.export_scene.gltf(
            filepath=str(raw),
            export_format="GLB",
            export_yup=True,
            export_animations=False,
            export_vertex_color="ACTIVE",
            export_all_vertex_colors=True,
            export_image_format="JPEG",
            export_jpeg_quality=86,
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
        print("Headland", target.stat().st_size, "bytes")


if __name__ == "__main__":
    build()
