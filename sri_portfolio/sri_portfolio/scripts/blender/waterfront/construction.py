"""Functional joinery and hardware shown on the 27–32 construction sheets, in metres."""
import math
from fixtures import bench,tray
from workshop_stock import axle

def bolts(g,x,y,z,pitch,finish='rim'):
    for i in (-1,1):
        g.tube((x+i*pitch,y,z),(x+i*pitch,y+.008,z),.013,finish,6)

def upright_hinge(g,x,y,z):
    for s in (-1,1):
        g.box(x+s*.032,y,z,.067,.107,.009,'trim')
        for dy in [-.029,.031]:
            g.tube((x+s*.046,y+dy,z),(x+s*.046,y+dy,z+.012),.007,'iron',8)
    for j in range(3):
        g.tube((x,y-.056+j*.039,z+.012),(x,y-.022+j*.039,z+.012),.013,'rim',12)
    g.tube((x,y-.061,z+.012),(x,y+.067,z+.012),.005,'iron',12)

def home(g,n):
    if n==27: # Slip plates span the gap at the moving end of the gangway.
        for z in (-.085,.085):
            g.box(0,.014,z,2.15,.019,.127,'rim')
            for x in (-.93,-.61,-.31,0,.31,.62,.93):
                g.tube((x,.022,z),(x,.025,z),.018,'iron',8)
        for x in (-.79,-.37,.04,.46,.87):g.box(x,.012,0,.15,.015,.16,'iron')
    elif n==28:
        for j in range(12):
            x=-.645+j*.215;y=.209+j*.184
            g.box(x-.122,y+.027,0,.047,.024,.731,'trim')
            for z in (-.24,.24):
                g.tube((x-.122,y+.037,z),(x-.122,y+.041,z),.009,'iron',8)
        for j in (2,7):
            x=-.645+j*.215;y=.209+j*.184
            g.line([(x,y+.035,.29),(x,y+.055,.41),(x,y+.82,.41)],.020,'rim')
            g.box(x,y+.08,.413,.081,.052,.069,'trim')
    elif n==29:
        g.box(0,.010,0,.60,.019,.46,'iron')
        for x in (-.28,.28):g.box(x,.023,0,.029,.017,.46,'rim')
        for z in (-.208,.208):g.box(0,.023,z,.58,.017,.029,'rim')
        for i in range(12):g.box(-.245+i*.0445,.024,0,.012,.014,.391,'rim')
        for x,z in [(-.09,.13),(.11,-.08)]:
            g.face([(x-.042,.035,z),(x-.002,.038,z+.014),(x+.058,.038,z+.005),(x,.035,z-.011)],'wood')
    elif n==30:
        # The guard follows the lower-right quarter of the winding sheave.
        for j in range(14):
            a=-math.pi/2+j*math.pi/30;b=a+math.pi/30
            points=[(.83*math.cos(a),.83*math.sin(a),.048),(.83*math.cos(b),.83*math.sin(b),.048),
                    (.71*math.cos(b),.71*math.sin(b),.048),(.71*math.cos(a),.71*math.sin(a),.048)]
            g.face(points,'rim');g.face([(x,y,-.09) for x,y,z in reversed(points)],'iron')
            g.face([points[0],points[1],(points[1][0],points[1][1],-.09),(points[0][0],points[0][1],-.09)],'frame')
        for a in [-1.25,-.84,-.43]:
            x=.77*math.cos(a);y=.77*math.sin(a);g.tube((x,y,.047),(x,y,.065),.024,'trim',6)
    elif n==31:
        g.box(0,0,0,.18,.062,.13,'rim')
        g.tube((0,-.028,0),(0,-.10,0),.043,'wood',12)
        g.tube((0,-.09,0),(0,-.44,0),.007,'iron',10)
        # The hand loop closes around the ring, including its stitched return.
        g.ring(0,-.46,0,.030,.008,'trim',segments=18)
        g.line([(0,-.46,0),(-.055,-.53,.004),(-.051,-.62,.004),(.050,-.62,.004),(.055,-.53,.004),(0,-.46,0)],.014,'wood',8)
        g.tube((0,-.52,-.014),(0,-.52,.016),.009,'rim',8)
    else:
        for x in (-.27,.27):
            g.box(x,.40,-.19,.058,.78,.071,'frame')
            g.box(x,.03,-.19,.22,.042,.25,'rim')
            g.line([(x,.47,-.17),(x,.15,-.165),(x,.45,.20)],.022,'rim')
            axle(g,x,.48,-.15,.102,.049,'trim')
        for j in range(6):g.box(0,.49,-.11+j*.066,.66,.058,.060,'wood')
        for h in (.70,.82):g.box(0,h,-.19,.65,.094,.053,'wood')
        g.box(.31,.36,-.16,.029,.14,.041,'iron')

def after_hours(g,n):
    if n==27:
        # 40 mm coping and a 330 mm platform at each end; the flat bottom is real deck.
        half=.75
        profile=[(-1.14,.68),(-.83,.68)]
        profile += [(-.83+.59*(1-math.cos(i*math.pi/16)),.075+.605*(1-math.sin(i*math.pi/16))) for i in range(1,9)]
        profile += [(-x,y) for x,y in reversed(profile.copy())]
        for (a,y),(b,h) in zip(profile,profile[1:]):
            g.face([(a,y,half),(b,h,half),(b,h,-half),(a,y,-half)],'wood')
            for sign in (-1,1):
                z=sign*half
                g.face([(a,0,z),(b,0,z),(b,h,z),(a,y,z)],'frame')
        for s in (-1,1):
            g.tube((s*.83,.692,-half),(s*.83,.692,half),.022,'rim',16)
            g.box(s*1.13,.34,0,.055,.68,1.5,'wood')
    elif n==28:
        g.box(0,1.09,0,.071,2.18,.096,'frame')
        g.box(-.044,1.02,-.44,.053,2.00,.86,'wood')
        g.box(-.075,1.27,-.43,.013,1.26,.67,'glass')
        for y in (.26,.98,1.76):upright_hinge(g,-.037,y,.045)
        g.box(-.072,.97,-.76,.023,.119,.036,'rim')
    elif n==29:
        g.box(0,.022,0,.24,.043,.24,'rim')
        for z in [-.085,.085]:bolts(g,0,.047,z,.082,'iron')
        g.tube((0,.049,0),(0,1.10,0),.037,'frame',14)
        g.tube((0,.055,0),(0,.123,0),.051,'trim',16)
        for h in (.41,.96):
            g.tube((0,h,0),(.75,h,0),.018,'rim',8)
        g.tube((.75,.02,0),(.75,1.04,0),.030,'frame',12)
    elif n==30:
        for i in range(3):
            y=(i+1)*.13;z=-i*.252;g.box(0,y/2,z,.99,y,.254,'wood')
            g.box(0,y+.005,z+.090,.97,.011,.050,'pale')
        g.box(0,.195,-.77,.99,.39,.29,'wood')
        for x in (-.47,.47):
            g.line([(x,.015,.10),(x,.92,.10),(x,1.18,-.48),(x,1.18,-.88)],.027,'rim')
            g.tube((x,.39,-.82),(x,1.18,-.82),.024,'rim')
    elif n==31:
        for x in [-.285,.285]:
            g.box(x,.38,-.04,.055,.75,.095,'iron');g.box(x,.025,-.04,.17,.05,.31,'rim')
            axle(g,x,.45,0,.09,.061,'trim')
            g.box(x,.65,.015,.067,.039,.30,'wood')
        g.box(0,.87,-.14,.51,.43,.115,'cloth')
        g.face([(-.24,.465,-.07),(.24,.465,-.07),(.24,.687,.115),(-.24,.687,.115)],'cloth')
        g.box(0,.447,-.052,.55,.045,.08,'iron')
        for x in (-.235,.235):g.line([(x,.456,-.06),(x,.656,.113),(x,.69,.118)],.023,'trim')
    else:
        g.box(0,0,0,.142,.032,.085,'wood')
        g.tube((0,-.04,0),(0,.09,0),.020,'trim',14)
        g.line([(-.058,.17,0),(-.05,.111,0),(0,.078,0),(.05,.111,0),(.058,.17,0)],.011,'rim',10)
        for x in (-.045,.045):g.tube((x,-.008,0),(x,.024,0),.008,'iron',6)

def fieldnotes(g,n):
    if n==27:
        for x in (-.54,.54):
            g.box(x,.43,-.04,.054,.86,.062,'frame');g.box(x,.035,.06,.17,.07,.47,'wood')
        for h in (.34,.74):
            g.box(0,h,0,1.14,.045,.385,'wood')
            g.box(0,h+.052,.19,1.14,.083,.018,'trim')
            for i in range(4):g.box(-.399+i*.26,h+.152,.04,.216,.244,.036,'paper' if i%2 else 'cloth')
    elif n==28:
        g.box(0,0,0,.191,.023,.138,'trim')
        g.line([(-.09,-.006,-.06),(-.09,-.064,-.06),(-.09,-.064,-.119)],.012,'iron')
        g.tube((0,.02,.016),(0,.105,.016),.054,'frame',20,.064)
        g.tube((0,.108,.016),(0,.110,.016),.047,'glass',24)
        g.ring(0,.112,.016,.057,.005,'rim','y',24)
    elif n==29:
        g.box(0,0,0,.215,.018,.40,'rim')
        for z in (-.19,.19):
            g.box(0,.037,z,.212,.069,.014,'trim')
            g.tube((-.054,.070,z),(.055,.070,z),.008,'iron',8)
        g.box(-.094,.051,0,.014,.095,.40,'frame')
        for i in range(6):g.box(-.077+i*.028,.014,.123,.008,.004,.055,'iron')
    elif n==30:
        g.box(0,.004,0,1.44,.009,.644,'rim');g.box(0,.011,0,1.405,.011,.615,'iron')
        for i in range(37):g.box(-.675+i*.0375,.018,0,.012,.008,.595,'cloth')
    elif n==31:
        bench(g,0,.76,0,.88,.57);g.box(0,.83,0,.66,.075,.45,'frame')
        for x in (-.285,.285):g.line([(x,.85,-.14),(x,1.30,-.14),(x,1.37,.015)],.036,'iron')
        g.tube((-.30,1.36,.01),(.30,1.36,.01),.032,'rim')
        g.box(0,1.005,0,.61,.063,.42,'wood')
        g.tube((0,1.026,0),(0,1.401,0),.032,'trim',14)
        for i in range(10):g.ring(0,1.082+i*.022,0,.035,.005,'rim','y',12)
        g.tube((-.23,1.412,0),(.23,1.412,0),.015,'wood',12)
        g.box(0,.94,.22,.64,.12,.015,'glass')
        for x in (-.275,.275):g.tube((x,.957,.213),(x,.957,.239),.014,'trim',8)
    else:
        g.box(0,0,0,.63,.026,.24,'wood')
        for x in (-.27,.27):
            g.tube((x,.016,0),(x,.104,0),.014,'trim',14)
            g.tube((x,.098,0),(x,.13,0),.031,'rim',6)
            for z in (-.05,.05):g.tube((x,.114,0),(x,.114,z),.008,'wood')
        for x in (-.151,-.019,.09,.175):g.line([(x,.017,.08),(x,.043,.071),(x,.10,.008)],.004,'cloth',6)
