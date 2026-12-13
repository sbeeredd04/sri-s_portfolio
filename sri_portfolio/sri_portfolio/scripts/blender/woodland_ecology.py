"""Botanical-scale forms used near the seep and windfall, following plates 36–40."""
import math
import random
from woodland_mesh import v,rgb
from woodland_structures import rocker

def fern(mesh,x,y,z,size,seed):
    rng=random.Random(seed)
    for i in range(8):
        a=(i+.2*rng.random())*math.tau/8;c,s=math.cos(a),math.sin(a);length=size*rng.uniform(.73,1)
        def p(t,lat=0,up=0):
            return v(x+length*c*t-s*lat,y+length*(.1+.78*math.sin(t*2.25))+up,z+length*s*t+c*lat)
        mesh.tube([v(x,y,z),p(.22),p(.59),p(1)],[.009,.009,.006,.0015],"839052",4)
        for j in range(1,12):
            t=j/13;width=size*.14*math.sin(t*math.pi)**.70
            for side in(-1,1):
                m=p(t+.022,side*width*.43,.016)
                mesh.face([p(t),m,p(t+.09,side*width),p(t+.059,side*width*.54)],"56865D")
                mesh.face([p(t),p(t+.031,side*width*.48,-.004),p(t+.09,side*width),m],"769761")
    for j in range(3):
        xx=x+.031*j;h=size*(.49+.055*j);a=.6+j*.81;dr=v(math.cos(a),0,math.sin(a));top=v(xx,y+h,z)
        points=[v(xx,y,z),top-v(0,h*.17,0)]
        for k in range(20):
            t=k/19;angle=math.pi*2*t
            points.append(top+dr*(.047*(1-.57*t)*math.sin(angle))+v(0,-.047*(1-.57*t)*math.cos(angle),0))
        mesh.tube(points,[size*.010]*(len(points)-1)+[.0015],"97A56C",5)

def fescue(mesh,x,y,z,size,seed):
    rng=random.Random(seed)
    for k in range(36):
        a=rng.random()*math.tau;length=size*rng.uniform(.56,1.05);dr=v(math.cos(a),0,math.sin(a));side=v(-dr.z,0,dr.x)
        p=v(x,y,z)+dr*rng.uniform(0,.10);mid=p+dr*length*.41+v(0,length*.68,0);tip=p+dr*length*.83+v(0,length*.71,0)
        tone=rng.choice(["7A8856","9DA368","647E55","A7A877"]);w=rng.uniform(.005,.012)
        mesh.face([p-side*w,mid-side*w*.75,tip,mid],tone)
        mesh.face([p,mid,tip,mid+side*w*.65,p+side*w],tone)
    for k in range(6):
        a=rng.random()*math.tau;dr=v(math.cos(a),0,math.sin(a));p=v(x,y,z)+dr*.05;tip=p+dr*.22+v(0,size*1.62,0)
        mesh.tube([p,tip],[.0038,.002],"ACA96C",4)
        for j in range(5):
            t=.64+j*.065;base=p.lerp(tip,t);out=base+dr*(.055 if j%2 else -.036)+v(0,.047,0)
            mesh.tube([base,out],[.003,.0017],"968A59",4)
            mesh.tube([out-v(0,.012,0),out+v(0,.016,0)],[.008,.002],"BDAB72",4)

def nursewood(bark,trim,leaves,site):
    y=.095;length=site["depth"]*.91;r=.29
    axis=[v(.012,y,-length*.50),v(.02,y-.045,-.26),v(-.035,y-.01,length*.25),v(-.046,y+.07,length*.5)]
    bark.tube(axis,[r,r*.86,r*.76,r*.66],"F4E8D2",14,.81,fluting=.2)
    for i in range(10):
        a=i*math.tau/10;r0=.24
        start=v(r0*math.cos(a),y+r0*math.sin(a),-length*.48)
        end=start+v(math.cos(a)*.16,max(-.04,.12*math.sin(a)),-.17-(i%3)*.062)
        bark.tube([start,end],[.056,.008],"E5C99E",5,.64)
    for i in range(8):
        z=-.63+i*.171;side=-1 if i%3 else 1;h=.19+.035*math.sin(i)
        px=side*(.21+.038*math.sin(i*12))
        trim.tube([v(px,h,z),v(px+side*.082,h+.032,z)],[.028,.026],"C5B395",6)
        trim.tube([v(px+side*.082,h+.027,z),v(px+side*.082,h+.062,z),v(px+side*.082,h+.071,z)],[.054,.046,.022],"CEC6A5",10)
    fern(leaves,-.06,y+.19,.23,.24,311);fern(leaves,.31,-.02,-.71,.39,909)
    fescue(leaves,-.29,-.025,.77,.33,423)

def alder(bark,leaves,x,y,z,seed):
    rng=random.Random(seed)
    root=v(x,y,z);fork=root+v(.09,.97,.05);peak=root+v(-.10,2.17,-.22)
    bark.tube([root,fork,peak],[.12,.080,.029],"B8B7A0",11,fluting=.12)
    for k in range(9):
        a=k*2.39;dr=v(math.cos(a),0,math.sin(a));p=fork.lerp(peak,k/11)
        shoulder=p+dr*(.31+.19*(1-k/9))+v(0,.30,0);end=shoulder+dr*.27+v(0,.24,0)
        bark.tube([p,shoulder,end],[.044,.022,.009],"A0A495",7)
        for j in range(4):
            t=.24+j*.20;base=shoulder.lerp(end,t);side=v(-dr.z,0,dr.x)*(-1 if j%2 else 1)
            twig=base+side*.19+v(0,.085,0)
            bark.tube([base,twig],[.006,.003],"A3A28A",4)
            for l in range(4):
                h=base.lerp(twig,.31+.19*l);dv=(side*.68+dr*(.52 if l%2 else -.53)).normalized()
                vside=v(-dv.z,0,dv.x)*.049;tip=h+dv*.14+v(0,-.025,0);mid=h+dv*.067
                tone=rng.choice(["668354","72915E","97A268","70915A"])
                leaves.face([h,mid-vside*.77,mid-vside+dv*.016,tip,mid],tone)
                leaves.face([h,mid,tip,mid+vside*.75+dv*.026,mid+vside],tone)
    for k in range(9):
        t=(k+1)/11;p=root.lerp(fork,t);r=.12-.04*t;a=k*2.4
        pts=[p+v(math.cos(a+q)*(r+.007+(.011 if i==2 else 0)),q*.04,math.sin(a+q)*(r+.007)) for i,q in enumerate((-.51,-.11,.37,.45))]
        pts+= [p+v(math.cos(a+.3)*r,-.045,math.sin(a+.3)*r),p+v(math.cos(a-.3)*r,-.078,math.sin(a-.3)*r)]
        bark.face(pts,"D9D3B5")

def seep(stone,gravel,leaves,flow,rows):
    """A spring emerging under a shelf and running across a gravel fan into the lake."""
    bed=[]
    for row in rows:
        course=[]
        for i,(x,ground,z,stage) in enumerate(row):
            offset=abs(4-i)
            if offset==4: y=ground-.030
            elif offset==3: y=ground+.018
            elif offset==2: y=max(ground+.024,stage+.019)
            else: y=max(ground+.008,stage-.019-.011*(1-offset))
            course.append(v(x,y,z))
        bed.append(course)
    for i,(up,down) in enumerate(zip(bed,bed[1:])):
        for k in range(len(up)-1):
            for a,b,c in ((up[k],up[k+1],down[k+1]),(up[k],down[k+1],down[k])):
                if (b-a).cross(c-a).y<0:b,c=c,b
                gravel.face([a,b,c],"E2DECE",[(p.x/.76,p.z/.76) for p in (a,b,c)])
        for k in (3,4):
            surface=[v(up[k].x,rows[i][k][3],up[k].z),
                     v(up[k+1].x,rows[i][k+1][3],up[k+1].z),
                     v(down[k+1].x,rows[i+1][k+1][3],down[k+1].z),
                     v(down[k].x,rows[i+1][k][3],down[k].z)]
            if (surface[1]-surface[0]).cross(surface[2]-surface[0]).y<0:surface.reverse()
            flow.face(surface,"7EADA7" if k==3 else "82B1AA",smooth=True)
    # A fractured source ledge and two local deposits. The outfall has no sill.
    for i,k,w,h,d in ((0,4,.38,.18,.28),(2,7,.22,.14,.26),(4,7,.32,.17,.18),
                      (10,1,.30,.16,.23),(11,2,.15,.09,.17),(18,7,.22,.14,.27)):
        x,ground,z,_=rows[i][k]
        rocker(stone,x,ground+.10*h,z,w,h,d,i+133)
    # Fluvial sorting leaves the larger cobbles upstream and smaller pockets on the bars.
    rng=random.Random(144)
    for i in range(2,len(bed)-1):
        bar=2 if i<12 else 6
        for j in range(2+(i%3==0)):
            p=bed[i][bar].lerp(bed[i][bar+(-1 if bar==2 else 1)],rng.random())
            p=p.lerp(bed[i+1][bar],rng.random()*.65)
            size=rng.uniform(.034,.10)*(1-i/70)
            rocker(gravel,p.x,p.y,p.z,size*1.5,size*.70,size,i*23+j)
    for i,k,size in ((1,7,.34),(5,7,.23),(8,1,.20),(13,7,.21)):
        x,ground,z,_=rows[i][k]
        fescue(leaves,x,ground+.007,z,size,118+i)
    x,ground,z,_=rows[4][0]
    fern(leaves,x,ground-.014,z,.34,941)

def grove_floor(soil,leaf,wood,study,seed):
    rng=random.Random(seed)
    rings=[[v(*p) for p in ring] for ring in study["rings"]]
    for band,(inner,outer) in enumerate(zip(rings,rings[1:])):
        for k in range(len(inner)):
            j=(k+1)%len(inner)
            for points in [[inner[k],outer[j],outer[k]],[inner[k],inner[j],outer[j]]]:
                if band==0 and (points[0]-points[1]).length<.001:continue
                t=band/(len(rings)-2)
                fade=1 if t<.43 else max(.01,min(.99,(1-t)/.57))
                alpha=min(1,max(.004,fade*rng.uniform(.87,1.13)))
                soil.face(points,(*rgb("EEE8D9")[:3],alpha),[(p.x/.96,p.z/.96) for p in points])
    # Redwood bark sheds long, thin fibrous plates. Small-scale debris sits in the sheltered pockets.
    for j in range(36):
        p=rng.choice(rng.choice(rings[4:-2]))+v(0,.018,0)
        a=rng.random()*math.tau;d=v(math.cos(a),0,math.sin(a));n=v(-d.z,0,d.x)
        length=rng.uniform(.085,.35);w=rng.uniform(.014,.047)
        wood.face([p,p+d*length*.13+n*w,p+d*length*.74+n*w*.80+v(0,.034,0),p+d*length,p+d*length*.6-n*w*.7+v(0,.016,0)],"C0A57D",[(0,0),(0,.96),(.7,.85),(1,.55),(.6,.08)])
    for k in [2,11,22,27,33]:
        p=rings[8+k%5][k]
        if k%2:fern(leaf,p.x,p.y,p.z,.33+.035*(k%5),seed+k)
        else:fescue(leaf,p.x,p.y,p.z,.33,seed+k)
    # Each redwood sorrel leaf has three heart-shaped leaflets, just above the forest floor.
    for k in range(14):
        p=rings[rng.randrange(5,13)][rng.randrange(40)]
        for s in range(4):
            a=s*2.40+rng.uniform(-.2,.3);tip=p+v(math.cos(a)*.13,.08+rng.random()*.07,math.sin(a)*.13)
            leaf.tube([p,tip],[.0028,.0019],"728453",4)
            for j in range(3):
                b=a+j*math.tau/3;dr=v(math.cos(b),.09,math.sin(b));side=v(-dr.z,0,dr.x);u=.063
                leaf.face([tip,tip+dr*u*.63+side*u*.56,tip+dr*u+side*u*.28,tip+dr*u*.79,tip+dr*u-side*u*.30,tip+dr*u*.60-side*u*.52],"6C9054")
