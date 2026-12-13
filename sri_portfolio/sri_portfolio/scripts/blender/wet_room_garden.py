"""Planting and aggregate pockets beside the wet room, from Fieldnotes plate 35."""
from math import cos, pi, sin, tau
from random import Random

from mathutils import Vector

# Open beds join the existing tree roots and meet the doorside paving.
BEDS = [
    [(5.10,-10.65),(5.74,-10.86),(6.48,-10.51),(6.91,-10.01),
     (6.84,-9.30),(6.50,-8.92),(5.39,-8.95),(4.85,-9.42)],
    [(7.51,-5.33),(7.89,-5.93),(10.93,-5.86),(11.94,-5.44),
     (12.08,-4.82),(11.42,-3.63),(9.51,-3.35),(8.06,-3.68),(7.51,-4.25)],
]


def folded_leaf(mesh, root, angle, height, reach, width, shades):
    axis=Vector((cos(angle),0,sin(angle)))
    side=Vector((-axis.z,0,axis.x))
    up=Vector((0,1,0))
    last=None
    for t,w in ((0,.15),(.23,.81),(.54,1),(.80,.61),(1,0)):
        spine=root+axis*(reach*t**1.50)+up*(height*(1.62*t-.62*t*t))
        ridge=spine-axis*width*w*.48
        section=(spine-side*(width*w),ridge,spine+side*(width*w))
        if last:
            for i,color in enumerate(shades):
                face=[last[i],last[i+1],section[i+1]]
                if w: face.append(section[i])
                mesh.polygon(face,color)
        last=section


def iris_flower(mesh, base, angle, size):
    # Three standards rise and three falls turn outward with yellow signals.
    up=Vector((0,1,0))
    for j in range(3):
        for standard in (True,False):
            a=angle+j*tau/3+(pi/3 if standard else 0)
            axis=Vector((cos(a),0,sin(a)))
            side=Vector((-axis.z,0,axis.x))
            nodes=[(0,0,.06),(.14,.42,.27),(.31,.83,.22),(.38,.96,.01)] if standard else [
                (0,.06,.05),(.32,.26,.16),(.68,.20,.36),(.91,-.12,.30),(.88,-.31,.03)]
            ribbon=[]
            for reach,height,width in nodes:
                center=base+size*(axis*reach+up*height)
                ribbon.append((center-side*size*width,center+up*.002,center+side*size*width))
            for i,(low,high) in enumerate(zip(ribbon,ribbon[1:])):
                for k,tone in enumerate(('irisDeep','irisBlue')):
                    mesh.polygon([low[k],high[k],high[k+1],low[k+1]],tone)
            if not standard:
                a=ribbon[1][1]+up*.0025
                b=ribbon[2][1]+up*.0025
                mesh.polygon([a-side*.003,b,b+side*.004,a+side*.003],'pollen')


def perennial(mesh,x,y,z,scale,seed,bloom):
    rng=Random(seed)
    root=Vector((x,y-.016,z))
    for i in range(15 if bloom else 20):
        a=i*2.40+rng.uniform(-.18,.18)
        offset=Vector((cos(a),0,sin(a)))*rng.uniform(.012,.07)*scale
        h=rng.uniform(.24,.51) if bloom else rng.uniform(.12,.32)
        folded_leaf(mesh,root+offset,a,scale*h,scale*rng.uniform(.13,.30),
                    scale*(.010 if bloom else .0055)*rng.uniform(.75,1.18),
                    ('bladeGlaze','bladeShade') if i%3 else ('sedgeLight','bladeGlaze'))
    if bloom:
        for j in range(2):
            a=rng.uniform(0,tau)
            axis=Vector((cos(a),0,sin(a)))
            neck=root+axis*.07+Vector((0,scale*(.42+.07*j),0))
            mesh.rod(root,neck,.005,.0036,'bladeGlaze',6)
            folded_leaf(mesh,neck-Vector((0,.06,0)),a+.6,.09,.052,.008,('sedgeLight','bladeShade'))
            iris_flower(mesh,neck,a,scale*(.059+.009*j))


def gravel_edges(mesh,ground):
    rng=Random(395)
    # Shallow folded edging holds the gravel at the path, leaving the
    # back open to the existing cypress roots. Sample grade along each run.
    for outline,indices in zip(BEDS,((3,4,5,6),(6,7,8,0,1))):
        for i,j in zip(indices,indices[1:]):
            a,b=Vector(outline[i]),Vector(outline[j])
            perpendicular=(b-a).normalized()
            side=Vector((-perpendicular.y,perpendicular.x))*.016
            stations=max(2,round((b-a).length/.10))
            prev=None
            for k in range(stations+1):
                p=a.lerp(b,k/stations)
                q=p+side
                y=ground(p.x,p.y)
                station=((p.x,y-.012,p.y),(p.x,y+.031,p.y),(q.x,y+.031,q.y))
                if prev:
                    mesh.polygon([prev[0],station[0],station[1],prev[1]],'edgeSteel')
                    mesh.polygon([prev[1],station[1],station[2],prev[2]],'edgeSteelLight')
                prev=station
    # Smooth, partially buried river stones consolidate the planted pockets.
    for x,z,r in [(5.45,-9.22,.20),(5.70,-9.35,.13),(6.55,-9.59,.17),
                  (7.98,-4.73,.24),(8.22,-4.91,.15),(10.02,-5.54,.24),
                  (10.31,-5.52,.13),(11.24,-4.22,.18)]:
        y=ground(x,z)
        mesh.organic((x,y+.031,z),(r,r*.53,r*.76),'riverStone',rng.randrange(100000),10)
