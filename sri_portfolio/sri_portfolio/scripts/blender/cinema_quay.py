"""Surveyed cinema seawall, jointed coping and working berth, in Three's court frame."""
import math
import random
from bisect import bisect_right


def cinema_quay(site, kit, xyz, obj, empty, paths, wall_mat, deck_mat, metal_mat, lit_mat):
    sections = site["sections"]
    west,east = sections[0][0],sections[-1][0]
    breaks = [s[0] for s in sections]
    inner,outer = site["innerTop"],site["outerTop"]
    edge = site["edgeWidth"]
    deck, wall = kit.Mesh(), kit.Mesh()
    steel, masonry, fittings, lights = (kit.Mesh() for _ in range(4))
    hardware = empty("AfterHours_QuayHardware", units="metres")

    def profile(x):
        i = max(0,min(len(sections)-2,bisect_right(breaks,x)-1))
        a,b = sections[i:i+2]
        t=(x-a[0])/(b[0]-a[0])
        return (a[1]+(b[1]-a[1])*t, a[2]+(b[2]-a[2])*t)

    def face(mesh, points, tone):
        mesh.face([xyz(*p) for p in points],tone)

    def rod(mesh,a,b,r,tone,sides=8):
        mesh.rod(xyz(*a),xyz(*b),r,tone,sides)

    def face_z(x):
        return profile(x)[1]

    def quay_panel(mesh,a,b,start,end,h0,h1,tone):
        # Long sections follow the charted face, including both return cheeks.
        near=lambda x: face_z(x)+start
        far=lambda x: face_z(x)+end
        corners=[(a,h1,near(a)),(b,h1,near(b)),(b,h1,far(b)),(a,h1,far(a))]
        face(mesh,corners[::-1],tone)
        for i,p in enumerate(corners):
            q=corners[(i+1)%4]
            face(mesh,[p,q,(q[0],h0,q[2]),(p[0],h0,p[2])],tone)

    polys=[]
    def walk_surface(a,az,b,bz,cz,dz,land_y,water_y):
        # Coordinates run along x then across the drainage fall to positive z.
        face(deck,[(a,water_y,dz),(b,water_y,cz),(b,land_y,bz),(a,land_y,az)],"basalt")
        polys.append([[a,az],[b,bz],[b,cz],[a,dz]])

    deck_breaks=sorted(set(breaks+[x for a,b,_ in site["connections"] for x in (a,b)]))
    deck_rows=[(x,*profile(x)) for x in deck_breaks]
    for (a,az,af),(b,bz,bf) in zip(deck_rows,deck_rows[1:]):
        walk_surface(a,az,b,bz,bf-edge,af-edge,inner,outer)
        face(wall,[(a,outer,af-edge),(b,outer,bf-edge),(b,outer,bf),(a,outer,af)][::-1],"coping")
        # The same retainer transfers the wearing course to the bank and the sea bed.
        face(wall,[(a,site["wallFoot"],af),(b,site["wallFoot"],bf),(b,outer,bf),(a,outer,af)],"wallStone")
        face(wall,[(b,inner,bz),(b,1.1,bz),(a,1.1,az),(a,inner,az)],"wallStone")
    for x,reverse in [(west,False),(east,True)]:
        back,front=profile(x)
        pts=[(x,1.1,back),(x,site["wallFoot"],front),(x,outer,front),(x,inner,back)]
        face(wall,list(reversed(pts)) if reverse else pts,"wallStone")
    for a,b,start in site["connections"]:
        ends=[x for x in deck_breaks if a<=x<=b]
        for left,right in zip(ends,ends[1:]):
            walk_surface(left,start,right,start,profile(right)[0],profile(left)[0],2.828,inner)
    # The familiar cinema bench and promenade lamps now sit on a paved forecourt.
    # Form real cut-outs for the two palms. Returning kerbs protect their root beds.
    court,plants=kit.Mesh(),kit.Mesh()
    pads=site["planters"]
    cuts=sorted({-10.50,20,*[x for x in breaks if -10.50<x<20],
                 *[x for pad in pads for x in pad[:2]],*[x for a,b,_ in site["connections"] for x in (a,b)]})
    court_polys=[]
    def court_flag(a,b,za,zb,fa,fb):
        if min(fa-za,fb-zb)<.002: return
        face(court,[(a,inner,fa),(b,inner,fb),
                    (b,2.8,zb),(a,2.8,za)],"basalt")
        court_polys.append([[a,za],[b,zb],[b,fb],[a,fa]])
    for a,b in zip(cuts,cuts[1:]):
        x=(a+b)/2
        if any(l<x<r for l,r,_ in site["connections"]):continue
        back=50.08 if b<=15.56 else 50.41
        bed=next((p for p in pads if p[0]<x<p[1]),None)
        if bed:
            court_flag(a,b,back,back,bed[2],bed[2])
            court_flag(a,b,bed[3],bed[3],profile(a)[0],profile(b)[0])
        else: court_flag(a,b,back,back,profile(a)[0],profile(b)[0])
    obj(court,"AfterHours_QuayBenchCourt",deck_mat)
    rng=random.Random(1852)
    for index,(a,b,n,f) in enumerate(pads):
        y=inner+.246
        corners=[(a,n),(b,n),(b,f),(a,f)]
        inset=[(a+.115,n+.115),(b-.115,n+.115),(b-.115,f-.115),(a+.115,f-.115)]
        for k in range(4):
            l=(k+1)%4
            def at(q,h):return (q[0],h,q[1])
            face(masonry,[at(corners[k],y),at(corners[l],y),at(corners[l],2.74),at(corners[k],2.74)],"wallShade")
            face(masonry,[at(corners[k],y),at(inset[k],y),at(inset[l],y),at(corners[l],y)],"coping")
        face(plants,[at(q,y-.043) for q in reversed(inset)],"bedSoil")
        # Upright coastal rushes tolerate salt spray and shelter the palm root zone.
        for tuft in range(21):
            px=rng.uniform(a+.29,b-.29);pz=rng.uniform(n+.29,f-.29)
            for blade in range(9):
                angle=rng.random()*math.tau;h=rng.uniform(.18,.54)
                dx,dz=math.cos(angle),math.sin(angle)
                toe=(px+dx*.035,y-.047,pz+dz*.035)
                mid=(px+dx*.12,y+h*.60,pz+dz*.12)
                tip=(px+dx*.24,y+h,pz+dz*.24)
                face(plants,[toe,(mid[0]+dz*.017,mid[1],mid[2]-dx*.017),tip,mid],
                     ("rushLeaf","rushLight","agaveShade")[blade%3])
    obj(plants,"Quay_RootBedsAndRushes",wall_mat,hardware)
    obj(deck,"AfterHours_QuayPromenade",deck_mat)
    obj(wall,"AfterHours_QuayRetainingWall",wall_mat)
    paths.append(dict(name="AfterHours_QuayPromenade",width=3.2,segments=polys))

    # Dressed cap stones step slightly over the wall. A recessed slot beside the cap
    # drains the lower edge of the footway through cast iron scuppers in the face.
    for j in range(round(east-west)):
        a,b=west+j+.007,west+j+1-.007
        quay_panel(masonry,a,b,-edge+.12,.055,outer+.010,outer+.115,"coping" if j%5 else "copingLight")
        quay_panel(fittings,a,b,-edge+.008,-edge+.112,outer+.003,outer+.012,"slot")
        for k in range(6):
            x=a+.07+k*.159
            quay_panel(steel,x,x+.023,-edge+.011,-edge+.109,outer+.012,outer+.021,"steel")
    for j in range(6):
        a=west+1.46+j*5.70
        quay_panel(fittings,a,a+.31,.008,.068,outer-.262,outer-.126,"slot")
    # Darkest masonry at tidal height. Stone block sizes stay constant around the bend.
    for row in range(4):
        y= -.52+row*.71
        x=west
        while x<east-.01:
            end=min(east,x+(1.0 if x==west and row%2 else 2.0))
            quay_panel(masonry,x+.010,end-.010,.006,.052,y+.015,y+.70,
                       ("wetMasonry","wallShade","wallStone","wallDry")[row])
            x=end
    # Flush feet, intermediate cables, closed ends and downward lights below the handrail.
    def guard(a,b):
        n=math.ceil(math.hypot(b[0]-a[0],b[1]-a[1])/1.71)
        for j in range(n+1):
            t=j/n;x=a[0]+(b[0]-a[0])*t;z=a[1]+(b[1]-a[1])*t
            if (round(x,3),round(z,3)) in posts: continue
            posts.add((round(x,3),round(z,3)))
            foot=outer+.118 if z>=face_z(x)-edge else inner-.018
            rod(steel,(x,foot,z),(x,outer+1.204,z),.034,"steel",10)
            rod(fittings,(x,foot-.003,z),(x,foot+.043,z),.098,"slot",10)
        for h,r,t in [(.44,.013,"steel"),(.75,.013,"steel"),(1.21,.045,"capSteel")]:
            rod(steel,(a[0],outer+h,a[1]),(b[0],outer+h,b[1]),r,t,10)
    posts=set()
    rim=[(x,front-.26) for x,_,front in sections]
    for a,b in zip(rim,rim[1:]):guard(a,b)
    for x,back,front in [sections[0],sections[-1]]:
        guard((x,back+.10),(x,front-.26))
    for j,x in enumerate(site["railLenses"]):
        z=face_z(x)
        # The lamp washes the footway from the back of a rail-mounted diffuser.
        quay_panel(steel,x-.19,x+.19,-.37,-.22,outer+.76,outer+.91,"steel")
        quay_panel(lights,x-.145,x+.145,-.377,-.369,outer+.782,outer+.845,"lens")
        # Laminated rubber D fenders bolt into the retaining wall below the coping.
        for dx in [-.085,0,.085]:
            rod(fittings,(x+dx,.21,z+.135),(x+dx,2.36,z+.135),.092,"rubber",10)
        for y in [.38,2.17]:
            rod(steel,(x,y,z+.195),(x,y,z+.245),.054,"capSteel",8)
        if j%2==0:
            z-=.08
            rod(fittings,(x,outer+.115,z),(x,outer+.176,z),.130,"slot",12)
            rod(steel,(x,outer+.17,z),(x,outer+.35,z),.087,"steel",12)
            rod(steel,(x-.21,outer+.32,z),(x+.21,outer+.32,z),.062,"capSteel",12)
    for mesh,name,mat in [(masonry,"AshlarAndCoping",wall_mat),(steel,"RailsAndDrain",metal_mat),
                          (fittings,"FendersAndScuppers",wall_mat),(lights,"ShieldedLenses",lit_mat)]:
        obj(mesh,"Quay_"+name,mat,hardware)
    return hardware,court_polys

def native_stone(material):
    """Editable metre-based stonework in the Blender master. glTF uses the browser finish."""
    nodes=material.node_tree.nodes
    links=material.node_tree.links
    bsdf=nodes.get("Principled BSDF")
    color_input=bsdf.inputs["Base Color"]
    fallback=color_input.links[0].from_socket
    brick=nodes.new("ShaderNodeTexBrick")
    brick.label="1.20 × 0.60 m basalt flags"
    for name,value in [("Scale",1.),("Mortar Size",.004),("Mortar Smooth",.65),("Brick Width",1.2),("Row Height",.60)]:
        brick.inputs[name].default_value=value
    brick.inputs["Color1"].default_value=(.145,.177,.213,1)
    brick.inputs["Color2"].default_value=(.180,.197,.214,1)
    brick.inputs["Mortar"].default_value=(.057,.070,.084,1)
    coords=nodes.new("ShaderNodeNewGeometry").outputs["Position"]
    links.new(coords,brick.inputs["Vector"])
    links.new(brick.outputs["Color"],color_input)
    grit=nodes.new("ShaderNodeTexNoise");grit.label="Flame-finished aggregate";grit.inputs["Scale"].default_value=139.
    links.new(coords,grit.inputs["Vector"])
    bump=nodes.new("ShaderNodeBump");bump.inputs["Strength"].default_value=.19;bump.inputs["Distance"].default_value=.0016
    links.new(grit.outputs["Fac"],bump.inputs["Height"]);links.new(bump.outputs["Normal"],bsdf.inputs["Normal"])
    water=nodes.new("ShaderNodeTexNoise");water.label="Irregular rain film";water.inputs["Scale"].default_value=.92
    links.new(coords,water.inputs["Vector"])
    rough=nodes.new("ShaderNodeMapRange")
    rough.inputs["From Min"].default_value=.26;rough.inputs["From Max"].default_value=.75
    rough.inputs["To Min"].default_value=.65;rough.inputs["To Max"].default_value=.17
    links.new(water.outputs["Fac"],rough.inputs["Value"]);links.new(rough.outputs["Result"],bsdf.inputs["Roughness"])
    def export_fallback():
        links.new(fallback,color_input)
        for socket in ["Roughness","Normal"]:
            for edge in list(bsdf.inputs[socket].links):links.remove(edge)
    return export_fallback
