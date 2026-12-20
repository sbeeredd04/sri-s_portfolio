"""Export the four named Blender actions and preserve secondary motion targets."""

import bpy
import sys

rig = bpy.data.objects["Traveller"]
for track in rig.animation_data.nla_tracks:
    track.is_solo = False
    track.mute = False
for obj in rig.children:
    if obj.data.shape_keys:
        for key in list(obj.data.shape_keys.key_blocks)[1:]:
            key.value = 0
# Blender's glTF exporter omits a legacy Multiply node's RGB when a map
# drives Base Color. Transfer its linear factor with the material so the
# browser uses the same tint as the editable master.
for material in bpy.data.materials:
    if not material.node_tree:
        continue
    for node in material.node_tree.nodes:
        if node.type != "MIX_RGB" or node.blend_type != "MULTIPLY":
            continue
        if not any(
            edge.to_socket.name == "Base Color" for edge in node.outputs[0].links
        ):
            continue
        if node.inputs[0].default_value != 1 or node.inputs[2].is_linked:
            raise ValueError(f"Expected a constant RGB multiplier for {material.name}")
        material["baseColorMultiplier"] = list(node.inputs[2].default_value)
bpy.context.scene.frame_set(0)
bpy.ops.export_scene.gltf(
    filepath=sys.argv[sys.argv.index("--") + 1],
    export_format="GLB",
    export_yup=True,
    export_vertex_color="ACTIVE",
    export_all_vertex_colors=True,
    export_extras=True,
    export_animations=True,
    export_animation_mode="NLA_TRACKS",
    export_force_sampling=True,
    export_image_format="AUTO",
    export_frame_range=False,
    export_skins=True,
)
