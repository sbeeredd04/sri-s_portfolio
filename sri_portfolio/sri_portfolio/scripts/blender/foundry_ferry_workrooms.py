"""North quay elevations. Blender +Y faces the ferry, Z is height. All fittings stay indoors."""

from math import cos, sin, pi

PALETTE.update(pressIron="344D50", pressOxide="AE553B", pressLight="DF8A58",
               pressPaper="ECD9AC", pressShade="74493B", pressInk="263D43",
               reviewBlue="345A68", reviewRail="315058", reviewCream="DED5B9",
               reviewGold="C69D57", reviewAqua="729998", reviewNight="314449",
               quayCoat="427392", quaySkin="A0775D", quayBoot="313F43")


def profile(mesh, points, front, rear, face, edge, back=None):
    """Solid extruded in Y from an elevation outline (x,height)."""
    a = [(x, front, z) for x, z in points]
    b = [(x, rear, z) for x, z in points]
    mesh.face(a, face)
    mesh.face(list(reversed(b)), back or face)
    for i in range(len(a)):
        j = (i+1) % len(a)
        mesh.face([a[j], a[i], b[i], b[j]], edge)


def operator(mesh, x, y, base, facing):
    # Three fitted sections form the apron and collar. Both wrists reach the
    # proof surface, while the rear foot is planted beneath the load-bearing hip.
    for dx,dy in [(-.115,-.085),(.115,.095)]:
        yy=y+dy
        mesh.box((x+dx,yy+.035*facing,base+.063),(.15,.27,.12),"quayBoot")
        mesh.rod((x+dx,yy,base+.12),(x+dx*.8,y,base+.81),.084,"reviewNight",5)
    rings=[]
    for z,center,width,depth in [(.73,-.02,.19,.12),(1.17,.035,.238,.135),(1.36,.09,.185,.096)]:
        rings.append([(x+cos(i*pi/3)*width,y+(center+sin(i*pi/3)*depth)*facing,base+z) for i in range(6)])
    for a,b in zip(rings,rings[1:]):
        for i in range(6):
            j=(i+1)%6;mesh.face([a[i],a[j],b[j],b[i]],"quayCoat")
    mesh.rod((x,y+.10*facing,base+1.34),(x,y+.165*facing,base+1.62),.119,"quaySkin",7)
    mesh.rod((x,y+.16*facing,base+1.54),(x,y+.16*facing,base+1.65),.134,"pressInk",7)
    for side,end in [(-1,.36),(1,.26)]:
        elbow=(x+side*.25,y+.21*facing,base+1.04)
        mesh.rod((x+side*.18,y+.06*facing,base+1.26),elbow,.077,"quayCoat",5)
        mesh.rod(elbow,(x+side*.16,y+end*facing,base+.98),.054,"quaySkin",5)


def gitcue(s, t, gl, wall_top):
    # A full-height glazed press hall. A solid east ground pier still carries
    # the public editorial board. Set the northlight glass behind real returns.
    wall(s,(-7,7,.18,wall_top),(0,5.26,0),(1,0,0),(0,1,0),
         [(-6.46,2.76,.66,9.38),(3.13,6.46,4.64,9.38),(3.16,6.46,.39,4.37)],"studioOchre",depth=.48)
    for lo,hi,bottom in [(-6.46,2.76,.66),(3.13,6.46,4.64)]:
        glass_quad(gl,lo,hi,4.87,bottom,9.38)
        for x in [lo,hi]:
            t.box((x,4.88,(bottom+9.38)/2),(.105,.19,9.38-bottom),"pressIron")
        for z in [bottom,4.62,7.13,9.36]:
            if z>=bottom:t.box(((lo+hi)/2,4.94,z),(hi-lo,.14,.11),"pressIron")
    for x in [-3.26,-.17,4.84]:
        low=4.64 if x>3 else .66
        t.box((x,4.90,(9.38+low)/2),(.083,.17,9.38-low),"pressIron")
    # Three folded load frames meet the rake of the original northlights.
    # A deep inner cheek, triangular haunch and light edge catch oblique sun.
    for x in [-6.55,-2.17,2.22]:
        outline=[(x,.22),(x+.28,.22),(x+.38,6.26),(x+1.55,9.85),
                 (x+3.58,11.39),(x+3.55,11.67),(x+1.09,10.04),(x+.04,7.25)]
        profile(s,outline,5.40,4.98,"pressOxide","pressLight","pressShade")
    # Printing rollers and a continuous paper web, visible in elevation.
    # The top roll unspools into the tensioner, then passes the proofing bench.
    for cx,cz,r in [(-3.65,5.45,1.24),(-.62,3.37,.63)]:
        low=1.02
        for offset in [-.48,.48]:
            profile(t,[(cx-.65,low),(cx+.65,low),(cx+.13,cz+.12),(cx-.13,cz+.12)],
                    3.30+offset,3.18+offset,"pressIron","reviewRail")
        t.rod((cx,2.81,cz),(cx,3.93,cz),r,"pressShade",20)
        t.rod((cx,3.91,cz),(cx,3.97,cz),r*.89,"pressPaper",20)
        t.rod((cx,3.97,cz),(cx,4.01,cz),r*.27,"pressIron",12)
        for a in [.4,2.55,4.65]:
            p=(cx+cos(a)*r*.36,3.994,cz+sin(a)*r*.36)
            q=(cx+cos(a)*r*.77,3.994,cz+sin(a)*r*.77)
            t.rod(p,q,.031,"pressShade",4)
    path=[(-4.64,6.18),(-4.25,6.56),(-3.66,6.70),(-3.14,6.59),(-.45,3.99),
          (-.18,3.83),(.01,3.57),(.01,3.31),(-.25,2.97),(-1.84,1.85),(-2.33,1.21),(-4.96,1.14)]
    for a,b in zip(path,path[1:]):
        s.face([(a[0],2.91,a[1]),(b[0],2.91,b[1]),(b[0],3.88,b[1]),(a[0],3.88,a[1])],"pressPaper")
    for x in [-5.0,-2.4]:
        t.box((x,3.70,.66),(.15,.96,.96),"pressIron")
    s.box((-3.7,3.62,1.09),(3.05,1.01,.12),"timber")
    operator(s,-4.7,2.87,.18,1)
    # Service shutter behind the original editorial board. Sloped overlapping
    # leaves give the ink cabinet a visibly deep ventilated front.
    s.box((4.81,5.10,2.38),(3.31,.14,3.99),"pressInk")
    for i in range(7):
        z=.57+i*.49
        s.face([(3.21,5.25,z+.44),(6.41,5.25,z+.44),(6.41,5.46,z+.11),(3.21,5.46,z+.11)],"pressOxide" if i%3 else "pressShade")
        s.face([(3.21,5.46,z+.11),(6.41,5.46,z+.11),(6.41,5.47,z+.065),(3.21,5.47,z+.065)],"pressLight")
    s.box((4.82,5.35,4.17),(3.30,.22,.20),"pressIron")


def agentex(s, t, gl, wall_top):
    # One continuous saw-cut into the green masonry. The ground-level return at
    # east retains the independent biography panel in the visitor gallery.
    wall(s,(-6.5,6.5,.18,wall_top),(0,5.26,0),(1,0,0),(0,1,0),
         [(-5.93,2.87,.78,4.15),(-5.93,5.93,4.83,7.98)],"studioSage",depth=.48,
         interior="agentexLimewash",reveal="agentexStone")
    # Upper gallery is a folded observation oriel. Its offset glass, deep
    # head and battered keel create changing reflections along the quay.
    profile_line=[(-5.93,4.66),(-4.70,5.43),(-1.75,5.43),(-.86,4.87),
                  (2.44,4.87),(3.26,5.43),(4.84,5.43),(5.93,4.66)]
    for (x0,y0),(x1,y1) in zip(profile_line,profile_line[1:]):
        gl.face([(x0,y0,4.92),(x1,y1,4.92),(x1,y1,7.90),(x0,y0,7.90)],"glass")
        for z,z2,dy,shade in [(4.92,4.57,-.27,"reviewBlue"),(7.88,8.23,-.16,"reviewCream")]:
            s.face([(x0,y0,z),(x1,y1,z),(x1,y1+dy,z2),(x0,y0+dy,z2)],shade)
        t.rod((x0,y0,7.12),(x1,y1,7.12),.043,"reviewRail",4)
    for x,y in profile_line:t.box((x,y,6.42),(.088,.12,3.04),"reviewRail")
    # Two unequal ventilation cowls draw through the glazed control gallery.
    # Each hood has a rounded heel, a visibly open throat and a slanted crown.
    for cx,w,top in [(-3.2,4.38,11.58),(3.66,2.54,10.74)]:
        y0,y1=1.63,4.85
        section=[(y0,8.65),(y0+.16,9.30),(y0+.62,top-.94),(y0+1.28,top-.35),
                 (y1-.32,top),(y1,top-.12),(y1,top-.35),(y1-.37,top-.30),
                 (y0+1.46,top-.61),(y0+.88,top-1.12),(y0+.48,9.12),(y0+.39,8.65)]
        def crown(x,y,z):
            # The lifting lip is cambered across the mouth and leans toward the
            # larger intake. It shows its actual cross-section from the ferry.
            u=2*(x-cx)/w
            rise=max(0,min(1,(z-8.70)/(top-8.70)))
            return (x,y-.20*u*u*rise,z+rise*(.28*u-.93*u*u))
        xs=[cx+(i/8-.5)*w for i in range(9)]
        for (ya,za),(yb,zb) in zip(section,section[1:]):
            for x0,x1 in zip(xs,xs[1:]):
                s.face([crown(x0,ya,za),crown(x1,ya,za),crown(x1,yb,zb),crown(x0,yb,zb)],
                       "reviewAqua" if ya<y1-.32 else "reviewGold")
        for x in [xs[0],xs[-1]]:
            s.face([crown(x,y,z) for y,z in section],"reviewCream")
            s.face([crown(x,y,z) for y,z in [(y0+.45,8.70),(y1-.11,8.70),(y1-.11,top-.38),(y0+1.46,top-.61)]],"reviewBlue")
        for i in range(3):
            z=9.08+i*(top-9.24)/3
            for x0,x1 in zip(xs,xs[1:]):
                s.face([crown(x0,y1-.25,z),crown(x1,y1-.25,z),crown(x1,y1-.48,z+.13),crown(x0,y1-.48,z+.13)],"reviewGold")
        for x0,x1 in zip(xs,xs[1:]):
            s.face([crown(x0,y1-.69,8.75),crown(x1,y1-.69,8.75),crown(x1,y1-.69,top-.28),crown(x0,y1-.69,top-.28)],"reviewNight")
    # A reading bench pairs the original and edited proof on inclined boards.
    # Fittings hang indoors in front of a deep blue service wall, leaving the
    # pedestrian exhibition and its front shipwright loft intact.
    floor=4.65
    s.box((-1.35,2.39,6.03),(7.65,.12,2.77),"reviewBlue")
    for x in [-4.80,1.65]:
        t.box((x,3.90,floor+.43),(.16,.82,.86),"reviewRail")
    s.box((-1.55,3.85,floor+.86),(7.28,.83,.14),"agentexBronze")
    for x in [-3.70,-1.68]:
        a,b=x-.86,x+.86
        s.face([(a,4.20,floor+.94),(b,4.20,floor+.94),(b,3.79,floor+2.22),(a,3.79,floor+2.22)],"reviewNight")
        s.face([(a+.13,4.17,floor+1.06),(b-.13,4.17,floor+1.06),(b-.13,3.84,floor+2.10),(a+.13,3.84,floor+2.10)],"pressPaper")
        for i,width in enumerate([1.01,.79,1.11,.87]):
            z=1.91-.17*i;y=3.84+(2.10-z)*.32+.014
            s.face([(a+.24,y,floor+z),(a+.24+width,y,floor+z),(a+.24+width,y-.013,floor+z+.044),(a+.24,y-.013,floor+z+.044)],"reviewBlue")
    operator(s,-.08,3.37,floor,1)
    for x in [-3.54,.48]:
        t.rod((x,3.95,8.21),(x,3.95,7.72),.021,"reviewRail",5)
        t.rod((x,3.95,7.63),(x,3.95,7.71),.25,"reviewGold",12)
        s.rod((x,3.95,7.61),(x,3.95,7.63),.20,"pressPaper",12)
    # The inward-facing plaster exhibit is 4.6 m wide. Its shore side becomes
    # the back of the flat-file archive. The files slide entirely inside the
    # masonry reveal; the visitor-facing screen and its shadow line stay clear.
    s.box((-.02,5.20,2.13),(4.69,.11,3.68),"reviewNight")
    for i in range(6):
        z=.84+i*.41
        y=5.32 if i!=3 else 5.39
        s.box((-.03,y,z),(4.58,.17,.35),"agentexBronze" if i<2 else "reviewRail")
        t.box((-.03,y+.094,z+.068),(2.12,.031,.048),"reviewGold")
    profile(s,[(-2.36,3.49),(2.33,3.49),(2.33,3.97),(-2.36,3.97)],5.43,5.24,"reviewBlue","reviewGold")
    # Narrow fixed lights at the ground are independent of the upper folded bay.
    glass_quad(gl,-5.93,2.87,4.93,.79,4.15)
    for x in [-5.93,-2.48,2.48,2.87]:
        t.box((x,4.98,2.46),(.087,.14,3.37),"reviewRail")
    s.box((-1.53,5.14,.74),(8.88,.46,.14),"agentexStone")
    s.box((-.79,4.15,4.27),(9.7,2.0,.13),"reviewNight")
    # Vertical fins carry the return to the masonry at the board pier.
    for x in [3.30,4.02,4.74,5.46]:
        profile(s,[(x,.27),(x+.18,.27),(x+.44,3.75),(x+.18,4.06)],
                5.47,5.10,"reviewCream","reviewBlue")
