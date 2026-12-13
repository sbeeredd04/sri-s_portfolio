"""Original Aether showroom; invoke through node scripts/build-made-studio.mjs.

Blender Z is height, -Y is the facade (Three +Z). Meshes retain palette
attributes, named facade pivots, authored anchors and a single opening clip.
No source artwork, logos, claims, or portfolio text are baked into this asset.
"""
from __future__ import annotations

import json
import math
from pathlib import Path

import bpy
from mathutils import Vector

APP = Path(__file__).resolve().parents[2]
OUT = APP / "public/models/islands/made-aether.glb"
STATS = APP / "asset-src/stats/made-aether.json"
FLOOR, UPPER, ROOF = 0.18, 4.58, 7.78
PALETTE = {
    "sand": "C9AE8C", "sandLight": "D8C3A0", "sage": "9AA88A",
    "concrete": "D8CFC4", "plaster": "F4F1EC", "oak": "D9BE98",
    "oakLight": "DFC9A9", "oakDark": "C4A37B", "joint": "AC957A",
    "graphite": "3A3B3E", "aluminium": "B9B7B2", "glass": "B7CBC8",
    "warmLight": "FFE9C8", "sedum": "7E9346", "sedumShade": "687B3C",
    "leaf": "6E8148", "leafLight": "91A16A", "soil": "66584A",
    "screen": "253A38", "trim": "F1ECE4",
    "deskBrass": "AA8055", "deskEnamel": "375451", "deskReflector": "DDD0BA",
    "itineraryPaper": "F2E5CA", "itineraryShade": "D8C4A0", "itineraryFold": "E9D6B5",
    "westStone": "A49782", "westCast": "9C8C76", "westCastLight": "AEA08A",
    "chartGrid": "76A598", "chartDepth": "598D83",
    "routeStart": "594C68", "routePhoto": "3C746C", "routeRain": "805643",
}


def linear_channel(v):
    return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4


def color(name):
    h = PALETTE[name]
    return (*[linear_channel(int(h[i:i + 2], 16) / 255) for i in (0, 2, 4)], 1)


def palette_material(name, roughness=0.8, metallic=0, alpha=1, emission=0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    attr = mat.node_tree.nodes.new("ShaderNodeVertexColor")
    attr.layer_name = "PaletteColor"
    mat.node_tree.links.new(attr.outputs["Color"], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Alpha"].default_value = alpha
    if emission:
        mat.node_tree.links.new(attr.outputs["Color"], bsdf.inputs["Emission Color"])
        bsdf.inputs["Emission Strength"].default_value = emission
    if alpha < 1:
        mat.surface_render_method = "DITHERED"
    mat.use_backface_culling = False
    return mat


class Mesh:
    def __init__(self):
        self.vertices, self.faces, self.colors = [], [], []

    def face(self, coords, tone):
        start = len(self.vertices)
        self.vertices.extend(tuple(p) for p in coords)
        self.faces.append(tuple(range(start, len(self.vertices))))
        self.colors.append(color(tone))

    def box(self, center, size, tone):
        x, y, z = center
        a, b, c = [s / 2 for s in size]
        p = [(x + i * a, y + j * b, z + k * c)
             for i, j, k in [(-1, -1, -1), (1, -1, -1), (1, 1, -1), (-1, 1, -1),
                             (-1, -1, 1), (1, -1, 1), (1, 1, 1), (-1, 1, 1)]]
        for inds in [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4),
                     (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]:
            self.face([p[i] for i in inds], tone)

    def bevel_box(self, center, size, bevel, tone):
        x, y, z = center
        hx, hy, hz = [s / 2 for s in size]
        r = min(bevel, hx * .45, hy * .45, hz * .45)
        rings = []
        for height, inset in [(-hz, r), (-hz + r, 0), (hz - r, 0), (hz, r)]:
            a, b = hx - inset, hy - inset
            corner = max(.001, r - inset)
            ring = [(x + px, y + py, z + height) for px, py in
                    [(-a + corner, -b), (a - corner, -b), (a, -b + corner),
                     (a, b - corner), (a - corner, b), (-a + corner, b),
                     (-a, b - corner), (-a, -b + corner)]]
            rings.append(ring)
        self.face(list(reversed(rings[0])), tone)
        self.face(rings[-1], tone)
        for a, b in zip(rings, rings[1:]):
            for i in range(8):
                j = (i + 1) % 8
                self.face((a[i], a[j], b[j], b[i]), tone)

    def rod(self, a, b, radius, tone, sides=6):
        a, b = Vector(a), Vector(b)
        axis = (b - a).normalized()
        helper = Vector((0, 0, 1)) if abs(axis.z) < .9 else Vector((0, 1, 0))
        u = axis.cross(helper).normalized()
        v = axis.cross(u).normalized()
        rows = [[p + radius * (u * math.cos(i * math.tau / sides) + v * math.sin(i * math.tau / sides))
                 for i in range(sides)] for p in (a, b)]
        self.face(list(reversed(rows[0])), tone)
        self.face(rows[1], tone)
        for i in range(sides):
            j = (i + 1) % sides
            self.face((rows[0][i], rows[0][j], rows[1][j], rows[1][i]), tone)

    def object(self, name, material, parent):
        data = bpy.data.meshes.new(name)
        data.from_pydata(self.vertices, [], self.faces)
        data.materials.append(material)
        attr = data.color_attributes.new(name="PaletteColor", type="FLOAT_COLOR", domain="CORNER")
        for poly, rgba in zip(data.polygons, self.colors):
            for loop in poly.loop_indices:
                attr.data[loop].color = rgba
        data.color_attributes.active_color = attr
        data.color_attributes.render_color_index = 0
        obj = bpy.data.objects.new(name, data)
        bpy.context.scene.collection.objects.link(obj)
        obj.parent = parent
        return obj


def empty(name, parent=None, location=(0, 0, 0), **extras):
    obj = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(obj)
    obj.parent, obj.location = parent, location
    for key, value in extras.items():
        obj[key] = value
    return obj


def wall(mesh, limits, origin, horizontal, normal, holes=(), tone="sand", depth=.3, interior="plaster", reveal="concrete"):
    """A continuous thick wall with actual apertures and their return faces."""
    u0, u1, z0, z1 = limits
    us = sorted({u0, u1, *[q for h in holes for q in h[:2]]})
    zs = sorted({z0, z1, *[q for h in holes for q in h[2:]]})
    occupied = {}
    for i in range(len(us) - 1):
        for j in range(len(zs) - 1):
            u, z = (us[i] + us[i + 1]) / 2, (zs[j] + zs[j + 1]) / 2
            occupied[i, j] = not any(a < u < b and c < z < d for a, b, c, d in holes)
    def point(u, z, d):
        return Vector(origin) + Vector(horizontal) * u + Vector(normal) * d + Vector((0, 0, z))
    for (i, j), solid in occupied.items():
        if not solid:
            continue
        a, b, c, d = us[i], us[i + 1], zs[j], zs[j + 1]
        front = [point(a, c, depth / 2), point(b, c, depth / 2), point(b, d, depth / 2), point(a, d, depth / 2)]
        back = [point(a, c, -depth / 2), point(b, c, -depth / 2), point(b, d, -depth / 2), point(a, d, -depth / 2)]
        mesh.face(front, tone)
        mesh.face(list(reversed(back)), interior)
        for edge, neighbor in [(0, (i, j - 1)), (1, (i + 1, j)), (2, (i, j + 1)), (3, (i - 1, j))]:
            if not occupied.get(neighbor, False):
                k = (edge + 1) % 4
                mesh.face((front[edge], back[edge], back[k], front[k]), reveal)


def frame(mesh, x0, x1, y, bottom, top, tone="graphite", width=.055):
    for x in (x0 + width / 2, x1 - width / 2):
        mesh.box((x, y, (bottom + top) / 2), (width, .075, top - bottom), tone)
    for z in (bottom + width / 2, top - width / 2):
        mesh.box(((x0 + x1) / 2, y, z), (x1 - x0, .075, width), tone)


def glass_quad(mesh, x0, x1, y, bottom, top):
    mesh.face(((x0, y, bottom), (x1, y, bottom), (x1, y, top), (x0, y, top)), "glass")


TABLE_TOP = FLOOR + .945
DRAFTING_LENS = (-.12, 1.85, 1.12)
ROUTE_FORKS = {"Aether_RoutePhoto": (-.225, .77), "Aether_RouteRain": (.23, .77)}


REAR_PROOF_WINDOW = (-5.16, -1.77, .68, 3.91)
REAR_WINDOWS = (REAR_PROOF_WINDOW, (2.40, 4.60, 1.3, 3.6), (-4.60, 4.60, 5.4, 7.15))


# Blender Y spans the west elevation. The public passage follows its front end.
WEST_WINDOWS = ((-4.96, -2.04, .72, 3.77), (-1.76, 1.55, .72, 3.77),
                (-3.62, -.45, 5.00, 7.22), (-.16, 1.55, 5.00, 7.22))


def west_plotting_windows(structure, trim, glazing):
    # Recessed enamel sashes and projecting sills all sit within the shell.
    # Two courses protect the foot of the plaster wall beside the garden.
    # Each stone returns to the recessed plinth, inside the original face line.
    for bottom, top, joints in (
        (FLOOR, .416, [-5.5,-4.24,-3.1,-1.87,-.60,.61,1.81,3.03,4.23,5.5]),
        (.427, .687, [-5.5,-4.92,-3.68,-2.49,-1.23,.03,1.21,2.43,3.60,4.86,5.5]),
    ):
        for i, (a, b) in enumerate(zip(joints,joints[1:])):
            tone = ("westCast","westStone","westStone","westCastLight")[(i + len(joints)) % 4]
            structure.box((-5.98,(a+b)/2,(bottom+top)/2),(.04,b-a-.010,top-bottom),tone)
    # The upper lights separate the ventilating sash from the fixed map windows.
    for left, right, sill, head in WEST_WINDOWS:
        middle = (left + right) / 2
        width = right - left
        x = -5.79
        for y in (left + .04, right - .04):
            trim.box((x, y, (sill + head) / 2), (.11, .08, head - sill), "deskEnamel")
        split = head - .64
        for z, section in ((sill + .035, .07), (split, .086), (head - .035, .07)):
            trim.box((x, middle, z), (.11, width - .16, section), "deskEnamel")
        trim.box((x, middle, (sill + head) / 2), (.095, .055, head - sill - .14), "deskEnamel")
        for a, b in ((left + .08, middle - .028), (middle + .028, right - .08)):
            glazing.face(((x, a, sill + .07), (x, a, split - .043),
                          (x, b, split - .043), (x, b, sill + .07)), "glass")
            # The small pivot lights tilt inward, opening the shaded top edge.
            inset = .17
            glazing.face(((x, a, split + .043), (x + inset, a, head - .10),
                          (x + inset, b, head - .10), (x, b, split + .043)), "glass")
            trim.box((x + inset, (a + b) / 2, head - .10), (.047, b - a, .043), "deskBrass")
            for y in (a, b):
                trim.rod((x, y, split + .045), (x + inset, y, head - .10), .017, "deskEnamel", 4)
        structure.box((-5.865, middle, sill + .022), (.263, width, .044), "concrete")
        trim.box((-5.974, middle, sill + .055), (.038, width, .033), "deskBrass")


def passage_chart(interior, trim):
    # A tilted drawing easel behind the street glazing displays a harbor chart.
    # Keep the easel against the wall and clear of the full inward door sweep.
    left, right = -4.60, -2.38
    bottom, height = 1.03, 1.46
    def chart(u, v, offset=0):
        return (-5.22 + .17 * v - offset, left + (right - left) * u, bottom + height * v)
    def patch(points, tone, offset):
        interior.face([chart(u, v, offset) for u, v in points], tone)
    def band(points, width, tone, offset):
        for (u, v), (w, t) in zip(points, points[1:]):
            du, dv = (w-u)*(right-left), (t-v)*height
            length = math.hypot(du, dv)
            a, b = -dv/length*width/(right-left)/2, du/length*width/height/2
            patch(((u+a,v+b),(w+a,t+b),(w-a,t-b),(u-a,v-b)),tone,offset)
    for y in (left + .14, right - .14):
        trim.box((-5.28, y, FLOOR + .035), (.50, .12, .07), "deskEnamel")
        trim.rod((-5.38, y, FLOOR + .07),(-5.00, y, bottom + height + .06), .031, "deskEnamel", 6)
        trim.rod((-5.11, y, FLOOR + .07),(-5.22, y, bottom + .24), .023, "deskEnamel", 6)
    patch(((0,0),(0,1),(1,1),(1,0)), "oakDark", 0)
    patch(((.022,.032),(.022,.969),(.978,.969),(.978,.032)), "itineraryPaper", .011)
    # Bay and finger piers make the printed route legible from the footpath.
    patch(((.045,.065),(.045,.706),(.26,.66),(.34,.72),(.47,.58),(.60,.61),
           (.66,.50),(.75,.51),(.83,.41),(.956,.40),(.956,.065)), "routePhoto", .018)
    for v in (.14, .265, .39):
        band(((.052,v),(.948,v)),.006,"chartGrid",.019)
    for u in (.13,.29,.45,.61,.77,.93):
        band(((u,.072),(u,.385)),.006,"chartGrid",.019)
    for v in (.21,.28,.36):
        band(((.06,v+.20),(.23,v+.14),(.37,v+.18),(.50,v+.10),(.65,v+.09),
              (.77,v),(.93,v-.07)),.011,"chartDepth",.020)
    for u, v in ((.22,.69),(.43,.64),(.58,.64),(.74,.55)):
        patch(((u,v),(u+.023,v-.009),(u-.008,v-.165),(u-.034,v-.151)), "itineraryPaper", .021)
    for v in (.77, .82, .87):
        band(((.08,v),(.26,v-.02),(.41,v+.035),(.60,v-.035),(.91,v-.17)), .010, "itineraryShade", .023)
    route=((.10,.76),(.24,.72),(.34,.79),(.47,.69),(.62,.70),(.69,.60),(.76,.61),(.89,.49))
    band(route,.034,"routeRain",.025)
    for u,v in (route[0],route[3],route[-1]):
        patch(tuple((u+.014*math.cos(i*math.tau/12),v+.022*math.sin(i*math.tau/12)) for i in range(12)),
              "deskEnamel",.030)
    # A simple north arrow and alternating distance scale are marks on paper.
    patch(((.860,.79),(.890,.922),(.892,.832)), "deskEnamel", .028)
    patch(((.892,.832),(.890,.922),(.92,.79)), "routeRain", .028)
    for i in range(6):
        a = .09 + i*.037
        patch(((a,.115),(a,.134),(a+.037,.134),(a+.037,.115)),
              "itineraryPaper" if i % 2 else "deskEnamel", .026)
    for y in (left + .25, right - .25):
        trim.box((-5.07, y, bottom + height - .025), (.095, .135, .083), "deskBrass")


def rear_proof_bench(interior, trim, lighting):
    # A shallow fixed folio bench is reached from the interior aisle. Its
    # sightline to the quay is glazed and does not open into the public path.
    left, right, sill, head = REAR_PROOF_WINDOW
    mid = (left + right) / 2
    interior.box((mid,4.64,.266),(2.87,.65,.17),"graphite")
    interior.box((mid,4.65,.631),(3.04,.77,.62),"oakDark")
    interior.bevel_box((mid,4.60,.977),(3.12,.91,.104),.013,"oak")
    for x in (mid-.97,mid,mid+.97):
        interior.box((x,4.253,.73),(.926,.024,.30),"oakLight")
        trim.box((x,4.231,.80),(.195,.038,.024),"deskBrass")
    # The glazed elevation shows full-sized paper tests and a straightedge
    # on a gentle drying slope, with a shielded workshop task strip overhead.
    def tray(x,z):
        return (x,4.75-(z-1.03)*.88,z)
    board = [(u,v-.026,k) for u,v,k in (
        tray(mid-1.39,1.027),tray(mid+1.39,1.027),
        tray(mid+1.39,1.84),tray(mid-1.39,1.84),
    )]
    interior.face(tuple(board),"deskEnamel")
    interior.face(tuple(reversed([(u,v-.025,k) for u,v,k in board])),"oakDark")
    for a,b in zip(board,board[1:]+board[:1]):
        interior.face((a,b,(b[0],b[1]-.025,b[2]),(a[0],a[1]-.025,a[2])),"oakDark")
    for i,(x,w,h,tone) in enumerate([
        (mid-1.26,.70,.60,"itineraryPaper"),
        (mid-.44,.83,.76,"itineraryShade"),
        (mid+.53,.65,.63,"itineraryPaper"),
    ]):
        interior.face(tuple(tray(u,v) for u,v in [
            (x,1.03),(x+w,1.03),(x+w,1.03+h),(x,1.03+h),
        ]),tone)
        interior.rod(tray(x,1.03+h),tray(x+w,1.03+h),.021,"deskBrass",4)
        # Muted route stripes stand in for loose, unlettered print tests.
        band=1.20+i*.048
        interior.face(tuple((u,v+.003,k) for u,v,k in
            (tray(x+.085,band),tray(x+w-.075,band+.038),
             tray(x+w-.075,band+.083),tray(x+.085,band+.042))
        ), "routePhoto" if i!=1 else "routeRain")
    trim.box((mid,4.91,head-.32),(3.02,.17,.09),"deskEnamel")
    lighting.box((mid,5.001,head-.339),(2.86,.014,.037),"warmLight")


def drafting_tabletop(interior):
    # The top is subdivided locally for a real metre-scale pool of warm
    # reflected light. These loops belong to the solid oak face only.
    x0,x1,z0,z1=-.6,.6,-3.15,2.85
    bevel=.018
    y=TABLE_TOP
    border=[
        [(-.6,-3.15),(.6,-3.15),(.6,2.85),(-.6,2.85)],
        [[x0+bevel,z0+bevel],[x1-bevel,z0+bevel],[x1-bevel,z1-bevel],[x0+bevel,z1-bevel]],
    ]
    def ring(kind,h):
        return [(x,-z,h) for x,z in border[kind]]
    bands=[ring(1,y-.09),ring(0,y-.072),ring(0,y-.018),ring(1,y)]
    interior.face(bands[0],"oakDark")
    for a,b in zip(bands,bands[1:]):
        for j in range(4):
            k=(j+1)%4
            interior.face((a[j],b[j],b[k],a[k]),"oakDark" if j%2 else "oak")
    x_ticks=[-.582,-.49,-.37,-.25,-.13,-.01,.11,.23,.35,.47,.582]
    z_ticks=[-3.132,-2.0,-.9,.25,.42,.54,.66,.78,.9,1.02,1.14,
             1.26,1.38,1.5,1.62,1.74,1.86,1.98,2.18,2.48,2.832]
    first=len(interior.faces)
    for lo,hi in zip(z_ticks,z_ticks[1:]):
        for left,right in zip(x_ticks,x_ticks[1:]):
            interior.face(((left,-lo,y),(left,-hi,y),(right,-hi,y),(right,-lo,y)),"oak")
    return range(first,len(interior.faces))


def stain_drafting_table(interior_obj, faces):
    # Reflected warm light blended into the oak vertex albedo, never
    # emission. Local sampling keeps it off the floor and the table sides.
    data=interior_obj.data
    tint=data.color_attributes['PaletteColor'].data
    oak=color("oak")[:3]
    for index in faces:
        for li in data.polygons[index].loop_indices:
            x,yy,_=data.vertices[data.loops[li].vertex_index].co
            z=-yy
            d=((x+.075)/.58)**2+((z-1.24)/.80)**2
            lamp=max(0,1-d)
            lamp=lamp*lamp*(3-2*lamp)
            grain=1+.017*math.sin(63*x+.32*z)+.009*math.sin(181*x)
            tint[li].color=(*(c*grain+coefficient*lamp
                 for c,coefficient in zip(oak,(.24,.14,.065))),1)


def drafting_fixture(trim, lighting):
    def p(x,y,z):
        return (x,-z,y)

    # A forged C-clamp hooks around the tabletop, with two opposed pads,
    # a threaded screw and a brass crossbar below the edge.
    z=1.19
    jaw=[(-.534,1.135),(-.629,1.135),(-.661,1.112),(-.666,1.047),
         (-.652,1.011),(-.540,1.011),(-.540,1.042),(-.626,1.042),
         (-.634,1.064),(-.632,1.107),(-.534,1.107)]
    a=[p(x,y,z-.043) for x,y in jaw];b=[p(x,y,z+.043) for x,y in jaw]
    trim.face(a,"deskEnamel");trim.face(list(reversed(b)),"deskEnamel")
    for j in range(len(a)):
        k=(j+1)%len(a)
        trim.face((a[j],b[j],b[k],a[k]),"deskEnamel")
    trim.rod(p(-.550,.978,z),p(-.550,1.037,z),.017,"deskBrass",10)
    trim.rod(p(-.550,.978,z-.065),p(-.550,.978,z+.065),.009,"deskBrass",8)
    trim.rod(p(-.55,1.125,z),p(-.55,1.256,z),.046,"deskEnamel",12)

    # Linked arms turn on exposed shoulder bolts, with a chamfered
    # enamel shade and a warm reflector aimed toward the paper.
    pivots=[(-.550,1.253,z),(-.486,1.722,z-.112),(-.229,2.002,z-.055),
            (-.150,1.989,z-.065)]
    for first,last in zip(pivots,pivots[1:]):
        for setback in [-.022,.022]:
            a=p(first[0],first[1],first[2]+setback)
            b=p(last[0],last[1],last[2]+setback)
            trim.rod(a,b,.014,"deskEnamel",8)
    for x,y,z in pivots:
        trim.rod(p(x,y,z-.031),p(x,y,z+.031),.021,"deskBrass",10)
    center=Vector(p(*DRAFTING_LENS))
    down=(Vector(p(-.012,1.174,1.23))-center).normalized()
    side=down.cross(Vector((0,1,0))).normalized()
    cross=down.cross(side)
    def ring(offset,radius):
        origin=center+down*offset
        return [origin+(side*math.cos(i*math.tau/20)+cross*math.sin(i*math.tau/20))*radius
                for i in range(20)]
    rows=[ring(-.151,.056),ring(-.124,.080),ring(-.057,.165),ring(.006,.204),
          ring(.014,.200),ring(.014,.185),ring(-.055,.144),ring(-.116,.051)]
    trim.face(list(reversed(rows[0])),"deskEnamel")
    for k,(a,b) in enumerate(zip(rows,rows[1:])):
        tone="deskBrass" if k in [3,4] else "deskEnamel" if k<4 else "deskReflector"
        for j in range(len(a)):
            t=(j+1)%len(a)
            trim.face((a[j],a[t],b[t],b[j]),tone)
    trim.rod(p(*pivots[-1]),center-down*.142,.025,"deskBrass",10)
    lighting.face(ring(0,.090),"warmLight")


def drafting_itinerary(interior, photo, rain):
    def xy(x,z,dy=0):
        v=(1.60-z)/1.08
        # Two soft folded seams keep the paper object visible at eye level.
        fold=.016*min(1,abs(x)/.15)-.013*max(0,(abs(x)-.15)/.26)
        h=TABLE_TOP+.007+.141*v+fold+dy
        return (x,-z,h)

    # Folded paper cradle reaches the oak at the leading edge. No thick
    # generic signage or copied graphic is embedded.
    xs=[-.40,-.15,0,.15,.42]
    for a,b in zip(xs,xs[1:]):
        interior.face((xy(a,1.60),xy(b,1.60),xy(b,.52),xy(a,.52)),"itineraryPaper" if a>=0 else "itineraryFold")
    outline=[(x,1.60) for x in xs]+[(x,.52) for x in reversed(xs)]
    for i,(x,z) in enumerate(outline):
        x2,z2=outline[(i+1)%len(outline)]
        interior.face((xy(x,z),(x,-z,TABLE_TOP),(x2,-z2,TABLE_TOP),xy(x2,z2)),"itineraryShade")
    def ribbon(target, path, width, tone):
        pairs=[]
        for i,(x,z) in enumerate(path):
            a=path[max(0,i-1)];b=path[min(len(path)-1,i+1)]
            dx,dz=b[0]-a[0],b[1]-a[1]
            l=math.sqrt(dx*dx+dz*dz)
            w=width/2
            pairs.append((xy(x+dz/l*w,z-dx/l*w,.004),xy(x-dz/l*w,z+dx/l*w,.004)))
        for a,b in zip(pairs,pairs[1:]):
            target.face((a[0],a[1],b[1],b[0]),tone)
    def polygon(target, ring, tone, dy=.012):
        top=[xy(x,z,dy) for x,z in ring]
        lower=[xy(x,z,.003) for x,z in ring]
        target.face(top,tone)
        for j in range(len(top)):
            k=(j+1)%len(top)
            target.face((top[j],lower[j],lower[k],top[k]),tone)
    # Root prompt folds into two coherent branches: waterfront photo
    # walk on the left, indoor library on the right.
    polygon(interior,[(-.11,1.53),(.11,1.53),(.11,1.39),(-.11,1.39)],"routeStart")
    ribbon(interior,[(0,1.40),(0,1.31),(0,1.217)],.035,"routeStart")
    for target,name,tone,tip in [(photo,"Aether_RoutePhoto","routePhoto",-.225),
                                  (rain,"Aether_RouteRain","routeRain",.23)]:
        direction=-1 if tip<0 else 1
        path=[(.017*direction,1.205),(.075*direction,1.165),(.153*direction,1.103),
              (tip,1.036),(tip,.931),(tip,.862)]
        ribbon(target,path,.041,tone)
        plate=[(tip-.115,.866),(tip+.114,.866),(tip+.122,.801),(tip+.122,.683),
               (tip-.122,.683),(tip-.122,.801)]
        polygon(target,plate,tone,.026)
        if name=="Aether_RoutePhoto":
            # Paper camera plate, lens and shallow viewfinder.
            polygon(target,[(tip-.066,.808),(tip+.063,.808),(tip+.063,.727),
                            (tip-.066,.727)],"itineraryPaper",.034)
            circle=[(tip+math.cos(i*math.tau/12)*.032,.767+math.sin(i*math.tau/12)*.027)
                    for i in range(12)]
            polygon(target,circle,tone,.041)
            polygon(target,[(tip-.044,.803),(tip-.008,.803),(tip-.008,.822),(tip-.044,.822)],
                    "itineraryPaper",.036)
        else:
            # A library portico with a folded pediment and cut dark bays.
            polygon(target,[(tip-.078,.778),(tip,.718),(tip+.078,.778)],"itineraryPaper",.038)
            for dx in [-.051,0,.051]:
                polygon(target,[(tip+dx-.009,.781),(tip+dx+.009,.781),
                                (tip+dx+.009,.821),(tip+dx-.009,.821)],"itineraryPaper",.036)


def make():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.fps = 30
    scene.frame_start, scene.frame_end = 0, 33
    scene.name = "OpenFacade"
    root = empty("Aether_Root", facadeDirection="+Z", units="metres", floorHeight=FLOOR)
    matte = palette_material("Made_MattePalette")
    metal = palette_material("Made_MetalPalette", .4, .65)
    glass = palette_material("Made_GlassPalette", .13, 0, .24)
    glow = palette_material("Made_WarmLightPalette", .7, 0, 1, .8)
    screen_mat = palette_material("Made_DisplayPlaceholder", .6)
    structure, interior, trim, glazing, roof, lighting = [Mesh() for _ in range(6)]

    # The shell is built as connected wall apertures and deep returns. Upper
    # glazing is inset to form a real, 1.4 m deep balcony within the footprint.
    structure.bevel_box((0, 0, FLOOR / 2), (12, 11, FLOOR), .025, "concrete")
    wall(structure, (-6, 6, FLOOR, UPPER), (0, -5.35, 0), (1, 0, 0), (0, -1, 0),
         [(-4.8, 4.8, FLOOR, FLOOR + 4.2)], depth=.3)
    wall(structure, (-6, 6, UPPER, ROOF), (0, -4.1, 0), (1, 0, 0), (0, -1, 0),
         [(-4.6, -1.1, 5.25, 7.15), (-.95, .95, UPPER, 7.35), (1.1, 4.6, 5.25, 7.15)], "sage")
    for side in (-1, 1):
        if side == -1:
            wall(structure, (-5.5, 5.5, FLOOR, .703), (-5.835,0,0), (0,-1,0), (-1,0,0),
                 tone="westStone", depth=.25)
        wall(structure, (-5.5, 5.5, .703 if side == -1 else FLOOR, UPPER), (side * 5.85, 0, 0), (0, side, 0), (side, 0, 0),
             [(-b,-a,low,high) for a,b,low,high in WEST_WINDOWS[:2]] if side == -1
             else [(-1.4, 2.2, 1.1, 3.55)], "sandLight")
        wall(structure, (-4.1 if side == 1 else -5.5, 5.5 if side == 1 else 4.1, UPPER, ROOF),
             (side * 5.85, 0, 0), (0, side, 0), (side, 0, 0),
             [(-b,-a,low,high) for a,b,low,high in WEST_WINDOWS[2:]] if side == -1
             else [(-1.1, 2.1, 5.35, 7.15)], "sand")
    wall(structure, (-6, 6, FLOOR, ROOF), (0, 5.35, 0), (-1, 0, 0), (0, 1, 0),
         [(-b, -a, low, high) for a, b, low, high in REAR_WINDOWS], "sandLight")

    # A hollow upper floor leaves a real dogleg stairwell, plus an inset balcony.
    for center, size in [((-1.425, -.15, UPPER - .1), (8.55, 10.7, .2)),
                         ((4.275, -3.3, UPPER - .1), (2.85, 4.4, .2)),
                         ((4.275, 4.45, UPPER - .1), (2.85, 1.5, .2))]:
        structure.box(center, size, "plaster")
    for x in (-5.85, 5.85):
        structure.box((x, -4.8, UPPER + .55), (.3, 1.4, 1.1), "concrete")
    structure.bevel_box((0, 0, ROOF - .1), (12, 11, .2), .018, "concrete")
    for x in (-5.88, 5.88):
        structure.box((x, 0, 8.09), (.24, 11, .62), "sandLight")
    for y in (-5.38, 5.38):
        structure.box((0, y, 8.09), (11.52, .24, .62), "sandLight")
    for z in (4.5, 7.73):
        structure.box((0, -5.43, z), (12, .14, .13), "concrete")
    # Fine shadow reveals at the sand/sage corners and roof coping.
    for x in (-5.72, 5.72):
        trim.box((x, -5.508, 2.25), (.024, .008, 4.12), "joint")
    for x in (-5.86, 5.86):
        structure.bevel_box((x, 0, 8.385), (.28, 11, .03), .008, "concrete")
    for y in (-5.36, 5.36):
        structure.bevel_box((0, y, 8.385), (11.52, .28, .03), .008, "concrete")

    # Ground-floor boards are flush surfaces with physical-sized joints.
    for col in range(51):
        x0 = -5.6 + col * .22
        shift = (col % 3) * .57
        cuts = sorted({-5.14, 5.14, *[max(-5.14, min(5.14, -5.14 + shift + i * 1.8)) for i in range(7)]})
        for row, (a, b) in enumerate(zip(cuts, cuts[1:])):
            if b - a < .03:
                continue
            tone = ["oak", "oakLight", "oakDark", "oak"][((col * 13 + row * 7) % 4)]
            interior.face(((x0 + .003, a + .003, FLOOR + .003), (x0 + .217, a + .003, FLOOR + .003),
                           (x0 + .217, b - .003, FLOOR + .003), (x0 + .003, b - .003, FLOOR + .003)), tone)
    # Skirting and ceiling slots terminate at door/window returns.
    for x in (-5.66, 5.66):
        interior.box((x, 0, FLOOR + .055), (.035, 10.2, .11), "trim")
    interior.box((0, 5.16, FLOOR + .055), (11.3, .035, .11), "trim")
    for x in (-3.5, 0, 2):
        trim.box((x, 0, UPPER - .214), (.075, 5.4, .025), "graphite")
        lighting.box((x, 0, UPPER - .229), (.045, 5.25, .008), "warmLight")

    # Tables and displays leave both side aisles and the entire facade sweep free.
    table_faces=drafting_tabletop(interior)
    route_photo,route_rain=Mesh(),Mesh()
    drafting_fixture(trim,lighting)
    rear_proof_bench(interior,trim,lighting)
    passage_chart(interior,trim)
    drafting_itinerary(interior,route_photo,route_rain)
    for y in (-2.3, 2.6):
        interior.box((0, y, FLOOR + .43), (.84, .12, .86), "oakDark")
        trim.box((0, y, FLOOR + .035), (1.0, .42, .07), "graphite")
    interior.bevel_box((2.0, 2.0, FLOOR + .375), (1.2, 1.2, .75), .018, "plaster")
    for y in (-.8, 1.5):
        interior.bevel_box((-3.8, y, FLOOR + .5), (.9, .9, 1), .016, "plaster")
    interior.bevel_box((-5.15, .2, FLOOR + .43), (.6, 3.5, .09), .018, "oak")
    for y in (-1.1, 1.5):
        trim.box((-5.15, y, FLOOR + .205), (.48, .055, .41), "graphite")
    # No baked project artwork: this exact named plane is replaced at runtime.
    screen = Mesh()
    screen.face(((-1.6, 5.125, 1.55), (1.6, 5.125, 1.55), (1.6, 5.125, 3.35), (-1.6, 5.125, 3.35)), "screen")
    screen_obj = screen.object("Aether_DisplayScreen", screen_mat, root)
    uv = screen_obj.data.uv_layers.new(name="UVMap")
    for loop, coord in zip(uv.data, ((0, 0), (1, 0), (1, 1), (0, 1))):
        loop.uv = coord
    trim.bevel_box((0, 5.15, 2.45), (3.26, .035, 1.86), .008, "graphite")

    # Real two-flight stairs; 26 risers, 1.05 m wide, with a landing and guards.
    rise = (UPPER - FLOOR) / 26
    for flight, x in enumerate((3.45, 4.65)):
        for step in range(13):
            y = -1.12 + (step + .5) * .26 if flight == 0 else 2.26 - (step + .5) * .26
            top = FLOOR + (step + 1 + flight * 13) * rise
            interior.box((x, y, top - .055), (1.05, .263, .11), "oakDark")
            trim.box((x, y - .12 if flight == 0 else y + .12, top - .012), (1.05, .018, .024), "graphite")
        z0 = FLOOR if flight == 0 else FLOOR + 13 * rise
        z1 = FLOOR + 13 * rise if flight == 0 else UPPER
        ya, yb = (-1.12, 2.26) if flight == 0 else (2.26, -1.12)
        for side in (-.48, .48):
            trim.rod((x + side, ya, z0 - .06), (x + side, yb, z1 - .06), .055, "graphite")
        for railx in (x - .53, x + .53):
            trim.rod((railx, ya, z0 + 1.05), (railx, yb, z1 + 1.05), .024, "graphite")
            for q in (0, .33, .66, 1):
                yp, zp = ya + (yb - ya) * q, z0 + (z1 - z0) * q
                trim.rod((railx, yp, zp), (railx, yp, zp + 1.05), .018, "graphite")
    interior.box((4.05, 2.86, FLOOR + 13 * rise - .06), (2.3, 1.2, .12), "oakDark")
    for y in (-1.32, 3.51):
        trim.rod((2.86, y, UPPER), (2.86, y, UPPER + 1.05), .023, "graphite")
    trim.rod((2.86, -1.32, UPPER + 1.05), (2.86, 3.51, UPPER + 1.05), .023, "graphite")
    glazing.face(((2.86, -1.32, UPPER + .09), (2.86, 3.51, UPPER + .09),
                  (2.86, 3.51, UPPER + .98), (2.86, -1.32, UPPER + .98)), "glass")
    for y, a, b in [(-1.1, 2.86, 4.08), (3.7, 2.86, 5.65)]:
        for x in (a, b):
            trim.rod((x, y, UPPER), (x, y, UPPER + 1.05), .023, "graphite")
        trim.rod((a, y, UPPER + 1.05), (b, y, UPPER + 1.05), .023, "graphite")
        glass_quad(glazing, a, b, y, UPPER + .09, UPPER + .98)

    # Upper glazing and balcony rails use thin, consistent mullion sections.
    for a, b, low, high in [(-4.6, -1.1, 5.25, 7.15), (-.95, .95, UPPER, 7.35), (1.1, 4.6, 5.25, 7.15)]:
        frame(trim, a, b, -4.075, low, high)
        glass_quad(glazing, a + .055, b - .055, -4.075, low + .055, high - .055)
        trim.box(((a + b) / 2, -4.075, (low + high) / 2), (.035, .07, high - low), "graphite")
    for x in (-5.6, -4.2, -2.8, -1.4, 0, 1.4, 2.8, 4.2, 5.6):
        trim.rod((x, -5.35, UPPER), (x, -5.35, UPPER + 1.1), .018, "graphite")
    trim.rod((-5.7, -5.35, UPPER + 1.1), (5.7, -5.35, UPPER + 1.1), .025, "graphite")
    glass_quad(glazing, -5.7, 5.7, -5.35, UPPER + .08, UPPER + 1.03)
    # Side and rear windows: metal perimeter, deep wall reveals, real glazing.
    west_plotting_windows(structure, trim, glazing)
    for low, high, a, b in [(1.1, 3.55, -1.4, 2.2), (5.35, 7.15, -1.1, 2.1)]:
        x = 5.85
        for y in (a, b):
            trim.box((x, y, (low + high) / 2), (.075, .05, high - low), "graphite")
        for z in (low, high):
            trim.box((x, (a + b) / 2, z), (.075, b - a, .05), "graphite")
        glazing.face(((x, a, low), (x, b, low), (x, b, high), (x, a, high)), "glass")
    for index,(a,b,low,high) in enumerate(REAR_WINDOWS):
        pane = 5.31 if index == 0 else 5.35
        frame(trim,a,b,pane,low,high)
        glass_quad(glazing,a+.055,b-.055,pane,low+.055,high-.055)
        if index == 0:
            for x in (a+(b-a)/3,a+2*(b-a)/3):
                trim.box((x,pane,(low+high)/2),(.065,.11,high-low),"deskEnamel")
            trim.box(((a+b)/2,pane,high-.66),(b-a,.11,.076),"deskEnamel")
            trim.box(((a+b)/2,5.382,low+.025),(b-a,.23,.052),"deskEnamel")
        if index == 2:
            for x in (-2.30,0,2.30):
                trim.box((x,pane,(low+high)/2),(.057,.088,high-low),"graphite")

    # One low-poly broadleaf specimen and a coherent roof service/planting kit.
    interior.rod((-4.65, 3.75, FLOOR), (-4.65, 3.75, FLOOR + .4), .28, "concrete", 10)
    interior.rod((-4.65, 3.75, FLOOR + .38), (-4.65, 3.75, FLOOR + 1.65), .025, "oakDark")
    for i in range(11):
        angle, h = i * 2.39996, FLOOR + .68 + i * .096
        start = Vector((-4.65, 3.75, h))
        direction = Vector((math.cos(angle), math.sin(angle), .22))
        tip = start + direction * (.35 + .09 * math.sin(i))
        wing = Vector((-direction.y, direction.x, 0)) * .13
        center = start.lerp(tip, .57) + Vector((0, 0, .08))
        interior.face((start, center + wing, tip, center), "leafLight" if i % 3 == 0 else "leaf")
        interior.face((start, center, tip, center - wing), "leaf")
    for x in (-3.3, .2):
        roof.bevel_box((x, 1.7, ROOF + .055), (2.7, 5.4, .11), .018, "graphite")
        roof.box((x, 1.7, ROOF + .12), (2.52, 5.22, .035), "soil")
        for i in range(12):
            px = x - .9 + (i % 3) * .87
            py = -.25 + (i // 3) * 1.25
            roof.bevel_box((px, py, ROOF + .19), (.86, 1.12, .12), .045, "sedum" if i % 3 else "sedumShade")
    for x in (3.1, 4.8):
        roof.bevel_box((x, 3.6, ROOF + .31), (1.4, 1.0, .62), .035, "aluminium")
        for j in range(7):
            trim.box((x - .48 + j * .16, 3.085, ROOF + .31), (.045, .018, .4), "graphite")
        trim.rod((x, 3.6, ROOF + .615), (x, 3.6, ROOF + .62), .31, "graphite", 12)
    roof.bevel_box((4.25, -.7, ROOF + .08), (1.1, 1.7, .16), .025, "graphite")
    trim.rod((4.6, -.7, ROOF + .18), (4.6, -.1, ROOF + .18), .018, "aluminium")

    import runpy
    envelope = runpy.run_path(str(Path(__file__).with_name("foundry_studio_envelopes.py")))
    envelope["colors"](PALETTE, {"ceramicBlue", "firedIvory", "celadon"})
    envelope["fixed_studio"](structure, trim, roof, "aether", 12.0, 10.8, ROOF)
    for mesh, name, material in [(structure, "Aether_Architecture", matte), (interior, "Aether_Interior", matte),
                                 (trim, "Aether_MetalDetails", metal), (glazing, "Aether_FixedGlazing", glass),
                                 (roof, "Aether_RoofKit", matte), (lighting, "Aether_CeilingLights", glow)]:
        obj=mesh.object(name, material, root)
        if name=="Aether_Interior":
            stain_drafting_table(obj,table_faces)
    route_photo.object("Aether_RoutePhoto",matte,root)
    route_rain.object("Aether_RouteRain",matte,root)

    # The two articulated pairs fold inward into 0.4 m stacks at the jambs.
    door_names = []
    for side, label in [(-1, "L"), (1, "R")]:
        sign = -side
        outer = empty(f"Aether_Door_{label}Outer", root, (side * 4.8, -5.3, FLOOR), role="facadePivot")
        inner = empty(f"Aether_Door_{label}Inner", outer, (sign * 2.4, 0, 0), role="facadePivot")
        for hinge, tag in [(outer, "Outer"), (inner, "Inner")]:
            panel, pane = Mesh(), Mesh()
            a, b = sorted((0, sign * 2.4))
            frame(panel, a, b, 0, 0, 4.2, width=.055)
            glass_quad(pane, a + .055, b - .055, 0, .055, 4.145)
            for h in (.22, 2.1, 3.98):
                panel.rod((0, .045, h - .05), (0, .045, h + .05), .025, "aluminium", 8)
            if tag == "Inner":
                hx = sign * 2.28
                panel.rod((hx, -.055, 1.05), (hx, -.055, 1.45), .017, "aluminium", 8)
            panel.object(f"Aether_Panel_{label}{tag}_Frame", metal, hinge)
            pane.object(f"Aether_Panel_{label}{tag}_Glass", glass, hinge)
        for hinge, degrees in [(outer, sign * 86), (inner, -sign * 172)]:
            door_names.append(hinge.name)
            for i in range(34):
                t = i / 33
                eased = 4 * t ** 3 if t < .5 else 1 - ((-2 * t + 2) ** 3) / 2
                hinge.rotation_euler.z = math.radians(degrees) * eased
                hinge.keyframe_insert(data_path="rotation_euler", frame=i)
        # Full width top-hung track is static and belongs to the lintel.
    track = Mesh()
    track.box((0, -5.3, FLOOR + 4.25), (9.75, .17, .1), "graphite")
    track.object("Aether_FacadeTrack", metal, root)

    anchors = {
        "Aether_DraftingLampLens": list(DRAFTING_LENS),
        "Aether_EntryAnchor": [0, FLOOR, 5.65],
        "Aether_ThresholdAnchor": [0, FLOOR, 5.3],
        "Aether_InsideCameraAnchor": [1.65, FLOOR + 1.65, 1.8],
        "Aether_HeroAnchor": [2.0, FLOOR + .75, -2.0],
        "Aether_DisplayAnchor": [0, 2.45, -5.122],
        "Aether_UpperLandingAnchor": [4.65, UPPER, 1.2],
    }
    for name, (x, y, z) in anchors.items():
        empty(name, root, (x, -z, y), role="runtimeAnchor")
    root["doorDurationSeconds"] = 1.1
    root["doorClip"] = "OpenFacade"
    root["facadeOpeningMetres"] = [9.6, 4.2]
    scene.frame_set(0)
    OUT.parent.mkdir(parents=True, exist_ok=True)
    options = dict(filepath=str(OUT), export_format="GLB", export_yup=True,
                   export_apply=False, export_vertex_color="ACTIVE", export_all_vertex_colors=True,
                   export_active_vertex_color_when_no_material=True, export_normals=True,
                   export_texcoords=True, export_attributes=True, export_extras=True,
                   export_animations=True, export_animation_mode="ACTIVE_ACTIONS",
                   export_nla_strips_merged_animation_name="OpenFacade", export_force_sampling=True,
                   export_frame_range=True, export_optimize_animation_size=True,
                   export_cameras=False, export_lights=False, export_skins=False,
                   export_morph=False, export_meshopt_compression_enable=True,
                   export_meshopt_extension="EXT_meshopt_compression")
    supported = {p.identifier for p in bpy.ops.export_scene.gltf.get_rna_type().properties}
    bpy.ops.export_scene.gltf(**{k: v for k, v in options.items() if k in supported})
    stats = {"asset": "models/islands/made-aether.glb", "source": "Original authored geometry; WORLD-SPEC-FULL.md §3.2 design data",
             "facadeFacing": "+Z", "units": "metres", "paletteHex": PALETTE,
             "floorHeight": FLOOR, "upperFloorHeight": UPPER, "roofHeight": ROOF,
             "anchors": anchors, "doorPivots": door_names, "doorClip": "OpenFacade", "doorDurationSeconds": 1.1,
             "displaySurface": {"node": "Aether_DisplayScreen", "size": [3.2, 1.8], "normal": "+Z", "uv": "0..1"},
             "draftingTable": {"top": TABLE_TOP, "branchesXZ": ROUTE_FORKS, "lampLens": DRAFTING_LENS},
             "heroSurface": {"size": [1.2, 1.2], "top": [2, FLOOR + .75, -2]},
             "knownLimitations": ["Project sculpture/content is supplied separately by the runtime.",
                                  "Building floor is 0.18m above the asset ground pivot; site paving must meet the threshold.",
                                  "Door motion folds inward; the reserved swing zones must remain clear.",
                                  "Upper floor is a secondary architectural glimpse; no authored portfolio content is placed there.",
                                  "No textures, logos, copied reference pixels, or baked lighting.",
                                  "Browser/material and physical-device acceptance belongs to integration QA."]}
    STATS.parent.mkdir(parents=True, exist_ok=True)
    STATS.write_text(json.dumps(stats, indent=2) + "\n")
    print("MADE_AETHER_EXPORTED", str(OUT), OUT.stat().st_size)


if __name__ == "__main__":
    make()
