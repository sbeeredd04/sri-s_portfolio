"""Original Bay transport geometry. Three +Z forward, authored at true metre scale."""

import importlib.util
import json
import math
import sys
from pathlib import Path

import bpy

APP = Path(__file__).resolve().parents[2]
module = importlib.util.spec_from_file_location(
    "craft_mesh", Path(__file__).with_name("build_made_studio.py")
)
kit = importlib.util.module_from_spec(module)
module.loader.exec_module(kit)
sys.path.insert(0,str(Path(__file__).resolve().parent))
from build_harbor_launch import ANCHORS as LAUNCH_ANCHORS, make_launch

Mesh = kit.Mesh
kit.PALETTE.update(
    dict(
        navy="334A60",
        navyShade="293C50",
        blue="55778A",
        cream="F0E7D6",
        ivory="FFF1D8",
        deck="BA936D",
        cap="8D6A50",
        amber="E3A769",
        metal="646C6B",
        window="718C8B",
        glassCraft="A8BFBC",
        red="AC5344",
        redDeep="874338",
        redLight="BE6855",
        ochre="CB9E67",
        sail="F5E9D6",
        sailShade="E1D1B8",
    )
)
OUT = Path(sys.argv[sys.argv.index("--") + 1]) if "--" in sys.argv else APP / "public/models/islands/bay-craft.glb"
SOURCE = APP / "asset-src/authored/bay-craft/bay-craft.blend"
STATS = APP / "asset-src/stats/bay-craft.json"


def p(x, y, z):
    return x, -z, y


def box(m, point, size, color):
    m.box(p(*point), (size[0], size[2], size[1]), color)


def soft_box(m, point, size, bevel, color):
    m.bevel_box(p(*point), (size[0], size[2], size[1]), bevel, color)


def rod(m, a, b, radius, color, sides=6):
    m.rod(p(*a), p(*b), radius, color, sides)


def face(m, pts, color):
    m.face([p(*v) for v in pts], color)


def shell(m, rings, colors, close=True):
    outline = rings[0]
    signed_area = sum(
        a[0] * b[2] - a[2] * b[0] for a, b in zip(outline, outline[1:] + outline[:1])
    )
    if signed_area > 0:
        rings = [list(reversed(ring)) for ring in rings]
    for index, (a, b) in enumerate(zip(rings, rings[1:])):
        for i in range(len(a)):
            j = (i + 1) % len(a)
            face(m, [a[i], a[j], b[j], b[i]], colors[index % len(colors)])
    if close:
        face(m, list(reversed(rings[0])), colors[0])
        face(m, rings[-1], colors[-1])


def hull(m, stations, levels, colors):
    # Lengthwise loft. Beam and keel depths are individually shaped at each
    # station, with an unbroken deck sheer and a separate navy boot stripe.
    rings = []
    for height, beam, keel in levels:
        side = [(w * beam, height + rise + keel * d, z) for z, w, rise, d in stations]
        rings.append(side + [(-x, y, z) for x, y, z in reversed(side)])
    shell(m, rings, colors)
    return rings[-1]


def rail(m, line, height=0.78, spacing=1.12):
    for a, b in zip(line, line[1:]):
        count = max(1, math.ceil(math.dist(a, b) / spacing))
        for j in range(count):
            q = tuple(x + (y - x) * j / count for x, y in zip(a, b))
            rod(m, q, (q[0], q[1] + height, q[2]), 0.024, "metal", 5)
        for dy, r, tone in [(height, 0.031, "cream"), (height * 0.49, 0.014, "metal")]:
            rod(m, (a[0], a[1] + dy, a[2]), (b[0], b[1] + dy, b[2]), r, tone, 5)


def ferry():
    root = kit.empty(
        "Ferry_Root", ROOT, units="metres", forward="+Z", pivot="waterline"
    )
    body, glazing, detail = Mesh(), Mesh(), Mesh()
    stations = [
        (-5.35, 1.16, 0.09, 0.04),
        (-5.05, 1.57, 0.025, 0.16),
        (-3.9, 1.84, 0, 0.09),
        (-1.8, 1.9, 0, 0.025),
        (1.6, 1.88, 0.025, 0),
        (3.35, 1.48, 0.095, 0.09),
        (4.55, 0.94, 0.21, 0.22),
        (5.27, 0.44, 0.36, 0.37),
        (5.54, 0.035, 0.48, 0.48),
    ]
    hull(
        body,
        stations,
        [
            (-0.61, 0.44, 0.77),
            (-0.26, 0.81, 0.35),
            (0.05, 0.97, 0.17),
            (0.19, 1, 0.1),
            (0.61, 1, 0.025),
            (0.78, 0.992, 0),
        ],
        ["navyShade", "navy", "blue", "navy", "cream"],
    )

    # Passenger deck and raised wheelhouse use different setbacks so the
    # body reads as two decks. The front windscreens bend around the bow.
    def cabin(y0, y1, z0, z1, width, radius, upper):
        corners = [
            (-width, z0 + radius),
            (-width + radius, z0),
            (width - radius, z0),
            (width, z0 + radius),
            (width, z1 - radius),
            (width - radius, z1),
            (-width + radius, z1),
            (-width, z1 - radius),
        ]
        for i, a in enumerate(corners):
            b = corners[(i + 1) % len(corners)]
            length = math.dist(a, b)
            count = max(1, round(length / (0.82 if upper else 0.96)))
            for j in range(count):
                t0, t1 = j / count, (j + 1) / count
                s = tuple(x + (y - x) * t0 for x, y in zip(a, b))
                t = tuple(x + (y - x) * t1 for x, y in zip(a, b))
                q0 = tuple(x * 0.91 + y * 0.09 for x, y in zip(s, t))
                q1 = tuple(x * 0.09 + y * 0.91 for x, y in zip(s, t))

                def quad(mesh, start, end, lo, hi, tone):
                    face(
                        mesh,
                        [
                            (start[0], lo, start[1]),
                            (end[0], lo, end[1]),
                            (end[0], hi, end[1]),
                            (start[0], hi, start[1]),
                        ],
                        tone,
                    )

                lo = y0 + (0.28 if upper else 0.35)
                hi = y1 - 0.17
                quad(body, s, t, y0, lo, "cream")
                quad(body, s, t, hi, y1, "cream")
                quad(body, s, q0, lo, hi, "cream")
                quad(body, q1, t, lo, hi, "cream")
                quad(glazing, q0, q1, lo, hi, "window")
                rod(
                    detail,
                    (q0[0], lo, q0[1]),
                    (q0[0], hi, q0[1]),
                    0.021,
                    "navyShade",
                    5,
                )
        edge = [(x * 1.055, y1, z) for x, z in corners]
        shell(body, [edge, [(x, y + 0.13, z) for x, y, z in edge]], ["ivory"])

    cabin(0.85, 2.23, -3.67, 3.56, 1.48, 0.53, False)
    soft_box(body, (0, 2.37, 0.12), (3.28, 0.17, 7.92), 0.064, "cream")
    cabin(2.44, 3.35, -2.49, 2.81, 1.18, 0.48, True)
    soft_box(body, (0, 3.5, 0.12), (2.67, 0.19, 5.66), 0.065, "cream")
    for side in (-1, 1):
        rail(detail, [(side * 1.58, 2.49, -3.63), (side * 1.58, 2.49, 3.53)], 0.54)
        rail(
            detail,
            [
                (side * 1.78, 0.88, -4.18),
                (side * 1.42, 0.91, -4.91),
                (side * 0.9, 0.93, -5.1),
            ],
            0.61,
        )
        rail(
            detail,
            [
                (side * 1.65, 0.92, 3.3),
                (side * 1.35, 1.03, 4.15),
                (side * 0.75, 1.13, 4.86),
                (0, 1.23, 5.35),
            ],
            0.61,
        )
    rail(detail, [(-0.9, 0.93, -5.1), (0.9, 0.93, -5.1)], 0.61)
    rod(detail, (0, 3.56, -0.44), (0, 4.07, -0.51), 0.029, "metal", 6)
    rod(detail, (-0.26, 3.86, -0.48), (0.26, 3.86, -0.48), 0.022, "metal")
    rod(detail, (0, 4.06, -0.51), (0, 4.15, -0.52), 0.036, "amber")
    # Bow landing plate and twin practical exhausts.
    soft_box(detail, (0, 0.93, 4.09), (1.08, 0.11, 0.52), 0.03, "deck")
    for x in (-0.68, 0.68):
        rod(detail, (x, 3.52, -1.98), (x, 3.86, -2.05), 0.096, "navyShade", 8)
    body.object("Ferry_HullCabins", MAT, root)
    glazing.object("Ferry_Windscreens", WINDOW, root)
    detail.object("Ferry_RailsAndFittings", MAT, root)
    return root, {
        "Ferry_WaterlineAnchor": [0, 0, 0],
        "Ferry_BowAnchor": [0, 0, 5.54],
        "Ferry_PortBoardingAnchor": [-1.88, 0.88, -3.35],
    }


def sailboat():
    root = kit.empty(
        "Sailboat_Root", ROOT, units="metres", forward="+Z", pivot="waterline"
    )
    body, canvas = Mesh(), Mesh()
    stations = [
        (-1.95, 0.43, 0, 0.05),
        (-1.74, 0.62, 0, 0),
        (-0.75, 0.76, 0, 0),
        (0.58, 0.73, 0.015, 0.04),
        (1.43, 0.49, 0.06, 0.12),
        (2.06, 0.018, 0.18, 0.19),
    ]
    hull(
        body,
        stations,
        [
            (-0.29, 0.31, 0.62),
            (-0.13, 0.71, 0.28),
            (0.035, 0.92, 0.11),
            (0.25, 1, 0.01),
            (0.31, 0.99, 0),
        ],
        ["navy", "blue", "cream", "ochre"],
    )
    soft_box(body, (0, 0.34, -0.55), (1.09, 0.085, 1.35), 0.055, "cap")
    soft_box(body, (0, 0.397, -0.6), (0.82, 0.045, 1.05), 0.034, "deck")
    rod(body, (0, 0.33, 0.39), (0, 3.85, 0.25), 0.043, "cap", 8)
    rod(body, (0, 0.82, 0.37), (0, 0.82, -1.54), 0.036, "cap")
    rod(body, (0, 3.79, 0.26), (0, 0.45, 1.97), 0.012, "metal", 5)
    # Sail cloth has one tensioned belly seam and tapered trailing corners.
    a = (0, 3.71, 0.255)
    b = (0.02, 0.86, 0.36)
    c = (0.06, 0.85, -1.48)
    d = (0.18, 2.02, -0.26)
    for tri, tone in [
        ((a, b, d), "sail"),
        ((a, d, c), "sailShade"),
        ((d, b, c), "sail"),
    ]:
        face(canvas, tri, tone)
    a = (0, 2.93, 0.66)
    b = (0.045, 0.62, 1.79)
    c = (0.075, 0.64, 0.48)
    d = (0.126, 1.45, 0.98)
    for tri, tone in [
        ((a, b, d), "sailShade"),
        ((a, d, c), "sail"),
        ((d, b, c), "sail"),
    ]:
        face(canvas, tri, tone)
    body.object("Sailboat_ChinedHullRig", MAT, root)
    canvas.object("Sailboat_Cloth", MAT, root)
    return root, {
        "Sailboat_WaterlineAnchor": [0, 0, 0],
        "Sailboat_MastheadAnchor": [0, 3.85, 0.25],
    }


def harbor_launch():
    return make_launch(kit,ROOT,MAT,False), {"Launch_WaterlineAnchor":[0,0,0]}


def gondola():
    root = kit.empty(
        "Gondola_Root", ROOT, units="metres", forward="+Z", pivot="footprint"
    )
    frame, glass = Mesh(), Mesh()
    plan = [
        (-0.79, -0.86),
        (-0.61, -1.1),
        (0.61, -1.1),
        (0.79, -0.86),
        (0.79, 0.86),
        (0.61, 1.1),
        (-0.61, 1.1),
        (-0.79, 0.86),
    ]

    def ring(y, scale):
        return [(x * scale, y, z * scale) for x, z in plan]

    # Hollow passenger well. A cap at sill height would run through the seats.
    lower = [ring(.035,.83),ring(.145,1),ring(.765,1)]
    def end_apertures(rings, tones):
        # Both terminal end walls have an actual doorway to the footwell.
        for k,(low,high) in enumerate(zip(rings,rings[1:])):
            for i in range(8):
                j=(i+1)%8
                if i not in (1,5):
                    face(frame,[low[i],low[j],high[j],high[i]],tones[k]);continue
                z=low[i][2];zz=high[i][2]
                for side in (-1,1):
                    face(frame,[(side*.395,low[i][1],z),(side*abs(low[i][0]),low[i][1],z),
                                (side*abs(high[i][0]),high[i][1],zz),(side*.395,high[i][1],zz)],tones[k])
    end_apertures(lower,["redDeep","red"])
    face(frame, lower[0], "redDeep")
    end_apertures([ring(.77,.98),ring(.18,.98)], ["cream"])
    face(frame,list(reversed(ring(.18,.98))),"metal")
    for i in range(8):
        a,b=plan[i],plan[(i+1)%8]
        if i in (1,5):continue
        face(frame,[(a[0],.765,a[1]),(a[0]*.98,.77,a[1]*.98),(b[0]*.98,.77,b[1]*.98),(b[0],.765,b[1])],"ochre")
    deck_faces=[]
    for j in range(8):
        x=-.604+j*.151
        deck_faces.append(len(frame.faces))
        face(frame,[(x,.1812,-1.026),(x+.146,.1812,-1.026),(x+.146,.1812,1.026),(x,.1812,1.026)],
             ("deck","cap","deck","ochre")[j%4])
    # Flush footwell grates between the two timber seats.
    for side in (-1,1):
        for j in range(5):
            box(frame,(side*.12,.184,.08+j*.055),(.17,.004,.013),"navyShade")

    shell(frame, [ring(1.91, 1), ring(1.97, 1.022),ring(2.10, .99), ring(2.19, .87),ring(2.21,.73)], ["redDeep", "ivory","cream","cream"], close=False)
    face(frame, ring(1.91, 1), "ivory")
    face(frame, list(reversed(ring(2.21, .73))), "cream")
    # The cream headliner carries the maintenance hatch below the cable hanger.
    soft_box(frame, (0,1.897,0), (.66,.026,.85), .012, "cap")
    soft_box(frame, (0,1.881,0), (.61,.017,.80), .008, "cream")
    for x in (-.19,.19):
        rod(frame, (x-.053,1.87,-.39),(x+.053,1.87,-.39), .012, "metal")
    soft_box(frame, (0,1.865,.34), (.085,.016,.035), .006, "ochre")
    for i, (a, b) in enumerate(zip(plan, plan[1:] + plan[:1])):
        ax, az = a
        bx, bz = b
        if i in (1,5):
            for hand in (-1,1):
                face(glass,[(hand*.397,.77,az),(hand*.60,.77,az),(hand*.60,1.91,az),(hand*.397,1.91,az)],"glassCraft")
                rod(frame,(hand*.404,.165,az),(hand*.404,1.91,az),.018,"metal")
        else:
            face(glass,[(ax,.77,az),(bx,.77,bz),(bx,1.91,bz),(ax,1.91,az)],"glassCraft")
            rod(frame,(ax,.785,az),(bx,.785,bz),.017,"metal",6)
        rod(frame,(ax,.64,az),(ax,1.93,az),.041,"redDeep",6)
    # Opposed two-leaf doors fold into the little clear vestibules outside
    # the bench ends. Each end has its own operating position on the line.
    articulated=[]
    for end in (-1,1):
        z=end*1.091
        soft_box(frame,(0,.155,z),(.79,.044,.082),.006,"metal")
        box(frame,(0,1.865,z),(.80,.085,.08),"metal")
        for hand in (-1,1):
            start,glass_start=len(frame.vertices),len(glass.vertices)
            centre=hand*.195
            if hand==1:
                box(frame,(.003,1.02,z),(.013,1.67,.031),"navyShade")
            box(frame,(centre,.458,z),(.384,.56,.036),"red")
            box(frame,(centre,.48,z+end*.022),(.305,.426,.014),"redDeep")
            for rib in (-.112,0,.112):
                box(frame,(centre+rib,.48,z+end*.036),(.015,.374,.015),"redLight")
            for x in (hand*.016,hand*.377):
                box(frame,(x,1.006,z),(.030,1.66,.038),"redDeep")
            for y in (.20,.754,1.765):
                box(frame,(centre,y,z),(.368,.042,.039),"ochre")
            face(glass,[(hand*.034,.778,z),(hand*.36,.778,z),(hand*.36,1.741,z),(hand*.034,1.741,z)],"glassCraft")
            for y in (1.02,1.28):
                rod(frame,(hand*.084,y,z),(hand*.084,y,z-end*.063),.013,"metal")
            rod(frame,(hand*.084,1.02,z-end*.063),(hand*.084,1.28,z-end*.063),.016,"ochre",7)
            articulated.append((end,hand,range(start,len(frame.vertices)),range(glass_start,len(glass.vertices))))
    # A short, enameled destination roll sits under each end header. Cast
    # strokes read from the platform; the inside carries a reverse-facing plate.
    lettering={"S":[(.95,.92),(.72,1),(.2,1),(0,.8),(.09,.59),(.84,.45),(1,.25),(.78,.02),(.18,0),(0,.10)],
        "U":[(0,1),(0,.22),(.19,0),(.77,0),(1,.22),(1,1)],
        "M":[(0,0),(0,1),(.50,.38),(1,1),(1,0)],"I":[(.5,0),(.5,1)],
        "T":[(0,1),(1,1),(.5,1),(.5,0)],"H":[(0,0),(0,1),(0,.5),(1,.5),(1,1),(1,0)],
        "A":[(0,0),(.43,1),(.61,1),(1,0),(.81,.43),(.18,.43)],
        "R":[(0,0),(0,1),(.73,1),(.96,.84),(.9,.65),(.67,.53),(0,.53),(.51,.52),(1,0)],
        "B":[(0,0),(0,1),(.73,1),(.9,.76),(.61,.52),(0,.52),(.69,.52),(.97,.31),(.79,0),(0,0)],
        "O":[(0,.18),(0,.80),(.18,1),(.76,1),(1,.8),(1,.20),(.78,0),(.21,0),(0,.18)]}
    for end,word in [(1,"SUMMIT"),(-1,"HARBOR")]:
        box(frame,(0,1.839,end*1.089),(.91,.135,.072),"ochre")
        for side in [1,-1]:
            z=end*(1.089+side*.042)
            box(frame,(0,1.839,z),(.874,.112,.009),"navy")
            for j,c in enumerate(word):
                base=(j-2.5)*.117-.046
                pts=[((base+.094*u)*end*side,1.803+.071*v,z+side*end*.006) for u,v in lettering[c]]
                # Flat enamel glyphs remain inexpensive at aerial distances.
                for q,r in zip(pts,pts[1:]):
                    dx,dy=r[0]-q[0],r[1]-q[1];norm=math.hypot(dx,dy)
                    nx,ny=-dy*.004/norm,dx*.004/norm
                    face(frame,[(q[0]+nx,q[1]+ny,q[2]),(r[0]+nx,r[1]+ny,r[2]),
                                (r[0]-nx,r[1]-ny,r[2]),(q[0]-nx,q[1]-ny,q[2])],"ivory")
    # Solid top rails carry three supple leather loops. Standing riders can
    # reach the loops without crossing the seated passenger's city sightline.
    for x in (-.48,.48):
        rod(frame,(x,1.817,-.70),(x,1.817,.70),.016,"metal",8)
        for z in (-.64,.61):
            rod(frame,(x,1.817,z),(x,1.90,z),.014,"ochre",6)
        for z in (-.42,.39):
            pts=[(x,1.818,z),(x,1.75,z-.018),(x,1.661,z-.051),(x,1.632,z-.040),
                 (x,1.627,z+.027),(x,1.654,z+.049),(x,1.747,z+.014),(x,1.818,z)]
            for a,b in zip(pts,pts[1:]):rod(frame,a,b,.009,"cap",5)
    for x in (-0.53, 0.53):
        sign = 1 if x > 0 else -1
        for j in range(4):
            soft_box(frame,(x+(j-1.5)*.087,.607,0),(.081,.055,1.37),.011,("deck","ochre","deck","cap")[j])
        for j in range(3):
            soft_box(frame,(sign*(.69+.016*j),.705+j*.10,0),(.041,.085,1.37),.009,("cap","deck","ochre")[j])
        for z in (-.53,.53):
            rod(frame,(x,.585,z),(x,.18,z),.036,"metal")
            rod(frame,(sign*.71,.585,z),(sign*.71,.83,z),.025,"metal")
    # Forged triangular cheeks rise from two roof outriggers to the existing
    # under-wire pivot. All moving metal stays below the guide's running face.
    for x in (-.33,.33):
        box(frame,(x,2.191,0),(.106,.075,.84),"metal")
        for z in (-.34,.34):
            rod(frame,(x,2.215,z),(x*.44,2.35,z*.54),.044,"metal",7)
            rod(frame,(x*.44,2.35,z*.54),(0,2.505,z*.29),.041,"navyShade",7)
    rod(frame,(-.105,2.43,0),(.105,2.43,0),.084,"redDeep",12)
    rod(frame,(-.121,2.43,0),(.121,2.43,0),.034,"ochre",10)
    rod(frame,(0,2.43,0),(0,2.60,0),.039,"metal",10)
    # A cast belt line and a narrow cream stripe wrap the two long enamel
    # side panels. Front and rear vestibules remain clear.
    for x in (-.797,.797):
        box(frame,(x,.619,0),(.014,.044,1.66),"ochre")
        box(frame,(x,.554,0),(.014,.014,1.66),"cream")
        for z in (-.55,-.33,.33,.55):
            rod(frame,(x,.21,z),(x,.47,z),.009,"redLight",5)
        # A vitreous-enamel medallion denotes the summit line on both sides.
        for rx,ry,depth,tone in [(.167,.158,.015,"ochre"),(.144,.135,.020,"navy")]:
            face(frame,[(x+math.copysign(depth,x),.407+ry*math.sin(j*math.tau/24),
                         rx*math.cos(j*math.tau/24)) for j in range(24)],tone)
        pts=[(x+math.copysign(.023,x),.322+.165*v,(.070-.14*u)*math.copysign(1,x)) for u,v in lettering["S"]]
        for q,r in zip(pts,pts[1:]):
            dy,dz=r[1]-q[1],r[2]-q[2];norm=math.hypot(dy,dz)
            dy,dz=-dz*.006/norm,dy*.006/norm
            face(frame,[(q[0],q[1]+dy,q[2]+dz),(r[0],r[1]+dy,r[2]+dz),
                        (r[0],r[1]-dy,r[2]-dz),(q[0],q[1]-dy,q[2]-dz)],"ivory")
    radius, shoe_y = .045, 2.617
    for j in range(6):
        a,b = [math.pi*(k/6-.5) for k in (j,j+1)]
        for i in range(12):
            q,r = [2*math.pi*k/12 for k in (i,i+1)]
            def nose(lat, lng):
                return (radius*math.cos(lat)*math.cos(lng),shoe_y+radius*math.sin(lat),radius*math.cos(lat)*math.sin(lng))
            verts = [nose(a,q),nose(b,q),nose(b,r),nose(a,r)]
            if j == 0: verts=verts[:3]
            if j == 5: verts=[verts[0],verts[1],verts[3]]
            face(frame,verts,"ochre")
    solid=frame.object("Gondola_RedShellAndHanger",MAT,root)
    clear=glass.object("Gondola_GlazedPanels",TRAM_GLASS,root)
    floor_uv=solid.data.uv_layers.new(name="AisleBoards")
    for f in deck_faces:
        for j in solid.data.polygons[f].loop_indices:
            x,minus_z,_=solid.data.vertices[solid.data.loops[j].vertex_index].co
            floor_uv.data[j].uv=(3+x/1.17,-minus_z/1.17)
    for obj,group_index in [(solid,2),(clear,3)]:
        obj.shape_key_add(name="Transit")
        for end,name in [(-1,"HarborDoors"),(1,"SummitDoors")]:
            key=obj.shape_key_add(name=name)
            for row in articulated:
                if row[0]!=end:continue
                hand=row[1];hinge=hand*.389;depth=end*1.091
                # A stopped door swings inward, along the clear bench end.
                angle=-hand*end*math.radians(86)
                for j in row[group_index]:
                    x,minus_z,y=key.data[j].co
                    dx=x-hinge;dz=-minus_z-depth
                    key.data[j].co=(hinge+math.cos(angle)*dx+math.sin(angle)*dz,
                                  -(depth-math.sin(angle)*dx+math.cos(angle)*dz),y)
    return root, {
        "Gondola_FootprintAnchor": [0, 0, 0],
        "Gondola_HangerAnchor": [0, 2.688, 0],
        "Gondola_ShoeCentre": [0,2.617,0],
        "Gondola_PassengerEye": [.53,1.41,.22],
        "Gondola_PassengerSeat": [.53,.6345,.22],
    }


def main():
    global ROOT, MAT, WINDOW, GLASS, TRAM_GLASS
    bpy.ops.wm.read_factory_settings(use_empty=True)
    ROOT = kit.empty("BayCraft_Root", units="metres")
    MAT = kit.palette_material("BayCraft_MattePalette", 0.74)
    WINDOW = kit.palette_material("BayCraft_WindowPalette", 0.24, 0.1)
    GLASS = kit.palette_material("BayCraft_CabinGlassPalette", 0.2, 0, 0.46)
    TRAM_GLASS = kit.palette_material("Gondola_ClearWindow", 0.17, 0, 0.075)
    anchors = {}
    for fn in (ferry, sailboat, harbor_launch, gondola):
        root, points = fn()
        for name, point in points.items():
            kit.empty(name, root, p(*point), role="runtimeAnchor")
            anchors[name] = point
    near = make_launch(kit,None,MAT,True)
    near_out = Path(sys.argv[sys.argv.index("--")+2]) if "--" in sys.argv and len(sys.argv)>sys.argv.index("--")+2 else OUT.with_name("harbor-launch.glb")
    for path in (OUT,near_out,SOURCE,STATS):
        path.parent.mkdir(parents=True,exist_ok=True)
    bpy.context.preferences.filepaths.save_version=0
    for island, path in [(ROOT,OUT),(near,near_out)]:
        bpy.ops.object.select_all(action="DESELECT")
        for part in [island,*island.children_recursive]:
            part.select_set(True)
        bpy.ops.export_scene.gltf(
            filepath=str(path),export_format="GLB",export_yup=True,use_selection=True,
            export_vertex_color="ACTIVE",export_attributes=True,export_extras=True,
            export_animations=False,export_cameras=False,export_lights=False,
        )
    # Make the actual shipping atlas visible when the original is reopened in Blender.
    arguments=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
    if len(arguments)>2:
        finish=MAT.copy();finish.name='Harbor launch timber, cloth and portrait'
        tree=finish.node_tree
        swatch=tree.nodes.new('ShaderNodeTexImage');swatch.image=bpy.data.images.load(arguments[2]);swatch.image.pack()
        mixed=tree.nodes.new('ShaderNodeMixRGB');mixed.blend_type='MULTIPLY';mixed.inputs[0].default_value=1
        tree.links.new(swatch.outputs['Color'],mixed.inputs[1])
        tree.links.new(next(n for n in tree.nodes if n.type=='VERTEX_COLOR').outputs['Color'],mixed.inputs[2])
        tree.links.new(mixed.outputs['Color'],tree.nodes.get('Principled BSDF').inputs['Base Color'])
        for obj in near.children:
            if obj.type=='MESH' and obj.data.materials[0]==MAT:obj.data.materials[0]=finish
    bpy.ops.wm.save_as_mainfile(filepath=str(SOURCE),compress=True)
    STATS.write_text(
        json.dumps(
            dict(
                units="metres",
                forward="+Z",
                detailedLaunch=dict(anchors=LAUNCH_ANCHORS,root="HarborLaunch_Root"),
                anchors=anchors,
                roots=["Ferry_Root", "Sailboat_Root", "Launch_Root", "Gondola_Root"],
            ),
            indent=2,
        )
        + "\n"
    )


if __name__ == "__main__":
    main()
