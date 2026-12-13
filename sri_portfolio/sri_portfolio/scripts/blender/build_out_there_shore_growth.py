"""Linked inlet stands with crooked leaders, layered boughs and rooted boles."""
from pathlib import Path
import json
import math
import random
import sys

import bpy

sys.path.insert(0,str(Path(__file__).parent))
from woodland_mesh import Surface, material, v

app=Path(__file__).resolve().parents[2]
output=app/"asset-src/authored/out-there-shore-growth/Shore Grove.blend"
sites=json.loads((Path(__file__).parent/"outthere-shore-growth.json").read_text())
trees=json.loads((Path(__file__).parent/"outthere-fieldwork-layout.json").read_text())["trees"]
atlas,raw=sys.argv[-2:]
bpy.ops.wm.read_factory_settings(use_empty=True)
wood_mat=material("Inlet · furrowed bark",app/"public/station-materials/mobile/redwood-bark/color.webp")
leaf_mat=material("Inlet · needle-bearing boughs",atlas,masked=True,roughness=.84)


def grow(site, seed):
    rng=random.Random(seed)
    height=site["top"]-site["base"]
    radius=site["radius"]
    redwood=site["node"].startswith("redwood")
    fir=site["node"].startswith("pine_c")
    girth=min(.33,height*.023)
    sweep=radius*(.12 if fir else .26)
    def bole(t):
        return v(sweep*t*t+.10*math.sin(t*4)*t,height*t,.12*radius*t**1.6)
    wood,needles=Surface(),Surface()
    levels=[-.012,.005,.042,.16,.38,.63,.84,1]
    wood.tube([bole(t if t>0 else 0)+v(0,height*min(t,0),0) for t in levels],
              [girth*k for k in (1.07,1.37,1.00,.83,.65,.44,.22,.018)],"DAC5AD",9,.96,.2,.18)
    low=.23 if redwood else .14
    tiers=10 if redwood else 9
    phase=rng.random()*math.tau
    # Each tier follows a different azimuth. Gaps separate successive fans; the
    # lowest live skirt is narrower than the full crown slightly above it.
    for level in range(tiers):
        f=level/tiers
        branches=(5 if fir else 6) if f<.74 else 4
        tier=low+(1-low)*f
        spread=(1-f)**.76*(.80+.27*min(f/.2,1))
        phase+=rng.uniform(.65,1.35)
        for j in range(branches):
            t=tier+rng.uniform(-.018,.018)
            a=phase+math.tau*j/branches+rng.uniform(-.13,.13)
            outward=v(math.cos(a),0,math.sin(a));side=v(-outward.z,0,outward.x)
            length=radius*spread*rng.uniform(.88,1.08)
            sag=.23 if fir else (.15 if redwood else .27)
            point=bole(t)
            knee=point+outward*length*.36+v(0,-sag*length*.70,0)
            tip=point+outward*length+side*length*rng.uniform(-.10,.10)+v(0,length*(.08+.13*f),0)
            if f<.59:
                wood.tube([point,knee,tip],[.018+girth*.20*(1-f),.016+.056*(1-f),.009],"C5B28D",4,1.3,caps=False)
            else:
                wood.tube([point,tip],[.027,.007],"C5B28D",3,1.3,caps=False)
            start=point.lerp(knee,.28)
            n=level%2
            hi=1-(n+.006)/2;lo=1-(n+.994)/2;mid=(hi+lo)/2
            prev=None
            shade=rng.choice(("D9DFCC","D5DEC5","F0EACB","C3D3C3"))
            for u in (0,.53,1):
                center=start.lerp(tip,u)+v(0,-math.sin(math.pi*u)*length*sag,0)
                span=side*length*(.43 if fir else .51)
                bend=v(0,-length*(.22 if fir else .29)*(.45+.55*math.sin(math.pi*u)),0)
                ring=[center+span+bend,center,center-span+bend*.78]
                if prev is not None:
                    for k,(uv0,uv1) in enumerate(((hi,mid),(mid,lo))):
                        needles.face([last[k],ring[k],ring[k+1],last[k+1]],shade,
                                     [(prev,uv0),(u,uv0),(u,uv1),(prev,uv1)])
                prev=u;last=ring
    # Juvenile growth wraps the leader to its very top, where low-detail
    # simplification otherwise leaves a naked spike above the last whorl.
    for k in range(8):
        t=.922+k*.009
        x=bole(t);ang=phase+k*2.4
        along=v(math.cos(ang),0,math.sin(ang));side=v(-along.z,0,along.x)
        reach=radius*(.15-.012*k)
        tip=x+along*reach+v(0,height*(1-t)*.61,0)
        across=side*reach*.49
        needles.face([x+across,x-across,tip-across,tip+across],"DAE4CB",
                     [(0,.996),(0,.504),(1,.504),(1,.996)])
    return (wood.object(site["node"]+"_Bark",wood_mat),needles.object(site["node"]+"_Sprays",leaf_mat))


forms={}
for i,site in enumerate(trees):
    if any(tree["prototype"]==site["node"] for tree in sites):
        forms[site["node"]]=grow(site,637+i*43)
stand=bpy.data.collections.new("Surveyed inlet forest")
bpy.context.scene.collection.children.link(stand)
for i,site in enumerate(sites):
    for source in forms[site["prototype"]]:
        tree=bpy.data.objects.new(f"Inlet_{i:02d}_"+source.name,source.data)
        stand.objects.link(tree)
        tree.location=(site["x"],-site["z"],site["base"])
        tree.rotation_euler.z=site["yaw"]
        tree.scale=(site["scale"],)*3
for form in forms.values():
    for obj in form:bpy.data.objects.remove(obj,do_unlink=True)
bpy.ops.outliner.orphans_purge(do_recursive=True)
output.parent.mkdir(parents=True,exist_ok=True)
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(output),compress=True)
bpy.ops.export_scene.gltf(filepath=raw,export_format="GLB",export_yup=True,
                          export_vertex_color="ACTIVE",export_normals=True,export_extras=False)
