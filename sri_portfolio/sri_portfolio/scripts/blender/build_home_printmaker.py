"""Original waterfront darkroom worker and moving squeegee, in metres, facing +Z."""
import bpy, math, sys
from mathutils import Vector

bpy.ops.wm.read_factory_settings(use_empty=True)
verts, faces, shades, travel = [], [], [], []
weight=0
def rgb(h):
    return tuple((c/12.92 if c<=.04045 else ((c+.055)/1.055)**2.4)
                 for c in [int(h[i:i+2],16)/255 for i in (0,2,4)])
def ring_mesh(rings, color):
    start=len(verts); n=len(rings[0])
    for ring in rings:
        for x,y,z in ring:
            verts.append((x,-z,y)); travel.append(weight(y) if callable(weight) else weight)
    def face(ids):
        faces.append(tuple(start+i for i in ids)); shades.append(rgb(color))
    face(range(n))
    for j in range(len(rings)-1):
        for i in range(n):
            k=(i+1)%n
            face((j*n+i,(j+1)*n+i,(j+1)*n+k,j*n+k))
    face(reversed(range(n*(len(rings)-1),n*len(rings))))
def loft(rows,color,n=12):
    ring_mesh([[(x+rx*math.cos(i*math.tau/n),y,z+rz*math.sin(i*math.tau/n))
                for i in range(n)] for x,y,z,rx,rz in rows],color)
def orb(x,y,z,rx,ry,rz,color,n=10):
    loft([(x,y+ry*math.sin(a),z,rx*math.cos(a),rz*math.cos(a)) for a in [-1.54,-.93,-.34,.37,.96,1.54]],color,n)
def tube(rows,color,n=9):
    pts=[Vector(row[:3]) for row in rows];rings=[]
    for i,(p,row) in enumerate(zip(pts,rows)):
        axis=(pts[min(i+1,len(pts)-1)]-pts[max(0,i-1)]).normalized()
        u=axis.cross(Vector((0,0,1) if abs(axis.z)<.9 else (1,0,0))).normalized()
        v=u.cross(axis).normalized()
        rings.append([p+(u*math.cos(a*math.tau/n)+v*math.sin(a*math.tau/n))*row[3] for a in range(n)])
    ring_mesh(rings,color)
def slab(x,y,z,w,h,d,c):
    ring_mesh([[(x+sx*w/2,y+sy*h/2,z+sz*d/2) for sx,sz in [(1,1),(-1,1),(-1,-1),(1,-1)]] for sy in [-1,1]],c)
shirt='677583';roll='aeb5ac';skin='ae7056';lit='bb815f';hair='352b2c';pants='424c55';apron='8f7154';thread='c0a07a'
# Lean the hips back against the forward reach, with the left shoe farther forward.
for side,z in [(-1,.094),(1,-.082)]:
    x=side*.154
    loft([(x,0,z+.04,.073,.124),(x,.033,z+.04,.076,.128),(x,.063,z+.036,.074,.124),
          (x,.105,z+.008,.061,.089),(x,.148,z-.025,.052,.056)],'543e38')
    loft([(x,.105,z-.01,.06,.059),(x,.18,z-.015,.074,.068),(x,.36,z+.012,.068,.077),
          (x*.9,.51,z+.034,.085,.084),(x*.89,.55,z+.015,.078,.076),
          (x*.74,.84,.008,.102,.106),(x*.66,.97,-.032,.095,.106)],pants)
loft([(0,.83,-.021,.166,.105),(0,.96,-.018,.18,.125),(0,1.08,.014,.151,.11),
      (0,1.23,.069,.178,.125),(0,1.36,.123,.212,.122),(0,1.41,.157,.151,.098)],shirt,18)
# Heavy cross-back apron bib; rounded open-sided skirt, neck tapes and pocket seam.
loft([(0,.51,.021,.192,.133),(0,.55,.017,.19,.135),(0,.79,.005,.189,.137),
      (0,.968,-.002,.183,.144),(0,1.025,.011,.166,.123)],apron,17)
ring_mesh([[(s*w,y,z+v*.011) for s,v in [(-1,-1),(1,-1),(1,1),(-1,1)]]
           for w,y,z in [(.165,.95,.127),(.157,1.075,.143),(.127,1.29,.245),(.117,1.343,.248)]],apron)
for s in [-1,1]:
    tube([(s*.103,1.32,.25,.013),(s*.13,1.38,.211,.013),(s*.098,1.424,.135,.013),
          (-s*.141,1.19,-.028,.013)],'70513e',6)
for s in [-1,1]:
    tube([(s*.069,1.408,.230,.024),(s*.104,1.371,.240,.026),
          (s*.044,1.327,.252,.008)],'526476',7)
    tube([(s*.119,1.33,.255,.003),(s*.125,1.29,.253,.003),
          (s*.154,1.075,.15,.003)],thread,5)
    orb(s*.102,1.319,.262,.008,.008,.003,'b39a63',7)
slab(-.048,.849,.147,.145,.09,.013,'796147')
slab(-.048,.892,.157,.145,.006,.008,thread)
# Nose and brow pitch towards the sheet. Tied hair clears the collar.
head_start=len(verts)
orb(0,1.432,.179,.064,.079,.061,skin)
loft([(0,1.413,.253,.049,.052),(0,1.45,.258,.074,.077),(0,1.51,.234,.087,.102),
      (0,1.584,.218,.091,.102),(0,1.617,.213,.064,.072)],skin,16)
tube([(-.026,1.468,.317,.003),(-.008,1.466,.331,.004),
      (.009,1.465,.331,.004),(.022,1.466,.321,.002)],'8b5350',6)
orb(0,1.493,.324,.023,.032,.025,lit)
for s in [-1,1]:
    orb(s*.085,1.507,.203,.018,.03,.018,lit)
    tube([(s*.018,1.531,.327,.004),(s*.046,1.532,.318,.005),(s*.061,1.53,.306,.003)],hair,6)
    tube([(s*.021,1.542,.328,.004),(s*.044,1.543,.32,.006),(s*.063,1.538,.305,.002)],hair,6)
loft([(0,1.552,.204,.088,.095),(0,1.581,.209,.097,.108),
      (0,1.617,.199,.087,.097),(0,1.649,.193,.052,.066),(0,1.658,.19,.015,.018)],hair,16)
orb(-.012,1.56,.106,.081,.098,.068,hair)
orb(-.045,1.553,.045,.062,.066,.061,'413033')
for s in [-1,1]:
    tube([(s*.018,1.608,.281,.012),(s*.059,1.579,.294,.014),
          (s*.083,1.545,.276,.009),(s*.078,1.508,.263,.004)],'4d3631',7)
tube([(-.082,1.55,.243,.014),(-.088,1.51,.23,.012),(-.082,1.48,.219,.005)],hair)
# Pitch the whole head from the base of the neck; this keeps eyes, nose,
# hairline and tied bun aligned to the working print when seen from below.
pitch=math.radians(25)
for i in range(head_start,len(verts)):
    x,neg_z,y=verts[i]
    dz=-neg_z-.179; dy=y-1.432
    verts[i]=(x,-(.179+math.sin(pitch)*dy+math.cos(pitch)*dz),
              1.432+math.cos(pitch)*dy-math.sin(pitch)*dz)
# Left hand braces the sheet. Right elbow and wrist carry the stroke without detaching.
for side in [-1,1]:
    xx=side
    tube([(xx*.162,1.362,.129,.082),(xx*.214,1.317,.152,.081),
          (xx*.258,1.208,.236,.069),(xx*.278,1.166,.282,.059)],shirt)
    tube([(xx*.263,1.201,.243,.070),(xx*.282,1.166,.277,.075),
          (xx*.282,1.148,.299,.064)],roll)
    weight=(lambda y:max(0,min(1,(1.148-y)/.148))) if side==1 else 0
    hx=.09 if side==1 else -.166
    hz=.55 if side==1 else .635
    palm=1.009 if side==1 else .965
    tube([(xx*.28,1.153,.291,.055),(xx*.285,1.116,.316,.052),
          (xx*.248,1.068,.388,.049),(hx,palm+.012,hz-.025,.032)],skin)
    weight=1 if side==1 else 0
    orb(hx,palm,hz,.043,.025,.051,lit)
    for k in range(4):
        x=hx+(k-1.5)*.016
        if side==1:
            tube([(x,1.009,.558,.008),(x,.996,.577,.009),(x,.977,.579,.007)],lit,6)
        else:
            tube([(x,.96,.65,.008),(x,.949,.676,.009),(x,.944,.692-.003*abs(k-1),.007)],lit,6)
    weight=0
# Wet test print: ivory border, dark image and three tonal exposures. Paper bottom touches desk.
slab(-.01,.937,.65,.423,.004,.303,'d9ceb2')
slab(-.01,.9395,.65,.387,.001,.262,'5d6861')
for k,c in enumerate(['85847b','9d998d','b9b4a5']):
    slab(-.09+k*.062,.9403,.659,.061,.0006,.198,c)
weight=1
slab(.076,.951,.556,.184,.020,.010,'384b4c')
slab(.076,.97,.556,.184,.018,.017,'c29b6e')
tube([(.011,.981,.556,.012),(.142,.981,.556,.012)],'956744',8)
mesh=bpy.data.meshes.new('Printmaker');mesh.from_pydata(verts,[],faces);mesh.update()
obj=bpy.data.objects.new('Home_Printmaker_WorkingProof',mesh);bpy.context.collection.objects.link(obj)
attr=mesh.color_attributes.new(name='InkAndCloth',type='FLOAT_COLOR',domain='CORNER')
for face,color in zip(mesh.polygons,shades):
    for i in face.loop_indices:attr.data[i].color=(*color,1)
mesh.color_attributes.active_color=attr
m=bpy.data.materials.new('Printmaker_WorkwearAndPaper');m.use_nodes=True
bs=m.node_tree.nodes.get('Principled BSDF');bs.inputs['Roughness'].default_value=.82
pigment=m.node_tree.nodes.new('ShaderNodeVertexColor');pigment.layer_name=attr.name
m.node_tree.links.new(pigment.outputs['Color'],bs.inputs['Base Color']);mesh.materials.append(m)
obj.shape_key_add(name='Basis')
stroke=obj.shape_key_add(name='PullProof')
for p,w in zip(stroke.data,travel):p.co.y-=.178*w
bpy.ops.export_scene.gltf(filepath=sys.argv[-1],export_yup=True,export_format='GLB',export_animations=False,export_vertex_color='ACTIVE')
