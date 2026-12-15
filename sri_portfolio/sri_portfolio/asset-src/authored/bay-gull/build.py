"""Author and export an adult western gull for the Tideglass bay study.

    blender -b --factory-startup --python asset-src/authored/bay-gull/build.py

Dimensions in metres. The local frame is Three.js (+Z at the bill, +Y dorsal).
Each flapping pose is a shoulder/elbow/wrist chain plus hand twist. The GLB
only carries relative shape keys, so gliding never needs an animation mixer.
"""

from math import cos, sin, pi, radians
from pathlib import Path

import runpy
import bpy

folder = Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0

vertices, colors, faces, flight = [], [], [], []


def blend(a, b, t):
    return tuple(u + (v - u) * t for u, v in zip(a, b))


def ease(lo, hi, x):
    t = max(0, min(1, (x - lo) / (hi - lo)))
    return t * t * (3 - 2 * t)


def linear(rgb):
    return [
        ((x / 255 + 0.055) / 1.055) ** 2.4 if x > 10 else x / 3294.6 for x in rgb
    ] + [1]


def loft(rings, wing=False, reverse=False):
    """Join corresponding points around the hand-drawn sections."""
    indices = []
    for ring in rings:
        start = len(vertices)
        for point, paint in ring:
            vertices.append(point)
            colors.append(linear(paint))
            flight.append(wing)
        indices.append(list(range(start, len(vertices))))
    strips = [indices[0][::-1], indices[-1]]
    for a, b in zip(indices, indices[1:]):
        for j in range(len(a)):
            k = (j + 1) % len(a)
            strips.append([a[j], a[k], b[k], b[j]])
    faces.extend([f[::-1] if reverse else f for f in strips])


pearl = (249, 247, 236)
shadow = (202, 210, 218)
slate = (88, 104, 122)
charcoal = (32, 39, 50)

# Keel, chest, nape, cheeks and crown in one continuous skin.
# Each station is (fore, centre height, breadth radius, crown, keel depth).
body = [
    (-0.203, 0.014, 0.006, 0.003, 0.003),
    (-0.173, 0.013, 0.026, 0.012, 0.015),
    (-0.121, 0.010, 0.044, 0.023, 0.035),
    (-0.069, 0.006, 0.058, 0.034, 0.053),
    (-0.01, 0.0, 0.067, 0.046, 0.061),
    (0.047, 0.002, 0.064, 0.047, 0.068),
    (0.096, 0.006, 0.054, 0.042, 0.061),
    (0.126, 0.014, 0.043, 0.036, 0.044),
    (0.145, 0.030, 0.038, 0.037, 0.034),
    (0.155, 0.045, 0.039, 0.036, 0.036),
    (0.169, 0.050, 0.044, 0.039, 0.043),
    (0.186, 0.052, 0.045, 0.040, 0.044),
    (0.204, 0.052, 0.042, 0.036, 0.041),
    (0.220, 0.050, 0.034, 0.028, 0.034),
    (0.230, 0.048, 0.021, 0.020, 0.024),
    (0.234, 0.047, 0.007, 0.012, 0.013),
]
rings = []
for z, y, w, top, bottom in body:
    row = []
    for j in range(16):
        t = 2 * pi * j / 16
        h = sin(t)
        coat = blend(shadow, pearl, ease(-1, 0.22, h))
        mantle = (
            ease(0.02, 0.39, h) * ease(-0.194, -0.075, z) * (1 - ease(0.035, 0.128, z))
        )
        row.append(
            (
                (w * cos(t), y + h * (top if h > 0 else bottom), z),
                blend(coat, slate, mantle),
            )
        )
    rings.append(row)
loft(rings)

# Deep ochre mandible, hooked culmen, dark gape and red gonys.
rings = []
for z, y, w, h, d in [
    (0.211, 0.046, 0.021, 0.013, 0.012),
    (0.226, 0.046, 0.016, 0.016, 0.012),
    (0.243, 0.045, 0.012, 0.013, 0.010),
    (0.259, 0.044, 0.010, 0.012, 0.009),
    (0.270, 0.043, 0.010, 0.012, 0.012),
    (0.278, 0.042, 0.009, 0.011, 0.011),
    (0.285, 0.040, 0.007, 0.009, 0.006),
    (0.291, 0.036, 0.004, 0.006, 0.003),
    (0.294, 0.033, 0.001, 0.002, 0.001),
]:
    row = []
    for x, v in [
        (1, 0),
        (0.93, 0.55),
        (0.58, 0.94),
        (0, 1),
        (-0.58, 0.94),
        (-0.93, 0.55),
        (-1, 0),
        (-0.95, -0.12),
        (-0.69, -0.78),
        (0, -1),
        (0.69, -0.78),
        (0.95, -0.12),
    ]:
        rgb = (251, 193, 52) if v >= 0 else (223, 137, 29)
        if v == 0 and z < 0.285:
            rgb = (116, 69, 29)
        if v < -0.5 and 0.266 < z < 0.281:
            rgb = (206, 53, 24)
        row.append(((w * x, y + (h if v >= 0 else d) * v, z), rgb))
    rings.append(row)
loft(rings)

for sign in [-1, 1]:
    # Orbital skin, pale iris, dark pupil. The outer rim sinks into the cheek.
    rings = []
    for x, r, c in [
        (0.039, 0.009, (150, 104, 73)),
        (0.0424, 0.0079, (230, 153, 52)),
        (0.0438, 0.0065, (47, 41, 28)),
        (0.0444, 0.0056, (244, 209, 118)),
        (0.045, 0.0039, (239, 205, 113)),
        (0.0453, 0.0036, (22, 25, 31)),
        (0.0457, 0.0015, (13, 20, 30)),
    ]:
        ring = []
        for j in range(12):
            t = 2 * pi * j / 12
            dz = r * sin(t)
            dy = r * 0.94 * cos(t)
            ring.append(
                (
                    (sign * (x - 0.32 * dz - 0.21 * dy), 0.060 + dy, 0.202 + dz),
                    (237, 246, 255) if j == 1 and r == 0.0015 else c,
                )
            )
        rings.append(ring)
    loft(rings, reverse=sign < 0)

# Fan of rectrices. Thin trailing scallops, raised central shafts and a
# narrow occlusion stripe under the rump.
rings = []
for z, y, w, h in [
    (-0.309, 0.019, 0.087, 0.0013),
    (-0.28, 0.020, 0.082, 0.0025),
    (-0.218, 0.021, 0.065, 0.005),
    (-0.167, 0.017, 0.047, 0.009),
    (-0.108, 0.01, 0.024, 0.009),
]:
    row = []
    for side in [1, -1]:
        for j in range(-10, 11)[::-side]:
            u = j * 0.1
            ridge = j % 2
            end = ease(0.23, 0.309, -z)
            p = (
                w * u,
                y + side * h + 0.001 * ridge - 0.014 * u * u,
                z + end * (0.022 * u * u - 0.004 * ridge),
            )
            color = blend(
                shadow, pearl, (0.91 if side > 0 else 0.57) - 0.16 * (1 - ridge)
            )
            row.append((p, color))
    rings.append(row)
loft(rings)

# Wing stations run from axilla through elbow, carpus and swept primaries.
# (span, height, leading edge, trailing edge, thickness radius).
stations = [
    (0.028, 0.022, 0.087, -0.100, 0.020),
    (0.093, 0.033, 0.066, -0.118, 0.018),
    (0.172, 0.052, 0.051, -0.132, 0.015),
    (0.252, 0.078, 0.082, -0.129, 0.014),
    (0.323, 0.092, 0.108, -0.120, 0.012),
    (0.375, 0.093, 0.099, -0.114, 0.010),
    (0.432, 0.085, 0.077, -0.109, 0.008),
    (0.484, 0.073, 0.050, -0.105, 0.007),
    (0.534, 0.058, 0.014, -0.109, 0.005),
    (0.577, 0.043, -0.021, -0.115, 0.004),
    (0.614, 0.031, -0.054, -0.119, 0.003),
    (0.648, 0.022, -0.086, -0.125, 0.0025),
    (0.672, 0.018, -0.109, -0.122, 0.0018),
    (0.680, 0.017, -0.117, -0.120, 0.0006),
]


# Cosine-spaced contours concentrate samples at the rolled leading edge.
# White secondary edging gives way to ink outer primaries and white mirrors.
def section(sign, station, split):
    x, y, front, back, h = station
    chord = front - back
    row = []
    for f, thickness in [
        (0, 0),
        (0.045, -0.53),
        (0.21, -0.64),
        (0.51, -0.48),
        (0.76, -0.25),
        (0.88, -0.15),
        (0.96, -0.10),
        (1, 0),
        (0.96, 0.10),
        (0.88, 0.16),
        (0.76, 0.31),
        (0.51, 0.69),
        (0.21, 1.0),
        (0.045, 0.67),
    ]:
        upper = thickness > 0
        z = front - f * chord + split * (0.002 + 0.006 * ease(0.32, 0.59, x)) * f**4
        camber = h * (0.82 * sin(pi * f) - 0.63 * f * f)
        v = y + thickness * h + camber + split * 0.0015 * f**2
        # Swept transition from the slate mantle to the darker primary fan.
        ink = ease(0.495, 0.545, x + 0.087 * f)
        grey = (
            blend(slate, (139, 152, 164), 0.24 + 0.5 * f) if upper else (221, 226, 227)
        )
        c = blend(grey, charcoal if upper else (76, 85, 95), ink)
        edging = ease(0.82, 0.963, f) * (1 - ease(0.388, 0.489, x))
        mirror = ease(0.586, 0.620, x + 0.038 * f) * (
            1 - ease(0.631, 0.644, x + 0.038 * f)
        )
        tips = ease(0.936, 0.986, f) * (0.72 if split == 0 else 0)
        c = blend(c, pearl, max(edging, mirror, tips, ease(0.666, 0.679, x)))
        c = blend(c, charcoal, split * 0.24 * f**2)
        row.append(((sign * x, v, z), c))
    return row


for sign in [-1, 1]:
    rings = []
    for i, (a, b) in enumerate(zip(stations, stations[1:])):
        count = 4 if i < 6 else 2 if i < 12 else 1
        for j in range(count):
            s = blend(a, b, j / count)
            split = int(j % 2 == 1 and s[0] < 0.659)
            rings.append(section(sign, s, split))
    rings.append(section(sign, stations[-1], 0))
    loft(rings, wing=True, reverse=sign < 0)


def stroke(p, up):
    """Rotate distal-to-proximal around the live feather roots."""
    x, y, z = p
    sign = 1 if x >= 0 else -1
    x = span = abs(x)
    # The primaries twist out of the airstream on recovery. Wrist flexion
    # sweeps the hand backwards while the elbow still rises.
    twist = radians(-15 if up else 9) * ease(0.248, 0.64, span)
    a = z - 0.025
    b = y - 0.065
    z = 0.025 + a * cos(twist) - b * sin(twist)
    y = 0.065 + a * sin(twist) + b * cos(twist)
    if up:
        flex = 0.28 * ease(0.294, 0.42, span)
        x, z = (
            0.323 + (x - 0.323) * cos(flex) + (z - 0.04) * sin(flex),
            0.04 - (x - 0.323) * sin(flex) + (z - 0.04) * cos(flex),
        )
    for pivot, high, low in [(7, -14, -19), (4, -46, 25), (2, 14, -8), (0, 36, -41)]:
        px, py = stations[pivot][:2]
        soften = 0.044 if pivot == 0 else 0.064
        falloff = ease(px - soften, px + soften, span)
        t = radians(high if up else low) * falloff
        dx, dy = x - px, y - py
        x, y = px + dx * cos(t) - dy * sin(t), py + dy * cos(t) + dx * sin(t)
    return (sign * x, y, z)


def axes(p):
    return (p[0], -p[2], p[1])


mesh = bpy.data.meshes.new("Western gull • flight plumage")
mesh.from_pydata([axes(p) for p in vertices], [], faces)
mesh.update()
for poly in mesh.polygons:
    poly.use_smooth = True
paint = mesh.color_attributes.new(name="Plumage", type="BYTE_COLOR", domain="POINT")
for attr, c in zip(paint.data, colors):
    attr.color = c
mat = bpy.data.materials.new("Slate mantle")
if not mat.node_tree:
    mat.use_nodes = True
mat.use_backface_culling = True
nodes = mat.node_tree.nodes
bs = nodes.get("Principled BSDF")
bs.inputs["Roughness"].default_value = 0.82
layer = nodes.new("ShaderNodeVertexColor")
layer.layer_name = paint.name
layer.location = (-460, 280)
mat.node_tree.links.new(layer.outputs["Color"], bs.inputs["Base Color"])
mesh.materials.append(mat)
bird = bpy.data.objects.new("Western gull", mesh)
bpy.context.scene.collection.objects.link(bird)
bpy.context.view_layer.objects.active = bird
bird.select_set(True)
bird.shape_key_add(name="Basis", from_mix=False)
for key in ["Upstroke", "Downstroke"]:
    pose = bird.shape_key_add(name=key, from_mix=False)
    pose.value = 0
    for v, p, moving in zip(pose.data, vertices, flight):
        if moving:
            v.co = axes(stroke(p, key == "Upstroke"))

bpy.ops.wm.save_as_mainfile(filepath=str(folder / "western-gull.blend"), compress=True)
runpy.run_path(str(folder / "export.py"))
