"""Open working waterfront rooms, built in metres in local facade coordinates."""
import math
from fixtures import bench, chair, wheel, rack, motor

def beam(g,a,b,r,stock='frame'):
    g.tube(a,b,r,stock,6)

def awning(g,w,y,depth,stock):
    g.face([(-w/2,y,.01),(-w/2,y-.20,depth),(w/2,y-.20,depth),(w/2,y,.01)],stock)
    g.box(0,y-.235,depth,w,.09,.045,'trim')
    for k in (-1,1):beam(g,(k*(w/2-.17),y-.69,0),(k*(w/2-.17),y-.21,depth-.05),.027,'rim')

def panel(g,x,y,z,w,h,stock='glass'):
    g.box(x,y,z,w,h,.072,'frame')
    g.box(x,y,z+.041,w-.085,h-.085,.018,stock)
    g.box(x,y,z+.066,.037,h-.09,.034,'rim')
    g.box(x,y-.13*h,z+.064,w-.08,.028,.035,'rim')
    g.box(x,y-h/2-.01,z+.055,w+.085,.07,.19,'wood')

def sawroof(g,w,h,d,count):
    for i in range(count):
        a=-w/2+i*w/count;b=a+w/count;peak=h+.70
        g.face([(a,h,.20),(b,peak,.20),(b,peak,-d-.14),(a,h,-d-.14)],'pale')
        g.face([(b,peak,.2),(b,h,.2),(b,h,-d-.14),(b,peak,-d-.14)],'glass')
        g.face([(a,h,.2),(b,h,.2),(b,peak,.2)],'glass')
        g.line([(a,h,.22),(b,peak,.22),(b,h,.22)],.045,'wood')
        for j in range(6):
            z=.19-j*(d+.32)/5
            beam(g,(b,h,z),(b,peak,z),.025,'rim')
        for j in range(1,4):
            x=a+j*w/count/4
            beam(g,(x,h,.221),(x,h+.7*j/4,.221),.017,'rim')

def arc(g,x0,y0,z,rx,ry,stock='trim',thick=.05):
    g.line([(x0+rx*math.cos(math.pi*j/30),y0+ry*math.sin(math.pi*j/30),z) for j in range(31)],thick,stock)

def general(g,district,number,w,h,depth):
    half=w/2
    g.box(0,.09,-depth*.5,w,.18,depth,'floor')
    g.box(0,h/2,-depth,w,h,.13,'wall')
    for s in (-1,1):
        g.box(s*(half-.05),h/2,-depth/2,.10,h,depth,'wall')
        g.box(s*(half-.12),h/2,0,.22,h,.22,'frame')
    g.box(0,h-.12,0,w,.25,.25,'frame')
    # Clear center entry and real interior. Only the side bays are glazed.
    for s in (-1,1):
        x=s*w*.371
        g.box(x,.43,.008,w*.234,.69,.13,'wall')
        panel(g,x,1.36,.01,w*.234,1.14)
        g.box(x,2.12,.006,w*.234,.31,.11,'wall')
    g.box(0,.15,.03,1.69,.10,.29,'rim')
    for s in (-1,1):
        g.box(s*(half-.06),.32,.10,.31,.58,.30,'stone')
    # Narrow wall worktop and lit back windows show depth through the opening.
    g.box(0,.91,-depth+.44,w-.64,.09,.58,'wood')
    for s in (-1,1):
        g.box(s*(half-.43),.53,-depth+.44,.12,.72,.46,'frame')
        panel(g,s*w*.27,1.80,-depth+.085,w*.28,.73,'pale')
        g.box(s*w*.27,2.29,-depth+.18,w*.27,.058,.16,'light')
    for j in range(1,6):
        x=-half+j*w/6
        g.box(x,h-.17,-depth/2,.076,.20,depth,'wood')

def home(g,n,w,h,d):
    half=w/2
    if n in (2,5,9):
        u={2:2.2,5:2.7,9:2.5}[n]
        g.box(0,h+u/2,-d/2,w-.18,u,d-.12,'wall')
        for j in range(13):
            g.box(0,h+.12+j*u/13,-.03,w-.15,.032,.12,'rim')
        for x in (-w*.30,0,w*.30):
            if n!=9:
                g.box(x,h+.99,.19,1.62,1.85,.49,'wall')
                panel(g,x,h+1.01,.46,1.36,1.46,'glass')
                for side in (-1,1):g.box(x+side*.82,h+1.02,.20,.046,1.39,.47,'glass')
                g.box(x,h+1.98,.19,1.82,.11,.68,'trim')
            else:panel(g,x,h+1.20,.05,1.47,1.54)
        g.box(0,h+u+.07,-d/2,w+.27,.13,d+.28,'trim')
        if n==9:
            for i in range(12):
                y=.21+i*.184;x=-4.02+i*.215
                g.box(x,y,.46,.29,.052,.73,'frame')
            for x in [-4.02,-2.83,-1.64]:beam(g,(x,.21+(x+4.02)*.85,.8),(x,1.1+(x+4.02)*.85,.8),.027)
            beam(g,(-4.02,1.10,.8),(-1.64,3.13,.8),.037,'trim')
            for j in range(8):g.box(-2.6+j*.60,h+1.72-.14*math.sin(j*.44),.69,.27,.42,.026,'cloth' if j%2 else 'pale')
    elif n==3:
        sawroof(g,w,h,d,2);wheel(g,-1.65,2.04,-1.19,.78);motor(g,-1.54,.68,-1.19)
        for x in [-2.86,-.54]:g.box(x,1.27,-1.19,.14,2.2,.21,'trim')
        for j in range(9):g.box(1.72,.20,.007+j*.13,.83,.029,.059,'iron')
    elif n==4:
        g.box(0,h+.1,-d/2,w+.23,.20,d+.32,'iron');awning(g,w*.65,2.62,.89,'frame')
        g.box(-1.93,1.55,.30,1.60,1.3,.18,'iron');g.box(-1.93,1.34,.41,1.18,.42,.04,'accent')
        g.box(-1.93,1.10,.53,1.40,.06,.38,'trim')
        for x in (-.44,.44):g.box(x,.96,-2.2,.76,.19,.52,'rim')
    elif n==6:
        sawroof(g,w,h,d,1);beam(g,(1.6,1.0,-.16),(1.6,4.08,-.16),.10,'wood')
        beam(g,(1.6,3.95,-.12),(1.6,3.95,1.12),.08,'wood')
        wheel(g,1.6,3.63,.98,.22);g.line([(1.63,3.6,1.04),(1.63,1.02,1.04)],.018,'cloth')
        g.face([(-2.5,1.1,-1.83),(-.7,3.35,-1.83),(-.72,.98,-1.83)],'cloth')
    elif n==7:
        g.box(0,h+.04,-d/2,w+.32,.09,d+.4,'trim')
        for j in range(6):
            z=.45-j*(d+.45)/5;arc(g,0,h,z,half,.86,'trim')
            for x in (-half,half):g.box(x,h/2,z,.083,h,.085,'trim')
        for j in range(12):
            a=j*math.pi/12;b=(j+1)*math.pi/12
            g.face([(half*math.cos(a),h+.86*math.sin(a),.44),(half*math.cos(b),h+.86*math.sin(b),.44),(half*math.cos(b),h+.86*math.sin(b),-d),(half*math.cos(a),h+.86*math.sin(a),-d)],'glass')
    else:
        g.box(0,h+.06,-d/2,w+.31,.15,d+.32,'iron');awning(g,w-.2,2.64,.91,'accent')
        bench(g,-1.97,1.01,-1.02,2.05,.48)
        for x in (-2.67,-1.76,-1.08):
            g.tube((x,.95,-.72),(x,1.09,-.72),.19,'pale',16,.22)
            g.tube((x,.04,.66),(x,.66,.66),.061,'frame')
            g.tube((x,.65,.66),(x,.73,.66),.215,'wood',16)
    if n in (2,5):awning(g,w-.20,2.66,1.04,'trim')

def after_hours(g,n,w,h,d):
    half=w/2
    if n in (2,6):
        # Stepped elliptical roof with a distinct offset record label and tonearm.
        for y,rad,stock in [(h,.48,'trim'),(h+.13,.50,'frame'),(h+.27,.45,'pale')]:
            g.tube((0,y,-d*.49),(0,y+.09,-d*.49),w*rad,stock,52)
        g.tube((0,h+.35,-d*.49),(0,h+.39,-d*.49),w*.14,'accent',32)
        if n==2:
            for j in range(3):g.ring(0,h+.379,-d*.49,w*(.27+j*.055),.017,'iron','y',48)
            g.line([(2.4,h+.48,-1.6),(1.9,h+.54,-1.28),(1.28,h+.50,-1.1)],.062,'rim')
        else:
            for j in range(5):arc(g,0,.9,-d+.27+j*.065,2.1-j*.27,1.76-j*.22,'wood',.062)
    elif n==3:
        g.box(0,h,-d/2,w+.27,.15,d+.26,'trim')
        for i in range(12):
            x=(i/12-.5)*w+w/24
            g.face([(x-w/24,2.67,0),(x-w/24,2.36,1.12),(x+w/24,2.36,1.12),(x+w/24,2.67,0)],'pale' if i%2==0 else 'accent')
        for i in range(7):g.box(-1.95,1.94+i*.073,-.1,1.80,.058,.11,'wood')
        bench(g,-2.04,1.03,-.14,2.12,.48)
    elif n==4:
        g.box(0,h+.10,-d/2,w+.25,.21,d+.22,'frame')
        for s in (-1,1):
            g.ring(s*w*.27,h+.30,-.05,.60,.11,'trim')
            g.ring(s*w*.27,h+.30,-.03,.31,.072,'pale')
        for j,stock in enumerate(['accent','pale','rim']):
            g.line([(-half,2.55+j*.115,.23),(-half*.6,2.55+j*.115,.23),(0,2.94+j*.12,.23),(half,2.94+j*.12,.23)],.044,stock)
    elif n==5:
        sawroof(g,w,h,d,2);rack(g,-1.80,1.76,-1.65,1.37)
        for i in range(5):g.box(1.7+i*.12,1.54,-1.49,.044,1.57,.80,'pale' if i%2 else 'accent')
    elif n==7:
        g.box(0,h,-d/2,w+.26,.13,d+.25,'frame');awning(g,w-.30,2.63,1.25,'wood')
        for x in (-2.1,1.9):chair(g,x,-1.03)
        for j in range(5):g.ring(-1.9+j*.73,2.17,-d+.23,.20,.048,'accent')
    elif n==8:
        sawroof(g,w,h,d,1)
        for j in range(7):
            x=-2.55+j*.74;g.box(x,1.26,-d+.38,.58,.6,.055,'accent' if j%3==0 else 'pale')
            g.tube((x,1.40,-d+.40),(x,1.40,-d+.46),.22,'iron',22)
    else:
        sawroof(g,w,h,d,1)
        for x in (-2.3,2.3):beam(g,(x,2.61,-.42),(x*.52,.28,-.42),.064,'frame')
        for j in range(4):g.line([(-2,1.15+j*.23,-d+.25),(1.8,1.15+j*.23,-d+.25)],.036,'wood')

def fieldnotes(g,n,w,h,d):
    sawroof(g,w,h,d, {2:3,3:2,4:1,5:2,6:3,7:1,8:1,9:2}[n])
    for x in (-w/2+.29,w/2-.29):
        for j in range(4):
            g.box(x+j*.042,h*.41,.094,.019,h*.65,.023,'pale')
    if n in (4,8):
        awning(g,w*.72,2.62,1.08,'wood')
        for k in (-1,1):
            g.box(k*1.56,1.07,.08,1.12,.09,.54,'wood')
            beam(g,(k*1.62,.68,0),(k*1.62,1.03,.36),.024,'trim')
        rack(g,-1.66,1.94,-d+.71,1.29)
    elif n in (5,7):
        for k in (-1,1):
            for j in range(4):g.box(k*w*.33,.57+j*.46,-d+.48,w*.26,.046,.4,'wood')
            for j in range(11):
                g.box(k*w*.33-.80+j*.15,.82,-d+.47,.11,.37+(j%3)*.04,.26,'accent' if j%4==0 else 'cloth')
    elif n==3:
        rack(g,-1.41,2.02,-d+.74,2.04)
        for j in range(12):g.box(1.6,.24,-2.01+j*.089,1.12,.032,.037,'rim')
    elif n==6:
        rack(g,-1.59,1.94,-d+.64,1.72)
        for j in range(4):g.tube((1.57,1.05+j*.16,-d+.40),(2.24,1.05+j*.16,-d+.40),.075,'accent' if j%2 else 'frame',16)
    elif n==9:
        for k in (-1,1):
            for j in range(12):g.ring(k*w*.46,2.79-j*.183,.27,.086,.013,'trim','z' if j%2 else 'y',12)
            g.box(k*w*.46,.21,.29,.62,.28,.51,'stone')
    else:
        for j in range(4):
            g.box(-2.48+j*1.43,1.68,-d+.19,1.06,.75,.04,'paper')
            g.box(-2.48+j*1.43,1.48,-d+.22,.70,.13,.016,'accent')
