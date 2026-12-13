"""Original instanced furniture and garden forms for Sri's Field Station."""
from pathlib import Path
import math
import random
import sys

import bpy
from mathutils import Vector

sys.path.insert(0,str(Path(__file__).resolve().parent))
from build_made_studio import Mesh, PALETTE, palette_material

APP=Path(__file__).resolve().parents[2]
OUT=APP/'public/models'
PALETTE.update({
    'iron': '394649', 'ironLight': '536265', 'hardware': '767A74',
    'copperCap': 'A07754', 'benchOil': '855C42', 'benchEnd': 'A97752',
    'picnicOak': 'B79065', 'picnicGrain': 'C4A076', 'warmLens': 'FFE7B3',
    'dustyTeal': '517A72', 'binRim': '385454', 'enamel': 'A24A41', 'redEdge':'CB6756',
    'terra': '9A594D', 'terraEdge': 'AB6B56', 'ceramic': 'A1ACA0', 'ceramicShade': '778B84',
    'plantSoil': '484237', 'stem': '697C51',
    'fernDark': '435F41', 'fernMid': '55774B', 'fernPale': '78995C',
    'leafDeep': '314D42', 'leafTop': '537753', 'leafRidge': '739361', 'leafMoss': '687847',
    'bark': '6F563F', 'barkRidge': '85684D', 'barkDeep': '554538',
    'liveOak': '566947', 'sageOak': '719064', 'darkOak': '435840', 'newOak': '879B68',
    'firDeep': '354D43', 'firMid': '49634E', 'firLight': '687853',
    'pineDeep': '3A5849', 'pineMid': '536F52', 'pineLight': '788A55',
})


def v(x,y,z): return Vector((x,-z,y))


def box(m,p,s,t,edge=0):
    args=(v(*p),(s[0],s[2],s[1]))
    if edge:m.bevel_box(*args,edge,t)
    else:m.box(*args,t)


def rod(m,a,b,r,t,n=8):
    m.rod(v(*a),v(*b),r,t,n)


def ring(m,x,z,profile,n,tones,phase=0,caps=False):
    """A lathed profile in metres, from base to upper lip."""
    rows=[[v(x+r*math.cos(-i*math.tau/n+phase),y,z+r*math.sin(-i*math.tau/n+phase))
           for i in range(n)] for y,r in profile]
    if caps:m.face(rows[0][::-1],tones[0])
    for j,(a,b) in enumerate(zip(rows,rows[1:])):
        for i in range(n):
            k=(i+1)%n
            m.face((a[i],a[k],b[k],b[i]),tones[j%len(tones)])
    if caps:m.face(rows[-1],tones[-1])


def bench(m):
    # Bent steel runners and independently fastened oil-finished redwood.
    for x in [-.43,.43]:
        for z in [-.19,.19]:
            box(m,(x,.023,z),(.106,.046,.105),'iron',.008)
        for a,b in [((x,.035,.19),(x,.425,.16)),((x,.035,-.197),(x,.435,-.15)),
                    ((x,.423,-.166),(x,.423,.17)),((x,.392,-.157),(x,.825,-.222))]:
            rod(m,a,b,.029,'iron',8)
        rod(m,(x,.61,-.198),(x,.592,.174),.019,'ironLight',8)
        rod(m,(x,.592,.174),(x,.426,.16),.019,'iron',8)
    for j in range(4):
        box(m,(0,.446,-.146+j*.092),(1.165,.044,.076),'benchOil' if j%2 else 'benchEnd',.007)
    for j in range(3):
        box(m,(0,.685+j*.076,-.171-j*.016),(1.165,.066,.035),'benchOil' if j%2 else 'benchEnd',.007)
    for x in [-.43,.43]:
        for j in range(4):
            z=-.146+j*.092
            rod(m,(x,.468,z),(x,.472,z),.009,'hardware',6)


def street_lamp(m,lens):
    # Civic spine with short forged arms and recognisable amber opal heads.
    ring(m,0,0,[(0,.176),(.025,.193),(.085,.193),(.112,.136),(.22,.128),
               (.26,.081),(2.93,.047),(3.24,.043)],18,['iron','ironLight','iron','iron','hardware','iron'],caps=True)
    ring(m,0,0,[(.34,.086),(.405,.086),(.427,.066)],16,['ironLight','iron'],caps=False)
    for s in [-1,1]:
        elbow=[(0,3.11,0),(.115*s,3.23,0),(.20*s,3.23,0),(.232*s,3.15,0)]
        for a,b in zip(elbow,elbow[1:]):rod(m,a,b,.024,'iron',10)
        x=.224*s
        ring(m,x,0,[(3.09,.072),(3.123,.110),(3.177,.102)],16,['iron','ironLight'],caps=True)
        profile=[(3.16,.055),(3.22,.102),(3.35,.119),(3.51,.091),(3.57,.056)]
        ring(lens,x,0,profile,20,['warmLens'],caps=True)
        for k in range(5):
            a=(k+.5)*math.tau/5
            rod(m,(x+.098*math.cos(a),3.19,.098*math.sin(a)),
                (x+.093*math.cos(a),3.53,.093*math.sin(a)),.01,'iron',6)
        ring(m,x,0,[(3.54,.108),(3.58,.118),(3.63,.093),(3.72,.032),
                    (3.79,.021),(3.825,.012)],16,['copperCap','iron','iron','iron','copperCap'],caps=True)
    ring(m,0,0,[(3.24,.069),(3.29,.067),(3.35,.035),(3.44,.013)],14,['iron','ironLight','copperCap'],caps=True)


def picnic(m):
    # Replacement for the public court table. Oak boards sit on two
    # tapered A-frames; benches stay aligned with the original long axis.
    for s in [-1,1]:
        x=s*.79
        for d in [-1,1]:
            for z in [.62,.85]:
                rod(m,(x,.045,d*z),(x,.695,d*.26),.042,'binRim',6)
            box(m,(x,.026,d*.79),(.122,.052,.235),'iron',.006)
        box(m,(x,.387,0),(.095,.095,2.65),'dustyTeal',.010)
        box(m,(x,.667,0),(.120,.101,.81),'dustyTeal',.010)
    for i in range(5):
        box(m,(0,.711,(i-2)*.158),(2.240,.070,.151),
            'picnicOak' if i%2 else 'picnicGrain',.011)
    for s in [-1,1]:
        for j in range(3):
            z=s*(1.047+j*.151)
            box(m,(0,.439,z),(2.240,.065,.144),'picnicOak' if j%2 else 'picnicGrain',.010)
    for x in [-.79,.79]:
        for j in [-2,-1,1,2]:
            rod(m,(x,.744,j*.158),(x,.748,j*.158),.0075,'hardware',6)


def trash(m):
    # Fluted enamel shell, lift-off rim and deep shaded liner.
    ring(m,0,0,[(0,.220),(.045,.244),(.110,.244),(.126,.216)],22,['binRim','iron','binRim'],caps=True)
    ring(m,0,0,[(.105,.215),(.69,.263),(.745,.270),(.784,.271),(.803,.224),
               (.777,.202),(.674,.194)],26,['binRim','dustyTeal','binRim','ironLight','binRim'],caps=False)
    for j in range(24):
        a=j*math.tau/24
        rod(m,(.219*math.cos(a),.137,.219*math.sin(a)),
            (.264*math.cos(a),.737,.264*math.sin(a)),.009,'dustyTeal',5)
    rod(m,(-.273,.689,0),(-.366,.689,0),.022,'iron',8)
    rod(m,(.273,.689,0),(.366,.689,0),.022,'iron',8)
    ring(m,0,0,[(.666,.195),(.675,.195)],22,['iron'],caps=True)


def hydrant(m):
    ring(m,0,0,[(0,.097),(.048,.114),(.079,.111),(.102,.092),(.584,.080),
               (.625,.105),(.662,.104),(.727,.075),(.773,.033),(.794,.027)],
         14,['iron','enamel','redEdge','enamel','redEdge','enamel'],caps=True)
    for s in [-1,1]:
        rod(m,(.061*s,.385,0),(.125*s,.385,0),.048,'enamel',10)
        rod(m,(.113*s,.385,0),(.133*s,.385,0),.043,'redEdge',6)
    rod(m,(0,.39,.052),(0,.39,.139),.061,'enamel',10)
    rod(m,(0,.39,.12),(0,.39,.144),.052,'redEdge',8)
    for j in range(6):
        a=j*math.tau/6
        x,z=.087*math.cos(a),.087*math.sin(a)
        rod(m,(x,.080,z),(x,.095,z),.010,'iron',6)


def leaf(m,start,end,width,lift,tones):
    middle=start.lerp(end,.52)
    forward=(end-start).normalized()
    across=forward.cross(Vector((0,0,1))).normalized()*width
    crest=middle+Vector((0,0,lift))
    m.face((start,middle-across,crest),tones[0])
    m.face((start,crest,middle+across),tones[1])
    m.face((middle-across,end,crest),tones[2])
    m.face((crest,end,middle+across),tones[1])


def fern(m,low=False):
    fronds=7 if low else 11
    levels=6 if low else 11
    for j in range(fronds):
        a=j*2.39996
        dx,dz=math.cos(a),math.sin(a)
        length=.40+.067*math.sin(j*3.1 + .5)
        height=.29+.07*math.cos(j*.9)
        def stem(t):return v(length*t*dx,.008+height*math.sin(t*2.03),length*t*dz)
        for k in range(levels):
            f=k/levels;g=(k+1)/levels
            m.rod(stem(f),stem(g),.009*(1-f*.8),'stem',4)
            if k==0:continue
            for s in [-1,1]:
                reach=(.045+.062*math.sin(f*math.pi))*(1-f*.63)
                point=stem(f)
                end=point+v(dx*reach*.58-dz*reach*s,.018,dz*reach*.58+dx*reach*s)
                leaf(m,point,end,reach*.24,.013,('fernDark','fernMid','fernPale'))


def plant(m,tall):
    height=1.28 if tall else .79
    pot=.253 if tall else .242
    tone='ceramic' if tall else 'terra'
    accent='ceramicShade' if tall else 'terraEdge'
    ring(m,0,0,[(0,.118),(.028,.141),(.051,.142),(.219,.179),(pot,.189),
              (pot+.022,.191),(pot+.024,.166),(pot-.018,.159),(pot-.043,.151)],
         18,[accent,tone,tone,tone,accent,accent,tone,tone],caps=True)
    ring(m,0,0,[(pot-.044,.15),(pot-.042,.151)],18,['plantSoil'],caps=True)
    for j in range(9 if tall else 12):
        t=j/(8 if tall else 11)
        angle=j*2.3999+.48
        dx,dz=math.cos(angle),math.sin(angle)
        if tall:
            y=.56+.58*t;span=.174+.092*(1-t)
            start=v(.022*dx,y-.11,.022*dz)
            rod(m,(0,pot-.023,0),(.023*dx,y-.11,.023*dz),.009,'stem',5)
            middle=v(span*.47*dx,y-.042,span*.50*dz)
            end=v(span*dx,min(height,y+.19),span*dz)
        else:
            y=.47+.25*t;span=.247+.048*math.sin(j*1.1)
            start=v(.077*dx,y-.077,.077*dz)
            rod(m,(0,pot-.023,0),(.077*dx,y-.077,.077*dz),.008,'stem',5)
            middle=v(span*.55*dx,y+.061,span*.55*dz)
            end=v(span*dx,min(height,y+.04),span*dz)
        w=(.048 if tall else .087)*(.80+.21*math.sin(j*1.3)**2)
        leaf(m,start,middle,w*.85,.018,('leafDeep','leafTop','leafRidge'))
        leaf(m,middle,end,w,.020,('leafDeep','leafTop','leafMoss'))


def clot(m,center,rx,ry,rz,n,rng,tones):
    """Closed, irregular pads on woody limbs, with opaque colored volume."""
    thickness=[rng.uniform(.81,1.14) for _ in range(n)]
    rows=[]
    for y,scale in [(-.5,.60),(.04,1),(.46,.76)]:
        rows.append([center+v(rx*math.cos(i*math.tau/n)*scale*thickness[i],
                              ry*(y+rng.uniform(-.13,.13)),
                              rz*math.sin(i*math.tau/n)*scale*thickness[i]) for i in range(n)])
    a,b,c=rows
    lower=center+v(0,-.59*ry,0);top=center+v(.14*rx,.71*ry,-.07*rz)
    for j in range(n):
        k=(j+1)%n
        m.face((lower,a[j],a[k]),tones[0])
        m.face((a[j],b[j],b[k],a[k]),tones[(j+1)%len(tones)])
        m.face((b[j],c[j],c[k],b[k]),tones[(j+2)%len(tones)])
        m.face((c[j],top,c[k]),tones[(j+2)%len(tones)])


def oak(m,large,low):
    # Rounded California oak mass with asymmetric structural branches.
    h=18.8 if large else 4.45
    rx=11.6 if large else 1.43
    rz=9.25 if large else 2.04
    radius=.67 if large else .085
    n=8 if low else 12
    stem=[(0,0,0),(.02*rx,.17*h,-.012*rz),(.04*rx,.35*h,.048*rz),(-.04*rx,.57*h,.12*rz),(-.12*rx,.76*h,.09*rz)]
    for i,(a,b) in enumerate(zip(stem,stem[1:])):rod(m,a,b,radius*(1-.18*i),'bark' if i%2 else 'barkRidge',n)
    rng=random.Random(1823 if large else 911)
    branch_count=7
    for j in range(branch_count):
        a=j*2.39996+.60;dx,dz=math.cos(a),math.sin(a)
        edge=.60+rng.uniform(-.09,.09)
        top=h*(.66+rng.uniform(-.12,.04))
        root=stem[1+j%3]
        elbow=(dx*rx*edge*.54,top*.82,dz*rz*edge*.53)
        tip=(dx*rx*edge,top,dz*rz*edge)
        rod(m,root,elbow,radius*(.41 if j%2 else .49),'barkDeep',n)
        rod(m,elbow,tip,radius*.22,'barkRidge',n)
        tones=('darkOak','liveOak','sageOak','newOak')
        clot(m,v(*tip),rx*.29,h*.31,rz*.30,8 if low else 12,rng,tones)
        if not low:
            for k in [-1,1]:
                e=(tip[0]+.185*rx*k,tip[1]+(.04 if k<0 else -.05)*h,tip[2]+k*.145*rz)
                rod(m,elbow,e,radius*.12,'barkRidge',6)
                clot(m,v(*e),rx*.17,h*.194,rz*.174,9,rng,tones)
    clot(m,v(-.08*rx,.81*h,.10*rz),rx*.42,.25*h,rz*.40,9 if low else 15,rng,('darkOak','liveOak','sageOak','newOak'))


def conifer(m,fir,low):
    h=18.65 if fir else 5.48
    width=3.09 if fir else 2.03
    rad=width*.132
    rng=random.Random(834 if fir else 394)
    n=8 if low else 12
    ring(m,0,0,[(0,rad*1.2),(.13*h,rad*.72),(.42*h,rad*.57),(.70*h,rad*.36),(.95*h,.025)],
         n,['barkDeep','bark','barkRidge','bark'],caps=True)
    tones=('firDeep','firMid','firLight') if fir else ('pineDeep','pineMid','pineLight')
    levels=6 if fir else 5
    for i in range(levels):
        t=i/(levels-1)
        y=h*((.31 if fir else .36)+t*.56)
        reach=width*(1-t*.835)
        for j in range(5 if low else 7):
            a=j*math.tau/(5 if low else 7)+i*1.37
            d=rng.uniform(.80,1.08)
            dx,dz=math.cos(a)*reach*d,math.sin(a)*reach*d
            tip=(dx*.71,y-.047*h*(1-t),dz*.71)
            rod(m,(0,y,0),tip,rad*.14,'barkDeep',5)
            clot(m,v(*tip),reach*.31,h*(.090 if fir else .148)*(1-t*.60),reach*.29,6 if low else 9,rng,tones)
            if not low:
                inner=(dx*.44-.115*reach,y+.032*h,dz*.44+.104*reach)
                clot(m,v(*inner),reach*.23,h*.072*(1-t*.56),reach*.22,7,rng,tones)
    clot(m,v(.022*width,.954*h,-.021*width),width*.13,.066*h,width*.135,8,rng,tones)


FURNITURE={
    'bench-wooden':bench, 'picnic-table':picnic, 'trash-can':trash, 'fire-hydrant':hydrant,
    'plant-leafy':lambda m:plant(m,False), 'plant-tall':lambda m:plant(m,True),
}
LODS={
    'tree-broadleaf':lambda m,l:oak(m,True,l), 'tree-small-broadleaf':lambda m,l:oak(m,False,l),
    'tree-fir':lambda m,l:conifer(m,True,l),'tree-pine-dense':lambda m,l:conifer(m,False,l),
    'fern':fern,
}


def export(name):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    mat=palette_material('FieldStation_VertexPalette',.83)
    def shape(label,model,*args):
        m=Mesh()
        model(m,*args)
        obj=m.object(label,mat,None)
        obj['authoredSource']='scripts/blender/build_field_station_furnishings.py'
        obj['assetOrigin']='Original authored geometry and vertex palette'
    if name in LODS:
        for level in [0,1]:shape(name+f'_LOD{level}',LODS[name],bool(level))
    elif name=='street-lamp':
        shell,lens=Mesh(),Mesh()
        street_lamp(shell,lens)
        shell.object(name,mat,None)
        lens.object(name+'-lenses',palette_material('FieldStation_Opal_Bulb',.51),None)
    else:
        shape(name,FURNITURE[name])
    params=dict(filepath=str(OUT/(name+'.glb')),export_format='GLB',export_yup=True,
                export_apply=False,export_vertex_color='ACTIVE',export_all_vertex_colors=True,
                export_normals=True,export_extras=True,export_animations=False)
    bpy.ops.export_scene.gltf(**params)


if __name__=='__main__':
    for name in [*FURNITURE,'street-lamp',*LODS]:
        export(name)
