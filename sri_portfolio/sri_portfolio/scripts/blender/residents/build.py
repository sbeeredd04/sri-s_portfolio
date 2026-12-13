"""Create separately loadable, real-scale resident models and a Blender asset collection."""
import argparse
import json
import math
import sys
from pathlib import Path

import bpy
from mathutils import Vector

HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE))
from costumes import PALETTE, COSTUMES, CAST, GROOM, YOUNG, YOUNG_FIT, ADDITIONAL, TRANSIT_FIT
from mesh import Mesh
from fittings import fit, OWNERS
from tailoring import garment
from implements import arms,work_object
from young_workwear import finish as young_workwear, finish_additional

APP=HERE.parents[2]
PAPERMAKER=json.loads((APP/'app/lib/fieldnotes-papermaker.json').read_text())


def rgb(value):
    return tuple(int(value[i:i+2],16) for i in (0,2,4))


def mix(a,b,strength):
    return tuple(round(x*(1-strength)+y*strength) for x,y in zip(a,b))


def articulated_shop(d,n):
    # Workbench-local measured hinges and hand positions. Transform to the
    # resident's metre-scale local coordinates for its standalone model.
    if (d,n)==('fieldnotes',10):
        x,floor,z=PAPERMAKER['feet'];yaw=PAPERMAKER['facing']
        _,y,depth=PAPERMAKER['hinge']
        elbows=[(xx,y,depth) for xx in PAPERMAKER['elbowX']]
        palms=PAPERMAKER['palms']
    elif (d,n)==('after-hours',13):
        x,floor,z,yaw=.53,.143,-.065,-.90
        elbows=[(.320,1.42,-.136),(.320,1.42,-.407)]
        palms=[(.044,1.35,-.427),(.196,1.35,-.427)]
    else:return None
    def local(p):
        xx,yy,zz=p;c,s=math.cos(yaw),math.sin(yaw)
        dx,dz=xx-x,zz-z
        return ((c*dx-s*dz),yy-floor,(s*dx+c*dz))
    return [[local(e),local(p)] for e,p in zip(elbows,palms)]


def build_material(file):
    mat=bpy.data.materials.new(file.stem);mat.use_nodes=True
    tree=mat.node_tree
    shader=tree.nodes.get('Principled BSDF');shader.inputs['Roughness'].default_value=.84
    image=tree.nodes.new('ShaderNodeTexImage');image.image=bpy.data.images.load(str(file));image.image.pack()
    col=tree.nodes.new('ShaderNodeVertexColor');col.layer_name='Pigment'
    mul=tree.nodes.new('ShaderNodeMixRGB');mul.blend_type='MULTIPLY';mul.inputs[0].default_value=1
    tree.links.new(image.outputs['Color'],mul.inputs[1]);tree.links.new(col.outputs['Color'],mul.inputs[2]);tree.links.new(mul.outputs['Color'],shader.inputs['Base Color'])
    return mat


def costume_palette(d,n,skin):
    extra=2<=n<=4 or d=='shared' and n==1
    cut=list(TRANSIT_FIT[n] if d=='shared' and extra else ADDITIONAL[d][n-2] if extra else COSTUMES[d][n-(15 if d=='shared' else 10)])
    cast=0 if extra else CAST[d][n-(15 if d=='shared' else 10)]
    if cast:cut[8]=GROOM[cast]
    if (d,n)==('fieldnotes',10):cut[2]='khaki';cut[4]='grey'
    young=YOUNG[d]==n if d in YOUNG else False
    if young:cut=list(YOUNG_FIT[d])
    style,coat,sleeve,pants,accent,tool,stance,footwear,hair=cut
    palette={slug:rgb(color) for slug,color in PALETTE.items()}
    brown=palette['brown'];ink=palette['ink'];cream=palette['cream']
    palette.update(coat=palette[coat],sleeve=palette[sleeve],pants=palette[pants],accent=palette[accent],skin=skin,
                   portrait=(255,255,255),nail=mix(skin,(212,162,141),.37),cheek=mix(skin,(118,69,62),.25),hair=(58,52,47),silk=(78,67,58),silverHair=(138,131,116),
                   boot=palette['orange'] if footwear=='skates' else palette['cream'] if footwear=='sneakers' else brown,bootLight=mix(brown,cream,.30),
                   lace=palette['cream'] if footwear!='boots' else palette['khaki'],pocket=mix(palette[accent if style in ('apron','tartan') else coat],cream,.09),
                   cuff=mix(palette[sleeve],cream,.24),lapel=mix(palette[coat],cream,.18),belt=palette['leather'],wood=(147,110,76),metal=(158,152,134),
                   seam=mix(palette[pants],cream,.38))
    palette['wholeLook']=young or extra
    palette['transitLook']=d=='shared' and extra
    palette['twoHandPaddle']=extra and tool in ('paddle','oar')
    palette['garmentSurface']=(255,255,255) if young or extra else palette['coat']
    if young:
        footwear_palette={'home':(117,122,117),'foundry':palette['plum'],'after-hours':(70,70,73),'fieldnotes':(65,67,68),'out-there':(98,88,70)}
        palette['boot']=footwear_palette[d]
        palette['bootLight']=mix(palette['boot'],palette['ecru'],.20)
        palette['lace']=mix(palette['boot'],palette['ecru'],.48)
        palette['sole']=palette['ochre'] if d=='after-hours' else palette['graphite']
    if hair in ('coils','puff','short-curls','cropped-waves'):palette['hair']=(35,32,30);palette['silk']=(59,52,47)
    if hair in ('silver','silver-bob','silver-crop'):palette['hair']=(89,79,66);palette['silk']=(111,102,88);palette['silverHair']=(174,165,147)
    if extra:
        if hair=='red-crop':palette['hair'],palette['silk']=(100,43,49),(128,60,65)
        if hair=='copper-braid':palette['hair'],palette['silk']=(106,65,45),(131,82,62)
        if hair=='shaved':palette['hair']=mix(skin,(60,52,48),.36)
        if hair=='headwrap':palette['accent']=palette['mint']
        if (d,n)==('foundry',4):palette['boot']=palette['white']
    if (d,n)==('fieldnotes',10):
        palette.update(papermaker=True,sleeve=(86,111,133),cuff=(107,129,145),
                       skin=rgb(PAPERMAKER['skin']),
                       sclera=(215,193,169),iris=(81,62,50),pupil=(48,42,38),
                       lip=(190,116,103),lipLine=(129,76,68),moustache=(74,53,45))
    return cut,palette,extra,cast,young


def build_one(d,n,title,job,atlas,tones,model_dir,supplement):
    key=f'{d}-{n:02}'
    cut,palette,extra,cast,young=costume_palette(d,n,tones[key])
    style,coat,sleeve,pants,accent,tool,stance,footwear,hair=cut
    body=Mesh(palette);forearms=Mesh(palette);prop=Mesh(palette)
    at=garment(body,cut,stance,n)
    if young:young_workwear(body,at,d)
    if extra:finish_additional(body,at,d,n)
    if n in OWNERS.get(d,{}):fit(body,at,d,n)
    grips=arms(body,forearms,at,cut,n,articulated_shop(d,n),district=d)
    work_object(prop,tool,grips,at,palette['twoHandPaddle'])
    if stance=='seated':
        # A resting visitor brings a folding stool. Its canvas takes the weight
        # beneath the hips, with crossed legs planted on either side.
        prop.box((0,.395,-.178),(.34,.027,.245),'belt')
        for side in (-1,1):
            prop.tube([(side*.145,.012,-.32),(side*.145,.386,-.060)],.013,'wood',9)
            prop.tube([(side*.145,.012,-.043),(side*.145,.386,-.30)],.013,'wood',9)
    # Garments follow the whole-look silhouette. Hinge workers retain their
    # surveyed joints; their sleeve contact and actual tool stay coincident.
    sx,sy,sz=1,1,1
    if young and articulated_shop(d,n) is None:
        sx,sy,sz={'home':(1.13,.978,1.075),'foundry':(.962,1.055,.98),
                  'after-hours':(1.105,.988,1.035),'out-there':(1.07,1.014,1.052)}[d]
        for part in (body,forearms,prop):
            part.vertices=[(x*sx,y*sz,z*sy) for x,y,z in part.vertices]
    if d=='shared' and n==15:
        # The second pedestrian owns a fitted raincoat with a shorter collar.
        second=list(cut);second[1]='olive';second[2]='olive';second[8]='cropped'
        colors=palette.copy();colors['coat']=colors['sleeve']=colors['olive'];colors['hair']=(48,41,36)
        other=Mesh(colors); other_hands=Mesh(colors)
        other_at=garment(other,second,'stand',n+1);arms(other,other_hands,other_at,second,n+1)
        for new,old in [(body,other),(forearms,other_hands)]:
            offset=len(new.vertices);new.vertices.extend((x+.56,y-.035,z) for x,y,z in old.vertices)
            new.colors.extend(old.colors);new.uvs.extend(old.uvs);new.faces.extend([[idx+offset for idx in face] for face in old.faces])
    collection=bpy.data.collections.new(f'{key} · {title}'[:62]);bpy.context.scene.collection.children.link(collection)
    collection.asset_mark();collection.asset_data.description=title;collection['Higgsfield job']=job
    references=[]
    if young:references.append(d+"-01")
    if extra:references.append(key)
    if cast and not young:references.append(f'POR-{cast:02}')
    if style=='smock':references.append('FIT-01')
    if style in ('apron','tartan'):references.append('FIT-02')
    if style in ('field','jacket'):references.append('FIT-03')
    if style in ('bib','coverall'):references.append('FIT-04')
    if footwear=='boots':references.append('SHO-01')
    if footwear=='skates':references.append('SHO-02')
    if tool=='specimen':references.append('GRP-01')
    if tool in ('deckle','squeegee'):references.append('GRP-02')
    if tool in ('rod','paddle','oar','shovel','bicycle','tube'):references.append('GRP-03')
    references.extend(f"{d}-{slot:02}" for slot in OWNERS.get(d,{}).get(n,()))
    jobs_used={k:supplement[k] for k in references}
    collection["Construction references"]=json.dumps(jobs_used)
    material=build_material(atlas/(key+'.jpg'))
    root=bpy.data.objects.new('Resident_'+key,None);collection.objects.link(root)
    root['study']=key;root['higgsfieldJob']=job;root['occupation']=title;root['constructionStudies']=json.dumps(jobs_used)
    for mesh in (body,forearms):
        for slot,(x,y,z) in getattr(mesh,'fitting_anchors',{}).items():
            root['fitting'+str(slot)]=[round(x*sx,4),round(y*sy,4),round(z*sz,4)]
    for part,mesh in [('Costume',body),('Forearms',forearms),('Implement',prop)]:
        obj=mesh.object(part+'_'+key,material,collection)
        if obj:obj.parent=root
    bpy.ops.object.select_all(action='DESELECT')
    for obj in collection.objects:obj.select_set(True)
    model_dir.mkdir(parents=True,exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=str(model_dir/(key+'.glb')),use_selection=True,
        export_yup=True,export_extras=True,export_animations=False,export_materials='EXPORT',
        export_vertex_color='ACTIVE',export_all_vertex_colors=False,export_image_format='JPEG',export_jpeg_quality=92)
    return collection


def main():
    parser=argparse.ArgumentParser();parser.add_argument('--atlas',type=Path,required=True)
    parser.add_argument('--models',type=Path,required=True);parser.add_argument('--blend',type=Path);parser.add_argument('--only')
    args=parser.parse_args(sys.argv[sys.argv.index('--')+1:])
    jobs=json.loads((APP/'asset-src/authored/district-library/jobs.json').read_text());tones=json.loads((args.atlas/'skin-tones.json').read_text())
    bpy.ops.wm.read_factory_settings(use_empty=True)
    cast=[record for record in jobs if record['kind']=='character' or (record['district']=='shared' and record['number'] in (15,16))]
    supplement={s["id"]:s["source_job"] for s in json.loads((APP.parents[1]/"research/field-station-2026-11-24/cast-references/jobs.json").read_text())}
    improvements=json.loads((APP/"asset-src/authored/world-improvements/jobs.json").read_text())
    for study in improvements:
        district,n=study["id"].rsplit("-",1)
        if district not in ADDITIONAL and district!="shared" or int(n)>8:continue
        source=study.get("job_id",study.get("source_job"))
        supplement[study["id"]]=source
        if (district=="shared" and int(n)<=2) or (district!="shared" and 2<=int(n)<=4):cast.append(dict(district=district,number=int(n),title=study["subject"],job_id=source))

    if args.only:cast=[j for j in cast if f"{j['district']}-{j['number']:02}" in args.only.split(',')]
    for i,j in enumerate(cast):
        d,n=j['district'],j['number']
        c=build_one(d,n,j['title'],j['job_id'],args.atlas,tones,args.models,supplement)
        if args.blend:
            # Collections stay at their own project-space origin when dragged
            # from the Asset Browser; instances lay out the cast on a review floor.
            bpy.context.scene.collection.children.unlink(c)
            instance=bpy.data.objects.new(f'Wardrobe {d} {n:02}',None)
            bpy.context.scene.collection.objects.link(instance);instance.instance_type='COLLECTION';instance.instance_collection=c
            instance.location=((i%8)*1.75,(i//8)*2.1,0)
    if args.blend:
        args.blend.parent.mkdir(parents=True,exist_ok=True)
        for screen in bpy.data.screens:
            for area in screen.areas:
                if area.type=='VIEW_3D':
                    area.spaces.active.shading.color_type='TEXTURE'
                    view=area.spaces.active.region_3d;view.view_distance=4.8 if args.only else 15;view.view_location=(.84,0,.95) if args.only else (6,5,1)
        bpy.context.preferences.filepaths.save_version=0;bpy.ops.wm.save_as_mainfile(filepath=str(args.blend),compress=True)
if __name__=='__main__':main()
