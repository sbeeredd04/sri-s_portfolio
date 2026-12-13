"""Seat the island workwear rig at the real helm, with two independent hand targets."""
import math
import bpy
from mathutils import Vector
import build_soft_human as human
from dispatch_crew import aim_wrist,work_equipment

# Coordinates are boat-local (x, up, bow). Soles rest on the working cockpit floor.
BASE=(.30,.111,-.052)
PIGMENT=dict(shirt='466577',rib='344D5E',welt='66878D',zip='354654',skin='AC755F',
             pants='3F5263',hair='443637',shoe='3B4749',sole='353D40',lace='A99C7A',
             flotation='D4794E',binding='8D503C',reflector='DBD0A5')


def flotation(rig,material):
    m=human.Skin();chest=human.single('Chest')
    # Two soft lobes taper into the waist, with narrow binding and reflective shoulder tabs.
    for sign in (-1,1):
        m.rings([(sign*.100,1.067,.100,.048,.029),(sign*.114,1.096,.104,.061,.038),
                 (sign*.120,1.280,.103,.067,.048),(sign*.122,1.358,.084,.057,.048),
                 (sign*.124,1.413,.046,.055,.047),(sign*.118,1.431,.011,.046,.045)],
                12,chest,lambda i:'binding' if i==0 else 'flotation')
    m.rings([(0,1.155,-.098,.128,.029),(0,1.195,-.103,.153,.034),
             (0,1.333,-.100,.159,.032),(0,1.394,-.062,.143,.053),(0,1.420,-.023,.112,.047)],
            16,chest,lambda i:'binding' if i==0 else 'flotation')
    for side in (-1,1):
        for y in [1.281,1.302]:
            p=[(side*x,yy,-.134) for x,yy in [(.037,y),(.105,y+.014),(.105,y+.022),(.037,y+.008)]]
            m.face([m.vertex(v,{'Chest':1}) for v in p],'reflector')
    # A black radio sits in the back-left shoulder pocket. Its antenna is attached to the case.
    m.rings([(-.105,1.319,-.120,.027,.014),(-.105,1.325,-.125,.030,.019),
             (-.105,1.385,-.125,.030,.019),(-.105,1.393,-.123,.026,.014)],
            10,chest,lambda i:'binding' if i==0 else 'zip')
    m.rings([(-.122,1.389,-.125,.005,.005),(-.125,1.440,-.125,.004,.004)],
            7,chest,lambda i:'zip')
    nape=human.single('Head')
    m.rings([(0,1.562,-.084,.023,.024),(0,1.573,-.093,.042,.043),
             (0,1.597,-.105,.049,.045),(0,1.619,-.098,.038,.040),(0,1.630,-.088,.022,.026)],
            14,nape,lambda i:'hair' if i!=1 else 'binding')
    return m.object('Pilot_FlotationVest',rig,material)


def fit_pilot(kit,target,distant=False):
    old=human.PALETTE.copy();human.PALETTE.update(PIGMENT)
    kit.PALETTE.update({'pilot_'+key:value for key,value in PIGMENT.items()})
    rig=human.make_rig(None)
    shoes=human.make_meshes(rig)
    material=rig.children[0].data.materials[0]
    work_equipment(rig,'DockAgent',material)
    flotation(rig,material)
    human.pose(rig,shoes,0,False)
    bone=rig.data.bones['Hips']
    human.set_world(rig,'Hips',human.V(0,.414,0),bone.matrix_local.to_quaternion())
    human.rotate_world(rig.pose.bones['Chest'],(1,0,0),.17)
    human.rotate_world(rig.pose.bones['Head'],(0,0,1),-1.62)
    for side,sign in [('R',-1),('L',1)]:
        human.solve_leg(rig,side,human.V(sign*.13,.09,.30),0)
    # Put the wrist just behind the rim. The long axis of each palm crosses the handle.
    for side,point in [('R',(.015,.999,.561)),('L',(.549,.799,.459))]:
        grip=human.V(*(value-base for value,base in zip(point,BASE)))
        wrist=grip+human.V(.004,.018,-.062)
        aim_wrist(rig,side,wrist)
        hand=rig.pose.bones['Hand_'+side]
        human.aim(rig,hand.name,hand.head,grip)
    graph=bpy.context.evaluated_depsgraph_get()
    pieces=list(rig.children)
    target.face_uv={}
    # Preserve the exact jacket and silhouette at both distances from one seated model.
    for piece in pieces:
        if distant:
            lod=piece.modifiers.new('Bay-distance silhouette','DECIMATE')
            lod.ratio=.047
            graph.update()
        posed=piece.evaluated_get(graph).data
        start=len(target.vertices)
        for vertex in posed.vertices:
            point=vertex.co+human.V(*BASE)
            # Fabric compresses where the backs of the thighs bear on the timber seat.
            if piece.name.startswith('Human_Trousers') and abs(point.x-.30)<.197 and -.255 < -point.y < .107 and .39<point.z<.55:
                point.z=max(.486,point.z)
            target.vertices.append(tuple(point))
        pigment=posed.color_attributes.active_color
        for polygon in posed.polygons:
            target.faces.append(tuple(start+j for j in polygon.vertices))
            color=tuple(pigment.data[polygon.loop_start].color)
            if not distant and piece.name.startswith('Human_HeadAndNeck'):
                rest=[piece.data.vertices[j].co for j in polygon.vertices]
                mid=sum(rest,Vector())/len(rest)
                if mid.z>1.523 and -mid.y>-.003:
                    color=(1.,1.,1.,1.)
                    for index,v in zip(polygon.vertices,rest):
                        # Map the registered cheek, eyes and jaw in rest space before the head turns.
                        u=min(.995,max(.005,.5+v.x/.165))
                        down=min(.995,max(.005,1-(v.z-1.516)/.209))
                        target.face_uv[start+index]=((278+u*104)/384,1-(4+down*104)/192)
            target.colors.append(color)
    for obj in [*pieces,rig]:bpy.data.objects.remove(obj,do_unlink=True)
    human.PALETTE.clear();human.PALETTE.update(old)
