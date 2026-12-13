"""Bake the trees visible from the lodge sash as a transparent reflection layer."""
import json
import math
from pathlib import Path

import bpy
from mathutils import Matrix

app = Path(__file__).resolve().parents[2]
layout = json.loads((app / "app/lib/survey-lodge-lighting.json").read_text())
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

# Both exports already use island metres and include the needle cutouts.
for name in ("out-there-grove-distant", "out-there-shore-growth-distant", "out-there-granite-shore"):
    result = bpy.ops.import_scene.gltf(filepath=str(app / f"public/models/islands/{name}.glb"))
    if result != {"FINISHED"}:
        raise RuntimeError(f"Could not import {name} for the lodge reflection")

# Resolve the measured bank behind the trees, including the public tread.
# This older island export uses the original survey units (1.56 per metre)
# and the sea datum at -6. Keep only the ground the visitor actually sees.
before = set(scene.objects)
bpy.ops.import_scene.gltf(filepath=str(app / "public/models/islands/out-there-original.glb"))
imported = set(scene.objects) - before
bank = [obj for obj in imported if obj.name in ("terrain", "trail_continuous")]
if len(bank) != 2:
    raise RuntimeError("The lodge bank or public trail is missing")
survey = Matrix.Translation((0, 0, 6 / 1.56)) @ Matrix.Scale(1 / 1.56, 4)
for obj in bank:
    transform = survey @ obj.matrix_world
    obj.parent = None
    obj.matrix_world = transform
for obj in imported - set(bank):
    bpy.data.objects.remove(obj, do_unlink=True)

ox, oy, oz = layout["position"]
x, y, z = layout["windowProbe"]
yaw = math.radians(layout["yawDegrees"])
px = ox + x * math.cos(yaw) + z * math.sin(yaw)
pz = oz - x * math.sin(yaw) + z * math.cos(yaw)
bpy.ops.object.camera_add(location=(px, -pz, oy + y), rotation=(math.pi / 2, 0, 0))
scene.camera = bpy.context.object
scene.camera.data.type = "PANO"
scene.camera.data.panorama_type = "EQUIRECTANGULAR"
scene.camera.data.clip_end = 180

# Leave holes for the live San Francisco sky. A neutral environment lights
# the needles without baking one solar direction or time into the window.
scene.world = bpy.data.worlds.new("Diffuse forest light")
scene.world.use_nodes = True
background = scene.world.node_tree.nodes.get("Background")
background.inputs["Color"].default_value = (1, 1, 1, 1)
background.inputs["Strength"].default_value = 1
scene.render.engine = "CYCLES"
scene.cycles.samples = 8
scene.cycles.transparent_max_bounces = 12
scene.render.film_transparent = True
scene.view_settings.view_transform = "Standard"
scene.render.resolution_x = 512
scene.render.resolution_y = 256
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = "WEBP"
scene.render.image_settings.color_mode = "RGBA"
scene.render.image_settings.quality = 83
scene.render.filepath = str(app / "public/station-materials/closework/survey-lodge-window.webp")
bpy.ops.render.render(write_still=True)
