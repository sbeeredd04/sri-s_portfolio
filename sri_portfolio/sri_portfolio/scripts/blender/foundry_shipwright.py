"""Working frontage in Agentex's existing masonry reservation, Blender metres."""
import math
from mathutils import Vector


def bent_timber(mesh, points, radius, tone):
    # The lofted frames run continuously between stations. Shared cross
    # sections avoid internal end caps or compound joints between every span.
    rows=[]
    for i,p in enumerate(points):
        p=Vector(p)
        tangent=(Vector(points[min(i+1,len(points)-1)])-Vector(points[max(i-1,0)])).normalized()
        reference=Vector((1,0,0)) if abs(tangent.x)<.9 else Vector((0,1,0))
        side=tangent.cross(reference).normalized()
        normal=tangent.cross(side)
        rows.append([p+radius*(math.cos(j*math.tau/5)*side+math.sin(j*math.tau/5)*normal) for j in range(5)])
    mesh.face(list(reversed(rows[0])),tone)
    mesh.face(rows[-1],tone)
    for a,b in zip(rows,rows[1:]):
        for j in range(5):
            k=(j+1)%5
            mesh.face([a[j],a[k],b[k],b[j]],tone)


def fit_out(structure, metal, face):
    # A six-metre tender on its moulds in the upper loft. Positive depth runs
    # inwards from the front wall. Station sections set the rocker and sheer.
    def hull(u, v, side):
        beam = .15 + .79 * (1 - abs(u) ** 2.4)
        keel = 5.21 + .58 * abs(u) ** 2.6
        sheer = 6.37 + .40 * abs(u) ** 2.2
        return (3.05*u, face+1.62+side*beam*math.sin(v*math.pi/2),
                keel+(sheer-keel)*v**1.5)

    for x in (-2.15, 0, 2.15):
        for sign in (-1, 1):
            metal.rod((x,face+1.62+sign*.51,4.65),
                      (x,face+1.62+sign*.22,5.46),.065,"timber")
        structure.box((x,face+1.62,4.70),(.17,1.31,.10),"timber")
    for side in (-1, 1):
        for v in (.08,.35,.65,1.0):
            bent_timber(metal,[hull((i-6)/6,v,side) for i in range(13)],
                        .040 if v<1 else .060,"oak")
        for i in range(-5,6):
            u=i/5.35
            bent_timber(metal,[hull(u,j/5,side) for j in range(6)],.048,"timber")
        # Three fitted strakes on the far side leave the near frames legible.
        if side==1:
            for k in range(3):
                v=.18+k*.24
                for i in range(12):
                    a=(i-6)/6;b=(i-5)/6
                    structure.face([hull(a,v,side),hull(b,v,side),hull(b,v+.22,side),hull(a,v+.22,side)],"corten" if k==0 else "timber")
    # Recessed lintel, task-light housings and pale warm diffusers overhead.
    for x in (-1.7,1.7):
        for dx in (-.77,.77):
            metal.rod((x+dx,face+1.45,7.48),(x+dx,face+1.45,8.2),.014,"graphite")
        metal.box((x,face+1.45,7.45),(1.85,.24,.10),"graphite")
        structure.box((x,face+1.44,7.394),(1.74,.20,.023),"oak")

    # A free-standing, front-facing cable winch behind the east fixed light.
    # Wheels share a fore-aft axle. Cable winds on the rear barrel; the open
    # spoked handwheel makes the working end readable from the central door.
    cx=2.72; depth=face+.97; axle=1.25
    for dx in (-.43,.43):
        metal.box((cx+dx,depth,.25),(.18,.88,.11),"graphite")
        for dy in (-.28,.28):
            metal.rod((cx+dx,depth+dy,.30),(cx,depth+dy,axle),.064,"corten",8)
    metal.rod((cx,depth-.43,axle),(cx,depth+.42,axle),.09,"graphite",12)
    metal.rod((cx,depth-.13,axle),(cx,depth+.27,axle),.29,"timber",20)
    for i in range(7):
        y=depth-.13+i*.062
        metal.rod((cx,y,axle),(cx,y+.035,axle),.31,"agentexBronze",20)
    cy=depth-.37; radius=.53
    def rim(angle):
        return (cx+radius*math.cos(angle),cy,axle+radius*math.sin(angle))
    for i in range(24):
        metal.rod(rim(i*math.tau/24),rim((i+1)*math.tau/24),.047,"corten",7)
        if i%4==0:metal.rod((cx,cy,axle),rim(i*math.tau/24),.035,"corten",7)
    # Receiving aperture. Joinery is set into an actual deep opening beside the shutter.
    x=4.62
    for dx in (-.43,.43):
        structure.box((x+dx,face+.81,1.69),(.075,.85,1.96),"timber")
    structure.box((x,face+1.15,1.70),(.90,.09,1.96),"oak")
    for z in (1.24,1.88,2.31):
        structure.box((x,face+.92,z),(.84,.39,.055),"timber")
    for i in range(3):
        xx=x-.26+i*.25
        structure.bevel_box((xx,face+.93,1.39),(.20,.31,.23),.012,"corten")
        metal.box((xx,face+.764,1.39),(.085,.016,.030),"aluminium")

    # Port display wing: the full-size loft above is checked against a half
    # model on the loftsman's board. The central entrance stays open.
    cx=-2.83; by=face+1.28
    for dx in (-.68,.68):
        for dy in (-.22,.22):
            structure.box((cx+dx,by+dy,.64),(.078,.078,.89),"timber")
    structure.box((cx,by,1.115),(1.66,.63,.09),"timber")
    structure.box((cx,by+.14,1.67),(1.59,.055,1.02),"agentexBronze")
    structure.box((cx,by+.103,1.68),(1.52,.022,.94),"oak")
    # A carved longitudinal half-hull projects proud of its draughting board.
    # Frame sections taper at both ends; stacked strakes describe the rocker.
    def half(u,v):
        fullness=(1-abs(u)**2.35)
        return (cx+.695*u,by+.085-.165*fullness*math.sin(v*1.48),
                1.42+.15*abs(u)**2+(.32-.095*abs(u))*v)
    for i in range(10):
        a=(i-5)/5;b=(i-4)/5
        for j,tone in enumerate(("agentexBronze","timber","corten","timber")):
            structure.face([half(a,j/4),half(b,j/4),half(b,(j+1)/4),half(a,(j+1)/4)],tone)
        structure.face([half(a,1),half(b,1),(cx+.695*b,by+.087,half(b,1)[2]),(cx+.695*a,by+.087,half(a,1)[2])],"oak")
    for k in range(7):
        xx=cx-.61+k*.20
        metal.box((xx,by+.086,1.89),(.014,.01,.10),"agentexBronze")
