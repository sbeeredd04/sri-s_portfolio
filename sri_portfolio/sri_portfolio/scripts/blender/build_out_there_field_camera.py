"""Original five-by-seven field camera, dark slide, gear and Pacific shore photographer."""
import sys,math,json
from pathlib import Path
import bpy
from mathutils import Vector
sys.path.insert(0,str(Path(__file__).resolve().parent))
import build_home_architecture as kit
from build_home_architecture import Mesh, F, B, R, E, palette_material
kit.PALETTE.update(ebony='332D34',bellows='4D373C',cherry='8D4E3E',end='CE9361',brass='AA8854',
                   lens='354F61',shine='8CB0AB',leather='69504A',linen='E0C498',canvas='AA8A61',
                   down='A77D45',stripe='6E503F',hood='3D4F56',shade='2C3843',olive='647064',
                   cuff='B0A27D',skin='AE785F',nose='C48B6E',hair='413336',sole='4E403A')
bpy.ops.wm.read_factory_settings(use_empty=True)
root=E('SurveyCamera',None,(0,0,0))
mat=palette_material('Cut cedar, waxed cloth and field brass',.78,.11)
case,glass,slide,click=Mesh(),Mesh(),Mesh(),Mesh()
def slab(m,p,s,c): B(m,p,s,c)
def tube(m,pts,rr,c,n=8):
    ps=[Vector(p) for p in pts]; rings=[]
    for i,p in enumerate(ps):
        direction=(ps[min(i+1,len(ps)-1)]-ps[max(0,i-1)]).normalized()
        u=direction.cross(Vector((0,0,1)) if abs(direction.z)<.9 else Vector((1,0,0))).normalized()
        v=direction.cross(u).normalized()
        rings.append([p+rr[i]*(u*math.cos(j*math.tau/n)+v*math.sin(j*math.tau/n)) for j in range(n)])
    for a,b in zip(rings,rings[1:]):
        for i in range(n):
            j=(i+1)%n;F(m,[a[i],b[i],b[j],a[j]],c)
    F(m,rings[0],c);F(m,list(reversed(rings[-1])),c)
def loft(m,rows,c,n=12):
    rings=[[(x+rx*math.cos(i*math.tau/n),y,z+rz*math.sin(i*math.tau/n)) for i in range(n)] for x,y,z,rx,rz in rows]
    for a,b in zip(rings,rings[1:]):
        for i in range(n):
            j=(i+1)%n;F(m,[a[i],b[i],b[j],a[j]],c)
    F(m,rings[0],c);F(m,list(reversed(rings[-1])),c)
def rect(m,z,w,h,t,cy,c):
    for x in [-w/2+t/2,w/2-t/2]:slab(m,(x,cy,z),(t,h,.035),c)
    for y in [cy-h/2+t/2,cy+h/2-t/2]:slab(m,(0,y,z),(w-t*2,t,.037),c)
# Three tapered split timber legs, sliding extensions visible beyond the clamps.
for x,z,yfoot in [(-.50,-.435,-.012),(.51,-.425,.010),(0,.55,.009)]:
    top=Vector((x*.18,1.335,z*.18));shoe=Vector((x,yfoot,z));a=shoe.lerp(top,.41)
    for dx in [-.027,.027]:
        tube(case,[top+Vector((dx,0,0)),a+Vector((dx*1.30,0,0))],[.031,.026],'cherry',5)
    tube(case,[shoe,shoe.lerp(top,.50)],[.018,.030],'end',6)
    tube(case,[shoe,shoe.lerp(top,.064)],[.019,.026],'ebony',8)
    tube(case,[shoe.lerp(top,.39),shoe.lerp(top,.455)],[.054,.053],'brass',8)
R(case,(0,1.30,0),(0,1.40,0),.145,'cherry',10)
R(case,(0,1.39,0),(0,1.426,0),.132,'brass',14)
stand_start=len(case.vertices)
slab(case,(0,1.446,.01),(.40,.053,.56),'cherry')
for x in [-.147,.147]:slab(case,(x,1.482,.019),(.025,.021,.52),'brass')
# Tapered pleats connect the rear focusing screen and sliding lens standard.
def ring(z,w,h):
    return [(-w,1.652-h,z),(w,1.652-h,z),(w,1.652+h,z),(-w,1.652+h,z)]
rings=[]
for j in range(25):
    t=j/24;fold=1 if j%2 else .89
    rings.append(ring(-.17+.36*t,(.226-.082*t)*fold,(.172-.056*t)*fold))
for i,(a,b) in enumerate(zip(rings,rings[1:])):
    for j in range(4):
        k=(j+1)%4;F(case,[a[j],a[k],b[k],b[j]],'bellows' if i%2 else 'ebony')
rect(case,-.19,.534,.408,.040,1.652,'cherry');rect(case,.197,.344,.304,.028,1.652,'end')
slab(case,(0,1.652,.211),(.264,.224,.023),'ebony')
for z0,z1,r,c in [(.224,.244,.092,'brass'),(.244,.265,.078,'ebony'),(.265,.29,.082,'brass'),(.289,.299,.068,'lens')]:
    R(case,(0,1.652,z0),(0,1.652,z1),r,c,20)
for x in [-.147,.147]:
    tube(case,[(x,1.48,.178),(x,1.53,.19),(x,1.77,.19)],[.019,.017,.014],'brass',6)
    R(case,(x,1.58,.17),(x+(.02 if x>0 else -.02),1.58,.17),.038,'brass',10)
slab(glass,(0,1.653,-.215),(.443,.328,.012),'shine')
for x in [-.147,0,.147]:slab(glass,(x,1.652,-.223),(.003,.317,.003),'hood')
for y in [1.57,1.734]:slab(glass,(0,y,-.223),(.433,.003,.003),'hood')
# Fold the focusing cloth over the far standard between exposures. Its lined
# hem settles against the frame and leaves the photographer's face in view.
def cloth_row(i):
    t=i/18
    z=-.216+.247*t
    ripple=.009*math.sin(t*math.tau*3)
    return [(.09,1.864+ripple,z),(-.18,1.865+ripple*.7,z),(-.275,1.831+ripple,z),
            (-.298+ripple,1.733,z-.01),(-.29+ripple,1.666+.032*t+.012*math.sin(t*6),z-.009)]
for i in range(18):
    a,b=cloth_row(i),cloth_row(i+1)
    for j in range(4):
        F(case,[a[j],b[j],b[j+1],a[j+1]],'hood' if i%6<3 else 'shade')
    tube(case,[a[-1],b[-1]],[.003,.003],'linen',5)
for z in [-.175,-.02]:
    slab(case,(-.255,1.846,z),(.030,.019,.029),'brass')
stand_end=len(case.vertices)
slab(slide,(.251,1.654,-.161),(.115,.318,.012),'ebony')
slab(slide,(.313,1.654,-.161),(.017,.325,.022),'linen')
# A soft shutter lead dips below the right hand and returns into the bulb.
survey_data=json.loads((Path(__file__).resolve().parents[2]/"app/lib/out-there-field-camera.json").read_text())
bx,by,bz=survey_data["release"]
tube(case,[(.115,1.62,.22),(.207,1.44,.138),(.270,1.21,.018),
           (.294,1.032,-.041),(.283,.971,-.06),(.257,.961,-.072),(bx,by-.034,bz)],
     [.006,.006,.006,.006,.006,.006,.008],'leather',8)
# Cant the optical bench toward the upper falls about its lens bead.
# Dark slide, ground glass, standards and bellows move as one rigid assembly.
def tilt_bank(mesh,lo,hi):
    tilt=.197
    for i in range(lo,hi):
        x,by,height=mesh.vertices[i];y=height-1.652;z=-by-.297
        mesh.vertices[i]=(x,-(.297+z*math.cos(tilt)-y*math.sin(tilt)),1.652+y*math.cos(tilt)+z*math.sin(tilt))
tilt_bank(case,stand_start,stand_end)
tilt_bank(glass,0,len(glass.vertices))
tilt_bank(slide,0,len(slide.vertices))
# Rounded field case, strapped spare plate and release bulb next to the operator.
case_start=len(case.vertices)
slab(case,(.70,.154,.10),(.384,.300,.273),'leather')
for x in [.57,.83]:slab(case,(x,.161,.102),(.031,.315,.285),'brass')
tube(case,[(.647,.307,.10),(.647,.35,.10),(.755,.35,.10),(.755,.307,.10)],[.016,.019,.019,.016],'leather')
# The two horizontal axes of this bank rise about 8 cm per metre.
for i in range(case_start,len(case.vertices)):
    x,back,height=case.vertices[i]
    case.vertices[i]=(x,back,height+.063+.084*(x-.70)+.083*(-back-.10))
loft(click,[(bx,by-.037,bz,.012,.013),(bx,by-.018,bz,.021,.023),(bx,by+.009,bz,.023,.024),(bx,by+.026,bz,.014,.016)],'ebony')
for mesh,name in [(case,'BellowsTripodAndCase'),(glass,'GroundGlass'),(slide,'DarkSlide'),(click,'ReleaseBulb')]:mesh.object('Survey_'+name,mat,root)
E('Survey_OpticalCentre',root,(0,1.652,.297))
master=Path(__file__).resolve().parents[2]/"asset-src/authored/out-there/shore-camera.blend"
master.parent.mkdir(parents=True,exist_ok=True)
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(master),compress=True)
bpy.ops.export_scene.gltf(filepath=sys.argv[-1],export_format='GLB',export_extras=True,export_yup=True)
