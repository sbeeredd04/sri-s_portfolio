"""Original Home architectural kit. Metres, Three +Z south; no reference pixels.
Run node scripts/build-home-architecture.mjs. Blender -Y maps to Three +Z.
"""
from __future__ import annotations
import json, math, sys
from pathlib import Path
import bpy
from mathutils import Vector
APP = Path(__file__).resolve().parents[2]
SOURCE = APP / "asset-src/authored/home"
OUT = APP / "public/models/islands/home-architecture.glb"
STATS = APP / "asset-src/stats/home-architecture.json"
SUMMIT_FLOOR = 26.0  # Shared through exported anchors; the district remains at its original datum.
# Shared local X/Z aperture for both concrete and its timber finish.
SUMMIT_CIRCULATION = json.loads((APP / "app/lib/home-circulation.json").read_text())
SUMMIT_STAIR = SUMMIT_CIRCULATION["stair"]
SUMMIT_STAIR_APERTURE = tuple(SUMMIT_STAIR["aperture"])
SUMMIT_READING_CHAIR = (3.3, 7.2, .2, 0)
EXCHANGE_CLOCK = (-2.35, 17.15, 5.406)


def outside_stair_aperture(rect, aperture=SUMMIT_STAIR_APERTURE):
    """Partition a floor rectangle around the stair opening; retain all landings."""
    left, right, north, south = rect
    x0, x1, z0, z1 = aperture
    x0, x1 = max(left, x0), min(right, x1)
    z0, z1 = max(north, z0), min(south, z1)
    if x0 >= x1 or z0 >= z1:
        return [rect]
    return [(a, b, c, d) for a, b, c, d in (
        (left, x0, north, south), (x1, right, north, south),
        (x0, x1, north, z0), (x0, x1, z1, south),
    ) if b - a > 1e-8 and d - c > 1e-8]

PALETTE = {
 "coastOlive":"607850", "coastSage":"91A37A", "coastLaurel":"466650", "coastSoil":"514D41",
 "wharfAsh":"B6B2A4", "wharfZinc":"849491", "wharfBasalt":"647575",
 "quayLimestone":"CBC9BD", "quayStone":"A5ABA3", "concrete":"F1ECE4", "plaster":"F5F0E8", "graphite":"3A3B3E", "glass":"B9D2CD",
 "water":"6FC3C4", "waterRim":"A9E2DC", "poolFloor":"CFE7E4", "timber":"A97852",
 "timberLight":"BB926D", "sand":"D8C3A0", "walnut":"77533F", "linen":"E9DFCC",
 "sage":"A9B89A", "rose":"D9A3A0", "powder":"9DB4C8",
 "cream":"EFE2C8", "roofSeam":"706B6C",
 "navy":"2E3F5C", "amber":"FFB547", "bronze":"8A6A48",
 "book":"B77D68", "oakFloor":"B09679", "oakFloorLight":"B69D81",
 "oakFloorShade":"AA9075", "oakJoint":"887862",
 "step":"D8CFC4", "rowTrim":"65747A",
 "rowReveal":"B4A495", "rowSoffit":"62646A", "roofFascia":"6B6260", "rowMetal":"60564D",
 "roomOchre":"947B60", "roomRose":"9D7C6D", "roomSage":"828775",
 "roomFloor":"937052", "roomCeiling":"AD9A86", "roomLinen":"C1A687",
 "roomCurtain":"B59B83", "roomUpholstery":"A58F74", "roomBlue":"747D80",
 "districtCeramic":"263941", "districtSteel":"46505D", "districtCopper":"98725C",
 "districtSignal":"70C5C7", "districtBrick":"5C403F", "districtZinc":"536360",
 "workshopPaint":"345B52", "workshopCopper":"B27B5E", "workshopPatina":"8A644F",
 "exchangeBody":"48474B", "exchangeCornice":"99765F",
 "exchangeAmber":"B98452", "exchangeDial":"E4D9BA", "exchangeInk":"313D47", "annexPaper":"D5B488",
 "photoSill":"8B6C50", "photoPaint":"3D5B5B", "photoPanel":"304B50",
 "photoBrass":"A28457", "photoSoffit":"4F4B3F",
 "summitRearClay":"858781", "summitRearMetal":"414D4D", "summitRearPanel":"596B6B",
 "summitRearZinc":"707871", "summitUtilityBacking":"665A4B",
 "summitUtilityCopper":"CE9A66",
 "junctionEnamel":"203D55","junctionInk":"27373F","junctionSteel":"4A6973","junctionDeck":"716B62","junctionRed":"AA5645",
 "junctionCream":"EBC999","junctionGlass":"74D9D1","junctionUniform":"376C7D",
 "loftBlue":"243E4E","loftCopper":"A67657",
 "loftBrass":"B49768","loftCanvas":"E1C7A1","loftSail":"ACBCB3","loftRust":"C66D4F",
 "loftSignal":"73D1C9","loftSill":"5B6F71","loftSeam":"80745E"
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
        self.colors.append(color(tone) if isinstance(tone, str) else tone)

    def box(self, center, size, tone, omit=(), face_tones=None):
        x, y, z = center
        a, b, c = [s / 2 for s in size]
        p = [(x + i * a, y + j * b, z + k * c)
             for i, j, k in [(-1, -1, -1), (1, -1, -1), (1, 1, -1), (-1, 1, -1),
                             (-1, -1, 1), (1, -1, 1), (1, 1, 1), (-1, 1, 1)]]
        faces = (
            ("bottom", (0, 3, 2, 1)), ("top", (4, 5, 6, 7)),
            ("south", (0, 1, 5, 4)), ("east", (1, 2, 6, 5)),
            ("north", (2, 3, 7, 6)), ("west", (3, 0, 4, 7)),
        )
        for name, indices in faces:
            if name not in omit:
                self.face([p[i] for i in indices], (face_tones or {}).get(name, tone))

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


def wall(mesh, limits, origin, horizontal, normal, holes=(), tone="sand", depth=.3, joined=(), siding=False, interior="plaster"):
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
        if siding == 'limestone':
            mesh.face([point(a,c,depth/2-.014),point(b,c,depth/2-.014),
                       point(b,d,depth/2-.014),point(a,d,depth/2-.014)], 'rowReveal')
        elif not siding:
            mesh.face(front, tone)
        mesh.face(list(reversed(back)), interior)
        for edge, neighbor in [(0, (i, j - 1)), (1, (i + 1, j)), (2, (i, j + 1)), (3, (i - 1, j))]:
            on_outer_boundary = (c == z0, b == u1, d == z1, a == u0)[edge]
            if on_outer_boundary and edge in joined:
                continue
            if not occupied.get(neighbor, False):
                k = (edge + 1) % 4
                mesh.face((front[edge], back[edge], back[k], front[k]),
                          "rowReveal" if siding else "concrete")
    if siding == 'limestone':
        limestone_panels(mesh, limits, holes, depth, point, tone)
    elif siding:
        lap_siding(mesh, limits, holes, depth, point, tone)


def limestone_panels(mesh, limits, holes, depth, point, tone):
    """Split a ventilated stone skin around the actual window and door openings."""
    u0,u1,y0,y1 = limits
    cols,rows = math.ceil((u1-u0)/2.0), math.ceil((y1-y0)/1.34)
    width,height = (u1-u0)/cols,(y1-y0)/rows
    base = color(tone)
    for row in range(rows):
        bottom,top = y0+row*height+.006,y0+(row+1)*height-.006
        for col in range(cols):
            left,right = u0+col*width+.006,u0+(col+1)*width-.006
            shade = 1 - .018*((row+col*3)%4)
            pigment = tuple(v*shade for v in base[:3])+(1,)
            xs=sorted({left,right,*(x for h in holes for x in h[:2] if left<x<right)})
            ys=sorted({bottom,top,*(y for h in holes for y in h[2:] if bottom<y<top)})
            for a,b in zip(xs,xs[1:]):
                for c,d in zip(ys,ys[1:]):
                    if any(l<(a+b)/2<r and lo<(c+d)/2<hi for l,r,lo,hi in holes): continue
                    mesh.face([point(a,c,depth/2),point(b,c,depth/2),point(b,d,depth/2),point(a,d,depth/2)],pigment)


def lap_siding(mesh, limits, holes, depth, point, tone):
    """Replace the outer wall skin with one continuous set of lapped boards."""
    u0, u1, y0, y1 = limits
    course_height = .28
    outer = depth / 2
    toe, heel = outer - .006, outer - .029
    base = color(tone)
    lip = tuple(channel * .79 for channel in base[:3]) + (1,)
    courses = math.ceil((y1 - y0) / course_height)
    for course in range(courses):
        lower = y0 + course * course_height
        upper = min(y1, lower + course_height)
        if upper - lower < 1e-6:
            continue
        breaks = sorted({lower, upper, *(y for hole in holes for y in hole[2:] if lower < y < upper)})
        for bottom, top in zip(breaks, breaks[1:]):
            midpoint = (bottom + top) / 2
            openings = sorted((a, b) for a, b, c, d in holes if c < midpoint < d)
            spans = []
            left = u0
            for a, b in openings:
                if a > left:
                    spans.append((left, a))
                left = max(left, b)
            if left < u1:
                spans.append((left, u1))
            bottom_depth = toe + (heel - toe) * (bottom - lower) / course_height
            top_depth = toe + (heel - toe) * (top - lower) / course_height
            for a, b in spans:
                mesh.face([point(a, bottom, bottom_depth), point(b, bottom, bottom_depth),
                           point(b, top, top_depth), point(a, top, top_depth)], tone)
                if course and bottom == lower:
                    mesh.face([point(a, bottom, heel), point(b, bottom, heel),
                               point(b, bottom, toe), point(a, bottom, toe)], lip)


def frame(mesh, x0, x1, y, bottom, top, tone="graphite", width=.055):
    # Keep a narrow masonry reveal and butt the rails between the jambs.
    # Jambs and reveal must remain distinct after GLB position quantization.
    inset = .015
    x0, x1 = x0 + inset, x1 - inset
    bottom, top = bottom + inset, top - inset
    for x in (x0 + width / 2, x1 - width / 2):
        mesh.box((x, y, (bottom + top) / 2), (width, .075, top - bottom), tone)
    for z in (bottom + width / 2, top - width / 2):
        mesh.box(((x0 + x1) / 2, y, z), (x1 - x0 - 2 * width, .075, width),
                 tone, omit=("west", "east"))


def glass_quad(mesh, x0, x1, y, bottom, top):
    mesh.face(((x0, y, bottom), (x1, y, bottom), (x1, y, top), (x0, y, top)), "glass")


# Public geometry helpers accept Three-style coordinates (x east, y up, z south).
def B(m, p, s, tone, omit=(), face_tones=None):
    m.box((p[0], -p[2], p[1]), (s[0], s[2], s[1]), tone, omit, face_tones)
def F(m, coords, tone):
    m.face([(x,-z,y) for x,y,z in reversed(coords)],tone)
def G(m,coords,tone,depth=.24):
    # A facade polygon with real masonry depth and all reveal edges.
    rear=[(x,y,z-depth) for x,y,z in coords]
    F(m,coords,tone);F(m,list(reversed(rear)),tone)
    for i in range(len(coords)):
        j=(i+1)%len(coords)
        F(m,[coords[i],rear[i],rear[j],coords[j]],tone)

def R(m,a,b,r,tone,sides=6):
    m.rod((a[0],-a[2],a[1]),(b[0],-b[2],b[1]),r,tone,sides)
def E(name,parent,p,**extras):
    return empty(name,parent,(p[0],-p[2],p[1]),**extras)
def rail(m, glass, x0,x1,z,y,kind='glass'):
    R(m,(x0,y+1.1,z),(x1,y+1.1,z),.022,'graphite' if kind=='glass' else 'rowMetal')
    for i in range(max(2,math.ceil((x1-x0)/1.35)+1)):
        x=x0+(x1-x0)*i/(max(2,math.ceil((x1-x0)/1.35)+1)-1)
        B(m,(x,y+.55,z),(.035,1.1,.035),'graphite' if kind=='glass' else 'rowMetal',omit=('top','bottom'))
    if kind=='glass': F(glass,[(x0,y+.08,z),(x1,y+.08,z),(x1,y+1.04,z),(x0,y+1.04,z)],'glass')
    else:
        R(m,(x0,y+.12,z),(x1,y+.12,z),.018,'rowMetal')
        n=math.ceil((x1-x0)/.28)
        for i in range(1,n):
            x=x0+(x1-x0)*i/n
            B(m,(x,y+.6,z),(.024,.96,.024),'rowMetal')
def chair(m,x,y,z,angle=0,tone='sand'):
    # Seat coordinates rotate about vertical: local front +Z.
    def p(a,b,c): return (x+a*math.cos(angle)+c*math.sin(angle),y+b,z-a*math.sin(angle)+c*math.cos(angle))
    B(m,p(0,.45,0),(.5,.12,.5),tone)
    # Rod frame makes orientation legible without inflated furniture.
    for a in [-.2,.2]:
        for c in [-.2,.2]: R(m,p(a,0,c),p(a,.43,c),.025,'walnut')
        R(m,p(a,.45,-.21),p(a,1,-.21),.025,'walnut')
    R(m,p(-.22,.9,-.21),p(.22,.9,-.21),.055,tone)
def table(m,x,y,z,w=2,d=1):
    B(m,(x,y+.76,z),(w,.08,d),'timberLight')
    for a in [-w*.4,w*.4]:
        for b in [-d*.35,d*.35]:B(m,(x+a,y+.36,z+b),(.07,.72,.07),'walnut',omit=('top','bottom'))
def window(m,g,x0,x1,z,y0,y1):
    # Deep frame and glass are actual apertures, not an opaque decal.
    frame(m,x0,x1,-z,y0,y1,'rowTrim',.07)
    F(g,[(x0+.07,y0+.07,z-.03),(x1-.07,y0+.07,z-.03),(x1-.07,y1-.07,z-.03),(x0+.07,y1-.07,z-.03)],'glass')
    mid = (x0 + x1) / 2
    B(m,(mid,(y0+y1)/2,z-.04),(.055,y1-y0-.17,.07),'rowMetal',omit=("bottom","top"))
    for x_left, x_right in ((x0+.085, mid-.0275), (mid+.0275, x1-.085)):
        B(m,((x_left+x_right)/2,y0+.9,z-.045),(x_right-x_left,.045,.06),
          'rowMetal',omit=("west","east"))
    B(m,((x0+x1)/2,y0-.04,z+.035),(x1-x0+.22,.09,.20),'rowTrim')
def curtain(mesh, x0, x1, y0, y1, z, tone, folds=4):
    """A hung panel with folded edges and a softly gathered lower hem."""
    steps = folds * 2
    points = []
    for i in range(steps + 1):
        t = i / steps
        x = x0 + (x1 - x0) * t
        fold = .026 if i % 2 else -.021
        points.append(((x, y1, z + fold), (x + .035 * (t - .5), y0 + .012 * (i % 2), z + fold * 1.45)))
    light = color(tone)
    shade = tuple(channel * .82 for channel in light[:3]) + (1,)
    for i in range(steps):
        top, hem = points[i]
        next_top, next_hem = points[i + 1]
        F(mesh, [hem, next_hem, next_top, top], light if i % 2 == 0 else shade)
    B(mesh,((x0 + x1) / 2,y1 + .014,z),(x1-x0+.055,.024,.028),'rowMetal')


def furnish_rowhouse(mesh, index, width, bayx):
    room_tones = ('roomOchre','roomRose','roomSage')
    cloth = 'roomLinen' if index % 3 else 'roomCurtain'
    floors = (1.02, 3.68, 6.34)
    for level, (floor, ceiling) in enumerate(zip(floors, (3.50, 6.16, 8.88))):
        room = room_tones[(index + level) % len(room_tones)]
        # Each front room ends at a real full-height partition 2.2m behind
        # the windows. The side walls and slab underside provide the returns.
        B(mesh,(0,(floor+ceiling)/2,3.51),(width-.43,ceiling-floor,.13),
          room,omit=('top','bottom'))
        if level == 0:
            if index in WORKSHOP_ANNEXES:
                continue
            if index % 2:
                curtain(mesh,bayx-1.43,bayx-.83,floor+.55,floor+2.27,5.60,cloth,3)
            else:
                curtain(mesh,bayx+.88,bayx+1.43,floor+.53,floor+2.27,5.60,cloth,3)
            x = bayx + (.38 if index % 2 else -.38)
            if index == 5:
                # A worktable and angled task lamp are visible from the street.
                B(mesh,(x,floor+.91,4.92),(1.66,.09,.67),'walnut')
                for xx in [x-.69,x+.69]:
                    B(mesh,(xx,floor+.43,4.92),(.075,.86,.56),'districtSteel',omit=('bottom',))
                B(mesh,(x-.23,floor+.98,5.0),(.54,.035,.37),'roomLinen')
                R(mesh,(x+.48,floor+.96,4.72),(x+.34,floor+1.55,4.81),.033,'districtCopper',6)
                B(mesh,(x+.31,floor+1.54,4.92),(.26,.10,.31),'districtCeramic')
                # The parts shelf hangs from the back wall, outside the
                # task-lamp pool. Small tins and rolled fabric make it legible.
                B(mesh,(x+.38,floor+1.33,3.70),(1.12,.07,.27),'walnut')
                for offset, height, tone in [(-.37,.18,'districtZinc'),(-.14,.24,'workshopCopper'),(.18,.13,'roomLinen')]:
                    B(mesh,(x+.38+offset,floor+1.365+height/2,3.73),(.16,height,.17),tone,omit=('bottom',))
                B(mesh,(x-.38,floor+.989,4.68),(.20,.064,.12),'districtSteel',omit=('bottom',))

            else:
                # A bench facing the bay, set back beyond the curtain line.
                fabric = 'roomUpholstery' if index % 3 else 'roomBlue'
                B(mesh,(x,floor+.22,4.91),(1.48,.44,.55),fabric,omit=('bottom',))
                B(mesh,(x,floor+.67,4.67),(1.48,.63,.17),fabric)
                B(mesh,(x,floor+.505,5.00),(1.34,.13,.49),'roomLinen',omit=('bottom','north'))
            # Slim console with an unlit shade gives the room a second depth.
            side = bayx + (-.86 if index % 2 else .86)
            B(mesh,(side,floor+.36,4.03),(.44,.72,.30),'walnut',omit=('bottom',))
            B(mesh,(side,floor+.90,4.03),(.036,.36,.036),'bronze')
            B(mesh,(side,floor+1.13,4.03),(.28,.21,.25),'roomLinen')
        elif index==5 and level==1:
            # The raised live/work bay has its own seated work ledge.
            # Keep the full sightline from the upper copper sash to the room.
            B(mesh,(-.62,floor+.82,5.10),(2.32,.085,.51),"walnut")
            for x in (-1.61,.41):
                B(mesh,(x,floor+.39,5.10),(.086,.78,.42),"workshopPatina",omit=("bottom",))
            B(mesh,(-1.08,floor+.886,5.22),(.67,.035,.31),"roomLinen")
            R(mesh,(.16,floor+.86,4.98),(.25,floor+1.36,5.05),.026,"bronze",4)
            B(mesh,(.17,floor+1.37,5.16),(.32,.075,.24),"workshopCopper")
        elif index==7:
            # Furniture belongs to the room behind the deep terrace glazing.
            # The worker looks toward the bay from a desk set off the door line.
            if level==1:
                table(mesh,1.85,floor,4.91,1.55,.61)
                chair(mesh,1.74,floor,4.14,0,'roomSage')
                B(mesh,(2.07,floor+.819,4.98),(.44,.038,.29),'roomLinen',omit=('bottom',))
            else:
                B(mesh,(1.78,floor+.23,4.64),(2.10,.46,.66),'timber',omit=('bottom',))
                B(mesh,(1.78,floor+.52,4.68),(2.02,.12,.56),'roomLinen',omit=('bottom',))
                B(mesh,(1.78,floor+.65,4.33),(2.09,.38,.12),'roomSage',omit=('bottom',))
        elif index==6 and level==1:
            # The machine-shop landing uses a fitted service bench rather
            # than the house kit's full-length domestic curtain.
            B(mesh,(-1.60,floor+.43,4.91),(1.32,.86,.58),"districtSteel",omit=("bottom",))
            B(mesh,(-1.60,floor+.89,4.91),(1.43,.06,.69),"districtZinc",omit=("bottom",))
            for x in (-1.93,-1.58,-1.23):
                B(mesh,(x,floor+.62,5.212),(.282,.026,.048),"districtCopper")
        else:
            span = .45 + ((index + level * 2) % 4) * .13
            left = (index + level) % 2
            edges = (-1.57,-1.57+span) if left else (1.57-span,1.57)
            curtain(mesh,*edges,floor+.24,floor+2.35,5.60,cloth)
            if (index + level) % 3 == 0:
                opposite = (1.20,1.57) if left else (-1.57,-1.20)
                curtain(mesh,*opposite,floor+.23,floor+2.35,5.60,'roomCurtain',3)
            B(mesh,((.62 if left else -.62),floor+.47,3.86),
              (1.20,.94,.47),'roomFloor',omit=('bottom',))
    clear_width = width / 2 - .24
    if index not in (1,2,3,4,6,7,8):
        F(mesh,[(-clear_width,8.88,5.755),(clear_width,8.88,5.755),
                (clear_width,8.88,3.575),(-clear_width,8.88,3.575)],'roomCeiling')
    if index not in (1,2,3,4,6,7,8,10,11,15):
        # An attic dormer reads as a lined loft rather than a light card.
        B(mesh,(0,11.08,4.92),(1.24,1.66,.11),room_tones[index % 3])



def harbour_lightwell(shell, glass, width, eave):
    """A high, harbour-facing light brings daylight into the east studio's upper floor."""
    left,right,back,front=-3.30,3.38,-3.62,1.67
    half=width/2+.10
    ring=outside_stair_aperture((-half,half,-6.11,6.11),(left,right,back,front))
    for x0,x1,z0,z1 in ring:
        B(shell,((x0+x1)/2,eave,(z0+z1)/2),(x1-x0,.22,z1-z0),'wharfBasalt',
          omit=('east','west','north','south'),face_tones={'bottom':'timberLight','top':'wharfZinc'})
    # Close the outer roof fascia and the reveals along the open lightwell.
    for xa,xb,za,zb in ((-half,half,-6.11,6.11),(left,right,back,front)):
        loop=[(xa,za),(xa,zb),(xb,zb),(xb,za)]
        for (x,z),(u,v) in zip(loop,loop[1:]+loop[:1]):
            F(shell,[(x,eave-.11,z),(u,eave-.11,v),(u,eave+.11,v),(x,eave+.11,z)],'wharfBasalt')
    low,high=9.79,12.04
    for x in (left,right):
        F(shell,[(x,eave+.11,back),(x,eave+.11,front),
                 (x,high-.14,front),(x,low-.14,back)],'quayStone')
    F(shell,[(left,eave+.11,back),(right,eave+.11,back),
             (right,low-.14,back),(left,low-.14,back)],'wharfBasalt')
    # Five clear lights are framed on both sides of the sill. The projecting
    # front eave shades the studio while leaving a full opening underneath.
    sill=eave+.28
    span=(right-left)/5
    for n in range(5):
        x=left+n*span
        F(glass,[(x,sill,front),(x+span,sill,front),(x+span,high-.14,front),(x,high-.14,front)],'glass')
    for n in range(6):
        x=left+n*span
        B(shell,(x,(sill+high-.14)/2,front+.028),(.083,high-.14-sill,.14),'districtZinc',omit=('top','bottom'))
    B(shell,((left+right)/2,(sill+eave+.11)/2,front),(right-left+.12,sill-eave-.11,.24),
      'wharfBasalt',omit=('bottom',))
    fall=(high-low)/(front-back)
    folded_plate(shell,[(left-.29,low-fall*.22,back-.22),(left-.29,high+fall*.63,front+.63),
                        (right+.29,high+fall*.63,front+.63),(right+.29,low-fall*.22,back-.22)],
                 .14,'wharfZinc','quayLimestone')


def folded_plate(mesh, top, thickness, tone, edge):
    F(mesh,list(reversed(top)),tone)
    bottom=[(x,y-thickness,z) for x,y,z in top]
    F(mesh,bottom,'rowSoffit')
    for side in range(len(top)):
        next_side=(side+1)%len(top)
        F(mesh,[top[next_side],bottom[next_side],bottom[side],top[side]],edge)


def sail_loft(mesh, glass, width):
    """A span for cutting full sail panels, lit through the curved cable-facing end."""
    edge = width / 2
    # A shallow circular segment, not a semicircle: the loft fits under the cable.
    radius, span, crown = 7.35, 6.11, 13.00
    def height(z):
        return crown - radius + math.sqrt(radius * radius - z * z)
    cuts = [span * (i / 6 - 1) for i in range(13)]
    west, east = -edge - .14, edge + .14
    sill = 9.53
    for a,b in zip(cuts,cuts[1:]):
        ya,yb = height(a),height(b)
        top = [(west,ya,a),(west,yb,b),(east,yb,b),(east,ya,a)]
        F(mesh,list(reversed(top)),'wharfZinc')
        F(mesh,[(x,y-.15,z) for x,y,z in top],'timberLight')
        # Deep exposed fascia on the two arched ends. Both glazed ends
        # have a continuous sill and enclosing ribs instead of opaque gables.
        for side in (-1,1):
            x = east if side == 1 else west
            fascia = [(x,ya,a),(x,yb,b),(x,yb-.18,b),(x,ya-.18,a)]
            pane = [(side*(edge-.073),sill,a),(side*(edge-.073),sill,b),
                    (side*(edge-.073),yb-.18,b),(side*(edge-.073),ya-.18,a)]
            F(mesh,fascia if side == -1 else list(reversed(fascia)),'districtCopper')
            F(glass,pane if side == 1 else list(reversed(pane)),'glass')
    for side in (-1,1):
        x = side*(edge-.036)
        B(mesh,(x,9.242,0),(.123,.52,12.0),'districtSteel')
        B(mesh,(x,9.52,0),(.19,.093,12.12),'workshopCopper')
        for z in cuts[1:-1:2]:
            R(mesh,(x,9.56,z),(x,height(z)-.16,z),.055,'workshopCopper',6)
        # The sail plan table and knee braces sit behind the glazing.
        for z in [-4.06, 4.06]:
            R(mesh,(side*(edge-.24),9.60,z),(side*(edge-.24),11.42,z*.66),
              .075,'timberLight',6)
    for z in (-6.0,6.0):
        head = height(z)-.13
        B(mesh,(0,(9.0+head)/2,z),(width-.10,head-9.0,.16),'districtSteel')
        B(mesh,(0,9.54,z),(width+.30,.16,.26),'workshopCopper')
    # Rolled standing seams follow the barrel across its span on three bays.
    for x in [-2.45,0,2.45]:
        for a,b in zip(cuts,cuts[1:]):
            R(mesh,(x,height(a)+.032,a),(x,height(b)+.032,b),.038,'wharfBasalt',4)
    B(mesh,(0,8.99,0),(width-.30,.14,11.70),'oakFloor')
    B(mesh,(-1.06,9.98,-.15),(2.05,.13,4.32),'timberLight')
    for z in (-1.81,1.51):
        B(mesh,(-1.06,9.48,z),(1.66,.88,.12),'timber')
    R(mesh,(-1.84,10.23,.87),(-.23,10.23,.87),.181,'roomLinen',10)


def drying_terrace(mesh, width):
    """Laundry for the upstairs flats, with a leeward drying court beside the vent room."""
    edge = width/2
    B(mesh,(0,9.13,0),(width+.18,.30,12.14),'wharfAsh',
      face_tones={'top':'districtZinc','bottom':'rowSoffit'})
    # The taller insulated boiler spine drops toward the open terrace.
    lo,hi = -edge+.15,edge-.68
    back,front = -5.74,-.85
    low,high = 11.30,13.26
    F(mesh,[(lo,9.28,back),(hi,9.28,back),(hi,high,back),(lo,high,back)],'wharfAsh')
    F(mesh,[(lo,9.28,front),(lo,low,front),(hi,low,front),(hi,9.28,front)],'wharfAsh')
    F(mesh,[(hi,9.28,back),(hi,9.28,front),(hi,low,front),(hi,high,back)],'districtSteel')
    # The cable faces the west wall. A recessed bank of real vent blades
    # passes through its thick brick cheek, under the raking copper roof.
    zs,zf = -5.12,-1.48
    def roof_y(z):
        return high+(low-high)*(z-back)/(front-back)
    west = [(lo,9.28,back),(lo,high,back),(lo,roof_y(zs),zs),(lo,9.28,zs)]
    east = [(lo,9.28,zf),(lo,roof_y(zf),zf),(lo,low,front),(lo,9.28,front)]
    F(mesh,west,'wharfAsh')
    F(mesh,east,'wharfAsh')
    F(mesh,[(lo,9.28,zs),(lo,10.06,zs),(lo,10.06,zf),(lo,9.28,zf)],'wharfAsh')
    F(mesh,[(lo,11.11,zs),(lo,roof_y(zs),zs),(lo,roof_y(zf),zf),(lo,11.11,zf)],'wharfAsh')
    B(mesh,(lo+.24,10.58,(zs+zf)/2),(.12,1.09,zf-zs+.04),'districtCeramic')
    for y in [10.19,10.45,10.71,10.97]:
        F(mesh,[(lo-.07,y,zs),(lo+.12,y+.12,zs),(lo+.12,y+.12,zf),(lo-.07,y,zf)],'districtZinc')
    folded_plate(mesh,[(lo-.15,high+.07,back-.16),(lo-.15,low+.07,front+.13),
                       (hi+.16,low+.07,front+.13),(hi+.16,high+.07,back-.16)],
                 .13,'wharfZinc','districtSteel')
    # An exterior door leads onto the roof. The parapet breaks the wind
    # at sitting height; the slim safety rail remains above its coping.
    B(mesh,(-1.53,10.29,front+.042),(1.08,2.02,.075),'districtBrick',omit=('bottom',))
    B(mesh,(-1.19,10.25,front+.105),(.04,.19,.065),'bronze')
    for x in [-edge+.13,edge-.13]:
        B(mesh,(x,9.60,2.53),(.23,.64,6.65),'wharfAsh',omit=('bottom',))
        B(mesh,(x,9.95,2.53),(.29,.065,6.70),'districtZinc')
        for z in [-.59,2.51,5.64]:
            R(mesh,(x,9.98,z),(x,10.41,z),.029,'districtSteel',6)
        R(mesh,(x,10.43,-.68),(x,10.43,5.75),.036,'districtSteel',6)
    B(mesh,(0,9.62,5.89),(width-.49,.68,.235),'wharfAsh',omit=('bottom',))
    B(mesh,(0,10.00,5.89),(width-.37,.068,.295),'districtZinc')
    R(mesh,(-edge+.13,10.43,5.74),(edge-.13,10.43,5.74),.036,'districtSteel',6)
    for x in [-2.9,2.73]:
        R(mesh,(x,9.27,2.98),(x,11.45,2.98),.048,'districtSteel',6)
    R(mesh,(-2.9,11.43,2.98),(2.73,11.43,2.98),.024,'bronze',6)
    for x,span,drop,tone in [(-2.48,1.89,1.17,'roomLinen'),(-.20,1.56,.90,'roomBlue')]:
        for i in range(5):
            a,b=x+span*i/5,x+span*(i+1)/5
            za,zb=3.12+.07*(i%2),3.12+.07*((i+1)%2)
            F(mesh,[(a,11.43,2.98),(b,11.43,2.98),(b+.08,11.43-drop,zb),
                    (a+.08,11.43-drop,za)],tone)


def workshop_roof(mesh, glass, width, eave):
    # A full-depth sawtooth section replaces the gable, with the high west
    # span lighting the loft and a lower east span draining toward the alley.
    west,east=-width/2,width/2
    step=1.12
    loft_sill,loft_head=11.10,12.69
    for left,right,low,high in [(west,step,13.16,14.38),(step,east,10.36,11.03)]:
        is_loft=left==west
        head=loft_head if is_loft else 10.15
        opening=[(-3.64,.34,loft_sill,loft_head-.18)] if is_loft else []
        for side in [-1,1]:
            wall(mesh,(left,right,eave,head),(0,-side*5.88,0),(1,0,0),(0,-side,0),
                 opening if side==1 else [],'workshopPaint',.24,joined=(0,1,2,3),interior='roomSage')
            header=[(left,head,side*6),(right,head,side*6),
                    (right,low,side*6),(left,high,side*6)]
            F(mesh,list(reversed(header)) if side==1 else header,'districtSteel')
        # The high and low wall skins share the roof endpoints. Only the
        # raised height needs a riser between spans.
        if is_loft:
            F(mesh,[(west,eave,6),(west,eave,-6),(west,high,-6),(west,high,6)],'workshopPaint')
            F(mesh,[(step,11.03,-6),(step,11.03,6),(step,low,6),(step,low,-6)],'districtSteel')
        else:
            F(mesh,[(east,eave,-6),(east,eave,6),(east,low,6),(east,low,-6)],'workshopPaint')
        lx=left-.18 if is_loft else left+.006
        rx=right+.15 if is_loft else right+.18
        def top(x):
            return high+(low-high)*(x-left)/(right-left)
        folded_plate(mesh,[(lx,top(lx)+.15,-6.24),(lx,top(lx)+.15,6.24),
                           (rx,top(rx)+.15,6.24),(rx,top(rx)+.15,-6.24)],
                     .15,'districtZinc','workshopPatina')
        for j in range(1,8 if is_loft else 5):
            x=left+j*(right-left)/(8 if is_loft else 5)
            R(mesh,(x,top(x)+.165,-6.15),(x,top(x)+.165,6.15),.016,'workshopPatina',4)
    x0,x1=-3.64,.34
    head=loft_head-.18
    frame(mesh,x0,x1,-6.016,loft_sill,head,'workshopPatina',.075)
    F(glass,[(x0+.071,loft_sill+.071,5.945),(x1-.071,loft_sill+.071,5.945),
             (x1-.071,head-.071,5.945),(x0+.071,head-.071,5.945)],'glass')
    for j in range(1,4):
        x=x0+(x1-x0)*j/4
        B(mesh,(x,(loft_sill+head)/2,5.972),(.066,head-loft_sill-.14,.076),'workshopPatina')
    B(mesh,(-1.65,loft_sill-.066,6.032),(4.19,.11,.175),'workshopPatina')
    F(mesh,[(west+.3,10.89,3.8),(step-.12,10.89,3.8),
            (step-.12,12.53,3.8),(west+.3,12.53,3.8)],'roomSage')


def workshop_hood(mesh, bayx):
    # An eave with a folded drip edge and triangulated wall brackets.
    left,right=bayx-1.83,bayx+1.83
    folded_plate(mesh,[(left,3.65,6.026),(left+.14,3.29,7.40),
                       (right-.14,3.29,7.40),(right,3.65,6.026)],
                 .082,'workshopCopper','workshopPatina')
    for dx in [-1.15,-.57,0,.57,1.15]:
        x=bayx+dx
        R(mesh,(x,3.667,6.05),(x,3.31,7.36),.024,'workshopPatina',4)
    for x in [left+.13,right-.13]:
        B(mesh,(x,3.18,6.024),(.105,.66,.085),'districtSteel')
        R(mesh,(x,2.92,6.07),(x,3.192,7.31),.043,'districtSteel',6)
        R(mesh,(x,3.56,6.07),(x,3.192,7.31),.033,'workshopPatina',6)
    # Two low-output fittings sit behind the drip fold, aimed at the display.
    for x in [bayx-.78,bayx+.78]:
        R(mesh,(x-.17,3.243,7.15),(x+.17,3.243,7.15),.027,'districtSignal',6)


def transit_exchange(mesh, glass, width, eave):
    """Waterfront cable switching house within the original rear parcel."""
    # The original lower building and stairs are retained. Buttresses
    # carry the solid switch gallery and wrap into a shallow cornice.
    B(mesh,(0,9.12,0),(width, .24,11.76),'wharfAsh')
    gallery=(-4.2,4.2,9.24,13.46)
    windows=[(x-.48,x+.48,11.2,12.59) for x in (-3.28,-1.68,0,1.68,3.28)]
    wall(mesh,gallery,(0,-5.19,0),(1,0,0),(0,-1,0),windows,'wharfAsh',.28,
         joined=(0,1,2,3),interior='exchangeBody')
    wall(mesh,gallery,(0,5.12,0),(1,0,0),(0,1,0),[],'exchangeBody',.24,
         joined=(0,1,2,3),interior='wharfAsh')
    for side in [-1,1]:
        wall(mesh,(-5.12,5.19,9.24,13.46),(side*4.08,0,0),(0,1,0),(side,0,0),
             [(-1.25,1.25,10.92,12.63)],'exchangeBody',.24,joined=(0,1,2,3),
             interior='wharfAsh')
        x=side*4.189
        pane=[(x,10.94,-1.23),(x,12.61,-1.23),(x,12.61,1.23),(x,10.94,1.23)]
        F(glass,pane if side>0 else pane[::-1],'glass')
        B(mesh,(side*4.01,11.86,0),(.025,1.47,2.33),'exchangeAmber')
        for z in (-.61,0,.61):B(mesh,(side*4.24,11.78,z),(.069,1.69,.055),'districtSteel')
        B(mesh,(side*4.23,10.91,0),(.22,.095,2.63),'exchangeCornice')
    for left,right,bottom,top in windows:
        x=(left+right)/2
        F(glass,[(left+.013,bottom+.012,5.20),(right-.013,bottom+.012,5.20),
                 (right-.013,top-.016,5.20),(left+.013,top-.016,5.20)],'glass')
        B(mesh,(x,(bottom+top)/2,5.038),(right-left-.058,top-bottom-.067,.033),'exchangeAmber')
        for s in (-1,1):
            B(mesh,(x+s*.478,11.89,5.37),(.053,1.43,.124),'districtSteel')
        B(mesh,(x,11.17,5.374),(1.10,.084,.202),'exchangeCornice')

    # Three horizontal datums wrap the building with crisp metal edges.
    for y,span in [(10.36,(8.54,.15,10.76)),(12.92,(8.56,.18,10.69)),
                   (13.46,(8.87,.17,10.98))]:
        B(mesh,(0,y,0),span,'quayStone')
    for x in (-4.05,-2.49,2.48,4.05):
        B(mesh,(x,11.30,5.399),(.194,4.01,.218),'districtSteel')
    R(mesh,(-4.21,13.415,5.534),(4.21,13.415,5.534),.039,'districtSignal',8)
    for x in [-3.63,2.82,3.62]:
        # Amber lens and smaller cyan line belong to real marker housings.
        B(mesh,(x,13.17,5.526),(.49,.289,.155),'districtSteel')
        B(mesh,(x,13.17,5.614),(.32,.105,.044),'exchangeAmber')

    # The stepped clock housing projects from the crown, while a receding
    # zinc octagon and low service cupola keep the mass off the lot edges.
    x,y,z=EXCHANGE_CLOCK
    box_rings=[
        (13.51,2.27,2.20,1.08),(14.18,2.25,2.17,1.30),
        (18.31,2.19,2.12,1.30),(18.43,2.37,2.27,1.30),
        (18.84,1.83,1.95,1.18),(19.12,1.47,1.74,1.08),
    ]
    rows=[]
    for height,hx,hz,cz in box_rings:
        corner=.34
        rows.append([(x+dx,height,cz+dz)
                     for dx,dz in [(-hx+corner,-hz), (hx-corner,-hz), (hx,-hz+corner),
                                    (hx,hz-corner),(hx-corner,hz),(-hx+corner,hz),
                                    (-hx,hz-corner),(-hx,-hz+corner)]])
    # The canopy face above the clock is brought toward the viewer by an
    # open bracket frame, giving the dial its own daylight shadow break.
    for index,(a,b) in enumerate(zip(rows,rows[1:])):
        for j in range(8):
            k=(j+1)%8
            tone=['exchangeBody','wharfBasalt','wharfZinc','districtZinc','districtSteel'][index]
            F(mesh,[a[j],a[k],b[k],b[j]],tone)
    F(mesh,rows[-1],'districtZinc')
    G(mesh,[(x-1.63,15.47,5.25),(x+1.63,15.47,5.25),
            (x+1.63,18.42,5.25),(x-1.63,18.42,5.25)],'exchangeBody',depth=1.86)
    for sign in (-1,1):
        xx=x+sign*1.53
        B(mesh,(xx,16.63,4.98),(.187,2.8,.66),'exchangeCornice')
        B(mesh,(xx,15.47,5.08),(.36,.24,.48),'districtSteel')
    B(mesh,(x,18.45,4.84),(3.53,.16,1.30),'exchangeCornice')
    B(mesh,(x,18.563,4.60),(3.16,.08,1.0),'districtSteel')
    # The emissive pigment lies only on the fixed porcelain dial. The
    # actual hour and minute hands mount immediately forward in runtime.
    rings=[[(x+r*math.sin(i*math.tau/28),y+r*math.cos(i*math.tau/28),depth)
            for i in range(28)]
           for depth,r in [(5.22,1.327),(5.333,1.327),(5.351,1.266),(5.365,1.195)]]
    for earlier,later,tone in zip(rings,rings[1:],['districtSteel','exchangeCornice','exchangeCornice']):
        for i in range(len(earlier)):
            j=(i+1)%len(earlier)
            F(mesh,[earlier[j],earlier[i],later[i],later[j]],tone)
    F(mesh,rings[-1],'exchangeDial')
    for tick in range(12):
        a=tick*math.tau/12
        lo=1.00 if tick%3 else .86
        hi=1.11
        thickness=.036 if tick%3 else .058
        def mark(r,s):
            return (x+r*math.sin(a)+s*math.cos(a),y+r*math.cos(a)-s*math.sin(a),5.385)
        F(mesh,[mark(lo,thickness),mark(hi,thickness),mark(hi,-thickness),mark(lo,-thickness)],'exchangeInk')
    R(mesh,(x,y,5.336),(x,y,5.408),.079,'exchangeInk',10)


# Roofs face the harbor. Continuous ridge plates and the service block behind
# them keep the openings legible as part of each building, even from the ferry.
CIVIC_ROOFS = {
    3: ('districtZinc', 'districtSteel', [(-1,9.44),(-1,12.34),(-.52,12.34),(.14,10.36),(1,10.36),(1,9.12)]),
    4: ('districtBrick', 'districtCopper', [(-1,9.35),(-.58,9.35),(-.58,11.96),(-.18,13.68),(.41,13.68),(.78,11.91),(1,11.91),(1,9.50)]),
    6: ('districtSteel', 'districtCopper', [(-1,10.72),(-.39,11.26),(-.39,12.42),(.59,12.42),(1,11.20)]),
    7: ('districtBrick', 'districtZinc', [(-1,9.52),(-.65,9.52),(-.65,11.20),(-.20,11.20),(-.20,12.79),(.44,12.79),(.81,11.37),(1,11.37)]),
    8: ('districtCeramic', 'districtSteel', [(-1,10.0),(-.66,10.0),(-.34,12.11),(.34,12.11),(.69,10.0),(1,10.0)]),
}


def civic_roof(mesh, index, width):
    wall_tone, edge_tone, profile = CIVIC_ROOFS[index]
    z0,z1=-5.88,6.07
    roof=[(x*(width/2-.04),y) for x,y in profile]
    # Front and rear walls share the same profile. The roof edge rises at
    # the steps and stays connected across the full depth.
    for side, (x,y) in enumerate((roof[0],roof[-1])):
        end=[(x,8.97,z1),(x,8.97,z0),(x,y,z0),(x,y,z1)]
        F(mesh,list(reversed(end)) if side else end,wall_tone)
    for a,b in zip(roof,roof[1:]):
        left,high=a
        right,low=b
        if right-left<.005:
            F(mesh,[(left,high,z1),(left,high,z0),(right,low,z0),(right,low,z1)],
              wall_tone)
            continue
        front=[(left,8.97,z1),(right,8.97,z1),(right,low,z1),(left,high,z1)]
        F(mesh,list(reversed(front)),wall_tone)
        F(mesh,[(x,y,z0) for x,y,_ in front],wall_tone)
        folded_plate(mesh,[(left-.025,high+.092,z0-.16),(left-.025,high+.092,z1+.14),
                           (right+.025,low+.092,z1+.14),(right+.025,low+.092,z0-.16)],
                     .098,edge_tone,'districtSteel')
    # Recessed shadow around the projecting clerestory, with a folding brow
    # and its structural sill. Dark service ceramics mark the same datum on
    # the shore-facing side of all five working buildings.
    centers={3:-width*.27,4:-.05,6:.53,7:width*.10,8:0}
    xc=centers[index]
    y={3:10.3,4:11.54,6:10.64,7:11.16,8:10.17}[index]
    span={3:2.10,4:3.30,6:4.0,7:2.44,8:3.06}[index]
    B(mesh,(xc,y+.51,6.109),(span+.15,1.19,.066),'districtSteel')
    for m in range(3):
        x=xc+span*((m+.5)/3-.5)
        B(mesh,(x,y+.51,6.157),(span/3-.071,.88,.054),'exchangeAmber' if index in (4,7) else 'districtCeramic')
    folded_plate(mesh,[(xc-span/2-.16,y+1.24,6.091),(xc-span/2-.10,y+1.13,6.51),
                       (xc+span/2+.10,y+1.13,6.51),(xc+span/2+.16,y+1.24,6.091)],
                 .058,edge_tone,'districtSteel')
    B(mesh,(xc,y-.072,6.16),(span+.28,.099,.28),edge_tone)
    for x in [xc-span*.40,xc+span*.40]:
        B(mesh,(x,y-.155,6.258),(.08,.115,.068),'districtSteel')
    R(mesh,(xc-span*.44,y-.193,6.271),(xc+span*.44,y-.193,6.271),.028,'districtSignal',6)
    if index == 6:
        # Low steel duct frame tied into the stepped upper plate and paired
        # exhausts over the mechanical shop's upper span.
        for x,cap in [(-.55,14.33),(.28,14.70),(1.16,14.03)]:
            R(mesh,(x,12.32,2.1),(x,cap-.13,2.1),.128,'districtCopper',6)
            R(mesh,(x,cap-.15,2.1),(x,cap,2.1),.21,'districtSteel',6)
    if index == 7:
        # Radio patch on a triangulated rooftop mount, visible as a thin
        # industrial break in the silhouette rather than a rooftop banner.
        R(mesh,(.46,12.63,-.9),(.46,14.32,-.9),.051,'districtSteel',6)
        for x in [-.21,1.18]:
            R(mesh,(x,12.69,-.96),(.46,13.53,-.9),.037,'districtSteel',4)
        B(mesh,(.46,13.89,-.87),(.59,.593,.097),'districtZinc')


def signal_office_hood(mesh, bayx, doorx):
    # The signal office has shallow balconies and a separate folded shop hood.
    left,right=bayx-1.79,bayx+1.79
    z,head=7.30,3.37
    folded_plate(mesh,[(left,3.49,6.032),(left+.12,head,z),
                       (right-.12,head+.05,z),(right,3.49,6.032)],
                 .097,'districtCopper','districtSteel')
    for x in [left+.24,right-.25]:
        R(mesh,(x,2.98,6.08),(x,head-.084,z-.135),.039,'districtSteel',6)
    R(mesh,(left+.43,head-.111,z-.07),(right-.35,head-.071,z-.07),.032,'exchangeAmber',6)
    # The door itself stays fully exposed and gains its own compact brass
    # transom housing. Its underside light is contained in a real jamb.
    B(mesh,(doorx,3.65,6.12),(1.29,.104,.29),'districtSteel')
    R(mesh,(doorx-.46,3.59,6.269),(doorx+.46,3.59,6.269),.029,'districtSignal',6)


WORKSHOP_ANNEXES = {4: (4.13,8.38,'districtCopper'), 6: (4.07,8.46,'districtSteel'),
                    7: (4.17,8.18,'districtZinc')}


def annex_limits(index):
    edge, z, _ = WORKSHOP_ANNEXES[index]
    bounds = (-.87, edge) if index % 2 == 0 else (-edge, .84)
    return bounds[0], bounds[1], z


def annex_lamp(index):
    lo,hi,_=annex_limits(index)
    return ((lo+hi)*.5+(.48 if index==6 else -.38),2.86,6.67)


PHOTO_PRINT = (1.57, 1.2494, 8.5657)
PHOTO_WORKER = (1.25, 1.020, 6.25)
PHOTO_WORKING_PROOF = (1.24, 1.959, 6.90)
PHOTO_HATCH = (.17, 2.57, 1.515, 2.73)
PHOTO_APRON = (1.57, 2.623, 37.70, 39.80, 1.60)


def photo_blade(mesh, edge):
    # A folded enamel plate projects from the outer shop jamb. Its canted
    # face stays visible from the street and the side of the ferry approach.
    angle=math.radians(28)
    def point(x,y,z):
        return (3.42+x*math.cos(angle)+z*math.sin(angle), 2.78+y,
                8.51-x*math.sin(angle)+z*math.cos(angle))
    shape=[(-.26,-.59),(.21,-.59),(.28,-.50),(.28,.49),
           (.21,.59),(-.26,.59),(-.31,.50),(-.31,-.49)]
    faces=[[point(x,y,z) for x,y in shape] for z in [-.042,.042]]
    F(mesh,faces[0],'districtSteel')
    F(mesh,list(reversed(faces[1])),'navy')
    aperture=[point(.073*math.sin(i*math.tau/12),.51+.061*math.cos(i*math.tau/12),.048) for i in range(12)]
    F(mesh,aperture,'exchangeAmber')
    for i in range(len(shape)):
        j=(i+1)%len(shape)
        F(mesh,[faces[0][i],faces[0][j],faces[1][j],faces[1][i]],edge)
    B(mesh,(3.39,3.08,8.409),(.118,.086,.27),'districtSteel')
    # Five hand-plotted enamel characters. Broad flat strokes stay crisp and
    # create no second sign material or distant texture fetch.
    letters=[
        ((0,0,0,1),(0,1,1,1),(1,1,1,.55),(0,.55,1,.55)),
        ((0,0,0,1),(1,0,1,1),(0,.5,1,.5)),
        ((0,0,0,1),(0,1,1,1),(1,1,1,0),(1,0,0,0)),
        ((0,1,1,1),(.5,0,.5,1)),
        ((0,0,0,1),(0,1,1,1),(1,1,1,0),(1,0,0,0)),
    ]
    for i,lines in enumerate(letters):
        yy=.315-i*.191
        for x0,y0,x1,y1 in lines:
            x0,x1=(x0-.5)*.14,(x1-.5)*.14
            y0,y1=yy+y0*.113,yy+y1*.113
            size=math.hypot(x1-x0,y1-y0)
            dx,dy=(y1-y0)*.012/size,(x1-x0)*.012/size
            F(mesh,[point(x0+dx,y0-dy,.046),point(x0-dx,y0+dy,.046),
                    point(x1-dx,y1+dy,.046),point(x1+dx,y1-dy,.046)],'cream')


def photo_pickup(mesh):
    # The public proof mounts to a shallow slanted backing, below the hatch
    # and separate from the interior table where the maker works.
    x,y,z=PHOTO_PRINT
    angle=math.radians(55)
    up=(0,math.cos(angle),-math.sin(angle))
    def p(side,rise):
        return (x+side,y+rise*up[1],z+rise*up[2])
    folded_plate(mesh,[p(-.22,-.117),p(.22,-.117),p(.22,.117),p(-.22,.117)],
                 .047,'walnut','exchangeCornice')
    B(mesh,(x,1.123,8.459),(.32,.08,.19),'districtSteel')
    # Set the print backing and its brackets on distinct clamping planes.
    B(mesh,(x,1.17,8.517),(.34,.07,.15),'districtCopper')


def photo_lab_interior(mesh, benchx):
    # A darkroom pass bench stands on a recessed kickplate. Drawers face
    # the window; a rear overhang keeps the operator's hands and legs clear.
    B(mesh,(benchx,1.46,6.875),(2.045,.82,.47),'districtCeramic')
    B(mesh,(benchx,1.067,6.863),(1.90,.092,.42),'districtSteel')
    for dx in [-.51,.51]:
        for y,height,tone in [(1.32,.31,'walnut'),(1.685,.295,'exchangeBody')]:
            x=benchx+dx
            B(mesh,(x,y,7.119),(.962,height,.057),tone)
            # Inset pulls, in the actual drawer fronts.
            G(mesh,[(x-.103,y+.042,7.164),(x+.103,y+.042,7.164),
                    (x+.103,y+.070,7.164),(x-.103,y+.070,7.164)],'exchangeCornice',.03)
    # Lining boards follow the wall behind the operator, not a billboard
    # over the stool. Recessed joints and tonal edges respond to the lamp.
    for i in range(15):
        x=-1.15+i*.338
        z=3.603
        tone=['roomOchre','roomFloor','walnut','roomOchre','exchangeCornice'][i%5]
        F(mesh,[(x+.326,1.025,z),(x,1.025,z),(x,3.47,z),(x+.326,3.47,z)],tone)
    B(mesh,(1.05,1.125,3.635),(4.7,.17,.101),'walnut')
    # Drawer slides in a drying cabinet, fixed to the lined partition.
    cx=-.22
    for x in [cx-.36,cx+.36]:
        B(mesh,(x,2.03,3.797),(.073,1.35,.396),'walnut')
    B(mesh,(cx,2.688,3.802),(.80,.069,.42),'exchangeBody')
    for i in range(6):
        yy=1.43+i*.191
        B(mesh,(cx,yy,3.803),(.665,.038,.339),'exchangeCornice')
    R(mesh,(.40,2.73,3.856),(3.2,2.73,3.856),.018,'districtSteel',4)
    # Small test exposures are locally cut paper, each with a visibly
    # lighter margin and a handmade grayscale density wedge.
    for j in range(4):
        x=.70+j*.57
        top=2.71-(j%2)*.06
        front=3.871
        F(mesh,[(x+.155,top-.264,front),(x-.155,top-.264,front),
                (x-.155,top,front-.019),(x+.155,top,front-.019)],'roomLinen')
        for i in range(3):
            x0=x-.115+i*.078
            F(mesh,[(x0+.078,top-.221,front-.002),(x0,top-.221,front-.002),
                    (x0,top-.042,front-.012),(x0+.078,top-.042,front-.012)],
              ['exchangeInk','districtZinc','roomFloor'][(i+j)%3])
    # Desk light shield and actual amber emitter under the small folded
    # brow. Keep the cleared print rectangle and the worker's hand swing.
    folded_plate(mesh,[(benchx-.77,2.98,6.339),(benchx-.68,2.909,6.794),
                       (benchx+.68,2.909,6.794),(benchx+.77,2.98,6.339)],
                 .053,'districtCopper','districtSteel')


def photo_facade_joinery(mesh, left, right, z):
    # Moulded corner boards break the water-shedding plinth into real
    # recessed panels. The sill above is a single shaped timber member.
    def face(x0,x1,y0,y1,zz,tone):
        F(mesh,[(x1,y0,zz),(x0,y0,zz),(x0,y1,zz),(x1,y1,zz)],tone)
    y0,y1=.16,1.13
    face(left,right,0,y0,z,'photoPaint')
    face(left,right,y1,1.205,z,'photoPaint')
    for k in range(5):
        a=left+(right-left)*k/5
        b=left+(right-left)*(k+1)/5
        l,r=a+.054,b-.054
        face(a,l,y0,y1,z,'photoPaint')
        face(r,b,y0,y1,z,'photoPaint')
        inner=z-.034
        face(l+.017,r-.017,y0+.024,y1-.024,inner,'photoPanel')
        F(mesh,[(r,y0,z),(l,y0,z),(l+.017,y0+.024,inner),(r-.017,y0+.024,inner)],'photoPaint')
        F(mesh,[(l,y1,z),(r,y1,z),(r-.017,y1-.024,inner),(l+.017,y1-.024,inner)],'photoPaint')
        for edge,inset in [(l,l+.017),(r,r-.017)]:
            F(mesh,[(edge,y0,z),(inset,y0+.024,inner),(inset,y1-.024,inner),(edge,y1,z)],
              'photoPaint')
    width=right-left
    B(mesh,((left+right)/2,1.368,z+.026),(width,.319,.153),'photoSill',
      face_tones={'bottom':'exchangeBody'})
    B(mesh,((left+right)/2,1.528,z+.100),(width+.014,.039,.062),'photoBrass')


def workshop_annex(mesh, glass, index, floor, bayx):
    lo,hi,z=annex_limits(index)
    edge=WORKSHOP_ANNEXES[index][2]
    # A faired bay with a masonry plinth carries the existing workshop floor
    # over the ground. A chamfer turns the glazed corner toward the sidewalk.
    outline=[(lo,5.92),(lo,z-.38),(lo+.28,z),(hi-.37,z),(hi,z-.48),(hi,5.92)]
    for facet,(a,b) in enumerate(zip(outline,outline[1:])):
        lx,lz=a
        rx,rz=b
        def quad(y0,y1):
            return [(lx,y0,lz),(rx,y0,rz),(rx,y1,rz),(lx,y1,lz)]
        if index==4 and facet==2:
            photo_facade_joinery(mesh,lx,rx,lz)
        else:
            F(mesh,list(reversed(quad(0,1.21))),'districtCeramic')
            F(mesh,list(reversed(quad(1.21,1.54))),edge)
        if index==4 and facet==2:
            left,right,sill,head=PHOTO_HATCH
            for x0,x1,y0 in [(lx,left,1.54),(right,rx,1.54)]:
                F(glass,[(x1,y0,lz),(x0,y0,lz),(x0,3.12,lz),(x1,3.12,lz)],'glass')
        else:
            F(glass,list(reversed(quad(1.54,3.12))),'glass')
        F(mesh,list(reversed(quad(3.12,3.332))),'districtSteel')
        if index!=4 or facet!=2:
            R(mesh,(lx,1.52,lz),(rx,1.52,rz),.048,edge,4)
        R(mesh,(lx,3.13,lz),(rx,3.13,rz),.045,edge,4)
    for x,zz in outline:
        B(mesh,(x,2.31,zz),(.087,1.63,.087),edge)
    # Glazed ends, sill and soffit actually meet the enclosing walls.
    F(mesh,[(x,floor,zz) for x,zz in reversed(outline)],'roomFloor')
    B(mesh,(bayx,floor-.055,5.86),(3.16,.11,.20),'roomFloor')
    F(mesh,[(x,3.33,zz) for x,zz in outline],'photoSoffit' if index==4 else 'roomCeiling')
    if index==4:
        for x in [-.23,.62,1.46,2.30,3.14]:
            B(mesh,(x,3.309,7.182),(.097,.099,2.32),'districtCeramic')
        B(mesh,(1.58,3.296,6.059),(3.94,.107,.105),'photoSill')
    F(mesh,[(x,3.46,zz) for x,zz in reversed(outline)],edge)
    for a,b in zip(outline,outline[1:]):
        F(mesh,[(b[0],3.33,b[1]),(a[0],3.33,a[1]),(a[0],3.46,a[1]),(b[0],3.46,b[1])],edge)
    span=hi-lo-.86
    xc=(lo+hi)*.5
    mullions=[PHOTO_HATCH[0],PHOTO_HATCH[1]] if index==4 else [xc+i*span/4 for i in [-1,0,1]]
    for px in mullions:
        B(mesh,(px,2.32,z-.014),(.064,1.55,.071),'roomLinen' if index==4 else edge)
    if index==4:
        # A partly raised top-hinged sash gives the opening its shadow and
        # preserves the exposed pickup without needing a live door mesh.
        hx0,hx1,_,_=PHOTO_HATCH
        rear=(3.116,z-.047)
        front=(2.803,z+.394)
        F(glass,[(hx0,rear[0],rear[1]),(hx1,rear[0],rear[1]),
                 (hx1,front[0],front[1]),(hx0,front[0],front[1])],'glass')
        for y,zz in (rear,front):
            R(mesh,(hx0,y,zz),(hx1,y,zz),.039,'exchangeCornice',4)
        for k in range(5):
            x=hx0+(hx1-hx0)*k/4
            R(mesh,(x,*rear),(x,*front),.027,'districtSteel',4)
    # Transit diagram in the entry brow: a line with two stations and a
    # transfer through the window wing. The continuous bar is its task light.
    B(mesh,(xc,3.29,z+.042),(span,.18,.095),'districtCeramic')
    R(mesh,(xc-span*.44,3.205,z+.079),(xc+span*.44,3.205,z+.079),.027,'districtSignal',6)
    if index==4:
        photo_blade(mesh,edge)
        photo_pickup(mesh)
    else:
        badge=xc+span*.32
        B(mesh,(badge,2.94,z+.032),(.56,.24,.053),'districtCeramic')
        R(mesh,(badge-.19,2.94,z+.065),(badge+.19,2.94,z+.065),.022,'exchangeAmber',6)
        for x in [badge-.15,badge+.15]:
            R(mesh,(x,2.94,z+.06),(x,2.94,z+.09),.037,'exchangeAmber',8)
    # Warm worktop and rear pegboard belong to the actual interior members.
    benchx,light_y,light_z=annex_lamp(index)
    B(mesh,(benchx,1.91,6.79),(2.20,.09,.71),'walnut')
    if index!=4:
        for dx in [-.92,.92]:
            B(mesh,(benchx+dx,1.47,6.79),(.105,.85,.59),'districtSteel')
    if index==4:
        photo_lab_interior(mesh,benchx)
        B(mesh,(2.65,1.47,7.02),(.62,.89,.51),'districtSteel')
        B(mesh,(2.65,1.941,7.02),(.68,.062,.58),'walnut')
        B(mesh,(2.65,1.987,7.07),(.46,.058,.31),'exchangeCornice')
        R(mesh,(benchx-.64,light_y,light_z),(benchx+.64,light_y,light_z),.038,'exchangeAmber',6)
    else:
        B(mesh,(benchx,2.50,6.34),(2.19,.53,.12),'districtCeramic')
        for dx in [-.83,0,.83]:
            B(mesh,(benchx+dx,2.53,6.419),(.36,.27,.083),'annexPaper')
        B(mesh,(benchx,2.91,6.53),(1.65,.068,.43),edge)
        R(mesh,(benchx-.64,light_y,light_z),(benchx+.64,light_y,light_z),.038,'exchangeAmber',6)
        B(mesh,(benchx-.55,1.989,6.90),(.58,.067,.40),'annexPaper')
    if index==6:
        # Three rolls of wire rest on open saddles at the repair counter.
        for dx,r in [(.14,.16),(.48,.19),(.79,.14)]:
            R(mesh,(benchx+dx,1.956+r,6.74),(benchx+dx,1.956+r,7.06),r,'districtCopper',8)
    elif index!=4:
        B(mesh,(benchx+.56,2.10,6.79),(.60,.30,.34),'districtSteel')
        B(mesh,(benchx+.56,2.14,6.973),(.42,.083,.056),'districtSignal')


def civic_deck(mesh, bounds, height, color):
    x0,z0,x1,z1=bounds
    B(mesh,((x0+x1)*.5,height-.075,(z0+z1)*.5),(x1-x0,.15,z1-z0),
      color,face_tones={'bottom':'rowSoffit'})


def machine_gallery(mesh, bounds, bottom, top, openings, wall_color, service=()):
    left,z0,right,z1=bounds
    for z, side in [(z0,-1),(z1,1)]:
        wall(mesh,(left,right,bottom,top),(0,-z,0),(1,0,0),(0,-side,0),
             openings if side>0 else [h for face,h in service if face=="rear"],wall_color,.26,joined=(0,1,2,3),interior='exchangeBody')
    for x,side in [(left,-1),(right,1)]:
        wall(mesh,(z0,z1,bottom,top),(x,0,0),(0,-1,0),(side,0,0),[h for face,h in service if face==side],
             wall_color,.26,joined=(0,1,2,3),interior='exchangeBody')


def winding_room_windows(mesh, glass, bounds, bottom, top):
    """Three banks of maintenance lights with sheltered upper air intakes."""
    left,back,right,front=bounds
    openings=[]
    for face,lo,hi in [('rear',left,right),(-1,back,front),(1,back,front)]:
        mid=(lo+hi)/2
        for a,b in [(mid-1.84,mid+1.84)]:
            y0,y1=bottom+1.04,top-.73
            openings.append((face,(a,b,y0,y1)))
            def point(u,y,d):
                return (u,y,back-d) if face=='rear' else ((left if face==-1 else right)+face*d,y,u)
            def plate(u,y,d,su,sy,sd,tone):
                # A folded face and drip return represent distant steel profiles.
                F(mesh,[point(u-su/2,y-sy/2,d),point(u+su/2,y-sy/2,d),
                        point(u+su/2,y+sy/2,d),point(u-su/2,y+sy/2,d)],tone)
                F(mesh,[point(u-su/2,y+sy/2,d),point(u+su/2,y+sy/2,d),
                        point(u+su/2,y+sy/2,d-sd),point(u-su/2,y+sy/2,d-sd)],tone)
            center=(a+b)/2
            span=b-a
            split=y0+(y1-y0)*.71
            # Recessed lower sash lets daylight reach the cable drums.
            F(glass,[point(a,y0,-.07),point(b,y0,-.07),point(b,split,-.07),point(a,split,-.07)],'glass')
            for u in [a+.035,center,b-.035]:
                plate(u,(y0+split)/2,-.032,.069,split-y0,.10,'districtCopper')
            plate(center,(split+y0)/2,-.012,span,.076,.082,'districtSteel')
            plate(center,split,.014,span,.12,.15,'exchangeCornice')
            plate(center,y0-.015,.085,span+.22,.115,.33,'exchangeCornice')
            # Individual pitched rain blades expose real gaps into the room.
            for n in range(3):
                y=split+(y1-split)*(n+.49)/3
                F(mesh,[point(a+.02,y+.075,-.09),point(b-.02,y+.075,-.09),
                                   point(b-.02,y-.06,.16),point(a+.02,y-.06,.16)],
                             'districtZinc')
    return openings


def gallery_louver(mesh, hole, z):
    x0,x1,y0,y1=hole
    x=(x0+x1)*.5
    B(mesh,(x,(y0+y1)*.5,z-.258),(x1-x0-.035,y1-y0-.044,.074),'districtCeramic')
    for i in range(4):
        y=y0+(y1-y0)*(i+.68)/4.5
        # Brake-folded sheet, with a visible vertical drip hem. Side/end
        # caps sit behind the masonry reveals; these blades are not solid bars.
        F(mesh,[(x0+.031,y+.035,z-.17),(x0+.031,y-.043,z+.045),
                (x1-.031,y-.043,z+.045),(x1-.031,y+.035,z-.17)],'districtZinc')
        F(mesh,[(x0+.031,y-.043,z+.045),(x0+.031,y-.114,z+.045),
                (x1-.031,y-.114,z+.045),(x1-.031,y-.043,z+.045)],'districtSteel')


def machinery_bay(mesh, glass, x, bottom, top, z):
    # The front aperture continues into a three-sided copper bay. Folded
    # facets follow its perimeter from structural sill to the roof flashing.
    corners=[(x-1.54,z+.075),(x-1.11,z+.88),(x+1.11,z+.88),(x+1.54,z+.075)]
    for a,b in zip(corners,corners[1:]):
        pane=[(a[0],bottom+.19,a[1]),(b[0],bottom+.19,b[1]),
              (b[0],top-.15,b[1]),(a[0],top-.15,a[1])]
        F(glass,list(reversed(pane)),'glass')
        for y in [bottom+.12, bottom+2.94, top-.102]:
            R(mesh,(a[0],y,a[1]),(b[0],y,b[1]),.054,'exchangeCornice',4)
    for px,pz in corners:
        B(mesh,(px,(bottom+top)*.5,pz),(.067,top-bottom-.13,.069),'districtSteel')
    for dx in [-.40,.40]:
        B(mesh,(x+dx,(bottom+top)*.5,z+.884),(.054,top-bottom-.25,.075),'districtSteel')
    rise=[(px,top+.072,pz) for px,pz in corners]
    folded_plate(mesh,rise,.129,'districtCopper','districtSteel')
    folded_plate(mesh,[(px,bottom+.11,pz) for px,pz in corners],.18,'districtCopper','districtSteel')


LANTERN_BASE=(.31,19.66,.94)
LANTERN_HEAD_OFFSET=(.12,3.27,-.17)


def copper_lantern(mesh, glass, x, z, base):
    # Real tapered faces, deep mullions and three roof sections. The
    # machinery silhouette is visible through the slanted lantern glazing.
    def span(y,hx,hz,cx,cz):
        return [(x+cx+sx*hx,y,z+cz+sz*hz) for sx,sz in
                [(-1,-1),(1,-1),(1,1),(-1,1)]]
    sill=span(base,2.05,2.42,0,0)
    dx,dy,dz=LANTERN_HEAD_OFFSET
    head=span(base+dy,1.88,2.31,dx,dz)
    roof=span(base+3.38,2.25,2.55,.12,-.17)
    shoulder=span(base+4.24,1.73,2.0,.29,-.32)
    crest=span(base+5.64,1.05,1.37,.57,-.46)
    for i in range(4):
        j=(i+1)%4
        F(glass,[sill[i],sill[j],head[j],head[i]],'glass')
        R(mesh,sill[i],head[i],.105,'districtSteel',4)
        R(mesh,sill[i],sill[j],.088,'exchangeCornice',4)
        R(mesh,head[i],head[j],.105,'exchangeCornice',4)
        F(mesh,[head[i],head[j],roof[j],roof[i]],'exchangeCornice')
        for fraction in [.31,.69]:
            def inline(a,b,k):
                return tuple(a[n]+(b[n]-a[n])*k for n in range(3))
            R(mesh,inline(sill[i],sill[j],fraction),inline(head[i],head[j],fraction),
              .037,'exchangeCornice',4)
        for low,high,tone in [(roof,shoulder,'wharfBasalt'),(shoulder,crest,'wharfZinc')]:
            F(mesh,[low[i],low[j],high[j],high[i]],tone)
        R(mesh,roof[i],shoulder[i],.050,'districtSteel',4)
        R(mesh,shoulder[i],crest[i],.040,'districtCopper',4)
    folded_plate(mesh,list(reversed(crest)),.12,'wharfZinc','districtSteel')
    for a,b in [(-.75,.79),(.48,.96)]:
        B(mesh,(x+a,base+.10,z+.28),(.67,.20,1.49),'districtSteel')
        R(mesh,(x+a,base+b,z-.41),(x+a,base+b,z+.73),b*.72,'districtSteel',10)
        R(mesh,(x+a,base+b,z+.72),(x+a,base+b,z+.84),b*.62,'districtCopper',10)
    R(mesh,(x-1.3,base+2.84,z+1.34),(x+1.28,base+2.84,z+1.34),.063,'exchangeAmber',6)


def exchange_block(mesh, glass, index):
    lower=(-4.26,-5.65,4.24,5.50)
    bays=[(-3.44,-1.95,9.57,11.71),(-1.21,1.21,9.57,11.71),(1.95,3.43,9.57,11.71)]
    machine_gallery(mesh,lower,8.97,12.13,bays,'quayStone' if index==13 else 'wharfAsh')
    for hole in bays:
        gallery_louver(mesh,hole,lower[3]+.081)
    civic_deck(mesh,(-4.43,-5.82,4.41,5.84),12.29,'quayLimestone')
    if index==13:
        tower=(-3.15,-4.14,3.54,4.72)
        opening=(-.79,2.29,12.72,18.69)
        additional=[(-2.84,-1.51,13.15,15.37),(-2.84,-1.51,16.33,18.52)]
        service=winding_room_windows(mesh,glass,tower,12.27,19.26)
        machine_gallery(mesh,tower,12.27,19.26,[opening,*additional],'districtCeramic',service)
        for hole in additional:
            gallery_louver(mesh,hole,tower[3]+.094)
        machinery_bay(mesh,glass,.75,12.72,18.69,4.72)
        civic_deck(mesh,(-3.38,-4.31,3.76,4.92),19.45,'quayStone')
        B(mesh,(.29,19.52,.94),(4.48,.31,5.18),'exchangeBody')
        lx,ly,lz=LANTERN_BASE
        copper_lantern(mesh,glass,lx,lz,ly)
    else:
        block=(-3.87,-4.37,3.02,4.88)
        opening=(-2.28,.80,12.66,18.08)
        vent=(1.20,2.72,14.19,17.20)
        service=winding_room_windows(mesh,glass,block,12.27,18.42)
        machine_gallery(mesh,block,12.27,18.42,[opening,vent],'wharfBasalt',service)
        gallery_louver(mesh,vent,block[3]+.102)
        machinery_bay(mesh,glass,-.74,12.66,18.08,4.88)
        roof=[(-3.99,19.05,-4.51),(-3.99,19.05,5.12),(3.17,18.52,5.12),(3.17,18.52,-4.51)]
        folded_plate(mesh,roof,.185,'districtZinc','districtCopper')
        # The raked metal cap bears on a continuous clipped parapet.
        left,back,right,front=block
        def bearing_y(x):
            return 18.867-(x+3.99)*.53/7.16
        lip=[(left,18.416,front),(right,18.416,front),
             (right,bearing_y(right),front),(left,bearing_y(left),front)]
        F(mesh,list(reversed(lip)),'wharfBasalt')
        F(mesh,[(x,y,back) for x,y,_ in lip],'wharfBasalt')
        F(mesh,[(left,18.416,front),(left,18.416,back),
                (left,bearing_y(left),back),(left,bearing_y(left),front)],'wharfBasalt')
        for x,h,r in [(-2.50,21.28,.24),(-1.54,20.43,.21)]:
            R(mesh,(x,18.50,-1.86),(x,h-.16,-1.86),r,'districtCopper',8)
            R(mesh,(x,h-.22,-1.86),(x,h,-1.86),r+.071,'districtSteel',8)
        R(mesh,(-3.28,18.29,5.045),(2.45,18.29,5.045),.036,'districtSignal',6)


WORKING_UPPER_OPENINGS = {
    5: ((-2.04,1.57,4.04,5.91),(-2.04,1.57,6.67,8.49)),
    6: ((-2.64,2.37,4.13,5.82),(-1.94,2.70,6.98,8.50)),
}


def upper_workshop_bay(shell,glass):
    # The folded zinc bay projects from the limestone workshop.
    # Both apertures run from the main wall into the projecting bay.
    a,b=WORKING_UPPER_OPENINGS[5][0][:2]
    angular=((a,6.045),(a+.62,7.09),(b-.52,7.09),(b,6.045))

    def panel(interval, y0,y1,tone,mesh):
        (x,z),(u,w)=interval
        F(mesh,[(x,y0,z),(u,y0,w),(u,y1,w),(x,y1,z)],tone)

    segments=list(zip(angular,angular[1:]))
    for interval in segments:
        for y0,y1 in ((3.77,4.04),(5.91,6.67),(8.49,8.73)):
            panel(interval,y0,y1,"districtZinc",shell)
        for _,_,low,high in WORKING_UPPER_OPENINGS[5]:
            panel(interval,low,high,"glass",glass)
    for x,z in angular:
        B(shell,(x,6.25,z+.018),(.086,4.96,.102),"graphite")
    for y in (4.04,5.91,6.67,8.49):
        for (x,z),(u,w) in segments:
            R(shell,(x,y,z+.025),(u,y,w+.025),.041,"graphite",4)
    for level in (4.98,7.58):
        R(shell,(a+.64,level,7.122),(b-.53,level,7.122),.038,"graphite",4)
        B(shell,((a+b)/2,level,7.117),(.058,1.76,.059),"graphite")
    for y in (3.77,6.34,8.73):
        plate=[(x,y,z) for x,z in angular]
        F(shell,plate if y<8.73 else list(reversed(plate)),
          "rowSoffit" if y<8.73 else "workshopCopper")
    for x in (a+.65,b-.53):
        # A bearing shoe cantilevers out below the sill from the real jamb.
        support=[(x,3.51,5.99),(x,3.79,5.99),(x,3.79,6.91)]
        for dx in (-.065,.065):
            face=[(u+dx,y,z) for u,y,z in support]
            F(shell,face if dx<0 else list(reversed(face)),"graphite")
        F(shell,[(x-.065,3.51,5.99),(x+.065,3.51,5.99),
                 (x+.065,3.79,6.91),(x-.065,3.79,6.91)],"districtCopper")
    folded_plate(shell,[(a-.08,8.77,6.016),(a+.55,8.73,7.17),
                        (b-.48,8.73,7.17),(b+.09,8.77,6.02)],
                 .059,"workshopCopper","graphite")
    # The oversized bronze sill is a real projecting drip, not a balcony.
    for (x,z),(u,w) in segments:
        R(shell,(x,6.23,z+.039),(u,6.23,w+.039),.056,"workshopCopper",4)


def upper_mechanic_windows(shell,glass):
    # The neighboring mechanism shop uses shallow recessed glazing and
    # shuttered access lights; the two floors deliberately have different spans.
    for level,(a,b,low,high) in enumerate(WORKING_UPPER_OPENINGS[6]):
        x0,x1=a+.08,b-.08
        pane=5.915
        F(glass,[(x0,low+.05,pane),(x1,low+.05,pane),
                 (x1,high-.04,pane),(x0,high-.04,pane)],"glass")
        frame(shell,a,b,-pane,low,high,"districtSteel",.091)
        for ratio in (.26,.56,.81) if level==0 else (.35,.65):
            x=a+(b-a)*ratio
            B(shell,(x,(low+high)/2,pane+.024),(.058,high-low-.17,.066),"districtZinc")
        R(shell,(a+.11,high-.36,pane+.046),(b-.11,high-.36,pane+.046),
          .036,"districtZinc",4)
        fold=b-.48 if level==0 else a+.55
        edge=a+.46 if level==0 else b-.12
        folded_plate(shell,[(a-.13,low+.087,6.025),(a+.12,low-.046,6.48),
                            (b-.04,low-.014,6.59),(b+.15,low+.09,6.025)],
                     .065,"districtZinc","districtSteel")
        cap=high+.27
        folded_plate(shell,[(a-.17,cap,6.035),(a+.08,cap-.09,6.53),
                            (b-.18,cap-.19,6.73),(b+.16,cap,6.034)],
                     .071,"districtCopper" if level==0 else "districtZinc","districtSteel")
        panel=[(fold,low+.1,6.027),(fold+.38,low+.13,6.329),
               (fold+.38,high-.09,6.329),(fold,high-.07,6.032)]
        F(shell,panel if level==0 else list(reversed(panel)),"districtSteel")
        for y in (low+.31,low+.55,low+.79,low+1.03):
            R(shell,(fold+.045,y,6.074),(fold+.325,y,6.319),.025,"districtZinc",4)
        R(shell,(a+.27,cap-.16,6.458),(b-.52,cap-.23,6.609),
          .018,"districtSignal" if level==0 else "exchangeAmber",4)
        B(shell,(edge,low+.082,6.35),(.09,.18,.18),"districtSteel")


# Uphill co-operative. In the City window the west cut end and north service
# backs face the moving visitor. The roof shops keep their original work.
UPHILL_SHOPS=(10,11,12)


def uphill_foundation(shell,width):
    # A notched plinth carries six real risers to a set-back staff entrance.
    jamb=.83
    for side in [-1,1]:
        B(shell,(side*(width/4+jamb/2),.51,-5.04),(width/2-jamb,1.02,1.92),'districtSteel',omit=('top',))
    B(shell,(0,.51,.96),(width,1.02,10.08),'districtSteel',omit=('top',))
    for k in range(6):
        height=(k+1)*.17
        B(shell,(0,height/2,-5.84+k*.30),(1.66,height,.30),'step',omit=('bottom','east','west','south'))


def uphill_balcony(mesh,x0,x1,front,floor,index):
    # The service-front balconies use folded wind baffles. Three accessible
    # work bays replace the domestic pin rail on each occupied frontage.
    for j in range(3):
        a=x0+(x1-x0)*j/3+.027;b=x0+(x1-x0)*(j+1)/3-.027
        tone={10:'wharfZinc',11:'quayStone',12:'wharfBasalt'}[index]
        F(mesh,[(a,floor+.16,front),(b,floor+.16,front),(b-.10,floor+.78,front-.09),(a+.10,floor+.83,front-.09)],tone)
        F(mesh,[(a+.10,floor+.83,front-.09),(b-.10,floor+.78,front-.09),
                (b-.10,floor+.81,front-.14),(a+.10,floor+.86,front-.14)],'loftBrass')
    for x in (x0,(x0+x1)/2,x1):
        B(mesh,(x,floor+.54,front-.09),(.055,1.08,.06),'districtSteel',omit=('bottom',))
    R(mesh,(x0,floor+1.10,front-.09),(x1,floor+1.10,front-.09),.034,'districtCopper',6)


def uphill_elevation(shell,glass,index,width,west):
    edge=width/2
    def p(u,y,d):
        return (-edge-d,y,u) if west else (u,y,-6-d)
    def patch(corners,tone,target=shell):
        F(target,[p(*corner) for corner in corners],tone)
    def bar(a,b,r,tone,n=6):
        R(shell,p(*a),p(*b),r,tone,n)
    def block(u,y,d,su,sy,sd,tone):
        size=(sd,sy,su) if west else (su,sy,sd)
        B(shell,p(u,y,d),size,tone,omit=('bottom',))
    def casting(points,depth,tone,lip):
        patch(points,tone)
        for a,b in zip(points,points[1:]+points[:1]):
            patch([a,b,(b[0],b[1],b[2]-depth),(a[0],a[1],a[2]-depth)],lip)
    def face_at(u0,u1,y0,y1,d,tone,target=shell):
        patch([(u0,y0,d),(u1,y0,d),(u1,y1,d),(u0,y1,d)],tone,target)
    def beam(a,b,w,depth,tone):
        # Real folded I-beams have thickness on the return as the cabin passes.
        xu,yu=b[0]-a[0],b[1]-a[1];length=max(.001,math.hypot(xu,yu))
        x,y=-yu*w/length/2,xu*w/length/2
        casting([(a[0]+x,a[1]+y,a[2]),(a[0]-x,a[1]-y,a[2]),
                 (b[0]-x,b[1]-y,b[2]),(b[0]+x,b[1]+y,b[2])],depth,tone,'exchangeInk')
    def reel(cx,cy,d,r):
        for k in range(16):
            a,b=math.tau*k/16,math.tau*(k+1)/16
            patch([(cx+r*math.cos(a),cy+r*math.sin(a),d),(cx+r*math.cos(b),cy+r*math.sin(b),d),
                   (cx+(r-.12)*math.cos(b),cy+(r-.12)*math.sin(b),d-.05),
                   (cx+(r-.12)*math.cos(a),cy+(r-.12)*math.sin(a),d-.05)],'districtCopper')
        for k in range(5):
            angle=math.tau*k/5
            beam((cx,cy,d-.06),(cx+(r-.10)*math.cos(angle),cy+(r-.10)*math.sin(angle),d-.06),.066,.06,'districtZinc')
        bar((cx,cy,d+.06),(cx,cy,d-.28),.14,'exchangeAmber',10)
    if west:
        bays={
          10:[(-4.92,3.48,3.89,8.62)],
          11:[(-4.97,-1.10,3.99,8.56),(-.72,2.87,3.99,8.56)],
          12:[(-4.88,-1.32,4.03,8.51),(-.78,3.63,6.53,8.52)],
        }[index]
        limits=(-5.88,5.88,1.02,9)
        origin=(-edge+.12,0,0);horizontal=(0,-1,0);normal=(-1,0,0)
    else:
        bays={
          10:[(-3.65,3.55,4.06,8.52)],
          11:[(-3.60,-.55,4.08,8.52),(-.16,3.61,6.5,8.52)],
          12:[(-3.65,3.55,3.97,8.52)],
        }[index]
        limits=(-edge,edge,1.02,9)
        origin=(0,5.88,0);horizontal=(1,0,0);normal=(0,1,0)
    cuts=bays[:] if west else bays+[(-.83,.83,1.02,3.35)]
    if west:
        # A clerestory for the street-level spindle room sits below the work floor.
        low=(-4.02,-1.03,1.53,3.15) if index!=11 else (.14,3.82,1.60,3.18)
        cuts.append(low)
    wall(shell,limits,origin,horizontal,normal,cuts,
         {10:'wharfBasalt',11:'wharfAsh',12:'wharfZinc'}[index],.24,joined=(0,1,2,3),interior='roomOchre')
    if not west:
        # The raised service door has a landing, a real return and a staff stair.
        for u in [-.78,.78]:
            block(u,2.15,-.94,.11,2.61,1.62,'loftBlue')
        block(0,3.33,-.89,1.64,.14,1.68,'districtZinc')
        block(0,2.12,-1.68,1.42,2.21,.09,'districtSteel')
        block(-.46,2.02,-1.59,.07,.34,.08,'bronze')
        face_at(-.56,.56,2.45,3.04,-1.614,'glass',glass)
    else:
        l,r,b,t=low
        face_at(l+.06,r-.06,b+.07,t-.08,-.33,'glass',glass)
        for u in (l,l+(r-l)*.31,l+(r-l)*.69,r):
            block(u,(b+t)/2,-.14,.085,t-b+.08,.23,'loftBrass')
        block((l+r)/2,b,.04,r-l+.24,.13,.28,'districtZinc')
        for i in range(3):
            face_at(l+.16,r-.13,t-.25-i*.36,t-.18-i*.36,-.41,'districtCopper')
    for bay,(l,r,b,t) in enumerate(bays):
        span=r-l;cx=(l+r)/2
        # A stitched steel cassette stops rain at the lintel. Its sloped hood
        # projects over an actual aperture, with insulated cheeks and a deep sill.
        for u,sign in [(l,1),(r,-1)]:
            patch([(u+sign*.016,b,-.82),(u+sign*.016,b,.105),(u+sign*.016,t,.105),(u+sign*.016,t,-.82)],'loftBrass')
            block(u,(b+t)/2,.09,.095,t-b+.15,.16,'exchangeInk')
        patch([(l+.015,b+.037,-.82),(r-.015,b+.037,-.82),(r-.015,b+.037,.27),(l+.015,b+.037,.27)],'loftSill')
        casting([(l-.13,t+.18,.08),(r+.14,t+.18,.08),(r+.08,t+.045,.27),(l+.05,t-.02,.27)],
                .07,'districtZinc','loftBrass')
        block(cx,b-.06,.11,span+.22,.15,.31,'loftCopper')
        for u in (l+.21,r-.20):
            block(u,b+.20,-.48,.10,.37,.60,'exchangeInk')
        if index==10 and west:
            # A suspended radial sail is tensioned between a carriage and two
            # deck cleats. Each stitched gore sags separately in the open frame.
            tack=(l+.62,b+.43,-.53); head=(r-.45,t-.34,-.61); clew=(r-.64,b+.64,-.59)
            shell.sail_haul={}
            def deform(first,fn):
                for i in range(first,len(shell.vertices)):
                    x,by,y=shell.vertices[i]
                    u2,y2,d2=fn(-by,y,-edge-x)
                    shell.sail_haul[i]=(-edge-d2,-u2,y2)
            def taut(u,y,d):
                along=max(0,min(1,(u-tack[0])/(clew[0]-tack[0])))
                low=max(0,min(1,(head[1]-y)/(head[1]-clew[1])))
                pull=along*low
                # The foot runs aft on the track. The seams straighten around
                # their fixed throat and peak while the sheet is under load.
                return (u+.31*pull,y-.38*pull,d+.31*math.sin(math.pi*low)*along)
            start=len(shell.vertices)
            for k in range(7):
                a=k/7;bb=(k+1)/7
                def hem(q):return (head[0]+(clew[0]-head[0])*q-.18*math.sin(q*math.pi),
                                    head[1]+(clew[1]-head[1])*q,-.58-.31*math.sin(q*math.pi))
                e,f=hem(a),hem(bb)
                patch([tack,e,f],['loftCanvas','loftSail','loftCanvas','loftCanvas','loftSail','loftRust','loftRust'][k])
                beam(tack,e,.017,.018,'loftSeam')
            deform(start,taut)
            for tip,anchor in [(head,(r-.12,t-.10,-.34)),(tack,(l+.17,b+.19,-.31)),(clew,(r-.16,b+.19,-.32))]:
                first=len(shell.vertices);bar(tip,anchor,.026,'annexPaper',5)
                if tip==clew:
                    length=math.dist(tip,anchor)
                    def sheet(u,y,d):
                        pull=min(1,math.dist((u,y,d),anchor)/length)
                        return (u+.31*pull,y-.38*pull,d)
                    deform(first,sheet)
            block(cx,t-.29,-.61,span-.36,.14,.17,'districtZinc')
            # Rolled spare cloth and a patterned trial strip occupy the side cradle.
            for i in range(3):
                bar((l+.42,b+.40+i*.24,-.83),(l+1.65,b+.40+i*.24,-.83),.105,'loftRust' if i==1 else 'loftCanvas',10)
            # The keeper reaches the tension handwheel from a mezzanine
            # extension. The keeper stands on the same deck as the winch.
            deck=6.355; u=l+1.24
            block(u,deck-.09,-1.27,2.08,.18,2.20,'loftSill')
            for su in [-.78,.78]:
                bar((u+su,deck-.16,-.26),(u+su,deck-.96,-1.56),.068,'loftCopper')
            # A sheet winch has a fixed bearing and drum. Its return runs
            # aft beneath the beam, down the jamb and back through a fairlead
            # to the moving clew; the rim does not hang from the operator.
            hub=u+.65
            block(hub,deck+.065,-.84,.70,.13,.36,'loftBlue')
            casting([(hub-.30,deck+.12,-.78),(hub-.19,deck+.90,-.78),
                     (hub+.15,deck+1.04,-.78),(hub+.30,deck+.12,-.78)],.13,'loftCopper','exchangeInk')
            bar((hub,deck+.96,-.90),(hub,deck+.96,-.58),.19,'loftBrass',10)
            for dd in (-.87,-.68): bar((hub,deck+.96,dd),(hub,deck+.96,dd+.035),.235,'exchangeInk',10)
            top_guide=(l+1.98,t-.34,-.69); end_guide=(r-.16,t-.35,-.47); lower_guide=(r-.16,b+.19,-.32)
            for a,bb in [((hub-.174,deck+1.01,-.73),top_guide),(top_guide,end_guide),(end_guide,lower_guide)]:
                bar(a,bb,.028,'loftBrass',6)
            for gu,gy,gd in (top_guide,end_guide,lower_guide):
                bar((gu,gy,gd-.055),(gu,gy,gd+.055),.084,'loftCopper',10)
            first=len(shell.vertices)
            reel(u+.65,deck+.96,-.51,.40)
            bar((u+.60,deck+1.155,-.53),(u+.60,deck+1.155,-.43),.040,'loftBrass',8)
            def turn(u0,y,d):
                q=u0-u-.65;v=y-deck-.96;angle=.90
                return (u+.65+q*math.cos(angle)-v*math.sin(angle),deck+.96+q*math.sin(angle)+v*math.cos(angle),d)
            deform(first,turn)
            def coat_ring(rows,tone,n=8):
                rings=[[p(u+x+ru*math.cos(j*math.tau/n),deck+y,-.66+d+rd*math.sin(j*math.tau/n))
                        for j in range(n)] for x,y,d,ru,rd in rows]
                for aa,bb in zip(rings,rings[1:]):
                    for i in range(n):
                        j=(i+1)%n;F(shell,[aa[i],aa[j],bb[j],bb[i]],tone)
                F(shell,rings[0],tone);F(shell,list(reversed(rings[-1])),tone)
            for xx,dd in [(-.13,.018),(.13,-.03)]:
                coat_ring([(xx,.009,dd+.035,.068,.127),(xx,.073,dd+.033,.071,.134),
                           (xx,.145,dd,.056,.08)],'exchangeInk')
                coat_ring([(xx,.119,dd,.053,.069),(xx,.425,dd,.079,.084),
                           (xx*.78,.835,dd,.094,.092)],'loftBlue')
            coat_ring([(0,.78,0,.186,.119),(.012,.96,.02,.18,.124),
                       (.044,1.18,.034,.19,.132),(.078,1.35,.047,.192,.121),
                       (.081,1.412,.048,.111,.085)],'loftRust',10)
            coat_ring([(.09,1.39,.059,.079,.082),(.111,1.49,.085,.104,.097),
                       (.118,1.59,.084,.102,.096),(.111,1.645,.073,.089,.079)],'loftCopper')
            coat_ring([(.115,1.573,.087,.108,.10),(.116,1.608,.083,.114,.102),
                       (.111,1.681,.075,.084,.079)],'loftBlue')
            bar((u+.174,deck+1.530,-.57),(u+.225,deck+1.505,-.54),.034,'loftCopper',6)
            for a,elbow,end in [((u+.184,deck+1.31,-.59),(u+.30,deck+1.09,-.48),(u+.52,deck+1.14,-.49)),
                                ((u-.05,deck+1.29,-.58),(u+.05,deck+.99,-.41),(u+.30,deck+.97,-.44))]:
                bar(a,elbow,.075,'loftRust',7); forearm=len(shell.vertices)
                bar(elbow,end,.063,'loftRust',7)
                bar(end,(end[0]+.085,end[1]+.015,end[2]-.04),.045,'loftBrass',7)
                if a[0]>u:
                    grip=(end[0]+.08,end[1]+.015,end[2]-.04);turned=turn(*grip)
                    def sleeve(u0,y,d):
                        length=math.dist(elbow,grip)
                        weight=min(1,math.dist((u0,y,d),elbow)/length)
                        return (u0+(turned[0]-grip[0])*weight,y+(turned[1]-grip[1])*weight,d)
                    deform(forearm,sleeve)

            for u in (l+.16,r-.17):
                beam((u,b+.11,.10),(u+(1 if u<cx else -1)*.48,t-.17,.10),.128,.18,'loftBlue')
            # The top half of a lifting sash lies almost flat under the hood.
            patch([(l+.12,t-.37,-.28),(r-.12,t-.37,-.28),(r-.12,t-.07,.18),(l+.12,t-.07,.18)],'glass',glass)
        elif index==11:
            # Textile bays use a low tray, high staggered drying arms, and cloth
            # pulled through different positions of the shared dyeing apparatus.
            face_at(l+.08,r-.08,b+.08,t-.09,-.77,'glass',glass)
            bar((l+.13,t-.59,-.45),(r-.14,t-.59,-.45),.050,'loftBrass')
            for i in range(3):
                x=l+.31+i*(span-.48)/3;w=(span-.50)/3-.12
                drop=(1.52,.93,1.27)[(i+bay)%3]*min(1,(t-b)/2.75)
                for j in range(3):
                    a=x+w*j/3;bb=a+w/3
                    patch([(a,t-.59,-.44),(bb,t-.59,-.44),(bb+.04,t-.59-drop,-.51-.08*((j+1)%2)),
                           (a+.04,t-.59-drop,-.51-.08*(j%2))],['loftSail','loftRust','loftCanvas'][(i+bay)%3])
            for i in range(3):
                u=l+.17+i*(span-.34)/3
                casting([(u,b+.46,-.21),(u+(span-.34)/3-.07,b+.46,-.21),
                         (u+(span-.34)/3-.12,b+.17,-.32),(u+.06,b+.17,-.32)],.16,'loftCopper','loftBlue')
            block(cx,b+.75,-.36,span-.24,.10,.33,'loftBrass')
        elif index==12:
            face_at(l+.07,r-.07,b+.07,t-.07,-.77,'glass',glass)
            radius=min((t-b)/2-.22,span*.29,.92)
            reel(l+span*.47,(b+t)/2,-.39,radius)
            for j in range(3):
                bar((r-.37-j*.15,b+.19,-.30),(r-.37-j*.15,t-.25,-.30),.034,'loftCopper')
            beam((l+.16,b+.19,.016),(l+.47,t-.25,.016),.11,.22,'loftBrass')
        else:
            # North seam inspection window: bolted rhomboid bays and a visible
            # roll-to-roll bench inside, adjoining the sail loft on its west wall.
            face_at(l+.08,r-.08,b+.09,t-.06,-.66,'glass',glass)
            for j in range(3):
                u=l+span*(j+.5)/3
                beam((u-.30,b+.08,-.07),(u+.23,t-.10,-.07),.092,.11,'loftBrass')
            for j in range(2):
                u=l+1.0+j*3.17
                bar((u,b+.66,-.43),(u+1.92,b+.66,-.43),.195,'loftCanvas' if j==0 else 'loftRust',10)
            block(cx,b+.35,-.42,span-.46,.13,.50,'districtZinc')
    # A folded spandrel carries the same feeder past all three houses.
    # Alternating broad plates replace the tiny generic siding strip pattern.
    left,right=limits[:2]
    block((left+right)/2,3.60,.09,right-left-.27,.20,.23,'loftBlue')
    for j in range(3):
        u=left+(right-left)*(j+.5)/3
        block(u,3.605,.228,(right-left)*.24,.047,.028,'loftSignal' if (index+j)%3==0 else 'loftBrass')
    for u in [left+.19,right-.18]:
        block(u,5.06,.065,.177,7.62,.15,'loftCopper')


def cable_car(mesh):
    """The small open-ended car, wheels, rails and table rotate as one rigid object."""
    radius=3.40
    n=32
    ring=[(radius*math.cos(i*math.tau/n),radius*math.sin(i*math.tau/n)) for i in range(n)]
    for i,(x,z) in enumerate(ring):
        nx,nz=ring[(i+1)%n]
        F(mesh,[(0,0,0),(x,0,z),(nx,0,nz)],'junctionDeck' if (i//4)%2 else 'districtSteel')
        F(mesh,[(x,-.10,z),(nx,-.10,nz),(nx,0,nz),(x,0,z)],'junctionInk')
    for x in (-.67,.67):
        end=math.sqrt(radius**2-(abs(x)+.04)**2)-.02
        B(mesh,(x,.035,0),(.085,.07,2*end),'loftSill',omit=('bottom',))
    for z in (-1.44,1.44):
        R(mesh,(-.69,.315,z),(.69,.315,z),.085,'junctionInk')
        for side in (-1,1):
            R(mesh,(side*.615,.315,z),(side*.73,.315,z),.245,'districtSteel',12)
    B(mesh,(0,.485,0),(1.56,.19,3.54),'junctionInk')
    B(mesh,(0,.64,0),(2.06,.16,5.40),'workshopCopper')
    # An enclosed redwood saloon behind an open grip platform.
    for side in (-1,1):
        x=side*.99
        B(mesh,(x,1.065,-.71),(.105,.69,3.05),'junctionRed',omit=('bottom',))
        for z in (-2.23,-1.30,-.36,.81):
            B(mesh,(x,1.92,z),(.09,1.04,.082),'junctionCream')
        B(mesh,(x,2.46,-.71),(.11,.12,3.12),'junctionCream')
        B(mesh,(x,1.43,-.71),(.14,.08,3.09),'loftBrass')
        for z in (1.05,2.44): R(mesh,(x,.73,z),(x,2.54,z),.032,'loftBrass')
        B(mesh,(side*.67,.96,1.61),(.40,.11,.92),'timber')
        B(mesh,(side*.79,.835,1.61),(.08,.24,.78),'districtSteel')
        B(mesh,(side*1.02,.59,1.60),(.24,.075,1.62),'junctionInk')
    # Quarter-sawn redwood panels sit proud of the lower car frame.
    for side in (-1,1):
        for z in (-1.84,-.89,.06,.63):
            span=.55 if z==.63 else .83
            B(mesh,(side*1.051,1.08,z),(.022,.43,span),'timber')
            B(mesh,(side*1.075,1.08,z),(.012,.28,span-.13),'junctionRed')
        for y in (.808,1.307):B(mesh,(side*1.052,y,-.71),(.026,.034,3.00),'loftBrass')
    for z in (-2.27,.82):
        B(mesh,(0,1.09,z),(2.02,.74,.085),'junctionRed',omit=('bottom',))
        for x in (-.95,0,.95):B(mesh,(x,1.94,z),(.08,1.0,.09),'junctionCream')
        B(mesh,(0,2.46,z),(2.02,.12,.09),'junctionCream')
    # Coved car roof with a high vent, hooded running lamps and front destination band.
    for x1,h1,x2,h2 in [(-1.16,2.52,-.76,2.69),(-.76,2.69,.76,2.69),(.76,2.69,1.16,2.52)]:
        folded_plate(mesh,[(x1,h1,-2.73),(x2,h2,-2.73),(x2,h2,2.73),(x1,h1,2.73)],.09,'junctionInk','exchangeAmber')
    B(mesh,(0,2.80,-.31),(.77,.22,3.72),'districtZinc',omit=('bottom',))
    B(mesh,(0,2.935,-.31),(.96,.07,3.88),'junctionInk')
    for z in (-2.48,2.52):
        B(mesh,(0,1.0,z),(1.90,.5,.09),'junctionRed')
        B(mesh,(0,1.27,z),(1.94,.055,.11),'junctionCream')
        R(mesh,(0,1.47,z-.09),(0,1.47,z+.09),.16,'loftBrass',10)
        R(mesh,(0,1.47,z+.095),(0,1.47,z+.11),.115,'amber',10)
    B(mesh,(0,2.34,2.58),(1.10,.28,.105),'junctionInk')
    # Three lit horizontal route bars inset in the car's end frame.
    for i,span in enumerate((.47,.69,.36)):B(mesh,(0,2.265+i*.068,2.64),(span,.025,.012),'junctionGlass')
    # The grip operator's two hands meet the lever, boots land on the platform.
    R(mesh,(.05,.72,1.90),(.05,1.39,2.05),.038,'districtSteel')
    R(mesh,(-.12,1.39,2.05),(.22,1.39,2.05),.036,'loftBrass')
    for x in (-.12,.13):
        B(mesh,(x,.76,1.72),(.16,.08,.29),'junctionInk')
        R(mesh,(x,.80,1.68),(x*.7,1.22,1.69),.087,'navy')
    R(mesh,(0,1.20,1.69),(0,1.62,1.74),.183,'junctionUniform',8)
    for side in (-1,1):
        R(mesh,(side*.14,1.56,1.76),(side*.21,1.39,1.89),.064,'junctionUniform')
        R(mesh,(side*.21,1.39,1.89),(side*.11,1.40,2.02),.047,'workshopCopper')
    R(mesh,(0,1.62,1.77),(0,1.86,1.81),.113,'workshopCopper',8)
    R(mesh,(0,1.82,1.80),(0,1.90,1.80),.142,'junctionUniform',8)
    B(mesh,(0,1.834,1.925),(.20,.035,.12),'junctionInk')


def east_block_instrument(mesh):
    """Suspended, two-sided enamel casting with an inset route plate and conduit."""
    cx,cy,cz=4.35,3.93,2.43
    half,height,corner=1.18,.56,.14
    outline=[(-half+corner,-height),(half-corner,-height),(half,-height+corner),
             (half,height-corner),(half-corner,height),(-half+corner,height),
             (-half,height-corner),(-half,-height+corner)]
    def sheet(x,scale=1):
        return [(x,cy+v*scale,cz-u*scale) for u,v in outline]
    back,lip,panel=sheet(cx-.19),sheet(cx+.13),sheet(cx+.16,.91)
    F(mesh,back,'junctionSteel')
    for i in range(8):
        j=(i+1)%8
        F(mesh,[back[i],back[j],lip[j],lip[i]],'junctionInk')
        F(mesh,[lip[i],lip[j],panel[j],panel[i]],'loftCopper')
    F(mesh,list(reversed(panel)),'junctionEnamel')
    # The hanger saddles clamp to the actual east lintel. A copper cable
    # rises through the right housing ear and turns along the beam.
    for z in (cz-.79,cz+.79):
        B(mesh,(cx-.08,5.29,z),(.105,1.74,.11),'junctionSteel')
        B(mesh,(cx-.08,6.27,z),(.23,.33,.21),'loftCopper')
        B(mesh,(cx-.06,4.48,z),(.24,.21,.27),'junctionInk')
    R(mesh,(cx+.015,4.46,cz+.94),(cx+.015,6.11,cz+.94),.029,'loftCopper')
    R(mesh,(cx+.015,6.11,cz+.94),(cx+.015,6.11,5.37),.029,'loftCopper')
    # Screen-printed condensed lettering on the permanent ceramic bezel.
    glyphs={'S':('111','100','111','001','111'),'O':('111','101','101','101','111'),
            'U':('101','101','101','101','111'),'T':('111','010','010','010','010'),
            'H':('101','101','111','101','101'),'E':('111','100','110','100','111'),
            'A':('010','101','111','101','101')}
    def legend(word,start):
        pitch=.039
        for i,ch in enumerate(word):
            for row,bits in enumerate(glyphs[ch]):
                for col,ink in enumerate(bits):
                    if ink=='0': continue
                    u=start+(i*4+col)*pitch
                    y=cy+.318-row*pitch
                    x=cx+.166
                    F(mesh,[(x,y,cz-u),(x,y,cz-u-pitch*.94),(x,y-pitch*.95,cz-u-pitch*.94),(x,y-pitch*.95,cz-u)],'junctionCream')
    legend('SOUTH',-.96)
    legend('EAST',.41)


def east_car_house(root,mat,glassmat,w):
    """A retained timber stair tower and new riveted maintenance nave at the east ramp."""
    shell,glass,moving=Mesh(),Mesh(),Mesh()
    half=w/2
    # The square-to-round apron surrounds a genuine recessed table pit.
    # Perimeter corners divide sectors explicitly so the apron meets all four walls.
    angles=sorted({round(i*math.tau/32,10) for i in range(32)} |
                  {round(math.atan2(z,x)%math.tau,10) for x in (-half,half) for z in (-6,6)})
    def apron(angle):
        dx,dz=math.cos(angle),math.sin(angle)
        span=min(half/max(abs(dx),1e-9),6/max(abs(dz),1e-9))
        return (dx*3.47,dz*3.47),(dx*span,dz*span)
    for i,a in enumerate(angles):
        (x,z),(u,v)=apron(a)
        (nx,nz),(nu,nv)=apron(angles[(i+1)%len(angles)])
        F(shell,[(x,1.02,z),(u,1.02,v),(nu,1.02,nv),(nx,1.02,nz)],'junctionDeck')
        F(shell,[(u,0,v),(nu,0,nv),(nu,1.02,nv),(u,1.02,v)],'junctionInk')
        F(shell,[(x,.84,z),(x,1.02,z),(nx,1.02,nz),(nx,.84,nz)],'districtSteel')
    # Fixed feeder rails face each side of the quarter-turn deck, inside the reservation.
    for offset in (-.67,.67):
        start=math.sqrt(3.48**2-(abs(offset)-.045)**2)
        B(shell,(offset,1.068,(start+5.97)/2),(.085,.07,5.97-start),'loftSill')
        B(shell,((start+half)/2,1.068,offset),(half-start,.07,.085),'loftSill')
    # Workshop buffer stops terminate each alignment on this elevated inspection floor.
    for offset in (-.67,.67):
        B(shell,(offset,1.218,5.61),(.15,.28,.27),'junctionInk',omit=('bottom',))
        B(shell,(half-.22,1.218,offset),(.26,.28,.15),'junctionInk',omit=('bottom',))
    # The south stair tower keeps the original threshold and lapped cedar flank.
    door=w*.32
    wall(shell,(1.75,half,1.02,9.0),(0,-5.88,0),(1,0,0),(0,-1,0),
         [(door-.57,door+.57,1.02,3.42)],'districtZinc',.24,joined=(0,1,2,3),siding=True,interior='wharfAsh')
    B(shell,(door,2.20,5.78),(1,2.36,.09),'junctionRed',omit=('bottom',))
    frame(shell,door-.57,door+.57,-6.015,1.02,3.42,'loftBrass',.085)
    B(shell,(door,.97,6.47),(1.7,.1,.94),'step',omit=('north',))
    for i in range(6):
        h=(6-i)*.17
        B(shell,(door,h/2,7.09+i*.30),(1.7,h,.30),'step')
    for side in (-1,1):
        x=door+side*.78
        R(shell,(x,1.97,6.9),(x,.98,8.88),.028,'junctionCream')
        for j in (0,3):
            z=6.95+j*.6;h=max(0,1.02-(z-6.95)*.51)
            B(shell,(x,h+.48,z),(.04,.96,.04),'rowTrim')
    # The west party wall and rear brickwork receive the shadow through the two open car portals.
    # Two tall work lights are cut through this wall. Framing and the neighboring
    # buildings remain visible through them; the grip fitter can sight his table.
    bites=[(-4.05,-1.66,3.22,6.18),(-1.06,1.52,3.22,6.18),(2.12,4.46,3.22,6.18)]
    wall(shell,(-5.84,5.84,1.02,8.72),(-half+.15,0,0),(0,1,0),(-1,0,0),bites,
         'wharfAsh',.25,joined=(0,1,2,3),interior='wharfAsh')
    for a,b,y0,y1 in bites:
        # Horizontal wall parameter points north, along Blender +Y.
        z0,z1=-b,-a
        sx=-half+.285
        F(glass,[(sx,y0,z0),(sx,y1,z0),(sx,y1,z1),(sx,y0,z1)],'junctionGlass')
        for z in (z0,(z0+z1)/2,z1):B(shell,(sx+.04,(y0+y1)/2,z),(.095,y1-y0+.14,.092),'junctionInk')
        for y in (y0,4.32,y1):B(shell,(sx+.06,y,(z0+z1)/2),(.105,.082,z1-z0+.15),'loftCopper')
    B(shell,(-half+.305,2.03,0),(.12,1.88,11.40),'junctionSteel')
    B(shell,(-half+.394,3.04,0),(.17,.15,11.53),'loftCopper')
    # End wall inspection crane: a running chain, spoked drums and a yellow hook
    # connect visibly to the beam carried by the rear portal columns.

    B(shell,(0,4.86,-5.86),(w-.04,7.68,.24),'wharfAsh',omit=('bottom',))
    B(shell,(0,5.83,-5.46),(w-.62,.31,.28),'junctionSteel')
    for x in (-2.61,1.42):
        B(shell,(x,5.66,-5.21),(.68,.40,.20),'junctionInk')
        R(shell,(x,5.55,-5.24),(x,5.55,-4.95),.27,'loftBrass',12)
        R(shell,(x,5.55,-4.94),(x,5.55,-4.90),.17,'junctionInk',12)
        for a in range(6):
            dy=.23*math.cos(a*math.tau/6);dx=.23*math.sin(a*math.tau/6)
            R(shell,(x,5.55,-4.88),(x+dx,5.55+dy,-4.88),.02,'loftCopper',4)
        for dx in (-.22,.22):
            R(shell,(x+dx,5.54,-5.05),(x+dx,3.08,-5.05),.021,'loftBrass')
        R(shell,(x-.22,3.08,-5.05),(x+.22,3.08,-5.05),.037,'loftBrass')
        R(shell,(x,3.06,-5.05),(x,2.77,-5.05),.045,'amber')
        R(shell,(x,2.77,-5.05),(x+.15,2.85,-5.05),.045,'amber')
    for z in (-5.57,5.48):
        for x in (-half+.30,half-.30):
            B(shell,(x,4.12,z),(.25,6.20,.42),'junctionInk',omit=('bottom','top'))
            for face in (-1,1):
                B(shell,(x,4.12,z+face*.24),(.48,6.196,.07),'districtSteel',omit=('top','bottom'))
            R(shell,(x,6.12,z),(x*.63,7.35,z),.095,'junctionSteel',4)
    # Sawtooth upper bays face east. Each canted copper blade has its own blue clerestory.
    for i,(left,right,low,high) in enumerate(((-half,-1.24,6.98,10.15),(-1.24,1.68,7.54,11.32),(1.68,half,8.03,12.08))):
        folded_plate(shell,[(left,low,-6.0),(right,high,-6.0),(right,high,6.01),(left,low,6.01)],.15,
                     'wharfZinc','wharfBasalt')
        bottom=(7.54,8.03,6.56)[i]
        for sign in (-1,1):
            z=sign*5.79
            F(shell,[(left,6.53,z),(right,6.53,z),(right,high-.16,z),(left,low-.16,z)],'quayStone')
        for j in range(6):
            z0=-5.82+j*1.94
            F(glass,[(right,bottom,z0),(right,high-.17,z0),(right,high-.17,z0+1.88),(right,bottom,z0+1.88)],'junctionGlass')
            B(shell,(right,(high-.17+bottom)/2,z0),(.08,high-.17-bottom,.07),'junctionInk')
        # The outermost monitor has protected outward-facing fins, with no
        # new solid ceiling over its light shaft.
        if i==2:
            for y in (7.61,8.90,10.19,11.47):
                B(shell,(right+.085,y,0),(.21,.095,11.72),'junctionSteel')
            for z in (-4.8,-2.4,0,2.4,4.8):
                R(shell,(right+.11,6.8,z),(right+.11,11.79,z),.037,'loftCopper',4)
        for y in (bottom,high-.19):B(shell,(right,y,0),(.145,.14,11.87),'loftCopper')
    for z in (-5.64,5.45):
        B(shell,(0,6.48,z),(w-.24,.27,.34),'junctionInk')
        R(shell,(-half+.20,6.31,z),(-1.50,5.35,z),.083,'junctionSteel',4)
        R(shell,(1.50,5.35,z),(half-.20,6.31,z),.083,'junctionSteel',4)
    B(shell,(half-.07,6.40,0),(.30,.28,11.52),'junctionSteel')
    east_block_instrument(shell)
    # Inside the inspection bay, lit jambs, a relief map and directional rail end stops.
    for z in (-3.8,0,3.8):
        B(shell,(-half+.26,4.6,z),(.075,.12,2.85),'exchangeAmber')
    for x in (-2.5,0,2.5):
        B(shell,(x,4.28,-5.7),(.078,3.7,.068),'loftCopper')
    B(shell,(0,4.78,-5.68),(4.73,.085,.065),'junctionGlass')
    shell.object('Rowhouse_09_Shell',mat,root)
    glass.object('Rowhouse_09_Glazing',glassmat,root)
    pivot=E('East_Junction_Pivot',root,(0,1.033,0),role='cable-car-turntable')
    cable_car(moving)
    moving.object('East_Junction_Carriage',mat,pivot)


def east_controller(mesh,glass,w):
    """The neighboring signal office has a double-height projecting watching bay."""
    for yy in (3.68,6.34):window(mesh,glass,-1.75,1.75,6.01,yy+.12,yy+2.3)
    # Both mullioned stories project into one copper-faced trapezoid; interior windows stay recessed.
    for y in (3.73,6.32,8.70):
        folded_plate(mesh,[(-2.45,y,5.915),(2.45,y,5.915),(1.65,y,7.16),(-1.65,y,7.16)],.13,'junctionSteel','loftCopper')
    for x in (-1.63,1.63):
        B(mesh,(x,6.17,7.11),(.11,4.95,.12),'junctionInk')
        for y in (4.22,7.08):
            R(mesh,(x*.98,y,7.09),(x*1.45,y+.9,6.04),.05,'loftBrass',4)
    for i in range(5):
        x=-1.28+i*.38
        B(mesh,(x,8.46,7.11),(.22,.11,.08),'junctionGlass')


def quay_roof_studio(shell, glazing, index, w, eave):
    """Glazed workroom above the quay, with an accessible waterside loggia."""
    half=w/2
    front={1:2.05,2:3.03,3:1.10,4:2.44,6:2.72,7:1.56,8:2.32}[index]
    west=-half+.32
    east=half-(1.30 if index in (2,4,7) else .36)
    back=-5.82
    roof=eave+{1:2.83,2:3.08,3:2.94,4:3.14,6:2.88,7:3.05,8:2.82}[index]
    cx=(west+east)/2
    # Separate the exposed terrace and soffit from the roof slab over the room.
    # The inner west bay is the stair from the studio below. The aperture
    # continues through the terrace slab, with headroom above the top treads.
    stair_left=west+.17
    stair_width=1.04
    opening=(stair_left-.023,stair_left+stair_width+.023,-4.632,-.65)
    for a,b,c,d in outside_stair_aperture((-half-.135,half+.135,-6.19,6.19),opening):
        B(shell,((a+b)/2,eave,(c+d)/2),(b-a,.24,d-c),'quayLimestone',face_tones={'bottom':'rowSoffit'})
    # Folded steel closed-riser flight with timber treads, between side walls.
    # Continual soffit and closed cheeks avoid hidden faces between each tread.
    left,right=stair_left,stair_left+stair_width
    profile=[(-.142,6.34)]
    for j in range(16):
        z=-.142-j*.28
        bottom=6.34+(eave+.12-6.34)*j/16
        top=6.34+(eave+.12-6.34)*(j+1)/16
        F(shell,[(left,bottom,z),(right,bottom,z),(right,top,z),(left,top,z)],'districtZinc')
        F(shell,[(left,top,z),(right,top,z),(right,top,z-.28),(left,top,z-.28)],'timberLight')
        profile.extend([(z,top),(z-.28,top)])
    profile.extend([(-4.622,eave-.07),(-.142,6.16)])
    for x,edge in ((left,profile),(right,list(reversed(profile)))):
        F(shell,[(x,y,z) for z,y in edge],'graphite')
    F(shell,[(left,6.16,-.142),(left,eave-.07,-4.622),(right,eave-.07,-4.622),(right,6.16,-.142)],'rowSoffit')
    B(shell,(cx,roof,(back+front)/2),(east-west+.48,.24,front-back+.84),
      'quayLimestone',face_tones={'bottom':'timberLight'})
    B(shell,(cx,roof+.15,(back+front)/2),(east-west+.38,.06,front-back+.72),'roofSeam',omit=('bottom',),face_tones={'north':'roofFascia'})
    low,high=eave+.12,roof-.12
    yc=(low+high)/2
    B(shell,(cx,yc,back),(east-west,high-low,.19),'quayStone',omit=('top','bottom'))
    for xx in (west,east):
        B(shell,(xx,yc,(back+front)/2),(.18,high-low,front-back-.19),'quayStone',omit=('top','bottom'))
    # Sliding leaves meet at offset tracks; there is a full-height way out to the deck.
    bay=(east-west-.24)/4
    for j in range(4):
        left=west+.12+j*bay
        plane=front-(j%2)*.055
        F(glazing,[(left,low+.06,plane),(left+bay,low+.06,plane),
                   (left+bay,high-.04,plane),(left,high-.04,plane)],'glass')
        B(shell,(left+.024,yc,plane+.027),(.048,high-low,.068),'graphite',omit=('top','bottom'))
    for y in (low+.026,high-.026):
        B(shell,(cx,y,front),(east-west-.22,.052,.19),'districtZinc',omit=('bottom' if y<yc else 'top',))
    table(shell,cx,low,front-1.60,2.2,.86)
    chair(shell,cx,low,front-2.50,0,'roomSage')
    rail(shell,glazing,-half+.04,half-.04,5.98,low)
    for xx in (-half+.04,half-.04):
        F(glazing,[(xx,low+.08,-5.85),(xx,low+.08,5.98),(xx,low+1.04,5.98),(xx,low+1.04,-5.85)],'glass')
        R(shell,(xx,low+1.10,-5.85),(xx,low+1.10,5.98),.024,'graphite')
        for zz in (-5.84,-3,-.25,2.8,5.88):
            B(shell,(xx,low+.54,zz),(.044,1.08,.044),'graphite',omit=('top','bottom'))
    # Privacy screen at the adjoining end of the loggia, fixed between sill and eave.
    for j in range(5):
        xx=west+.18+j*.195
        B(shell,(xx,yc,front+.21),(.045,high-low,.26),'districtZinc',omit=('top','bottom'))


QUAY_LOGGIA_DEPTHS = {2:8.13,3:7.72,7:8.29}


def sliding_terrace_doors(shell,glazing,ribbon,floor,timber=False):
    # Four top-hung glass leaves. One is parked behind its neighbour,
    # leaving a full doorway from the room to its terrace.
    bay=(2*ribbon-.04)/4
    for panel,slot in enumerate((0,0,2,3)):
        left=-ribbon+.02+slot*bay
        depth=(5.78 if timber else 5.98)-(.08 if panel==1 else 0)
        F(glazing,[(left+.036,floor+.02,depth),(left+bay-.036,floor+.02,depth),
                   (left+bay-.036,floor+2.23,depth),(left+.036,floor+2.23,depth)],'glass')
        for x in (left+.018,left+bay-.018):
            B(shell,(x,floor+1.124,depth),(.036,2.212,.066 if timber else .055),
              'timber' if timber else 'districtZinc',omit=('top','bottom'))
        if timber:
            for y in (floor+.063,floor+2.185):
                B(shell,(left+bay/2,y,depth+.012),(bay-.072,.074,.094),'timberLight',
                  omit=('east','west'))
            if panel==1:
                B(shell,(left+bay-.084,floor+1.07,depth+.045),(.036,.25,.042),'bronze')
    if timber:
        for sign in (-1,1):
            B(shell,(sign*(ribbon-.032),floor+1.14,5.89),(.064,2.26,.252),'timberLight',
              omit=('top','bottom','west' if sign<0 else 'east'))
    B(shell,(0,floor+2.264,5.82 if timber else 5.96),(2*ribbon-.04,.072,.19),'districtZinc',omit=('top',))
    # The room slab stops just inside the reveal. A continuous sill
    # bridges to the balcony and the open slot has no transverse frame.
    B(shell,(0,floor-.028,(5.799+6.004)/2),(2*ribbon-.04,.09,6.004-5.799),
      'districtZinc',omit=('north','south'))


def coastal_trough(mesh,x,floor,z,width,depth,phase,shrub_height):
    # A folded zinc rim and tapered mineral body sit on two recessed feet.
    for foot in (-.32,.32):
        B(mesh,(x+width*foot,floor+.035,z),(width*.24,.07,depth-.11),'districtZinc',omit=('bottom','top'))
    soil_y=floor+.44
    def rim(y,w,d):
        return [(x+sx*w/2,y,z+sz*d/2) for sx,sz in ((-1,-1),(1,-1),(1,1),(-1,1))]
    heel=rim(floor+.07,width-.10,depth-.09)
    lip=rim(soil_y+.04,width,depth)
    inside=rim(soil_y+.04,width-.068,depth-.068)
    soil=rim(soil_y,width-.068,depth-.068)
    for i in range(4):
        j=(i+1)%4
        F(mesh,[heel[i],heel[j],lip[j],lip[i]],'quayStone')
        F(mesh,[lip[i],lip[j],inside[j],inside[i]],'wharfZinc')
        F(mesh,[inside[i],inside[j],soil[j],soil[i]],'districtZinc')
    F(mesh,soil,'coastSoil')
    def leaf(base,angle,reach,height,spread,bend,tone):
        # The keel catches side light and the tip turns down with gravity.
        p,y,q=base;dx,dz=math.cos(angle),math.sin(angle)
        def at(length,across,rise):
            return (p+dx*length-dz*across,y+rise,q+dz*length+dx*across)
        left=at(reach*.48,spread,height*.65)
        right=at(reach*.48,-spread,height*.62)
        keel=at(reach*.53,0,height*.85)
        tip=at(reach,0,height-bend)
        for face,pigment in (([base,left,keel],tone),([base,keel,right],'coastOlive'),
                             ([keel,left,tip],tone),([keel,tip,right],'coastLaurel')):
            F(mesh,face,pigment)
    # Three fanning clumps grow out of separate crowns. Folded blades have
    # unequal lengths and inclinations, leaving gaps through to the glass.
    for tuft in range(3):
        center=(x+width*(tuft-1)*.28,soil_y-.012,z+.045*math.sin(tuft+phase))
        for n in range(8):
            a=phase+tuft*.87+n*2.39996
            height=.285+.23*(.5+.5*math.sin(n*3.19+phase+tuft))+.055*(tuft==0)
            length=.17+.16*(.5+.5*math.cos(a+tuft))
            leaf(center,a,length,height,.035+.011*(n%3),.13+.04*(n%2),'coastSage')
    # A salt-tolerant shrub breaks the grass silhouette with branching stems
    # and paired, upright leaves. The wood grows directly out of the soil.
    base=(x-width*.14,soil_y-.012,z-.05)
    fork=(base[0]+.045,soil_y+.33*shrub_height,base[2]+.012)
    R(mesh,base,fork,.030,'walnut',6)
    for branch in range(4):
        a=phase+branch*2.40;dx,dz=math.cos(a),math.sin(a)
        h=shrub_height*(.74+.15*math.cos(branch+phase));reach=.245+.095*(branch%2)
        tip=(fork[0]+dx*reach,soil_y+h,fork[2]+dz*reach)
        R(mesh,fork,tip,.017,'walnut',5)
        # Staggered sprays model the leafy volume above the glass guard.
        # The irregular ring is deepest on the sun-facing tip of the shoot.
        for spray in (.63,1.0):
            center=tuple(v+(w-v)*spray for v,w in zip(fork,tip))
            cx,cy,cz=center
            radius=.19 if spray==1.0 else .16
            bottom=(cx,cy-.095,cz)
            cap=(cx+dx*.05,cy+.18,cz+dz*.05)
            ring=[]
            for n in range(7):
                angle=a+n*math.tau/7+spray
                r=radius*(1+.21*math.sin(n*2.8+phase))
                ring.append((cx+math.cos(angle)*r,cy+.03*math.cos(angle*3),cz+math.sin(angle)*r))
            for n,point in enumerate(ring):
                following=ring[(n+1)%len(ring)]
                F(mesh,[bottom,following,point],'coastLaurel')
                F(mesh,[point,following,cap],('coastSage','coastOlive','coastOlive')[n%3])
        for n in range(5):
            t=.22+n*.172
            node=tuple(v+(w-v)*t for v,w in zip(fork,tip))
            leaf(node,a+(1 if n%2 else -1)*.91,.124+.025*(n%2),.11,.042,.045,
                 'coastSage' if n==4 else 'coastOlive')


def waterfront_loggia(shell, glazing, index, width, eave, ribbon, bayx, doorx):
    # Two storeys of sheltered outdoor workspace, cantilevered above the stoop.
    # Each upper room still opens onto its own usable deck and the stair below
    # stays clear from the pavement up to the front door.
    half=width/2-.20
    front=QUAY_LOGGIA_DEPTHS[index]
    # The lower terrace shelters the full shopfront. The door receives its
    # own downlight, while the glazed workshop annex already lights its bay.
    fixtures=[(doorx,6.52,.64)]
    if index not in WORKSHOP_ANNEXES:
        fixtures.append((bayx,6.98,1.34))
    for x,z,span in fixtures:
        B(shell,(x,3.443,z),(span,.054,.12),'districtZinc',omit=('top',))
        R(shell,(x-span*.43,3.409,z),(x+span*.43,3.409,z),.013,'exchangeAmber',6)
    for floor in (3.68,6.34):
        sliding_terrace_doors(shell,glazing,ribbon,floor,timber=index==7)
        B(shell,(0,floor-.105,(6.004+front)/2),(2*half,.21,front-6.004),
          'quayLimestone',face_tones={'bottom':'timberLight','top':'quayStone'})
        edge=front-.14
        rail(shell,glazing,-half+.20,half-.20,edge,floor)
        for sign in (-1,1):
            x=sign*(half-.20)
            F(glazing,[(x,floor+.08,6.025),(x,floor+.08,edge),
                       (x,floor+1.04,edge),(x,floor+1.04,6.025)],'glass')
            R(shell,(x,floor+1.10,6.025),(x,floor+1.10,edge),.022,'graphite')
        if index==7:
            # Keep the metre-wide sliding exit and the deep central terrace
            # free. The lower trough is against the side, the upper at the front.
            coastal_trough(shell,-3.29,floor,7.64 if floor<6 else 7.72,1.63,.50,
                         .65 if floor<6 else 1.95,1.30 if floor<6 else 1.08)
            if floor>6:
                coastal_trough(shell,1.06,floor,7.76,1.40,.43,4.24,.98)
    # Continue the roof terrace datum forward. Its narrow edge lights the
    # timber soffit while deep side cheeks cast a visible shadow on the glass.
    B(shell,(0,eave,(6.191+front)/2),(2*half,.24,front-6.191),
      'quayLimestone',omit=('north',),face_tones={'bottom':'timberLight'})
    for floor,top in ((3.68,6.13),(6.34,eave-.12)):
        for sign in (-1,1):
            B(shell,(sign*(half-.095),(floor+top)/2,front-.34),(.19,top-floor,.68),
              'quayStone',omit=('top','bottom'),face_tones={'south':'quayLimestone'})
        # A short screen shades the end bay; the middle bays retain an open
        # view to the harbour. Slats meet the slab above and the deck below.
        if index==7:
            # A recessed linear downlight is set back from the guard.
            B(shell,(.37,top-.016,7.04),(2.70,.032,.12),'districtZinc',omit=('top',))
            B(shell,(.37,top-.040,7.04),(2.54,.018,.063),'exchangeDial',omit=('top',))
        side=-1 if index==3 else 1
        for n in range(6):
            x=side*(half-.32-(.245 if index==7 else .20)*n)
            B(shell,(x,(floor+top)/2,front-.38),(.047 if index==7 else .058,top-floor,.16 if index==7 else .35),
              'districtZinc',omit=('top','bottom'))


def townhouse(index,w,tone,root,mat,glassmat):
    if index==9:
        east_car_house(root,mat,glassmat,w)
        return
    structure, glazing=Mesh(),Mesh()
    # Local ground zero. South facade at +6; stoop extends to +9.12.
    floor,eave=1.02,9.0
    # Two waterfront addresses bookend the central gables with distinct pitches.
    ridge={2:13.8,8:11.15}.get(index,12.5)
    if index in UPHILL_SHOPS: uphill_foundation(structure,w)
    else: B(structure,(0,.51,0),(w,1.02,12),'districtSteel',omit=('top',))
    for yy in [floor,3.68,6.34]:
        if index in UPHILL_SHOPS and yy==floor:
            for sign in [-1,1]:
                B(structure,(sign*(w/4+.375),yy-.09,-5.0),(w/2-.97,.18,1.6),'roomFloor')
            B(structure,(0,yy-.09,.805),(w-.32,.18,9.99),'roomFloor',face_tones={'bottom':'roomCeiling'})
        elif index in UPHILL_SHOPS and yy==6.34:
            B(structure,(.87,yy-.09,.8),(w-2.06,.18,10),'roomFloor',face_tones={'bottom':'roomCeiling'})
        else:
            B(structure,(0,yy-.09,0),(w-.32,.18,11.6),'roomFloor',face_tones={'bottom':'roomCeiling'})
    doorx=-w*.32 if index%2==0 else w*.32
    bayx=w*.13 if index%2==0 else -w*.13
    bay_sill=floor if index in WORKSHOP_ANNEXES else floor+.45
    groundholes=[(doorx-.57,doorx+.57,floor,floor+2.4),(bayx-1.6,bayx+1.6,bay_sill,floor+2.25)]
    ribbon=w*.375 if index in (1,2,3,4,7) or index>=10 else 1.75
    upper_sill=.012 if index in QUAY_LOGGIA_DEPTHS or index>=10 else .12
    upperholes=list(WORKING_UPPER_OPENINGS.get(index,
        [(-ribbon,ribbon,yy+upper_sill,yy+2.3) for yy in [3.68,6.34]]))
    wall(structure,(-w/2,w/2,1.02,eave),(0,-5.88,0),(1,0,0),(0,-1,0),groundholes+upperholes,tone,.24,joined=(0,1,2,3),siding="limestone" if index==5 or index>=10 else True,interior='roomOchre')
    for side in [-1,1]:
        if index in UPHILL_SHOPS and side==-1:
            uphill_elevation(structure,glazing,index,w,True)
            continue
        holes=[(-1.2,1.2,yy+.55,yy+2.15) for yy in [floor,3.68,6.34]]
        wall(structure,(-5.88,5.88,1.02,eave),(side*(w/2-.12),0,0),(0,1,0),(side,0,0),holes,tone,.24,joined=(0,1,2,3),siding=index not in UPHILL_SHOPS,interior='roomOchre')
        # inset side windows, each with casing and a central division
        for yy in [floor,3.68,6.34]:
            x=side*(w/2-.13)
            F(glazing,[(x,yy+.55,-1.2),(x,yy+2.15,-1.2),(x,yy+2.15,1.2),(x,yy+.55,1.2)],'glass')
            for z in [-1.2,0,1.2]:B(structure,(side*w/2,yy+1.35,z),(.08,1.75,.07),'rowMetal')
            for y in [yy+.55,yy+2.15]:B(structure,(side*w/2,y,0),(.08,.08,2.5),'rowMetal')
    # Rear has a real centered service door and room windows.
    if index in UPHILL_SHOPS:
        uphill_elevation(structure,glazing,index,w,False)
    else:
        rearholes=[(-.55,.55,floor,floor+2.4),(-3.2,-1.2,4.2,5.8),(1.2,3.2,7,8.6)]
        wall(structure,(-w/2,w/2,floor,eave),(0,5.88,0),(1,0,0),(0,1,0),rearholes,tone,.24,joined=(0,1,2,3),interior='roomOchre')
        B(structure,(0,floor+1.2,-5.95),(1.06,2.4,.07),'navy',omit=('top','bottom'))
        for x,y in [(-2.2,4.2),(2.2,7)]:
            F(glazing,[(x-1,y,-5.95),(x+1,y,-5.95),(x+1,y+1.6,-5.95),(x-1,y+1.6,-5.95)],'glass')
    pitch=ridge-eave
    if index == 10:
        sail_loft(structure,glazing,w)
    elif index == 11:
        drying_terrace(structure,w)
    elif index == 12:
        transit_exchange(structure,glazing,w,eave)
    elif index in (13,14):
        exchange_block(structure,glazing,index)
    elif index == 5:
        workshop_roof(structure,glazing,w,eave)
        B(structure,(0,eave-.05,6.06),(w+.20,.16,.16),'rowTrim')
    elif index == 15:
        harbour_lightwell(structure,glazing,w,eave)
    else:
        quay_roof_studio(structure,glazing,index,w,eave)
    # Corner boards close the lapped returns without extending past the roof.
    for xx in (-w / 2, w / 2):
        for zz in (-5.925, 5.925):
            B(structure,(xx,5.00,zz),(.092,7.94,.176),'rowTrim')
    # Entry recess, door panel, transom, brass handle and a six-step stoop.
    if index == 5:
        # The glazed transom has its own depth, rail and clear aperture.
        B(structure,(doorx,1.937,5.78),(1,1.834,.09),'workshopPaint',omit=('bottom',))
        frame(structure,doorx-.57,doorx+.57,-6.015,floor,floor+2.4,'workshopPatina',.085)
        B(structure,(doorx,2.886,5.989),(1,.071,.115),'workshopPatina')
        F(glazing,[(doorx-.49,2.924,5.932),(doorx+.49,2.924,5.932),
                   (doorx+.49,3.335,5.932),(doorx-.49,3.335,5.932)],'glass')
        B(structure,(doorx+.35,floor+1.03,5.86),(.025,.24,.05),'bronze')
    else:
        B(structure,(doorx,floor+1.18,5.78),(1,2.36,.09),'navy' if index%2 else 'walnut',omit=('bottom',))
        frame(structure,doorx-.57,doorx+.57,-6.015,floor,floor+2.4,'rowTrim',.085)
        B(structure,(doorx+.35,floor+1.03,5.86),(.025,.24,.05),'bronze')
    B(structure,(doorx,floor-.05,6.42),(1.7,.1,1.04),'step')
    F(structure,[(doorx-.57,floor,5.8),(doorx+.57,floor,5.8),
                 (doorx+.57,floor,5.9),(doorx-.57,floor,5.9)],'step')
    for i in range(6):
        h=(6-i)*.17;B(structure,(doorx,h/2,7.09+i*.30),(1.7,h,.30),'step')
    for side in [-1,1]:
        x=doorx+side*.78
        R(structure,(x,1.97,6.9),(x,.98,8.88),.028,'rowTrim')
        for j in range(4):
            z=6.95+j*.6;h=max(0,1.02-(z-6.95)*.51)
            B(structure,(x,h+.48,z),(.04,.96,.04),'rowTrim')
    # Three-sided bay: outer panes are angled 30 degrees, with a deep sill/canopy.
    if index in WORKSHOP_ANNEXES:
        workshop_annex(structure,glazing,index,floor,bayx)
    else:
        pts=[(bayx-1.6,6),(bayx-1.16,6.76),(bayx+1.16,6.76),(bayx+1.6,6)]
        for j in range(3):
            a,b=pts[j],pts[j+1]
            F(glazing,[(a[0],floor+.5,a[1]),(b[0],floor+.5,b[1]),(b[0],floor+2.25,b[1]),(a[0],floor+2.25,a[1])],'glass')
            for yy in [floor+.43,floor+2.3]: R(structure,(a[0],yy,a[1]),(b[0],yy,b[1]),.065,'rowTrim',4)
            B(structure,(a[0],floor+1.35,a[1]),(.075,1.9,.075),'rowMetal')
        B(structure,(pts[-1][0],floor+1.35,pts[-1][1]),(.075,1.9,.075),'rowMetal')
    if index == 5:
        workshop_hood(structure,bayx)
        # Cased panes remain transparent. The raised apron under them
        # closes the timber-clad display base against the building.
        for a,b in zip(pts,pts[1:]):
            apron=[(a[0],floor+.12,a[1]+.016),(b[0],floor+.12,b[1]+.016),
                   (b[0],floor+.409,b[1]+.016),(a[0],floor+.409,a[1]+.016)]
            F(structure,list(reversed(apron)),'workshopPaint')
            R(structure,(a[0],3.007,a[1]+.018),(b[0],3.007,b[1]+.018),
              .029,'workshopPatina',4)
        for dx in [-.57,.57]:
            B(structure,(bayx+dx,2.397,6.779),(.052,1.732,.052),'workshopPatina')
    if index==8:
        signal_office_hood(structure,bayx,doorx)
    if index==5:
        upper_workshop_bay(structure,glazing)
    elif index==8:
        east_controller(structure,glazing,w)
    elif index==6:
        upper_mechanic_windows(structure,glazing)
    elif index in QUAY_LOGGIA_DEPTHS:
        waterfront_loggia(structure,glazing,index,w,eave,ribbon,bayx,doorx)
    elif index>=10:
        # Broad sliding workroom windows face the harbour. Folded baffles
        # protect the co-op terraces while the exchange rooms use glazed guards.
        half=w*.40
        for floor,front in ((3.68,7.41),(6.34,7.12)):
            sliding_terrace_doors(structure,glazing,ribbon,floor)
            B(structure,(0,floor-.09,(6.004+front)/2),(2*half,.18,front-6.004),
              'quayStone',face_tones={'bottom':'timberLight'})
            edge=front-.10
            if index in UPHILL_SHOPS:
                uphill_balcony(structure,-half+.085,half-.085,edge,floor,index)
            else:
                rail(structure,glazing,-half+.085,half-.085,edge,floor)
            for x in (-half+.085,half-.085):
                F(glazing,[(x,floor+.08,6.032),(x,floor+.08,edge),
                           (x,floor+1.05,edge),(x,floor+1.05,6.032)],'glass')
                R(structure,(x,floor+1.10,6.032),(x,floor+1.10,edge),.024,'districtZinc')
    else:
        # Shallow upper balconies: 0.9m deep, framed French doors and slim rails.
        for k,yy in enumerate([3.68,6.34]):
            window(structure,glazing,-ribbon,ribbon,6.01,yy+.12,yy+2.3)
            half,front,offset=w*.37,6.935,0
            if index in CIVIC_ROOFS and (index+k)%3!=0:
                half,front,offset=(2.23,7.23,-.43) if k==0 else (2.05,6.63,.36)
            if index in CIVIC_ROOFS:
                B(structure,(offset,yy-.06,(6+front)/2),(half*2,.2,front-5.95),
                  'districtSteel',face_tones={'bottom':'rowSoffit'})
            else:
                B(structure,(0,yy-.06,6.45),(w*.74,.2,1.05),'rowTrim', face_tones={'bottom':'rowSoffit'})
            rail(structure,glazing,offset-half,offset+half,front,yy)
            for x in [offset-half,offset+half]:
                R(structure,(x,yy+1.1,6.0),(x,yy+1.1,front+.025),.022,'rowMetal')
        # The service-story houses put this datum into the new sill instead.
        for yy in [3.52,6.18]:B(structure,(0,yy,6.03),(w-.04,.09,.12),'rowTrim')
    if index in (5,12,13,14):
        chimney_top=eave+pitch*.51+1.9
        B(structure,(w*.27,chimney_top-1.1,-3.4),(.65,2.2,.7),'step')
        B(structure,(w*.27,chimney_top+.01,-3.4),(.8,.12,.85),'rowTrim')
    if index == 5:
        # Bring the utility work down to street level within the house return.
        x = -w / 2 + .36
        R(structure,(x,1.15,6.13),(x,8.58,6.13),.115,"districtCopper",8)
        R(structure,(x,8.58,6.13),(-1.15,8.58,6.13),.115,"districtCopper",8)
        for y in [1.75, 3.25, 5.15, 7.15]:
            B(structure,(x,y,6.10),(.28,.09,.28),"districtSteel")
        B(structure,(doorx,3.49,6.18),(1.45,.045,.38),"districtSteel")
        R(structure,(doorx-.62,3.45,6.37),(doorx+.62,3.45,6.37),
          .019,"districtSignal",6)
    if index not in CIVIC_ROOFS and index not in QUAY_LOGGIA_DEPTHS and index != 5:
        # The service light is recessed into a hood above the real transom.
        mount=3.50 if index>=10 else 3.52
        span=1.28 if index>=10 else .76
        B(structure,(doorx,mount-.0375,6.49),(span,.075,.19),'districtSteel',omit=('top',))
        R(structure,(doorx-span*.40,mount-.083,6.49),(doorx+span*.40,mount-.083,6.49),.014,'districtSignal',6)
    furnish_rowhouse(structure,index,w,bayx)
    shell=structure.object(f'Rowhouse_{index:02d}_Shell',mat,root)
    if index==10:
        shell.shape_key_add(name='At ease',from_mix=False)
        hauled=shell.shape_key_add(name='Sheet hauled',from_mix=False)
        for i,point in structure.sail_haul.items(): hauled.data[i].co=point
    glazing.object(f'Rowhouse_{index:02d}_Glazing',glassmat,root)


SUMMIT_REAR_GALLERY = (
    (5.33,8.87,.84,2.78),
    (.64,4.15,4.43,6.26),
    (1.96,5.50,8.05,9.90),
)


def summit_north_diffuser(glow, left, right, height, depth, width):
    F(glow,[(left,height-width*.5,depth),(right,height-width*.5,depth),
            (right,height+width*.5,depth),(left,height+width*.5,depth)],'exchangeAmber')


def summit_service_elevation(shell, detail, glass, glow, level, left, right, north, floor, top):
    entry=[(1.4,2.6,floor,floor+2.7)] if level==0 else []
    gallery=SUMMIT_REAR_GALLERY[level]
    openings=[*entry,gallery]
    wall(shell,(left,right,floor,top),(0,-north,0),(1,0,0),(0,1,0),
         openings,'summitRearClay',.3,interior='plaster')
    rear=north-.172
    # Vertical rolled weather panels preserve each opening exactly. A
    # contrasting upper rail follows the same slab datum at every tier.
    boundaries={left,right}
    bays=math.ceil((right-left)/1.18)
    boundaries.update(left+(right-left)*i/bays for i in range(1,bays))
    boundaries.update(value for a,b,_,_ in openings for value in (a,b))
    edges=sorted(boundaries)
    for i,(a,b) in enumerate(zip(edges,edges[1:])):
        if b-a<.06:continue
        opening=next((hole for hole in openings if hole[0]<(a+b)/2<hole[1]),None)
        ranges=[(floor+.15,top-.16)] if not opening else [
            (floor+.15,opening[2]-.025),(opening[3]+.025,top-.16)]
        tone=('summitRearMetal','summitRearPanel','summitRearPanel','summitRearZinc',
              'summitRearMetal','summitRearPanel')[i%6]
        for lo,hi in ranges:
            if hi-lo<.065:continue
            F(shell,[(a+.022,lo,rear),(b-.022,lo,rear),
                     (b-.022,hi,rear),(a+.022,hi,rear)],tone)
    l,r,sill,head=gallery
    # The sill and mitred jamb cover the ends of the rain-screen courses.
    # Rebate the real aperture so passing light shows the thickness.
    for fraction in (0,.59,1):
        x=l+(r-l)*fraction
        B(detail,(x,(sill+head)*.5,north-.073),(.065,head-sill+.045,.104),'summitRearMetal')
    for y in (sill,head):
        B(detail,((l+r)*.5,y,north-.087),(r-l+.082,.08,.13),'summitRearZinc')
    F(glass,[(l+.027,sill+.031,north-.121),(r-.027,sill+.031,north-.121),
             (r-.027,head-.034,north-.121),(l+.027,head-.034,north-.121)],'glass')

    # The family service spine accommodates ventilation plenums, rainwater
    # valves and the home's rear entry. The equipment never enters the
    # stair enclosure or takes floor area from the setbacks.
    F(detail,[(l,sill,north+.137),(r,sill,north+.137),
              (r,head,north+.137),(l,head,north+.137)],
      'summitUtilityBacking' if level==0 else 'summitRearMetal')
    if level==0:
        for x in [l+.61,l+1.37,l+2.13]:
            R(detail,(x,sill+.003,north-.014),(x,head-.004,north-.014),.104,'summitUtilityCopper',6)
            R(detail,(x-.18,sill+.43,north-.035),(x+.18,sill+.43,north-.035),.043,'summitRearMetal',6)
        summit_north_diffuser(glow,l+.25,r-.24,head-.19,north-.023,.058)
    else:
        for index in range(5):
            y=sill+.31+(head-sill-.58)*index/5
            F(detail,[(l+.14,y-.026,north-.053),(r-.14,y-.026,north-.053),
                      (r-.14,y+.062,north+.044),(l+.14,y+.062,north+.044)],
              'summitRearZinc' if index%2==0 else 'summitRearMetal')
        summit_north_diffuser(glow,l+.23,r-.23,head-.15,north+.03,.054)
    # The existing north door is outside the new utility glazing and gets
    # a durable hood at its own head. Nothing stands across its threshold.
    if level==0:
        folded_plate(detail,[(1.33,2.84,north-.16),(1.39,2.754,north-.353),
                             (2.62,2.754,north-.353),(2.68,2.84,north-.16)],
                     .047,'summitRearZinc','summitRearMetal')
        summit_north_diffuser(glow,1.61,2.38,2.75,north-.325,.034)


def summit(root,mat,glassmat,watermat,glowmat):
    shell,detail,glass,water,glow=Mesh(),Mesh(),Mesh(),Mesh(),Mesh()
    plates=[(0,0,0,24,14),(-2,3.6,-.8,20,12),(1,7.2,-1.2,16,11),(1,10.8,-1.2,16.8,11.6)]
    for i,(x,y,z,w,d) in enumerate(plates):
        # Consistent 2cm edge bevel; single continuous concrete band.
        if i in [1,2]:
            # A real opening follows the full staircase run; every floor has a landing.
            left,right,north,south=x-w/2,x+w/2,z-d/2,z+d/2
            for x0,x1,z0,z1 in outside_stair_aperture((left,right,north,south)):
                shell.bevel_box(((x0+x1)/2,-(z0+z1)/2,y-.24),(x1-x0,z1-z0,.48),.02,'concrete')
        else: shell.bevel_box((x,-z,y-.24),(w,d,.48 if i<3 else .55),.02,'concrete')
    for level,(cx,y,cz,w,d) in enumerate(plates[:3]):
        south=cz+d/2-2.2;north=cz-d/2+.6;left=cx-w/2+.6;right=cx+w/2-.6
        top=y+3.12
        # Keep the north shear piers structural while giving the rear of
        # the house a terrace-scaled mechanical and weather-service facade.
        summit_service_elevation(shell,detail,glass,glow,level,left,right,north,y,top)
        for xx in [left,right]:B(shell,(xx,y+1.56,north-.1),(.24,3.12,.45),'concrete')
        for j in range(math.ceil((right-left)/1.5)+1):
            xx=left+(right-left)*j/math.ceil((right-left)/1.5)
            B(detail,(xx,y+1.56,south),(.06,3.12,.08),'graphite')
        for yy in [y+.05,top-.02]:B(detail,(cx,yy,south),(right-left,.07,.08),'graphite')
        F(glass,[(left,y+.1,south),(right,y+.1,south),(right,top-.06,south),(left,top-.06,south)],'glass')
        # Both long-side returns are fully glazed, mullions exactly spaced in metres.
        for xx in [left,right]:
            F(glass,[(xx,y+.1,north),(xx,y+.1,south),(xx,top-.06,south),(xx,top-.06,north)],'glass')
            nn=math.ceil((south-north)/1.5)
            for j in range(nn+1):B(detail,(xx,y+1.56,north+(south-north)*j/nn),(.08,3.12,.06),'graphite')
            B(detail,(xx,top-.02,(north+south)/2),(.08,.07,south-north),'graphite')
        # Front and side balustrades; north entry remains unblocked.
        rail(detail,glass,cx-w/2+.15,cx+w/2-.15,cz+d/2-.12,y)
        for xx in [cx-w/2+.14,cx+w/2-.14]:
            R(detail,(xx,y+1.1,cz+d/2-.12),(xx,y+1.1,north),.022,'graphite')
            for zz in [north,cz,cz+d/2-.12]:B(detail,(xx,y+.55,zz),(.035,1.1,.035),'graphite')
        # Human-scale oak boards: staggered end joints and close tones avoid
        # the old room-length orange/light racing stripes. The shared stair
        # aperture clips both the recessed joint bed and every board.
        floor_rect=(left,right,north+.2,south-.15)
        for x0,x1,z0,z1 in (outside_stair_aperture(floor_rect) if level in [1,2] else [floor_rect]):
            F(detail,[(x0,y+.004,z0),(x1,y+.004,z0),(x1,y+.004,z1),(x0,y+.004,z1)],'oakJoint')
        for j in range(math.ceil((right-left)/.22)):
            x0=left+j*.22+.0015;x1=min(right,left+(j+1)*.22)-.0015
            offset=(j%3)*.88
            for k in range(-1,math.ceil((south-north)/2.64)+1):
                z0=max(north+.2,north+offset+k*2.64)+.0015
                z1=min(south-.15,north+offset+(k+1)*2.64)-.0015
                if x1<=x0 or z1<=z0:continue
                strip=(x0,x1,z0,z1)
                pieces=outside_stair_aperture(strip) if level in [1,2] else [strip]
                tone=['oakFloor','oakFloorLight','oakFloor','oakFloorShade','oakFloor'][(j*7+k*3)%5]
                for a,b,c,d in pieces:
                    F(detail,[(a,y+.012,c),(b,y+.012,c),(b,y+.012,d),(a,y+.012,d)],tone)
    # Actual north entry door reserves a 1.5m approach; no rail crosses it.
    B(shell,(2,1.35,-6.26),(1.2,2.7,.1),'timber',omit=('west','east','top','bottom'))
    B(detail,(2.43,1.12,-6.34),(.025,.36,.05),'bronze')
    # Raked side strut (a broad engineered wedge rather than a floating rod).
    a=[(11,0,6),(10.1,0,6),(7.2,6.96,-1.7),(8.4,6.96,-1.7)]
    for zz in [-.7,.7]:F(shell,[(x,y,z+zz) for x,y,z in a],'concrete')
    for i in range(4):
        j=(i+1)%4
        F(shell,[(a[i][0],a[i][1],a[i][2]-.7),(a[j][0],a[j][1],a[j][2]-.7),(a[j][0],a[j][1],a[j][2]+.7),(a[i][0],a[i][1],a[i][2]+.7)],'concrete')
    # Both flights share the navigation schema. The 0.8 m southward shift
    # leaves a full-width north landing before the shear wall on every level.
    for yy in SUMMIT_STAIR['levels']:
        first=SUMMIT_STAIR['firstZ'];last=first+(SUMMIT_STAIR['count']-1)*SUMMIT_STAIR['run']
        for i in range(SUMMIT_STAIR['count']):
            B(detail,(SUMMIT_STAIR['x'],yy+(i+1)*SUMMIT_STAIR['rise']-.06,first+i*SUMMIT_STAIR['run']),
              (SUMMIT_STAIR['width'],.12,SUMMIT_STAIR['depth']),'step')
        R(detail,(5.4,yy+1,first),(5.4,yy+4.42,last),.025,'graphite')
        for xx in [4.25,5.35]:R(detail,(xx,yy-.08,first-.14),(xx,yy+3.48,last+.14),.065,'graphite',4)
    # Pool support fascia and actual basin walls, not a floating cyan tile.
    # The basin lining is the exposed skin. Do not cap its surrounding
    # support slabs on those same inside planes.
    for x0,x1,z0,z1,omitted in [
        (-9,-7,7,13.5,("east",)), (7,9,7,13.5,("west",)),
        (-7,7,7,9,("east","west","south")),
    ]:
        B(shell,((x0+x1)/2,-.52,(z0+z1)/2),(x1-x0,.6,z1-z0),
          'concrete',omit=omitted)
    B(shell,(0,-.62,8.88),(14,1.2,.24),'waterRim',omit=("east","west"))
    B(shell,(0,-1.15,11.25),(14,.18,4.5),'poolFloor',
      omit=("east","west","south","north"))
    for xx in [-7.12,7.12]:
        B(shell,(xx,-.55,11.25),(.24,1.25,4.5),'waterRim',
          omit=("north","south"))
    B(shell,(0,-.62,13.58),(14.5,1.2,.16),'concrete')
    F(water,[(-7,-.02,9),(7,-.02,9),(7,-.02,13.5),(-7,-.02,13.5)],'water')
    F(water,[(-7,-.04,13.51),(7,-.04,13.51),(7,-.55,13.51),(-7,-.55,13.51)],'waterRim')
    for x0,x1,z0,z1 in [(-9,9,7,9),(-9,-7,9,13.5),(7,9,9,13.5)]:
        for j in range(math.ceil((x1-x0)/.25)):
            x=x0+j*.25
            B(detail,(x+.121,.014,(z0+z1)/2),(min(.242,x1-x),.028,z1-z0),'timber')
    rail(detail,glass,-9,9,13.64,0)
    # Two purposeful loungers placed within the 2m north strip; face the pool.
    for x in [-3.7,-.9]:
        B(detail,(x,.3,8.02),(.76,.14,1.6),'concrete')
        B(detail,(x,.41,8.02),(.7,.1,1.5),'sand')
        for xx in [x-.29,x+.29]:
            for zz in [7.5,8.55]:B(detail,(xx,.15,zz),(.06,.3,.06),'graphite')
        # backrest rises away from water
        F(detail,[(x-.35,.43,7.3),(x+.35,.43,7.3),(x+.35,.79,7.64),(x-.35,.79,7.64)],'sand')
    B(detail,(-2.3,.34,8.05),(.45,.07,.45),'timberLight')
    # Umbrella is an eight-panel taut canopy, shallow and true scale.
    R(detail,(-6,0,7.9),(-6,2.25,7.9),.025,'bronze')
    for i in range(8):
        a=i*math.tau/8;b=(i+1)*math.tau/8
        F(detail,[(-6,2.4,7.9),(-6+1.2*math.cos(a),2.12,7.9+1.2*math.sin(a)),(-6+1.2*math.cos(b),2.12,7.9+1.2*math.sin(b))],'sand')
    # L1 kitchen, dining and south-facing lounge are visible through the glazing.
    B(detail,(-5.2,.48,-3),(4.8,.96,1.2),'concrete')
    B(detail,(-5.2,.99,-3),(5,.07,1.34),'linen')
    R(detail,(-5,.99,-3),(-5,1.26,-3),.2,'graphite',10)
    table(detail,2.2,0,-2,2.6,1.1)
    # Six chairs: three per long side, all turned toward the table.
    for xx in [1.35,2.2,3.05]:
        chair(detail,xx,0,-3.05,0);chair(detail,xx,0,-.95,math.pi)
    B(detail,(-5,.28,1),(3.3,.45,1),'sand');B(detail,(-5,.7,.55),(3.3,.72,.2),'sand')
    # The visible woven surface remains above the timber after quantization.
    F(detail,[(-7.3,.0325,1.2),(-2.7,.0325,1.2),(-2.7,.0325,3.6),
              (-7.3,.0325,3.6)],'linen')
    table(detail,-5,0,2.3,1.25,.65)
    # A five-shelf bookcase with plain, varied spines; no fabricated titles.
    for y in [3.65,4.16,4.67,5.18,5.69,6.2]:B(detail,(-9.4,y,-.4),(.4,.06,4),'timberLight')
    for zz in [-2.4,1.6]:B(detail,(-9.4,4.95,zz),(.4,2.6,.07),'timberLight')
    for k in range(5):
        for j in range(14):B(detail,(-9.35,3.84+k*.51,-2.2+j*.26),(.3,.29+(j%3)*.035,.11+(.02*(j%2))),
              ['sage','rose','cream','book','powder'][j%5],omit=('bottom',))
    # L3 linen bed and reading chair stay within the smaller glass envelope.
    B(detail,(1,7.46,-3.2),(2.1,.4,2.4),'walnut');B(detail,(1,7.73,-3.2),(2,.25,2.3),'linen')
    B(detail,(1,8.05,-4.3),(2.1,1.1,.13),'sand')
    for xx in [.5,1.5]:B(detail,(xx,7.92,-3.95),(.65,.16,.4),'cream')
    # Face the south glazing from solid floor, clear of the stair opening.
    # The bed remains behind/left; the seat has a full forward approach.
    chair(detail,*SUMMIT_READING_CHAIR)
    # Roof stair/plant box and amber octagonal beacon.
    B(shell,(5,11.9,-4.3),(3,2.2,2.4),'concrete')
    R(detail,(5,13,-4.3),(5,14.2,-4.3),.055,'bronze',8)
    R(glow,(5,14.2,-4.3),(5,14.7,-4.3),.25,'amber',8)
    R(detail,(5,14.72,-4.3),(5,14.8,-4.3),.3,'bronze',8)
    for i in range(8):
        a=i*math.tau/8
        R(detail,(5+.24*math.cos(a),14.18,-4.3+.24*math.sin(a)),(5+.24*math.cos(a),14.72,-4.3+.24*math.sin(a)),.012,'bronze',4)
    for name,m,material in [('Structure',shell,mat),('CraftAndInteriors',detail,mat),('Glazing',glass,glassmat),('PoolWater',water,watermat),('BeaconAndScreens',glow,glowmat)]:m.object('Summit_'+name,material,root)


def make():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    root=empty('HomeArchitecture_Root',units='metres',coordinateSystem='Three X east Y up Z south')
    mat=palette_material('Home_MattePalette',.85)
    glass=palette_material('Home_GlassPalette',.17,0,.20)
    water=palette_material('Home_PoolPalette',.23,0,.85)
    glow=palette_material('Home_LightPalette',.7,0,1,1.2)
    anchors={}
    summitroot=E('Summit_Root',root,(-2,SUMMIT_FLOOR,-22),role='architectureModule')
    summit(summitroot,mat,glass,water,glow)
    for name,p in {'Summit_EntryAnchor':[0,SUMMIT_FLOOR,-29.1],'Summit_DeskAnchor':[-4,SUMMIT_FLOOR+4.36,-21.1],
        'Summit_BookshelfAnchor':[-11.4,SUMMIT_FLOOR+4.9,-22.4],'Summit_PoolAnchor':[-2,SUMMIT_FLOOR,-10.75],
        'Summit_BeaconAnchor':[3,SUMMIT_FLOOR+14.45,-26.3],'Summit_HeroTarget':[-2,SUMMIT_FLOOR+4,-22],
        'Summit_UtilityGalleryAnchor':[5.1,SUMMIT_FLOOR+1.81,-28.521],
        'Summit_NorthApproach':[0,SUMMIT_FLOOR,-31.5]}.items():E(name,root,p,role='runtimeAnchor');anchors[name]=p
    rows=[]
    frontcolors=['quayLimestone','quayStone','quayLimestone','quayStone','quayLimestone',
                 'quayStone','quayLimestone','quayStone','districtZinc']
    for i,(x,tone) in enumerate(zip(range(-46,43,11),frontcolors)):
        rows.append((i+1,x,2.6,29,tone,[8.8,9,9.4,9.6][i%4],'front'))
    backcolors=['wharfBasalt','wharfAsh','wharfZinc','wharfBasalt','quayStone','wharfAsh']
    for i,(x,tone) in enumerate(zip(range(-35,21,11),backcolors)):
        rows.append((i+10,x,5.6,7,tone,9.0,'back'))
    reservations=[]
    for i,x,y,z,tone,w,row in rows:
        house=E(f'Rowhouse_{i:02d}_Root',root,(x,y,z),role='architectureModule',row=row,facade='+Z',width=w)
        townhouse(i,w,tone,house,mat,glass)
        if i==13:
            name="Home_ExchangeLanternAnchor"
            p=[v+b+d*.5 for v,b,d in zip((x,y,z),LANTERN_BASE,LANTERN_HEAD_OFFSET)]
            E(name,root,p,role="runtimeAnchor");anchors[name]=p
        if i==12:
            name='Home_ExchangeClockAnchor';p=[x+EXCHANGE_CLOCK[0],y+EXCHANGE_CLOCK[1],z+EXCHANGE_CLOCK[2]]
            E(name,root,p,role='runtimeAnchor');anchors[name]=p
        dx=(-w*.32 if i%2==0 else w*.32)
        name=f'Rowhouse_{i:02d}_EntryAnchor';p=[x+dx,y+1.02,z+6.42]
        E(name,root,p,role='runtimeAnchor');anchors[name]=p
        approach=f'Rowhouse_{i:02d}_ApproachAnchor';p=[x+dx,y,z+9.42]
        E(approach,root,p,role='runtimeAnchor');anchors[approach]=p
        reservations.append({'name':f'Rowhouse_{i:02d}','row':row,'ground':y,'width':w,'boundsXZ':[x-w/2-.34,z-6.4,x+w/2+.34,z+9.12],
            'stoopXZ':[x+dx-.85,z+6.0,x+dx+.85,z+9.12],'frontApproachXZ':[x+dx-.9,z+9.12,x+dx+.9,z+10.62]})
        if i in WORKSHOP_ANNEXES:
            lo,hi,annex=annex_limits(i)
            reservations[-1]['annexXZ']=[x+lo-.05,z+5.9,x+hi+.05,z+annex+.10]
            lx,ly,lz=annex_lamp(i)
            name=f'Home_Annex_{i:02d}_Worklight';p=[x+lx,y+ly,z+lz]
            E(name,root,p,role='runtimeAnchor');anchors[name]=p
        if i==4:
            apron_x,apron_y,start,end,width=PHOTO_APRON
            reservations[-1]['photoApron']={
              'name':'Home_PhotoCounterApron','centerX':x+apron_x,'height':apron_y,
              'start':start,'end':end,'width':width}
            for name,p in {
                'Home_PhotoCounterWorker':[x+PHOTO_WORKER[0],y+PHOTO_WORKER[1],z+PHOTO_WORKER[2]],
                'Home_PhotoCounterWorkingProof':[x+PHOTO_WORKING_PROOF[0],y+PHOTO_WORKING_PROOF[1],z+PHOTO_WORKING_PROOF[2]],
                'Home_PhotoCounterProof':[x+PHOTO_PRINT[0],y+PHOTO_PRINT[1]+.0049,z+PHOTO_PRINT[2]+.0034],
                'Home_PhotoCounterLamp':[x+lx,y+ly,z+lz],
                'Home_PhotoCounterStance':[x+1.22,apron_y,39.41],
                'Home_PhotoCounterLook':[x+1.43,4.48,36.42],
            }.items():
                E(name,root,p,role='runtimeAnchor');anchors[name]=p
    OUT.parent.mkdir(parents=True,exist_ok=True);SOURCE.mkdir(parents=True,exist_ok=True);STATS.parent.mkdir(parents=True,exist_ok=True)
    options=dict(filepath=str(OUT),export_format='GLB',export_yup=True,export_apply=False,export_vertex_color='ACTIVE',
        export_all_vertex_colors=True,export_active_vertex_color_when_no_material=True,export_normals=True,
        export_texcoords=True,export_attributes=True,export_extras=True,export_animations=False,export_cameras=False,
        export_lights=False,export_skins=False,export_morph=True,export_morph_normal=False,export_meshopt_compression_enable=True,export_meshopt_extension='EXT_meshopt_compression')
    supported={p.identifier for p in bpy.ops.export_scene.gltf.get_rna_type().properties}
    bpy.ops.export_scene.gltf(**{k:v for k,v in options.items() if k in supported})
    (SOURCE/'home-architecture-raw.glb').write_bytes(OUT.read_bytes())
    stats={'asset':'models/islands/home-architecture.glb','units':'metres','facadeFacing':'+Z','paletteHex':PALETTE,
        'source':'Original authored polygon geometry interpreting WORLD-SPEC-FULL.md Home, with untouched supplied reference imagery',
        'summitStairApertureXZ':list(SUMMIT_STAIR_APERTURE),
        'summitReadingChair':{'position':list(SUMMIT_READING_CHAIR[:3]),'yaw':SUMMIT_READING_CHAIR[3]},
        'anchors':anchors,'summitFloorHeight':SUMMIT_FLOOR,'summitLevels':[SUMMIT_FLOOR+h for h in [0,3.6,7.2,10.8]],
        'rowhouseCount':15,'rows':{'front':9,'back':6},'reservations':reservations,
        'alleyClearWidthMetres':6.56,'frontStoopExtentZ':38.12,'frontApproachExtentZ':39.62,
        'knownLimitations':['Architecture only: no terrain, site roads, planting, people, cable systems, sea wall or live interactions.',
        'Summit floor26m: regraded hillside with waterfront and both house rows preserved.',
        'Static glazing alpha and water are authored; runtime lighting, transparency sorting and camera review still required.',
        'No collision bodies/navigation mesh. Reservations describe full architectural footprints including balcony, roof and stoop.',
        'Summit stairs share 1.4m apertures across slab and timber finish; decoded headroom is tested separately. Runtime collision and continuous route validation remain unverified.',
        'Rowhouse interior is limited to floor slabs and amber cards behind selected actual apertures; scenery houses have no portfolio content.',
        'No animation, textures, source pixels, invented biography or baked lighting. Browser/phone/M1 acceptance remains with integration.']}
    STATS.write_text(json.dumps(stats,indent=2)+'\n')
    # Archive native editable source before adding render-only camera/light/ground.
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(SOURCE/'home-architecture.blend'))
    if "--no-preview" not in sys.argv:
        render_preview(root,SOURCE)
    print('HOME_ARCHITECTURE_EXPORTED',OUT,OUT.stat().st_size)


def render_preview(root,path):
    scene=bpy.context.scene;scene.render.engine='CYCLES';scene.cycles.samples=24
    scene.render.resolution_x=1600;scene.render.resolution_y=1100;scene.render.resolution_percentage=100
    scene.world=bpy.data.worlds.new('PreviewWorld');scene.world.color=(.52,.55,.57)
    scene.view_settings.view_transform='AgX'
    # render-only site pads make contact readable without exporting false terrain.
    for name,p,s in [('summit_pad',(-2,SUMMIT_FLOOR-.45,-22),(30,.4,25)),('front_pad',(-2,2.35,29),(108,.4,22)),('back_pad',(-7.5,5.35,7),(70,.4,22))]:
        m=Mesh();B(m,p,s,'step');m.object(name,matte_preview(),None)
    sun_data=bpy.data.lights.new('PreviewSun','SUN');sun_data.energy=2.2;sun_data.color=(1,.88,.74);sun_data.angle=.28
    sun=bpy.data.objects.new('PreviewSun',sun_data);scene.collection.objects.link(sun);sun.rotation_euler=(.5,-.6,-.5)
    area_data=bpy.data.lights.new('PreviewSky','AREA');area_data.energy=2500;area_data.shape='DISK';area_data.size=40
    area=bpy.data.objects.new('PreviewSky',area_data);scene.collection.objects.link(area);area.location=(-10,-20,70)
    data=bpy.data.cameras.new('PreviewCamera');camera=bpy.data.objects.new('PreviewCamera',data);scene.collection.objects.link(camera);scene.camera=camera
    for filename,pos,target,scale in [('summit-review.png',(-32,64,14),(-2,51,-20),43),('rowhouses-review.png',(-29,20,56),(-18,9,27),35),('kit-review.png',(-94,94,120),(-3,27,5),145)]:
        camera.location=(pos[0],-pos[2],pos[1]);look=Vector((target[0],-target[2],target[1]))-camera.location
        camera.rotation_euler=look.to_track_quat('-Z','Y').to_euler();data.type='ORTHO';data.ortho_scale=scale
        scene.render.filepath=str(path/filename);bpy.ops.render.render(write_still=True)

def matte_preview():return bpy.data.materials['Home_MattePalette']

if __name__=='__main__':make()
