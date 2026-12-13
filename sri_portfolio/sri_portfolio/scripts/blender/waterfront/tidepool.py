"""An anchored navigation buoy, a saltmarsh apron and a drying cormorant at the end of Lantern Row."""
from math import cos,sin,pi,tau
from random import Random

def hull(g,rings,stock,sides=24):
    rows=[[(x+rx*cos(i*tau/sides),y,z+rz*sin(i*tau/sides)) for i in range(sides)] for x,y,z,rx,rz in rings]
    g.face(rows[0],stock)
    for lower,upper in zip(rows,rows[1:]):
        for i in range(sides):
            k=(i+1)%sides
            g.face([lower[k],lower[i],upper[i],upper[k]],stock)
    g.face(list(reversed(rows[-1])),stock)

def bell_buoy(g):
    hull(g,[(0,-.46,0,.21,.21),(0,-.34,0,.76,.76),(0,-.06,0,.94,.94),(0,.22,0,.88,.88),(0,.42,0,.65,.65)],'wood',32)
    for y,r,st in [(.08,.92,'iron'),(.24,.86,'pale'),(.40,.68,'trim')]:
        g.tube((0,y-.034,0),(0,y+.034,0),r,st,32,r*.98)
    for i in range(4):
        a=tau*i/4+pi/4; cs,sn=cos(a),sin(a)
        g.tube((.57*cs,.40,.57*sn),(.28*cs,1.64,.28*sn),.045,'rim',7)
        g.tube((.57*cs,.43,.57*sn),(.27*sn,1.51,-.27*cs),.017,'iron',6)
    g.ring(0,1.62,0,.28,.030,'rim','y',23)
    g.ring(0,.72,0,.50,.023,'frame','y',28)
    hull(g,[(0,.85,0,.226,.226),(0,.89,0,.222,.222),(0,.99,0,.16,.16),(0,1.22,0,.13,.13),(0,1.27,0,.05,.05)],'trim')
    g.tube((0,1.26,0),(0,1.60,0),.031,'rim',8)
    g.tube((0,.80,0),(0,.94,0),.043,'iron',12,.025)
    g.tube((0,1.62,0),(0,1.70,0),.24,'frame',24)
    hull(g,[(0,1.70,0,.145,.145),(0,1.89,0,.143,.143),(0,1.92,0,.111,.111)],'light',20)
    g.tube((0,1.92,0),(0,1.976,0),.163,'iron',24,.053)
    for j in range(6):
        a=tau*j/6;g.tube((.15*cos(a),1.69,.15*sin(a)),(.15*cos(a),1.93,.15*sin(a)),.009,'rim',6)

def marsh(g):
    rng=Random(415)
    levels=[(0,.67),(.34,.56),(.59,.34),(.82,.13),(1,-.21),(1.14,-.51)]
    sides=30; contour=[1+.065*sin(3*tau*i/sides)+.047*sin(7*tau*i/sides) for i in range(sides)]
    def point(i,r,y):
        a=tau*i/sides;return (3.15*r*contour[i]*cos(a),y+.035*r*sin(4*a),2.1*r*contour[i]*sin(a))
    for j,((r,y),(r2,y2)) in enumerate(zip(levels,levels[1:])):
        for i in range(sides):
            k=(i+1)%sides
            if r==0:g.face([point(i,r,y),point(k,r2,y2),point(i,r2,y2)],'ground')
            else:g.face([point(i,r,y),point(k,r,y),point(k,r2,y2),point(i,r2,y2)],'stone' if j>2 else 'ground')
    for _ in range(126):
        a=rng.random()*tau;r=.78*rng.random()**.58
        i=next(i for i in range(len(levels)-1) if levels[i][0]<=r<=levels[i+1][0])
        (ra,ya),(rb,yb)=levels[i:i+2]
        y=ya+(yb-ya)*(r-ra)/(rb-ra)-.048
        x=3.15*r*cos(a)*(1+.065*sin(3*a)+.047*sin(7*a));z=2.1*r*sin(a)*(1+.065*sin(3*a)+.047*sin(7*a))
        for j in range(rng.randrange(5,8)):
            t=rng.random()*tau;l=rng.uniform(.12,.36);dx=cos(t)*l;dz=sin(t)*l;h=rng.uniform(.16,.43)
            if r>.30 and rng.random()<.74:
                for k in range(4):
                    t0=k/4;t1=(k+1)/4
                    g.tube((x+dx*t0,y+h*t0,z+dz*t0),(x+dx*t1,y+h*t1,z+dz*t1),.019-.005*t0,'green' if k<3 or j%3 else 'cloth',6,.020-.006*t1)
                g.tube((x+.58*dx,y+h*.58,z+.58*dz),(x+1.02*dx,y+h*.82,z+.36*dz),.012,'green',6,.008)
                g.tube((x+.39*dx,y+h*.39,z+.39*dz),(x+.13*dx,y+h*.64,z+.73*dz),.014,'green',6,.009)
            else:
                base=(x+.008*cos(t),y,z+.008*sin(t));bend=(x+dx*.39,y+h*.74,z+dz*.39)
                g.face([base,(x+.029*cos(t),y,z+.029*sin(t)),bend], 'green')
                g.face([base,bend,(x+dx,y+h,z+dz)],'cloth')
    for _ in range(21):
        a=rng.random()*tau;r=rng.uniform(.8,.96);x=3.13*r*cos(a);z=2.10*r*sin(a);sz=rng.uniform(.052,.14)
        hull(g,[(x,-.07,z,sz*.77,sz),(x,.06,z,sz,sz*.82),(x-.018,.10,z,sz*.39,sz*.45)],'stone',7)

def leaf(g,a,b,w,finish,curve=.025):
    dx,dy,dz=(b[k]-a[k] for k in range(3));length=max(.0001,(dx*dx+dz*dz)**.5)
    px,pz=-dz/length*w,dx/length*w
    mid=(a[0]+dx*.56,a[1]+dy*.56+curve,a[2]+dz*.56)
    left=(mid[0]+px,mid[1]-.013,mid[2]+pz);right=(mid[0]-px,mid[1]-.013,mid[2]-pz)
    for tri in [[a,left,mid],[left,b,mid],[b,right,mid],[right,a,mid]]:
        g.face(tri,finish);g.face(list(reversed(tri)),finish)

def bird(g):
    g.tube((0,-.85,0),(0,1.61,0),.148,'wood',18,.123)
    for y in (.11,.25,1.54):g.tube((0,y,0),(0,y+.040,0),.143 if y<1 else .129,'iron',18)
    for s in (-1,1):
        x=.041*s;g.tube((x,1.62,.01),(x,1.74,-.01),.013,'iron',8)
        for j in (-1,0,1):g.line([(x,1.625,.014),(x+j*.029,1.627,.074),(x+j*.045,1.619,.117)],.007,'rim',6)
    hull(g,[(0,1.68,-.036,.045,.08),(0,1.77,-.023,.103,.179),(0,1.92,-.014,.118,.202),(0,2.04,.021,.095,.156),(0,2.10,.068,.046,.079)],'frame',18)
    for s in (-1,1):
        shoulder=(s*.079,1.99,.014);elbow=(s*.27,2.073,-.055);wrist=(s*.49,2.043,-.102)
        g.line([shoulder,elbow,wrist],.035,'frame',10)
        for j in range(7):
            t=j/6;root=(s*(.10+t*.30),2.015+.048*sin(t*pi),-.014-.07*t)
            tip=(s*(.22+t*.31),1.954+.049*sin(t*pi),-.188-.091*t)
            leaf(g,root,tip,.045,'frame' if j%3 else 'glass')
        for j in range(6):
            t=j/5;root=(s*(.32+.16*t),2.061-.028*t,-.095)
            tip=(s*(.53+.14*t),1.910+.075*t,-.33+.205*t)
            leaf(g,root,tip,.029,'iron' if j%2 else 'frame')
        for j in range(4):leaf(g,(s*(.045+j*.012),1.803,-.087),(s*(.031+j*.015),1.65,-.39+j*.023),.024,'iron')
    hull(g,[(0,2.04,.074,.058,.073),(0,2.126,.119,.043,.058),(.005,2.19,.098,.036,.054),(.022,2.27,.104,.039,.050),(.041,2.31,.143,.045,.055)],'frame',14)
    hull(g,[(.043,2.285,.153,.042,.056),(.046,2.325,.160,.056,.076),(.047,2.36,.162,.052,.071),(.044,2.394,.162,.019,.034)],'iron',14)
    g.tube((.052,2.334,.209),(.075,2.328,.327),.023,'trim',10,.008);g.tube((.075,2.328,.327),(.078,2.307,.331),.009,'iron',8,.004)
    for s in (-1,1):g.tube((.046+s*.047,2.347,.177),(.046+s*.057,2.347,.177),.010,'rim',10)
