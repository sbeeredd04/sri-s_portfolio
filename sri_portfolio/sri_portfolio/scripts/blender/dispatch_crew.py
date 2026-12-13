"""Bake the walking rig, cut workwear and operation-specific poses into the ferry station."""
import bpy
from mathutils import Vector
import math
import build_soft_human as human
from island_workwear import swath

LOOKS = [
    dict(shirt='3F78A4',welt='96BACA',rib='355D7B',zip='283F52',skin='9A634E',hair='312829',pants='444F62'),
    dict(shirt='D67B53',welt='F3BF8D',rib='AC5B46',zip='664546',skin='85563E',hair='3A2D32',pants='485D68'),
    dict(shirt='56A298',welt='B2CEAD',rib='43756F',zip='384D50',skin='D0A289',hair='68605A',pants='5B5361')
]


def work_equipment(rig, role, material):
    gear = human.Skin()
    head = human.single('Head')
    if role=='DockAgent':
        gear.rings([(0,1.679,-.005,.084,.081),(0,1.695,-.006,.091,.088),
                    (0,1.725,-.013,.081,.082),(0,1.751,-.019,.055,.057),
                    (0,1.757,-.016,.029,.030)],16,head,lambda i:'rib' if i==0 else 'shirt')
        # Semi-elliptical visor, with a different underside and edge binding.
        for y,tone in [(1.689,'zip'),(1.694,'welt')]:
            points=[(math.cos(i*math.pi/12)*.083,y+.003*math.sin(i*math.pi/12),
                     .029+.101*math.sin(i*math.pi/12)) for i in range(13)]
            gear.face([gear.vertex(p,{'Head':1}) for p in (points[::-1] if tone=='welt' else points)],tone)
    if role=='Courier':
        spine = human.single('Spine')
        # Woven sling runs over the shoulder, across the sternum and back to a gusseted pouch.
        swath(gear,[[(x-.014,y,z),(x+.014,y,z)] for x,y,z in
                    [(-.156,1.027,.070),(-.090,1.135,.111),(.007,1.269,.125),(.089,1.379,.102),(.128,1.431,.056)]],
              spine,lambda i:'zip')
        gear.rings([(-.148,.927,.071,.028,.038),(-.155,.949,.073,.073,.048),
                    (-.153,1.048,.071,.077,.049),(-.147,1.072,.065,.069,.045)],
                   12,spine,lambda i:'welt' if i==2 else 'rib')
    if role=='Receiver':
        gear.rings([(0,1.684,-.006,.082,.080),(0,1.704,-.006,.091,.087),
                    (0,1.718,-.006,.089,.086),(0,1.746,-.007,.070,.071),
                    (0,1.764,-.015,.025,.028)],16,head,lambda i:'welt' if i<2 else 'rib')
    return gear.object('CrewEquipment',rig,material)


def aim_wrist(rig,side,target):
    upper,lower = [rig.pose.bones[f'{part}_{side}'] for part in ('UpperArm','Forearm')]
    origin=upper.head.copy()
    offset=target-origin
    direction=offset.normalized()
    length=min(upper.length+lower.length-.001,offset.length)
    target=origin+direction*length
    distance=(upper.length**2-lower.length**2+length**2)/(2*length)
    pole=human.V(1 if side=='L' else -1,-.9,-.3)
    bend=(pole-direction*pole.dot(direction)).normalized()
    elbow=origin+direction*distance+bend*math.sqrt(max(0,upper.length**2-distance**2))
    human.aim(rig,upper.name,origin,elbow)
    human.aim(rig,lower.name,elbow,target)


def bake_worker(root, role, position, index):
    base_palette=human.PALETTE.copy()
    human.PALETTE.update(LOOKS[index])
    rig=human.make_rig(root)
    shoes=human.make_meshes(rig)
    pieces=sorted(rig.children,key=lambda o:o.name)
    material=pieces[0].data.materials[0]
    pieces.append(work_equipment(rig,role,material))
    def sample(phase=None,work=0):
        human.pose(rig,shoes,phase or 0,phase is not None)
        if role!='Courier':
            aim_wrist(rig,'L',human.V(.19,1.055+.12*work,.33+.10*work))
            aim_wrist(rig,'R',human.V(-.20,1.065+.17*work,.35+.09*work))
        graph=bpy.context.evaluated_depsgraph_get()
        return [tuple(v.co) for obj in pieces for v in obj.evaluated_get(graph).data.vertices]
    rest=sample()
    faces=[];colors=[]
    start=0
    for obj in pieces:
        mesh=obj.data
        for face in mesh.polygons:
            faces.append(tuple(start+i for i in face.vertices))
            colors.append(tuple(mesh.color_attributes.active_color.data[face.loop_start].color))
        start+=len(mesh.vertices)
    data=bpy.data.meshes.new(role+' cut workwear')
    data.from_pydata(rest,[],faces);data.materials.append(material);data.update()
    attr=data.color_attributes.new(name='PaletteColor',type='FLOAT_COLOR',domain='CORNER')
    for poly,pigment in zip(data.polygons,colors):
        poly.use_smooth=True
        for loop in poly.loop_indices:attr.data[loop].color=pigment
    data.color_attributes.active_color=attr
    worker=bpy.data.objects.new('Dispatch_'+role,data)
    bpy.context.collection.objects.link(worker);worker.parent=root
    worker.location=human.V(*position)
    worker.rotation_euler.z=[-2.91,-2.82,-1.95][index]
    scale=[1.0,.965,1.015][index];worker.scale=(scale,)*3
    worker['wardrobe']=['Harbor signal jacket and fitted service cap','Canvas courier sling and gusseted pouch','Quay field jacket and watch cap'][index]
    worker.shape_key_add(name='Rest')
    poses=[('LeftStep',sample(.10)),('RightStep',sample(.60))] if role=='Courier' else [
        ('Release' if role=='DockAgent' else 'Receive',sample(work=1))]
    for name,coords in poses:
        key=worker.shape_key_add(name=name)
        for v,co in zip(key.data,coords):v.co=co
    for obj in [*pieces,rig]:bpy.data.objects.remove(obj,do_unlink=True)
    human.PALETTE.clear();human.PALETTE.update(base_palette)
