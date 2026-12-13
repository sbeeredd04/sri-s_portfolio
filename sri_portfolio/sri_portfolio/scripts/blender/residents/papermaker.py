"""Facial planes and rolled cotton cuffs of the Fieldnotes studio worker."""
from math import cos, pi, sin
from mesh import blend, vec


def draw_face(body, surface):
    # Millimetre-scale relief follows the head, including the nose and cheek.
    # The registered cast plate sets the dark brows, parted moustache and almond eyes.
    for side in (-1,1):
        xmid=side*.047
        eye_y=.148
        # Tile the iris, sclera and pupil into one curved surface. Stacking
        # decals on a convex eye hides the pupil at grazing camera angles.
        cx=xmid-.001
        ring=[]
        for j in range(24):
            a=2*pi*j/24
            dx=.021*cos(a)
            h=(.0073 if sin(a)>0 else .0058)*sin(a)+side*dx*.045
            ring.append(surface(xmid+dx,eye_y+h,.0036))
        for rx,ry,tone,rise in ((.0071,.0057,'sclera',.0050),
                                (.0034,.0037,'iris',.0056)):
            middle=[surface(cx+rx*cos(j*pi/12),eye_y+ry*sin(j*pi/12),rise) for j in range(24)]
            for j in range(24):
                k=(j+1)%24
                body.patch([ring[j],ring[k],middle[k],middle[j]],tone)
            ring=middle
        centre=surface(cx,eye_y,.0060)
        for j in range(24):
            body.patch([ring[j],ring[(j+1)%24],centre],'pupil')
        body.orb(surface(cx-.0019,eye_y+.0022,.0064),(.0011,.0011,.0006),'sclera',7)
        lid=[surface(xmid+side*.021*u, eye_y+.0008+u*.0012+.0074*(1-u*u),.0022)
             for u in (-1,-.68,-.25,.20,.65,1)]
        body.tube(lid,[.0009,.0015,.0018,.0017,.0014,.00065],'silk',7)
        brow=[surface(side*x,y,.0021) for x,y in ((.019,.171),(.031,.176),(.048,.181),(.062,.180),(.077,.171))]
        body.tube(brow,[(.0022,.0018),(.0042,.0022),(.0048,.0021),(.0035,.002),(.001,.001)],'hair',8)
        body.tube([surface(side*x,y,.0017) for x,y in ((.012,.091),(.017,.089),(.021,.091))],
                  [.0009,.0016,.0005],'cheek',7)
        # A low, swept band follows the philtrum over the upper lip.
        trace=[(.001,.075,.0010),(.010,.077,.0031),(.020,.076,.0032),(.031,.072,.0027),(.039,.068,.0005)]
        for (x0,y0,h0),(x1,y1,h1) in zip(trace,trace[1:]):
            body.patch([surface(side*x0,y0-h0,.0016),surface(side*x1,y1-h1,.0016),
                        surface(side*x1,y1+h1,.0016),surface(side*x0,y0+h0,.0016)],'moustache')
    # Soft vermilion upper and lower lip, edged only at the mouth opening.
    lip_profile=[(-.031,.063,.0005),(-.019,.063,.0025),(-.009,.064,.0034),(0,.063,.0030),
                 (.009,.064,.0035),(.019,.063,.0026),(.031,.064,.0005)]
    for (x0,y0,dy0),(x1,y1,dy1) in zip(lip_profile,lip_profile[1:]):
        body.patch([surface(x0,y0-1.5*dy0,.0022),surface(x1,y1-1.5*dy1,.0022),
                    surface(x1,y1+dy1,.0022),surface(x0,y0+dy0,.0022)],'lip')
    body.tube([surface(x,y,.0032) for x,y in ((-.031,.063),(-.015,.061),(0,.060),(.017,.061),(.030,.064))],
              [(.0007,.001),(.0011,.002),(.0013,.002),(.0011,.002),(.0007,.001)],'lipLine',8)
    body.tube([surface(x,y,.0012) for x,y in ((-.020,.059),(-.009,.056),(0,.055),(.009,.056),(.019,.059))],
              [.0006,.0017,.0018,.0017,.0006],'lip',7)


def rolled_sleeve(body, shoulder, elbow, side):
    # The jacket finishes above the joint. Exposed upper arm meets the forearm
    # in the same skin pigment at the surveyed hinge, in every lift pose.
    s,e=shoulder,elbow
    body.tube([s+vec((-side*.039,.002,-.008)),s,blend(s,e,.16),blend(s,e,.34),
               blend(s,e,.55),blend(s,e,.66),blend(s,e,.73)],
              [(.037,.048),(.071,.075),(.079,.078),(.074,.072),(.066,.066),
               (.064,.062),(.060,.061)],'sleeve',16,0)
    body.tube([blend(s,e,t) for t in (.658,.672,.704,.719,.751,.766)],
              [(.064,.064),(.068,.067),(.070,.069),(.067,.066),(.069,.068),(.063,.063)],
              'cuff',16,7)
    body.tube([blend(s,e,t) for t in (.745,.80,.91,1.)],
              [(.057,.056),(.054,.053),(.048,.046),(.044,.044)],'skin',16)
