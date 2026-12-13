"""Metric Y-up modeling tools for the waterfront workshops; Blender uses Z-up."""
import math
import bpy
from mathutils import Vector

def point(p):
    return (p[0], -p[2], p[1])

class Part:
    def __init__(self, material, palette):
        self.material = material
        self.palette = palette
        self.verts, self.faces, self.uvs = [], [], []
        self.dx = self.dz = 0
        self.angle = self.lift = 0

    def pose(self, x=0, z=0, yaw=0, lift=0):
        self.dx, self.dz, self.angle, self.lift = x, z, yaw, lift

    def face(self, coords, finish, extent=(1,1)):
        cs,sn = math.cos(self.angle),math.sin(self.angle)
        base = len(self.verts)
        for x,y,z in coords:
            self.verts.append(point((self.dx+cs*x+sn*z,self.lift+y,self.dz-sn*x+cs*z)))
        self.faces.append(tuple(range(base, base+len(coords))))
        k=self.palette.index(finish)
        # Each patch stays inside its material tile, including on lower mip levels.
        u=(k%4+.025)/4
        v=(3-k//4+.025)/4
        w=.2375*max(.12,min(1,extent[0]))
        h=.2375*max(.12,min(1,extent[1]))
        if len(coords)==4:
            self.uvs.extend([(u,v),(u+w,v),(u+w,v+h),(u,v+h)])
        else:
            self.uvs.extend([(u+w*(.5+.49*math.cos(i*math.tau/len(coords))),v+h*(.5+.49*math.sin(i*math.tau/len(coords)))) for i in range(len(coords))])

    def box(self,x,y,z,w,h,d,finish):
        a,b=x-w/2,x+w/2;l,r=z-d/2,z+d/2;low,hi=y-h/2,y+h/2
        self.face([(a,low,r),(b,low,r),(b,hi,r),(a,hi,r)],finish,(w,h))
        self.face([(b,low,l),(a,low,l),(a,hi,l),(b,hi,l)],finish,(w,h))
        self.face([(a,low,l),(a,low,r),(a,hi,r),(a,hi,l)],finish,(d,h))
        self.face([(b,low,r),(b,low,l),(b,hi,l),(b,hi,r)],finish,(d,h))
        self.face([(a,hi,r),(b,hi,r),(b,hi,l),(a,hi,l)],finish,(w,d))
        self.face([(a,low,l),(b,low,l),(b,low,r),(a,low,r)],finish,(w,d))

    def tube(self,a,b,r,finish,sides=10,r2=None):
        va,vb=Vector(a),Vector(b);axis=vb-va
        if axis.length<.0001:return
        axis.normalize();t=axis.cross(Vector((0,1,0)) if abs(axis.y)<.9 else Vector((1,0,0))).normalized();s=axis.cross(t)
        rings=[]
        for c,rad in [(va,r),(vb,r if r2 is None else r2)]:
            rings.append([c+rad*(t*math.cos(j*math.tau/sides)+s*math.sin(j*math.tau/sides)) for j in range(sides)])
        self.face(list(reversed(rings[0])),finish);self.face(rings[1],finish)
        for j in range(sides):
            k=(j+1)%sides
            self.face([rings[0][j],rings[0][k],rings[1][k],rings[1][j]],finish,(2*r,(vb-va).length))

    def line(self,coords,r,finish,sides=6):
        for a,b in zip(coords,coords[1:]):self.tube(a,b,r,finish,sides)

    def ring(self,x,y,z,r,t,finish,axis='z',segments=32):
        curve=[]
        for j in range(segments+1):
            a=j*math.tau/segments;c,s=r*math.cos(a),r*math.sin(a)
            curve.append((x+c,y+s,z) if axis=='z' else (x+c,y,z+s))
        self.line(curve,t,finish,6)

    def object(self,name,collection,record=None):
        mesh=bpy.data.meshes.new(name);mesh.from_pydata(self.verts,[],self.faces);mesh.materials.append(self.material)
        uv=mesh.uv_layers.new(name="WorkshopStock")
        for loop,coord in zip(uv.data,self.uvs):loop.uv=coord
        mesh.update()
        obj=bpy.data.objects.new(name,mesh);collection.objects.link(obj)
        if record:
            obj['plate']=record['number'];obj['district']=record['district'];obj['source_job']=record['job_id'];obj['subject']=record['title']
        return obj
