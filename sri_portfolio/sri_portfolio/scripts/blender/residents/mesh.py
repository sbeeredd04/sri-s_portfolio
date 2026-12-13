"""Continuous lofted geometry for the district wardrobe, in metre-scale Y-up game coordinates."""
import math
import bpy
from mathutils import Vector
from math import sin, cos, pi

TAU=2*pi


def vec(p): return Vector(p)


def blend(a,b,t): return vec(a).lerp(vec(b), t)


def linear(value):
    value=value/255
    return value/12.92 if value<=.04045 else ((value+.055)/1.055)**2.4


def pigment(rgb):
    return tuple(linear(v) for v in rgb)+(1.,)


class Mesh:
    def __init__(self, palette):
        self.vertices=[];self.faces=[];self.uvs=[];self.colors=[];self.palette=palette

    def vertex(self,p,tone,uv=(.10,.014),shade=1):
        rgb=self.palette.get(tone,tone)
        c=pigment(rgb)
        self.vertices.append((p[0],-p[2],p[1]))
        self.colors.append(tuple(v*shade for v in c[:3])+(1,))
        self.uvs.append((uv[0]*2/3,uv[1]))
        return len(self.vertices)-1

    def face(self,ids): self.faces.append(ids)

    def patch(self,points,tone,uv=None):
        indices=[self.vertex(p,tone,uv[i] if uv else (.10,.014)) for i,p in enumerate(points)]
        self.face(indices)

    def rows(self, rows, tone, *, slot=None, shading=None, face_texture=False, close=True):
        num=len(rows[0]);arr=[]
        for i,row in enumerate(rows):
            indices=[]
            for j,p in enumerate(row):
                u=j/(num-1);v=i/max(1,len(rows)-1)
                if face_texture: uv=face_texture(i,j)
                elif slot is not None and slot>=5:
                    i=slot-5;uv=((516+(i%2)*126+u*116)/512,1-(260+(i//2)*126+(1-v)*116)/512)
                elif slot==4: uv=((4+u*242)/512,1-(267+(1-v)*205)/512)
                elif slot is not None: uv=((260+4+u*238)/512,1-(slot*128+4+(1-v)*117)/512)
                else: uv=(.10,.014)
                factor=shading(i,j) if shading else 1
                indices.append(self.vertex(p,tone,uv,factor))
            arr.append(indices)
        for a,b in zip(arr,arr[1:]):
            for j in range(num-1): self.face([a[j],a[j+1],b[j+1],b[j]])
        if close:
            self.face(arr[0][:-1][::-1]);self.face(arr[-1][:-1])
        return arr

    def form(self,spec,tone,sides=24,slot=None,fold=0):
        rows=[]
        for i,(x,y,z,rx,rz) in enumerate(spec):
            row=[]
            for j in range(sides+1):
                t=TAU*j/sides
                fall=sin(pi*i/max(1,len(spec)-1))*.50+.35
                displacement=1+fold*fall*(sin(7*t+i*.64)+.45*sin(11*t-i*.27))
                row.append((x+rx*sin(t)*displacement,y+fold*.048*sin(3*t+i*.72),z+rz*cos(t)*displacement))
            rows.append(row)
        return self.rows(rows,tone,slot=slot)

    def tube(self,points,radii,tone,sides=12,slot=None):
        centers=list(map(vec,points));rows=[]
        for i,p in enumerate(centers):
            axis=(centers[min(i+1,len(centers)-1)]-centers[max(i-1,0)]).normalized()
            front=vec((0,0,1)) if abs(axis.z)<.88 else vec((0,1,0))
            front=(front-axis*front.dot(axis)).normalized()
            right=axis.cross(front).normalized()
            rad=radii[i] if isinstance(radii,list) else radii
            a,b=rad if isinstance(rad,tuple) else (rad,rad)
            rows.append([p + right*(a*sin(TAU*j/sides))+front*(b*cos(TAU*j/sides)) for j in range(sides+1)])
        self.rows(rows,tone,slot=slot)

    def orb(self,p,r,tone,sides=16,slot=None):
        rows=[]
        for i in range(11):
            a=-pi*.497+i*pi*.994/10
            rows.append([(p[0]+r[0]*cos(a)*sin(TAU*j/sides),p[1]+r[1]*sin(a),p[2]+r[2]*cos(a)*cos(TAU*j/sides)) for j in range(sides+1)])
        self.rows(rows,tone,slot=slot)

    def box(self,p,size,tone):
        x,y,z=p;a,b,c=[v*.5 for v in size]
        nodes=[(x+s*a,y+t*b,z+u*c) for s,t,u in [(-1,-1,1),(1,-1,1),(1,1,1),(-1,1,1),(-1,-1,-1),(1,-1,-1),(1,1,-1),(-1,1,-1)]]
        for face in ((0,1,2,3),(5,4,7,6),(1,5,6,2),(4,0,3,7),(3,2,6,7),(4,5,1,0)):
            self.patch([nodes[i] for i in face],tone)

    def ring(self,p,rx,ry,rim,tone,sides=32):
        x,y,z=p; points=[(x+rx*sin(TAU*j/sides),y+ry*cos(TAU*j/sides),z) for j in range(sides+1)]
        self.tube(points,rim,tone,6)

    def object(self,name,material,collection):
        if not self.vertices:return None
        data=bpy.data.meshes.new(name);data.from_pydata(self.vertices,[],self.faces);data.update()
        uv=data.uv_layers.new(name='Wardrobe and portrait')
        for d,l in zip(uv.data,data.loops):d.uv=self.uvs[l.vertex_index]
        layer=data.color_attributes.new(name='Pigment',type='FLOAT_COLOR',domain='POINT')
        layer.data.foreach_set('color',[v for color in self.colors for v in color])
        data.polygons.foreach_set('use_smooth',[True]*len(data.polygons))
        data.materials.append(material)
        obj=bpy.data.objects.new(name,data);collection.objects.link(obj)
        return obj
