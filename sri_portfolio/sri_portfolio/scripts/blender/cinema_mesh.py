"""Face-painted enamel and turned sections shared by After Hours cinema models."""
import math
import bpy
from mathutils import Vector
palette={"mint":"8bb9a4","cream":"f1da9e","aqua":"2a8b89","red":"ae5146","shale":"2f4750","gold":"e9ae64","teal":"456763","edge":"849b8f","iron":"323e40","brass":"b89c61","bone":"e2c99b","coral":"c67454","film":"533f38","glass":"a9c5bb"}
def linear(v):
    v=v/255
    return ((v+.055)/1.055)**2.4 if v>.04045 else v/12.92
def color(k):
    s=palette[k];return [linear(int(s[i:i+2],16)) for i in (0,2,4)]+[1]
mat=bpy.data.materials.new("Enamel, film and turned alloy");mat.use_nodes=True
shader=mat.node_tree.nodes.get("Principled BSDF");attr=mat.node_tree.nodes.new("ShaderNodeVertexColor");attr.layer_name="Pigment"
mat.node_tree.links.new(attr.outputs['Color'],shader.inputs['Base Color']);shader.inputs['Roughness'].default_value=.57
def coord(p):return (p[0],-p[2],p[1])
class Part:
    def __init__(self):self.v=[];self.f=[];self.c=[]
    def face(self,points,tone):
        i=len(self.v);self.v.extend(map(coord,points));self.f.append(tuple(range(i,i+len(points))));self.c.append(color(tone))
    def object(self,name,center=(0,0,0)):
        m=bpy.data.meshes.new(name);m.from_pydata(self.v,[],self.f);m.materials.append(mat);m.update()
        col=m.color_attributes.new(name="Pigment",type="BYTE_COLOR",domain="CORNER")
        for poly,tint in zip(m.polygons,self.c):
            for i in poly.loop_indices:col.data[i].color=tint
        ob=bpy.data.objects.new(name,m);bpy.context.scene.collection.objects.link(ob);ob.location=coord(center);return ob
def rounded_case(p,sections,tone):
    # Eight hand-beveled corners on each casting. Sections are horizontal.
    rings=[]
    for height,half_x,half_z,radius in sections:
        r=min(radius,half_x*.9,half_z*.9)
        rings.append([(u,height,v) for u,v in [(-half_x+r,-half_z),(-half_x,-half_z+r),(-half_x,half_z-r),(-half_x+r,half_z),(half_x-r,half_z),(half_x,half_z-r),(half_x,-half_z+r),(half_x-r,-half_z)]])
    p.face(list(reversed(rings[0])),tone);p.face(rings[-1],tone)
    for a,b in zip(rings,rings[1:]):
        for j in range(8):
            k=(j+1)%8;p.face([a[j],a[k],b[k],b[j]],tone)
def tube(p,start,end,r0,r1,tone,n=12):
    a,b=Vector(start),Vector(end);axis=(b-a).normalized()
    aux=Vector((.2,1,.3));u=axis.cross(aux).normalized();v=axis.cross(u)
    def ring(o,r):return [o+r*(u*math.cos(math.tau*j/n)+v*math.sin(math.tau*j/n)) for j in range(n)]
    low,high=ring(a,r0),ring(b,r1);p.face(list(reversed(low)),tone);p.face(high,tone)
    for j in range(n):
        k=(j+1)%n;p.face([low[j],low[k],high[k],high[j]],tone)
