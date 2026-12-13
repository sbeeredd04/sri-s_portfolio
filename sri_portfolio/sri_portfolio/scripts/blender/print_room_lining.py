"""The press room's far walls, cropped from the approved elevation in 800 x 533 image space.
The glass, mullions, furniture, entrance and the working press remain separate geometry.
"""
from pathlib import Path

# Clockwise, starting at top left. Each crop stays inside the corresponding glass reveal.
PANELS = [
    ((311,111),(351,117),(350,178),(311,175)),
    ((359,118),(403,125),(402,182),(358,178)),
    ((410,126),(458,132),(458,186),(410,182)),
    ((470,135),(516,140),(517,191),(471,188)),
    ((525,141),(572,147),(573,197),(524,192)),
    ((583,149),(627,155),(628,202),(583,198)),
    ((606,281),(644,280),(644,340),(606,340)),
    ((521,288),(595,282),(595,340),(521,342)),
]
ATLAS = Path(__file__).resolve().parents[2] / "asset-src/authored/scenic-print-shop/proof-room.jpg"


def extract():
    from PIL import Image
    source = Path(__file__).resolve().parents[4] / "research/modern-island-series/assets/original-after-hours-05.png"
    with Image.open(source) as image:
        image = image.convert("RGB")
        atlas = Image.new("RGB", (512, 256))
        for i, (tl, tr, br, bl) in enumerate(PANELS):
            quad = [(x * image.width / 800, y * image.height / 533) for x,y in (tl,bl,br,tr)]
            tile = image.transform((128,128), Image.Transform.QUAD,
                tuple(v for point in quad for v in point), Image.Resampling.BICUBIC)
            atlas.paste(tile, (128 * (i%4), 128 * (i//4)))
        atlas.save(ATLAS, quality=88, subsampling=0)


def add_room_lining(root):
    import bpy
    from build_harbor_launch import g
    from scenic_print_envelope import frontage_x
    vertices, faces, coords = [], [], []
    def bay(left, right, sill, head, index):
        start = len(vertices)
        for (x,z), y in [(left,sill),(right,sill),(right,head),(left,head)]:
            vertices.append(g((frontage_x(x),y,z)))
        faces.append(tuple(range(start,start+4)))
        col, row = index%4, 1-index//4
        u0,u1=(col*128+2)/512, (col*128+126)/512
        v0,v1=(row*128+2)/256, (row*128+126)/256
        coords.extend([(u0,v0),(u1,v0),(u1,v1),(u0,v1)])
    # Turn the lined wall round the corner, allowing the glass and furniture to show parallax.
    for i in range(6):
        bay((-2.30+i*.68,.53),(-2.30+(i+1)*.68,.53),2.685,4.31,i)
    for i in range(5):
        bay((-2.29,-4.33+i*.972),(-2.29,-4.33+(i+1)*.972),2.685,4.31,(4+i)%6)
    # Drawers and framed proofs on the rear wall follow the real worktop.
    bay((-.40,-4.43),(1.67,-4.43),1.06,2.31,6)
    bay((-2.27,-4.43),(-.41,-4.43),1.06,2.31,7)
    mesh=bpy.data.meshes.new("Surveyed proof room linings")
    mesh.from_pydata(vertices,[],faces)
    uv=mesh.uv_layers.new(name="Proof room atlas")
    for loop in mesh.loops:
        uv.data[loop.index].uv=coords[loop.vertex_index]
    obj=bpy.data.objects.new("Scenery_ProofRoomWalls",mesh)
    bpy.context.collection.objects.link(obj)
    obj.parent=root
    mat=bpy.data.materials.new("Proof room | lit interior")
    mat.use_nodes=True
    bsdf=mat.node_tree.nodes.get("Principled BSDF")
    image=bpy.data.images.load(str(ATLAS))
    image.pack()
    tex=mat.node_tree.nodes.new("ShaderNodeTexImage")
    tex.image=image
    for channel in ["Base Color","Emission Color"]:
        mat.node_tree.links.new(tex.outputs["Color"],bsdf.inputs[channel])
    bsdf.inputs["Emission Strength"].default_value=1.65
    bsdf.inputs["Roughness"].default_value=.82
    mesh.materials.append(mat)


if __name__ == "__main__":
    extract()
