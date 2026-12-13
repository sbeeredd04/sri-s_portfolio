"""Folded envelopes and sign lettering for the After Hours waterfront, in game metres."""
from math import cos, pi, sin
from pathlib import Path

import bpy
from build_harbor_launch import face


def plan_ring(left, right, rear, front, radius, steps=4):
    """Counterclockwise seen from above, starting at the front right tangent."""
    points = []
    for x, z, start in [(right-radius,front-radius,0), (left+radius,front-radius,90),
                        (left+radius,rear+radius,180), (right-radius,rear+radius,270)]:
        for step in range(steps+1):
            angle = (start + 90*step/steps)*pi/180
            points.append((x+radius*cos(angle), z+radius*sin(angle)))
    return points


def folded_slab(mesh, bounds, bottom, top, radius, skin, edge, soffit, detailed=True, write_face=face):
    """A shallow rolled-metal edge catches sky on the top return and light below."""
    left, right, rear, front = bounds
    roll = min(.023, (top-bottom)*.21, radius*.25)
    profiles = [(bottom,roll), (bottom+roll,0), (top-roll,0), (top,roll)]
    if not detailed:
        profiles=[(bottom,0),(top,0)]
    rings = [[(x,y,z) for x,z in plan_ring(left+d,right-d,rear+d,front-d,radius-d,4 if detailed else 1)]
             for y,d in profiles]
    write_face(mesh, rings[0], soffit)
    write_face(mesh, list(reversed(rings[-1])), skin)
    for a,b,tone in zip(rings,rings[1:],(edge,skin,edge) if detailed else (skin,)):
        for i in range(len(a)):
            j=(i+1)%len(a)
            write_face(mesh,[a[i],b[i],b[j],a[j]],tone)


def letters(mesh, title, origin, size, tone, side=False):
    """Actual vector sign faces. Reuse the shell draw and its vertex palette."""
    curve=bpy.data.curves.new(title,'FONT')
    curve.body=title
    curve.size=size
    curve.space_character=1.13
    curve.resolution_u=3
    obj=bpy.data.objects.new(title,curve)
    bpy.context.scene.collection.objects.link(obj)
    evaluated=obj.evaluated_get(bpy.context.evaluated_depsgraph_get())
    glyphs=evaluated.to_mesh()
    glyphs.calc_loop_triangles()
    x,y,z=origin
    for tri in glyphs.loop_triangles:
        points=[]
        for i in tri.vertices:
            u,v,_=glyphs.vertices[i].co
            points.append((x,y+v,z+u) if side else (x+u,y+v,z))
        face(mesh,points,tone)
    evaluated.to_mesh_clear()
    bpy.data.objects.remove(obj,do_unlink=True)
    bpy.data.curves.remove(curve)


def save_reference(subject, district="after-hours"):
    path=(Path(__file__).resolve().parents[4]/'research/modern-island-series/assets'/
          ('original-'+district+'-'+subject+'.png'))
    image=bpy.data.images.load(str(path),check_existing=True)
    image.name='Higgsfield | '+district+' '+subject
    image.use_fake_user=True
    # Leave the full plate in the reference library, and keep an independently
    # viewable working copy inside the native project without shipping it in glTF.
    scale=1280/max(image.size)
    image.scale(*(int(n*scale) for n in image.size))
    image.pack()
    return image.name
