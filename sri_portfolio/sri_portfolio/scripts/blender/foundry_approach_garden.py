"""The planted shoulder between the calibration bridge and the exposed east bluff."""
import math
import random

def quay_bed(bridge):
    # The outer face curves back from the bridge's north abutment. The entire
    # coping, including its end returns, remains inside this boundary.
    w,z=bridge["west"],bridge["north"]-.31
    edge=[(w-2.70,z-.85),(w-1.40,z-.43),(w-.35,z-.17),(w+.76,z),
          (w+1.75,z+.01),(w+2.65,z-.12),(w+3.41,z-.40),(w+4.03,z-.87),
          (w+4.46,z-1.50),(w+4.68,z-2.28),(w+4.73,z-3.24),(w+4.56,z-4.4)]
    return edge,edge+[(42.50,24.0),(40.0,19.5),(35.5,20.0),(35.02,27.0)]


def plant_quay(mesh, edge, inside, xyz, level):
    from mathutils import Vector
    rng=random.Random(5208)
    def face(points,color):
        mesh.face([xyz(p) for p in points],color)
    def points(x,y,z):
        return Vector((x,y,z))
    # Each short coping stone is squared to the curve with a slightly eased
    # outer arris. Mortar sits below the bearing surface and joints are 6 mm.
    normals=[]
    for a,b in zip(edge,edge[1:]):
        v=(Vector(b)-Vector(a)).normalized()
        normals.append(Vector((v.y,-v.x)))
    for i,(a,b) in enumerate(zip(edge,edge[1:])):
        start,end=Vector(a),Vector(b)
        length=(end-start).length
        count=max(1,round(length/.64))
        for j in range(count):
            ends=[]
            for k,t in enumerate(((j+.003*count/length)/count,(j+1-.003*count/length)/count)):
                p=start.lerp(end,t)
                n=(normals[max(0,i-1)]+normals[i]).normalized().lerp(
                    (normals[i]+normals[min(len(normals)-1,i+1)]).normalized(),t)
                ends.append([(p.x+n.x*s,level+h,p.y+n.y*s)
                    for s,h in [(0,0),(0,.147),(.018,.168),(.168,.168),(.19,.147),(.19,0)]])
            aa,bb=ends
            face(aa,"quayKerbShade");face(bb[::-1],"quayKerbShade")
            for k,tone in enumerate(("quayKerbShade","quayKerbLip","quayKerb","quayKerbLip","quayKerbShade")):
                face([aa[k],bb[k],bb[k+1],aa[k+1]],tone)

    def boulder(x,z,rx,rz,h):
        rings=[]
        n=11
        ripple=[rng.uniform(.84,1.09) for _ in range(n)]
        for clearance,fullness,drift in [(-.10,.80,0),(.19,1,.02),(.59,.87,-.06),(.86,.55,-.15),(.98,.20,-.27)]:
            ring=[]
            for k in range(n):
                a=math.tau*k/n
                ring.append((x+rx*(drift+fullness*ripple[k]*math.cos(a)),level+h*(clearance+.036*math.sin(3*a+.7)),
                           z+rz*(fullness*ripple[k]*math.sin(a)+.09*clearance)))
            rings.append(ring)
        for aa,bb in zip(rings,rings[1:]):
            for k in range(n):
                u=(k+1)%n
                face([aa[k],bb[k],bb[u],aa[u]],rng.choice(("quayGranite","quayGranite","quayGraniteLight")))
        face(rings[-1][::-1],"quayGraniteLight")
    for args in [(41.42,28.88,.96,.73,.82),(40.5,28.48,.54,.65,.51),
                 (36.97,26.57,.78,.6,.65),(41.93,25.53,.61,.46,.47)]:
        boulder(*args)
    # Paired, waxy hebe leaves follow woody arching shoots. The other colony
    # is a salt-tolerant sedge whose bent blades are narrow even at the tips.
    for row in range(11):
        for col in range(8):
            x=35.8+col*.97+(row%2)*.34+rng.uniform(-.13,.13)
            z=20.9+row*1.03+rng.uniform(-.15,.15)
            if not inside(x,z,.71):continue
            if any(((x-rx)/w)**2+((z-rz)/d)**2<1 for rx,rz,w,d in [
                (41.42,28.88,1.43,1.17),(40.50,28.48,.96,1.02),(36.97,26.57,1.2,1.06),(41.93,25.53,1.01,.91)]):continue
            root=points(x,level+.006,z)
            if math.sin(x*.79+z*.62)>.29:
                for j in range(13):
                    a=j*2.399+rng.uniform(-.18,.18)
                    radial=points(math.cos(a),0,math.sin(a));wing=points(-radial.z,0,radial.x)
                    reach=rng.uniform(.28,.49);h=rng.uniform(.23,.44)
                    start=root+radial*.07
                    high=start+radial*reach*.54+points(0,h,0)
                    tip=start+radial*reach+points(0,h*.64,0)
                    base=.016+rng.random()*.009
                    face([start-wing*base,high-wing*base*.62,tip,high+wing*base*.62,start+wing*base],
                         rng.choice(("quaySedge","quaySedgeLight","quaySage")))
            else:
                for j in range(7):
                    a=j*2.399+rng.uniform(-.23,.23)
                    axis=points(math.cos(a),0,math.sin(a));wing=points(-axis.z,0,axis.x)
                    reach=rng.uniform(.22,.42);h=rng.uniform(.27,.50)
                    top=root+axis*reach+points(0,h,0)
                    face([root-wing*.017,root+wing*.017,top],"quayStem")
                    for k in range(4):
                        u=.28+k*.18
                        mid=root.lerp(top,u)+points(0,.07*math.sin(u*math.pi),0)
                        for sign in (-1,1):
                            tip=mid+wing*sign*(.087+.037*(1-u))+axis*.055+points(0,.051,0)
                            joint=mid.lerp(tip,.52)+points(0,.018,0)
                            face([mid,joint-axis*.027,tip,joint+axis*.027],
                                 rng.choice(("quayHebe","quayHebe","quaySage","quayLeafTip")))


def extract_stone():
    from pathlib import Path
    from PIL import Image, ImageOps, ImageFilter, ImageChops
    app=Path(__file__).resolve().parents[2]
    source=app.parents[1]/"research/modern-island-series/assets/original-foundry-08.png"
    with Image.open(source) as plate:
        scale=plate.width/840
        chip=plate.crop(tuple(round(p*scale) for p in (33,433,72,457))).convert("L")
    # Remove the broad evening shadow already provided by the live sun.
    grain=ImageChops.subtract(chip,chip.filter(ImageFilter.GaussianBlur(8)),scale=.73,offset=132)
    grain=grain.resize((96,64),Image.Resampling.LANCZOS)
    tile=Image.new("L",(192,128))
    tile.paste(grain,(0,0));tile.paste(ImageOps.mirror(grain),(96,0))
    tile.paste(ImageOps.flip(tile.crop((0,0,192,64))),(0,64))
    target=app/"public/station-materials/closework/foundry-quay-granite.webp"
    target.parent.mkdir(parents=True,exist_ok=True)
    tile.save(target,quality=90)


if __name__=="__main__":
    extract_stone()
