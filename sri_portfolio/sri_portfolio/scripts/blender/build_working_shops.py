"""Two inhabited waterfront workshops, authored in metres. Local +Z is the entrance."""

import math
import json
import sys
from pathlib import Path
import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).parent))
import build_made_studio as kit
from build_harbor_launch import g, box, rod, beam, face, oval, closed_tube

TAU = math.tau
kit.PALETTE.update(
    dict(
        jade="285B60",
        sea="397D79",
        shadow="244446",
        ivory="F0DAB7",
        coral="CD583F",
        orange="E27C43",
        yellow="EABB62",
        pale="FFDC95",
        rose="D67767",
        sky="65A5A2",
        glassSea="78A09A", glassSmoke="849895", glassPewter="789399",
        ink="304452",
        maple="CB9862",
        grain="A77447",
        end="865940",
        bronze="AB8B65",
        slate="4B5A66",
        moss="657463",
        darkSlate="37474F",
        stone="A99A7C",
        stoneLight="C2B193",
        lime="CDBE9D",
        limeLight="DECEAB",
        oak="6B4937",
        oakEdge="946C49",
        iron="434847",
        paper="F2E1BB",
        cream="F1D5B1",
        vellum="BDA477",
        rag="E0CCA4",
        pulp="BBC5A5",
        wet="829B88",
        denim="426377",
        sceneSleeve="DED2BC",
        paperSleeve="3D758E",
        paperWrist="6491A2",
        sceneWrist="C7BAA0",
        paperHand="D38D77",
        scenicHand="735143",
        fold="3F5359",
        cloth="799398",
        stitch="E2AE71",
        skin="9B604C",
        lit="BE8464",
        shade="784C43",
        braid="503D37",
        curl="715448",
        lip="854B49",
        pupil="3F3435",
        milk="E6CDA7",
        linen="C8B999",
        wrap="896251",
        leather="795345",
        black="3F4240",
    )
)
out = Path(sys.argv[sys.argv.index("--") + 1])
kind = sys.argv[sys.argv.index("--") + 2]
bpy.ops.wm.read_factory_settings(use_empty=True)
if kind == "paper":
    kit.PALETTE.update(
        dict(
            oak="766252",
            oakEdge="A48D75",
            end="877969",
            grain="A38A70",
            lime="D8D3C0",
            limeLight="ECEADE",
            stone="B3BAB8",
            stoneLight="CCD2CD",
            maple="C2AE93",
            paper="F4F0DF",
            rag="D8D4C5",
            cream="E9E4D2",
            vellum="BAA48C",
            wet="8DA7A3",
            pulp="99B6AA",
            stainless="A2B1AE", steelEdge="C1CEC6", steelDark="657B79",
            cloth="66869D",
            denim="455F7C",
            leather="43556C",
            iron="455154",
            bronze="A9ADA1",
            rose="BA7180",
            ink="46557E",
            sky="6F9ABB",
        )
    )
label = "Scenery" if kind == "scenery" else "PaperMill"
root = kit.empty(
    "SceneryShop_Root" if kind == "scenery" else "PaperMill_Root",
    units="metres",
    publicFace="+Z",
)
mat = kit.palette_material(label + "_OriginalSurfaces", 0.83)
warm = kit.palette_material(label + "_PracticalGlass", 0.7, emission=0.22)
house, glass, tool, mark = tuple(kit.Mesh() for _ in range(4))


def rect(m, x, y, z, w, h, d, t, r=0.025):
    m.bevel_box(g((x, y, z)), (w, d, h), r, t)


def polygon(m, pts, z, t):
    pts = list(pts)
    if sum(p[0] * q[1] - q[0] * p[1] for p, q in zip(pts, pts[1:] + pts[:1])) < 0:
        pts.reverse()
    face(m, [(x, y, z) for x, y in pts], t)


def slab(m, pts, z0, z1, surface, edge):
    polygon(m, pts, z1, surface)
    face(m, [(x, y, z0) for x, y in reversed(pts)], edge)
    for a, b in zip(pts, pts[1:] + pts[:1]):
        face(
            m,
            [(a[0], a[1], z0), (a[0], a[1], z1), (b[0], b[1], z1), (b[0], b[1], z0)],
            edge,
        )


def ring(m, c, rx, ry, z, r, t, segs=20):
    closed_tube(
        m,
        [
            (
                c + rx * math.cos(i * TAU / segs),
                ry[0] + ry[1] * math.sin(i * TAU / segs),
                z,
            )
            for i in range(segs)
        ],
        (0, 0, 1),
        r,
        5,
        t,
    )


def ball(m, x, y, z, rx, ry, rz, t, n=12):
    oval(
        m,
        [
            (x, y - ry, z, 0.18 * rx, 0.18 * rz),
            (x, y - 0.71 * ry, z, 0.77 * rx, 0.75 * rz),
            (x, y + 0.05 * ry, z, rx, rz),
            (x, y + 0.74 * ry, z, 0.75 * rx, 0.72 * rz),
            (x, y + ry, z, 0.2 * rx, 0.15 * rz),
        ],
        t,
        n,
    )


def footboards(m, width, back, front, palette, level):
    step = 0.192
    rows = int((front - back) / step)
    step = (front - back) / rows
    for i in range(rows):
        split = -0.57 if i % 2 else 0.41
        for l, r in [(-width * 0.5, split), (split + 0.006, width * 0.5)]:
            x = (l + r) / 2
            z = back + step * (i + 0.5)
            box(
                m,
                x,
                level,
                z,
                r - l - 0.005,
                0.062,
                step - 0.004,
                palette[i % len(palette)],
            )
            if i % 2 == 0:
                rod(
                    m,
                    (l + 0.07, level + 0.0315, z + 0.051),
                    (min(r - 0.04, l + 0.26 + i * 0.03), level + 0.0315, z + 0.050),
                    0.002,
                    "end",
                    4,
                )


def rail(m, points, w, color):
    for a, b in zip(points, points[1:]):
        rod(m, a, b, w, color, 8)


def roofside(m, L, R, low, high, span, za, zb, t):
    face(m, [(L, low, za), (L, low, zb), (span, high, zb), (span, high, za)], t)
    face(m, [(span, high, za), (span, high, zb), (R, low, zb), (R, low, za)], t)


# Wet room. Each structural member has a job: the steep loft vents pulp-drying
# sheets above the vat; sloping side stone and scarfed timber carry the arcade.
if kind == "paper":
    floor = 0.145
    from wet_room_envelope import build_wet_room
    panes = kit.Mesh()
    build_wet_room(house, panes)
    # A suspended broad task light sits above the vat. Its opal diffuser
    # occupies the same datum as the evening practical in WorkingShoreShop.
    for x in [-0.43, 0.59]:
        rod(house, (x, 2.39, 0.89), (x, 2.27, 0.89), 0.012, "iron", 6)
    rect(house, 0.08, 2.27, 0.89, 1.15, 0.068, 0.165, "iron", 0.019)
    rect(glass, 0.08, 2.229, 0.89, 1.07, 0.032, 0.13, "milk", 0.012)
    # Rag paper is pressed under felt with small pegs; each sheet sags and
    # curls at its corners instead of sharing a flat wall texture.
    for z, y in [(-0.78, 1.93), (-0.46, 2.12)]:
        rod(house, (-1.46, y, z), (1.46, y, z), 0.015, "oakEdge", 7)
        for j in range(5):
            x = -1.11 + 0.5 * j
            if z > -0.5 and j > 2:
                continue
            face(
                house,
                [
                    (x - 0.177, y - 0.02, z),
                    (x - 0.19, y - 0.44, z + 0.044),
                    (x + 0.18, y - 0.45, z + 0.03),
                    (x + 0.18, y - 0.014, z),
                ],
                "paper" if j % 2 else "cream",
            )
            for dx in [-0.13, 0.13]:
                box(house, x + dx, y - 0.025, z + 0.012, 0.021, 0.075, 0.027, "end")
            if (j % 3 != 1 and z < -0.5) or (j == 1 and z > -0.5):
                # Two ink passes print a small tidal study on the drying
                # test sheet. A slight register shift remains in the overprint.
                def printed(u, v, offset=0.0):
                    return (x + u, y - v, z + 0.003 + 0.101 * v + offset)

                # A two-pass cyanotype of a shoreline fern. Leaflets taper
                # towards the tip; their central vein follows the paper curl.
                for shift,depth,tone in [(-.004,.004,"sky"),(.002,.007,"ink")]:
                    for branch in range(3):
                        base=-.084+.076*branch
                        lean=(-.108,.058,.122)[branch]
                        highest=(.113,.049,.132)[branch]
                        def stem(t):
                            return (base+shift+lean*t*t,.356-(.356-highest)*t)
                        for k in range(6):
                            u,v=stem(k/6)
                            a,b=stem((k+1)/6)
                            face(house,[printed(u-.0015,v,depth),printed(a-.0012,b,depth),
                                        printed(a+.0012,b,depth),printed(u+.0015,v,depth)],tone)
                        for k in range(1,8):
                            t=k/8
                            u,v=stem(t)
                            length=.039*(1-.74*t)
                            for side in [-1,1]:
                                leaf=[(u,v),(u+side*length*.49,v-.014),
                                      (u+side*length,v-.017-length*.34),(u+side*length*.67,v-.002)]
                                face(house,[printed(a,b,depth+.0006) for a,b in leaf],tone)
                rail(
                    house,
                    [printed(-0.125, 0.372, 0.011), printed(0.064, 0.372, 0.011)],
                    0.003,
                    "ink",
                )
                rail(
                    house,
                    [printed(-0.125, 0.388, 0.011), printed(-0.032, 0.388, 0.011)],
                    0.002,
                    "ink",
                )
    from paper_vat import wet_bench
    steel, slurry = kit.Mesh(), kit.Mesh()
    wet_bench(house, steel, slurry)
    steel.object("PaperMill_BrushedVat", kit.palette_material("Wet room | brushed steel", .37, metallic=.47), root)
    slurry.object("PaperMill_PulpWater", kit.palette_material("Wet room | fibre suspension", .23), root)
    root["artReference"] = "Fieldnotes originals 18 and 25 / deckle, drying terrace and wet room"
    root["resident"] = "Fieldnotes wardrobe 10"
    for j in range(7):
        x = -1.29 + j * 0.31
        rect(house, x, 2.31, 1.045, 0.19, 0.19, 0.27, "oakEdge")
else:
    from scenic_print_envelope import build_envelope
    kit.PALETTE.update(panel="50617A", panelMid="586C85", titanium="8798AD",
        trim="B2C5D2", gasket="26313F", soffit="BDAB91", concrete="8793A0",
        warmFloor="AD9C82", glaze="879BAA", glazeBlue="7396AD", cyan="57E4F2",
        soil="47423E", leafRib="899063", leafBlue="486E71", leafGreen="547B65", leafOlive="738755",
        pink="FD7DC8", wine="87416E", workWhite="FFE8BA", signWhite="FCE7F4")

    panes = kit.Mesh()
    build_envelope(house, glass, panes)
    from scenic_print_envelope import fit_shell
    for shell in (house, glass, panes):
        fit_shell(shell)
    # A rolling scenic frame in the light. Inked layers are original flat
    # screen separations: fog, headlands, tide bands and a cut-paper sail.
    for x in [-1.35, 0.49]:
        for z in [-0.73, -0.39]:
            rod(house, (x - 0.035, 0.201, z), (x + 0.035, 0.201, z), 0.067, "black", 10)
        box(house, x, 0.27, -0.56, 0.13, 0.08, 0.57, "jade")
        box(house, x, 1.16, -0.56, 0.061, 1.80, 0.075, "maple")
    box(house, -0.43, 0.59, -0.558, 1.96, 0.08, 0.09, "maple")
    box(house, -0.43, 1.98, -0.558, 1.98, 0.08, 0.096, "maple")
    rect(house, -0.43, 1.285, -0.543, 1.76, 1.31, 0.048, "ivory", 0.009)
    for j in range(7):
        y = 0.71 + j * 0.158
        polygon(
            house,
            [(-1.273, y), (0.423, y), (0.423, y + 0.151), (-1.273, y + 0.151)],
            -0.516,
            ["jade", "sea", "sky", "ivory", "rose", "coral", "orange"][j],
        )

    def disk(m, x, y, z, rx, ry, c):
        polygon(
            m,
            [
                (x + rx * math.cos(TAU * i / 32), y + ry * math.sin(TAU * i / 32))
                for i in range(32)
            ],
            z,
            c,
        )

    disk(house, -0.82, 1.50, -0.506, 0.265, 0.265, "pale")
    polygon(
        house,
        [
            (-1.273, 1.13),
            (-1.273, 1.29),
            (-1.01, 1.32),
            (-0.81, 1.24),
            (-0.53, 1.39),
            (-0.37, 1.34),
            (-0.22, 1.19),
            (0.42, 1.16),
            (0.42, 1.10),
        ],
        -0.495,
        "maple",
    )
    polygon(
        house,
        [
            (-1.273, 1.09),
            (-0.91, 1.17),
            (-0.67, 1.10),
            (-0.39, 1.19),
            (0.10, 1.17),
            (0.42, 1.21),
            (0.42, 1.02),
            (-1.273, 1.02),
        ],
        -0.489,
        "jade",
    )
    polygon(house, [(-0.96, 0.947), (-0.74, 1.31), (-0.74, 0.947)], -0.477, "paper")
    polygon(
        house, [(-1, 0.93), (-0.55, 0.93), (-0.65, 0.88), (-0.88, 0.88)], -0.477, "ink"
    )
    # The second sail is an opaque original ink layer revealed at the squeegee.
    polygon(mark, [(-0.31, 0.956), (0.008, 1.408), (0.008, 0.956)], -0.471, "ivory")
    polygon(mark, [(0.041, 0.955), (0.041, 1.33), (0.23, 0.955)], -0.471, "pale")
    polygon(
        mark,
        [(-0.36, 0.936), (0.24, 0.936), (0.12, 0.87), (-0.25, 0.87)],
        -0.470,
        "ink",
    )
    # Printed-poster rack uprights and shelves behind the compositor.
    for y in [0.57, 1.28, 1.95]:
        box(house, 1.25, y, -0.78, 1.02, 0.045, 0.31, "maple")
    for x in [0.76, 1.75]:
        box(house, x, 1.24, -0.83, 0.063, 1.86, 0.08, "jade")
    for j in range(6):
        x = 0.89 + 0.138 * j
        rod(
            house,
            (x, 1.30, -0.69),
            (x + 0.04, 1.69 + 0.04 * (j % 3), -0.76),
            0.053,
            ["coral", "ivory", "yellow"][j % 3],
            12,
        )
    for i, tone in enumerate(["coral", "jade", "yellow"]):
        x = 0.91 + i * 0.30
        rod(house, (x, 0.602, -0.74), (x, 0.78, -0.74), 0.098, tone, 14)
        rod(house, (x, 0.77, -0.74), (x, 0.796, -0.74), 0.104, "ivory", 14)


def paper_forearm(elbow, palm):
    # A continuous loft over the two wrist bones, contracting at the wrist.
    # The round elbow overlaps the static upper arm through the full rotation.
    start,end=Vector(elbow),Vector(palm)
    axis=(end-start).normalized()
    transverse=Vector((1,0,0))
    transverse=(transverse-axis*transverse.dot(axis)).normalized()
    radial=axis.cross(transverse)
    rings=[]
    sides=10
    for t,wide,deep in ((-.075,.023,.025),(0,.046,.045),
                         (.19,.054,.051),(.46,.050,.043),
                         (.68,.039,.033),(.88,.029,.023),
                         (1,.034,.022)):
        center=start.lerp(end,t)
        ring=[center+transverse*(wide*math.cos(TAU*i/sides))+radial*(deep*math.sin(TAU*i/sides))
              for i in range(sides)]
        rings.append(ring)
    face(tool,rings[0][::-1],"paperHand")
    for a,b in zip(rings,rings[1:]):
        for i in range(sides):
            j=(i+1)%sides
            face(tool,[a[i],a[j],b[j],b[i]],"paperHand")
    face(tool,rings[-1],"paperHand")


def paper_finger(points,r):
    points=[Vector(p) for p in points]
    rings=[]
    for i,p in enumerate(points):
        tangent=points[min(i+1,len(points)-1)]-points[max(0,i-1)]
        normal=Vector((0,0,1))
        cross=tangent.cross(normal).normalized()
        rad=r*(1-.29*i/(len(points)-1))
        rings.append([p+rad*(normal*math.cos(TAU*k/6)+cross*math.sin(TAU*k/6)) for k in range(6)])
    for a,b in zip(rings,rings[1:]):
        for i in range(6):
            j=(i+1)%6
            face(tool,[a[i],a[j],b[j],b[i]],"paperHand")
    face(tool,rings[-1],"paperHand")


def limbs(elbows, palms):
    for i, side in enumerate([-1, 1]):
        elbow = elbows[i]
        palm = palms[i]
        skin = "paperHand" if kind == "paper" else "scenicHand"
        if kind == "paper":
            paper_forearm(elbow,palm)
        else:
            mid=tuple(.46*a+.54*b for a,b in zip(elbow,palm))
            rod(tool,elbow,mid,.050,"sceneSleeve",12)
            rod(tool,mid,palm,.035,skin,10)
            ball(tool,*mid,.054,.046,.052,"sceneWrist",9)
        ball(tool, *palm, 0.045, 0.033, 0.053, skin, 12)
        x,y,z=palm
        for j in range(4):
            offset=(j-1.5)*.014
            if kind=="paper":
                # The two side rails run toward the screen along z; each palm
                # folds its fingers down the outer face of its own side rail.
                points=[(x+side*.011,y+.006,z+offset),(x+side*.028,y-.002,z+offset),(x+side*.032,y-.018,z+offset),(x+side*.022,y-.035,z+offset)]
            else:
                points=[(x+offset,y+.006,z-.006),(x+offset,y+.002,z-.027),(x+offset,y-.017,z-.038),(x+offset,y-.031,z-.029)]
            if kind=="paper":paper_finger(points,.007)
            else:
                for a,b in zip(points,points[1:]):rod(tool,a,b,.007,skin,7)
        if kind=="paper":
            points=[(x-side*.019,y+.007,z-.008),(x-side*.030,y-.009,z-.030),(x-side*.022,y-.030,z-.032)]
        else:
            points=[(x+side*.021,y+.004,z+.008),(x+side*.035,y-.008,z+.013),(x+side*.031,y-.024,z+.005)]
        if kind=="paper":paper_finger(points,.010)
        else:
            for a,b in zip(points,points[1:]):rod(tool,a,b,.010,skin,8)


if kind == "paper":
    # Elbows lie on the mould hinge axis. Both hands lift the same real frame.
    worker=json.loads((Path(__file__).resolve().parents[2]/"app/lib/fieldnotes-papermaker.json").read_text())
    pivot=worker["hinge"]
    kit.PALETTE["paperHand"]=worker["skin"]
    limbs([(x,pivot[1],pivot[2]) for x in worker["elbowX"]],worker["palms"])
    for x in [-0.144, 0.414]:
        box(tool, x, 0.963, 0.308, 0.041, 0.047, 0.356, "oakEdge")
    from paper_vat import VAT
    rail = VAT["frontRail"]
    x,y,z = rail["center"]
    for edge_z in [0.134,z]:
        box(tool, x,y,edge_z, *rail["size"], "oakEdge")
    for j in range(13):
        x = -0.11 + j * 0.04
        rod(tool, (x, 0.954, 0.157), (x, 0.954, 0.464), 0.0028, "bronze", 4)
    # Wet fibres and irregular deckled paper edge remain visible from above.
    pts = [
        (-0.119, 0.156),
        (0.36, 0.156),
        (0.392, 0.175),
        (0.382, 0.205),
        (0.39, 0.248),
        (0.382, 0.277),
        (0.393, 0.357),
        (0.384, 0.405),
        (0.39, 0.46),
        (0.289, 0.457),
        (0.255, 0.466),
        (0.125, 0.458),
        (0.09, 0.469),
        (-0.01, 0.461),
        (-0.108, 0.469),
        (-0.122, 0.436),
        (-0.116, 0.344),
        (-0.125, 0.298),
    ]
    face(tool, [(x, 0.960, z) for x, z in reversed(pts)], "paper")
    for j in range(8):
        x = -0.09 + j * 0.064
        rod(
            tool,
            (x, 0.963, 0.244 + 0.007 * (j % 3)),
            (x + 0.059, 0.963, 0.255 + 0.009 * (j % 3)),
            0.0015,
            "vellum",
            4,
        )
    # Contemporary plain spines and a laminated pulling bench serve this wet room.
    for j in range(3):
        rect(house, -1.1, 0.28 + 0.19 * j, -0.57, 0.62, 0.095, 0.47, "rag", 0.028)
    moving = "PaperMill_MouldAndHands"
else:
    # Artist faces the mounted mesh diagonally; the moving screen bar is pressed
    # against the image, linked to both forearms by a single defined wrist sweep.
    pivot = (0.32, 1.45, -0.33)
    palms = [(0.044, 1.35, -0.427), (0.196, 1.35, -0.427)]
    limbs([(0.320, 1.42, -0.136), (0.320, 1.42, -0.407)], palms)
    box(tool, 0.119, 1.323, -0.44, 0.337, 0.045, 0.038, "maple")
    box(tool, 0.119, 1.298, -0.458, 0.341, 0.037, 0.012, "jade")
    for x in [-0.04, 0.278]:
        rod(tool, (x, 1.321, -0.427), (x, 1.332, -0.427), 0.008, "cream", 8)
    moving = "Scenery_SqueegeeAndHands"
for part, name in [
    (house, label + "_House"),
    (glass, label + "_PracticalPanels"),
]:
    if part.faces:
        obj = part.object(name, warm if part is glass else mat, root)
        if kind == "scenery" and part is house:
            from scenic_print_envelope import enamel_finish
            shell_mat = mat.copy()
            shell_mat.name = "Scenery_PowderCoatAndMaple"
            shell_mat.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = .44
            obj.data.materials[0] = shell_mat
            enamel_finish(obj, shell_mat, Path(__file__).resolve().parents[4] /
                "research/modern-island-series/assets/original-after-hours-05.png")
if kind == "scenery":
    glazing = kit.palette_material("Scenery_SolarGlass", .16, metallic=.23, alpha=.29)
    panes.object("Scenery_ClerestoryGlass", glazing, root)
    from print_room_lining import add_room_lining
    add_room_lining(root)
    from after_hours_fabrication import save_reference
    root["artReference"] = save_reference("05")
    root["resident"] = "After Hours wardrobe 13"

hinge = kit.empty(label + "_ToolHinge", root, g(pivot))
tool.object(moving, mat, hinge).location = -Vector(g(pivot))
if mark.faces:
    mark.object("Scenery_SecondSail", mat, root)
from paper_vat import bake_joinery
if kind == "paper":
    from after_hours_fabrication import save_reference
    panes.object("PaperMill_NorthGlazing",kit.palette_material("Wet room | reeded north lights and clear shopfront",.20,metallic=.12,alpha=.25),root)
    root["artReference"]=save_reference("03","fieldnotes")
    bake_joinery(root, {"PaperMill_House", "PaperMill_BrushedVat"}, levels=32)
else:
    # The rolled shell and bench retain rounded contact shadows on low settings.
    # Quantized vertex shading compresses with the existing palette stream.
    bake_joinery(root, {"Scenery_House"}, levels=10)
base = (
    Path(__file__).resolve().parents[2]
    / "asset-src/authored"
    / ("scenic-print-shop" if kind == "scenery" else "fieldnotes-paper-mill")
)
base.mkdir(parents=True, exist_ok=True)
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(base / (kind + ".blend")))
bpy.ops.export_scene.gltf(
    filepath=str(out / (kind + ".glb")),
    export_format="GLB",
    export_yup=True,
    export_materials="EXPORT",
    export_extras=True,
    export_vertex_color="ACTIVE",
)

if kind == "scenery":
    from scenic_print_envelope import distant_envelope
    distant=kit.Mesh()
    distant_envelope(distant)
    fit_shell(distant)
    obj=distant.object("Scenery_StreetRoof",mat,root)
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.ops.export_scene.gltf(filepath=str(out / "scenery-distant.glb"), use_selection=True,
        export_format="GLB",export_yup=True,export_extras=True,export_vertex_color="ACTIVE")
