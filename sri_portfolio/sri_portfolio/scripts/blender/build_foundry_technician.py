"""Build the Foundry's film-plaza instrument technician from metre profiles.
Original local model and vertex paint, facing +Z in Three. No source meshes.
Run through scripts/build-foundry-technician.mjs.
"""
import bpy, math, random, sys
from pathlib import Path
from mathutils import Vector
from math import sin, cos, pi

bpy.ops.wm.read_factory_settings(use_empty=True)
rng=random.Random(33801)
out=Path(sys.argv[sys.argv.index('--')+1])
def blender(p): return (p[0],-p[2],p[1])
def rgb(value):
    vals=[int(value[i:i+2],16)/255 for i in (0,2,4)]
    return tuple(v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4 for v in vals)
palette=dict(skin='a5684d',skinLit='bb8060',cheek='ae6c56',lip='8f524b',lid='67463c',
             hair='352c27',curl='493b32',curlLit='6c4e38',eye='342c28',sclera='ccac8d',
             jacket='354957',yoke='445966',seam='617075',cuff='a49c86',collar='2b3c45',
             rust='96553e',inner='d0bca0',pants='3e5659',fold='354b50',boot='674c3c',
             bootLight='80604a',sole='3b3531',bag='bd873e',bagSide='855b32',canvas='cc9a52',
             brass='ba955c',metal='52656a',case='34444a',gauge='a3c5b5',dial='d7bb77')
tones={k:rgb(v) for k,v in palette.items()}
material=bpy.data.materials.new('Technician_PaintedCanvasLeatherAndSkin')
material.use_nodes=True
bs=material.node_tree.nodes.get('Principled BSDF');bs.inputs['Roughness'].default_value=.84
col=material.node_tree.nodes.new('ShaderNodeVertexColor');col.layer_name='Pigment'
material.node_tree.links.new(col.outputs['Color'],bs.inputs['Base Color'])

class Batch:
    def __init__(self): self.v=[];self.f=[];self.c=[];self.s=[]
    def pt(self,p):self.v.append(tuple(p));return len(self.v)-1
    def face(self,indices,tone,shade=1,smooth=True):
        self.f.append(indices);self.c.append(tuple(v*shade for v in tones[tone]));self.s.append(smooth)
    def rings(self,rings,tone,shade=None,smooth=True):
        ids=[[self.pt(p) for p in ring] for ring in rings];n=len(ids[0])
        for j in range(len(ids)-1):
            for i in range(n):
                f=(ids[j][i],ids[j+1][i],ids[j+1][(i+1)%n],ids[j][(i+1)%n])
                self.face(f,tone,shade(j,i,n) if shade else 1,smooth)
        self.face(tuple(ids[0]),tone,.92,smooth);self.face(tuple(reversed(ids[-1])),tone,1,smooth)
    def loft(self,rows,tone,n=12,shade=None,smooth=True):
        rings=[]
        for x,y,z,rx,rz in rows:
            rings.append([(x+rx*cos(2*pi*i/n),y,z+rz*sin(2*pi*i/n)) for i in range(n)])
        self.rings(rings,tone,shade,smooth)
    def oval(self,center,size,tone,n=10,m=6):
        x,y,z=center;rx,ry,rz=size
        self.loft([(x,y+ry*sin(-pi/2+.035+(pi-.07)*j/m),z,rx*cos(-pi/2+.035+(pi-.07)*j/m),rz*cos(-pi/2+.035+(pi-.07)*j/m)) for j in range(m+1)],tone,n)
    def tube(self,points,radii,tone,n=6):
        p=[Vector(a) for a in points];rings=[]
        for j,o in enumerate(p):
            u=(p[min(j+1,len(p)-1)]-p[max(0,j-1)]).normalized()
            cross=u.cross(Vector((0,0,1)) if abs(u.z)<.9 else Vector((0,1,0))).normalized()
            around=cross.cross(u).normalized()
            r=radii[j];rx,rz=r if isinstance(r,tuple) else (r,r)
            rings.append([o+cross*(rx*cos(2*pi*i/n))+around*(rz*sin(2*pi*i/n)) for i in range(n)])
        self.rings(rings,tone)
    def line(self,points,tone,r=.002,n=5):self.tube(points,[r]*len(points),tone,n)
    def panel(self,corners,tone,shade=1):
        self.face(tuple(self.pt(p) for p in corners),tone,shade,False)
    def box(self,center,size,tone,bevel=.008):
        x,y,z=center;w,h,d=(s/2 for s in size);b=min(bevel,w*.48,h*.48,d*.48)
        ring=[(-w+b,-d),(w-b,-d),(w,-d+b),(w,d-b),(w-b,d),(-w+b,d),(-w,d-b),(-w,-d+b)]
        self.rings([[(x+a*(1-shrink/w),y+off,z+c*(1-shrink/d)) for a,c in ring] for off,shrink in [(-h,b/2),(-h+b,0),(h-b,0),(h,b/2)]],tone,smooth=False)
    def output(self,name,origin=(0,0,0),parent=None):
        o=Vector(origin);mesh=bpy.data.meshes.new(name)
        mesh.from_pydata([blender(Vector(p)-o) for p in self.v],[],self.f);mesh.update()
        obj=bpy.data.objects.new(name,mesh);bpy.context.collection.objects.link(obj);obj.parent=parent;mesh.materials.append(material)
        ca=mesh.color_attributes.new(name='Pigment',type='FLOAT_COLOR',domain='CORNER')
        for face,color,smooth in zip(mesh.polygons,self.c,self.s):
            face.use_smooth=smooth
            for li in face.loop_indices:ca.data[li].color=(*color,1)
        mesh.color_attributes.active_color=ca
        return obj

def pivot(name,pos,parent=None):
    o=bpy.data.objects.new(name,None);bpy.context.collection.objects.link(o);o.parent=parent;o.location=blender(pos);return o

body=Batch();head=Batch();thumb=Batch();needle=Batch()
root=pivot('FoundryInstrumentTechnician',(0,0,0));root['role']='film-plaza camera operator'
# Broken-in boots: two separate soles, vamp, heel counter, brass eyelets and crossed cord.
for side,cx,cz in [(-1,-.132,.027),(1,.132,-.046)]:
    for y,h,w,d,t in [(.019,.038,.135,.252,'sole'),(.046,.028,.131,.246,'bootLight')]:
        body.box((cx,y,cz+.041),(w,h,d),t,.017)
    body.loft([(cx,.049,cz+.031,.062,.124),(cx,.072,cz+.044,.065,.117),
               (cx,.099,cz+.026,.062,.098),(cx,.139,cz-.002,.050,.065),
               (cx,.218,cz-.015,.050,.053)],'boot',14)
    body.box((cx,.143,cz+.041),(.065,.093,.016),'bootLight',.012)
    for k in range(3):
        y=.123+k*.023;z=cz+.074-k*.008
        for s in (-1,1):
            body.oval((cx+s*.032,y,z),(.005,.005,.004),'brass',6,3)
            body.line([(cx+s*.029,y,z+.001),(cx-s*.025,y+.017,z-.002)],'sole',.003,4)
    # Fatigues with ankle gathers, one pitched knee and a bellows pocket.
    leg=[(.169,.051,.052),(.199,.061,.060),(.219,.083,.074),(.245,.088,.080),
         (.272,.072,.068),(.303,.082,.076),(.412,.078,.082),(.493,.083,.094),
         (.518,.096,.093),(.545,.085,.081),(.613,.101,.099),(.763,.107,.110),(.889,.101,.103)]
    body.loft([(cx*(1-.24*y),y,cz*(1-y)+(.020 if .49<y<.55 else 0),rx,rz) for y,rx,rz in leg],
              'pants',16,lambda j,i,n:.88+.14*(.5+.5*cos(i*.8+j*.78)))
    xp=cx*.89
    body.box((xp+side*.067,.641,cz*.4+.047),(.075,.148,.085),'fold',.008)
    body.box((xp+side*.070,.706,cz*.4+.051),(.079,.036,.089),'pants',.006)
    body.line([(xp+side*.073,.709,cz*.4+.098),(xp+side*.056,.693,cz*.4+.098)],'seam',.0025)
    body.line([(cx+side*.055,.28,cz+.014),(cx+side*.065,.46,cz+.014)],'fold',.003)
body.loft([(0,.796,0,.183,.093),(0,.887,-.01,.184,.12),(0,.96,-.012,.152,.103)],'pants',18)
# Jacket with a fitted waist then boxed hem and a contrasting shoulder yoke.
coat=[(.872,.198,.124),(.892,.209,.130),(.956,.200,.122),(1.050,.170,.113),
      (1.117,.157,.108),(1.193,.174,.122),(1.263,.197,.132),(1.322,.209,.113),
      (1.368,.193,.097),(1.406,.094,.080)]
body.loft([(0,y,-.016,rx,rz) for y,rx,rz in coat],'jacket',20,
          lambda j,i,n:.90+.15*(.5+.5*cos(i*1.9+j*.51)))
def jacket_surface(x,y,back=False):
    for i in range(len(coat)-1):
        y0,rx0,rz0=coat[i];y1,rx1,rz1=coat[i+1]
        if y<=y1: break
    u=max(0,min(1,(y-y0)/(y1-y0)));rx=rx0+(rx1-rx0)*u;rz=rz0+(rz1-rz0)*u
    return -.016+(-1 if back else 1)*(rz*math.sqrt(max(.02,1-(x/rx)**2))+.004)
def cloth_panel(xys,tone):
    # Subdivide the patch and project every point back onto the sewing surface.
    # A single flat triangle across the rounded chest would sink into the wool.
    center=Vector((sum(x for x,y in xys)/len(xys),sum(y for x,y in xys)/len(xys)))
    # The lapel folds over the yoke and shirt. Separate their physical layers.
    lift = {'inner': .003, 'yoke': .007, 'rust': .007, 'collar': .014}[tone]
    if sum(x*y1-x1*y for (x,y),(x1,y1) in zip(xys,xys[1:]+xys[:1])) < 0:
        xys=list(reversed(xys))
    def panel_point(v): return body.pt((v.x,v.y,jacket_surface(v.x,v.y)+lift))
    for i in range(len(xys)):
        a=Vector(xys[i]);b=Vector(xys[(i+1)%len(xys)])
        lines=[[panel_point(center)]]
        for k in range(1,6):
            left=center.lerp(a,k/5);right=center.lerp(b,k/5)
            lines.append([panel_point(left.lerp(right,j/k)) for j in range(k+1)])
        for k in range(5):
            for j in range(k+1):
                body.face((lines[k][j],lines[k+1][j],lines[k+1][j+1]),tone)
                if j<k:body.face((lines[k][j],lines[k+1][j+1],lines[k][j+1]),tone)
cloth_panel([(-.188,1.323),(-.068,1.307),(-.015,1.359),(-.077,1.39),(-.165,1.357)],'yoke')
cloth_panel([(.056,1.322),(.175,1.294),(.196,1.337),(.103,1.383),(.031,1.354)],'rust')
cloth_panel([(-.058,1.393),(.010,1.247),(.070,1.393)],'inner')
for s in (-1,1):
    cloth_panel([(s*.065,1.407),(s*.116,1.384),(s*.085,1.317),(s*.032,1.342)],'collar')
    body.line([(s*.065,1.406,.043),(s*.111,1.383,.054),(s*.085,1.319,.102)],'seam',.002)
    body.box((s*.131,.977,.080),(.090,.107,.022),'collar',.007)
    body.box((s*.131,1.007,.095),(.093,.031,.011),'jacket',.004)
body.line([(.010,.892,.112),(.010,.982,.110),(.010,1.12,.095),(.010,1.25,.118)],'seam',.003)
for y,z in [(.926,.115),(1.015,.108),(1.105,.100),(1.198,.113),(1.273,.121)]:
    body.oval((.011,y,z),(.006,.006,.003),'brass',7,4)
# The canvas strap conforms to the bust, crosses the back and bears the bag's weight.
strap=[(.138,1.366),(.114,1.341),(.089,1.305),(.056,1.268),(.017,1.218),
      (-.022,1.176),(-.058,1.135),(-.099,1.094),(-.140,1.050),(-.179,1.005),(-.212,.967)]
for back in (False,True):
    edge=[]
    for x,y in strap:
        # Mount the two strap edges on the actual curved cloth surface.
        pair=[(x+dx,y,jacket_surface(x+dx,y,back)+(-.011 if back else .021)) for dx in [-.017,.017]]
        if edge:
            corners=[edge[0],pair[0],pair[1],edge[1]]
            body.panel(corners[::-1] if back else corners,'canvas')
            body.line([edge[0],pair[0]],'bagSide',.0018)
        edge=pair
body.box((.095,1.303,jacket_surface(.095,1.303)+.027),(.043,.028,.008),'brass',.003)
body.box((-.212,.903,.015),(.113,.194,.158),'bagSide',.016)
body.box((-.222,.903,.045),(.109,.181,.139),'bag',.012)
body.box((-.224,.952,.084),(.116,.073,.069),'canvas',.009)
for i in (-1,1):
    body.box((-.222+i*.031,.891,.120),(.016,.084,.011),'bagSide',.003)
    body.box((-.222+i*.031,.903,.129),(.022,.019,.008),'brass',.002)
# Long-sleeved bent arms; rolled cuffs terminate immediately above the wrists.
for side in (-1,1):
    shoulder=(side*.174,1.31,-.008);elbow=(side*.265,1.095,.032)
    wrist=(side*.147,1.066,.286)
    body.tube([shoulder,(side*.232,1.24,.006),elbow,(side*.235,1.067,.103)],
      [(.080,.088),(.077,.073),(.068,.067),(.065,.060)],'jacket',12)
    body.tube([(side*.245,1.082,.081),(side*.229,1.077,.118),(side*.222,1.077,.138)],
      [.068,.069,.063],'cuff',12)
    body.tube([(side*.223,1.077,.134),(side*.195,1.070,.209),wrist],
      [(.052,.046),(.047,.039),(.029,.027)],'skin',12)
    body.oval((side*.146,1.066,.304),(.039,.027,.048),'skinLit',12)
    # Fingers curl under the handset, toward the cast metal lip.
    for j in range(4):
        xp=side*(.150-j*.014);z=.316+(j%2)*.004
        body.tube([(xp,1.063,z),(xp,1.050,z+.023),(xp,1.041,z+.035)],
                  [.009,.008,.0065],'skinLit',7)
    if side==-1:
        body.tube([(-.151,1.077,.301),(-.137,1.091,.327),(-.125,1.090,.350)],
                  [.012,.011,.009],'skinLit',8)
# Instrument chassis, screen bezel, painted graticule, brass rotary dial.
body.box((0,1.060,.355),(.342,.050,.157),'case',.013)
body.box((0,1.088,.355),(.318,.010,.141),'metal',.007)
body.box((-.036,1.095,.352),(.128,.007,.085),'collar',.005)
body.box((-.036,1.100,.352),(.111,.004,.067),'gauge',.003)
for j in range(5):
    body.box((-.085+j*.022,1.103,.334),(.0017,.001,.010),'metal',.0004)
body.oval((.116,1.096,.344),(.026,.011,.026),'brass',14)
body.oval((.116,1.104,.344),(.019,.010,.019),'case',12)
thumb.tube([(.147,1.079,.302),(.133,1.094,.321),(.119,1.110,.341)],
           [.013,.011,.009],'skinLit',9)
needle.panel([(-.038,1.105,.376),(-.033,1.105,.377),(-.053,1.105,.337)],'rust')
# Neck and shaped head. Millimetre-scale lid contours and a distinct jaw/cheek
# profile allow the face to remain human at a desk-distance camera.
body.loft([(0,1.36,-.006,.065,.057),(0,1.41,-.005,.057,.051),(0,1.48,.001,.048,.045)],'skin',14)
rows=[(1.423,.030,.038,.024),(1.437,.045,.050,.025),(1.458,.061,.058,.022),
      (1.482,.078,.071,.014),(1.515,.088,.082,.010),(1.552,.093,.085,.009),
      (1.586,.091,.086,.006),(1.621,.088,.086,.001),(1.649,.080,.077,-.003),
      (1.674,.062,.068,-.008),(1.685,.033,.042,-.008)]
head.loft([(0,y,z,rx,rz) for y,rx,rz,z in rows],'skin',24,
          lambda j,i,n:.94+.11*max(0,sin(i*2*pi/n))+.025*cos(i*2*pi/n))
for s in (-1,1):
    head.oval((s*.086,1.537,.005),(.015,.026,.014),'skinLit',12)
    head.oval((s*.093,1.537,.013),(.006,.014,.005),'cheek',9)
    head.oval((s*.091,1.514,.009),(.005,.005,.004),'brass',8)
    ex=s*.036;ey=1.556;ez=.086
    head.oval((ex,ey,ez),(.018,.007,.006),'sclera',14)
    head.oval((ex+s*.001,ey-.001,ez+.005),(.007,.006,.0025),'eye',10)
    head.oval((ex-.002,ey+.0004,ez+.007),(.0017,.0015,.001),'inner',7,4)
    head.line([(ex-s*.019,ey+.000,ez-.001),(ex,ey+.007,ez+.005),(ex+s*.017,ey+.002,ez-.003)],'lid',.002,6)
    head.line([(ex-s*.019,ey+.018,ez-.004),(ex,ey+.022,ez+.002),(ex+s*.019,ey+.018,ez-.007)],'hair',.004,7)
head.loft([(0,1.507,.094,.012,.010),(0,1.513,.102,.017,.013),(0,1.523,.101,.014,.016),
           (0,1.543,.095,.009,.010),(0,1.565,.085,.007,.006)],'skinLit',12)
head.line([(-.022,1.486,.081),(-.010,1.487,.087),(0,1.486,.089),(.010,1.488,.087),(.021,1.487,.081)],'lip',.0037)
head.oval((0,1.482,.087),(.016,.0048,.006),'cheek',14)
head.oval((-.007,1.489,.087),(.011,.0037,.005),'lip',12)
head.oval((.007,1.489,.087),(.011,.0037,.005),'lip',12)
for side in (-1,1):
    head.oval((side*.011,1.512,.105),(.004,.002,.006),'lid',8)
    head.line([(side*.017,1.546,.089),(side*.036,1.548,.093),(side*.052,1.551,.079)],'cheek',.0019,6)

# Sculpted hairline, swept locks, tucked low bun and fine warm highlights.
def hair_at(a,t,offset=0):
    front=max(0,sin(a));base=1.495+.113*front**.48+.010*cos(a*3+.4)
    y=base+(1.705-base)*t
    shape=max(.035,math.sqrt(max(0,1-((y-1.583)/.123)**2)))
    return ((.098*shape+offset)*cos(a),y,-.004+(.100*shape+offset)*sin(a))
n=32
cap=[[hair_at(i*2*pi/n,t) for i in range(n)] for t in [0,.18,.41,.64,.82,.94,.99]]
head.rings(cap,'hair',lambda j,i,n:.81+.24*(.5+.5*cos(i*1.95+j*.33)))
# Crown part and combed twists travel along the curved hair cap toward the
# ears. They retain volume on both the lit and shadow sides of the head.
for side in (-1,1):
    for j in range(13):
        phase=j/12
        thread=[]
        for k in range(11):
            t=k/10;a=pi/2+side*(.05+phase*1.65+.78*t+.024*sin(t*pi*5+j*.8))
            thread.append(hair_at(a,.91*(1-t)+.04+.025*phase,.0015))
        head.tube(thread,[.0015]+[.0034+.0005*sin(k+j) for k in range(1,10)]+[.0015],
                  'curlLit' if j%5==1 else 'curl',5)
head.oval((0,1.498,-.104),(.065,.066,.063),'hair',16,9)
for i in range(15):
    a=i*2*pi/15;t=i*2.399
    head.oval((.040*cos(a),1.499+.045*sin(a),-.138+.009*cos(t)),(.027,.028,.027),
              'curl' if i%4==0 else 'hair',8,5)
for s in (-1,1):
    for j in range(6):
        t=j/6
        head.line([(s*(.016+.060*t),1.682-.031*t,.019+.048*t),(s*(.071+.018*t),1.64-.035*t,-.024+.060*t),
            (s*(.081+.010*t),1.591-.033*t,-.055+.053*t),(s*.061,1.555-.015*t,-.083)],
            'curl' if j%3 else 'curlLit',.0032,5)
    head.line([(s*.074,1.596,.052),(s*.086,1.567,.045),(s*.088,1.543,.039),(s*.083,1.529,.042)],'hair',.0047,6)
body.output('Technician_BodyAndInstrument',parent=root)
for name,part,loc in [('Head',head,(0,1.422,.004)),('Thumb',thumb,(.147,1.079,.302)),('Meter',needle,(-.036,1.105,.375))]:
    p=pivot('Technician_'+name+'Pivot',loc,root)
    part.output('Technician_'+name,loc,p)
root['soleHeightMetres']=0
bpy.ops.export_scene.gltf(filepath=str(out),export_format='GLB',export_yup=True,export_extras=True,
    export_animations=False,export_cameras=False,export_lights=False,export_vertex_color='ACTIVE')
