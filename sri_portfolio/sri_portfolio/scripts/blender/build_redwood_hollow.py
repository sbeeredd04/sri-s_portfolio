"""Build the close coastal-redwood trail in metres on the surveyed playable island."""
import json
import math
import random
import sys
from pathlib import Path

import bpy
from mathutils import Vector

HERE = Path(__file__).resolve().parent
sys.path.insert(0,str(HERE))
from woodland_mesh import Surface, material, rgb, v
APP=HERE.parents[1]
maps=APP/'public/station-materials'
args=sys.argv[sys.argv.index('--')+1:]
textures,raw,blend=map(Path,args)
S=json.loads((HERE/'redwood-hollow-survey.json').read_text())
rng=random.Random(50051)
bpy.ops.wm.read_factory_settings(use_empty=True)

def tex(name, image, normal=None, strength=.4, masked=False):
    mat=material(name,image,masked=masked)
    nodes=mat.node_tree.nodes; link=mat.node_tree.links.new
    if normal:
        nm=nodes.new('ShaderNodeNormalMap');nm.inputs['Strength'].default_value=strength
        n=nodes.new('ShaderNodeTexImage');n.image=bpy.data.images.load(str(normal),check_existing=True)
        n.image.colorspace_settings.name="Non-Color";n.image.pack()
        link(n.outputs['Color'],nm.inputs['Color']);link(nm.outputs['Normal'],nodes.get('Principled BSDF').inputs['Normal'])
    return mat

def grid(field,x,z):
    ix=(x-S['xMin'])/S['spacing'];iz=(z-S['zMin'])/S['spacing']
    i=max(0,min(S['nx']-2,math.floor(ix)));k=max(0,min(S['nz']-2,math.floor(iz)))
    fx=max(0,min(1,ix-i));fz=max(0,min(1,iz-k));n=k*S['nx']+i
    a=S[field];nx=S['nx']
    return ((1-fx)*a[n]+fx*a[n+1])*(1-fz)+((1-fx)*a[n+nx]+fx*a[n+nx+1])*fz

def ground(x,z):return grid('ground',x,z)*.001
def gap(x,z):return grid('path',x,z)*.01
def free(x,z,r=0):
    # Sample the complete stem, root, fern, or socket footprint, including diagonal extents.
    return all(grid('admissible',x+math.cos(a)*r,z+math.sin(a)*r)>.90 for a in [j*math.tau/8 for j in range(8)])
def extent(x,z):
    return math.hypot((x-12)/20.8,(z-40)/16)+.04*math.sin(x*.68)+.03*math.sin(z*.93)

def publish(layer,name,mat,source):
    if not layer.faces:return None
    # Preserve separate frustum bounds for the steep native viewpoints. A bark macro should
    # never submit the complete understory on the opposite side of the coastal trail.
    if len(layer.faces)<1800:
        result=layer.object(name,mat,plate=source)
    else:
        result=bpy.data.objects.new(name,None)
        bpy.context.scene.collection.objects.link(result)
        sectors={}
        for i,face in enumerate(layer.faces):
            coordinates=[layer.verts[j] for j in face]
            x=sum(p[0] for p in coordinates)/len(face);z=-sum(p[1] for p in coordinates)/len(face)
            key=(int(x>12.5),int(z>41.0))
            part=sectors.setdefault(key,Surface())
            off=len(part.verts);part.verts.extend(coordinates)
            part.faces.append(tuple(range(off,off+len(face))))
            part.uvs.extend(layer.uvs[j] for j in face)
            part.colors.append(layer.colors[i]);part.smooth.append(layer.smooth[i])
        for key,part in sectors.items():
            part.object(name+"_Patch"+str(key[0])+str(key[1]),mat,result,source)
    result['sourceSet']='coastal redwood hollow';result['publicTread']='survey-redwood-hollow.mjs'
    return result

bark=tex("Hollow · coast redwood fibrous bark",textures/'old-growth-bark.png',maps/'mobile/redwood-bark/normal.webp',.74)
needle=tex("Hollow · fine pinnate redwood shoots",textures/'coastal-limb.png',masked=True)
duff=tex("Hollow · litter and bracken",maps/'forest-duff/color.webp',maps/'mobile/forest-duff/normal.webp',.54)
tread=tex("Hollow · worn mineral earth",textures/'mineral-tread.png',maps/'mobile/wild-trail/normal.webp',.40)
stone=tex("Hollow · coastal serpentine with lichen",maps/'out-there-33/color.webp',maps/'mobile/out-there-33/normal.webp',.52)
fern=tex("Hollow · sword fern pinnae",textures/'sword-frond.png',masked=True)
palette=material('Hollow · local ground vegetation')
stems,limbs,needles,fronds,botany,litter,soil,stones,timber= [Surface() for _ in range(9)]
# Heights, diameter and upper profile differ with age and exposure. The principal bole
# occupies the original hero tree's root seat so a visitor can keep using its existing stop.
planned=[(16.3005,41.6698,1.28,24.6),(12.5,42.0,.41,15.2),(21.6,42.7,.86,20.8),(19.6,39.45,.40,15.6),
         (26.8,41.4,.74,24.8),(24.2,47.0,.55,20.4),(27,48,.34,15.5),(7.8,34.6,.46,20.6),
         (12.8,46.8,.51,18.6),(3.1,46.6,.72,22.2),(1.3,42.4,.49,18.8),(3.3,34.2,.48,18.1),
         (-1.5,47.2,.98,27.2),(-4.4,43.6,.56,18.8),(19.6,47.5,.47,18.3),(6.3,53,.60,18.9),
         (22.7,54.1,.74,23.6),(28.3,53.5,.38,16.4),(25.6,37.1,.42,18.9),(21.9,36.6,.32,15.2),
         (22.7,31.9,.53,19.3),(12.3,33.4,.31,14.5),(2.3,37.4,.40,18.7)]
trees=[]
for x,z,r,h in planned:
    if not free(x,z,r*1.15):
        candidates=[(x+i*.38,z+j*.38) for i in range(-4,5) for j in range(-4,5)]
        usable=[(a,b) for a,b in candidates if free(a,b,r*1.15) and math.hypot(x-a,z-b)<1.25]
        if not usable:continue
        ox,oz=x,z;x,z=min(usable,key=lambda p:math.hypot(p[0]-ox,p[1]-oz))
    trees.append((x,z,r,h))

def bough(start,axis,side,length,width,dip,tilt,tint):
    # Fold two hemi-fans over the rachis, with a shallow bow, a drooping fringe
    # and varied roll. Three sections show the feathered silhouette when seen from below.
    rows=[]
    for t,shape in [(0,.43),(.39,.94),(.73,1.),(1,.66)]:
        c=start+axis*length*t+v(0,dip*math.sin(math.pi*t)+length*.16*t*t,0)
        l=c-side*width*shape+v(0,-width*.28+tilt*width,0)
        r=c+side*width*shape+v(0,-width*.31-tilt*width,0)
        rows.append((l,c,r,t))
    for a,b in zip(rows,rows[1:]):
        for j in range(2):
            needles.face([a[j],a[j+1],b[j+1],b[j]],tint,[(a[3],j*.5),(a[3],(j+1)*.5),(b[3],(j+1)*.5),(b[3],j*.5)])

for idx,(x,z,r,h) in enumerate(trees):
    pr=random.Random(32000+idx);g=ground(x,z);phase=pr.random()*math.tau
    root=v(x,g,z);wind=v(math.cos(phase),0,math.sin(phase))
    def axis(y):
        t=max(0,y/h)
        return root+v(0,y,0)+wind*(h*.041*t*t)+v(math.sin(t*4.1),0,math.sin(t*3.3))*(r*.34*t)
    # Uneven buttress fans, deeply grooved root collar and closely set vertical bark flutes.
    grooves=pr.randrange(6,9);ringN=42 if r>.79 else 24
    rings=[]
    for y,wr,flare in [(-.20,1.11,.36),(.05,1.13,.49),(.31,1.09,.40),(.68,1.04,.28),(1.16,.98,.18),(1.84,.94,.10),(3.1,.865,.045),(h*.35,.72,0),(h*.58,.53,0),(h*.78,.35,0),(h*.925,.155,0),(h,.017,0)]:
        ring=[]
        for j in range(ringN):
            a=phase+j/ringN*math.tau
            ridges=.045*math.cos(a*11+.042*y)+.04*math.sin(a*5+.06*y)
            spread=(max(0,math.cos(grooves*a+.2*math.sin(a*3)))**3)
            delta=math.atan2(math.sin(a+2.73),math.cos(a+2.73))
            arch=max(0,1-(delta/.53)**2-(max(0,y)/1.98)**1.8) if idx==0 else 0
            dist=r*(wr+flare*spread+ridges*wr-.56*arch)
            pos=axis(y)+v(math.cos(a)*dist,0,math.sin(a)*dist)
            if y<.31:pos.y=ground(pos.x,pos.z)+y
            ring.append(pos)
        rings.append((ring,y))
    for (a,ya),(b,yb) in zip(rings,rings[1:]):
        for j in range(ringN):
            k=(j+1)%ringN
            uc=math.tau*r/.74
            angle=phase+(j+.5)/ringN*math.tau
            delta=math.atan2(math.sin(angle+2.73),math.cos(angle+2.73))
            depth=max(0,1-(delta/.53)**2-(max(0,(ya+yb)*.5)/1.98)**1.8) if idx==0 else 0
            base_ao=1-.24*math.exp(-max(0,ya)*.7)
            col=rgb("EEE7DF",base_ao*(1-.69*depth)*(.92+.11*math.cos(angle*5+phase)))
            stems.face([a[k],a[j],b[j],b[k]],col,[((j+1)*uc/ringN,ya/.91),(j*uc/ringN,ya/.91),(j*uc/ringN,yb/.91),((j+1)*uc/ringN,yb/.91)],smooth=True)
    for j in range(grooves):
        a=phase+j*math.tau/grooves;forward=v(math.cos(a),0,math.sin(a));side=v(-forward.z,0,forward.x)
        reach=min(r*pr.uniform(1.8,2.35),max(r,gap(x,z)-.23))
        # Rounded, tapering surface roots lie partly below grade. Their inner ends enter the
        # living root collar. A second shallow lobe continues the buttress onto the duff.
        if idx==0 and abs(math.atan2(math.sin(a+2.73),math.cos(a+2.73)))<.47:continue
        rows=[]
        for t,w,ht in [(0,.45,.67),(.23,.43,.54),(.46,.37,.35),(.70,.28,.19),(.89,.15,.09),(1,.035,.018)]:
            center=root+forward*(r*.66+(reach-r*.66)*t)+side*(r*.13*math.sin(t*math.pi+phase)*t)
            cross=[]
            for k in range(7):
                ang=math.pi*k/6
                p=center+side*(math.cos(ang)*r*w)
                p.y=ground(p.x,p.z)-.045+math.sin(ang)**.77*r*ht
                cross.append(p)
            rows.append((t,cross))
        for (t,A),(tt,B) in zip(rows,rows[1:]):
            for k in range(6):
                pts=[A[k],B[k],B[k+1],A[k+1]]
                light=.69+.17*math.sin((k+.5)*math.pi/6)
                stems.face(pts,rgb("E5DCCD",light),[(k/6,t*reach/.8),(k/6,tt*reach/.8),((k+1)/6,tt*reach/.8),((k+1)/6,t*reach/.8)],smooth=True)
    # Large lower limbs are shed in shade; bare elbows break the silhouette below the first live whorl.
    for j in range(pr.randint(3,5)):
        a=phase+j*2.39;y=h*(.15+.058*j+pr.random()*.047);rad=v(math.cos(a),0,math.sin(a));start=axis(y)+rad*r*.59
        length=r*pr.uniform(1.1,2.6);mid=start+rad*length*.55+v(0,.2,0);end=start+rad*length+v(0,pr.uniform(-.12,.5),0)
        limbs.tube([start,mid,end],[r*.21,r*.13,.035],"DFCCB2",7,1.)
    crownRadius=h*(.19+.025*pr.random())
    count=29 if idx<8 else 19
    live=pr.uniform(.31,.48)
    for j in range(count):
        f=j/(count-1);t=live+(1-live)*f*.993
        a=phase+j*2.39996+pr.uniform(-.31,.31)
        radial=v(math.cos(a),0,math.sin(a));side=v(-radial.z,0,radial.x)
        length=crownRadius*(.18+.88*(1-f)**.62)*pr.uniform(.78,1.20)
        c=axis(h*t);elbow=c+radial*length*.51+v(0,-length*.12,0);end=c+radial*length+v(0,length*.09,0)
        limbs.tube([c,elbow,end],[r*(.12*(1-f)+.016),r*(.054*(1-f)+.012),.017],"D2BA97",5,1, caps=False)
        for k in [-1,1]:
            arm=(radial*.81+side*k*.56).normalized();wing=v(-arm.z,0,arm.x)
            start=c.lerp(elbow,pr.uniform(.40,.72))
            bough(start,arm,wing,length*.93,length*.265,-length*.12,pr.uniform(-.27,.31),pr.choice(["9AAE95","B6C5A1","A5BA9D","C3CAAB"]))
            if idx<4:bough(elbow+radial*length*.09,(radial*.98+side*k*.21).normalized(),side,length*.67,length*.16,-length*.075,.12*k,"B7C7A1")
        bough(elbow,radial,side,length*.76,length*.23,-length*.05,.13,"C2CBAE")

# The shade-tolerant second generation fills the vertical gap below the mature crowns.
# Bases are tested against all road widths; the openings between thickets retain a view of the bay.
regrowth=[(-5.5,43.1,7.5),(-3.3,44.6,5.1),(-2.2,49.2,7.1),(-1.2,42.6,6.1),
          (1.5,48.7,6.7),(-1.4,45.2,4.0),(4.3,49.8,6.3),(8.1,49.6,4.0),
          (10.9,50.6,7.3),(7.6,47.8,5.28),(15.1,51.2,5.4),(9.9,52.5,5.4),
          (24.6,43.9,7.5),(27.4,40.3,6.48),(21.4,38.5,3.7),(21.8,44.8,5.2),
          (25.8,37.4,5.9),(23.2,49.0,4.2),(20.4,49.7,6.8),(27.2,48.1,6.8),
          (22.9,36.8,5.7),(3.6,47.8,2.4),(-4.3,46.7,3.62)]
thicket_wood=Surface()
for i,(x,z,h) in enumerate(regrowth):
    if not free(x,z,.30):continue
    base=v(x,ground(x,z),z);pr=random.Random(1772+i)
    push=v(pr.uniform(-.45,.45),0,pr.uniform(-.35,.35))
    tr=lambda t:base+push*(t*t)+v(0,t*h,0)
    thicket_wood.tube([tr(t) for t in [-.006,.1,.34,.61,.83,1]],[h*k for k in [.034,.025,.020,.013,.006,.001]],'B4A68F',8,.72,caps=False)
    count=26
    for j in range(count):
        f=j/count;t=.14+f*.855;ang=i+j*2.399+pr.uniform(-.28,.28)
        dr=v(math.cos(ang),0,math.sin(ang));cross=v(-dr.z,0,dr.x)
        leg=h*(.13+.135*math.sin(math.pi*t)**.65)*(1-.83*t)*pr.uniform(.89,1.18)
        origin=tr(t)
        if origin.y<base.y+2.5 and not free(x,z,leg*1.4):continue
        # Long, drooping juvenile boughs contrast with the level shelves of the old crowns.
        for sign in [-1,1]:
            out=(dr+cross*.34*sign).normalized()
            bough(origin,out,v(-out.z,0,out.x),leg,leg*.31,-leg*.24,sign*.24,pr.choice(['8CAC8F','9AB79A','A1BA9C','A0B492']))
publish(thicket_wood,'Hollow_YoungRedwoodStems',bark,'original 24 expansion 29')

publish(stems,'Hollow_Redwood_BolesAndButtresses',bark,'original 24, 32; expansion 29')
publish(limbs,'Hollow_ShedLimbsAndUpperForks',bark,'original 24, 35')
publish(needles,'Hollow_HighCanopyFineNeedles',needle,'supplement coast-redwood-sprays; original 24')
# Fit the forest floor to the exact native triangles, including their shoreline creases.
def under_light(x,z):
    # Baked local ambient shade from old-growth collars with irregular small gaps in the branches.
    shadow=sum(.22*math.exp(-((x-tx)**2+(z-tz)**2)/(6.4*r+3)) for tx,tz,r,h in trees)
    flecks=max(0,math.sin(x*1.47+math.sin(z*1.7))*math.cos(z*1.21+math.sin(x*.97)))**3
    return min(1.12,max(.19,.76-shadow*2.12+flecks*.41))
spring=next(s for s in json.loads((HERE/'outthere-fieldwork-layout.json').read_text())['sites'] if s['id']=='seep')
def duff_coverage(p):
    fringe=max(0,min(1,(1.01-extent(p.x,p.z))/.14))
    to_spring=math.hypot(p.x-spring['x'],p.z-spring['z'])
    bank=max(0,min(1,(to_spring-2.0)/2.5))
    waterline=max(0,min(1,(p.y-3.94)/.28))
    return fringe*bank*waterline
def floor_uv(p):
    return ((p.x+.09*math.sin(p.z*.57))/1.06,(p.z+.08*math.sin(p.x*.92))/1.06)
def floor_face(a,b,c):
    center=(a+b+c)/3
    if max((a-b).length,(a-c).length,(b-c).length)>1.45:
        ab=(a+b)/2;ac=(a+c)/2;bc=(b+c)/2
        for tri in ((a,ab,ac),(ab,b,bc),(ac,bc,c),(ab,bc,ac)):floor_face(*tri)
    elif max(duff_coverage(p) for p in (a,b,c))>.008:
        pts=[p+v(0,.012,0) for p in (a,b,c)]
        soil.face(pts,rgb("F8F0E5",under_light(center.x,center.z)),[floor_uv(p) for p in pts],smooth=True)
for face in S['terrainFaces']:
    floor_face(*(v(*p) for p in face))
for face in S['trailFaces']:
    p=[v(x,y+.013,z) for x,y,z in face];cx=sum(i.x for i in p)/3;cz=sum(i.z for i in p)/3
    if extent(cx,cz)>.93:continue
    litter.face(p,rgb("FFF3DF",max(.74,under_light(cx,cz))*(1+.10*math.sin(cx*1.39+cz*.79))),[(i.x/1.31,i.z/1.31) for i in p],smooth=True)
forest_floor=publish(soil,'Hollow_ContinuousNeedleLitter',duff,'original 29, expansion 26')
for obj in ([forest_floor] if forest_floor.type=='MESH' else forest_floor.children):
    colors=obj.data.color_attributes.active_color
    for loop in obj.data.loops:
        x,minus_z,y=obj.data.vertices[loop.vertex_index].co
        color=colors.data[loop.index]
        color.color=(*color.color[:3],duff_coverage(v(x,y-.012,-minus_z)))
publish(litter,'Hollow_CompactedMineralTread',tread,'original 30')
# Bank up the road along its *actual decoded boundary*; the foot surface does not change.
# Weld coincident edge positions across adjacent native triangles before classifying the margins.
from collections import defaultdict
boundary=defaultdict(list)
for points in S['trailFaces']:
    a,b,c=[v(*p) for p in points]
    for l,r,o in [(a,b,c),(b,c,a),(c,a,b)]:
        key=tuple(sorted([tuple(round(n,2) for n in l),tuple(round(n,2) for n in r)]))
        boundary[key].append((l,r,o))
shoulder=Surface()
for candidates in boundary.values():
    if len(candidates)!=1:continue
    a,b,inner=candidates[0];mid=(a+b)*.5
    if extent(mid.x,mid.z)>.91 or math.hypot(a.x-b.x,a.z-b.z)>3.9:continue
    dx=b.x-a.x;dz=b.z-a.z
    if dx*dx+dz*dz<.001:continue
    away=v(-dz,0,dx).normalized()
    if away.dot(inner-mid)>0:away=-away
    # Ignore interior seams in the source triangulation; real trail boundaries have
    # an outside point on unpaved ground, while internal seams have earth on both sides.
    if gap(mid.x+away.x*.48,mid.z+away.z*.48)<.06:continue
    rows=[]
    for pt in (a,b):
        reach=.46+.22*math.sin(pt.x*1.21+pt.z*.34)+.12*math.cos(pt.z*1.45)
        # Low edge folds, gravel pockets and litter describe the walked centre with irregular margins.
        brim=pt.copy();brim.y+=.013
        ridge=pt+away*(reach*.34);ridge.y=pt.y-.035
        lip=pt+away*reach;lip.y=ground(lip.x,lip.z)+.053
        fringe=pt+away*(reach+.17);fringe.y=ground(fringe.x,fringe.z)+.010
        rows.append([brim,ridge,lip,fringe])
    for k in range(3):
        pts=[rows[0][k],rows[0][k+1],rows[1][k+1],rows[1][k]]
        shade=1.00-.13*k
        shoulder.face(pts,rgb("E7D9C2",max(.65,under_light(mid.x,mid.z))*shade),[(n.x/1.31,n.z/1.31) for n in pts],smooth=True)
publish(shoulder,'Hollow_GradedEarthShoulders',tread,'original 24,30; expansion 29')

# Windfalls and stone settle into the slope; cross-sections stay clear of the travel corridor.
def stone_form(x,z,rx,rz,height):
    base=ground(x,z);phase=rng.random()*math.tau;n=9;levels=[]
    for f,y in [(.83,-.14),(1,.20),(.80,.64),(.38,1.)]:
        ring=[]
        for j in range(n):
            a=phase+j/n*math.tau
            k=1+.14*math.sin(a*3+phase)+.09*math.sin(a*5+.52)
            ring.append(v(x+rx*math.cos(a)*f*k,base+height*(y+.11*math.sin(a*3))-.04,z+rz*math.sin(a)*f*k))
        levels.append(ring)
    def wrap(q):return (q.x*1.42+q.y*.31,q.z*1.4+q.y*.65)
    for a,b in zip(levels,levels[1:]):
        for j in range(n):
            k=(j+1)%n;pts=[a[k],a[j],b[j],b[k]]
            stones.face(pts,'E5E8D0',[wrap(q) for q in pts],smooth=True)
    stones.face(levels[-1][::-1],'D5DCC5',[wrap(q) for q in levels[-1][::-1]],smooth=True)
for j in range(44):
    x=rng.uniform(-1.8,29);z=rng.uniform(31,52);size=rng.uniform(.22,.65)
    if free(x,z,size*1.12) and extent(x,z)<.9 and gap(x,z)>size*1.1:stone_form(x,z,size,size*rng.uniform(.48,.89),size*rng.uniform(.34,.78))
publish(stones,'Hollow_LichenBoulders',stone,'original 33; expansion 22,29')
for j in range(7):
    x,z=rng.uniform(10.8,25),rng.uniform(39,49);a=rng.random()*math.tau;length=rng.uniform(1.35,3.05);r=rng.uniform(.085,.21)
    q=[]
    for t in [0,.26,.61,1]:
        xx=x+math.cos(a)*length*t;zz=z+math.sin(a)*length*t+.15*math.sin(t*math.pi)
        q.append(v(xx,ground(xx,zz)+r*.61,zz))
    if not all(free(p.x,p.z,r+.19) for p in q):continue
    timber.tube(q,[r,r*.94,r*.79,r*.57],'C2BA9C',9,.74,.31,.19)
    for u in [.12,.62]:
        b=q[0].lerp(q[-1],u);tip=b+v(-math.sin(a)*.29,.18,math.cos(a)*.23)
        timber.tube([b,tip],[r*.31,.024],'E3D1A9',5,.74)
publish(timber,'Hollow_DownedLimbwood',bark,'original 38; expansion 09,16')

def crown(x,z,rad,seed):
    fr=random.Random(seed);origin=v(x,ground(x,z)+.04,z);phi=fr.random()*math.tau
    count=fr.randrange(8,13)
    for n in range(count):
        az=phi+n*2.39996+fr.uniform(-.23,.23);dr=v(math.cos(az),0,math.sin(az));side=v(-dr.z,0,dr.x)
        width=rad*fr.uniform(.12,.21);length=rad*fr.uniform(.60,1.12)
        high=rad*fr.uniform(.53,.96);roll=fr.uniform(-.31,.31);bend=fr.uniform(-.17,.17)
        old=n==count-1 and seed%3==0
        if old:high*=.39
        col=fr.choice(["C8C8A2","CDD5AE","DBCE9C"]) if old else fr.choice(["A0BCA3","ACCCAA","C8CC92","B3CA8F","DDE3AD"])
        def point(t):
            return origin+dr*(length*(.025+t**1.28)) + side*(bend*length*t*t) + v(0,high*(math.sin(math.pi*.84*t)*.83+.30*t),0)
        rows=[]
        for t in [0,.10,.31,.56,.79,1]:
            p=point(t);w=width*(.37+.69*math.sin(math.pi*t)**.72)
            edge=side*w;edge.y=w*roll
            l=p-edge-v(0,w*.29,0);r=p+edge-v(0,w*.19,0);rows.append((l,p,r,t))
        for a,b in zip(rows,rows[1:]):
            for k in range(2):
                fronds.face([a[k],a[k+1],b[k+1],b[k]],col,[(k*.5,a[3]),((k+1)*.5,a[3]),((k+1)*.5,b[3]),(k*.5,b[3])])
    if rad>.71 and seed%3==0:
        # Young croziers rise through older trailing leaflets, with a curled expanding tip.
        for j in range(2):
            a=phi+j*2.7;dr=v(math.cos(a),0,math.sin(a));b=origin+dr*.05
            top=b+dr*.14+v(0,rad*.63,0);rr=rad*.07
            path=[b,b+dr*.11+v(0,rad*.29,0),top]
            for k in range(1,12):
                ang=math.pi*(k/11*1.55);r=rr*(1-k/14)
                path.append(top+dr*(rr-r*math.cos(ang))+v(0,r*math.sin(ang),0))
            botany.tube(path,[.011,.011,.013]+[.015-.00065*k for k in range(11)],'8DAD66',5,caps=False)
# Several attached plants form drifts, with bare ground between bed outlines and
# ample clearance around the hands, frog specimen, moving visitor and resident faces.
beds=[(13.05,42.25),(15.60,40.40),(18.1,43.3),(13.10,38.65),(10.48,42.93),(8.55,38.05),
      (8.89,36.28),(14.95,43.61),(21.2,39.0),(20.7,46.3),(24.7,41.5),(21.3,34.4),
      (6.91,35.3),(5.3,34.6),(2.8,36.0),(19.1,46.5),(2.5,45.2),(13.7,47.4),
      (24.5,49.8),(1.2,36.3),(13.4,34.6),(27,40.3),(8.1,49.3),(-.1,47.2),(8.4,43.3)]
centres=[]
for bi,(bx,bz) in enumerate(beds):
    for j in range(9):
        rad=rng.uniform(.40,.94) if j else rng.uniform(.96,1.27)
        x=bx+(rng.uniform(-2.1,2.1) if j else 0);z=bz+(rng.uniform(-1.65,1.65) if j else 0)
        if not free(x,z,rad*1.04) or gap(x,z)<rad*1.09:continue
        if min((math.hypot(x-a,z-b)-r for a,b,r,h in trees),default=1)<rad*.34:continue
        if min((math.hypot(x-a,z-b)-r*.48 for a,b,r in centres),default=1)<rad*.58:continue
        # Give the banana slug, native study camera, and storm approach a complete sightline.
        if math.hypot(x-14.14,z-40.47)<1.14 or math.hypot(x-10.79,z-35.07)<1.43:continue
        centres.append((x,z,rad));crown(x,z,rad,598+bi*101+j)
publish(fronds,'Hollow_SwordFernBeds',fern,'original 24,36; expansion 26,29')
# Redwood sorrel makes low, heart-shaped trifoliate leaves with a folded centre vein.
for j in range(175):
    x=rng.uniform(5.6,22);z=rng.uniform(34,46)
    if not free(x,z,.19) or gap(x,z)<.23:continue
    if math.hypot(x-14.15,z-40.47)<.60:continue
    origin=v(x,ground(x,z)+.045,z)
    for u in range(4):
        theta=rng.random()*math.tau;stem=origin+v(math.cos(theta)*.08,.11+rng.random()*.12,math.sin(theta)*.08)
        botany.face([origin-v(.002,0,0),origin+v(.002,0,0),stem],"79874F")
        span=rng.uniform(.041,.082)
        for k in range(3):
            a=theta+k*math.tau/3;dr=v(math.cos(a),0,math.sin(a));side=v(-dr.z,0,dr.x)
            mid=stem+dr*span*.74+v(0,.018,0);tip=stem+dr*span*1.08+v(0,.004,0)
            for sign in [-1,1]:
                rim=mid+side*span*.51*sign;leaf=tip+side*span*.17*sign
                botany.face([stem,rim,leaf,mid],rng.choice(['769459','5D8152','819A62','557A51']))
publish(botany,'Hollow_CroziersAndRedwoodSorrel',palette,'original 29,36; expansion 26')
# These front-row sword ferns have separate folded pinnae. Their silhouette remains serrated
# from either direction on the walking route. The lighter frond tips catch gaps in the canopy.
sword=Surface()
specimens=[(14.16,38.80,1.14),(13.63,42.78,1.07),(17.13,40.04,1.27),(15.31,42.94,.98),
           (14.58,43.1,.76),(20.68,40.29,1.13),(8.87,34.53,1.08),(6.08,35.14,1.16),
           (18.35,43.25,1.04),(11.96,41.71,.62)]
for index,(x,z,size) in enumerate(specimens):
    if gap(x,z)<size*1.18 or not free(x,z,size*1.15):continue
    seed=random.Random(94+index);base=v(x,ground(x,z)+.055,z);phase=seed.random()*math.tau
    for j in range(11):
        a=phase+j*2.39996+seed.uniform(-.15,.15);dr=v(math.cos(a),0,math.sin(a));side=v(-dr.z,0,dr.x)
        length=size*seed.uniform(.68,1.16);lift=size*seed.uniform(.68,1.13);wander=seed.uniform(-.12,.12)
        def spine(t):return base+dr*length*(.025+t**1.37)+side*length*wander*t*t+v(0,lift*(.88*math.sin(math.pi*t*.82)+.19*t),0)
        n=13;pts=[spine(i/n) for i in range(n+1)]
        # Tapered ochre midvein flows through the auricled leaflets.
        for i in range(n):
            w=.0068*size*(1-.72*i/n)
            sword.face([pts[i]-side*w,pts[i]+side*w,pts[i+1]+side*w*.91,pts[i+1]-side*w*.91],'83904B')
        tint=seed.choice([('2E5D36','3E6E39','577740'),('37683A','4E7B41','668848'),('4F733A','638444','779347'),('345E33','476D37','638346')])
        for k in range(1,15):
            for sign in (-1,1):
                t=.13+k*.054+(.010 if sign==1 else 0)
                p=spine(t)
                width=length*(.050+.124*math.sin(math.pi*t)**.67)*(1-.44*t)
                vec=(side*sign*.91+dr*(.28+.28*t))*width
                tip=p+vec+v(0,-width*.22,0)
                at=lambda f:p+vec*f+v(0,width*(math.sin(f*math.pi)*.125-.22*f),0)
                half=length*(.026+.019*math.sin(math.pi*t))*(1-.56*t)
                p0=p-dr*half*.80;p1=at(.27)-dr*half*1.22;p2=at(.57)-dr*half*.71;p3=at(.81)-dr*half*.37
                top=at(.31)+dr*half;middle=at(.64)+dr*half*.5
                # The basal ear points back up the rachis, characteristic of Polystichum.
                pEar=p+dr*half*1.39+vec*.13+v(0,.006,0)
                c=at(.43)+v(0,half*.29,0)
                sword.face([p0,p1,p3,tip,c],tint[0])
                sword.face([c,tip,top,pEar,p0],tint[1 if k<11 else 2])
publish(sword,'Hollow_ForegroundPolystichum',palette,'original 24,36; expansion 29')
# Moss hummocks occur on the cold sides of the buttresses and stones. They have a broken
# boundary lifted only a few centimetres above measured soil, avoiding visible flat cards.
mossmat=tex("Hollow · broken margins of living moss",textures/'moss-margins.png',masked=True)
moss=Surface()
patches=[]
for x,z,r,h in trees:
    for n in range(4):
        a=rng.uniform(-math.pi,math.pi);d=r*rng.uniform(.98,1.9)
        patches.append((x+math.cos(a)*d,z+math.sin(a)*d,rng.uniform(.68,1.42)))
for b in beds[:16]:
    for u in range(3):patches.append((b[0]+rng.uniform(-1.4,1.4),b[1]+rng.uniform(-1.4,1.4),rng.uniform(.42,1.44)))
for idx,(x,z,r) in enumerate(patches):
    if not free(x,z,.19) or gap(x,z)<r+.11:continue
    if math.hypot(x-14.2,z-40.46)<.57:continue
    ang=rng.uniform(0,math.tau);cs=math.cos(ang);sn=math.sin(ang);stretch=rng.uniform(.66,.91)
    def mp(u,vv):
        ox=(u-.5)*r*2;oz=(vv-.5)*r*2*stretch
        xx=x+ox*cs+oz*sn;zz=z-ox*sn+oz*cs
        height=ground(xx,zz)+.052+.103*max(0,1-((u-.5)*2)**2-((vv-.5)*2)**2)+.028*math.sin(ox*6+ang)*math.sin(oz*5+ang)
        return v(xx,height,zz)
    for i in range(5):
        for k in range(5):
            uv=[(i/5,k/5),(i/5,(k+1)/5),((i+1)/5,(k+1)/5),((i+1)/5,k/5)]
            moss.face([mp(*co) for co in uv],rgb("DFEABE",under_light(x,z)*1.22),uv,smooth=True)
publish(moss,'Hollow_MossAndLiverwortHummocks',mossmat,'expansion 22,29')

# Salal and evergreen huckleberry colonies keep the eye-level margin green.
# New leaves have a shallow central trough, rounded shoulders and an acuminate tip.
brush=Surface()
shrubs=[(-4,42.9),(-3,45.7),(-.3,47.8),(1.4,44.2),(2.2,49),(3.9,48.2),(5.3,50.6),(7.5,47.8),
       (8.6,50.2),(10.5,48.8),(13.8,50.8),(17.1,51.1),(22.8,37.6),(22.7,42.8),
       (24.3,44.3),(20.1,41.3),(18.2,44.7),(21.6,47.1),(12.9,43.4),(16.3,37.3),
       (9.0,35.3),(7.4,34.9),(11.54,43.3),(8.8,46.7)]
for idx,(sx,sz) in enumerate(shrubs):
    shrub_rng=random.Random(708+idx)
    for j in range(7):
        x=sx+shrub_rng.uniform(-1.25,1.25);z=sz+shrub_rng.uniform(-.99,.99)
        h=shrub_rng.uniform(.49,1.44)
        if not free(x,z,h*.50) or gap(x,z)<h*.65:continue
        if 3.0<x<8.2 and 35.99<z<42.7:continue
        root=v(x,ground(x,z)+.01,z)
        for m in range(4):
            az=m*2.39+idx+j;dr=v(math.cos(az),0,math.sin(az));side=v(-dr.z,0,dr.x)
            tip=root+dr*h*(.21+.15*(m%2))+v(0,h*(.64+.06*m),0)
            mid=root.lerp(tip,.48)+dr*.12
            brush.face([root-v(.0037,0,0),root+v(.0037,0,0),tip],"755B3B")
            for k in range(5):
                t=.31+.143*k;start=mid.lerp(tip,t*.93)
                a=az+k*2.399
                leafDir=v(math.cos(a),.12+.14*math.sin(a),math.sin(a)).normalized()
                lc=v(-leafDir.z,0,leafDir.x);l=shrub_rng.uniform(.083,.157)*min(1.6,h+.39)
                center=start+leafDir*l*.50;end=start+leafDir*l+v(0,-l*.19,0);center.y+=l*.052
                near=start+leafDir*l*.20;near.y+=l*.10
                leaf_colors=shrub_rng.choice([('315C40','456D45'),('416545','59784D'),('375B3C','5F7848'),('506D41','70864B')])
                for sign in (-1,1):
                    brush.face([start,center+lc*sign*l*.36,end,center],leaf_colors[sign==1])
publish(brush,'Hollow_SalalAndHuckleberry',palette,'original 24 expansion 29')

bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(blend),compress=True)
bpy.ops.export_scene.gltf(filepath=str(raw),export_format="GLB",export_extras=True,export_yup=True,export_vertex_color="ACTIVE",export_normals=True)
print('HOLLOW native trees:',trees,'fern crowns:',len(centres))
