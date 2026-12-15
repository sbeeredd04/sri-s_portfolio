"""Assemble the one-to-one static lighting stage. Only run in a fresh Blender."""
import json
from pathlib import Path
import sys
import bpy
from mathutils import Matrix

source, target = map(Path, sys.argv[sys.argv.index('--') + 1:])
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.name = "Tideglass | lighting stage"
scene.unit_settings.system = 'METRIC'
scene.render.engine = "CYCLES"
scene.world = bpy.data.worlds.new("Sky")
scene.world.color = (.32, .41, .55)
survey = json.loads((source / 'survey.json').read_text())
stage = scene.collection
for part in survey['parts']:
    name = part['id']
    collection = bpy.data.collections.new(name)
    stage.children.link(collection)
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(source / (name + '.glb')),merge_vertices=False)
    imported = set(bpy.data.objects) - before
    offset = Matrix.Translation((part.get('x', 0), -part.get('z', 0), 0))
    transform = offset @ Matrix.Rotation(part.get('yaw', 0), 4, 'Z')
    for obj in sorted(imported,key=lambda o:o.name):
        for owner in list(obj.users_collection):
            owner.objects.unlink(obj)
        collection.objects.link(obj)
        if not obj.parent:
            obj.matrix_world = transform @ obj.matrix_world
    print(name, len(imported),flush=True)

# The properties drive the browser lighting rig. Artists can tune one time
# of day without changing the clock, the direction of the sun, or weather.
rig = bpy.data.collections.new("Light studies")
stage.children.link(rig)
for name, color, key, fill, probe, haze, yaw, pitch in (
    ('day', (1, .856, .70), 1.08, .85, .92, .89, -1.05, .85),
    ('dusk', (1, .48, .239), 1.12, .85, .94, .86, -1.05, 1.39),
    ('night', (.36, .55, 1), .85, .95, 1.04, .90, -.94, 1.31),
):
    lamp = bpy.data.lights.new(name, type='SUN')
    lamp.color = color
    lamp.energy = key
    obj = bpy.data.objects.new(name, lamp)
    rig.objects.link(obj)
    obj.location = (-40, -20, 24)
    obj.rotation_euler = (pitch,0,yaw)
    obj['fill'] = fill
    obj['probe'] = probe
    obj['haze'] = haze
    obj.hide_viewport = obj.hide_render = name != "day"
scene['survey'] = json.dumps(survey)
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type == 'VIEW_3D':
            viewport = area.spaces.active
            viewport.region_3d.view_location = (-38,-16,0)
            viewport.region_3d.view_distance = 110
            viewport.shading.color_type = 'TEXTURE'
            viewport.clip_end = 1500
for mat in bpy.data.materials:
    # Glazing and blended lighting cards transmit light in the offline bake.
    mat['sky_blocker'] = mat.diffuse_color[3] >= .95 and not any(
        word in mat.name.lower() for word in ('glass','halo','glow','beam','shaft','mist','caustic'))
bpy.ops.object.select_all(action='DESELECT')
bpy.ops.file.pack_all()
target.parent.mkdir(exist_ok=True,parents=True)
bpy.ops.wm.save_as_mainfile(filepath=str(target),compress=True)
