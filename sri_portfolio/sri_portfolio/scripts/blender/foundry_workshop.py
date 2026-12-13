"""Original folded daylight arcade and portable workshop projector, in campus metres."""
from math import cos, pi, sin
from pathlib import Path
import json



LAYOUT = json.loads((Path(__file__).resolve().parents[2] / "app/lib/soda-workshop-layout.json").read_text())
PALETTE.update(foldPatina="437978", foldSeam="35565A", foldCopper="B68057",
               skylight="9BC3BB", lintel="DBD5C2", tileDark="2E4051", tileMid="415B69",
               workWheel="35404B", warmRail="E0B886", vent="283B4D", ventLip="839AA0")

def build_workshop(emit, atbox, atrod, xyz, metal, glass):
    structure, lights, cart, cable_rack = Mesh(), Mesh(), Mesh(), Mesh()
    def face(mesh, pts, color): mesh.face([xyz(p) for p in pts],color)
    def bevel(mesh,p,sz,r,color): mesh.bevel_box(xyz(p),(sz[0],sz[2],sz[1]),r,color)
    def tube(mesh,pts,r,color,sides=8):
        for a,b in zip(pts,pts[1:]):atrod(mesh,a,b,r,color,sides)

    # A long asymmetric northlight over the public entrance. Each module has
    # an opaque folded sheet, an elevated clerestory and an open triangulated
    # attachment to the existing masonry. All ground feet stay in the side bay.
    wall,lip=-25.92,-22.34
    for i in range(4):
        start=-.62+3.38*i; end=start+3.38
        def crease(x,z):
            t=(x-wall)/(lip-wall)
            return 6.24-.55*t+.86*(z-start)/3.38+.16*sin(pi*t)
        corners=[(wall,crease(wall,start),start),(lip,crease(lip,start),start),
                 (lip,crease(lip,end),end),(wall,crease(wall,end),end)]
        face(structure,corners,"foldPatina")
        face(structure,[(x,y-.09,z) for x,y,z in reversed(corners)],"lintel")
        for a,b in zip(corners,corners[1:]+corners[:1]):
            face(structure,[a,b,(b[0],b[1]-.09,b[2]),(a[0],a[1]-.09,a[2])],"foldCopper")
        for j in range(1,7):
            z=start+j*3.38/7
            tube(structure,[(wall,crease(wall,z)+.01,z),(lip,crease(lip,z)+.01,z)],.022,"foldSeam",5)
        tri=[(wall,6.81,start),(lip,5.63,start),(wall,5.38,start)]
        tube(structure,[*tri,tri[0]],.080,"foldSeam")
        atbox(structure,(wall-.03,6.12,start),(.15,1.70,.24),"tileMid")
        for j in range(4):
            x=wall+(lip-wall)*j/4; u=wall+(lip-wall)*(j+1)/4
            y=crease(x,end);v=crease(u,end)
            face(lights,[(x,y-.08,end),(u,v-.08,end),(u,v-.72,end),(x,y-.72,end)],"skylight")
            atrod(structure,(x,y-.10,end),(x,y-.75,end),.025,"foldSeam",5)
        atrod(structure,(lip,5.55,start),(lip,6.42,end),.052,"foldCopper",8)
        # Long opal practical sheltered by each folded front edge.
        atrod(lights,(lip-.12,5.56,start+.16),(lip-.12,6.33,end-.16),.027,"warmRail",6)
    # The pad is flush with the 45 mm high pedestrian walk; individual slabs
    # meet over a dark recessed bed. East edge is eight centimetres off paving.
    xmin,zmin=LAYOUT['pad'][0];xmax,zmax=LAYOUT['pad'][2];floor=LAYOUT['floor']
    atbox(structure,((xmin+xmax)/2,floor-.029,(zmin+zmax)/2),(xmax-xmin,.045,zmax-zmin),"tileDark")
    for ix in range(4):
        for iz in range(4):
            dx=(xmax-xmin)/4;dz=(zmax-zmin)/4
            atbox(structure,(xmin+(ix+.5)*dx,floor-.010,zmin+(iz+.5)*dz),(dx-.014,.020,dz-.014),"foldSeam" if (ix+iz)%3==0 else "tileMid")
    sx,sy,sz=LAYOUT['screen'];sw,sh=LAYOUT['screenSize']
    # Reverse face and side reveals make the enamel projection screen readable
    # along the street; it attaches to a tiled teaching bay on the studio wall.
    bevel(structure,(sx-.063,sy,sz),(.12,sh+.19,sw+.19),.045,"foldCopper")
    atbox(structure,(sx+.002,sy,sz),(.019,sh+.045,sw+.045),"tileDark")
    atbox(structure,(sx+.023,sy,sz),(.014,sh,sw),"lintel")
    for z in [sz-sw/2-.14,sz+sw/2+.14]:
        atbox(structure,(sx-.06,sy-.23,z),(.19,sh+.70,.11),"foldSeam")
    atbox(structure,(sx+.09,sy-sh/2-.13,sz),(.29,.105,sw+.39),"foldCopper")
    # The public tool directory has a north-facing maintenance side. Clamp
    # two reels and their cord tails to a shallow, wall-hung slatted cabinet.
    # Its southern backing leaves the original reading face fully available.
    for x in (-25.88,-22.13):
        atbox(cable_rack,(x,3.66,13.83),(.10,1.85,.15),"foldCopper")
    for i in range(16):
        x=-25.72+i*.232
        atbox(cable_rack,(x,3.74,13.855),(.219,1.59,.094),"tileMid" if i%3 else "tileDark")
    for x in (-25.12,-23.89):
        y=3.87
        atrod(cable_rack,(x,y,13.80),(x,y,13.48),.109,"foldCopper",12)
        for layer in range(3):
            z=13.70-.068*layer
            circle=[(x+.285*cos(i*pi/12),y+.285*sin(i*pi/12),z) for i in range(25)]
            tube(cable_rack,circle,.032,"workWheel" if x<-25 else "warmRail",6)
        z=13.54
        tube(cable_rack,[(x+.283,y,z),(x+.25,y-.3,z),(x+.15,y-.48,z),(x+.18,y-.57,z)],.024,"workWheel")
        bevel(cable_rack,(x+.18,y-.59,z),(.081,.105,.072),.012,"foldCopper")
    bevel(cable_rack,(-22.8,3.76,13.74),(.68,.88,.17),.045,"lintel")
    for zoff in (0,.25):
        for yoff in (0,.31):
            atrod(cable_rack,(-22.93+zoff,3.62+yoff,13.65),(-22.93+zoff,3.62+yoff,13.61),.069,"vent",12)
    bevel(cable_rack,(-24,2.92,13.67),(3.83,.088,.46),.026,"foldCopper")
    for x in (-25.50,-22.56):
        tube(cable_rack,[(x,2.67,13.87),(x,2.87,13.47),(x,2.88,13.87)],.030,"foldSeam")
    # The wheeled flight case, extendable push rail, baffled cooling vents,
    # rubber-rimmed casters and the lens barrel share one movable mesh.
    cx,cy,cz=LAYOUT['cart']
    def cb(pos,sz,r,color):bevel(cart,tuple(a+b for a,b in zip((cx,cy,cz),pos)),sz,r,color)
    def cr(a,b,r,color,n=10):
        atrod(cart,tuple(v+q for v,q in zip((cx,cy,cz),a)),tuple(v+q for v,q in zip((cx,cy,cz),b)),r,color,n)
    for x in [-.32,.30]:
        for z in [-.255,.255]:
            cr([x,.103,z-.035],[x,.103,z+.035],.103,"workWheel",16)
            cr([x,.103,z-.038],[x,.103,z+.038],.046,"ventLip")
            cb((x,.204,z),(.075,.15,.057),.018,"foldCopper")
    cb((0,.53,0),(.80,.58,.68),.055,"foldSeam")
    for y in [.289,.772]:cb((0,y,0),(.815,.047,.695),.009,"ventLip")
    for z in [-.23,.23]:
        cr([.32,.59,z],[.45,.99,z],.028,"foldCopper")
    cr([.45,.99,-.26],[.45,.99,.26],.032,"workWheel")
    cb((-.065,.915,0),(.63,.19,.47),.048,"lintel")
    for z in [-.17,-.11,-.05,.01,.07,.13,.19]:
        cb((-.035,1.013,z),(.24,.008,.021),.002,"vent")
    cr([-.376,.932,.048],[-.447,.963,.048],.098,"tileDark",18)
    cr([-.448,.964,.048],[-.464,.972,.048],.075,"skylight",18)
    emit(structure,"Made_WorkshopArcade")
    emit(lights,"Made_WorkshopNorthlights",mat=glass)
    emit(cable_rack,"Made_WorkshopCableRack")
    emit(cart,"Made_WorkshopProjectorCart",mat=metal)
