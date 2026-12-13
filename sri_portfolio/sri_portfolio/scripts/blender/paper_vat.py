"""Fieldnotes 18 and 25. A welded rectangular wet vat on a birch storage frame."""
import math
import json
from pathlib import Path
from build_harbor_launch import box, rod, face, closed_tube

VAT = json.loads((Path(__file__).resolve().parents[2]/"app/lib/paper-vat.json").read_text())


def rounded(x0, x1, z0, z1, radius, height):
    points = []
    for cx, cz, start in [(x1-radius,z1-radius,0),(x0+radius,z1-radius,90),
                          (x0+radius,z0+radius,180),(x1-radius,z0+radius,270)]:
        for j in range(6):
            a = math.radians(start + 18*j)
            points.append((cx+radius*math.cos(a),height,cz+radius*math.sin(a)))
    return points


def wet_bench(shell, metal, water):
    # The actual lifting mould and its two grips travel inside this aperture.
    x0,x1,z0,z1 = -.47,.83,-.085,.756
    outer = rounded(x0,x1,z0,z1,.043,.932)
    inner = rounded(x0+.032,x1-.032,z0+.032,z1-.032,.03,.932)
    lower = rounded(x0+.027,x1-.027,z0+.027,z1-.027,.035,.54)
    well = rounded(x0+.050,x1-.050,z0+.050,z1-.050,.022,.557)
    for j,top in enumerate(outer):
        k=(j+1)%len(outer)
        face(metal,[top,outer[k],lower[k],lower[j]],"stainless")
        face(metal,[top,inner[j],inner[k],outer[k]],"steelEdge")
        face(metal,[inner[j],well[j],well[k],inner[k]],"steelDark")
    closed_tube(metal,outer,(0,1,0),.012,8,"steelEdge")
    surface=rounded(x0+.045,x1-.045,z0+.045,z1-.045,.029,VAT["surfaceHeight"])
    face(water,list(reversed(surface)),"pulp")
    for j in range(23):
        # Uneven fibres collect at the rim; the central mould stays legible.
        t=j/22
        x=x0+.11+t*(x1-x0-.23)
        z=z1-.085-.041*math.sin(19*t)
        rod(water,(x,.907,z),(x+.026,.907,z+.009),.0018,"rag",5)
    for x in [x0+.055,x1-.055]:
        for z in [z0+.06,z1-.06]:
            box(shell,x,.354,z,.073,.407,.073,"maple")
            rod(metal,(x,.145,z),(x,.178,z),.043,"iron",12)
        box(shell,x,.221,(z0+z1)/2,.073,.075,z1-z0-.06,"oakEdge")
    for z in [z0+.04,z1-.04]:
        box(shell,(x0+x1)/2,.527,z,x1-x0,.112,.085,"maple")
        for x in [x0+.055,x1-.055]:
            rod(metal,(x,.531,z+.041),(x,.531,z+.046),.012,"iron",8)
    for j in range(9):
        box(shell,x0+.10+j*.139,.247,(z0+z1)/2,.128,.031,z1-z0-.08,"grain" if j%3 else "maple")
    for j in range(4):
        x=x0+.32+.005*math.sin(j*2)
        box(shell,x,.273+.037*j,.36,.43,.029,.48,"rag" if j%2 else "paper")
    for j in range(3):
        y=.283+.062*j
        for x in [.24,.63]:box(shell,x,y,.35,.032,.042,.45,"oakEdge")
        for z in [.14,.56]:box(shell,.435,y,z,.39,.042,.035,"grain")
    # Brushed spout, real return bend, isolating valve and wall escutcheon.
    bends=[(1.42,.77,-.44),(1.35,.77,-.44),(1.35,1.205,-.44)]
    for j in range(1,9):
        a=math.pi*j/16
        bends.append((1.27+.08*math.cos(a),1.205+.08*math.sin(a),-.44))
    bends.extend([(.88,1.285,-.44),(.81,1.285,-.39),(.72,1.285,-.20),(.72,1.27,-.12),(.72,1.22,-.065),(.72,1.13,-.044)])
    for a,b in zip(bends,bends[1:]):rod(metal,a,b,.022,"steelEdge",12)
    rod(metal,(1.42,.77,-.44),(1.445,.77,-.44),.060,"iron",16)
    rod(metal,(1.35,1.044,-.44),(1.35,1.044,-.375),.016,"steelDark",10)
    closed_tube(metal,[(1.35+.058*math.cos(j*math.tau/20),1.044+.058*math.sin(j*math.tau/20),-.373) for j in range(20)],(0,0,1),.009,6,"ink")
    for k in range(3):
        a=k*math.tau/3
        rod(metal,(1.35,1.044,-.373),(1.35+.054*math.cos(a),1.044+.054*math.sin(a),-.373),.005,"ink",6)


def bake_joinery(root, mesh_names, levels=None):
    """Short-range contact shading on fixed workshop assemblies, independent of the real sun."""
    import bpy
    from mathutils import Vector
    from mathutils.bvhtree import BVHTree
    bpy.context.view_layer.update()
    solids=[o for o in root.children if o.type=="MESH" and o.name in mesh_names]
    points,faces=[],[]
    for obj in solids:
        offset=len(points)
        points.extend([v.co.copy() for v in obj.data.vertices])
        faces.extend([[offset+i for i in p.vertices] for p in obj.data.polygons])
    tree=BVHTree.FromPolygons(points,faces)
    # Fixed cosine-hemisphere quadrature. Nearby blocking geometry affects
    # joints; broad window and door illumination remains time-dependent.
    rays=[]
    for i in range(18):
        radius=math.sqrt((i+.5)/18)
        heading=i*2.3999632297
        rays.append((radius*math.cos(heading),radius*math.sin(heading),math.sqrt(1-radius*radius)))
    up=Vector((0,0,1))
    for obj in solids:
        mesh=obj.data
        pigment=mesh.color_attributes.active_color
        memo={}
        for p in mesh.polygons:
            n=p.normal.normalized()
            u=n.cross(up if abs(n.z)<.88 else Vector((0,1,0))).normalized()
            v=n.cross(u)
            for li in p.loop_indices:
                pt=mesh.vertices[mesh.loops[li].vertex_index].co.lerp(p.center,.035)
                start=pt+.004*n
                key=tuple(round(a*400) for a in (*start,*n))
                value=memo.get(key)
                if value is None:
                    blocked=0
                    for x,y,z in rays:
                        hit=tree.ray_cast(start,u*x+v*y+n*z,.72)[3]
                        if hit is not None:blocked+=(1-hit/.72)**1.55
                    value=1-.58*blocked/len(rays)
                    if levels:
                        value=round(value*levels)/levels
                    memo[key]=value
                r,g,b,a=pigment.data[li].color
                pigment.data[li].color=(r*value,g*value,b*value,a)
