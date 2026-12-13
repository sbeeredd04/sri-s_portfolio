"""Ferry waiting canopy, folded metal and laminated rooflights, in Home metres."""
from build_home_architecture import B, F, R, folded_plate


def roof_y(site, x, z):
    folds = site["folds"]
    rise = folds[-1][1]
    for (a,ya),(b,yb) in zip(folds,folds[1:]):
        if z <= b:
            rise = ya + (yb-ya)*max(0,(z-a)/(b-a))
            break
    cx, height, _ = site["center"]
    return height + site["crossfall"]*(x-cx) + rise


def edge_girder_soffit(site):
    x = site["columnX"][1]
    z = site["frames"][1]
    return roof_y(site, x, z) - .295 - .30


def shell_and_glass(shell, glass, site):
    west, east = site["roofWest"], site["roofEast"]
    light_a, light_b = 2.60, 3.42

    def plate(mesh, left, right, start, end, thickness, top, fascia, offset=0):
        corners = [(x,roof_y(site,x,z)+offset,z) for x,z in (
            (left,start),(right,start),(right,end),(left,end))]
        underside = [(x,y-thickness,z) for x,y,z in corners]
        F(mesh,list(reversed(corners)),top)
        F(mesh,underside,'soffit' if top == 'aluminium' else fascia)
        for i in range(4):
            j = (i+1)%4
            F(mesh,[corners[j],underside[j],underside[i],corners[i]],fascia)

    for (start,_),(end,_) in zip(site["folds"],site["folds"][1:]):
        for left,right in [(west,light_a),(light_b,east)]:
            plate(shell,left,right,start,end,.094,'aluminium','brushed')
            # Standing seams run down the fold into the valley at each column.
            x = left+.42
            while x < right-.08:
                plate(shell,x,x+.021,start,end,.026,'brushed','edge',.025)
                x += .46
        # The rooflight follows the folding planes. Both edges rest on gaskets.
        for x in [light_a,light_b]:
            plate(shell,x-.027,x+.027,start,end,.112,'gasket','brushed',.017)
        count = max(1,round((end-start)/.84))
        for i in range(count):
            a = start+(end-start)*i/count
            b = start+(end-start)*(i+1)/count
            corners = [(x,roof_y(site,x,z)-.024,z) for x,z in (
                (light_a+.012,a+.008),(light_a+.012,b-.008),
                (light_b-.012,b-.008),(light_b-.012,a+.008))]
            F(glass,corners,'glaze')
            plate(shell,light_a,light_b,a-.016,a+.016,.048,'brushed','gasket')
        # Folded drip and continuous fascia at the exposed edges.
        for x in [west+.021,east-.021]:
            plate(shell,x-.021,x+.021,start,end,.17,'brushed','brushed')

    for z in site["frames"]:
        for x in site["columnX"]:
            # The middle inboard bay is open for passengers to see the signal.
            # Its transverse frame bears on the longitudinal edge girder.
            if z == site["frames"][1] and x == site["columnX"][1]:
                continue
            roof = roof_y(site,x,z)
            B(shell,(x,1.38,z),(.39,.055,.36),'brushed')
            B(shell,(x,(1.405+roof-.145)/2,z),(.146,roof-.145-1.405,.18),'satin')
            for dx in (-.14,.14):
                for dz in (-.12,.12):
                    R(shell,(x+dx,1.408,z+dz),(x+dx,1.445,z+dz),.022,'brushed',6)
            # Short forked haunches carry the girder over the column head.
            for dx in (-.39,.46):
                R(shell,(x,roof-.80,z),(x+dx,roof_y(site,x+dx,z)-.18,z),.052,'satin',8)
        for drop,width,depth,tone in [(.093,.16,.035,'brushed'),(.181,.055,.143,'satin'),(.267,.16,.031,'brushed')]:
            points=[(x,roof_y(site,x,zz)-drop,zz) for x,zz in
                    [(west,z-width/2),(east,z-width/2),(east,z+width/2),(west,z+width/2)]]
            folded_plate(shell,points,depth,tone,tone)
        # Rainwater runs to the lower west end of the valley and down the post.
        x = site["columnX"][0]-.14
        R(shell,(x,1.16,z),(x,roof_y(site,x,z)-.13,z),.043,'brushed',12)
    first, middle, last = site["frames"]
    x = site["columnX"][1]
    bearing = edge_girder_soffit(site) + .30
    B(shell,(x,bearing-.15,(first+last)/2),(.17,.30,last-first+.17),'satin')
    for z in (first,middle,last):
        B(shell,(x,bearing+.015,z),(.23,.035,.25),'brushed')
    # A deep front return conceals the driver and supports the two route lenses.
    z = site["center"][2]
    plate(shell,west,east,z-.095,z,.224,'aluminium','satin')
