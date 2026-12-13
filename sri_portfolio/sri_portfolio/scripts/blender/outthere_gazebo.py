"""Static, open timber lookout for Out there. Coordinates are Three-world metres.

This helper does not read, save or mutate the original Blender scene. The caller's
mesh callback owns coordinate conversion/export. Call before exporting `changed`;
merge the returned removeSourceNodes into the static patch removal manifest.
"""
import math
import json
from pathlib import Path

SOURCE_NODES = ['lookout_vc', 'lookout_glass', 'lookout_metal', 'lookout_glow']
NODE_NAMES = ['lookout_vc', 'lookout_roof', 'lookout_metal', 'lookout_glow']
CENTER = (3.2 / 1.56, .575)
FLOOR = (28.6 + 6) / 1.56


def build_gazebo(mesh, glow_material=None, ground=None):
    """Emit four replacement meshes and a JSON-serializable geometry contract."""
    groups = {name: ([], [], []) for name in NODE_NAMES}
    cx, cz = CENTER
    def linear(hex_color):
        rgb = [int(hex_color[i:i+2], 16) / 255 for i in (0, 2, 4)]
        return tuple(c / 12.92 if c <= .04045 else ((c + .055) / 1.055)**2.4 for c in rgb)
    wood = linear('875935')
    endgrain = linear('9B6B42')
    darkwood = linear('68462E')
    roofcolor = linear('73523E')
    stone = linear('8F8877')
    bronze = linear('947244')
    darkmetal = linear('343D39')
    warm = linear('FFD38A')
    def add(name, vertices, faces, color, variation=.035):
        vs, fs, cs = groups[name]
        base = len(vs)
        vs.extend(vertices)
        for i, face in enumerate(faces):
            fs.append(tuple(base + n for n in face))
            # Quiet per-face variation keeps crafted planes legible without noise.
            gain = 1 + variation * ((i % 5) - 2) / 2
            cs.append(tuple(min(1, c * gain) for c in color))
    def sub(a, b): return tuple(a[i] - b[i] for i in range(3))
    def cross(a, b): return (a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0])
    def norm(v):
        d = math.sqrt(sum(c*c for c in v))
        return tuple(c/d for c in v)
    def beam(name, a, b, width, depth, color):
        direction = norm(sub(b, a))
        right = norm(cross(direction, (0, 0, 1) if abs(direction[2]) < .9 else (1, 0, 0)))
        up = norm(cross(direction, right))
        verts = [tuple(p[k] + right[k]*sx*width/2 + up[k]*sy*depth/2 for k in range(3))
                 for p in (a, b) for sx, sy in ((-1,-1), (1,-1), (1,1), (-1,1))]
        add(name, verts, [(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)], color)
    def tapered(name, a, b, r0, r1, color, sides=8):
        direction = norm(sub(b, a))
        right = norm(cross(direction, (0, 0, 1) if abs(direction[2]) < .9 else (1, 0, 0)))
        up = norm(cross(direction, right))
        verts = [tuple(p[k] + r*(right[k]*math.cos(j*math.tau/sides) + up[k]*math.sin(j*math.tau/sides)) for k in range(3))
                 for p, r in ((a,r0), (b,r1)) for j in range(sides)]
        faces = [tuple(reversed(range(sides))), tuple(range(sides, sides*2))]
        faces += [(i,(i+1)%sides,(i+1)%sides+sides,i+sides) for i in range(sides)]
        add(name, verts, faces, color)
    def ring(rx, rz, y):
        return [(cx + rx*math.cos(-math.pi/2+math.pi/8+i*math.pi/4), y,
                 cz + rz*math.sin(-math.pi/2+math.pi/8+i*math.pi/4)) for i in range(8)]

    # The original rear door's walk datum is unchanged. A shallow octagonal stone
    # plinth anchors the structure; its rear edge remains behind the door hook.
    bottom = ring(6.05, 4.4, FLOOR-.25)
    deck = ring(6.05, 4.4, FLOOR)
    add('lookout_vc', bottom+deck+[(cx,FLOOR,cz)],
        [(i,i+8,(i+1)%8+8,(i+1)%8) for i in range(8)] +
        [(16,(i+1)%8+8,i+8) for i in range(8)], stone, .045)

    if ground:
        # Stepped granite bearing wall under the downhill terrace. Each course beds
        # into the surveyed slope; nothing projects into the stair or above its deck.
        rim=ring(6.00,4.35,FLOOR-.241)
        for i,start in enumerate(rim):
            end=rim[(i+1)%len(rim)]
            length=math.dist(start,end)
            largest=0
            def plan(t,inside):
                x=start[0]+(end[0]-start[0])*t;z=start[2]+(end[2]-start[2])*t
                return (cx+(x-cx)*(1-inside),cz+(z-cz)*(1-inside))
            for k in range(15):
                x,z=plan(k/14,0)
                largest=max(largest,FLOOR-.24-ground(x,z))
            for course in range(math.ceil((largest+.24)/.34)):
                y=FLOOR-.241-course*.34
                count=max(1,round(length/.91))
                joints=[0]+[(j+(.48 if course%2 else 0))/count for j in range(count+1)
                            if 0<(j+(.48 if course%2 else 0))/count<1]+[1]
                for j,(lo,hi) in enumerate(zip(joints,joints[1:])):
                    # The back of the wall extends beneath the ring of timber posts.
                    footprint=[plan(lo,0),plan(hi,0),plan(hi,.24),plan(lo,.24)]
                    bearing=[ground(x,z)-.14 for x,z in footprint]
                    if min(bearing)>y:continue
                    lower=[(x,min(y-.002,max(y-.34,h)),z) for (x,z),h in zip(footprint,bearing)]
                    upper=[(x,y,z) for x,z in footprint]
                    faces=[(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7),(4,5,6,7),(3,2,1,0)]
                    granite=('787A70','86877D','8D8C80','808277','898A80')[(course*3+j*2+i)%5]
                    add('lookout_vc',lower+upper,faces,linear(granite),.025)

    post_bases = ring(4.8, 3.25, FLOOR)
    beam_y = FLOOR+3.06
    post_tops = ring(4.8, 3.25, beam_y)
    for i, (base, top) in enumerate(zip(post_bases, post_tops)):
        tapered('lookout_vc', (base[0],FLOOR+.035,base[2]), (base[0],FLOOR+.16,base[2]), .24,.22,stone)
        # Chamfered octagonal timbers, rather than box columns.
        tapered('lookout_vc', (base[0],FLOOR+.14,base[2]), top, .18,.155,wood)
        nxt = post_tops[(i+1)%8]
        beam('lookout_vc', top,nxt,.21,.26,darkwood)
        for neighbor in (post_tops[(i-1)%8], nxt):
            distance = math.dist(top,neighbor)
            end = tuple(top[k]+(neighbor[k]-top[k])*.72/distance for k in range(3))
            beam('lookout_vc', (top[0],top[1]-.70,top[2]),end,.13,.14,endgrain)
        # Side 7 -> 0 is the north arrival opening. Leave it entirely clear,
        # including the deck-width approach from STAIR_TOP and DOOR.
        if i == 7:
            continue
        nxt_base = post_bases[(i+1)%8]
        for h, w in ((.43,.075),(.96,.11)):
            beam('lookout_vc',(base[0],FLOOR+h,base[2]),(nxt_base[0],FLOOR+h,nxt_base[2]),w,.10,wood)
        mid = tuple((base[k]+nxt_base[k])/2 for k in range(3))
        tapered('lookout_vc',(mid[0],FLOOR,mid[2]),(mid[0],FLOOR+.99,mid[2]),.075,.065,wood)

    # Thin, two-stage hip roof with exposed soffit/rafters. No opaque fascia at
    # eye height and no glazing. The inner ceiling clears the saved vista eye.
    roof_levels = [(5.48,3.85,FLOOR+3.18),(5.48,3.85,FLOOR+3.31),
                   (3.03,2.13,FLOOR+4.52),(.22,.16,FLOOR+5.35)]
    rings = [ring(*level) for level in roof_levels]
    roof_faces = []
    for level in range(len(rings)-1):
        for i in range(8):
            a=level*8+i; b=level*8+(i+1)%8; c=b+8; d=a+8
            roof_faces.extend([(a,c,b),(a,d,c)])
    roof_faces += [tuple(reversed(range(24,32)))]
    add('lookout_roof', [v for r in rings for v in r],roof_faces,roofcolor,.055)
    # A sloping underside follows the hip, exposing the rafters from inside;
    # there is intentionally no flat plate sealing off the vaulted ceiling.
    inner = [rings[0],ring(3.03,2.13,FLOOR+4.37),ring(.22,.16,FLOOR+5.20)]
    underside=[]
    for level in range(2):
        for i in range(8):
            a=level*8+i; b=level*8+(i+1)%8
            underside.extend([(a,b,b+8),(a,b+8,a+8)])
    underside.append(tuple(range(16,24)))
    add('lookout_roof',[v for r in inner for v in r],underside,darkwood,.025)
    for i, eave in enumerate(rings[0]):
        beam('lookout_vc', eave,(cx,FLOOR+5.18,cz),.13,.15,darkwood)
        beam('lookout_roof',rings[1][i],rings[2][i],.035,.035,endgrain)
        beam('lookout_roof',rings[2][i],rings[3][i],.035,.035,endgrain)
    tapered('lookout_roof',(cx,FLOOR+5.32,cz),(cx,FLOOR+5.77,cz),.14,.025,bronze)

    # A single bronze viewing telescope on the visitor's left. Three splayed
    # timber legs and a tapered barrel read as useful equipment, not decoration.
    tx,tz = cx+2.7,cz+.8
    mount = (tx,FLOOR+1.35,tz)
    feet = [(tx+.53*math.cos(a),FLOOR+.025,tz+.53*math.sin(a)) for a in (0,math.tau/3,2*math.tau/3)]
    for foot in feet:
        beam('lookout_metal',foot,mount,.065,.075,wood)
    tapered('lookout_metal',(tx,FLOOR+1.24,tz),(tx,FLOOR+1.53,tz),.13,.10,bronze)
    eye = (tx,FLOOR+1.52,tz-.35)
    lens = (tx-.12,FLOOR+1.69,tz+.72)
    tapered('lookout_metal',eye,lens,.085,.14,bronze,10)
    direction = norm(sub(lens,eye))
    cap = tuple(lens[k]+direction[k]*.035 for k in range(3))
    tapered('lookout_metal',lens,cap,.15,.15,darkmetal,10)

    # Shared physical bulb positions also drive the runtime light pool. Brackets
    # place glass clear of the opaque posts; the old glass was buried inside.
    lanterns=json.loads((Path(__file__).resolve().parents[2]/'app/lib/out-there-lanterns.json').read_text())['fixtures']
    for lamp in lanterns:
        x,cy,z=lamp['bulb']; radius=lamp['radius']; h=lamp['height']; y=cy-h/2
        lamp_mount=tuple(lamp['mount']); hook=(x,cy+h/2+.11,z)
        if lamp['id']=='pendant':
            tapered('lookout_metal',lamp_mount,hook,.018,.018,darkmetal,6)
        else:
            beam('lookout_metal',lamp_mount,(x,lamp_mount[1],z),.035,.035,darkmetal)
            tapered('lookout_metal',(x,lamp_mount[1],z),hook,.018,.018,darkmetal,6)
        tapered('lookout_glow',(x,y,z),(x,y+h,z),radius*.86,radius*.86,warm,8)
        tapered('lookout_metal',(x,y-.04,z),(x,y,z),radius*1.14,radius*1.14,darkmetal,8)
        tapered('lookout_metal',(x,y+h,z),(x,y+h+.12,z),radius*1.28,radius*.22,bronze,8)
        for j in range(8):
            xx=x+radius*math.cos(j*math.tau/8); zz=z+radius*math.sin(j*math.tau/8)
            beam('lookout_metal',(xx,y,zz),(xx,y+h,zz),.018,.018,darkmetal)

    audits = {}
    for name in NODE_NAMES:
        vertices,faces,colors=groups[name]
        mesh(name,vertices,faces,colors,glow_material if name=='lookout_glow' else None)
        audits[name]={'vertices':len(vertices),'faces':len(faces),
                      'bounds':[[min(v[k] for v in vertices) for k in range(3)],
                                [max(v[k] for v in vertices) for k in range(3)]]}
    return {
        'revision':'open-timber-lookout-v1','units':'Three-world metres',
        'nodes':NODE_NAMES,'removeSourceNodes':SOURCE_NODES,'meshAudit':audits,
        'deck':{'center':[cx,FLOOR,cz],'topY':FLOOR,'polygon':[[v[0],v[2]] for v in deck],
                'bottomY':FLOOR-.25},
        'opening':{'side':'north','left':list(post_bases[7]),'right':list(post_bases[0]),
                   'clearWidth':math.dist(post_bases[7],post_bases[0])-.36,
                   'clearHeight':3.06-.13},
        'access':{'stairTop':[3.2/1.56,(28.51+6)/1.56,-8.8/1.56],
                  'door':[3.2/1.56,FLOOR,-4.68/1.56],
                  'protectedCorridorXZ':[[cx-.9,-5.65],[cx+.9,-5.65],[cx+.9,cz+1.1],[cx-.9,cz+1.1]],
                  'existingDoorWalkTransitionRetained':True},
        'camera':{'eye':[5.5/1.56,(31.7+6)/1.56,-3.9/1.56],
                  'target':[0,(22+6)/1.56,40/1.56],
                  'facadeOpeningBounds':[[cx-1.65,FLOOR+.18,cz-2.4],[cx+1.65,FLOOR+2.85,cz+3.1]]},
        'telescope':{'mount':list(mount),'tripodFeet':[list(p) for p in feet]},
        'lanterns':lanterns,
        'preservedAnimatedNodes':True,'newStaticResidents':0,
    }
