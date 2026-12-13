"""Fixed sun-control and daylight instruments for the working studios. Blender Z-up."""
import math

CSDNA_Z=-1.35
CSDNA_RADIUS=2.53

MESA_CENTRES=(-3.72,0,3.72)
MESA_HALF_WIDTH=1.18
MESA_Z=(-2.35,2.15)

def mesa_roof(roof,w,d,datum):
    # The two perimeter strips and four intermediate strips bound three wells.
    # The browser frame uses +Z out front, Blender uses -Y out front.
    front,back=-MESA_Z[1],-MESA_Z[0]
    def slab(x0,x1,y0,y1):
        roof.box(((x0+x1)/2,(y0+y1)/2,datum-.10),(x1-x0,y1-y0,.20),"concrete")
    slab(-w/2,w/2,-d/2,front)
    slab(-w/2,w/2,back,d/2)
    lo=-w/2
    for x in MESA_CENTRES:
        slab(lo,x-MESA_HALF_WIDTH,front,back)
        lo=x+MESA_HALF_WIDTH
    slab(lo,w/2,front,back)


def imaging_roof(roof,w,d,datum):
    # A square curb meets the circular clear aperture with ruled spandrels.
    cy=-CSDNA_Z
    r=CSDNA_RADIUS
    for xl,xr,yl,yr in [(-w/2,-r,-d/2,d/2),(r,w/2,-d/2,d/2),
                         (-r,r,-d/2,cy-r),(-r,r,cy+r,d/2)]:
        roof.box(((xl+xr)/2,(yl+yr)/2,datum-.1),(xr-xl,yr-yl,.20),"concrete")
    for i in range(48):
        def point(j,outer,top):
            a=math.tau*j/48;u,v=math.cos(a),math.sin(a)
            scale=r/max(abs(u),abs(v)) if outer else r
            return (u*scale,cy+v*scale,datum if top else datum-.20)
        for top in (True,False):
            pts=[point(i,True,top),point(i+1,True,top),point(i+1,False,top),point(i,False,top)]
            roof.face(pts if top else list(reversed(pts)),"concrete")
        roof.face([point(i,False,True),point(i+1,False,True),point(i+1,False,False),point(i,False,False)],"firedIvory")

def colors(palette, names=None):
    tones=dict(ceramicBlue="214F77", deepFrit="19374D", porcelainBlue="94B7C0",
                   firedIvory="DFD9BD", celadon="65B1AB", phosphor="ACDBBA",
                   oxidizedBronze="A27652", lensBlack="273740")
    palette.update({k:v for k,v in tones.items() if names is None or k in names})

def extrusion(mesh, section, start, end, axis, face, edge):
    """Closed, folded section. Axis X uses points (Y,Z), axis Y uses (X,Z)."""
    def xyz(t, uv):
        return (t, uv[0], uv[1]) if axis == 'x' else (uv[0], t, uv[1])
    a, b = [[xyz(t, p) for p in section] for t in (start, end)]
    mesh.face(a, face); mesh.face(list(reversed(b)), face)
    for j in range(len(a)):
        k=(j+1)%len(a)
        mesh.face([a[j],a[k],b[k],b[j]], edge if j in (0,len(a)-1) else face)

def portal(mesh,x,y,z,radius,depth,width,face,inner):
    # A real annular opening in the lamp housing; no solid disc over the light.
    for j in range(14):
        a=j*math.tau/14;b=(j+1)*math.tau/14
        def p(rad,q,off):return (x+math.cos(q)*rad,y+off,z+math.sin(q)*rad)
        a0,a1=[p(radius,t,0) for t in (a,b)];b0,b1=[p(radius-width,t,0) for t in (a,b)]
        mesh.face([a0,a1,b1,b0],face)
        mesh.face([a0,p(radius,a,depth),p(radius,b,depth),a1],face)
        mesh.face([b1,p(radius-width,b,depth),p(radius-width,a,depth),b0],inner)

def fixed_studio(shell, metal, roof, name,w,d,z):
    # All feet bear on the roof slab or existing facade. Public door widths,
    # workshop rail equipment and the side-window opening remain independent.
    front=-d/2; back=d/2
    if name=='agentex':
        for side in (-1,1):
            x=side*(w*.5-.92)
            section=[(front+.65,z-.06),(front+1.08,z+.96),(front+2.22,z+1.17),
                     (front+3.5,z+.77),(front+3.5,z+.52),(front+2.27,z+.87),
                     (front+1.38,z+.65),(front+1.20,z-.06)]
            extrusion(roof,section,x-.56,x+.56,'x','firedIvory','ceramicBlue')
            for k in range(3):
                metal.box((x,front+1.28+k*.52,z+.59+k*.046),(1.10,.063,.12),'deepFrit')
            # The rain conveyance returns from the cowl into an enamel
            # scupper with a tapered race beside the public window.
            at=side*(w*.5-.43)
            sec=[(front+.11,.30),(front-.07,.30),(front-.07,2.71),
                 (front-.12,3.0),(front-.12,3.54),(front+.12,3.78)]
            extrusion(shell,sec,at-.24,at+.24,'x','ceramicBlue','firedIvory')
        # Paired bottom edges return into a shared collection channel.
        for level,margin in [(z-.14,.25),(z-.42,.78)]:
            metal.box((0,front+.015,level),(w-margin,.20,.17),'ceramicBlue')
    elif name=='gitcue':
        # Three clerestories step one tooth at a time across the long body.
        for i,(x,elev) in enumerate([(-3.5,.51),(-.1,.94),(3.3,1.39)]):
            sec=[(back-3.26,z),(back-2.66,z+elev),(back-1.71,z+elev+.31),
                 (back-.45,z+.13),(back-.45,z)]
            extrusion(roof,sec,x-1.12,x+1.12,'x','ceramicBlue','firedIvory')
        for side in [-1,1]:
            # A continuous dark telemetry shoulder carries the arched collector
            # down each solid jamb. Its three stepped enamel registers face the road.
            x=side*(w/2-1.30)
            section=[(front+.23,.18),(front-.092,.18),(front-.092,2.20),
                     (front-.23,2.47),(front-.23,5.02),(front-.10,5.46),(front+.21,5.46)]
            extrusion(shell,section,x-.27,x+.27,'x','ceramicBlue','deepFrit')
            for i in range(3):
                metal.box((x,front-.23,2.69+i*.52),(.54,.082,.19),'celadon' if i<2 else 'firedIvory')
    elif name=='mesa':
        for x in MESA_CENTRES:
            for off in (-MESA_HALF_WIDTH,MESA_HALF_WIDTH):
                roof.box((x+off,-sum(MESA_Z)/2,z+.065),(.12,MESA_Z[1]-MESA_Z[0]+.18,.13),"firedIvory")
        # A solid exhibition lintel protects the recessed register over the door.
        lip=[(front+.05,3.62),(front-.26,3.62),(front-.30,3.79),
             (front-.15,3.99),(front+.11,4.02),(front+.11,3.68)]
        extrusion(shell,lip,-w*.31,w*.31,'x','ceramicBlue','firedIvory')
        for side in [-1,1]:
            x=side*(w*.5-.37)
            sec=[(front-.095,1.03),(front-.095,z-.14),(front+.12,z-.14),(front+.12,1.03)]
            extrusion(shell,sec,x-.16,x+.16,'x','ceramicBlue','firedIvory')
    elif name=='csdna':
        for k in range(16):
            a,b=k*math.tau/16,(k+1)*math.tau/16
            def foot(t): return (CSDNA_RADIUS*math.cos(t),-CSDNA_Z+CSDNA_RADIUS*math.sin(t),z+.076)
            metal.rod(foot(a),foot(b),.088,'ceramicBlue',10)
        # The two edge shutters share the sight line of the upper instruments.
        # Their slanted, cropped irises are built into the wall beside the door.
        for side in [-1,1]:
            x=side*(w/2-1.04)
            portal(shell,x,front-.11,2.82,.77,.15,.18,'ceramicBlue','firedIvory')
            for i in range(3):
                metal.box((x,front-.14,1.25+i*.26),(.94-i*.10,.14,.11),'celadon')
    elif name=='soda':
        # A branching service spine crosses the community room. Its four outlets
        # terminate at short hooded work bays on the side of the original hall.
        for i in range(4):
            y=front+1.1+i*(d-2.3)/3
            sec=[(-w*.46,z-.04),(-w*.44,z+.55),(-w*.33,z+1.0),(-w*.17,z+.60),
                 (-w*.17,z+.42),(-w*.32,z+.69),(-w*.42,z+.35),(-w*.42,z-.04)]
            extrusion(roof,sec,y-.25,y+.25,'y','ceramicBlue','firedIvory')
            metal.rod((-w*.32,y,z+.88),(-w*.02,y+.47,z+.26),.083,'oxidizedBronze',6)
        metal.rod((-w*.32,front+.7,z+.85),(-w*.32,back-.68,z+.85),.12,'celadon',6)
        # The public notice and gathering bay ends in a paired, branching
        # service riser on the solid jamb, clear of the door and existing work rail.
        for side in [-1,1]:
            x=side*(w/2-.76)
            sec=[(front+.11,.23),(front-.09,.23),(front-.09,2.14),
                 (front-.225,2.45),(front-.225,3.21),(front+.11,3.59)]
            extrusion(shell,sec,x-.26,x+.26,'x','celadon','ceramicBlue')
    elif name=='world':
        for k in range(3):
            width=3.65-k*.75
            roof.bevel_box((0,back-2.14,z+.1+k*.18),(width,2.71-k*.48,.16),.095,'ceramicBlue' if k%2==0 else 'firedIvory')
    elif name=='aether':
        # The balcony shell is fixed while the ground-floor doors fold. The
        # branching upper mullions shoulder a low grazing-light collector.
        for x in (-3.65,0,3.65):
            y=-4.25
            for side in (-1,1):
                sec=[(x-.08,z-3.06),(x-.08,z-2.23),(x+side*1.02-.06,z-.43),
                     (x+side*1.02+.06,z-.43),(x+.08,z-2.18),(x+.08,z-3.06)]
                extrusion(metal,sec,y-.07,y+.07,'y','ceramicBlue','firedIvory')
            roof.bevel_box((x,back-2.0,z+.34),(2.47,.96,.13),.052,'celadon')
            for off in (-.80,.80):
                roof.rod((x+off,back-2.0,z+.02),(x+off,back-2.0,z+.31),.068,'ceramicBlue',6)
