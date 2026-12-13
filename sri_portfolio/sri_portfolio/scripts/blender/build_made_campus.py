"""Original bounded Made campus, Three metres. Aether is a reserved external asset.
Build via scripts/build-made-campus.mjs. All motion/interior content is dormant.
"""

from __future__ import annotations
import json, math, random, importlib.util, runpy
from pathlib import Path
import bpy
from mathutils import Vector
from mathutils.geometry import delaunay_2d_cdt

APP = Path(__file__).resolve().parents[2]
HALL_LANDING=json.loads((APP/"app/lib/calibration-landing.json").read_text())
HALL_BRIDGE=HALL_LANDING["bridge"]
quay_garden=runpy.run_path(str(Path(__file__).with_name("foundry_approach_garden.py")))
QUAY_COPING,QUAY_BED=quay_garden["quay_bed"](HALL_BRIDGE)
spec = importlib.util.spec_from_file_location(
    "made_mesh_readonly", Path(__file__).with_name("build_made_studio.py")
)
kit = importlib.util.module_from_spec(spec)
spec.loader.exec_module(kit)
Mesh, empty, wall, frame, glass_quad = (
    kit.Mesh,
    kit.empty,
    kit.wall,
    kit.frame,
    kit.glass_quad,
)
kit.PALETTE.update(
    {
        "plinth": "ADA58D",
        "studioSage": "718271", "studioOchre": "B89563",
        "agentexLimewash": "C7BDA9", "agentexSidePlaster": "DBCFB9",
        "agentexSoffit": "CBBBA4", "agentexStone": "A99B80",
        "agentexBronze": "554638", "agentexCoping": "C5B69C",
        "agentexCrown": "566258", "agentexRoofSoil": "535B48",
        "studioClay": "B87A61", "studioLimestone": "CDBEA6",
        "gardenSoil": "566544", "gardenMoss": "64734D", "gardenLoam": "6C694C",
        "quayKerb":"9D9287","quayKerbShade":"84796C","quayKerbLip":"B4A69A",
        "quayGranite":"81776D","quayGraniteLight":"8E8276","quayStem":"635746",
        "quayHebe":"53634B","quaySage":"73806A","quayLeafTip":"839079",
        "quaySedge":"858B6A","quaySedgeLight":"ABA888","quayMulch":"746A55",
        "pierEnamel":"344550","pierBronze":"80674E","pierBronzeEdge":"AC9173",
        "pierGasket":"263137","pierOpal":"F4DCAB",
        "shrubDeep": "3D5D3F", "shrubLight": "718951", "sageLeaf": "8D9B72",
        "paverWarm": "BCAA90", "paverLight": "BDAB91", "paverShade": "BBA98F", "flowerPink": "B96F95", "flowerGold": "CF9A52",
        "seawall": "BDB2A6",
        "limestone": "D9CDBB",
        "set": "CFC0A8",
        "promenade": "C9C0B4",
        "corten": "9C5A3C",
        "terracotta": "C0673F",
        "timber": "A97852",
        "shingle": "7E5A3E",
        "lavender": "8C78B8",
        "rock": "A08E80",
        "rockWarm": "AA998A",
        "rockShade": "968577",
        "darkLeaf": "6F7D44",
        "waterline": "8C9E9A",
        "leaf": "7B8858",
        "leafLight": "83915F",
    }
)
OUT = APP / "public/models/islands/made-campus.glb"
SOURCE = APP / "asset-src/authored/made-campus/made-campus.blend"
STATS = APP / "asset-src/stats/made-campus.json"
QUAY_DRAIN = (-42.72, -28.35)
QUAY_GRATE = (.34, .92)
QUAY_PATHS = {"Made_OliveAllee","Made_WestBoardwalk","Made_L5ToAllee","Made_NorthLandingJoin"}
L = 2.2
random.seed(28)
ANCHORS = {}
FOOTPRINTS = []
PATHS = []
STUDIOS = []
GARDEN = []
LANDSCAPE = {}
PLAZA_OUTLINE=[[-17,-9],[17,-9],[17,3.6],[14.3,4.2],[13.6,5.3],[13.6,9.2],
               [14.4,10.2],[17,10.8],[17,17],[-17,17],[-17,10.5],[-14.2,9.8],
               [-13.4,8.7],[-13.4,5.1],[-14.2,4.1],[-17,3.4]]
CAMPUS_OUTLINE=[[-47.5,-32],[-42,-40],[37,-40],[47.5,-31],[47.5,28],
                [39,40],[-40,40],[-47.5,33]]
CREW_POSITIONS=[[-8,7],[-7,11],[-4,13],[-2,14],[1,14],[9,13],[11,8],[-9,2],
                [-3,3],[2,9],[6,9],[-11,10],[10,10],[-9,16],[8,17],[13,4],[12,0],[-12,3]]
LAVENDER_BEDS=[[-33,33,8,1],[-12,32,6,1],[18,33,7,1],[39,25,2,7],
                [-14,24,3,.8],[-10,27,6,.8],[14,19,6,.8],[-36,-29,1.4,.7]]


workshop = runpy.run_path(str(Path(__file__).with_name("foundry_workshop.py")),
                         init_globals={"Mesh": Mesh, "PALETTE": kit.PALETTE})
WORKSHOP = workshop["LAYOUT"]
prototype_hall = runpy.run_path(str(Path(__file__).with_name("foundry_prototype_hall.py")),
    init_globals={"Mesh": Mesh, "PALETTE": kit.PALETTE, "wall": wall, "frame": frame, "glass_quad": glass_quad})


ferry_workrooms = runpy.run_path(str(Path(__file__).with_name("foundry_ferry_workrooms.py")),
    init_globals={"PALETTE": kit.PALETTE, "wall": wall, "glass_quad": glass_quad})


studio_envelopes = runpy.run_path(str(Path(__file__).with_name('foundry_studio_envelopes.py')))
studio_envelopes['colors'](kit.PALETTE)

EXCHANGE = json.loads((APP / "app/lib/foundry-project-exchange-layout.json").read_text())


def inside_polygon(x,z,poly):
    hit=False
    for i,(x1,z1) in enumerate(poly):
        x2,z2=poly[i-1]
        if (z1>z)!=(z2>z) and x<(x2-x1)*(z-z1)/(z2-z1)+x1:hit=not hit
    return hit


def constrained_triangles(polygons,grid=2.0):
    points=[];edges=[];lookup={}
    def vertex(p):
        key=(round(p[0],6),round(p[1],6))
        if key not in lookup:lookup[key]=len(points);points.append(key)
        return lookup[key]
    for poly in polygons:
        ids=[vertex(p) for p in poly]
        edges.extend((a,b) for a,b in zip(ids,ids[1:]+ids[:1]) if a!=b)
    rng=random.Random(74)
    xmin=min(p[0] for p in polygons[0]);xmax=max(p[0] for p in polygons[0])
    zmin=min(p[1] for p in polygons[0]);zmax=max(p[1] for p in polygons[0])
    x=xmin+grid
    while x<xmax:
        z=zmin+grid
        while z<zmax:
            jitter=min(.18,grid*.08)
            q=(x+rng.uniform(-jitter,jitter),z+rng.uniform(-jitter,jitter))
            if inside_polygon(*q,polygons[0]):vertex(q)
            z+=grid
        x+=grid
    coords,_,faces,_,_,_=delaunay_2d_cdt([Vector(p) for p in points],edges,[],0,1e-5)
    return [[(coords[i].x,coords[i].y) for i in face] for face in faces if len(face)==3]



def xyz(p):
    return (p[0], -p[2], p[1])


def group(name, p=(0, 0, 0), yaw=0, **extras):
    o = empty(name, ROOT, xyz(p), **extras)
    o.rotation_euler.z = yaw
    return o


def anchor(name, p, parent=None, local=False, **extras):
    o = empty(name, parent or ROOT, xyz(p), role="runtimeAnchor", **extras)
    if not local:
        ANCHORS[name] = list(p)
    return o


def polyrect(cx, cz, w, d, yaw=0):
    c, s = math.cos(yaw), math.sin(yaw)
    return [
        [round(cx + x * c + z * s, 5), round(cz - x * s + z * c, 5)]
        for x, z in [(-w / 2, -d / 2), (w / 2, -d / 2), (w / 2, d / 2), (-w / 2, d / 2)]
    ]


def obstacle(name, poly, kind="building", y=(L, L + 1)):
    FOOTPRINTS.append(dict(name=name, polygon=poly, kind=kind, height=list(y)))


def meshobj(m, name, parent=None, mat=None):
    return m.object(name, mat or MAT, parent or ROOT)


def atbox(m, p, size, tone):
    m.box(xyz(p), (size[0], size[2], size[1]), tone)


def atrod(m, a, b, r, tone, sides=8):
    m.rod(xyz(a), xyz(b), r, tone, sides)


def route(name, points, width, tone="promenade", height=L + 0.012, owner=None):
    # Quadratic corner fillets form real continuous curved ribbons. Every exported
    # triangulated trapezoid is carried into the full-width clearance audit.
    # Millimetre offsets at overlapping junctions prevent coplanar z-fighting.
    if height == L + 0.012:
        height += 0.0022 * len(PATHS)
    smooth = [Vector(points[0])]
    for i in range(1, len(points) - 1):
        a, b, c = map(Vector, (points[i - 1], points[i], points[i + 1]))
        left = a - b
        right = c - b
        r = min(max(1.8, width * 1.2), left.length * 0.22, right.length * 0.22)
        p = b + left.normalized() * r
        q = b + right.normalized() * r
        smooth.append(p)
        for j in range(1, 7):
            t = j / 6
            smooth.append((1 - t) ** 2 * p + 2 * (1 - t) * t * b + t * t * q)
    smooth.append(Vector(points[-1]))
    if name == "Made_OliveAllee":
        # Two ends of the flush granite bearing where timber meets the quay.
        smooth.insert(1, smooth[0]+(smooth[1]-smooth[0]).normalized()*.68)
    m = Mesh()
    polys = []
    distance = [0]
    for a, b in zip(smooth, smooth[1:]):
        distance.append(distance[-1] + (b - a).length)
    edges = []
    for i, p in enumerate(smooth):
        tangent = (
            smooth[min(i + 1, len(smooth) - 1)] - smooth[max(0, i - 1)]
        ).normalized()
        n = Vector((-tangent.y, tangent.x)) * width / 2
        y = height
        if owner and (name.endswith("_Approach") or name == "Made_HallApproach"):
            y = height + (L + 0.013 - height) * distance[i] / distance[-1]
        edges.append((p + n, p - n, y))
    for section, (a, b) in enumerate(zip(edges, edges[1:])):
        poly = [list(a[0]), list(a[1]), list(b[1]), list(b[0])]
        polys.append(poly)
        coords = [
            xyz((a[0].x, a[2], a[0].y)),
            xyz((a[1].x, a[2], a[1].y)),
            xyz((b[1].x, b[2], b[1].y)),
            xyz((b[0].x, b[2], b[0].y)),
        ]
        bearing=name=="Made_OliveAllee" and section==0
        top_tone="seawall" if bearing else tone
        m.face((coords[0], coords[2], coords[1]), top_tone)
        m.face((coords[0], coords[3], coords[2]), top_tone)
        if bearing:
            # Exposed bearing faces extend down to the surrounding yard.
            for start,end in [(0,1),(0,3),(1,2)]:
                ca,cb=coords[start],coords[end]
                m.face((ca,cb,(cb[0],cb[1],L),(ca[0],ca[1],L)),"seawall")
        if owner and height > L + 0.025:
            for i, j in ((0, 3), (2, 1)):
                ca, cb = coords[i], coords[j]
                m.face((ca, (ca[0], ca[1], L), (cb[0], cb[1], L), cb), "concrete")
    obj=meshobj(m, name)
    if name in QUAY_PATHS:
        # Metres down the real ribbon, normalized distance across it. The
        # corners carry continuous stationing through each quadratic bend.
        stations={(round(v.x,4),round(v.y,4)):(distance[i],across)
                  for i,row in enumerate(edges) for v,across in zip(row[:2],(0,1))}
        uv=obj.data.uv_layers.new(name="QuayStation")
        for loop in obj.data.loops:
            x,y,_=obj.data.vertices[loop.vertex_index].co
            uv.data[loop.index].uv=stations[(round(x,4),round(-y,4))]
    PATHS.append(
        dict(
            name=name,
            width=width,
            segments=polys,
            owner=owner,
            geometry="continuous triangulated ribbon; quadratic corner fillets",
        )
    )


def rail(m, a, b, h=1.05, tone="timber", spacing=1.7):
    a, b = Vector(a), Vector(b)
    n = max(1, math.ceil((b - a).length / spacing))
    for i in range(n + 1):
        p = a.lerp(b, i / n)
        atrod(m, p, p + Vector((0, h, 0)), 0.035, "graphite", 6)
    for up in (0.45, h):
        atrod(
            m,
            a + Vector((0, up, 0)),
            b + Vector((0, up, 0)),
            0.045 if up == h else 0.018,
            tone,
            6,
        )


def lamp(name, x, z, height=4.2):
    m = Mesh()
    atbox(m, (x, L + 0.05, z), (0.3, 0.1, 0.3), "graphite")
    atrod(m, (x, L + 0.1, z), (x, L + height - 0.22, z), 0.048, "graphite")
    atbox(m, (x, L + height - 0.18, z), (0.25, 0.32, 0.25), "warmLight")
    atbox(m, (x, L + height + 0.01, z), (0.34, 0.06, 0.34), "graphite")
    meshobj(m, name)


def pier_turn_bollard(fixture):
    """A downward-facing annular lens, sheltered inside a cast bronze hood."""
    x,z = fixture["x"],fixture["z"]
    m = Mesh()
    # The original fixing pad stays keyed into the paving at this pier turn.
    atbox(m,(x,L+.034,z),(.3,.068,.3),"pierEnamel")
    for dx in [-.108,.108]:
        for dz in [-.108,.108]:
            atrod(m,(x+dx,L+.067,z+dz),(x+dx,L+.077,z+dz),.014,"pierBronzeEdge",6)
    # Revolve the continuous section. Each tone faces away from the shaft,
    # including the opal annulus and the exterior lip that recesses it.
    profile = [
        (.109,.068,"pierGasket"), (.109,.098,"pierEnamel"),
        (.085,.121,"pierBronze"), (.074,.722,"pierEnamel"),
        (.064,.771,"pierBronze"),
        (fixture["opalInnerRadius"],fixture["opalInnerHeight"],"pierEnamel"),
        (fixture["opalOuterRadius"],fixture["opalOuterHeight"],"pierOpal"),
        (.125,.843,"pierGasket"), (.136,.826,"pierBronze"),
        (.145,.832,"pierBronzeEdge"), (.145,.854,"pierBronze"),
        (.127,.939,"pierEnamel"), (.078,.961,"pierBronze"),
    ]
    rings=[]
    sides=fixture["sides"]
    for radius,height,tone in profile:
        ring=[(x+radius*math.cos(i*math.tau/sides), -z+radius*math.sin(i*math.tau/sides), L+height)
              for i in range(sides)]
        if rings:
            prev=rings[-1]
            for i in range(len(ring)):
                j=(i+1)%len(ring)
                m.face((prev[i],prev[j],ring[j],ring[i]),tone)
        rings.append(ring)
    m.face(rings[-1],"pierBronze")
    meshobj(m,fixture["name"],mat=METAL)


def bench(name, x, z, yaw=0):
    g = group(name, (x, L, z), yaw)
    m = Mesh()
    for y in (-0.18, 0, 0.18):
        m.bevel_box((0, y, 0.47), (1.8, 0.15, 0.07), 0.018, "timber")
    for h in (0.72, 0.92):
        m.box((0, 0.30, h), (1.8, 0.065, 0.13), "timber")
    for x1 in (-0.65, 0.65):
        for y1 in (-0.2, 0.24):
            m.rod((x1, y1, 0.04), (x1, y1, 0.45), 0.028, "graphite")
        m.rod((x1, 0.25, 0.4), (x1, 0.31, 1.0), 0.022, "graphite")
    meshobj(m, name + "_Slats", g)
    obstacle(name, polyrect(x, z, 1.9, 0.7, yaw), "seat", (L, L + 1.05))


def olive(name, x, z, height=4.5, r=1.2):
    m = Mesh()
    base = L
    shape=int(abs(x*17+z*13))%5
    height*=1.18+(shape%3)*.055
    spread=1.05+shape*.12
    m.rod((x, -z, base), (x, -z, base + 0.65), r, "concrete", 12)
    m.rod((x, -z, base + 0.65), (x, -z, base + 0.67), r * 0.86, "soil", 12)
    m.rod((x, -z, base + 0.67), (x + 0.12, -z, base + height - 0.8), 0.12, "timber", 7)
    for i in range(5):
        angle = i * math.tau / 5 + .3+shape*.47
        px = x + math.cos(angle) * spread
        py = -z + math.sin(angle) * spread*.83
        pz = base + height - .8 + math.sin(i*1.7+shape)*.42
        m.rod((x, -z, base + height * 0.48), (px, py, pz), 0.055, "timber", 6)
        # Irregular low-poly leaf volumes, not smooth spherical crowns.
        rings = []
        for zz, rad in [(-0.65, 0.4), (-0.25, 0.95), (0.35, 0.8), (0.65, 0.3)]:
            rings.append(
                [
                    (
                        px + math.cos(j * math.tau / 7) * rad*spread*(1+.08*math.sin(j*4+shape)),
                        py + math.sin(j * math.tau / 7) * rad*spread*.86,
                        pz + zz,
                    )
                    for j in range(7)
                ]
            )
        m.face(list(reversed(rings[0])), "leaf")
        for aa, bb in zip(rings, rings[1:]):
            for j in range(7):
                m.face(
                    (aa[j], aa[(j + 1) % 7], bb[(j + 1) % 7], bb[j]),
                    "leafLight" if (i + j) % 4 == 0 else "leaf",
                )
        m.face(rings[-1], "leafLight")
    meshobj(m, name)
    obstacle(name, polyrect(x, z, r * 2, r * 2), "planter", (L, L + 0.68))


def lavender(name, x, z, w=2.4, d=0.7):
    m = Mesh()
    atbox(m, (x, L + 0.18, z), (w, 0.36, d), "concrete")
    atbox(m, (x, L + 0.37, z), (w - 0.14, 0.03, d - 0.14), "soil")
    for i in range(max(3, int(w * 5))):
        px = x - w * 0.43 + (i % max(1, int(w * 5))) * 0.2
        pz = z + (-0.14 if i % 2 else 0.14)
        for j in range(3):
            tx = px + (j - 1) * 0.07
            top = L + 0.74 + ((i + j) % 3) * 0.055
            atrod(m, (px, L + 0.38, pz), (tx, top, pz + 0.04), 0.018, "darkLeaf", 4)
            atrod(
                m,
                (tx, top - 0.12, pz + 0.04),
                (tx, top, pz + 0.04),
                0.043,
                "lavender",
                5,
            )
    meshobj(m, name)
    obstacle(name, polyrect(x, z, w, d), "planter", (L, L + 0.9))


def agentex_portal(trim, glazing, width, face, bottom, top, entrance):
    """Set a continuous bronze liner at the interior shoulder of the opening."""
    left, right = -width / 2, width / 2
    frame_y, pane_y = face + .09, face + .11
    jamb = .07
    for x in (left + jamb / 2, right - jamb / 2):
        trim.box((x, frame_y, (bottom + top) / 2), (jamb, .12, top - bottom), "agentexBronze")
    trim.box((0, frame_y, top - .04), (width - 2 * jamb, .12, .08), "agentexBronze")
    if entrance:
        # Exactly 2.2m clear between the liners below the door head.
        for x in (-1.135, 1.135):
            trim.box((x, frame_y, (bottom + 2.5) / 2), (jamb, .12, 2.5 - bottom), "agentexBronze")
        trim.box((0, frame_y, 2.535), (2.34, .12, .07), "agentexBronze")
        for lo, hi in ((left + jamb, -1.17), (1.17, right - jamb)):
            glass_quad(glazing, lo, hi, pane_y, bottom, 2.5)
        glass_quad(glazing, left + jamb, right - jamb, pane_y, 2.57, top - .08)
        for x in (-1.135, 1.135):
            trim.box((x, frame_y, (2.57 + top - .08) / 2), (.045, .09, top - .08 - 2.57), "agentexBronze")
        for x in (-2.26, 2.26):
            trim.box((x, frame_y, (bottom + 2.5) / 2), (.045, .09, 2.5 - bottom), "agentexBronze")
        # Carry the head datum across the fixed display wings.
        wing = width / 2 - 1.17 - jamb
        for x in (-(1.17 + wing / 2), 1.17 + wing / 2):
            trim.box((x, frame_y, 2.535), (wing, .12, .07), "agentexBronze")
    else:
        trim.box((0, frame_y, bottom + .035), (width - 2 * jamb, .12, .07), "agentexBronze")
        glass_quad(glazing, left + jamb, right - jamb, pane_y, bottom + .07, top - .08)
        for x in (-1.7, 0, 1.7):
            trim.box((x, frame_y, (bottom + top - .01) / 2), (.05, .1, top - bottom - .15), "agentexBronze")


def agentex_roof(shell, planting, width, depth, slab_top, height):
    # One joined parapet with an inset throat and a fine projecting coping.
    def ring(inset, y):
        x, z = width / 2 - inset, depth / 2 - inset
        return [(-x, -z, y), (x, -z, y), (x, z, y), (-x, z, y)]

    profile = [
        (.025, slab_top - .025, "agentexCrown"),
        (.095, slab_top + .11, "agentexCrown"),
        (.095, height - .11, "agentexCrown"),
        (.035, height - .075, "agentexCoping"),
        (.055, height + .02, "agentexCoping"),
        (.33, height + .02, "agentexCoping"),
        (.35, height - .055, "agentexCoping"),
        (.28, height - .09, "agentexCrown"),
        (.28, slab_top - .025, "agentexCrown"),
    ]
    for (inset, y, _), (inset_next, y_next, tone) in zip(profile, profile[1:]):
        a, b = ring(inset, y), ring(inset_next, y_next)
        for i in range(4):
            j = (i + 1) % 4
            shell.face((a[i], a[j], b[j], b[i]), tone)

    for x, tone in ((-2.85, "sedumShade"), (1.4, "sedum")):
        planting.bevel_box((x, .3, slab_top + .06), (3.5, 7.25, .12), .02, "agentexRoofSoil")
        planting.bevel_box((x, .3, slab_top + .13), (3.36, 7.1, .12), .03, tone)
    planting.bevel_box((4.16, 3.3, slab_top + .25), (1.4, 1, .50), .035, "agentexCrown")
    planting.box((4.16, -1.43, slab_top + .08), (1.1, 1.6, .16), "agentexRoofSoil")


def gitcue_workshop_roof(roof, glazing, width, depth, datum):
    # Three northlight bays on the existing slab. The capped ends are brick,
    # the steep faces are recessed glazing, and the long slopes shed rain.
    x_min, x_max = -width / 2 + .42, width / 2 - .42
    front, back = -depth / 2 + .35, depth / 2 - .35
    bay = (x_max - x_min) / 3
    low, high = datum + .15, datum + 1.85
    for i in range(3):
        start = x_min + i * bay
        ridge = start + bay * .77
        end = start + bay
        roof.face([(start,front,low),(ridge,front,high),(ridge,back,high),(start,back,low)],
                  "graphite")
        roof.face([(start,front,low),(end,front,low),(ridge,front,high)], "studioClay")
        roof.face([(end,back,low),(start,back,low),(ridge,back,high)], "studioClay")
        roof.rod((ridge,front,high),(ridge,back,high),.055,"graphite",6)
        glazing.face([(ridge,front+.12,high-.06),(end,front+.12,low+.06),
                      (end,back-.12,low+.06),(ridge,back-.12,high-.06)],"glass")
        for y in [front + j * (back - front) / 6 for j in range(7)]:
            # Folded standing seams, open underneath where they touch the
            # sloped roof. The short return sits proud of the northlight glass.
            for a,az,b,bz,r in [(start,low,ridge,high,.027),(ridge,high,end,low,.044)]:
                for edge in [-1,1]:
                    roof.face([(a,y+edge*r,az+.014),(b,y+edge*r,bz+.014),
                               (b,y,bz+r+.014),(a,y,az+r+.014)],"graphite")
    roof.box((0,front-.07,datum+.09),(x_max-x_min,.16,.18),"studioClay")
    roof.box((0,back+.07,datum+.09),(x_max-x_min,.16,.18),"studioClay")


def agentex_receiving(shell, metal, face):
    """Steel receiving shutter, counter and weather hood at the east pier."""
    left, right = 4.12, 6.22
    center = (left + right) / 2
    # The dark sill recess and the shaded head sit behind the masonry plane.
    shell.box((5.69, face + .45, 1.76), (1.06, .10, 2.06), "graphite")
    spec = importlib.util.spec_from_file_location("foundry_shipwright", Path(__file__).with_name("foundry_shipwright.py"))
    shipwright = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(shipwright)
    shipwright.fit_out(shell, metal, face)
    # Cast-in-place plinth projects 500 mm to meet a courier without steps.
    shell.bevel_box((4.65, face - .18, .34), (1.06, .63, .68), .022, "concrete")
    shell.bevel_box((4.65, face - .13, .68), (1.12, .74, .10), .012, "agentexStone")
    metal.box((4.65, face - .491, .664), (1.05, .022, .046), "graphite")
    # The corrugated panel sits on the visible track in its parked position.
    metal.box((5.65, face + .16, 1.60), (1.16, .076, 1.71), "agentexBronze")
    for x in (5.13, 5.27, 5.41, 5.55, 5.69, 5.83, 5.97, 6.11, 6.19):
        metal.bevel_box((x, face + .111, 1.60), (.037, .033, 1.63), .008, "agentexBronze")
    for z in (.78, 2.43):
        metal.box((5.65, face + .097, z), (1.16, .045, .044), "graphite")
    for x in (5.24, 6.07):
        metal.box((x, face + .063, 2.49), (.075, .055, .22), "graphite")
        metal.rod((x, face + .007, 2.56), (x, face + .084, 2.56), .063, "agentexStone", 10)
    for x in (left + .065, right - .065):
        metal.box((x, face + .132, 2.56), (.13, .27, .067), "graphite")
    metal.box((center, face + .035, 2.56), (2.09, .063, .049), "graphite")
    metal.rod((5.14, face + .018, 1.41), (5.14, face + .018, 1.64), .024, "agentexStone", 8)
    for z in (1.43, 1.62):
        metal.box((5.14, face + .057, z), (.044, .094, .045), "agentexStone")
    # Thin deep hood with a drip edge and diagonal fixed supports.
    metal.bevel_box((center, face - .261, 2.86), (2.23, .63, .079), .012, "graphite")
    metal.box((center, face - .565, 2.81), (2.22, .025, .075), "graphite")
    for x in (left - .031, right + .031):
        metal.rod((x, face - .015, 2.58), (x, face - .511, 2.82), .022, "graphite", 8)


def studio(name, ident, cx, cz, w, d, h, yaw, tone, kind):
    g = group(
        name + "_Root",
        (cx, L, cz),
        yaw,
        stopId=ident,
        facadeType=kind,
        interiorStatus="runtime gallery anchors",
        facadeDirection="+Z",
    )
    s, t, gl, roof = Mesh(), Mesh(), Mesh(), Mesh()
    agentex = ident == "agentex"
    f = 0.18
    roofz = h - 0.6
    wall_top = roofz - 0.2  # Wall ends at slab underside; no coplanar facade band.
    upper = 4.65
    openw = 6.4 if ident == "gitcue" else (7.2 if ident == "world" else 6.8)
    facade_tone={"agentex":"studioSage","gitcue":"studioOchre","mesa":"studioClay",
                 "csdna":"studioLimestone","soda":"sand","world":"studioLimestone"}[ident]
    tone=facade_tone
    s.bevel_box((0, 0, .09), (w,d,.18), .025, "concrete")
    fy=-d/2+.23
    if ident=="soda":
        prototype_hall["community_lights"](s,t,gl,w,d,wall_top)
    elif agentex:
        ferry_workrooms["agentex"](s,t,gl,wall_top)
    elif ident=="gitcue":
        ferry_workrooms["gitcue"](s,t,gl,wall_top)
    else:
        # The editorial board occupies the rear of the other galleries.
        wall(s,(-w/2,w/2,f,wall_top),(0,d/2-.24,0),(1,0,0),(0,1,0),[],tone,depth=.48, interior="agentexLimewash" if agentex else "plaster")
    # Side walls butt into the inside of the front/rear walls, rather than
    # capping over their coloured facade planes.
    # Inset side windows leave large warm plaster shoulders. Their sill and
    # jamb return faces make the shell read as masonry instead of a glass box.
    for side in [-1,1]:
        sw=min(5.2,d*.48)
        holes=[(-sw/2,sw/2,1.25,3.45)]
        if h>7.6: holes.append((-sw/2,sw/2,5.2,roofz-.85))
        wall(s,(-d/2+.46,d/2-.48,f,wall_top),(side*(w/2-.24),0,0),(0,1,0),(side,0,0),holes,tone,depth=.48,
             interior="agentexSidePlaster" if agentex else "plaster",
             reveal="agentexStone" if agentex else "concrete")
        x=side*(w/2-.30)
        for lo,hi,bottom,top in holes:
            gl.face([(x,lo,bottom),(x,hi,bottom),(x,hi,top),(x,lo,top)],"glass")
            for yy in [lo,hi]: t.box((x,yy,(bottom+top)/2),(.09,.08,top-bottom),"graphite")
            for zz in [bottom,top]: t.box((x,0,zz),(.09,sw,.08),"graphite")
            for k in range(1,4):t.box((x,lo+k*sw/4,(bottom+top)/2),(.08,.055,top-bottom),"graphite")
            if not agentex:
                s.box((side*(w/2-.13),0,bottom-.08),(.27,sw+.20,.14),"concrete")
    if ident=="gitcue":
        # The entrance is a true barrel-arch aperture, not a decoration laid
        # over a rectangular window. All jambs stay inside the original shell.
        r=openw/2
        spring=3.95
        for lo,hi in [(-w/2,-r),(r,w/2)]:
            wall(s,(lo,hi,f,wall_top),(0,fy,0),(1,0,0),(0,-1,0),[],tone,depth=.46)
        arc=[(-r*math.cos(i*math.pi/24),spring+r*math.sin(i*math.pi/24)) for i in range(25)]
        for (x0,z0),(x1,z1) in zip(arc,arc[1:]):
            s.face([(x0,fy-.23,z0),(x1,fy-.23,z1),(x1,fy-.23,wall_top),(x0,fy-.23,wall_top)],tone)
            s.face([(x0,fy+.23,wall_top),(x1,fy+.23,wall_top),(x1,fy+.23,z1),(x0,fy+.23,z0)],"plaster")
            s.face([(x0,fy-.23,z0),(x0,fy+.23,z0),(x1,fy+.23,z1),(x1,fy-.23,z1)],"concrete")
        # Sandstone voussoirs have both a front ring and a recessed inner edge.
        outer=[(-(r+.43)*math.cos(i*math.pi/24),spring+(r+.43)*math.sin(i*math.pi/24)) for i in range(25)]
        for i in range(24):
            a,b=arc[i],arc[i+1];c,d0=outer[i],outer[i+1]
            # A 120mm sandstone relief attaches to the exterior wall face.
            # Side returns make it real masonry, not a coplanar colour decal.
            s.face([(a[0],fy-.35,a[1]),(b[0],fy-.35,b[1]),(d0[0],fy-.35,d0[1]),(c[0],fy-.35,c[1])],"concrete")
            s.face([(a[0],fy-.23,a[1]),(b[0],fy-.23,b[1]),(b[0],fy-.35,b[1]),(a[0],fy-.35,a[1])],"concrete")
            s.face([(c[0],fy-.35,c[1]),(d0[0],fy-.35,d0[1]),(d0[0],fy-.23,d0[1]),(c[0],fy-.23,c[1])],"concrete")
            t.rod((a[0],fy+.02,a[1]),(b[0],fy+.02,b[1]),.045,"graphite",5)
        for side in [-1,1]:
            s.box((side*(r+.215),fy-.29,(f+spring)/2),(.43,.12,spring-f),"concrete")
            t.box((side*r,fy+.02,(f+spring)/2),(.09,.08,spring-f),"graphite")
        for lo,hi in [(-r,-1.1),(1.1,r)]:glass_quad(gl,lo,hi,fy+.04,f,2.5)
        gl.face([(-r,fy+.04,2.5),(r,fy+.04,2.5),*[(x,fy+.04,z) for x,z in reversed(arc)]],"glass")
        for xx in [-2.4,-1.2,0,1.2,2.4]:
            top=spring+math.sqrt(r*r-xx*xx)
            bottom=2.5 if xx==0 else f
            t.box((xx,fy,(bottom+top)/2),(.055,.08,top-bottom),"graphite")
        for zz in [2.5,4.15]:t.box((0,fy,zz),(openw,.08,.065),"graphite")
    else:
        holes=[(-openw/2,openw/2,f,3.5)]
        if h>7.6:holes.append((-openw/2,openw/2,5.2,roofz-.85))
        openings = holes + [(4.12, 6.22, .73, 2.78)] if agentex else holes
        wall(s,(-w/2,w/2,f,wall_top),(0,fy,0),(1,0,0),(0,-1,0),openings,tone,depth=.46,
             interior="agentexSidePlaster" if agentex else "plaster",
             reveal="agentexStone" if agentex else "concrete")
        if agentex:
            agentex_receiving(s, t, fy - .23)
        for x0,x1,bottom,top in holes:
            if agentex:
                agentex_portal(t, gl, openw, fy, bottom, top, entrance=bottom < 1)
                if bottom < 1:
                    # Recess the bronze storefront behind a dressed stone portal.
                    # The piers sit beyond the glazing jambs and the lintel
                    # clears both the pedestrian opening and the project sign.
                    face = fy - .23
                    for side in (-1, 1):
                        x = side * (openw / 2 + .21)
                        s.bevel_box((x, face - .045, .36), (.50, .16, .36),
                                    .022, "agentexStone")
                        for lo, hi in ((.54, 1.48), (1.49, 2.43), (2.44, top)):
                            s.bevel_box((x, face - .025, (lo + hi) / 2),
                                        (.42, .13, hi - lo), .012, "agentexStone")
                    s.bevel_box((0, face - .025, top + .10),
                                (openw + .84, .14, .20), .018, "agentexStone")
                continue
            # A heavy architectural surround gives a clear large-window frame.
            for xx in [x0-.13,x1+.13]:s.box((xx,fy-.29,(bottom+top)/2),(.26,.12,top-bottom+.40),"concrete")
            s.box((0,fy-.29,top+.10),(openw+.52,.12,.20),"concrete")
            if bottom>1:s.box((0,fy-.29,bottom-.10),(openw+.52,.12,.20),"concrete")
            if bottom<1:
                for xx in [x0+.04,x1-.04]:t.box((xx,fy+.035,(bottom+top)/2),(.08,.075,top-bottom),"graphite")
                t.box((0,fy+.035,top-.04),(openw,.075,.08),"graphite")
                for lo,hi in [(x0+.07,-1.1),(1.1,x1-.07)]:glass_quad(gl,lo,hi,fy+.055,bottom,top-.07)
                glass_quad(gl,-1.1,1.1,fy+.055,2.5,top-.07)
                for xx in [-1.14,1.14]:t.box((xx,fy+.035,(bottom+2.5)/2),(.08,.075,2.5-bottom),"graphite")
                t.box((0,fy+.035,2.54),(2.36,.075,.08),"graphite")
            else:
                frame(t,x0,x1,fy+.035,bottom,top,width=.08)
                glass_quad(gl,x0+.07,x1-.07,fy+.055,bottom+.07,top-.07)
            for k in range(1,4):
                start=2.5 if bottom<1 and k==2 else bottom
                t.box((x0+k*openw/4,fy+.02,(start+top)/2),(.055,.08,top-start),"graphite")
            if bottom>1:t.box((0,fy+.02,(bottom+top)/2),(openw,.08,.05),"graphite")
        if h>7.6:s.box((0,0,upper-.12),(w-.96,d-.96,.24),"agentexSoffit" if agentex else "plaster")
        if ident in ["mesa","soda"]:
            # A shallow lintel shades the door without extending its approach.
            s.bevel_box((0,-d/2-.09,4.50),(openw+.7,.18,.22),.025,"concrete")
    if ident=="soda":
        prototype_hall["community_roof"](s,roof,gl,w,d,roofz)
    elif ident=="csdna":
        studio_envelopes["imaging_roof"](s,w,d,roofz)
    elif ident=="mesa":
        studio_envelopes["mesa_roof"](s,w,d,roofz)
    else:
        s.bevel_box((0, 0, roofz - 0.1), (w, d, 0.2), 0.018, "concrete")
    if agentex:
        agentex_roof(s, roof, w, d, roofz, h)
    elif ident == "gitcue":
        gitcue_workshop_roof(roof, gl, w, d, roofz)
    else:
        for xx in (-w / 2 + 0.12, w / 2 - 0.12):
            s.box((xx, 0, h - 0.3), (0.24, d, 0.6), "sandLight")
        for yy in (-d / 2 + 0.12, d / 2 - 0.12):
            s.box((0, yy, h - 0.3), (w - 0.48, 0.24, 0.6), "sandLight")
        for xx in (-w / 2 + 0.12, w / 2 - 0.12):
            s.bevel_box((xx, 0, h + 0.015), (0.29, d, 0.04), 0.01, "concrete")
        for yy in (-d / 2 + 0.12, d / 2 - 0.12):
            s.bevel_box((0, yy, h + 0.015), (w - 0.48, 0.29, 0.04), 0.01, "concrete")
        for xx in (() if ident in ("mesa","csdna") else (-w * 0.22, w * 0.13)):
            roof.box((xx, 0.3, roofz + 0.08), (w * 0.25, d * 0.65, 0.16), "graphite")
            for k in range(6):
                roof.bevel_box(
                    (xx, 0.3 - d * 0.25 + k * d * 0.1, roofz + 0.21),
                    (w * 0.23, d * 0.095, 0.18),
                    0.03,
                    "sedum" if k % 2 else "sedumShade",
                )
        roof.bevel_box((w * 0.32, d * 0.3, roofz + 0.4), (1.4, 1, 0.8), 0.035, "plinth")
        for k in range(6):
            t.box(
                (w * 0.32 - 0.48 + k * 0.19, d * 0.3 - 0.508, roofz + 0.4),
                (0.07, 0.018, 0.48),
                "graphite",
            )
        roof.box((w * 0.32, -d * 0.13, roofz + 0.08), (1.1, 1.6, 0.16), "graphite")
    studio_envelopes["fixed_studio"](s,t,roof,ident,w,d,roofz)
    for m, suffix, mat in [
        (s, "Architecture", MAT),
        (t, "MetalDetails", METAL),
        (gl, "Glazing", GLASS),
        (roof, "SedumHVAC", MAT),
    ]:
        meshobj(m, name + "_" + suffix, g, mat)

    # The one numeral and quiet door etch are purposeful studio orientation.
    def lettering(label, text, x, y, z, size, tone, depth=0):
        curve = bpy.data.curves.new(label, "FONT")
        curve.body = text
        curve.size = size
        curve.extrude = depth
        curve.resolution_u = 3
        o = bpy.data.objects.new(label, curve)
        bpy.context.scene.collection.objects.link(o)
        o.parent = g
        o.location = (x, y, z)
        o.rotation_euler.x = math.pi / 2
        bpy.context.view_layer.objects.active = o
        o.select_set(True)
        bpy.ops.object.convert(target="MESH")
        o.select_set(False)
        data = o.data
        data.materials.append(METAL if depth else MAT)
        attr = data.color_attributes.new(
            name="PaletteColor", type="FLOAT_COLOR", domain="CORNER"
        )
        for a in attr.data:
            a.color = kit.color(tone)
        data.color_attributes.active_color = attr
        data.color_attributes.render_color_index = 0

    numeral = {
        "agentex": "2",
        "gitcue": "3",
        "mesa": "4",
        "csdna": "5",
        "soda": "6",
        "world": "7",
    }[ident]
    if ident=="world":
        lettering(
            name + "_StudioNumeral",
            numeral,
            -w / 2 + 0.28,
            -d / 2 - 0.015,
            3.2,
            0.6,
            "aluminium",
            0.006,
        )
        lettering(
            name + "_DoorEtch",
            name if ident != "world" else "This world",
            -0.8,
            -d / 2 - 0.012,
            3.85,
            0.30,
            "graphite",
        )
    else:
        # Runtime identity plaques carry the professional title once; keep
        # semantic nodes for consumers without duplicate etched lettering.
        empty(name+"_StudioNumeral",g,role="runtimeIdentityPlaceholder")
        empty(name+"_DoorEtch",g,role="runtimeIdentityPlaceholder")
    # No fake hero objects, furnished interior or working motion.
    for suffix, p in [
        ("Threshold", (0, 0.18, d / 2 - 0.18)),
        ("EntryCamera", (0, 1.83, d / 2 + 4)),
        ("Interior", (0, 1.83, d / 2 - 3.5)),
        ("Hero", (1.5, 0.93, -1)),
        ("Display", (0, 2.45, -d / 2 + 0.4)),
    ]:
        anchor(name + "_" + suffix + "Anchor", p, g, True)
    # Door approach shares the exact facade transform and rendered extent.
    c, ss = math.cos(yaw), math.sin(yaw)

    def p(xx, zz):
        return [cx + xx * c + zz * ss, cz - xx * ss + zz * c]

    route(
        name + "_Approach",
        [p(0, d / 2), p(0, d / 2 + (4.7 if ident == "soda" else 4))],
        max(3.2, min(9.6, w - 2.4) * 0.52),
        "limestone",
        L + 0.185,
        ident,
    )
    top = roofz + 2.18 if ident == "soda" else roofz + 1.92 if ident == "gitcue" else 11.60 if ident == "agentex" else h + .04
    obstacle(ident, polyrect(cx, cz, w, d, yaw), "building", (L, L + top))
    STUDIOS.append(
        dict(
            id=ident,
            name=name,
            center=[cx, L, cz],
            yaw=yaw,
            size=[w, h, d],
            facadeType=kind,
            opening=[openw, 7.15 if ident == "gitcue" else 3.32],
            exteriorPalette=facade_tone,
            anchorsLocalThree={
                "threshold": [0, 0.18, d / 2 - 0.18],
                "entryCamera": [0, 1.83, d / 2 + 4],
                "inside": [0, 1.83, d / 2 - 3.5],
            },
            interior="runtime furnished gallery" if ident != "world" else "world exhibit",
            motion="dormant",
        )
    )


def plinth():
    outline = [
        [-47.5, -32],
        [-42, -40],
        [37, -40],
        [47.5, -31],
        [47.5, 28],
        [39, 40],
        [-40, 40],
        [-47.5, 33],
    ]
    m = Mesh()
    # The top is authored by campus_gardens with real shared bed boundaries.

    def setback(i, amount):
        p = Vector(outline[i])
        a = p - Vector(outline[(i - 1) % len(outline)])
        b = Vector(outline[(i + 1) % len(outline)]) - p
        n = Vector((-a.y, a.x)).normalized()
        other = Vector((-b.y, b.x)).normalized()
        bis = (n + other).normalized()
        return p + bis * (amount / n.dot(bis))

    profile = [
        (-0.65, 0.26, "waterline"),
        (0.25, 0.21, "seawall"),
        (1.25, 0.16, "seawall"),
        (1.99, 0.13, "concrete"),
        (2.05, 0, "concrete"),
        (L, 0, "plinth"),
    ]
    for i, _ in enumerate(outline):
        j = (i + 1) % len(outline)
        for (ya, da, tone), (yb, db, _) in zip(profile, profile[1:]):
            a, b, c, d = setback(i, da), setback(j, da), setback(j, db), setback(i, db)
            if outline[i][0] == outline[j][0] == -47.5 and ya == .25:
                # Real penetration in the west quay wall, aligned with the catchpit.
                _,cz=QUAY_DRAIN
                span=outline[j][1]-outline[i][1]
                uv=sorted((0,1,(cz-.14-outline[i][1])/span,(cz+.14-outline[i][1])/span))
                levels=[ya,.75,1.00,yb]
                def wallpoint(u,y):
                    base=a.lerp(b,u);top=d.lerp(c,u)
                    pt=base.lerp(top,(y-ya)/(yb-ya))
                    # Use the actual surveyed station inside the sloping reveals.
                    target_z=outline[i][1]+u*span if u not in (0,1) else pt.y
                    return (pt.x,y,target_z)
                for ui,(u,v) in enumerate(zip(uv,uv[1:])):
                    for yi,(y,h) in enumerate(zip(levels,levels[1:])):
                        if ui==1 and yi==1:continue
                        m.face([xyz(wallpoint(u,y)),xyz(wallpoint(u,h)),
                                xyz(wallpoint(v,h)),xyz(wallpoint(v,y))],tone)
                lip=[wallpoint(u,y) for u,y in [(uv[1],.75),(uv[1],1.),(uv[2],1.),(uv[2],.75)]]
                rear=[(x+.45,y+.022,z) for x,y,z in lip]
                for k in range(4):
                    j1=(k+1)%4
                    m.face([xyz(lip[k]),xyz(lip[j1]),xyz(rear[j1]),xyz(rear[k])],"joint")
            else:
                m.face([xyz((a.x, ya, a.y)), xyz((d.x, yb, d.y)),
                        xyz((c.x, yb, c.y)), xyz((b.x, ya, b.y))],tone)
        # The coping projects; fine dressed-stone joints follow the battered wall.
        n = max(1, int(math.dist(outline[i], outline[j]) / 3.6))
        for k in range(1, n):
            f = k / n
            a = setback(i, 0.202).lerp(setback(j, 0.202), f)
            b = setback(i, 0.125).lerp(setback(j, 0.125), f)
            if outline[i][0] == outline[j][0] == -47.5 and abs(a.y-QUAY_DRAIN[1])<.19:
                continue  # No vertical mortar bead across the outlet throat.
            atrod(m, (a.x, 0.3, a.y), (b.x, 1.99, b.y), 0.012, "joint", 4)
    meshobj(m, "Made_Platform95x80_SeawallCoping")
    route("Made_Promenade", [[-40, 37], [39, 37]], 6)
    route("Made_WestBoardwalk", [[-45.5, -29], [-45.5, 30], [-40, 35]], 3.5, "timber")
    route("Made_NorthServiceStrip", [[-40, -38], [37, -38]], 3.4)
    route("Made_NorthLandingJoin", [[-44, -34], [-40, -38]], 2.4, "limestone")
    route("Made_AlleePlazaJoin", [[-20, -4], [-18, -3.5]], 2.4, "limestone")
    route("Made_L5ToAllee", [[-45.5, 4], [-39.4, 4], [-39.4, -4]], 2.4, "limestone")
    route(
        "Made_OliveAllee",
        [[-44, -34], [-39, -28], [-39, -4], [-18, -3.5]],
        2.4,
        "limestone",
    )
    route("Made_PlazaToPromenade", [[0, 17], [0, 34]], 4, "limestone")
    route(
        "Made_PlazaRing_W",
        [[-20, -4], [-20, 18.5], [-4, 18.5], [0, 24]],
        3,
        "limestone",
    )
    route("Made_PlazaRing_E", [[20, -3], [20, 22], [0, 24]], 3, "limestone")
    # Studio approaches meet these circulation arms; no road passes through a shell.
    route("Made_NorthStudioWalk", [[-12, -14], [-2, -12], [12, -10]], 2.8, "limestone")
    route("Made_AgentexReceivingApproach", [[-3.05, -18.50], [-3.05, -12.00]], 2.34,
          "promenade", L + .034, "agentex")
    for a, b in [
        ([-40, 39.7], [-10, 39.7]),
        ([2, 39.7], [22, 39.7]),
        ([39, 39.7], [HALL_BRIDGE["southRailStart"], HALL_BRIDGE["south"]]),
    ]:
        q = Mesh()
        rail(q, (a[0], L, a[1]), (b[0], L, b[1]))
        meshobj(q, "Made_PromenadeBalustrade")
    anchor("Made_L2LandingAnchor", [-44, L, -34])
    anchor("Made_L5LandingAnchor", [-47, L, 4])
    anchor("Made_FerryAnchor", [-4, 1.3, 44])
    anchor("Made_ArrivalTarget", [0, 4.8, 0])


def tower():
    g = group("Made_WaterTower", (2, L, -30), landmarkOnly=True)
    m = Mesh()
    t = Mesh()
    m.rod((0, 0, 0), (0, 0, 15), 0.7, "aluminium", 12)
    for zz in (15, 16.375, 17.75, 19.125):
        m.rod((0, 0, zz), (0, 0, zz + 1.37), 3.5, "aluminium", 16)
    # Top L+22 = 24.2: 15 stem +5.5 tank +1.5 shallow cap.
    for j in range(16):
        a = j * math.tau / 16
        b = (j + 1) * math.tau / 16
        m.face(
            (
                (math.cos(a) * 3.5, math.sin(a) * 3.5, 20.5),
                (math.cos(b) * 3.5, math.sin(b) * 3.5, 20.5),
                (0, 0, 22),
            ),
            "aluminium",
        )
    for zz in (15, 16.375, 17.75, 19.125, 20.5):
        for j in range(16):
            a = j * math.tau / 16
            b = (j + 1) * math.tau / 16
            t.rod(
                (math.cos(a) * 3.505, math.sin(a) * 3.505, zz),
                (math.cos(b) * 3.505, math.sin(b) * 3.505, zz),
                0.018,
                "graphite",
                4,
            )
    for j in range(16):
        a = j * math.tau / 16
        b = (j + 1) * math.tau / 16
        # Thin catwalk ring, full-width deck and posts, without a second tower stem.
        p0 = (math.cos(a) * 3.5, math.sin(a) * 3.5, 14.92)
        p1 = (math.cos(b) * 3.5, math.sin(b) * 3.5, 14.92)
        p2 = (math.cos(b) * 4.4, math.sin(b) * 4.4, 14.92)
        p3 = (math.cos(a) * 4.4, math.sin(a) * 4.4, 14.92)
        m.face((p0, p1, p2, p3), "graphite")
        t.rod(p3, (p3[0], p3[1], 16.02), 0.025, "aluminium", 6)
        t.rod((p3[0], p3[1], 16.02), (p2[0], p2[1], 16.02), 0.025, "aluminium", 6)
    for xx in (-0.24, 0.24):
        t.rod((xx, -0.86, 0.4), (xx, -0.86, 15), 0.025, "graphite", 6)
    for j in range(43):
        t.rod(
            (-0.24, -0.86, 0.5 + j * 0.33),
            (0.24, -0.86, 0.5 + j * 0.33),
            0.022,
            "aluminium",
            6,
        )
    for j in range(11):
        zz = 2 + j * 1.16
        for k in range(7):
            a = math.pi * k / 7
            b = math.pi * (k + 1) / 7
            t.rod(
                (math.cos(a) * 0.46, -0.86 - math.sin(a) * 0.46, zz),
                (math.cos(b) * 0.46, -0.86 - math.sin(b) * 0.46, zz),
                0.016,
                "graphite",
                4,
            )
    m.box((1.15, 0, 0.45), (0.7, 0.6, 0.9), "graphite")
    meshobj(m, "Made_TowerTankSingleStem", g, METAL)
    meshobj(t, "Made_TowerCatwalkLadder", g, METAL)
    obstacle("towerStem", polyrect(2, -30, 2.2, 2.6), "landmark", (L, L + 15))
    anchor("Made_TowerBeaconAnchor", [2, 24.2, -30])


def plaza():
    m = Mesh()
    paving=[]
    # Concave planted shoulders are real omissions in this slab, not soil
    # overlaid on top of an unbroken rectangle. Tile colour stays subdued.
    # Subdivide the actual cutout boundary too: otherwise a dense interior
    # grid can still leave metre-long fans against an undivided edge.
    stone_outline=[]
    for a,b in zip(PLAZA_OUTLINE,PLAZA_OUTLINE[1:]+PLAZA_OUTLINE[:1]):
        count=math.ceil(math.hypot(b[0]-a[0],b[1]-a[1])/.65)
        stone_outline.extend([[a[k]+(b[k]-a[k])*i/count for k in range(2)] for i in range(count)])
    for tri in constrained_triangles([stone_outline],.65):
        x,z=[sum(p[k] for p in tri)/3 for k in range(2)]
        if not inside_polygon(x,z,PLAZA_OUTLINE):continue
        tone=["paverWarm","paverLight","paverShade"][(math.floor(x/.8)+math.floor(z/.65)*7)%3]
        m.face([xyz((px,L+.05,pz)) for px,pz in reversed(tri)],tone)
        paving.append([list(p) for p in tri])
    for a,b in zip(PLAZA_OUTLINE,PLAZA_OUTLINE[1:]+PLAZA_OUTLINE[:1]):
        m.face([xyz((a[0],L,a[1])),xyz((b[0],L,b[1])),xyz((b[0],L+.05,b[1])),xyz((a[0],L+.05,a[1]))],"paverShade")
    meshobj(m,"Made_FilmPlazaPaving")
    PATHS.append(dict(name="Made_FilmPlazaPaving",width=34,segments=paving,
                      owner="filmSet",isPlaza=True))
    g = group(
        "Made_FilmSet_Crane",
        (0, L + 0.06, 6),
        motionStatus="dormant static authored pose",
    )
    m, t = Mesh(), Mesh()
    for yy in (-0.62, 0.62):
        m.rod((-3, yy, 0.07), (3, yy, 0.07), 0.045, "graphite")
        for xx in (-0.65, 0.65):
            m.rod((xx, yy - 0.09, 0.22), (xx, yy + 0.09, 0.22), 0.17, "graphite", 10)
    m.bevel_box((0, 0, 0.4), (1.6, 1, 0.3), 0.04, "graphite")
    m.rod((0, 0, 0.5), (0, 0, 2.1), 0.17, "graphite", 8)
    # Triangulated 5.5m jib, counterweight stack and a recognisable camera head.
    for zz in (2.05, 2.36):
        m.rod((-1.4, 0, zz), (4.1, 0, zz + 0.5), 0.045, "graphite", 6)
    for i in range(8):
        xx = -1.4 + i * 0.69
        m.rod(
            (xx, 0, 2.05 + (xx + 1.4) * 0.091),
            (xx + 0.69, 0, 2.36 + (xx + 2.09) * 0.091),
            0.025,
            "aluminium",
            5,
        )
    for i in range(3):
        m.bevel_box((-1.2, 0, 1.99 - i * 0.11), (0.65, 0.7, 0.1), 0.015, "graphite")
    m.rod((4.1, 0, 2.8), (4.1, 0, 2.46), 0.065, "graphite")
    m.box((4.1, 0, 2.35), (0.55, 0.38, 0.32), "graphite")
    m.rod((4.1, -0.17, 2.35), (4.1, -0.48, 2.35), 0.13, "graphite", 8)
    m.box((4.1, -0.5, 2.35), (0.32, 0.05, 0.27), "graphite")
    meshobj(m, "Made_CraneTrussDollyCamera", g, METAL)
    anchor("Made_CranePOVAnchor", [4.1, L + 2.41, 5.5])
    screen = Mesh()
    atbox(screen, (0, L + 2.6, -6.8), (6, 3.4, 0.1), "screen")
    for xx in (-3.18, 3.18):
        atrod(screen, (xx, L, -6.8), (xx, L + 4.55, -6.8), 0.06, "graphite")
    for yy in (L + 0.8, L + 4.4):
        atrod(screen, (-3.18, yy, -6.8), (3.18, yy, -6.8), 0.055, "graphite")
    for xx in (-3.18, 3.18):
        atbox(screen, (xx, L + 0.08, -6.8), (0.9, 0.16, 1.5), "graphite")
    meshobj(screen, "Made_SetScreenTruss")
    obstacle("setScreen", polyrect(0, -6.8, 7.3, 1.6), "filmSet", (L, L + 4.55))
    anchor("Made_KeynoteDisplayAnchor", [0, L + 2.6, -6.73])
    for i, (x, z) in enumerate([(4, 11), (6, 11)]):
        chair = Mesh()
        for side in (-1, 1):
            atrod(
                chair,
                (x + side * 0.29, L, z - 0.32),
                (x + side * 0.29, L + 0.62, z + 0.27),
                0.026,
                "timber",
            )
            atrod(
                chair,
                (x + side * 0.29, L, z + 0.32),
                (x + side * 0.29, L + 0.62, z - 0.27),
                0.026,
                "timber",
            )
            atrod(
                chair,
                (x + side * 0.29, L + 0.5, z + 0.27),
                (x + side * 0.29, L + 1.05, z + 0.27),
                0.022,
                "timber",
            )
        atbox(chair, (x, L + 0.59, z), (0.6, 0.035, 0.48), "sandLight")
        atbox(chair, (x, L + 0.92, z + 0.28), (0.6, 0.25, 0.035), "sandLight")
        meshobj(chair, "Made_DirectorChair_" + str(i))
        obstacle(
            "directorChair" + str(i), polyrect(x, z, 0.8, 0.85), "filmSet", (L, L + 1.1)
        )
    anchor("Made_EmptyChairAnchor", [6, L + 0.65, 11])
    # Two LED panels and bounce board face the filmed centre; all outside the walk arms.
    for name, x, z, w, h, tone in [
        ("KeyLED", -7, 0, 1, 1, "warmLight"),
        ("FillLED", 8, -1, 1, 1, "warmLight"),
        ("Bounce", 7, 3, 1.2, 1.8, "plaster"),
    ]:
        q = Mesh()
        atrod(q, (x, L, z), (x, L + 2.8, z), 0.028, "graphite")
        atbox(q, (x, L + 2.8, z), (w, h, 0.08), tone)
        for dx, dz in [(0.5, 0.3), (-0.5, 0.3), (0, -0.6)]:
            atrod(q, (x, L + 0.5, z), (x + dx, L + 0.04, z + dz), 0.02, "graphite")
        meshobj(q, "Made_" + name)
        obstacle(name, polyrect(x, z, 1.3, 1.3), "filmSet", (L, L + 3.8))
    # A field monitor and slate are purposeful production kit, with blank surfaces.
    q = Mesh()
    atrod(q, (3, L, 10), (3, L + 1.4, 10), 0.025, "graphite")
    atbox(q, (3, L + 1.5, 10), (0.6, 0.38, 0.05), "screen")
    atbox(q, (8, L + 0.25, 8), (0.9, 0.5, 0.6), "graphite")
    atbox(q, (8, L + 0.64, 8), (0.4, 0.24, 0.04), "plaster")
    meshobj(q, "Made_MonitorSlateCase")
    anchor("Made_PlazaCloseCameraAnchor", [0, L + 1.7, 15.7])
    anchor("Made_PlazaTargetAnchor", [0, L + 2, -6.7])


def hall_cube_pier():
    hall_center=prototype_hall["PLAN"]["center"]
    g=group("Made_HackathonHall", hall_center, stopId="hackathons")
    s,t,gl,land,creek=[Mesh() for _ in range(5)]
    prototype_hall["hall_build"](s,t,gl,land,creek)
    for mesh,name,mat in [(s,"Architecture",MAT),(t,"Frame",METAL),(gl,"ClerestoryGlazing",GLASS),
                          (land,"TerrainModel",MAT),(creek,"Watershed",MAT)]:
        meshobj(mesh,"Made_Hall_"+name,g,mat)
    obstacle("hackathons", polyrect(30, -30, 24.4, 10.4), "building", (L, L + 9.09))
    anchor("Made_HackathonsAnchor", [30, L + 0.2, -24.8])
    route(
        "Made_HallApproach",
        [[25, -25.025], [25, -21]],
        4,
        "limestone",
        L + 0.2,
        "hackathons",
    )
    g = group("Made_MobileGlassCube", (8, L, 30), stopId="mobile")
    q, gl = Mesh(), Mesh()
    q.box((0, 0, 0.08), (5, 5, 0.16), "plaster")
    q.bevel_box((0, 0, 3.92), (5.1, 5.1, 0.16), 0.02, "plaster")
    for yy in (-2.45, 2.45):
        glass_quad(gl, -2.45, 2.45, yy, 0.16, 3.84)
    for xx in (-2.45, 2.45):
        gl.face(
            ((xx, -2.45, 0.16), (xx, 2.45, 0.16), (xx, 2.45, 3.84), (xx, -2.45, 3.84)),
            "glass",
        )
    for xx in (-2.45, 2.45):
        for yy in (-2.45, 2.45):
            q.box((xx, yy, 2), (0.035, 0.035, 3.7), "aluminium")
    q.box((0, 0, 0.9), (2.4, 1.1, 0.12), "plaster")
    q.box((0, 0, 0.46), (0.22, 0.22, 0.8), "plaster")
    for xx in (-0.75, 0, 0.75):
        q.bevel_box((xx, 0, 1), (0.17, 0.32, 0.025), 0.012, "graphite")
    meshobj(q, "Made_MobileFrameTable", g)
    meshobj(gl, "Made_MobileFramelessGlass", g, GLASS)
    obstacle("mobile", polyrect(8, 30, 5.1, 5.1), "building", (L, L + 4.01))
    anchor("Made_MobileAnchor", [8, L + 0.16, 32.5])
    route(
        "Made_Mobile_Approach",
        [[8, 32.55], [8, 36]],
        2.8,
        "limestone",
        L + 0.16,
        "mobile",
    )
    # SE quay descending stair ends at a broad T-head; the 8m house fits 12m head.
    deck = 1.25
    q = Mesh()
    atbox(q, (30, deck - 0.15, 44), (6, 0.3, 22), "timber")
    atbox(q, (30, deck - 0.15, 48), (12, 0.3, 12), "timber")
    for x in (24.7, 27.4, 32.6, 35.3):
        for z in (43, 48, 53):
            atrod(q, (x, -0.8, z), (x, deck, z), 0.16, "timber", 8)
    for z in range(35, 55):
        atbox(q, (30, deck + 0.006, z), (5.9, 0.015, 0.025), "shingle")
    for x in (24.1, 35.9):
        rail(q, (x, deck, 42.1), (x, deck, 53.8))
    for a, b in [(24.1, 26.9), (33.1, 35.9)]:
        rail(q, (a, deck, 42.1), (b, deck, 42.1))
    rail(q, (24.1, deck, 53.8), (35.9, deck, 53.8))
    meshobj(q, "Made_SEPierTHeadPiles")
    # 6 rises at 158mm, full 3m stair width, 0.32m treads; clear top and bottom landings.
    st = Mesh()
    step = (L - deck) / 6
    for i in range(6):
        atbox(
            st,
            (30, deck + (i + 1) * step / 2, 41.62 - i * 0.32),
            (3, (i + 1) * step, 0.32),
            "concrete",
        )
    meshobj(st, "Made_PierStairTreads")
    PATHS.append(
        dict(
            name="Made_PierStairTreads",
            width=3,
            segments=[polyrect(30, 40.82, 3, 1.92)],
            owner=None,
        )
    )
    st = Mesh()
    for x in (28.48, 31.52):
        rail(st, (x, deck + 0.08, 41.96), (x, L, 39.84), 1.05)
    meshobj(st, "Made_PierStairRails")
    route("Made_PierApproach", [[30, 39.84], [30, 34.5]], 3, "limestone", L + 0.02)
    route(
        "Made_PierHouseEntryDeck",
        [[30, 41.78], [30, 44]],
        3,
        "timber",
        deck + 0.013,
        "pierHouse",
    )
    anchor("Made_PierStairTopAnchor", [30, L, 39.84])
    anchor("Made_PierStairBottomAnchor", [30, deck, 41.96])
    g = group("Made_PierHouse", (30, deck, 48), stopId="workbench")
    s = Mesh()
    s.box((0, 0, 0.08), (8, 8, 0.16), "timber")
    for xx in (-3.7, 3.7):
        for yy in (-3.7, 3.7):
            s.bevel_box((xx, yy, 1.8), (0.24, 0.24, 3.6), 0.015, "timber")
    for yy in (-3.7, 3.7):
        s.box((0, yy, 3.45), (7.6, 0.22, 0.3), "timber")
    for xx in (-3.7, 3.7):
        s.box((xx, 0, 3.45), (0.22, 7.6, 0.3), "timber")
    # Pyramid hip roof with narrow shingle courses following the slope.
    corners = [
        (-4.5, -4.5, 3.65),
        (4.5, -4.5, 3.65),
        (4.5, 4.5, 3.65),
        (-4.5, 4.5, 3.65),
    ]
    for i in range(4):
        a = Vector(corners[i])
        b = Vector(corners[(i + 1) % 4])
        tip = Vector((0, 0, 6.4))
        s.face((a, b, tip), "shingle")
        for k in range(1, 12):
            s.rod(a.lerp(tip, k / 12), b.lerp(tip, k / 12), 0.025, "timber", 4)
    for xx in (-3.7, 3.7):
        for yy in (-3.1, -2.4, -1.7, -1, 0.0, 1, 1.7, 2.4, 3.1):
            s.rod((xx, yy, 0.15), (xx, yy, 1.05), 0.025, "timber", 5)
        s.rod((xx, -3.7, 1.08), (xx, 3.7, 1.08), 0.05, "timber", 6)
    s.box((0, 1.65, 0.95), (4, 1.2, 0.14), "oak")
    s.box((-1.5, 1.65, 0.5), (0.1, 0.9, 0.9), "timber")
    s.box((1.5, 1.65, 0.5), (0.1, 0.9, 0.9), "timber")
    meshobj(s, "Made_PierHouseHipRoofWorkbench", g)
    anchor("Made_WorkbenchAnchor", [30, deck + 1, 46.5])
    obstacle("pierHouse", polyrect(30, 48, 9, 9), "building", (deck, deck + 6.4))
    q = Mesh()
    atbox(q, (-4, 1.35, 42), (11, 0.6, 4.5), "concrete")
    for xx in (-8, -6, -2, 0):
        atrod(q, (xx, 1.65, 43.7), (xx, 2.05, 43.7), 0.09, "graphite")
    meshobj(q, "Made_FerryQuayBollards")
    q = Mesh()
    points = [[-5.1, 40], [-2.9, 40], [-2.9, 42.3], [-5.1, 42.3]]
    q.face(
        [xyz((x, L + 0.012 if z == 40 else 1.68, z)) for x, z in reversed(points)],
        "timber",
    )
    for x in (-5.13, -2.87):
        rail(q, (x, L, 40), (x, 1.68, 42.3), 0.94)
    meshobj(q, "Made_FerryGangway")
    PATHS.append(
        dict(name="Made_FerryGangway", width=2.2, segments=[points], owner=None)
    )


def props():
    for i, x in enumerate([-38, -28, -18, -8, 2, 12, 22, 32]):
        lamp("Made_PromenadeLamp_" + str(i), x, 38.8)
    pier_turn_bollard(HALL_LANDING["pierLamp"])
    for i, (x, z) in enumerate(
        [(-18, -9), (18, -9), (-17, 16.4), (18, 18), (-44, -33), (-40, -30)]
    ):
        lamp("Made_CampusLamp_" + str(i), x, z)
    for i, x in enumerate([-38.25, -12, 12, 35]):
        bench("Made_SeaBench_" + str(i), x, 32.6 if i == 0 else 33.35, 0)
    for i, (x, z, yaw) in enumerate(
        [
            (-14, 15.5, math.pi / 2),
            (14, 15.5, -math.pi / 2),
            (-14, -4, math.pi / 2),
            (14, -4, -math.pi / 2),
        ]
    ):
        bench("Made_PlazaBench_" + str(i), x, z, yaw)
    # All trees grow in physical pots; their ground footprints avoid approaches.
    for i, (x, z, h) in enumerate(
        [
            (-42, -25, 5.5),
            (-42, -17, 4.7),
            (-42, -9, 5.2),
            (-42, -1.5, 4.3),
            (-24, 17, 4.5),
            (-13, -10, 4.5),
            (-15, 13, 4.5),
            (15, 13, 4.5),
            (-15, -1, 4.3),
            (15, -1, 4.3),
            (-8, 25, 4),
            (18, 28, 4.5),
            (39, 19, 4.5),
            (39, 4, 4.5),
            (40, -16, 4.5),
            (-36, 26, 4.8),
        ]
    ):
        olive("Made_OlivePlanter_" + str(i), x, z, h)
    for i,(x,z,w,d) in enumerate(LAVENDER_BEDS):
        empty("Made_LavenderBed_"+str(i),ROOT,role="integratedLandscapeBed")
    # Tool wall lives beside, not across, the western circulation arm.
    q = Mesh()
    atbox(q, (-24, L + 1.3, 14), (4, 2.4, 0.18), "timber")
    for i in range(5):
        atbox(q, (-25.5 + i * 0.75, L + 1.4, 14.12), (0.45, 0.65, 0.06), "aluminium")
    for x in (-25.5, -22.5):
        atrod(q, (x, L, 14), (x, L + 2.5, 14), 0.05, "graphite")
    meshobj(q, "Made_ToolsWallFiveBlankTiles")
    obstacle("tools", polyrect(-24, 14, 4.2, 0.5), "prop", (L, L + 2.6))
    anchor("Made_ToolsAnchor", [-24, L + 1.5, 14.2])
    # Pedestrians and workshop staff use the shared animated adult. Their
    # surveyed activity reservations remain in the campus clearance manifest.
    # One fractured low bluff tracks the E wall, rather than isolated pyramids.
    q = Mesh()
    sections = []
    for i, z in enumerate([-25, -21, -16, -11, -7, -2, 3, 8, 12, 17, 21, 25]):
        rise = 0 if i in (0, 11) else [1.35, 1.7, 2.3, 1.6, 1.25][i % 5]
        sections.append(
            [
                xyz((43.15 + (0.45 if i % 3 == 0 else 0), L + 0.008, z)),
                xyz(
                    (
                        44.7 + (i % 3) * 0.31,
                        L + max(rise, 0.008),
                        z + (0.42 if i % 2 else -0.4),
                    )
                ),
                xyz((46.4 - (i % 2) * 0.18, L + max(rise * 0.42, 0.008), z - 0.25)),
                xyz((47.48, L + 0.008, z)),
            ]
        )
    for i, (aa, bb) in enumerate(zip(sections[:8], sections[1:9])):
        for j in range(3):
            tones = ["rock", "rockWarm", "rockShade"]
            q.face((aa[j], bb[j + 1], bb[j]), tones[(i + j) % 3])
            q.face((aa[j], aa[j + 1], bb[j + 1]), tones[(i + j + 1) % 3])
    # The last thirteen metres are the exposed shoulder seen from the
    # instrument hall. Follow bedding planes worn to broad, low outcrops.
    start=[Vector(p) for p in sections[8]]
    last=[start[min(k//3,2)].lerp(start[min(k//3,2)+1],(k-min(k//3,2)*3)/3) for k in range(10)]
    for row in range(1,25):
        t=row/24
        new=[]
        for k in range(10):
            v=k/9
            x=43.13+4.34*v+.31*math.sin(t*5.3)*math.sin(v*math.pi)
            z=12+13*t+.4*math.sin(v*math.pi)*math.sin(t*math.pi)
            crown=math.sin(math.pi*v)**.72
            height=(1.12+.32*math.cos((z-16)*.73)+.17*math.cos(9*v+z*.37))*crown
            h=L+.012+height*(1-t**3)
            p=Vector(xyz((x,h,z)))
            if t<.2:
                p=last[k].lerp(p,.38+t*2.)
            new.append(p)
        for k in range(9):
            q.face((last[k],new[k+1],new[k]),"quayGranite")
            q.face((last[k],last[k+1],new[k+1]),"quayGranite")
        last=new
    meshobj(q, "Made_EastFacetedRockBluff")


def overlap_polygon(a,b):
    for poly in [a,b]:
        for p,q in zip(poly,poly[1:]+poly[:1]):
            dx,dz=q[0]-p[0],q[1]-p[1]
            aa=[-dz*v[0]+dx*v[1] for v in a]
            bb=[-dz*v[0]+dx*v[1] for v in b]
            if min(max(aa),max(bb))<=max(min(aa),min(bb)):
                return False
    return True


def campus_gardens():
    # Continuous native planting wraps the gallery shoulders and joins the
    # quay gardens. All paths and architecture are cut out before meshing.
    reserved=[fp["polygon"] for fp in FOOTPRINTS]
    reserved += [poly for route in PATHS for poly in route["segments"]]
    reserved += [polyrect(x,z,.95,.95) for x,z in CREW_POSITIONS]
    shapes=[]
    for studio in STUDIOS:
        cx,_,cz=studio["center"];w,_,d=studio["size"];yaw=studio["yaw"]
        # Chamfered, asymmetric shoulders follow the building without
        # repeating a mechanically uniform border on every side.
        hx,hz=w/2+5.2,d/2+5.0
        local=[[-hx+2,-hz], [hx-2,-hz-.6], [hx,-hz+2], [hx+.4,hz-2],
               [hx-2,hz+.6],[-hx+2,hz],[-hx-.6,hz-2],[-hx,-hz+2]]
        shapes.append([[cx+x*math.cos(yaw)+z*math.sin(yaw),cz-x*math.sin(yaw)+z*math.cos(yaw)]for x,z in local])
    # Four readable foreground gardens replace the bare strip between the
    # cinema plaza and quay; two concave pockets soften the plaza itself.
    shapes.extend([
        [[-39,23],[-34,21.8],[-29,24],[-28.8,29.5],[-31,33.6],[-37.5,33.5],[-39.5,29]],
        [[-16,22],[-10,21.2],[-4.4,24],[-3.1,29.5],[-5,33.5],[-14,33.4],[-16.4,29]],
        [[12.5,24],[18,23.4],[25.8,25],[27,30.5],[24,33.5],[14,33.4],[11.8,29]],
        QUAY_BED,
        [[-18,2.8],[-13.3,4.3],[-12.8,9.3],[-18,11.5]],
        [[18,3],[13.1,4.9],[13.1,9.5],[18,11.7]],
    ])
    for x,z,w,d in LAVENDER_BEDS:shapes.append(polyrect(x,z,w+1.1,d+1.2))
    # Keep the existing seeded campus placement sequence outside the rebuilt
    # shoulder. Consume the former bed's plant draws without exporting them.
    old_east=[[35.5,20],[40,19.5],[42.5,24],[43,30],[40.2,33.5],[36.3,32.5]]
    candidate_shapes=[p for p in shapes if p is not QUAY_BED]+[old_east]
    # All constraints are in the same X/Z metre frame. CDT resolves their
    # intersections, so bed triangles end exactly at real paving boundaries.
    gauge_apron=[[-1.88,-17.60],[1.26,-17.60],[1.26,-15.27],[-1.88,-15.27]]
    b=HALL_BRIDGE
    bridge_approach=[[b["west"],b["north"]],[b["east"],b["north"]],
                     [b["east"],b["south"]],[b["west"],b["south"]]]
    decks=[gauge_apron,WORKSHOP["pad"],EXCHANGE["pad"],bridge_approach]
    soil,ground=Mesh(),Mesh()
    bed_triangles=[];bed_area=0
    drain_x,drain_z=QUAY_DRAIN
    drain_w,drain_l=QUAY_GRATE
    catch=polyrect(drain_x,drain_z,drain_w,drain_l)
    instruments=json.loads((APP/"app/lib/foundry-improvements-layout.json").read_text())
    ox,_,oz=instruments["origin"]
    wells=[]
    for cx,cz,width,depth,drop in instruments["floorWells"].values():
        boundary=polyrect(ox-cx,oz-cz,width,depth)
        wells.append(boundary)
        # Channel bedding and returns are permanent parts of the island.
        ground.face([xyz((x,L-drop,z)) for x,z in reversed(boundary)],"graphite")
        for j,(x,z) in enumerate(boundary):
            nx,nz=boundary[(j+1)%4]
            ground.face([xyz(p) for p in [(x,L,z),(x,L-drop,z),(nx,L-drop,nz),(nx,L,nz)]],"concrete")
    for tri in constrained_triangles([CAMPUS_OUTLINE,*shapes,*reserved,catch,*wells,*decks],2.4):
        x,z=[sum(p[k] for p in tri)/3 for k in range(2)]
        if not inside_polygon(x,z,CAMPUS_OUTLINE):continue
        if inside_polygon(x,z,catch) or any(inside_polygon(x,z,well) for well in wells):continue
        garden=any(inside_polygon(x,z,p) for p in shapes) and not any(inside_polygon(x,z,pad) for pad in decks) and not any(inside_polygon(x,z,p) for p in reserved)
        mesh=soil if garden else ground
        tone=("quayMulch" if garden and inside_polygon(x,z,QUAY_BED) else
              ["gardenSoil","gardenMoss","gardenLoam"][(int(x*.18)+int(z*.14))%3]
              if garden else "plinth")
        mesh.face([xyz((px,L,pz)) for px,pz in reversed(tri)],tone)
        if garden:
            bed_triangles.append(tri)
            a,b,c=tri;bed_area+=abs((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]))/2
    # Flush cast iron perimeter, heel-safe 10 mm clear slots, real open well.
    # The outlet pipe runs below the boardwalk to the west wall.
    x,z=QUAY_DRAIN
    for i,a in enumerate(catch):
        b=catch[(i+1)%4]
        if abs(a[0]-(x-drain_w/2))<.001 and abs(b[0]-a[0])<.001:
            # Open throat in the west wall of the catchpit. The sloping duct
            # meets the actual scupper cut in the battered seawall.
            west=a[0]
            for za,zb,y0,y1 in [(z-drain_l/2,z-.14,L-.34,L),
                (z+.14,z+drain_l/2,L-.34,L),(z-.14,z+.14,L-.09,L)]:
                ground.face([xyz((west,y0,za)),xyz((west,y1,za)),
                             xyz((west,y1,zb)),xyz((west,y0,zb))],"seawall")
            mouth=[(west,L-.34,z-.14),(west,L-.09,z-.14),
                   (west,L-.09,z+.14),(west,L-.34,z+.14)]
            end=[(-47.5+.21-(h-.25)*.05+.45,h+.022,cz)
                 for h,cz in [(.75,z-.14),(1.,z-.14),(1.,z+.14),(.75,z+.14)]]
            for k in range(4):
                j=(k+1)%4
                ground.face([xyz(mouth[k]),xyz(mouth[j]),xyz(end[j]),xyz(end[k])],"joint")
            continue
        ground.face([xyz((a[0],L,a[1])),xyz((b[0],L,b[1])),
                     xyz((b[0],L-.34,b[1])),xyz((a[0],L-.34,a[1]))],"seawall")
    atbox(ground,(x,L-.345,z),(drain_w,.01,drain_l),"joint")
    rail=.026
    for sign in [-1,1]:
        atbox(ground,(x+sign*(drain_w-rail)/2,L-.016,z),(rail,.032,drain_l),"graphite")
        atbox(ground,(x,L-.016,z+sign*(drain_l-rail)/2),(drain_w-2*rail,.032,rail),"graphite")
    pitch=(drain_l-2*rail)/29
    for i in range(29):
        atbox(ground,(x,L-.018,z-drain_l/2+rail+pitch*(i+.5)),
              (drain_w-2*rail,.032,pitch-.010),"graphite")
    meshobj(ground,"Made_CampusGroundTop")
    meshobj(soil,"Made_GalleryGardenSoil")
    forms={name:{} for name in ["Groundcover","FlowerDrifts","WoodyShrubs"]}
    counts={name:0 for name in forms}
    cell_size=16
    plant_sequence=0
    # The service spur beside the receiving apron is now the gauge operator's
    # deck. Preserve established planting silhouettes beyond this small pocket.
    rng=random.Random(734)
    # The ground masks define the composition; plants are tightly interwoven
    # within each mass instead of evenly scattering isolated rosettes.
    for row in range(69):
        for col in range(82):
            x=-44+col*1.08+(row%2)*.54+rng.uniform(-.14,.14)
            z=-35+row*.99+rng.uniform(-.13,.13)
            if not inside_polygon(x,z,CAMPUS_OUTLINE) or not any(inside_polygon(x,z,p) for p in candidate_shapes):continue
            field=math.sin(x*.21+z*.12)+.55*math.cos(z*.29-x*.09)
            form="WoodyShrubs" if field>.85 else "FlowerDrifts" if field>-.6 else "Groundcover"
            radius=.83 if form=="WoodyShrubs" else .58
            footprint=polyrect(x,z,radius*2+.08,radius*2+.08)
            if any(overlap_polygon(footprint,p) for p in reserved):continue
            if not all(inside_polygon(px,pz,CAMPUS_OUTLINE) for px,pz in footprint):continue
            # Keep each whole plant in one bounded batch so the renderer
            # can cull offscreen beds without thinning the street planting.
            cell=(math.floor(x/cell_size),math.floor(z/cell_size))
            if cell not in forms[form]:
                forms[form][cell]=Mesh()
            under_deck=any(overlap_polygon(footprint,pad) for pad in decks) or (
                x>34 and 19<z<34 and (overlap_polygon(footprint,old_east) or overlap_polygon(footprint,QUAY_BED)))
            mesh=Mesh() if under_deck else forms[form][cell]
            seed=plant_sequence
            plant_sequence+=1
            h=.31+rng.random()*.17 if form=="Groundcover" else .55+rng.random()*.32
            if form=="WoodyShrubs":h=.95+rng.random()*.38
            if form!="WoodyShrubs":
                for j in range(11 if form=="Groundcover" else 7):
                    angle=j*2.399+seed*.31;dx,dz=math.cos(angle),math.sin(angle)
                    length=.38+rng.random()*.17
                    root=xyz((x,L+.01,z))
                    left=xyz((x+dx*length*.55-dz*.10,L+h*.40,z+dz*length*.55+dx*.10))
                    right=xyz((x+dx*length*.55+dz*.10,L+h*.40,z+dz*length*.55-dx*.10))
                    ridge=xyz((x+dx*length*.65,L+h*.68,z+dz*length*.65))
                    tip=xyz((x+dx*length,L+h*.48,z+dz*length))
                    leaf="sageLeaf" if form=="Groundcover" else "darkLeaf"
                    for points,tone in [([root,left,ridge],leaf),([root,ridge,right],"leaf"),([ridge,left,tip],leaf),([ridge,tip,right],"shrubLight")]:mesh.face(points,tone)
            if form=="FlowerDrifts":
                tone="lavender" if math.sin(x*.24-z*.17)>-.2 else "flowerGold"
                for j in range(4):
                    angle=j*2.399+seed*.4;px,pz=x+math.cos(angle)*.31,z+math.sin(angle)*.31
                    top=L+h*(.8+.2*rng.random())
                    atrod(mesh,(x,L+.04,z),(px,top,pz),.009,"darkLeaf",3)
                    for tier in range(2):
                        y=top+tier*.065
                        for petal in range(4):
                            a=petal*math.pi/2+angle
                            mesh.face([xyz((px,y+.09,pz)),xyz((px+.075*math.cos(a-.55),y,pz+.075*math.sin(a-.55))),xyz((px+.075*math.cos(a+.55),y,pz+.075*math.sin(a+.55)))],tone if j%3 else "flowerPink")
            if form=="WoodyShrubs":
                for j in range(5):
                    angle=j*2.399+seed*.4;dx,dz=math.cos(angle),math.sin(angle)
                    px,pz=x+dx*.36,z+dz*.36;top=L+h*(.67+.25*rng.random())
                    atrod(mesh,(x,L+.03,z),(px,top-.15,pz),.025,"timber",5)
                    for k in range(7):
                        a=angle+k*2.399;length=.30+rng.random()*.16
                        root=xyz((px,top-.18,pz));ridge=xyz((px+math.cos(a)*length*.58,top+.08,pz+math.sin(a)*length*.58))
                        left=xyz((px+math.cos(a-.45)*length*.66,top,pz+math.sin(a-.45)*length*.66))
                        right=xyz((px+math.cos(a+.45)*length*.66,top,pz+math.sin(a+.45)*length*.66))
                        tip=xyz((px+math.cos(a)*length,top+.04,pz+math.sin(a)*length))
                        for points,tone in [([root,left,ridge],"shrubDeep"),([root,ridge,right],"leaf"),([ridge,left,tip],"shrubDeep"),([ridge,tip,right],"shrubLight")]:mesh.face(points,tone)
            if under_deck:continue
            counts[form]+=1
            GARDEN.append(dict(center=[round(x,4),round(z,4)],footprint=footprint,height=round(h+.16,3),form=form))
    for name,cells in forms.items():
        parent=empty("Made_Garden"+name,ROOT)
        for (col,row),mesh in sorted(cells.items()):
            if mesh.faces:
                meshobj(mesh,f"Made_Garden{name}_{col}_{row}",parent)
    def clear_bed(x,z,r):
        bound=polyrect(x,z,r*2,r*2)
        return all(inside_polygon(px,pz,QUAY_BED) for px,pz in bound) and not any(
            overlap_polygon(bound,p) for p in reserved+decks)
    approach=Mesh()
    quay_garden["plant_quay"](approach,QUAY_COPING,clear_bed,xyz,L)
    meshobj(approach,"Made_ReceivingQuayGarden")
    # Retain the old semantic name as a group rather than duplicate geometry.
    empty("Made_GalleryGardenLeavesFlowers",ROOT,role="threeDistinctPlantForms")
    LANDSCAPE.update(bedAreaMetres2=round(bed_area,2),forms=counts,plazaOutline=PLAZA_OUTLINE,
                     bedShapes=shapes,groundDatum=L,crewReservations=CREW_POSITIONS,gaugeApron=gauge_apron)


def make():
    global ROOT, MAT, METAL, GLASS
    bpy.ops.wm.read_factory_settings(use_empty=True)
    ROOT = empty(
        "Made_CampusRoot",
        units="metres",
        seaLevel=0,
        plazaLevel=L,
        scope="campus exterior; Aether separate",
    )
    MAT = kit.palette_material("MadeCampus_MattePalette")
    METAL = kit.palette_material("MadeCampus_MetalPalette", 0.4, 0.65)
    GLASS = kit.palette_material("MadeCampus_GlassPalette", 0.2, 0, 0.28)
    plinth()
    studio("Agentex", "agentex", -8, -24, 13, 11, 9, 0, "sand", "B")
    studio("GitCue", "gitcue", 10, -20, 14, 11, 10.5, -0.32, "sandLight", "D")
    studio("Mesa", "mesa", 27, -10, 13, 12, 8.6, -math.pi / 4, "sand", "A")
    studio("csDNA", "csdna", 30, 12, 12, 11, 7.2, -math.pi / 2, "trim", "D")
    studio("SoDA", "soda", -32, 6, 14, 12, 10.8, math.pi / 2, "sandLight", "C")
    studio("ThisWorld", "world", -22, 26, 12, 10, 5.6, 0, "concrete", "B")
    # Real external showroom, including swing and close camera, is an explicit reservation.
    obstacle(
        "aether",
        polyrect(-26, -14, 12, 11, math.pi / 4),
        "externalBuilding",
        (L, L + 8.4),
    )
    c = math.sqrt(0.5)

    def aep(x, z):
        return [-26 + (x + z) * c, -14 + (-x + z) * c]

    route(
        "Aether_Approach",
        [aep(0, 5.48), aep(0, 9.5)],
        5.2,
        "limestone",
        L + 0.18,
        "aether",
    )
    route("Made_AetherToPlaza", [aep(0, 9.5), [-17, -5.5]], 2.8, "limestone")
    PATHS.append(
        dict(
            name="Aether_ReservedFacadeApproach",
            width=9.6,
            segments=[[aep(-4.8, 5.3), aep(4.8, 5.3), aep(4.8, 9.5), aep(-4.8, 9.5)]],
            owner="aether",
            reservationOnly=True,
        )
    )
    workshop["build_workshop"](meshobj, atbox, atrod, xyz, METAL, GLASS)
    tower()
    plaza()
    hall_cube_pier()
    props()
    campus_gardens()
    bpy.context.view_layer.update()
    for o in bpy.context.scene.objects:
        if o.type == "MESH":
            # Assert explicit active vertex palette survives export.
            assert o.data.color_attributes.active_color is not None, o.name
    OUT.parent.mkdir(parents=True, exist_ok=True)
    SOURCE.parent.mkdir(parents=True, exist_ok=True)
    STATS.parent.mkdir(parents=True, exist_ok=True)
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(SOURCE))
    opts = dict(
        filepath=str(OUT),
        export_format="GLB",
        export_yup=True,
        export_apply=False,
        export_vertex_color="ACTIVE",
        export_all_vertex_colors=True,
        export_active_vertex_color_when_no_material=True,
        export_normals=True,
        export_attributes=True,
        export_extras=True,
        export_animations=False,
        export_cameras=False,
        export_lights=False,
        export_skins=False,
        export_morph=False,
        export_meshopt_compression_enable=False,
        export_meshopt_extension="EXT_meshopt_compression",
    )
    supported = {
        p.identifier for p in bpy.ops.export_scene.gltf.get_rna_type().properties
    }
    bpy.ops.export_scene.gltf(**{k: v for k, v in opts.items() if k in supported})
    stats = dict(
        asset="models/islands/made-campus.glb",
        sourceBlend="asset-src/authored/made-campus/made-campus.blend",
        units="metres",
        plazaLevel=L,
        authorship="Original geometry using read-only Mesh construction helpers; governing master crop and WORLD-SPEC-FULL §3.2",
        paletteHex=kit.PALETTE,
        anchors=ANCHORS,
        studios=STUDIOS,
        footprints=FOOTPRINTS,
        gardenPlants=GARDEN,
        landscape=LANDSCAPE,
        renderedPaving=PATHS,
        externalAether=dict(
            center=[-26, L, -14], yaw=math.pi / 4, size=[12, 8.4, 11]
        ),
        knownLimitations=[
            "The six authored shells retain runtime-furnished gallery anchors; gallery content is supplied separately at runtime.",
            "All crane, crowd, tower beacon, glass fronts and flora are static; no implied running interactions.",
            "No ferry vehicle, studio claims, logos, media maps or copied reference pixels.",
            "Campus asset prep needs actual desktop/phone browser arrival-close-return integration gate; viewport renders do not validate physical phone or older M1.",
        ],
    )
    STATS.write_text(json.dumps(stats, indent=2) + "\n")
    print("MADE_CAMPUS_EXPORTED", OUT.stat().st_size)


if __name__ == "__main__":
    make()
