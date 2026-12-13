"""blender -b --python-exit-code 1 --python scripts/blender/night_walker.py
Reuses the island rig's IK, shoe contact targets and walking/idle cycles. All
garment, hair and satchel geometry is in the +Z-forward, metre-scale bind pose.
"""
import math
import subprocess
import sys
import tempfile
from pathlib import Path

import bpy
from mathutils import Vector

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import build_soft_human as actor
from build_soft_human import Skin, single, constant, smooth
from island_workwear import JACKET, swath

actor.PALETTE.update(
    shirt="F4E5CF", rib="DFC5AB", welt="FFF6DB", zip="BDA790",
    skin="AD6B4B", hair="251D22", lock="34252A", sun="443036",
    pants="333448", knee="34354A", seam="55546A", shoe="72402E",
    sole="332427", lace="C99761", saddle="9B3D21", flap="BA4F25",
    binding="68321F", brass="EBAD4D", stitch="D57D42",
)
cos, sin, tau = math.cos, math.sin, math.tau


def trunk(i, x, y, z):
    c = smooth(1.17, 1.37, y)
    s = smooth(.98, 1.14, y)
    return {"Hips": 1-s, "Spine": s*(1-c), "Chest": s*c}


def curl(mesh, path, profile, tone, sides=6):
    """Parallel transport a tapered ribbon of curls without pole flips."""
    rows = []
    frame = Vector((0, 1, 0))
    for i, point in enumerate(path):
        tangent = (path[min(len(path)-1, i+1)] - path[max(i-1, 0)]).normalized()
        frame = tangent.cross(frame).cross(tangent).normalized()
        side = tangent.cross(frame)
        row = []
        for j in range(sides):
            a = j * tau / sides
            p = point + (frame*cos(a) + side*sin(a)) * profile[i]
            row.append(mesh.vertex(p, {"Head": 1}))
        rows.append(row)
    for a, b in zip(rows, rows[1:]):
        for j in range(sides):
            k = (j+1) % sides
            mesh.face((a[j], a[k], b[k], b[j]), tone)


def hair(mesh):
    # A low knot over a wavy, side-parted bob. The tips tuck into the nape.
    for i in range(42):
        a = tau * i / 42
        lock, size = [], []
        front = max(0, sin(a))
        length = .213 + .017*cos(11*a) - .144*front**.5
        for j in range(17):
            t = j/16
            b = a + .055*sin(13*t + 9*a) + .14*t
            radius = (.092 + .009*cos(4*a + 17*t))*(.17+.97*sin(t*2.26))
            tip = .009*sin(22*t+a*5)
            lock.append(Vector((cos(b)*radius+tip*t, 1.755-length*t, -.01 + sin(b)*radius - .016*t)))
            size.append(.022*(.38+.65*sin(3.12*t))*(1-t**10))
        curl(mesh, lock, size, ["hair","lock","hair","sun","hair"][i%5])
    for i in range(20):
        a = i*tau/20
        lock = []
        for j in range(13):
            b, s = tau*j/12, a+j*.067
            r = .044+.031*cos(b)
            lock.append(Vector((cos(s)*r, 1.755+sin(s)*r, -.085+.059*sin(b))))
        curl(mesh, lock, [.015]*len(lock), "lock" if i%3==0 else "hair")
    for sign in (-1,1):
        for i in range(4):
            ring = []
            for j in range(25):
                t = j/24
                a = t*16+i
                ring.append(Vector((sign*(.079+.013*sin(a)+.026*t),
                                    1.685-(.168+.021*i)*t, .012+.021*cos(a)-.14*t*i/3)))
            curl(mesh,ring,[.010*(1-(j/24)**4) for j in range(25)], "hair")


def messenger(mesh):
    # Profiled leather strap goes up the back and returns over the shoulder.
    def width(y):
        for (h,w,d),(H,W,D) in zip(JACKET,JACKET[1:]):
            if y <= H:
                t = max(0,(y-h)/(H-h))
                return (w+(W-w)*t, d+(D-d)*t)
        return JACKET[-1][1:]
    for sign in (-1,1):
        for start,stop,offset,tone in [(-.018,.018,.012,'binding'),(-.014,.014,.013,'saddle')]:
            rows = []
            for j in range(19):
                t = j/18
                y = 1.004 + .429*t
                x = .130-.233*t
                w,d = width(y)
                rows.append([(X,y,sign*(math.sqrt(max(.01,1-(X/w)**2))*d+offset))
                             for X in (x+start,x,x+stop)])
            swath(mesh,rows,trunk,constant(tone), sign<0)
    swath(mesh, [[(x,1.433+.012*sin(t),.062*cos(t)) for x in (-.121,-.085)]
                  for t in (0,math.pi/2,math.pi)],trunk,constant("binding"))
    # Cross sections are gently rounded at the corners. Tilt the bag with the hip.
    def leather(cx, cy, cz, w, h, d, tone, power=.32):
        def curve(u): return math.copysign(abs(u)**power,u)
        rows = []
        for a,b in [(-1,.83),(-.93,.964),(-.82,1),(.8,1),(.95,.955),(1,.82)]:
            row = []
            for k in range(20):
                ang = tau*k/20
                x = cx + w*b*curve(cos(ang))
                y = cy + h*a + .134*x
                z = cz + d*b*curve(sin(ang)) + .105*x
                row.append(mesh.vertex((x,y,z), {"Hips":1}))
            rows.append(row)
        mesh.face(rows[0],tone)
        mesh.face(rows[-1][::-1],tone)
        for a,b in zip(rows,rows[1:]):
            for j in range(20):
                k=(j+1)%20
                mesh.face((a[j],b[j],b[k],a[k]),tone)
    leather(.068,.912,-.147,.134,.094,.049,'binding')
    leather(.068,.912,-.154,.128,.087,.049,'saddle')
    leather(.068,.958,-.191,.132,.061,.017,'binding')
    leather(.068,.962,-.195,.13,.056,.017,'flap')
    for x in (-.019,.152):
        leather(x,.904,-.212,.012,.037,.006,'binding')
        leather(x,.910,-.219,.014,.010,.004,'brass')
        leather(x,.910,-.222,.009,.005,.002,'saddle')
    leather(.068,.973,-.214,.017,.010,.004,'brass',.93)


def bindings(mesh):
    # The folded waistband sits over the tucked hem and the upper leg seam.
    mesh.rings([(0,y,-.003,w,d) for y,w,d in [
        (.936,.159,.100),(.951,.173,.111),(.982,.178,.113),
        (1.023,.173,.114),(1.034,.167,.112),(1.038,.146,.09)]],
        20, single("Hips"),lambda i:["pants","seam","binding","saddle","binding","pants"][i])
    mesh.rings([(0,.987,.111,.021,.006),(0,.993,.112,.024,.006),
                (0,1.015,.111,.024,.006),(0,1.019,.111,.021,.006)],
               10,single("Hips"),constant("brass"))
    for x,side in [(1,"L"),(-1,"R")]:
        mesh.rings([(.093*x,y,-.004,w,d) for y,w,d in [
            (.134,.044,.05),(.142,.055,.058),(.150,.057,.062),
            (.19,.057,.062),(.194,.051,.059)]],14,single("Shin_"+side),
            lambda i:"seam" if i==2 else "pants")
        mesh.rings([(.277*x,y,.028,w,w) for y,w in
            [(.848,.031),(.852,.037),(.865,.037),(.869,.032)]],
            14,single("Forearm_"+side),constant("binding" if x==1 else "brass"))


def rolled_sleeves(mesh):
    # Trim the sleeves at each elbow and turn up the hem over the upper arm.
    for sign, side in [(1,"L"),(-1,"R")]:
        def sleeve(i,x,y,z):
            f = 1-smooth(1.035,1.168,y)
            return {"Forearm_"+side:f,"UpperArm_"+side:1-f}
        mesh.rings([
            (sign*x,y,z,w,d) for x,y,z,w,d in [
                (.252,1.079,.014,.049,.053),(.252,1.085,.014,.067,.065),
                (.249,1.091,.014,.069,.068),(.245,1.118,.013,.070,.066),
                (.240,1.129,.013,.068,.065),(.238,1.135,.013,.068,.063),
                (.238,1.138,.012,.064,.061)]],16,sleeve,
            lambda i:["rib","welt","shirt","rib","welt","rib","rib"][i])
    shirt=bpy.data.objects["Human_Shirt"].data
    attr=shirt.color_attributes["PaletteColor"]
    for face in shirt.polygons:
        if abs(face.center.x)>.19 and face.center.z<1.08:
            for loop in face.loop_indices:
                attr.data[loop].color=actor.rgba("skin")
    for v in shirt.vertices:
        if abs(v.co.x)>.19 and v.co.z<1.08:
            x=math.copysign(.277 - .025 * (v.co.z-.851)/.251,v.co.x)
            v.co.x = x + (v.co.x-x)*.803
            v.co.y = -.023 + (v.co.y+.023)*.81


def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene=bpy.context.scene
    scene.render.fps=actor.FPS
    scene.frame_start=0
    scene.frame_end=actor.IDLE_FRAMES
    root=bpy.data.objects.new("NightWalker",None)
    root["metresPerSecond"]=actor.SPEED
    scene.collection.objects.link(root)
    rig=actor.make_rig(root)
    shoes=actor.make_meshes(rig)
    detail=Skin()
    hair(detail)
    messenger(detail)
    rolled_sleeves(detail)
    bindings(detail)
    detail.object("Messenger",rig,bpy.data.objects["Human_Shirt"].data.materials[0])
    for clip,frames in (("Idle",actor.IDLE_FRAMES),("Walk",actor.WALK_FRAMES)):
        actor.make_action(rig,shoes,clip,frames)
    for track in rig.animation_data.nla_tracks:
        track.mute=False
    with tempfile.TemporaryDirectory() as folder:
        src=Path(folder)/"walker.glb"
        dest=actor.APP/"public/night-line/walker.glb"
        dest.parent.mkdir(exist_ok=True)
        bpy.ops.export_scene.gltf(filepath=str(src),export_format="GLB",export_yup=True,
            export_vertex_color="ACTIVE",export_all_vertex_colors=True,export_extras=True,
            export_animations=True,export_animation_mode="NLA_TRACKS",export_force_sampling=True,
            export_frame_range=False, export_skins=True)
        subprocess.run(["node","--input-type=module","-e","""
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, weld, meshopt } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';
await MeshoptEncoder.ready;
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder':MeshoptEncoder});
const doc=await io.read(process.argv[1]);
await doc.transform(weld(),dedup(),prune({keepLeaves:true,keepAttributes:true,keepExtras:true}),meshopt({encoder:MeshoptEncoder, level:"high"}));
await io.write(process.argv[2],doc);
""",str(src),str(dest)],cwd=actor.APP,check=True)

if __name__=="__main__":
    build()
