"""Survey equipment, wetland structures, and creek-edge plant forms."""
import math
import random

from woodland_mesh import v
from woodland_structures import beam, rocker, WOOD, FRAME, BRASS, IRON

def platform(wood,trim,site):
    w,d=site["width"],site["depth"];h=.27
    for x in [-w*.38,w*.38]:
        wood.box((x,h-.16,0),(.17,.21,d-.16),"AE9A80")
        for z in [-d*.38,d*.38]:
            trim.tube([v(x,-.16,z),v(x,.11,z)],[.15,.15],"454E48",9)
    for j in range(21):wood.box((0,h-.041,-d*.5+(j+.5)*d/21),(w,.082,d/21-.014),WOOD[(j*7)%5])
    for x in [-w*.48,w*.48]:
        for z in [-d*.46,d*.46]:
            wood.tube([v(x,-.50,z),v(x,.58,z)],[.079,.071],"A99A7E",9,.6)
            trim.tube([v(x,.49,z),v(x,.51,z)],[.083,.083],IRON,9)
    # Accessible boarding edge keeps its cleat at the outer corner.
    trim.box((w*.4,h+.023,d*.35),(.14,.046,.055),IRON)
    trim.tube([v(w*.4-.12,h+.07,d*.35),v(w*.4+.12,h+.07,d*.35)],[.02,.02],"7E806B",7)

def boardwalk(wood,trim,site):
    near,far=site["link"];y0,y1=site["linkFloor"]
    a=v(near[0],y0,near[1]);b=v(far[0],y1,far[1]);direction=(b-a).normalized();cross=direction.cross(v(0,1,0)).normalized()
    length=(b-a).length;n=math.ceil(length/.21);width=1.50
    for i in range(n):
        p=a.lerp(b,i/n);q=a.lerp(b,(i+.95)/n)
        overhead=[p-cross*width/2,p+cross*width/2,q+cross*width/2,q-cross*width/2]
        wood.face(overhead,WOOD[i%5])
        for k in(0,1,3):
            j=(k+1)%4;wood.face([overhead[j],overhead[k],overhead[k]-v(0,.072,0),overhead[j]-v(0,.072,0)],"A9987A")
    for side in (-1,1):
        l=a+cross*side*(width*.47);r=b+cross*side*(width*.47)
        beam(wood,l-v(0,.13,0),r-v(0,.13,0),.11,.18,FRAME)
        if side==-1:
            # Leave the junction with the lakeshore trail open on both sides.
            rail_start=min(.8/length,.3)
            for t in (rail_start,.43,.70,1):
                p=l.lerp(r,t);beam(wood,p-v(0,.16,0),p+v(0,.76,0),.079,.079,FRAME)
            beam(wood,l.lerp(r,rail_start)+v(0,.76,0),r+v(0,.76,0),.074,.08,FRAME)

def canoe(wood,trim,site):
    w,d=site["width"],site["depth"];h=-.025
    cx=w*.5+.57;length=3.65;span=.430
    def hull(t,j):
        section=math.sin(math.pi*max(.006,min(.994,t)))**.72
        dy=.086+.28*(abs(j)/3)**1.85+.18*(1-section)**2
        return v(cx+j/3*section*span,h+dy,-length*.5+t*length)
    n=18
    for k in range(n):
        t=k/n;t1=(k+1)/n
        for j in range(-3,3):
            tone=["CCAE7A","DEBF88","E5CD9B","DFC79B","CDB285","C09F73"][j+3]
            trim.face([hull(t,j),hull(t,j+1),hull(t1,j+1),hull(t1,j)],tone)
        for j in [-3,3]:wood.tube([hull(t,j),hull(t1,j)],[.028,.029],WOOD[0],6,.8)
    for k in range(2,n-1,2):
        t=k/n;curve=[]
        for j in range(-3,4):
            p=hull(t,j);p.x=cx+(p.x-cx)*.94;p.y+=.023;curve.append(p)
        wood.tube(curve,[.014]*len(curve),FRAME,5,.7)
    for t in [.34,.68]:
        p=hull(t,-3);q=hull(t,3);beam(wood,p,q,.070,.046,WOOD[3])
    p=hull(.40,0)+v(-.08,.33,0)
    wood.tube([p,p+v(.17,.05,1.03)],[.021,.019],"D2AF79",8,.8)
    t=p+v(.17,.05,1.02)
    trim.face([t-v(.026,0,0),t+v(-.067,0,.24),t+v(-.04,0,.50),t+v(.08,0,.55),t+v(.135,0,.33),t+v(.028,0,0)],"A67F4D")
    wood.tube([hull(.92,-3),v(cx-.37,.15,length*.47),v(w*.43,.29,d*.35)],[.009]*3,"B9A683",5)

def carrier(wood,trim):
    # The two grooved wheels straddle the same sloping haul line.
    h=1.98
    # A cantilevered loading jib crosses the front window and spans the outside catch.
    wood.box((.69,h+.22,1.40),(.12,.14,1.22),FRAME)
    beam(wood,(.69,1.22,1.30),(.69,h+.18,1.94),.105,.085,FRAME)
    for dz in (1.24,1.91):trim.tube([v(.69,h+.19,dz),v(.69,h-.018,dz)],[.026,.026],IRON,8)
    a=v(.69,h,1.13);b=v(.69,h,1.98)
    trim.tube([a,b],[.015,.015],IRON,7)
    for dz in (-.19,.09):
        p=v(.69,h+.094,1.70+dz)
        for dx in (-.035,.035):
            trim.tube([p+v(dx-.012,0,0),p+v(dx+.012,0,0)],[.10,.10],BRASS,12)
        beam(trim,p,p-v(0,.26,0),.028,.035,IRON)
    y=h-.48
    for s in(-1,1):
        beam(trim,(.69, y+.22,1.66),(.69+s*.23,y,1.67),.028,.026,IRON)
    wood.box((.69,y-.18,1.67),(.58,.34,.43),"AE8A61")
    for z in (1.47,1.87):
        for dx in [-.21,0,.21]:trim.box((.69+dx,y-.18,z),(.035,.34,.021),IRON)
    trim.box((.69,y-.14,1.895),(.21,.13,.02),"A2B9A9")
    trim.box((.69,y-.03,1.90),(.067,.057,.029),BRASS)

def level(wood,trim,at):
    x,y,z=at
    for i in range(3):
        a=i*math.tau/3+.3;p=v(x+.39*math.cos(a),y,z+.39*math.sin(a));q=v(x+.072*math.cos(a),y+1.17,z+.072*math.sin(a))
        beam(wood,p,q,.055,.063,WOOD[3]);beam(trim,p,p.lerp(q,.105),.058,.066,IRON)
        beam(trim,p.lerp(q,.57),p.lerp(q,.63),.065,.069,BRASS)
    trim.tube([v(x,y+1.15,z),v(x,y+1.21,z)],[.118,.094],IRON,12)
    trim.tube([v(x,y+1.19,z),v(x,y+1.30,z)],[.050,.048],BRASS,10)
    trim.tube([v(x-.17,y+1.33,z),v(x+.18,y+1.33,z)],[.041,.060],"AF9768",12)
    trim.tube([v(x+.18,y+1.33,z),v(x+.205,y+1.33,z)],[.064,.064],"536B69",12)
    lx=x+.43;lz=z+.026
    wood.box((lx,y+.82,lz),(.059,1.64,.041),FRAME)
    for j in range(23):
        trim.box((lx-.013+(j%5==0)*.01,y+.063+j*.066,lz+.026),(.031 if j%5 else .048,.014,.009),"615949")

def sampling_case(wood,trim,at):
    x,y,z=at;w,d=.46,.28
    wood.box((x,y+.019,z),(w,.038,d),WOOD[1])
    for s in [-1,1]:
        wood.box((x+s*w*.49,y+.065,z),(.024,.133,d),WOOD[2])
        wood.box((x,y+.064,z+s*d*.49),(w,.131,.024),WOOD[0])
    wood.box((x,y+.239,z-d*.47),(w,.24,.033),WOOD[1])
    trim.box((x,y+.238,z-d*.47+.020),(w-.05,.181,.012),"899779")
    for i in range(2):
        for j in range(3):
            px=x+(j-1)*.110;pz=z+(i-.5)*.106
            trim.tube([v(px,y+.06,pz),v(px,y+.155,pz),v(px,y+.172,pz),v(px,y+.191,pz)],[.034,.038,.024,.024],"ACBCAD",9)
            trim.tube([v(px,y+.19,pz),v(px,y+.211,pz)],[.028,.027],"C9A471",9)
    for sx in [-1,1]:
        trim.box((x+sx*w*.30,y+.116,z+d*.52),(.035,.073,.02),BRASS)
        trim.box((x+sx*w*.35,y+.14,z-d*.47),(.053,.024,.034),BRASS)

def sketchkit(wood,trim,x,y,z):
    for s in (-1,1):
        beam(wood,(x-.23,y,z+s*.20),(x+.23,y+.53,z+s*.20),.032,.042,WOOD[0])
        beam(wood,(x+.23,y,z+s*.20),(x-.23,y+.53,z+s*.20),.032,.042,WOOD[2])
    trim.face([v(x-.23,y+.53,z-.21),v(x-.23,y+.53,z+.21),v(x,y+.477,z+.21),v(x,y+.477,z-.21)],"9B9673")
    trim.face([v(x,y+.477,z-.21),v(x,y+.477,z+.21),v(x+.23,y+.53,z+.21),v(x+.23,y+.53,z-.21)],"ACA782")
    trim.box((x+.52,y+.063,z),(.32,.114,.24),"7A684D")
    trim.box((x+.52,y+.126,z),(.30,.013,.22),"BCAB85")
    trim.tube([v(x+.53,y+.152,z+.043),v(x+.53,y+.163,z+.043)],[.055,.055],BRASS,18)
    trim.tube([v(x+.53,y+.164,z+.043),v(x+.53,y+.17,z+.043)],[.046,.043],"A6BAAE",16)
    trim.tube([v(x+.53,y+.16,z+.093),v(x+.51,y+.162,z+.167)],[.012,.017],"A58B64",7)
