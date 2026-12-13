"""Working details, transport fittings and equipment in human-scale rooms."""
import math

def bench(g,x,y,z,w=1.7,d=.62):
    g.box(x,y,z,w,.065,d,'wood')
    for a in (-1,1):
        for b in (-1,1):g.box(x+a*(w/2-.09),y/2,z+b*(d/2-.08),.06,y,.06,'frame')

def wheel(g,x,y,z,r,finish='trim'):
    g.ring(x,y,z,r,.042,finish)
    for i in range(8):
        a=i*math.pi/4;g.tube((x,y,z),(x+r*.95*math.cos(a),y+r*.95*math.sin(a),z),.025,finish,6)
    g.tube((x,y,z-.09),(x,y,z+.09),.095,'iron')

def tray(g,x,y,z,w=.85,d=.49):
    g.box(x,y,z,w,.025,d,'pale')
    for k in (-1,1):
        g.box(x,y+.04,z+k*d/2,w,.076,.025,'rim');g.box(x+k*w/2,y+.04,z,.025,.076,d,'rim')

def rack(g,x,y,z,w=1.35):
    for k in (-1,1):g.box(x+k*w/2,y/2,z,.045,y,.045,'frame')
    g.tube((x-w/2,y,z),(x+w/2,y,z),.034,'trim')
    for j in range(6):
        xx=x-w*.39+j*w*.15
        g.box(xx,y-.26-.03*(j%2),z+.02,.16,.4,.019,'paper' if j%3 else 'accent')
        g.box(xx,y-.035,z+.04,.024,.09,.03,'wood')

def chair(g,x,z,height=.50):
    g.box(x,height,z,.44,.045,.42,'wood');g.box(x,height+.29,z-.185,.44,.25,.042,'wood')
    for a in (-.16,.16):
        for b in (-.15,.15):g.tube((x+a*1.2,.03,z+b*1.2),(x+a,height,z+b),.023,'frame',8)

def motor(g,x,y,z):
    g.tube((x-.29,y,z),(x+.29,y,z),.19,'iron',18)
    for j in range(7):g.tube((x-.2+j*.064,y,z),(x-.19+j*.064,y,z),.21,'frame',18)
    g.box(x,y-.18,z,.56,.065,.38,'trim')

def home(g,n):
    if n==18: # A spare cable-car body being refitted at the winding house.
        g.box(0,.22,0,2.7,.17,1.05,'wood');g.box(0,1.70,0,2.85,.12,1.16,'trim');g.box(0,1.83,0,1.87,.14,.68,'pale')
        for x in [-1.2,-.63,0,.63,1.2]:
            for z in [-.48,.48]:g.box(x,.98,z,.045,1.4,.045,'rim')
        for z in (-.37,.37):g.box(0,.57,z,2.2,.12,.25,'wood')
    elif n==19:
        for x in (-.48,.48):
            for z in (-.30,.30):wheel(g,x,.35,z,.32)
        g.box(0,.37,0,1.5,.16,.4,'frame');g.box(0,.19,0,.14,.3,.16,'trim')
    elif n==20:
        bench(g,0,.75,0);g.box(0,.91,0,1.02,.23,.39,'iron')
        g.line([(-.27,.97,.06),(-.27,1.36,.24),(-.10,1.36,.24)],.035,'trim')
        wheel(g,.29,1.10,.15,.12);g.line([(.50,1.0,.08),(.55,1.58,.08),(.69,1.58,.08),(.69,1.32,.08)],.014,'rim')
    elif n==21: boat(g,3.0,1.1,True)
    elif n==22:
        bench(g,0,.75,0);g.tube((-.37,.97,0),(.37,.97,0),.135,'accent',16)
        for x in (-.31,.31):g.tube((x,.97,0),(x+.025,.97,0),.144,'trim',16)
        g.box(.45,1.22,0,.06,.91,.06,'frame');wheel(g,.44,1.63,.03,.17)
    elif n==23:
        bench(g,0,.76,0);g.box(.24,1.27,-.13,.055,1.02,.07,'frame')
        g.box(.06,1.66,-.05,.47,.1,.18,'iron');g.box(-.11,1.52,0,.29,.24,.24,'frame')
        g.tube((-.11,1.30,0),(-.11,1.42,0),.086,'iron');g.box(-.11,.815,0,.56,.035,.42,'paper')
        for x in (-.35,.13):g.box(x,.843,0,.02,.018,.40,'trim')
        for y in (1.35,1.38,1.405):g.tube((-.11,y,0),(-.11,y+.009,0),.098,'trim',26)
        for j in range(9):g.box(-.23+j*.029,1.52,.126,.014,.105,.007,'iron')
        g.tube((.243,1.34,-.10),(.31,1.34,-.10),.071,'wood',18)
        g.line([(.15,1.61,-.1),(.32,1.67,-.18),(.43,1.16,-.20),(.46,.8,-.19)],.012,'iron')
        tray(g,-.61,.805,.04,.29,.32)
        for k in range(3):g.box(-.57,.829+k*.006,.05,.19,.007,.23,'pale')
        for k in range(7):g.box(-.31+k*.06,.78,.314,.032,.012,.005,'iron')
    elif n==35:
        g.box(0,1.19,0,.34,.22,.045,'accent')
        for x in (-.13,.13):g.tube((x,1.19,.019),(x,1.19,.032),.016,'trim')
        g.tube((.30,1.15,0),(.30,1.15,.054),.078,'pale');g.tube((.30,1.15,.052),(.30,1.15,.075),.044,'iron')
    elif n==36:
        g.box(0,1.42,0,.14,.29,.064,'trim');g.line([(0,1.48,.02),(0,1.57,.18),(0,1.58,.27)],.029,'trim')
        g.tube((0,1.29,.28),(0,1.50,.28),.086,'light',18,.105);g.tube((0,1.5,.28),(0,1.59,.28),.15,'trim',18,.055)
    elif n==37:
        g.box(0,.83,0,.14,1.57,.06,'pale')
        for i in range(19):g.box(-.025,.14+.075*i,.036,.08 if i%3==0 else .045,.012,.011,'iron')
    elif n==38:
        g.box(0,.52,0,.91,.26,.26,'wood')
        for i in range(13):
            x=(i-6)*.063;h=.88+.12*math.sin(i*34)
            g.line([(x,.63,0),(x+.04,.73,0),(x+.11,h,0)],.012,'green')
            g.tube((x+.05,.76,0),(x-.05,h-.04,.02),.023,'green',6,.004)
    elif n==39:
        rack(g,0,1.56,0);g.box(0,1.08,.055,.46,.71,.029,'cloth')
        g.box(0,1.46,.06,.27,.21,.024,'cloth')
    else:
        bench(g,0,.49,0,1.75,.47)
        for i in range(3):g.box(0,.65+i*.11,-.19,1.74,.08,.045,'wood')
        for x in (-.79,.79):g.line([(x,.48,-.17),(x,.77,-.17),(x,.77,.19),(x,.52,.19)],.027,'trim')

def boat(g,length,width,cabin=False):
    rings=[]
    for t in range(13):
        k=t/12;x=(k-.5)*length;beam=width*(.10+.90*math.sin(k*math.pi)**.62)/2
        sheer=.30+.18*abs(2*k-1)**2
        rings.append([(x,.17+sheer,beam),(x,.22,beam*.72),(x,.10,0),(x,.22,-beam*.72),(x,.17+sheer,-beam)])
    for a,b in zip(rings,rings[1:]):
        for j in range(4):g.face([a[j],b[j],b[j+1],a[j+1]],'trim' if j in (0,3) else 'frame')
        g.face([a[0],a[4],b[4],b[0]],'wood')
    for edge in (0,4):g.line([r[edge] for r in rings],.032,'rim')
    if cabin:
        g.box(-length*.08,.65,0,length*.36,.32,width*.6,'glass');g.box(-length*.08,.84,0,length*.40,.055,width*.77,'pale')

def after_hours(g,n):
    if n==18:
        bench(g,0,.70,0)
        for x in (-.27,.27):
            g.box(x,.88,.015,.18,.12,.39,'accent');g.box(x,1.01,-.058,.18,.26,.19,'cloth')
            for z in (-.13,.14):
                for side in (-1,1):g.tube((x+side*.093,.793,z),(x+side*.124,.793,z),.052,'rim',12)
            for j in range(4):g.box(x,1.08-j*.043,.045+j*.022,.138,.015,.018,'pale')
    elif n==19:
        bench(g,0,.81,0);g.box(0,.893,0,1.4,.12,.54,'frame')
        for x in (-.44,.44):
            g.tube((x,.95,0),(x,.97,0),.208,'iron',30);g.tube((x,.970,0),(x,.976,0),.064,'accent',18)
            if x>0:g.line([(x+.23,.97,-.16),(x+.25,1.01,-.08),(x+.14,1.006,.04)],.012,'rim')
        for i in range(6):g.box(-.10+.04*i,.959,.09,.02,.016,.13,'pale')
        for x in (-.44,.44):
            for r in (.19,.16,.131,.103):g.ring(x,.977,0,r,.0025,'rim',axis='y',segments=42)
            if x>0:
                for off in (-.015,.015):g.box(x+.16+off,1.001,.06,.021,.015,.042,'pale')
            for dx in (-.20,.19):g.tube((x+dx,.957,.19),(x+dx,.968,.19),.018,'trim',12)
        for i in range(5):
            g.tube((-.10+i*.048,.96,-.08),(-.10+i*.048,.997,-.08),.018,'rim',12)
        for j in range(8):g.box(-.15+j*.043,.902,.274,.024,.008,.006,'accent')
        g.box(.07,.95,-.236,.52,.025,.06,'wood')
        for x in (-.05,.24):g.line([(x,.953,-.23),(x,1.14,-.255),(x,.955,-.34)],.012,'rim')
        g.box(.09,1.025,-.19,.40,.022,.037,'wood')
    elif n==20:
        bench(g,0,.72,0);g.box(0,.99,0,.54,.45,.31,'frame')
        for x in (-.27,.26):wheel(g,x,1.36,.04,.225,'iron')
        g.tube((-.42,.98,0),(-.26,.98,0),.1,'rim')
    elif n==21:
        boat(g,2.85,.69)
        for x in (-.75,0,.7):g.box(x,.49,0,.14,.043,.51,'pale')
        for x in (-.66,.05):g.line([(x,.5,.24),(x,.68,.48),(x+.1,.68,.5)],.023,'rim')
    elif n==22:
        g.box(0,.39,0,.84,.65,.49,'frame')
        for x in (-.41,.41):
            for z in (-.24,.24):g.box(x,.39,z,.04,.65,.04,'rim')
        for z in (-.25,.25):g.box(0,.59,z,.84,.024,.014,'rim')
        for x in (-.29,.29):
            g.box(x,.40,.26,.064,.12,.024,'pale');wheel(g,x,.068,0,.06,'iron')
    elif n==23:
        g.box(0,.86,0,.70,1.30,.45,'wood')
        for y,r in [(1.19,.10),(.71,.24)]:
            g.tube((0,y,.226),(0,y,.244),r,'iron',28);g.ring(0,y,.25,r*.85,.014,'frame')
        for x in (-.27,.27):g.line([(x,.24,0),(x,.11,0),(x,.11,.28)],.029,'frame')
    elif n==35:
        for x in (-.65,.65):g.box(x,.45,0,.062,.86,.065,'frame')
        for y,h,t in [(.35,.16,'wood'),(.83,.12,'wood'),(.93,.041,'accent')]:g.box(0,y,0,1.53,h,.12,t)
    elif n==36:
        g.box(0,1.13,0,.18,.52,.047,'frame')
        for i in range(5):g.ring(.03,1.01,.064+i*.023,.19+.007*i,.014,'iron')
        g.line([(.15,1.05,.14),(.28,.67,.13),(.32,.52,.14)],.018,'iron')
    elif n==37:
        bench(g,0,.79,0);g.box(0,.88,0,.43,.13,.18,'frame')
        g.line([(-.14,.95,0),(.03,1.08,0),(.21,1.09,0)],.033,'trim')
        wheel(g,-.08,.96,.11,.07,'accent')
    elif n==38:
        g.box(0,.65,-.19,1.19,1.24,.045,'accent')
        for i in range(4):g.box(-.59+.39*i,.65,0,.036,1.24,.40,'wood')
        for i in range(5):g.box(0,.04+i*.30,0,1.2,.031,.40,'wood')
        for i in range(6):
            x=-.38+.39*(i%3);y=.18+.3*(i//3)
            g.tube((x,y,-.08),(x,y,.10),.09,'rim' if i%2 else 'frame',16)
    elif n==39:
        g.tube((0,1.28,-.15),(0,1.28,.18),.16,'iron',18)
        g.tube((0,1.28,.18),(0,1.28,.2),.14,'light',18)
        for s in (-1,1):
            g.face([(s*.14,1.14,.19),(s*.14,1.42,.19),(s*.24,1.45,.38),(s*.24,1.11,.38)],'frame')
            g.face([(-.14,1.28+s*.14,.19),(.14,1.28+s*.14,.19),(.20,1.28+s*.22,.37),(-.20,1.28+s*.22,.37)],'frame')
        g.line([(-.2,1.29,0),(-.2,1.02,0),(.2,1.02,0),(.2,1.29,0)],.024,'trim')
        g.box(0,.52,0,.065,1.03,.065,'frame')
    else:
        for i,t in enumerate(['pale','frame','pale','frame','accent']):
            r=.59-i*.107;g.tube((0,.85,i*.015),(0,.85,(i+1)*.015),r,t,36)

def fieldnotes(g,n):
    if n==18:
        g.tube((0,.13,0),(0,.87,0),.48,'rim',32,.61);g.tube((0,.874,0),(0,.884,0),.573,'glass',32)
        for x in (-.24,.24):g.box(x,1.01,0,.038,.034,.42,'wood')
        for z in (-.2,.2):g.box(0,1.01,z,.49,.034,.038,'wood')
        g.box(0,1.005,0,.445,.012,.37,'cloth')
    elif n==19:
        g.box(0,.60,0,.89,1.05,.59,'pale');g.box(0,1.16,0,.95,.12,.63,'frame')
        g.box(.08,1.25,-.12,.69,.06,.40,'frame');g.box(-.57,.82,0,.32,.045,.51,'trim')
        g.box(-.57,.856,0,.25,.023,.43,'paper')
        for x in (-.20,.18):g.tube((x,.47,.298),(x,.47,.314),.126,'accent',20)
        g.box(.26,1.235,.18,.14,.024,.10,'glass')
        g.box(0,.25,.305,.85,.18,.022,'frame')
        for x in (-.38,.38):
            for z in (-.22,.22):
                g.box(x,.10,z,.085,.08,.075,'iron')
                g.tube((x-.031,.052,z),(x+.031,.052,z),.047,'iron',14)
        for y in (.43,.69,.99):
            g.box(0,y,.314,.83,.015,.014,'rim')
        g.box(.12,.89,.321,.22,.028,.035,'iron')
        for i in range(15):g.box(-.37+i*.028,.79,.314,.014,.095,.016,'iron')
        for j in range(4):g.box(.22+j*.03,1.239,.269,.020,.014,.022,'accent')
        for z in (-.214,.214):
            g.box(-.58,.853,z,.35,.085,.016,'frame')
            g.line([(-.43,.63,z),(-.65,.81,z)],.012,'iron')
        g.box(-.448,.885,0,.011,.08,.41,'iron')
    elif n==20:
        bench(g,0,.79,0);g.box(0,.87,0,.92,.086,.46,'rim')
        g.box(0,1.02,-.1,.85,.25,.03,'glass')
        g.line([(-.39,.92,-.05),(.16,1.23,-.05),(.42,1.27,-.05)],.032,'trim')
        g.box(0,.926,.075,.66,.025,.19,'paper')
    elif n==21:
        bench(g,0,.77,0);g.box(0,.84,0,.72,.05,.42,'wood')
        for x in (-.30,.30):g.box(x,1.06,0,.036,.43,.037,'wood')
        g.box(0,1.27,0,.68,.034,.044,'wood')
        for x in (-.17,-.04,.12,.22):g.tube((x,.85,0),(x,1.27,0),.006,'cloth',6)
        for i in range(4):g.box(0,.87+.013*i,.08,.43,.012,.26,'paper')
    elif n==22:
        g.box(0,.57,0,.72,.91,.50,'rim')
        for i in range(6):
            y=.21+i*.13;g.box(0,y,.26,.68,.111,.028,'wood');g.box(0,y+.03,.294,.17,.015,.027,'trim')
        for x in (-.28,.28):
            for z in (-.21,.21):g.tube((x-.022,.085,z),(x+.023,.085,z),.07,'iron',12)
    elif n==23:
        for x in (-.59,.55):wheel(g,x,.36,0,.32,'iron')
        g.line([(-.59,.36,0),(-.20,.74,0),(.0,.35,0),(.32,.79,0),(-.20,.74,0)],.028,'accent')
        g.line([(.55,.36,0),(.32,.79,0),(.30,1.08,0),(.37,1.08,.17)],.025,'frame')
        g.box(-.23,.83,0,.25,.039,.15,'iron');g.tube((-.51,.91,.06),(-.04,.91,.06),.094,'cloth',16)
    elif n==35:
        for x in (-.10,.1):
            for j in range(12):g.ring(x,1.58-j*.115,.04,.067,.008,'trim','z' if j%2 else 'y',12)
        g.tube((0,.03,0),(0,.1,0),.27,'rim',22,.23)
    elif n==36:
        bench(g,0,.77,0);g.box(0,.85,0,.55,.10,.24,'wood')
        for x in (-.19,.19):g.tube((x,.87,0),(x,1.09,0),.019,'rim');wheel(g,x,1.085,0,.055,'trim')
        g.box(0,.98,0,.55,.042,.15,'wood')
    elif n==37:
        for x in (-.67,.67):g.box(x,.53,0,.05,1.02,.06,'frame')
        g.box(0,1.03,0,1.55,.09,.28,'wood');g.line([(-.66,1.13,.12),(.66,1.13,.12)],.009,'trim')
        for x in (-.38,.21):g.box(x,1.092,0,.31,.029,.23,'paper')
    elif n==38:
        rack(g,0,1.45,0)
        for i in range(5):
            for j,c in enumerate(['accent','trim','frame']):g.box(-.49+i*.201,1.17+j*.037,.038,.12,.021,.01,c)
    elif n==39:
        g.box(0,.79,0,.77,.64,.44,'wood')
        for j in range(4):
            y=.56+j*.15;g.box(0,y,.226,.73,.13,.02,'pale')
            g.line([(-.11,y,.24),(-.11,y,.285),(.11,y,.285),(.11,y,.24)],.014,'trim')
    else:
        for i in range(13):
            for j in range(6):
                if (i+j)%3:g.box((i-6)*.066,.46+j*.12,.015,.052,.103,.025,'accent')
        for x in (-.45,.45):g.box(x,.76,0,.035,.96,.044,'frame')
