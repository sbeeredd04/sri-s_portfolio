"""Fieldnotes coastal bluff, planting, signal blade and pier in future's tangent frame."""
import json
import math
import random
import sys
from pathlib import Path

import bpy
from mathutils import Vector
from mathutils.geometry import delaunay_2d_cdt
from mathutils.bvhtree import BVHTree

sys.path.insert(0,str(Path(__file__).resolve().parent))
from wet_room_garden import BEDS, gravel_edges, perennial

APP = Path(__file__).resolve().parents[2]
SOURCE = APP / "asset-src/authored/fieldnotes"
STAT = APP / "asset-src/stats/fieldnotes-coast.json"
PALETTE = {
    "bluff": "918275", "bluffLight": "B7A28A", "bluffShade": "6D6C65",
    "wet": "5F6965", "meadow": "586D3D", "meadowGold": "7E8747", "loam": "75624E",
    "cypress": "3D5937", "cypressLight": "6B7C43", "cypressDeep": "294533",
    "bark": "6E5641", "ice": "D46A9A", "iceLight": "D98DB2",
    "lavender": "8C78B8", "lavenderLight": "A891C9", "poppy": "E8833A",
    "poppyLight": "EEA052", "poppyCenter": "C36735", "leaf": "6A8055",
    "grass": "C2AE7A", "sage": "9AA88A", "path": "C8B79A",
    "timber": "A97852", "timberEdge": "8B654B", "timberLight": "B68661",
    "blade": "C0673F", "bladeEdge": "AD593B", "cap": "9C6A4E",
    "amber": "FFB547", "slotDark": "6D4634",
    "irisDeep": "51475D", "irisBlue": "7F7298", "pollen": "CFB27C",
    "sedgeLight": "929774", "bladeGlaze": "708368", "bladeShade": "53674E",
    "riverStone": "85837A", "edgeSteel": "504E46", "edgeSteelLight": "827F70",
    "wetBed": "52604F", "grit": "867F6D",
}
# Artist-drawn coastline. The narrow inlet between the northern shoulders
# reaches the existing bridge end at [0,-8]; no terrain lip spans its approach.
OUTLINE = [
    (-27,-5),(-25,-10),(-19,-12.5),(-12,-11.5),(-7,-9),(-1.8,-10),
    (0,-8.45),(2,-10.4),(6,-12),(10,-10),(13,-5),(13,2),
    (10.5,7),(9,12),(5,17),(0,20),(-4,17),(-8,13),(-12,12),
    (-16,15),(-21,17),(-25,16),(-28,11),(-29,5),
]
LAYOUT = None
GROUND_SURFACE = None
PIER_X, PIER_START, PIER_END = -23.0, 16.1, 32.1
BLADE = (-18.4, 2.6)
WET_ROOM_TREE = (5.06, -10.44)


def root_bank(x, z):
    # A raised pocket of earth in the lee of the intertidal shelf.
    rx, rz = WET_ROOM_TREE
    distance = math.hypot((x-rx)/1.47, (z-rz)/1.26)
    return 1 - smooth(.24, 1, distance)


def v(x,y,z):
    return Vector((x,-z,y))


def linear(tone):
    hex_value = PALETTE[tone]
    def decode(n):
        c = n / 255
        return c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4
    return tuple(decode(int(hex_value[i:i+2],16)) for i in [0,2,4]) + (1,)


def lerp(a,b,t):
    return a + (b-a)*t


def smooth(a,b,x):
    t = max(0,min(1,(x-a)/(b-a)))
    return t*t*(3-2*t)


def mix(a,b,t):
    return tuple(lerp(x,y,t) for x,y in zip(linear(a),linear(b)))


def inside(x,z,outline=OUTLINE):
    hit = False
    for i,(x1,z1) in enumerate(outline):
        x2,z2 = outline[i-1]
        if (z1>z)!=(z2>z) and x < (x2-x1)*(z-z1)/(z2-z1)+x1:
            hit = not hit
    return hit


def segment_distance(x,z,a,b):
    dx,dz=b[0]-a[0],b[1]-a[1]
    t=max(0,min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz)))
    return math.hypot(x-a[0]-dx*t,z-a[1]-dz*t)


def wet_bed_weight(x,z):
    if x<4.3 or x>12.8 or z< -11.4 or z> -2.9:
        return 0.
    for outline in BEDS:
        d=min(segment_distance(x,z,p,outline[i-1]) for i,p in enumerate(outline))
        if inside(x,z,outline): return .61+.39*smooth(0,.18,d)
        if d<.25:return .61*(1-smooth(0,.25,d))
    return 0.


def previous_ground(x,z):
    # Keep the current y=0 garden pad and lookout level. Broad upland lobes
    # rise away from its cameras. Weathering exposes rock only at the edge.
    west=2.9*math.exp(-(((x+22)/8.3)**2+((z+5)/10.8)**2))
    east=1.9*math.exp(-(((x-22)/7.2)**2+((z-4)/9.6)**2))
    bluffs=(
        1.85*math.exp(-(((x+29)/5.4)**2+((z-8)/5.6)**2))
        +2.0*math.exp(-(((x-28)/5.1)**2+((z+7)/6.2)**2))
        +1.1*math.exp(-(((x-17)/6.5)**2+((z-14)/5.8)**2))
    )
    central=(1-smooth(7.3,10,abs(x)))*(1-smooth(17.6,19.8,z))
    pier_cut=.65*(1-smooth(1.65,2.35,abs(x-PIER_X)))*smooth(12.9,16.1,z)
    return .015+(west+east+bluffs)*(1-central)-pier_cut


def rectangle_distance(x,z,cx,cz,w,d):
    return math.hypot(max(0,abs(x-cx)-w/2),max(0,abs(z-cz)-d/2))


def reserved_distance(x,z):
    # Shared paving, terraces and kiosk are the immutable low garden floor.
    distances=[segment_distance(x,z,a,b)-w/2 for a,b,w in LAYOUT["paths"]]
    distances.extend(rectangle_distance(x,z,t["x"],t["z"],t["width"],t["depth"]) for t in LAYOUT["terraces"])
    distances.extend(rectangle_distance(x,z,t["x"],t["z"],t["width"],t["depth"]) for t in LAYOUT["groundSupports"])
    distances.extend(math.hypot(x-c["x"],z-c["z"])-c.get("radius",.4) for c in LAYOUT["obstacles"]["circles"])
    n=LAYOUT["newsstand"]
    distances.append(rectangle_distance(x,z,n["x"],n["z"],4.6,4.6))
    for box in LAYOUT["obstacles"]["boxes"]:
        distances.append(rectangle_distance(x,z,(box["minX"]+box["maxX"])/2,(box["minZ"]+box["maxZ"])/2,
                                              box["maxX"]-box["minX"],box["maxZ"]-box["minZ"]))
    return min(distances)


def yground(x,z):
    if LAYOUT is None:
        return previous_ground(x,z)
    # Low compact courtyard is framed by raised planted shoulders rather
    # than a broad flat meadow. Keep paths at their actual shared height.
    shoulders=(2.35*math.exp(-(((x+11.1)/5.8)**2+((z-1.8)/9.0)**2))
        +3.1*math.exp(-(((x+23)/6.2)**2+((z+1)/9.8)**2))
        +2.55*math.exp(-(((x-10.0)/4.2)**2+((z-5)/8.3)**2))
        +1.6*math.exp(-(((x+6.8)/5.8)**2+((z-10.5)/5.2)**2)))
    rise=shoulders*smooth(.72,2.55,reserved_distance(x,z))
    # West spur and stair keep their established longitudinal profile.
    spur=min(segment_distance(x,z,a,b)-w/2 for a,b,w in LAYOUT["newPaths"])
    pier=rectangle_distance(x,z,PIER_X,15.0,4.0,6.5)
    preserve=1-smooth(.45,1.55,min(spur,pier))
    return lerp(.015+rise,max(.015,previous_ground(x,z)),preserve) + .64*root_bank(x,z)


def planted_y(x,z):
    # Use the actual exported land triangles, not the analytic field between
    # their vertices: foliage soles then touch what the browser draws.
    if GROUND_SURFACE is not None:
        hit=GROUND_SURFACE.ray_cast(Vector((x,-z,60)),Vector((0,0,-1)))[0]
        if hit is not None:
            return hit.z
    return yground(x,z)


class Mesh:
    def __init__(self):
        self.vertices=[]
        self.faces=[]
        self.colors=[]
        self.smooth=[]

    def polygon(self,points,tone,smoothed=False):
        self.faces.append(tuple(range(len(self.vertices),len(self.vertices)+len(points))))
        self.vertices.extend(tuple(v(*point)) for point in points)
        color=linear(tone) if isinstance(tone,str) else tone
        self.colors.append([color]*len(points) if isinstance(color[0],float) else color)
        self.smooth.append(smoothed)

    def indexed(self,points,faces,tones,smoothed):
        start=len(self.vertices)
        self.vertices.extend(tuple(v(*point)) for point in points)
        self.faces.extend(tuple(start+i for i in face) for face in faces)
        for face,tone in zip(faces,tones):
            color=linear(tone) if isinstance(tone,str) else tone
            self.colors.append([color]*len(face) if isinstance(color[0],float) else color)
        self.smooth.extend([smoothed]*len(faces))

    def box(self,center,size,tone):
        x,y,z=center
        a,b,c=(value/2 for value in size)
        points=[(x+i*a,y+j*b,z+k*c) for i,j,k in
                [(-1,-1,-1),(1,-1,-1),(1,-1,1),(-1,-1,1),
                 (-1,1,-1),(1,1,-1),(1,1,1),(-1,1,1)]]
        faces=[(0,1,2,3),(7,6,5,4),(0,4,5,1),(1,5,6,2),(2,6,7,3),(3,7,4,0)]
        self.indexed(points,faces,[tone]*6,False)

    def rod(self,a,b,r1,r2,tone,sides=6):
        a,b=Vector(a),Vector(b)
        d=(b-a).normalized()
        helper=Vector((0,1,0)) if abs(d.y)<.9 else Vector((1,0,0))
        u=d.cross(helper).normalized()
        w=d.cross(u)
        points=[tuple(p+r*(u*math.cos(j*math.tau/sides)+w*math.sin(j*math.tau/sides)))
                for p,r in [(a,r1),(b,r2)] for j in range(sides)]
        faces=[tuple(reversed(range(sides))),tuple(range(sides,2*sides))]
        faces += [(i,(i+1)%sides,(i+1)%sides+sides,i+sides) for i in range(sides)]
        self.indexed(points,faces,[tone]*len(faces),True)

    def organic(self,center,radii,tone,seed,sides=8,faceted=False):
        # One continuous rounded polygon volume. Flattened pads have a taper
        # at both edges and read as foliage, rather than round floating balls.
        rng=random.Random(seed)
        x,y,z=center
        a,b,c=radii
        points=[(x,y-b,z)]
        for j,(height,scale) in enumerate([(-.62,.66),(-.05,1),(.54,.79)]):
            for i in range(sides):
                t=(i+j*.24)*math.tau/sides
                irregular=rng.uniform(.9,1.07)
                points.append((x+a*math.cos(t)*scale*irregular,y+b*(height+rng.uniform(-.09,.09)),
                               z+c*math.sin(t)*scale*irregular))
        top=len(points)
        points.append((x+a*.08,y+b,z))
        faces=[]
        for i in range(sides):
            j=(i+1)%sides
            faces.append((0,1+i,1+j))
            for band in range(2):
                l=1+band*sides
                faces.extend([(l+i,l+i+sides,l+j),(l+j,l+i+sides,l+j+sides)])
            faces.append((top,1+2*sides+j,1+2*sides+i))
        self.indexed(points,faces,[tone]*len(faces),not faceted)

    def object(self,name,parent,material):
        data=bpy.data.meshes.new(name)
        data.from_pydata(self.vertices,[],self.faces)
        data.materials.append(material)
        attr=data.color_attributes.new(name="PaletteColor",type="FLOAT_COLOR",domain="CORNER")
        for p,tones,smoothed in zip(data.polygons,self.colors,self.smooth):
            p.use_smooth=smoothed
            for i,idx in enumerate(p.loop_indices):
                attr.data[idx].color=tones[i]
        data.color_attributes.active_color=attr
        data.color_attributes.render_color_index=0
        obj=bpy.data.objects.new(name,data)
        bpy.context.scene.collection.objects.link(obj)
        obj.parent=parent
        return obj


def empty(name,parent,point,**extras):
    obj=bpy.data.objects.new(name,None)
    bpy.context.scene.collection.objects.link(obj)
    obj.parent=parent
    obj.location=v(*point)
    for key,value in extras.items():
        obj[key]=value
    return obj


def material(name,emission=0):
    mat=bpy.data.materials.new(name)
    mat.use_nodes=True
    nodes=mat.node_tree.nodes
    shader=nodes.get("Principled BSDF")
    shader.inputs["Roughness"].default_value=.9
    attr=nodes.new("ShaderNodeVertexColor")
    attr.layer_name="PaletteColor"
    mat.node_tree.links.new(attr.outputs["Color"],shader.inputs["Base Color"])
    if emission:
        mat.node_tree.links.new(attr.outputs["Color"],shader.inputs["Emission Color"])
        shader.inputs["Emission Strength"].default_value=emission
    return mat


def subdivide_outline():
    coast=[]
    for i,a in enumerate(OUTLINE):
        b=OUTLINE[(i+1)%len(OUTLINE)]
        steps=max(1,math.ceil(math.dist(a,b)/2.8))
        for j in range(steps):
            t=j/steps
            coast.append(tuple(lerp(x,z,t) for x,z in zip(a,b)))
    return coast


def build_land():
    top,cliff=Mesh(),Mesh()
    rng=random.Random(385)
    coast=subdivide_outline()
    pts=list(coast)
    # Interior triangles vary in size, with tighter spacing around the garden
    # and inlet. The hard polygon boundary is constrained during triangulation.
    for xi in range(-39,19):
        for zi in range(-18,28):
            x,z=xi*.75+rng.uniform(-.18,.18),zi*.75+rng.uniform(-.18,.18)
            if inside(x,z) and min(segment_distance(x,z,a,coast[(i+1)%len(coast)])
                                   for i,a in enumerate(coast))>.28:
                pts.append((x,z))
    for x in [-25,-24.7,-24.2,-23,-21.8,-21.3,-21]:
        for row in range(12):
            z=12.8+row*.35
            if inside(x,z):
                pts.append((x,z))
    rx,rz = WET_ROOM_TREE
    for r in (0, .40, .85, 1.22):
        for i in range(1 if r == 0 else 12):
            a = i*math.tau/12
            p = (rx+1.12*r*math.cos(a), rz+.93*r*math.sin(a))
            if inside(*p):
                pts.append(p)
    edges=[(i,(i+1)%len(coast)) for i in range(len(coast))]
    for garden in BEDS:
        # The bed colour follows the edging through the existing ground.
        for a,b in zip(garden,garden[1:]+garden[:1]):
            steps=max(1,math.ceil(math.dist(a,b)/.20))
            for i in range(steps):
                x,z=lerp(a[0],b[0],i/steps),lerp(a[1],b[1],i/steps)
                if inside(x,z): pts.append((x,z))
        for i in range(math.floor(min(p[0] for p in garden)*4)-1, math.ceil(max(p[0] for p in garden)*4)+1):
            for k in range(math.floor(min(p[1] for p in garden)*4)-1, math.ceil(max(p[1] for p in garden)*4)+1):
                x,z=i*.25,k*.25
                if inside(x,z) and wet_bed_weight(x,z)>0: pts.append((x,z))
    coords,_,faces,_,_,_=delaunay_2d_cdt([Vector(p) for p in pts],edges,[list(range(len(coast)))],1,1e-5)
    def top_color(x,z):
        # Larger patches of soil and moss give the flowers a planted setting;
        # the colour field is continuous across triangle boundaries.
        light=.38+.22*math.sin(x*.13+z*.07)+.13*math.cos(z*.29-x*.11)
        base=mix("meadow","meadowGold",light)
        soil=.24+.16*math.sin(x*.43+z*.19)*math.cos(z*.27-x*.08) + .53*root_bank(x,z)
        meadow=tuple(lerp(c,l,soil) for c,l in zip(base,linear("loam")))
        grit=mix("wetBed","grit",.48+.16*math.sin(x*5.3+z*3.8))
        weight=wet_bed_weight(x,z)
        return tuple(lerp(c,l,weight) for c,l in zip(meadow,grit))
    for face in faces:
        coords_=[coords[i] for i in face]
        x,z=(sum(p[j] for p in coords_)/len(coords_) for j in [0,1])
        if not inside(x,z):
            continue
        # CDT is CCW in x/z; reverse so the visible surface faces +Y.
        points=[(p.x,yground(p.x,p.y),p.y) for p in reversed(coords_)]
        top.polygon(points,[top_color(px,pz) for px,py,pz in points])
    # Rock toes on each stretch are sized to its exposure, with lowered
    # stepped shelves in the sheltered pier cove and broad seaward faces.
    sections=[]
    for i,(x,z) in enumerate(coast):
        h=yground(x,z)
        sea=0.0  # Shared inner-bay surface is planar at future local Y=0.
        before=Vector(coast[i-1]); after=Vector(coast[(i+1)%len(coast)])
        tangent=(after-before).normalized()
        direction=Vector((tangent.y,-tangent.x))
        steep=.45+.43*math.sin(i*.19+.8)
        broad=1.05+.63*math.sin(i*.31)+.22*math.cos(i*.83)
        inlet=abs(x)<3 and z<-8
        toe=.26 if inlet else 1.1+broad
        lip=(x,h,z)
        mids=[
            (x+direction.x*toe*(.25+.15*math.sin(i*1.8)),sea+(h-sea)*(.55+.19*math.sin(i*2.15))+.11*math.cos(i*1.3),z+direction.y*toe*(.25+.15*math.sin(i*1.8))),
            (x+direction.x*toe*(.68+.17*math.cos(i*1.4)),sea+.13+.23*math.sin(i*1.9),z+direction.y*toe*(.68+.17*math.cos(i*1.4))),
            (x+direction.x*toe,sea-1.15,z+direction.y*toe),
        ]
        # The wet-room platform rests just above the tide. Keep its short
        # rock apron continuous to the exposed shore shelf, even where that
        # shelf is higher than the flattened platform at the authoring datum.
        if 4 <= x <= 13 and z < -7:
            px,py,pz=mids[0]
            mids[0]=(px,max(py,sea+.065),pz)
        # The wet-room recess is cut into rock, including the offshore face
        # beyond the original terrain outline. Keep its floor clear at high tide.
        pad = LAYOUT["wetRoomPad"]
        def cut_under_slab(point):
            px, py, pz = point
            gap = rectangle_distance(px,pz,pad["x"],pad["z"],pad["width"],pad["depth"])
            return (px,lerp(min(py,.045),py,smooth(.22,.90,gap)),pz)
        sections.append([cut_under_slab(point) for point in [lip,*mids]])
    for i,a in enumerate(sections):
        b=sections[(i+1)%len(sections)]
        for j in range(3):
            colors=[top_color(a[0][0],a[0][2]),top_color(b[0][0],b[0][2])] if j==0 else [
                mix("bluff","bluffLight",.32+.16*math.sin(i*1.7)),
                mix("bluff","bluffLight",.32+.16*math.sin((i+1)*1.7)),
            ]
            low=[
                mix("bluff","bluffShade",.25+.22*math.cos(i*.37)),
                mix("bluff","bluffShade",.25+.22*math.cos((i+1)*.37)),
            ] if j!=2 else [linear("wet")]*2
            cliff.polygon([a[j],b[j],b[j+1]],[colors[0],colors[1],low[1]])
            cliff.polygon([a[j],b[j+1],a[j+1]],[colors[0],low[1],low[0]])
    return top,cliff


def poppy(mesh,x,y,z,h,seed):
    rng=random.Random(seed)
    lean_x=rng.uniform(.04,.09)*h
    stem=(x+lean_x,y+h,z+.06*h)
    mesh.rod((x,y,z),(x+lean_x*.35,y+h*.52,z),.009,.006,"leaf",4)
    mesh.rod((x+lean_x*.35,y+h*.52,z),stem,.006,.004,"leaf",4)
    for i in range(3):
        t=i*2.39+seed*.51
        cx=x+lean_x*.35
        mesh.polygon([(cx,y+h*.31,z),(cx+math.cos(t)*h*.29,y+h*.58,z+math.sin(t)*h*.29),
                      (cx+math.cos(t+.5)*h*.15,y+h*.44,z+math.sin(t+.5)*h*.15)],"leaf")
    a,b,c=stem
    width=h*.27
    for i in range(4):
        t=i*math.pi/2+rng.uniform(-.12,.12)
        p0=(a,b,c)
        p1=(a+width*math.cos(t-.55),b+h*.13,c+width*math.sin(t-.55))
        p2=(a+width*1.19*math.cos(t),b+h*.17,c+width*1.19*math.sin(t))
        p3=(a+width*math.cos(t+.55),b+h*.13,c+width*math.sin(t+.55))
        mesh.polygon([p0,p3,p2,p1],"poppyLight" if i==1 else "poppy")
    # Four facets form the seed cup; a flower centre needs no sphere mesh.
    cup=[(a+width*.25*math.cos(i*math.pi/2),b+.016,c+width*.25*math.sin(i*math.pi/2)) for i in range(4)]
    for i in range(4):
        mesh.polygon([cup[i],cup[(i+1)%4],(a,b+.035,c)],"poppyCenter")


def leafy_base(mesh,x,y,z,scale,seed,count=10):
    rng=random.Random(seed)
    for j in range(count):
        angle=j*2.399+seed*.13
        length=(.21+rng.random()*.26)*scale
        width=(.045+rng.random()*.035)*scale
        dx,dz=math.cos(angle),math.sin(angle)
        root=(x,y+.025*scale,z)
        left=(x+dx*length*.48-dz*width,y+.105*scale,z+dz*length*.48+dx*width)
        right=(x+dx*length*.48+dz*width,y+.105*scale,z+dz*length*.48-dx*width)
        ridge=(x+dx*length*.55,y+.16*scale,z+dz*length*.55)
        tip=(x+dx*length,y+.075*scale,z+dz*length)
        tone="leaf" if j%3 else "sage"
        mesh.polygon([root,left,ridge],tone)
        mesh.polygon([root,ridge,right],"cypressLight")
        mesh.polygon([ridge,left,tip],tone)
        mesh.polygon([ridge,tip,right],"cypressLight")


def shrub_base(mesh,x,y,z,scale,seed):
    # A rooted, branching leaf cushion gives flower drifts volume at eye
    # height. Every crown has a stem; broad folded leaves replace grass dots.
    for i in range(4):
        t=i*2.399+seed*.41
        a,b=x+math.cos(t)*.18*scale,z+math.sin(t)*.18*scale
        h=(.12+.065*(i%3))*scale
        mesh.rod((x,y,z),(a,y+h,b),.012*scale,.006*scale,"leaf",4)
        leafy_base(mesh,a,y+h,b,scale*.84,seed+i*13,6)


def drift(mesh,x,y,z,scale,kind,seed):
    rng=random.Random(seed)
    if kind=="ice":
        # Interlocking succulent runners and small, four-petaled heads.
        leafy_base(mesh,x,y,z,scale,seed,10)
        for i in range(7):
            t=i*2.399
            offset=.38*scale*math.sqrt((i+.3)/7)
            a,b=x+math.cos(t)*offset,z+math.sin(t)*offset
            height=y+(.22+rng.random()*.075)*scale
            radius=(.066+rng.random()*.027)*scale
            # Each daisy cup grows from a visible short stalk connected to
            # its leaf rosette. Crossed narrow facets give the stalk depth.
            w=.006*scale
            for ox,oz in [(w,0),(0,w)]:
                mesh.polygon([(x-ox,y+.06*scale,z-oz),(x+ox,y+.06*scale,z+oz),
                              (a+ox,height,b+oz),(a-ox,height,b-oz)],"leaf")
            for j in range(4):
                angle=j*math.tau/4+t
                tip=(a+radius*math.cos(angle),height+.028*scale,b+radius*math.sin(angle))
                left=(a+.6*radius*math.cos(angle-.73),height+.014*scale,b+.6*radius*math.sin(angle-.73))
                right=(a+.6*radius*math.cos(angle+.73),height+.014*scale,b+.6*radius*math.sin(angle+.73))
                mesh.polygon([(a,height,b),right,tip,left],"iceLight" if (i+j)%3==0 else "ice")
    elif kind=="lavender":
        leafy_base(mesh,x,y,z,scale*.7,seed,8)
        for i in range(5):
            t=i*2.399
            a,b=x+math.cos(t)*scale*.22,z+math.sin(t)*scale*.21
            h=(.31+rng.random()*.24)*scale
            mesh.rod((x,y+.12*scale,z),(a+.075*scale,y+h,b),.008,.005,"leaf",4)
            # Two staggered tiers of folded florets read as a tapered flower
            # spike, not a disconnected purple pebble on a stick.
            for tier in range(2):
                cy=y+h+tier*.082*scale
                radius=(.072-tier*.018)*scale
                for j in range(4):
                    angle=j*math.pi/2+tier*.65+t
                    left=(a+.075*scale+radius*math.cos(angle-.52),cy,b+radius*math.sin(angle-.52))
                    right=(a+.075*scale+radius*math.cos(angle+.52),cy,b+radius*math.sin(angle+.52))
                    tip=(a+.075*scale,cy+.105*scale,b)
                    mesh.polygon([left,right,tip],"lavenderLight" if (i+j)%3==0 else "lavender")
    elif kind=="grass":
        for i in range(6):
            t=i*2.399
            h=(.21+rng.random()*.3)*scale
            mesh.polygon([(x-.032*scale,y,z),(x+.028*scale,y,z),(x+.12*scale+math.cos(t)*h*.7,y+h,z+math.sin(t)*h*.7)],
                         "grass")
    elif kind=="poppy":
        for i in range(2):
            t=i*2.399
            poppy(mesh,x+math.cos(t)*scale*.16,y,z+math.sin(t)*scale*.17,
                  (.34+rng.random()*.28)*scale,seed+i)


def cypress(mesh, x, z, height, lean, seed, shore=False):
    """Wind-pruned coastal crowns. Each fan grows on a fork of the same bough."""
    rng = random.Random(seed)
    base = Vector((x, planted_y(x, z), z))
    up = Vector((0, 1, 0))
    wind = Vector((-.26, 0, -.97)) if shore else Vector((.8 + lean * .26, 0, math.sin(seed) * .4)).normalized()

    def bole(points, radii, sides, phase):
        # Bark ridges run continuously around bends, from root flare to branch collar.
        vertices, faces, tones = [], [], []
        for i, (p, radius) in enumerate(zip(points, radii)):
            tangent = (points[min(i + 1, len(points) - 1)] - points[max(0, i - 1)]).normalized()
            axis = tangent.cross(Vector((0, 0, 1))).normalized()
            across = tangent.cross(axis)
            for j in range(sides):
                angle = phase + j * math.tau / sides + .085 * i
                groove = 1 + .10 * math.cos(j * 2.8 + phase)
                vertices.append(p + radius * groove * (axis * math.cos(angle) + across * math.sin(angle)))
                if i:
                    k = (j + 1) % sides
                    faces.append(((i-1)*sides+j, (i-1)*sides+k, i*sides+k, i*sides+j))
                    tones.append(mix("bark", "bluffShade", .12 + .55 * (.5 + .5 * math.sin(j * 4 + phase))))
        mesh.indexed(vertices, faces, tones, True)

    def sprays(p, forward, length, width, phase):
        # A cypress branchlet holds overlapping, scale-leaved shoots in a plane.
        # Forked edges open small windows onto the sky even at garden distance.
        side = Vector((-forward.z, 0, forward.x))
        for j in range(7):
            spread = (j - 3) / 3
            axis = (forward + side * spread * 1.38).normalized()
            cross = Vector((-axis.z, 0, axis.x))
            start = p
            reach = length * (1 - .28 * abs(spread)) * rng.uniform(.8, 1.12)
            mid = start + axis * reach * .46 + up * (.07 * height)
            end = start + axis * reach + up * height * (.057 + .016 * math.cos(j + phase))
            shade = mix("cypressDeep", "cypress", rng.uniform(.32, .87))
            lit = mix("cypress", "cypressLight", rng.uniform(.15, .55))
            # Each pointed lateral shoot is folded at the midrib. Up-facing
            # facets catch the key, lower scales keep the underside in shade.
            for k in range(4):
                s = k / 4
                spine = start.lerp(mid, 2*s) if s < .5 else mid.lerp(end, 2*s-1)
                next_s = (k+1)/4
                next_spine = start.lerp(mid, 2*next_s) if next_s < .5 else mid.lerp(end, 2*next_s-1)
                for sign in (-1, 1):
                    tip = spine + axis*reach*.35 + cross*(sign * width * (.40 - .072*k))
                    edge = spine + (tip - spine)*.52 - up*(.017*height)
                    if sign > 0:
                        mesh.polygon([spine, edge, next_spine], [shade, shade, lit])
                        mesh.polygon([edge, tip, next_spine], [shade, lit, lit])
                    else:
                        mesh.polygon([next_spine, edge, spine], [lit, shade, shade])
                        mesh.polygon([next_spine, tip, edge], [lit, lit, shade])

    # Separate changes in inclination produce an exposed S-shaped trunk and
    # a horizontal lee crown. Roots follow the triangulated soil beneath them.
    h = height
    crosswind = Vector((-wind.z, 0, wind.x))
    def trunk_point(rise, drift, offset=0):
        return base + h*(up*rise + wind*drift + crosswind*offset)
    trunk = [trunk_point(-.035, 0), trunk_point(.11, -.012), trunk_point(.30, -.052, .013),
             trunk_point(.49, .038, .025), trunk_point(.61, .13), trunk_point(.73, .18, -.012),
             trunk_point(.86, .21), trunk_point(.94, .25)]
    bole(trunk, [h*r for r in (.074,.053,.043,.036,.029,.023,.014,.003)], 11, rng.random())
    for i in range(5):
        a = i*math.tau/5 + seed*.12
        offset = Vector((math.cos(a), 0, math.sin(a))) * h * rng.uniform(.12,.19)
        toe = base + offset
        toe.y = planted_y(toe.x, toe.z) - .055
        bend = base + offset*.51
        bend.y = planted_y(bend.x, bend.z) + .045
        bole([trunk[1], bend, toe], [h*.035, h*.019, .012], 7, a)

    for level in range(10):
        source = trunk[(2,3,3,3,4,4,5,5,6,7)[level]]
        yaw = level*2.39996 + seed*.11
        heading = Vector((math.cos(yaw), 0, math.sin(yaw)))
        direction = (heading + wind*.42).normalized()
        span = h * (.31 - .012*level) * rng.uniform(.84,1.1)
        elbow = source + direction*span*.42 + up*h*(.025 if level%3 else .065)
        end = elbow + direction*span*.58 + up*h*rng.uniform(.058,.12)
        bole([source, elbow, end], [h*(.030-.0017*level),h*.014,h*.004], 7, yaw)
        side = Vector((-direction.z, 0, direction.x))
        for j in range(4):
            fan = (j-1.5)/1.5
            orient = (direction + side*fan*1.48 + wind*.23).normalized()
            stem = elbow.lerp(end, .55 + .3*(1-abs(fan)))
            tip = stem + orient*h*rng.uniform(.066,.12) + up*h*rng.uniform(.01,.046)
            bole([stem,tip], [h*.009,h*.002], 5, yaw+j)
            sprays(tip, orient, h*rng.uniform(.135,.20), h*.098, yaw+j)


def wet_room_understory(mesh):
    # A low rock lip holds soil on the water side of the new root bank.
    rx,rz = WET_ROOM_TREE
    rng = random.Random(1708)
    for dx,dz,w,d,h in [(-.71,-.42,.34,.28,.23),(-.38,-.74,.36,.28,.29),
                        (.12,-.77,.33,.21,.24),(.70,-.55,.39,.31,.25),
                        (.92,.19,.25,.17,.15),(-.82,.45,.29,.20,.17)]:
        x,z = rx+dx,rz+dz
        outline = []
        for i in range(7):
            a = math.tau*(i+rng.uniform(-.13,.13))/7
            outline.append((w*math.cos(a)*rng.uniform(.86,1.05), d*math.sin(a)))
        edge, lip = [], []
        for sx,sz in outline:
            soil = planted_y(x+sx,z+sz)
            edge.append((x+sx,soil-.065,z+sz))
            lip.append((x+sx*.90,soil+h*rng.uniform(.48,.76),z+sz*.90))
        ridge = (x+w*.21,planted_y(x,z)+h,z+d*.18)
        for i in range(7):
            k = (i+1)%7
            mesh.polygon([edge[i],lip[i],lip[k],edge[k]],mix("wet","bluffShade",rng.uniform(.25,.60)))
            mesh.polygon([lip[i],ridge,lip[k]],mix("bluff","sage",rng.uniform(.20,.73)))

    for dx,dz,scale in [(.62,.63,.62),(-.65,.70,.55),(.94,-.20,.63),
                        (-.66,-.11,.43),(-.17,.83,.58),(.50,-.35,.39)]:
        x,z = rx+dx,rz+dz
        root = Vector((x,planted_y(x,z)-.025,z))
        for i in range(7):
            a = (i+rng.uniform(-.14,.14))*math.tau/7
            axis = Vector((math.cos(a),0,math.sin(a)))
            side = Vector((-axis.z,0,axis.x))
            reach = scale*rng.uniform(.62,1.04)
            def midrib(t):
                return root + axis*(reach*t) + Vector((0,reach*(1.60*t-1.09*t*t),0))
            for j in range(7):
                u, v = j/7,(j+1)/7
                mid, end = midrib(u), midrib(v)
                mesh.polygon([mid-.005*side,mid+.005*side,end+.004*side,end-.004*side],"leaf")
                if j == 0:
                    continue
                width = reach*.21*math.sin(math.pi*(u+.10))
                for sign in (-1,1):
                    tip = mid+axis*(reach*.16)+side*(sign*width)
                    tip.y += .025
                    crest = (mid+tip)*.5 + axis*.017
                    crest.y += .013
                    mesh.polygon([mid,crest,tip],mix("cypress","leaf",.37))
                    mesh.polygon([mid.lerp(end,.65),tip,crest],mix("leaf","cypressLight",.30))


def build_plants(layout):
    trees=Mesh()
    flowers=Mesh()
    bed_fill=Mesh()
    # Distinct lopsided silhouettes with the existing camera cones kept clear.
    for i,(x,z,h,lean) in enumerate([
        (-23,-5.8,6.2,.6),(-26.8,4.5,5.7,-.25),(-10.6,9.2,5.8,.45),
        (9.6,7.5,5.1,.65),(4.5,14.4,4.8,.55),
    ]):
        cypress(trees,x,z,h,lean,70+i*31)
    cypress(trees, *WET_ROOM_TREE, 4.85, .60, 428, shore=True)
    wet_room_understory(trees)
    gravel_edges(trees,planted_y)
    # Composed drift spines wrap the compact headland and meet the lived-in
    # garden shoulders. Distinct masses are separated by narrow loam seams.
    runs=[
        [(-25,-4),(-22,-8),(-17,-9.5),(-11,-7.7)],
        [(-25,3),(-24,7),(-20,10),(-16,10)],
        [(-12,8),(-8,10),(-4.1,12.4)],
        [(7.8,-8.8),(10,-5.7),(9.5,-1),(8,3)],
        [(8,6.9),(7.2,10),(4.2,14.4),(1.9,17.2)],
        [(-10,-4.5),(-9,-.5),(-9.1,3.1)],
        [(-19,-1.2),(-16,0),(-12,1.5)],
        [(-2.9,8),( -3.5,11.5),(-2.2,15.2)],
    ]
    rng=random.Random(113)
    idx=0
    def free(x,z,margin):
        if abs(x-PIER_X)<2.7 and z>9:
            return False
        if math.hypot(x-BLADE[0],z-BLADE[1])<3:
            return False
        paths=layout["paths"]+layout["newPaths"]
        if any(segment_distance(x,z,a,b)<w/2+margin for a,b,w in paths):
            return False
        for box in layout["obstacles"]["boxes"]:
            if box["minX"]-margin<x<box["maxX"]+margin and box["minZ"]-margin<z<box["maxZ"]+margin:
                return False
        for pad in layout["groundSupports"]:
            if rectangle_distance(x,z,pad["x"],pad["z"],pad["width"],pad["depth"])<margin:
                return False
        # Keep the newsstand's counter approach and complete existing terraces clear.
        if abs(x-layout["newsstand"]["x"]) < 2.1+margin and abs(z-layout["newsstand"]["z"]) < 2.1+margin:
            return False
        for terrace in layout["terraces"]:
            if abs(x-terrace["x"]) < terrace["width"]/2+margin and abs(z-terrace["z"]) < terrace["depth"]/2+margin:
                return False
        return inside(x,z)
    # Broad interlocking beds are a composition rather than scattered points.
    # Their spines follow contours; irregular planted edges blend into the
    # bluff and come right up to the human-scale central garden approaches.
    kinds=["lavender","ice","poppy","ice","lavender","poppy","ice","lavender"]
    widths=[3.4,3.3,2.6,2.65,2.5,2.4,3.2,1.9]
    plant_records=[]
    # Deterministic blue-noise candidates avoid crop rows. Placement follows
    # authored beds, while compact leaf masses overlap between flower stems.
    spacing=.54
    sites=[]
    for attempt in range(18500):
            x,z=rng.uniform(-29,13),rng.uniform(-12.5,20)
            if not inside(x,z) or any((x-a)**2+(z-b)**2<spacing**2 for a,b in sites):
                continue
            sites.append((x,z))
            row,col=attempt,idx
            distances=[min(segment_distance(x,z,a,b) for a,b in zip(run,run[1:])) for run in runs]
            nearest=min(range(len(runs)),key=lambda i:distances[i]/widths[i])
            edge=distances[nearest]/widths[nearest]
            scallop=.88+.10*math.sin(x*1.1+z*.65)+.07*math.cos(z*1.4-x*.45)
            if edge>scallop or not inside(x,z):
                continue
            scale=rng.uniform(1.08,1.42)
            # Real footprint is .57m*scale. Never reduce it merely to fit a
            # plant into a path, terrace, or building approach.
            radius=.65*scale
            if not free(x,z,radius):
                continue
            if min(segment_distance(x,z,a,OUTLINE[(i+1)%len(OUTLINE)]) for i,a in enumerate(OUTLINE))<radius:
                continue
            # Preserve camera body and sightlines through garden vegetation,
            # including portrait poses, with room for a camera near plane.
            ground=planted_y(x,z)
            hidden=False
            for camera in layout["cameras"]:
                for pose in [camera,camera.get("portrait")]:
                    if not pose:
                        continue
                    a,b=pose["position"],pose["target"]
                    dx,dz=b[0]-a[0],b[2]-a[2]
                    length2=dx*dx+dz*dz
                    t=max(0,min(1,((x-a[0])*dx+(z-a[2])*dz)/max(.01,length2)))
                    if math.hypot(x-a[0]-t*dx,z-a[2]-t*dz)<radius+.24 and lerp(a[1],b[1],t)<ground+.95:
                        hidden=True
            if hidden:
                continue
            kind=kinds[nearest]
            # The middle of each band is one readable hue; interlocking
            # boundary plants soften the meeting of pink, purple and orange.
            if edge>.66 and (row+col)%7==0:
                kind=["ice","lavender","poppy"][(nearest+1)%3]
            if edge>.82 and (row+col)%3==0:
                kind="grass"
            if 4.0<x<12.72 and -11.22<z< -3.10:
                kind="rush"
                # Only the occasional compact cluster flowers. Most of the
                # entrance reads as a low mass of folded sedge and iris blades.
                perennial(flowers,x,ground,z,scale,idx+300,z < -8 or idx%5==0)
            else:
                drift(flowers,x,ground-.018,z,scale,kind,idx+300)
            # A second low leaf rosette fills the soil between flower stalks.
            if kind in ["poppy","lavender"]:
                shrub_base(flowers,x,ground-.016,z,scale,idx+900)
            plant_records.append({"x":round(x,4),"z":round(z,4),"groundY":round(ground,4),
                                  "radius":round(radius,4),"kind":kind,"heightMax":round(.74*scale,4)})
            idx+=1
    for x,z,scale,bloom in [(5.55,-9.14,.77,False),(6.57,-9.46,.89,False),(6.23,-10.27,.79,True),
                            (8.03,-5.01,.88,True),(8.86,-5.75,.72,False)]:
        radius=.43*scale
        if not free(x,z,radius): continue
        ground=planted_y(x,z)
        perennial(flowers,x,ground,z,scale,idx+300,bloom)
        plant_records.append({"x":x,"z":z,"groundY":round(ground,4),"radius":round(radius,4),
                              "kind":"rush","heightMax":round(.69*scale,4)})
        idx+=1
    layout["plantingAudit"]={"distribution":"deterministic blue-noise in authored drift spines","spacingMetres":spacing,"driftWidthsMetres":widths,
                              "coastalPlants":len(plant_records),"plants":plant_records}
    # Low replacement planting inside the authored stone bed rectangles.
    for bed in layout["beds"]:
        for i in range(3):
            for j in range(4):
                x=bed["x"]+(i/2-.5)*(bed["w"]-.65)
                z=bed["z"]+(j/3-.5)*(bed["d"]-.65)
                drift(bed_fill,x,.15,z,.64,["lavender","ice","poppy"][(i+j)%3],idx)
                idx+=1
    return trees,flowers,bed_fill,idx


def place_paths(layout):
    mesh=Mesh()
    # A thin crushed-stone surface on the sampled landform. No new curb
    # crosses the shared garden path and no stacked paving through seats.
    paths=layout["newPaths"]
    nodes=[entry[0] for entry in paths]+[paths[-1][1]]
    directions=[(Vector(b)-Vector(a)).normalized() for a,b,_ in paths]
    normals=[Vector((-d.y,d.x)) for d in directions]
    miters=[]
    for i in range(len(nodes)):
        left,right=normals[max(0,i-1)],normals[min(i,len(normals)-1)]
        miter=(left+right).normalized()
        miters.append(miter/max(.75,miter.dot(right)))
    for index,(a,b,width) in enumerate(paths):
        n=math.ceil(math.dist(a,b)/.62)
        def point(t,side):
            miter=miters[index].lerp(miters[index+1],t)
            x=lerp(a[0],b[0],t)+miter.x*width/2*side
            z=lerp(a[1],b[1],t)+miter.y*width/2*side
            height=yground(x,z)+.055
            if index==0:
                height=lerp(layout["deckY"],height,smooth(0,.32,t))
            return x,height,z
        for i in range(n):
            t,u=i/n,(i+1)/n
            edge0,edge1,edge2,edge3=point(t,-1),point(t,1),point(u,1),point(u,-1)
            mesh.polygon([edge0,edge1,edge2,edge3],mix("path","loam",.1+.05*math.sin(i*.63)))
            for start,end in [(edge3,edge0),(edge1,edge2)]:
                under_start=(start[0],start[1]-.16,start[2])
                under_end=(end[0],end[1]-.16,end[2])
                mesh.polygon([start,end,under_end,under_start],"loam")
    return mesh


def signal():
    mesh,light=Mesh(),Mesh()
    x,z=BLADE
    y=yground(x,z)
    mesh.box((x,y+.17,z),(3.4,.38,1.65),"bluffLight")
    bottom,top=y+.35,y+14.35
    # Two tapered jambs with a real inset slot between them.
    def panel(x0,x1,x2,x3,y0,y1,tone):
        points=[(x+x0,y0,z-.43),(x+x1,y0,z-.43),(x+x1,y0,z+.43),(x+x0,y0,z+.43),
                (x+x2,y1,z-.28),(x+x3,y1,z-.28),(x+x3,y1,z+.28),(x+x2,y1,z+.28)]
        faces=[(0,1,2,3),(7,6,5,4),(0,4,5,1),(1,5,6,2),(2,6,7,3),(3,7,4,0)]
        mesh.indexed(points,faces,[tone]*6,False)
    panel(-1.2,-.17,-.83,-.16,bottom,top,"blade")
    panel(.17,1.2,.16,.83,bottom,top,"bladeEdge")
    panel(-.17,.17,-.17,.17,bottom,bottom+2.05,"blade")
    panel(-.17,.17,-.16,.16,top-1.95,top,"cap")
    for edge in [-1,1]:
        mesh.box((x+edge*.145,(bottom+top)/2,z+.04),(.045,10.05,.12),"slotDark")
    light.box((x,(bottom+top)/2,z+.04),(.24,9.5,.05),"amber")
    mesh.box((x,top+.1,z),(1.72,.19,.61),"cap")
    return mesh,light


def build_pier():
    mesh=Mesh()
    width,deck=3.0,.42
    x=PIER_X
    head_start=PIER_END-2
    for i in range(64):
        z=PIER_START+(i+.5)*.25
        board_width=5.1 if z>=head_start else width
        mesh.box((x,deck-.065,z),(board_width,.13,.241),"timberLight" if i%7==0 else "timber")
    for side in [-1,1]:
        for j in range(6):
            z=PIER_START+.23+j*2.6
            mesh.rod((x+side*1.19,-5,z),(x+side*1.19,deck+.97,z),.113,.092,"timberEdge",7)
        mesh.box((x+side*1.21,deck-.22,(PIER_START+PIER_END)/2),(.22,.24,16),"timberEdge")
        for y,w,h in [(deck+.92,.084,.085),(deck+.53,.043,.052)]:
            mesh.box((x+side*1.25,y,(PIER_START+head_start)/2),(w,h,14),"timber")
            mesh.box((x+side*2.39,y,(head_start+PIER_END)/2),(w,h,2),"timber")
            mesh.box((x+side*1.81,y,head_start),(1.16,h,w),"timber")
        for z in [head_start+.12,PIER_END-.14]:
            mesh.rod((x+side*2.39,-5,z),(x+side*2.39,deck+.97,z),.11,.09,"timberEdge",7)
        mesh.box((x+side*1.65,deck+.92,PIER_END-.11),(1.52,.085,.084),"timber")
    # At the end, the open gangway between the rear rails is left clear.
    # The entry has an open 1.95m stair, with supports down to the headland.
    height=yground(x,PIER_START-2.8)+.055-deck
    steps=max(3,math.ceil(height/.169))
    for i in range(steps):
        z=PIER_START-2.8+(i+.5)*2.8/steps
        y=deck+(steps-i)*height/steps
        mesh.box((x,y-.07,z),(1.95,.14,2.8/steps+.01),"timber")
    for side in [-1,1]:
        a=(x+side*.96,deck+.88,PIER_START)
        b=(x+side*.96,deck+height+.88,PIER_START-2.8)
        mesh.rod(a,b,.043,.043,"timberEdge",5)
        for t in [0,.5,1]:
            p=tuple(lerp(a[j],b[j],t) for j in range(3))
            mesh.rod((p[0],p[1]-.96,p[2]),p,.047,.047,"timberEdge",6)
    return mesh,steps,deck


def preview(root,anchor):
    scene=bpy.context.scene
    scene.render.engine="CYCLES"
    scene.cycles.samples=20
    scene.render.resolution_x=1420
    scene.render.resolution_y=960
    scene.render.resolution_percentage=100
    scene.world=bpy.data.worlds.new("Preview environment")
    scene.world.color=(.52,.55,.59)
    scene.view_settings.view_transform="AgX"
    sea=Mesh()
    sea.polygon([(-90,0,90),(90,0,90),(90,0,-90),(-90,0,-90)],"meadow")
    sea_mat=bpy.data.materials.new("Preview sea")
    sea_mat.use_nodes=True
    sea_shader=sea_mat.node_tree.nodes.get("Principled BSDF")
    sea_shader.inputs["Base Color"].default_value=(.081,.27,.31,1)
    sea_shader.inputs["Roughness"].default_value=.35
    sea.object("Preview sea",None,sea_mat)
    figure=APP/"asset-src/authored/soft-human/soft-human-raw.glb"
    if figure.exists():
        existing=set(bpy.data.objects)
        bpy.ops.import_scene.gltf(filepath=str(figure))
        for obj in set(bpy.data.objects)-existing:
            if obj.parent is None:
                obj.location=v(*anchor)
    sun_data=bpy.data.lights.new("Preview Sun","SUN")
    sun_data.energy=2.6
    sun_data.angle=.30
    sun_data.color=(1,.87,.73)
    sun=bpy.data.objects.new("Preview Sun",sun_data)
    scene.collection.objects.link(sun)
    sun.rotation_euler=(.51,-.65,-.4)
    cam_data=bpy.data.cameras.new("Preview Camera")
    cam=bpy.data.objects.new("Preview Camera",cam_data)
    scene.collection.objects.link(cam)
    scene.camera=cam
    for file,pos,target,scale in [
        ("coast-review.png",(-63,55,82),(0,2,3),87),
        ("garden-review.png",(-21,5.2,18.6),(-12.5,1.6,9.7),13.5),
    ]:
        cam.location=v(*pos)
        cam.rotation_euler=(v(*target)-cam.location).to_track_quat("-Z","Y").to_euler()
        cam_data.type="ORTHO"
        cam_data.ortho_scale=scale
        scene.render.filepath=str(SOURCE/file)
        bpy.ops.render.render(write_still=True)


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    args=sys.argv[sys.argv.index("--")+1:]
    global LAYOUT
    layout=json.loads(Path(args[0]).read_text())
    LAYOUT=layout
    layout["newPaths"]=[
        [[-7.275,5.45],[-10.2,5.45],1.6],
        [[-10.2,5.45],[-15.1,5.1],1.6],
        [[-15.1,5.1],[-19.7,6.4],1.6],
        [[-19.7,6.4],[-22.9,10.3],1.6],
        [[-22.9,10.3],[PIER_X,PIER_START-2.8],1.6],
    ]
    SOURCE.mkdir(parents=True,exist_ok=True)
    STAT.parent.mkdir(parents=True,exist_ok=True)
    root=empty("FieldnotesCoast_Root",None,(0,0,0),units="metres",frame="future tangent")
    matte=material("Fieldnotes_MattePalette")
    glow=material("Fieldnotes_AmberPractical",1.2)
    global GROUND_SURFACE
    meadow,cliff=build_land()
    GROUND_SURFACE=BVHTree.FromPolygons(meadow.vertices,meadow.faces,all_triangles=False)
    land_object=meadow.object("Fieldnotes_LandSurface",root,matte)
    mask=land_object.data.attributes.new(name="_WETBED",type="FLOAT",domain="POINT")
    for i,p in enumerate(land_object.data.vertices):
        mask.data[i].value=wet_bed_weight(p.co.x,-p.co.y)
    cliff.object("Fieldnotes_BluffAndWaterline",root,matte)
    trees,flowers,beds,count=build_plants(layout)
    land_object["plantRoots"]=json.dumps([[p["x"],p["groundY"],p["z"]] for p in layout["plantingAudit"]["plants"]])
    land_object["coastOutlineXZ"]=json.dumps(OUTLINE)
    trees.object("Fieldnotes_Cypress",root,matte)
    flowers.object("Fieldnotes_CoastalDrifts",root,matte)
    beds.object("Fieldnotes_CourtyardBeds",root,matte)
    place_paths(layout).object("Fieldnotes_WestSpur",root,matte)
    blade,lens=signal()
    blade.object("Fieldnotes_SignalBlade",root,matte)
    lens.object("Fieldnotes_AmberSlot",root,glow)
    pier,steps,deck=build_pier()
    pier.object("Fieldnotes_Pier",root,matte)
    human=(-14.65,yground(-14.65,5.42)+.055,5.42)
    anchors={
        "Fieldnotes_BridgeEntry":[0,layout["deckY"],-8],
        "Fieldnotes_Lookout":[0,layout["deckY"],17.2],
        "Fieldnotes_BladeBase":[BLADE[0],yground(*BLADE),BLADE[1]],
        "Fieldnotes_BladeSlot":[BLADE[0],yground(*BLADE)+7.35,BLADE[1]-.43],
        "Fieldnotes_PierApproach":[PIER_X,yground(PIER_X,PIER_START-2.8)+.055,PIER_START-2.8],
        "Fieldnotes_PierEnd":[PIER_X,deck,PIER_END-.7],
        "Fieldnotes_WetRoomCypressBase":[WET_ROOM_TREE[0],planted_y(*WET_ROOM_TREE),WET_ROOM_TREE[1]],
        "Fieldnotes_AdultSole":list(human),
        "Fieldnotes_AdultCrown":[human[0],human[1]+1.75,human[2]],
    }
    for name,point in anchors.items():
        empty(name,root,point,role="runtimeAnchor")
    raw=SOURCE/"fieldnotes-coast-raw.glb"
    bpy.ops.export_scene.gltf(filepath=str(raw),export_format="GLB",export_yup=True,
        export_vertex_color="ACTIVE",export_all_vertex_colors=True,export_normals=True,
        export_attributes=True,export_extras=True,export_animations=False,export_skins=False,
        export_cameras=False,export_lights=False)
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(SOURCE/"fieldnotes-coast.blend"))
    STAT.write_text(json.dumps({
        "asset":"models/islands/fieldnotes-coast.glb","coordinateFrame":"future tangent X/Y/Z, metres",
        "anchors":anchors,"outlineXZ":OUTLINE,"paletteHex":PALETTE,"sharedLayout":layout,
        "plants":count,"pier":{"width":3,"length":16,"deckY":deck,"riserCount":steps},
        "integration":{"hideOldFutureLandLift":True,"replace":["Hedges","tree-broadleaf instances","GardenPlanting"],
            "retain":["FutureStudio content and paving","FieldnotesQuarter Newsstand/Lanterns/Lookout/PaperPlanes","LookoutVista offshore landmark"]},
        "browserVisualAcceptance":False,
    },indent=2)+"\n")
    if "--no-preview" not in args:
        preview(root,human)


if __name__=="__main__":
    main()
