"""Create traversable district workshops and their source-linked Blender collections."""
import bpy,json,math,sys
from pathlib import Path
ROOT=Path(__file__).resolve().parent
sys.path.insert(0,str(ROOT))
from mesh import Part
import fixtures,architecture,workshop_stock,construction,tidepool
from mesh import point

APP=ROOT.parents[2];PUBLIC=APP/'public';SITES=json.loads((APP/'app/lib/waterfront/sites.json').read_text())
PLATES=json.loads((APP/'asset-src/authored/district-library/jobs.json').read_text())
IMPROVEMENTS={r['id']:r for r in json.loads((APP/'asset-src/authored/world-improvements/jobs.json').read_text())}
PALETTE=['floor','wall','frame','wood','trim','iron','accent','pale','glass','paper','cloth','green','stone','rim','light','ground']
HEIGHTS={'home':[3.05,4.00,2.87,3.1,3.6,2.95,3.15,3.02],
'after-hours':[3.02,2.86,3.81,3.16,2.98,3.03,3.40,3.18],
'fieldnotes':[3.29,3.10,2.66,3.16,3.3,3.46,2.62,3.14]}
def bay(index):
    side=1 if index%2 else -1
    return 5.6+11.1*(index//2),side*3.68, math.pi if side==1 else 0

def objpart(material):
    return Part(material,PALETTE)

def locate(g,room,x,z):
    cx,cz,yaw=bay(room)
    g.pose(cx+x*math.cos(yaw)+z*math.sin(yaw),cz+z*math.cos(yaw)-x*math.sin(yaw),yaw,.18)

def material_for(name,path):
    mat=bpy.data.materials.new(name);mat.use_nodes=True
    tree=mat.node_tree;shader=tree.nodes.get('Principled BSDF')
    shader.inputs['Roughness'].default_value=.76
    image=bpy.data.images.load(str(path));image.pack()
    texture=tree.nodes.new('ShaderNodeTexImage');texture.image=image
    tree.links.new(texture.outputs['Color'],shader.inputs['Base Color']);return mat

def streetdeck(g,district):
    # Floating quay backs on timber piles. All promenades have an open landing and a flat door apron.
    g.box(20.1,-.205,0,49,.40,20.8,'stone')
    for i in range(23):
        x=-3.3+2.1*i
        for z in (-10.14,10.14):
            g.tube((x,-3.15,z),(x,-.11,z),.17,'wood',10,.20)
    for z in (-10.02,10.02):
        g.box(20.1,-.32,z,49,.46,.24,'wood')
    # Wear runs in the direction of circulation. Each piece has an independent UV origin.
    if district=='home':
        # End-of-pier downlight grazes the planted bank and the bird pile below the rail.
        g.tube((44.08,.012,-1.99),(44.08,1.69,-1.99),.043,'frame',10)
        g.line([(44.08,1.68,-1.99),(44.19,1.78,-1.99),(44.50,1.78,-1.99)],.041,'rim',8)
        g.box(44.48,1.75,-1.99,.36,.10,.22,'trim');g.box(44.48,1.695,-1.99,.30,.014,.17,'light')
        for i in range(28):
            g.box(-3.52+i*1.72,.004,0,1.716,.016,3.0,'ground')
        for sign in (-1,1):
            for i in range(54):
                for row in range(3):g.box(-3.84+.89*i+(row%2)*.38,.014,sign*(1.73+.61*row),.881,.028,.593,'floor')
    elif district=='after-hours':
        for i in range(109):
            x=-3.97+i*.448
            g.box(x,.002,0,.439,.021,6.91,'ground')
        for side in (-1,1):
            g.box(20.18,.021,side*2.72,48.6,.015,.11,'trim')
            g.box(20.18,.022,side*2.91,48.6,.015,.053,'pale')
    else:
        for i in range(40):
            for row in range(3):
                g.box(-3.67+i*1.21,.005,-2.13+row*2.13,1.199,.022,2.121,'floor')
        for i in range(9):
            g.box(-2.4+i*5.43,.023,-2.92,1.00,.019,.15,'iron')
            for j in range(9):g.box(-2.79+i*5.43+j*.10,.038,-2.92,.034,.018,.153,'rim')
    for zz in (-10.26,10.26):
        entry_side = 1 if district=='fieldnotes' else -1
        open_side = zz*entry_side>0
        sections = [(-4.4,-3.35),(-.65,44.6)] if open_side else [(-4.4,44.6)]
        for left,right in sections:
            for h,t in ((.51,.055),(1.03,.067)):g.box((left+right)/2,h,zz,right-left,t,t,'rim')
        for i in range(17):
            x=-4+i*3
            if not (open_side and -3.35<x<-.65):g.box(x,.52,zz,.071,1.05,.071,'frame')
    for z in [-8.4,-5.8,-2.6,0,2.6,5.8,8.4]:g.box(44.36,.50,z,.08,1,.08,'frame')
    g.box(44.36,1.02,0,.068,.056,20.50,'rim')
    for x in [0.35,11.1,22.4,33.7,43]:
        z=3.04 if x in (11.1,33.7) else -3.04
        g.box(x,1.52,z,.083,3.02,.083,'frame')
        g.line([(x,2.99,z),(x,3.05,z*.88),(x,3.03,z*.83)],.043,'rim')
        g.box(x,3.0,z*.83,.32,.09,.22,'trim');g.box(x,2.947,z*.83,.27,.025,.18,'light')

def task_fixture(g,study,number,district,ceiling):
    # Suspended rail backed into the ceiling joist, or a short picture light fixed to the wall.
    if number>=33:
        for x in (-.29,.29):g.line([(x,2.34,-.14),(x,2.42,.18),(x,2.38,.24)],.013,'rim',8)
        g.box(0,2.38,.24,.79,.056,.075,'frame')
        g.box(0,2.347,.24,.74,.009,.056,'light')
        return
    for x in (-.33,.33):
        g.tube((x,2.36,.20),(x,ceiling-.18,.20),.011,'iron',8)
        g.tube((x,ceiling-.195,.20),(x,ceiling-.17,.20),.056,'trim',12)
    g.box(0,2.365,.20,.83,.095,.142,'trim' if district=='after-hours' else 'frame')
    g.box(0,2.312,.20,.76,.014,.106,'light')

def make_street(district,source,atlas,out):
    collection=bpy.data.collections.new(source['name']);bpy.context.scene.collection.children.link(collection)
    mat=material_for(source['name']+' architectural stock',atlas/(district+'.jpg'))
    records={r['number']:r for r in PLATES if r['district']==district}
    prefix=district.replace('-','_')
    g=objpart(mat);streetdeck(g,district);g.object(prefix+'_Deck',collection,records[1])
    for j,width in enumerate(source['widths']):
        n=j+2;g=objpart(mat);x,z,yaw=bay(j);g.pose(x,z,yaw)
        h=HEIGHTS[district][j];depth=4.8+(j%3)*.30
        architecture.general(g,district,n,width,h,depth)
        getattr(architecture,district.replace('-','_'))(g,n,width,h,depth)
        g.object(f'{prefix}_Building_{n:02}',collection,records[n])
    for n in [*range(18,24),*range(35,41)]:
        equip=n<30;room=(source["equipment"][n-18] if equip else source["details"][n-35])
        x=(-.92 if equip else 1.70);z=(-1.43 if equip else -.83)
        if equip and n in (19,20) and district=='home':x={(19):.42,(20):2.38}[n]
        if district=='fieldnotes' and n==20:x=1.55;z=-2.70
        g=objpart(mat);locate(g,room,x,z);getattr(fixtures,district.replace('-','_'))(g,n)
        g.object(f'{prefix}_Work_{n:02}',collection,records[n])
    printmat=material_for(source['name']+' printed editions',atlas/(district+'-editions.jpg'))
    # Uncoated prints catch light diffusely. Retain a little room bounce in Low, where GI is baked.
    paper=printmat.node_tree.nodes.get('Principled BSDF')
    pigment=next(n for n in printmat.node_tree.nodes if n.type=='TEX_IMAGE')
    paper.inputs['Roughness'].default_value=.95
    paper.inputs['Specular IOR Level'].default_value=.10
    paper.inputs['Emission Strength'].default_value=.17
    printmat.node_tree.links.new(pigment.outputs['Color'],paper.inputs['Emission Color'])
    inks=material_for('Two spot inks on steel drums',atlas/'riso-inks.jpg') if district=='fieldnotes' else None
    for ns,study in source['studies'].items():
        n=int(ns); key=f'{district}-{n:02}'; original=IMPROVEMENTS[key]
        record={'number':n,'district':district,'job_id':original['source_job'],'title':study['title']}
        g=objpart(inks if inks and n==14 else mat);locate(g,study['bay'],study['x'],study['z'])
        if 27<=n<=32:
            g.lift=study['base']
            getattr(construction,prefix)(g,n)
        elif n<27:
            task_fixture(g,study,n,district,HEIGHTS[district][study['bay']])
            getattr(workshop_stock,prefix)(g,n)
        else:
            task_fixture(g,study,n,district,HEIGHTS[district][study['bay']])
            h=study['height']; edge=.51
            g.box(0,h,-.012,1.09,1.09,.055,'wood')
            g.box(0,h,.019,1.055,1.055,.015,'paper')
            image=objpart(printmat);locate(image,study['bay'],study['x'],study['z'])
            image.face([(-edge,h-edge,.034),(edge,h-edge,.034),(edge,h+edge,.034),(-edge,h+edge,.034)],'paper')
            tile=n-33;u=(tile%2)*.5;v=(1-tile//2)*.5
            image.uvs=[(u+.001,v+.001),(u+.499,v+.001),(u+.499,v+.499),(u+.001,v+.499)]
            sheet=image.object(f'{prefix}_Edition_{n:02}',collection,record);sheet['source_slot']=key
        obj=g.object(f'{prefix}_Study_{n:02}',collection,record);obj['source_slot']=key
    if source.get('shore'):
        habitat=material_for('Salt grass, wet cedar and coastal plumage',atlas/'tidal.jpg')
        for ns,study in source['shore'].items():
            n=int(ns);g=objpart(habitat)
            {12:tidepool.bell_buoy,19:tidepool.marsh,20:tidepool.bird}[n](g)
            record=next(r for r in PLATES if r['district']=='shared' and r['number']==n)
            obj=g.object(f'Shared_Shore_{n}',collection,record)
            obj.location=point(study['origin']);obj['source_slot']=f'original-shared-{n:02}'
    # Store original mesh names, coordinates and reference jobs in both the .blend and the GLB.
    for obj in bpy.context.selected_objects:obj.select_set(False)
    for obj in collection.objects:obj.select_set(True)
    bpy.ops.export_scene.gltf(filepath=str(out/(district+'.glb')),export_format='GLB',use_selection=True,export_extras=True,export_texcoords=True)
    for obj in collection.objects:obj.select_set(False)

if __name__=='__main__':
    atlas,out,sourcefile=map(Path,sys.argv[sys.argv.index('--')+1:])
    out.mkdir(parents=True,exist_ok=True);bpy.ops.wm.read_factory_settings(use_empty=True)
    for d,site in SITES.items():make_street(d,site,atlas,out)
    # Lay out the source collections as a readable model yard; the per-island GLBs use local metre origins.
    for j,c in enumerate(bpy.data.collections):
        if c.name in [v['name'] for v in SITES.values()]:
            for o in c.objects:o.location.y+=j*25
    bpy.context.preferences.filepaths.save_version=0
    sourcefile.parent.mkdir(parents=True,exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(sourcefile.resolve()),compress=True)
