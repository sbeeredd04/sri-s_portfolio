"""Model the cable car and the uphill row for Night Line. Measurements in metres.
blender -b --factory-startup --python-exit-code 1 -P scripts/blender/line_transit.py
"""

from collections import defaultdict
from math import atan2, cos, sin, pi, sqrt
from pathlib import Path
from random import Random
import json
import subprocess
import tempfile

import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

APP = Path(__file__).resolve().parents[2]
# Share rail gauge, axle spacings, hill grade and doors with the browser.
survey = json.loads(
    subprocess.check_output(
        [
            "node",
            "--input-type=module",
            "-e",
            "import {road,track,portals} from './app/lib/night-walk.mjs';"
            "console.log(JSON.stringify({road,track,portals}))",
        ],
        cwd=APP,
    )
)
road, track = survey["road"], survey["track"]
doors = {entry["id"]: entry["z"] for entry in survey["portals"]}
GOLD = "EDBA64"
OAK = "974819"
SEAT = "DC883E"
TRIM = "FFF1C7"
ROOF = "25313B"
IRON = "343441"
RED = "C42521"
BERRY = "790E1D"
LAMP = "FFE6B6"
rng = Random(619)
pieces = defaultdict(list)
# One draw call per finish. Tint, weathering, and occlusion live in corner data.
finishes = {
    "wood": (0.49, 0.04, None),
    "lacquer": (0.29, 0.15, None),
    "metal": (0.28, 0.64, None),
    "pane": (0.17, 0.25, (0.024, 0.035, 0.049)),
    "amber": (0.43, 0, (0.95, 0.347, 0.065)),
    "opal": (0.4, 0, (4.4, 2.5, 0.92)),
    "golden": (0.53, 0.16, (0.29, 0.092, 0.013)),
    "warm": (0.43, 0.1, (0.089, 0.028, 0.009)),
    "siding": (0.66, 0.0, None),
    "drapes": (0.28, 0.11, None),
    "diffuser": (0.53, 0.03, (0.48, 0.172, 0.032)),
    "ceiling": (0.5, 0.02, (2.2, 1.25, 0.46)),
    "vinyl": (0.33, 0.17, (0.003, 0.002, 0.002)),
}


def v3(x, y, z):
    return Vector((x, y, z))


def color(hexcode):
    return tuple((ch / 255) ** 2.2 for ch in bytes.fromhex(hexcode))


def face(points, paint, finish="wood", normal=None):
    points = [Vector(p) for p in points]
    if (
        normal is not None
        and (points[1] - points[0]).cross(points[2] - points[0]).dot(Vector(normal)) < 0
    ):
        points.reverse()
    pieces[finish].append((points, color(paint)))


def block(x, y, z, w, h, d, c, finish="wood", angle=0):
    points = [
        v3(
            x + i * w / 2 * cos(angle) - k * d / 2 * sin(angle),
            y + j * h / 2,
            z + i * w / 2 * sin(angle) + k * d / 2 * cos(angle),
        )
        for i in [-1, 1]
        for j in [-1, 1]
        for k in [-1, 1]
    ]
    for ids in ((0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)):
        face([points[i] for i in ids], c, finish)


def bar(start, end, r, paint=GOLD, finish="metal", n=8, r2=None):
    a, b = Vector(start), Vector(end)
    direction = (b - a).normalized()
    u = direction.cross(v3(1, 0, 0) if abs(direction.x) < 0.8 else v3(0, 0, 1)).normalized()
    v = direction.cross(u)
    ring = [u * cos(i * 2 * pi / n) + v * sin(i * 2 * pi / n) for i in range(n)]
    p = [a + k * r for k in ring]
    q = [b + k * (r if r2 is None else r2) for k in ring]
    face(p[::-1], paint, finish)
    face(q, paint, finish)
    for j in range(n):
        face([p[j - 1], p[j], q[j], q[j - 1]], paint, finish)


def label(text, pos, width, height, paint=TRIM, finish="golden", sign=1, tracking=1.03):
    # Raised cast-metal lettering. The west-facing shop fronts read towards -Z.
    curve = bpy.data.curves.new("Letterpress", "FONT")
    path = Path("/System/Library/Fonts/Supplemental/Georgia Bold.ttf")
    if path.exists():
        curve.font = bpy.data.fonts.load(str(path), check_existing=True)
    curve.body = text
    curve.space_character = tracking
    curve.resolution_u = 2
    curve.align_x = "CENTER"
    curve.align_y = "CENTER"
    obj = bpy.data.objects.new("Temporary matrix", curve)
    bpy.context.collection.objects.link(obj)
    bpy.context.view_layer.update()
    mesh = obj.to_mesh()
    center = (Vector(obj.bound_box[0]) + Vector(obj.bound_box[6])) * 0.5
    x, y, z = pos

    def cast(p):
        u = (p.x - center.x) * width / obj.dimensions.x
        h = (p.y - center.y) * height / obj.dimensions.y
        return (x + u * sign, y + h, z) if sign else (x, y + h, z + u)

    for tri in mesh.polygons:
        face(
            [cast(mesh.vertices[i].co) for i in tri.vertices],
            paint,
            finish,
            (0, 0, sign) if sign else (-1, 0, 0),
        )
    obj.to_mesh_clear()
    bpy.data.objects.remove(obj, do_unlink=True)


def cab_roof(y, half, depth, rise, paint):
    # Roll the sheet roof across eleven ribs and close the end fascias.
    offsets = [-1, -0.955, -0.88, -0.76, -0.4, 0, 0.4, 0.76, 0.88, 0.955, 1]
    arc = [(f * half, y + rise * sqrt(max(0, 1 - f * f))) for f in offsets]
    for side in (-1, 1):
        face([(x, h, depth * side) for x, h in arc], paint, "lacquer", (0, 0, side))
    for (x, h), (u, v) in zip(arc, arc[1:]):
        face([(x, h, -depth), (x, h, depth), (u, v, depth), (u, v, -depth)], paint, "lacquer")
    face([(-half, y, -depth), (half, y, -depth), (half, y, depth), (-half, y, depth)], "8D4F2D", "warm")


def bogie():
    # Each assembly pitches about its own centre, with four wheel treads at
    # 1100 mm gauge. The central bearing sits under a narrow chassis spine.
    block(0, 0.393, 0, 1.526, 0.107, 0.425, IRON, "metal")
    bar((0, 0.414, 0), (0, 0.492, 0), 0.146, "785742", "metal", 12)
    for wx in (-1, 1):
        block(wx * 0.735, 0.293, 0, 0.115, 0.206, 1.465, ROOF, "metal")
        for k in range(5):
            block(wx * 0.82, 0.204 + k * 0.034, 0, 0.055, 0.022, 0.5 + k * 0.091, "554A45", "metal")
    for z in (-track["axle"], track["axle"]):
        bar((-0.89, 0.258, z), (0.89, 0.258, z), 0.084, IRON)
        for side in (-1, 1):
            for x, r, d, c in [
                (track["gauge"] / 2, 0.258, 0.13, "514C47"),
                (0.63, 0.194, 0.03, IRON),
                (0.87, 0.123, 0.06, "665347"),
                (0.906, 0.068, 0.021, GOLD),
            ]:
                bar((side * (x - d / 2), 0.258, z), (side * (x + d / 2), 0.258, z), r, c, n=16)


def tram():
    block(0, 0.554, 0, 0.685, 0.134, 7.74, IRON, "metal")
    block(0, 0.687, 0, 2.17, 0.14, 7.91, OAK, "warm")
    for side in [-1, 1]:
        # Two interior bench seats face each other across the aisle.
        for k in range(6):
            block(side * (0.503 + 0.078 * k), 1.187, 0, 0.07, 0.042, 3.212, SEAT, "warm")
            block(side * (0.875 + 0.01 * k), 1.249 + 0.079 * k, 0, 0.057, 0.066, 3.214, OAK, "warm")
        for z in [-1.325, 0, 1.325]:
            block(side * 0.715, 0.969, z, 0.075, 0.401, 0.084, IRON)
            bar((side * 0.428, 0.832, z), (side * 0.715, 1.158, z), 0.022, IRON)
        for z in [-1.37, -0.691, 0, 0.691, 1.37]:
            bar((side * 0.345, 2.771, z), (side * 0.345, 2.506, z), 0.019)
            bar((side * 0.345, 2.499, z - 0.099), (side * 0.345, 2.499, z + 0.099), 0.024, OAK)
    # The gripman's forward lever has a notched sector and a wooden handle.
    for direction in [-1, 1]:
        foot = 3.566 * direction
        bar((0, 0.763, foot), (0, 1.497, foot), 0.064, IRON)
        bar((0, 1.48, foot), (0, 1.799, 3.369 * direction), 0.029)
        bar((-0.143, 1.805, 3.369 * direction), (0.143, 1.805, 3.369 * direction), 0.034, OAK, "warm")
        for sign in [-1, 1]:
            bar((0.061 * sign, 1.46, foot), (0.093 * sign, 1.46, foot), 0.13, GOLD, "metal", 16)
        # Ceiling bell and suspension socket.
        bar((0, 2.723, 4.016 * direction), (0, 2.862, 4.016 * direction), 0.035, IRON)
        bar(
            (0, 2.729, 4.016 * direction), (0, 2.613, 4.016 * direction), 0.028, GOLD, "metal", 12, 0.077
        )
    for k in range(13):
        block(
            (k - 6) * 0.159, 0.761, 0, 0.152, 0.032, 7.86, rng.choice([OAK, "A15127", "B75D24"]), "warm"
        )
    for s in (-1, 1):
        block(1.089 * s, 0.645, 0, 0.086, 0.177, 7.88, BERRY, "lacquer")
        block(1.12 * s, 0.707, 0, 0.035, 0.031, 7.9, GOLD, "golden")
        block(1.052 * s, 0.387, 0, 0.325, 0.086, 7.79, IRON, "metal")
        block(1.052 * s, 0.443, 0, 0.335, 0.042, 7.79, "AD6A35", "warm")
        for z in [-3.66, -2.34, -1.46, 0, 1.46, 2.34, 3.66]:
            bar((s * 1.17, 0.369, z), (s * 0.74, 0.548, z), 0.039, IRON)
        # Mahogany enclosed saloon with raised panels, gold leaf and clerestories.
        for x, y, w, h, d, c, f in [
            (0.978, 1.205, 0.10, 0.915, 3.49, RED, "lacquer"),
            (1.03, 0.815, 0.024, 0.034, 3.46, GOLD, "golden"),
            (1.03, 1.518, 0.024, 0.034, 3.46, GOLD, "golden"),
            (0.97, 1.635, 0.165, 0.087, 3.57, OAK, "warm"),
            (0.99, 2.662, 0.121, 0.13, 3.56, SEAT, "warm"),
            (0.998, 2.795, 0.153, 0.112, 7.96, OAK, "warm"),
        ]:
            block(s * x, y, 0, w, h, d, c, f)
        for k in range(-2, 3):
            z = k * 0.68
            block(s * 1.032, 1.159, z, 0.052, 0.566, 0.63, BERRY, "lacquer")
            block(s * 1.06, 1.159, z, 0.016, 0.504, 0.565, RED, "lacquer")
            block(s * 0.973, 2.484, z, 0.024, 0.18, 0.623, "FFCA79", "amber")
            block(s * 0.981, 2.376, z, 0.095, 0.046, 0.653, SEAT, "golden")
        for k in range(6):
            z = (k - 2.5) * 0.68
            block(s * 0.981, 2.209, z, 0.109, 1.17, 0.086, OAK, "warm")
            block(s * 1.043, 2.209, z, 0.026, 1.155, 0.039, GOLD, "golden")
        for y in [1.776, 1.93]:
            bar((1.088 * s, y, -1.732), (1.088 * s, y, 1.732), 0.016)
        # Clerestory and its individual leaded windows
        block(s * 0.605, 3.123, 0, 0.075, 0.32, 6.15, "763315", "warm")
        block(s * 0.65, 3.156, 0, 0.017, 0.165, 6.05, "B68740", "diffuser")
        for k in range(14):
            block(s * 0.664, 3.156, -2.976 + k * 0.458, 0.035, 0.211, 0.043, OAK, "warm")
        # Open outer benches are oriented toward the street.
        for e in (1, -1):
            for k in range(5):
                block(s * (0.308 + 0.092 * k), 1.171, e * 2.724, 0.083, 0.045, 1.526, SEAT, "warm")
                block(s * 0.271, 1.243 + k * 0.084, e * 2.724, 0.062, 0.074, 1.54, OAK, "warm")
            for z in (2.08, 3.34):
                block(0.465 * s, 0.95, z * e, 0.072, 0.375, 0.091, IRON)
                bar((s * 0.311, 0.805, z * e), (s * 0.712, 1.146, z * e), 0.029, IRON)
            for z in [1.735, 2.83, 3.785]:
                bar((s * 1.073, 0.686, z * e), (s * 1.073, 2.814, z * e), 0.031)
                for y in (0.81, 1.65, 2.635):
                    bar((s * 1.073, y - 0.042, z * e), (s * 1.073, y + 0.042, z * e), 0.046, "BF7733")
                bar((s * 1.073, 2.45, z * e), (s * 0.779, 2.772, z * e), 0.018)
            block(0.618 * s, 1.211, e * 1.706, 0.725, 0.896, 0.087, OAK, "warm")
            block(0.618 * s, 2.598, e * 1.706, 0.725, 0.327, 0.083, "FFCA83", "amber")
            block(0.267 * s, 2.029, e * 1.70, 0.062, 1.514, 0.115, SEAT, "warm")
            block(0.62 * s, 1.732, e * 1.708, 0.767, 0.175, 0.11, SEAT, "warm")
            block(0.89 * s, 1.722, 3.833 * e, 0.101, 2.018, 0.11, OAK, "warm")
    cab_roof(2.798, 1.223, 4.038, 0.246, ROOF)
    cab_roof(3.285, 0.729, 3.165, 0.154, "512D20")
    for e in (1, -1):
        # Segmented curved apron and brass bands return around both end posts.
        for h, k, c, f in [
            (0.714, 1.567, RED, "lacquer"),
            (0.77, 0.807, GOLD, "golden"),
            (1.431, 1.467, GOLD, "golden"),
            (1.521, 1.604, BERRY, "lacquer"),
            (1.604, 1.681, SEAT, "warm"),
            (0.582, 0.702, ROOF, "metal"),
        ]:
            extra = 0 if c == RED else 0.013
            arc = [(v, e * (3.921 - 0.138 * v * v + extra)) for v in (i * 0.18 for i in range(-6, 7))]
            for (x, z), (u, w) in zip(arc, arc[1:]):
                face([(x, h, z), (u, h, w), (u, k, w), (x, k, z)], c, f, (0, 0, e))
                face([(x, k, z), (u, k, w), (u, k, 3.712 * e), (x, k, 3.712 * e)], c, f, (0, 1, 0))
        block(0, 1.104, 3.744 * e, 2.09, 0.85, 0.085, BERRY, "warm")
        block(0, 0.559, 3.92 * e, 2.203, 0.126, 0.187, IRON, "metal")
        for k in range(-5, 6):
            bar((k * 0.165, 0.536, 3.857 * e), (k * 0.165, 0.379, 4.017 * e), 0.023, IRON, n=6)
        block(0, 0.376, 4.017 * e, 1.821, 0.065, 0.048, BERRY, "metal")
        for x in (-0.505, 0.505):
            label("12", (x, 1.126, 3.915 * e), 0.196, 0.192, TRIM, "golden", e)
            bar((x, 0.797, 3.826 * e), (x, 2.763, 3.826 * e), 0.034)
            bar((x, 0.89, 3.91 * e), (x, 0.89, 3.96 * e), 0.047, "FFC152", "amber")
        for a, b, r, c, f in [
            (3.87, 3.979, 0.227, BERRY, "lacquer"),
            (3.975, 4.02, 0.198, GOLD, "metal"),
            (4.02, 4.069, 0.176, IRON, "metal"),
            (4.068, 4.079, 0.157, GOLD, "golden"),
            (4.078, 4.097, 0.131, LAMP, "opal"),
        ]:
            bar((0, 1.12, e * a), (0, 1.12, e * b), r, c, f, n=24)
        block(0, 2.623, 3.89 * e, 1.789, 0.313, 0.105, OAK, "warm")
        block(0, 2.623, 3.946 * e, 1.703, 0.25, 0.042, GOLD, "golden")
        block(0, 2.623, 3.974 * e, 1.66, 0.216, 0.025, ROOF)
        label("NIGHT   LINE", (0, 2.625, 3.991 * e), 1.431, 0.141, TRIM, "amber", e, 1.18)
        block(0, 3.147, e * 3.056, 1.215, 0.316, 0.058, OAK, "warm")
        block(0, 3.167, e * 3.096, 1.127, 0.144, 0.041, "C19758", "diffuser")
        for x in (-0.265, 0.265, 0):
            block(x, 3.157, e * 3.129, 0.033, 0.19, 0.033, OAK, "warm")
        for x in (-1, 1):
            bar((x * 1.201, 2.81, 4.044 * e), (x * 1.201, 2.81, 0), 0.024, GOLD)
    for k in range(-4, 5):
        block(0, 2.744, 0.83 * k, 0.26, 0.052, 0.24, OAK, "warm")
        bar((0, 2.735, 0.83 * k), (0, 2.654, 0.83 * k), 0.117, "C9B278", "ceiling", 12, 0.077)


def patina(siding):
    """Tangent normals for lapped pine and hand-rolled enamel at one tile per metre."""
    n = 256
    r = np.random.default_rng(26)
    y, x = np.mgrid[:n, :n] / n
    if siding:
        relief = 0.012 * ((y * 6) % 1)
        for i in range(15):
            relief += 0.000045 * np.sin(
                2 * pi * (r.integers(55, 112) * y + 2 * x + 0.6 * np.sin(6 * pi * x))
            )
        relief += 0.00017 * r.normal(size=(n, n))
    else:
        relief = 0.00008 * r.normal(size=(n, n)) + 0.00018 * np.cos(2 * pi * (x * 4 + y * 2))
    grad = [(np.roll(relief, 1, i) - np.roll(relief, -1, i)) * n / 2 for i in (1, 0)]
    normals = np.dstack(grad + [np.ones_like(x)])
    normals /= np.linalg.norm(normals, axis=2, keepdims=True)
    data = np.dstack((0.5 + 0.5 * normals, np.ones_like(x)))
    image = bpy.data.images.new("Painted cedar" if siding else "Baked enamel", n, n, alpha=False)
    image.colorspace_settings.name = "Non-Color"
    image.pixels.foreach_set(data.astype(np.float32).ravel())
    image.pack()
    return image


def lamplight():
    """Emission falloff through a folded linen shade, computed in pane space."""
    n = 128
    y, x = np.mgrid[:n, :n] / n
    folds = (0.62 + 0.21 * np.cos(22 * pi * x) + 0.085 * np.cos(52 * pi * x)) * np.exp(-8 * x * (1 - x))
    value = (0.37 + 0.63 * np.exp(-5.8 * (y - 0.62) ** 2)) * (1 - folds)
    inside = np.exp(-8 * ((x - 0.47) ** 2 + (y - 0.73) ** 2))
    value *= 0.47 + 0.53 * inside
    data = np.dstack(
        (value, 0.212 * value + 0.21 * value**2, 0.028 * value + 0.063 * value**2, np.ones_like(x))
    )
    img = bpy.data.images.new("Folded linen", n, n, alpha=False)
    img.pixels.foreach_set(data.astype(np.float32).ravel())
    img.pack()
    return img


def material(name):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    mat.use_backface_culling = True
    nodes = mat.node_tree.nodes
    link = mat.node_tree.links.new
    bs = nodes.get("Principled BSDF")
    rough, metallic, glow = finishes[name]
    bs.inputs["Roughness"].default_value = rough
    bs.inputs["Metallic"].default_value = metallic
    tint = nodes.new("ShaderNodeVertexColor")
    tint.layer_name = "Pigment"
    link(tint.outputs["Color"], bs.inputs["Base Color"])
    if glow:
        factor = max(1, max(glow))
        bs.inputs["Emission Color"].default_value = (*[v / factor for v in glow], 1)
        bs.inputs["Emission Strength"].default_value = factor
    if name == "drapes":
        tex = nodes.new("ShaderNodeTexImage")
        tex.image = lamplight()
        link(tex.outputs["Color"], bs.inputs["Emission Color"])
        bs.inputs["Emission Strength"].default_value = 1.33
    if name in ("siding", "lacquer"):
        nmap = nodes.new("ShaderNodeNormalMap")
        nmap.inputs["Strength"].default_value = 0.76
        tex = nodes.new("ShaderNodeTexImage")
        tex.image = patina(name == "siding")
        link(tex.outputs[0], nmap.inputs[1])
        link(nmap.outputs[0], bs.inputs["Normal"])
    return mat


def make_mesh(model):
    geom, indices, paints = [], [], []
    group_indices = list(pieces)
    for i, group in enumerate(group_indices):
        for verts, col in pieces[group]:
            indices.append(tuple(range(len(geom), len(geom) + len(verts))))
            geom.extend(verts)
            paints.append((i, col))
    # Blender is Z-up. Restore Three's original right-handed frame on GLTF export.
    mesh = bpy.data.meshes.new(model)
    mesh.from_pydata([(v.x, -v.z, v.y) for v in geom], [], indices)
    mesh.update()
    obj = bpy.data.objects.new(model, mesh)
    bpy.context.collection.objects.link(obj)
    for group in group_indices:
        mesh.materials.append(material(group))
    # Cast short rays into the complete assembly for contact shadows, including
    # occlusion between separate finishes such as a gilded edge beneath an eave.
    bvh = BVHTree.FromPolygons(geom, indices)
    uv = mesh.uv_layers.new()
    layer = mesh.color_attributes.new(name="Pigment", type="BYTE_COLOR", domain="CORNER")
    mesh.color_attributes.active_color = layer
    rays = 21 if model == "tram" else 13
    sky = []
    for j in range(rays):
        y = -1 + (2 * j + 1) / rays
        sky.append(v3(cos(j * 2.4) * sqrt(1 - y * y), y, sin(j * 2.4) * sqrt(1 - y * y)))

    def occlusion(p, n, hemi):
        p = p + n * 0.009
        occ = 0
        for v in hemi:
            dist = bvh.ray_cast(p, v, 0.643)[3]
            if dist is not None:
                occ += 1 - dist / 0.643
        return 1 - 0.8 * occ / max(len(hemi), 1)

    for f, (i, col) in zip(mesh.polygons, paints):
        f.material_index = i
        finish = group_indices[i]
        normal = v3(f.normal.x, f.normal.z, -f.normal.y)
        hemi = [v for v in sky if normal.dot(v) > 0.09]
        center = sum([geom[j] for j in indices[f.index]], Vector()) / len(indices[f.index])
        for k in f.loop_indices:
            p = geom[k]
            brightness = (
                occlusion(p.lerp(center, 0.022), normal, hemi) if finish not in ("amber", "opal") else 1
            )
            layer.data[k].color = (*(a * brightness for a in col), 1)
            if finish == "drapes":
                # Each glazing face has a complete shade, even on a canted bay.
                uv.data[k].uv = (0.997 if p.z > center.z else 0.003, 0.997 if p.y > center.y else 0.003)
            elif finish in ("siding", "lacquer"):
                if abs(normal.y) > 0.8:
                    uv.data[k].uv = (p.x, p.z)
                else:
                    uv.data[k].uv = (p.z if abs(normal.x) > 0.6 else p.x, p.y)
    print(model, len(geom), "vertices", len(mesh.polygons), "faces", len(group_indices), "finishes")
    return obj, geom


def export(model):
    obj, geom = make_mesh(model)
    lo = np.min(geom, axis=0)
    hi = np.max(geom, axis=0)
    print(model, "AABB", lo, hi)
    if model == "tram":
        assert lo[1] > 0.19 and hi[0] < 1.2251 and lo[0] > -1.2251 and hi[2] < 4.1 and lo[2] > -4.1
        pieces.clear()
        bogie()
        truck, verts = make_mesh("Suspension")
        assert abs(min(v.y for v in verts)) < 0.0001
        for name, z in [("Downhill", track["bogie"]), ("Uphill", -track["bogie"])]:
            pivot = bpy.data.objects.new(name, None)
            bpy.context.collection.objects.link(pivot)
            pivot.location = (0, -z, 0)
            wheelset = truck
            if z < 0:
                wheelset = truck.copy()
                bpy.context.collection.objects.link(wheelset)
            wheelset.parent = pivot
    if model == "row":
        assert lo[0] >= road["front"] - 0.001 and lo[2] >= road["min"] and hi[2] <= road["max"]
        assert all(not (-15.095 < p.z < -0.71) for p in geom)
    with tempfile.TemporaryDirectory() as folder:
        src = Path(folder) / (model + ".glb")
        dest = APP / "public/night-line" / src.name
        dest.parent.mkdir(exist_ok=True)
        bpy.ops.export_scene.gltf(
            filepath=str(src),
            export_format="GLB",
            export_yup=True,
            export_vertex_color="ACTIVE",
            export_all_vertex_colors=True,
            export_extras=True,
            export_animations=False,
            export_tangents=False,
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
await doc.transform(weld(),dedup(),prune({keepAttributes:true}),meshopt({encoder:MeshoptEncoder,level:"high",quantizePosition:16}));
await io.write(process.argv[2],doc);
""",
                str(src),
                str(dest),
            ],
            cwd=APP,
            check=True,
        )
        print(dest, dest.stat().st_size)
    pieces.clear()
    return obj


def clear():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def ground(z):
    return max(0, road["brow"] - z) * road["grade"]


def arch(x, y, z, w, h, paint, f, rails=0):
    arc = [v3(x, y + h * sin(j * pi / 14), z + w * 0.5 * cos(j * pi / 14)) for j in range(15)]
    face(arc, paint, f, (-1, 0, 0))
    for j in range(14):
        bar(arc[j], arc[j + 1], 0.055, "B67C43", "warm", 5)
    if rails:
        for i in (2, 4, 7, 10, 12):
            bar(v3(x - 0.019, y, z), arc[i], 0.018, GOLD, "metal", 5)
        bar((x - 0.04, y, z), (x - 0.074, y, z), 0.11, GOLD, "metal", 10)


def shop_door(y, z, name):
    block(5.192, y - 0.118, z, 0.26, 0.269, 1.936, "634131", "warm")
    block(5.26, y + 1.39, z, 0.24, 2.78, 1.97, "3D241F")
    block(5.135, y + 1.39, z, 0.074, 2.74, 1.804, "7A3A1C", "warm")
    for s in (-1, 1):
        block(5.095, y + 1.654, z + s * 0.417, 0.026, 1.622, 0.698, "BC6526", "drapes")
        block(5.09, y + 0.435, z + s * 0.417, 0.026, 0.543, 0.696, "4D2421", "wood")
        block(5.068, y + 0.436, z + s * 0.417, 0.035, 0.433, 0.59, "70351F", "warm")
        block(5.07, y + 1.659, z + s * 0.417, 0.044, 0.027, 0.71, GOLD, "metal")
        block(5.07, y + 1.667, z + s * 0.417, 0.044, 1.634, 0.027, GOLD, "metal")
        a = z + s * 0.113
        bar((5.034, y + 1.026, a), (5.034, y + 1.406, a), 0.022)
        for v in [1.024, 1.409]:
            bar((5.033, y + v, a), (5.119, y + v, a), 0.019)
        bar(
            (5.145, y - 0.185, z + s * 1.074),
            (5.145, y + 2.81, z + s * 1.074),
            0.124,
            "79411B",
            "warm",
            10,
            0.093,
        )
        for h, r in [(0.134, 0.145), (0.342, 0.136), (2.577, 0.118), (2.72, 0.141)]:
            bar((5.145, y + h, z + s * 1.074), (5.145, y + h + 0.066, z + s * 1.074), r)
    arch(5.109, y + 2.78, z, 2.028, 0.593, "FFD582", "amber", True)
    block(5.226, y + 3.758, z, 0.359, 0.591, 3.915, "7A481D", "warm")
    block(5.081, y + 3.758, z, 0.126, 0.492, 3.83, "0D2A2B")
    label(name, (5.012, y + 3.748, z), 3.198, 0.28, "FFE3A1", "amber", 0, 1.08)
    for d in [-1, 1]:
        bar((5.036, y + 3.513, z + d * 1.883), (5.036, y + 4.002, z + d * 1.883), 0.015)
        bar((5.035, y + 3.757 + d * 0.246, z - 1.883), (5.035, y + 3.757 + d * 0.246, z + 1.883), 0.015)


def album(y, z, style):
    # Every record is a small relief on its own support. Dots and stripes
    # sit proud of the card so they retain the right parallax at close range.
    sleeve, print, ink = rng.choice(
        [
            ("A63D25", "F7BC62", "292D37"),
            ("2E4449", "EBAC56", "E26633"),
            ("F1D6A8", "D04D29", "473046"),
            ("914536", "EABD82", "372E3F"),
            ("304152", "C87F53", "F7D89D"),
            ("EDA241", "813034", "142B36"),
        ]
    )
    block(5.53, y, z, 0.132, 0.412, 0.408, sleeve, "wood")
    if style == 0:
        bar((5.459, y, z), (5.438, y, z), 0.178, "15111B", "vinyl", 22)
        bar((5.434, y, z), (5.426, y, z), 0.058, print, "wood", 12)
        bar((5.424, y, z), (5.419, y, z), 0.011, ink, "vinyl", 6)
    elif style == 1:
        for k in range(-3, 4):
            block(
                5.459,
                y,
                z + k * 0.043,
                0.012,
                0.318 * (0.4 + 0.6 * abs(cos(1.21 * k))),
                0.027,
                print if k < 1 else ink,
            )
    elif style == 2:
        bar((5.459, y + 0.033, z + 0.042), (5.442, y + 0.033, z + 0.042), 0.117, print, "warm", 16)
        face(
            [(5.436, y - 0.181, z - 0.18), (5.436, y + 0.061, z - 0.122), (5.436, y - 0.181, z + 0.177)],
            ink,
            "wood",
            (-1, 0, 0),
        )
        face(
            [
                (5.431, y - 0.181, z - 0.111),
                (5.431, y + 0.014, z + 0.068),
                (5.431, y - 0.181, z + 0.182),
            ],
            sleeve,
            "warm",
            (-1, 0, 0),
        )
    elif style == 3:
        for k in range(4):
            a, b = y - 0.172 + 0.072 * k, z - 0.172
            face(
                [
                    (5.458, a, b),
                    (5.458, a + 0.032, b),
                    (5.458, a + 0.116, b + 0.345),
                    (5.458, a + 0.084, b + 0.345),
                ],
                print if k % 2 == 0 else ink,
                "wood",
                (-1, 0, 0),
            )
    else:
        block(5.455, y + 0.015, z, 0.018, 0.302, 0.298, ink)
        bar((5.44, y + 0.016, z), (5.424, y + 0.016, z), 0.12, "191622", "vinyl", 18)
        block(5.41, y - 0.095, z, 0.013, 0.041, 0.325, print, "warm")


def display(z0, z1, y, bookshop):
    # A contiguous glassless display recess, with a real back wall, shelving,
    # stacks of spines, LP sleeves or turntables depending on the tenant.
    z = (z0 + z1) / 2
    w = z1 - z0
    h0 = max(ground(z0), ground(z1))
    y0 = h0 + 0.412
    y1 = y + 2.741
    palette = ["9C4228", "8F6C41", "3B5366", "687645", "D78332", "EABB75", "244F46", "8C292F"]
    block(5.532, y0 - 0.35, z, 0.655, 0.7, w, "74391B", "warm")
    block(5.479, y0, z, 0.88, 0.107, w + 0.1, "D89649", "warm")
    block(5.751, (y0 + y1) * 0.5, z, 0.057, y1 - y0, w, "8F5124", "golden")
    block(5.521, y1 - 0.031, z, 0.614, 0.058, w, "FFBD5B", "amber")
    for end in (z0, z1):
        block(5.547, (y0 + y1) * 0.5, end, 0.607, y1 - y0, 0.125, "724327", "warm")
        block(5.243, (y0 + y1) * 0.5, end, 0.117, y1 - y0, 0.075, GOLD, "golden")
    for k in range(3):
        shelf = y0 + 0.071 + (y1 - y0 - 0.257) * k / 3
        block(5.557, shelf, z, 0.535, 0.063, w, "F7AF62", "warm")
        if bookshop:
            cursor = z0 + 0.132
            while cursor < z1 - 0.23:
                width = min(z1 - 0.112 - cursor, rng.uniform(0.057, 0.166))
                h = rng.uniform(0.216, 0.391)
                center = cursor + width * 0.5
                x = rng.uniform(5.477, 5.57)
                block(
                    x,
                    shelf + 0.032 + h * 0.5,
                    center,
                    0.27,
                    h,
                    width - 0.01,
                    rng.choice(palette),
                    "warm",
                )
                if rng.random() < 0.44:
                    block(
                        x - 0.139,
                        shelf + 0.034 + h * 0.76,
                        center,
                        0.015,
                        0.021,
                        width - 0.025,
                        "FFE08A",
                        "golden",
                    )
                cursor += width + 0.008
        elif k == 0:
            for a in [-0.224, 0.224]:
                block(5.555, shelf + 0.151, z + a * w, 0.34, 0.23, w * 0.297, "422321", "warm")
                bar(
                    (5.373, shelf + 0.154, z + a * w),
                    (5.345, shelf + 0.154, z + a * w),
                    0.094,
                    "252128",
                    n=12,
                )
                for m in range(4):
                    b = z + a * w + w * 0.06 + m * 0.061
                    bar((5.36, shelf + 0.158, b), (5.315, shelf + 0.158, b), 0.022, GOLD, n=6)
        else:
            n = max(2, int(w / 0.525))
            for j in range(n):
                a = z + (j - (n - 1) * 0.5) * 0.48
                album(shelf + 0.24, a, (j * 3 + k) % 5)
    for k in [-1, 1]:
        block(5.221, (y0 + y1) * 0.5, z + k * w * 0.197, 0.087, y1 - y0, 0.053, "6D3E2D", "warm")
    # Fixed retractable hood with stitched gores and a scalloped valance.
    count = int(w / 0.29)
    for k in range(count):
        a = z0 + (k + 0.5) * w / count
        fabric = ("145059" if k % 2 else "206169") if bookshop else ("98162B" if k % 2 else "B52731")
        vertices = [
            (5.02, y1 - 0.052 - 0.095 * sin(pi * j / 6), a + (j / 6 - 0.5) * w / count) for j in range(7)
        ]
        face(vertices, fabric, "wood", (-1, 0, 0))
        block(5.028, y1 + 0.014, a, 0.027, 0.146, w / count, fabric)
        face(
            [
                (5.019, y1 + 0.083, a - w / count / 2),
                (5.758, y1 + 0.437, a - w / count / 2),
                (5.758, y1 + 0.437, a + w / count / 2),
                (5.019, y1 + 0.083, a + w / count / 2),
            ],
            fabric,
            "wood",
            (-1, 1, 0),
        )
    bar((5.02, y1 + 0.09, z0), (5.02, y1 + 0.09, z1), 0.017, GOLD, "golden", 6)


def shop(lo, hi, door, bookshop):
    y = ground(door)
    meet = y + 4.124
    base = ground(hi) - 0.2
    block(
        5.683,
        (meet + y + 2.82) / 2,
        (lo + hi) / 2,
        0.503,
        meet - y - 2.82,
        hi - lo,
        "143637" if bookshop else "341F21",
    )
    for a, b in [(lo, door - 1.262), (door + 1.262, hi)]:
        h0 = ground(a)
        if h0 > base:
            block(5.356, (h0 + base) / 2, (a + b) / 2, 0.382, h0 - base, b - a, "443533")
        display(a + 0.202, b - 0.123, y, bookshop)
        for z in [a + 0.122, b - 0.122]:
            block(5.158, (meet + base) / 2, z, 0.17, meet - base, 0.18, "0C2929")
            for top in [ground(z) + 0.36, meet - 0.67, meet - 0.26]:
                block(5.146, top, z, 0.23, 0.061, 0.236, GOLD, "golden")
    shop_door(y, door, "Fieldnotes" if bookshop else "After hours")
    for h, x, w, c in [
        (-0.01, 5.394, 0.761, "9B5A29"),
        (0.118, 5.403, 0.7, "D2A864"),
        (0.208, 5.512, 0.63, "45322B"),
    ]:
        block(x, meet + h, (lo + hi) / 2, w, 0.125, hi - lo, c, "warm")
    return meet + 0.22


def window(center, angle, w, h, coat, detail, front=True):
    # Local positive X faces inward. Angled side sashes meet the center section.
    x, y, z = center

    def panel(dx, dy, dz, depth, height, width, paint, f="wood"):
        block(
            x + dx * cos(angle) - dz * sin(angle),
            y + dy,
            z + dx * sin(angle) + dz * cos(angle),
            depth,
            height,
            width,
            paint,
            f,
            angle,
        )

    light = rng.choices(["pane", "drapes", "warm"], [4, 6, 2])[0]
    panel(0, 0, 0, 0.096, h + 0.16, w, coat)
    panel(-0.061, 0, 0, 0.025, h, w - 0.127, "3C526A" if light == "pane" else "AB6127", light)
    panel(-0.085, 0.131, 0, 0.056, 0.064, w, detail)
    if front:
        panel(-0.083, 0, 0, 0.053, h, 0.043, detail)
    for s in [-1, 1]:
        panel(-0.083, 0, s * (w / 2 - 0.032), 0.066, h + 0.13, 0.069, detail)
        panel(-0.119, s * (h / 2 + 0.058), 0, 0.091, 0.117, w, detail)
        if front and light == "warm":
            curtain = "F1C587" if s > 0 else "D49B58"
            panel(-0.072, 0.006, s * (w * 0.351), 0.013, h - 0.045, w * 0.154, curtain, "warm")


def bay(z, w, base, floors, coat, detail, trim, rich):
    # Canted window bays. Structural sills and overhangs follow the same
    # polygon, to avoid flat painted-on trim when seen along the street.
    high = base + floors * 3.19
    outer = w * 0.483
    front = w * 0.261
    spans = [
        ((5.844, -outer), (5.278, -front)),
        ((5.278, -front), (5.278, front)),
        ((5.278, front), (5.844, outer)),
    ]
    for n, ((u, v), (a, b)) in enumerate(spans):
        theta = atan2(u - a, b - v)
        width = sqrt((b - v) ** 2 + (a - u) ** 2)
        cx, cz = (u + a) * 0.5, z + (v + b) * 0.5

        def band(y, depth, h, c):
            block(cx, y, cz, depth, h, width + 0.025, c, "wood", theta)

        band((base + high) * 0.5, 0.11, high - base, coat)
        for j in range(floors):
            bottom = base + 3.19 * j
            band(bottom + 0.093, 0.265, 0.19, trim)
            band(bottom + 0.642, 0.241, 0.098, detail)
            if rich or n == 1:
                band(bottom + 0.235, 0.182, 0.072, detail)
                band(bottom + 2.95, 0.194, 0.105, detail)
            window(
                (cx - 0.07 * cos(theta), bottom + 1.762, cz - 0.07 * sin(theta)),
                theta,
                width - 0.143,
                1.889,
                coat,
                detail,
                n == 1,
            )
            if n == 1:
                block(cx - 0.076, bottom + 0.427, cz, 0.061, 0.224, width * 0.838, trim)
                block(cx - 0.119, bottom + 0.427, cz, 0.044, 0.155, width * 0.729, coat)
                if rich:
                    for sign in [-1, 1]:
                        bar(
                            (cx - 0.09, bottom + 0.425, cz + sign * width * 0.283),
                            (cx - 0.15, bottom + 0.425, cz + sign * width * 0.283),
                            0.057,
                            detail,
                            n=7,
                        )
        band(high - 0.109, 0.293, 0.213, trim)
        band(high + 0.024, 0.35, 0.099, detail)
        if rich:
            for k in range(3):
                d = (k - 1) * width * 0.32
                block(
                    cx - 0.121 * cos(theta) - d * sin(theta),
                    high - 0.282,
                    cz - 0.121 * sin(theta) + d * cos(theta),
                    0.117,
                    0.154,
                    0.113,
                    detail,
                    "wood",
                    theta,
                )
    for dz in [-front, front]:
        block(5.22, (base + high) / 2, z + dz, 0.105, high - base, 0.114, detail)
    face(
        [
            (5.84, high + 0.08, z - outer),
            (5.276, high + 0.08, z - front),
            (5.276, high + 0.08, z + front),
            (5.84, high + 0.08, z + outer),
        ],
        ROOF,
        "metal",
        (0, 1, 0),
    )


def row_house(lo, hi, coat, detail, trim, floors, door=None, spire=False):
    width = hi - lo
    center = (lo + hi) / 2
    rich = abs(center) < 27
    floor_y = ground(center)
    base = ground(hi) - 0.37
    if door is not None:
        first = shop(lo, hi, door, door < 0)
    else:
        first = floor_y + 3.58
        block(
            5.677, (floor_y + base) * 0.5 - 0.015, center, 0.403, floor_y - base + 0.073, width, "513E3A"
        )
        block(5.26, floor_y - 0.181, center, 0.218, 0.272, 1.537, "563B31")
        # Ground floor projecting stone courses, with the threshold at grade.
        for j in range(8):
            block(5.675, floor_y + 0.129 + j * 0.453, center, 0.383, 0.433, width - 0.016, trim)
        block(5.397, floor_y + 1.275, center, 0.256, 2.92, 1.538, coat)
        block(5.22, floor_y + 1.264, center, 0.158, 2.612, 1.358, OAK, "warm")
        block(5.122, floor_y + 1.839, center, 0.069, 1.056, 1.125, "B57D43", "golden")
        block(5.061, floor_y + 1.838, center, 0.049, 1.063, 0.056, trim)
        block(5.113, floor_y + 0.708, center, 0.069, 0.975, 1.131, BERRY, "warm")
        arch(5.22, floor_y + 2.613, center, 1.512, 0.47, "FFB954", "amber", rich)
        for sign in [-1, 1]:
            z = center + sign * 0.31 * width
            block(5.433, floor_y + 1.92, z, 0.14, 2.187, width * 0.303, detail)
            window((5.29, floor_y + 1.925, z), 0, width * 0.276, 1.872, coat, trim)
            if rich:
                bar(
                    (5.216, floor_y - 0.183, center + sign * 0.917),
                    (5.216, floor_y + 3.254, center + sign * 0.917),
                    0.155,
                    detail,
                    "wood",
                    8,
                    0.11,
                )
        for j in range(3):
            block(
                5.501,
                first - 0.318 + j * 0.138,
                center,
                0.746 - 0.13 * abs(j - 1),
                0.131,
                width,
                [detail, trim, coat][j],
            )
    top = first + floors * 3.19
    block(10.381, (base + top) * 0.5, center, 9.16, top - base, width, coat, "siding")
    for s in [-1, 1]:
        block(
            5.695,
            (first + top) * 0.5,
            center + s * (width * 0.5 - 0.114),
            0.248,
            top - first,
            0.18,
            trim,
        )
    bays = 2 if width >= 7.5 else 1
    bw = min(4.062, width / bays - 0.632)
    for k in range(bays):
        z = center + (k - (bays - 1) * 0.5) * width * 0.455
        bay(z, bw, first, floors, coat, detail, trim, rich)
    if bays == 1:
        for sign in [-1, 1]:
            for k in range(floors):
                gap = (width - bw) * 0.5
                window(
                    (5.68, first + 1.771 + k * 3.19, center + sign * (bw + gap) * 0.5),
                    0,
                    gap * 0.567,
                    1.58,
                    coat,
                    trim,
                    False,
                )
    # Eaves with alternating pairs of corbels, stepped roof cap, copper hip,
    # a ridge lantern and an individual brick chimney on each roof.
    for h, x, d, t, c in [
        (0.16, 5.518, 0.683, 0.166, trim),
        (0.336, 5.603, 0.542, 0.216, coat),
        (0.498, 5.527, 0.691, 0.117, detail),
        (0.633, 5.49, 0.791, 0.159, ROOF),
    ]:
        block(x, top + h, center, d, t, width - 0.014, c)
    for j in range(int(width / 0.37)):
        z = lo + 0.211 + j * 0.37
        block(5.238, top + 0.354, z, 0.19, 0.23, 0.113, detail)
    roof = top + 0.716
    block(10.36, top + 0.354, center, 9.249, 0.712, width - 0.033, ROOF)
    ridge = roof + (1.81 if spire else 0.937)
    corners = [
        (5.297, roof, lo + 0.019),
        (5.297, roof, hi - 0.019),
        (14.93, roof, hi - 0.019),
        (14.93, roof, lo + 0.019),
    ]
    crest = [
        (x, ridge, z)
        for x, z in [(6.96, lo + 1.191), (6.96, hi - 1.191), (13.47, hi - 1.191), (13.47, lo + 1.191)]
    ]
    for j in range(4):
        face([corners[j - 1], corners[j], crest[j], crest[j - 1]], "364249", "metal", (0, 1, 0))
    face(crest, ROOF, "wood", (0, 1, 0))
    for j in range(int(width / 0.5)):
        t = j / int(width / 0.5)
        bar(
            (5.292, roof, lo + 0.019 + t * (width - 0.038)),
            (6.96, ridge, lo + 1.191 + t * (width - 2.382)),
            0.029,
            "516163",
            n=4,
        )
    for y, d, h, c in [
        (roof + 0.81, 0.87, 3.351, "964F3A"),
        (roof + 2.27, 1.031, 0.162, detail),
        (roof + 2.502, 1.129, 0.131, trim),
    ]:
        block(10.512, y, hi - 1.852, d, h, d, c)
    if spire:
        bar((6.676, roof, center), (6.676, ridge + 0.133, center), 1.465, coat, "siding", 8)
        bar((6.676, ridge + 0.133, center), (6.676, ridge + 0.321, center), 1.59, detail, "wood", 8)
        bar(
            (6.676, ridge + 0.324, center),
            (6.676, ridge + 2.936, center),
            1.632,
            "47716B",
            "metal",
            8,
            0.075,
        )
        bar(
            (6.676, ridge + 2.916, center),
            (6.676, ridge + 3.611, center),
            0.061,
            GOLD,
            "metal",
            6,
            0.007,
        )


def row():
    cream = "EFE2C0"
    teal = "21464D"
    row_house(-0.7, 7.568, "793831", "F6D4A0", "D1884B", 2, doors["after-hours"], True)
    row_house(7.602, 13.881, "507466", cream, "A5BB8D", 3)
    row_house(13.906, 19.979, "DAB383", "FAE5C5", "743F30", 2, spire=True)
    row_house(-26.856, -15.125, teal, "E3C295", "935F33", 2, doors["fieldnotes"])
    row_house(-33.96, -26.89, "C0814C", cream, "78312A", 2, spire=True)
    row_house(-42.62, -33.99, "7D864E", "EED79C", "3B4D49", 3)
    row_house(-48.75, -42.65, "A05238", "FFDE9D", "C38048", 2)
    row_house(-56.18, -48.781, "399389", "FCD993", teal, 3, spire=True)
    row_house(-64.984, -56.212, "BDC8B5", "FBEDDD", "683530", 2)


if __name__ == "__main__":
    clear()
    tram()
    export("tram")
    clear()
    row()
    export("row")
