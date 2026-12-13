"""Original San Francisco print dispatch. Coordinates are Home metres, east/up/south."""
import json, math, struct, sys, zlib
from pathlib import Path
import bpy
from mathutils import Vector
sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_home_architecture as kit
from build_home_architecture import Mesh, F, B, R, E, palette_material, folded_plate
layout=json.loads((kit.APP/'app/lib/home-dispatch-layout.json').read_text())
transit=json.loads((kit.APP/'app/lib/home-transit-lantern-layout.json').read_text())['ferry']
kit.PALETTE.update(aluminium='DBDAD3',soffit='C5C1B8',brushed='A3A9A5',satin='56645E',gasket='364744',glaze='C1D7D1',oil='263744', enamel='286763', sea='50998A', edge='9EB1A5', metal='536674',
                   oxide='8D493E', red='B55845', leather='94563D', bone='D8BC8D', yellow='DEA651',
                   lamp='F5BD6F', sodium='FFA965', mint='7FEAD0', berry='AE7C97', dark='28303B',
                   face='AD775B', palm='C38A68', ochre='C38553', coat='C66548', pants='414A5B',
                   cobalt='244E7A', cobaltLight='4776A4', blackhair='382E34', linen='C2B599', plum='745477', slate='495D70', boots='4E413D')
bpy.ops.wm.read_factory_settings(use_empty=True)
root=E('Home_Dispatch',None,(0,0,0))
mat=palette_material('Dispatch enamel and waxed canvas',.78,.11)
lit=palette_material('Dispatch practicals',.6,0,1,.6)
shell,lenses=Mesh(),Mesh()
def box(m,x,y,z,w,h,d,c): B(m,(x,y,z),(w,h,d),c)
def rod(m,a,b,r,c,s=8): R(m,a,b,r,c,s)
def face(m,points,c):F(m,points,c)
def wheel(m,x,y,z,r,thick,c,axis='z',count=24):
    def p(a,rr,off):
        if axis=='z':return(x+rr*math.cos(a),y+rr*math.sin(a),z+off)
        return(x+off,y+rr*math.sin(a),z+rr*math.cos(a))
    for i in range(count):
        a,b=i*math.tau/count,(i+1)*math.tau/count
        for rr,ss in [(r,r-.067)]:
            face(m,[p(a,rr,-thick/2),p(b,rr,-thick/2),p(b,rr,thick/2),p(a,rr,thick/2)],c)
            for side in [-thick/2,thick/2]:
                face(m,[p(a,rr,side),p(b,rr,side),p(b,ss,side),p(a,ss,side)],c)
    for i in range(8):
        a=i*math.tau/8
        rod(m,p(a,.09,0),p(a+.12,r-.05,0),.031,'edge',5)
    rod(m,p(0,0,-thick*.81),p(0,0,thick*.81),.115,'metal',10)
def loft(m,rows,c,n=10):
    rings=[[(x+rx*math.cos(i*math.tau/n),y,z+rz*math.sin(i*math.tau/n)) for i in range(n)] for x,y,z,rx,rz in rows]
    for a,b in zip(rings,rings[1:]):
        for i in range(n):
            j=(i+1)%n;face(m,[a[i],b[i],b[j],a[j]],c)
    face(m,rings[0],c);face(m,list(reversed(rings[-1])),c)
def tube(m,points,radii,c,sides=8):
    ps=[Vector(p) for p in points];rings=[]
    for i,p in enumerate(ps):
        axis=(ps[min(i+1,len(ps)-1)]-ps[max(0,i-1)]).normalized()
        u=axis.cross(Vector((0,0,1)) if abs(axis.z)<.9 else Vector((1,0,0))).normalized();v=axis.cross(u).normalized()
        rings.append([p+radii[i]*(u*math.cos(j*math.tau/sides)+v*math.sin(j*math.tau/sides)) for j in range(sides)])
    for a,b in zip(rings,rings[1:]):
        for i in range(sides):
            j=(i+1)%sides;face(m,[a[i],b[i],b[j],a[j]],c)
    face(m,rings[0],c);face(m,list(reversed(rings[-1])),c)
def obj(mesh,name,material=mat,loc=None):
    mesh.object('Dispatch_'+name,material,root)
    if loc:
        o=bpy.data.objects['Dispatch_'+name];o.location=(loc[0],-loc[2],loc[1])
# Steel deck cantilevered beside the old pier. The T-head is its public entrance.
for x in [.54,3.71]:
    for z in [59.4,63.85,67.58]:
        rod(shell,(x,-1.74,z),(x,1.24,z),.155,'oil',10)
        rod(shell,(x,.12,z),(x,.37,z),.174,'oxide',10)
    box(shell,x,1.10,63.72,.21,.33,8.55,'metal')
for i in range(23):
    z=59.52+i*.366
    box(shell,2.11,1.306,z,3.74,.108,.355,['slate','metal','slate','oil'][i%4])
for z in [59.42,61.42,63.42,65.42,67.37]:
    rod(shell,(.37,1.36,z),(.37,2.39,z),.046,'oil')
for y,diam in [(1.9,.023),(2.39,.046)]:rod(shell,(.37,y,59.42),(.37,y,67.38),diam,'sea')
# The task lights hang over the counter beneath the public passenger canopy.
from home_ferry_shelter import edge_girder_soffit, roof_y, shell_and_glass
for x,y,z in layout['worklights']:
    for zz in [z-.33,z+.33]:
        rod(shell,(x,y+.11,zz),(2.59,roof_y(transit,2.59,zz)-.09,zz),.013,'satin',6)
    box(shell,x,y+.096,z,.105,.065,.94,'satin')
    box(lenses,x,y+.065,z,.062,.056,.90,'lamp')
for z in [60.33,61.8,63.19]:
    box(shell,.615,2.50,z,.105,1.69,.10,'sea')
for z in [61.04,62.49]:
    box(shell,.59,2.02,z,.10,.97,1.31,'enamel')
# Screen-print drawer and courier scanner, at the operator's elbows.
box(shell,2.11,1.83,59.68,1.35,.92,.61,'oil')
box(shell,2.11,2.34,59.70,1.57,.102,.72,'enamel')
for y in [1.58,1.81,2.04]:
    box(shell,2.1,y,60.004,1.15,.16,.044,'metal')
    box(shell,2.09,y+.01,60.04,.41,.035,.04,'edge')
for x,c in [(1.76,'yellow'),(2.05,'sea')]:
    tube(shell,[(x,2.40,59.81),(x,2.54,59.84),(x+.12,2.65,59.84)],[.055,.047,.06],c)
# The real transport runs through a forked cast-steel fog mast and a shop bracket.
for x,z in [(-.16,54.84),(1.70,55.17)]:
    rod(shell,(x,-1.6,z),(x,1.0,z),.25,'oil',10)
    rod(shell,(x,.65,z),(x,1.06,z),.31,'oxide',10)
tube(shell,[(-.16,.95,54.84),(-.14,3.57,54.84),(.09,6.52,54.79),(.68,8.46,54.72)],
     [.30,.278,.22,.155],'enamel',6)
tube(shell,[(1.70,.95,55.17),(1.67,3.39,55.14),(1.57,5.94,54.93),(1.07,7.38,54.78)],
     [.225,.218,.166,.11],'oil',6)
for a,b in [((-.14,1.36,54.84),(1.64,3.12,55.12)),((1.64,3.31,55.12),(.02,5.07,54.81)),((.02,5.20,54.81),(1.52,5.97,54.93))]:
    tube(shell,[a,b],[.081,.069],'metal',5)
for y,span in [(3.39,1.71),(5.98,1.36),(7.47,.88)]:
    box(shell,.75,y,54.83,span,.14,.33,'sea')
wheel(shell,.81,7.85,54.83,.71,.266,'red')
wheel(shell,.81,7.85,54.996,.58,.065,'oil')
tube(shell,[(.31,7.83,54.69),(.48,8.59,54.65),(.74,8.77,54.65),(1.14,8.77,54.65)],
    [.09,.12,.09,.08],'edge',6)
# Rubbed paint at the base, an amber maritime cut-off lens and its turnout hood.
box(shell,.0,3.82,54.98,.52,.90,.21,'oil')
for j in range(3):
    box(lenses,-.005,3.62+j*.187,55.103,.332,.089,.025,'sodium')
folded_plate(shell,[(-.39,4.35,54.86),(-.39,4.29,55.38),(.39,4.29,55.38),(.39,4.35,54.86)],.065,'enamel','metal')
# Receiver mast is attached to the darkroom exterior. Its foot stays beyond the photo approach.
tube(shell,[(-9.52,2.59,36.22),(-9.52,5.62,36.22),(-9.43,7.02,36.57),(-8.68,7.45,39.05)],
    [.165,.143,.12,.083],'enamel',6)
tube(shell,[(-9.52,5.58,36.22),(-8.75,7.22,38.75)],[.076,.062],'metal',5)
rod(shell,(-9.90,3.46,37.37),(-9.90,5.0,37.37),.085,'metal')
box(shell,-9.79,3.36,37.36,.73,.14,.62,'enamel')
rod(shell,(-9.80,2.58,37.37),(-9.80,3.29,37.37),.104,'metal')
wheel(shell,-8.68,7.24,39.05,.21,.13,'yellow',count=16)
# Catenary and return wire are cut from the same sagging spans as the runtime trolley.
def cable(i,t):
    a,b=layout['cable'][i:i+2];p=[x+(y-x)*t for x,y in zip(a,b)]
    p[1]-=4*layout['sag'][i]*t*(1-t)
    return p
for i in range(len(layout['sag'])):
    for j in range(9):
        a,b=cable(i,j/9),cable(i,(j+1)/9)
        rod(shell,a,b,.032,'oil',6)
        rod(shell,(a[0]-.12,a[1]-.058,a[2]),(b[0]-.12,b[1]-.058,b[2]),.02,'bronze',5)
# A bearing at the departure bay supports the terminal end of the loaded cable.
departure = layout["cable"][0]
tube(shell,[(.65,1.36,59.96),(.69,3.40,59.96),(1.01,4.28,60.1),departure],
     [.10,.10,.125,.085],'sea',6)
wheel(shell,departure[0]-.02,departure[1]-.17,departure[2]-.03,.185,.12,'yellow',count=16)
# Keep the public aisle open to the street. A pair of folded north lights
# shelters the waiting deck over its existing piles and the working counter.
glass=Mesh()
canopy=Mesh()
shell_and_glass(canopy,glass,transit)
obj(canopy,'PassengerCanopy',palette_material('Satin aluminium with folded zinc skin',.42,.38))
def signal_point(x,y,z):
    return (3.70+.934*.82*x+.357*z, 4.43+y, 60.86-.357*.82*x+.934*z)
outline=[(-1.48,-.355),(-1.37,-.46),(1.26,-.46),(1.49,-.235),(1.49,.34),(1.365,.46),(-1.31,.46),(-1.48,.28)]
for front,back in [(.045,-.17)]:
    face(shell,[signal_point(x,y,back) for x,y in outline],'oxide')
    for i,(x,y) in enumerate(outline):
        a,b=outline[(i+1)%len(outline)]
        face(shell,[signal_point(x,y,front),signal_point(a,b,front),signal_point(a,b,back),signal_point(x,y,back)],'metal' if i in [1,4,5] else 'oil')
    face(shell,[signal_point(x,y,front) for x,y in outline],'oil')
for x in [-1.06,1.05]:
    grip=signal_point(x,.39,-.09);back=signal_point(x,.61,-.14)
    source=(transit["columnX"][1],edge_girder_soffit(transit)+.012,back[2])
    rod(shell,grip,back,.064,'oxide',8);rod(shell,back,source,.055,'oil',8)
for x in [-1.31,1.29]:
    for y in [-.235,.225]:
        rod(shell,signal_point(x,y,.044),signal_point(x,y,.07),.032,'bronze',7)
tube(shell,[signal_point(-1.33,-.09,-.16),signal_point(-1.52,-.02,-.34),(1.29,4.82,59.35),
            (1.10,4.07,59.55)],[.037,.038,.035,.036],'oil',8)
panel_coords=[signal_point(x,y,.050) for x,y in [(-1.23,-.344),(1.23,-.344),(1.23,.344),(-1.23,.344)]]
screen=bpy.data.meshes.new('Laminated route matrix under glazing lips')
screen.from_pydata([(x,-z,y) for x,y,z in panel_coords],[],[(0,1,2,3)])
screen.materials.append(palette_material('Printed silicon diode substrate',.5,.06))
surface=screen.uv_layers.new(name='diode_address')
for i,uv in enumerate([(0,0),(1,0),(1,1),(0,1)]):surface.data[i].uv=uv
plate=bpy.data.objects.new('Dispatch_RouteMatrix',screen);bpy.context.collection.objects.link(plate);plate.parent=root
obj(glass,'Rooflights',palette_material('Low iron laminated rooflight',.18,.07,.43))
# Stamped and abraded enamel route plate. Original five-by-seven punch dies
# make the operative sign legible without any downloaded font or reference image.
postglyph={
    'P':['11110','10001','10001','11110','10000','10000','10000'],
    'R':['11110','10001','10001','11110','10100','10010','10001'],
    'I':['11111','00100','00100','00100','00100','00100','11111'],
    'N':['10001','11001','11001','10101','10011','10011','10001'],
    'T':['11111','00100','00100','00100','00100','00100','00100'],
    'O':['01110','10001','10001','10001','10001','10001','01110'],
    'S':['01111','10000','10000','01110','00001','00001','11110'],
}
def enamel_plate():
    w,h=320,64
    pixels=bytearray(w*h*3)
    def point(x,y,c):
        at=(y*w+x)*3;pixels[at:at+3]=bytes(c)
    for y in range(h):
        for x in range(w):
            noise=((x*73856093 ^ y*19349663) % 10)-5
            c=(24,49,70) if 2<x<w-3 and 2<y<h-3 else (101,118,118)
            point(x,y,tuple(q+noise for q in c))
    x=18
    for char in 'PRINT POST':
        if char==' ':x+=12;continue
        for j,row in enumerate(postglyph[char]):
            for i,p in enumerate(row):
                if p=='1':
                    for yy in range(5):
                        for xx in range(5):
                            point(x+i*5+xx,15+j*5+yy,(238,213,169))
        x+=30
    def chunk(key,data):return struct.pack('>I',len(data))+key+data+struct.pack('>I',zlib.crc32(key+data)&0xffffffff)
    scan=b''.join(b'\0'+pixels[y*w*3:(y+1)*w*3] for y in range(h))
    data=b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',w,h,8,2,0,0,0))+chunk(b'IDAT',zlib.compress(scan))+chunk(b'IEND',b'')
    path=Path(sys.argv[-1]).with_suffix('.png');path.write_bytes(data)
    im=bpy.data.images.load(str(path));im.name='Dispatch original stamped enamel';im.pack()
    plate=bpy.data.materials.new('Weathered print post enamel');plate.use_nodes=True
    bsdf=plate.node_tree.nodes.get('Principled BSDF');bsdf.inputs['Roughness'].default_value=.52
    tex=plate.node_tree.nodes.new('ShaderNodeTexImage');tex.image=im;plate.node_tree.links.new(tex.outputs['Color'],bsdf.inputs['Base Color'])
    coords=[(.41,3.51,63.815),(2.72,3.51,63.815),(2.72,3.959,63.815),(.41,3.959,63.815)]
    data=bpy.data.meshes.new('Porcelain plate');data.from_pydata([(x,-z,y) for x,y,z in coords],[],[(0,1,2,3)])
    data.materials.append(plate);uv=data.uv_layers.new(name='plate')
    for i,co in enumerate([(0,0),(1,0),(1,1),(0,1)]):uv.data[i].uv=co
    o=bpy.data.objects.new('Dispatch_PostEnamel',data);bpy.context.collection.objects.link(o);o.parent=root
    box(shell,1.565,3.735,63.789,2.38,.494,.043,'oil')
    for x in [.49,2.64]:rod(shell,(x,3.78,63.71),(x,3.81+(x-.49)*.12,63.71),.047,'bronze',6)
enamel_plate()
sx,sy,sz=layout['releaseSwitch']
box(shell,sx,2.45,sz,.175,.165,.14,'metal')
box(shell,sx,sy-.029,sz,.15,.053,.11,'oil')
obj(shell,'DocksAndCable');obj(lenses,'FixedPracticals',lit)
# Weatherproof leather carrier, shouldered with reinforced ribs and a weather flap.
bag=Mesh()
for x in [-.14,.14]:
    rod(bag,(x,-.10,0),(x,-.51,0),.027,'metal',6)
rod(bag,(-.20,-.085,0),(.20,-.085,0),.103,'oil',10)
loft(bag,[(0,-1.14,0,.29,.175),(0,-1.09,0,.385,.218),(0,-.70,0,.399,.223),
          (0,-.54,0,.344,.20),(0,-.50,0,.285,.16)],'yellow',12)
for x in [-.205,.205]:
    tube(bag,[(x,-1.12,.15),(x,-1.05,.187),(x,-.73,.197),(x,-.59,.163)],
         [.027,.03,.03,.027],'leather',5)
box(bag,0,-.807,.222,.17,.147,.018,'bone')
obj(bag,'PrintBag',loc=layout['cable'][0])
from dispatch_crew import bake_worker
for index,(role,station) in enumerate([('DockAgent','operator'),('Courier','runner'),('Receiver','receiver')]):
    bake_worker(root,role,layout[station],index)
# A supported palm switch sits at the rear lip within reach of the right hand.
switch=layout['releaseSwitch']
lens=Mesh()
box(lens,0,0,0,.11,.046,.077,'mint')
obj(lens,'ReleaseLens',lit,switch)
source=kit.APP/'asset-src/authored/home/home-dispatch.blend'
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(source))
bpy.ops.export_scene.gltf(filepath=sys.argv[-1],export_format='GLB',export_animations=False,export_morph_normal=False,export_extras=True,export_yup=True)
