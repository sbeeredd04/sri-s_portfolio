"""Printmaker's shed. Original split-redwood frame, carved block, two field workers."""
import bpy, sys, json, os, math
from pathlib import Path
sys.path.insert(0,str(Path(__file__).parent))
from build_made_studio import Mesh, PALETTE, empty, palette_material
from survey_lodge_carpentry import build as build_carpentry,Carpentry
from survey_fern_edition import SHEET,EDITION,PAPER_ART,DIE_ART,atlas_uv,sheet_uv
from mathutils import Vector, Matrix
from out_there_understory import build as understory, spur
PALETTE.update(plate="FFFFFF", tar="3B443D", ink="293F3C", cedar="996B4D", cut="D7AF79", shade="654638",
               red="AF5E45", wash="DFD4B2", grass="797D43", leaf="52724D", paper="E9DAC1",
               sepia="564B3B", green="354E45", straw="CB9C5B", ochre="A86F3C", shirt="586E69",
               hair="4A3730", skin="BD8063", umberSkin="95654E", apron="555743", sole="554638", lime="94A253", fernLight="7E9F61", fescue="627449", paleGrass="A7A06A", dry="9E8252", duff="756851", silt="8D7656")
def xyz(p):return (p[0],-p[2],p[1])
def face(m,p,t):m.face([xyz(v) for v in p],t)
def box(m,p,size,t):m.box(xyz(p),(size[0],size[2],size[1]),t)
def rod(m,a,b,r,t,n=6):m.rod(xyz(a),xyz(b),r,t,n)
bpy.ops.wm.read_factory_settings(use_empty=True)
root=empty('PacificSurveyLodge',units='metres');press,lever=Mesh(),Mesh()
# Keep editable trade groups in the master and batch their material at export.
carpentry = build_carpentry(root)
# A hinged proofing press reproduces the archived fern cyanotype in blue ink.
xx=.59
for x in [xx-.63,xx+.63]:
    for z in [.02,.67]:box(press,(x,.465,z),(.10,.93,.10),'shade')
box(press,(xx,.94,.35),(1.48,.105,.91),'cut')
hinge=(xx,1.105,.101);stroke=math.radians(84)
for dx in (-.48,.48):
    x=xx+dx
    box(press,(x,1.045,hinge[2]),(.074,.102,.104),'green')
    rod(press,(x-.044,hinge[1],hinge[2]),(x+.044,hinge[1],hinge[2]),.050,'ochre',12)
rod(press,(xx-.55,hinge[1],hinge[2]),(xx+.55,hinge[1],hinge[2]),.024,'ink',12)
for dx in (-.32,.32):
    rod(lever,(dx-.057,0,0),(dx+.057,0,0),.037,'ink',12)
    box(lever,(dx,.001,.043),(.083,.022,.082),'ink')
# Closed coordinates. The polymer face lands at 1.062 m and the wooden
# backing clears the paper margins. Grip and pressure ribs share the hinge.
lever.bevel_box(xyz((0,-.025,.299)),(.908,.546,.024),.008,"green")
box(lever,(0,-.035,.299),(.895,.004,.536),'sepia')
corners=[(0,0),(1,0),(1,1),(0,1)]
plate=[]
matrix_uv=[]
for u,v in corners:
    offset_x=((PAPER_ART[0]+u*EDITION)/SHEET[0]-.5)*.88
    offset_z=((PAPER_ART[1]+v*EDITION)/SHEET[1]-.5)*.52
    plate.append((offset_x,-.043,.40-hinge[2]+offset_z))
    matrix_uv.append(atlas_uv(DIE_ART[0]+(1-u)*EDITION,DIE_ART[1]+v*EDITION))
plate_face=len(lever.faces)
face(lever,plate,'plate')
for index,a in enumerate(plate):
    b=plate[(index+1)%4]
    face(lever,[b,a,(a[0],-.036,a[2]),(b[0],-.036,b[2])],'ochre')
for dx in (-.29,.29):
    rod(lever,(dx,.008,.052),(dx,.008,.550),.023,'shade',8)
rod(lever,(.385,-.012,.087),(.385,.031,.455),.031,'ink',8)
rod(lever,(.385,.031,.455),(.316,.093,.610),.026,'ink',8)
rod(lever,(.317,.093,.610),(.166,.093,.610),.039,'cedar',12)
home=Matrix.Rotation(-stroke,3,'X')
lever.vertices=[tuple(home@Vector(p)) for p in lever.vertices]
box(press,(xx,1.022,.4),(1.0,.045,.58),'green')
box(press,(xx,1.051,.4),(.879,.016,.517),'paper')
# Handled field sheets hang vertically at the drying rack. Each plate is pinned with its own mark.
for i in (0,2):
    x=-2.05+i*.62;box(press,(x,1.50,-1.22),(.48,.55,.022),'paper')
    rod(press,(x-.13,1.29,-1.202),(x+.13,1.66,-1.202),.008,'green',5)
    for k in range(6):
        y=1.33+k*.051;px=x-.10+k*.032
        for sign in [-1,1]:
            face(press,[(px,y,-1.20),(px+sign*.09,y+.057,-1.2),(px+.007,y+.03,-1.2)],'leaf')
    box(press,(x,1.79,-1.19),(.032,.065,.045),'ochre')
# The apron leads to the real press. An inking slab, brayer, chase and a stack
# of deckle sheets explain the work while keeping the walk-in end of the table clear.
box(press,(xx-.43,1.01,.04),(.35,.025,.26),'ink')
rod(press,(xx-.57,1.061,.02),(xx-.34,1.061,.02),.040,'shade',12)
for rx in (xx-.575,xx-.33):
    rod(press,(rx,1.060,.024),(rx,1.082,.146),.012,'ink',8)
rod(press,(xx-.57,1.082,.146),(xx-.33,1.082,.146),.012,'ink',8)
rod(press,(xx-.45,1.082,.144),(xx-.45,1.087,.235),.018,'cut',10)
for i in range(4):
    box(press,(xx+.59+i*.003,1.008+i*.009,.57),(.153,.008,.26),'paper' if i%2 else 'wash')
mat=palette_material('Survey_Lodge_Inked_Cedar',.91,.02)
press.object('Lodge_PressAndDryingRack',mat,root)
root['wardrobe']='Out There 10 and 11, separate working residents'
# A relief reproduction of the plate-33 cyanotype sits on its own sheet.
# Its slightly raised deckle follows the press bed. The top of the impression
# points to the iron guides at the back, toward lodge -Z.
proof=Carpentry()
around=[(-.44,-.255),(-.21,-.258),(.0,-.256),(.24,-.26),(.438,-.254),
        (.44,-.12),(.437,.05),(.44,.253),(.19,.259),(-.02,.256),(-.27,.26),(-.44,.252)]
top=[Vector((xx+u,1.062+(.002 if i%3==0 else 0),.40+v)) for i,(u,v) in enumerate(around)]
texcoords=[sheet_uv(.5+u/.88,.5-v/.52) for u,v in around]
proof.face(top[::-1],texcoords[::-1],(1,1,1))
bottom=[Vector((p.x,1.046,p.z)) for p in top]
proof.face(bottom,[sheet_uv(.02,.02)]*len(bottom),(.79,.77,.73))
for i in range(len(top)):
    j=(i+1)%len(top)
    proof.face([top[i],top[j],bottom[j],bottom[i]],[sheet_uv(.02,.02)]*4,(.83,.80,.72))
paper=bpy.data.materials.new("Edition 33 | relief block and proof");paper.use_nodes=True
paper_tex=paper.node_tree.nodes.new("ShaderNodeTexImage")
paper_tex.image=bpy.data.images.load(str(Path(__file__).resolve().parents[2]/'asset-src/authored/survey-lodge/fern-contact.jpg'))
paper_tex.image.pack()
paper_bsdf=paper.node_tree.nodes['Principled BSDF']
stock=paper.node_tree.nodes.new("ShaderNodeVertexColor")
pigment=paper.node_tree.nodes.new("ShaderNodeMixRGB")
pigment.blend_type="MULTIPLY"
pigment.inputs[0].default_value=1
paper.node_tree.links.new(stock.outputs["Color"],pigment.inputs[1])
paper.node_tree.links.new(paper_tex.outputs["Color"],pigment.inputs[2])
paper.node_tree.links.new(pigment.outputs['Color'],paper_bsdf.inputs['Base Color'])
paper_bsdf.inputs['Roughness'].default_value=.91
proof.export('Lodge_FernProof',paper,root)
pivot=empty('Lodge_Lever',root,xyz(hinge))
pivot['strokeRadians']=stroke
handle=lever.object('Lodge_PressHandle',paper,pivot)
registration=handle.data.uv_layers.new(name="Reversed block registration")
for f in handle.data.polygons:
    for i,loop in enumerate(f.loop_indices):
        registration.data[loop].uv=matrix_uv[i] if f.index==plate_face else atlas_uv(500,232)
survey=json.loads(Path(sys.argv[-2]).read_text())
understory(survey['roots'],Mesh,face,root,mat,*survey['lodge'])
spur(survey['apron'],Mesh,face,root,mat,*survey['lodge'])
# This separate master retains joinery, courses and working objects as editable meshes.
master = os.environ.get("SURVEY_LODGE_BLEND") or Path(__file__).resolve().parents[4] / "research/field-station-2026-11-24/blender/Survey lodge carpentry.blend"
if master:
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(Path(master).resolve()), compress=True)
bpy.ops.object.select_all(action="DESELECT")
for obj in carpentry:
    obj.select_set(True)
bpy.context.view_layer.objects.active = carpentry[0]
bpy.ops.object.join()
bpy.context.view_layer.objects.active.name = "Lodge_Shelter"
bpy.context.view_layer.objects.active.data.name = "Lodge_Shelter"
bpy.ops.export_scene.gltf(filepath=sys.argv[-1],export_format='GLB',export_extras=True,export_yup=True,export_vertex_color='ACTIVE',export_normals=True)
