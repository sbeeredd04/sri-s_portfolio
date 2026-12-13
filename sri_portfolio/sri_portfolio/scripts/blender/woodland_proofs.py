"""Four local contact prints mounted on a birder's sloped folio at the blind."""
import tempfile
import math
from array import array
from pathlib import Path
import bpy
from woodland_mesh import Surface,material,v
from woodland_structures import beam

def proofs(site,group,cedar,hardware,source):
    available=[n for n in range(33,37) if (source/f"out-there-{n:02}.webp").exists()]
    if not available:return
    atlas=bpy.data.images.new("Out There study proofs",width=1024,height=1024,alpha=False)
    side=512
    # Blender indexes pixels from the lower-left. Keep every image's full composition.
    pixels=array("f",[.86,.83,.74,1])*1024*1024
    for n in available:
        image=bpy.data.images.load(str(source/f"out-there-{n:02}.webp"),check_existing=False)
        image.scale(side,side)
        buf=array("f",[0])*side*side*4
        image.pixels.foreach_get(buf)
        px=(n-33)%2*side;py=(n-33)//2*side
        for y in range(side):
            k=((py+y)*1024+px)*4
            pixels[k:k+side*4]=buf[y*side*4:(y+1)*side*4]
        bpy.data.images.remove(image)
    atlas.pixels.foreach_set(pixels);atlas.update()
    with tempfile.TemporaryDirectory() as work:
        path=Path(work)/"out-there-printed-studies.png"
        atlas.filepath_raw=str(path);atlas.file_format="PNG";atlas.save()
        ink=material("Field proofs · fern, nest, leaf and creek contact studies",path,roughness=.82)
    # The packed atlas is the image obtained by path lookup in material(); keeping it
    # preserves the actual print texture in the editable blend and browser export.
    co,si=math.cos(site["yaw"]),math.sin(site["yaw"])
    holder=group("Fieldwork_BirdersFolio",None,{**site,"x":site["x"]+.59*co+1.32*si,
        "z":site["z"]-.59*si+1.32*co,"yaw":site["yaw"]-.95})
    wood,trim=Surface(),Surface()
    x=0;z=0
    for xx in (x-.21,x+.21):
        beam(wood,(xx,-.14,z+.17),(xx,1.12,z-.15),.074,.073,"CBBDA1")
        beam(wood,(xx,-.18,z-.17),(xx,.84,z+.15),.072,.077,"B29F7D")
    def pt(dx,dy,offset=0):
        return v(x+dx,1.03+dy*.72+offset,z-dy*.70+offset)
    w=.66;h=.61;q=[pt(-w/2,-h/2),pt(w/2,-h/2),pt(w/2,h/2),pt(-w/2,h/2)]
    wood.face(q,"CBB08C")
    for i in range(4):
        a,b=q[i],q[(i+1)%4];wood.face([a,b,b-v(0,.032,.025),a-v(0,.032,.025)],"8C7352")
    trim.tube([pt(-.134,.234,.012),pt(.134,.234,.012)],[.016,.016],"A29271",9)
    wood.object("BirdersFolioLegs",cedar,holder);trim.object("BirdersFolioClip",hardware,holder)
    for n in available:
        page=Surface();w=.505;h=.499;c=(n-33)%2*.5;r=(n-33)//2*.5
        page.face([pt(-w/2,-h/2,.006),pt(w/2,-h/2,.006),pt(w/2,h/2,.006),pt(-w/2,h/2,.006)],"FFFFFF",
                  [(c+.003,r+.003),(c+.497,r+.003),(c+.497,r+.497),(c+.003,r+.497)])
        sheet=page.object(f"BirdersFieldPrint_{n}",ink,holder);sheet["fieldProofPage"]=n;sheet["expansionPlate"]=n
