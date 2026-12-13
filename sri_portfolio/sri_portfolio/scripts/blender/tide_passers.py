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

sys.path.insert(0, str(Path(__file__).parent))
import build_soft_human as actor
from build_soft_human import Skin, single, constant
from night_walker import messenger


def coast(m):
    # Ribbed watch cap with a turned brim, and a double-folded knit scarf.
    m.rings([
        (0, 1.654, -0.009, 0.090, 0.086),
        (0, 1.657, -0.009, 0.097, 0.095),
        (0, 1.693, -0.009, 0.096, 0.096),
        (0, 1.696, -0.009, 0.091, 0.091),
        (0, 1.708, -0.011, 0.088, 0.089),
        (0, 1.752, -0.018, 0.072, 0.072),
        (0, 1.785, -0.028, 0.037, 0.037),
        (0, 1.788, -0.028, 0.009, 0.013),
    ], 24, single("Head"), lambda i: "wool" if i < 3 else "knit")
    m.rings([
        (-0.008, 1.391, 0.018, 0.075, 0.094),
        (-0.005, 1.416, 0.018, 0.116, 0.110),
        (0.007, 1.439, 0.015, 0.104, 0.097),
        (0.008, 1.446, 0.018, 0.099, 0.09),
        (0.005, 1.452, 0.014, 0.104, 0.089),
        (0.001, 1.491, 0.007, 0.09, 0.083),
        (0.001, 1.506, 0.007, 0.079, 0.081),
        (0, 1.509, 0, 0.042, 0.042),
    ], 18, single("Neck"), lambda i: "zip" if i in (2, 6) else "rib")


def courier(m):
    # A high knot and a twist over the nape above the leather satchel.
    messenger(m)
    for x, y, z, r in [(0, 1.642, -0.075, 0.049), (0.01, 1.74, -0.074, 0.058)]:
        m.rings([
            (x, y + k * r, z + 0.015 * k, w * r, w * r)
            for k, w in [(-1.52, 0.24), (-0.6, 0.86), (0, 1), (0.62, 0.82), (1, 0.31)]
        ], 16, single("Head"), lambda i: "lock" if i == 2 else "hair")
    for sign in (-1, 1):
        for j in range(3):
            m.rings([
                (sign * x, h, z + 0.012 * j, w, w)
                for x, h, z, w in [
                    (0.081, 1.477 + j * 0.02, 0.001, 0.001),
                    (0.087, 1.563, 0.012, 0.007),
                    (0.084, 1.61, 0.002, 0.012),
                    (0.072, 1.674, -0.007, 0.017),
                    (0.041, 1.716, -0.002, 0.017),
                ]
            ], 7, single("Head"), constant("lock" if j == 1 else "hair"))


def outfit(rig, name, details, **palette):
    actor.PALETTE.update(palette)
    scene = bpy.context.scene
    before = set(scene.objects)
    actor.make_meshes(rig)
    pieces = [obj for obj in scene.objects if obj not in before]
    m = Skin()
    details(m)
    clothes = m.object(name, rig, pieces[0].data.materials[0])
    bpy.ops.object.select_all(action="DESELECT")
    for obj in [clothes, *pieces]:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = clothes
    bpy.ops.object.join()


def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    root = bpy.data.objects.new("Quay", None)
    bpy.context.scene.collection.objects.link(root)
    rig = actor.make_rig(root)
    outfit(rig, "Coast", coast,
           shirt="346D71", rib="244357", welt="709899", zip="172B3A",
           wool="C66039", knit="D87A48", skin="A06144", hair="18151D",
           shoe="5C4034", sole="241C1A", pants="3E4346", knee="464847", seam="676C67")
    outfit(rig, "Courier", courier,
           shirt="CBAE89", rib="A28969", welt="ECDFC2", zip="544438",
           skin="CE9271", hair="372327", lock="472C27", lip="9E4A47",
           shoe="D2BCA3", sole="755545", pants="34465C", knee="35495D", seam="566679")
    with tempfile.TemporaryDirectory() as folder:
        raw = Path(folder) / "passers.glb"
        target = actor.APP / "public/tide/passers.glb"
        bpy.ops.export_scene.gltf(
            filepath=str(raw), export_format="GLB", export_yup=True,
            export_vertex_color="ACTIVE", export_all_vertex_colors=True,
            export_animations=False, export_skins=True,
        )
        subprocess.run(["node", "--input-type=module", "-e", """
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
""", str(raw), str(target)], cwd=actor.APP, check=True)


if __name__ == "__main__":
    build()
