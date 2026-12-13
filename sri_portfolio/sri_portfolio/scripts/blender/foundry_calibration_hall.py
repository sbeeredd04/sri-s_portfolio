"""A split-ceramic crown shields a daylit upper calibration bay above the street relay."""
import math

def build(shell, parts, lights, far, face, box, rod, pipe, roundbox):
    low=2.93
    def folded_wall(mesh,points,z1,z2,c,edge):
        face(mesh,[(x,y,z1) for x,y in points],c)
        face(mesh,[(x,y,z2) for x,y in reversed(points)],c)
        for j,(x,y) in enumerate(points):
            xx,yy=points[(j+1)%len(points)]
            face(mesh,[(x,y,z1),(x,y,z2),(xx,yy,z2),(xx,yy,z1)],edge)
    # Two return walls anchor the high instrument vault. The right cheek splits
    # into separate service jaws, the left folds into a tall wind cowl.
    for side in (-1,1):
        sideplane=[(3.23,.025),(3.23,4.82),(2.82,5.40),(2.42,5.48),(2.42,5.13),(2.83,4.61),(2.83,1.07),(3.02,.025)]
        folded_wall(shell,[(side*x,y) for x,y in sideplane],-1.32,.67,'ivory','cobalt')
        for z in (-1.12,-.40,.37):
            pipe(shell,[(side*3.07,.18,z),(side*3.07,4.65,z),(side*2.68,5.18,z)],.037,'rim',6)
    # Elliptical roof barrel. Both the copper seams and soffit follow the
    # same cross section. A front cutaway exposes the operator's mezzanine.
    arc=[(-3.22,4.63),(-2.77,5.18),(-1.91,5.69),(-.66,5.91),(.63,5.85),(1.94,5.54),(2.80,5.18),(3.22,4.78)]
    for i,((x,y),(xx,yy)) in enumerate(zip(arc,arc[1:])):
        folded_wall(shell,[(x,y),(xx,yy),(xx,yy+.21),(x,y+.21)],-1.38,.88,'ivory','rim')
        for z in (-1.28,.72):
            rod(shell,(x,y-.036,z),(xx,yy-.036,z),.065,'cobalt',6)
        if not far:
            for z in (-.99,-.55,-.11,.33):rod(parts,(x,y+.212,z),(xx,yy+.212,z),.014,'rim',5)
    folded_wall(shell,[(-3.02,low),(2.99,low),(2.86,low+.20),(-2.89,low+.20)],-1.28,.05,'cobalt','ivory')
    # Rear glazing has a nontransparent low-cost enamel frit with true inset mullions.
    for i in range(8):
        x=-2.76+i*.71;top=5.73-.12*abs(x)**1.44
        box(shell,(x,(low+.2+top)/2,-1.256),(.682,top-low-.2,.085),'glassW' if i%3 else 'glassB')
        box(shell,(x-.33,(low+.2+top)/2,-1.17),(.055,top-low-.2,.115),'rim')
    # High side returns contain a working optical exciter, with three real
    # dark annular diaphragms seen in profile from the road.
    for x in [-2.12,-1.82,-1.52]:
        for j in range(20):
            a,b=math.tau*j/20,math.tau*(j+1)/20
            pp=lambda t,r:(x,4.08+math.sin(t)*r,-.49+math.cos(t)*r)
            face(shell,[pp(a,.55),pp(b,.55),pp(b,.41),pp(a,.41)],'aqua' if x==-1.82 else 'ivory')
        box(shell,(x,3.37,-.49),(.134,.48,.26),'cobalt')
    pipe(shell,[(-2.65,3.40,-.81),(-2.60,3.77,-.81),(-2.32,4.03,-.49),(-1.21,4.04,-.49)],.074,'bronze',8)
    box(shell,(.02,3.12,-.85),(2.5,.18,.69),'ivory')
    for x in (-2.84,-.86,1.09,2.85):
        rod(shell,(x,low+.18,.12),(x,low+.65,.12),.041,'rim',6)
    rod(shell,(-2.9,low+.65,.12),(2.9,low+.65,.12),.039,'ivory',8)
    if far:return
    for a,b in [((-2.55,4.0,-.49),(-1.29,4.0,-.49)),((-1.21,3.46,-.90),(1.26,3.46,-.90))]:
        rod(lights,a,b,.039,'aqua',7)
    rod(parts,(.107,4.46,-.29),(-1.22,4.05,-.49),.045,'bronze',8)
