"""Cut panels for the walking residents, in the 1.75 m rig's bind coordinates."""
import math

# Cross sections of a lined hip jacket. The rear storm yoke falls lower than the shoulder front.
JACKET = [
    (.985,.151,.093), (1.000,.158,.099), (1.027,.160,.101),
    (1.075,.166,.104), (1.15,.165,.108), (1.23,.177,.112),
    (1.309,.189,.114), (1.365,.204,.106), (1.405,.193,.088),
    (1.433,.141,.072), (1.452,.068,.056),
]


def swath(mesh, rows, weight, tone, reverse=False):
    grid = [[mesh.vertex(p, weight(i, *p)) for p in row] for i, row in enumerate(rows)]
    for i, (a, b) in enumerate(zip(grid, grid[1:])):
        for j in range(len(a)-1):
            face = [a[j], a[j+1], b[j+1], b[j]]
            mesh.face(list(reversed(face)) if reverse else face, tone(i))


def dress_jacket(mesh, trunk):
    def surface(x, y, relief=0, back=False):
        for a, b in zip(JACKET, JACKET[1:]):
            if y <= b[0]:
                t = min(1, max(0,(y-a[0])/(b[0]-a[0])))
                w, d = [a[k]+t*(b[k]-a[k]) for k in (1,2)]
                z = math.sqrt(max(.012,1-(x/w)**2))*d + relief
                return (x,y,-z if back else z)
        raise ValueError(y)
    # A recessed base is visible at the collar and front zip. Two continuously
    # curved panels overlap across the ribs and taper independently into the waistband.
    mesh.rings([(0,y,0,w,d) for y,w,d in JACKET],16,trunk,
               lambda i:'rib' if i in (0,1,9) else 'shirt')
    for side in (-1,1):
        rows=[]
        edges=[]
        for y,w,d in JACKET[1:]:
            opening=.006+max(0,y-1.34)*.255
            strip=[surface(side*(opening+(w*.946-opening)*t),y,.0035)
                   for t in (0,.24,.51,.77,1)]
            rows.append(strip if side>0 else strip[::-1])
            edges.append([surface(side*x,y,.0047) for x in (opening,opening+.006)])
        swath(mesh,rows,trunk,lambda i:'rib' if i==0 else 'shirt')
        swath(mesh,[r if side>0 else r[::-1] for r in edges],trunk,lambda i:'zip')
        # Slanted welt opens into a recessed pocket behind a raised canvas lip.
        for y,depth,tone in [(1.087,.005,'zip'),(1.091,.008,'welt')]:
            pts=[surface(side*x,y+(x-.065)*.64+dy,depth) for x,dy in
                 ((.064,0),(.136,0),(.136,.009),(.064,.009))]
            order=pts if side>0 else pts[::-1]
            mesh.face([mesh.vertex(p,trunk(0,*p)) for p in order],tone)
        # Folded collar leaf returns around the neck, with a visible darker underside.
        corners=[(side*.010,1.373,.101),(side*.077,1.398,.086),
                 (side*.066,1.464,.054),(side*.027,1.47,.057)]
        inner=[(x,y,z-.004) for x,y,z in corners]
        for points,tone in [(corners,'welt'),(inner[::-1],'rib')]:
            mesh.face([mesh.vertex(p,trunk(0,*p)) for p in (points if side>0 else points[::-1])],tone)
        for i,p in enumerate(corners):
            j=(i+1)%4
            mesh.face([mesh.vertex(q,trunk(0,*q)) for q in (p,corners[j],inner[j],inner[i])],'rib')
    # The yoke wraps over the shoulder blades. Its raised lower seam casts a narrow shadow.
    rows=[]
    for y,relief in [(1.295,.006),(1.305,.008),(1.354,.006),(1.403,.005)]:
        rows.append([surface(x,y+abs(x)*.073,relief,True) for x in (-.155,-.09,0,.09,.155)])
    swath(mesh,rows,trunk,lambda i:'welt' if i==0 else 'rib',True)


def face_features(head, weight):
    # Set the small everyday features into the face. The close portrait adds
    # individual lids, lip expression and a fuller nasal bridge on top of this surface.
    skull=[(1.551,.061,.066,.013),(1.585,.074,.075,.005),
           (1.622,.081,.077,-.003),(1.668,.079,.075,-.007)]
    def point(x,y,lift):
        a,b=next((a,b) for a,b in zip(skull,skull[1:]) if a[0]<=y<=b[0])
        t=(y-a[0])/(b[0]-a[0])
        w,d,z=[a[i]+(b[i]-a[i])*t for i in (1,2,3)]
        return (x,y,z+d*math.sqrt(max(0,1-(x/w)**2))+lift)
    for sign in (-1,1):
        cx=sign*.033
        for y,width,height,lift,tone in [(1.620,.018,.009,.0007,'cream'),(1.620,.007,.008,.0015,'ink')]:
            contour=[point(cx+width*math.cos(i*math.tau/12),y+height*math.sin(i*math.tau/12),lift) for i in range(12)]
            center=head.vertex(point(cx,y,lift+.0004),weight(0,0,0,0))
            rim=[head.vertex(p,weight(0,*p)) for p in contour]
            for i in range(12):
                head.face((center,rim[i],rim[(i+1)%12]),tone)
        xvals=[cx+dx for dx in (-.018,-.009,0,.010,.018)]
        swath(head,[[point(x,1.640+dy+math.cos((x-cx)/.019*1.5)*.005,.0017) for x in xvals]
                    for dy in (0,.004)],weight,lambda i:'ink')
    swath(head,[[point(x*w,y,l*(1-abs(x)**1.4)) for x in (-1,-.55,0,.55,1)]
                for y,w,l in [(1.583,.010,.004),(1.592,.016,.015),(1.599,.012,.012),(1.615,.007,.004),(1.629,.004,.001)]],
          weight,lambda i:'skin')
    swath(head,[[point(x,1.565+y+abs(x)*.11,.0013) for x in (-.021,-.011,0,.011,.021)]
                for y in (-.001,.002)],weight,lambda i:'lip')


def trouser_and_shoe(pants, shoe, sign, leg_weight, foot_weight):
    # Bias-cut knee panels and the lower edge of a welt. Each follows its leg's own rig weights.
    for y0,y1,tone in [(.477,.485,'seam'),(.485,.55,'knee')]:
        rows=[]
        for y in (y0,y1):
            points=[(sign*.093+dx,y+dx*sign*.17,.021+.072*math.sqrt(1-(dx/.067)**2)+.002)
                    for dx in (-.053,-.028,0,.028,.053)]
            rows.append(points)
        swath(pants,rows,leg_weight,lambda i:tone)
    # A tongue and three crossing lace pairs sit on the upper, clear of the flexing sole.
    for y,z,width in [(.079,.133,.022),(.093,.108,.023),(.107,.075,.022)]:
        for slant in (-1,1):
            rows=[[(sign*.093+dx,y+dy+dx*.11*slant,z-dx*.28*slant-dy*1.5) for dx in (-width,0,width)]
                  for dy in (0,.0035)]
            swath(shoe,rows,foot_weight,lambda i:'lace')
