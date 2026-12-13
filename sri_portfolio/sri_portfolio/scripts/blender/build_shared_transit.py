"""Working bay details from the fifteen shared transit plates. All positions are metres."""
import json, math, sys
from pathlib import Path
import bpy
sys.path.insert(0,str(Path(__file__).parent))
from woodland_mesh import Surface,material,v
from woodland_structures import beam
from mathutils import Vector
from math import sin,cos,pi,tau

args=sys.argv[sys.argv.index("--")+1:]
raw,blend,transfer_art=map(Path,args)
bpy.ops.wm.read_factory_settings(use_empty=True)
metal=material("Transit | hot-dip iron, enamel, patinated brass",roughness=.55)
metal.node_tree.nodes.get("Principled BSDF").inputs["Metallic"].default_value=.25
art=material("Island transfers | printed marine enamel",transfer_art,roughness=.78)
SAGE="648D86";IRON="46555A";PALE="BEC6AE";BRASS="BC9860";CREAM="DED7BB";GOLD="E5B55D";RUST="A65B4E";DARK="29363A";STEEL="A7AC9F";WOOD="977A56"
def root(name):
    obj=bpy.data.objects.new(name,None);bpy.context.collection.objects.link(obj);return obj
def ob(name,g,n,fn,mat=metal):
    s=Surface();fn(s);o=s.object(name,mat,g);o["sharedStationStudy"]=n;return o
def rod(s,p,q,r,c=STEEL,sides=10):
    s.tube([v(*p),v(*q)],[r,r],c,sides)
def bend(s,pts,r,c,sides=8):
    s.tube([v(*p) for p in pts],[r]*len(pts),c,sides)
def cylinder(s,p,ax,r,length,c,sides=16):
    p=v(*p);half=v(*ax).normalized()*length*.5
    rod(s,p-half,p+half,r,c,sides)
def disc(s,p,axis,profile,colors=None,sides=20):
    p=v(*p);ax=v(*axis).normalized()
    for i,((a,r),(b,t)) in enumerate(zip(profile,profile[1:])):
        s.tube([p+ax*a,p+ax*b],[r,t],colors[i%len(colors)] if colors else IRON,sides)
def bolt(s,p,axis,r=.024):
    cylinder(s,p,axis,r*1.22,.008,STEEL,12);cylinder(s,v(*p)+v(*axis)*.007,axis,r,.017,BRASS,6)

car=root("SummitCabinFittings")
def grip(s):
    # A compact ratchet below the line; the original hanger still owns cable contact.
    for x in [-.057,.057]:
        bend(s,[(x,2.26,-.27),(x,2.38,-.15),(x,2.48,-.035),(x,2.51,.14)],.028,RUST)
    for z,y in [(-.17,2.38),(.01,2.48)]:
        cylinder(s,(0,y,z),(1,0,0),.044,.16,IRON)
        for sign in (-1,1):bolt(s,(sign*.086,y,z),(sign,0,0))
    for k in range(9):
        a=(-.25+k*.20);z=-.12+.138*sin(a);y=2.31+.138*cos(a)
        rod(s,(-.065,y,z),(.065,y,z),.009,BRASS,5)
    p=v(-.18,2.24,.21)
    disc(s,p,(0,1,0),[(0,.024),(.029,.027),(.06,.067),(.083,.097),(.087,.098)], [IRON,BRASS,GOLD,BRASS])
    rod(s,(-.18,2.25,.21),(-.18,2.20,.21),.009,BRASS)
    bend(s,[(-.11,2.36,.09),(-.16,2.359,.12),(-.20,2.32,.19)],.009,BRASS)
ob("SummitGripPawlAndBell",car,3,grip)
def straps(s):
    # Existing leather loops stay between the same rail and passenger eye.
    for side in (-1,1):
        x=side*.48
        for z in (-.42,.39):
            cylinder(s,(x,1.817,z),(0,0,1),.024,.040,BRASS,14)
            for d in (-.027,.027):bolt(s,(x+d,1.794,z),(1 if d>0 else -1,0,0),.008)
            for dz in (-.013,.013):rod(s,(x,1.807,z+dz),(x,1.759,z+dz),.006,BRASS)
ob("StrapPivotFerrules",car,5,straps)
def step(s):
    for sign in (-1,1):
        s.box((0,.182,sign*1.112),(.76,.004,.040),STEEL)
        for i in range(16):
            x=(i-7.5)*.045
            bend(s,[(x-.011,.185,sign*1.099),(x,.185,sign*1.122),(x+.013,.185,sign*1.115)],.0028,DARK,4)
        for x in (-.339,.339):cylinder(s,(x,.185,sign*1.107),(0,1,0),.009,.003,BRASS,8)
ob("CabinFlushThresholdPlate",car,6,step)

pilot=root("PilotLaunchFittings")
def guard(s):
    # The grille is open to the wake; its upper rails land on the stern cap.
    for x in (-.49,.49):
        bend(s,[(x,.45,-2.42),(x,.47,-2.62),(x*.95,.42,-2.78),(x*.83,.04,-2.85),(x*.76,-.18,-2.76),(x*.82,-.23,-2.43)],.031,IRON,10)
        for z,y in [(-2.45,.47),(-2.47,-.20)]:bolt(s,(x,y,z),(0,0,-1),.027)
    for h,z in [(.42,-2.77),(.22,-2.82),(.01,-2.84),(-.17,-2.76)]:
        bend(s,[(-.45,h,z+.03),(-.33,h,z),(.33,h,z),(.45,h,z+.03)],.022,STEEL)
    for x in [-.35,-.18,0,.18,.35]:rod(s,(x,-.18,-2.77),(x,.42,-2.765),.012,IRON)
    for x in [-.54,.54]:
        bend(s,[(x,.52,-2.30),(x,.78,-2.38),(x*.86,.88,-2.52),(x*.18,.88,-2.52)],.025,STEEL)
        cylinder(s,(x,.53,-2.30),(0,1,0),.040,.025,BRASS)
    rod(s,(-.13,.88,-2.52),(.13,.88,-2.52),.025,STEEL)
ob("LaunchOpenSternPropellerGuard",pilot,11,guard)
def hood(s):
    # A half hood at the forward side leaves the live compass card and its hit area open to the stern seat.
    x,y,z=-.32,1.,-.83
    for j in range(16):
        a=j*pi/16;b=(j+1)*pi/16
        def pp(t,h,r):return v(x+cos(t)*r,y+h,z+sin(t)*r)
        h1=.035+.072*sin(a);h2=.035+.072*sin(b)
        s.face([pp(a,-.009,.144),pp(b,-.009,.144),pp(b,h2,.134),pp(a,h1,.134)],IRON)
        s.face([pp(a,h1,.134),pp(b,h2,.134),pp(b,h2-.009,.121),pp(a,h1-.009,.121)],BRASS)
    s.box((.569,.776,.577),(.098,.056,.135),IRON)
    for i in (0,1):
        x=.546+i*.041;bend(s,[(x,.785,.58),(x,.84,.54),(x,.852,.5)],.008,STEEL)
        cylinder(s,(x,.852,.495),(1,0,0),.013,.035,RUST if i else DARK)
ob("LaunchBinnacleHoodAndControlHead",pilot,13,hood)

ferry=root("PassengerFerryFittings")
def fender(s):
    for side in (-1,1):
        x=side*1.852
        bend(s,[(side*1.60,.61,-4.86),(side*1.78,.60,-4.28),(x,.59,-3.85),(side*1.917,.61,-2.4)],.047,DARK,10)
        x=side*1.908;z=-3.77
        s.tube([v(x,.375,z),v(x+.025*side,.43,z),v(x+.025*side,.61,z),v(x,.666,z)],[.072,.10,.10,.060],"A49C80",18)
        for j in range(10):
            for sign in (-1,1):
                pts=[]
                for k in range(12):
                    u=k/11;a=j*tau/10+sign*u*2.1;r=.068+.033*sin(pi*u)**.7
                    pts.append((x+(r*cos(a)+.025)*side,.381+.276*u,z+r*sin(a)))
                bend(s,pts,.007,"CEBC93" if (j+sign)%3 else "AD9872",5)
        bend(s,[(x,.63,z-.05),(x,.73,z-.08),(side*1.81,.91,z-.12),(side*1.747,1.13,z-.17),(side*1.77,1.18,z-.14),(side*1.80,.90,z-.07),(x,.65,z+.035)],.013,"C5AB80")
ob("FerryRubbingBandAndBraidedFender",ferry,12,fender)

quay=root("FoundryTransferQuay")
def running_truck(s):
    # Steel wheelsets ride a short dedicated maintenance track on the upper deck.
    cx,cy,cz=-1.11,1.65,42.35
    def p(x,y,z):return v(cx+x,cy+y,cz+z)
    for z in [-.83,-.50,-.13,.24,.60,.85]:s.box(p(0,.026,z),(1.42,.052,.11),WOOD)
    for x in [-.51,.51]:
        for y,w,h in [(.062,.105,.018),(.103,.027,.068),(.141,.055,.021)]:s.box(p(x,y,0),(w,h,1.86),IRON if y<.14 else STEEL)
    for z in [-.46,.46]:
        cylinder(s,p(0,.370,z),(1,0,0),.049,1.20,IRON)
        for side in (-1,1):
            axis=(side,0,0)
            disc(s,p(side*.51,.372,z),axis,[(-.052,.244),(-.036,.244),(-.022,.222),(.044,.220),(.05,.194),(.058,.127),(.076,.090)], [DARK,STEEL,STEEL,IRON,DARK,IRON],24)
            cylinder(s,p(side*.623,.372,z),axis,.084,.094,IRON,14)
            bolt(s,p(side*.672,.372,z),axis,.038)
            # Brake shoe follows the wheel face with a daylight gap at rest.
            tread=[p(side*.52,.372+.234*cos(a),z+.234*sin(a)) for a in [.72,.96,1.2,1.44,1.68]]
            bend(s,tread,.026,"916F51",7)
            s.box(p(side*.614,.53,z),(.12,.078,.19),IRON)
            for a in (-.063,.063):
                # Three full helical suspension coils captured by parallel seats.
                pts=[p(side*.616+.041*cos(i*tau/9),.566+i*.129/29,z+a+.041*sin(i*tau/9)) for i in range(30)]
                bend(s,pts,.0085,STEEL,5)
            s.box(p(side*.614,.712,z),(.16,.046,.22),DARK)
    for side in (-1,1):
        s.box(p(side*.6,.751,0),(.12,.095,1.43),SAGE)
        for z in [-.55,.55]:beam(s,p(side*.58,.74,z),p(side*.44,.89,z*.61),.071,.066,IRON)
    s.box(p(0,.900,0),(1.37,.084,1.35),SAGE)
    for z in [-.54,.54]:s.box(p(0,.952,z),(1.36,.028,.074),STEEL)
ob("QuayCableTransferTruck",quay,4,running_truck)
def conduit(s):
    # An exposed segment below the carriage bed sends two leads to the inspection head.
    for x in [-1.68,-1.14,-.60]:
        s.box((x,2.20,43.025),(.045,.55,.07),IRON)
    s.box((-1.14,1.983,43.036),(1.29,.268,.093),IRON)
    s.box((-1.24,1.985,43.105),(.64,.22,.045),"777E79")
    for x in [-1.50,-.98]:
        for y in [1.913,2.055]:bolt(s,(x,y,43.139),(0,0,1),.013)
    for y,tone in ((1.94,RUST),(2.014,GOLD)):
        bend(s,[(-.908,y,43.103),(-.762,y,43.106),(-.700,y+.035,43.106),(-.643,y+.035,43.093)],.013,tone,7)
ob("TransferInspectionConduit",quay,7,conduit)
def ramp(s):
    for x in [-5.15,-2.85]:
        # Both pins sit outboard of the registered 2.2 metre ramp and against its lower bearing.
        for z in [42.16,42.37]:
            s.box((x,1.688,z),(.21,.033,.18),IRON)
            for xx in [-.061,.061]:bolt(s,(x+xx,1.713,z),(0,1,0),.015)
        for dx in [-.070,0,.070]:
            cylinder(s,(x+dx,1.752,42.264),(1,0,0),.049,.058,STEEL,12)
        cylinder(s,(x,1.752,42.264),(1,0,0),.023,.25,BRASS)
        bx=x+(-.026 if x < -4 else .026)
        bend(s,[(bx,2.622,42.03),(bx,2.618,42.25),(bx,2.58,42.309),(bx,2.512,42.322),(bx,2.478,42.288),(bx,2.48,42.205)],.024,"C39953",12)
ob("FerryRampTwinPinsAndReturns",quay,10,ramp)
def lamps(s):
    for x in [-5.59,.8]:
        z=43.53
        s.box((x,1.669,z),(.28,.038,.28),IRON)
        for xx in (-.10,.10):
            for zz in (-.10,.10):bolt(s,(x+xx,1.697,z+zz),(0,1,0),.015)
        disc(s,(x,1.69,z),(0,1,0),[(0,.110),(.05,.115),(.08,.072),(.88,.064),(.91,.113),(.95,.113),(.965,.14),(1.,.14)], [IRON,STEEL,IRON,IRON,BRASS,DARK,BRASS])
        disc(s,(x,2.69,z),(0,1,0),[(.18,.115),(.212,.148),(.24,.116),(.26,.066),(.29,.039),(.30,.018)], [BRASS,DARK,IRON,IRON,BRASS])
        for j in range(7):
            a=j*tau/7;rx,rz=.099*cos(a),.099*sin(a)
            bend(s,[(x+rx,2.683,z+rz),(x+rx*1.17,2.715,z+rz*1.17),(x+rx*1.17,2.85,z+rz*1.17),(x+rx,2.882,z+rz)],.0064,BRASS,7)
ob("BerthNavigationLanternHousing",quay,16,lamps)
for x,tone,name in [(-5.59,"57C09F","PortChannelGreen"),(.8,"E68866","PierHeadAmber")]:
    def lens(s,x=x,tone=tone):
        for j in range(9):
            y=2.678+j*.022
            disc(s,(x,y,43.53),(0,1,0),[(0,.091),(.008,.103),(.014,.102),(.021,.093)],[tone,tone,tone],20)
    lensmat=material(name+" glass",roughness=.28)
    bs=lensmat.node_tree.nodes.get("Principled BSDF")
    bs.inputs["Emission Color"].default_value=(.19,.78,.37,1) if x<0 else (.87,.21,.052,1)
    bs.inputs["Emission Strength"].default_value=.22
    ob(name,quay,16,lens,lensmat)
def sign(s):
    x,y,z=-7.4,3.12,43.34;w,h=1.39,1.11
    for a in (-.55,.55):
        s.box((x+a,1.686,z),(.17,.072,.24),IRON)
        s.box((x+a,2.33,z),(.079,1.32,.082),SAGE)
        for dz in [-.073,.073]:bolt(s,(x+a,1.73,z+dz),(0,1,0),.016)
    s.box((x,y,z),(w+.09,h+.09,.097),SAGE)
    for a in (-1,1):
        s.box((x+a*(w*.5+.01),y,z-.052),(.030,h+.044,.015),BRASS)
        s.box((x,y+a*(h*.5+.010),z-.052),(w+.047,.028,.015),BRASS)
    s.box((x,y+h*.5+.07,z-.009),(w+.14,.042,.164),SAGE)
ob("FiveIslandTransferCase",quay,17,sign)
def enamel(s):
    x,y,z=-7.4,3.12,43.283;w,h=1.39,1.11
    s.face([v(x+w/2,y-h/2,z),v(x-w/2,y-h/2,z),v(x-w/2,y+h/2,z),v(x+w/2,y+h/2,z)],"FFFFFF",[(0,0),(1,0),(1,1),(0,1)])
ob("FiveIslandTransferPrint",quay,17,enamel,art)

timber=root("JettyTransferFittings")
sites={s['id']:s for s in json.loads((Path(__file__).parent/'outthere-fieldwork-layout.json').read_text())['sites']}
link=sites['boardwalk'];near,far=link['link'];a=v(near[0],link['linkFloor'][0],near[1]);b=v(far[0],link['linkFloor'][1],far[1]);along=(b-a).normalized();cross=along.cross(v(0,1,0)).normalized()
def bearing(s):
    for side in [-1,1]:
        p=a+cross*side*.705+along*.49
        for cy,w,h,d,c in [(-.079,.18,.021,.27,STEEL),(-.10,.16,.020,.25,"444B49"),(-.123,.19,.022,.29,STEEL)]:
            s.box(p+v(0,cy,0),(w,h,d),c)
        for z in [-.089,.089]:bolt(s,p+v(.062,-.065,z),(0,1,0),.014)
ob("JettySlidingBearingSeats",timber,8,bearing)
def exit_fitting(s):
    l=a-cross*.705;r=b-cross*.705
    for frac in (0,1):
        p=l.lerp(r,frac);end=along if frac==0 else -along
        for h in [.36,.56]:
            center=p+v(0,h,0)
            cylinder(s,center,end,.032,.061,BRASS,10)
            cylinder(s,center+end*.072,end,.016,.105,STEEL,8)
            cylinder(s,center+end*.129,end,.020,.027,IRON,6)
    for h in [.36,.56]:
        bend(s,[l+v(0,h,0)+along*.134,l.lerp(r,.5)+v(0,h-.033,0),r+v(0,h,0)-along*.134],.0058,STEEL,7)
ob("JettyCaptiveWireExitAndSwages",timber,9,exit_fitting)
def caps(s):
    site=sites["jetty"];w,d=site['width'],site['depth'];cx,cy,cz=site['x'],site['base'],site['z'];co,si=cos(site['yaw']),sin(site['yaw'])
    for dx in [-w*.48,w*.48]:
        for dz in [-d*.46,d*.46]:
            x=cx+dx*co+dz*si;z=cz-dx*si+dz*co
            disc(s,(x,cy+.572,z),(0,1,0),[(-.029,.078),(0,.082),(.018,.084),(.045,.053),(.048,.048)], [IRON,BRASS,STEEL,STEEL],12)
            cylinder(s,(x,cy+.625,z),(0,1,0),.015,.012,BRASS,6)
            for f in (-.18,-.15):cylinder(s,(x,cy+f,z),(0,1,0),.081,.014,"667361",12)
ob("JettyTideStrakesAndPileCaps",timber,14,caps)
# Original library subjects retain a separate provenance namespace from expansion plates.
home=root("HomeFerryShelterDetails")
def original(name,parent,n,fn,mat=metal):
    surf=Surface();fn(surf);obj=surf.object(name,mat,parent);obj["originalSharedPlate"]=n;return obj
def saddle(s):
    # Braces are a formed steel rib with an outer and inner radius, pinned
    # to the built shelter's posts; the entire open side still faces the bay.
    for z in (68.25,70.73):
        for side,post in [(-1,8.7),(1,10.5)]:
            cylinder(s,(post,3.02,z),(0,1,0),.079,.092,SAGE,12)
            pts=[(post,3.02,z),(post,3.20,z),(post-side*.033,3.42,z),(post-side*.118,3.57,z),(post-side*.24,3.67,z),(post-side*.43,3.78,z)]
            bend(s,pts,.035,SAGE,10)
            rod(s,(post,3.33,z),(post-side*.225,3.67,z),.016,BRASS)
            bolt(s,(post,3.05,z-.073),(0,0,-1),.016)
    for z in (68.83,70.15):
        bend(s,[(10.30,1.83,z),(10.40,2.06,z),(10.42,2.34,z)],.024,IRON)
    for dy in (.641,.731,.821,.911):
        s.box((10.397,1.35+dy,69.50),(.061,.072,1.63),WOOD)
original("HomeShelterBentKneesAndBackrest",home,14,saddle)
def mooring(s):
    # Official pier cleat is centered at (2.10, 1.52, 70.92).
    p=v(2.1,1.54,70.92);pts=[]
    for j in range(38):
        a=j/37*tau*2.00
        pts.append(p+v(.105*sin(a),.009+j*.00082,.054*sin(2*a)))
    bend(s,pts,.012,"CCB893",7)
    bend(s,[pts[-1],p+v(.16,.044,.036),p+v(.25,.037,.14),p+v(.66,-.08,.36),p+v(1.06,-.25,.48),p+v(1.55,-.26,.52)],.012,"C9B491",8)
    # Hitch terminates at the fixed fender eye below the outboard coping.
    cylinder(s,(3.65,1.27,71.44),(0,0,1),.039,.078,IRON)
    rod(s,(3.65,1.27,71.44),(3.65,1.27,71.29),.022,IRON)
original("DressedFigureEightSpringLine",home,13,mooring)
def paired(s):
    for x in (2.79,3.72):
        z=71.455
        disc(s,(x,.49,z),(0,1,0),[(0,.024),(.04,.107),(.10,.124),(.46,.124),(.533,.092),(.554,.048)], [DARK,IRON,CREAM,CREAM,IRON])
        for j in range(15):
            a=j*tau/15;xx=x+cos(a)*.125;zz=z+sin(a)*.125
            rod(s,(xx,.60,zz),(xx,.94,zz),.004,STEEL,5)
        bend(s,[(x,1.03,z),(x-.035,1.14,71.43),(x-.053,1.28,71.37),(x,1.34,71.27),(x+.055,1.31,71.26),(x+.059,1.26,71.31),(x+.039,1.13,71.42),(x,1.03,z)],.012,"C9B491",8)
        s.box((x,1.29,71.265),(.136,.093,.057),IRON);bolt(s,(x,1.30,71.302),(0,0,1),.013)
original("AdjustableFenderPair",home,11,paired)
def walkway_light(s):
    for x in [3.83,8.13]:
        z=68.28
        disc(s,(x,1.35,z),(0,1,0),[(0,.125),(.029,.13),(.052,.101),(.43,.091),(.47,.075),(.51,.061),(.54,.110),(.61,.115),(.636,.098),(.646,.071)], [IRON,DARK,SAGE,SAGE,BRASS,BRASS,DARK,SAGE,SAGE])
        for a in [0,pi/2,pi,pi*1.5]:bolt(s,(x+.107*cos(a),1.38,z+.107*sin(a)),(0,1,0),.010)
original("SaltPierCutoffBollards",home,18,walkway_light)
def foot(s):
    for x in [3.83,8.13]:
        z=68.28
        disc(s,(x,1.35,z),(0,1,0),[(.464,.067),(.479,.075),(.498,.086),(.518,.092)],["E9C484","F1CF9B","EBD1A1"])
footmat=material("DockFootLamp",roughness=.39)
footmat.node_tree.nodes.get("Principled BSDF").inputs["Emission Color"].default_value=(.93,.57,.21,1)
footmat.node_tree.nodes.get("Principled BSDF").inputs["Emission Strength"].default_value=.42
original("SaltPierFootLamp",home,18,foot,footmat)
def passenger_back(s):
    for x in (-.77,-.35):
        s.box((x,1.245,-3.703),(.079,.32,.041),IRON)
        for y in [1.12,1.32]:bolt(s,(x,y,-3.736),(0,0,-1),.014)
        bend(s,[(x,1.31,-3.716),(x,1.294,-3.78),(x,1.25,-3.80)],.025,STEEL)
    cylinder(s,(-.56,1.24,-3.79),(1,0,0),.021,.56,BRASS,14)
original("FerrySeatWallHinges",ferry,17,passenger_back)
def passenger_leaf(s):
    for j in range(5):
        y=.050+j*.077;s.box((0,y,0),(.49,.068,.052),[WOOD,"AE825A","B5906B","956E50","B88F67"][j])
        for x in (-.187,.187):cylinder(s,(x,y,.027),(0,0,1),.007,.004,BRASS,7)
    for x in (-.18,.18):
        s.box((x,.197,-.034),(.027,.395,.023),IRON)
        cylinder(s,(x,.016,.008),(1,0,0),.031,.079,STEEL,12)
hinge=root("FerrySeatHingeAxis");hinge.parent=ferry;hinge.location=(-.56,3.79,1.24)
original("FerrySeatFoldingLeaf",hinge,17,passenger_leaf)

bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(blend),compress=True)
bpy.ops.export_scene.gltf(filepath=str(raw),export_format="GLB",export_extras=True,export_yup=True,export_vertex_color="ACTIVE")
