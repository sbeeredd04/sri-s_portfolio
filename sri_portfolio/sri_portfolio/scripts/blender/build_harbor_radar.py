"""Cast and machine the harbor reader from a factory-empty Blender scene.

Dimensions are metres in the application's Y-up system; +Z faces the visitor.
The model has three batches: enamel, machined alloy and insulating material.
"""

import bpy
import json
import math
import sys
from pathlib import Path
from mathutils import Vector

bpy.ops.wm.read_factory_settings(use_empty=True)
out = Path(sys.argv[sys.argv.index("--") + 1])
colors = {
    "petrol": "315956",
    "petrol_edge": "537673",
    "petrol_dark": "254443",
    "brass": "b39158",
    "brass_edge": "d3b57a",
    "gunmetal": "52615e",
    "steel": "76807c",
    "knob": "283936",
    "shadow": "162c2c",
    "rubber": "303936",
    "ivory": "dfcfa6",
    "amber": "b76a20",
    "aged_brass": "917442",
    "cream": "c8ad72",
    "brass_shadow": "7c663b",
}


def linear(channel):
    s = channel / 255
    return s / 12.92 if s <= 0.04045 else ((s + 0.055) / 1.055) ** 2.4


class Batch:
    def __init__(self, name, roughness, metalness):
        self.name = name
        self.vertices = []
        self.polygons = []
        self.inks = []
        self.mat = bpy.data.materials.new(name)
        self.mat.use_nodes = True
        shader = self.mat.node_tree.nodes.get("Principled BSDF")
        pigment = self.mat.node_tree.nodes.new("ShaderNodeVertexColor")
        pigment.layer_name = "Foundry pigment"
        self.mat.node_tree.links.new(
            pigment.outputs["Color"], shader.inputs["Base Color"]
        )
        shader.inputs["Metallic"].default_value = metalness
        shader.inputs["Roughness"].default_value = roughness

    def face(self, points, paint):
        first = len(self.vertices)
        self.vertices.extend((x, -z, y) for x, y, z in points)
        self.polygons.append(tuple(range(first, len(self.vertices))))
        rgb = bytes.fromhex(colors[paint])
        self.inks.append(tuple(linear(a) for a in rgb) + (1,))

    def finish(self):
        mesh = bpy.data.meshes.new(self.name)
        mesh.from_pydata(self.vertices, [], self.polygons)
        mesh.update()
        mesh.materials.append(self.mat)
        attr = mesh.color_attributes.new(
            name="Foundry pigment", type="BYTE_COLOR", domain="CORNER"
        )
        for face, ink in zip(mesh.polygons, self.inks):
            for i in face.loop_indices:
                attr.data[i].color = ink
        obj = bpy.data.objects.new(self.name, mesh)
        bpy.context.collection.objects.link(obj)
        return obj


enamel = Batch("HarborRadar_Enamel", 0.40, 0.22)
alloy = Batch("HarborRadar_MachinedAlloy", 0.39, 0.65)
phenolic = Batch("HarborRadar_Phenolic", 0.60, 0.04)


def rounded(w, h, r, segments=4):
    r = min(r, w / 2, h / 2)
    points = []
    for cx, cy, base in [
        (w / 2 - r, h / 2 - r, 0),
        (-w / 2 + r, h / 2 - r, 90),
        (-w / 2 + r, -h / 2 + r, 180),
        (w / 2 - r, -h / 2 + r, 270),
    ]:
        for i in range(segments + 1):
            a = math.radians(base + 90 * i / segments)
            points.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return points


def join(batch, rear, front, paint):
    for i in range(len(rear)):
        j = (i + 1) % len(rear)
        batch.face((rear[i], rear[j], front[j], front[i]), paint)


def cast(batch, sections, paints, transform):
    rings = [
        [transform(cx + x, cy + y, z) for x, y in rounded(w, h, r)]
        for cx, cy, z, w, h, r in sections
    ]
    batch.face(rings[0][::-1], paints[0])
    for i, (a, b) in enumerate(zip(rings, rings[1:])):
        join(batch, a, b, paints[i])
    batch.face(rings[-1], paints[-1])


def upright(x, y, z):
    return (x, y, z)


def floor(x, y, z):
    return (x, z, -y)


def plate(batch, x, y, z, w, h, r, depth, paint, transform=upright):
    cast(batch, [(x, y, z, w, h, r), (x, y, z + depth, w, h, r)], [paint], transform)


def bar(batch, a, b, r0, r1, paint, n=12):
    a, b = Vector(a), Vector(b)
    axis = (b - a).normalized()
    perpendicular = Vector((0, 1, 0)) if abs(axis.y) < 0.90 else Vector((1, 0, 0))
    u = axis.cross(perpendicular).normalized()
    v = axis.cross(u)
    first = [
        a + r0 * (u * math.cos(math.tau * i / n) + v * math.sin(math.tau * i / n))
        for i in range(n)
    ]
    last = [
        b + r1 * (u * math.cos(math.tau * i / n) + v * math.sin(math.tau * i / n))
        for i in range(n)
    ]
    batch.face(first[::-1], paint)
    join(batch, first, last, paint)
    batch.face(last, paint)


def stepped_floor(batch, cx, sections, colors):
    cast(batch, [(cx, 0, h, w, d, r) for h, w, d, r in sections], colors, floor)


def machine_screw(x, y, z, r, plane):
    start = plane(x, y, z)
    end = plane(x, y, z + 0.0025)
    bar(alloy, start, end, r, r * 0.91, "steel", 12)
    a = plane(x - r * 0.51, y - r * 0.24, z + 0.0028)
    b = plane(x + r * 0.51, y + r * 0.24, z + 0.0028)
    bar(phenolic, a, b, r * 0.10, r * 0.10, "shadow", 5)


def recessed_face(batch, cx, cy, sections, paints, transform):
    """Open-sided nested contours; the backwards step creates a real inward reveal."""
    rings = [
        [transform(cx + x, cy + y, z) for x, y in rounded(w, h, r)]
        for w, h, r, z in sections
    ]
    for i, (a, b) in enumerate(zip(rings, rings[1:])):
        join(batch, a, b, paints[i])


def panel_line(batch, x1, y1, x2, y2, z, width, paint, transform):
    dx = x2 - x1
    dy = y2 - y1
    ln = math.hypot(dx, dy)
    x = -dy * width / (ln * 2)
    y = dx * width / (ln * 2)
    batch.face(
        [
            transform(x1 - x, y1 - y, z),
            transform(x2 - x, y2 - y, z),
            transform(x2 + x, y2 + y, z),
            transform(x1 + x, y1 + y, z),
        ],
        paint,
    )


def range_dial(cx, cy, plane, radius=0.070):
    def ring(r, z, n, lobed=False):
        return [
            plane(
                cx + r * (0.91 if lobed and i % 2 else 1) * math.cos(math.tau * i / n),
                cy + r * (0.91 if lobed and i % 2 else 1) * math.sin(math.tau * i / n),
                z,
            )
            for i in range(n)
        ]

    # A fixed brass reference ring surrounds the finger scallops and index.
    rings = [
        ring(radius + 0.014, 0.004, 40),
        ring(radius + 0.011, 0.009, 40),
        ring(radius - 0.003, 0.009, 40),
        ring(radius - 0.003, 0.006, 40),
    ]
    for i, (a, b) in enumerate(zip(rings, rings[1:])):
        join(alloy, a, b, ["gunmetal", "brass", "brass_edge"][i])
    rims = [
        ring(radius * 0.84, 0.006, 32),
        ring(radius, 0.017, 32, True),
        ring(radius, 0.042, 32, True),
        ring(radius * 0.87, 0.048, 32),
    ]
    for a, b in zip(rims, rims[1:]):
        join(alloy, a, b, "amber")
    alloy.face(rims[-1], "brass")
    a = math.radians(115)
    panel_line(
        phenolic,
        cx + radius * 0.38 * math.cos(a),
        cy + radius * 0.38 * math.sin(a),
        cx + radius * 0.8 * math.cos(a),
        cy + radius * 0.8 * math.sin(a),
        0.0487,
        0.005,
        "ivory",
        plane,
    )
    for i in range(9):
        a = math.radians(-26 + i * 29)
        outer = radius + 0.027
        inner = outer - (0.013 if i % 2 == 0 else 0.007)
        panel_line(
            alloy,
            cx + inner * math.cos(a),
            cy + inner * math.sin(a),
            cx + outer * math.cos(a),
            cy + outer * math.sin(a),
            0.003,
            0.0035,
            "brass_edge",
            plane,
        )
    return plane(cx, cy, 0.049)


# Rolled steel shoes support the flared cast pedestal. Raised outer
# flanges carry the cabinet load into both shoe plates.
for x in [-0.248, 0.248]:
    stepped_floor(
        alloy,
        x,
        [
            (0, 0.153, 0.417, 0.018),
            (0.012, 0.153, 0.417, 0.018),
            (0.020, 0.146, 0.408, 0.016),
        ],
        ["gunmetal", "steel"],
    )
    for z in [-0.166, 0.164]:
        bar(alloy, (x, 0.020, z), (x, 0.029, z), 0.019, 0.019, "gunmetal", 12)
        bar(alloy, (x, 0.029, z), (x, 0.042, z), 0.013, 0.013, "steel", 6)
stepped_floor(
    enamel,
    0,
    [
        (0.011, 0.491, 0.301, 0.043),
        (0.042, 0.486, 0.298, 0.045),
        (0.382, 0.388, 0.244, 0.038),
        (0.498, 0.402, 0.255, 0.041),
        (0.560, 0.477, 0.284, 0.052),
        (0.600, 0.565, 0.293, 0.054),
        (0.637, 0.595, 0.292, 0.052),
    ],
    ["petrol_dark", "petrol", "petrol", "petrol", "petrol_edge", "petrol_dark"],
)
for side in [-1, 1]:
    cx = side * 0.216
    sections = [
        (cx, 0, 0.024, 0.034, 0.340, 0.011),
        (cx, 0, 0.052, 0.035, 0.328, 0.011),
        (side * 0.178, 0, 0.409, 0.029, 0.267, 0.009),
        (side * 0.182, 0, 0.496, 0.032, 0.267, 0.008),
        (side * 0.224, 0, 0.555, 0.039, 0.285, 0.010),
        (side * 0.246, 0, 0.588, 0.045, 0.289, 0.012),
    ]
    cast(
        enamel,
        sections,
        ["petrol_dark", "petrol_edge", "petrol_edge", "petrol_edge", "petrol"],
        floor,
    )
plate(alloy, 0, 0.578, 0.149, 0.447, 0.023, 0.008, 0.002, "aged_brass")
for x in [-0.19, 0, 0.19]:
    machine_screw(x, 0.578, 0.152, 0.007, upright)

incline = math.radians(9)
s, c = math.sin(incline), math.cos(incline)


def panel(x, y, z):
    return (x, 1.103 + c * y + s * z, 0.105 - s * y + c * z)


# The head is nearly square in elevation. Alternating sections carry
# the crown radius around the top, with a deep, rolled visor above the CRT.
cast(
    enamel,
    [
        (0, 0, -0.249, 0.836, 0.879, 0.098),
        (0, 0.006, -0.229, 0.911, 0.939, 0.101),
        (0, 0.008, -0.170, 0.954, 0.983, 0.106),
        (0, 0, -0.044, 0.957, 0.989, 0.105),
        (0, -0.003, -0.015, 0.946, 0.978, 0.100),
        (0, -0.003, 0.002, 0.925, 0.959, 0.094),
    ],
    ["petrol_dark", "petrol", "petrol", "petrol", "petrol_edge"],
    panel,
)
recessed_face(
    alloy,
    0,
    -0.004,
    [(0.903, 0.932, 0.089, 0.003), (0.883, 0.913, 0.082, 0.008)],
    ["aged_brass"],
    panel,
)
plate(phenolic, 0, -0.004, 0.003, 0.880, 0.909, 0.079, 0.006, "shadow", panel)
plate(alloy, 0, -0.004, 0.008, 0.866, 0.898, 0.074, 0.009, "cream", panel)
screen_x, screen_y = 0, 0.096
screen_w, screen_h = 0.678, 0.469
recessed_face(
    alloy,
    screen_x,
    screen_y,
    [
        (0.802, 0.608, 0.084, 0.017),
        (0.793, 0.599, 0.081, 0.024),
        (0.765, 0.572, 0.073, 0.026),
    ],
    ["brass", "brass_edge"],
    panel,
)
recessed_face(
    phenolic,
    screen_x,
    screen_y,
    [
        (0.765, 0.572, 0.073, 0.026),
        (0.749, 0.554, 0.067, 0.032),
        (0.722, 0.531, 0.057, 0.022),
        (0.712, 0.519, 0.048, 0.018),
    ],
    ["shadow", "knob", "shadow"],
    panel,
)
plate(phenolic, screen_x, screen_y, 0.017, 0.715, 0.524, 0.048, 0.0015, "shadow", panel)

# Extrude the upper arc and both returns of the visor. Its projection
# gradually disappears down the cheeks, like a cast eyebrow over the lens.
outline = rounded(0.934, 0.941, 0.104, 7)
edge = []
for x, y in outline:
    if y > 0.237:
        extent = max(0, min(1, (y - 0.225) / 0.145))
        edge.append((x, y, 0.006 + 0.105 * extent))
# The rounded outline begins at the top of the right cheek and proceeds
# anti-clockwise across the brow. Extend its ends down each side.
edge = [(0.467, 0.212, 0.007)] + edge + [(-0.467, 0.212, 0.007)]
for (x, y, z), (x1, y1, z1) in zip(edge, edge[1:]):

    def ring(ptx, pty, ptz):
        return [
            panel(ptx, pty, -0.042),
            panel(ptx, pty, ptz),
            panel(ptx * 0.979, pty - 0.009, ptz + 0.001),
            panel(ptx * 0.978, pty - 0.018, -0.007),
        ]

    a, b = ring(x, y, z), ring(x1, y1, z1)
    for j, ink in enumerate(["petrol", "petrol_edge", "petrol_dark"]):
        enamel.face([a[j], b[j], b[j + 1], a[j + 1]], ink)


# Machined switch recess; two wide, independent rocker paddles replace
# thin toggle stems so their settings read in the dock arrival frame.
def controls_plane(x, y, z):
    return panel(x, y, z + 0.018)


plate(
    phenolic, -0.178, -0.288, 0, 0.375, 0.180, 0.024, 0.0025, "shadow", controls_plane
)
recessed_face(
    alloy,
    -0.178,
    -0.288,
    [(0.386, 0.191, 0.027, 0.003), (0.370, 0.174, 0.024, 0.007)],
    ["aged_brass"],
    controls_plane,
)
switch_contacts = []
for x, tilt in [(-0.256, 0.012), (-0.103, -0.012)]:
    cy = -0.288
    plate(phenolic, x, cy, 0.003, 0.127, 0.149, 0.018, 0.004, "rubber", controls_plane)
    inset = rounded(0.109, 0.115, 0.011, 2)
    base = [controls_plane(x + u, cy + v, 0.007) for u, v in inset]
    bevel = [controls_plane(x + u, cy + v, 0.040 + tilt * v / 0.0575) for u, v in inset]
    cap = [
        controls_plane(x + u * 0.91, cy + v * 0.91, 0.044 + tilt * v / 0.0575)
        for u, v in inset
    ]
    join(alloy, base, bevel, "aged_brass")
    join(alloy, bevel, cap, "brass_edge")
    alloy.face(cap, "cream")
    switch_contacts.append(controls_plane(x, cy, 0.045))
dial_contact = range_dial(0.216, -0.287, controls_plane, 0.082)
# Central turned cap catches the light independently of the scalloped amber rim.
bar(
    alloy,
    controls_plane(0.216, -0.287, 0.0482),
    controls_plane(0.216, -0.287, 0.0525),
    0.049,
    0.043,
    "brass_edge",
    24,
)
dial_contact = controls_plane(0.216, -0.287, 0.053)
for x in [-0.375, 0.375]:
    for y in [-0.390, 0.409]:
        machine_screw(x, y, 0.018, 0.012, panel)


# Starboard louvre cartridge sits on the outside wall of the head.
# The shallow lips cover dark slots and slope down to shed spray.
def sideface(u, v, n):
    x, y, z = panel(0.474 + n, v, -0.105 + u)
    return x, y, z


plate(phenolic, 0, 0.017, 0, 0.166, 0.513, 0.016, 0.004, "shadow", sideface)
plate(enamel, 0, 0.017, 0.004, 0.159, 0.500, 0.013, 0.004, "petrol_dark", sideface)
for j in range(6):
    v = -0.172 + j * 0.073
    plate(phenolic, 0, v, 0.009, 0.126, 0.030, 0.004, 0.002, "shadow", sideface)
    a = [
        sideface(-0.067, v + 0.019, 0.011),
        sideface(0.067, v + 0.019, 0.011),
        sideface(0.067, v + 0.001, 0.026),
        sideface(-0.067, v + 0.001, 0.026),
    ]
    enamel.face(a, "petrol_edge")
    enamel.face(
        [
            a[3],
            a[2],
            sideface(0.067, v - 0.007, 0.022),
            sideface(-0.067, v - 0.007, 0.022),
        ],
        "petrol_dark",
    )
for v in [-0.202, 0.237]:
    for u in [-0.063, 0.063]:
        machine_screw(u, v, 0.008, 0.005, sideface)

# Salt-polished chips follow the two edges a gloved operator brushes. Each
# small facet is flush against its supporting face; the live chart stays clear.
for x, length in [
    (-0.311, 0.038),
    (-0.259, 0.013),
    (-0.225, 0.025),
    (0.126, 0.020),
    (0.171, 0.045),
    (0.230, 0.009),
]:
    panel_line(alloy, x, 0.470, x + length, 0.4709, 0.1125, 0.0023, "aged_brass", panel)
for x, length in [(-0.112, 0.026), (-0.049, 0.009), (0.041, 0.016)]:
    panel_line(alloy, x, 0.580, x + length, 0.581, 0.152, 0.0018, "brass_edge", upright)

for part in (enamel, alloy, phenolic):
    part.finish()
screen_z = 0.022
contract = {
    "screen": {
        "position": panel(screen_x, screen_y, screen_z),
        "rotation": [-incline, 0, 0],
        "normal": [0, s, c],
        "size": [screen_w, screen_h],
    },
    "controls": {"switches": switch_contacts, "range": dial_contact},
}
(out / "contract.json").write_text(json.dumps(contract))
bpy.ops.export_scene.gltf(
    filepath=str(out / "radar.glb"),
    export_format="GLB",
    export_yup=True,
    export_materials="EXPORT",
    export_vertex_color="ACTIVE",
    export_all_vertex_colors=True,
)
