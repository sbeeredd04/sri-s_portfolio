"""Make fitted finishes for existing station fixtures in their own local metre frames."""
import bpy, json, math, sys
from pathlib import Path
HERE = Path(__file__).resolve().parent
APP = HERE.parents[1]
sys.path.insert(0,str(HERE))
from build_made_studio import Mesh, PALETTE, palette_material
PALETTE.update(grip="ab6253",nickel="9a9f91",nut="59626b",cork="af8c63",
               birch="c5a77e",clip="8d7960",proof="f1e6d0")
bpy.ops.wm.read_factory_settings(use_empty=True)
mat=palette_material("Station fitted surface",.79)
metal=palette_material("Brushed nickel fittings",.36,.46)
orders={r['id']:r for r in json.loads((APP/'asset-src/authored/world-improvements/jobs.json').read_text())}
def pt(p): return p[0],-p[2],p[1]
def box(g,p,dim,t,c=0):
    if c: g.bevel_box(pt(p),(dim[0],dim[2],dim[1]),c,t)
    else: g.box(pt(p),(dim[0],dim[2],dim[1]),t)
def rod(g,a,b,r,t,n=16):g.rod(pt(a),pt(b),r,t,n)
def part(g,name,source,m=mat,uv=None):
    obj=g.object(name,m,None)
    obj['source_job']=orders[source]['source_job'];obj['surface']=source
    if uv:
        lay=obj.data.uv_layers.new(name='Single proof')
        for poly in obj.data.polygons:
            for ix in poly.loop_indices:
                x,_,y=obj.data.vertices[obj.data.loops[ix].vertex_index].co
                lay.data[ix].uv=((x+.647)/.333,(y-.257)/.333)
    return obj
def export(name,objects):
    bpy.ops.object.select_all(action='DESELECT')
    for obj in objects: obj.select_set(True)
    bpy.ops.export_scene.gltf(filepath=str(APP/'public/models/islands'/('finish-'+name+'.glb')),use_selection=True,
       export_format='GLB',export_extras=True,export_vertex_color='ACTIVE',export_yup=True,export_animations=False)
# The existing quad boots' soles extend to z .21. Angled threaded mounts engage
# there, ending in the flared, grooved rubber caps just above the bench surface.
grip,hardware=Mesh(),Mesh()
for x in (-.27,.27):
    rod(hardware,(x,.862,.169),(x,.804,.209),.012,'nickel')
    rod(hardware,(x,.835,.185),(x,.821,.195),.029,'nut',6)
    rows=[(.820,.198,.027),(.810,.207,.036),(.792,.218,.043),(.783,.225,.041)]
    rings=[[(x+r*math.cos(i*math.tau/20),h+r*.58*math.sin(i*math.tau/20),z+r*.815*math.sin(i*math.tau/20)) for i in range(20)] for h,z,r in rows]
    for a,b in zip(rings,rings[1:]):
        for i in range(20):
            j=(i+1)%20;grip.face([pt(a[i]),pt(a[j]),pt(b[j]),pt(b[i])],'grip')
    grip.face([pt(q) for q in reversed(rings[-1])],'grip')
export('skate',[part(grip,'Skate_ReplaceableToeStops','after-hours-22'),part(hardware,'Skate_LocknutsAndStuds','after-hours-22',metal)])
# Sound-absorbing boards stand on weighted feet between the rear wall and the console.
surface,feet=Mesh(),Mesh()
for x in (-3.65,-.35):
    box(surface,(x,1.28,-3.15),(.84,1.76,.062),'cork',.028)
    for side in (-.33,.33):
        box(feet,(x+side,.164,-3.15),(.073,.025,.29),'nut',.010)
        box(feet,(x+side,.282,-3.15),(.035,.244,.045),'birch',.007)
export('listening',[part(surface,'Pier_ConsoleCorkBaffles','after-hours-24'),part(feet,'Pier_BaffleFeet','after-hours-24')])
# The studded cork floats 3 mm behind the existing clickable chart, held below its roller.
surface=Mesh()
box(surface,(-.62,1.91,3.801),(1.13,.951,.035),'cork',.009)
export('chart',[part(surface,'Fieldnotes_WallChartBacking','fieldnotes-24')])
# A single clip-on overprint sits in the existing case's lower door recess,
# below the roller and the article. Its artwork fills one native UV rectangle.
proof,clip=Mesh(),Mesh()
proof.face([pt((x,y,.127)) for x,y in [(-.647,.257),(-.314,.257),(-.314,.590),(-.647,.590)]],'proof')
for x in (-.606,-.35):
    box(clip,(x,.589,.135),(.042,.032,.017),'clip',.004)
export('proof',[part(proof,'Fieldnotes_EstuaryOverprint','fieldnotes-22',uv=True),part(clip,'Fieldnotes_ProofClips','fieldnotes-22',metal)])
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(APP.parent.parent/'research/field-station-blender-build/Material fittings.blend'),compress=True)
