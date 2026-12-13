"""Occupied field buildings reconstructed from cedar, canvas, stone and galvanized fittings."""
import math
import random
from woodland_mesh import v

WOOD=["E5DAC4","D7C9B5","EBDEC4","CAB9A6","F4E5CC"]
SHAKE=["D1C7A7","D9CFB2","E6DABF","C0B795","B4AB94","E1D0B3"]
FRAME="ECD8B3"
END="987757"
IRON="454C45"
BRASS="A98751"
GLASS="839B8F"
DEEP="3B4034"

def beam(mesh,a,b,width,depth,color):
    a,b=v(*a),v(*b);axis=(b-a).normalized()
    cross=axis.cross(v(0,0,1) if abs(axis.z)<.85 else v(1,0,0)).normalized()
    up=axis.cross(cross)
    def corners(p):
        return [p+cross*(s*width*.5)+up*(t*depth*.5) for s,t in ((-1,-1),(1,-1),(1,1),(-1,1))]
    c,d=corners(a),corners(b)
    mesh.face(c[::-1],color);mesh.face(d,color)
    for j in range(4):mesh.face([c[j],c[(j+1)%4],d[(j+1)%4],d[j]],color)

def rocker(mesh,x,y,z,w,h,d,seed):
    rng=random.Random(seed);rings=[]
    for k,(size,level) in enumerate([(.84,-.45),(1,-.15),(.90,.24),(.56,.47)]):
        ring=[]
        for j in range(7):
            a=math.tau*j/7;noise=1+rng.uniform(-.12,.12)
            ring.append(v(x+math.cos(a)*w*.5*size*noise,y+h*level,z+math.sin(a)*d*.5*size*noise))
        rings.append(ring)
    tone=rng.choice(["999482","AAA38C","A2A595","777F70","B5AC95"])
    mesh.face(rings[-1][::-1],tone)
    for a,b in zip(rings,rings[1:]):
        for i in range(7):
            j=(i+1)%7;mesh.face([a[j],a[i],b[i],b[j]],tone)

def approach(wood,trim,site,width):
    # Top and toe follow the surveyed tread-edge line, in the building's local frame.
    near,far=site["approach"]["near"],site["approach"]["far"]
    co,si=math.cos(site["yaw"]),math.sin(site["yaw"])
    def local(p):
        x,y,z=p[0]-site["x"],p[1]-site["base"],p[2]-site["z"]
        return v(x*co-z*si,y,x*si+z*co)
    top,bottom=local(near),local(far);delta=bottom-top;rise=top.y-bottom.y
    length=math.hypot(delta.x,delta.z)
    if length<.12:return
    along=v(delta.x,0,delta.z)/length;cross=v(-along.z,0,along.x)*width*.5
    # The gauge has a continuous bridge over the wet bank; steep buildings get stairs.
    stair=rise/length>.16 and site["id"]!="gauge"
    spans=[local(p) for p in site["approach"]["path"]]
    for start,end in zip(spans,spans[1:]):
        delta=end-start;run=math.hypot(delta.x,delta.z);drop=start.y-end.y
        forward=v(delta.x,0,delta.z)/run;band=v(-forward.z,0,forward.x)*width*.50
        num=max(1,math.ceil(drop/.17)) if stair and drop>.04 else max(2,math.ceil(run/.25))
        for i in range(num):
            a=start.lerp(end,i/num);b=start.lerp(end,(i+1)/num)
            if stair:b.y=a.y
            q=[a-band,a+band,b+band,b-band];wood.face(q[::-1],WOOD[i%len(WOOD)])
            below=v(0,max(.065,drop/num+.015) if stair else .065,0)
            for k,l in [(0,3),(3,2),(2,1)]:wood.face([q[k],q[l],q[l]-below,q[k]-below],END)
        for side in (-1,1):
            p,q=start+band*side,end+band*side
            beam(wood,p-v(0,.12,0),q-v(0,.12,0),.10,.16,FRAME)
            if rise>.55 or site["id"]=="gauge":
                for pt in (p,p.lerp(q,.5),q):beam(wood,pt-v(0,.12,0),pt+v(0,.79,0),.052,.052,FRAME)
                beam(wood,p+v(0,.79,0),q+v(0,.79,0),.062,.066,FRAME)
    for landing in spans[1:-1]:
        # Centered within the two adjacent stair runs.
        wood.box(landing-v(0,.05,0),(width*.70,.10,width*.70),"C6B89A")


def railing(wood,points,height=.78):
    for x,y,z in points:wood.box((x,y+height*.49,z),(.075,height,.075),FRAME)
    for p,q in zip(points,points[1:]):
        for dy in (.31,height):
            beam(wood,(p[0],p[1]+dy,p[2]),(q[0],q[1]+dy,q[2]),.065,.079,FRAME)

def roof(wood,trim,width,depth,eave,rise,seed,hip=False):
    rng=random.Random(seed);pitch=width*.5
    for sign in (-1,1):
        lo,hi=-depth*.5,depth*.5
        wood.face([v(0,eave+rise,lo),v(sign*pitch,eave,lo),v(sign*pitch,eave,hi),v(0,eave+rise,hi)],"B7AF96")
        nr=max(4,round(pitch/.22))
        for row in range(nr):
            outer=pitch*(row+1)/nr;inner=max(0,pitch*row/nr-.06)
            def y(dx):return eave+rise*(1-dx/pitch)+.014+.008*(nr-row)
            tiles=math.ceil(depth/.24);off=.10*(row%2)
            for j in range(-1,tiles):
                z0=max(lo,lo+depth*j/tiles+off);z1=min(hi,lo+depth*(j+1)/tiles+off-.007)
                if z1-z0<.03:continue
                ox=outer+rng.uniform(-.025,.018);tone=rng.choice(SHAKE)
                points=[v(sign*inner,y(inner),z0),v(sign*ox,y(ox),z0),v(sign*ox,y(ox),z1),v(sign*inner,y(inner),z1)]
                wood.face(points if sign<0 else points[::-1],tone)
                if j%2==0:
                    trim.face([points[1],points[2],points[2]-v(0,.023,0),points[1]-v(0,.023,0)],"7D745E")
        for z in (lo,hi):
            beam(wood,(0,eave+rise-.02,z),(sign*pitch,eave-.02,z),.096,.13,FRAME)
        wood.box((sign*pitch,eave-.063,0),(.093,.14,depth+.06),WOOD[1])
    wood.box((0,eave+rise+.04,0),(.16,.09,depth+.12),WOOD[2])

def timber_studs(wood,w,d,y,h):
    for x in [-w/2,w/2]:
        for z in [-d/2,d/2]:
            wood.box((x,y+h/2,z),(.14,h,.14),FRAME)
    for z in [-d/2,d/2]:wood.box((0,y+h-.09,z),(w+.15,.18,.15),FRAME)

def walls(wood,trim,w,d,base,h,door=True,slit=False):
    # Board ends stop at actual window and door voids; the interior remains visible.
    for front in [-1,1]:
        z=front*d/2;count=math.ceil(w/.185)
        for j in range(count):
            x=(j+.5)*w/count-w/2
            is_door=door and front==1 and -.59*w/2<x<-.05*w/2
            win=front==1 and .06*w/2<x<.78*w/2 or front==-1 and abs(x)<.36*w
            gap=(.48*h,.83*h) if win else (0,h*.83) if is_door else None
            bands=[(0,gap[0]),(gap[1],h)] if gap else [(0,h)]
            for y0,y1 in bands:
                if y1-y0>.005:wood.box((x,base+(y1+y0)*.5,z),(w/count-.011,y1-y0,.080),WOOD[(j+front)%len(WOOD)])
        if front==1:
            x=.22*w
            for y in [.48*h,.83*h]:wood.box((x,base+y,z+.041),(.40*w,.055,.12),FRAME)
            for q in [-1,0,1]:wood.box((x+q*.18*w,base+h*.653,z+.037),(.038,h*.36,.097),WOOD[1])
    for sign in [-1,1]:
        x=sign*w*.5;n=round(d/.23)
        for j in range(n):
            z=-d/2+(j+.5)*d/n
            gap=abs(z)<d*.30
            bands=[(0,h*.47),(h*.84,h)] if gap else [(0,h)]
            for y0,y1 in bands:
                wood.box((x,base+(y0+y1)*.5,z),(.085,y1-y0,d/n-.012),WOOD[(j+sign)%len(WOOD)])
        for z in [-.3*d,0,.3*d]:wood.box((x,base+h*.657,z),(.105,h*.37,.038),FRAME)

def boards(wood,w,d,base,seed=0):
    n=math.ceil(d/.22)
    for j in range(n):wood.box((0,base-.067,(j+.5)*d/n-d*.5),(w,.12,d/n-.008),WOOD[(seed+j)%len(WOOD)])

def footings(wood,stone,site,dx,dz,y,stone_wall=False):
    # Four surveyed corner bearings reach into the ground even on the steep bank.
    depth=max(.24,site["range"]+.21);rng=random.Random(841)
    for sx in (-1,1):
        for sz in (-1,1):
            key=(0 if sx<0 else 6)+(0 if sz<0 else 2)
            bed=site["footing"][key]-site["base"]-.13
            if stone_wall:
                layers=max(1,math.ceil((y-bed)/.20))
                for j in range(layers):
                    rocker(stone,sx*dx,bed+(j+.5)*(y-bed)/layers,sz*dz,.52,(y-bed)/layers*1.18,.49,133+j*7+sx*17+sz)
            else:
                wood.tube([v(sx*dx,bed,sz*dz),v(sx*dx,y,sz*dz)],[.095,.10],"BAB39C",9,.65)
    if stone_wall:
        for side in (-1,1):
            for j in range(1,10):
                x=-dx+2*dx*j/10
                rocker(stone,x,-depth*.25,side*dz,dx*.26+rng.uniform(.04,.1),depth*.81,.34,j+side*10)

def house(wood,trim,stone,site,role):
    w,d=site["width"]-.46,site["depth"]-.48
    floor=.22 if role=="gauge" else .16
    eave=2.12 if role=="shake-lodge" else 1.99 if role=="cable" else 1.94
    timber_studs(wood,w,d,floor,eave-floor)
    footings(wood,stone,site,w*.43,d*.43,floor-.05,role in ("shake-lodge","warming"))
    boards(wood,w+.1,d+.10,floor)
    if role in ("shake-lodge","cable","gauge","warming"):
        walls(wood,trim,w,d,floor,eave-floor)
        trim.box((-.152*w,eave*.46,d*.5+.018),(w*.23,eave*.60,.065),"79614F")
        for j in range(4):wood.box((-.258*w+j*w*.065,eave*.46,d*.5+.067),(.018,eave*.58,.019),FRAME)
        trim.box((-.09*w,eave*.42,d*.5+.092),(.027,.082,.055),BRASS)
    if role=="warming":
        h=.63
        for t in (0,1):
            span=w*.57*(1 if t==0 else .48);dep=d*.60*(1 if t==0 else .51);y=eave+t*(h+.42)
            for k in range(4):
                corners=[(-span,-dep),(span,-dep),(span,dep),(-span,dep)]
                a,b=corners[k],corners[(k+1)%4]
                for row in range(4):
                    t0=row/4;t1=(row+1)/4
                    def at(p,t):
                        scale=1-.54*t if y==eave else 1-.98*t
                        return v(p[0]*scale,y+h*t,p[1]*scale)
                    for j in range(8):
                        def c(k):return (a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k)
                        wood.face([at(c(j/8),t0),at(c((j+1)/8),t0),at(c((j+1)/8),t1),at(c(j/8),t1)],SHAKE[(j+row+k)%6])
            if t==0:
                for j in range(4):
                    for sign in (-1,1):
                        trim.box((0,y+h+j*.09+.05,sign*dep*.44),(span*.96,.053,.072),"786C50")
                        trim.box((sign*span*.44,y+h+j*.09+.05,0),(.072,.053,dep*.96),"786C50")
    else:
        roof(wood,trim,w+.36,d+.43,eave,.69 if role!="gauge" else .47,23+len(role))
    if role=="storm":
        for z in [-d*.46,0,d*.45]:
            wood.tube([v(-w*.43,floor,z),v(-w*.43,.58,z)],[.19,.21],WOOD[1],10,.70)
        wood.box((-w*.43,.59,0),(.43,.08,d*.94),WOOD[4])
        for j in range(7):wood.box(((j-3)*w/7,.77,-d*.5),(w/7-.015,1.23,.08),WOOD[j%5])
        for sx in [-1,1]:
            beam(wood,(sx*w*.49,1.42,d*.50),(sx*w*.28,eave-.04,d*.50),.082,.082,FRAME)
    if role in ("shake-lodge","warming","gauge"):
        trim.tube([v(.26*w,eave+.41,-d*.23),v(.26*w,eave+1.10,-d*.23)],[.091,.092],IRON,10)
        trim.tube([v(.26*w,eave+1.08,-d*.23),v(.26*w,eave+1.13,-d*.23)],[.135,.119],"8B8C77",10)
    if role=="gauge":
        trim.box((w*.49,-.16,d*.48),(.16,1.18,.046),"D6D5AA")
        for i in range(16):
            trim.box((w*.49-.04+(i%4==0)*.015,-.66+i*.064,d*.48+.03),(.054 if i%4 else .088,.012,.011),"4E5144")
        trim.tube([v(w*.49+.11,-.26,d*.43),v(w*.49+.11,.37,d*.43)],[.014,.014],"AB9364",7)
        trim.tube([v(w*.49+.11,-.17,d*.43),v(w*.49+.11,-.084,d*.43)],[.080,.062],"A76B45",10)
    if role=="cable":
        wood.box((.25*w,1.54,-d*.09),(.12,.16,d*.95),FRAME)
        for sx in [-1,1]:beam(wood,(sx*w*.47,.63,d*.4),(sx*w*.47,1.81,-d*.42),.105,.105,"BDA789")
    if role=="shake-lodge":
        for j in range(6):
            for sx in [-1,1]:
                wood.box((sx*w*.5,1.93+j*.088,0),(.087,.105,d*(1-j*.13)),SHAKE[j])
    approach(wood,trim,site,min(.84 if role=="cable" else 1.07,w*.43))

def blind(wood,trim,stone,site):
    w,d=site["width"]-.31,site["depth"]-.33
    footings(wood,stone,site,w*.43,d*.42,.13);boards(wood,w,d,.15)
    for sx in (-1,1):
        for sz in (-1,1):wood.box((sx*w*.46,.80,sz*d*.45),(.10,1.55,.10),FRAME)
    for j in range(4):
        wood.box((0,.27+j*.14,-d*.48),(w,.125,.076),WOOD[j])
        wood.box((0,.26+j*.14,d*.48),(w,.122,.08),WOOD[3-j])
    for sx in (-1,1):
        for j in range(8):wood.box((sx*w*.47,.72,(j-3.5)*d/8),(.07,1.10,d/8-.013),WOOD[j%5])
    for z,eave in [(-d*.52,1.44),(d*.52,1.62)]:
        wood.box((0,eave-.045,z),(w+.08,.095,.089),FRAME)
        trim.box((0,1.14,z+.009),(w,.034,.10),"393F31")
    # Sagging canvas follows ten stitched seams; the long viewing slit is left open.
    for j in range(11):
        x0=-w*.54+j*w*1.08/11;x1=x0+w*1.08/11
        for k in range(4):
            def p(x,k):
                t=k/4;return v(x,1.48+.17*t-.067*math.sin(math.pi*t)+.021*math.cos(2*x),d*(t-.5)*1.14)
            trim.face([p(x0,k),p(x0,k+1),p(x1,k+1),p(x1,k)],["939176","9D9D81","868A72"][j%3])
        trim.tube([p(x0,0),p(x0,2),p(x0,4)],[.011]*3,"746F53",4)
    for sx in [-1,1]:
        for sz in [-1,1]:
            trim.tube([v(sx*w*.51,1.45+(.15 if sz>0 else 0),sz*d*.53),v(sx*w*.56,.01,sz*d*.56)],[.008,.008],"AE9C79",5)
