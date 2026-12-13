"""The stepped listening gallery, in metres from the pavilion's deck centre."""
import math


FINISHES = {
    'musicZinc': '394551', 'musicJoint': '222B35', 'musicRim': '83919C',
    'musicInk': '292E3D', 'musicSlate': '536471', 'musicGlass': '9CB9C4',
    'musicCedar': '9F7862', 'musicFelt': '685E61', 'musicBirch': 'C4A183',
    'musicPaper': 'E1D8C5', 'musicViolet': '786A89', 'musicSea': '4C7982',
    'musicPink': 'FE55AD', 'musicIce': '66E6F9', 'musicLamp': 'FFE0AD',
    'musicOak': '9D775E', 'musicOakHead': 'B99874', 'musicOakToe': '846854',
}


def clipped(poly, axis, value, sign):
    result = []
    for a, b in zip(poly, poly[1:]+poly[:1]):
        da, db = sign*(a[axis]-value), sign*(b[axis]-value)
        if da >= 0:
            result.append(a)
        if da*db < 0:
            t=da/(da-db)
            result.append((a[0]+t*(b[0]-a[0]), a[1]+t*(b[1]-a[1])))
    return result


def native_acoustics(material, panel_height):
    """Editable oak and routed slots in the Blender master, in panel metres."""
    nodes=material.node_tree.nodes
    links=material.node_tree.links
    bsdf=nodes.get("Principled BSDF")
    base=bsdf.inputs["Base Color"]
    veneer=base.links[0].from_socket
    coords=nodes.new("ShaderNodeUVMap")
    coords.uv_map="VeneerMetres"
    axes=nodes.new("ShaderNodeSeparateXYZ")
    links.new(coords.outputs["UV"],axes.inputs[0])
    def math_node(operation,a,b=None):
        node=nodes.new("ShaderNodeMath")
        node.operation=operation
        for socket,value in zip(node.inputs,[a,b]):
            if value is None:continue
            if isinstance(value,(int,float)):socket.default_value=value
            else:links.new(value,socket)
        return node.outputs[0]
    phase=math_node("MULTIPLY",axes.outputs["X"],1/.032)
    ridge=math_node("PINGPONG",phase,.5)
    slot=math_node("LESS_THAN",ridge,.047)
    shade=nodes.new("ShaderNodeMixRGB")
    shade.blend_type="MULTIPLY"
    links.new(slot,shade.inputs[0])
    links.new(veneer,shade.inputs[1])
    shade.inputs[2].default_value=(.24,.24,.24,1)
    links.new(shade.outputs[0],base)
    below=math_node("SUBTRACT",axes.outputs["Y"],panel_height)
    falloff=math_node("EXPONENT",math_node("MULTIPLY",below,1.55))
    links.new(shade.outputs[0],bsdf.inputs["Emission Color"])
    links.new(math_node("ADD",.15,math_node("MULTIPLY",1.28,falloff)),bsdf.inputs["Emission Strength"])
    def export_fallback():
        links.new(veneer,base)
        for name in ["Emission Color","Emission Strength"]:
            for link in list(bsdf.inputs[name].links):links.remove(link)
    return export_fallback


def gallery(cx, deck, cz, shell, glass, lights, details, lining, xyz, atbox, rod):
    def box(mesh, x,y,z, w,h,d, tone):
        atbox(mesh,(cx+x,deck+y,cz+z),(w,h,d),tone)

    def line(mesh, a,b, r,tone):
        rod(mesh, (cx+a[0],deck+a[1],cz+a[2]), (cx+b[0],deck+b[1],cz+b[2]), r,tone,6)

    def face(mesh, pts,tone):
        mesh.face([xyz(cx+x,deck+y,cz+z) for x,y,z in pts],tone)

    def cap(mesh, outline, y,tone,up=True):
        if len(outline)>2:
            points=[(x,y,z) for x,z in outline]
            face(mesh,points[::-1] if up else points,tone)

    def fascia(mesh,outline,lo,hi,tone):
        for (x,z),(u,w) in zip(outline,outline[1:]+outline[:1]):
            face(mesh,[(x,lo,z),(x,hi,z),(u,hi,w),(u,lo,w)],tone)

    # The ground hall's columns carry the perimeter girder. Its deep public
    # canopy extends beyond the recessed archive windows on the promenade side.
    perimeter=[(6.82*math.cos(i*math.tau/32),6.82*math.sin(i*math.tau/32)) for i in range(32)]
    facade=[(-5.12,-3.30),(-4.18,-4.90),(3.52,-4.90),(4.72,-3.98),
            (5.32,-2.73),(5.32,2.46),(4.70,3.63),(3.46,4.42),
            (-3.20,4.42),(-4.59,3.70),(-5.12,2.78)]
    storey=4.28
    # Split the floor and soffit around the stair void. Leave at least two
    # metres clear above the rising flight until it enters the upper room.
    left,right,back,front = -1.30,3.55,-4.68,-3.24
    mid=clipped(clipped(perimeter,0,left,1),0,right,-1)
    pieces=[clipped(perimeter,0,left,-1),clipped(perimeter,0,right,1),
            clipped(mid,1,back,-1),clipped(mid,1,front,1)]
    for poly in pieces:
        cap(shell,poly,storey,'musicSlate')
        cap(shell,poly,storey-.22,'musicCedar',False)
    fascia(shell,[(left,back),(left,front),(right,front),(right,back)],storey-.22,storey,'musicJoint')
    fascia(shell,perimeter,storey-.22,storey-.055,'musicZinc')
    fascia(shell,perimeter,storey-.055,storey,'musicRim')
    # A single entrance light tracks only the public arc, with a visible end at each jamb.
    for i in range(3,13):
        a,b=perimeter[i],perimeter[i+1]
        face(lights,[(a[0]*1.004,4.10,a[1]*1.004),(a[0]*1.004,4.155,a[1]*1.004),
                     (b[0]*1.004,4.155,b[1]*1.004),(b[0]*1.004,4.10,b[1]*1.004)],'musicPink')
    # The roof and sill turn the chamfered corner as continuous metalwork.
    soffit=7.84
    fascia(shell,facade,storey,storey+.34,'musicZinc')
    fascia(shell,facade,storey+.34,storey+.394,'musicRim')
    fascia(glass,facade,storey+.395,soffit-.085,'musicGlass')
    fascia(shell,facade,soffit-.085,soffit,'musicJoint')
    # The outside return folds down over a recessed seam. The satin upper lip
    # catches the sky, while the shadow under the nose separates it from glass.
    overhang=[(x*1.085,z*1.10) for x,z in facade]
    nose=[(x*1.012,z*1.012) for x,z in overhang]
    cap(shell,overhang,soffit,'musicCedar',False)
    fascia(shell,overhang,soffit,soffit+.075,'musicJoint')
    for i,(x,z) in enumerate(overhang):
        j=(i+1)%len(overhang)
        u,w=overhang[j]; a,b=nose[i]; c,d=nose[j]
        face(shell,[(x,soffit+.075,z),(a,soffit+.14,b),
                    (c,soffit+.14,d),(u,soffit+.075,w)],'musicSlate')
    fascia(shell,nose,soffit+.14,soffit+.425,'musicZinc')
    fascia(shell,nose,soffit+.425,soffit+.478,'musicRim')
    cap(shell,nose,soffit+.478,'musicSlate')
    for a,b in zip(facade,facade[1:]+facade[:1]):
        span=math.dist(a,b); bays=math.ceil(span/1.86)
        for k in range(bays):
            x=a[0]+(b[0]-a[0])*k/bays; z=a[1]+(b[1]-a[1])*k/bays
            box(shell,x,6.28,z,.083,3.16,.083,'musicInk')
    # Roof monitor for the record archive's fresh air, with return louvres and
    # a removable cap. The cyan light follows the exposed service riser.
    mx,mz=-1.58,-1.60
    box(shell,mx,9.12,mz,4.06,1.74,2.19,'musicZinc')
    box(shell,mx,10.04,mz,4.28,.12,2.36,'musicRim')
    box(shell,mx,9.17,mz+1.103,3.24,.98,.066,'musicJoint')
    for y in (8.77,8.95,9.13,9.31,9.49):
        box(shell,mx,y,mz+1.16,3.18,.046,.15,'musicSlate')
    for x in (-3.39,-3.18):
        box(shell,x,8.97,-.45,.13,1.42,.15,'musicInk')
        box(lights,x,8.98,-.361,.038,1.32,.018,'musicIce')
    # Cabinet and acoustic treatment form the back of the actual listening bay.
    # The cabinet footprints, speaker faces and turntable are owned by the playable room.
    box(shell,-.42,1.69,-3.02,5.66,3.38,.18,'musicFelt')
    for x in (-3.15,2.31):
        box(shell,x,1.75,-2.895,.11,3.46,.11,'musicZinc')
    box(lights,-.40,3.18,-2.87,5.39,.035,.072,'musicLamp')
    # Acoustic slats at the listening side, with a working jacket shelf between the two banks.
    for x0 in (-3.06,.83):
        for i in range(10):
            box(details,x0+i*.145,1.71,-2.86,.054,2.78,.080+(i%3)*.022,'musicCedar')
    box(details,-.42,1.90,-2.77,2.05,.06,.29,'musicZinc')
    for i,tone in enumerate(('musicSea','musicPaper','musicViolet','musicBirch')):
        x=-1.15+i*.48
        box(details,x,2.11,-2.82,.321,.321,.019,tone)
        box(details,x-.045,2.13,-2.804,.11,.18,.012,'musicInk')
    # Access to the upper archive starts outside the left edge of the hifi wall.
    stair_run,rise=6.72,storey
    count=24; going=stair_run/count; start=-3.65; width=1.14; stairZ=-3.95
    for i in range(count):
        x=start+(i+.5)*going; y=rise*(i+1)/count
        box(details,x,y-.035,stairZ,going,.07,width,'musicCedar')
        box(details,x-going/2+.016,y-rise/count/2,stairZ,.032,rise/count,width,'musicZinc')
    for z in (stairZ-width/2,stairZ+width/2):
        for lift,r,tone in [(-.08,.068,'musicZinc'),(1.03,.034,'musicRim')]:
            line(details,(start+.05,lift+.17,z),(start+stair_run-.05,rise+lift,z),r,tone)
        for i in range(0,count,4):
            x=start+(i+.5)*going; y=rise*(i+1)/count
            box(details,x,y+.48,z,.034,.96,.034,'musicInk')
    box(details,3.32,storey-.05,stairZ,.50,.10,width,'musicCedar')
    # Above the stairs a guard encloses the open edges; the landing exits east.
    for z in (front,back):
        line(details,(left,storey+1.06,z),(3.10,storey+1.06,z),.032,'musicRim')
        for x in (-1.27,.19,1.68,3.09): box(details,x,storey+.51,z,.04,1.02,.04,'musicInk')
    line(details,(left,storey+1.06,back),(left,storey+1.06,front),.032,'musicRim')
    # Quarter-round acoustic lining turns around the two record cabinets.
    # The cabinet backs touch the liner, with a free aisle beyond its east end
    # to the stair. The plinth, lacquered head and recessed lamp follow the bend.
    outline=[(1.05,-1.13),(-4.12,-1.13)]
    for i in range(1,7):
        angle=math.pi*.5*i/6
        outline.append((-4.12-.48*math.sin(angle),-.65-.48*math.cos(angle)))
    outline.append((-4.60,1.58))
    lining.panel_uvs=[]
    station=0
    for a,b in zip(outline,outline[1:]):
        panel_length=math.dist(a,b)
        nx,nz=(b[1]-a[1])/panel_length,(a[0]-b[0])/panel_length
        def strip(mesh,low,high,d0,d1,tone):
            face(mesh,[(a[0]+nx*d0,low,a[1]+nz*d0),(a[0]+nx*d1,high,a[1]+nz*d1),
                       (b[0]+nx*d1,high,b[1]+nz*d1),(b[0]+nx*d0,low,b[1]+nz*d0)],tone)
        strip(shell,storey,storey+.15,0,0,'musicJoint')
        strip(lining,storey+.15,soffit-.24,0,0,'musicOak')
        height=soffit-.24-storey-.15
        lining.panel_uvs.append([(station,0),(station,height),(station+panel_length,height),(station+panel_length,0)])
        station+=panel_length
        strip(shell,soffit-.24,soffit-.18,0,.11,'musicOakHead')
        strip(lights,soffit-.18,soffit-.18,.11,.15,'musicLamp')
        strip(shell,soffit-.18,soffit-.13,.15,.18,'musicOakHead')
        strip(shell,soffit-.13,soffit,.18,.18,'musicOakToe')
        strip(shell,storey,soffit,-.09,-.09,'musicFelt')
        for end in (outline[0],outline[-1]):
            if end==a or end==b:
                x,z=end
                face(shell,[(x-.09*nx,storey,z-.09*nz),(x,storey,z),
                            (x,soffit,z),(x-.09*nx,soffit,z-.09*nz)],'musicCedar')
    # Archive the records in front-opening flip bins. A 12-inch jacket is
    # 315 mm square and about 5 mm thick. The dividers leave a thumb gap.
    bases=('musicFelt','musicCedar','musicPaper','musicInk')
    accents=('musicPaper','musicInk','musicSea','musicViolet')
    def jacket_print(x,y,z,design,tone):
        def panel(coords,ink):
            face(details,[(x+a,y+b,z) for a,b in coords],ink)
        if design==0:
            panel([(-.12,-.135),(-.079,-.135),(-.079,.135),(-.12,.135)],tone)
            panel([(-.052,.07),(.116,.07),(.116,.084),(-.052,.084)],tone)
        elif design==1:
            circle=[(.078*math.cos(i*math.tau/24),.022+.078*math.sin(i*math.tau/24)) for i in range(24)]
            panel(circle,tone)
        elif design==2:
            for i in range(4):
                dy=i*.031
                panel([(-.115,-.09+dy),(.116,-.03+dy),(.116,-.018+dy),(-.115,-.078+dy)],tone)
        else:
            panel([(-.131,-.13),(.13,-.13),(.062,.09),(-.131,-.044)],tone)
    for bay,x in enumerate((-2.85,-.37)):
        box(shell,x,storey+1.10,-.92,2.39,2.20,.42,'musicFelt')
        box(details,x,storey+.064,-.50,2.27,.128,.42,'musicJoint')
        for side in (-1.13,1.13):
            box(details,x+side,storey+1.10,-.49,.06,2.20,.43,'musicCedar')
        for j in range(5):
            y=storey+.15+j*.44
            if bay and j in (2,3):
                continue  # A glazed proof above the drawers occupies both tiers.
            box(details,x,y,-.49,2.34,.045,.46,'musicBirch')
            for k in range(5):
                bx=x+(k-2)*.437
                if j==0 or (j+k+bay*3)%3==0:
                    # Paperboard archive boxes have an open top, folded front
                    # lip and a label holder. Jackets file on edge inside.
                    box(details,bx,y+.104,-.487,.358,.162,.335,'musicFelt')
                    box(details,bx,y+.146,-.313,.093,.030,.011,'musicPaper')
                    for n in range(16):
                        box(details,bx-.122+n*.016,y+.183,-.486,.007,.315,.315,
                            bases[(n+k+j)%4])
                    continue
                for n in range(6):
                    box(details,bx,y+.18,-.624+n*.044,.315,.315,.006,
                        bases[(k+j+n+bay)%4])
                z=-.397
                jacket_print(bx,y+.18,z,(k+2*j+bay)%4,accents[(k+j+bay)%4])
                box(details,bx,y+.055,-.352,.345,.064,.044,'musicZinc')
        box(lights,x,storey+2.22,-.47,2.20,.032,.08,'musicLamp')
    # The proof and its lighting rail are fixed to the same rack end-frame.
    box(details,-.37,storey+1.32,-.667,.805,.805,.08,'musicZinc')
    box(details,-.37,storey+1.32,-.618,.773,.773,.018,'musicPaper')
    # The reading table stands by the east glass, clear of the entrance from the stair.
    tx,tz=2.92,.23
    for x in (tx-.63,tx+.63):
        for z in (tz-.30,tz+.30):
            line(details,(x,storey,z),(x,storey+.70,z),.029,'musicRim')
    box(details,tx,storey+.725,tz,1.72,.05,.81,'musicBirch')
    # A bent-ply reading chair faces the table. The shell is a closed extrusion.
    sx,sz=tx,tz+.84
    profile=[(-.215,.459),(.115,.45),(.177,.49),(.243,.77),(.275,.768),
             (.207,.478),(.136,.418),(-.215,.424)]
    for i,(z,y) in enumerate(profile):
        z1,y1=profile[(i+1)%len(profile)]
        face(details,[(sx-.206,storey+y,sz+z),(sx+.206,storey+y,sz+z),
             (sx+.206,storey+y1,sz+z1),(sx-.206,storey+y1,sz+z1)],'musicCedar')
    for side in (-1,1):
        cross=[(sx+side*.206,storey+y,sz+z) for z,y in profile]
        face(details,cross if side>0 else cross[::-1],'musicBirch')
        for frontLeg in (-1,1):
            line(details,(sx+side*.217,storey+.013,sz+frontLeg*.216),
                 (sx+side*.162,storey+.429,sz+frontLeg*.142),.018,'musicRim')
    # Real sleeve lies flat on the desk with its open edge facing the chair.
    box(details,tx-.27,storey+.755,tz,.315,.010,.315,'musicPaper')
    for x in (-3.80,-1.10,1.60,3.90):
        box(lights,x,soffit-.055,1.61,.055,.038,2.12,'musicLamp')
    return {'floor':deck+storey,'ceiling':deck+soffit,'stairStart':[cx+start,deck,cz+stairZ],
            'stairRun':stair_run,'stairRise':rise,'stairs':count,'clearWidth':width,'slot':[cx+left,cx+right,cz+back,cz+front]}
