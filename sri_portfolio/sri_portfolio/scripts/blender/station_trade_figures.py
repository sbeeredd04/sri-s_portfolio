"""Two locally drawn figure idioms: segmented glazed workwear and cut-block field clothing."""
import math
from mathutils import Vector

def worker(mesh, face, origin, yaw, role, shades, hands):
    feet, coat, shadow, highlight, trousers, skin, hair, accent = shades
    n=7 if role=='calibrator' else 8 if role in ('printer','collector') else 10
    def world(p):
        x,y,z=p;c,s=math.cos(yaw),math.sin(yaw)
        return (origin[0]+c*x+s*z,origin[1]+y,origin[2]-s*x+c*z)
    def surface(rings,tone,facets=False):
        for a,b in zip(rings,rings[1:]):
            for j in range(len(a)):
                k=(j+1)%len(a)
                face(mesh,[world(a[j]),world(a[k]),world(b[k]),world(b[j])],
                     shadow if facets and j in (4,5) else tone)
        face(mesh,[world(p) for p in rings[0]],tone);face(mesh,[world(p) for p in rings[-1][::-1]],tone)
    def form(rows,tone,sides=n,facets=False):
        rings=[[(x+rx*math.cos(j*math.tau/sides),y,z+rz*math.sin(j*math.tau/sides)) for j in range(sides)] for x,y,z,rx,rz in rows]
        surface(rings,tone,facets)
    def limb(pts,radii,tone,sides=7):
        ring=[];ps=[Vector(p) for p in pts]
        for i,v in enumerate(ps):
            direction=(ps[min(i+1,len(ps)-1)]-ps[max(0,i-1)]).normalized()
            a=direction.cross(Vector((0,0,1)) if abs(direction.z)<.9 else Vector((0,1,0))).normalized()
            b=direction.cross(a).normalized()
            ring.append([v+radii[i]*(a*math.cos(j*math.tau/sides)+b*math.sin(j*math.tau/sides)) for j in range(sides)])
        surface(ring,tone)
    # A planted leading boot and trailing heel set the body weight over its work.
    for side in [-1,1]:
        x=side*.122;z=side*.10
        form([(x,.015,z+.044,.096,.153),(x,.071,z+.045,.095,.15),(x,.16,z,.069,.085)],feet)
        form([(x,.13,z,.067,.076),(x,.31,z,.077,.088),(x*.91,.53,z+.018,.075,.085),
              (x*.78,.81,z*.57,.116,.112),(x*.69,.91,z*.42,.106,.114)],trousers)
    apron=role in ('calibrator','printer')
    lean=.10 if apron else .017
    form([(0,.81,0,.217,.145),(0,.92,.006,.205,.141),(-.018,1.10,lean*.5,.185,.13),
          (-.031,1.31,lean,.236,.138),(-.04,1.40,lean,.205,.129),(-.04,1.425,lean,.121,.095)],coat,facets=True)
    if apron:
        surface([[(-w,y,z),(w,y,z),(w*.8,y,z-.035),(-w*.8,y,z-.035)] for y,w,z in [(1.33,.095,.245),(.97,.18,.17),(.69,.175,.18)]],shadow)
        limb([(-.14,1.39,.12),(-.11,1.28,.223),(-.08,1.08,.196)],[.02,.02,.018],accent,4)
    else:
        limb([(-.19,1.37,lean),(-.06,1.17,lean+.15),(.16,.94,.15)],[.023,.026,.026],accent,5)
    hx,hz=-.065,lean+.045
    form([(hx,1.38,hz,.06,.075),(hx,1.48,hz+.015,.085,.10),(hx-.01,1.535,hz+.033,.109,.114),
          (hx-.018,1.635,hz+.023,.119,.109),(hx-.014,1.686,hz+.004,.10,.088)],skin,12)
    form([(hx+.015,1.488,hz-.052,.076,.065),(hx,1.605,hz-.026,.123,.100),(hx-.014,1.687,hz,.11,.092),
          (hx-.012,1.712,hz-.018,.070,.059)],hair)
    limb([(hx-.025,1.609,hz+.112),(hx-.048,1.572,hz+.144),(hx-.017,1.56,hz+.118)],[.024,.028,.014],skin,5)
    if role in ('printer','collector'):
        form([(hx,1.645,hz+.006,.173,.170),(hx,1.662,hz+.008,.177,.17),(hx,1.672,hz,.107,.108),
              (hx-.025,1.749,hz-.019,.089,.087)],accent,12)
        for v in range(3):
            limb([(-.16+v*.115,1.24,.194),(-.13+v*.10,1.18,.192)],[.007,.003],highlight,4)
    else:
        form([(hx,1.644,hz,.127,.124),(hx,1.675,hz+.003,.136,.124),(hx-.025,1.727,hz-.015,.118,.098)],coat,12)
        if role=='calibrator':
            limb([(hx-.104,1.605,hz+.074),(hx-.03,1.614,hz+.124),(hx+.065,1.611,hz+.111)],[.019,.022,.014],accent,6)
        else:
            form([(hx-.02,1.665,hz+.115,.112,.073),(hx-.022,1.684,hz+.116,.116,.076)],accent)
    for i,(elbow,hand) in enumerate(hands):
        side=-1 if i==0 else 1;shoulder=(side*.187-.036,1.332,lean+.044)
        limb([shoulder,elbow,hand],[.096,.081,.046],coat)
        wrist=Vector(hand);vec=(Vector(hand)-Vector(elbow)).normalized()
        limb([wrist-vec*.055,wrist+vec*.007],[.052,.047],highlight,7)
        limb([wrist,wrist+vec*.095],[.046,.037],skin,7)
