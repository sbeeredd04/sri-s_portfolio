"""Branch-form reconstruction of the 44 surveyed trees and their attached needle sprays."""
import json
import math
import random
import sys
from pathlib import Path

import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).parent))
from woodland_mesh import Surface, material, rgb, v

APP=Path(__file__).resolve().parents[2]
layout=json.loads((Path(__file__).parent/"outthere-fieldwork-layout.json").read_text())
args=sys.argv[sys.argv.index("--")+1:]
atlas,raw,blend=map(Path,args[:3])
mode=args[3] if len(args)>3 else "all"
is_preview=mode=="grove"
GROVE={"pine_grove_12","pine_grove_20","pine5","redwood_grove_19","redwood_grove_7"}
bpy.ops.wm.read_factory_settings(use_empty=True)
bark=material("Redwood · plate 32 vertical furrows",APP/"public/station-materials/mobile/redwood-bark/color.webp")
sprays=material("Coast redwood · articulated needle shoots",atlas,masked=True)
cells={}

def grow(site, idx):
    rng=random.Random(9035+idx*137)
    x,z=site["rootXZ"];base=site["base"];height=site["top"]-base
    hero=site["node"]=="pine_grove_12"
    redwood="redwood" in site["node"];near=site["trailDistance"]<7 or hero
    radius=site["radius"]*.94;girth=min(radius*.32,height*(.045 if hero else .029))
    phase=rng.uniform(0,math.tau)
    key=(100+idx,0) if is_preview or mode=="playable" else (math.floor((x+46)/19),math.floor((z+48)/19))
    cell=cells.setdefault(key, (Surface(),Surface(),[]))
    wood,leaf,names=cell;names.append(site["node"])
    wind=v(.36,0,-.93) if hero else v(math.cos(phase),0,math.sin(phase))
    lean=radius*(.88 if hero else rng.uniform(.06,.23))
    def axis(t):
        if hero:
            # The plate's sheltered bole turns into a flag-shaped leader on the seaward side.
            h=max(0,t);bend=.74*h**1.28+.46*max(0,(h-.61)/.39)**1.4
            side=v(-wind.z,0,wind.x)
            return v(x,base+height*t,z)+wind*lean*bend+side*(girth*.44*math.sin(h*2.0*math.pi))
        return v(x,base+height*t,z)+wind*(lean*max(0,t)**1.5)+v(math.cos(t*5+phase)-math.cos(phase),0,math.sin(t*4+phase)-math.sin(phase))*girth*.22*t

    levels=[-.009,.004,.032,.10,.25,.45,.63,.78,.91,1.]
    widths=[1.35,1.46,.98,.84,.70,.57,.43,.30,.17,.013]
    if hero:widths[-3:]=[.24,.072,.010]
    wood.tube([axis(t) for t in levels],[girth*r for r in widths],"FDF8F1",18 if near else 12,.92,phase,.19)

    for j,ground in enumerate(site["roots"]):
        a=j*math.pi/4
        reach=min(2.35,max(.35,site["radius"]*.29))
        tip=v(x+math.cos(a)*reach,ground-.04,z+math.sin(a)*reach)
        start=axis(.04)+v(math.cos(a),0,math.sin(a))*girth*.66
        middle=start.lerp(tip,.56);middle.y+=.035
        wood.tube([start,middle,tip],[girth*.31,girth*.22,.027],"E9E0C9",6,.82)

    def spray(start, direction, lateral, width, droop, row, tone):
        # Branches carry bent, two-sided ribbons with the attachment end at u=0.
        # Off-centre veins and three depth stations give the fan a nonplanar profile.
        u0,u1=.008,.991
        top=1-(row*340+7)/1024;bottom=1-(row*340+333)/1024
        rings=[]
        for t,shape in [(0,.38),(.41,1),(.76,.78),(1,.34)]:
            center=start+direction*t
            center.y+=math.sin(math.pi*t)*droop*.23-droop*t*t
            side=lateral*width*shape
            e1=center-side;e2=center+side
            e1.y-=abs(width)*.23*shape;e2.y-=abs(width)*.32*shape
            rings.append((e1,center,e2,u0+(u1-u0)*t))
        mid=(top+bottom)*.5
        for a,b in zip(rings,rings[1:]):
            leaf.face([a[0],a[1],b[1],b[0]],tone,[(a[3],bottom),(a[3],mid),(b[3],mid),(b[3],bottom)])
            leaf.face([a[1],a[2],b[2],b[1]],tone,[(a[3],mid),(a[3],top),(b[3],top),(b[3],mid)])
    if hero:
        # Irregular ascending replacement leaders carry terminal shoots. Small fans emerge from
        # the limb forks and encircle the live tip rather than leaving the bole as a bare spear.
        lateral=v(-wind.z,0,wind.x)
        for k,(base_t,reach,tilt) in enumerate([(.73,.76,-.43),(.81,.80,.63),(.86,.57,-.57),(.91,.58,.34),(.955,.41,-.34),(.98,.25,.38)]):
            start=axis(base_t);dr=(wind*.87+lateral*tilt).normalized()
            tip=start+dr*(radius*reach)+v(0,height*(1-base_t)*(.66+.04*(k%3)),0)
            elbow=start.lerp(tip,.46)+v(0,.16,0)
            wood.tube([start,elbow,tip],[girth*(.11-.012*k),.025,.004],"D2BA99",6,.8)
            for j in range(7):
                f=.17+j*.119;stem=start.lerp(tip,f)+v(0,.065*math.sin(f*math.pi),0)
                fan=(dr*(.57+.23*f)+lateral*(.61 if j%2 else -.53))
                fan=fan.normalized()*(radius*(.42-.031*k)*(.85+.22*math.sin(j)))
                fan.y+=.18+.13*f
                spray(stem,fan,v(-fan.z,0,fan.x).normalized(),fan.length*.24,.063,rng.randrange(3),"DEE4C7")
        branch_heights=[.14,.158,.18,.23,.248,.31,.334,.35,.382,.399,.49,.505,.55,.58,.60,.64,.66,.73,.748,.77,.81,.85,.866,.90,.93,.96]
    else:
        low=max(.16,min(.63,(site["crownBottom"]-base)/height))
        layers=25 if redwood else 21
        branch_heights=[low+(1-low)*(j/(layers-1))**.89 for j in range(layers)]
    for j,t in enumerate(branch_heights):
        a=(j*2.39996+phase)+rng.uniform(-.22,.22)
        if hero and j%4!=0:
            a=math.atan2(wind.z,wind.x)+((a+math.pi)%math.tau-math.pi)*.66
        radial=v(math.cos(a),0,math.sin(a));side=v(-radial.z,0,radial.x)
        fraction=(t-branch_heights[0])/(1-branch_heights[0])
        branch_radius=radius*(.22+.83*(1-fraction)**.62)*rng.uniform(.84,1.13)
        root=axis(t)
        knee=root+radial*branch_radius*.32+v(0,branch_radius*(.16 if hero else -.035),0)
        fork=root+radial*branch_radius*.66+side*(branch_radius*rng.uniform(-.1,.1))+v(0,branch_radius*.11,0)
        end=fork+radial*branch_radius*.36+v(0,branch_radius*.10,0)
        r=max(.014,girth*(.26*(1-t)+.028))
        wood.tube([root,knee,fork,end],[r,r*.70,r*.37,.012],"D8C6AA",6,.79)
        if hero and j%3!=0:
            for m in (-1,1):
                twig=knee+side*(m*.065)
                stem=(radial*.66+side*m*.35)*branch_radius*.67+v(0,.16,0)
                spray(twig,stem,v(-stem.z,0,stem.x).normalized(),branch_radius*.145,.12,rng.randrange(3),"D9DFBE")
        count=6 if near or hero else 4
        for k in range(count):
            s=(k//2+1)/(count/2+1); lateralSign=1 if k%2 else -1
            begin=knee.lerp(end,s)
            split=side*lateralSign*(.32+.17*(1-s))+radial*.32
            if hero:split+=wind*.20
            d=split*branch_radius*rng.uniform(.88,1.14)
            branchlet=begin+d*.55+v(0,.1,0);out=begin+d
            if near or k%2==1:
                wood.tube([begin,branchlet,out],[r*.43,r*.18,.009],"C8B798",4,.77)
            for m in range(2 if near else 1):
                shift=(.2 if m else -.10)
                extent=d*(.94 if m else 1.12)+radial*branch_radius*.22+side*branch_radius*shift
                cross=v(-extent.z,0,extent.x).normalized()
                cross.y=rng.uniform(-.55,.55)
                lit=rng.choice(["E9EDD3","C8D3B8","DDE2C5","E9E3C5"])
                spray(begin+d*(.29 if m else .01),extent,cross,branch_radius*(.18+.06*(1-s)),branch_radius*rng.uniform(.055,.14),rng.randrange(3),lit)
        spray(fork,end-fork+radial*branch_radius*.42,side,branch_radius*.19,branch_radius*.07,rng.randrange(3),"F0EFDA")

def grow_mid(site,index):
    # Crisp forks survive at mid distance; fine-cut shoots supply the silhouette.
    x,z=site["rootXZ"];base=site["base"];height=site["top"]-base;r=site["radius"]*.91
    near=site["trailDistance"]<8
    key=(100+index,0) if mode=="shore" else (math.floor((x+46)/25),math.floor((z+48)/25))
    wood,leaves,names=cells.setdefault(key,(Surface(),Surface(),[]))
    names.append(site["node"]);rng=random.Random(index*997)
    phase=rng.uniform(0,math.tau);lean=v(r*.28*math.cos(phase),0,r*.28*math.sin(phase))
    def trunk(t):
        return v(x,base+height*t,z)+lean*max(0,t)**1.5
    girth=min(r*.23,height*.030)
    wood.tube([trunk(t) for t in [-.007,.012,.09,.31,.57,.78,1]],
              [girth*c for c in [1.15,1.22,.85,.65,.45,.26,.013]],"DECFB6",8,.94)
    if near:
        for j in range(0,8,2):
            a=math.pi*j/4;reach=min(2.35,max(.35,site["radius"]*.29))
            foot=v(x+math.cos(a)*reach,site["roots"][j]-.04,z+math.sin(a)*reach)
            wood.tube([trunk(.032),foot],[girth*.32,.025],"DDCEB2",5,1.1)
    low=max(.16,min(.64,(site["crownBottom"]-base)/height))
    branches=46 if height>25 else 34
    for j in range(branches):
        f=j/(branches-1);t=low+(1-low)*f*.97;a=phase+j*2.399
        axis=v(math.cos(a),0,math.sin(a));side=v(-axis.z,0,axis.x)
        length=r*(1-.81*f**1.3)*rng.uniform(.89,1.12)
        base_pt=trunk(t);fork=base_pt+axis*length*.49+v(0,-length*.05,0);end=base_pt+axis*length+v(0,length*.08,0)
        wood.tube([base_pt,fork,fork.lerp(end,.59)],[girth*.19*(1-f)+.015,girth*.077*(1-f)+.01,.012],"CFBF9E",4,1.4)
        for k in [-1,1,0]:
            attach=(.62 if k==1 else .42 if k==-1 else .29)+rng.uniform(-.12,.11)
            stem=base_pt.lerp(fork,attach)
            sway=side*length*k*rng.uniform(.38,.52)
            forward=(end-stem)*rng.uniform(1.03,1.14)+sway
            transverse=v(-forward.z,0,forward.x).normalized()
            width=length*(.415 if k else .435)
            roll=(.49 if k==1 else -.56 if k==-1 else .12)+rng.uniform(-.21,.21)
            cross=transverse*math.cos(roll)+v(0,math.sin(roll),0)
            row=(j+abs(k))%3;top=1-(row*340+4)/1024;bottom=1-(row*340+336)/1024
            tint=rng.choice(["E7EDD2","C6DBB9","D6E8C2","E5EBC0"])
            tip=stem+forward;tip.y+=length*((.22 if k==1 else -.20 if k==-1 else .08)+rng.uniform(-.09,.09))
            middle=stem.lerp(tip,.53)+v(0,length*rng.uniform(-.07,.025),0)
            # Four perimeter corners carry the COMPLETE cutout. The needles
            # form their own silhouette, even where a signed fold changes plane.
            root_width=width*rng.uniform(.62,.91);tip_width=width*rng.uniform(.59,.88)
            root_edge=stem-v(0,length*.045,0);tip_edge=tip-v(0,length*.049,0)
            corners=[root_edge-cross*root_width,root_edge+cross*root_width,
                     tip_edge+cross*tip_width,tip_edge-cross*tip_width]
            uv=[(.002,bottom),(.002,top),(.998,top),(.998,bottom)]
            mid=(top+bottom)*.5
            for edge in range(4):
                next_edge=(edge+1)%4
                leaves.face([middle,corners[edge],corners[next_edge]],tint,[(.53,mid),uv[edge],uv[next_edge]])
            if k == (1 if j%2 else -1) and j%3 != 0:
                anchor=stem.lerp(middle,.78)
                drop=middle.lerp(tip,.71)+transverse*(k*.15*length)-v(0,length*.32,0)
                cross_tip=(transverse*.79+v(0,-.56*k,0))*.17*length
                leaves.face([anchor-cross_tip,anchor+cross_tip,drop+cross_tip*.79,drop-cross_tip*.79],tint,uv)
for idx,site in enumerate(layout["trees"]):
    if mode=="shore":
        if site["node"] in set(args[4:]): grow_mid(site,idx)
    elif mode=="playable":
        if site["node"] in GROVE:grow(site,idx)
        else:grow_mid(site,idx)
    elif mode=="mid":
        if site["node"] not in GROVE:grow_mid(site,idx)
    elif not is_preview or site["node"] in GROVE:
        grow(site,idx)
for (ix,iz),(wood,leaf,names) in sorted(cells.items()):
    stem=wood.object(f"Woodland_Bark_{ix}_{iz}",bark,plate="32,35")
    crown=leaf.object(f"Woodland_Sprays_{ix}_{iz}",sprays,plate="24,27,35")
    for obj in (stem,crown):obj["trees"]=",".join(names)
if mode!="shore":
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(blend),compress=True)
    bpy.ops.export_scene.gltf(filepath=str(raw),export_format="GLB",export_extras=True,export_yup=True,export_vertex_color="ACTIVE",export_normals=True)
