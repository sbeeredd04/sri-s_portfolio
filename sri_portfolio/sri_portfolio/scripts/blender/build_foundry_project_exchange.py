"""A street relay box. Coordinates are human-scale metres (x right, z front)."""
import bpy, json, math, sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).parent))
from foundry_calibration_hall import build as calibration_hall
from build_made_studio import Mesh, PALETTE, empty, palette_material

PALETTE.update(patina="398782", jade="236D69", mint="7BC1AB", dark="183C47",
               navy="27495C", slate="637984", porcelain="E1D9B9", edge="BCCAC2",
               copper="BA7651", gold="E5B871", wire="374C4A", boot="654B3E",
               brick="A14D38", paper="F3DDB2", ink="536D74", safety="D89B57",
               pilot="F4CF82", paver="849290", stone="74817D", red="AF5448")
PALETTE.update(cobalt="254C77", lapis="193647", rim="92B6BE", ivory="E1DFC9", aqua="9BE0CC", glassW="518899", glassB="245A78", bronze="B28662", skinWarm="BA8668", skinDeep="8B5D48", shadeHair="363942")
layout=json.loads((Path(__file__).parents[2]/"app/lib/foundry-project-exchange-layout.json").read_text())
def xyz(p): return (p[0],-p[2],p[1])
def face(m,pts,c): m.face([xyz(p) for p in pts],c)
def box(m,p,s,c): m.box(xyz(p),(s[0],s[2],s[1]),c)
def roundbox(m,p,s,c,r=.05): m.bevel_box(xyz(p),(s[0],s[2],s[1]),r,c)
def rod(m,a,b,r,c,n=8): m.rod(xyz(a),xyz(b),r,c,n)
def pipe(m,points,r,c,n=8):
    for a,b in zip(points,points[1:]):rod(m,a,b,r,c,n)
def turned(m,x,z,profile,c,n=12):
    rows=[[(x+math.cos(i*math.tau/n)*r,y,z+math.sin(i*math.tau/n)*r) for i in range(n)] for y,r in profile]
    for a,b in zip(rows,rows[1:]):
        for i in range(n):face(m,[a[i],b[i],b[(i+1)%n],a[(i+1)%n]],c)
    face(m,rows[0],c);face(m,list(reversed(rows[-1])),c)
def slab(m,points,y,d,c):
    face(m,[(x,y,z) for x,z in reversed(points)],c)
    face(m,[(x,y-d,z) for x,z in points],c)
    for i,(x,z) in enumerate(points):
        xx,zz=points[(i+1)%len(points)]
        face(m,[(x,y,z),(xx,y,zz),(xx,y-d,zz),(x,y-d,z)],c)
def enamel_letters(m,label,x,y,z,size,tone):
    # Fired lettering on the actual cabinet, sharing its single fittings draw.
    lettering=bpy.data.curves.new("Cabinet lettering","FONT")
    lettering.body=label;lettering.size=size;lettering.resolution_u=3;lettering.align_x="CENTER";lettering.align_y="CENTER"
    obj=bpy.data.objects.new("Lettering tool",lettering)
    bpy.context.scene.collection.objects.link(obj)
    evaluated=obj.evaluated_get(bpy.context.evaluated_depsgraph_get())
    data=evaluated.to_mesh()
    for polygon in data.polygons:
        points=[data.vertices[i].co for i in polygon.vertices]
        face(m,[(x+p.x,y+p.y,z+p.z) for p in points],tone)
    evaluated.to_mesh_clear()
    bpy.data.objects.remove(obj,do_unlink=True)
    bpy.data.curves.remove(lettering)

def build(far):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    root=empty("Foundry_ProjectExchangePanorama" if far else "Foundry_ProjectExchange",units="metres")
    shell,parts,lights,plug,arm,key,cards=[Mesh() for _ in range(7)]
    # A flush apron stops at the existing east-ring paving. Its re-entrant
    # corners follow the landscape cut; the machinery stays behind its mouth.
    x0,y0,z0=layout["center"]
    pad=[(z-z0,x0-x) for x,z in layout["pad"]]
    slab(shell,pad,.018,.095,"paver")
    calibration_hall(shell,parts,lights,far,face,box,rod,pipe,roundbox)
    # Grounded cabinet with a recessed continuous working backplate and drip cap.
    roundbox(shell,(0,.23,-.50),(5.94,.35,1.05),"slate",.12)
    roundbox(shell,(0,.64,-.57),(5.62,.65,.85),"jade",.12)
    roundbox(shell,(0,1.78,-.81),(5.70,1.77,.31),"dark",.11)
    for x in (-1.8,0,1.80):
        roundbox(shell,(x,1.70,-.58),(1.67,1.34,.24),"navy",.085)
    roundbox(shell,(0,.96,-.27),(5.83,.13,.98),"porcelain")
    for x in (-2.83,2.83):
        pipe(shell,[(x,.42,-.88),(x,1.03,.14),(x,2.44,-.46),(x,2.54,-.88)],.085,"patina")
    pipe(shell,[(-2.72,2.46,-.64),(2.70,2.46,-.64)],.066,"copper")
    # A traction-style ceramic line terminal rises through the rear left corner.
    # Its twin blades and wire visibly meet the service riser feeding the box.
    post=-2.78
    turned(shell,post,-1.03,[(.20,.20),(3.83,.12),(3.94,.20)],"jade")
    for x,by in [(post,3.87),(post+.56,3.82)]:
        rod(shell,(x,by-.13,-1.03),(x,by+.69,-1.03),.076,"copper")
        for i in range(4):
            y=by+.085+i*.117
            turned(shell,x,-1.03,[(y-.035,.067),(y,.161-i*.012),(y+.048,.072)],"porcelain",10)
    pipe(shell,[(post,4.54,-1.03),(post-.24,4.77,-1.03),(post-.10,4.94,-1.03),(post+.43,4.64,-1.03),(post+.56,4.51,-1.03)],.052,"copper",8)
    pipe(shell,[(post+.56,3.85,-1.03),(-1.70,3.45,-1.00),(-1.54,2.55,-.74)],.047,"boot",8)
    # Distant visitors see a self-contained, one-draw silhouette.
    if far:
        for x,r,t in ((-1.76,.30,"copper"),(0,.51,"porcelain"),(1.80,.36,"gold")):
            rod(shell,(x,1.70,-.49),(x,1.70,-.33),r,t,10)
        shell.object("ProjectExchange_DistantCabinet",palette_material("RemoteRelayEnamel",.61,.12),root)
        return
    # Proper joinery and rain edge at arm's length. Bus bars physically connect
    # the three stations along the rear plate; real cable and sockets supply them.
    for x in (-2.69,-.91,.91,2.69):
        for y in (1.15,2.24):
            rod(parts,(x,y,-.57),(x,y,-.405),.043,"gold",8)
    for x in (-2.15,1.41):
        for i in range(7):
            box(parts,(x+i*.102,.65,-.122),(.055,.33,.052),"dark")
    # A heavy plug rotating into one of two ceramic patchboard sockets.
    for x,y in ((-2.28,1.98),(-1.68,2.09),(-1.28,1.71)):
        for r,z,c in ((.184,-.44,"porcelain"),(.125,-.363,"copper"),(.067,-.348,"dark")):
            rod(parts,(x,y,z-.05),(x,y,z),r,c,12)
    pipe(parts,[(-2.51,2.34,-.46),(-2.52,1.10,-.25),(-2.21,.85,.07),(-1.92,1.01,.18),(-1.94,1.36,.04)],.052,"boot")
    rod(plug,(0,0,-.09),(0,0,.04),.139,"copper",12)
    pipe(plug,[(0,0,.01),(0,.33,.05),(.12,.53,.01)],.068,"wire")
    rod(plug,(.105,.45,.02),(.151,.62,-.05),.122,"porcelain",12)
    rod(plug,(.151,.62,-.05),(.165,.655,-.16),.053,"gold")
    # A stepping relay with two copper-wound field coils and a legible index.
    for x in (-.60,.60):
        for i in range(7):
            y=1.18+i*.062
            rod(parts,(x,y,-.27),(x,y+.045,-.27),.157,"copper" if i%2 else "gold",10)
        rod(parts,(x,1.10,-.27),(x,1.68,-.27),.083,"wire")
    for r,z,c in ((.531,-.40,"dark"),(.511,-.351,"porcelain"),(.435,-.313,"jade")):
        rod(parts,(0,1.72,z-.09),(0,1.72,z),r,c,28)
    for i in range(17):
        a=-1.21+i*2.42/16
        rod(parts,(math.sin(a)*.441,1.72+math.cos(a)*.441,-.284),(math.sin(a)*.497,1.72+math.cos(a)*.497,-.284),.009,"dark",5)
    pipe(arm,[(0,-.13,0),(0,.31,0),(0,.454,0)],.031,"safety")
    rod(arm,(0,0,-.10),(0,0,.043),.127,"gold",16)
    roundbox(arm,(0,-.112,.01),(.142,.176,.062),"dark",.03)
    # Copper double throw knife with opposed live jaws, return spring and a
    # paper cradle. The original and draft slide out above the shelf together.
    for side in (-1,1):
        x=1.74+side*.36
        roundbox(parts,(x,1.72,-.32),(.192,.20,.22),"mint" if side<0 else "brick")
        for off in (-.043,.043):box(parts,(x+off,1.74,-.185),(.042,.13,.18),"copper")
    rod(key,(0,0,-.13),(0,0,.045),.124,"gold",12)
    for z in (-.028,.055):pipe(key,[(0,0,z),(0,.36,z),(.02,.50,z)],.039,"copper")
    roundbox(key,(.015,.475,.017),(.166,.131,.193),"brick",.036)
    for x in (1.48,2.15):roundbox(parts,(x,1.034,-.16),(.67,.085,.67),"dark",.045)
    for i,(x,c) in enumerate([(-.348,"porcelain"),(.34,"paper")]):
        # Tilt the leaves toward the reader, with a coloured source/draft tab.
        def leaf(dx,dy,dz): return (x+dx,dy,.10+dz)
        pts=[leaf(-.281,.00,0),leaf(.281,.00,0),leaf(.281,.36,-.21),leaf(-.281,.36,-.21)]
        face(cards,pts,c);face(cards,list(reversed(pts)),c)
        face(cards,[leaf(-.24,.02,.002),leaf(-.15,.02,.002),leaf(-.15,.318,-.174),leaf(-.24,.318,-.174)],"jade" if i==0 else "brick")
        for k,w in enumerate((.31,.225,.255)):
            y=.24-k*.059;z=-y*.583+.014
            pipe(cards,[leaf(-.104,y,z),leaf(-.104+w,y,z)],.009,"ink",4)
    for x,label in [(-1.80,"SoDA"),(0,"GitCue"),(1.80,"Agentex")]:
        roundbox(parts,(x,2.49,-.535),(1.15,.205,.072),"dark",.028)
        enamel_letters(parts,label,x,2.494,-.492,.181,"porcelain")
    for x in (-1.87,0,1.81):
        box(lights,(x,2.391,-.54),(.58,.044,.042),"pilot")
    for x in (-2.72,.36,2.65):
        box(lights,(x,2.79 if x==.36 else 3.27,.13),(.41,.047,.10),"pilot")
    enamel=palette_material("ExchangeFiredEnamel",.62,.10)
    alloy=palette_material("ExchangeContactAlloy",.46,.26)
    shell.object("ProjectExchange_Structure",enamel,root)
    parts.object("ProjectExchange_Fittings",alloy,root)
    lights.object("ProjectExchange_Worklights",palette_material("ExchangeWorklights",.58,0,1,.65),root)
    for data,name,anchor in [(plug,"IntakePlug",(-1.95,1.38,-.13)),(arm,"TimingArm",(0,1.72,-.218)),
                             (key,"ReviewKey",(1.74,1.36,-.12)),(cards,"ProofCards",(1.80,1.046,-.265))]:
        pivot=empty("ProjectExchange_"+name,root,xyz(anchor),role=name)
        data.object("Relay_"+name,alloy,pivot)
for far,out in enumerate(sys.argv[sys.argv.index("--")+1:]):
    build(bool(far))
    if not far:
        master=Path(__file__).resolve().parents[2]/"asset-src/authored/foundry/project-exchange.blend"
        master.parent.mkdir(parents=True,exist_ok=True)
        bpy.context.preferences.filepaths.save_version=0
        bpy.ops.wm.save_as_mainfile(filepath=str(master),compress=True)
    bpy.ops.export_scene.gltf(filepath=out,export_format="GLB",export_extras=True,export_yup=True,
                              export_animations=False,export_vertex_color="ACTIVE",export_normals=True)
