"""Lightweight Y-up surface builder for the field station. Distances and UVs use metres."""
import math
from mathutils import Vector
import bpy

def v(x, y, z):
    return Vector((x, y, z))

def world(vector):
    x, y, z = vector
    return (x, -z, y)

def rgb(hexcolor, exposure=1):
    def linear(s):
        return s / 12.92 if s <= .04045 else ((s + .055) / 1.055) ** 2.4
    return tuple(min(1, linear(int(hexcolor[i:i+2],16)/255)*exposure) for i in (0,2,4))+(1,)

def material(name, filename=None, masked=False, roughness=.89):
    mat=bpy.data.materials.new(name)
    mat.diffuse_color=(.43,.40,.34,1)
    mat.use_nodes=True
    mat.use_backface_culling=False
    tree=mat.node_tree
    shader=tree.nodes.get("Principled BSDF")
    shader.inputs["Roughness"].default_value=roughness
    if filename:
        tex=tree.nodes.new("ShaderNodeTexImage")
        tex.image=bpy.data.images.load(str(filename),check_existing=True)
        tex.image.pack()
        tree.links.new(tex.outputs["Color"],shader.inputs["Base Color"])
        if masked:
            mat.alpha_threshold=.32
            tree.links.new(tex.outputs["Alpha"],shader.inputs["Alpha"])
            # Blender publishes this graph as alpha MASK, with no transparency sorting.
            cutoff=tree.nodes.new("ShaderNodeMath")
            cutoff.operation="GREATER_THAN"
            cutoff.inputs[1].default_value=.32
            tree.links.new(tex.outputs["Alpha"],cutoff.inputs[0])
            tree.links.new(cutoff.outputs[0],shader.inputs["Alpha"])
    else:
        colors=tree.nodes.new("ShaderNodeVertexColor")
        colors.layer_name="PaletteColor"
        tree.links.new(colors.outputs["Color"],shader.inputs["Base Color"])
    return mat

class Surface:
    def __init__(self):
        self.verts=[]
        self.faces=[]
        self.uvs=[]
        self.colors=[]
        self.smooth=[]

    def face(self, points, color="FFFFFF", uv=None, smooth=False):
        n=len(points)
        start=len(self.verts)
        self.verts.extend(world(p) for p in points)
        self.faces.append(tuple(range(start,start+n)))
        self.uvs.extend(uv or ([(0,0),(1,0),(1,1),(0,1)][:n] if n<=4 else [(0,0)]*n))
        self.colors.append(rgb(color) if isinstance(color,str) else color)
        self.smooth.append(smooth)

    def tube(self, points, radii, color, sides=8, tile=None, phase=0, fluting=0, caps=True):
        points=[Vector(p) for p in points]
        length=0
        rings=[]
        edge=None
        for i, (p,r) in enumerate(zip(points,radii)):
            tangent=(points[min(i+1,len(points)-1)]-points[max(i-1,0)]).normalized()
            if edge is None:
                reference=v(0,1,0) if abs(tangent.y)<.87 else v(1,0,0)
                edge=tangent.cross(reference).normalized()
            edge=(edge-tangent*edge.dot(tangent)).normalized()
            cross=tangent.cross(edge)
            ring=[]
            for j in range(sides):
                a=phase+j*math.tau/sides
                radius=r*(1+fluting*(.5*math.cos(5*a+i*.018)+.5*math.cos(7*a-i*.045)))
                ring.append(p+(edge*math.cos(a)+cross*math.sin(a))*radius)
            if i: length+=(p-points[i-1]).length
            rings.append((ring,length))
        for k in range(len(rings)-1):
            a,y=rings[k]; b,yn=rings[k+1]
            for j in range(sides):
                jj=(j+1)%sides
                uv=None
                if tile:
                    u=math.tau*radii[0]/tile
                    uv=[(j/sides*u,y/tile),((j+1)/sides*u,y/tile),((j+1)/sides*u,yn/tile),(j/sides*u,yn/tile)]
                self.face([a[j],a[jj],b[jj],b[j]],color,uv,smooth=sides>=8)
        if caps:
            self.face(rings[0][0][::-1],color)
            self.face(rings[-1][0],color)

    def box(self, center,size,color):
        x,y,z=center;w,h,d=[s*.5 for s in size]
        pts=[v(x+i*w,y+j*h,z+k*d) for i,j,k in [(-1,-1,-1),(1,-1,-1),(1,1,-1),(-1,1,-1),(-1,-1,1),(1,-1,1),(1,1,1),(-1,1,1)]]
        for ids in [(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]:
            self.face([pts[i] for i in ids],color)

    def object(self,name,mat,parent=None,plate=None):
        if not self.faces:return None
        data=bpy.data.meshes.new(name)
        data.from_pydata(self.verts,[],self.faces)
        data.materials.append(mat)
        uv=data.uv_layers.new(name="FieldUV")
        flat_uv=[c for item in self.uvs for c in item]
        uv.data.foreach_set("uv",flat_uv)
        colors=data.color_attributes.new(name="PaletteColor",type="BYTE_COLOR",domain="CORNER")
        from array import array
        raw=array("f")
        for idx,face in enumerate(self.faces):raw.extend(self.colors[idx]*len(face))
        colors.data.foreach_set("color",raw)
        data.color_attributes.active_color=colors
        data.polygons.foreach_set("use_smooth",self.smooth)
        data.update()
        obj=bpy.data.objects.new(name,data)
        bpy.context.scene.collection.objects.link(obj)
        if parent:obj.parent=parent
        if plate:obj["plate"]=plate
        return obj
