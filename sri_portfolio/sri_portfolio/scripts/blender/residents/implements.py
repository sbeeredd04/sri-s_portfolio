"""Metre-scale work implements. Each grip is positioned on the character's two palm targets."""
from math import sin,cos,pi
from fittings import wrist
from mesh import vec, blend, TAU

# Shoulder-local neutral working space. These points place each object within reach.
PALMS={
 'inspect':((-.18,1.295,.32),(.13,1.34,.34)), 'pass':((-.15,.97,.17),(.29,1.21,.39)),
 'sight':((-.118,1.412,.31),(.116,1.382,.34)), 'carry':((-.197,1.036,.32),(.197,1.045,.32)),
 'wipe':((-.17,.985,.21),(.105,1.045,.23)), 'raise':((-.18,1.294,.35),(.15,1.607,.28)),
 'read':((-.162,1.26,.31),(.172,1.22,.32)), 'work':((-.183,1.055,.39),(.177,1.065,.39)),
 'show':((-.153,1.375,.34),(.169,1.447,.32)), 'crouch':((-.304,1.16,.16),(.295,1.08,.27)),
 'listen':((-.234,1.603,.0),(.21,1.022,.22)), 'stand':((-.142,1.016,.15),(.197,1.365,.28)),
 'kneel':((-.142,1.116,.34),(.16,1.147,.34)), 'seated':((-.143,1.15,.33),(.146,1.20,.33)),
 'dig':((-.203,.997,.32),(.265,1.306,.31)), 'shoulder':((-.173,1.36,.24),(.16,1.46,.1)),
 'pour':((-.144,1.12,.31),(.15,1.12,.32)), 'sew':((-.182,1.213,.26),(.137,1.324,.34)),
 'report':((-.14,1.508,.155),(.187,.94,.109)), 'wait':((-.219,.882,.080),(.145,1.208,.182)),
 'turn':((-.186,1.209,.28),(.138,1.34,.30))}
PAPER={'photo','frame','contacts','profile','display','riso','folio','zine','broadside','diptych','sketchbook'}

def arms(body,hands,at,v,seed,arm_override=None,district=None):
    style,coat,sleeve,pants,accent,tool,stance,footwear,hair=v
    pair=body.palette.get('twoHandPaddle')
    targets=((-0.162,1.006,.265),(.165,1.366,.221)) if pair else PALMS[stance];grips=[]
    if pair:
        shaft=(vec(at(*targets[1]))-vec(at(*targets[0]))).normalized()
        hand_yaw=vec((0,1,0)).rotation_difference(shaft)
    for index,side in enumerate((-1,1)):
        s=vec(at(side*.184,1.361,.012))
        p=vec(at(*targets[index]))
        if tool=='specimen':p=vec(at(*((-.09,1.320,.26),(.056,1.425,.294))[index]))
        e=vec(at(side*.253,1.085,.125))
        if arm_override:
            e,p=map(vec,arm_override[index])
        else:
            e.y+=.38*(p.y-at(0,1.02,0)[1]);e.z+=.09*(p.z-s.z)
            if stance in ('listen','raise','show','sight'):e.x+=side*.019
        direction=(p-e).normalized();w=p-direction*.055;grips.append(p)
        upper=[s+vec((-side*.038,-.005,-.006)),s,blend(s,e,.12),blend(s,e,.32),blend(s,e,.64),blend(s,e,.71),blend(s,e,.77),blend(s,e,.88),e]
        papermaker=district=='fieldnotes' and seed==10
        if papermaker:
            from papermaker import rolled_sleeve
            rolled_sleeve(body,s,e,side)
        else:
            body.tube(upper,[(.034,.035),(.069,.070),(.080,.077),(.079,.076),(.069,.065),(.073,.068),(.065,.065),(.066,.067),(.062,.059)],'sleeve',16,0)
        if coat=='mint':
            body.tube(upper,[(.046,.049),(.079,.079),(.085,.083),(.080,.077),(.070,.066),(.074,.069),(.066,.066),(.067,.068),(.063,.060)],'skin',16)
        rolled=style in ('vest','apron','bib','jersey','tartan','shirt','coverall') or (not body.palette.get('wholeLook') and seed%5==0) or tool=='deckle'
        cuff=blend(e,w,.27 if rolled else .87)
        if papermaker:
            hands.tube([blend(e,w,t) for t in (0,.12,.28,.52,.73,1.)]+[p],
                       [(.045,.044),(.052,.050),(.054,.048),(.046,.041),(.038,.034),(.030,.024),(.030,.026)],'skin',16)
        else:
            hands.tube([e,blend(e,cuff,.41),blend(e,cuff,.72),blend(e,cuff,.77),cuff],[(.062,.060),(.058,.058),(.053,.051),(.062,.058),(.061,.054)],'sleeve',16,0)
            hands.tube([blend(e,cuff,.77),cuff],[(.063,.060),(.062,.056)],'cuff',15,1)
            hands.tube([cuff,blend(cuff,w,.28),blend(cuff,w,.72),w,p],[(.049,.047),(.053,.047),(.038,.033),(.030,.025),(.029,.024)],'skin',14)
            if district:wrist(hands,e,w,cuff,side,district,seed)
        start_hand=len(hands.vertices)
        hands.orb(p,(.042,.031,.042),'skin',14)
        # Opposed thumb, three phalanx arcs and a shorter little finger.
        # Pole wrists clasp a vertical shaft. Wide working grips turn over
        # the mould's edge; the optical clamp has a separate pinch aperture.
        pinch=tool=='specimen' and side==1
        pole=tool in ('rod','paddle','oar','shovel','bicycle','tube')
        for j in range(4):
            xx=p.x+(j-1.5)*.012;yy=p.y-.001;zz=p.z+.019
            length=(.035,.046,.042,.033)[j]
            if pinch and j==0:
                finger=[p+vec((-.017,.007,.009)),p+vec((-.023,.019,.041)),p+vec((-.011,.016,.068)),p+vec((.005,.009,.073))]
            elif pole:
                high=.020-j*.012
                finger=[p+vec((side*.014,high,.011)),p+vec((side*.023,high,.039)),p+vec((0,high-.003,.054)),p+vec((-side*.015,high-.006,.044))]
            else:
                finger=[(xx,yy,zz),(xx,yy-.004,zz+length*.50),(xx,yy-.012,zz+length*.82),(xx-side*.002,yy-.026,zz+length*.85)]
            hands.tube(finger,[(.009,.008),(.008,.007),(.007,.006),(.005,.005)],'skin',8)
            tip=vec(finger[-1])
            hands.orb(tip+vec((0,.003,.001)),(.0044,.0016,.005),'nail',7)
        if pinch:
            thumb=[p+vec((.021,0,.010)),p+vec((.038,-.003,.043)),p+vec((.032,-.013,.071)),p+vec((.011,-.014,.075))]
        elif pole:
            thumb=[p+vec((-side*.020,.013,.004)),p+vec((-side*.030,.020,.032)),p+vec((-side*.011,.013,.050))]
        else:
            thumb=[p+vec((side*.025,.004,.005)),p+vec((side*.039,-.005,.025)),p+vec((side*.034,-.020,.037))]
        hands.tube(thumb,[.012]*len(thumb),'skin',8)
        if pair:
            for j in range(start_hand,len(hands.vertices)):
                bx,by,bz=hands.vertices[j]
                v=p+hand_yaw@(vec((bx,bz,-by))-p)
                hands.vertices[j]=(v.x,-v.z,v.y)
            grips[-1]=p+hand_yaw@vec((0,0,.032))
    return grips

def work_object(m, name, grips, at, two_hand=False):
    l,r=grips; mid=(l+r)/2
    x,y,z=mid
    def point(dx=0,dy=0,dz=0):return (x+dx,y+dy,z+dz)
    def bar(a,b,rad,tone,sides=12): m.tube([a,b],rad,tone,sides)
    def disk(center,radius,thick,tone):
        m.tube([vec(center)-vec((0,0,thick/2)),vec(center)+vec((0,0,thick/2))],radius,tone,42)
    def book(center,width,height,tone,open_book=False):
        cx,cy,cz=center
        for sign in ((-1,1) if open_book else (1,)):
            a=0 if not open_book else sign*.45*width;b=sign*width*.5 if open_book else width*.49
            left=-width*.5 if not open_book else 0
            pts=[(cx+left,cy-height*.5,cz),(cx+b,cy-height*.5,cz-.022),(cx+b,cy+height*.5,cz-.063),(cx+left,cy+height*.5,cz-.045)]
            m.patch(pts,tone);m.patch([vec(p)-vec((0,0,.004)) for p in pts[::-1]],'paper')
            for j in range(4):
                h=(j-1.3)*.038
                if open_book:bar((cx+sign*.013,cy+h,cz-.028),(cx+sign*width*(.34+.04*(j%2)),cy+h,cz-.045),.002,'ink',5)
    if name=='specimen':
        contact=r+vec((.009,-.001,.075))
        m.orb(contact,(.012,.012,.005),'glaze',12)
        m.tube([l+vec((-.023,-.002,0)),l,contact+vec((-.012,-.007,.002))],[.009,.009,.0025],'gold',8)
        m.tube([l,contact+vec((.015,-.007,.003))],[.005,.0025],'gold',7)
    elif name in PAPER:
        open_book=name in ('zine','folio','sketchbook');w=max(.24,abs(r.x-l.x)+.03)
        book(point(0,.028,.024),w,.19 if name!='frame' else .26,'paper',open_book)
        if name=='frame':
            for sign in (-1,1):
                m.box(point(sign*w*.5,.031,0),(.015,.281,.018),'wood');m.box(point(0,.031+sign*.135,-.010),(w,.015,.034),'wood')
        if name in ('photo','frame','profile','contacts','diptych','riso','broadside','display'):
            for j in range(3 if name=='contacts' else 1):
                a=x+(j-1)*.088 if name=='contacts' else x
                w2=.074 if name=='contacts' else w*.78
                m.patch([(a-w2/2,y-.029,z+.020),(a+w2/2,y-.029,z+.020),(a+w2/2,y+.098,z-.014),(a-w2/2,y+.098,z-.014)],'blue' if name not in ('riso','broadside') else 'indigo')
                m.patch([(a-w2/2,y-.025,z+.021),(a-w2*.12,y+.034,z+.008),(a+w2*.12,y+.007,z+.015),(a+w2*.29,y+.027,z+.010),(a+w2/2,y-.025,z+.021)],'moss')
    elif name in ('record','reel','dial','lens','specimen','grip','illuminator'):
        rr={'record':.15,'reel':.198,'dial':.148,'lens':.074,'specimen':.047,'grip':.087,'illuminator':.081}[name]
        disk(point(0,.025,.040),rr,.014 if name=='record' else .033,'black' if name=='record' else 'metal')
        disk(point(0,.025,.063),rr*.32,.002,'orange' if name=='record' else 'gold')
        if name=='reel':
            for j in range(6):disk(point(rr*.62*sin(j*TAU/6),.025+rr*.62*cos(j*TAU/6),.058),rr*.19,.004,'ink')
        else:
            m.ring(point(0,.025,.06),rr*.91,rr*.91,.002,'grey',32)
            if name in ('specimen','illuminator','lens'):disk(point(0,.025,.071),rr*.64,.006,'glaze')
    elif name in ('tray','jig','deckle','squeegee'):
        w=abs(r.x-l.x)+.075;zz=z+.06
        if name in ('deckle','squeegee'):
            for s in (-1,1):m.box((x+s*w/2,y-.022,zz),(.021,.033,.30),'wood')
            for s in (-1,1):m.box((x,y-.022,zz+s*.142),(w,.032,.022),'wood')
            m.box((x,y-.031,zz),(w-.027,.008,.258),'paper' if name=='deckle' else 'cream')
            if name=='squeegee':m.box(point(0,-.011,.034),(w-.022,.031,.017),'teal')
        else:
            m.box(point(0,.009,0),(w,.032,.250),'wood' if name=='tray' else 'grey')
            for j in range(3):
                cx=x+(j-1)*w*.25
                m.form([(cx,y+.03,z,.026,.026),(cx,y+.10,z,.037,.036),(cx,y+.119,z,.020,.020)],'glaze',16)
    elif name in ('pouch','tube','canteen','watering','satchel','towel','ticket'):
        if name in ('tube','pouch'):
            p=r if name=='pouch' else mid
            bar(p-vec((.139,0,0)),p+vec((.139,0,0)),.040,'belt',18)
            for sign in (-1,1):bar(p+vec((sign*.104,0,0)),p+vec((sign*.125,0,0)),.044,'gold',14)
        elif name in ('canteen','watering'):
            m.form([(x,y-.16,z,.084,.060),(x,y-.135,z,.099,.075),(x,y+.013,z,.092,.063),(x,y+.044,z,.055,.042)],'grey' if name=='watering' else 'moss',20)
            m.ring(point(0,.042,0),.070,.070,.010,'metal',20)
            if name=='watering':m.tube([point(.07,-.09,0),point(.15,-.025,.031),point(.21,.02,.05)],[.026,.021,.016],'metal',10)
        elif name=='satchel':m.box(at(.125,.787,.145),(.24,.16,.095),'belt')
        else:book(point(),.072 if name=='ticket' else .22,.115 if name=='ticket' else .23,'cream')
    elif name in ('splice','cable','headphones','binoculars'):
        if name in ('splice','cable'):
            m.ring(point(),.095,.078,.010,'khaki' if name=='splice' else 'ink',26)
            m.tube([l,mid+vec((0,-.062,.018)),r],.010,'khaki' if name=='splice' else 'ink',9)
        elif name=='binoculars':
            for sign in (-1,1):
                m.tube([point(sign*.040,.018,0),point(sign*.045,.012,.126)],[(.025,.027),(.034,.034)],'ink',16)
                disk(point(sign*.045,.012,.13),.028,.006,'glaze')
        else:
            top=at(0,1.716,-.008)
            ux,uy,uz=top
            m.tube([(ux+.126*cos(a),uy+.031+.117*sin(a),uz) for a in [i*pi/14 for i in range(15)]],.011,'ink',7)
            for s in (-1,1):m.orb((ux+s*.126,uy+.009,uz),(.025,.045,.037),'metal',14)
    elif name in ('shovel','rod','paddle','oar','fern'):
        if name=='fern':
            p=mid;tip=p+vec((.105,.21,.045));bar(p,tip,.003,'leaf',5)
            for i in range(8):
                c=blend(p,tip,.10+i*.108)
                for s in (-1,1): m.patch([c,c+vec((s*.065,.050,-.004)),c+vec((s*.023,.024,.009))],'leaf')
        else:
            along=(r-l).normalized() if two_hand or name=='shovel' else vec((.16,.985,.06)).normalized()
            p=r;length=.90 if name in ('paddle','oar') else .80
            a=p-along*length;b=p+along*length
            if two_hand:a=l-along*.63;b=r+along*.41
            bar(a,b,.019 if name=='oar' else .014,'wood',12)
            if name=='rod':
                for k in range(15):
                    start=blend(a,b,k/17);bar(start,start+along*.024,.015,'cream' if k%2 else 'red',8)
            else:
                m.patch([a-vec((.032,0,.009)),a+vec((.043,0,0)),a+along*.32+vec((.079,0,.007)),a+along*.38,a+along*.32-vec((.073,0,0))],'metal' if name=='shovel' else 'ochre')
    elif name=='deck-radio':
        cx,cy,cz=l
        m.box((cx-.003,cy+.018,cz+.026),(.045,.091,.034),'graphite')
        m.tube([(cx-.011,cy+.057,cz+.023),(cx-.014,cy+.099,cz+.023)],.003,'charcoal',7)
        for j in range(3):m.box((cx,cy+.015+j*.008,cz+.044),(.026,.002,.002),'grey')
    elif name=='timetable':
        m.box(r+vec((-.008,.018,.027)),(.091,.066,.007),'paper')
        for j in range(3):
            m.box(r+vec((-.01,.011+j*.012,.031)),(.050+j*.005,.002,.001),'blue')
    elif name=='noodles':
        m.form([(*point(0,-.075,.029),.058,.052),(*point(0,-.045,.029),.099,.089),(*point(0,.039,.029),.129,.113),(*point(0,.047,.029),.123,.108)],'linen',26)
        for j in range(7):
            m.tube([point((j-3)*.024+.011*sin(t*7+j),.044,.025+.022*t) for t in (-2,-1,0,1,2)],.003,'ochre',5)
        m.tube([l,r+vec((.12,.042,0))],.006,'wood',8)
    elif name=='chain':
        for j in range(24):
            a=TAU*j/24;m.ring(point(.139*cos(a),-.05+.073*sin(a),.025),.018,.009,.0026,'metal',9)
    elif name=='sample':
        m.form([(*point(0,-.043,0),.069,.057),(*point(0,-.03,0),.079,.063),(*point(0,.023,0),.074,.063),(*point(0,.027,0),.065,.063)],'glaze',20)
    elif name=='gauge-case':
        m.box(point(0,-.016,.023),(.29,.058,.141),'linen')
        for j in range(3):disk(point(-.081+j*.080,.025,.071),.027,.009,'metal')
        m.box(point(0,-.004,.102),(.030,.023,.012),'gold')
    elif name=='sanding':
        m.box(point(),(.15,.051,.086),'wood');m.box(point(0,-.026,0),(.158,.012,.090),'grey')
    elif name=='whistle':
        m.tube([at(-.064,1.437,.060),at(-.059,1.35,.142),at(0,1.242,.169),at(.079,1.392,.120),at(.062,1.438,.061)],.003,'graphite',6)
        m.box(at(0,1.238,.172),(.024,.013,.041),'metal')
    elif name=='loupe':
        m.ring(r+vec((0,.015,.04)),.029,.029,.006,'brass' if 'brass' in m.palette else 'gold',20)
        m.tube([l,l+vec((.018,.11,.035))],.0025,'leaf',6)
        for i in range(4):
            c=l+vec((.005,.02*i,.01));m.patch([c,c+vec((.026,.031,0)),c+vec((.007,.028,.008))],'moss')
    elif name in ('camera','film-camera'):
        m.box(point(0,.036,.061),(.188,.116,.076),'wood' if name=='camera' else 'charcoal');disk(point(0,.036,.120),.058,.06,'black')
        disk(point(0,.036,.154),.040,.006,'glaze')
    elif name=='skate':
        m.form([(x,y-.034,z,.077,.139),(x,y+.02,z,.073,.124),(x,y+.115,z-.04,.059,.068)],'orange',17)
        for dx in (-.065,.065):
            for dz in (-.07,.07):bar(point(dx-.008,-.047,dz),point(dx+.008,-.047,dz),.029,'cream',12)
    elif name=='pads':
        for side in (-1,1):m.orb(at(side*.134,.638,.248),(.075,.084,.038),'ink',12)
    elif name=='bicycle':
        bx,by,bz=x+.005,.359,z+.100
        for sign in (-1,1):
            m.ring((bx+sign*.495,by,bz),.340,.340,.016,'black',42)
            for j in range(9):
                a=j*TAU/9
                bar((bx+sign*.495,by,bz),(bx+sign*.495+.316*sin(a),by+.316*cos(a),bz),.002,'silver',4)
        chain=(bx-.02,.34,bz);seat=(bx-.14,.855,bz);steer=(bx+.28,.88,bz)
        for a,b in [(seat,chain),(seat,steer),(chain,steer),(seat,(bx-.495,by,bz)),(chain,(bx-.495,by,bz)),(steer,(bx+.495,by,bz))]:bar(a,b,.016,'blue',9)
        m.box((seat[0],.874,bz),(.145,.034,.08),'belt')
