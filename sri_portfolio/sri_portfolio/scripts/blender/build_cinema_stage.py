"""Harbor cinema, glazed projection house and working curtains, in metres."""
import json
import math
import sys
from pathlib import Path
import bpy

bpy.ops.wm.read_factory_settings(use_empty=True)
sys.path.insert(0, str(Path(__file__).resolve().parent))
from cinema_mesh import Part, palette, tube, coord

from after_hours_fabrication import folded_slab, plan_ring, save_reference
from cinema_mesh import mat

palette.update(panel="465971", steel="657E9B", trim="A1AEC1", gasket="202A38",
               soffit="AA8E6F", fins="405269", pane="789BB2", bluePane="607F9C",
               lamp="FFE5B5", cyan="49E8FA", wine="A56091", black="212936",
               reelAlloy="D4C1A4", vent="344252",
               velvet="543B65", velvetLight="71577F", velvetShadow="3A314E")
house, glass, lights = Part(), Part(), Part()
optics=json.loads((Path(__file__).resolve().parents[2]/'app/lib/cinema-booth-optics.json').read_text())

def panel(part, outline, front, back, face, edge):
    area = sum(x*v-u*y for (x,y),(u,v) in zip(outline,outline[1:]+outline[:1]))
    pts = outline if area>0 else outline[::-1]
    a=[(x,y,front) for x,y in pts]; b=[(x,y,back) for x,y in pts]
    part.face(a,face); part.face(b[::-1],edge)
    for j in range(len(a)):
        k=(j+1)%len(a)
        part.face([a[k],a[j],b[j],b[k]],edge)

def box_face(x0,y0,x1,y1,z0,z1,face,edge):
    panel(house,[(x0,y0),(x1,y0),(x1,y1),(x0,y1)],z0,z1,face,edge)

# A deep screen pocket, open along the viewing axes from all three chairs.
# The public walk wraps behind the -1.5 m edge of the existing stage slab.
box_face(-2.86,.12,2.86,4.04,-.48,-1.42,"panel","steel")
box_face(-2.36,.77,2.36,3.22,-.355,-.49,"black","gasket")
for k in range(6):
    x=-2.78+k*.93
    box_face(x,.16,x+.91,.73,-.46,-.50,'panel','steel')
for side in (-1,1):
    x=side*2.70
    box_face(x-.19,.13,x+.19,4.00,.27,-.50,'steel','panel')
    for n in range(7):
        # Side fins disappear inside the frame rather than crossing the image.
        xx=side*(2.40+n*.040)
        box_face(xx-.012,.42,xx+.012,3.42,.14-n*.052,-.46,'fins','gasket')
    box_face(x-.21,.12,x+.21,.27,.34,-.49,'trim','steel')
    # Flush maintenance door and its handle on the rear passage.
    center=side*1.57
    box_face(center-.46,.15,center+.46,2.21,-1.419,-1.433,'gasket','panel')
    box_face(center-.42,.17,center+.42,2.16,-1.431,-1.443,'panel','steel')
    tube(house,(center+.29,1.08,-1.46),(center+.29,1.23,-1.46),.013,.013,'trim',8)
# Exposed east and west returns have service plenums and jointed rainscreen.
for sign in (-1,1):
    x=sign*2.868
    for z0,z1 in ((-1.41,-.98),(-.96,-.50)):
        for low,high in ((.16,.56),(.58,2.57),(2.59,3.93)):
            house.face([(x,low,z0),(x,low,z1),(x,high,z1),(x,high,z0)],'fins')
    for j in range(8):
        y=2.69+j*.103
        house.face([(x,y,-1.31),(x,y,-.60),(x+sign*.041,y+.044,-.60),
                    (x+sign*.041,y+.044,-1.31)],'trim')

for x in (-2.60,-.76,.77,2.62):
    box_face(x-.011,.14,x+.011,3.96,-1.419,-1.444,'steel','panel')

# Brake-formed return around the open screen pocket. Cross sections follow
# a continuous radius around both upper corners, ending at the stage floor.
def portal_ring(half, crown, radius, z):
    pts=[(-half,.13,z)]
    for sign,angles in [(-1,range(180,89,-15)),(1,range(90,-1,-15))]:
        cx=sign*(half-radius)
        for angle in angles:
            a=math.radians(angle)
            pts.append((cx+radius*math.cos(a),crown-radius+radius*math.sin(a),z))
    pts.append((half,.13,z))
    return pts

sections=[(2.93,4.18,.43,.09),(2.93,4.18,.43,.58),
          (2.90,4.15,.41,.62),(2.65,3.92,.34,.62),
          (2.61,3.88,.32,.57),(2.57,3.82,.30,.38),(2.51,3.73,.26,-.38)]
rings=[portal_ring(*s) for s in sections]
for outer,inner,tone in zip(rings,rings[1:],['panel','trim','steel','trim','gasket','fins']):
    for i in range(len(outer)-1):
        house.face([outer[i],inner[i],inner[i+1],outer[i+1]],tone)


def slab(bounds, bottom, top, radius, color='panel'):
    folded_slab(house,bounds,bottom,top,radius,color,'trim','soffit',write_face=Part.face)


def window_room(bounds, low, high, radius, service_door=False):
    ring=plan_ring(*bounds,radius)
    for i,(x,z) in enumerate(ring):
        xx,zz=ring[(i+1)%len(ring)]
        span=math.hypot(xx-x,zz-z)
        divisions=max(1,round(span/.63))
        cuts={j/divisions for j in range(divisions+1)}
        rear=service_door and abs(z-bounds[2])<.001 and abs(zz-z)<.001
        if rear:
            cuts.update((jamb-x)/(xx-x) for jamb in (1.24,2.08) if 0<(jamb-x)/(xx-x)<1)
        for j,(a,b) in enumerate(zip(sorted(cuts),sorted(cuts)[1:])):
            u,v=x+(xx-x)*a,z+(zz-z)*a
            endx,endz=x+(xx-x)*b,z+(zz-z)*b
            foot=6.16 if rear and 1.24<(u+endx)/2<2.08 else low
            glass.face([(u,foot,v),(u,high,v),(endx,high,endz),(endx,foot,endz)],
                        'bluePane' if j%4==3 else 'pane')
            if span>.5 or i%4==0:
                # Rectangular pressure plates terminate inside both sill channels.
                tx,tz=(xx-x)/span,(zz-z)/span
                profile=[(u+tx*w-tz*d,v+tz*w+tx*d) for w,d in
                         ((-.021,-.031),(.021,-.031),(.021,.031),(-.021,.031))]
                for (ax,az),(bx,bz) in zip(profile,profile[1:]+profile[:1]):
                    house.face([(ax,foot,az),(ax,high,az),(bx,high,bz),(bx,foot,bz)],'gasket')


slab((-2.90,2.90,-1.46,.41),3.92,4.14,.19,'steel')
# The short west gallery shares the canopy with a taller projector room.
gallery=(-2.80,-.64,-1.39,.07)
booth=(-.53,2.65,-1.36,.18)
# The west volume is a ventilation plenum. The booth next to it has a real
# 2.34 m ceiling and a full-height glazed service door onto the rear access.
window_room(gallery,4.14,5.10,.22)
slab((-2.84,-.60,-1.42,.12),5.10,5.22,.24,'steel')
booth_floor,booth_ceiling=4.14,6.48
window_room(booth,booth_floor,booth_ceiling,.23,service_door=True)
slab((-.58,2.71,-1.40,.23),booth_ceiling,6.64,.25,'steel')
# Behind the booth glass the insulated wall is timber-lined. The shelf stores
# the film cans at reel height, away from the door and the optical axis.
for j in range(9):
    x=-.32+j*.155
    box_face(x,4.34,x+.143,6.28,-1.135,-1.15,'soffit','fins')
box_face(-.35,5.42,.99,5.48,-.97,-1.14,'steel','gasket')
for j in range(5):
    x=-.18+j*.23
    tube(house,(x,5.59,-1.06),(x,5.59,-.983),.11,.11,'fins',12)
    tube(house,(x,5.59,-.983),(x,5.59,-.977),.082,.082,'steel',12)
box_face(-2.67,4.15,-.77,5.06,-1.14,-1.19,'soffit','fins')
# Ceramic-lined back wall, recessed from its glass, with a clear service opening.
for x0,x1 in ((-.39,1.24),(2.08,2.50)):
    box_face(x0,4.15,x1,6.45,-1.15,-1.22,'soffit','fins')
box_face(1.24,6.16,2.08,6.45,-1.15,-1.22,'panel','fins')
lamp_x,lamp_y,lamp_z=optics['lamp']
for x in (-2.06,-1.28,-.21,lamp_x,1.83):
    h=5.05 if x<-.5 else lamp_y
    panel(lights,[(x-.20,h-.014),(x+.20,h-.014),(x+.20,h+.014),(x-.20,h+.014)],
          lamp_z+.025,lamp_z-.025,'lamp','lamp')
# A projection console with the optical axis at standing shoulder height.
box_face(.08,4.14,.90,5.02,-.28,-.75,'steel','gasket')
box_face(.12,5.02,.86,5.26,-.28,-.75,'gasket','steel')
for x in (.19,.77):
    center=(x,5.50,-.32)
    reel=[]
    for j in range(16):
        a=math.tau*j/16
        reel.append([(x+r*math.cos(a),5.50+r*math.sin(a),z)
                     for r,z in ((.235,-.334),(.235,-.306),(.197,-.306),(.197,-.334))])
        if j%4==0:tube(house,center,reel[-1][2],.028,.018,'reelAlloy',4)
    for j,rim in enumerate(reel):
        following=reel[(j+1)%len(reel)]
        for k in range(4):
            kk=(k+1)%4
            house.face([rim[k],following[k],following[kk],rim[kk]],'reelAlloy')
    tube(house,(x,5.25,-.39),center,.027,.027,'black',7)
x,y,z=optics['lens']
tube(house,(x,y,-.25),(x,y,z-.013),.077,.105,'black',16)
tube(lights,(x,y,z-.013),(x,y,z),.079,.079,'cyan',16)
# The lamphouse exhaust sits on a continuous roof curb directly over the booth.
# Its two outlet stacks rise from a recessed intake and a sloping weather hood.
def hood_section(x0,x1,z0,z1,y,c):
    return [(x,y,z) for x,z in ((x0+c,z0),(x0,z0+c),(x0,z1-c),(x0+c,z1),
            (x1-c,z1),(x1,z1-c),(x1,z0+c),(x1-c,z0))]

sections=[
    (.44,2.57,-1.35,.06,6.64,.14,'panel'),
    (.44,2.57,-1.35,.06,6.79,.14,'steel'),
    (.57,2.48,-1.28,-.04,6.86,.13,'trim'),
    (.57,2.48,-1.28,-.04,7.30,.13,'gasket'),
    (.51,2.54,-1.34,.04,7.35,.14,'steel'),
    (.51,2.54,-1.34,.04,7.50,.14,'panel'),
    (.67,2.43,-1.24,-.21,7.60,.12,'trim'),
    (.69,2.42,-1.24,-.22,7.91,.11,'fins'),
    (.87,2.36,-1.18,-.35,8.08,.10,'steel')]
crown=[hood_section(*row[:-1]) for row in sections]
for a,b,section in zip(crown,crown[1:],sections[1:]):
    for i in range(8):
        k=(i+1)%8
        house.face([a[i],a[k],b[k],b[i]],section[-1])
house.face(crown[-1],'panel')
for j in range(4):
    h=6.89+j*.096
    for left,right in ((.72,1.51),(1.56,2.33)):
        house.face([(left,h,.016),(right,h,.016),(right,h+.055,-.036),(left,h+.055,-.036)],'steel')
    house.face([(2.51,h,-1.10),(2.51,h,-.21),(2.48,h+.055,-.21),(2.48,h+.055,-1.10)],'steel')
for x,bore,height in ((1.20,.172,8.59),(1.91,.134,8.84)):
    # An open rain collar, dark recessed throat and a bright rolled edge.
    for j in range(10):
        def outlet(k,r,y):
            a=math.tau*k/10
            return (x+r*math.cos(a),y,-.80+r*math.sin(a))
        for r0,y0,r1,y1,tone in ((bore,8.08,bore,height-.12,'panel'),
                (bore,height-.12,bore+.032,height-.08,'trim'),
                (bore+.032,height-.08,bore+.032,height,'steel'),
                (bore+.032,height,bore-.016,height,'trim'),
                (bore-.016,height,bore-.016,height-.18,'black')):
            house.face([outlet(j,r0,y0),outlet(j,r1,y1),outlet(j+1,r1,y1),outlet(j+1,r0,y0)],tone)
for offset in (0,.077):
    path=[(2.79+offset,.61,.633),(2.79+offset,3.25,.633),(2.74+offset,3.55,.633),
          (2.63+offset,3.93,.633),(2.43+offset,4.20,.23),(2.43+offset,6.46,.23),
          (2.30+offset,6.63,.17),(2.30+offset,6.78,.078),
          (2.21+offset,6.87,.018),(2.21+offset,7.30,.018)]
    for a,b in zip(path,path[1:]):
        tube(lights,a,b,.019,.019,'cyan',4)
for x in (-2.08,-1.05,0,1.05,2.08):
    tube(lights,(x,3.902,.31),(x,3.922,.31),.036,.036,'lamp',9)
stage=house.object("Cinema_Proscenium")
stage['artReference']=save_reference('04')
alloy=mat.copy()
alloy.name="Projection house | folded alloy"
skin=alloy.node_tree.nodes["Principled BSDF"]
skin.inputs["Metallic"].default_value=.34
skin.inputs["Roughness"].default_value=.41
stage.data.materials[0]=alloy
practicals=lights.object("Cinema_Fanlight")
windows=glass.object("Cinema_ProjectionGlass")
glazing=mat.copy()
glazing.name="Projection house | smoke glass"
bsdf=glazing.node_tree.nodes["Principled BSDF"]
bsdf.inputs["Roughness"].default_value=.18
bsdf.inputs["Metallic"].default_value=.29
bsdf.inputs["Alpha"].default_value=.28
glazing.surface_render_method="DITHERED"
windows.data.materials[0]=glazing

# One skinned-by-shape curtain draw. The leading edge travels along a physical
# track, while constant-depth ripples flatten as the fabric spans the screen.
drape=Part();closed=[]
for sign in (-1,1):
    def cloth(u,v,shut):
        reach=(2.655 if shut else .17+.070*abs(2*v-1)**1.4)
        x=sign*(2.64-u*reach)
        y=.38+v*3.03 + .025*(1-v)*math.cos(u*math.tau*4)
        z=.020+(.042 if shut else .077)*math.cos(u*math.tau*4)
        return (x,y,z)
    for i in range(24):
        for j in range(3):
            corners=[(i/24,j/3),((i+1)/24,j/3),((i+1)/24,(j+1)/3),(i/24,(j+1)/3)]
            if sign==1:corners=corners[::-1]
            drape.face([cloth(u,v,False) for u,v in corners],
                       ["velvet","velvet","velvetLight","velvetLight","velvet","velvetShadow"][i%6])
            closed.extend(coord(cloth(u,v,True)) for u,v in corners)
curtain=drape.object("Cinema_VelvetCurtain")
curtain.shape_key_add(name="Open")
key=curtain.shape_key_add(name="Drawn")
for vertex,point in zip(key.data,closed):vertex.co=point
key.value=0
curtain.active_shape_key_index=0
bpy.context.view_layer.update()

base=Path(__file__).resolve().parents[2]/'asset-src/authored/cinema'
base.mkdir(exist_ok=True,parents=True)
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(base/'projection-house.blend'))
out=Path(sys.argv[sys.argv.index('--')+1]) if '--' in sys.argv else Path(__file__).resolve().parents[2]/'public/models/islands/cinema-stage.glb'
bpy.ops.export_scene.gltf(filepath=str(out),export_format="GLB",export_yup=True,export_materials="EXPORT",export_extras=True)

# Shared plate 18 also lights this quay. Retain one physical casting and its
# cutoff lens from the two-fixture Blender master, with its foot at the origin.
if '--' in sys.argv:
    import bmesh
    from mathutils import Vector
    master=base.parents[4]/'research/field-station-2026-11-24/blender/Shared Bay Transit.blend'
    bpy.ops.wm.read_factory_settings(use_empty=True)
    with bpy.data.libraries.load(str(master)) as (_, group):
        group.objects=['SaltPierCutoffBollards','SaltPierFootLamp']
    for fixture in group.objects:
        fixture.parent=None
        bpy.context.collection.objects.link(fixture)
        bm=bmesh.new()
        bm.from_mesh(fixture.data)
        bmesh.ops.delete(bm,geom=[v for v in bm.verts if v.co.x>6],context='VERTS')
        for vertex in bm.verts:
            vertex.co-=Vector(coord((3.83,1.35,68.28)))
        bm.to_mesh(fixture.data)
        bm.free()
    bpy.ops.export_scene.gltf(filepath=str(out.with_name('cutoff.glb')),export_format='GLB',export_yup=True,export_materials='EXPORT',export_extras=True)
