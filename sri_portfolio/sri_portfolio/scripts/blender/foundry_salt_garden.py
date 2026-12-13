"""Coastal feather-grass and seaside daisies in the sheltered hall-entry court."""
import math
import random


def plant_salt_garden(site, top, kit, root):
    rng = random.Random(8201)
    west, east, north, south = (site[k] for k in ('west','east','north','south'))
    kit.PALETTE.update({
        'gardenGranite':'A9A392','gardenLip':'C2BBA7','gardenSeat':'878876','gardenSoil':'655F4D',
        'grassShade':'566C45','grassSun':'92A76A','grassOld':'B3A675','coastBlade':'74935B',
        'daisyDark':'466A55','daisyLeaf':'7B9672',
        'daisyRay':'E4DBC8','daisyCentre':'BD9B56','daisyStem':'6B8159',
    })
    vessel, plants = kit.Mesh(), kit.Mesh()
    def pt(p):
        x,y,z=p
        return (x,-z,y)
    def surface(mesh,vertices,tone):
        mesh.face([pt(p) for p in vertices],tone)
    def ring(y,inset,corner):
        w,e,n,s=west+inset,east-inset,north+inset,south-inset
        # Counter-clockwise as seen from above, including the two clipped
        # corners facing a pedestrian coming from the bridge.
        return [(w,y,n+corner),(w,y,s-corner),(w+corner,y,s),(e,y,s),
                (e,y,n),(w+corner,y,n)]
    def jacket(a,b,color):
        for i in range(len(a)):
            j=(i+1)%len(a)
            surface(vessel,[a[i],a[j],b[j],b[i]],color)
    floor=top+.0055
    bottom=ring(floor,.042,.14)
    heel=ring(floor+.075,.042,.14)
    shoulder=ring(floor+.095,.017,.16)
    cap=ring(floor+.353,0,.18)
    lip=ring(floor+.372,.014,.175)
    inner=ring(floor+.372,.089,.15)
    soil_y=floor+.30
    earth=ring(soil_y,.089,.15)
    jacket(bottom,heel,'gardenSeat')
    jacket(heel,shoulder,'gardenSeat')
    jacket(shoulder,cap,'gardenGranite')
    jacket(cap,lip,'gardenLip')
    jacket(lip,inner,'gardenLip')
    jacket(inner,earth,'gardenSeat')
    surface(vessel,earth,'gardenSoil')
    # A rib divides each blade: the fold and its shadow are still legible
    # when the far edge of a grass crown is silhouetted against the glazing.
    def blade(x,z,y,angle,reach,height,width,droop,light,shadow):
        c,s=math.cos(angle),math.sin(angle)
        def at(t,lat,rise):
            return (x+c*reach*t-s*lat,y+rise,z+s*reach*t+c*lat)
        root=at(0,0,0)
        left=at(.47,width,height*.90)
        right=at(.47,-width,height*.89)
        fold=at(.51,0,height)
        tip=at(1,0,height-droop)
        surface(plants,[root,left,fold],light)
        surface(plants,[root,fold,right],shadow)
        surface(plants,[left,tip,fold],light)
        surface(plants,[fold,tip,right],shadow)
    for x,z,size in ((west+.33,north+.42,1.12),(west+.45,south-.35,.84),
                     (east-.40,north+.38,.96),(east-.34,south-.51,1.24)):
        for k in range(19):
            a=k*2.39996+rng.uniform(-.21,.21)
            reach=rng.uniform(.14,.34)*size
            h=rng.uniform(.23,.48)*size
            old=k%8==0
            blade(x,z,soil_y-.005,a,reach,h,rng.uniform(.012,.025),
                  h*rng.uniform(.30,.81),'grassOld' if old else 'grassSun',
                  'grassShade' if k%3 else 'coastBlade')
    # Lower, fleshy daisy rosettes share the coarse soil around the larger
    # crowns. Seed heads are held above the leaves on fine branching stalks.
    for x,z in ((west+.27,north+.82),(west+.82,south-.28),(east-.39,north+.81),
                (west+.69,north+.34),(west+.38,south-.58)):
        for k in range(9):
            blade(x,z,soil_y-.004,k*2.40+rng.random()*.2,rng.uniform(.10,.20),
                  rng.uniform(.10,.22),rng.uniform(.030,.045),.060,'daisyLeaf','daisyDark')
        for k in range(3):
            a=k*2.40+rng.random()
            tip=(x+.067*math.cos(a),soil_y+rng.uniform(.21,.31),z+.067*math.sin(a))
            kit_start=pt((x,soil_y-.004,z))
            plants.rod(kit_start,pt(tip),.005,'daisyStem',5)
            # Overlapping ray florets leave a bright disc on a slightly tilted flower head.
            tx,ty,tz=tip
            for n in range(9):
                angle=n*math.tau/9+a
                ca,sa=math.cos(angle),math.sin(angle)
                surface(plants,[(tx+ca*.012,ty,tz+sa*.012),
                    (tx+ca*.027-sa*.007,ty+.005,tz+sa*.027+ca*.007),
                    (tx+ca*.037,ty+.002,tz+sa*.037),
                    (tx+ca*.027+sa*.007,ty+.005,tz+sa*.027-ca*.007)],'daisyRay')
            disc=[(tx+.015*math.cos(t*math.tau/8),ty+.004,tz+.015*math.sin(t*math.tau/8)) for t in reversed(range(8))]
            surface(plants,disc,'daisyCentre')
    vessel.object('Landing_GardenGranite',kit.palette_material('Honed garden granite',.76,.02),root)
    plants.object('Landing_SeasidePlanting',kit.palette_material('Salt grass and seaside daisy',.84,.0),root)
