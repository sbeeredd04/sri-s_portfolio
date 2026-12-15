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
