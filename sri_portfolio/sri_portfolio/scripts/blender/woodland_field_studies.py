"""Ecology and construction studies from the second Higgsfield Out There series."""
import math
import random
from woodland_mesh import Surface,v
from woodland_structures import beam,rocker
from woodland_ecology import fern

def ground_studies(root, materials, study):
    rings=[[v(*p) for p in row] for row in study["rings"]]
    wood,detail,flora,rock=materials; rng=random.Random(438)
    def mesh(name,material,number,make):
        s=Surface();make(s);obj=s.object(name,material,root)
        if obj:obj["expansionPlate"]=number
    def curled_bark(s):
        p=rings[11][24];a=v(.95,0,.18);n=v(-a.z,0,a.x)
        # Concave shell, torn notch and crossing seams make a shelter for a slug.
        for i in range(12):
            for j in range(10):
                def point(i,j):
                    t=i/12;q=(j/10)*math.pi;length=.68+.12*math.sin(j*.71)
                    return p+a*(length*t-.31)+n*(.19*math.cos(q))+v(0,.20*math.sin(q)+.015+.018*math.sin(4*t),0)
                w=[point(i,j),point(i+1,j),point(i+1,j+1),point(i,j+1)]
                s.face(w,"CAB28B",[(i/12,j/10),((i+1)/12,j/10),((i+1)/12,(j+1)/10),(i/12,(j+1)/10)])
                if i in (0,11):s.face([w[0],w[3],w[3]-v(0,.019,0),w[0]-v(0,.019,0)],"835333")
    mesh("CurledSpoolAndConeMound",wood,9,curled_bark)
    def slug(s):
        p=rings[11][24]+v(-.375,.029,-.035)
        seq=[p+v(.12,.004,0),p+v(.065,.013,.018),p+v(0,.024,.022),p+v(-.055,.026,.011),p+v(-.086,.034,-.012)]
        s.tube(seq,[.003,.016,.026,.022,.017],"D3A547",11)
        for e in [-1,1]:
            tip=seq[-1]+v(-.025,.023,e*.023)
            s.tube([seq[-1],tip],[.004,.0019],"D8AE49",6)
            s.tube([tip,tip+v(-.005,.002,0)],[.0022,.0016],"51412A",5)
        for k in range(9):
            h=seq[1].lerp(seq[3],k/10)
            s.face([h+v(-.008,.015,.012),h+v(.003,.019,.018),h+v(.009,.013,.009)],"AF863F")
    mesh("BananaSlugAndFeelers",detail,15,slug)
    def stump(s):
        p=rings[8][26];L=.49;axis=v(.73,.16,.43)
        s.tube([p,p+axis*.31,p+axis*L],[.115,.143,.141],"D8C5A5",11,.73,fluting=.19)
        for j in range(5):
            a=j*math.tau/5;pt=p+v(math.cos(a)*.095,.036,math.sin(a)*.087)
            s.tube([pt,pt+v(math.cos(a)*.21,-.061,math.sin(a)*.21)],[.055,.013],"BAA07D",6,.78)
    mesh("TornButtressRootSection",wood,10,stump)
    def face(s):
        p=rings[8][26]+v(.73,.16,.43)*.49;axis=v(.73,.16,.43).normalized()
        n=axis.cross(v(0,1,0)).normalized();u=n.cross(axis).normalized()
        for i in range(9):
            r0=i*.014;r1=(i+1)*.014
            for j in range(13):
                def pt(r,j):
                    a=j*math.tau/13
                    return p+axis*.009+(n*math.cos(a)*(1+.09*math.sin(3*a))+u*math.sin(a))*r
                s.face([pt(r0,j),pt(r1,j),pt(r1,j+1),pt(r0,j+1)],["B99870","9E7656","BD9E76"][i%3])
    mesh("ButtressGrowthRings",detail,10,face)
    def fire(s):
        p=rings[10][35]
        # Hollow ribbed snag. The interrupted front exposes the actual dark interior.
        sides=15
        for j in range(sides):
            a=j*math.tau/sides;b=(j+1)*math.tau/sides
            if j in (8,9,10):continue
            def pt(a,h,r):
                return p+v(r*math.cos(a)+h*.09,h,r*math.sin(a))
            h=.49+.17*math.sin(j*.79)**2
            s.face([pt(a,0,.26),pt(b,0,.26),pt(b,h,.18),pt(a,h+.06,.17)],"967451",[(j/4,0),((j+1)/4,0),((j+1)/4,1),(j/4,1)])
            s.face([pt(a,h+.06,.17),pt(b,h,.18),pt(b,h-.008,.12),pt(a,h+.04,.12)],"AC8970")
            s.face([pt(a,0,.16),pt(a,h+.04,.12),pt(b,h-.008,.12),pt(b,0,.16)],"41382D")
    mesh("DouglasFirSnag",wood,13,fire)
    def shoots(s):
        p=rings[9][20];axis=[p,p+v(.02,.13,0),p+v(.15,.19,-.014),p+v(.22,.23,-.034)]
        s.tube(axis,[.070,.067,.060,.042],"AD997F",9,.8)
        for i in range(3):fern(s,*(axis[1+i]+v(0,.041,0)),.12+.027*i,i+81)
    mesh("WindfallFernRecruits",flora,11,shoots)
    def berry(s):
        p=rings[11][28]
        for k in range(5):
            a=k*2.4;d=v(math.cos(a),0,math.sin(a));q=p+d*.28+v(0,.24+k*.034,0)
            s.tube([p,p.lerp(q,.48)+v(0,.06,0),q],[.008,.006,.003],"9F5C48",6)
            for j in range(5):
                base=p.lerp(q,.42+j*.105)+v(0,.028,0);side=v(-d.z,0,d.x)*(-1 if j%2 else 1)
                center=base+side*.046;s.face([base,center-d*.016,base+side*.083,center+d*.019],"536D49")
                fruit=base+v(0,-.02,0);s.tube([fruit-v(0,.015,0),fruit,fruit+v(0,.012,0)],[.006,.016,.009],"713F58",8)
    mesh("HuckleberryFruitAndTwigs",flora,14,berry)
    def silt(s):
        trail=[rings[4+i][17+i//2] for i in range(8)]
        for i,(p,q) in enumerate(zip(trail,trail[1:])):
            n=v(-(q-p).z,0,(q-p).x).normalized()*.065
            s.face([p+n+v(0,.014,0),q+n+v(0,.014,0),q-n+v(0,.014,0),p-n+v(0,.014,0)],"B39F7C")
    mesh("SandFilledRootRunnel",detail,12,silt)
    def lichen(s):
        p=rings[8][19];rocker(s,p.x,p.y+.048,p.z,.42,.21,.29,42)
    mesh("MossCushions_Grove",rock,16,lichen)
    def crust(s):
        p=rings[8][19]
        for j in range(14):
            x,z=rng.uniform(-.085,.085),rng.uniform(-.059,.059);r=rng.uniform(.012,.030);c=p+v(x,.149,z)
            vs=[c+v(r*math.cos(k*math.tau/7),.002*math.sin(k),r*math.sin(k*math.tau/7)) for k in range(7)]
            s.face(vs,["B5B995","ABAB7E","BAC0A4"][j%3])
    mesh("SaltFogLichenCrust",flora,16,crust)
    def fern_litter(s):
        for j in range(21):
            p=rings[rng.randrange(6,13)][rng.randrange(18,35)];a=rng.random()*math.tau
            d=v(math.cos(a),0,math.sin(a));n=v(-d.z,0,d.x);radius=rng.uniform(.06,.14)
            s.face([p+v(0,.012,0)-n*radius*.35,p+v(0,.023,0)+d*radius,p+n*radius*.45+v(0,.021,0),p-d*radius*.3+v(0,.016,0)],"DBD3B4")
    mesh("LitterFernMargin_Grove",wood,26,fern_litter)

def trail_joints(sites,group,cedar,hardware,rock,gravel):
    # The footbridge and floating work deck share a frame with the assemblies they support.
    bridge=sites["boardwalk"];near,far=bridge["link"];start=v(near[0],bridge["linkFloor"][0],near[1]);end=v(far[0],bridge["linkFloor"][1],far[1])
    dr=(end-start).normalized();normal=v(-dr.z,0,dr.x).normalized()
    def emit(name,num,material,fn):
        obj=group("FieldStudy_"+str(num)+"_"+name,None);s=Surface();fn(s)
        item=s.object(name,material,obj);item["expansionPlate"]=num
    def toe(s):
        for side in (-1,1):
            cx=start+dr*.49+normal*(side*.67)
            s.box(cx-v(0,.19,0),(.36,.20,.40),"C0BAA7")
            s.box(cx-v(0,.073,0),(.17,.050,.20),"6E7470")
    emit("BridgeBearingAndSpreadFooting",28,rock,toe)
    def gate(s):
        # The latch swings into a permanent side pocket, parallel to visitor movement.
        for t in [.75,1.79]:
            p=start+dr*t+normal*.83
            beam(s,p-v(0,.11,0),p+v(0,.96,0),.11,.11,"D7CAAC")
        p=start+dr*.77+normal*.83;q=start+dr*1.76+normal*.83
        for h in [.32,.78]:beam(s,p+v(0,h,0),q+v(0,h,0),.075,.092,"DFD3B8")
        beam(s,p+v(0,.32,0),q+v(0,.78,0),.056,.065,"BCA98E")
    emit("OpenRangerGateInPocket",30,cedar,gate)
    def hinge(s):
        # Revision 30 shows a two-knuckle strap hinge and an open projecting latch cup.
        p=start+dr*.77+normal*.84;q=start+dr*1.76+normal*.84
        for h in [.32,.78]:
            center=p+v(0,h,0)
            s.tube([center-v(0,.077,0),center+v(0,.079,0)],[.025,.025],"706953",10)
            beam(s,center,center+dr*.28,.039,.065,"80755E")
            for t in [.10,.21]:
                off=center+dr*t
                s.tube([off-normal*.025,off+normal*.026],[.017,.017],"A49A79",7)
        beam(s,q+v(0,.79,0),q+normal*.078+v(0,.79,0),.031,.045,"736C56")
        beam(s,q+normal*.078+v(0,.78,0),q+normal*.078+v(0,.85,0),.03,.034,"8D7F64")
    emit("RangerGateHingeAndCatch",30,hardware,hinge)
    jet=sites["jetty"];c=v(jet["x"],jet["base"]+.27,jet["z"])
    xaxis=v(math.cos(jet["yaw"]),0,-math.sin(jet["yaw"]));zaxis=v(math.sin(jet["yaw"]),0,math.cos(jet["yaw"]))
    front=c+zaxis*(jet["depth"]*.48)
    railpts=[front-xaxis*.82-zaxis*.52,front-xaxis*.82,front,front+xaxis*.82,front+xaxis*.82-zaxis*.52]
    def dipping(s):
        # A low timber cap wraps both outer corners, with a kick strip at deck level.
        for p in railpts:
            beam(s,p+v(0,.015,0),p+v(0,.62,0),.062,.073,"C0A286")
        for p,q in zip(railpts,railpts[1:]):
            for h,w,depth in [(.63,.117,.065),(.10,.043,.097)]:
                beam(s,p+v(0,h,0),q+v(0,h,0),w,depth,"CDB190")
    emit("PondDippingRailAndToeKick",31,cedar,dipping)
    def copper_feet(s):
        for p in railpts:
            q=p-zaxis*.046
            s.box(q+v(0,.077,0),(.087,.148,.017),"AA775E")
            s.box(q-zaxis*.030+v(0,.014,0),(.090,.017,.094),"A47A60")
            for y in [.059,.113]:
                start=q+v(0,y,0)
                s.tube([start-zaxis*.009,start-zaxis*.018],[.013,.010],"B38B69",8)
    emit("PondRailCopperBrackets",31,hardware,copper_feet)
    def guide(s):
        site=sites["cable"];p=v(*site["approach"]["near"]);side=v(math.cos(site["yaw"]),0,-math.sin(site["yaw"]))
        # Stone curbs flank the upper bearing, leaving the stair/passing width free.
        for j in range(3): 
            q=p+side*(.94+j*.25);rocker(s,q.x,q.y-.15,q.z,.24,.22,.30,91+j)
    emit("BluffGuideStone",29,rock,guide)
    def kick(s):
        site=sites["fallen"];ax=v(math.sin(site["yaw"]),0,math.cos(site["yaw"]))
        side=v(math.cos(site["yaw"]),0,-math.sin(site["yaw"]))
        p=v(site["x"],site["base"]-.06,site["z"])+side*.48
        for sign in (-1,1):
            for t in [-1,0,1]:
                q=p+ax*t*.96;s.tube([q-v(0,.12,0),q+v(0,.13,0)],[.039,.037],"B9A178",7)
        s.tube([p-ax*1.12,p,p+ax*1.13],[.061,.064,.055],"AE916E",9,.67)
    emit("WindfallProtectionEdging",32,cedar,kick)
    def boot(s):
        site=sites["gauge"];end=v(*site["approach"]["far"]);start=v(*site["approach"]["near"]);dr=(start-end).normalized();side=v(dr.z,0,-dr.x).normalized()
        p=end+dr*.08+side*.62
        # One 29 cm impression on its own 0–1 island, soft-toed and rounded at the heel.
        outline=[(-.047,-.146),(.035,-.149),(.056,-.106),(.052,-.023),(.065,.059),(.053,.130),(.021,.145),(-.041,.137),(-.062,.102),(-.063,.039),(-.046,-.033),(-.057,-.102)]
        s.face([p+side*x+dr*z+v(0,.012,0) for x,z in outline],"CBC1AC",[(x/.14+.5,z/.302+.5) for x,z in outline])
    emit("WetBankBootTread",23,gravel,boot)
    def alder_rounds(s):
        p=v(-7.02,4.33,39.29);axis=v(.5,.84,.1).normalized()
        for j in range(2):
            a=p+v(.15*j,0,.043*j);s.tube([a-v(0,.12,0),a,a+axis*(.08+j*.035)],[.054,.065,.061],"E1D2B0",12,.68)
    emit("SplitAlderRounds",24,cedar,alder_rounds)
