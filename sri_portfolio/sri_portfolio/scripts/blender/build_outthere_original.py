"""Build the public trail from an empty scene. Never imports a BLEND or GLB."""

from pathlib import Path
import json, math, random, sys, os
import bpy
from mathutils import Vector
from mathutils.geometry import delaunay_2d_cdt
from mathutils.kdtree import KDTree

APP = Path(__file__).resolve().parents[2]
HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from outthere_crowns import conifer_geometry
from outthere_gazebo import build_gazebo
from outthere_shore_cypress import build_shore_cypress
from outthere_public_works import Assembly, build_public_works

bpy.ops.wm.read_factory_settings(use_empty=True)
output = Path(os.environ.get("TRAIL_ORIGINAL_OUTPUT", "/tmp/station-trail-original"))
output.mkdir(parents=True, exist_ok=True)
plan = json.loads((HERE / "outthere_site_plan.json").read_text())
nodes = plan["nodes"]
coast = plan["coast"]
lake = [
    (-27, 14),
    (-23, 10),
    (-17, 8),
    (-10, 8),
    (-6, 7),
    (-2, 5.8),
    (2, 5.7),
    (6, 7.8),
    (10, 10.8),
    (13.4, 14.2),
    (15, 19.7),
    (13.4, 24.2),
    (9, 27.2),
    (3, 29.6),
    (-4.4, 32.9),
    (-11.5, 34.7),
    (-18, 33.5),
    (-23, 30.7),
    (-26.2, 27.1),
    (-27.5, 21.4),
]
water_y = 3.89
rng = random.Random(724219)


def mat(name, colour=(1, 1, 1), rough=0.9, vertex=False):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    s = m.node_tree.nodes.get("Principled BSDF")
    s.inputs["Base Color"].default_value = (*colour, 1)
    s.inputs["Roughness"].default_value = rough
    if vertex:
        v = m.node_tree.nodes.new("ShaderNodeVertexColor")
        v.layer_name = "Ink"
        m.node_tree.links.new(v.outputs["Color"], s.inputs["Base Color"])
    m.diffuse_color = (*colour, 1)
    return m


palette = mat("PT_Flat", vertex=True)
water = mat("PT_LakeWater", (0.13, 0.30, 0.30), 0.25)
falls = mat("PT_Falls", (0.57, 0.75, 0.72), 0.35)
glow = mat("PT_Glow", (0.99, 0.73, 0.32))


def native(p):
    x, y, z = p
    return (1.56 * x, -1.56 * z, 1.56 * y - 6)


def mesh(name, points, faces, colours, material=None):
    data = bpy.data.meshes.new(name)
    data.from_pydata([native(p) for p in points], [], faces)
    data.update()
    obj = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(obj)
    data.materials.append(material or palette)
    attr = data.color_attributes.new(name="Ink", type="FLOAT_COLOR", domain="CORNER")
    for p in data.polygons:
        c = colours[p.index] if isinstance(colours, list) else colours
        for loop in p.loop_indices:
            attr.data[loop].color = (*c[:3], 1)
    data.color_attributes.active_color = attr
    return obj


def in_poly(x, z, poly):
    inside = False
    for (a, b), (c, d) in zip(poly, poly[1:] + poly[:1]):
        if (b > z) != (d > z) and x < (c - a) * (z - b) / (d - b) + a:
            inside = not inside
    return inside


def edge_distance(x, z, poly):
    best = 1e6
    for (a, b), (c, d) in zip(poly, poly[1:] + poly[:1]):
        den = (c - a) ** 2 + (d - b) ** 2
        t = min(1, max(0, ((x - a) * (c - a) + (z - b) * (d - b)) / den))
        best = min(best, math.hypot(x - a - t * (c - a), z - b - t * (d - b)))
    return best


def smooth(t):
    t = min(1, max(0, t))
    return t * t * (3 - 2 * t)


bridge_grades = []
for start, end in [("FB_W", "FB_E"), ("J3", "STAIR_TOP"), ("STAIR_TOP", "DOOR")]:
    bridge_grades.append({"width": 2.5, "stations": [nodes[start], nodes[end]]})
stations = []
for route in bridge_grades + plan["routes"] + plan["approaches"]:
    for a, b in zip(route["stations"], route["stations"][1:]):
        a, b = Vector(a), Vector(b)
        n = max(1, math.ceil((b - a).length / 0.6))
        stations.extend((a.lerp(b, i / n), route["width"] / 2) for i in range(n))
tree = KDTree(len(stations))
for i, (p, w) in enumerate(stations):
    tree.insert((p.x, p.z, 0), i)
tree.balance()


# In a switchback two neighbouring trails can differ by several metres in
# elevation. Grade the bank between both treads instead of snapping the ground
# to whichever centreline happens to be nearest at a triangulation vertex.
hill_grades = []
for route in plan["routes"]:
    if route["stations"][0][0] < 8:
        continue
    if not (route.get("startTangent") or route.get("endTangent") or
            route["id"] in ("T3__J2", "T2__T3", "W1__W2", "TARN_VIEW__J5")):
        continue
    path = route["stations"]
    segments = []
    for a, b in zip(path, path[1:]):
        dx, dz = b[0] - a[0], b[2] - a[2]
        segments.append((a, dx, b[1] - a[1], dz, dx*dx + dz*dz))
    hill_grades.append((min(p[0] for p in path)-9, max(p[0] for p in path)+9,
                        min(p[2] for p in path)-9, max(p[2] for p in path)+9,
                        route["width"]*.5, segments))


def graded_hillside(x,z,original):
    total = weighted = 0
    nearest = 9.0
    for left,right,back,front,half,segments in hill_grades:
        if not (left <= x <= right and back <= z <= front):
            continue
        best, height = 81, 0
        for a,dx,dy,dz,den in segments:
            t = max(0,min(1,((x-a[0])*dx + (z-a[2])*dz)/den))
            gap = (x-a[0]-t*dx)**2+(z-a[2]-t*dz)**2
            if gap < best:
                best, height = gap, a[1]+dy*t
        gap = math.sqrt(best)
        nearest = min(nearest,gap)
        margin = max(0,gap-half-.34)
        weight = (1-smooth((gap-6)/3)) / (.12+margin)**2.6
        weighted += weight * (height-.09)
        total += weight
    if total == 0:
        return original
    influence = 1-smooth((nearest-3.0)/5.0)
    return original+(weighted/total-original)*influence


# The coast-facing ridge bends around the camera clearing, then climbs to
# the saddle behind the north headwall. Each station fixes the crest
# elevation above the old coastal terrace and the width of its two flanks.
ridge_stations = [
    (-32.3, 37.5, 0.0, 3.1),
    (-36.0, 32.8, 1.8, 4.8),
    (-37.6, 28.5, 3.5, 6.9),
    (-37.7, 23.4, 3.0, 7.2),
    (-39.3, 18.8, 4.9, 8.8),
    (-39.4, 12.5, 4.2, 8.4),
    (-37.5, 6.7, 8.6, 10.2),
    (-35.8, -0.2, 11.1, 10.8),
    (-33.1, -7.4, 8.5, 9.7),
    (-30.0, -13.7, 13.6, 10.7),
    (-24.2, -20.1, 13.5, 10.6),
    (-20.0, -27.7, 17.4, 9.8),
    (-14.0, -31.5, 12.0, 11.4),
    (-6.0, -36.7, 15.4, 10.5),
    (2.0, -39.8, 8.7, 8.1),
    (10.0, -41.0, 0.0, 6.0),
]


def ridge_section(x, z):
    # Reverse-sloping benches and two uneven scarps give the foreground
    # a rock shoulder. The same section reads as a broken skyline at the
    # trail landing. Blending near the coast and paths happens in ground().
    nearest = 1e6
    height = 0.0
    for a, b in zip(ridge_stations, ridge_stations[1:]):
        dx, dz = b[0] - a[0], b[1] - a[1]
        t = max(0, min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)))
        dist = math.hypot(x - a[0] - t * dx, z - a[1] - t * dz)
        if dist >= nearest:
            continue
        nearest = dist
        width = a[3] + t * (b[3] - a[3])
        # Broader on the landward side, with a visible lower bench.
        bank = dx * (z - a[1]) - dz * (x - a[0])
        s = dist / (width if bank >= 0 else width * .75)
        crown = 1 - smooth(s / .65)
        shoulder = 1 - smooth((s - .42) / .40)
        apron = 1 - smooth((s - .74) / .45)
        height = (a[2] + t * (b[2] - a[2])) * (.47 * crown + .36 * shoulder + .17 * apron)
    return height


def ground(x, z):
    # A moraine below the granite head, an upper saddle and two irregular
    # coastal terraces. Elevations come from this section, the surveyed
    # walking grades and the lake datum, never from an existing surface mesh.
    if not in_poly(x, z, coast):
        return -0.65
    shoreline = edge_distance(x, z, coast)
    lake_edge = edge_distance(x, z, lake)
    if in_poly(x, z, lake):
        return water_y - 0.15 - min(2.6, lake_edge * 0.55)
    hill = 16.4 * math.exp(-(((x - 1) / 25) ** 4) - ((z + 25) / 18) ** 4)
    h = (
        4.68
        + hill
        + 0.62 * math.sin(x * 0.145 + z * 0.063)
        + 0.43 * math.cos(z * 0.231)
        + 0.19 * math.sin(z * 0.445 - x * 0.12)
    )
    h += 4.7 * math.exp(-(((x - 50) / 8.5) ** 2) - ((z - 34) / 7.5) ** 2)
    h += ridge_section(x, z)
    h = (water_y + 0.07) + (h - water_y - 0.07) * smooth(lake_edge / 3.3)
    _, i, dist = tree.find((x, z, 0))
    p, width = stations[i]
    road_weight = 1 - smooth((dist - width - 0.42) / 2.2)
    h = h * (1 - road_weight) + (p.y - 0.24) * road_weight
    if x > 5 and z < -7:
        h = graded_hillside(x,z,h)
    radius = math.hypot((x - 32), (z - 34))
    h += (4.25 - h) * (1 - smooth((radius - 3.8) / 1.7))
    return -0.4 + (h + 0.4) * smooth(shoreline / 3.9)


# Irregular triangulation carries the lake and coast boundaries exactly.
points = []
edges = []


def outline(poly):
    indices = []
    for a, b in zip(poly, poly[1:] + poly[:1]):
        n = max(1, math.ceil(math.dist(a, b) / 1.8))
        for i in range(n):
            indices.append(len(points))
            points.append(
                Vector((a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n))
            )
    edges.extend(zip(indices, indices[1:] + indices[:1]))


outline(coast)
outline(lake)
for ix in range(-29, 40):
    for iz in range(-30, 39):
        x = 1.8 * ix + rng.uniform(-0.38, 0.38)
        z = 1.8 * iz + rng.uniform(-0.38, 0.38)
        if in_poly(x, z, coast):
            points.append(Vector((x, z)))
# Constrained longitudinal edges catch the crest and the face of its bench.
# The rest of the island keeps the existing triangulation density.
for flank in (0, .46, .73):
    previous = None
    for a, b in zip(ridge_stations, ridge_stations[1:]):
        dx, dz = b[0] - a[0], b[1] - a[1]
        length = math.hypot(dx, dz)
        sections = math.ceil(length / 1.4)
        for k in range(sections):
            t = k / sections
            width = a[3] + (b[3] - a[3]) * t
            x = a[0] + t * dx - dz / length * width * flank
            z = a[1] + t * dz + dx / length * width * flank
            if in_poly(x, z, coast) and tree.find((x, z, 0))[2] > 3.2:
                i = len(points)
                points.append(Vector((x, z)))
                if previous is not None:
                    edges.append((previous, i))
                previous = i
            else:
                previous = None
# Give the banks between the eastern traverses enough vertices to describe
# the changing grade between lanes. The low coast keeps its coarser survey.
for row in range(40):
    for col in range(41):
        x = 8.5 + col*.68 + .13*math.sin(row*3.76+col*.92)
        z = -43 + row*.68 + .13*math.cos(row*.72-col*1.96)
        if in_poly(x,z,coast):
            points.append(Vector((x,z)))
for route in bridge_grades + plan["routes"] + plan["approaches"]:
    path = route["stations"]
    for j, p in enumerate(path):
        a = Vector(path[max(0, j - 1)])
        b = Vector(path[min(len(path) - 1, j + 1)])
        norm = Vector((-(b.z - a.z), b.x - a.x)).normalized()
        for side in [-1, 0, 1]:
            points.append(
                Vector((p[0], p[2])) + norm * (side * (route["width"] / 2 + 0.35))
            )
verts, _, faces, _, _, _ = delaunay_2d_cdt(points, edges, [], 0, 0.0005)
surface = [(v.x, ground(v.x, v.y), v.y) for v in verts]
tri = []
tones = []
for f in faces:
    c = sum((verts[i] for i in f), Vector((0, 0))) / len(f)
    x, z = c
    if not in_poly(x, z, coast):
        continue
    y = ground(x, z)
    t = (0.23, 0.267, 0.128) if y > 4.35 else (0.286, 0.262, 0.165)
    if y > 13:
        t = (0.225, 0.247, 0.12)
    if ridge_section(x, z) > .75:
        # Sun-bleached sandstone strikes the steep planes; damp needle
        # litter and short grass collect on the benches between them.
        v0, v1, v2 = (Vector(surface[i]) for i in f)
        normal = (v1 - v0).cross(v2 - v0).normalized()
        if abs(normal.y) < .78:
            t = (.37, .238, .137) if math.sin(y * 1.75 + z * .18) > -.35 else (.129, .103, .083)
        else:
            t = (.197, .218, .105)
    gain = 1 + 0.12 * math.sin(x * 0.31 + z * 0.19) + rng.uniform(-0.04, 0.04)
    tri.append(tuple(reversed(f)))
    tones.append(tuple(v * gain for v in t))
terrain_object = mesh("terrain", surface, tri, tones)
for polygon in terrain_object.data.polygons:
    polygon.use_smooth = True
from mathutils.bvhtree import BVHTree

terrain_bvh = BVHTree.FromPolygons(surface, tri, all_triangles=True)


def supported(x, z):
    hit, _, _, _ = terrain_bvh.ray_cast(Vector((x, 80, z)), Vector((0, -1, 0)))
    if hit is None:
        raise ValueError(f"No terrain at {x},{z}")
    return hit.y


# The lake's independent rim is shared by its banks and its sheet.
cx, cz = -5, 20
lv = [(cx, water_y, cz)] + [(x, water_y, z) for x, z in lake]
lf = [(0, (i + 1) % len(lake) + 1, i + 1) for i in range(len(lake))]
mesh("pool", lv, lf, (0.28, 0.44, 0.4), water)
# Surveyed grading ribbons, width-inclusive and decoupled from bank topology.
pathkit = Assembly()
trail_banks = Assembly()
for route in plan["routes"]:
    path = [Vector(p) for p in route["stations"]]
    strip = []
    margins = {side: [] for side in (-1, 1)}
    for j, p in enumerate(path):
        axis = path[min(j + 1, len(path) - 1)] - path[max(j - 1, 0)]
        seam = route.get("startTangent") if j == 0 else route.get("endTangent") if j == len(path)-1 else None
        if seam:
            axis = Vector(seam)
        n = Vector((-axis.z, 0, axis.x)).normalized() * (route["width"] / 2 + 0.42)
        extension = (
            axis.normalized() * 0.1
            if j == len(path) - 1
            else -axis.normalized() * 0.1
            if j == 0
            else Vector((0, 0, 0))
        )
        if seam:
            extension = Vector((0, 0, 0))
        strip.extend([p + extension - n, p + extension + n])
        # A cut-and-fill shoulder joins each upper trail edge to the measured
        # hillside. Adjacent switchback runs share one level end section.
        if "startTangent" in route or "endTangent" in route:
            for side in margins:
                rim = p + extension + n * side
                toe = rim + n.normalized() * side * .44
                toe.y = supported(toe.x, toe.z) - .035
                # Where two grades cross the same steep granite face, keep
                # the rock cut against the upper edge and clear of the lower lane.
                if rim.y - toe.y > 1.4:
                    toe = rim + n.normalized() * side * .06
                    toe.y = supported(toe.x, toe.z) - .035
                margins[side].extend([rim, toe])
    for side, edge in margins.items():
        for i in range(0,len(edge)-2,2):
            quad=[edge[i],edge[i+1],edge[i+3],edge[i+2]]
            if (quad[1]-quad[0]).cross(quad[2]-quad[0]).y < 0:
                quad.reverse()
            trail_banks.polygon(quad,[(0,1,2),(0,2,3)],(.29,.28,.159))
    fs = [(2 * i, 2 * i + 1, 2 * i + 2) for i in range(len(path) - 1)]
    fs.extend((2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(len(path) - 1))
    pathkit.polygon(strip, fs, (0.47, 0.403, 0.286))
pathkit.emit("trail_continuous", mesh)
trail_banks.emit("Switchback_EarthShoulders", mesh)
build_public_works(mesh, nodes)

# Quartered granite caps break at the outlet and step back under the summit.
# Each course shares a boundary with the next; the shadowed channel is
# hewn into the face rather than built from a stack of intersecting rocks.
# Cross sections run across three offset spurs. The western headwall
# recedes below a high buttress; the lower eastern spur cleaves into
# broad shelves. Separate joints terminate at different heights.
rock_vertices = []
rock_faces = []
rock_colours = []
columns = 49
rows = 19


def cap_height(x):
    left = smooth((x + 14.85) / 13)
    right = smooth((15.5 - x) / 10)
    return (
        4.35
        + 17.75 * min(left, right)
        + 0.24 * math.sin(x * 0.63)
        + 0.11 * math.cos(x * 1.14)
    )


def channel(x, y):
    shoulder = 1.60 * math.exp(-(((x + 7.6) / 3.7) ** 2)) + 1.4 * math.exp(
        -(((x - 7.4) / 3.1) ** 2)
    )
    # Dissolution follows the outlet down; at the lip there is
    # a horizontal feeder behind the falling sheet.
    gutter = 1.52 * math.exp(-(((x + 0.45) / 2.25) ** 4))
    joint = -0.55 * math.exp(-(((x + 5.2 + 0.065 * y) / 0.46) ** 2)) - 0.47 * math.exp(
        -(((x - 5.5 - 0.105 * y) / 0.5) ** 2)
    )
    lower = smooth((18 - y) / 7)
    beds = 0.45 * math.sin(y * 1.37 + 0.081 * x) + 0.24 * math.sin(y * 2.54 + 0.25 * x)
    toe = 2.55 * smooth((9.4 - y) / 5.2) * (1 - math.exp(-(((x + 0.5) / 4.1) ** 2)))
    return (
        8.48
        + shoulder
        + joint
        + gutter * (-1)
        + beds * 0.67
        + toe
        - 4.25 * smooth((y - 16.5) / 4.5)
        - 0.017 * x * x
        + 0.20 * math.sin(x * 0.71 + y * 0.18) * lower
    )


for row in range(rows):
    t = row / (rows - 1)
    for col in range(columns):
        x = -13.3 + 27.4 * col / (columns - 1)
        # Give alternating sections a helical joint rather than horizontal rows.
        offset = t * (1 - t) * math.sin(col * 0.63 + row * 0.55)
        x += 0.37 * offset
        y = 3.32 + (cap_height(x) - 3.32) * t + offset * 0.96
        rock_vertices.append((x, y, channel(x, y)))
base = rows * columns
for col in range(columns):
    x, y, z = rock_vertices[(rows - 1) * columns + col]
    rock_vertices.append(
        (x, min(cap_height(x) + 0.14, 21.98), -3.77 + 0.34 * math.sin(x * 0.41))
    )
    rock_vertices.append((x, 3.02, -7.4 + 0.35 * math.cos(x * 0.4)))


def rockface(ids):
    rock_faces.append(ids)
    center = sum((Vector(rock_vertices[i]) for i in ids), Vector((0, 0, 0))) / len(ids)
    x, y, z = center
    k = (
        0.73
        + 0.14 * math.sin((y + 0.26 * x) * 1.24)
        + 0.14 * math.sin(x * 0.75 + y * 0.22)
    )
    wet = 1 - 0.4 * (1 - smooth((abs(x + 0.45) - 2.15) / 2.6)) * (
        1 - smooth((y - 4.8) / 2.55)
    )
    rock_colours.append(
        ((0.48 + 0.065 * math.sin(x * 0.34)) * k * wet, 0.50 * k * wet, 0.431 * k * wet)
    )


for row in range(rows - 1):
    for col in range(columns - 1):
        a = row * columns + col
        b = a + 1
        c = a + columns
        d = c + 1
        if (row + col) % 3:
            rockface((a, b, c))
            rockface((b, d, c))
        else:
            rockface((a, b, d))
            rockface((a, d, c))
for col in range(columns - 1):
    k = (rows - 1) * columns + col
    i = base + 2 * col
    rockface((k, k + 1, i + 2))
    rockface((k, i + 2, i))
    rockface((i, i + 2, i + 3))
    rockface((i, i + 3, i + 1))
for c in (0, columns - 1):
    side = tuple(
        [r * columns + c for r in range(rows)] + [base + c * 2, base + c * 2 + 1]
    )
    rockface(side if c == 0 else tuple(reversed(side)))
# Short isolated soil-filled ledges are continuous with the headwall.
# Each attaches to the same section's existing vertex and tapers into the joint beneath it.
pockets = []
for row, col in [(4, 8), (8, 14), (13, 10), (6, 37), (11, 33), (15, 38)]:
    anchor = row * columns + col
    x, y, z = rock_vertices[anchor]
    r = 0.37
    cz = z + 1.0
    low = len(rock_vertices)
    rock_vertices.append((x, y - 0.62, z + 0.28))
    ring = len(rock_vertices)
    for j in range(12):
        angle = -math.pi / 2 + math.tau * j / 12
        rock_vertices.append(
            (x + 0.65 * math.cos(angle), y, cz + 0.70 * math.sin(angle))
        )
    mid = len(rock_vertices)
    rock_vertices.append((x, y, cz))
    for j in range(12):
        a = ring + j
        b = ring + (j + 1) % 12
        rockface((mid, b, a))
        rockface((low, a, b))
    rockface((anchor, ring + 1, low))
    rockface((anchor, low, ring + 11))
    rockface((anchor, ring + 11, ring + 1))
    pockets.append(dict(x=x, y=y, z=cz, rootRadius=r))
rock = mesh("rock", rock_vertices, rock_faces, rock_colours)
rock["plantingPockets"] = json.dumps(pockets)
uv = rock.data.uv_layers.new(name="Mineral projection")
for poly in rock.data.polygons:
    for li in poly.loop_indices:
        x, y, z = rock_vertices[rock.data.loops[li].vertex_index]
        uv.data[li].uv = ((x + 0.18 * z) / 2.8, 1 - (y - 0.78 * z + 0.11 * x) / 2.8)


def sheet(name, rows, material, ink):
    pts = []
    faces = []
    for i, row in enumerate(rows):
        pts.extend(row)
        if i:
            w = len(row)
            base = (i - 1) * w
            for j in range(w - 1):
                k = base + j
                faces.extend([(k, k + 1, k + w), (k + 1, k + w + 1, k + w)])
    return mesh(name, pts, faces, ink, material)


def fallrow(x, y, z, width, t):
    result = []
    for j in range(25):
        u = j / 24
        result.append(
            (
                x + (u - 0.5) * width,
                y,
                z
                + math.sin((u - 0.5) * math.pi)
                * (0.055 * math.sin(u * 16 + t * 4) + 0.04 * math.cos(u * 28 + t * 2)),
            )
        )
    return result


fallrows = []
for i in range(35):
    t = i / 34
    fallrows.append(
        fallrow(-0.45, 16.65 - 12.735 * t * t, 8.95 + 1.40 * t, 2.6 + 1.1 * t, t)
    )
sheet("waterfall", fallrows, falls, (0.77, 0.87, 0.83))
sheet(
    "falls_lip",
    [fallrow(-0.45, 16.68, 7.85 + j * 0.22, 2.57, 0.0) for j in range(6)],
    falls,
    (0.58, 0.75, 0.67),
)
sheet(
    "falls_foam",
    [
        fallrow(
            -0.45,
            3.91 + math.sin(j * math.pi / 8) * 0.09,
            10.30 + j * 0.22,
            3.7 + j * 0.13,
            j / 8,
        )
        for j in range(9)
    ],
    falls,
    (0.85, 0.89, 0.82),
)


def hull(name, x, z, yaw):
    # Lapstrake skiffs: their rockers narrow at bow and stern, with
    # two crossing thwarts and a dark open well inside the gunwales.
    boat = Assembly()

    def pos(l, h, w):
        return (
            x + l * math.cos(yaw) - w * math.sin(yaw),
            water_y + h,
            z + l * math.sin(yaw) + w * math.cos(yaw),
        )

    lengths = [-1.92, -1.52, -0.65, 0.45, 1.38, 1.98]
    beam = [0.035, 0.40, 0.62, 0.65, 0.48, 0.018]
    for sign in (-1, 1):
        for j in range(len(lengths) - 1):
            p, q = lengths[j : j + 2]
            bp, bq = beam[j : j + 2]
            for band in range(3):
                lo, hi = band / 3, (band + 1) / 3

                def edge(l, b, t):
                    return pos(
                        l,
                        -0.20 + 0.56 * t + 0.105 * (abs(l) / 2) ** 3,
                        sign * b * (0.44 + 0.56 * t),
                    )

                boat.polygon(
                    [
                        edge(p, bp, lo),
                        edge(q, bq, lo),
                        edge(q, bq, hi),
                        edge(p, bp, hi),
                    ],
                    [(0, 1, 2, 3)],
                    [(0.18, 0.22, 0.18), (0.26, 0.32, 0.25), (0.36, 0.285, 0.15)][band],
                )
            boat.timber(
                pos(p, 0.36 + 0.105 * (abs(p) / 2) ** 3, sign * bp),
                pos(q, 0.36 + 0.105 * (abs(q) / 2) ** 3, sign * bq),
                0.055,
                0.055,
                (0.27, 0.167, 0.079),
            )
    for l in (-0.7, 0.62):
        boat.timber(
            pos(l, 0.19, -0.53), pos(l, 0.19, 0.53), 0.26, 0.06, (0.42, 0.32, 0.19)
        )
    obj = boat.emit(name, mesh)
    # Runtime bobs around the keel, so bake world translation into the
    # object pivot and keep the mesh local to the hull centre.
    from mathutils import Matrix

    origin = Vector(native((x, water_y, z)))
    obj.data.transform(Matrix.Translation(-origin))
    obj.location = origin


hull("lake_skiff_1", -14.7, 17.4, -0.42)
hull("lake_skiff_2", -24, 27.3, 0.61)
cliff_bvh=BVHTree.FromPolygons(rock_vertices,rock_faces)
def summit_bearing(x,z):
    hit,_,_,_=cliff_bvh.ray_cast(Vector((x,80,z)),Vector((0,-1,0)))
    return max(supported(x,z),hit.y if hit is not None else -80)
build_gazebo(mesh, glow, summit_bearing)
build_shore_cypress(mesh, supported)
for i, site in enumerate(
    json.loads((HERE / "outthere_conifer_sites.json").read_text())
):
    v, f, c, contract = conifer_geometry(site, supported, 7219 + 37 * i)
    tree_obj = mesh(site["node"], v, f, c)
    tree_obj["crownCraft"] = json.dumps(contract)

# Articulated bracken fronds occupy discrete soil pockets. A per-plant
# clearance check uses the closest public path, both east bridge leads,
# and the complete camp footprint. No billboard or image foliage.
ferns = Assembly()
for i in range(1600):
    x, z = rng.uniform(-46, 62), rng.uniform(-44, 58)
    if (
        not in_poly(x, z, coast)
        or in_poly(x, z, lake)
        or edge_distance(x, z, lake) < 0.9
    ):
        continue
    _, idx, dist = tree.find((x, z, 0))
    point, width = stations[idx]
    if dist < width + 1.8 or math.hypot(x - 32, z - 34) < 5.8 or (x > 39 and z > 32):
        continue
    y = supported(x, z)
    if y < 3.8 or ((x - 1) / 14) ** 2 + ((z + 0.5) / 11) ** 2 < 1:
        continue
    if math.sin(x * 0.25 + z * 0.11) + math.cos(z * 0.23 - x * 0.07) < 0.7:
        continue
    for j in range(5):
        ang = rng.random() * math.tau
        length = rng.uniform(0.32, 0.78)
        base = Vector((x, y - 0.012, z))
        axis = Vector((math.cos(ang), 0, math.sin(ang))) * length
        wing = Vector((-axis.z, 0, axis.x))
        up = Vector((0, 1, 0))

        def spine(t):
            return base + axis * t + up * (0.52 * length * math.sin(t * 2.5) + 0.10 * t)

        for k in range(1, 5):
            t = k / 5
            span = 0.24 * (1 - t * 0.68)
            for side in (-1, 1):
                ferns.polygon(
                    [
                        spine(t - 0.13),
                        spine(t) + wing * span * side + up * 0.03,
                        spine(t + 0.15),
                    ],
                    [(0, 1, 2)],
                    (0.13 + 0.025 * k, 0.218 + 0.012 * k, 0.08),
                )
ferns.emit("ferns_grove_understory", mesh)


def fronds(kit, x, y, z, size, angle):
    for k in range(8):
        a = angle + math.tau * k / 8
        v = Vector((math.cos(a), 0, math.sin(a))) * size
        n = Vector((-v.z, 0, v.x))
        root = Vector((x, y - 0.012, z))

        def spine(t):
            return (
                root
                + v * t
                + Vector((0, size * (0.42 * math.sin(2.4 * t) + 0.07 * t), 0))
            )

        for k in range(1, 7):
            t = k / 7
            for side in (-1, 1):
                kit.polygon(
                    [
                        spine(t - 0.11),
                        spine(t) + n * (0.19 - 0.09 * t) * side,
                        spine(t + 0.13),
                    ],
                    [(0, 1, 2)],
                    (0.095 + k * 0.013, 0.171 + k * 0.011, 0.066),
                )


ledge = Assembly()
for p in pockets:
    for n in range(3):
        a = n * math.tau / 3
        fronds(
            ledge,
            p["x"] + 0.16 * math.cos(a),
            p["y"],
            p["z"] + 0.16 * math.sin(a),
            0.28 + 0.09 * n,
            a,
        )
ledge.emit("ferns_cliff_ledge", mesh)
bank = Assembly()
shrub = Assembly()
counts = [0, 0]
for i in range(16000):
    x, z = rng.uniform(-38, 27), rng.uniform(4, 41)
    if (
        not in_poly(x, z, coast)
        or in_poly(x, z, lake)
        or not 1.15 < edge_distance(x, z, lake) < 8.9
    ):
        continue
    if abs(x) < 17 and z < 12:
        continue
    _, idx, distance = tree.find((x, z, 0))
    if distance < stations[idx][1] + 2:
        continue
    j = i % 2
    if counts[j] >= 125:
        continue
    y = supported(x, z)
    if y < 3.96:
        continue
    counts[j] += 1
    fronds(
        bank if j == 0 else shrub,
        x,
        y,
        z,
        rng.uniform(0.28, 0.56) if j == 0 else rng.uniform(0.50, 0.74),
        rng.random() * math.tau,
    )
    if counts == [125, 125]:
        break
bank.emit("lake_shore_ferns", mesh)
shrub.emit("lake_shore_shrubs", mesh)

# Cable station with both tall hangers, sheaves and a fixed pedestrian
# landing feeding the station hook. The carrier follows its own taut line.
station = Assembly()
base = Vector(nodes["STATION"])
for offset in (-1.4, 1.4):
    post = base + Vector((offset, 0, -0.75))
    station.timber(
        post - Vector((0, 0.28, 0)),
        post + Vector((0, 3.4, 0)),
        0.18,
        0.22,
        (0.255, 0.168, 0.105),
    )
station.timber(
    base + Vector((-1.6, 3.34, -0.75)),
    base + Vector((1.6, 3.34, -0.75)),
    0.24,
    0.28,
    (0.21, 0.16, 0.12),
)
crossing = __import__("outthere_public_works").crossing
crossing(
    station, base + Vector((0, 0, 0.12)), base + Vector((0, 0, -1.7)), 3.2, rails=False
)
station.emit("cable_station", mesh)
cables = Assembly()
run_a = base + Vector((0, 3.35, -0.75))
run_b = Vector((46, 14.65, -22))
# Align the middle tower with a cable vertex, west of the public switchback.
mid_tower = 14 / 32
for t in (mid_tower, 1):
    top = run_a.lerp(run_b, t)
    foot = Vector((top.x, ground(top.x, top.z), top.z))
    for dx in (-0.45, 0.45):
        cables.timber(
            foot + Vector((dx, 0, 0)),
            top + Vector((dx * 0.5, 0, 0)),
            0.17,
            0.17,
            (0.23, 0.21, 0.16),
        )
    cables.timber(
        top + Vector((-0.7, 0, 0)),
        top + Vector((0.7, 0, 0)),
        0.17,
        0.18,
        (0.18, 0.17, 0.13),
    )


def cablepoint(t):
    p = run_a.lerp(run_b, t)
    span = t / mid_tower if t <= mid_tower else (t - mid_tower) / (1 - mid_tower)
    p.y -= 0.38 * math.sin(math.pi * span) ** 2
    return p


for i in range(32):
    cables.timber(
        cablepoint(i / 32), cablepoint((i + 1) / 32), 0.037, 0.038, (0.09, 0.09, 0.076)
    )
cables.emit("cable_towers", mesh)

# Keyframes are built on anatomical pivots. Body pivots are deliberately
# kept off the wings/neck so flight and pecking never slide supported feet.
from mathutils import Matrix


def pivot(obj, pos):
    v = Vector(native(pos))
    obj.data.transform(Matrix.Translation(-v))
    obj.location = v


def key(obj, prop, axis, frames):
    for frame, val in frames:
        getattr(obj, prop)[axis] = val
        obj.keyframe_insert(data_path=prop, index=axis, frame=frame)
    obj.animation_data.action.name = obj.name + "_" + prop


# The carrier hangs to the outside of the support crossarms. Its floor is
# level through the run; only the suspension follows the sagging wire.
carrier = Assembly()
for lane in range(7):
    carrier.timber(
        (-0.63, -2.61, 0.54 + lane * 0.17),
        (0.63, -2.61, 0.54 + lane * 0.17),
        0.161,
        0.09,
        (0.32, 0.22, 0.13),
    )
for x in (-0.60, 0.60):
    for z in (0.53, 1.61):
        carrier.timber((x, -2.58, z), (x, -1.37, z), 0.057, 0.064, (0.18, 0.19, 0.15))
    carrier.timber(
        (x, -1.37, 0.53), (x, -1.37, 1.61), 0.063, 0.077, (0.25, 0.22, 0.145)
    )
    carrier.timber(
        (x, -1.37, 1.07), (x * 0.4, -0.17, 0), 0.047, 0.062, (0.18, 0.19, 0.16)
    )
carrier.timber((-0.26, -0.10, 0), (0.26, -0.10, 0), 0.12, 0.15, (0.13, 0.14, 0.134))
carrier_object = carrier.emit("trail_observation_car", mesh)
pivot(carrier_object, (0, 0, 0))
for frame, t in [
    (1, 0.065),
    (21, 0.065),
    (81, 0.22),
    (141, 0.43),
    (201, 0.63),
    (261, 0.83),
    (306, 0.965),
    (330, 0.965),
    (391, 0.75),
    (451, 0.55),
    (511, 0.34),
    (571, 0.13),
    (606, 0.065),
    (626, 0.065),
]:
    carrier_object.location = native(cablepoint(t))
    carrier_object.keyframe_insert(data_path="location", frame=frame)
carrier_object.animation_data.action.name = "Observation_car_return"


def plumage(kit, stations, colour):
    # Cross-sections through a beak, neck, chest or tail, in local X.
    sides = 9
    verts = []
    faces = []
    for x, y, z, ry, rz in stations:
        for i in range(sides):
            a = math.tau * i / sides
            verts.append((x, y + ry * math.cos(a), z + rz * math.sin(a)))
    for j in range(len(stations) - 1):
        for i in range(sides):
            a = j * sides + i
            b = j * sides + (i + 1) % sides
            faces.append((a, b, b + sides, a + sides))
    faces.extend(
        [tuple(reversed(range(sides))), tuple(range(len(verts) - sides, len(verts)))]
    )
    kit.polygon(verts, faces, colour)


def bird(name, origin, flying):
    x, y, z = origin
    body = Assembly()

    def stations(items):
        return [(x + xx, y + yy, z, ry, rz) for xx, yy, ry, rz in items]

    plumage(
        body,
        stations(
            [
                (-0.32, 0.065, 0.014, 0.025),
                (-0.1, 0.097, 0.066, 0.086),
                (0.09, 0.13, 0.09, 0.105),
                (0.19, 0.18, 0.051, 0.067),
                (0.24, 0.215, 0.047, 0.055),
                (0.275, 0.208, 0.026, 0.028),
            ]
        ),
        (0.62, 0.643, 0.60) if flying else (0.18, 0.234, 0.219),
    )
    plumage(
        body,
        stations([(0.254, 0.207, 0.026, 0.023), (0.346, 0.196, 0.006, 0.004)]),
        (0.42, 0.27, 0.104),
    )
    if not flying:
        for side in (-1, 1):
            ankle = (x + 0.064, y + 0.02, z + 0.038 * side)
            body.timber(
                ankle,
                (x + 0.102, y + 0.112, z + 0.048 * side),
                0.014,
                0.013,
                (0.22, 0.17, 0.10),
            )
            for dz in (-0.023, 0.023):
                body.timber(
                    ankle,
                    (x + 0.13, y + 0.005, z + 0.038 * side + dz),
                    0.011,
                    0.007,
                    (0.23, 0.17, 0.11),
                )
    obj = body.emit(name, mesh)
    pivot(obj, origin)
    if not flying:
        return obj
    for side in (-1, 1):
        wing = Assembly()
        wing.polygon(
            [
                (x + 0.14, y + 0.15, z),
                (x + 0.12, y + 0.175, z + side * 0.25),
                (x - 0.015, y + 0.19, z + side * 0.43),
                (x - 0.28, y + 0.165, z + side * 0.61),
                (x - 0.2, y + 0.14, z + side * 0.32),
                (x - 0.16, y + 0.115, z),
            ],
            [(0, 1, 4, 5), (1, 2, 3, 4)],
            (0.32, 0.355, 0.346),
        )
        w = wing.emit(name + ("_port" if side > 0 else "_starboard"), mesh)
        pivot(w, (x, y + 0.14, z))
        w.parent = obj
        w.location = (0, 0, 0.14 * 1.56)
        key(
            w,
            "rotation_euler",
            0,
            [
                (1, 0.08 * side),
                (11, 0.42 * side),
                (23, -0.25 * side),
                (37, 0.08 * side),
            ],
        )
    return obj


# The shorebird stands on the upper end of the lake pier. A gull banks
# through a closed lake circuit; the sampler includes the resting pose.
bird("kingfisher_on_dock", (-19.6, 4.632, 8.7), False)
gull = bird("gull_in_flight", (0, 0, 0), True)
for i in range(25):
    t = math.tau * i / 24
    x = -13 + 12 * math.cos(t)
    z = 22 + 6.2 * math.sin(t)
    gull.location = native((x, 9.2 + 0.4 * math.sin(t * 2), z))
    gull.rotation_euler.z = -math.atan2(6.2 * math.cos(t), -12 * math.sin(t))
    gull.keyframe_insert(data_path="location", frame=1 + i * 10)
    gull.keyframe_insert(data_path="rotation_euler", frame=1 + i * 10)
gull.animation_data.action.name = "Gull_lake_circuit"
bpy.context.scene.frame_set(1)
blend = output / "trail-original.blend"
bpy.ops.wm.save_as_mainfile(filepath=str(blend), compress=True)
opts = dict(
    filepath=str(output / "trail-original-raw.glb"),
    export_format="GLB",
    export_yup=True,
    export_vertex_color="ACTIVE",
    export_all_vertex_colors=True,
    export_animations=True,
    export_animation_mode="ACTIONS",
    export_cameras=False,
    export_lights=False,
    export_extras=True,
    export_all_influences=False,
)
props = {p.identifier for p in bpy.ops.export_scene.gltf.get_rna_type().properties}
bpy.ops.export_scene.gltf(**{k: v for k, v in opts.items() if k in props})
print("Original island exported to", output)
