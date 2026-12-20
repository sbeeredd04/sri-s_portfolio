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
surfaces = []
bounds = {}
for part in json.loads(scene['survey'])['parts']:
    if 'wing' in part:
        bounds[part['id']] = []
# Hemispherical reflectance by finish. Derive the emitter mask from actual
# fixture surfaces, ignoring light cards and glazed panes.
def finish(mat):
    name = mat.name.split('.')[0] if mat else ''
    if name in ('Warm opal', 'Filament opal', 'Terminal phosphor'):
        return -1
    return {'Floor':.34, 'Black oxide':.085, 'Mineral':.45, 'Glulam':.29,
            'Lime render':.67, 'Soft goods':.32, 'Nacre':.68, 'Walnut and lamp bounce':.23,
            'Gilded type':.42, 'Etched skin':.29}.get(name, .24)

# Cast from the actual graded boards. The camera, traveller and offline
# shadows sample the same bridge, including its two level approaches.
graph = bpy.context.evaluated_depsgraph_get()
deck = bpy.data.collections['promenade'].objects['Promenade'].evaluated_get(graph)
surface = BVHTree.FromPolygons(
    [deck.matrix_world @ v.co for v in deck.data.vertices],
    [tuple(f.vertices) for f in deck.data.polygons])
down = Vector((0,0,-1))
for source in scene.objects:
    if source.type != 'MESH' or source.hide_render: continue
    ob = source.evaluated_get(graph)
    mesh = ob.data
    opaque = [mat.get('sky_blocker',True) if mat else True for mat in mesh.materials]
    if opaque and not any(opaque): continue
    base = len(points)
    points.extend(ob.matrix_world @ v.co for v in mesh.vertices)
    for collection in source.users_collection:
        if collection.name in bounds:
            bounds[collection.name].extend(points[base:])
    response = [finish(mat) for mat in mesh.materials] or [.24]
    mesh.calc_loop_triangles()
    for tri in mesh.loop_triangles:
        if opaque and not opaque[tri.material_index]: continue
        a,b,c=[i+base for i in tri.vertices]
        if max(points[a].z,points[b].z,points[c].z) > -.10:
            triangles.append((a,b,c))
            surfaces.append(response[tri.material_index])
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
    # Nearest point extends the edge across the atlas filter margin.
    p = Vector((x[j,k],-z[j,k],8))
    hit = surface.ray_cast(p,down)[0]
    if hit is None:
        p.z = 0
        hit = surface.find_nearest(p)[0]
    p.z = hit.z + .025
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
# Radiance probes for the eight rooms. One row per building, one tile
# per height. The vertical grid has twice the density near the floor.
side = 48
levels = 16
config = dict(side=side, levels=levels, rooms={})
volume = np.empty((len(bounds),levels,side,side,3),dtype=np.float32)
# A rotated spherical Fibonacci sequence scatters little residual error
# across probes. Use a second cosine-weighted ray at each matte hit.
samples = 32
rng = np.random.default_rng(312)
directions=[]
for j in range(samples):
    dz=1.-2.*(j+.5)/samples
    r=math.sqrt(1-dz*dz)
    theta=j*math.pi*(3.-math.sqrt(5.))
    directions.append(Vector((r*math.sin(theta),r*math.cos(theta),dz)))
for row,(name,verts) in enumerate(bounds.items()):
    xyz=np.asarray(verts)
    x0,y0,_ = np.floor(xyz.min(axis=0)-.65)
    x1,y1,h = np.ceil(xyz.max(axis=0)+.65)
    extent = [float(k) for k in [x0,-y1,x1-x0,y1-y0,h]]
    config['rooms'][name] = extent
    for level in range(levels):
        t=level/(levels-1)
        height=.105+(h-.105)*t*(.52+.48*t)
        for iz in range(side):
            for ix in range(side):
                p=Vector((x0+(x1-x0)*(ix+.5)/side, y1-(y1-y0)*(iz+.5)/side, height))
                sky=bounce=fixtures=0
                rot=2*math.pi*((ix*.75487766+iz*.56984029+level*.618034)%1)
                c,s=math.cos(rot),math.sin(rot)
                for d in directions:
                    ray=Vector((d.x*c+d.y*s,d.y*c-d.x*s,d.z))
                    hit,normal,face,distance=tree.ray_cast(p,ray,28.)
                    if hit is None:
                        sky+=max(0.,d.z)
                        continue
                    reflectance=surfaces[face]
                    if reflectance<0:
                        fixtures+=1.
                        continue
                    if normal.dot(ray)>0:
                        normal.negate()
                    # Cosine scatter by projecting a unit sphere onto
                    # the hemisphere. Reject paths returning underground.
                    scatter=normal+directions[int(rng.integers(samples))]
                    if scatter.z<=0: continue
                    scatter.normalize()
                    second=tree.ray_cast(hit+normal*.004,scatter,28.)[2]
                    if second is None:
                        bounce+=reflectance*scatter.z
                    elif surfaces[second]<0:
                        fixtures+=reflectance
                volume[row,level,iz,ix]=[sky*4/samples,bounce*6/samples,fixtures*12/samples]
    print(name,extent, 'mean',volume[row].mean(axis=(0,1,2)),'peak',volume[row].max(axis=(0,1,2)),flush=True)
np.save(out/'rooms.npy',volume)
rig={}
for obj in bpy.data.collections["Light studies"].objects:
    rig[obj.name]={k:round(obj[k],4) for k in ['fill','haze','probe']}
    rig[obj.name]['key']=round(obj.data.energy,4)
    rig[obj.name]['tint']=[round(c,4) for c in obj.data.color]
(out/'rig.json').write_text(json.dumps({'bounds':[*origin,float(atlas.shape[1]*pitch),float(atlas.shape[0]*pitch)],'rig':rig,'volume':config},indent=2)+'\n')
print('Visibility',atlas[mask,0].min(),atlas[mask,0].mean(),flush=True)
