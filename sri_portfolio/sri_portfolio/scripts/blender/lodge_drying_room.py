"""Northlight drying room beside the field-press porch. All measurements are metres."""
from mathutils import Vector


def build(room, masonry, zinc, glazing, uv, iron):
    # Quarter-turn this bay against the vacant side of the porch. The
    # split-shake lodge and its entrance occupy the land behind the press.
    outputs=(room,masonry,zinc,glazing)
    room,masonry,zinc,glazing=(type(mesh)() for mesh in outputs)
    # A single-slope clerestory clears the lower roof over the press. The
    # wall carrying it sits behind the old rear header on its own foundation.
    west, east, back, front = -1.44, 1.90, -2.90, -1.47
    eave, high = 3.65, 4.32
    def height(z):
        return eave + (z-back)*(high-eave)/(front-back)

    def quad(mesh, corners, normal, coords, tone):
        pts=[Vector(p) for p in corners]
        if (pts[1]-pts[0]).cross(pts[2]-pts[0]).dot(Vector(normal))<0:
            pts.reverse()
            coords=coords[::-1]
        mesh.face(pts,coords,tone)

    def board(corners, normal, row, shade=.9):
        # The atlas contains six actual swatches of sawn timber. Give each
        # 1.6–2 m course its own grain, rotated along its physical length.
        low=(row%6)*64
        quad(room,corners,normal,[uv(13,low+6),uv(724,low+6),uv(724,low+56),uv(13,low+56)],
             (shade,shade*.95,shade*.83))

    def blank(mesh,corners,normal,tone):
        quad(mesh,corners,normal,[uv(0,0)]*4,tone)

    for x in (west+.12,.16,east-.12):
        for z in (back+.12,front-.12):
            masonry.rock(x,-.95,z,.42,.91,.47,round((x+6)*3-z))
    for z in (back+.12,front-.12):
        room.plank((west,-.095,z),(east,-.095,z),.19,.17)
    # Floor ends at the open threshold behind the press. Floorboards are
    # short lengths on joists, with their butt joints staggered between rows.
    for i in range(8):
        z0=back+i*(front-back)/8; z1=z0+(front-back)/8-.005
        joints=(west,-.27,1.12,east) if i%2 else (west,.17,east)
        for j,(a,b) in enumerate(zip(joints,joints[1:])):
            board([(a,.012,z0),(b-.004,.012,z0),(b-.004,.012,z1),(a,.012,z1)],(0,1,0),i+j)

    # Lapped western-red-cedar weatherboards, with projecting drip noses.
    for side,x in ((-1,west),(1,east)):
        for row in range(22):
            y=.015+row*.192
            if y>=high-.07: break
            for j in range(2):
                z0=back+j*(front-back)/2
                z1=z0+(front-back)/2-.003
                # Clip every course to the rake so the top is fully closed.
                z0=max(z0,back+(y-eave)*(front-back)/(high-eave))
                if z0>=z1: continue
                y0,y1=min(y+.189,height(z0)),min(y+.189,height(z1))
                board([(x+side*.024,y,z0),(x+side*.024,y,z1),(x,y1,z1),(x,y0,z0)],
                      (side,0,0),row+j,.82+((row+2*j)%4)*.034)
    for row in range(19):
        y=.015+row*.192
        for j in range(4):
            a=west+j*(east-west)/4;b=a+(east-west)/4-.004
            board([(a,y,back-.024),(b,y,back-.024),(b,y+.19,back),(a,y+.19,back)],
                  (0,0,-1),row+j,.74+row%4*.03)

    # The band of glazing lights the hanging screens above the porch roof.
    sill=3.13
    for j in range(6):
        a=west+j*(east-west)/6;b=a+(east-west)/6
        blank(glazing,[(a,sill,front),(b,sill,front),(b,4.205,front),(a,4.205,front)],
              (0,0,1),(1,1,1))
        room.plank((a,sill,front+.014),(a,4.22,front+.014),.066,.084,bevel=.004)
    room.plank((east,sill,front),(east,4.22,front),.066,.084,bevel=.004)
    for y in (sill,4.21):
        room.plank((west,y,front+.025),(east,y,front+.025),.108,.096,bevel=.007)
    # Planked front surrounds the door and the existing observation sash.
    # The side passage keeps the drying rack and hot stove outside the public aisle.
    for a,b,lo,hi in ((west,-1.31,.03,sill),(-1.31,-.39,2.16,sill),(-.39,east,.03,sill)):
        rows=round((hi-lo)/.19)
        for i in range(rows):
            y=lo+i*(hi-lo)/rows
            n=max(1,round((b-a)/1.5))
            for j in range(n):
                x=a+j*(b-a)/n;xx=x+(b-a)/n-.004
                board([(x,y,front+.012),(xx,y,front+.012),(xx,y+(hi-lo)/rows-.004,front),(x,y+(hi-lo)/rows-.004,front)],(0,0,1),i+j,.80)
    for x in (-1.33,-.36):
        room.plank((x,.01,front+.065),(x,2.15,front+.065),.067,.112,bevel=.005)
    room.plank((-1.36,2.16,front+.065),(-.33,2.16,front+.065),.113,.094)
    board([(-1.37,.016,-1.58),(-.32,.016,-1.58),(-.32,.016,-1.28),(-1.37,.016,-1.28)],(0,1,0),2)

    for x in (west+.12,.16,east-.12):
        room.plank((x,height(back)-.12,back),(x,height(front)-.12,front),.12,.20,across=(1,0,0))
    # Profiled zinc pans and cap use the same material as the porch roof.
    a,b=west-.20,east+.20; z0,z1=back-.23,front+.18
    for i in range(14):
        x=a+i*(b-a)/14;xx=x+(b-a)/14
        fold=[(x,.018),(x+.012,.047),(x+.029,.008),(xx-.012,.008),(xx,.018)]
        for (l,yl),(r,yr) in zip(fold,fold[1:]):
            blank(zinc,[(l,height(z0)+yl,z0),(r,height(z0)+yr,z0),
                        (r,height(z1)+yr,z1),(l,height(z1)+yl,z1)],(0,1,0),(1,1,1))
    for z in (z0,z1):
        room.plank((a,height(z)-.035,z),(b,height(z)-.035,z),.098,.095,bevel=.004)
    # An exterior stone flue draws the drying stove. The stone throat and
    # projecting cap stand apart from the timber wall. A metal collar spans
    # the gap to the indoor stove below the clerestory.
    x,z=west-.43,-2.09
    # The masonry has a continuous dark core at the joints. Alternate
    # long and short split-granite faces at each corner with a shallow bevel.
    room.plank((x,-.9,z),(x,5.15,z),.557,.583,finish=iron,bevel=.026)
    for course in range(22):
        y=-.85+course*.272
        radius=.344 if course<16 else .303
        for side,(nx,nz) in enumerate(((0,1),(1,0),(0,-1),(-1,0))):
            tx,tz=nz,-nx
            starts=[-radius,-radius+.245,radius] if (side+course)%2 else [-radius,radius]
            for j,(start,end) in enumerate(zip(starts,starts[1:])):
                a,b=start+.005,end-.005
                outer=radius+.009*((course*3+side+j)%3)
                h=.258+.003*((course+side)%2)
                def at(t,k,d):
                    return (x+t*tx+d*nx,y+k,z+t*tz+d*nz)
                corners=[at(a,0,radius-.008),at(b,0,radius-.008),at(b-.012,.018,outer),
                         at(b-.007,h-.020,outer),at(b-.022,h,radius-.007),
                         at(a+.009,h,radius-.007),at(a+.004,h-.013,outer),at(a+.012,.021,outer)]
                left=31+((course*71+side*17+j*59)%145);top=434+((course*19+side*67)%188)
                coords=[uv(left+(q[0]*tx+q[2]*tz-x*tx-z*tz-a)*196,top-(q[1]-y)*176) for q in corners]
                tint=.67+.055*((course+side+j*2)%5)
                quad(masonry,corners,(nx,0,nz),coords,(tint,tint*.98,tint*.94))
    masonry.rock(x,5.12,z,.77,.14,.79,132)
    room.pin((x,5.25,z),(x,5.43,z),.15,iron,12)
    room.pin((x,1.39,z),(west+.64,1.39,z),.098,iron,10)
    # The iron drying stove feeds that collar. It stands on a granite hearth
    # with its ash door and a horizontal handle facing the open aisle.
    sx=west+.78
    masonry.rock(sx,.011,z,.65,.085,.76,163)
    for dx in (-.17,.17):
        for dz in (-.19,.19):
            room.pin((sx+dx,.083,z+dz),(sx+dx,.24,z+dz),.033,iron)
    room.plank((sx,.22,z),(sx,.84,z),.45,.48,finish=iron,bevel=.047)
    room.plank((sx+.205,.51,z-.16),(sx+.205,.51,z+.16),.036,.36,finish=iron)
    room.pin((sx+.242,.56,z-.08),(sx+.242,.56,z+.08),.017,iron)
    room.pin((sx,.84,z),(sx,1.39,z),.098,iron,10)
    room.pin((west+.64,1.39,z),(sx+.035,1.39,z),.098,iron,10)
    # The inside lining closes the daylight gaps behind the lapped boards.
    for x in (west+.050,east-.050):
        board([(x,.01,back),(x,.01,front),(x,4.29,front),(x,3.63,back)],
              (1 if x<0 else -1,0,0),4,.65)
    for i in range(4):
        x=west+i*(east-west)/4;xx=x+(east-west)/4
        board([(x,.01,back+.043),(xx,.01,back+.043),(xx,3.63,back+.043),(x,3.63,back+.043)],
              (0,0,1),i,.70)
    # A slotted drying rack gives the skylit room a readable working purpose.
    for x in (.06,1.46):
        for z in (-2.78,-2.40):
            room.plank((x,.02,z),(x,1.86,z),.069,.074)
    for y in (.32,.59,.86,1.13,1.40,1.67):
        for z in (-2.77,-2.41):
            room.plank((.05,y,z),(1.47,y,z),.055,.045)
        for x in (.24,.76,1.32):
            room.plank((x,y,-2.76),(x,y,-2.42),.056,.027)

    # Both parts of the lodge share the existing cedar atlas and exterior
    # zinc / glass materials. Append this bay in Blender XY (Z is height).
    for target,source in zip(outputs,(room,masonry,zinc,glazing)):
        start=len(target.vertices)
        target.vertices.extend([(-y-1.10,x+.38,z) for x,y,z in source.vertices])
        target.faces.extend([tuple(start+i for i in face) for face in source.faces])
        target.uvs.extend(source.uvs)
        target.tones.extend(source.tones)
