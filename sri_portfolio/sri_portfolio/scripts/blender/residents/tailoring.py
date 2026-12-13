"""Patterned garment volumes over an articulated work pose; front is local +Z."""
import math
from math import sin,cos,pi,exp
from mesh import vec,blend,TAU

def head(body, base, hair, tilt, seed):
    ox,oy,oz=base
    def local(x,y,z):
        return (ox+x*.88,oy+(y*cos(tilt)-z*sin(tilt))*.92,oz+(y*sin(tilt)+z*cos(tilt))*.87)
    width={'coils':1.11,'puff':1.055,'swept-crop':.94,'silver-crop':1.075}.get(hair,1.)
    jaw=[(.000,.036,.068,.035),(.018,.062,.085,.033),(.046,.080,.095,.026),(.078,.101,.103,.016),(.114,.110,.102,.011),(.147,.115,.105,.008),(.181,.117,.104,.004),(.211,.112,.100,0),(.242,.095,.094,-.004),(.264,.070,.067,-.004),(.278,.033,.039,-.007)]
    rows=[];uvs=[];skin=body.palette['skin']
    paper=body.palette.get("papermaker",False)
    if paper:
        # Extra rings articulate the nose tip, alae and underside of the lip.
        # The broad cast head outline remains tied to the original fit.
        refined=[]
        for left,right in zip(jaw,jaw[1:]):
            refined.append(left)
            for h in (.057,.065,.089,.100,.124,.159,.172):
                if left[0]<h<right[0]:
                    t=(h-left[0])/(right[0]-left[0])
                    refined.append((h,*[a+t*(b-a) for a,b in zip(left[1:],right[1:])]))
        jaw=refined+[jaw[-1]]
    for h,rx,rz,offset in jaw:
        row=[];tex=[]
        for j in range(49):
            a=-pi+TAU*j/48;x=rx*sin(a);front=max(0,cos(a))
            # Brow ridge, orbital hollows, tip, philtrum, cheek and lower lip
            # sit on the same continuous surface as the registered pigment.
            nose=.039*exp(-((h-.099)/.030)**2-(x/.026)**2)+.018*exp(-((h-.133)/.039)**2-(x/.020)**2)
            orbit=-.012*exp(-((h-.148)/.014)**2-((abs(x)-.046)/.024)**2)
            cheek=.008*exp(-((h-.108)/.032)**2-((abs(x)-.064)/.025)**2)
            lip=.005*exp(-((h-.063)/.012)**2-(x/.040)**2)
            row.append(local(x*width,h,offset+rz*cos(a)+(nose+orbit+cheek+lip)*front**2))
            u=.5+sin(a)*.498 if abs(a)<=.5*pi else (.006 if a<0 else .994)
            v=max(.006,min(.994,1-h/.271))
            tex.append((u*255/512,1-v*255/512))
        rows.append(row);uvs.append(tex)
    # The back of the head is subsequently covered by the shaped hair cap.
    if paper:
        from papermaker import draw_face
        def skin_shade(i,j):
            h=jaw[i][0]
            a=-pi+TAU*j/48
            return .91+.09*max(0,cos(a))-.055*exp(-((h-.159)/.043)**2)*abs(sin(a))
        body.rows(rows,'skin',shading=skin_shade,face_texture=lambda i,j:uvs[i][j])
        def surface(x,h,depth):
            i=next(i for i,row in enumerate(jaw[1:]) if row[0]>=h)
            t=(h-jaw[i][0])/(jaw[i+1][0]-jaw[i][0])
            rx,rz,off=[jaw[i][k]+t*(jaw[i+1][k]-jaw[i][k]) for k in (1,2,3)]
            front=math.sqrt(max(0,1-(x/rx)**2))
            nose=.039*exp(-((h-.099)/.030)**2-(x/.026)**2)+.018*exp(-((h-.133)/.039)**2-(x/.020)**2)
            orbit=-.012*exp(-((h-.148)/.014)**2-((abs(x)-.046)/.024)**2)
            cheek=.008*exp(-((h-.108)/.032)**2-((abs(x)-.064)/.025)**2)
            lip=.005*exp(-((h-.063)/.012)**2-(x/.040)**2)
            return local(x*width,h,off+rz*front+(nose+orbit+cheek+lip)*front**2+depth)
        draw_face(body,surface)
    else:
        body.rows(rows,'portrait',face_texture=lambda i,j:uvs[i][j])
    for side in [-1,1]:
        body.orb(local(side*.111,.109,.004),(.021,.034,.018),'skin',14)
        body.tube([local(side*.123,.092,.015),local(side*.131,.112,.011),local(side*.123,.130,.001)],.004,'cheek',6)
        if seed%4 in (0,1) and not body.palette.get("wholeLook"):body.orb(local(side*.121,.084,.010),(.006,.008,.005),'gold',8)
    full=body.palette.get('wholeLook')
    textured=full and not body.palette.get('papermaker') and hair not in ('headwrap','shaved')
    curly=hair in ('coils','puff','short-curls','cropped-waves','curly-bob','twists','red-crop')
    hcol='hair';hair_top='silk';rows=[]
    def scalp(a,q):
        # Longer nape, a swept temple and an asymmetric parted hairline at front.
        low=.061+.145*((cos(a)+1)/2)**1.55-.025*exp(-((a-.40)/.45)**2)
        if hair in ('silver-bob','curly-bob'):low-=.097*(1-max(0,cos(a))**2)
        if hair in ('low-bun','puff','silver-crop'):low+=.022*max(0,cos(a))**2+.012*sin(2*a)
        if hair in ('swept-crop','wavy-taper','layered'):low+=.033*sin(a)-.039*exp(-((a+.4)/.4)**2)
        if hair in ('coils','puff','short-curls','cropped-waves'):low+=.023
        if paper:low+=.016*sin(1.5*a+.28)*max(0,cos(a))+.015*exp(-((abs(a)-.94)/.22)**2)
        if full and not body.palette.get('papermaker') and hair!='headwrap':
            low+=max(0,.240-low)*max(0,cos(a))**1.5
        if hair=='shaved':low=.194-.102*(1-cos(a))*.5
        y=low+((.282 if hair=='shaved' else .299)-low)*q;rr=math.sqrt(max(.006,1-((y-.151)/.150)**2))
        rear=.013*(1-cos(a))*.5
        radius=.12 if hair=='shaved' else .133 if hair in ('silver-bob','coils','puff','curly-bob','twists') else .128
        fuzz=(.0065*(sin(a*18+q*38)*cos(a*7-q*33)+.42*cos(a*29-q*64))) if hair in ('coils','puff','short-curls','cropped-waves') and not paper else 0
        if paper:
            # Sculpt shallow clumps into the scalp, along the side part.
            # A low-amplitude wave at the temple breaks the continuous cap edge.
            ridge=cos(6*a+3*q+1.32*sin(a*2))+.46*cos(11*a-4*q+.73)
            fuzz=.0022*ridge*(1-.70*q)
        # The hair shell sits outside the sloped forehead, including at its front seam.
        return local((radius*rr+fuzz)*width*sin(a),y,((.121 if full else .132)*rr+fuzz)*cos(a)-rear)
    ring_n=66 if hair in ('puff','coils') else 42
    ring_h=16 if hair in ('puff','coils') else 10
    for k in range(ring_h+1):
        rows.append([scalp(-pi+TAU*j/ring_n,k/ring_h) for j in range(ring_n+1)])
    def hair_uv(i,j):
        # Projection uses the same eye registration as the frontal face. At the
        # back the hair repeats a crop of the subject's crown on the same sheet.
        a=-pi+TAU*j/ring_n
        yy=(rows[i][j][1]-oy)/.92
        u=.5+sin(a)*.495
        v=(1.07-(1-yy/.271))/1.36
        if cos(a)<0: v=.81+.13*sin(i*1.12+j*.23);u=.48+.27*sin(a+i*.27)
        return ((514+u*250)/512,1-(2+v*250)/512)
    body.rows(rows,'portrait' if textured else 'accent' if hair=='headwrap' else hcol,
              face_texture=hair_uv if textured or paper else False)
    if full and curly and not paper:
        # Interlocking short coils grow tangentially along the scalp. Open
        # silhouettes at the crest keep the natural edge of the studied hair.
        for j in range(57 if hair not in ('curly-bob','twists') else 75):
            a=-pi+TAU*((j*.6180339)%1)
            q=.10+.84*((j*.41421+.09)%1);p=vec(scalp(a,q))
            length=.002+.002*(.5+.5*sin(j*4.8))
            turn=.0045 if hair=='cropped-waves' else .0065
            loop=[p+vec((turn*cos(t)*cos(a),length*(sin(t)-.5),-turn*cos(t)*sin(a)+.003*sin(t)*cos(a))) for t in (.1,.7,1.45,2.1,2.78,3.36)]
            body.tube(loop,[.002,.0037,.0042,.004,.003,.0018],hcol if j%5 else hair_top,5)
    if hair=='headwrap':
        for band in range(6):
            ribbon=[scalp(-pi+TAU*j/36,.18+band*.125+.037*sin(TAU*j/36+band*.49)) for j in range(37)]
            body.tube(ribbon,.0038,'mint',6,1)

    if hair in ('layered','wavy-taper'):
        for j in range(12):
            a=-1.14+j*.18
            lock=[scalp(a+.47*(k/6), .76-k*.094) for k in range(7)]
            body.tube(lock,[.001,.003,.004,.0045,.004,.002,.001],hcol if j%3 else hair_top,7)
    if hair=='puff':
        umbra=[]
        for k in range(13):
            angle=-pi*.49+pi*.98*k/12
            cloud=[]
            for j in range(43):
                a=TAU*j/42;r=1+.099*sin(a*12+angle*7)*cos(angle*8-a*3)
                cloud.append(local(.020+.116*cos(angle)*sin(a)*r,.296+.093*sin(angle)*r,-.080+.094*cos(angle)*cos(a)*r))
            umbra.append(cloud)
        body.rows(umbra,hcol)
    for j in range((8 if full else 22) if not curly and hair not in ('headwrap','shaved') else 0):
        angle=-pi+TAU*(j+.32)/30
        arc=[scalp(angle+(.48+.08*sin(j))*(k/8)*sin(angle+.45),k/9.2) for k in range(9)]
        tone='silverHair' if (hair in ('silver','silver-bob','silver-crop') and j%3!=0) or (abs(angle+.65)<.24 and seed%3!=1) else hair_top if j%3==1 else hcol
        body.tube(arc,[.001,.0016,.002,.0021,.002,.002,.0015,.0012,.0008],tone,6)
    if hair in ('bun','silver','loose','braid','wrap','low-bun'):
        center=local(.020,.154 if hair=='low-bun' else .214,-.112);body.orb(center,(.066,.064,.059),hcol,18)
        for j in range(7):
            a=j*.75
            body.tube([local(.020+.044*sin(a+t),.212+.041*cos(a+t),-.151-.016*sin(t)) for t in [0,.4,.8,1.2,1.6,2.0]],.004,'silverHair' if hair=='silver' and j%2==0 else hair_top,5)
    if hair in ('braid','copper-braid'):
        for i in range(5):
            body.orb(local(.025*sin(i*2.9),.180-i*.030,-.111-i*.006),(.032-i*.002,.035,.029-i*.002),hcol,12)
    if hair=='wrap':
        band=[[local(.124*sin(a),.202+q+.013*cos(a),.116*cos(a)-.008) for a in [-pi+TAU*j/30 for j in range(31)]] for q in [0,.027]]
        body.rows(band,'accent',slot=1)


def shoe(m,x,y,z,footwear,style):
    skate=footwear=='skates'; sole=.065 if skate else .010
    toe=.119 if footwear=='boots' else .13
    widths=[(.014,.066,.100,.026),(.035,.079,.138,.053),(.072,.080,.135,.055),(.110,.074,.115,.035),(.161,.062,.081,0)]
    for outline,tone in [([(.00,.076,.140,.048),(.013,.080,.141,.048),(.025,.080,.138,.047)],'sole'),(widths,'boot')]:
        m.form([(x,y+sole+yy,z+zz,rx,rz) for yy,rx,rz,zz in outline],tone,20,3)
    tongue=[(x-.030,y+sole+.091,z+.131),(x+.030,y+sole+.091,z+.131),(x+.028,y+sole+.171,z+.064),(x-.028,y+sole+.171,z+.064)]
    m.patch(tongue,'bootLight')
    for k in range(4):
        a=.095+.015*k; zz=.144-.018*k
        m.tube([(x-.029,y+sole+a,z+zz),(x+.027,y+sole+a+.007,z+zz-.003)],.0035,'lace',5)
    if footwear=='boots':
        # Separated forefoot/heel lugs and the padded heel cup from the boot sheet.
        for zz in (-.051,-.012,.091,.137):
            for side in (-1,1):m.box((x+side*.043,y+.011,z+zz),(.033,.020,.021),'sole')
        m.tube([(x-.052,y+.122,z-.042),(x,y+.138,z-.055),(x+.052,y+.122,z-.042)],.008,'bootLight',7)
    if skate:
        m.box((x,y+.063,z+.053),(.058,.018,.197),'metal')
        m.orb((x,y+.035,z+.165),(.026,.024,.025),'orange',10)
        for side in (-1,1):
            for wheelz in (-.050,.123):
                m.tube([(x+side*.069,y+.034,z+wheelz),(x+side*.088,y+.034,z+wheelz)],.032,'orange',14)


def garment(m,v,stance,seed):
    style,coat,sleeve,pants,accent,tool,stance,footwear,hair=v
    drop={'crouch':.27,'kneel':.50,'seated':.44,'dig':.09,'work':.035}.get(stance,0)
    lean={'work':.093,'sight':.059,'kneel':.119,'dig':.14,'crouch':.19,'seated':.061,'sew':.051}.get(stance,.022)
    hip_z=-.18 if stance in ('seated','kneel','crouch') else 0
    def at(x,y,z):
        return (x,y-drop,z+hip_z+lean*max(0,min(1,(y-.78)/.60)))
    for side in (-1,1):
        stagger=.085*side
        if stance in ('kneel','crouch','dig'): stagger=.22*side
        if stance=='seated': stagger=.30+.085*side
        foot=(side*.126,0,stagger)
        knee=(side*.132,.51-.51*drop,stagger*.58+drop*.90)
        hip=at(side*.09,.867,.004)
        crop=.057 if tool=='record' and style=='jersey' else .042 if pants=='oliveCargo' else 0
        ankle=vec(foot)+vec((0,.158+crop,.003))
        a=vec(ankle);k=vec(knee);h=vec(hip)
        pants_points=[a,blend(a,k,.10),blend(a,k,.135),blend(a,k,.19),blend(a,k,.60),blend(a,k,.90),k,
                      blend(k,h,.085),blend(k,h,.135),blend(k,h,.20),blend(k,h,.55),blend(k,h,.95),h]
        trouser_cut=[(.074,.079),(.080,.085),(.083,.088),(.077,.079),(.076,.083),(.083,.084),(.087,.088),
                    (.075,.078),(.087,.090),(.091,.094),(.105,.110),(.114,.114),(.111,.112)]
        drape=1.28 if pants=='washedBlack' else 1.15 if pants=='canvasCream' else 1.0
        hems=[(rx*drape,rz*drape) if i<9 else (rx,rz) for i,(rx,rz) in enumerate(trouser_cut)]
        if pants=='shorts':
            m.tube([a,blend(a,k,.42),blend(a,k,.78),k],[(.043,.049),(.059,.064),(.061,.062),(.071,.068)],'skin',16)
            m.tube([a,blend(a,k,.34)],[(.050,.056),(.057,.060)],'linen',16,1)
            pants_points=pants_points[6:];hems=hems[6:]
        m.tube(pants_points,hems,'pants',18,0)
        # The outseam follows the knee flexion and terminates at the turned cuff.
        seampts=[(p.x+side*(.08*drape if i<7 else .095),p.y,p.z+.006) for i,p in enumerate(pants_points[2:-1])]
        m.tube(seampts,.0026,'seam',5)
        shoe(m,*foot,footwear,style)
    torso=[(.784,.191,.125),(.799,.204,.135),(.820,.206,.132),(.875,.199,.128),(.934,.182,.119),(1.000,.166,.116),
           (1.070,.170,.121),(1.154,.182,.132),(1.228,.200,.143),(1.303,.208,.143),(1.360,.223,.125),(1.394,.201,.109),(1.428,.119,.088),(1.443,.080,.070)]
    m.form([(*at(0,y,.003),rx,rz) for y,rx,rz in torso],'garmentSurface' if style in ('shirt','coverall','jersey') else 'sleeve',30,4 if style in ('shirt','coverall','jersey') else 0,.028)
    def panel(boundaries,tone,slot=0):
        rows=[]
        for y,width,z in boundaries:
            x0,yy,zz=at(0,y,z);rows.append([(x0+(u/12-.5)*width,yy,zz+.018*(1-(2*u/12-1)**2)) for u in range(13)])
        m.rows(rows,tone,slot=slot,close=False)
    if style in ('smock','coat','field','vest','jacket'):
        hem=.56 if style in ('smock','coat') else .78 if style in ('jacket','field') else .84
        shell=[(hem,.224,.151),(hem+.015,.229,.15),(hem+.08,.218,.146),(.91,.202,.141),(1.04,.190,.132),(1.19,.195,.148),(1.30,.216,.154),(1.393,.211,.124),(1.42,.126,.095)]
        m.form([(*at(0,y,.0),rx,rz) for y,rx,rz in shell],'garmentSurface',32,4,.035)
        for side in (() if m.palette.get('wholeLook') else (-1,1)):
            # Separate lapel facets fold away from an open V and lap over the shirt.
            m.patch([at(side*.053,1.447,.066),at(side*.130,1.403,.119),at(side*.13,1.343,.153),at(side*.074,1.327,.165),at(side*.026,1.219,.170)],'lapel')
            m.patch([at(side*.067,1.345,.167),at(side*.025,1.22,.170),at(0,1.216,.171),at(0,1.418,.109)],'sleeve')
        for i in range(0 if m.palette.get('wholeLook') else 4):m.orb(at(.024,.897+i*.075,.153),(.006,.006,.005),'metal',8)
    if style in ('apron','bib','tartan'):
        apron='accent' if style in ('apron','tartan') else 'coat'
        hem=.657 if style=='bib' else .59
        panel([(hem,.333,.158),(hem+.018,.337,.159),(.80,.353,.161),(.94,.322,.148),(1.06,.274,.146),(1.305,.179,.163)],apron,4)
        for sign in (-1,1):
            m.tube([at(sign*.135,1.415,.07),at(sign*.122,1.398,.113),at(sign*.088,1.294,.173)],(.016,.006),'accent',6,1)
            m.orb(at(sign*.082,1.293,.181),(.007,.008,.004),'metal',8)
        # A crossed back strap takes the load from the bib down to the waist tie.
        for side in (-1,1):
            m.tube([at(side*.135,1.415,.071),at(side*.133,1.422,-.060),at(side*.052,1.275,-.143),at(-side*.11,1.03,-.116),at(-side*.16,.93,-.075)],(.012,.004),'accent',6,1)
        if style=='tartan':
            for k in range(4):m.tube([at(-.15,.678+k*.056,.174),at(0,.678+k*.056,.180),at(.15,.678+k*.056,.174)],.0046,'red',5)
    if style in ('field','jacket'):
        # The stowed rain hood is a projected crescent anchored at both shoulder seams.
        m.tube([at(-.13,1.39,-.036),at(-.11,1.375,-.099),at(-.065,1.320,-.135),at(0,1.292,-.145),at(.074,1.321,-.134),at(.133,1.393,-.042)],
               [(.027,.021),(.038,.028),(.053,.037),(.060,.039),(.050,.033),(.024,.020)],'coat',13,0)
    if style in ('coverall','bib'):
        for side in (-1,1):
            knee=at(side*.120,.568,.11+(.085*side))
            px,py,pz=knee
            m.patch([(px-.048,py+.033,pz),(px+.060,py+.036,pz),(px+.057,py-.045,pz+.003),(px-.047,py-.055,pz+.003)],'pocket')
    # Shaped patch pocket with turned top, side stitching and a dropped corner.
    z=.176 if style in ('apron','bib','tartan') else .161
    if not m.palette.get('wholeLook'):m.patch([at(.011,.923,z),at(.118,.920,z-.008),at(.117,.850,z-.004),at(.081,.831,z),at(.013,.841,z+.002)],'pocket')
    if not m.palette.get('wholeLook'):m.tube([at(.009,.921,z+.005),at(.056,.924,z+.006),at(.119,.919,z)],.0045,'seam',5)
    if style in ('coverall','shirt','field','jersey') and v[1] not in ('pistachio','lichen') and not m.palette.get('transitLook'):
        m.form([(*at(0,.932,0),.197,.14),(*at(0,.959,0),.192,.139)],'belt',26,3)
        m.box(at(0,.945,.142),(.052,.034,.012),'metal')
    m.form([(*at(0,1.398,.002),.066,.067),(*at(0,1.479,.014),.064,.069),(*at(0,1.501,.012),.071,.077)],'skin',20)
    if style in ('bib','apron','tartan','jersey'):
        # The light shirt has a turned neckline rather than two stiff coat points.
        m.tube([at(-.076,1.441,.060),at(-.046,1.416,.095),at(0,1.409,.109),at(.046,1.416,.095),at(.076,1.441,.060)],.006,'cuff',7)
    elif m.palette.get('wholeLook'):
        for s in (-1,1):
            m.patch([at(s*.066,1.441,.072),at(s*.095,1.422,.082),at(s*.080,1.395,.113),at(s*.044,1.419,.106)],'lapel')
    else:
        for s in (-1,1):
            m.patch([at(s*.075,1.449,.072),at(s*.111,1.412,.099),at(s*.059,1.383,.126),at(s*.015,1.411,.113)],'lapel')
    head(m,at(0,1.463,.018),hair, .19 if stance in ('work','kneel','read','dig','sew') else .035,seed)
    if style in ('field','vest') and seed%2==1:
        m.tube([at(-.165,1.393,.082),at(-.097,1.273,.162),at(.008,1.106,.167),at(.116,.90,.128),at(.160,.844,.095)],(.019,.008),'belt',7,3)
    return at
