"""Pattern-specific cuts, hardware and checked photographic swatches from studies 05–08."""

SWATCHES={
    'home':[(.08,.56,.32,.79),(.64,.46,.84,.66),(.61,.05,.83,.21),(.74,.16,.96,.33)],
    'foundry':[(.66,.41,.87,.63),(.59,.64,.85,.78),(.66,.04,.85,.22),(.74,.43,.91,.67)],
    'after-hours':[(.68,.04,.84,.25),(.70,.08,.89,.28),(.70,.42,.88,.54),(.36,.25,.46,.59)],
    'out-there':[(.71,.43,.91,.69),(.66,.15,.83,.36),(.72,.36,.84,.54),(.66,.42,.85,.66)],
    'fieldnotes':[(.68,.15,.90,.45),(.62,.45,.83,.67),(.72,.08,.86,.34),(.12,.48,.31,.71)],
}
# Sheet and recipient are explicit so source metadata describes actual fitted pieces.
OWNERS={
    'home':{13:(5,6,7,8)},
    'foundry':{10:(6,7,8),15:(5,)},
    'after-hours':{2:(5,8),11:(6,7)},
    'out-there':{11:(5,6,7,8)},
    'fieldnotes':{10:(5,7),12:(6,),2:(8,)},
}

def tile_uv(slot):
    i=slot-5;left=516+(i%2)*126;top=260+(i//2)*126
    return [((left+x*116)/512,1-(top+y*116)/512) for x,y in ((0,1),(1,1),(1,0),(0,0))]


def fit(m,at,d,n):
    from math import sin,cos,pi
    def panel(points,slot):
        m.patch([at(*p) for p in points],'portrait',tile_uv(slot))
    def line(points,size,tone,sides=6,slot=None):m.tube([at(*p) for p in points],size,tone,sides,slot)
    def pocket(cx,cy,cz,w,h,slot):
        panel([(cx-w,cy-h,cz),(cx+w,cy-h,cz-.002),(cx+w,cy+h,cz),(cx-w,cy+h,cz+.003)],slot)
    if d=='home' and n==13:
        # Quilted strap crosses the load-bearing shoulder into a shaped sling.
        # The original front panel already shows the lower diagonal. Register
        # the padded top at that seam and run its load-bearing webbing round the back.
        trace=[(.18,.862,.045),(.18,.960,-.055),(.11,1.10,-.142),(-.023,1.26,-.155),(-.076,1.37,-.105),(-.082,1.428,-.024),(-.073,1.432,.044),(-.061,1.410,.093),(-.040,1.366,.139)]
        line(trace,(.027,.007),'portrait',10,5)
        for j in range(3):line([(-.098,1.424-j*.004,-.016+j*.016),(-.055,1.426-j*.004,-.013+j*.015)],.0021,'pocket')
        m.box(at(-.049,1.386,.121),(.034,.016,.008),'graphite')
        m.form([(*at(.174,.720,.028),.090,.063),(*at(.188,.744,.028),.123,.077),(*at(.195,.873,.041),.121,.074),(*at(.162,.930,.054),.078,.050)],'coat',20,6,.025)
        pocket(.201,.797,.112,.059,.042,6)
        for s in (-1,1):
            line([(s*.065,1.395,.092),(s*.13,1.354,.119),(s*.198,1.345,.075)],.0035,'silver')
            panel([(s*.07,1.31,.153),(s*.20,1.325,.103),(s*.199,1.337,.104),(s*.07,1.325,.152)],7)
    if d=='foundry' and n==15:
        # Each half of the smock is one hanging panel. The tucked section is
        # narrow at the yoke, opens over the seat and curls back at its hem.
        m.fitting_anchors={5:at(.06,.94,-.19)}
        for side in (-1,1):
            rows=[]
            for j in range(9):
                v=j/8
                row=[]
                for i in range(19):
                    u=i/18
                    x=side*(.001+.005*v+u*(.162+.017*v))
                    h=1.22-.54*v+.012*v*v*cos(2.7*pi*u)
                    depth=-.188+.062*u*u-(.003+.010*v*v)*cos(4*pi*u+.46*v)
                    row.append(at(x,h,depth))
                rows.append(row)
            uv=tile_uv(5)
            for j in range(8):
                for i in range(18):
                    points=[rows[j][i],rows[j+1][i],rows[j+1][i+1],rows[j][i+1]]
                    coords=[(uv[0][0]+(uv[1][0]-uv[0][0])*u/18,uv[2][1]+(uv[0][1]-uv[2][1])*v/8)
                            for u,v in [(i,j),(i,j+1),(i+1,j+1),(i+1,j)]]
                    m.patch(points,'portrait',coords)
            m.tube(rows[-1],.003,'belt',6)
            # A cutaway outer shell covers the upper pleats and wraps into
            # each side seam. The open V reveals the inset as the wearer turns.
            cover=[]
            for j in range(6):
                v=j/5;row=[]
                for i in range(15):
                    u=i/14;theta=u*1.37
                    bottom=1.15-.39*u**.72
                    y=1.355+(bottom-1.355)*v
                    row.append(at(side*.216*sin(theta),y,-(.200-.012*(1-v))*cos(theta)-.006))
                cover.append(row)
            for j in range(5):
                for i in range(14):
                    m.patch([cover[j][i],cover[j+1][i],cover[j+1][i+1],cover[j][i+1]],'khaki')
            m.tube(cover[-1],.003,'lapel',6)
    if d=='foundry' and n==10:
        # Folded glasses clip to the chest-pocket welt below the working hands.
        def glasses(x,y,z):return at((x+.092)*1.26-.104,y-.205,z+.012)
        m.fitting_anchors={6:glasses(-.092,1.256,.17)}
        m.tube([at(-.164,1.071,.134),at(-.102,1.070,.174),at(-.040,1.070,.178)],.005,'seam',7)
        def eyepiece_line(points,size,tone,sides=6,slot=None):
            m.tube([glasses(*p) for p in points],size,tone,sides,slot)
        for side in (-1,1):
            x=-.092+side*.024
            m.ring(glasses(x,1.256,.165),.021,.014,.0027,'metal',24)
            end=x+side*.020
            eyepiece_line([(end,1.259,.166),(end+side*.002,1.256,.179),
                  (end-side*.030,1.237,.179),(end-side*.034,1.217,.175)],.0033,'graphite')
            eyepiece_line([(end-side*.027,1.243,.179),(end-side*.030,1.237,.179),(end-side*.034,1.217,.175)],(.0038,.0043),'portrait',8,6)
            m.orb(glasses(end,1.259,.170),(.004,.005,.004),'silver',10)
        eyepiece_line([(-.097,1.26,.167),(-.092,1.263,.172),(-.087,1.26,.167)],.002,'metal')
    if d=='after-hours' and n==2:
        for s in (-1,1):
            z=.085*s
            m.patch([(s*.126-.029,.15,z+.10),(s*.126+.029,.15,z+.10),(s*.126+.03,.219,z+.045),(s*.126-.03,.219,z+.045)],'portrait',tile_uv(5))
            m.orb((s*.126,.035,z+.170),(.028,.025,.021),'rust',12)
            # The gusset opens sideways over the upper hip, underneath the mesh hem.
            panel([(s*.186,.832,.08),(s*.216,.864,.055),(s*.198,1.12,.092),(s*.165,1.201,.114)],8)
            line([(s*.078,1.416,.082),(s*.142,1.358,.102),(s*.19,1.297,.098)],.003,'orange')
    if d=='after-hours' and n==11:
        # Two visible vinyl sleeves sit between the bag's front and back gussets.
        for j in range(3):
            m.box(at(-.25,.852+j*.007,.032-j*.010),(.216,.075+j*.008,.004),'burgundy' if j==1 else 'paper')
        pocket(-.25,.798,.084,.112,.041,6)
        for s in (-1,1):
            z=s*.085
            for y in (.222,.234):
                m.form([(s*.126,y,z,.103,.104),(s*.126,y+.008,z,.104,.105)],'portrait',17,7)
            for j in range(6):
                t=j*.49;m.tube([(s*.126+.100*sin(t),.225,z+.102*cos(t)),(s*.126+.101*sin(t),.214+(j%2)*.003,z+.104*cos(t))],.0015,'seam',5)
    if d=='out-there' and n==11:
        for s in (-1,1):
            z=s*.085
            m.form([(s*.126,.135,z,.080,.081),(s*.126,.144,z,.077,.086),(s*.126,.24,z,.077,.085),(s*.126,.26,z,.074,.082)],'portrait',18,5,.021)
            m.ring((s*.126+s*.029,.25,z+.085),.013,.006,.0028,'olive',12)
            panel([(s*.131-.053,.487,.107+z*.58),(s*.131+.052,.491,.107+z*.58),(s*.131+.055,.554,.1+z*.58),(s*.131-.051,.569,.105+z*.58)],8)
        m.form([(*at(-.150,.808,-.114),.091,.077),(*at(-.141,.832,-.146),.127,.084),(*at(-.122,1.075,-.164),.123,.067),(*at(-.111,1.112,-.125),.094,.055)],'portrait',18,6,.018)
        for s in (-1,1):panel([(s*.040,1.351,.151),(s*.012,1.366,.153),(s*.029,1.425,.085),(s*.064,1.412,.095)],7)
    if d=='fieldnotes' and n==10:
        for s in (-1,1):
            cx=s*.131;z=s*.085*.58
            panel([(cx-.058,.494,.119+z),(cx+.055,.494,.119+z),(cx+.059,.669,.115+z),(cx-.060,.692,.111+z)],5)
    if d=='fieldnotes' and n==12:
        line([(-.17,.957,.094),(-.190,.953,0),(-.139,.962,-.107),(-.013,.968,-.142),(.144,.963,-.106),(.185,.956,-.010),(.169,.956,.098)],(.016,.005),'portrait',9,6)
        for j in range(2):
            s=1 if j else -1
            line([(-.076,.975,-.137),(-.069+s*.047,.998,-.141),(-.063+s*.059,.988,-.145),(-.070,.961,-.144),(-.077+s*.029,.80,-.147)],(.009,.004),'lapel',6)
        m.box(at(-.078,.966,-.142),(.036,.025,.005),'gold')
    if d=='fieldnotes' and n==2:
        for s in (-1,1):
            panel([(s*.118-.012,1.298,.147),(s*.118+.012,1.298,.147),(s*.124+.012,1.335,.145),(s*.124-.012,1.335,.145)],8)
            line([(s*.118-.010,1.300,.151),(s*.118+.010,1.329,.151)],.0016,'red')


def wrist(m, e, w, cuff, side, d, n):
    from mesh import blend,vec
    def sleeve(a,b,lo,hi,slot):
        m.tube([blend(e,w,a),blend(e,w,b)],(lo,hi),'portrait',15,slot)
    if d=='home' and n==13:
        sleeve(.77,.99,.049,.043,8)
        c=blend(e,w,.983)
        m.ring(c+vec((side*.029,0,.022)),.010,.015,.003,'graphite',14)
    if d=='foundry' and n==10:
        axis=(vec(w)-vec(e)).normalized()
        u=axis.cross(vec((0,1,0)))
        if u.length<.1:u=axis.cross(vec((1,0,0)))
        u.normalize();v=axis.cross(u)
        from math import sin,cos,tau
        if not hasattr(m,'fitting_anchors'):m.fitting_anchors={}
        if side==1:
            m.fitting_anchors[7]=blend(e,w,.956)+vec((side*.039,0,.013))
            sleeve(.89,.998,.046,.039,7)
            # Oblique yarns follow the wrist instead of projecting a flat swatch.
            for j in range(18):
                braid=[]
                for k in range(5):
                    t=k/4;angle=tau*j/18+.32*t
                    braid.append(blend(e,w,.897+.091*t)+(u*cos(angle)+v*sin(angle))*(.047-.006*t))
                m.tube(braid,.0017,'navy' if j%2 else 'graphite',5)
            m.box(blend(e,w,.956)+vec((side*.039,0,.013)),(.013,.025,.020),'silver')
        else:
            sleeve(.77,.90,.063,.056,8)
            centre=blend(e,w,.837)+vec((side*.056,0,.016))
            m.fitting_anchors[8]=centre+vec((side*.009,0,.004))
            m.box(centre,(.013,.049,.043),'indigo')
            m.orb(centre+vec((side*.009,0,.004)),(.008,.012,.012),'gold',14)
