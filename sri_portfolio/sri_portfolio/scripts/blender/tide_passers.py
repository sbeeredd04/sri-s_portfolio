"""Two single-draw residents for the broad waterfront promenades.
blender -b --python-exit-code 1 --python scripts/blender/tide_passers.py

Both share the traveller's metre-scale skeleton and sole profile. The browser
applies its existing Idle and Walk clips and scales cadence with height.
"""

from pathlib import Path
import sys
import subprocess
import tempfile
import bpy
import bmesh

sys.path.insert(0, str(Path(__file__).parent))
import build_soft_human as actor
from build_soft_human import Skin, single, constant
from night_walker import trunk
from island_workwear import JACKET, swath
from math import sin, cos, tau, sqrt, copysign


def features(m, sailor):
    # The same skull sections drive the profile, eyelids, and the bridge
    # between the brows. All relief follows the head during a glance.
    head = single("Head")
    jaw = 1.06 if sailor else 0.93
    skull = [
        (0, 1.515, 0.029, 0.024 * jaw, 0.030),
        (0, 1.527, 0.024, 0.044 * jaw, 0.047),
        (0, 1.545, 0.014, 0.059 * jaw, 0.062),
        (0, 1.571, 0.008, 0.069 * jaw, 0.072),
        (0, 1.593, 0.004, 0.078, 0.074),
        (0, 1.614, -0.002, 0.081, 0.075),
        (0, 1.634, -0.004, 0.081, 0.078),
        (0, 1.668, -0.007, 0.079, 0.075),
        (0, 1.705, -0.008, 0.060, 0.061),
        (0, 1.732, -0.008, 0.025, 0.032),
    ]
    m.rings(
        [
            (0, y, z, r, r * 0.96)
            for y, z, r in [
                (1.414, 0, 0.052),
                (1.477, -0.004, 0.041),
                (1.515, -0.006, 0.043),
                (1.558, -0.003, 0.049),
            ]
        ],
        12,
        single("Neck"),
        constant("shade"),
    )
    m.rings(skull, 24, head, lambda i: "stubble" if sailor and i < 2 else ("shade" if i == 0 else "skin"))

    def point(x, y, lift=0):
        a, b = next((a, b) for a, b in zip(skull, skull[1:]) if a[1] <= y <= b[1])
        t = (y - a[1]) / (b[1] - a[1])
        z, w, d = (a[i] + (b[i] - a[i]) * t for i in (2, 3, 4))
        return (x, y, z + d * sqrt(max(0, 1 - (x / w) ** 2)) + lift)

    def ellipse(x, y, rx, ry, depth, tone):
        rim = [
            m.vertex(point(x + rx * cos(a * tau / 12), y + ry * sin(a * tau / 12), depth), {"Head": 1})
            for a in range(12)
        ]
        m.face(rim, tone)

    for s in (-1, 1):
        m.rings(
            [
                (s * 0.079, y, z, r, r * 1.26)
                for y, z, r in [
                    (1.574, -0.005, 0.005),
                    (1.589, -0.006, 0.011),
                    (1.611, -0.01, 0.012),
                    (1.621, -0.01, 0.006),
                ]
            ],
            8,
            head,
            constant("skin"),
        )
        if not sailor:
            m.rings(
                [(s * 0.089, y, -0.001, w, w) for y, w in [(1.572, 0.002), (1.576, 0.005), (1.581, 0.003)]],
                7,
                head,
                constant("brass"),
            )
        cx = s * 0.032
        yy = 1.616

        # Almond lids, iris and a tiny off-centre corneal catchlight.
        def lid(t, h, depth):
            return point(cx + t * 0.015, yy + s * 0.0017 * t + h * (1 - t * t), depth)

        span = (-1, -0.67, -0.33, 0, 0.33, 0.67, 1)
        swath(m, [[lid(t, h, 0.0012) for t in span] for h in (-0.0046, 0.0055)], head, constant("white"))
        ellipse(cx, yy, 0.0051, 0.0051, 0.0021, "iris")
        ellipse(cx, yy + 0.0001, 0.0033, 0.0037, 0.0028, "pupil")
        ellipse(cx - 0.0017, yy + 0.002, 0.0012, 0.0012, 0.0032, "lace")
        swath(m, [[lid(t, h, 0.00245) for t in span] for h in (0.0047, 0.0071)], head, constant("ink"))
        brow = (-1, -0.62, -0.1, 0.47, 0.8, 1)
        swath(
            m,
            [
                [
                    point(
                        cx + t * 0.018, 1.633 + 0.004 * (1 - t * t) + s * 0.001 * t + h * (1 - s * t * 0.57), 0.002
                    )
                    for t in brow
                ]
                for h in (0, 0.0043 if sailor else 0.0034)
            ],
            head,
            constant("ink"),
        )
    swath(
        m,
        [
            [point(x * w, y, lift * (1 - abs(x) ** 1.6)) for x in (-1, -0.59, -0.26, 0.26, 0.59, 1)]
            for y, w, lift in [
                (1.582, 0.011, 0.003),
                (1.588, 0.014, 0.013),
                (1.594, 0.012, 0.016),
                (1.611, 0.009, 0.006),
                (1.631, 0.008, 0.001),
            ]
        ],
        head,
        lambda i: "shade" if i == 0 else "skin",
    )
    for s in (-1, 1):
        ellipse(s * 0.0059, 1.588, 0.002, 0.0009, 0.011, "lip")
    swath(
        m,
        [
            [
                point(x * 0.020, 1.562 + delta * (1 - x * x) + 0.0035 * x * x, 0.0015 + lift * (1 - x * x))
                for x in (-1, -0.7, -0.39, 0, 0.39, 0.7, 1)
            ]
            for delta, lift in [(-0.004, 0.0003), (-0.001, 0.002), (0.001, 0.002), (0.003, 0.0004)]
        ],
        head,
        lambda i: "mouth" if i == 1 else "lip",
    )


def hands(m):
    # Separate tapered fingertips relaxed around the palm. Keep each hand
    # rigid to its original socket so it can swing freely with the arm.
    for side, s in [("L", 1), ("R", -1)]:
        skin = single("Hand_" + side)
        m.rings(
            [
                (s * x, y, z, w, d)
                for x, y, z, w, d in [
                    (0.280, 0.793, 0.032, 0.013, 0.03),
                    (0.281, 0.802, 0.034, 0.017, 0.036),
                    (0.278, 0.821, 0.033, 0.020, 0.036),
                    (0.276, 0.852, 0.029, 0.022, 0.028),
                    (0.277, 0.87, 0.028, 0.023, 0.026),
                ]
            ],
            9,
            skin,
            constant("skin"),
        )
        for j, length in enumerate((0.049, 0.063, 0.069, 0.061)):
            z = 0.01 + 0.016 * j
            m.rings(
                [
                    (s * x, 0.808 - k * length, z + 0.003 * k, r, r)
                    for x, k, r in [
                        (0.282, 0, 0.008),
                        (0.278, 0.51, 0.009),
                        (0.267, 0.90, 0.0075),
                        (0.264, 1, 0.005),
                    ]
                ],
                6,
                skin,
                constant("skin"),
            )
        m.rings(
            [
                (s * x, y, z, r, r)
                for x, y, z, r in [
                    (0.252, 0.777, 0.074, 0.006),
                    (0.255, 0.79, 0.074, 0.010),
                    (0.258, 0.811, 0.06, 0.013),
                    (0.269, 0.838, 0.049, 0.011),
                ]
            ],
            7,
            skin,
            constant("skin"),
        )
        m.rings(
            [
                (s * 0.277, y, 0.028, r, r)
                for y, r in [(0.85, 0.038), (0.856, 0.045), (0.865, 0.045), (0.869, 0.04)]
            ],
            12,
            single("Forearm_" + side),
            lambda i: "welt" if i == 1 else "rib",
        )
        m.rings(
            [
                (s * 0.093, y, -0.004, w, d)
                for y, w, d in [
                    (0.128, 0.043, 0.053),
                    (0.137, 0.052, 0.056),
                    (0.154, 0.054, 0.062),
                    (0.158, 0.05, 0.057),
                ]
            ],
            12,
            single("Shin_" + side),
            lambda i: "seam" if i == 1 else "pants",
        )


def finish_jacket(m):
    # Follow the curve of the shell, including the sloping pocket openings.
    # The narrower back panel clears the arm swing at both shoulders.
    def point(x, y, delta):
        a, b = next((a, b) for a, b in zip(JACKET, JACKET[1:]) if a[0] <= y <= b[0])
        w, d = (a[k] + (b[k] - a[k]) * (y - a[0]) / (b[0] - a[0]) for k in (1, 2))
        return x, y, copysign(d * sqrt(1 - (x / w) ** 2), delta) + delta

    swath(
        m,
        [
            [point(x, y + 0.104 * abs(x), -0.006) for x in (-0.121, -0.08, -0.04, 0, 0.04, 0.08, 0.121)]
            for y in (1.295, 1.303, 1.344, 1.391)
        ],
        trunk,
        lambda i: "welt" if i == 0 else "rib",
        True,
    )
    for side in (-1, 1):
        swath(
            m,
            [
                [
                    point(x * side, 1.084 + dy + 0.61 * (x - 0.064), 0.007)
                    for x in (0.064, 0.082, 0.103, 0.119, 0.136)
                ]
                for dy in (0, 0.004, 0.013)
            ],
            trunk,
            lambda i: "zip" if i == 0 else "welt",
            side < 0,
        )


def satchel(m):
    # Strap edge and shoulder return cut to the same sections as the jacket.
    for s in (-1, 1):
        rows = []
        for i in range(16):
            t = i / 15
            y = 1.0 + t * 0.433
            a, b = next((a, b) for a, b in zip(JACKET, JACKET[1:]) if a[0] <= y <= b[0])
            w, d = (a[k] + (b[k] - a[k]) * (y - a[0]) / (b[0] - a[0]) for k in (1, 2))
            x = 0.129 - 0.232 * t
            rows.append([(u, y, s * (0.014 + d * sqrt(1 - (u / w) ** 2))) for u in (x - 0.017, x, x + 0.017)])
        # Continue the webbing around the hip to meet the bag.
        if s == 1:
            rows[:0] = [
                [(0.133 + dx, 0.977, -0.109) for dx in (-0.017, 0, 0.017)],
                [(0.165, 0.961 + dy, -0.062) for dy in (0.017, 0, -0.017)],
                [(0.171, 0.969 + dy, 0.002) for dy in (0.017, 0, -0.017)],
            ]
        else:
            rows.insert(0, [(0.105 + dx, 0.972, -0.143) for dx in (-0.017, 0, 0.017)])
        swath(m, rows, trunk, constant("saddle"), s < 0)
    swath(
        m,
        [[(x, 1.433 + 0.012 * sin(t), 0.059 * cos(t)) for x in (-0.12, -0.086)] for t in (0, 1.571, 3.142)],
        trunk,
        constant("saddle"),
    )

    # Round over just the two exposed edges. The hardware uses the same
    # profile at a smaller resolution than the leather.
    def panel(cx, cy, cz, w, h, d, tone, n=12):
        def bend(a):
            return copysign(abs(a) ** 0.31, a)

        rows = []
        for v, r in [(-1, 0.91), (-0.84, 1), (0.85, 1), (1, 0.93)]:
            row = []
            for j in range(n):
                x = cx + w * r * bend(cos(tau * j / n))
                row.append(
                    m.vertex(
                        (x, cy + h * v + 0.134 * x, cz + d * r * bend(sin(tau * j / n)) + 0.105 * x), {"Hips": 1}
                    )
                )
            rows.append(row)
        m.face(rows[0], "binding")
        m.face(rows[-1][::-1], tone)
        for a, b in zip(rows, rows[1:]):
            for j in range(n):
                k = (j + 1) % n
                m.face((a[j], b[j], b[k], a[k]), tone)

    panel(0.066, 0.912, -0.156, 0.133, 0.095, 0.053, "saddle", 16)
    panel(0.066, 0.955, -0.197, 0.134, 0.058, 0.020, "flap", 16)
    for x in (-0.017, 0.149):
        panel(x, 0.909, -0.217, 0.012, 0.035, 0.005, "binding", 8)
        panel(x, 0.911, -0.223, 0.014, 0.008, 0.004, "brass", 8)
    panel(0.066, 0.974, -0.218, 0.017, 0.009, 0.003, "brass", 8)


def coast(m):
    # Ribbed watch cap with a turned brim, and a double-folded knit scarf.
    m.rings(
        [
            (0, 1.654, -0.009, 0.090, 0.086),
            (0, 1.657, -0.009, 0.097, 0.095),
            (0, 1.693, -0.009, 0.096, 0.096),
            (0, 1.696, -0.009, 0.091, 0.091),
            (0, 1.708, -0.011, 0.088, 0.089),
            (0, 1.752, -0.018, 0.072, 0.072),
            (0, 1.785, -0.028, 0.037, 0.037),
            (0, 1.788, -0.028, 0.009, 0.013),
        ],
        24,
        single("Head"),
        lambda i: "wool" if i < 3 else "knit",
    )
    head = single("Head")

    # Folded canvas patch with the twin ridges of the waterfront.
    def stitch(x, y, r):
        t = x / 0.096
        return r * sin(t), 1.673 + y, r * cos(t) - 0.009

    swath(m, [[stitch(x, y, 0.098) for x in (-0.022, 0, 0.022)] for y in (-0.013, 0.013)], head, constant("zip"))
    swath(
        m,
        [
            [
                stitch(x, y + dy, 0.099)
                for x, y in [(-0.016, -0.005), (-0.007, 0.003), (0, -0.002), (0.007, 0.004), (0.016, -0.005)]
            ]
            for dy in (0, 0.003)
        ],
        head,
        constant("welt"),
    )
    m.rings(
        [
            (-0.008, 1.391, 0.018, 0.075, 0.094),
            (-0.005, 1.416, 0.018, 0.116, 0.110),
            (0.007, 1.439, 0.015, 0.104, 0.097),
            (0.008, 1.446, 0.018, 0.099, 0.09),
            (0.005, 1.452, 0.014, 0.104, 0.089),
            (0.001, 1.491, 0.007, 0.09, 0.083),
            (0.001, 1.506, 0.007, 0.079, 0.081),
            (0, 1.509, 0, 0.042, 0.042),
        ],
        18,
        single("Neck"),
        lambda i: "zip" if i in (2, 6) else "rib",
    )


def courier(m):
    # A high knot and a twist over the nape above the leather satchel.
    satchel(m)
    for x, y, z, r in [(0, 1.642, -0.075, 0.049), (0.01, 1.74, -0.074, 0.058)]:
        m.rings(
            [
                (x, y + k * r, z + 0.015 * k, w * r, w * r)
                for k, w in [(-1.52, 0.24), (-0.6, 0.86), (0, 1), (0.62, 0.82), (1, 0.31)]
            ],
            16,
            single("Head"),
            lambda i: "lock" if i == 2 else "hair",
        )
    # Sweep temple locks behind the ear and taper toward the collar.
    for sign in (-1, 1):
        for j in range(3):
            m.rings(
                [
                    (sign * x, h, z + 0.012 * j, w, w)
                    for x, h, z, w in [
                        (0.066, 1.504 + j * 0.02, -0.028, 0.001),
                        (0.081, 1.563, -0.003, 0.006),
                        (0.084, 1.61, 0.002, 0.012),
                        (0.072, 1.674, -0.007, 0.017),
                        (0.041, 1.716, -0.002, 0.017),
                    ]
                ],
                7,
                single("Head"),
                constant("lock" if j == 1 else "hair"),
            )


def outfit(rig, name, details, **palette):
    actor.PALETTE.update(palette)
    scene = bpy.context.scene
    before = set(scene.objects)
    actor.make_meshes(rig)
    pieces = [obj for obj in scene.objects if obj not in before]
    retained = []
    for obj in pieces:
        if obj.name in ("Human_HeadAndNeck", "Human_Hands"):
            bpy.data.objects.remove(obj, do_unlink=True)
            continue
        if obj.name in ("Human_Trousers", "Human_Shirt"):
            # Replace the open patches that float when the knees bend
            # and the shoulders swing. Keep the underlying shell intact.
            mesh = bmesh.new()
            mesh.from_mesh(obj.data)

            def patch(v):
                x, back, y = v.co
                if obj.name == "Human_Trousers":
                    return 0.46 < y < 0.565
                return (back > 0 and 1.29 < y < 1.42) or (back < 0 and 1.08 < y < 1.15 and 0.06 < abs(x) < 0.14)

            # Each open patch forms a separate connected component.
            obsolete = {v for v in mesh.verts if v.is_boundary and patch(v)}
            obsolete.update(n for v in list(obsolete) for edge in v.link_edges for n in edge.verts)
            bmesh.ops.delete(mesh, geom=list(obsolete), context="VERTS")
            mesh.to_mesh(obj.data)
            mesh.free()
        if obj.name == "Human_Trousers":
            # Shape the seat inside the jacket, especially the rear waistband.
            for v in obj.data.vertices:
                if v.co.z > 0.90:
                    f = actor.smooth(0.90, 0.99, v.co.z)
                    v.co.y *= 1 - 0.20 * f
                    v.co.x *= 1 - 0.085 * f
        retained.append(obj)
    pieces = retained
    m = Skin()
    finish_jacket(m)
    features(m, details is coast)
    hands(m)
    details(m)
    clothes = m.object(name, rig, pieces[0].data.materials[0])
    bpy.ops.object.select_all(action="DESELECT")
    for obj in [clothes, *pieces]:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = clothes
    bpy.ops.object.join()
    if details is courier:
        # Slimmer shoulder cut, blended into the original pelvis and
        # collar so skinning and foot contacts remain identical.
        for v in clothes.data.vertices:
            y = v.co.z
            v.co.x *= 1 - 0.058 * actor.smooth(0.53, 0.98, y) * (1 - actor.smooth(1.337, 1.495, y))


def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    root = bpy.data.objects.new("Quay", None)
    bpy.context.scene.collection.objects.link(root)
    rig = actor.make_rig(root)
    actor.PALETTE.update(
        white="E9DCCC", iris="68402D", pupil="231A1A", ink="281C1F", stubble="714233", mouth="511F24"
    )
    outfit(
        rig,
        "Coast",
        coast,
        shirt="39566C",
        rib="253749",
        welt="92B0BB",
        zip="152736",
        shade="7E442F",
        lip="904233",
        wool="C66039",
        knit="D87A48",
        skin="A06144",
        hair="18151D",
        shoe="5C4034",
        sole="241C1A",
        pants="3E4346",
        knee="464847",
        seam="676C67",
    )
    outfit(
        rig,
        "Courier",
        courier,
        shirt="EADCC3",
        rib="BEA78D",
        welt="FFFBE9",
        zip="9E785C",
        shade="B37356",
        skin="CE9271",
        hair="372327",
        lock="472C27",
        lip="9E4A47",
        shoe="D2BCA3",
        sole="755545",
        pants="34465C",
        knee="35495D",
        seam="566679",
    )
    with tempfile.TemporaryDirectory() as folder:
        raw = Path(folder) / "passers.glb"
        target = actor.APP / "public/tide/passers.glb"
        bpy.ops.export_scene.gltf(
            filepath=str(raw),
            export_format="GLB",
            export_yup=True,
            export_vertex_color="ACTIVE",
            export_all_vertex_colors=True,
            export_animations=False,
            export_skins=True,
        )
        subprocess.run(
            [
                "node",
                "--input-type=module",
                "-e",
                """
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {dedup, prune, weld, meshopt} from '@gltf-transform/functions';
import {MeshoptEncoder} from 'meshoptimizer';
await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS)
                       .registerDependencies({'meshopt.encoder':MeshoptEncoder});
const doc = await io.read(process.argv[1]);
await doc.transform(weld(), dedup(), prune({keepLeaves:true}),
                    meshopt({encoder:MeshoptEncoder, level:'high', quantizePosition:16}));
await io.write(process.argv[2], doc);
""",
                str(raw),
                str(target),
            ],
            cwd=actor.APP,
            check=True,
        )


if __name__ == "__main__":
    build()
