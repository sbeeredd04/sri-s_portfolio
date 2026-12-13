"""Original wheeled picture-house box office and ticket punch, in metres, +Z to the patron."""

from math import sin, cos, pi, tau
from pathlib import Path
import sys
import bpy
from mathutils import Vector


sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_made_studio as kit
from build_harbor_launch import g, face, box, beam, rod, oval, closed_tube

out = Path(sys.argv[sys.argv.index("--") + 1])
bpy.ops.wm.read_factory_settings(use_empty=True)
colors = dict(
    ox="397B77",
    shade="28545B",
    lining="CF7352",
    ivory="E6D8B7",
    brass="C7A35F",
    gold="E0BB74",
    ebony="302F31",
    iron="434D4A",
    teal="3D6260",
    shadeTeal="264D50",
    tealLight="71908A",
    roof="405F5B",
    oak="946746",
    oakLight="C09767",
    board="5D463B",
    paper="F2D99C",
    stock="D69967",
    copper="B67954",
    flag="A95249",
    skin="BE8969",
    skinLight="D69E78",
    skinShade="986751",
    hair="47382E",
    strand="615043",
    cream="E9DBBD",
    apron="38627A",
    fold="4B6565",
    apronLight="EDB059",
    ribbon="526374",
    cuff="DAAE7B",
    straw="DF804D",
    twill="A08458",
    sole="463D39",
    stone="B9A797",
    paleStone="C7B9A4",
    joint="938A7F",
)
kit.PALETTE.update(colors)
mat = kit.palette_material("TicketCarriage_OriginalPaint", 0.75)
root = kit.empty("PierTicket_Root", units="metres", serviceFace="+Z")
body = kit.Mesh()
press = kit.Mesh()
slip = kit.Mesh()


def panel(m, x, y, z, w, h, d, c, r=0.025):
    m.bevel_box(g((x, y, z)), (w, d, h), r, c)


def ring(m, c, r, t, thick, sides=20, n=6, plane="XY"):
    x, y, z = c
    if plane == "XY":
        pts = [
            (x + r * sin(i * tau / sides), y + r * cos(i * tau / sides), z)
            for i in range(sides)
        ]
        normal = (0, 0, 1)
    else:
        pts = [
            (x, y + r * sin(i * tau / sides), z + r * cos(i * tau / sides))
            for i in range(sides)
        ]
        normal = (1, 0, 0)
    closed_tube(m, pts, normal, thick, n, t)


def tyre(m, x, z):
    y = 0.346
    r = 0.320
    ring(m, (x, y, z), r, "ebony", 0.022, 28, 5)
    ring(m, (x, y, z), r - 0.029, "oakLight", 0.019, 24, 4)
    rod(m, (x, y, z - 0.045), (x, y, z + 0.045), 0.079, "iron", 12)
    for i in range(10):
        a = i * tau / 10
        beam(
            m,
            (x + 0.056 * cos(a), y + 0.056 * sin(a), z),
            (x + (r - 0.036) * cos(a), y + (r - 0.036) * sin(a), z),
            0.035,
            0.043,
            "teal",
        )
    for o in [-1, 1]:
        rod(m, (x, y, z + o * 0.043), (x, y, z + o * 0.058), 0.039, "brass", 10)


# Slabs bed into the flat coast beside the outer row of the theatre walk.
for i, (a, b) in enumerate(
    zip([-1.45, -0.93, -0.17, 0.46, 1.03], [-0.93, -0.17, 0.46, 1.03, 1.42])
):
    end = 2.155
    rows = [-1.04, -0.54, 0.02, 0.53, 1.03, end]
    for j, (c, d) in enumerate(zip(rows, rows[1:])):
        if d < c:
            continue
        box(
            body,
            (a + b) / 2,
            -0.016,
            (c + d) / 2,
            b - a - 0.004,
            0.042,
            d - c - 0.004,
            "stone" if (i + j) % 4 else "paleStone",
        )
# Iron bolster, spring leaves and four true axle/wheel pairs.
for x in [-0.77, 0.77]:
    rod(body, (x, 0.346, -0.72), (x, 0.346, 0.72), 0.036, "iron", 9)
    for z in [-0.63, 0.63]:
        tyre(body, x, z)
        for j in range(2):
            beam(
                body,
                (x - 0.27, 0.447 + j * 0.022, z * 0.72),
                (x, 0.386 + j * 0.022, z * 0.72),
                0.045,
                0.017,
                "iron",
            )
            beam(
                body,
                (x, 0.386 + j * 0.022, z * 0.72),
                (x + 0.27, 0.447 + j * 0.022, z * 0.72),
                0.045,
                0.017,
                "iron",
            )
for z in [-0.46, 0.46]:
    box(body, 0, 0.432, z, 2.16, 0.11, 0.087, "board")
panel(body, 0, 0.500, -0.022, 2.29, 0.080, 1.12, "oak")
for j in range(8):
    box(
        body,
        0,
        0.535,
        -0.47 + j * 0.132,
        2.1,
        0.035,
        0.128,
        "oakLight" if j % 3 == 0 else "oak",
    )
# Counter front, rebated panels, locking drawer and open operator floor.
box(body, 0, 0.812, 0.455, 2.22, 0.526, 0.09, "shade")
for i in range(4):
    x = -0.822 + i * 0.549
    panel(body, x, 0.823, 0.515, 0.497, 0.422, 0.054, "ox")
    box(body, x, 0.821, 0.550, 0.398, 0.292, 0.026, "lining")
    box(body, x, 0.821, 0.567, 0.368, 0.258, 0.016, "ox")
for y in [0.607, 1.035]:
    box(body, 0, y, 0.539, 2.22, 0.034, 0.035, "brass")
for side in [-1, 1]:
    x = side * 1.07
    box(body, x, 0.838, -0.024, 0.09, 0.565, 0.98, "ox")
    for z in [-0.45, 0.0, 0.43]:
        box(body, x + side * 0.044, 0.842, z, 0.03, 0.51, 0.035, "brass")
    for y in [0.625, 1.055]:
        box(body, x + side * 0.045, y, -0.021, 0.030, 0.039, 0.91, "brass")
panel(body, 0, 1.117, 0.45, 2.38, 0.105, 0.50, "oak")
box(body, 0, 1.142, 0.687, 2.25, 0.028, 0.031, "brass")
for x in [-1.06, 1.06]:
    for z in [-0.48, 0.50]:
        box(body, x, 1.66, z, 0.082, 1.12, 0.084, "teal")
        box(body, x, 1.725, z + 0.046, 0.024, 0.97, 0.021, "tealLight")
        for y in [1.22, 2.18]:
            box(body, x, y, z, 0.128, 0.048, 0.130, "brass")
# The open back is the operator entrance, with mid-rails at the fixed corners.
for s in [-1, 1]:
    beam(body, (s * 1.051, 1.10, -0.45), (s * 0.64, 1.10, -0.45), 0.049, 0.061, "oak")
    panel(body, s * 0.92, 0.88, -0.466, 0.32, 0.42, 0.075, "ox")
for j in [0, 1]:
    box(
        body, 0.0, 0.426 - j * 0.137, -0.638 - j * 0.114, 0.67, 0.053, 0.144, "oakLight"
    )


# The 1970s street booth has a forward-tilted fiberglass sunshade with
# laminated maple edges and a sweeping, screen-printed three-color band.
for i in range(15):
    x0=-1.32+i*2.64/15;x1=x0+2.64/15
    def top(x,z,dy=0):
        return (x,2.40+.07*x+.045*cos((x+1.3)*1.6)-.042*z+dy,z)
    quad=[top(x0,-.812),top(x1,-.812),top(x1,.816),top(x0,.816)]
    face(body,quad,'tealLight' if i%4==0 else 'teal')
    face(body,[top(x0,.816,-.063),top(x1,.816,-.063),top(x1,-.812,-.063),top(x0,-.812,-.063)],'oakLight')
    for sign in [-1,1]:
        z=sign*.816
        for dy,tone in [(0,'flag'),(-.032,'ivory'),(-.062,'tealLight')]:
            face(body,[top(x0,z,dy),top(x1,z,dy),top(x1,z,dy-.03),top(x0,z,dy-.03)],tone)
for sign in [-1,1]:
    rod(body,(sign*1.037,2.22,.624),(sign*1.22,2.385+.07*sign,-.017),.018,'brass',8)
# Rising waves wrap the lower counter below the existing physical show plate.
for k in range(3):
    for i in range(12):
        x0=.20+i*.070;x1=x0+.071
        y0=.66+.05*k+.105*sin((x0-.2)*3.6);y1=.66+.05*k+.105*sin((x1-.2)*3.6)
        face(body,[(x0,y0,.603),(x1,y1,.603),(x1,y1+.036,.603),(x0,y0+.036,.603)],['flag','stock','ivory'][k])
for z in [-0.744, 0.709]:
    box(body, 0, 2.234, z, 2.41, 0.18, 0.088, "shadeTeal")
    for y in [2.133, 2.327]:
        box(body, 0, y, z, 2.51, 0.023, 0.111, "brass")
# Recessed warm task strip behind the front fascia, aimed back toward the till.
panel(body,0,2.143,.653,1.83,.041,.066,"iron",.012)
panel(body,0,2.119,.647,1.76,.012,.044,"ivory",.005)
for x in [-.90,.90]:
    panel(body,x,2.133,.648,.048,.037,.076,"brass",.008)
# A deep serving hatch with a real brass hand punch and a transverse paper bobbin.
panel(body, 0.265, 1.196, 0.421, 0.493, 0.092, 0.42, "teal")
for x in [0.11, 0.43]:
    panel(body, x, 1.290, 0.365, 0.039, 0.164, 0.26, "iron")
    rod(body, (x, 1.310, 0.285), (x, 1.310, 0.485), 0.024, "brass", 8)
rod(body, (0.08, 1.333, 0.350), (0.477, 1.333, 0.350), 0.038, "iron", 10)
rod(body, (0.155, 1.333, 0.350), (0.403, 1.333, 0.350), 0.103, "paper", 20)
for x in [0.145, 0.418]:
    rod(body, (x - 0.008, 1.333, 0.350), (x + 0.008, 1.333, 0.350), 0.111, "stock", 20)
for r in [0.037, 0.071, 0.096]:
    ring(body, (0.427, 1.333, 0.350), r, "twill", 0.003, 16, 3, "YZ")
rod(body, (0.098, 1.285, 0.555), (0.425, 1.285, 0.555), 0.047, "brass", 14)
box(body, 0.278, 1.230, 0.622, 0.259, 0.035, 0.078, "iron")
for j in range(11):
    x = 0.164 + j * 0.022
    face(
        body,
        [(x, 1.251, 0.634), (x + 0.017, 1.251, 0.634), (x + 0.008, 1.240, 0.648)],
        "brass",
    )
for y, z in [(1.397, 0.442), (1.346, 0.500), (1.305, 0.55), (1.258, 0.607)]:
    if z < 0.6:
        # The broad strip passes over a carriage roller into the cutter.
        face(
            body,
            [
                (0.169, y, z),
                (0.389, y, z),
                (0.389, y - 0.042, z + 0.059),
                (0.169, y - 0.042, z + 0.059),
            ],
            "paper",
        )
# The emitted slip advances through a slit; two scalloped long edges and
# transverse perforations visibly distinguish it from a plain rectangle.
for j in range(14):
    z = 0.595 + j * 0.0118
    end = z + 0.0118
    n = 0.005 if j % 2 == 0 else 0
    face(
        slip,
        [
            (0.167 + n, 1.235 - 0.18 * (z - 0.595), z),
            (0.394 - n, 1.235 - 0.18 * (z - 0.595), z),
            (0.394, 1.235 - 0.18 * (end - 0.595), end),
            (0.167, 1.235 - 0.18 * (end - 0.595), end),
        ],
        "paper",
    )
for j in range(13):
    x = 0.176 + j * 0.016
    box(slip, x, 1.215, 0.710, 0.006, 0.002, 0.003, "board")
# Timetable frame on the carriage cheek and double-sided Fascia lettering.
for x in [-0.64, 0.14]:
    box(body, x, 0.826, 0.592, 0.032, 0.355, 0.023, "brass")
for y in [0.645, 1.008]:
    box(body, -0.249, y, 0.592, 0.81, 0.032, 0.024, "brass")
box(body, -0.249, 0.827, 0.586, 0.76, 0.332, 0.016, "shadeTeal")
leverPivot = (0.087, 1.267, 0.315)
rod(body, (0.046, 1.267, 0.315), (0.151, 1.267, 0.315), 0.043, "brass", 10)
grip = (0.091, 1.387, 0.493)
beam(press, leverPivot, grip, 0.027, 0.030, "iron")
rod(press, (0.059, 1.387, 0.493), (0.138, 1.387, 0.493), 0.022, "board", 10)
# Stacked spare perforated stock sits under her steadying palm.
panel(body,-.155,1.208,.406,.28,.076,.17,"oak",.010)
for i in range(3):
    panel(
        body,
        -.155,
        1.248 + i * 0.005,
        .406,
        0.214,
        0.004,
        0.132,
        "stock" if i % 2 == 1 else "paper",
        0.002,
    )

for mesh, name in [
    (body, "Ticket_CarriageAndApron"),
    (slip, "Ticket_IssuedStrip"),
]:
    mesh.object(name, mat, root)
from ticket_attendant import fit_attendant
fit_attendant(root,leverPivot,grip,out)
hinge = kit.empty("Ticket_PunchPivot", root, g(leverPivot))
obj = press.object("Ticket_PunchLever", mat, hinge)
# Mesh.object retains the supplied absolute vertices; reverse the pivot once.
obj.location = -Vector(g(leverPivot))
for name, point in [
    ("Ticket_CustomerThreshold", (0, 0.005, 0.968)),
    ("Ticket_LeverGrip", grip),
    ("Ticket_PrintedStock", (0.280, 1.223, 0.680)),
]:
    kit.empty(name, root, g(point))
source = (
    Path(__file__).resolve().parents[2]
    / "asset-src/authored/pier-ticket/pier-ticket.blend"
)
source.parent.mkdir(parents=True, exist_ok=True)
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(source),compress=True)
bpy.ops.export_scene.gltf(
    filepath=str(out / "ticket.glb"),
    export_format="GLB",
    export_yup=True,
    export_vertex_color="ACTIVE",
    export_extras=True,
    export_animations=False,
)
