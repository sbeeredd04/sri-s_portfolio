"""The After Hours rowing club. Modelled in metres from sill to waterline."""
from pathlib import Path
import math, sys
import bpy
from mathutils import Vector
sys.path.insert(0,str(Path(__file__).resolve().parent))
import build_home_architecture as kit
from build_home_architecture import Mesh, B, R, F, E, palette_material
kit.PALETTE.update(tar='303E42', iron='254E54', patina='548681', timber='745142',
    cedar='A36842', honey='C89563', end='D1AF81', brick='954B47', ox='683C43',
    buff='D5BF93', cream='EBDCB6', stone='A69481', wet='615F5C', light='F7CD88',
    teal='32676A', shirt='EEE1BD', stripe='365C70', skin='966247', palm='B57C5C',
    hair='433434', rust='AF5749', brass='B59757', blue='46576A', tread='AC8B6A')
bpy.ops.wm.read_factory_settings(use_empty=True)
root=E('BoatClub_Root',None,(0,0,0))
mat=palette_material('Rowing club timber, limewash and iron',.78,.06)
solid,detail,boat,work,blade,far=[Mesh() for _ in range(6)]
top=5.87
def box(m,x,y,z,w,h,d,t): B(m,(x,y,z),(w,h,d),t)
def slab(m,x0,x1,z0,z1,h,thick,t):
    box(m,(x0+x1)/2,h-thick/2,(z0+z1)/2,x1-x0,thick,z1-z0,t)
def line(m,a,b,r,t,n=7): R(m,a,b,r,t,n)
def loft(m,rows,t,n=10):
    rings=[[(x+rx*math.cos(j*math.tau/n),y,z+rz*math.sin(j*math.tau/n)) for j in range(n)] for x,y,z,rx,rz in rows]
    for a,b in zip(rings,rings[1:]):
        for k in range(n): j=(k+1)%n; F(m,[a[k],a[j],b[j],b[k]],t)
    F(m,rings[0][::-1],t); F(m,rings[-1],t)
def beam(m,a,b,w,t):
    # Square-section joinery oriented between two real joints.
    a,b=Vector(a),Vector(b);axis=(b-a).normalized()
    u=axis.cross(Vector((0,1,0)) if abs(axis.y)<.91 else Vector((1,0,0))).normalized()*w/2
    v=axis.cross(u).normalized()*w/2
    ends=[[p+su*u+sv*v for su,sv in [(-1,-1),(1,-1),(1,1),(-1,1)]] for p in (a,b)]
    F(m,ends[0][::-1],t);F(m,ends[1],t)
    for i in range(4):j=(i+1)%4;F(m,[ends[0][i],ends[0][j],ends[1][j],ends[1][i]],t)
def railing(m,a,b,fancy=False):
    a,b=Vector(a),Vector(b);n=max(1,math.ceil((b-a).length/1.24));up=Vector((0,1,0))
    beam(m,a+up*.99,b+up*.99,.08,'honey')
    beam(m,a+up*.20,b+up*.20,.043,'iron')
    for i in range(n+1):
        p=a.lerp(b,i/n);line(m,p,p+up*.97,.033,'iron',6)
        if fancy and i<n:
            q=a.lerp(b,(i+1)/n);mid=(p+q)/2
            for side in (p,q):
                line(m,side+up*.67,mid+up*.33,.018,'patina',5)
                line(m,side+up*.67,mid+up*.90,.018,'patina',5)
def arch(m,cx,z,half,spring,rise,thickness,t):
    points=[(cx+half*math.cos(j*math.pi/16),spring+rise*math.sin(j*math.pi/16),z) for j in range(17)]
    for a,b in zip(points,points[1:]):beam(m,a,b,thickness,t)
def deck_boards(m,x0,x1,z0,z1,h,pitch=.23):
    n=math.ceil((z1-z0)/pitch)
    for i in range(n):
        z=z0+(z1-z0)*(i+.5)/n
        box(m,(x1+x0)/2,h-.023,z,x1-x0,.046,(z1-z0)/n-.013,'honey' if i%6 in (2,3) else 'tread')
def hood(m,ridge,wall,xhalf,z0,z1):
    for side in (-1,1):
        x=side*xhalf
        a=[(x,wall,z0),(0,ridge,z0),(0,ridge,z1),(x,wall,z1)]
        F(m,a if side>0 else a[::-1],'iron' if side>0 else 'teal')
        F(m,[(xx,yy-.11,zz) for xx,yy,zz in a[::-1]],'tar')
        beam(m,(x,wall-.035,z0),(x,wall-.035,z1),.14,'patina')
    for z in (z0,z1):
        beam(m,(-xhalf,wall,z),(0,ridge,z),.14,'cream');beam(m,(0,ridge,z),(xhalf,wall,z),.14,'cream')
# Upper level is reached at the grade of the original tail path. Braced
# salt-weathered piling leaves a real tidal boat berth under its gallery.
slab(solid,-3.45,3.73,-3.42,2.75,top-.045,.26,'timber')
deck_boards(detail,-3.43,3.71,-3.40,2.72,top)
for z in (-2.87,-.12,2.40):
    for x in (-3.16,-1.12,1.14,3.16):
        if z<0 and abs(x)<1.5: continue
        box(solid,x,2.66,z,.31,6.28,.32,'timber')
        box(detail,x,.64,z,.33,1.03,.34,'wet')
        box(detail,x,5.30,z,.52,.25,.54,'buff')
    beam(solid,(-3.40,5.51,z),(3.40,5.51,z),.32,'timber')
    for x in (-3.14,3.14):
        sign=1 if x<0 else -1
        beam(solid,(x,3.93,z),(x+sign*1.37,5.49,z),.15,'cedar')
for x in (-3.15,3.15):
    beam(solid,(x,1.6,-2.8),(x,4.7,2.4),.17,'timber')
    beam(solid,(x,1.6,2.4),(x,4.7,-2.8),.17,'timber')
# The club front is open to the water. The roof lantern lights the oar rack.
for x in (-2.87,2.87):
    for z in (-1.26,2.04):
        box(solid,x,7.24,z,.23,2.83,.24,'ox')
        box(detail,x,6.01,z,.36,.27,.37,'cream');box(detail,x,8.44,z,.43,.28,.42,'buff')
    # The back half is sheltered; the water side remains an open colonnade.
    box(solid,x,7.12,1.17,.16,2.44,1.86,'brick')
    for i in range(11):
        box(detail,x,6.03+i*.215,1.16,.195,.043,1.84,'rust')
box(solid,-1.57,7.17,2.18,2.70,2.59,.14,'brick')
box(solid,2.37,7.17,2.18,1.03,2.59,.14,'brick')
for x0,x1 in ((-2.9,-.22),(1.85,2.89)):
    for i in range(11):box(detail,(x0+x1)/2,6.04+i*.22,2.251,x1-x0,.030,.038,'rust')
for x in (-.24,1.84):box(solid,x,7.17,2.20,.14,2.63,.19,'cream')
box(solid,.80,8.51,2.21,2.23,.19,.22,'cream')
hood(solid,10.87,8.66,3.36,-1.91,2.76)
# Pitched gable of original radial timberwork. Negative spaces remain open.
for z in (-1.59,2.51):
    box(solid,0,8.62,z,6.13,.18,.16,'cream')
    for x in (-2.7,-1.82,-.91,0,.91,1.82,2.7):
        y=10.64-abs(x)*.655
        beam(detail,(0,8.66,z),(x,y,z),.077,'buff')
    arch(detail,0,z-.02,2.77,7.67,.84,.115,'cream')
    for x in (-2.83,2.83):
        for dz in (0,.04):
            beam(detail,(x,7.78,z+dz),(x*.77,8.56,z+dz),.093,'buff')
for z in [-1.75,-1.15,-.55,.05,.65,1.25,1.85,2.45]:
    for d in (-1,1):beam(detail,(0,10.91,z),(d*3.29,8.70,z),.041,'patina')
for x in (-.52,.52):box(solid,x,10.76,.74,.13,.85,1.59,'iron')
for z in (-.03,1.51):
    box(solid,0,10.74,z,1.10,.81,.12,'tar')
    for i in range(4):box(detail,0,10.48+i*.156,z-.025,1.0,.073,.16,'patina')
for x in (-.58,.58):
    for i in range(4):box(detail,x,10.49+i*.156,.74,.13,.069,1.44,'patina')
hood(solid,11.70,11.06,.77,-.20,1.69)
for z in (-1.92,2.76):
    loft(detail,[(0,10.64,z,.074,.074),(0,11.06,z,.10,.10),(0,11.26,z,.015,.016)],'brass',8)
# Rack of numbered-by-colour club sweeps, with separate blades and collars.
for i in range(5):
    x=-2.50+i*.43
    line(detail,(x,6.10,2.39),(x+.25,8.17,2.39),.027,'honey')
    F(detail,[(x+.16,7.81,2.39),(x+.03,8.26,2.39),(x+.22,8.48,2.39),(x+.39,8.23,2.39),(x+.26,7.81,2.39)],'cream' if i%2 else 'teal')
    line(detail,(x+.205,7.865,2.395),(x+.211,7.915,2.395),.033,'brass',8)
    for y in (6.46,7.57):
        box(detail,x+(y-6.1)*.12,y,2.42,.12,.035,.11,'iron')
for y in (6.46,7.57):
    box(detail,-1.46,y,2.30,2.53,.085,.070,'cedar')
# Route from the established ridge tread into the rear door. The end cap
# deliberately stops inside the main tread, leaving its entire width free.
entrance=[(.80,top,2.64),(.80,top,4.16),(-1.66,5.83,6.04),(-4.34,5.74,8.31)]
def boardwalk(m,points,width):
    banks=[]
    for i,(x,y,z) in enumerate(points):
        a=Vector((points[max(0,i-1)][0],points[max(0,i-1)][2]))
        b=Vector((points[min(len(points)-1,i+1)][0],points[min(len(points)-1,i+1)][2]))
        t=(b-a).normalized();n=Vector((-t.y,t.x))*width/2
        banks.append([(x+n.x,y,z+n.y),(x-n.x,y,z-n.y)])
    for i,(a,b) in enumerate(zip(banks,banks[1:])):
        F(m,[a[0],a[1],b[1],b[0]],'tread')
        for side in (0,1):
            start,end=Vector(a[side]),Vector(b[side])
            beam(m,start-Vector((0,.13,0)),end-Vector((0,.13,0)),.20,'timber')
            # Rail ends before the through lane at the join.
            railing(detail,start,end if i<2 else end.lerp(start,.40))
        c=(Vector(a[0])+Vector(a[1]))/2
        if i:box(solid,c.x,c.y-1.52,c.z,.29,3,.29,'stone')
boardwalk(solid,entrance,1.83)
# Switchback gallery stair: two flights share a 2.85 m landing. Their
# outer rails continue into the promenade; the lower private berth is open.
for x0,x1 in [(-3.4,2.29)]:railing(detail,(x0,top,-3.33),(x1,top,-3.33),True)
railing(detail,(-3.35,top,-3.36),(-3.35,top,2.54),True)
railing(detail,(3.70,top,-2.80),(3.70,top,2.55),True)
slab(solid,2.26,3.73,-5.06,-3.36,top,.23,'cedar')
railing(detail,(3.70,top,-5.02),(3.70,top,-3.34))
riser=(top-.47)/28
for flight,(start,direction,z,y) in enumerate([(2.26,-1,-4.35,top),(-1.52,1,-5.98,top-14*riser)]):
    for k in range(14):
        stepY=y-riser*(k+1);x=start+direction*(k+.5)*.27
        box(solid,x,stepY-.098,z,.276,.195,1.39,'tread')
        box(detail,x-direction*.115,stepY-.035,z,.04,.075,1.395,'buff')
    for side in (-1,1):
        a=(start,y-.04,z+side*.69);b=(start+direction*3.78,y-14*riser-.04,z+side*.69)
        beam(solid,(a[0],a[1]-.21,a[2]),(b[0],b[1]-.21,b[2]),.19,'timber')
        railing(detail,a,b)
slab(solid,-2.93,-1.51,-6.70,-3.64,top-14*riser,.22,'tread')
railing(detail,(-2.89,top-14*riser,-6.65),(-2.89,top-14*riser,-3.67))
for z in (-3.665,-6.67):
    box(solid,-2.79,1.35,z,.23,3.65,.23,'wet')
    railing(detail,(-2.91,top-14*riser,z),(-1.52,top-14*riser,z))
slab(solid,2.24,4.0,-10.24,-5.20,.47,.28,'tar')
deck_boards(detail,2.24,4.0,-10.24,-5.20,.47)
for z in (-9.89,-6.04):
    line(solid,(3.95,-.68,z),(3.95,1.55,z),.12,'wet',10)
    line(detail,(3.95,1.44,z),(3.95,1.62,z),.13,'buff',10)
    box(detail,3.95,.43,z,.34,.16,.35,'iron')
# A true double-ended clinker hull. The bottom follows a rocker curve;
# all five shell courses carry a projecting lap above their joint.
cx,cz=.42,-7.91
stations=[(-2.21,.01,.51),(-1.94,.23,.42),(-1.45,.54,.30),(-.77,.70,.22),(0,.74,.21),(.85,.68,.23),(1.55,.49,.31),(2.02,.20,.45),(2.20,.015,.54)]
for sign in (-1,1):
    hull=[]
    for k in range(6):
        q=k/5
        hull.append([(cx+sign*(.06+(width-.06)*math.sin(q*1.32)) if width>.10 else cx+sign*width,
                    -.32+.73*q+lift*.37+.12*(1-q)*(abs(z)/2.2)**2,cz+z) for z,width,lift in stations])
    for k,(a,b) in enumerate(zip(hull,hull[1:])):
        for j in range(len(a)-1):
            F(boat,[a[j],a[j+1],b[j+1],b[j]],('tar','rust','cedar','honey','cream')[k])
            if k>1:beam(boat,b[j],b[j+1],.032,'honey' if k==4 else 'cedar')
    for a,b in zip(hull[-1],hull[-1][1:]):beam(boat,a,b,.055,'iron')
    for j in range(1,len(stations)-1):
        for k in range(5):beam(boat,hull[k][j],hull[k+1][j],.045,'honey')
for z,w in [(-.78,1.20),(.23,1.36),(1.03,1.06)]:box(boat,cx,.40,cz+z,w,.073,.23,'honey')
for x in (cx-.17,cx+.17):box(boat,x,-.04,cz,.14,.055,3.18,'tread')
# Two fixed painters secure the practice skiff while the visitor turns
# the blade on its round loom. The boat stays clear of both steps and dock.
for z,p in [(-10.1,-9.72),(-5.72,-6.15)]:
    line(detail,(cx,.54,z),(1.43,.38,(z+p)/2),( .014),'buff')
    line(detail,(1.43,.38,(z+p)/2),(2.42,.58,p),.014,'buff')
    box(detail,2.42,.53,p,.21,.055,.068,'iron')
def limb(m,pts,radii,t,n=8):
    for a,b,r in zip(pts,pts[1:],radii):line(m,a,b,r,t,n)
# Athlete on the middle thwart: bent knees clear the hull. Grip and
# forearms meet the sweep's fixed centreline in both blade positions.
for s in (-1,1):
    x=cx+s*.17
    limb(work,[(x,.50,cz+.20),(x,.45,cz-.26),(x,.13,cz-.55)],[.11,.078],'blue')
    box(work,x,.122,cz-.60,.15,.097,.27,'tar')
loft(work,[(cx,.45,cz+.21,.21,.15),(cx,.62,cz+.22,.24,.17),(cx,.87,cz+.19,.22,.15),(cx,1.00,cz+.12,.275,.14),(cx,1.07,cz+.10,.16,.10)],'shirt',14)
for y in (.73,.82,.90):
    loft(work,[(cx,y,cz+.19,.231,.16),(cx,y+.031,cz+.183,.23,.16)],'stripe',14)
loft(work,[(cx,1.03,cz+.10,.082,.077),(cx,1.14,cz+.07,.096,.10),(cx,1.26,cz+.03,.135,.13),(cx,1.39,cz+.05,.126,.111),(cx,1.44,cz+.073,.09,.08)],'skin',12)
loft(work,[(cx,1.34,cz+.075,.13,.108),(cx,1.40,cz+.07,.147,.132),(cx-.02,1.49,cz+.093,.12,.097),(cx-.044,1.515,cz+.10,.056,.048)],'stripe',12)
box(work,cx,1.39,cz-.045,.232,.025,.11,'blue')
for s in (-1,1):
    box(work,cx+s*.055,1.295,cz-.083,.034,.017,.013,'hair')
    box(work,cx+s*.058,1.324,cz-.082,.046,.010,.012,'hair')
loft(work,[(cx,1.23,cz-.061,.038,.038),(cx-.008,1.255,cz-.088,.028,.041),(cx,1.279,cz-.075,.021,.025)],'palm',8)
box(work,cx+.009,1.194,cz-.061,.06,.012,.012,'hair')
for s,grip in [(-1,cx-.05),(1,cx+.29)]:
    shoulder=(cx+s*.231,.966,cz+.125);elbow=(cx+s*.29,.752,cz-.11);wrist=(grip,.775,cz-.37)
    limb(work,[shoulder,elbow],[.082],'shirt')
    limb(work,[elbow,wrist],[.056],'skin')
    loft(work,[(grip,.737,cz-.38,.06,.046),(grip,.78,cz-.38,.071,.050),(grip,.805,cz-.36,.048,.03)],'palm',9)
# Local origin lies on the oarlock, on the same axis as both hands.
pin=(cx-.72,.765,cz-.38)
for x in (pin[0]-.039,pin[0]+.039):line(boat,(x,.43,pin[2]),(x,.80,pin[2]),.020,'brass',8)
line(blade,(-2.37,0,0),(1.17,0,0),.033,'honey',10)
line(blade,(-.09,0,0),(.09,0,0),.045,'iron',10)
for x in (.58, .91):line(blade,(x,0,0),(x+.18,0,0),.04,'cedar',9)
rows=[(-1.78,.045),(-1.99,.087),(-2.30,.135),(-2.59,.170),(-2.70,.110)]
for (a,u),(b,v) in zip(rows,rows[1:]):
    for side in (-1,1):
        F(blade,[(a,.021,0),(b,.015,0),(b,0,side*v),(a,0,side*u)],'cream' if a>-2.29 else 'rust')
        F(blade,[(a,-.012,0),(a,0,side*u),(b,0,side*v),(b,-.012,0)],'buff')
# Compact single-draw distant silhouette: the same tide stairs, piles,
# characteristic roof profile, shutters, skiff and cupola survive the bay.
slab(far,-3.45,3.73,-3.42,2.75,top,.30,'timber')
for x in (-3.14,3.14):
    for z in (-2.85,2.4):
        box(far,x,2.65,z,.31,6.28,.32,'wet')
        box(far,x*.91,7.24,z if z>0 else -1.26,.23,2.83,.24,'ox')
    box(far,x*.91,7.12,1.17,.16,2.44,1.86,'brick')
    beam(far,(x,4.02,-2.84),(x*.56,5.52,-2.84),.15,'cedar')
box(far,-1.57,7.17,2.18,2.70,2.59,.14,'brick')
box(far,2.37,7.17,2.18,1.03,2.59,.14,'brick')
box(far,0,8.62,-1.57,6.13,.18,.16,'cream')
hood(far,10.87,8.66,3.36,-1.91,2.76)
box(far,0,10.74,.74,1.14,.82,1.58,'tar')
hood(far,11.7,11.06,.77,-.20,1.69)
for start,end in [((2.26,top,-4.35),(-1.52,top-14*riser,-4.35)),((-1.52,top-14*riser,-5.98),(2.26,.47,-5.98))]:
    a,b=Vector(start),Vector(end);F(far,[a+Vector((0,0,-.69)),b+Vector((0,0,-.69)),b+Vector((0,0,.69)),a+Vector((0,0,.69))],'tread')
slab(far,-2.93,-1.51,-6.70,-3.64,top-14*riser,.22,'tread')
slab(far,2.24,4.0,-10.24,-5.20,.47,.28,'tar')
for side in (-1,1):
    edges=[(cx+side*w,.40+lift*.32,cz+z) for z,w,lift in stations]
    for j in range(len(edges)-1):
        a,b=edges[j:j+2];F(far,[a,b,(cx,-.19,b[2]),(cx,-.19,a[2])],'cedar')
far.object('BoatClub_DistantShore',mat,root)
for mesh,name in [(solid,'QuayAndBoatHouse'),(detail,'ClubJoinery'),(boat,'PracticeSkiff'),(work,'Rower')]:
    mesh.object('BoatClub_'+name,mat,root)
blade.object('BoatClub_SweepBlade',mat,E('BoatClub_Oarlock',root,pin))
E('BoatClub_QuayDoor',root,(.8,top,2.25))
E('BoatClub_UpperGalleryEye',root,(-4.34,7.42,8.31))
E('BoatClub_FloatEye',root,(3.15,.47+1.68,-9.48))
bpy.ops.export_scene.gltf(filepath=sys.argv[-1],export_format='GLB',export_extras=True,export_yup=True)
