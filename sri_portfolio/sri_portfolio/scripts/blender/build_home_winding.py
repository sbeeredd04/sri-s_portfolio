"""Original hillside cable exchange in Home metres. The winding gallery, headframe,
counterweighted maintenance cage and ridge bays share one surveyed construction frame."""
import json,math,sys
from pathlib import Path
import bpy
from mathutils import Vector
sys.path.insert(0,str(Path(__file__).resolve().parent))
import build_home_architecture as kit
from build_home_architecture import Mesh,B,F,R,E,palette_material,folded_plate
layout=json.loads((kit.APP/'app/lib/home-winding-layout.json').read_text())
kit.PALETTE.update(ridgeIron='344747',ridgeBlue='526461',ridgeOx='646F6B',ridgeRust='565B58',ridgeCopper='93826A',
    ridgeLead='939B95',ridgeDeck='89928A',ridgeLight='ABD3C5',ridgeGlow='F0C58A',ridgeMoon='C6C9B5',
    ridgeGlass='526F69',ridgeGlassDim='3E5553',ridgeKnee='A7ADA0',ridgeBrick='9B9D91',ridgeFoot='B6B4A5',
    ridgeInk='303B39',ridgeStripe='797D72',ridgeCoat='D6A75D',ridgeSkin='B78160',ridgePants='40485C',ridgeOffice='796750',ridgeCeramic='D4CDB8')
bpy.ops.wm.read_factory_settings(use_empty=True)
root=E('Home_RidgeExchange',None,layout['origin'],role='municipal-cable-winding-house')
palette=palette_material('Ridge_WoundIronAndCeramic',.73,.19)
structure=Mesh()
wheel=Mesh()
lift=Mesh()
ballast=Mesh()
def slab(m,points,t,top='ridgeDeck',edge='ridgeIron'):
    folded_plate(m,points,t,top,edge)
def floor(x0,x1,z0,z1,y,t=.28,top='ridgeDeck'):
    slab(structure,[(x0,y,z0),(x1,y,z0),(x1,y,z1),(x0,y,z1)],t,top)
def rod(a,b,r=.09,c='ridgeIron',s=6):R(structure,a,b,r,c,s)
def box(x,y,z,w,h,d,c):B(structure,(x,y,z),(w,h,d),c)
def girder(a,b,width,depth,tone='ridgeBlue'):
    # Actual web and two projecting flanges. Cross-section clocked to the frame plane.
    a=Vector(a);b=Vector(b);long=(b-a).normalized()
    front=Vector((0,0,1))
    if abs(long.dot(front))>.85:front=Vector((1,0,0))
    side=long.cross(front).normalized();front=side.cross(long).normalized()
    def strip(w,d,offset,c):
        corners=[side*i*w/2+front*(j*d/2+offset) for i,j in [(-1,-1),(1,-1),(1,1),(-1,1)]]
        for i in range(4):
            j=(i+1)%4;F(structure,[a+corners[i],a+corners[j],b+corners[j],b+corners[i]],c)
    strip(width*.23,depth*.86,0,tone)
    for sign in (-1,1):strip(width,depth*.10,sign*depth*.45,'ridgeIron' if sign<0 else tone)
def pier(x,z,bottom,deck,width,d):
    box(x,(bottom+deck)/2,z,width,deck-bottom,d,'ridgeFoot')
    box(x,deck-.135,z,width+.24,.29,d+.20,'ridgeStripe')
def shell(m,points,bottom,top,c):
    for i,(x,z) in enumerate(points):
        nx,nz=points[(i+1)%len(points)]
        F(m,[(x,bottom,z),(nx,bottom,nz),(nx,top,nz),(x,top,z)],c)
def housing(m,points,y,t,c,edge):
    slab(m,[(x,y,z) for x,z in points],t,c,edge)
def gallery(points,y,h,roof,lit,office=False):
    # All faces have three planes: ceramic plinth, recessed tinted bays divided by
    # real posts, and a projecting brow. The corner cuts turn with the ridge.
    housing(structure,points,y,.30,'ridgeDeck','ridgeIron')
    shell(structure,points,y,y+.8,'ridgeOx' if office else 'ridgeBlue')
    cx=sum(p[0] for p in points)/len(points);cz=sum(p[1] for p in points)/len(points)
    inset=[(cx+(x-cx)*.956,cz+(z-cz)*.956) for x,z in points]
    top=y+h
    for k,(x,z) in enumerate(inset):
        a=Vector((x,y+.84,z));nx,nz=inset[(k+1)%len(inset)];b=Vector((nx,y+.84,nz));n=max(1,round((b-a).length/1.25))
        for i in range(n):
            left=a.lerp(b,i/n);right=a.lerp(b,(i+1)/n)
            pane='ridgeGlow' if (k*4+i*3+lit)%9<3 else 'ridgeGlass' if (i+k)%3 else 'ridgeGlassDim'
            up=Vector((0,h-.98,0))
            if pane=='ridgeGlow' or office:
                midpoint=(left+right)*.5
                recess=Vector((cx-midpoint.x,0,cz-midpoint.z)).normalized()*(.61 if office else .39)
                # Lintel and reveals open into a room: the amber source is a
                # narrow practical inset at the back, never an entire glowing facade.
                front=[left,right,right+up,left+up];back=[v+recess for v in front]
                for e in (0,1,2,3):
                    edge=(e+1)%4;F(structure,[front[e],front[edge],back[edge],back[e]],'ridgeRust' if e==0 else 'ridgeIron')
                if not (office and k==0 and i in (1,2)):
                    F(structure,back,'ridgeOffice' if pane=='ridgeGlow' else 'ridgeGlassDim')
                if pane=='ridgeGlow':
                    v=up*.78
                    F(structure,[back[0]+v,back[1]+v,back[1]+v+Vector((0,.15,0)),back[0]+v+Vector((0,.15,0))],'ridgeGlow')
            else: F(structure,[left,right,right+up,left+up],pane)
            R(structure,left,left+up,.053,'ridgeKnee',4)
            if n>1:R(structure,left+up*.74,right+up*.74,.034,'ridgeIron',4)
    # One pale projecting lintel frames each glazed gallery and shades its windows.
    brow=[(cx+(x-cx)*1.075,cz+(z-cz)*1.075) for x,z in points]
    housing(structure,brow,top+.18,.31,roof,'ridgeCeramic')
def skirt(points,y,lower,tone):
    for i,(x,z) in enumerate(points):
        nx,nz=points[(i+1)%len(points)]
        F(structure,[(x,lower,z),(nx,lower,nz),(nx,y,nz),(x,y,z)],tone)
def handrail(points,y):
    for (x,z),(nx,nz) in zip(points,points[1:]):
        rod((x,y+1.06,z),(nx,y+1.06,nz),.043,'ridgeKnee')
        rod((x,y+.49,z),(nx,y+.49,nz),.029,'ridgeIron')
        length=math.hypot(nx-x,nz-z);n=max(1,math.ceil(length/2.1))
        for i in range(n):
            t=i/n;rod((x+(nx-x)*t,y,z+(nz-z)*t),(x+(nx-x)*t,y+1.07,z+(nz-z)*t),.039)
def guardwheel(m,r,thickness,z,n,col,edge):
    """A real iron rim enclosing open air. Twin cheeks hold a grooved cable tread."""
    for i in range(n):
        a=i*math.tau/n;b=(i+1)*math.tau/n
        def pt(rad,ang,depth):return (rad*math.cos(ang),rad*math.sin(ang),z+depth)
        for d in (-thickness/2,thickness/2):
            F(m,[pt(r,a,d),pt(r,b,d),pt(r-.21,b,d),pt(r-.21,a,d)],col)
        for radius,tone in [(r,edge),(r-.21,'ridgeRust')]:
            F(m,[pt(radius,a,-thickness/2),pt(radius,b,-thickness/2),pt(radius,b,thickness/2),pt(radius,a,thickness/2)],tone)
# Three stepped street-scale addresses on the southern upper slope. The piers
# extend under the sampled uneven terrain, while the upper slabs remain level.
for args in [(-7.42,5.36,14.15,22.55,.88,.99),(-2.40,5.36,20.42,22.55,.9,.99),
             (-7.42,1.72,17.08,23.2,.99,1.04),(-2.40,1.72,21.14,23.25,.9,.99),
             (3.28,-4.18,25.42,28.30,.96,1.02),(5.71,-4.18,25.38,28.30,.96,1.02),
             (3.28,.57,24.95,28.30,.96,1.02),(5.71,.57,24.91,28.30,.96,1.02)]:
    pier(*args)
west=[(-8.0,1.0),(-2.15,1.0),(-1.40,2.22),(-1.40,6.04),(-6.94,6.04),(-8.0,5.05)]
gallery(west,22.57,3.42,'ridgeLead',0)
skirt(west,22.30,17.25,'ridgeBrick')
for z in (2.05,3.72,5.12):
    box(-8.045,20.28,z,.10,3.75,.14,'ridgeCopper')
east=[(2.89,-5.1),(5.57,-5.1),(6.35,-4.30),(6.35,.84),(5.62,1.55),(2.89,1.55)]
gallery(east,28.30,3.55,'ridgeBlue',3)
skirt(east,28.02,25.13,'ridgeIron')
south=[(-7.7,2.45),(-2.14,2.45),(-1.6,3.12),(-1.6,4.97),(-7.08,4.97),(-7.7,4.38)]
gallery(south,26.29,2.78,'ridgeIron',1)
# Roofed side service entry and tread from the high plant gallery.
floor(1.02,3.47,-4.77,-2.94,28.30)
handrail([(1.12,-4.70),(1.12,-3.00),(2.77,-3.00)],28.30)
for i in range(16):
    z=-4.93-i*.27;y=28.13-i*.144
    box(2.03,y-.09,z,1.80,.18,.278,'ridgeDeck')
rod((1.21,29.33,-4.88),(1.21,27.05,-8.93),.042,'ridgeKnee')
for i in range(4):
    z=-4.98-i*1.18;y=28.13-i*.64
    rod((1.21,y,z),(1.21,y+1.10,z),.038)
# Two tapering plate-girder portals. The main winding slots stay visibly open
# all the way from carriage track to headwheel rather than filling the crown.
for z in (-.61,1.56):
    for x,at,depth in [(-6.12,-2.86,18.15),(3.72,.02,24.78)]:
        pier(x,z,depth-1.20,27.26,1.57,1.41)
        girder((x,27.29,z),(at,46.31,z),.67,.51)
        # Bearing cheeks above the splayed leg are cut around a seated axle.
        pts=[(at-.49,44.57,z+.31),(at+.48,44.57,z+.31),(at+.43,46.29,z+.31),(at,46.70,z+.31),(at-.44,46.23,z+.31)]
        F(structure,pts,'ridgeOx')
    girder((-5.17,31.99,z),(2.78,31.99,z),.53,.41)
    girder((-4.24,37.38,z),(1.85,37.38,z),.43,.36)
    rod((-5.98,28.10,z),(-4.28,31.86,z),.084,'ridgeCopper')
    rod((3.58,28.10,z),(1.86,31.86,z),.084,'ridgeCopper')
for x in (-5.95,3.53):
    for z0,z1 in [(-.61,1.55),(1.55,-.61)]:
        rod((x,27.66,z0),(x*.81,31.82,z1),.10,'ridgeBlue')
# Upper operator lodge has a cut, wraparound lookout, horizontal canted eaves
# and its own eastern service stair tower. It cantilevers from the region's
# masonry switch room, leaving the south face of the headwheel in silhouette.
for x in (3.46,5.56):
    for z in (-4.25,.28):
        girder((x,31.91,z),(x,37.51,z),.31,.24)
for z in (-4.1,.18):
    girder((3.46,32.02,z),(5.56,37.18,z),.22,.22)
lookout=[(.85,-4.79),(5.72,-4.79),(6.58,-3.55),(6.58,.89),(5.81,1.98),(1.63,1.98),(.85,1.18)]
gallery(lookout,37.52,4.09,'ridgeBlue',1,True)
box(3.16,38.49,-3.58,1.17,.13,.48,'ridgeKnee')
box(3.14,38.66,-3.38,.52,.30,.10,'ridgeIron')
box(3.14,38.66,-3.446,.43,.19,.018,'ridgeLight')
crown=[(2.20,-4.30),(5.47,-4.30),(5.94,-3.65),(5.94,-1.36),(2.20,-1.36)]
gallery(crown,42.03,1.82,'ridgeLead',4)
# Irregular blade awning and copper-ended ribs above the operator.
slab(structure,[(1.06,42.27,1.50),(6.28,42.27,1.50),(6.52,41.99,2.56),(1.39,41.99,2.56)],.13,'ridgeIron','ridgeCopper')
for z in (-3.66,-2.64,-1.62):
    box(6.43,39.44,z,.10,2.81,.084,'ridgeCopper')
# Upper access platform to the counterweight guides and lower access lip.
floor(-5.90,1.33,-1.00,.125,37.51)
handrail([(-5.82,.04),(-5.82,-.92),(1.24,-.92)],37.51)
floor(-6.57,2.84,-1.01,.125,25.50)
handrail([(-6.44,.04),(-6.44,-.93),(2.74,-.93)],25.50)
# Winding assembly normal to the bay: cast curved spokes and double flanges,
# a grooved bronze contact rim and a back-to-front shaft on two bearing frames.
cx,cy,cz=layout['wheel'];radius=layout['radius']
for d in (-.29,.29):guardwheel(wheel,radius,.14,d,40,'ridgeCopper','ridgeKnee')
for i in range(10):
    a=i*math.tau/10
    def radial(r,q,z):return(r*math.cos(q),r*math.sin(q),z)
    aa=a+.13
    for d in (-.15,.15):
        poly=[radial(.60,a-.15,d),radial(1.75,a-.074,d),radial(radius-.21,aa-.046,d),radial(radius-.21,aa+.025,d),radial(1.70,a+.051,d),radial(.60,a+.15,d)]
        F(wheel,poly,'ridgeOx')
    R(wheel,radial(.61,a,0),radial(radius-.20,aa,0),.091,'ridgeRust',5)
R(wheel,(0,0,-.43),(0,0,.44),.68,'ridgeCopper',16)
R(wheel,(0,0,.44),(0,0,.64),.37,'ridgeInk',12)
rod((cx,cy,-.96),(cx,cy,2.18),.205,'ridgeKnee',12)
for z in (-.61,1.58):
    girder((-3.10,44.45,z),(.24,44.45,z),.62,.45)
    box(cx,44.89,z,.98,.84,.65,'ridgeIron')
# A folded zinc roof shelters the actual sheave. The two open elevations
# keep the bearings accessible, and the low edge drains away from the dial.
def headwheel_canopy(mesh, detailed):
    left,right=cx-4.08,cx+4.08
    back,front=-1.00,2.24
    def roof_height(z):
        return cy+radius+.61-(z-back)*.079
    slab(mesh,[(left,roof_height(back),back),(right,roof_height(back),back),
               (right,roof_height(front),front),(left,roof_height(front),front)],
         .17,'ridgeLead','ridgeCeramic')
    for z in (-.61,1.56):
        top=roof_height(z)-.17
        # Posts rise directly from the paired load-bearing frame legs.
        for x in (-2.86,.02):
            B(mesh,(x,(46.31+top)/2,z),(.17,top-46.31,.17),'ridgeIron')
        B(mesh,(cx,top-.09,z),(7.70,.18,.16),'ridgeBlue')
    if detailed:
        # Raised standing seams run with the slope to the gutter.
        for x in (left+1.39,left+2.74,left+4.09,left+5.44,left+6.79):
            R(mesh,(x,roof_height(back)+.017,back),(x,roof_height(front)+.017,front),.022,'ridgeKnee',4)
headwheel_canopy(structure,True)
# A direct-reading bearing index on the face toward the public summit trail.
# Copper face rings encircle an enamel half-scale. A single mechanical arrow on
# the axle moves across it with precisely the same arc as twelve metres of rope.
dialZ=-1.34
for i in range(30):
    a=math.pi+.13-i*(math.pi+.28)/30
    b=math.pi+.13-(i+1)*(math.pi+.28)/30
    def dial(r,q,z):return(cx+r*math.cos(q),cy+r*math.sin(q),z)
    def annulus(inner,outer,z,color):
        F(structure,[dial(inner,a,z),dial(outer,a,z),dial(outer,b,z),dial(inner,b,z)],color)
    annulus(1.85,2.94,dialZ,'ridgeBlue')
    annulus(2.94,3.07,dialZ-.045,'ridgeCopper')
    annulus(1.75,1.86,dialZ-.035,'ridgeKnee')
    F(structure,[dial(3.07,a,dialZ-.045),dial(3.07,b,dialZ-.045),dial(3.07,b,dialZ+.17),dial(3.07,a,dialZ+.17)],'ridgeIron')
for i in range(13):
    a=math.pi - (layout['counterweightTravel']/radius)*i/12
    inner=2.13 if i%3==0 else 2.47;spread=.018 if i%3==0 else .011
    F(structure,[dial(inner,a-spread,dialZ-.018),dial(2.82,a-spread,dialZ-.018),
                 dial(2.82,a+spread,dialZ-.018),dial(inner,a+spread,dialZ-.018)],'ridgeLight' if i%3==0 else 'ridgeCeramic')
for s in (-1,1):
    rod((cx+s*2.43,cy+.11,dialZ+.16),(cx+s*2.43,cy+.11,-.56),.115,'ridgeIron')
    rod((cx+s*2.22,cy+1.26,dialZ+.16),(cx+s*1.72,cy+.18,-.56),.085,'ridgeIron')
rod((cx,cy,dialZ+.25),(cx,cy,-.81),.36,'ridgeInk',12)
# Local to the rotating mesh; the writing stays on the installed frame.
needleDepth=dialZ-cz-.075
R(wheel,(0,0,needleDepth+.02),(0,0,-.41),.116,'ridgeKnee',8)
F(wheel,[(-2.84,0,needleDepth),(-1.96,-.20,needleDepth),(.42,-.12,needleDepth),(.42,.13,needleDepth),(-1.96,.20,needleDepth)],'ridgeGlow')
R(wheel,(0,0,needleDepth-.045),(0,0,needleDepth+.025),.24,'ridgeCopper',12)
# The lift rope enters the rim at both vertical tangencies. Fixed high-side
# guides contain the lift and its compact opposing counterweight.
for x in (cx-radius-1.00,cx-radius+1.00,cx+radius-.56,cx+radius+.56):
    girder((x,24.91,1.77),(x,43.08,1.77),.145,.125)
# Inclined feed from the existing hill tram terminal to the upper switchroom:
# two copper conductors are routed clear of moving cabins; stand-offs carry the span.
for side in (-.24,.24):
    rod((.15+side,29.88,-13.23),(.15+side,31.18,-9.84),.052,'ridgeCopper')
    rod((.15+side,31.18,-9.84),(1.44+side,34.70,-4.68),.052,'ridgeCopper')
    rod((1.44+side,34.70,-4.68),(3.46+side*.3,34.70,-4.68),.052,'ridgeCopper')
for x,y,z in [(.15,31.18,-9.84),(1.44,34.70,-4.68)]:
    foot=25.15 if z < -9 else 24.02
    rod((x,foot,z),(x,y-.05,z),.105,'ridgeIron')
    box(x,foot+.11,z,.55,.32,.55,'ridgeFoot')
    rod((x-.48,y-.08,z),(x+.48,y-.08,z),.066,'ridgeKnee')
    for dx in (-.24,.24):
        for dy in (-.2,-.11,-.025):rod((x+dx,y+dy-.025,z),(x+dx,y+dy+.025,z),.106,'ridgeMoon',8)
# The index rule faces the upper approach. An actual copper pointer atop the
# cage aligns with the divided cyan scale; it cannot get ahead of the rope.
rod((cx-radius-.79,25.15,-.16),(cx-radius-.79,39.36,-.16),.105,'ridgeIron',6)
for i in range(9):
    y=25.71+i*1.50
    box(cx-radius-.73,y,-.255,.34 if i%2==0 else .22,.070,.065,'ridgeLight' if i%2==0 else 'ridgeKnee')
for y in (25.53,31.51,37.50):
    rod((cx-radius-.79,y,-.15),(cx-radius-.79,y,-.69),.06,'ridgeIron')
# Counterweighted inspection cage. The headwheel, cage, and opposition mass are
# separate rigid bodies; cabin boots, stanchions and buttons travel with its deck.
cabin=[(-1.04,-.87),(.74,-.87),(1.06,-.58),(1.06,.83),(-.79,.83),(-1.04,.53)]
housing(lift,cabin,.14,.17,'ridgeDeck','ridgeIron')
shell(lift,cabin,.14,.91,'ridgeOx')
for x,z in cabin:
    R(lift,(x,.93,z),(x,2.54,z),.064,'ridgeKnee',5)
housing(lift,cabin,2.62,.12,'ridgeBlue','ridgeCopper')
for z in (-.65,.61):
    R(lift,(-.82,2.61,z),(0,3.35,0),.051,'ridgeIron')
    R(lift,(.82,2.61,z),(0,3.35,0),.051,'ridgeIron')
F(lift,[(-1.05,.34,-.89),(-.47,.56,-.89),(-.47,.19,-.89)],'ridgeGlow')
B(lift,(-.30,.36,-.87),(.50,.06,.13),'ridgeCopper')
for y in (.41,.68):B(lift,(0,y,.844),(1.49,.10,.025),'ridgeKnee')
B(ballast,(0,.93,0),(.78,1.86,.66),'ridgeIron')
for y in (.32,.72,1.12,1.52):B(ballast,(0,y,.015),(.91,.245,.71),'ridgeStripe')
# A stepped western engine hall gives the sheave a city-scale address. Concave
# bay fronts, arched ventilation banks, and the winding-room bridge are structural
# elevations visible from both broadside and the ferry, not freestanding rooftop fins.
works=[(-11.13,1.59),(-10.41,.74),(-4.79,.74),(-4.10,1.56),(-4.10,3.33),
       (-4.87,4.10),(-6.10,4.10),(-6.61,4.65),(-9.86,4.65),(-11.13,3.69)]
for x,z,base in [(-10.52,1.55,15.55),(-10.43,3.06,15.37),(-5.02,1.54,20.08),(-5.02,3.39,20.40)]:
    pier(x,z,base,23.08,.70,.75)
skirt(works,23.05,16.5,'ridgeBrick')
gallery(works,23.08,4.1,'ridgeBlue',1)
for level in (27.56,31.13):
    gallery(works,level,3.19,'ridgeLead',2 if level<30 else 7)
# Chamfered iron window oriels span two upper storeys with independent deep surrounds.
for x in (-9.30,-7.75):
    for y in (28.13,31.70):
        oriel=[(x-.72,4.32),(x+.72,4.32),(x+.72,4.72),(x+.53,5.14),(x-.50,5.14),(x-.72,4.8)]
        housing(structure,oriel,y,.16,'ridgeRust','ridgeCopper')
        for (ax,az),(bx,bz) in zip(oriel[2:],oriel[3:]):
            F(structure,[(ax,y+.08,az),(bx,y+.08,bz),(bx,y+2.10,bz),(ax,y+2.10,az)],'ridgeGlass' if y<30 else 'ridgeGlow')
            rod((ax,y,az),(ax,y+2.19,az),.038,'ridgeCopper',5)
        housing(structure,oriel,y+2.22,.115,'ridgeIron','ridgeKnee')
lantern=[(-10.88,1.78),(-10.17,1.05),(-6.35,1.05),(-5.95,1.67),(-5.95,3.80),(-6.47,4.18),(-9.98,4.18),(-10.88,3.42)]
gallery(lantern,34.71,3.14,'ridgeBlue',2)
# Three northlights form a stepped copper cowl instead of a flat box roof.
for i in range(3):
    a=-10.71+i*1.48;b=a+1.40
    cap=38.34+.45*i
    slab(structure,[(a,38.20,1.18),(b,cap+.68,1.18),(b,cap+.68,3.89),(a,38.20,3.89)],.13,'ridgeBlue','ridgeCopper')
    for z in (1.25,3.80):
        F(structure,[(a,38.04,z),(b,38.04,z),(b,cap+.53,z),(a,38.07,z)],'ridgeRust')
    F(structure,[(b,38.09,1.27),(b,cap+.53,1.27),(b,cap+.53,3.80),(b,38.09,3.80)],'ridgeLight')
# The high wireman's gallery connects the operating lodge to the wheel's west bearing.
floor(-6.53,1.18,2.01,2.91,37.52,.29,'ridgeBlue')
handrail([(-6.48,2.83),(1.12,2.83)],37.52)
for x in (-6.30,-3.89,-1.47,.95):
    rod((x,37.28,2.86),(x+1.10,36.38,2.86),.095,'ridgeCopper',4)
    if x<.90:rod((x+1.10,36.38,2.86),(x+2.29,37.28,2.86),.095,'ridgeCopper',4)
rod((-6.33,36.36,2.86),(1.32,36.36,2.86),.105,'ridgeIron',4)

structure.object('Ridge_Exchange_and_headframe',palette,root)
wheel.object('Ridge_Headwheel',palette,E('Ridge_Wheel_Axle',root,layout['wheel']))
def guided_body(mesh, mesh_name, parent_name, base, crown, direction):
    # Only the rope's upper ring slides in mesh space: its endpoint stays
    # seated on the sheave while the attached eye travels with the cage.
    first=len(mesh.vertices)
    R(mesh,(0,crown,0),(0,cy-base,0),.047,'ridgeKnee',8)
    obj=mesh.object(mesh_name,palette,E(parent_name,root,(cx-radius if direction>0 else cx+radius,base,cz)))
    obj.shape_key_add(name='Lower dock')
    other=obj.shape_key_add(name='Upper dock')
    other.value=0
    for n in range(first,len(mesh.vertices)):
        if abs(mesh.vertices[n][2]-(cy-base))<.002:
            other.data[n].co.z -= direction*layout['counterweightTravel']
guided_body(lift,'Ridge_Inspection_Cage','Ridge_Lift_Guide',layout['lowerLanding']-.14,3.35,1)
guided_body(ballast,'Ridge_Counterweight','Ridge_Balance_Guide',layout['upperLanding']+1,1.86,-1)
# The live resident roots sit on the same native parents as the sheltered floor and moving cage.
for placement in layout['crew']:
    anchor=E(placement['anchor'],bpy.data.objects[placement['parent']],placement['feet'],plate=placement['plate'])
    anchor.rotation_euler.z=placement['yaw']
bpy.ops.export_scene.gltf(filepath=sys.argv[-1],export_format='GLB',export_animations=False,export_extras=True,export_yup=True)
# Pack the two existing wardrobe studies into the editable house. The browser streams their GLBs by distance.
wardrobe=kit.APP.parents[1]/'research/field-station-2026-11-24/Resident Wardrobe.blend'
with bpy.data.libraries.load(str(wardrobe)) as (available,loaded):
    loaded.collections=[next(c for c in available.collections if c.startswith(f"home-{p['plate']:02} ·")) for p in layout['crew']]
for placement,collection in zip(layout['crew'],loaded.collections):
    anchor=bpy.data.objects[placement['anchor']]
    anchor.instance_type='COLLECTION';anchor.instance_collection=collection
source=kit.APP/'asset-src/authored/home/winding-house.blend'
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(source),compress=True)
# Separate one-draw bay silhouette. A cold visitor at another island only
# needs the tower envelope, open wheel, lit bay rhythms and service terraces.
# The small cage, sheave needle and interior joinery load on approach to Home.
far=Mesh()
def distant_gallery(shape,y,h,base,cap,lit):
    housing(far,shape,y,.21,'ridgeIron','ridgeCopper')
    shell(far,shape,y,y+.29*h,base)
    # Keep the solid tinted shell behind the exterior light strips at every
    # launch bearing, including a grazing view of the chamfered corners.
    cx=sum(x for x,z in shape)/len(shape);cz=sum(z for x,z in shape)/len(shape)
    recess=[(cx+(x-cx)*.977,cz+(z-cz)*.977) for x,z in shape]
    shell(far,recess,y+.29*h,y+.89*h,'ridgeGlass')
    for i,(x,z) in enumerate(shape):
        nx,nz=shape[(i+1)%len(shape)]
        if math.hypot(nx-x,nz-z)<1.25:continue
        dx,dz=nx-x,nz-z
        for j in range(2 if math.hypot(dx,dz)>3.2 else 1):
            t0=.12+j*.44;t1=t0+.23
            F(far,[(x+t0*dx,y+.38*h,z+t0*dz),(x+t1*dx,y+.38*h,z+t1*dz),
                   (x+t1*dx,y+.80*h,z+t1*dz),(x+t0*dx,y+.80*h,z+t0*dz)],
              'ridgeOffice' if (i+j+lit)%3 else 'ridgeGlow')
    brow=[(cx+(x-cx)*1.075,cz+(z-cz)*1.075) for x,z in shape]
    housing(far,brow,y+h+.18,.31,cap,'ridgeCeramic')
for shape,low,floorH in [(works,16.4,23.08),(west,17.25,22.57),(east,25.1,28.30)]:
    shell(far,shape,low,floorH,'ridgeBrick')
for shape,y,h,base,cap,n in [(west,22.57,3.42,'ridgeBlue','ridgeLead',0),(south,26.29,2.78,'ridgeOx','ridgeBlue',1),
    (works,23.08,4.1,'ridgeBlue','ridgeBlue',2),(works,27.56,3.19,'ridgeBlue','ridgeLead',3),
    (works,31.13,3.19,'ridgeBlue','ridgeLead',4),(lantern,34.71,3.14,'ridgeBlue','ridgeBlue',2),
    (east,28.30,3.55,'ridgeBlue','ridgeLead',1),(lookout,37.52,4.09,'ridgeOx','ridgeBlue',1),(crown,42.03,1.82,'ridgeBlue','ridgeLead',3)]:
    distant_gallery(shape,y,h,base,cap,n)
for x in (3.46,5.56):
    for z in (-4.25,.28):R(far,(x,31.91,z),(x,37.51,z),.17,'ridgeIron',4)
for z in (-.61,1.56):
    for x,at,bottom in [(-6.12,-2.86,17.4),(3.72,.02,24.0)]:
        B(far,(x,(bottom+27.26)/2,z),(1.55,27.26-bottom,1.4),'ridgeFoot')
        R(far,(x,27.26,z),(at,46.38,z),.36,'ridgeBlue',4)
    R(far,(-5.17,31.99,z),(2.78,31.99,z),.25,'ridgeIron',4)
    R(far,(-4.24,37.38,z),(1.85,37.38,z),.22,'ridgeIron',4)
B(far,(-2.61,37.26,2.48),(7.71,.32,.85),'ridgeCopper')
for y in [25.50,37.51]:B(far,(-2.49,y-.12,-.43),(8.25,.24,1.13),'ridgeDeck')
for x in (-6.1,2.68):R(far,(x,25.10,1.77),(x,43.08,1.77),.106,'ridgeIron',4)
def rimpt(r,a,d):return(cx+r*math.cos(a),cy+r*math.sin(a),cz+d)
for i in range(24):
    a=i*math.tau/24;b=(i+1)*math.tau/24
    for d in (-.31,.31):
        F(far,[rimpt(radius,a,d),rimpt(radius,b,d),rimpt(radius-.25,b,d),rimpt(radius-.25,a,d)],'ridgeCopper')
    F(far,[rimpt(radius,a,-.31),rimpt(radius,b,-.31),rimpt(radius,b,.31),rimpt(radius,a,.31)],'ridgeKnee')
for i in range(8):
    a=i*math.tau/8
    F(far,[rimpt(.43,a-.11,0),rimpt(radius-.22,a+.01,0),rimpt(radius-.22,a+.11,0),rimpt(.43,a+.21,0)],'ridgeOx')
headwheel_canopy(far,False)
R(far,(cx,cy,-.99),(cx,cy,1.67),.36,'ridgeKnee',8)
for i in range(3):
    a=-10.71+i*1.48;b=a+1.4
    slab(far,[(a,38.2,1.18),(b,39.02+i*.45,1.18),(b,39.02+i*.45,3.89),(a,38.20,3.89)],.13,'ridgeBlue','ridgeCopper')
proxy=far.object('Ridge_Exchange_Silhouette',palette,None)
x,y,z=layout['origin'];proxy.location=(x,-z,y)
bpy.ops.object.select_all(action='DESELECT');proxy.select_set(True)
bpy.ops.export_scene.gltf(filepath=sys.argv[-1].replace('.glb','-distant.glb'),export_format='GLB',use_selection=True,
    export_animations=False,export_extras=True,export_yup=True)
