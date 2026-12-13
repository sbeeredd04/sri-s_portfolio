"""After Hours print works. Metres, +Z towards the front roller shutter."""
from math import cos, pi, sin

from after_hours_fabrication import folded_slab, letters, plan_ring
from build_harbor_launch import box, rod, face, beam

LEFT, RIGHT, BACK, FRONT = -2.55, 1.93, -4.86, 1.00
LOFT = (-2.47, 1.87, -4.65, 1.03)
SPINE = (-2.26, -1.54, -3.57, -.98)


def frontage_x(x):
    return x - 1.40 * max(0,min(1,(-x-.54)/1.75))


def fit_shell(mesh):
    # The ground-floor shutter stays at its surveyed head height. Lift only the
    # roof and upper glazing so the proof loft has a usable standing height.
    mesh.vertices[:] = [(frontage_x(x),y,h + .82 * max(0,min(1,(h-2.68)/.82))) for x,y,h in mesh.vertices]


def upper_storey(body, glass, lamps, detailed):
    # The setback exposes a band of sky over the entrance, while the side spine
    # contains the extraction riser. Keep their profiles consistent at both LODs.
    for bottom,top,bounds,radius,tone in [
        (2.49,2.68,(LEFT-.08,RIGHT+.08,BACK,FRONT+.24),.31,'titanium'),
        (3.50,3.70,(LEFT-.01,RIGHT+.02,BACK,FRONT+.13),.29,'titanium'),
        (3.69,3.88,(-2.18,1.43,-4.43,.38),.25,'panel'),
        (3.85,3.93,(-2.19,1.44,-4.44,.39),.25,'trim'),
        (3.62,4.36,SPINE,.13,'panel'),
        (4.35,4.42,(-2.28,-1.52,-3.59,-.96),.14,'trim'),
    ]:
        folded_slab(body,bounds,bottom,top,radius,tone,'trim','soffit',detailed)
    ring=plan_ring(*LOFT,.26)
    for i,(x0,z0) in enumerate(ring):
        x1,z1=ring[(i+1)%len(ring)]
        span=((x1-x0)**2+(z1-z0)**2)**.5
        divisions=max(1,round(span/.78)) if detailed else 1
        for j in range(divisions):
            u,v=j/divisions,(j+1)/divisions
            a,b=(x0+(x1-x0)*u,z0+(z1-z0)*u),(x0+(x1-x0)*v,z0+(z1-z0)*v)
            face(glass,[(a[0],2.68,a[1]),(a[0],3.50,a[1]),
                        (b[0],3.50,b[1]),(b[0],2.68,b[1])],
                 ('glaze','glazeBlue','glaze','glaze')[j%4])
            if detailed and (span>.4 or i%4==0):
                box(body,a[0],3.09,a[1],.040,.82,.040,'gasket')
    if not detailed:
        return
    # Recessed baffle and three ceiling battens are visible through real panes.
    box(body,-.24,3.07,-2.54,3.48,.82,.06,'soffit')
    for z in (.35,-1.10,-3.72):
        box(lamps,-.32,3.48,z,2.95,.018,.031,'workWhite')
    for x in (-1.76,-.63,.72):
        box(body,x,2.81,-1.78,.80,.13,.31,'maple')
        for n in range(5):
            box(body,x-.32+n*.13,3.05,-1.79,.081,.34-n%2*.08,.17,
                ('ivory','end','slate','rag','paper')[n])
    # The reference shows a working proof room behind the upper return.
    # Keep prints and rails back from the glass so lateral movement reveals depth.
    for n,tone in enumerate(('sea','rose','denim')):
        x=-1.45+n*1.03
        box(body,x,3.085,-1.13,.76,.57,.055,'oakEdge')
        box(body,x,3.085,-1.094,.70,.51,.012,'paper')
        pigment=[(x-.31,2.88,-1.081),(x+.31,2.88,-1.081),(x+.31,3.11,-1.081),
                 (x+.14,3.07,-1.081),(x-.08,3.22,-1.081),(x-.31,3.03,-1.081)]
        face(body,pigment,tone)
        box(body,x,3.35,-1.17,.16,.04,.20,'gasket')
        box(body,x,3.41,-1.23,.025,.14,.028,'trim')
    # Slats belong to the exhaust opening inside the taller west housing.
    box(body,-2.265,4.03,-2.25,.032,.47,1.66,'gasket')
    for n in range(8):
        box(body,-2.294,3.83+n*.055,-2.25,.047,.019,1.61,'trim')
    for x in (-2.08,-1.74):
        rod(body,(x,4.41,-3.14),(x,4.58,-3.14),.061,'titanium',12)
    for x,z in [(-2.12,-.20),(-.74,-.20),(1.22,-.20),(1.22,-2.32)]:
        rod(body,(x,3.92,z),(x,4.10,z),.014,'gasket')
    for a,b in [((-2.12,-.20),(1.22,-.20)),((1.22,-.20),(1.22,-2.32))]:
        rod(body,(a[0],4.10,a[1]),(b[0],4.10,b[1]),.020,'trim')


def build_envelope(body, lamps, panes):
    left,right,back,front=LEFT,RIGHT,BACK,FRONT
    petrol='panel'
    cx=(left+right)/2
    upper_storey(body,panes,lamps,True)
    box(body,cx,-.075,(back+front)/2,right-left,.30,front-back,'concrete')
    box(body,cx,.045,1.28,right-left+.10,.16,.56,'concrete')
    for i in range(10):
        w=(right-left)/10
        x=left+(i+.5)*w
        seam=-1.3-(i%3)*.51
        for z0,z1 in ((back,seam-.003),(seam+.003,front)):
            box(body,x,.105,(z0+z1)/2,w-.004,.064,z1-z0,'warmFloor')
    box(body,cx,1.30,back,right-left,2.35,.11,'soffit')
    for side,x in [(-1,left),(1,right)]:
        spans=[(back,-1.14),(.57,front)] if side<0 else [(back,front)]
        for start,end in spans:
            count=max(1,round((end-start)/.96))
            width=(end-start)/count
            for j in range(count):
                z=start+(j+.5)*width
                for lo,hi in ((.14,.35),(.36,1.87),(1.88,2.49)):
                    box(body,x,(lo+hi)/2,z,.095,hi-lo,width-.012,
                        ('panel','panelMid','panel')[j%3] if lo>.16 else 'titanium')
                # Continuous warm liner seals the panel joints from inside.
                box(body,x-side*.054,1.31,z,.018,2.35,width,'soffit')
        for z in ((-1.14,.57) if side<0 else (back,front)):
            box(body,x,1.31,z,.14,2.36,.073,'trim')
    # Parted roller shutter, slotted side tracks and ground-level showroom windows.
    for x in (-1.57,1.05):
        box(body,x,1.32,front,.077,2.37,.14,'gasket')
        box(body,x,1.32,front+.075,.028,2.37,.022,'trim')
    for start,end in ((left,-1.61),(1.09,right)):
        box(body,(start+end)/2,.26,front,end-start,.25,.13,'titanium')
        face(panes,[(start,.39,front),(end,.39,front),(end,2.49,front),(start,2.49,front)],'glaze')
        for x in (start,end):
            box(body,x,1.44,front,.053,2.10,.10,'gasket')
    for i in range(4):
        y=2.18+i*.09
        box(body,-.26,y,front+.005,2.56,.026,.079,'trim')
    face(panes,[(-1.54,2.17,front),(1.02,2.17,front),(1.02,2.49,front),(-1.54,2.49,front)],'glaze')
    rod(body,(-1.51,2.47,.84),(1.01,2.47,.84),.09,'gasket',16)
    # Folded pink entry hood on the west elevation, blue registration conduit
    # running up the extraction riser and a screen-printing pictogram at the door.
    folded_slab(body,(left-.28,left+.17,-1.21,.68),2.20,2.46,.16,'wine','trim','soffit')
    box(lamps,left-.282,2.228,-.27,.020,.027,1.57,'pink')
    letters(body,'PRINT', (left-.284,2.29,-.72),.164,'signWhite',side=True)
    for z in (-1.97,-1.90):
        path=[(left-.063,2.69,z),(left-.063,3.42,z),(left-.063,3.55,z-.12),
              (-2.29,3.77,z-.12),(-2.29,4.30,z-.12)]
        for a,b in zip(path,path[1:]):
            rod(lamps,a,b,.014,'cyan',8)
    for z in (-1.40,-3.83):
        box(body,cx,2.43,z,2.85,.061,.077,'gasket')
        box(lamps,cx,2.394,z,2.78,.014,.045,'workWhite')
    # Cast planter beside the service wall, outside the two entrance routes.
    folded_slab(body,(left-.56,left-.03,-3.72,-1.59),.06,.43,.085,'concrete','trim','concrete')
    box(body,left-.30,.433,-2.66,.43,.018,1.98,'soil')
    for n,(z,height,spread) in enumerate(((-3.36,.85,.41),(-2.73,1.16,.51),(-1.98,.70,.38))):
        x=left-.37
        rod(body,(x,.43,z),(x+.026,.43+height*.57,z-.041),.036,'oakEdge',9)
        base=(x+.026,.43+height*.57,z-.041)
        for k in range(10):
            angle=k*2.4+n
            dx,dz=cos(angle),sin(angle)
            if dx>0: dx*=.42
            reach=spread*(.72+.12*(k%3))
            points=[]
            for j in range(7):
                t=j/6
                points.append((base[0]+dx*t*reach,base[1]+height*(.48*sin(pi*t*.83)-.10*t),
                               base[2]+dz*t*reach))
            for j,(a,b) in enumerate(zip(points,points[1:])):
                w=.025*(1-j/7)
                face(body,[(a[0]-dz*w,a[1],a[2]+dx*w),b,(a[0]+dz*w,a[1],a[2]-dx*w)],'leafRib')
                for sign in (-1,1):
                    f=(j+1)/7
                    wing=reach*.31*sin(pi*f)**.68
                    tip=(b[0]+dx*.045-dz*wing*sign,b[1]-.038,b[2]+dz*.045+dx*wing*sign)
                    face(body,[a,b,tip],('leafBlue','leafGreen','leafOlive')[(n+k+j)%3])
    # A cantilevered registration lamp over the actual press, clear of the tool.
    rod(body,(1.85,2.29,-.71),(.42,2.29,-.71),.024,'trim')
    box(body,.47,2.27,-.71,.92,.045,.067,'gasket')
    box(lamps,.47,2.241,-.71,.87,.013,.043,'cyan')
    box(body,-.98,2.45,.43,.19,.10,.18,'gasket')
    rod(lamps,(-.98,2.383,.43),(-.98,2.404,.43),.059,'workWhite',14)
    for x in (-1.23,.53,1.52):
        rod(lamps,(x,2.481,1.11),(x,2.496,1.11),.037,'workWhite',12)

    # Deep fit-out remains visible through both entrances. Silks are stored upright
    # above the mixed inks and a maple worktop worn along the registration edge.
    box(body,-.36,.98,-3.82,3.10,.115,.86,"maple")
    for x in (-1.77,1.05):
        for z in (-4.17,-3.47):
            box(body,x,.54,z,.074,.81,.074,petrol)
    box(body,-.36,.38,-3.82,2.94,.052,.69,"cream")
    for i,t in enumerate(["coral","sea","rose","yellow","paper","ink"]):
        x=-1.59+i*.50
        box(body,x,1.73,-4.53,.431,.63,.027,t)
        for xx in [x-.22,x+.22]:
            box(body,xx,1.73,-4.50,.028,.69,.058,"maple")
        for y in [1.40,2.06]:
            box(body,x,y,-4.5,.46,.028,.058,"maple")
        rod(body,(x,1.042,-3.74),(x,1.18,-3.74),.086,t,14)
        rod(body,(x,1.18,-3.74),(x,1.20,-3.74),.091,"stoneLight",14)

    # A low rolling A-frame with real exposed silk frames and four rubber casters.
    for x in (1.24,1.80):
        for z in (.72,1.12):
            rod(body,(x-.029,.204,z),(x+.029,.204,z),.064,"ink",10)
        box(body,x,.30,.92,.062,.078,.59,petrol)
    for z in (.68,1.17):
        box(body,1.52,.32,z,.66,.066,.063,petrol)
    for i,tone in enumerate(["coral","pale","sea","rose"]):
        x=1.22+i*.060
        depth=i*.068
        points=[(x,.36,1.24-depth),(x+.38,.36,1.24-depth),(x+.38,1.48,.80-depth),(x,1.48,.80-depth)]
        face(panes,points,tone)
        for a,b in zip(points,points[1:]+points[:1]):
            beam(body,a,b,.025,.032,"maple")


def distant_envelope(mesh):
    upper_storey(mesh,mesh,mesh,False)
    for x in (-2.08,-1.74):
        rod(mesh,(x,4.41,-3.14),(x,4.58,-3.14),.061,'titanium',6)
    box(mesh,-.31,-.075,-1.93,4.48,.30,5.86,'concrete')
    box(mesh,-.31,.045,1.28,4.58,.16,.56,'concrete')
    box(mesh,LEFT-.295,.245,-2.655,.53,.37,2.13,'concrete')
    for z,height in ((-3.36,.85),(-2.73,1.16),(-1.98,.70)):
        x=LEFT-.37
        rod(mesh,(x,.43,z),(x,.43+height*.57,z),.034,'oakEdge',5)
        for k in range(7):
            a=k*2.4
            dx,dz=cos(a)*.45,sin(a)*.45
            if dx>0: dx*=.42
            y=.43+height*.57
            face(mesh,[(x,y,z),(x+dx*.55-dz*.15,y+.30,z+dz*.55+dx*.15),
                       (x+dx,y+.14,z+dz),(x+dx*.55+dz*.15,y+.30,z+dz*.55-dx*.15)],'leafGreen')
    for x in (LEFT,RIGHT):
        box(mesh,x,1.28,-1.93,.11,2.47,5.86,'panel')
    box(mesh,-.31,1.28,BACK,4.48,2.47,.10,'panel')
    box(mesh,-.31,1.29,FRONT-.12,4.44,2.40,.09,'glazeBlue')
    for x in (-1.56,1.06):
        box(mesh,x,1.28,FRONT,.086,2.43,.14,'trim')
    box(mesh,-2.62,2.31,-.27,.26,.20,1.75,'wine')
    box(mesh,-2.76,2.24,-.27,.018,.035,1.69,'pink')


def enamel_finish(obj, mat, source):
    """Pack the high-frequency luminance from the reference’s upper silver coping, at 45 cm per repeat."""
    import bpy
    import numpy as np

    plate=bpy.data.images.load(str(source))
    w,h=plate.size
    rgba=np.empty(w*h*4,dtype=np.float32)
    plate.pixels.foreach_get(rgba)
    rgb=rgba.reshape(h,w,4)[int(h*.832):int(h*.857),int(w*.46):int(w*.50),:3]
    lum=np.dot(rgb,[.2126,.7152,.0722])
    # Remove the directional lighting from the sample and mirror boundaries for a seamless tile.
    step=max(1,min(lum.shape)//64)
    lum=lum[::step,::step]
    response=np.clip(.95*(lum/np.median(lum))**.66,.49,1)
    tile=np.concatenate([response,response[:,::-1]],axis=1)
    tile=np.concatenate([tile,tile[::-1]],axis=0)
    # Offset two scans before packing so a chip cannot repeat as a grid of mirrored rings.
    tile=.54*tile+.28*np.roll(tile,(19,35),(0,1))+.18*np.roll(tile,(45,9),(0,1))
    tile=.75+.25*tile
    rows,cols=tile.shape
    out=bpy.data.images.new("Plate 05 | brushed coping micrograin",width=cols,height=rows,alpha=False)
    pixels=np.ones((rows,cols,4),dtype=np.float32)
    pixels[:,:,:3]=tile[:,:,None]
    out.pixels.foreach_set(pixels.ravel())
    out.pack()
    bpy.data.images.remove(plate)
    uv=obj.data.uv_layers.new(name="Workshop metres")
    for poly in obj.data.polygons:
        n=poly.normal
        axis=max(range(3),key=lambda i: abs(n[i]))
        u,v=[(1,2),(0,2),(0,1)][axis]
        for loop in poly.loop_indices:
            point=obj.data.vertices[obj.data.loops[loop].vertex_index].co
            uv.data[loop].uv=(.5+point[u]/14.4,.5+point[v]/14.4)
    nodes,links=mat.node_tree.nodes,mat.node_tree.links
    tex=nodes.new("ShaderNodeTexImage")
    tex.image=out
    coord=nodes.new("ShaderNodeTexCoord")
    mapping=nodes.new("ShaderNodeMapping")
    mapping.inputs["Scale"].default_value=(32,32,1)
    links.new(coord.outputs["UV"],mapping.inputs["Vector"])
    links.new(mapping.outputs["Vector"],tex.inputs["Vector"])
    # glTF multiplies COLOR_0 and the base color texture. Tell Blender's exporter to
    # retain the vertex layer explicitly, then use the same operation in the native file.
    tint=nodes.new("ShaderNodeMixRGB")
    tint.blend_type="MULTIPLY"
    tint.inputs[0].default_value=1
    attr=next(n for n in nodes if n.type=='VERTEX_COLOR')
    links.new(attr.outputs["Color"],tint.inputs[1])
    links.new(tex.outputs["Color"],tint.inputs[2])
    links.new(tint.outputs[0],nodes.get("Principled BSDF").inputs["Base Color"])
