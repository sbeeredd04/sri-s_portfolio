"""One wind-trained Monterey cypress in the photographed lakeshore composition."""
import math
import random
from mathutils import Vector

NAME = "trail_shore_cypress"
ROOT_XZ = (-22.0, 34.5)
BARK = [(0.19, .104, .052), (.253, .150, .079), (.315, .203, .117), (.145, .077, .043)]
NEEDLES = [(.092, .155, .052), (.154, .224, .076), (.217, .283, .112), (.127, .195, .067)]


def build_shore_cypress(mesh, ground):
    x, z = ROOT_XZ
    y = ground(x, z)
    assert y is not None and y > 3.9, "Cypress root must land on the dry bank"
    vertices, faces, colors = [], [], []
    rng = random.Random(51023)

    def vertex(p):
        vertices.append(tuple(p))
        return len(vertices) - 1

    def face(points, tone):
        faces.append(tuple(points))
        colors.append(tone)

    def position(dx, dy, dz):
        return Vector((x + dx, y + dy, z + dz))

    def limb(stations, sides=9, phase=0):
        line = [Vector(p) for p, _ in stations]
        rings = []
        for i, (point, radius) in enumerate(zip(line, (radius for _, radius in stations))):
            tangent = (line[min(i+1,len(line)-1)] - line[max(i-1,0)]).normalized()
            width = tangent.cross(Vector((0,0,1))).normalized()
            depth = tangent.cross(width).normalized()
            row = []
            for j in range(sides):
                a = j * math.tau / sides + phase + .08*i
                ridge = 1 + (.12 if j%3==0 else -.044) + .04*math.sin(i*.81+j*1.67)
                row.append(vertex(point+(width*math.cos(a)+depth*math.sin(a))*radius*ridge))
            rings.append(row)
        for i,(a,b) in enumerate(zip(rings,rings[1:])):
            for j in range(sides):
                k=(j+1)%sides
                face([a[j],a[k],b[k],b[j]], BARK[(j+int((j+i)/5))%len(BARK)])
        face(list(reversed(rings[0])),BARK[0])
        face(rings[-1],BARK[1])

    # A flared base, twisting bole, long lee leader and one shorter
    # wind-facing branch. Smaller limbs start inside the previous tube.
    trunk = [
        ((0,-.27,0),.39), ((.035,.19,-.035),.37), ((.015,.69,-.06),.31),
        ((-.14,1.48,-.15),.264), ((-.44,2.33,-.18),.232),
        ((-.82,3.10,-.18),.178), ((-1.24,3.76,-.26),.135),
        ((-1.72,4.21,-.31),.095), ((-2.05,4.83,-.42),.055),
        ((-2.37,5.27,-.45),.022),
    ]
    limb([(position(*p),r) for p,r in trunk],12,.35)
    roots = []
    # Spread roots along the bank and downhill. Only the short rear root
    # points toward the trail, staying well within the physical shoulder.
    for i,(dx,dz,radius) in enumerate([
        (-.66,-.05,.116), (-.33,-.52,.139), (.28,-.55,.131),
        (.66,-.23,.110), (.18,.43,.103),
    ]):
        tx,tz=x+dx,z+dz
        ground_y=ground(tx,tz)
        assert ground_y is not None and ground_y > 3.79, "Exposed root tip must meet real terrain"
        roots.append([tx,ground_y,tz])
        mid_x,mid_z=x+dx*.60,z+dz*.60
        middle=ground(mid_x,mid_z)
        limb([(position(dx*.18,.24,dz*.18),radius),
              (Vector((mid_x,middle+.042,mid_z)),radius*.73),
              (Vector((tx,ground_y-.055,tz)),radius*.16)],7,i*.57)

    branches = [
        [((-.44,2.33,-.18),.131),((-.98,2.68,-.36),.109),((-1.61,3.07,-.48),.075),
         ((-2.29,3.18,-.69),.045),((-2.88,3.62,-.81),.018)],
        [((-.82,3.10,-.18),.128),((-.57,3.52,-.32),.101),((.04,3.78,-.48),.070),
         ((.47,4.23,-.71),.040),((.61,4.62,-.80),.014)],
        [((-1.24,3.76,-.26),.11),((-1.65,3.96,.28),.08),((-2.23,4.16,.77),.05),
         ((-2.53,4.64,.87),.014)],
        [((-1.72,4.21,-.31),.076),((-2.20,4.46,-.64),.053),((-2.76,4.58,-.80),.025),
         ((-3.11,4.98,-.96),.013)],
        [((-.98,2.68,-.36),.062),((-1.12,3.25,-.72),.044),((-1.38,3.77,-1.02),.015)],
        [((.04,3.78,-.48),.05),((.02,3.96,-1.02),.032),((-.29,4.22,-1.30),.011)],
    ]
    for i,branch in enumerate(branches):
        limb([(position(*p),r) for p,r in branch],8,i*.34)

    def needle_pad(center, length, width, height, yaw, phase):
        """Low irregular volumes with a dark underside and dense lifted tips."""
        axis = Vector((math.cos(yaw),0,math.sin(yaw)))
        across = Vector((-axis.z,0,axis.x))
        sides = 10
        rings = []
        widths = []
        for j in range(sides):
            a = j*math.tau/sides
            widths.append(1+rng.uniform(-.20,.15)+.09*math.sin(j*2.13+phase))
        for vertical, shrink in [(-.53,.63),(.02,1),(.50,.75)]:
            ring=[]
            for j,shape in enumerate(widths):
                a=j*math.tau/sides
                drift=axis*(.15*length*vertical)
                offset=axis*(length*math.cos(a)*shape*shrink)+across*(width*math.sin(a)*shape*shrink)
                ring.append(vertex(center+drift+offset+Vector((0,height*(vertical+rng.uniform(-.14,.12)),0))))
            rings.append(ring)
        bottom=vertex(center+Vector((0,-.56*height,0)))
        upper=vertex(center+axis*length*.15+Vector((0,.78*height,0)))
        for j in range(sides):
            k=(j+1)%sides
            a,b,c=(ring[j] for ring in rings)
            d,e,f=(ring[k] for ring in rings)
            face((bottom,a,d),NEEDLES[0])
            face((a,b,e,d),NEEDLES[(j+phase)%3])
            face((b,c,f,e),NEEDLES[1+(j+phase)%3])
            face((c,upper,f),NEEDLES[1+(j+phase+1)%3])

    # Each cluster originates on a visible branch and fans leeward.
    tips=[trunk[-1][0],*(b[-1][0] for b in branches)]
    for i,p in enumerate(tips):
        center=position(*p)
        heading=.10+i*.29
        needle_pad(center,.57+(i%4)*.11,.43+(i%3)*.06,.36,heading,i)
        needle_pad(center+Vector((-.44,.10,.05 if i%2 else -.23)),.57,.38,.27,heading+.36,i+1)
        if i in (0,1,3):
            needle_pad(center+Vector((.31,.045,.29)),.45,.32,.29,heading-.35,i+2)
    tree=mesh(NAME,vertices,faces,colors)
    return tree, {
        "node": NAME, "base": [x,y,z], "rootTips": roots,
        "topLeader": list(position(*trunk[-1][0])), "look": "Wind-trained Monterey cypress",
    }
