"""Extend the original editable Asset Browser library from the verified source manifest.

Open the original Field Station Asset Library.blend with Blender in background.
Pass the ranked manifest and output .blend path after --. Original six playable
assemblies stay editable. All other entries identify their actual asset type.
"""
import csv
import hashlib
import json
import math
import sys
import uuid
from pathlib import Path
import bpy

manifest, output = map(Path, sys.argv[sys.argv.index("--") + 1:])
rows = json.loads(manifest.read_text())
repo = Path(__file__).resolve().parents[4]
assert len(rows) == len({r["job"] for r in rows}) == 438
cats = output.parent / "blender_assets.cats.txt"
catalogs = {}
for line in cats.read_text().splitlines():
    if line.count(":") == 2:
        uid, path, _ = line.split(":")
        catalogs[path] = uid

def catalog(path):
    if path not in catalogs:
        catalogs[path] = str(uuid.uuid5(uuid.NAMESPACE_URL, "field-station/" + path))
    return catalogs[path]

def load_image(row):
    path = repo / row["browser_source"]
    assert hashlib.sha256(path.read_bytes()).hexdigest() == row["derivative_sha256"]
    image = bpy.data.images.load(str(path), check_existing=False)
    image.name = row["id"]+" · source"
    image.pack()
    return image

def plate(row):
    group = bpy.data.collections.new(row["id"]+" · "+row["title"][:37])
    obj = bpy.data.objects.new(row["id"], None)
    group.objects.link(obj)
    obj.empty_display_type = "IMAGE"
    obj.data = load_image(row)
    obj.empty_display_size = 3
    obj.rotation_euler.x = math.pi/2
    return group

def material(row):
    block = bpy.data.materials.new(row["id"]+" · "+row["title"][:36])
    block.use_nodes = True
    tex = block.node_tree.nodes.new("ShaderNodeTexImage")
    tex.image = load_image(row)
    block.node_tree.links.new(tex.outputs["Color"], block.node_tree.nodes.get("Principled BSDF").inputs["Base Color"])
    return block

all_blocks = [b for b in list(bpy.data.collections)+list(bpy.data.materials) if "Higgsfield job" in b]
by_id = {b.get("Active source ID"): b for b in all_blocks if b.get("Active source ID")}
by_job = {b["Higgsfield job"]: b for b in all_blocks}
original_lookup = {(b.name.split(" · ")[0]).casefold(): b for b in all_blocks}
for row in rows:
    key = row["id"]
    block = by_id.get(key) or by_job.get(row["job"])
    if not block and key.startswith("original-"):
        district, number = key[len("original-"):].rsplit("-",1)
        block = original_lookup.get((district+" "+number).casefold())
        if not block:
            raise ValueError("Cannot locate original source "+key)
    if not block:
        # Image studies that depict a printed scene belong in the reference collection.
        block = material(row) if key in {"indigo-twill","flax-workwear"} else plate(row)
        block.asset_mark()
        block.use_fake_user = True
        block.asset_data.catalog_id = catalog(row["district"].title()+"/"+row["kind"].title())
    elif row["job"] != block["Higgsfield job"]:
        assert isinstance(block,bpy.types.Collection)
        obj = next(o for o in block.objects if o.empty_display_type=="IMAGE")
        old = obj.data
        obj.data = load_image(row)
        if old.users == 0:
            bpy.data.images.remove(old)
        block.name=key+" · "+row["title"][:35]
    block["Active source ID"] = key
    block["Higgsfield job"] = row["job"]
    block["Fabrication priority"] = row["priority_rank"]
    block["Source original"] = row["original"]
    block["Subject"] = row["title"]
    block.asset_data.description = row["title"][:500]

outblocks=[b for b in list(bpy.data.collections)+list(bpy.data.materials) if "Active source ID" in b]
assert len(outblocks)==len(rows)
assert all(i.packed_file for i in bpy.data.images if i.source=="FILE")
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(output.resolve()),compress=True)
cats.write_text("VERSION 1\n"+"".join(f"{cid}:{k}:{k.split('/')[-1]}\n" for k,cid in sorted(catalogs.items())))
print("Verified",len(outblocks),"ranked source assets and",sum(1 for c in bpy.data.collections if c.asset_data and "Higgsfield job" not in c),"existing modeled assemblies.")
