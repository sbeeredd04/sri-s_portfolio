"""Foundry gauge hall. All dimensions use the surveyed campus metre frame."""
import bpy, sys, math, os
from pathlib import Path
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).parent))
from build_made_studio import Mesh, empty, palette_material, PALETTE

PALETTE.update(ivory="DFE4D9", porcelain="C2CFD1", shellShade="899DAD",
               navy="1C3452", enamelBlue="305880", cobalt="365F9F",
               brass="B4884F", flash="DAC188", blueLamp="B6E9F1",
               amberLamp="F3C27B", brassShadow="7D5C36", gasket="273B47",
               iron="415468", slate="708590", tread="7D959F")
bpy.ops.wm.read_factory_settings(use_empty=True)
root=empty("Foundry_GaugeHall", units="metres")
body,metal,light,glass,carrier,load,dial=[Mesh() for _ in range(7)]
def xyz(p): return (p[0],-p[2],p[1])
def face(m,pts,tone): m.face([xyz(p) for p in pts],tone)
def box(m,p,sz,tone): m.box(xyz(p),(sz[0],sz[2],sz[1]),tone)
def rod(m,a,b,r,tone,n=8): m.rod(xyz(a),xyz(b),r,tone,n)
def ribbon(m,spine,widths,depths,tone,sideTone):
    # Variable section, rounded shoulders. The side flanges cast real shadows.
    rings=[]
    for i,p in enumerate(spine):
        d=(Vector(spine[min(i+1,len(spine)-1)])-Vector(spine[max(0,i-1)])).normalized()
        cross=Vector((0,0,1)).cross(d).normalized(); axis=d.cross(cross).normalized()
        w,h=widths[i]/2,depths[i]/2
        section=[(-w*.8,-h),(-w,-h*.65),(-w,h*.65),(-w*.80,h),(w*.80,h),(w,h*.65),(w,-h*.65),(w*.8,-h)]
        rings.append([tuple(Vector(p)+cross*u+axis*v) for u,v in section])
    for a,b in zip(rings,rings[1:]):
        for j in range(8):face(m,[a[j],a[(j+1)%8],b[(j+1)%8],b[j]],sideTone if j in (1,5) else tone)
    face(m,list(reversed(rings[0])),sideTone);face(m,rings[-1],tone)
def trace(knots,n=20):
    pts=[Vector(v) for v in knots]
    return [tuple(pts[0]*(1-t)**3+pts[1]*3*t*(1-t)**2+pts[2]*3*t*t*(1-t)+pts[3]*t**3) for t in (i/n for i in range(n+1))]

# A public works canopy springing from the studio columns. Three splays shade
# its public frontage and drain back to the existing roof, clear of the street.
front=-16.88
for i,x in enumerate([-13.4,-8.6,-3.8,.95]):
    # The outer fork on the right is anchored on the new machinery pad. Other
    # frames are fixed to the original east, central and west masonry piers.
    spring=2.35 if i==3 else 5.55
    back=-19.00 if i<3 else -17.30
    lo=(x,spring,back)
    mid=(x,7.25,back)
    ribbon(body,[lo,mid],[.46,.32],[.47,.38],"ivory","shellShade")
    for side in (-1,1):
        span=1.85 if side==1 and i==3 else 2.30
        reach=trace([mid,(x+side*.08,9.15,back),(x+side*.76,10.32,front-.44),(x+side*span,10.55,front)])
        ribbon(body,reach,[.40-.21*j/20 for j in range(21)],[.48-.15*j/20 for j in range(21)],"ivory","porcelain")
        # Bronze inner fluting follows the same bent member.
        edge=[(px+side*.06,py-.16,pz+.115) for px,py,pz in reach]
        for a,b in zip(edge[::2],edge[2::2]):rod(metal,a,b,.036,"brass",6)
    if i<3:
        # A cobalt transom forms a real vaulted soffit above the street.
        left=x+.08;right=x+4.59
        for j in range(10):
            u=j/10;v=(j+1)/10
            def point(t,z):
                y=8.78+1.54*math.sin(t*math.pi)**.65 + (z-front)*.12
                return (left+(right-left)*t,y,z)
            face(glass,[point(u,front-.16),point(v,front-.16),point(v,-20.18),point(u,-20.18)],"cobalt")
            if j%2==0:rod(metal,point(u,front-.15),point(u,-20.18),.034,"porcelain",6)
            rod(metal,point(u,front-.12),point(v,front-.12),.055,"brass",8)
    if i==3:
        box(body,(x,2.34,back),(.57,.2,.59),"slate")
        box(metal,(x,2.47,back),(.50,.08,.50),"navy")

# Gauge ring, split castings and service indices. The central aperture is
# completely open. A diagonal two-sided bracket physically carries the rim.
cx,cy,cz=-2.88,6.41,-16.47
yaw=.54; tang=Vector((math.cos(yaw),0,-math.sin(yaw)));normal=Vector((math.sin(yaw),0,math.cos(yaw)))
def circular(a,r,depth):
    return tuple(Vector((cx,cy,cz))+tang*(math.cos(a)*r)+Vector((0,math.sin(a)*r,0))+normal*depth)
def ring(m,inner,outer,dep,parts,tone,sideTone):
    profile=[(inner,dep*.25),(inner+.04,dep*.50),(outer-.05,dep*.50),(outer,dep*.25),
             (outer,-dep*.35),(outer-.05,-dep*.50),(inner+.04,-dep*.50),(inner,-dep*.25)]
    for i in range(parts):
        a=i*math.tau/parts;b=(i+1)*math.tau/parts
        for k,(r,d) in enumerate(profile):
            r1,d1=profile[(k+1)%len(profile)]
            face(m,[circular(a,r,d),circular(b,r,d),circular(b,r1,d1),circular(a,r1,d1)],tone if k in (1,2) else sideTone)
ring(body,1.54,1.90,.48,72,"ivory","navy")
ring(metal,1.53,1.60,.55,64,"flash","brass")
ring(metal,1.82,1.91,.49,72,"brass","navy")
for i in range(48):
    a=i*math.tau/48
    rod(light if i%4==0 else metal,circular(a,1.66,.251),circular(a,1.79 if i%4==0 else 1.74,.251),.018 if i%4==0 else .012,"blueLamp" if i%4==0 else "brassShadow",5)
for side in (-1,1):
    at=circular(-math.pi/2+side*.79,1.88,-.12)
    target=(.91 if side==1 else -5.45,4.68,-18.52)
    ribbon(metal,[target,at],[.25,.14],[.31,.23],"navy","enamelBlue")
    rod(metal,(target[0],target[1]+1.3,target[2]-.10),at,.072,"brass",8)

# The instrument trolley traverses the receiving shelf, gauge, and decision
# cradle. Its four grooved wheels sit on the same two continuously rolled rails.
for depth in (-.28,.28):
    a=Vector((cx,cy-.90,cz))+tang*(-2.94)+normal*(depth+.92)
    b=Vector((cx,cy-.90,cz))+tang*(2.37)+normal*(depth+.92)
    rod(metal,tuple(a),tuple(b),.075,"iron",10)
    rod(light,tuple(a+Vector((0,.052,0))),tuple(b+Vector((0,.052,0))),.015,"blueLamp",6)
for along in (-2.64,-1.63,1.50,2.11):
    pt=Vector((cx,cy-.90,cz))+tang*along+normal*.92
    a=pt-normal*.37;b=pt+normal*.37
    rod(metal,tuple(a-Vector((0,.105,0))),tuple(b-Vector((0,.105,0))),.076,"navy",8)
    support=pt-normal*2.53-Vector((0,.56,0))
    rod(metal,tuple(a),tuple(support),.11,"enamelBlue",8)
# Carriage and rotating gauge pointer are authored in their local pivot frames.
for z in (-.28,.28):
    for x in (-.29,.29):
        rod(carrier,(x,.105,z-.055),(x,.105,z+.055),.132,"brassShadow",12)
        rod(carrier,(x,.105,z-.058),(x,.105,z+.058),.075,"flash",10)
box(carrier,(0,.265,0),(.85,.15,.78),"enamelBlue")
for x in (-.33,.33):
    ribbon(carrier,[(x,.31,0),(x*.64,.62,0)],[.17,.12],[.55,.35],"ivory","slate")
box(carrier,(0,.56,0),(.57,.10,.49),"brass")
# A real removable datum specimen, fluted toroidal housing around a blue core.
for i in range(16):
    a=i*math.tau/16;b=(i+1)*math.tau/16
    for side in (-1,1):
        rod(load,(math.cos(a)*.41,.52+math.sin(a)*.41,side*.20),(math.cos(b)*.41,.52+math.sin(b)*.41,side*.20),.042,"brass",6)
    if i%2==0:rod(load,(math.cos(a)*.41,.52+math.sin(a)*.41,-.20),(math.cos(a)*.41,.52+math.sin(a)*.41,.20),.028,"flash",6)
rod(load,(0,.52,-.18),(0,.52,.18),.314,"cobalt",16)
rod(load,(0,.52,.182),(0,.52,.205),.194,"porcelain",16)
rod(load,(0,.52,.206),(0,.52,.231),.105,"brass",16)
# A physical cursor hugs the annulus. The workpiece aperture has no central spindle.
face(dial,[(-.100,1.71,0),(.100,1.71,0),(.055,1.51,0),(0,1.36,0)],"amberLamp")
box(dial,(0,1.77,-.016),(.27,.13,.11),"enamelBlue")
for x in (-.09,.09):
    rod(dial,(x,1.77,-.069),(x,1.77,.050),.035,"flash",8)

# The operator stands on a low steel inspection deck facing a sloped desk.
# Its access tongue joins the public apron below; the agent courier retains
# its independent berth and sweep to the west.
box(body,(-.24,2.31,-16.40),(1.96,.22,2.26),"slate")
for x in (-.98,.47):
    box(metal,(x,2.49,-16.00),(.14,.28,.48),"navy")
box(body,(-.24,3.13,-15.99),(1.17,.16,.55),"enamelBlue")
for x in (-.68,.20):
    rod(metal,(x,2.42,-16.00),(x,3.10,-16.00),.08,"navy",8)
face(light,[(-.63,3.21,-15.86),(.02,3.21,-15.86),(.02,3.247,-16.11),(-.63,3.247,-16.11)],"blueLamp")
for i in range(4):
    box(metal,(.10+i*.076,3.222,-16.11),(.044,.025,.09),"flash")
# Broad anti-slip approach tread faces the existing receiving apron.
for y,x,w in ((2.230,-1.716,.328),(2.267,-1.427,.250),(2.309,-1.224,.156)):
    box(body,(x,y,-16.22),(w,(y-2.2)*2,.88),"tread")
for mesh,name,mat in [
    (body,"GaugeHall_Structure",palette_material("GaugeHall_Porcelain",.68)),
    (metal,"GaugeHall_Machining",palette_material("GaugeHall_Anodised",.41,.43)),
    (glass,"GaugeHall_CobaltRoof",palette_material("GaugeHall_Skylights",.21,.20,.73)),
    (light,"GaugeHall_PilotLights",palette_material("GaugeHall_Worklight",.53,0,1,.55)),
    (carrier,"GaugeHall_Bogie",palette_material("GaugeHall_CarriagePaint",.42,.33)),
    (load,"GaugeHall_Specimen",palette_material("GaugeHall_SpecimenAlloy",.42,.40)),
    (dial,"GaugeHall_Needle",palette_material("GaugeHall_NeedleAlloy",.36,.35))]:
    mesh.object(name,mat,root)
out=sys.argv[sys.argv.index("--")+1]
bpy.ops.export_scene.gltf(filepath=out,export_format="GLB",export_extras=True,export_yup=True,export_animations=False,export_vertex_color="ACTIVE",export_normals=True)

# The skyline remains visible from other islands with one low-detail mesh.
bpy.ops.wm.read_factory_settings(use_empty=True)
root=empty("Foundry_GaugeHallPanorama", units="metres")
silhouette=Mesh()
for i,x in enumerate([-13.4,-8.6,-3.8,.95]):
    low=2.35 if i==3 else 5.55
    back=-19 if i<3 else -17.30
    start=(x,7.25,back)
    ribbon(silhouette,[(x,low,back),start],[.46,.32],[.47,.38],"ivory","shellShade")
    for side in (-1,1):
        span=1.85 if side==1 and i==3 else 2.30
        arc=trace([start,(x+side*.08,9.15,back),(x+side*.76,10.32,front-.44),(x+side*span,10.55,front)],5)
        ribbon(silhouette,arc,[.40-.21*j/5 for j in range(6)],[.48-.15*j/5 for j in range(6)],"ivory","porcelain")
    if i<3:
        for j in range(6):
            def ceil(t,z):return (x+.08+4.51*t,8.78+1.54*math.sin(t*math.pi)**.65+(z-front)*.12,z)
            a,b=j/6,(j+1)/6
            face(silhouette,[ceil(a,front-.16),ceil(b,front-.16),ceil(b,-20.18),ceil(a,-20.18)],"cobalt")
ring(silhouette,1.54,1.9,.48,24,"flash","navy")
silhouette.object("GaugeHall_CanopyAndGauge",palette_material("GaugeHall_DistantEnamel",.54),root)
far=sys.argv[sys.argv.index("--")+2]
bpy.ops.export_scene.gltf(filepath=far,export_format="GLB",export_extras=True,export_yup=True,export_animations=False,export_vertex_color="ACTIVE",export_normals=True)
