"""A four-bay north-lit wet room. Coordinates are metres, +Z faces the garden."""
from math import ceil, cos, floor, sin, tau
from build_harbor_launch import box, closed_tube, face, beam, rod
from build_made_studio import PALETTE


def reeded_panel(mesh, width, section):
    """Pressed glass. Each station returns the two ends of one vertical flute."""
    # Both perimeter edges finish at a trough, so the glass beds in its channel.
    steps = 2 * ceil(width / .060)
    for i in range(steps):
        lo, hi = section(i / steps, .003 * (i % 2))
        next_lo, next_hi = section((i + 1) / steps, .003 * ((i + 1) % 2))
        ring = [lo, next_lo]
        if next_hi != next_lo:
            ring.append(next_hi)
        if hi != lo:
            ring.append(hi)
        face(mesh, ring, 'reedGlass' if i%2 else 'reedShade')


def proof_window(body, x, front):
    """A glazed proof case behind the street window, above a white brick plinth."""
    w, bottom, top = 1.04, .89, 2.14
    rear = front - .33
    box(body,x,(top+bottom)/2,rear,w,top-bottom,.045,'proofBlue')
    for xx in (x-w/2, x+w/2):
        box(body,xx,(top+bottom)/2,rear+.10,.035,top-bottom,.21,'iron')
    box(body,x,bottom,rear+.11,w+.06,.063,.26,'maple')
    box(body,x,top,rear+.11,w+.06,.042,.26,'iron')
    box(body,x+.10,1.57,rear+.033,.46,.59,.018,'paper')
    # A two-colour relief proof of the coast, registered inside its paper margins.
    for yy, tone in ((1.475,'ink'),(1.525,'proofBlue')):
        face(body,[(x-.086,yy,rear+.045),(x+.284,yy,rear+.045),
                   (x+.284,yy+.069,rear+.045),(x+.146,yy+.105,rear+.045),
                   (x+.04,yy+.054,rear+.045),(x-.086,yy+.085,rear+.045)],tone)
    for xx in (x-.084, x+.28):
        box(body,xx,1.837,rear+.052,.042,.049,.018,'bronze')


def chalk_portal(body, left, right, front):
    """A bonded brick surround with a deep, shadowed soffit at the public bay."""
    bottom, soffit, top = .143, 2.34, 2.80
    jamb = .23
    exterior = front+.105
    brick_tones = ('brickChalk', 'brickSalt', 'brickWash', 'brickPearl')
    courses = ((left, left+jamb, bottom, soffit), (right-jamb, right, bottom, soffit),
               (left, right, soffit, top))
    for x0,x1,y0,y1 in courses:
        box(body,(x0+x1)/2,(y0+y1)/2,exterior-.124,x1-x0,y1-y0,.248,'mortar')
        row_count = round((y1-y0)/.079)
        for row in range(row_count):
            y = y0 + row*(y1-y0)/row_count
            yy = y + (y1-y0)/row_count-.005
            offset = .123*(row%2)
            for column in range(floor((x0-left+offset)/.246), ceil((x1-left+offset)/.246)):
                x = max(x0,left+column*.246-offset)
                xx = min(x1,left+(column+1)*.246-offset-.006)
                if xx <= x: continue
                face(body,[(x,y,exterior+.003),(xx,y,exterior+.003),
                           (xx,yy,exterior+.003),(x,yy,exterior+.003)],
                          brick_tones[(row+column*3)%4])
    # This is the gasket in the reveal. The entrance stays flush to the floor.
    box(body,(left+right)/2,soffit-.024,front-.07,right-left-2*jamb,.048,.17,'iron')
    for x in (left+jamb+.016,right-jamb-.016):
        box(body,x,(bottom+soffit)/2,front-.07,.032,soffit-bottom,.14,'iron')


def finishing_bench(body):
    """Integrated dry counter, stock drawers and hand screw press opposite the vat."""
    left,right = -2.39,1.38
    center = (left+right)/2
    z = -2.19
    box(body,center,.205,z,right-left-.14,.125,.44,'iron')
    box(body,center,.542,z,right-left-.045,.60,.50,'oakEdge')
    box(body,center,.878,z,right-left,.066,.59,'maple')
    # Flat files can actually open towards the aisle, below the drying lines.
    bay = (right-left-.12)/3
    for col in range(3):
        x=left+.06+(col+.5)*bay
        for row in range(3):
            y=.34+row*.195
            box(body,x,y,z+.259,bay-.018,.184,.022,'maple')
            box(body,x,y+.045,z+.278,.196,.018,.023,'iron')
    # A two-post nipping press. Its movable platen rests on a stack of felts.
    x=.65
    box(body,x,.951,z,.63,.08,.44,'iron')
    for i in range(3):
        box(body,x,1.004+i*.025,z,.47,.024,.32,'rag' if i%2==0 else 'paper')
    box(body,x,1.095,z,.54,.066,.37,'steelDark')
    for dx in (-.26,.26):
        rod(body,(x+dx,.97,z),(x+dx,1.57,z),.033,'steelEdge',10)
    box(body,x,1.55,z,.61,.096,.105,'iron')
    rod(body,(x,1.123,z),(x,1.75,z),.025,'steelDark',10)
    # Horizontal hand wheel and offset grip share a spindle with the platen.
    ring=[(x+.19*cos(i*tau/20),1.74,z+.19*sin(i*tau/20)) for i in range(20)]
    closed_tube(body,ring,(0,1,0),.016,6,'iron')
    for i in range(3):
        a=i*tau/3
        rod(body,(x,1.74,z),(x+.185*cos(a),1.74,z+.185*sin(a)),.011,'steelDark',6)
    rod(body,(x+.19,1.74,z),(x+.19,1.83,z),.018,'oakEdge',8)


def build_wet_room(body, panes):
    west, east, back, front = -3.94, 1.62, -2.59, 1.07
    width, depth = east-west, front-back
    center, mid = (west+east)/2, (back+front)/2
    PALETTE.update(weatheredTimber="625952")
    box(body,center,-.08,mid,width+.10,.37,depth+.10,'stone')
    # The last drying bay bridges the eroded cliff. Two pile caps sew the
    # suspended corner into the rock-supported slab beneath the next frame.
    for z in (back+.20,mid):
        box(body,west+.94,-.36,z,1.97,.205,.20,'weatheredTimber')
        for x in (west+.14,west+1.70):
            rod(body,(x,-1.70,z),(x,-.454,z),.104,'weatheredTimber',12)
            rod(body,(x,-.57,z),(x,-.526,z),.109,'steelDark',12)
    beam(body,(west+.14,-1.07,back+.20),(west+.14,-.46,mid),.08,.105,'weatheredTimber')
    # The floor falls towards the rear wash channel. Finish flush to the visitor threshold.
    for i in range(18):
        w=width/18
        box(body,west+(i+.5)*w,.121,mid,w-.003,.046,depth,'stoneLight' if i%4 else 'lime')
    PALETTE.update(reedGlass='DDE2DB',reedShade='A7ABA8',zinc='707C83',zincFold='AEB6B5',proofBlue='354C8A',brickChalk='D8D7D0',brickPearl='D2D1C9',brickSalt='D6D4CC',brickWash='DAD9D3',mortar='BFC1B8')
    finishing_bench(body)
    box(body,west,1.42,mid,.14,2.58,depth,'mortar')
    head,sill=2.38,.42
    j0,j1=back+.39,front-.38
    for za,zb in ((back,j0),(j1,front)):
        box(body,east,1.42,(za+zb)/2,.14,2.58,zb-za,'mortar')
    for ya,yb in ((.13,sill),(head,2.71)):
        box(body,east,(ya+yb)/2,(j0+j1)/2,.14,yb-ya,j1-j0,'mortar')
    face(panes,[(east-.035,sill,j0),(east-.035,head,j0),(east-.035,head,j1),(east-.035,sill,j1)],'glassSmoke')
    for zz in (j0,(j0+j1)/2,j1):
        box(body,east-.023,(sill+head)/2,zz,.09,head-sill,.045,'iron')
    for y in (sill,head):
        box(body,east-.02,y,mid,.16,.055,j1-j0,'steelEdge')
    box(body,center,1.42,back,width,.14+2.44,.14,'lime')
    # Exposed limewashed stretcher bond, with a recessed mortar bed. Only draw
    # the visible face of each brick. Stagger half-bricks at the end returns.
    for x in (west-.073,east+.073):
        for row in range(30):
            y=.16+row*.085
            count=floor(depth/.255)+2
            for col in range(count):
                z=max(back,back+(col-(row%2)*.5)*.255)
                zz=min(front,back+(col+1-(row%2)*.5)*.255-.008)
                if zz<=z: continue
                spans=[(z,zz)]
                if x>east and y+.076>sill and y<head:
                    spans=[(z,min(zz,j0)),(max(z,j1),zz)]
                for a,b in spans:
                    if b-a<.008: continue
                    points=[(x,y,a),(x,y+.076,a),(x,y+.076,b),(x,y,b)]
                    face(body,points if x>east else points[::-1],('brickChalk','brickPearl','brickSalt','brickWash')[(row*7+col*3)%4])
    # Birch frames carry the four roof monitors. The public vat bay is left open.
    for i in range(5):
        x=west+i*width/4
        for z in (back+.085,front-.085):
            if z<0 or i!=3:
                box(body,x,1.44,z,.12,2.60,.14,'maple')
        box(body,x,2.69,mid,.12,.17,depth,'maple')
    box(body,center,2.68,back,width+.12,.25,.18,'maple')
    box(body,west+width/4,2.68,front,width/2,.25,.18,'iron')
    chalk_portal(body,center-.12,east+.07,front)
    for i in range(4):
        left=west+i*width/4
        peak=left+.19
        right=left+width/4
        a,b=back-.09,front+.10
        low,high=2.78,3.64
        # The steep face transmits north light, the shallow zinc roof drains to the gutter.
        def slope_section(t, relief):
            z = a + t*(b-a)
            return (left-relief,low,z),(peak-relief,high,z)
        reeded_panel(panes,b-a,slope_section)
        face(body,[(peak,high,a),(peak,high,b),(right,low,b),(right,low,a)],'zinc')
        for seam in range(1,6):
            zz=a+seam*(b-a)/6
            beam(body,(peak,high+.008,zz),(right,low+.008,zz),.020,.020,'zincFold')
        for zz in (a,b):
            # The triangular end lights are reeded from the sill up to the raking cap.
            for x0,x1,y0,y1 in ((left,peak,low,high),(peak,right,high,low)):
                def end_section(t, relief):
                    x = x0 + t*(x1-x0)
                    z = zz + (relief if zz==b else -relief)
                    return (x,low,z),(x,y0+t*(y1-y0),z)
                reeded_panel(panes,x1-x0,end_section)
            beam(body,(left,low,zz),(peak,high,zz),.036,.045,'iron')
            beam(body,(peak,high,zz),(right,low,zz),.050,.055,'iron')
        for j in range(1,5):
            zz=a+(b-a)*j/5
            beam(body,(left,low,zz),(peak,high,zz),.025,.028,'iron')
        box(body,peak,high+.018,mid,.076,.055,b-a,'iron')
        box(body,left,low-.025,mid,.10,.055,b-a,'iron')
        if i<2:
            x0,x1=left+.07,right-.07
            face(panes,[(x0,.24,front),(x1,.24,front),(x1,2.57,front),(x0,2.57,front)],'glassSmoke')
            box(body,(x0+x1)/2,1.17,front,x1-x0,.036,.055,'iron')
        else:
            # Upper fixed glass spans the public entrance; the passage below stays open.
            x0,x1=left+.06,right-.06
            face(panes,[(x0,2.23,front),(x1,2.23,front),(x1,2.57,front),(x0,2.57,front)],'glassSmoke')
        # A timber knee braces the rafters inside the high north light.
        beam(body,(left+.105,2.72,front-.14),(peak+.28,3.28,front-.14),.048,.074,'maple')
        box(body,left+width/8,2.23,front+.012,width/4,.043,.074,'iron')
    # Continuous folded zinc head and drip finish the glass line seen from the street.
    box(body,center,2.76,front+.108,width+.21,.108,.075,'zinc')
    box(body,center,2.805,front+.146,width+.21,.023,.033,'zincFold')
    proof_window(body,west+1.5*width/4,front)
    # Front gutter drops into a trapped shoe on the end-wall footing.
    pipe_x,pipe_z=east+.079,front+.099
    rod(body,(pipe_x,2.73,pipe_z),(pipe_x,.22,pipe_z),.040,'zinc',12)
    for yy in (.48,1.57,2.57):
        box(body,pipe_x,yy,pipe_z-.050,.078,.027,.08,'iron')
        rod(body,(pipe_x,yy-.016,pipe_z),(pipe_x,yy+.016,pipe_z),.047,'zincFold',12)
    box(body,pipe_x,.161,pipe_z,.133,.12,.144,'iron')
    # Two removable drying racks in the glazed side bay, away from the wet bench.
    for z in (back+.33, -.53):
        x=west+.71
        for xx in (x-.53,x+.53):
            box(body,xx,1.25,z,.052,2.20,.06,'maple')
        for j in range(6):
            y=.57+j*.275
            box(body,x,y,z,1.10,.045,.48,'maple')
            if j%3!=0: box(body,x+.025,y+.028,z,.79,.012,.36,'paper')
