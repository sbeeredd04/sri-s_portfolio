"""Era 300 speaker, Y up, local +Z towards listener.
Nominal size from https://assets.sonos.com/media-kits/hardware/era-300/GB_era300factsheet.pdf .
Original ring sections, finish and grille geometry, all in metres.
"""
from math import cos, sin, tau, copysign

def era300(mesh, led, origin, yaw, shell, vent, inset, light, distant=False):
    x,y,z=origin
    c,s=cos(yaw),sin(yaw)
    def pt(a,b,d):
        return (x+c*a+s*d, -(z+c*d-s*a), y+b)
    def face(coords, color, surface=mesh):
        surface.face([pt(*p) for p in coords],color)
    def curve(n):
        return copysign(abs(n)**.64,n)
    # The top slopes up towards the rear arrays. The front has a separate
    # shallow lip; the waist is narrowest near the lateral wave guides.
    facets=28 if distant else 40
    def ring(d,w,h,lift=0):
        return [(curve(cos(tau*i/facets))*w,.080+lift+curve(sin(tau*i/facets))*h,d) for i in range(facets)]
    previous=None
    for depth,width,height,shift,tone in [
        (-.0925,.115,.066,.006,shell),(-.089,.124,.072,.006,shell),
        (-.079,.129,.076,.004,shell),(-.065,.130,.078,.002,shell),
        (-.047,.126,.076,.002,shell),(-.024,.115,.071,.003,shell),
        (-.002,.105,.067,.003,shell),(.018,.104,.067,.003,shell),
        (.045,.111,.069,.002,shell),(.067,.119,.071,-.001,shell),
        (.077,.121,.071,-.001,vent),(.079,.1215,.071,-.001,inset),
        (.081,.122,.071,-.001,shell),(.088,.121,.070,-.001,shell),
        (.0925,.116,.066,-.001,vent)]:
        row=ring(depth,width,height,shift)
        if previous is None:
            face(row[::-1],shell)
        else:
            for i in range(facets):
                face([previous[i-1],previous[i],row[i],row[i-1]],tone)
        previous=row
    face(previous,vent)
    # Staggered perforations and a quiet unperforated wordmark strip.
    pitch=.00995 if distant else .00645
    for j in range(-9,10):
        for i in range(-17,18):
            a=(i+.5*(j%2))*pitch
            h=j*pitch
            if (abs(a)/.114)**3.1+(abs(h)/.063)**3.1>1 or (abs(a)<.024 and abs(h)<.007):
                continue
            face([(a+.00146*cos(k*tau/4),.079+h+.00146*sin(k*tau/4),.093) for k in range(4)],inset)
    glyphs={'S':(7,4,7,1,7),'O':(7,5,5,5,7),'N':(5,7,7,7,5)}
    for n,ch in enumerate('SONOS'):
        for j,mask in enumerate(glyphs[ch]):
            for i in range(3):
                if mask & (4>>i):
                    a=(n*4+i-9.5)*.00175
                    h=.079+(.5+1-j)*.00175
                    face([(a,h,.093),(a+.00176,h,.093),(a+.00176,h+.00176,.093),(a,h+.00176,.093)],inset)
    for w,d in [(.033,-.07),(.006,-.047)]:
        face([(-w,.1601,d),(-w,.1601,d+.004),(w,.1601,d+.004),(w,.1601,d)],inset)
    face([(-.002,.150,.046),(-.002,.15,.049),(.002,.15,.049),(.002,.15,.046)],light,led)
    # Recessed rubber mounting foot.
    for i in range(28):
        a,b=i*tau/28,(i+1)*tau/28
        face([(cos(t)*.064,h,sin(t)*.054) for t,h in ((a,0),(a,.019),(b,.019),(b,0))],inset)
