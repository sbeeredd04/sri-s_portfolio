"""Build Out There plate 29 in metres. Run bake_surfaces.py first, then Blender -b -P build.py -- <swatch-dir>."""
import bpy
import json
import math
import random
import sys
from collections import defaultdict
from pathlib import Path
from mathutils import Vector

app = Path(__file__).resolve().parents[3]
repo = app.parents[1]
research = repo/'research/field-station-2026-11-24'
spec = json.loads((app/'app/lib/out-there-overlook.json').read_text())
survey = json.loads((app/'scripts/blender/redwood-hollow-survey.json').read_text())
swatches = Path(sys.argv[-1])
random.seed(4929)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
collection = bpy.data.collections.new('Out There 29 • Coastal stone overlook')
bpy.context.scene.collection.children.link(collection)
jx, jy, jz = spec['join']
fu, fv = spec['outward']
rx, rz = -fv, fu
U = random.uniform

def xyz(u, v, h):
    return (jx+rx*u+fu*v, -(jz+rz*u+fv*v), jy+h)
def floor(u,v):
    return .018+min(1,max(0,1-v/2))*.028*u+.004*v
def ground(u,v):
    x,y,_ = xyz(u,v,0)
    gx, gz = (x-survey['xMin'])/survey['spacing'], (-y-survey['zMin'])/survey['spacing']
    ix, iz = math.floor(gx),math.floor(gz)
    def sample(dx,dz):
        return survey['ground'][(iz+dz)*survey['nx']+ix+dx]/1000-jy
    tx, tz = gx-ix,gz-iz
    return ((1-tx)*sample(0,0)+tx*sample(1,0))*(1-tz)+((1-tx)*sample(0,1)+tx*sample(1,1))*tz
def arc(deg, offset=0):
    a=math.radians(deg)
    return ((spec['radii'][0]+offset)*math.sin(a),spec['arcCenter'][1]+(spec['radii'][1]+offset)*math.cos(a))
def color(v):
    return tuple(max(0,min(1,n)) for n in v)+(1,)
def mat(name,swatch,rough,metal=0):
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    n=m.node_tree.nodes
    p=n.get('Principled BSDF');p.inputs['Roughness'].default_value=rough;p.inputs['Metallic'].default_value=metal
    tex=n.new('ShaderNodeTexImage');im=bpy.data.images.load(str(swatches/(swatch+'.jpg')),check_existing=True);im.pack();tex.image=im
    vc=n.new('ShaderNodeVertexColor');vc.layer_name='Weather'
    mix=n.new('ShaderNodeMixRGB');mix.blend_type='MULTIPLY';mix.inputs[0].default_value=1
    m.node_tree.links.new(tex.outputs['Color'],mix.inputs[1]);m.node_tree.links.new(vc.outputs['Color'],mix.inputs[2]);m.node_tree.links.new(mix.outputs['Color'],p.inputs['Base Color'])
    return m
stone=mat('Salt pitted graywacke','wet-cleft-granite',.79)
cap=mat('Lichen on rain-darkened coping','lichen-cap',.77)
paving=mat('Worn center of flagstone','slate-paving',.63)
wood=mat('Hand-smoothed stormwood','salt-worn-timber',.72)
steel=mat('Patinated forged rail iron','oxide',.65,.26)
fastener=mat('Exposed galvanised heads','wet-cleft-granite',.46,.43)
duff=mat('Compacted needles and small stones','needle-bed',.93)
leaf=mat('Sword fern • folded pinnae','sword-fern',.79)
moss=mat('Thallus and shaded hummocks','cushion-moss',.99)
keys={}
def add(name,matl,vs,fs,shades=(.95,.95,.95),uv=None):
    vs=list(vs);fs=list(fs)
    data=keys.setdefault(name,{'mat':matl,'v':[],'f':[],'col':[],'uv':[]})
    idx=len(data['v'])
    data['v'].extend(vs)
    if isinstance(shades[0],(list,tuple)):data['col'].extend(shades)
    else:data['col'].extend([shades]*len(vs))
    for face in fs:
        data['f'].append(tuple(i+idx for i in face))
        if uv is None:
            a=Vector(vs[face[0]]);b=Vector(vs[face[1]]);c=Vector(vs[face[-1]])
            n=(b-a).cross(c-a);ax=max(range(3), key=lambda k:abs(n[k]))
            axes=((1,2),(0,2),(0,1))[ax]
            data['uv'].append([(vs[i][axes[0]]/.92,vs[i][axes[1]]/.92) for i in face])
        else:data['uv'].append([uv[i] for i in face])
def centered(poly,scale):
    cu=sum(a for a,b in poly)/len(poly);cv=sum(b for a,b in poly)/len(poly)
    return [(cu+(u-cu)*scale,cv+(v-cv)*scale) for u,v in poly]
def ccw(poly):
    if sum(a[0]*b[1]-b[0]*a[1] for a,b in zip(poly,poly[1:]+poly[:1]))<0:return list(reversed(poly))
    return list(poly)
def dressed(name,matl,poly,base,top,chips=.024,shade=(.90,.88,.84),flat=False):
    poly=ccw(poly);clipped=[]
    # Clip every original corner differently; avoid mechanically squared arrises.
    for i,b in enumerate(poly):
        a=poly[i-1];c=poly[(i+1)%len(poly)]
        for p in (a,c):
            dx,dv=p[0]-b[0],p[1]-b[1];q=min(U(.10,.26),chips*U(.65,2)/(math.hypot(dx,dv) or 1))
            clipped.append((b[0]+q*dx,b[1]+q*dv))
    p=clipped;n=len(p);vs=[];cols=[]
    bot=base if callable(base) else lambda u,v:base
    lid=top if callable(top) else lambda u,v:top
    # A shallow lip on the paving, deeper weathering on quarried near-field blocks.
    wobble=.003 if flat else min(.014,chips*.66)
    p=[(u+U(-wobble,wobble),v+U(-wobble,wobble)) for u,v in p]
    for row,scale in enumerate((.94,1,1,.984 if flat else .91)):
        for u,v in centered(p,scale):
            jitter=U(-.007,.007) if not flat else U(-.002,.002)
            h=[bot(u,v),bot(u,v)+chips,lid(u,v)-chips,lid(u,v)+jitter][row]
            s=[.61,.73,.96,1][row]*U(.96,1.02)
            vs.append((u,v,h));cols.append(tuple(c*s for c in shade))
    fs=[tuple(reversed(range(n)))]
    for r in range(3):
        for i in range(n):
            j=(i+1)%n;fs.append((r*n+i,r*n+j,(r+1)*n+j,(r+1)*n+i))
    # A fan permits central wear/crown and softly fractured top faces.
    u=sum(a for a,b in p)/n;v=sum(b for a,b in p)/n
    vs.append((u,v,lid(u,v)+(.002 if flat else .009)));cols.append(shade);k=len(vs)-1
    fs.extend((3*n+i,3*n+(i+1)%n,k) for i in range(n))
    add(name,matl,vs,fs,cols)
def rect(c,w,h,angle=0):
    u,v=c;s,c=math.sin(angle),math.cos(angle)
    return [(u+x*c-y*s,v+x*s+y*c) for x,y in [(-w/2,-h/2),(w/2,-h/2),(w/2,h/2),(-w/2,h/2)]]
def pied(deg):
    a=math.radians(deg);u,v=arc(deg)
    return u,v,math.atan2(-spec['radii'][1]*math.sin(a),spec['radii'][0]*math.cos(a))
def quarry():
    g=U(.72,.99);return (g*U(.95,1.02),g*U(.96,1.01),g*U(.90,1.01))
def ribbon(name,matl,curve,width,bottom,top,shade):
    vs=[];fs=[]
    for i,(u,v) in enumerate(curve):
        a,b=curve[max(i-1,0)],curve[min(i+1,len(curve)-1)];dx,dz=b[0]-a[0],b[1]-a[1];dist=math.hypot(dx,dz)
        for sign,h in [(-1,bottom),(1,bottom),(1,top),(-1,top)]:
            x,y=u-sign*dz/dist*width/2,v+sign*dx/dist*width/2;vs.append((x,y,h(x,y)))
    for i in range(len(curve)-1):
        for j in range(4):fs.append((4*i+j,4*(i+1)+j,4*(i+1)+(j+1)%4,4*i+(j+1)%4))
    fs.extend([(3,2,1,0),tuple(range(len(vs)-4,len(vs)))])
    add(name,matl,vs,fs,shade)
def tube(name,matl,a,b,r1,r2,shade,n=12,organic=False):
    a,b=Vector(a),Vector(b);axis=b-a;l=axis.length;axis.normalize()
    basis=axis.cross(Vector((0,0,1)) if abs(axis.z)<.9 else Vector((1,0,0))).normalized();basis2=axis.cross(basis)
    vs=[];fs=[];uv=[];cols=[]
    profile=[(0,.90),(.045,1),(.27,U(.99,1.04)),(.56,U(.95,1.02)),(.78,1),(.97,.99),(1,.91)] if organic else [(0,1),(1,1)]
    noise=[U(.93,1.07) if organic else 1 for i in range(n)]
    for k,(t,sc) in enumerate(profile):
        for i in range(n+1):
            ang=math.tau*i/n;r=((1-t)*r1+t*r2)*sc*noise[i%n]
            v=a+axis*l*t+(basis*math.cos(ang)+basis2*math.sin(ang))*r
            vs.append(tuple(v));uv.append((t*l/1.1,i/n*.45));cols.append(shade)
        if k:
            for i in range(n):j=(k-1)*(n+1)+i;fs.append((j,j+1,j+n+2,j+n+1))
    fs.append(tuple(reversed(range(n))));fs.append(tuple((len(profile)-1)*(n+1)+i for i in range(n)))
    add(name,matl,vs,fs,cols,uv)

# Retaining core follows the real measured slope below every visible edge.
arcpath=[arc(a) for a in range(-91,92,4)]
def rim_base(u,v):return min(floor(u,v)-.08,ground(u,v)-.13)
ribbon('Overlook_RetainingCore',stone,arcpath,.38,rim_base,lambda u,v:floor(u,v)+.505,(.47,.47,.43))
for row in range(-8,3):
    a=-92
    while a<92:
        b=min(92,a+U(13,22));g=.27;wid=U(.19,.22);lo=row*.161;hi=lo+.152
        poly=[arc(a+g,-wid),arc(b-g,-wid),arc(b-g,wid),arc(a+g,wid)]
        if min(ground(*p) for p in poly)<hi+.17:
            def bed(u,v,layer):
                angle=math.atan2(u/2.22,(v-3.10)/1.65)
                return floor(u,v)+layer*.161+.033*math.sin(angle*3.1+layer*.85)+.019*math.sin(angle*8.3-layer*1.1)
            dressed('Overlook_CurvedStoneCourses',stone,poly,lambda u,v:bed(u,v,row),lambda u,v:bed(u,v,row+1)-.013,.020,quarry())
        a=b
a=-93
while a<93:
    b=min(93,a+U(14,21))
    if b-a>.9:
        poly=[arc(a+.21,-.242),arc(b-.21,-.242),arc(b-.21,.242),arc(a+.21,.242)]
        dressed('Overlook_WatershedCopings',cap,poly,lambda u,v:floor(u,v)+.477,lambda u,v:floor(u,v)+.58,.020,quarry())
    a=b
for side in (-1,1):
    guide=[(side*x,v) for x,v in [(1.10,1.34),(1.37,1.67),(1.72,2.02),(2.04,2.45),(2.21,2.94),(2.22,3.12)]]
    if side>0:guide=guide[3:]
    ribbon('Overlook_RecessedGuidewallJoints',stone,guide,.267,rim_base,lambda u,v:floor(u,v)+.365,(.49,.48,.44))
    for row in range(-2,3):
        for i,(p,q) in enumerate(zip(guide,guide[1:])):
            tang=(q[0]-p[0],q[1]-p[1]);ang=math.atan2(tang[1],tang[0]);length=math.hypot(*tang)
            if i%2==row%2 and row<2:steps=[(0,.47),(.47,1)]
            else:steps=[(0,1)]
            for e,f in steps:
                mid=(e+f)/2;c=(p[0]+tang[0]*mid,p[1]+tang[1]*mid);base=row*.144
                caprow=row==2
                dressed('Overlook_TrailGuidewallCaps' if caprow else 'Overlook_TrailGuidewalls',cap if caprow else stone,rect(c,length*(f-e)-.008,.39 if caprow else .33,ang),lambda u,v:floor(u,v)+base,lambda u,v:floor(u,v)+base+.136,.018,quarry())
# Four pier assemblies with alternating bond and flared weathered caps.
for i,deg in enumerate(spec['pierAngles']):
    u,v,angle=pied(deg);top0=floor(u,v);w=spec['pierWidth'];c=math.cos(angle);s=math.sin(angle)
    for row in range(5):
        levels=(0,.203,.354,.569,.75,.94) if i%2 else (0,.176,.385,.55,.748,.94)
        z=top0+levels[row]
        for sign in (-1,1):
            rot=angle+math.pi/2 if row%2 else angle
            du,dv=math.cos(rot)*sign*.144,math.sin(rot)*sign*.144
            dressed('Overlook_Pier_%02d'%(i+1),stone,rect((u+du,v+dv),w*.49,w*U(.93,1.00),rot),z,top0+levels[row+1]-.008,.019,quarry())
    dressed('Overlook_PierCaps',cap,rect((u,v),.675,.64,angle),top0+.94,top0+1.075,.035,(.92,.94,.88))
# Rails and brackets follow actual straight chords between pier faces.
for d1,d2 in zip(spec['pierAngles'],spec['pierAngles'][1:]):
    p1,p2=arc(d1),arc(d2);dx,dv=p2[0]-p1[0],p2[1]-p1[1];dist=math.hypot(dx,dv);dx/=dist;dv/=dist
    levels=(.692,.915)
    for l,z in enumerate(levels):
        a=(p1[0]+dx*.285,p1[1]+dv*.285,floor(*p1)+z)
        b=(p2[0]-dx*.285,p2[1]-dv*.285,floor(*p2)+z+.004)
        tube('Overlook_StormwoodRails',wood,a,b,.055 if l else .050,.050,(.98,.91,.79),14,True)
        for sign,(pu,pv,h) in ((1,a),(-1,b)):
            # Saddle backplate on masonry, two fixing bolts and hex heads with real raised flats.
            tu,tv=sign*dx,sign*dv;nu,nv=-tv,tu
            box=rect((pu+tu*.013,pv+tv*.013),.030,.164,math.atan2(tv,tu))
            dressed('Overlook_ForgedSockets',steel,box,h-.112,h+.109,.006,(.80,.82,.83))
            tube('Overlook_ForgedSockets',steel,(pu,pv,h),(pu+tu*.135,pv+tv*.135,h),.069,.065,(.82,.84,.85),16)
            for vertical in (-.082,.08):
                beg=(pu+tu*.029,pv+tv*.029,h+vertical)
                mid=(beg[0]+tu*.009,beg[1]+tv*.009,beg[2]);end=(mid[0]+tu*.013,mid[1]+tv*.013,mid[2])
                tube('Overlook_BoltsAndWashers',fastener,beg,mid,.023,.023,(.96,.96,.93),14)
                tube('Overlook_BoltsAndWashers',fastener,mid,end,.014,.014,(.84,.87,.85),6)
            # A bent wrought strap returns onto the audience-facing cheek of the pier.
            # Its countersunk wings and weathered washer remain visible from trail height.
            frontx,frontv=dv,-dx
            strapx,strapv=pu+frontx*.09,pv+frontv*.09
            plate=rect((strapx,strapv),.153,.025,math.atan2(tv,tu))
            dressed('Overlook_ForgedSockets',steel,plate,h-.067,h+.065,.006,(.96,.97,.94))
            sx,sv=strapx-tu*.035,strapv-tv*.035
            wa=(sx+frontx*.012,sv+frontv*.012,h)
            wb=(sx+frontx*.021,sv+frontv*.021,h)
            wc=(sx+frontx*.034,sv+frontv*.034,h)
            tube('Overlook_BoltsAndWashers',fastener,wa,wb,.024,.024,(.97,.96,.93),14)
            tube('Overlook_BoltsAndWashers',fastener,wb,wc,.017,.015,(.94,.93,.88),6)
            # Transverse through-bolt visible from the public face of the rail.
            nu,nv=(dv,-dx)
            cx,cy=pu+tu*.09,pv+tv*.09
            a0=(cx+nu*.060,cy+nv*.060,h);a1=(cx+nu*.074,cy+nv*.074,h)
            tube('Overlook_BoltsAndWashers',fastener,a0,a1,.017,.017,(.90,.93,.95),6)
# The same 1.50 m path continues over needles into an irregular flagstone apron.
def clip(poly,x,y,k):
    out=[]
    for i,b in enumerate(poly):
        a=poly[i-1];da=a[0]*x+a[1]*y-k;db=b[0]*x+b[1]*y-k
        if (da<0)!=(db<0):
            t=da/(da-db);out.append((a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t))
        if db<=0:out.append(b)
    return out
af=[arc(i,-.13) for i in range(90,-91,-6)]
outline=ccw([(-.91,.29),(.91,.29),(.99,1.22),(1.52,1.98),(1.96,2.54)]+af+[(-1.96,2.54),(-1.52,1.98),(-.99,1.22)])
def inside(u,v,poly=outline):
    on=False
    for a,b in zip(poly,poly[1:]+poly[:1]):
        if (a[1]>v)!=(b[1]>v) and u<(b[0]-a[0])*(v-a[1])/(b[1]-a[1])+a[0]:on=not on
    return on
# Bearing and vertical stone apron below the occupied surface are actual solids.
u0,v0=0,2.85
verts=[(u,v,min(ground(u,v)-.11,floor(u,v)-.11)) for u,v in outline]+[(u,v,floor(u,v)-.007) for u,v in outline]
N=len(outline);verts.append((0,2.75,floor(0,2.75)-.027))
fac=[(i,(i+1)%N,(i+1)%N+N,i+N) for i in range(N)]+[(i+N,(i+1)%N+N,len(verts)-1) for i in range(N)]
add('Overlook_DuffAndBedding',duff,verts,fac,(.95,.92,.85))
sites=[]
for j in range(13):
    for i in range(10):
        sites.append((-2.65+i*.55+U(-.205,.205),j*.47-.32+U(-.14,.14)))
for i,(u,v) in enumerate(sites):
    section=outline
    for j,(x,y) in enumerate(sites):
        if i==j:continue
        section=clip(section,x-u,y-v,(x*x+y*y-u*u-v*v)/2)
        if len(section)<3:break
    if len(section)<3:continue
    cu=sum(a for a,b in section)/len(section);cv=sum(b for a,b in section)/len(section)
    if cv<1.02 and random.random()<max(.05,.94-cv*.4):continue
    gap=.95 if cv<1.5 else .982
    dressed('Overlook_FlagstoneApron',paving,centered(section,gap),lambda x,y:floor(x,y)-.049,lambda x,y:floor(x,y),.005,quarry(),True)
# Exposed return at the seaward corner. A sandy seam and three irregular stone beds
# carry the weight of the flush apron where the native bluff slopes away underneath.
edge=[(.99,1.22),(1.52,1.98),(1.96,2.54),arc(90,-.13)]
for layer in range(4):
    for i,(a,b) in enumerate(zip(edge,edge[1:])):
        dx,dv=b[0]-a[0],b[1]-a[1];length=math.hypot(dx,dv);ang=math.atan2(dv,dx)
        for j in range(2):
            t=.25+j*.5;u,v=a[0]+dx*t,a[1]+dv*t
            extent=.18+layer*.025
            poly=rect((u,v),length*.50-.01,extent,ang)
            if ground(u,v)>floor(u,v)-layer*.118-.03:continue
            dressed('Overlook_BluffEdgeBeds',cap if not layer else stone,poly,lambda x,y:floor(x,y)-(layer+1)*.118-.006,lambda x,y:floor(x,y)-layer*.118-.005,.014,quarry())
# Grade the two shoulders from the public tread into the existing soil.
# Fine outer-edge height samples dip into the native bluff to remove a visible cutoff.
for side in (-1,1):
    vs=[];fs=[]
    for j in range(15):
        v=.37+j*.17;w=.92+max(0,v-1.04)*.69
        drift=.37+.14*math.sin(j*.93+side*.4)+.11*math.sin(j*1.61)
        start=side*(w-.10);stop=side*(w+drift)
        for k,t in enumerate((0,.24,.62,1)):
            u=start+(stop-start)*t
            grade=(1-t)*floor(u,v)+t*ground(u,v)
            vs.append((u,v,grade-(.011 if k<3 else .040)))
        if j:
            for k in range(3):
                a=(j-1)*4+k
                fs.append((a,a+1,a+5,a+4) if side>0 else (a+4,a+5,a+1,a))
    add('Overlook_TrailShoulders',duff,vs,fs,(.89,.83,.73))
# Stable gravel and slate fragments accumulate where traffic leaves the broad apron.
for i in range(120):
    side=random.choice((-1,1));v=U(.45,2.69);w=.91+max(0,v-1.04)*.69
    u=side*(w+U(-.27,.22));t=min(1,max(0,(abs(u)-w+.1)/.48))
    h=(1-t)*floor(u,v)+t*ground(u,v)-.006
    r=U(.008,.047);n=U(.55,1);vs=[(u-r,v-.38*r,h),(u-.28*r,v-r*.61,h),(u+r,v+.03*r,h),(u+.42*r,v+.48*r,h),(u,v,h+r*.57)]
    add('Overlook_ApronStoneChips',stone,vs,[(0,1,4),(1,2,4),(2,3,4),(3,0,4)],(n,n*.95,n*.87))
# Salt-weathered naturally split blocks at the toe of the coursed wall.
for i in range(36):
    ang=U(-91,91);u,v=arc(ang,U(.31,.90));z=ground(u,v);w=U(.20,.78);length=w*U(.68,1.55)
    poly=[(u+math.cos(a*math.tau/7)*w*U(.65,1),v+math.sin(a*math.tau/7)*length*U(.63,1)) for a in range(7)]
    dressed('Overlook_ExposedRockToe',stone,poly,z-.26,z+U(.04,.28),.044,quarry())
# Moss and lichen spread asymmetrically on cap margins, with visible joints left between colonies.
def cushion(u,v,z,size,sy):
    n=7
    pts=[(u+math.cos(math.tau*i/n)*size*U(.65,1.1),v+math.sin(math.tau*i/n)*sy*U(.62,1.1)) for i in range(n)]
    vs=[(a,b,z-.004) for a,b in pts]+[(u+(a-u)*.71,v+(b-v)*.71,z+U(.008,.019)) for a,b in pts]+[(u,v,z+min(size,sy)*.26)]
    fs=[(j,(j+1)%n,n+(j+1)%n,n+j) for j in range(n)]+[(n+j,n+(j+1)%n,n*2) for j in range(n)]
    g=U(.76,1);add('Overlook_MossOnWindwardJoints',moss,vs,fs,(g*.90,g,g*.80))
for i in range(37):
    a=U(-93,93);u,v=arc(a,U(.125,.22));cushion(u,v,floor(u,v)+.584,U(.031,.083),U(.023,.057))
for deg in spec['pierAngles']:
    u,v,_=pied(deg)
    for j in range(5):cushion(u+U(-.21,.22),v+U(.16,.25),floor(u,v)+1.079,U(.026,.061),U(.016,.043))
# Draped pleurocarp moss crosses the run of joints. Its irregular advancing edge follows
# the curved face, thickens at the cap and splits into small branches over the lip below.
for i in range(74):
    deg=U(-90,90);radial=1 if i%3==0 else -1;half=U(.5,2.4);hang=U(.034,.117)
    vs=[];cols=[]
    for j in range(7):
        a=deg-half+half*2*j/6;envelope=math.sin(math.pi*j/6)**.5
        for offset,zoff in ((.19*radial,.588),(.239*radial,.582),(.244*radial,.551),(.239*radial,.552-hang*envelope*U(.54,1.07))):
            u,v=arc(a,offset);vs.append((u,v,floor(u,v)+zoff))
            g=U(.71,.99)*(.7 if zoff < .53 else 1);cols.append((g*.91,g,g*.53))
    fs=[]
    for j in range(6):
        for h in range(3):
            a=j*4+h;fs.append((a,a+4,a+5,a+1))
    if radial<0:fs=[tuple(reversed(f)) for f in fs]
    add('Overlook_DrapedJointMoss',moss,vs,fs,cols)
# Native opaque coastal sword ferns outside circulation, a shaded midrib and paired pinnae on each rachis.
def fern(u,v,scale,base):
    for f in range(6):
        angle=math.tau*(f+U(-.20,.2))/6;dx,dz=math.cos(angle),math.sin(angle);length=scale*U(.58,1.02)
        def mid(t):
            rr=length*t**1.33
            return Vector((u+dx*rr,v+dz*rr,base+length*(1.65*t-1.33*t*t)))
        for k in range(5):
            a=mid(k/5);b=mid((k+1)/5);rv=Vector((-dz*.0028,dx*.0028,0))
            add('Overlook_BankFerns',leaf,[tuple(a-rv),tuple(a+rv),tuple(b+rv*.8),tuple(b-rv*.8)],[(0,3,2,1)],(.80,.93,.32))
        for j in range(1,12):
            t=j/13;stem=mid(t);spread=length*.15*(math.sin(t*math.pi)**.65)*(1.32-.55*t)
            for sign in (-1,1):
                tip=stem+Vector((-dz*sign*spread+dx*spread*.64,dx*sign*spread+dz*spread*.64,-.12*spread))
                cen=stem.lerp(tip,.43)+Vector((0,0,.016*scale))
                w=length*.025*(1-.50*t)
                vs=[tuple(stem),tuple(cen+Vector((dx*w,dz*w,0))),tuple(tip),tuple(cen-Vector((dx*w,dz*w,0)))]
                shades=[(.45,.69,.32),(.87,1,.58),(.90,.98,.61),(.55,.79,.29)]
                fs=[(0,1,2),(2,3,0)]
                if (Vector(vs[1])-Vector(vs[0])).cross(Vector(vs[2])-Vector(vs[0])).z < 0:fs=[tuple(reversed(f)) for f in fs]
                add('Overlook_BankFerns',leaf,vs,fs,shades)
for side in (-1,1):
    for i in range(7):
        v=1.12+i*.47+U(-.12,.13);u=side*(1.44+min(.95,(v-1.1)*.65)+U(.05,.40));fern(u,v,U(.54,.90),ground(u,v)-.02)
# Brighter maidenhair amid the needles under the open approach. Short leaflets lean out of the tread.
for u,v,scale in ((1.32,1.5,.58),(1.63,2.02,.78),(-1.67,1.13,.72),(-2.17,2.46,.61)):
    fern(u,v,scale,ground(u,v)-.012)
# Needles settle at the sides of the threshold and in the shaded joints.
for i in range(390):
    u=U(-2.0,2.0);v=U(.4,4.30)
    if not inside(u,v) or (abs(u)<.65 and v>1.35 and random.random()<.85):continue
    a=U(0,math.tau);length=U(.026,.080);w=U(.0018,.0040);z=floor(u,v)+.005
    dx,dv=math.cos(a),math.sin(a)
    vs=[(u-dv*w,v+dx*w,z),(u+dv*w,v-dx*w,z),(u+dx*length,v+dv*length,z+.003)]
    add('Overlook_FallenNeedles',wood,vs,[(0,1,2)],(.68,.52,.36))
objs=[]
for name,data in keys.items():
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata([xyz(*p) for p in data['v']],[],data['f']);mesh.update()
    ob=bpy.data.objects.new(name,mesh);collection.objects.link(ob);mesh.materials.append(data['mat'])
    surf=mesh.uv_layers.new(name='MetreSurface');col=mesh.color_attributes.new(name='Weather',type='BYTE_COLOR',domain='POINT')
    for i,rgb in enumerate(data['col']):col.data[i].color=color(rgb)
    mesh.color_attributes.active_color=col
    for face,uv in zip(mesh.polygons,data['uv']):
        for li,pair in zip(face.loop_indices,uv):surf.data[li].uv=pair
    ob['source']='out-there-29';objs.append(ob)
collection['generationSource']='Higgsfield out-there-29';collection['dimensions']='4.6 m arc, 1.5 m tread, four 1.08 m piers'
bpy.context.scene.world=bpy.data.worlds.new('Overcast daylight')
bpy.context.scene.world.color=(.37,.40,.43)
for ob in objs:ob.select_set(True)
bpy.context.view_layer.objects.active=objs[0]
out=swatches.parent/'stone-overlook.raw.glb'
bpy.ops.export_scene.gltf(filepath=str(out),use_selection=True,export_texcoords=True,export_normals=True,export_vertex_color='ACTIVE',export_extras=True)
# A native review camera and two broad daylight sources are saved with the editable masonry.
def look(obj,pos):obj.rotation_euler=(Vector(pos)-obj.location).to_track_quat('-Z','Y').to_euler()
sc=bpy.context.scene
cam=bpy.data.cameras.new('Coastal masonry review');co=bpy.data.objects.new('Review camera',cam);sc.collection.objects.link(co)
co.location=xyz(-4.4,-1.9,2.85);look(co,xyz(0,3,.38));cam.lens=35;sc.camera=co
for n,loc,power,size in [('North sky',(-3,-2,8),600,5),('Shore bounce',(5,5,4),290,5)]:
    light=bpy.data.lights.new(n,'AREA');light.energy=power;light.shape='DISK';light.size=size
    o=bpy.data.objects.new(n,light);sc.collection.objects.link(o);o.location=xyz(*loc);look(o,xyz(0,3,0))
sc.world.use_nodes=True;bg=sc.world.node_tree.nodes.get('Background');bg.inputs['Color'].default_value=(.28,.34,.37,1);bg.inputs['Strength'].default_value=.72
sc.render.engine='CYCLES';sc.cycles.samples=12;sc.cycles.use_denoising=True
sc.render.resolution_x=900;sc.render.resolution_y=660;sc.render.resolution_percentage=100
sc.view_settings.view_transform='AgX'
bpy.ops.wm.save_as_mainfile(filepath=str(research/'Stone Lookout.blend'),compress=True)
sc.render.filepath=str(swatches.parent/'native.png');bpy.ops.render.render(write_still=True)
