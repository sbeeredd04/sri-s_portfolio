"""Build a portable Blender Asset Browser library from the production catalog.

Run Blender with --python this_file -- UNPACKED_GLB_DIRECTORY OUTPUT.blend.
"""
import json
import math
import sys
import uuid
from pathlib import Path

import bpy
from mathutils import Vector

APP = Path(__file__).resolve().parents[2]
PUBLIC = APP / "public"
ASSEMBLIES = {
    "home-summit-house": "Home · Print porch and resident",
    "foundry-project-exchange": "Foundry · Calibration hall",
    "scenic-print-shop": "After Hours · Scenic printing",
    "fieldnotes-paper-mill": "Fieldnotes · Wet room",
    "out-there-survey-lodge": "Out There · Survey lodge",
    "bay-craft": "Bay · Boats and cable car",
}
catalogs = {}


def mark_asset(block, catalog, description):
    block.asset_mark()
    catalog_id = uuid.uuid5(uuid.NAMESPACE_URL, "field-station/" + catalog)
    catalogs[catalog] = str(catalog_id)
    block.asset_data.catalog_id = str(catalog_id)
    block.asset_data.description = description[:510]
    block.use_fake_user = True


def packed_image(filename, color_space):
    image = bpy.data.images.load(str(filename), check_existing=True)
    image.colorspace_settings.name = color_space
    image.pack()
    return image


def make_material(name, surface):
    folder = PUBLIC / "station-materials" / surface
    material = bpy.data.materials.new(name)
    material.use_nodes = True
    tree = material.node_tree
    shader = tree.nodes.get("Principled BSDF")
    channels = [
        ("color", "sRGB", "Base Color"),
        ("roughness", "Non-Color", "Roughness"),
        ("normal", "Non-Color", "Normal"),
    ]
    for index, (file, space, socket) in enumerate(channels):
        texture = tree.nodes.new("ShaderNodeTexImage")
        texture.image = packed_image(folder / (file + ".webp"), space)
        texture.location = (-580, 250 - index * 300)
        texture.label = file.title()
        output = texture.outputs["Color"]
        if file == "normal":
            normal = tree.nodes.new("ShaderNodeNormalMap")
            normal.inputs["Strength"].default_value = 0.3
            normal.location = (-260, -275)
            tree.links.new(output, normal.inputs["Color"])
            output = normal.outputs["Normal"]
        tree.links.new(output, shader.inputs[socket])
    return material


def make_reference(name, record):
    collection = bpy.data.collections.new(name)
    empty = bpy.data.objects.new(name, None)
    collection.objects.link(empty)
    empty.empty_display_type = "IMAGE"
    empty.empty_display_size = 3
    plate = PUBLIC / "station-library" / record["district"] / f"{record['number']:02}.webp"
    empty.data = packed_image(plate, "sRGB")
    empty.rotation_euler.x = math.pi / 2
    return collection


def add_assembly(filename, name, index, scene):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(filename))
    bpy.context.view_layer.update()
    added = set(bpy.data.objects) - before
    corners = [
        obj.matrix_world @ Vector(corner)
        for obj in added if obj.type == "MESH"
        for corner in obj.bound_box
    ]
    group = bpy.data.collections.new(name)
    for obj in added:
        for old_collection in list(obj.users_collection):
            old_collection.objects.unlink(obj)
        group.objects.link(obj)
    mark_asset(group, "Playable models", name)

    # Align the six instances to the ground while preserving their original local origins.
    instance = bpy.data.objects.new(name, None)
    scene.collection.objects.link(instance)
    instance.instance_type = "COLLECTION"
    instance.instance_collection = group
    mid_x, mid_y = [(min(p[k] for p in corners) + max(p[k] for p in corners)) / 2 for k in (0, 1)]
    instance.location = (index % 3 * 15 - mid_x, index // 3 * 17 - mid_y, -min(p.z for p in corners))
    instance.empty_display_size = 0.12


def main(meshes, output):
    assets = json.loads((APP / "asset-src/authored/district-library/jobs.json").read_text())
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.name = "Playable assemblies"
    for record in assets:
        district = record["district"].title()
        kind = record["kind"]
        name = f"{district} {record['number']:02} · {record['title']}"[:62]
        if kind == "material":
            block = make_material(name, record["surface"])
        else:
            block = make_reference(name, record)
        block["Higgsfield job"] = record["job_id"]
        block["Subject"] = record["title"]
        mark_asset(block, district + "/" + kind.title(), record["title"])

    for index, (filename, label) in enumerate(ASSEMBLIES.items()):
        add_assembly(meshes / (filename + ".glb"), label, index, scene)
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type == "VIEW_3D":
                view = area.spaces.active
                view.region_3d.view_distance = 48
                view.region_3d.view_location = (15, 7.5, 2)
                view.shading.color_type = "MATERIAL"

    bpy.context.preferences.filepaths.save_version = 0
    output.parent.mkdir(parents=True, exist_ok=True)
    lines = ["VERSION 1", *(f"{cid}:{key}:{key.split('/')[-1]}" for key, cid in sorted(catalogs.items()))]
    (output.parent / "blender_assets.cats.txt").write_text("\n".join(lines) + "\n")
    bpy.ops.wm.save_as_mainfile(filepath=str(output.resolve()), compress=True)
    print("Packed", len(assets), "production assets and", len(ASSEMBLIES), "playable assemblies")


if __name__ == "__main__":
    main(*map(Path, sys.argv[sys.argv.index("--") + 1:]))
