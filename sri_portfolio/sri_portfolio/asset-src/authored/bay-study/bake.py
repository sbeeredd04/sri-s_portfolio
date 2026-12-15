"""Light probe bake for the pier. Re-run this after editing the packed file."""
import bpy
import json
import math
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from pathlib import Path
import sys

out = Path(sys.argv[sys.argv.index('--')+1])
out.mkdir(parents=True,exist_ok=True)
scene=bpy.context.scene
paving=json.loads(scene['survey'])['paving']
points = []
triangles = []
graph = bpy.context.evaluated_depsgraph_get()
for source in scene.objects:
    if source.type != 'MESH' or source.hide_render: continue
    ob = source.evaluated_get(graph)
    mesh = ob.data
    opaque = [mat.get('sky_blocker',True) if mat else True for mat in mesh.materials]
    if opaque and not any(opaque): continue
    base = len(points)
    points.extend(ob.matrix_world @ v.co for v in mesh.vertices)
    mesh.calc_loop_triangles()
    for tri in mesh.loop_triangles:
        if opaque and not opaque[tri.material_index]: continue
        a,b,c=[i+base for i in tri.vertices]
        if max(points[a].z,points[b].z,points[c].z) > .012: triangles.append((a,b,c))
tree=BVHTree.FromPolygons(points,triangles,all_triangles=True)
# Keep every pier, terrace and miter plus a 25cm dilation for filtering.
pitch=0.125
xz=np.asarray(paving).reshape(-1,2)
origin=np.floor(xz.min(axis=0))-1
w,h=((np.ceil(xz.max(axis=0))+1-origin)/pitch).astype(int)
z,x=np.mgrid[:h,:w]
x=origin[0]+(x+.5)*pitch
z=origin[1]+(z+.5)*pitch
mask=np.zeros((h,w),dtype=bool)
for poly in paving:
    inside=np.ones_like(mask)
    for (ax,az),(bx,bz) in zip(poly,poly[1:]+poly[:1]):
        inside &= ((x-ax)*(bz-az)-(z-az)*(bx-ax)) >= -.25*math.hypot(bx-ax,bz-az)
    mask |= inside
assert mask.sum() > 100000
print(len(triangles),'occluders', mask.sum(),'texels',flush=True)
# Cosine-weighted sky visibility, bent towards the open side along X and Z.
# The directional moments soften shade differently as the sun moves.
n=48
rays=[]
for i in range(n):
    r=math.sqrt((i+.5)/n)
    t=i*math.pi*(3-math.sqrt(5))
    rays.append(Vector((r*math.cos(t),r*math.sin(t),math.sqrt(1-r*r))))
atlas=np.zeros((h,w,3),dtype=np.float32)
atlas[:]=[1,.5,.5]
for j,k in zip(*np.where(mask)):
    p=Vector((x[j,k],-z[j,k],.025))
    blocked=dx=dz=0
    for ray in rays:
        distance=tree.ray_cast(p,ray,12)[3]
        if distance is not None:
            a=max(0,1-distance/12)**2
            blocked+=a
            dx-=a*ray.x
            dz+=a*ray.y
    atlas[j,k]=[1-blocked/n,.5+dx*2/n,.5+dz*2/n]
np.save(out/'exposure.npy',atlas)
rig={}
for obj in bpy.data.collections["Light studies"].objects:
    rig[obj.name]={k:round(obj[k],4) for k in ['fill','haze','probe']}
    rig[obj.name]['key']=round(obj.data.energy,4)
    rig[obj.name]['tint']=[round(c,4) for c in obj.data.color]
(out/'rig.json').write_text(json.dumps({'bounds':[*origin,float(w*pitch),float(h*pitch)],'rig':rig},indent=2)+'\n')
print('Visibility',atlas[mask,0].min(),atlas[mask,0].mean(),flush=True)
