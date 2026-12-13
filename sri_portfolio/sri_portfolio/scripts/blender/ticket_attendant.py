"""Fit the teal jersey, portrait and hair from After Hours plate 16 to the ticket machine."""
import json
import math
import sys
from pathlib import Path

import bpy
from mathutils import Vector

HERE = Path(__file__).resolve().parent
sys.path.insert(0,str(HERE/'residents'))
from build import build_material, costume_palette
from tailoring import garment
from implements import arms
from mesh import Mesh


def station_uniform(body,at):
    # The original portrait wears a half apron and an orange racing yoke below an ecru shoulder.
    for low,high,color in [(1.286,1.319,'orange'),(1.319,1.370,'cream')]:
        for side in [-1,1]:
            rows=[]
            for h in [low,high]:
                rows.append([at(side*x,h,.148-.072*(abs(x)/.20)**2) for x in [.018,.080,.133,.194]])
            body.rows(rows,color,close=False)
    body.form([(*at(0,y,.010),rx,rz) for y,rx,rz in [(.960,.190,.135),(.937,.196,.138)]],'belt',28)
    rows=[]
    for y,width in [(.943,.177),(.89,.186),(.77,.202),(.615,.207),(.59,.195)]:
        rows.append([at(width*u,y,.159-.092*u*u) for u in [-1,-.7,-.35,0,.35,.7,1]])
    body.rows(rows,'cream',close=False)
    body.tube(rows[-1],.005,'orange',7)
    for side in [-1,1]:
        pocket=[[at(side*x,y,.168-.089*(x/.205)**2) for x in [.024,.085,.160]] for y in [.645,.754,.798]]
        body.rows(pocket,'khaki',close=False)
        body.tube(pocket[-1],.004,'orange',7)
    # Form the rim and temples around the nose bridge of the tilted head.
    ox,oy,oz=at(0,1.463,.018)
    def head(x,y,z):
        c,s=math.cos(.19),math.sin(.19)
        return ox+x*.88,oy+(y*c-z*s)*.92,oz+(y*s+z*c)*.87
    for sign in [-1,1]:
        ring=[head(sign*(.052+.043*math.cos(i*math.tau/28)),.146+.032*math.sin(i*math.tau/28),
                   .119-.017*(1+math.cos(i*math.tau/28))*.5) for i in range(29)]
        body.tube(ring,.0032,'gold',7)
        body.tube([head(sign*.094,.146,.105),head(sign*.119,.149,.072),head(sign*.117,.132,.013)],.0033,'gold',7)
        body.ring(head(sign*.128,.079,.017),.010,.016,.0032,'gold',16)
    body.tube([head(-.012,.150,.121),head(0,.154,.126),head(.012,.150,.121)],.0032,'gold',7)


def fit_attendant(root,pivot,grip,out):
    material=build_material(out/'ticket-uniform.png')
    cut,palette,*_=costume_palette('after-hours',16,json.loads((out/'portrait.json').read_text()))
    cut[6],cut[8]='work','bun'
    palette.update(coat=(46,74,69),sleeve=(45,71,65),pants=(47,62,57),garmentSurface=(52,72,64),
                   silk=(75,60,51),hair=(55,47,41),silverHair=(160,151,133))
    feet=Vector((-.090,.5515,.026))
    scale=.915

    def local(point):
        return (Vector(point)-feet)/scale

    def pose(press):
        body=Mesh(palette)
        at=garment(body,cut,'work',16)
        station_uniform(body,at)
        angle=.31*press
        dy,dz=grip[1]-pivot[1],grip[2]-pivot[2]
        moving=(grip[0],pivot[1]+dy*math.cos(angle)-dz*math.sin(angle)+.019,
                pivot[2]+dy*math.sin(angle)+dz*math.cos(angle)-.015)
        # The reel-feeding hand rests over the back edge of the raised stock tray.
        palms=[local((-.155,1.274,.392)),local(moving)]
        hinges=[]
        for side,target in zip((-1,1),palms):
            shoulder=Vector(at(side*.184,1.361,.012))
            along=(target-shoulder).normalized()
            reach=(target-shoulder).length
            pole=Vector((side,-.35,-.3))
            outward=(pole-along*pole.dot(along)).normalized()
            upper,lower=.365,.365
            projection=(upper**2-lower**2+reach**2)/(2*reach)
            elbow=shoulder+along*projection+outward*math.sqrt(max(0,upper**2-projection**2))
            hinges.append((elbow,target))
        arms(body,body,at,cut,16,hinges,district='after-hours')
        return body

    rest=pose(0)
    attendant=rest.object('Ticket_Seller',material,bpy.context.collection)
    attendant.parent=root
    attendant.location=(feet.x,-feet.z,feet.y)
    attendant.scale=(scale,)*3
    attendant['study']='after-hours-16'
    attendant['occupation']='Cinema ticket attendant'
    attendant.shape_key_add(name='Ready')
    stroke=attendant.shape_key_add(name='Punch')
    down=pose(1)
    assert len(down.vertices)==len(rest.vertices)
    for vertex,position in zip(stroke.data,down.vertices):
        vertex.co=position
