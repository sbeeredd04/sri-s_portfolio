"""Model the intertidal granite ledges against the surveyed Out There bank."""
import json
import math
import random
import sys
from pathlib import Path
import bpy
import numpy as np

root=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(Path(__file__).parent))
from woodland_mesh import Surface, material, v
from woodland_ecology import fern

sites=json.loads((root/'app/lib/out-there-granite-sites.json').read_text())
bpy.ops.wm.read_factory_settings(use_empty=True)
stone,leaves=Surface(),Surface()
def patch(points,up,tone,surface=stone):
    if (points[1]-points[0]).cross(points[2]-points[0]).dot(up)<0:
        points=points[::-1]
    normal=(points[1]-points[0]).cross(points[2]-points[0]).normalized()
    if abs(normal.y)>.50:
        uv=[((p.x+.23*p.z)/1.65,(p.z-.23*p.x)/1.65) for p in points]
    else:
        uv=[((p.x*normal.z-p.z*normal.x)/1.65,p.y/1.65) for p in points]
    surface.face(points,tone,uv)
def seaside_fescue(mesh,x,y,z,size,seed):
    # Narrow, folded blades make a salt-wind tussock. Seed heads share the
    # ribbon mesh instead of using dozens of tubes too small for a phone pixel.
    rng=random.Random(seed)
    root=v(x,y,z)
    for blade in range(24):
        angle=blade*2.39996+rng.uniform(-.16,.16)
        dr=v(math.cos(angle),0,math.sin(angle))
        side=v(-dr.z,0,dr.x)
        length=size*rng.uniform(.53,1.04)
        base=root+dr*size*rng.uniform(.03,.17)
        knee=base+dr*length*.35+v(0,length*.56,0)
        tip=base+dr*length*.95+v(0,length*.46,0)
        width=size*rng.uniform(.015,.033)
        stem=base+v(0,.01,0)
        crease=knee+v(0,.01,0)
        tone=rng.choice(['849560','859765','728556','94A166'])
        mesh.face([stem-side*width,knee-side*width*.52,tip,crease,stem],tone)
        mesh.face([stem,crease,tip,knee+side*width*.52,stem+side*width],'89975C')
    for k in range(3):
        a=rng.random()*math.tau
        drift=v(math.cos(a),0,math.sin(a))
        edge=v(-drift.z,0,drift.x)
        end=root+v(0,size*(1.07+.12*k),0)+drift*size*.24
        mesh.face([root-edge*.006,root+edge*.006,end+edge*.002,end-edge*.002],'82905C')
        for j in range(4):
            p=root.lerp(end,.72+j*.057);q=p+(edge if j%2 else -edge)*size*.09
            mesh.face([p,q+v(0,.012,0),q+v(0,.058,0),p+v(0,.027,0)],'B5AE7B')

for site in sites:
    seed=int(site['bearing'])
    rng=random.Random(seed)
    centre=v(site['x'],0,site['z'])
    along=v(site['tx'],0,site['tz'])
    out=v(site['tz'],0,-site['tx'])
    width,reach,high=site['width'],site['reach'],site['high']
    for i,plant in enumerate(site['planting']):
        draw=fern if plant['fern'] else seaside_fescue
        draw(leaves,plant['x'],plant['y']-.025,plant['z'],plant['radius'],seed*101+i)
    back=site['back']
    def pt(u,d,y):
        return centre+along*(u*width*.5)+out*d+v(0,y,0)
    # Two fracture planes cut inland through the tapered slab. The facets
    # on either side follow each other across the fissures and part at the toe.
    left=-.40+rng.uniform(-.12,.08)
    right=.26+rng.uniform(-.07,.12)
    strike=[-1,-.82,left-.12,left-.035,left+.045,left+.14,
            .04,right-.065,right+.035,right+.105,.76,1]
    phase=rng.random()*math.tau
    profiles=[]
    for i,u in enumerate(strike):
        crown=max(0,1-abs(u)**1.8)
        cleavage=1 if i in (3,8) else 0
        shoulder=.71+.18*math.cos(u*4+phase)+rng.uniform(-.045,.045)
        tongue=(.22+.76*crown)*shoulder*(1-.45*cleavage)
        height=(.24+.78*crown)*high*(1-.48*cleavage)
        # Buried heel, high lichen face, chipped arris, two tidal benches,
        # and a darker toe crossing the true mean-water plane.
        levels=[(-2.45,min(back-.30,height+.43)),(-1.16,height+.14),
                (-.33,height+.025),(.40*reach*tongue,height*.78),
                (.52*reach*tongue,height*.47),(.80*reach*tongue,height*.35),
                (.93*reach*tongue,.12*height),(reach*tongue,-.16),
                (reach*tongue+.22,-1.55)]
        profile=[]
        for row,(d,y) in enumerate(levels):
            shift=.022*math.sin(phase+i*.64+row*.23)*min(1,1-abs(u))
            profile.append(pt(u+shift,d,y))
        profiles.append(profile)
    for i in range(len(profiles)-1):
        a,b=profiles[i:i+2]
        for j in range(len(a)-1):
            face=[a[j],b[j],b[j+1],a[j+1]]
            # The steep steps remain lit on the sea side and the upper face
            # lightens above the spray line. Palette multiplies the granite plate.
            tone=('929A84' if j>=6 else 'B3B4A4' if j>=4 else
                  'EBE5CB' if i not in (3,8) else 'BDB9A1')
            patch(face,v(0,1,0)+out*.46,tone)
    for a,b in zip(profiles,profiles[1:]):
        heel,other=a[0],b[0]
        patch([heel,other,v(other.x,-1.57,other.z),v(heel.x,-1.57,heel.z)],-out,'9EA395')
    # Close the side cuts to below the bed. No daylight crack can show beneath
    # a spur where the old bank falls away inside its nose.
    for side,profile in [(-1,profiles[0]),(1,profiles[-1])]:
        for a,b in zip(profile,profile[1:]):
            if min(a.y,b.y)<-1.54:
                patch([a,b,v(a.x,-1.57,a.z)],along*side,'888E81')
            else:
                patch([a,b,v(b.x,-1.57,b.z),v(a.x,-1.57,a.z)],along*side,'A4A69A')
image=root/'public/station-materials/mobile/out-there-33/color.webp'
mat=material('Lichen granite · Out There plate 33',image,roughness=.70)
stone.object('Intertidal_FracturedGranite',mat,plate=33)
leaves.object('Intertidal_ShelteredGrasses',material('Upper shore · fescue and fern'),plate=37)
# The same batholith is exposed higher up where the trail turns back across a
# steep hillside. Build along the surveyed strike, with a buried upslope heel,
# two joint faces and a low apron of rock returning into the existing soil.
ridge=Surface()
for number,site in enumerate(json.loads((Path(__file__).parent/'outthere-ridge.json').read_text())):
    columns=site['columns']
    downslope=v(site['dx'],0,site['dz'])
    rng=random.Random(223+number)
    joints=rng.sample(range(3,14),2)
    phase=rng.uniform(0,math.tau)
    rows=[]
    for j,column in enumerate(columns):
        t=j/(len(columns)-1)
        shoulder=math.sin(math.pi*t)**.59
        split=.60 if j in joints else 1.
        weight=shoulder*split*(.86+.14*math.sin(phase+3*t))
        relief=min(2.6,max(1.2,(column[0][1]-column[-1][1])*.68+.72))
        # Unequal fracture stations produce a steep lee face and a second
        # lower step. The relief falls to zero at both ends of a lens.
        ledge=.052*math.sin(phase+j*.67)+.019*math.sin(j*2.7)
        cross=[0,.13,.31,.48+ledge,.50+ledge,.67,.75+ledge*.45,.78+ledge*.45,1]
        heights=[-.22,.08,.66,.92,.43,.46,.36,.10,-.22]
        profile=[]
        for k,(fraction,lift) in enumerate(zip(cross,heights)):
            f=fraction*8
            lo=min(7,int(f))
            point=v(*column[lo]).lerp(v(*column[lo+1]),f-lo)
            point.y+=weight*relief*max(0,lift)+min(0,lift)-.19*(1-shoulder)
            profile.append(point)
        rows.append(profile)
    for j,(a,b) in enumerate(zip(rows,rows[1:])):
        for k in range(len(a)-1):
            color=('A9AD83' if k<2 else 'C2C49E' if k==2 else
                   'BDBBAE' if k in (3,6) else 'DDDAC5')
            if j in joints:color='ADA998'
            vertices=[a[k],b[k],b[k+1],a[k+1]]
            # A diagonal in each non-planar quad preserves the broken nose.
            patch(vertices[:3],v(0,1,0)+downslope*.2,color,ridge)
            patch([vertices[0],vertices[2],vertices[3]],v(0,1,0)+downslope*.2,color,ridge)
ridge_mat=material('Upland joint face · feldspar and lichen',image,roughness=.85)
# The shore plate includes the darker colour of wet granite. Inland, pale
# feldspar is exposed in the fracture while lichen stays in the old surface.
# Calibrate the dry albedo in linear light and retain the original mineral grain.
color_node=next(n for n in ridge_mat.node_tree.nodes if n.type=='TEX_IMAGE')
dry=color_node.image.copy()
dry.name='Dry granite · upper switchback'
dry.scale(512,512)
pixels=np.empty(len(dry.pixels),dtype=np.float32)
dry.pixels.foreach_get(pixels)
rgb=pixels.reshape((-1,4))[:,:3]
value=rgb@np.array([.2126,.7152,.0722],dtype=np.float32)
mineral=(.035+.94*np.power(np.maximum(value,0),.72))[:,None]
rgb[:]=np.clip(mineral*np.array([1.04,1.025,.98])+.52*(rgb-value[:,None]),0,1)
dry.pixels.foreach_set(pixels)
dry.update()
dry.filepath_raw='//upper-switchback-granite.png'
dry.file_format='PNG'
dry.pack()
color_node.image=dry
normal_tex=ridge_mat.node_tree.nodes.new('ShaderNodeTexImage')
normal_tex.image=bpy.data.images.load(str(image.with_name('normal.webp')))
normal_tex.image.colorspace_settings.name='Non-Color'
normal_tex.image.pack()
relief=ridge_mat.node_tree.nodes.new('ShaderNodeNormalMap')
relief.inputs['Strength'].default_value=.52
ridge_mat.node_tree.links.new(normal_tex.outputs['Color'],relief.inputs['Color'])
ridge_mat.node_tree.links.new(relief.outputs['Normal'],ridge_mat.node_tree.nodes.get('Principled BSDF').inputs['Normal'])
ridge.object('Upland_GraniteLedges',ridge_mat,plate=33)
dest=root/'asset-src/authored/out-there-granite-shore/Intertidal Granite.blend'
dest.parent.mkdir(parents=True,exist_ok=True)
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(dest),compress=True)
bpy.ops.export_scene.gltf(filepath=sys.argv[-1],export_format='GLB',export_yup=True,
                          export_vertex_color='ACTIVE',export_extras=True)
