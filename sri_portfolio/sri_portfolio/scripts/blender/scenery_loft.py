"""A coastal scene dock with a full-height paint frame and a glazed work gallery."""
import math
from after_hours_fabrication import folded_slab, plan_ring, letters
from listening_gallery import clipped

FINISHES = dict(loftSlate="495E79", loftShadow="263044", loftSill="78899D",
                loftTrim="A7B6C2", loftGlass="829EB4", loftInk="32485B",
                loftCloth="D5BFA3", loftDusk="757C99", loftOrange="CA795C",
                loftHoney="B18D68", loftLight="FFCB90", loftTube="6CCBDA")


def build_loft(kit, site, xyz, atbox, rod, obj, parent):
    shell, glass, light, gear, cloth, lines = [kit.Mesh() for _ in range(6)]
    left, right, rear, front = site["plan"]
    west, east, back, face = site["tower"]
    floor, roof, axle = site["floor"], site["towerRoof"], site["sheaveY"]
    cx, width = site["doorX"], site["doorWidth"]

    def block(mesh, x0,x1,y0,y1,z0,z1,tone):
        atbox(mesh,((x0+x1)/2,(y0+y1)/2,(z0+z1)/2),(x1-x0,y1-y0,z1-z0),tone)

    def folded(bounds,y0,y1,r,tone="loftSlate",well=None):
        def sheet(mesh, pts, color):
            pieces=[pts]
            if well and all(abs(p[1]-pts[0][1])<.0001 for p in pts):
                # Partition each horizontal face around the stair opening.
                y=pts[0][1]
                side=[(a,c) for a,_,c in pts]
                pieces=[]
                for axis,limit,sign in ((0,well[0],1),(0,well[1],-1),(1,well[2],1),(1,well[3],-1)):
                    if not side:break
                    outside=clipped(side,axis,limit,-sign)
                    if len(outside)>=3:pieces.append([(a,y,c) for a,c in outside])
                    side=clipped(side,axis,limit,sign)
            for poly in pieces:mesh.face([xyz(*point) for point in poly],color)
        folded_slab(shell,bounds,y0,y1,r,tone,"loftTrim","loftShadow",write_face=sheet)

    def skin(bounds, y0, y1, r, translucent, door=False):
        ring=plan_ring(*bounds,r,5)
        for a,b in zip(ring, ring[1:]+ring[:1]):
            dx,dz=b[0]-a[0],b[1]-a[1]
            length=math.hypot(dx,dz)
            divisions=max(1,round(length/(1.74 if translucent else .91)))
            cuts={i/divisions for i in range(divisions+1)}
            opening=door and abs(a[1]-bounds[3])<.001 and abs(dz)<.001
            if opening:
                cuts.update(t for x in (cx-width/2,cx+width/2) if 0<(t:=(x-a[0])/dx)<1)
            cuts=sorted(cuts)
            for j,(t,u) in enumerate(zip(cuts,cuts[1:])):
                lo=y0
                if opening and abs(a[0]+dx*(t+u)/2-cx)<width/2:lo=y0+2.55
                if lo>=y1:continue
                start=(a[0]+dx*t,a[1]+dz*t);end=(a[0]+dx*u,a[1]+dz*u)
                if bounds==site["tower"] and y0==floor and abs(a[0]-east)<.001 and abs(dx)<.001:
                    # Two curtain-wall bays open into the paint shop from the lobby.
                    if face-3.8<(start[1]+end[1])/2<face-.55:lo=floor+2.80
                if translucent:
                    rod(shell,(start[0],lo,start[1]),(start[0],y1,start[1]),.031,"loftShadow",6)
                else:
                    # A recessed folded joint separates cassette faces. Adjacent
                    # panels follow the round corner, preserving the rolled profile.
                    gap=min(.009/length,(u-t)*.12)
                    start=(start[0]+dx*gap,start[1]+dz*gap)
                    end=(end[0]-dx*gap,end[1]-dz*gap)
                points=[(start[0],lo,start[1]),(start[0],y1,start[1]),
                        (end[0],y1,end[1]),(end[0],lo,end[1])]
                (glass if translucent else shell).face([xyz(*p) for p in points],
                    "loftGlass" if translucent else ("loftSlate","loftSlate","loftSill","loftSlate")[j%4])

    folded((left,right,rear,front),2.42,floor,.46,"loftSill")
    # The tall space is continuous from the paint floor to the overhead grid.
    # No slab passes through the moving backdrop or its lift lines.
    skin(site["tower"],floor,10.52,.66,True)
    for x in (west+.19,east-.19):
        for z in (back+.25,face-.28):
            block(shell,x-.10,x+.10,floor,roof-.25,z-.12,z+.12,"loftSill")
    block(shell,west+.38,east-.33,floor,roof-.28,back+.12,back+.23,"loftShadow")
    for low,high in ((10.52,12.60),(14.85,17.94)):
        skin(site["tower"],low,high,.66,False)
    skin(site["tower"],12.60,14.85,.66,True)
    for y in (10.53,12.60,14.86,17.94):
        # Narrow perimeter beams leave the hoistway open.
        for x in (west+.14,east-.14):
            block(shell,x-.095,x+.095,y-.12,y+.09,back+.42,face-.42,"loftSill")
        for z in (back+.14,face-.14):
            block(shell,west+.44,east-.44,y-.12,y+.09,z-.095,z+.095,"loftSill")
    folded((west-.12,east+.12,back-.12,face+.14),17.94,18.20,.78)
    folded((west+.68,east-.58,back+.6,face-.74),18.20,roof,.45,"loftShadow")
    # Rain-capped smoke exhaust with side blades and a setback ridge.
    for j in range(7):
        z=back+1.04+j*.80
        block(gear,west+.97,east-.88,roof,roof+.18,z,z+.18,"loftTrim")

    # A shorter glazed studio with a recessed entrance and a projecting upper
    # workroom leaves a legible step below the head house.
    gallery=(east+.03,right-.28,rear+.34,front-.34)
    skin(gallery,floor,6.22,.61,True,True)
    # End slabs stop at the tower wall. Ground and first-floor doors stay clear.
    sx=right-1.0
    stairStart=front-2.02
    stairEnd=stairStart-22*.247
    folded((east-.08,right+.03,rear+.14,front+.02),6.22,6.56,.75,
           well=(sx-.54,sx+.54,stairEnd,stairStart-.02))
    upper=(east+.11,right-.52,rear+.60,front-.68)
    skin(upper,6.56,9.43,.74,True)
    folded((east-.03,right-.37,rear+.49,front-.53),9.43,9.78,.89)
    block(shell,east+.45,right-.95,6.56,9.39,rear+.72,rear+.88,"loftHoney")
    for x in (east+.35,right-.69):
        for z in (rear+.80,front-.98):
            block(shell,x-.065,x+.065,floor,9.44,z-.065,z+.065,"loftSill")
    for j in range(13):
        x=east+.52+j*.29
        block(gear,x,x+.045,6.70,9.29,rear+.879,rear+.945,"loftShadow")
    for z in (front-1.42,rear+1.58):
        block(light,east+.57,right-.95,9.36,9.405,z-.047,z+.047,"loftLight")
    # The straight service stair reaches the upper studio at the rear wall.
    for i in range(22):
        z0=front-2.02-i*.247; h=floor+(6.56-floor)*(i+1)/22
        block(gear,sx-.46,sx+.46,h-.075,h,z0-.247,z0,"loftSill")
    # The upper flight meets a side access landing outside the slab edge at rear.
    for x in (sx-.46,sx+.46):
        rod(gear,(x,floor+.11,front-2.02),(x,6.54,stairEnd),.07,"loftSlate",8)
        rod(gear,(x,floor+1.13,front-2.02),(x,7.55,stairEnd),.025,"loftTrim",8)
        for i in (0,5,10,15,21):
            z=front-2.12-i*.247;h=floor+(6.56-floor)*(i+1)/22
            rod(gear,(x,h,z),(x,h+.97,z),.022,"loftSill",6)

    # Protect the stairwell on the first floor; the rear end is the landing.
    for x in (sx-.56,sx+.56):
        for y in (7.10,7.62):
            rod(gear,(x,y,stairEnd),(x,y,stairStart),.024,"loftTrim",8)
        for i in range(6):
            z=stairEnd+(stairStart-stairEnd)*i/5
            rod(gear,(x,6.56,z),(x,7.62,z),.024,"loftSill",8)
    for y in (7.10,7.62):
        rod(gear,(sx-.56,y,stairStart),(sx+.56,y,stairStart),.024,"loftTrim",8)

    # The ridge glazing catches the main structural spine and inspection grating.
    for y in (9.6,14.76,17.22):
        block(gear,west+.28,east-.30,y-.14,y,back+.32,back+1.57,"loftShadow")
        rod(gear,(west+.31,y+.94,back+1.48),(east-.32,y+.94,back+1.48),.025,"loftTrim",8)
        for x in (west+.38,east-.40):
            rod(gear,(x,y,back+1.48),(x,y+.94,back+1.48),.024,"loftSill",6)
    # Weatherproof inspection channel. The blue light is confined to a recessed
    # sleeve fixed to the corner pier, with a warm wash inside at working height.
    for z in (face-1.31,face-1.13):
        block(shell,east-.01,east+.095,9.77,18.06,z-.058,z+.058,"loftShadow")
        block(light,east+.094,east+.105,9.82,18.01,z-.028,z+.028,"loftTube")
    wash=site["washRail"]
    for x in wash["x"]:
        z=wash["z"]; y=wash["y"]
        rod(gear,(x,y+.42,z),(x,y+.42,face-.10),.041,"loftSill",8)
        rod(gear,(x,y+.02,z),(x,y+.42,z),.028,"loftSill",8)
        rod(gear,(x,y+.06,z+.03),(x,y-.05,z-.04),.103,"loftShadow",16)
        rod(light,(x,y-.05,z-.04),(x,y-.063,z-.049),.081,"loftLight",16)
    for x in (west+.85,east-.89):
        block(light,x-.047,x+.047,9.82,9.89,back+1.13,face-.73,"loftLight")
    # The sign is fixed to the lobby fascia above its actual entrance.
    block(shell,cx-1.51,cx+1.51,5.65,6.15,front-.332,front-.26,"loftShadow")
    letters(light,"SCENE  DOCK",(cx-1.22,5.76,front-.255),.35,"loftLight")

    # Print on a weighted drop. Unequal warp tension gives the fabric a subtle
    # fall. Two ink bands and a low sun are registered against its woven border.
    c=site["cloth"]; x0=c["centerX"]-c["width"]/2
    def silk(u,v):
        return (x0+u*c["width"],c["bottom"]+v*c["height"],
                c["z"]+.047*math.cos(math.tau*(u*4+.08*v))+.014*math.sin(11*v+u*8))
    # Lay each screen-printed colour between continuous curves. The sun shares
    # its seam with the surrounding field, even where the cloth bows forward.
    def wave(u):
        return .32+.052*math.sin(u*6.8-.3)+.045*math.sin(u*14+.6)+.018*math.sin(u*24)
    def ink_column(u):
        center=.625
        disk=max(0,.78**2-((u-center)*c["width"])**2)**.5/c["height"]
        w=wave(u)
        return [0,.045,w-.10,w-.077,w-.010,w,w+.038,.655-disk,.655+disk,.955,1]
    colours=("loftCloth","loftInk","loftCloth","loftInk","loftCloth",
             "loftDusk","loftCloth","loftOrange","loftCloth","loftCloth")
    stops=sorted(set([i/86 for i in range(87)]+[.045,.955,.625-.78/c["width"],.625+.78/c["width"]]))
    for u,uu in zip(stops,stops[1:]):
        leftInk,rightInk=ink_column(u),ink_column(uu)
        for k,tone in enumerate(colours):
            if leftInk[k+1]-leftInk[k]<.00001 and rightInk[k+1]-rightInk[k]<.00001:continue
            if (u+uu)/2<.045 or (u+uu)/2>.955:tone="loftCloth"
            # Keep the bowed surface continuous across longer uninterrupted fields.
            for row in range(3):
                points=[]
                for a,inks,v in [(u,leftInk,row),(uu,rightInk,row),(uu,rightInk,row+1),(u,leftInk,row+1)]:
                    points.append(xyz(*silk(a,inks[k]+(inks[k+1]-inks[k])*v/3)))
                cloth.face(points,tone)
    for y in (c["bottom"]-.025,c["bottom"]+c["height"]+.035):
        rod(cloth,(x0-.07,y,c["z"]),(x0+c["width"]+.07,y,c["z"]),.036,"loftSill",12)
    top=c["bottom"]+c["height"]+.07
    block(gear,west+.20,east-.19,axle+.14,axle+.32,c["z"]-.16,c["z"]+.16,"loftShadow")
    for u in (.12,.50,.88):
        x=x0+c["width"]*u
        rod(gear,(x-.05,axle,c["z"]-.13),(x+.05,axle,c["z"]-.13),.155,"loftSill",18)
        block(gear,x-.046,x+.046,axle+.02,axle+.18,c["z"]-.19,c["z"]-.06,"loftTrim")
        # The browser shortens this bundle about the fixed tangent at the head.
        rod(lines,(x,top-axle,0),(x,0,0),.010,"loftTrim",8)
    for p,name,matname,r,m,a,e in (
        (shell,"Envelope","Scene dock zinc",.36,.44,1,0),(glass,"Glazing","Scene dock low-iron glass",.18,.24,.24,0),
        (gear,"Workshop","Scene dock rigging",.51,.30,1,0),(light,"Fixtures","AfterHours_ArchiveRibbon",.36,.07,1,.75),
        (cloth,"PaintedDrop","Block-printed canvas",.85,0,1,0),(lines,"LiftLines","Rope and swivels",.6,.18,1,0)):
        material=kit.palette_material(matname,r,m,a,e)
        mesh=obj(p,"SceneDock_"+name,material,parent)
        if name=="LiftLines":mesh.location=xyz(0,axle,c["z"])
