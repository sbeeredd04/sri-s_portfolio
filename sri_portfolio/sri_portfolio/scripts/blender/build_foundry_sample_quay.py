"""Build the sampling quay and façade profiles in the coordinate frame of the playable Foundry.

Usage: blender -b --python build_foundry_sample_quay.py -- FULL.glb DISTANT.glb LIBRARY.blend
Each named mesh carries its original Higgsfield plate number(s).
"""
import json
import math
import sys
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector

HERE = Path(__file__).resolve().parent
APP = HERE.parents[1]
sys.path.insert(0, str(HERE))
from foundry_studio_envelopes import MESA_CENTRES, MESA_HALF_WIDTH, MESA_Z, CSDNA_Z, CSDNA_RADIUS
from build_made_studio import Mesh, PALETTE, empty, palette_material

PALETTE.update({
    "bone": "E2DFCF", "warm": "CDBF9F", "salt": "EEEBDD", "joint": "697780",
    "cobalt": "254A69", "deep": "183547", "enamel": "426F83", "dark": "253139",
    "brass": "C09B56", "gold": "E4C382", "rubber": "353C40", "russet": "AE7051",
    "frost": "97AFAD", "sea": "7498A0", "clear": "B5CCCB", "light": "FFDC96",
    "asphalt": "565F65", "steel": "92A3A1", "linen": "E3D8B7", "wax": "9D7E56",
    "indigo": "3F495C", "fern": "547360", "ochre": "C69754", "optic": "83B4B2",
    "violet": "AE95B5", "rose": "CC9E8A", "leaf": "929A6F",
})
TAU = math.tau
LAYOUT = json.loads((APP/'app/lib/foundry-sample-quay-layout.json').read_text())
QUAY = LAYOUT["center"]
GLB, FAR, BLEND = map(Path, sys.argv[sys.argv.index('--')+1:])
campus = json.loads((APP/'app/lib/made-campus-data.mjs').read_text().split(' = ',1)[1].rsplit(';',1)[0])
CATALOG = json.loads((APP/'asset-src/authored/district-library/jobs.json').read_text())
JOBS = {a["number"]:a["job_id"] for a in CATALOG if a["district"]=="foundry"}
bpy.ops.wm.read_factory_settings(use_empty=True)

def v(p):
    return (p[0], -p[2], p[1])

def face(m, points, color):
    m.face([v(p) for p in points], color)

def box(m,p,size,col,bevel=0):
    dims=(size[0],size[2],size[1])
    if bevel:
        m.bevel_box(v(p),dims,bevel,col)
    else:
        m.box(v(p),dims,col)

def rod(m,a,b,r,col,n=12):
    m.rod(v(a),v(b),r,col,n)

def pipe(m,pts,r,col,n=8):
    for a,b in zip(pts,pts[1:]):
        rod(m,a,b,r,col,n)

def beam(m,a,b,width,depth,col):
    """Rectangular rolled section with its wide side normal to the beam."""
    axis=(Vector(b)-Vector(a)).normalized()
    ref=Vector((0,0,1)) if abs(axis.z)<.93 else Vector((1,0,0))
    side=axis.cross(ref).normalized()*width/2
    normal=axis.cross(side).normalized()*depth/2
    ends=[[Vector(p)+i*side+j*normal for i,j in [(-1,-1),(1,-1),(1,1),(-1,1)]] for p in (a,b)]
    for i in range(4):
        face(m,[ends[0][i],ends[1][i],ends[1][(i+1)%4],ends[0][(i+1)%4]],col)
    face(m,ends[1],col)
    face(m,list(reversed(ends[0])),col)

def ring(m,center,r0,r1,length,col,axis="z",n=40):
    def point(r,a,z):
        x,y=r*math.cos(a),r*math.sin(a)
        if axis=="x":coords=(z,x,y)
        elif axis=="y":coords=(x,z,y)
        else:coords=(x,y,z)
        return [u+v for u,v in zip(center,coords)]
    for i in range(n):
        a,b=TAU*i/n,TAU*(i+1)/n
        h=length/2
        for r,rr,z,zz in ((r1,r1,-h,h),(r0,r0,h,-h),(r0,r1,-h,-h),(r1,r0,h,h)):
            face(m,[point(r,a,z),point(r,b,z),point(rr,b,zz),point(rr,a,zz)],col)

def arc_stroke(m,points,width,depth,col,z):
    """Continuous square-edged band on a vertical profile with mitred joints."""
    pts=[Vector(p) for p in points]
    rows=[]
    for i,p in enumerate(pts):
        left=(p-pts[i-1]).normalized() if i else (pts[1]-p).normalized()
        right=(pts[i+1]-p).normalized() if i+1<len(pts) else left
        a=Vector((-left.y,left.x));b=Vector((-right.y,right.x))
        bis=(a+b).normalized()
        off=bis*(width*.5/max(.25,bis.dot(b)))
        rows.append([(p.x+s*off.x,p.y+s*off.y,z+t*depth/2) for s,t in [(-1,-1),(1,-1),(1,1),(-1,1)]])
    for a,b in zip(rows,rows[1:]):
        for j in range(4):
            face(m,[a[j],a[(j+1)%4],b[(j+1)%4],b[j]],col)
    face(m,rows[0],col);face(m,list(reversed(rows[-1])),col)

def portal(x,y,half,height,r):
    pts=[(x-half,y),(x-half,y+height-r)]
    for i in range(1,13):
        t=math.pi-i*math.pi/24
        pts.append((x-half+r+r*math.cos(t),y+height-r+r*math.sin(t)))
    pts.append((x+half-r,y+height))
    for i in range(1,13):
        t=math.pi/2-i*math.pi/24
        pts.append((x+half-r+r*math.cos(t),y+height-r+r*math.sin(t)))
    pts.append((x+half,y))
    return pts

def letters(m,text,x,y,z,height,col):
    font=bpy.data.curves.new("Temporary engraved lettering","FONT")
    font.body=text;font.size=height;font.resolution_u=3;font.align_x="CENTER";font.align_y="CENTER"
    obj=bpy.data.objects.new("Template",font);bpy.context.scene.collection.objects.link(obj)
    evaluated=obj.evaluated_get(bpy.context.evaluated_depsgraph_get());data=evaluated.to_mesh()
    data.calc_loop_triangles()
    for triangle in data.loop_triangles:
        pts=[data.vertices[j].co for j in triangle.vertices]
        face(m,[(x+p.x,y+p.y,z+p.z) for p in pts],col)
    evaluated.to_mesh_clear();bpy.data.objects.remove(obj,do_unlink=True);bpy.data.curves.remove(font)

def stock(name,rough=.6,metal=0,alpha=1,emission=0):
    return palette_material("Sample quay · "+name,rough,metal,alpha,emission)

paint=stock("ceramic and painted parts",.62,.1)
metal=stock("bronze and brushed alloy",.42,.52)
rubber=stock("perforated rubber",.86)
glass=stock("optical glass",.24,.15,.37)
lamp=stock("opal and indicator glass",.4,.06,1,.48)
samples={}

def make_surface(record,key,rough,metallic):
    from bpy_extras.image_utils import load_image
    mat=bpy.data.materials.new("Higgsfield "+key)
    mat.use_nodes=True
    tree=mat.node_tree;principled=tree.nodes.get("Principled BSDF")
    maps=APP/'public/station-materials/mobile'/record
    color=tree.nodes.new("ShaderNodeTexImage");color.image=load_image(str(maps/'color.webp'));color.image.pack()
    tree.links.new(color.outputs['Color'],principled.inputs['Base Color'])
    # Normals and the roughness field come from the same generated tile.
    for channel in ["normal","roughness"]:
        node=tree.nodes.new("ShaderNodeTexImage");node.image=load_image(str(maps/(channel+'.webp')));node.image.colorspace_settings.name='Non-Color';node.image.pack()
        if channel=="normal":
            norm=tree.nodes.new("ShaderNodeNormalMap");norm.inputs["Strength"].default_value=.34
            tree.links.new(node.outputs["Color"],norm.inputs["Color"]);tree.links.new(norm.outputs["Normal"],principled.inputs["Normal"])
        else:tree.links.new(node.outputs["Color"],principled.inputs["Roughness"])
    principled.inputs['Metallic'].default_value=metallic;mat.use_backface_culling=True
    samples[key]=mat

for n,(folder,name,rough,met) in enumerate([("foundry-street-course","ceramic walk",.68,.0),("foundry-30","basalt",.77,0),("foundry-ceramic","fired ceramic",.65,0),("foundry-32","brushed cobalt",.44,.4),("foundry-33","rippled light glass",.41,.2),("foundry-34","anti-slip runner",.88,0)]):
    make_surface(folder,name,rough,met)
    samples[name]["Higgsfield job"]=JOBS[29+n]

make_surface("foundry-paving","wayfinding ceramic",.68,0)

def studio_glaze():
    # Preserve the plate's fine crazing at a measured scale. Removing the
    # photographed illumination lets the live SF sky light the curved panels.
    source=APP.parents[1]/"research/foundry-calibration-hall/plate-08-ceramic.png"
    sample=bpy.data.images.load(str(source))
    w,h=sample.size
    pixels=np.empty(w*h*4,dtype=np.float32)
    sample.pixels.foreach_get(pixels)
    value=pixels.reshape(h,w,4)[:,:,:3].mean(axis=2)
    pigment=np.clip(.90+.59*(value-value.mean()),.57,.98)
    mat=stock("satin fired porcelain",.40,.025)
    tree=mat.node_tree
    bsdf=tree.nodes.get("Principled BSDF")
    def texture(name,data,colour):
        im=bpy.data.images.new(name,width=w,height=h,alpha=False)
        if not colour:im.colorspace_settings.name="Non-Color"
        rgba=np.ones((h,w,4),dtype=np.float32)
        rgba[:,:,:3]=data
        im.pixels.foreach_set(rgba.ravel())
        im.pack()
        node=tree.nodes.new("ShaderNodeTexImage");node.image=im
        return node
    color=texture("Studio glaze pigment",pigment[:,:,None],True)
    mix=tree.nodes.new("ShaderNodeMixRGB");mix.blend_type="MULTIPLY";mix.inputs[0].default_value=1
    tint=next(n for n in tree.nodes if n.type=="VERTEX_COLOR")
    tree.links.new(tint.outputs["Color"],mix.inputs[1]);tree.links.new(color.outputs["Color"],mix.inputs[2])
    tree.links.new(mix.outputs["Color"],bsdf.inputs["Base Color"])
    nx=(np.roll(value,1,axis=1)-np.roll(value,-1,axis=1))*.62
    ny=(np.roll(value,1,axis=0)-np.roll(value,-1,axis=0))*.62
    vectors=np.stack((nx,ny,np.ones_like(value)),axis=2)
    vectors/=np.linalg.norm(vectors,axis=2,keepdims=True)
    normal=texture("Studio glaze normal",.5+.5*vectors,False)
    mapping=tree.nodes.new("ShaderNodeNormalMap")
    tree.links.new(normal.outputs["Color"],mapping.inputs["Color"]);tree.links.new(mapping.outputs["Normal"],bsdf.inputs["Normal"])
    return mat

porcelain=studio_glaze()
root=empty("Foundry_SampleDistrict",units="metres")
quay=empty("Foundry_SampleQuay",root,v(QUAY))
far_objects=[]

def finish(m,name,plates,material=paint,parent=quay,far=False,uv_scale=None):
    obj=m.object(name,material,parent)
    obj["plates"]=" ".join(f"foundry/{p:02}" for p in plates)
    obj["Higgsfield jobs"]=" ".join(JOBS[p] for p in plates)
    if uv_scale:
        data=obj.data;uv=data.uv_layers.new(name="Metre projections")
        for poly in data.polygons:
            n=poly.normal;axis=max(range(3),key=lambda a:abs(n[a]))
            for loop in poly.loop_indices:
                p=data.vertices[data.loops[loop].vertex_index].co
                a,b=((p.y,p.z) if axis==0 else (p.x,p.z) if axis==1 else (p.x,-p.y))
                uv.data[loop].uv=(a/uv_scale,b/uv_scale)
    if far:far_objects.append(obj)
    return obj

def warehouse_roof():
    """North-quay plate 09. The new storey bears on the existing four portal bays."""
    ceramic, frames, panes, canopy = [Mesh() for _ in range(4)]
    front, rear, ridge = -.87, -4.37, -2.62
    bays = [(-7.8,2.57),(-2.6,2.59),(2.6,2.59),(6.82,1.58)]
    for x,half in bays:
        # A solid spandrel follows the arched glazing. The hole has a real reveal.
        span = half-.25
        for z in (front,rear):
            for i in range(20):
                a,b = [math.pi*(1-j/20) for j in (i,i+1)]
                xa,xb = [x+span*math.cos(t) for t in (a,b)]
                ha,hb = [5.35+.61*math.sin(t) for t in (a,b)]
                face(ceramic,[(xa,ha,z),(xb,hb,z),(xb,6.13,z),(xa,6.13,z)],"bone")
                face(ceramic,[(xa,ha,z),(xb,hb,z),(xb,hb,z-.08),(xa,ha,z-.08)],"warm")
                face(panes,[(xa,4.27,z-.085),(xb,4.27,z-.085),(xb,hb,z-.085),(xa,ha,z-.085)],"optic")
            for side in (-1,1):
                box(ceramic,(x+side*(half-.117),5.175,z),(.235,1.9,.18),"bone",.016)
            box(frames,(x,4.235,z),(2*half,.12,.23),"enamel",.017)
            for step in range(1,8):
                u=step/4-1; h=5.35+.61*math.sqrt(1-u*u)
                box(frames,(x+u*span,(4.29+h)/2,z),( .048,h-4.29,.082),"deep")
            for h in (4.81,5.34):
                box(frames,(x,h,z),(2*span,.042,.088),"deep")
        left,right = x-half,x+half
        for eave in (front+.13,rear-.13):
            face(frames,[(left,6.12,eave),(right,6.12,eave),(right,7.02,ridge),(left,7.02,ridge)],"enamel")
            for k in range(7):
                xx=left+(right-left)*k/6
                beam(frames,(xx,6.14,eave),(xx,7.04,ridge),.037,.043,"steel")
        for xx in (left,right):
            if not (x==bays[0][0] and xx==left or x==bays[-1][0] and xx==right):
                continue
            # End elevation has a tall arched harbor window under the
            # pitched gable. The masonry wraps the jambs down to the plinth.
            radius=1.35
            for j in range(24):
                a,b=math.pi*(1-j/24),math.pi*(1-(j+1)/24)
                za,zb=ridge+radius*math.cos(a),ridge+radius*math.cos(b)
                ha,hb=4.60+1.13*math.sin(a),4.60+1.13*math.sin(b)
                top=lambda zz:7.00-.88*abs(zz-ridge)/(front-ridge)
                face(ceramic,[(xx,ha,za),(xx,hb,zb),(xx,top(zb),zb),(xx,top(za),za)],"bone")
                face(panes,[(xx,.59,za),(xx,.59,zb),(xx,hb,zb),(xx,ha,za)],"clear")
            for side in (-1,1):
                zz=ridge+side*(front-ridge-.20)
                box(ceramic,(xx,3.07,zz),(.22,6.12,.40),"bone",.022)
                box(frames,(xx,.30,zz),(.36,.56,.44),"enamel",.028)
            box(ceramic,(xx,.31,ridge),(.22,.62,2.72),"bone",.025)
            for k in range(-3,4):
                dz=k*.34;h=4.60+1.13*math.sqrt(1-(dz/radius)**2)
                box(frames,(xx,(h+.62)/2,ridge+dz),(.074,h-.62,.049),"deep")
            for h in (1.55,2.63,3.67,4.59):
                box(frames,(xx,h,ridge),(.084,.053,2.70),"deep")
        beam(frames,(left,7.04,ridge),(right,7.04,ridge),.119,.12,"deep")

    # Cable well in the seam between dispatch and receiving. Its counterweight
    # and twin sheaves remain visible through the glazed cover.
    x,z=-5.20,-2.67
    for dx in (-.48,.48):
        for dz in (-.52,.52):
            box(frames,(x+dx,3.77,z+dz),(.105,7.50,.105),"deep",.015)
        for h in (1.10,3.64,5.82,7.42):
            beam(frames,(x+dx,h,z-.53),(x+dx,h,z+.53),.081,.10,"brass")
    for h in (3.64,5.82,7.42):
        beam(frames,(x-.52,h,z+.54),(x+.52,h,z+.54),.092,.11,"enamel")
    for dx in (-.25,.25):
        ring(frames,(x+dx,7.22,z),.156,.235,.09,"brass",n=22)
        rod(frames,(x+dx,7.07,z+.08),(x+dx,1.41,z+.08),.022,"dark")
    box(frames,(x,1.30,z+.08),(.65,.22,.31),"cobalt",.014)
    box(panes,(x,6.62,z+.54),(.84,1.47,.018),"clear")
    box(frames,(x,7.57,z),(1.24,.15,1.40),"deep",.04)
    # Clear loading hood hangs from the lintel, preserving the public pavement.
    for k in range(7):
        xa=-2.83+k*1.57; xb=xa+1.57
        def hood(xx,t): return (xx,3.80-.12*t-.14*t*t,front+1.46*t)
        for j in range(4):
            ta,tb=j/4,(j+1)/4
            face(panes,[hood(xa,ta),hood(xb,ta),hood(xb,tb),hood(xa,tb)],"clear")
            beam(canopy,hood(xa,ta),hood(xa,tb),.047,.065,"enamel")
            if k==6:beam(canopy,hood(xb,ta),hood(xb,tb),.047,.065,"enamel")
        beam(canopy,hood(xa,1),hood(xb,1),.105,.095,"deep")
        if k%2==0:
            rod(canopy,(xa,4.22,front-.015),hood(xa,.92),.023,"brass")
    # Louvered ridge ventilators with spun caps and individual blades.
    for x in (-7.85,1.32,6.68):
        rod(frames,(x,6.98,ridge),(x,7.25,ridge),.13,"deep",16)
        for k in range(16):
            a=k*TAU/16;b=a+TAU/21
            def blade(angle,r,h):return (x+r*math.cos(angle),h,ridge+r*math.sin(angle))
            face(frames,[blade(a,.15,7.20),blade(b,.18,7.20),blade(b+.32,.22,7.48),blade(a+.32,.20,7.48)],"brass")
        rod(frames,(x,7.47,ridge),(x,7.51,ridge),.219,"gold",20)
    finish(ceramic,"FS09_ArchedWarehouseSpandrels",[9,31],porcelain,far=True,uv_scale=.63)
    finish(frames,"FS09_RidgeAndSheaveHouse",[9,23],metal,far=True)
    finish(panes,"FS09_WarehouseGlazing",[9],glass)
    finish(canopy,"FS09_SuspendedLoadingHood",[9,28],metal,far=True)

def station_architecture():
    stone,steel,rail,panels,pavers,basalt,fired,screens,runners=[Mesh() for _ in range(9)]
    # Cast in-situ continuous apron, floated level with the existing north street;
    # the upper ceramic surface has an unobstructed approach and a slotted drain.
    def slab_at(m, x0, x1, z0, z1, top, bottom, tone):
        box(m,((x0+x1)/2,(top+bottom)/2,(z0+z1)/2),(x1-x0,top-bottom,z1-z0),tone)
    # Real catchpit and outfall. The cast slab is explicitly open under the grate
    # and at the seaward reveal; a dark decal cannot show the depth between bars.
    ax,bx=-6.63,-5.43
    front,rear=-.46,-1.10
    slab_at(stone,-11,ax,-5.3,3.25,-.008,-.46,"joint")
    slab_at(stone,bx,11,-5.3,3.25,-.008,-.46,"joint")
    slab_at(stone,ax,bx,front,3.25,-.008,-.46,"joint")
    slab_at(stone,ax,bx,-5.30,front,-.345,-.46,"asphalt")
    slab_at(stone,ax,bx,-5.30,rear,-.008,-.116,"joint")
    for x0,x1 in [(ax,ax+.37),(bx-.37,bx)]:
        slab_at(stone,x0,x1,-5.30,rear,-.105,-.35,"joint")
    for z in [rear+.028,front-.028]:
        box(rail,((ax+bx)/2,.012,z),(bx-ax,.045,.052),"deep")
    for x in [ax+.022,bx-.022]:
        box(rail,(x,.012,(rear+front)/2),(.045,.045,front-rear),"deep")
    for i in range(17):
        x=ax+.073+i*.066
        box(rail,(x,.023,(rear+front)/2),(.034,.044,front-rear-.08),"steel")
    for side in (-1,1):
        xx=(ax+bx)/2+side*.256
        box(rail,(xx,-.223,-5.32),(.063,.287,.096),"brass",.009)
    for yy in [-.100,-.347]:
        box(rail,((ax+bx)/2,yy,-5.32),(.573,.046,.096),"brass",.012)
    # Curb extends to the 1.9 m level entrance then resumes alongside the quay.
    for x0,x1 in [(-10.99,-10.00),(-8.00,10.98)]:
        for j in range(max(1,round((x1-x0)/1.2))):
            count=max(1,round((x1-x0)/1.2));length=(x1-x0)/count
            box(stone,(x0+(j+.5)*length,.052,3.12),(length-.009,.108,.22),"warm",.021)

    # Material returns laid flush on the two different existing floors.
    clean, crossing = Mesh(), Mesh()
    box(clean,(1.36,.0125,-2.48),(3.42,.007,1.38),"bone",.003)
    box(crossing,(-9,.018,2.89),(1.80,.006,.53),"warm",.002)
    for i in range(8):
        box(crossing,(-9,.0225,2.671+.062*i),(1.78,.005,.024),"warm",.002)
    finish(clean,"Optics_CleanFloor", [24,40])
    finish(crossing,"Quay_TactileApproach", [29])

    for x in (-10,-6,-2,2,6,10):
        for z in (-4.65,2.15):
            rod(stone,(x,-2.75,z),(x,-.42,z),.28,"joint",16)
            box(stone,(x,-.46,z),(1.00,.4,.92),"asphalt",.05)
    for x in (-10.65,-7.4,-4.2,-1.0,2.2,5.4,8.6,10.65):
        box(rail,(x,-.53,-5.35),(.25,.88,.17),"rubber",.045)
        for off in [-.21,.25]:
            rod(rail,(x,off-.4,-5.35),(x,off-.4,-5.48),.047,"steel",9)
    for x0,x1 in [(-10.96,ax),(bx,10.96)]:
        if x0 < -9.9:
            # One flush course of the original inlaid ceramic marks the
            # entrance before the tactile bars. The surrounding yard is plain.
            slab_at(pavers,x0,x1,-.812,1.96,.015,-.008,"salt")
            slab_at(pavers,x0,x1,2.32,3.184,.015,-.008,"salt")
            slab_at(pavers,x0,-9.90,1.96,2.32,.015,-.008,"salt")
            slab_at(pavers,-8.10,x1,1.96,2.32,.015,-.008,"salt")
            inlay=Mesh()
            slab_at(inlay,-9.90,-8.10,1.96,2.32,.015,-.008,"salt")
            finish(inlay,"FS29_InlaidEntryCourse",[29],samples["wayfinding ceramic"],uv_scale=.72)
        else:slab_at(pavers,x0,x1,-.812,3.184,.015,-.008,"salt")
        slab_at(basalt,x0,x1,-5.13,-.83,.009,-.01,"asphalt")
    slab_at(pavers,ax,bx,front,3.184,.015,-.008,"salt")
    slab_at(basalt,ax,bx,-5.13,rear,.009,-.01,"asphalt")

    for x in [-10.93+i*.56 for i in range(40)]:
        if not ax-.20 < x < bx+.20:
            box(rail,(x,.017,-.861),(.39,.023,.042),"dark")
    for x0,x1 in [(-10.975,ax),(bx,10.975)]:
        box(rail,((x0+x1)/2,.020,-.958),(x1-x0,.022,.026),"brass")
    for side in (-1,1):
        for z in [-4.95,-2.95,-.95,.95]:
            x=side*10.83
            rod(rail,(x,.038,z),(x,1.03,z),.031,"enamel")
            box(rail,(x,.032,z),(.17,.055,.19),"deep",.01)
        for yy in (.52,1.03):rod(rail,(side*10.83,yy,-4.95),(side*10.83,yy,.95),.032,"steel")
    # Shallow, pilastered bays share a single back wall. The white rounded ribs
    # enclose real operable openings all the way to the rear structural grid.
    for x,half in [(-7.8,2.52),(-2.6,2.52),(2.6,2.52),(6.82,1.41)]:
        span=half*2+0.08
        # Shift the shared front pier away from the lightbox and lamp. The
        # transfer beam carries the unchanged upper window grid at this bay.
        left = -1.24 if x==2.6 else x-half
        right = -1.46 if x==-2.6 else x+half
        mid=(left+right)/2
        opening=(right-left)/2
        arc_stroke(stone,portal(mid,0,opening,4.1,.84),.25,.45,"bone",-.94)
        arc_stroke(steel,portal(mid,.035,opening-.15,3.96,.76),.053,.09,"cobalt",-.69)
        for side in [-1,1]:
            box(stone,(mid+side*(opening-.04),.19,-.93),(.39,.38,.65),"joint",.05)
        for z in [-2.97,-4.23]:
            arc_stroke(steel,portal(x,.1,half-.03,4.11,.78),.115,.15,"enamel",z)
        box(stone,(x,4.09,-2.59),(span,.19,3.85),"warm",.055)
    for x in [-10.18,-5.16,0,5.16,8.19]:
        box(steel,(x,1.86,-4.18),(.13,3.72,.13),"deep")
    for y in [.38,1.12,2.54,3.62]:
        box(steel,(-1.01,y,-4.2),(18.56,.095,.10),"enamel")
    for i in range(13):
        x=-9.93+i*1.40
        box(steel,(x,1.85,-4.21),(.052,3.65,.08),"enamel")
        if i not in [4,7,12]:
            box(panels,(x+.66,1.89,-4.24),(1.25,3.2,.019),"clear")
    # Three folded corner sleeves lap down the harbor-side jamb. Their
    # projecting drip returns leave a narrow shadow joint between courses.
    corner=Mesh()
    for course in range(3):
        bottom=.40+course*.54
        for a,b in [((-10.47,-.691),(-10.11,-.691)),((-10.47,-1.05),(-10.47,-.691))]:
            face(corner,[(a[0],bottom,a[1]),(b[0],bottom,b[1]),(b[0],bottom+.526,b[1]),(a[0],bottom+.526,a[1])],"bone")
        box(corner,(-10.29,bottom+.019,-.682),(.362,.038,.035),"bone",.006)
        box(corner,(-10.478,bottom+.019,-.869),(.035,.038,.373),"bone",.006)
    finish(corner,"FS09_LappedCeramicJamb",[9,31],porcelain,uv_scale=.63)
    # Workroom louvers and a shaded bench for the break-time study.
    for i in range(19):
        x=-8.9+i*.32
        beam(screens,(x,3.48,-1.1),(x-.26,3.55,.61),.17,.11,"cobalt")
    for x in [-9,-3.15]:
        beam(steel,(x,3.37,-1.25),(x,3.57,.61),.11,.12,"deep")
    for x in (-8.65,-5.32):
        for leg in (-.43,.43):
            box(steel,(x+leg,.23,-2.48),(.065,.46,.42),"deep")
        for i in range(4):box(stone,(x,.47,-2.7+i*.13),(1.18,.08,.095),"wax",.023)
    # A window at seating eye level with a rounded frame and a brass kickplate.
    arc_stroke(steel,portal(1.36,.48,2.13,2.24,.37),.10,.16,"deep",-.76)
    # Continuous top rail would obstruct a seated approach. Hold the opening
    # between x=.68 and x=2.18 clear to a depth of 680 mm at the instrument.
    for x,width in [(-.045,1.45),(2.805,1.25)]:
        box(rail,(x,.50,-.75),(width,.065,.14),"brass",.025)
        box(fired,(x,.255,-.82),(width,.49,.25),"bone",.038)
        box(rail,(x,.15,-.677),(width-.14,.19,.026),"brass")

    for x in [-.67,3.37]:box(runners,(x,.026,-1.66),(.51,.024,1.16),"rubber",.023)
    opal=Mesh()
    for i,(x,y,z) in enumerate(LAYOUT["practicals"]):
        if i<4:
            rod(steel,(x,3.98,z),(x,y+.19,z),.019,"deep",8)
        else:
            rod(steel,(x,4.14,z),(x,y+.19,z),.019,"deep",8)
        rod(steel,(x,y+.18,z),(x,y+.075,z),.089,"brass",16)
        # Spun shade and recessed opal disk, with brightness kept inside the rim.
        for j in range(24):
            a,b=TAU*j/24,TAU*(j+1)/24
            face(steel,[(x+.08*math.cos(a),y+.11,z+.08*math.sin(a)),(x+.08*math.cos(b),y+.11,z+.08*math.sin(b)),(x+.24*math.cos(b),y,z+.24*math.sin(b)),(x+.24*math.cos(a),y,z+.24*math.sin(a))],"enamel")
        rod(opal,(x,y+.003,z),(x,y+.015,z),.205,"light",24)
    for x,msg in [(-6.74,"MATERIALS"),(-3.96,"RECEIVING"),(6.74,"SAMPLING")]:
        box(steel,(x,3.09,-.86),(1.92,.31,.085),"deep",.040)
        letters(steel,msg,x,3.088,-.812,.202,"salt")
    finish(opal,"FS27_QuayPendantDiffusers",[26,27,36],lamp)
    finish(stone,"FS09_ReceivingWarehouseAndNorthApron",[9,24,25,27,28],far=True)
    finish(steel,"FS09_FerroceramicFramesAndCanopies",[9,26,28,40],metal,far=True)
    finish(rail,"FS40_LowWindowHardwareAndQuayDrain",[24,29,40],metal)
    finish(panels,"FS33_HarborClerestoryAndRearWindows",[9,25,27,33],glass)
    finish(pavers,"FS29_WhiteCeramicPromenade",[29],samples["ceramic walk"],uv_scale=2.40)
    finish(basalt,"FS30_BasaltServiceStrip",[28,30],samples["basalt"],uv_scale=2.25)
    finish(fired,"FS31_FiredCeramicWindowSill",[31,40],samples["fired ceramic"],uv_scale=1.34)
    finish(screens,"FS26_BlueLouverBreakBay",[26,32],samples["brushed cobalt"],uv_scale=1.55)
    finish(runners,"FS34_RubberBenchMats",[34],samples["anti-slip runner"],uv_scale=.92)

def optical_bench():
    table,box_lid,carriage,stage,ringmount,benchlamp,window,sign,light,slides=[Mesh() for _ in range(10)]
    # Open underside spans 1.2 m of clear knee space. Brackets fasten to the
    # main bench at its ends; the apron light rail stays behind the front edge.
    box(table,(1.24,.77,-.91),(4.02,.12,1.37),"warm",.049)
    for x in (0,2.76):
        for z in (-1.38,-.45):
            box(table,(x,.36,z),(.088,.71,.088),"deep",.016)
            box(table,(x,.049,z),(.15,.08,.15),"rubber",.022)
        beam(table,(x,.26,-1.33),(x,.68,-.44),.048,.065,"brass")
    # Sampling ring and its translation stage. Thin quarter-turn pickup lugs and
    # index marks are readable even if the instrument is viewed from the side.
    # The top of the cast plinth is open beneath each countersunk fastener.
    box(stage,(1.46,1.019,-.61),(1.41,.075,.57),"deep",.032)
    for lo,hi in [(.755,1.46),(1.46,2.165)]:
        for back,front in [(-.895,-.61),(-.61,-.325)]:
            cx=lo+.106 if lo<1 else hi-.106
            cz=back+.074 if back<-.8 else front-.074
            for k in range(20):
                def screw_edge(t,outer):
                    u,w=math.cos(t),math.sin(t)
                    limits=[(hi-cx)/u if u>0 else (lo-cx)/u] if abs(u)>.00001 else []
                    if abs(w)>.00001:limits.append((front-cz)/w if w>0 else (back-cz)/w)
                    r=min(limits) if outer else .028
                    return (cx+r*u,1.067,cz+r*w)
                a,b=TAU*k/20,TAU*(k+1)/20
                pa,pb=screw_edge(a,False),screw_edge(b,False)
                face(stage,[screw_edge(a,True),pa,pb,screw_edge(b,True)],"deep")
                face(stage,[pa,(pa[0],1.056,pa[2]),(pb[0],1.056,pb[2]),pb],"dark")
            rod(stage,(cx,1.055,cz),(cx,1.060,cz),.022,"steel",16)
            box(stage,(cx,1.061,cz),(.024,.0015,.005),"dark")
    for x in [1.00,1.86]:
        box(stage,(x,1.13,-.63),(.14,.22,.38),"steel",.029)
        rod(stage,(x,1.15,-.50),(x,1.15,-.35),.064,"brass")
    for z in (-.77,-.52):rod(stage,(.95,1.23,z),(1.92,1.23,z),.042,"brass",16)
    for x in (1.18,1.70):
        box(stage,(x,1.27,-.64),(.23,.13,.35),"enamel",.028)
        for s in (-1,1):
            beam(stage,(x+s*.09,1.27,-.64),(x+s*.15,1.48,-.64),.065,.12,"steel")
    ring(ringmount,(1.45,1.54,-.63),.188,.253,.18,"brass",n=52)
    ring(ringmount,(1.45,1.54,-.521),.197,.263,.027,"gold",n=52)
    ring(ringmount,(1.45,1.54,-.733),.201,.261,.042,"deep",n=52)
    for i in range(44):
        a=TAU*i/44
        pts=[(1.45+(r*math.cos(a)),1.54+(r*math.sin(a)),-.505) for r in ((.222 if i%4 else .209),.25)]
        rod(ringmount,*pts,.0027 if i%4 else .0042,"dark",5)
    for x in (.98,1.89):
        rod(stage,(x,1.26,-.78),(x,1.26,-.31),.028,"steel")
        ring(stage,(x,1.26,-.30),.035,.070,.06,"brass",n=18)
    # Glass diffraction plate, lifted at the hinge. Real parallel facets give
    # changing colored stripes as the visitor looks through the opening.
    lx,lz=.10,-.96
    box(box_lid,(lx,1.066,lz),(.82,.177,.68),"ivory" if "ivory" in PALETTE else "bone",.055)
    box(box_lid,(lx,1.165,lz),(.71,.035,.48),"deep",.018)
    for x in (-.26,.45):rod(box_lid,(x,1.15,-1.17),(x,1.57,-1.40),.035,"brass",12)
    for y,z in [(1.15,-1.17),(1.56,-1.40)]:
        rod(box_lid,(-.275,y,z),(.465,y,z),.030,"brass",12)
    for i,tone in enumerate(["optic","frost","violet","rose","linen","optic","clear","steel","frost"]):
        x=-.23+i*.075
        face(slides,[(x,1.16,-1.175),(x+.069,1.16,-1.175),(x+.069,1.548,-1.389),(x,1.548,-1.389)],tone)
    for x in [-.13,.27]:
        rod(box_lid,(x,1.064,-.625),(x,1.064,-.592),.042,"dark")
        rod(box_lid,(x,1.064,-.592),(x,1.064,-.582),.024,"gold")
    # Split-light document platen with sheet stops and a folded inspection proof.
    box(carriage,(2.67,1.018,-.86),(.91,.084,.87),"deep",.026)
    box(carriage,(2.67,1.07,-.85),(.75,.026,.68),"frost",.02)
    for x in [2.31,3.03]:
        pipe(carriage,[(x,1.08,-1.18),(x,1.48,-1.23),(x,1.55,-.88)],.020,"brass")
        box(light,(x,1.55,-.85),(.059,.03,.49),"light",.012)
    box(carriage,(2.65,1.086,-.88),(.48,.009,.57),"linen")
    for i in range(3):
        pipe(carriage,[(2.5+i*.072,1.093,-1.08),(2.50+i*.072,1.094,-.94),(2.70+i*.064,1.094,-.77)],.006,"indigo",6)
    # Two hinged reflectors sit on a common hinged rail above the platen.
    for dx,tone in [(-.182,"clear"),(.182,"linen")]:
        a,b=2.67+dx-.177,2.67+dx+.177
        for mesh,yy,col in [(carriage,1.576,"enamel"),(light,1.555,tone)]:
            face(mesh,[(a,yy,-1.19),(b,yy,-1.19),(b,yy-.016,-.70),(a,yy-.016,-.70)],col)
        beam(carriage,(a,1.568,-.70),(b,1.568,-.70),.026,.024,"brass")
    for xx in (2.37,2.91):
        ring(carriage,(xx,1.019,-.410),.023,.040,.021,"brass",n=18)
    # Pivot shade spun in closed annular sections over its diffuser.
    rod(benchlamp,(-.49,1.01,-1.14),(-.49,1.49,-1.14),.031,"brass")
    beam(benchlamp,(-.49,1.47,-1.14),(-.24,1.86,-1.16),.038,.033,"brass")
    beam(benchlamp,(-.24,1.85,-1.16),(.03,1.75,-1.06),.04,.033,"deep")
    for x,y,z in [(-.49,1.47,-1.14),(-.24,1.85,-1.16),(.03,1.75,-1.06)]:
        rod(benchlamp,(x,y,z-.045),(x,y,z+.045),.040,"gold")
    for r,rr,h,hh in [(.031,.065,1.77,1.735),(.065,.125,1.735,1.68),(.125,.161,1.68,1.608)]:
        for i in range(28):
            a,b=TAU*i/28,TAU*(i+1)/28
            face(benchlamp,[(.03+r*math.cos(a),h,-1.055+r*math.sin(a)),(.03+r*math.cos(b),h,-1.055+r*math.sin(b)),(.03+rr*math.cos(b),hh,-1.055+rr*math.sin(b)),(.03+rr*math.cos(a),hh,-1.055+rr*math.sin(a))],"cobalt")
    rod(light,(.03,1.602,-1.055),(.03,1.608,-1.055),.148,"light",28)
    # Lever latch, round porcelain escutcheon and visible hinge knuckles.
    # The latch mounts on the jamb, with a square spindle entering a struck
    # brass faceplate. A turned, tapered ceramic grip carries a blue firing line.
    x,y,z=3.47,1.02,-.73
    box(window,(x,y+.24,z-.076),(.22,1.51,.13),"enamel",.022)
    box(window,(x,y,z+.004),(.145,.44,.03),"brass",.016)
    for h in (-.174,.174):
        rod(window,(x,y+h,z+.018),(x,y+h,z+.033),.015,"deep",12)
    for start,end,r,tone in [(0,.050,.093,"brass"),(.05,.077,.078,"salt"),(.077,.142,.042,"gold")]:
        rod(window,(x,y,z+start),(x,y,z+end),r,tone,24)
    grip=[(0,.043),(.043,.053),(.086,.043),(.13,.039),(.23,.044),(.272,.050),(.305,.038),(.316,.017)]
    for k,((u,r),(vv,rr)) in enumerate(zip(grip,grip[1:])):
        for j in range(20):
            a,b=TAU*j/20,TAU*(j+1)/20
            def grip_point(t,rad,angle):
                return (x+t,y+.017*math.sin(t*9)+rad*math.cos(angle),z+.145+rad*math.sin(angle))
            face(window,[grip_point(u,r,a),grip_point(vv,rr,a),grip_point(vv,rr,b),grip_point(u,r,b)],"gold" if k==1 else "salt")
    for h in (.57,1.56):
        rod(window,(x-.12,h,z-.025),(x-.12,h+.12,z-.025),.034,"brass",16)
    for xx,width in [(-.045,1.45),(2.805,1.25)]:
        for dx in (-width*.37,width*.37):
            for yy in (.092,.204):
                rod(window,(xx+dx,yy,-.660),(xx+dx,yy,-.653),.012,"dark",8)
    # The witness port occupies the fixed return beside the accessible counter.
    # Build the skin up to the hole with quads, so the view through it is real.
    casing,glazing=Mesh(),Mesh()
    cx,cy,cz=4.20,1.43,-.91
    rad=.55
    for j in range(40):
        a,b=TAU*j/40,TAU*(j+1)/40
        def border(t,outer):
            u,vv=math.cos(t),math.sin(t)
            r=min(.686/max(abs(u),.00001),.96/max(abs(vv),.00001)) if outer else rad+.050
            return (cx+r*u,cy+r*vv,cz)
        face(casing,[border(a,True),border(b,True),border(b,False),border(a,False)],"bone")
    port_trim=Mesh()
    ring(port_trim,(cx,cy,cz+.026),rad-.038,rad+.063,.12,"brass",n=48)
    ring(port_trim,(cx,cy,cz+.007),rad-.052,rad-.03,.125,"deep",n=48)
    face(glazing,[(cx+(rad-.04)*math.cos(TAU*i/48),cy+(rad-.04)*math.sin(TAU*i/48),cz-.014) for i in range(48)],"clear")
    box(casing,(cx,.243,cz-.013),(1.37,.478,.12),"bone",.024)
    box(port_trim,(cx,.233,cz+.060),(1.15,.286,.051),"brass",.028)
    for side in (-1,1):
        for h in (.139,.327):rod(port_trim,(cx+side*.493,h,cz+.082),(cx+side*.493,h,cz+.092),.014,"deep",10)
    finish(port_trim,"FS40_WitnessPortHardware",[40],metal)
    finish(casing,"FS40_CeramicWitnessPort",[40,31],paint)
    finish(glazing,"FS40_WitnessGlass",[40],glass)
    box(sign,(1.35,2.83,-.73),(3.82,.31,.10),"deep",.052)
    letters(sign,"OPTICS   /   04",1.35,2.826,-.674,.205,"bone")
    for x in (-.41,3.1):rod(sign,(x,2.83,-.695),(x,2.83,-.667),.023,"brass",8)
    finish(table,"FS40_SeatedHeightInspectionCounter",[40,25])
    index_tip=[(1.425,1.77,-.496),(1.475,1.77,-.496),(1.45,1.82,-.496)]
    face(ringmount,index_tip,"russet")
    instrument_group=empty("Foundry_CounterTools",quay,v((0,-.14,0)))
    finish(box_lid,"FS19_HingedDiffractionLightbox",[19],metal,instrument_group)
    finish(slides,"FS33_DiffractionPlateFacets",[19,33],samples["rippled light glass"],instrument_group,uv_scale=.38)
    finish(carriage,"FS22_SplitLightDocumentTable",[22],metal,instrument_group)
    finish(stage,"FS35_AdjustableSpecimenCradle",[35],metal,instrument_group)
    wheel=finish(ringmount,"FS39_IndexedBrassAlignmentRing",[39],metal)
    # Pivot the knurled ring around its normal, preserving the cradle seating.
    pivot=empty("Foundry_AlignOptics",instrument_group,v((1.45,1.54,-.63)))
    wheel.parent=pivot;wheel.location=tuple(-a for a in v((1.45,1.54,-.63)))
    finish(benchlamp,"FS36_PivotingCobaltTaskLight",[36],metal,instrument_group)
    finish(window,"FS38_PorcelainLeverAndKeep",[38],metal)
    finish(sign,"FS40_EnamelDepartmentNumber",[40],paint)
    finish(light,"Foundry_QuayOpalDiffusers",[19,22,36],lamp,instrument_group)

def receiving_equipment():
    trolley,cover,mast,gate,table,chart=[Mesh() for _ in range(6)]
    # Four fork casters under a brass-cornered enclosure, arched hood in glass.
    x,z=-3.89,-.87
    for end in (-.61,.61):
        for side in (-.31,.31):
            xc,zc=x+end,z+side
            ring(trolley,(xc,.147,zc),.061,.133,.078,"rubber",axis="z",n=18)
            rod(trolley,(xc,.147,zc-.055),(xc,.147,zc+.055),.053,"brass")
            for off in (-.054,.054):
                beam(trolley,(xc,.15,zc+off),(xc+.033,.31,zc+off),.042,.027,"steel")
            rod(trolley,(xc+.034,.275,zc),(xc+.034,.363,zc),.046,"deep")
    for y,wh,c in [(.40,.14,"cobalt"),(.51,.14,"bone"),(.69,.17,"salt")]:
        box(trolley,(x,y,z),(1.51,wh,.78),c,.044)
    for end in (-.70,.70):
        for side in (-.34,.34):
            box(trolley,(x+end,.60,z+side),(.052,.38,.059),"brass",.012)
    for i in range(17):
        a,b=math.pi*i/17,math.pi*(i+1)/17
        face(cover,[(x-.71,.77+math.sin(a)*.37,z+.36*math.cos(a)),(x+.71,.77+math.sin(a)*.37,z+.36*math.cos(a)),(x+.71,.77+math.sin(b)*.37,z+.36*math.cos(b)),(x-.71,.77+math.sin(b)*.37,z+.36*math.cos(b))],"clear")
        for side in (-.71,0,.71):
            rod(trolley,(x+side,.77+math.sin(a)*.37,z+.36*math.cos(a)),(x+side,.77+math.sin(b)*.37,z+.36*math.cos(b)),.016,"brass",6)
    for off in (-.33,0,.32):
        rod(trolley,(x+off,.77,z),(x+off,.90,z),.09,"frost",12)
    for off in (-.22,.22):
        pipe(trolley,[(x-.74,.58,z+off),(x-.91,.70,z+off),(x-.91,.82,z+off)],.023,"steel")
    rod(trolley,(x-.91,.82,z-.22),(x-.91,.82,z+.22),.025,"steel")
    # Sample gate parked at the transfer bay; its dial reads from the free path.
    x,z=6.7,-1.52
    for off in (-.74,.74):
        box(gate,(x+off,.11,z),(.40,.20,.64),"deep",.063)
        beam(gate,(x+off,.22,z),(x+off*.90,1.59,z),.17,.20,"cobalt")
        ring(gate,(x+off,1.61,z),.069,.123,.17,"brass",n=16)
    beam(gate,(x-.70,1.62,z),(x+.70,1.62,z),.087,.12,"brass")
    # Two perforated gate leaves, with separate hinge barrels and an
    # undercut toe board. The rear diagonal struts brace the dial tower.
    for side in (-1,1):
        edge=x+side*.65; latch=x+side*.027
        for h in (.29,1.23):
            beam(gate,(edge,h,z),(latch,h,z),.042,.052,"enamel")
            rod(gate,(edge,h-.055,z),(edge,h+.058,z),.046,"brass",14)
        for xx in (edge,latch):
            beam(gate,(xx,.22,z),(xx,1.25,z),.044,.060,"deep")
        box(gate,((edge+latch)/2,.27,z),(.603,.20,.047),"brass",.014)
        for i in range(9):
            xx=edge-side*(.041+i*.067)
            rod(gate,(xx,.38,z),(xx,1.20,z),.008,"enamel",5)
        for i in range(11):
            h=.42+i*.071
            rod(gate,(edge,h,z+.009),(latch,h,z+.009),.008,"steel",5)
        beam(gate,(edge,1.20,z+.026),(latch,.39,z+.026),.032,.031,"enamel")
        beam(gate,(edge,1.54,z-.053),(edge+side*.15,.19,z-.23),.065,.072,"steel")
    dial=(x+.69,1.52,z+.155)
    ring(gate,dial,.196,.244,.125,"brass",n=40)
    rod(gate,(dial[0],dial[1],dial[2]-.03),(dial[0],dial[1],dial[2]+.047),.198,"linen",36)
    for j in range(15):
        a=.22*math.pi+j*1.56*math.pi/14
        def tick(r):return (dial[0]-r*math.sin(a),dial[1]-r*math.cos(a),dial[2]+.052)
        rod(gate,tick(.14 if j%2==0 else .16),tick(.182),.006,"deep",5)
    rod(gate,(dial[0]-.047,dial[1]-.04,dial[2]+.059),(dial[0]+.114,dial[1]+.104,dial[2]+.059),.012,"russet",8)
    rod(gate,(dial[0],dial[1],dial[2]+.051),(dial[0],dial[1],dial[2]+.068),.022,"brass",12)
    # Oval engineering drawing table, floor standing and seen through first bay.
    x,z=-6.78,-1.65
    for off in (-.56,.56):
        for side in (-.31,.31):
            beam(table,(x+off*1.18,.024,z+side*1.1),(x+off,.82,z+side),.063,.075,"deep")
    contours=[]
    for y,rx,rz in [(.78,.90,.45),(.83,1.05,.54),(.892,1.05,.54),(.910,.99,.49)]:
        contours.append([(x+rx*math.cos(TAU*j/48),y,z+rz*math.sin(TAU*j/48)) for j in range(48)])
    for i,(a,b) in enumerate(zip(contours,contours[1:])):
        for j in range(48):face(table,[a[j],b[j],b[(j+1)%48],a[(j+1)%48]],["dark","brass","steel"][i])
    face(table,list(reversed(contours[-1])),"enamel")
    for side in (-1,1):
        pipe(chart,[(x-.76,.917,z),(x-.13,.917,z),(x+.16,.917,z+side*.195),(x+.75,.917,z+side*.195)],.014,"light")
        for xx in (-.76,.75):
            ring(chart,(x+xx,.919,z+(side*.195 if xx>.5 else 0)),.028,.043,.009,"gold",axis="y",n=12)
    # Sheet rests on glazed leaves, separated by captive brass spacers.
    # Sight rails sit behind the artwork so the light traces stay clear.
    for dx in (-.72,.72):
        for dz in (-.25,.25):
            rod(table,(x+dx,.911,z+dz),(x+dx,.968,z+dz),.024,"brass",12)
    surface=Mesh()
    face(surface,[(x+.949*math.cos(TAU*j/48),.970,z+.452*math.sin(TAU*j/48)) for j in range(48)],"clear")
    finish(surface,"FS21_GlassDrawingLeaf",[21],glass)
    for side in (-1,1):
        xx=x+side*.83
        rod(table,(xx,.91,z+.01),(xx,1.01,z+.01),.049,"deep",14)
        ring(table,(xx,1.105,z+.013),.072,.098,.026,"brass",n=22)
        for j in range(4):
            a=j*TAU/4
            rod(table,(xx,1.105,z+.012),(xx+.077*math.cos(a),1.105+.077*math.sin(a),z+.012),.008,"brass",6)
    for dx in (-.42,-.28,-.14,0,.14,.28,.42):
        box(chart,(x+dx,.926,z+.384),(.008,.008,.043),"linen")
    finish(trolley,"FS37_CoveredSampleTrolleyAndCasters",[37,28],metal)
    finish(cover,"FS37_RollingGlassHood",[37],glass)
    finish(gate,"FS20_PortableSignalGate",[20],metal)
    finish(table,"FS21_LaminatedBranchingTable",[21,26],paint)
    finish(chart,"FS21_InlaidTraceAndTerminals",[21],lamp)

def berth():
    gantry,carrier,rope,hull,cabin,windows,shipgear=[Mesh() for _ in range(7)]
    # Paired luffing legs straddle the sampling berth. The paved working quay is
    # clear between the front beam and the two seaward piles.
    for x in (-3.3,3.3):
        for z in (-9.22,-4.9):
            rod(gantry,(x,-2.80,z),(x,.29,z),.26,"joint",16)
            box(gantry,(x,.13,z),(.65,.25,.59),"steel",.03)
            beam(gantry,(x,.25,z),(x*.91,4.72,z),.24,.22,"deep")
            for i in range(6):
                y=.45+i*.64;xx=x+(x*.91-x)*y/4.72
                for dx in (-.058,.058):
                    rod(gantry,(xx+dx,y,z+.098),(xx+dx,y,z+.122),.022,"steel",8)
        for y in (3.66,4.60):
            beam(gantry,(x*.93,y,-9.23),(x*.93,y,-4.86),.16,.19,"enamel")
        for j in range(4):
            z=-9.22+j*1.08
            beam(gantry,(x*.93,3.76,z),(x*.93,4.50,z+1.08),.064,.071,"brass")
    for z in (-7.39,-6.45):
        for y in (4.15,4.65):beam(gantry,(-3.46,y,z),(3.46,y,z),.14,.14,"cobalt")
        for i in range(7):
            x=-3.38+i*.97
            beam(gantry,(x,4.20,z),(x+.94,4.61,z),.06,.06,"steel")
    for x in (-3.32,3.32):
        beam(gantry,(x,4.85,-7.51),(x,4.85,-6.29),.10,.10,"brass")
    bogie=Mesh()
    for dx in (-.52,.52):
        box(bogie,(dx,4.52,-6.92),(.064,.46,.87),"enamel",.024)
        for dz in (-.47,.47):
            # Wheel tread meets the upper chord with its flange inside the rail.
            rod(bogie,(dx,4.842,-6.92+dz-.052),(dx,4.842,-6.92+dz+.052),.122,"steel",22)
            ring(bogie,(dx,4.842,-6.92+dz-(.053 if dz>0 else -.053)),.087,.144,.020,"brass",n=24)
        rod(bogie,(dx,4.842,-7.44),(dx,4.842,-6.40),.04,"deep",14)
    for z in (-7.22,-6.62):
        box(bogie,(0,4.68,z),(1.35,.10,.081),"deep",.021)
    box(bogie,(.72,4.52,-6.92),(.27,.32,.41),"enamel",.041)
    for dx in (.66,.72,.78):
        box(bogie,(dx,4.52,-6.92),(.015,.35,.43),"steel",.029)
    rod(bogie,(-.48,4.51,-6.92),(.75,4.51,-6.92),.25,"steel",22)
    for x in (-.45,-.33,-.21,-.09,.03,.15,.27,.39,.51,.63):
        ring(bogie,(x,4.51,-6.92),.24,.266,.028,"brass",axis="x",n=24)
    # Four separate lifted rope spans are dimensioned in the runtime against
    # the real fixed drum and the moving tray. No rigid line follows the lift.
    for dx in (-.50,.50):
        for dz in (-.27,.27):
            rod(rope,(dx,0,dz),(dx,1,dz),.016,"rubber",7)
            rod(carrier,(dx,1.54,-6.92+dz),(dx,1.76,-6.92+dz),.027,"steel",8)
    box(carrier,(0,1.52,-6.92),(1.28,.13,.87),"cobalt",.048)
    for x in (-.43,0,.43):
        for z in (-7.11,-6.75):
            rod(carrier,(x,1.58,z),(x,1.86,z),.116,"sea",16)
            rod(carrier,(x,1.86,z),(x,1.90,z),.111,"brass",16)
    # 9.4 m specimen boat, yaw along the berth. Frames narrow to an actual stem.
    bx,bz=4.45,-8.19
    cross=[(-4.72,.09),(-4.34,.67),(-3.45,1.17),(-1.88,1.34),(.54,1.36),(2.71,1.28),(4.21,.98),(4.60,.73)]
    # World water is y=0.04 in the Foundry frame. Coordinates here are relative
    # to the +2.20 m quay: water sits at approximately -2.16 m.
    levels=[(-2.72,.19),(-2.39,.73),(-2.12,.90),(-1.71,1.00),(-1.62,1.01)]
    for (x0,r0),(x1,r1) in zip(cross,cross[1:]):
        for side in (-1,1):
            for k,((y0,w0),(y1,w1)) in enumerate(zip(levels,levels[1:])):
                face(hull,[(bx+x0,y0,bz+side*w0*r0),(bx+x1,y0,bz+side*w0*r1),(bx+x1,y1,bz+side*w1*r1),(bx+x0,y1,bz+side*w1*r0)],["russet","deep","cobalt","bone"][k])
            rod(shipgear,(bx+x0,-1.60,bz+side*r0),(bx+x1,-1.60,bz+side*r1),.046,"deep",9)
        face(hull,[(bx+x0,-1.63,bz-r0),(bx+x1,-1.63,bz-r1),(bx+x1,-1.63,bz+r1),(bx+x0,-1.63,bz+r0)],"warm")
    for x,r in (cross[0],cross[-1]):
        face(hull,[(bx+x,y,bz+side*r*w) for side in (-1,1) for y,w in (levels if side<0 else reversed(levels))],"deep")
    # Cabin windows, mullions, fittings, roof vents and a supported open work deck.
    cx=bx-1.67
    box(cabin,(cx,-1.32,bz),(3.14,.60,1.98),"bone",.12)
    for side in (-1,1):
        z=bz+side*.95
        for i in range(5):
            x=cx-1.47+i*.735
            beam(cabin,(x,-1.03,z),(x+.09,-.26,z-side*.10),.064,.078,"deep")
            if i<4:
                face(windows,[(x+.04,-1.02,z),(x+.697,-1.02,z),(x+.787,-.28,z-side*.10),(x+.13,-.28,z-side*.10)],"sea")
        for s in (-1,1) if side==1 else ():
            face(windows,[(cx+s*1.48,-1.02,bz-.91),(cx+s*1.48,-1.02,bz+.91),(cx+s*1.48+.1,-.28,bz+.82),(cx+s*1.48+.1,-.28,bz-.82)],"frost")

    box(cabin,(cx+.05,-.22,bz),(3.39,.14,2.18),"bone",.066)
    for off in (-.98,-.20,.63):
        rod(shipgear,(cx+off,-.15,bz),(cx+off,-.015,bz),.10,"deep")
        rod(shipgear,(cx+off,-.015,bz),(cx+off,.023,bz),.14,"steel")
    for side in (-1,1):
        for i in range(6):
            x=bx+.25+i*.77
            r=1.28 if i<4 else (1.12 if i==4 else .92)
            rod(shipgear,(x,-1.60,bz+side*r),(x,-.96,bz+side*r),.023,"brass",8)
            if i:
                rod(shipgear,(px,-.96,bz+side*pr),(x,-.96,bz+side*r),.031,"steel")
            px,pr=x,r
    for x in [bx+.40,bx+2.50]:
        for z in (bz-.82,bz+.82):
            beam(shipgear,(x,-1.61,z),(x-.13,-.09,z),.065,.07,"enamel")
    box(cabin,(bx+1.35,-.05,bz),(2.67,.082,1.96),"bone",.04)
    for x in (bx-3.75,bx+3.64):
        rod(shipgear,(x,-1.57,bz+.81),(x,-1.49,bz+.81),.072,"brass")
        pipe(shipgear,[(x,-1.48,bz+.81),(x+.34,-1.08,-6.65),(x+.68,-.27,-5.43),(x+.95,.10,-5.03)],.025,"wax",8)
    finish(gantry,"FS23_TwinRailSamplingGantry",[23,28,32],metal,far=True)
    travel=empty("Foundry_SampleTravel",quay)
    finish(bogie,"FS23_RailCarriageAndCableDrum",[23],metal,travel)
    lift=empty("Foundry_SampleLift",travel)
    finish(carrier,"FS23_LiftingSampleCarrier",[23],metal,lift)
    cable=empty("Foundry_SampleRopes",travel,v((0,1.76,-6.92)))
    cable.scale.z=4.38-1.76
    finish(rope,"FS23_FourFallsOfHoistRope",[23],metal,cable)
    finish(hull,"FS18_SpecimenLaunchHull",[18],paint,far=True)
    finish(cabin,"FS18_CabinAndCoveredSamplingDeck",[18],paint,far=True)
    finish(windows,"FS18_BronzeCabinLights",[18],glass)
    finish(shipgear,"FS18_DeckEquipmentAndMoorings",[18],metal)

def facade_profiles():
    sites=[dict(id="aether",center=[-26,2.2,-14],yaw=math.pi/4,size=[12,8.4,11])]+campus["studios"][:5]
    for no,(site,ident) in enumerate(zip(sites,["Aether","Agentex","GitCue","Mesa","csDNA","SoDA"]),2):
        mesh,details=Mesh(),Mesh()
        site_root=empty("Foundry_Door_"+ident,root,v(site['center']))
        site_root.rotation_euler.z=site['yaw']
        width,height,depth=site["size"];z=depth/2+.08
        if no==2:
            # Two tapered light scoops grow from one enamel corner mullion.
            # Each has a porcelain underside, a rolled rim and inset glass
            # divided by bronze radial glazing bars. The sill stays fully open.
            glass_fins=Mesh()
            for side in (-1,1):
                rows=[]
                for k in range(21):
                    u=k/20
                    x=-3.55+side*(2.75 if side<0 else 4.45)*u**1.27
                    zz=z+.35+.88*u
                    h=5.1+4.11*(1-(1-u)**1.65)
                    width=.12+(.85 if side<0 else 1.02)*math.sin(math.pi*u*.93)
                    depth=.12+.39*math.sin(math.pi*u)
                    # The hollow shell has a broad ivory cheek facing the
                    # threshold and a glazed strip between the raised rims.
                    rows.append([(x,h+.13,zz+width),(x,h-depth,zz+width*.70),
                                 (x,h-depth-.06,zz-.13),(x,h+.09,zz-width)])
                for k,(a,b) in enumerate(zip(rows,rows[1:])):
                    for j,tone in ((0,"salt"),(1,"bone"),(2,"warm")):
                        face(mesh,[a[j],b[j],b[j+1],a[j+1]],tone)
                    face(glass_fins,[a[0],b[0],b[3],a[3]],"clear")
                    for j in (0,3):beam(details,a[j],b[j],.065,.071,"enamel")
                    if k>3 and k%3==0:beam(details,a[0],a[3],.037,.052,"brass")
                face(mesh,list(reversed(rows[-1])),"bone")
            finish(glass_fins,"FS02_PrismaticWingGlazing",[2],glass,site_root)
            # The fork is carried over the sliding doors by a cast lintel and
            # two jambs beyond the 9.6 m folding opening. No centre post.
            arc_stroke(mesh,portal(0,.13,5.35,4.91,.75),.29,.43,"bone",z+.09)
            arc_stroke(details,portal(0,.13,5.16,4.73,.65),.063,.14,"enamel",z+.235)
            beam(mesh,(-3.55,4.86,z+.10),(-3.55,5.21,z+.35),.41,.38,"enamel")
        elif no==3:
            # Bent ceramic sheets return toward the glazed room. Each reveal
            # has a broad front face and a dark inner throat. Feet sit outside
            # the clear door and the two fixed display wings.
            for i in range(4):
                half=4.52-i*.25; high=6.44-i*.27; r=1.34-i*.13
                depth=z+.74-i*.20
                path=portal(-1.04,.035,half,high,r)
                arc_stroke(mesh,path,.29,.23,["bone","salt","bone","warm"][i],depth)
                arc_stroke(details,path,.027,.035,"brass",depth+.131)
                if i<3:
                    inner=portal(-1.04,.035,half-.25,high-.27,r-.13)
                    for j in range(len(path)-1):
                        face(mesh,[(path[j][0],path[j][1],depth-.088),(inner[j][0],inner[j][1],depth-.17),
                                   (inner[j+1][0],inner[j+1][1],depth-.17),(path[j+1][0],path[j+1][1],depth-.088)],"warm")
            for side in (-1,1):
                box(mesh,(-1.04+side*4.52,.19,z+.68),(.44,.36,.41),"joint",.034)
        elif no==4:
            # Match the three existing northlights. The broad nose and glazed
            # returns extend the real ridge lines to the front, without laying a
            # second roof across the standing seams.
            bay=(width-.84)/3
            for k in range(3):
                start=-width/2+.42+k*bay
                crest=start+.77*bay; end=start+bay
                low,high=height-.45,height+1.25
                front=depth/2-.27
                arc_stroke(mesh,[(start,low),(crest,high),(end,low)],.19,.17,"bone",front)
                for zz in (front-.15,front-depth*.43):
                    beam(details,(start,low+.08,zz),(crest,high+.08,zz),.044,.070,"enamel")
                # The three high signal vents read in sequence from the quay.
                # Each bronze shaft shoulders into a sloped ceramic collar.
                zz=front-.63
                rod(details,(crest,high-.04,zz),(crest,high+.14,zz),.251,"deep",16)
                levels=[(.11,.222),(.27,.171),(.77,.136),(.91,.149),(1.17,.099)]
                for j,((y0,r0),(y1,r1)) in enumerate(zip(levels,levels[1:])):
                    for n in range(16):
                        a,b=TAU*n/16,TAU*(n+1)/16
                        def shell(angle,h,r):return (crest+r*math.cos(angle),high+h,zz+r*math.sin(angle))
                        face(details,[shell(a,y0,r0),shell(b,y0,r0),shell(b,y1,r1),shell(a,y1,r1)],["bone","brass","russet","gold"][j])
                ring(details,(crest,high+1.17,zz),.070,.11,.046,"deep",axis="y",n=16)
        elif no==5:
            # Each northlight has an open well. The rolled ceramic shell
            # turns away from the glass, shading the exhibit from direct sun.
            glass_roof=Mesh()
            base=height-.60
            for x in MESA_CENTRES:
                shape=[(-MESA_HALF_WIDTH,.06),(-.96,1.07),(-.66,1.66),(-.36,1.80),
                       (.09,1.69),(.62,1.27),(1.03,.65),(MESA_HALF_WIDTH,.06)]
                for zz in MESA_Z:
                    arc_stroke(mesh,[(x+dx,base+h) for dx,h in shape],.145,.16,"salt",zz)
                for j,((xa,ha),(xb,hb)) in enumerate(zip(shape,shape[1:])):
                    target=glass_roof if j<2 else mesh
                    face(target,[(x+xa,base+ha,MESA_Z[0]),(x+xb,base+hb,MESA_Z[0]),
                                 (x+xb,base+hb,MESA_Z[1]),(x+xa,base+ha,MESA_Z[1])],"clear" if j<2 else "bone")
                for u in (.17,.50,.83):
                    zz=MESA_Z[0]+u*(MESA_Z[1]-MESA_Z[0])
                    for j in range(2):
                        a,h=shape[j];bb,hh=shape[j+1]
                        beam(details,(x+a,base+h,zz),(x+bb,base+hh,zz),.047,.077,"brass")
                beam(details,(x-.66,base+1.66,MESA_Z[0]),(x-.66,base+1.66,MESA_Z[1]),.085,.09,"enamel")
            finish(glass_roof,"FS05_NorthlightGlazing",[5],glass,site_root)
            arc_stroke(mesh,portal(0,.12,3.66,4.39,.60),.23,.29,"salt",z)
        elif no==6:
            panes=Mesh()
            base=height-.60
            def polar(r,h,t):return (r*math.cos(t),base+h,CSDNA_Z+r*math.sin(t))
            # A flared weather curb, canted optical baffles and a rolled bronze
            # cap circle the roof aperture. Daylight comes through the drum.
            for h,r,th,tone in [(.16,2.70,.23,"bone"),(.48,2.70,.12,"deep"),
                                 (1.83,1.86,.13,"enamel"),(2.02,1.81,.14,"brass")]:
                ring(mesh if tone=="bone" else details,(0,base+h,CSDNA_Z),r-.19,r,th,tone,axis="y",n=48)
            for k in range(24):
                a,b=k*TAU/24,(k+1)*TAU/24
                face(panes,[polar(CSDNA_RADIUS,.45,a),polar(CSDNA_RADIUS,.45,b),polar(1.72,1.83,b),polar(1.72,1.83,a)],"sea")
                # The outer blade tips overlap in plan while retaining slots.
                face(details,[polar(2.72,.52,a-.032),polar(2.69,.53,a+.085),
                              polar(1.90,1.85,a+.165),polar(1.84,1.84,a+.062)],"deep")
                beam(details,polar(2.72,.52,a-.032),polar(1.90,1.85,a+.062),.033,.050,"brass")
                face(panes,[polar(1.73,1.95,a),polar(1.73,1.95,b),polar(.22,2.42,b),polar(.22,2.42,a)],"clear")
                if k%3==0:beam(details,polar(1.73,1.96,a),polar(.22,2.43,a),.048,.07,"brass")
            rod(details,(0,base+2.37,CSDNA_Z),(0,base+2.53,CSDNA_Z),.255,"brass",24)
            finish(panes,"FS06_BaffledLanternGlass",[6],glass,site_root)
            for i in range(2):
                arc_stroke(mesh,portal(0,.13,3.72-i*.17,4.37-i*.16,.76-i*.09),.22,.23,
                           "salt" if i==0 else "warm",z+.29-i*.20)
        else:
            for s in (-1,1):
                x=s*5.17
                beam(mesh,(x,.11,z),(x,4.98,z),.13,.14,"enamel")
                beam(mesh,(x,4.98,z),(x-s*1.38,5.81,z),.12,.16,"enamel")
                pipe(details,[(x,3.98,z+.031),(x-s*.48,4.52,z+.12),(x-s*.87,5.33,z+.12)],.037,"brass")
            box(mesh,(0,5.82,z),(7.7,.18,.22),"bone",.043)
            track,table=Mesh(),Mesh()
            bench=empty("SoDA_TeachingBenchCarriage",site_root,v((3.85,.194,2.10)))
            for side in (-1,1):
                xx=3.85+side*.72
                box(track,(xx,.228,2.42),(.112,.068,1.85),"deep",.011)
                box(track,(xx,.279,2.42),(.062,.035,1.85),"brass",.006)
                for zz in (1.57,3.27):
                    box(track,(xx,.332,zz),(.125,.088,.084),"enamel",.01)
                for zz in (-.29,.29):
                    xc=side*.72
                    rod(table,(xc-.043,.174,zz),(xc+.043,.174,zz),.073,"steel",18)
                    for dx in (-.052,.052):
                        box(table,(xc+dx,.218,zz),(.022,.119,.078),"enamel",.007)
                    beam(table,(xc,.251,zz),(xc-side*.066,.773,zz),.056,.068,"enamel")
                beam(table,(side*.67,.715,-.36),(side*.67,.715,.36),.076,.053,"brass")
            box(table,(0,.799,0),(1.92,.088,.90),"wax",.032)
            box(table,(0,.855,-.08),(1.62,.023,.59),"frost",.013)
            box(table,(0,.891,-.355),(1.72,.066,.044),"brass",.009)
            # Two captured specimen rulers and a corded pair of test blocks.
            for xx in (-.38,.39):
                box(table,(xx,.894,-.02),(.33,.051,.22),"cobalt",.019)
                for k in range(5):
                    box(table,(xx-.095+k*.045,.922,-.02),(.009,.005,.05 if k%2 else .083),"linen")
            pipe(table,[(-.38,.908,.13),(-.34,.885,.22),(-.10,.875,.25),(.19,.875,.22),(.39,.907,.13)],.010,"deep")
            finish(track,"FS07_WorkbenchRails",[7],metal,site_root)
            finish(table,"FS07_SlidingTeachingBench",[7],paint,bench)
        finish(mesh,f"FS{no:02}_{ident}ArchitecturalProfile",[no,24,27],porcelain,site_root,uv_scale=.63)
        finish(details,f"FS{no:02}_{ident}Hardware",[no],metal,site_root)
    # The calibration hall already has functioning gauge optics and a public relay.
    from mathutils import Matrix
    hroot=empty("Foundry_CalibrationEntrance",root,v((25.15,2.2,1.95)));hroot.rotation_euler.z=-math.pi/2
    details=Mesh()
    for x in (-2.90,2.90):
        for y in [.55,1.40,2.24,3.10]:
            box(details,(x,y,-.30),(.16,.13,.32),"brass",.027)
    finish(details,"FS08_CalibrationHallRibClips",[8,31],metal,hroot)

station_architecture()
warehouse_roof()
optical_bench()
receiving_equipment()
berth()
facade_profiles()
# Preserve named authored meshes and individual kit parts in the editable master.
for obj in bpy.context.scene.objects:
    if obj.type=="MESH":
        for slot in obj.material_slots:
            if slot.material and slot.material.name.startswith("Higgsfield"):
                slot.material.asset_mark()
bpy.context.preferences.filepaths.save_version=0
for file in [GLB,FAR,BLEND]:file.parent.mkdir(parents=True,exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=str(BLEND))
opts=dict(export_format="GLB",export_extras=True,export_yup=True,export_animations=False,export_vertex_color="ACTIVE",export_normals=True,export_image_format="JPEG",export_jpeg_quality=83)
bpy.ops.export_scene.gltf(filepath=str(GLB),**opts)
# A single vertex-colour silhouette suffices when the campus is distant.
bpy.ops.object.select_all(action='DESELECT')
for obj in far_objects:
    obj.select_set(True)
bpy.context.view_layer.objects.active=far_objects[0]
bpy.ops.object.join()
silhouette=bpy.context.view_layer.objects.active
silhouette.name="Foundry_NorthQuaySilhouette"
silhouette.data.materials.clear();silhouette.data.materials.append(paint)
for p in silhouette.data.polygons:p.material_index=0
bpy.ops.export_scene.gltf(filepath=str(FAR),use_selection=True,**opts)
