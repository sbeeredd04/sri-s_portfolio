"""An open-cockpit touring kayak. Longitudinal stations shape the rocker,
chines and foredeck. The coaming surrounds a recessed seat well."""
import math


def touring_kayak(mesh, origin, length_scale, pigment, xyz, rod):
    ox, oy, oz = origin

    def point(x, y, z):
        return (ox + x * length_scale, oy + y, oz + z)

    def face(points, tone):
        mesh.face([xyz(*p) for p in points], tone)

    def line(a, b, radius, tone, sides=8):
        rod(mesh, a, b, radius, tone, sides)

    stations = [-2.19, -2.04, -1.8, -1.47, -1.1, -.75, -.48, -.43, -.31, -.12,
                .12, .34, .53, .65, .72, .98, 1.28, 1.61, 1.91, 2.10, 2.19]
    rows, lips = [], []
    for x in stations:
        u = x / 2.2
        width = max(.012, .364 * (1 - abs(u) ** 1.78) ** .69 * (1 + .045 * u))
        chine = -.19 + .29 * abs(u) ** 2.6
        seam = .077 + .12 * abs(u) ** 2.4
        crown = seam + .13 * (1 - abs(u) ** 1.5)
        gap = .233 * math.sqrt(max(0, 1 - ((x - .12) / .605) ** 2))
        crown -= .048 * (gap / .233)
        half = [(0, chine), (.54 * width, chine+.023), (.89 * width, seam-.087),
                (width, seam-.016), (width*1.006, seam+.005), (.95*width,seam+.04),
                (max(gap,width*.65),crown-.02), (gap,crown)]
        row = [point(x, y, z) for z,y in half]
        row += [point(x, y,-z) for z,y in reversed(half[1:])]
        rows.append(row)
        if gap > 0:
            lips.append((x,gap,crown))
    tones = ['vinyl','vinyl','oyster','pavilionDeepTeal',pigment,pigment,pigment]
    for i,(a,b) in enumerate(zip(rows,rows[1:])):
        for j in range(len(a)):
            k = (j+1) % len(a)
            if j == 7:  # Opening into the seat. Join the closed deck at either end.
                continue
            palette_index = j if j < 7 else 14-j
            tone = tones[palette_index]
            if palette_index == 5 and i in (2, 3, 15, 16):
                tone = 'vinyl'
            face([a[j], b[j], b[k], a[k]],tone)
    for station,reverse in ((rows[0],False),(rows[-1],True)):
        face(station[::-1] if reverse else station,pigment)

    rim = [(x,h,w) for x,w,h in lips] + [(x,h,-w) for x,w,h in reversed(lips)]
    # Finish the pointed ends at the two solid deck stations.
    rim.insert(len(lips),(.72,.185,0))
    rim.append((-.49,.187,0))
    well = [point(x*.89,-.093,z*.84) for x,_,z in rim]
    edge = [point(*p) for p in rim]
    for i,a in enumerate(edge):
        j=(i+1)%len(edge)
        face([a,edge[j],well[j],well[i]],'pavilionDeepTeal')
        line(a,edge[j],.018,'timberDark')
    face(well,'pavilionDeepTeal')
    # A molded seat pan, curved back band, forward hatch and safety deck lines.
    for i in range(9):
        x=.10+i*.034
        width=.143+.046*math.sin(i*math.pi/8)
        next_width=.143+.046*math.sin((i+1)*math.pi/8)
        y=-.052+.024*(i/8)**2
        face([point(x,y,-width),point(x+.034,y+.005,-next_width),
              point(x+.034,y+.005,next_width),point(x,y,width)][::-1],'copperSeam')
    back=[point(.412-.038*(i/6)**2,.09,.19*i/6) for i in range(-6,7)]
    for a,b in zip(back,back[1:]):
        face([a,b,(b[0],b[1]-.11,b[2]),(a[0],a[1]-.11,a[2])],'pavilionDeepTeal')

    hatch = [point(-1.18+.23*math.cos(i*math.tau/24),.196,.143*math.sin(i*math.tau/24)) for i in range(24)]
    face(hatch[::-1],'pavilionDeepTeal')
    for a,b in zip(hatch,hatch[1:]+hatch[:1]):
        line(a,b,.009,'chrome',5)
    for a,b in [((-.85,.20,-.17),(-.60,.20,.19)),((-.85,.20,.17),(-.60,.20,-.19)),
                ((.96,.20,-.18),(1.35,.21,.15)),((.96,.20,.18),(1.35,.21,-.15))]:
        line(point(*a),point(*b),.008,'pavilionDeepTeal',6)
    for sign in [-1,1]:
        line(point(sign*1.92,.195,0),point(sign*2.06,.229,.021),.012,'timberDark')
        line(point(sign*2.06,.229,.021),point(sign*2.11,.195,0),.012,'timberDark')
