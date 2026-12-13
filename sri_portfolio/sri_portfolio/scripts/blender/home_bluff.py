"""Folded Franciscan chert exposures and maritime grass on Home's open shoulders.

Positions use the Home survey in metres. The rock and turf share one opaque ground
surface; all pre-existing terrain vertices, paths and planted roots stay in place.
"""
import math
import bmesh
from mathutils import Vector
from mathutils.bvhtree import BVHTree

# Three folds of a single northeast-striking formation. Partial exposures appear
# where the soil thins on the headland, with a grassy saddle between each face.
# centerline, cross-strike half-width, highest exposed face, handedness
BEDS = [
    ([(-58,-37),(-56.6,-32.0),(-55.1,-26.1),(-51.7,-21.8),(-47.4,-19.3)],2.10,1.41,1),
    ([(-52.3,-24.6),(-49.7,-21.8),(-47.1,-20.0),(-43.9,-19.0)],1.10,.78,1),
    ([(-59.7,-13.2),(-58.8,-9.2),(-58.9,-4.7),(-57.1,1.3)],1.48,.84,1),
    ([(46.2,-46.1),(50.8,-38.3),(54.1,-30.8),(57.0,-25.0)],2.38,1.62,-1),
    ([(54.0,-29.1),(58.0,-22.7),(60.2,-15.8),(60.3,-8.0)],2.04,1.40,-1),
    ([(42.2,-9.8),(44.2,-6.4),(46.4,-3.8),(49.7,-2.4)],1.63,1.08,-1),
    ([(57.2,1.7),(59.0,8.7),(59.9,16.5),(62.4,21.5)],2.13,1.47,-1),
    ([(59.0,17.3),(59.7,21.8),(62.0,25.8),(63.1,27.5)],1.14,.77,-1),
]
PALETTE = {
    'saltSage':'9FA68B', 'fescue':'B0A573','thatch':'C1AC83','shadow':'777D63','earth':'AA876D',
    'shale':'655659','iron':'9E6557','jasper':'B37660','flint':'8F7270','weather':'BD9580','lichen':'AD9F85',
}
def linear(code):
    def lin(i):
        n=int(code[i:i+2],16)/255
        return n/12.92 if n<=.04045 else ((n+.055)/1.055)**2.4
    return Vector((lin(0),lin(2),lin(4),1))
COLORS={key:linear(v) for key,v in PALETTE.items()}

def smooth(x):
    t=max(0,min(1,x))
    return t*t*(3-2*t)

def shoulder(x,z):
    east=smooth((x-24)/24)*smooth((43-z)/15)*smooth((z+61)/14)
    west=smooth((-x-30)/19)*smooth((18-z)/14)*smooth((z+56)/9)
    return max(east,west)

def trace(controls):
    points=[Vector(p) for p in controls]
    line=[]
    for i,(b,c) in enumerate(zip(points,points[1:])):
        a=points[max(0,i-1)];d=points[min(len(points)-1,i+2)]
        steps=math.ceil((b-c).length/.70)
        for j in range(steps):
            t=j/steps
            line.append((2*b+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t*t*t)*.5)
    return line+[points[-1]]

def distance_to_segment(x,z,a,b):
    dx=b[0]-a[0];dz=b[1]-a[1]
    t=max(0,min(1,((x-a[0])*dx+(z-a[1])*dz)/max(.000001,dx*dx+dz*dz)))
    return math.hypot(x-a[0]-t*dx,z-a[1]-t*dz)

def finish_home_bluff(terrain, planting, reserved, oaks, anchors):
    bm=bmesh.new();bm.from_mesh(terrain.data)
    color=bm.loops.layers.float_color['PaletteColor']
    bvh=BVHTree.FromBMesh(bm)
    def ground(x,z):
        p=bvh.ray_cast(Vector((x,-z,65)),Vector((0,0,-1)))[0]
        return None if p is None else p.z
    for face in bm.faces:
        center=face.calc_center_median()
        if shoulder(center.x,-center.y)<.015 or center.z<1.5:continue
        # Keep the cliff, quay terrace and constructed landings sharp. A grass
        # bank has continuous lighting through the large original ground faces.
        if face.normal.z>.39 and center.z>2.0:face.smooth=True
        for loop in face.loops:
            x,minus_z,y=loop.vert.co;z=-minus_z;mask=shoulder(x,z)*smooth((y-1.5)/1.15)
            if not mask:continue
            # Elongated gray-green swales sit in the lee of dry straw ridges.
            # Direction changes with the coast instead of recording a grid.
            lee=.5+.5*math.sin(.33*x-.105*z+1.51*math.sin(.095*z)+.69*math.sin(.136*x+.07*z))
            broad=.5+.5*math.cos(.165*x+.09*z+.94*math.sin(.065*z))
            turf=COLORS['shadow'].lerp(COLORS['saltSage'],smooth(lee+.19*broad))
            turf=turf.lerp(COLORS['fescue'],smooth(.22+.48*broad+.34*(1-lee)))
            dry=smooth((lee-.59)/.38)*smooth((broad-.24)/.55)
            turf=turf.lerp(COLORS['thatch'],dry*.83)
            old=Vector(loop[color]);loop[color]=old.lerp(turf,.79*mask)
    # A real crack in the soil appears along strike, not a row of loose props.
    # Register the exact planted root/radius and all occupied approach polygons.
    bins={}
    def add(x0,z0,x1,z1,entry):
        for x in range(math.floor(x0/5),math.floor(x1/5)+1):
            for z in range(math.floor(z0/5),math.floor(z1/5)+1):bins.setdefault((x,z),[]).append(entry)
    def protect(x,z,r):
        add(x-r-1,z-r-1,x+r+1,z+r+1,(x,z,r))
    for p in planting:
        x,y,z=p['center'];protect(x,z,p['radius']+.10)
    for p in oaks:
        x,y,z=p['center'];protect(x,z,p['collarRadius']+.5)
    for name,(x,y,z) in anchors.items():
        if 'Support' in name or 'Line' in name:protect(x,z,1.7)
    for poly in reserved:
        xs,zs=zip(*poly)
        add(min(xs)-1,min(zs)-1,max(xs)+1,max(zs)+1,(poly,))
    def openness(x,z):
        space=1.
        for entry in bins.get((math.floor(x/5),math.floor(z/5)),[]):
            if len(entry)==3:
                a,b,r=entry;dist=math.hypot(x-a,z-b)-r
            else:
                poly=entry[0];edges=list(zip(poly,poly[1:]+poly[:1]))
                inside=False
                for a,b in edges:
                    if (a[1]>z)!=(b[1]>z) and x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0]:inside=not inside
                if inside:return 0.
                dist=min(distance_to_segment(x,z,a,b) for a,b in edges)-.20
            space=min(space,smooth((dist-.16)/.72))
            if space==0:break
        return space

    # From foot up the exposed scarp and over its sloping back. The hard
    # bed protrudes over a soft shale joint; the crown keeps a broader patina.
    profile=[(-1.0,-.21,'earth'),(-.75,.18,'shale'),(-.68,.34,'iron'),
             (-.73,.40,'jasper'),(-.57,.47,'shale'),(-.62,.59,'flint'),
             (-.52,.64,'iron'),(-.56,.73,'weather'),(-.44,.78,'shale'),
             (-.48,.91,'jasper'),(-.25,1.,'weather'),(.16,.85,'lichen'),
             (.64,.46,'flint'),(1.,-.21,'earth')]
    limits=[];triangles=0
    for k,(controls,width,height,hand) in enumerate(BEDS):
        line=trace(controls);rows=[];raised=[]
        for j,at in enumerate(line):
            t=j/(len(line)-1)
            direction=(line[min(j+1,len(line)-1)]-line[max(0,j-1)]).normalized()
            normal=Vector((-direction.y,direction.x))*hand
            shoulder_width=width*(.60+.40*math.sin(math.pi*t))*(1+.10*math.sin(t*12+k))
            tip=smooth(min(t,1-t)/.18)
            # Slightly staggered joints give each exposed run a distinct broken end.
            split=.23*math.exp(-((t-(.22+.07*(k%4)))/.028)**2)
            rows.append([])
            for band,(offset,relief,tone) in enumerate(profile):
                fold=.12*math.sin(t*8.2+k+offset*1.8)+.067*math.sin(t*21.3+k)
                q=at+normal*(offset+fold)*shoulder_width
                y=ground(q.x,q.y)
                if y is None or y<.70:
                    rows[-1].append(None);continue
                h=-.13+max(0,relief+.13)*height*tip*(1-split)*openness(q.x,q.y)
                v=bm.verts.new((q.x,-q.y,y+h))
                rows[-1].append((v,h))
                if h>.12:raised.append((q.x,q.y))
        for j,(first,second) in enumerate(zip(rows,rows[1:])):
            for band,(_,_,tone) in enumerate(profile[:-1]):
                corners=[first[band],first[band+1],second[band+1],second[band]]
                if any(c is None for c in corners) or max(c[1] for c in corners)<.005:continue
                points=[c[0] for c in corners];mid=j/(len(rows)-1)
                material=COLORS[tone].lerp(COLORS['iron'],.12+.10*math.sin(mid*14+k+band*.42))
                for ids in ((0,1,2),(0,2,3)):
                    face=bm.faces.new([points[i] for i in ids]);face.normal_update()
                    if face.normal.z<0:face.normal_flip()
                    for loop in face.loops:loop[color]=material
                    triangles+=1
        if raised:
            xs,zs=zip(*raised);limits.append([min(xs),min(zs),max(xs),max(zs)])
    bm.normal_update();bm.to_mesh(terrain.data);bm.free();terrain.data.update()
    terrain['bluffExposures']=len(limits)
    terrain['bluffTriangles']=triangles
    terrain['bluffExtents']=[v for bounds in limits for v in bounds]
