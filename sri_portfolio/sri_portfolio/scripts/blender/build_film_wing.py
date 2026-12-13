"""Winding rooms, service stair and glazed lantern behind the pier cinema."""
import json
import math
import random
import sys
from pathlib import Path
import bpy

bpy.ops.wm.read_factory_settings(use_empty=True)
root=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(Path(__file__).resolve().parent))
from cinema_mesh import Part, tube, palette, mat
from after_hours_fabrication import plan_ring, folded_slab, save_reference

site=json.loads((root/'app/lib/cinema-film-wing.json').read_text())
palette.update(zinc='4E637B',reveal='243246',rim='9EADBD',sill='637888',
               pewter='8694A4',cedar='907567',pale='C2AD8F',pane='8CA8BC',
               shade='354457',gold='BE956B',wire='74818A',cyan='47DEEE',
               opal='FFDBAD',groundglass='AFA58B',frame='715F43',perf='BCB8A3',amber='DCAB77',negative='302B2E',ink='273141')
shell,windows,furniture,lamps=Part(),Part(),Part(),Part()
# Orbital proxy retains the same rolled courses and window bays without the workbench or flights.
far_shell,far_glass,far_lamps=Part(),Part(),Part()

def box(part,x0,x1,y0,y1,z0,z1,color):
    a=[(x0,y0,z0),(x1,y0,z0),(x1,y0,z1),(x0,y0,z1)]
    b=[(x,y1,z) for x,_,z in a]
    part.face(a,color);part.face(b[::-1],color)
    for i in range(4):
        j=(i+1)%4
        part.face([a[i],b[i],b[j],a[j]],color)

def gallery_deck(x0,x1,y0,y1,z0,z1):
    box(shell,x0,x1,y0,y1,z0,z1,'zinc')
    if y1>=4:box(far_shell,x0,x1,y0,y1,z0,z1,'zinc')

def layer(bounds,low,high,radius,tone):
    folded_slab(shell,bounds,low,high,radius,tone,'rim','reveal',write_face=Part.face)
    # Floors behind the occupation glass disappear together at island scale.
    # Keep the stepped roof, upper gallery and stair cap for its measured profile.
    if high in (7.4,10.86,11.76,10.04):
        folded_slab(far_shell,bounds,low,high,radius,tone,'rim','reveal',detailed=False,write_face=Part.face)

def rail(a,b,low,deck=0):
    x,z=a;xx,zz=b
    count=max(1,math.ceil(math.hypot(x-xx,z-zz)/1.35))
    for i in range(count+1):
        t=i/count
        tube(shell,(x+(xx-x)*t,low+deck*t,z+(zz-z)*t),
             (x+(xx-x)*t,low+1.02+deck*t,z+(zz-z)*t),.019,.019,'sill',6)
    for h in (.51,1.02):
        tube(shell,(x,low+h,z),(xx,low+h+deck,zz),.023,.023,'rim',8)

def frontage(bounds,low,high,radius,doors=()):
    """Split openings at their jambs, including the short rear gallery door."""
    # The far hull is built once per distinct setback below.
    ring=plan_ring(*bounds,radius)
    for a,b in zip(ring,ring[1:]+ring[:1]):
        dx,dz=b[0]-a[0],b[1]-a[1]
        length=math.hypot(dx,dz)
        divisions=max(1,round(length/1.12))
        cuts={i/divisions for i in range(divisions+1)}
        side=0 if abs(dz)<.00001 else 1 if abs(dx)<.00001 else None
        matches=[(u,v) for axis,fixed,u,v in doors
                 if side==axis and abs(a[1-side]-fixed)<.002]
        if matches:
            for u,v in matches:
                for value in (u,v):
                    t=(value-a[side])/(b[side]-a[side])
                    if 0<t<1:cuts.add(t)
        cuts=sorted(cuts)
        for start,end in zip(cuts,cuts[1:]):
            x,z=a[0]+dx*start,a[1]+dz*start
            xx,zz=a[0]+dx*end,a[1]+dz*end
            mid=(x+xx)/2 if side==0 else (z+zz)/2
            opening=any(u<mid<v for u,v in matches)
            base=low+2.28 if opening else low
            if base>=high:continue
            windows.face([(x,base,z),(x,high,z),(xx,high,zz),(xx,base,zz)],'pane')
            tube(shell,(x,base,z),(x,high,z),.026,.026,'reveal',6)
            tube(shell,(x,base,z),(xx,base,zz),.032,.032,'sill',6)

left,right,rear,front=site['main']
ground,middle,upper=site['grounds']
# Exposed footing sits inside the plateau and supports the cantilevered sills.
layer((left+.16,right-.16,rear+.13,front-.12),-.20,ground,.30,'sill')
for level,ceiling,retreat in [(ground,middle,0),(middle,upper,.05),(upper,10.68,.79)]:
    edge=front-retreat
    bounds=(left+retreat,right-.08*retreat,rear+.19*retreat,edge)
    lx,rx,rz,fz=bounds
    layer((lx-.13,rx+.13,rz-.11,fz+.16),level-.10,level+.015,.42,'zinc')
    doors=[(0,fz,-2.96,-1.82)]
    if level==middle:
        doors.append((1,rx,*site['editRooms']['bridge']))
    frontage(bounds,level+.015,ceiling-.38,.41,doors)
    layer((lx-.09,rx+.09,rz-.08,fz+.10),ceiling-.38,ceiling-.06,.43,'zinc')
    # Opaque inner liner and furnishings sit behind the glazing.
    box(furniture,lx+.29,rx-.25,level+.02,ceiling-.45,rz+.21,rz+.30,'cedar')
    for j in range(8):
        x=lx+.41+(rx-lx-.85)*j/7
        box(furniture,x,x+.039,level+.07,ceiling-.53,rz+.30,rz+.35,'gold')
    for x,z in [(lx+.32,rz+.38),(rx-.34,rz+.38),(lx+.35,fz-.40),(rx-.34,fz-.40)]:
        box(shell,x-.055,x+.055,level+.01,ceiling-.08,z-.055,z+.055,'sill')
    for z in (rz+1.15,fz-1.20):
        box(furniture,lx+.62,rx-.54,ceiling-.37,ceiling-.28,z-.13,z+.13,'reveal')
        box(lamps,lx+.69,rx-.61,ceiling-.393,ceiling-.37,z-.08,z+.08,'opal')
    if level!=upper:
        # Can drawers in the temperate store, film and lamp spares above.
        for j in range(3):
            x=lx+1.08+j*1.14
            box(furniture,x-.55,x+.55,level+.02,level+1.72,rz+.34,rz+.93,'shade')
            for k in range(5):
                y=level+.12+k*.306
                box(furniture,x-.503,x+.503,y,y+.28,rz+.93,rz+.955,'pewter')
                box(furniture,x-.17,x+.17,y+.17,y+.208,rz+.955,rz+.98,'reveal')
    else:
        # Supply and extract plenums share the roof duct, isolating fan noise from the rewinds.
        for j in range(11):
            z=rz+.57+j*.39
            box(furniture,rx-.40,rx-.29,level+.34,ceiling-.65,z,z+.14,'zinc')
layer((left+.64,right+.04,rear+.04,front-.63),10.64,10.86,.43,'pewter')
# Set-back ventilation terminal with weather hood and six properly spaced exhaust blades.
layer((-3.40,.02,-12.83,-10.74),10.86,11.64,.20,'zinc')
for j in range(6):
    box(shell,-3.08,-.29,10.96+j*.098,10.99+j*.098,-10.74,-10.66,'reveal')
layer((-3.49,.11,-12.92,-10.63),11.64,11.76,.23,'rim')

# The rear circulation spine connects all three floors to the original booth.
a,b=site['stairFront'],site['stairRear']
back,fore=b-1.09,-1.45
layer((-1.84,.74,back,fore),-.20,ground,.07,'sill')
# Separate upper landings and flights leave the central stairwell open above each tread.
for base,top in [(ground,middle),(middle,upper)]:
    half=(top-base)/2
    box(shell,-1.82,.72,base-.09,base, a,fore,'zinc')
    box(shell,-1.82,.72,base+half-.15,base+half,back,b,'zinc')
    for lane,(x0,x1,start,end,y0) in enumerate([
        (-1.82,-.62,a,b,base),(-.48,.72,b,a,base+half)]):
        for i in range(12):
            za=start+(end-start)*i/12;zb=start+(end-start)*(i+1)/12
            h=y0+half*(i+1)/12
            box(shell,x0,x1,h-half/12-.035,h,min(za,zb),max(za,zb),'pewter')
        for x in (x0+.05,x1-.05):
            rail((x,start),(x,end),y0,half)

# The east entry opens from the paved link. The west corridor continues
# to the film store and winding room without crossing the stair void.
for h in (ground,middle,upper):
    gallery_deck(-3.04,-1.82,h-.15,h,front,a+.14)
    gallery_deck(-3.04,.72,h-.15,h,a,fore)
    if h>ground:rail((-3.03,a+.18),(-3.03,front+.06),h)
gallery_deck(.72,2.22,middle-.15,middle,-2.61,-1.355)
rail((2.20,-2.61),(.74,-2.61),middle)
rail((2.20,-1.42),(2.20,-2.58),middle)
# Pads at the two landings turn into the recessed entrance of the set-back top room.
gallery_deck(-3.03,-1.79,upper-.14,upper,front-.80,front)
rail((-3.02,front),(-3.02,front-.76),upper)
# Outer skin, landings and enclosure above the public entrance.
for h,ceil in [(ground,middle),(middle,upper),(upper,9.89)]:
    door_east=[(1,.74,a,fore)] if h==ground else []
    frontage((-1.84,.74,back,fore),h+.025,ceil-.22,.075,
             door_east+[(1,-1.84,a,fore),(0,fore,-1.82,.70),(1,.74,-2.61,-1.46)] if h==middle else
             door_east+[(1,-1.84,a,fore)])
    for x in (-1.78,.69):
        box(shell,x-.05,x+.05,h+.015,ceil-.06,back+.12,back+.24,'zinc')
    # The bulkhead closes the slab edge without covering the well.
    box(shell,.74,.82,ceil-.21,ceil-.05,back+.11,fore-.12,'zinc')
layer((-1.94,.84,back-.06,fore+.06),9.87,10.04,.13,'zinc')
# Twin vertical light channels follow the stair's east edge.
for z in (back+.31,back+.43):
    box(shell,.765,.835,.22,9.84,z-.041,z+.041,'reveal')
    box(lamps,.834,.853,.23,9.83,z-.018,z+.018,'cyan')
    box(far_lamps,.834,.853,.23,9.83,z-.018,z+.018,'cyan')

# A very slight approach from the existing rear apron meets the east stair landing.
aprons=json.loads(Path(sys.argv[sys.argv.index('--')+2]).read_text())
lower=aprons['winding']
shell.face(lower[::-1],'pewter')
for i,v in enumerate(lower):
    w=lower[(i+1)%4];shell.face([v,w,(w[0],-.1,w[2]),(v[0],-.1,v[2])],'sill')

# Colour finishing and sound mixing flank the real three-storey film store.
# They share its existing stair landing and one silent lift, and receive
# film cans at street level through a second door off the print-shop apron.
edit=site['editRooms']
palette.update(anodised='425970',body='526C83',under='384A5D',wood='BD9679',
               clay='8B6B5F',blackfelt='394758',diffuser='EFCE9F',desk='C4AC91',glassblue='567E98')

def envelope(bounds,base,height,openings):
    # A real setback at the street corners; each straight run is divided
    # into stock sheets. The gaskets are solid pressure plates between bays.
    ring=plan_ring(*bounds,.44,3)
    for a,b in zip(ring,ring[1:]+ring[:1]):
        dx,dz=b[0]-a[0],b[1]-a[1]
        length=math.hypot(dx,dz)
        axis=0 if abs(dz)<.00001 else 1 if abs(dx)<.00001 else None
        spans=[(u,v) for side,edge,u,v in openings if axis==side and abs(a[1-side]-edge)<.001]
        count=max(1,round(length/1.56))
        cuts={i/count for i in range(count+1)}
        for u,v in spans:
            for mark in (u,v):
                t=(mark-a[axis])/(b[axis]-a[axis])
                if 0<t<1:cuts.add(t)
        for start,end in zip(sorted(cuts),sorted(cuts)[1:]):
            x,z=a[0]+dx*start,a[1]+dz*start
            xx,zz=a[0]+dx*end,a[1]+dz*end
            mid=(x+xx)/2 if axis==0 else (z+zz)/2
            sill=base+2.30 if any(u<mid<v for u,v in spans) else base+.08
            windows.face([(x,sill,z),(x,height,z),(xx,height,zz),(xx,sill,zz)],'glassblue')
            if length>.85 and not any(u<mid<v for u,v in spans):
                box(shell,x-.025,x+.025,sill,height,z-.025,z+.025,'under')

def belt(bounds,low,high,tone):
    # The exposed deep fascia and folded returns read from across the pier.
    x0,x1,z0,z1=bounds
    profiles=[(low,0),(high-.027,0),(high,.021)]
    rings=[[(x,h,z) for x,z in plan_ring(x0+d,x1-d,z0+d,z1-d,.48-d,3)]
           for h,d in profiles]
    shell.face(rings[0],'under')
    shell.face(rings[-1][::-1],tone)
    for a,b,shade in zip(rings,rings[1:],[tone,'rim']):
        for i in range(len(a)):
            j=(i+1)%len(a)
            shell.face([a[i],b[i],b[j],a[j]],shade)

def orbital_wing(bounds,base,top):
    # At neighboring-shore distance the recess reads as a single dark bay.
    ring=plan_ring(*bounds,.45,1)
    far_shell.face([(x,top,z) for x,z in reversed(ring)],'zinc')
    for (x,z),(xx,zz) in zip(ring,ring[1:]+ring[:1]):
        far_shell.face([(x,base,z),(x,top,z),(xx,top,zz),(xx,base,zz)],'glassblue')

for use,levels in [('colour',[ground,middle,upper,10.68]),('sound',[ground,middle,upper,10.68,13.98])]:
    lx,rx,rz,fz=edit[use]
    box(shell,lx+.13,rx-.13,-.20,ground-.02,rz+.13,fz-.13,'sill')
    for storey,(floor,ceiling) in enumerate(zip(levels,levels[1:])):
        setback=(.63 if use=='colour' else .84) if storey==len(levels)-2 else 0
        west=lx
        east=rx-(.33*setback if use=='sound' else 0)
        north=rz+.2*setback
        south=fz-setback
        bounds=(west,east,north,south)
        mouth=[(1,rx if use=='colour' else lx,*edit['soundDoor'])] if floor<10 else []
        if use=='colour' and floor==middle:mouth.append((1,lx,*edit['bridge']))
        if use=='colour' and floor==ground:mouth.append((0,south,*edit['entrance']))
        belt((west-.065,east+.065,north-.065,south+.09),floor-.16,floor,'body')
        envelope(bounds,floor,ceiling-.39,mouth)
        belt((west-.095,east+.095,north-.095,south+.11),ceiling-.39,ceiling-.08,'anodised')
        if storey>=len(levels)-3:
            orbital_wing((west-.07,east+.07,north-.07,south+.09),
                         ground if storey==len(levels)-3 else floor-.15,ceiling+.14)
        # Set the oak lining and task benches well behind the street glass;
        # the side light reaches through the gap between the two working wings.
        box(furniture,west+.32,east-.32,floor+.04,ceiling-.39,north+.22,north+.35,'wood' if use=='colour' else 'clay')
        if use=='colour':
            # Back of a colourist's curved edit desk with twin calibrated displays.
            px,pz=(west+east)/2,north+1.49
            box(furniture,px-1.10,px+1.10,floor+.76,floor+.82,pz-.38,pz+.31,'desk')
            for sign in (-1,1):
                dx=px+sign*.50
                box(furniture,dx-.44,dx+.44,floor+.97,floor+1.51,pz-.05,pz+.005,'ink')
                box(furniture,dx-.38,dx+.38,floor+1.015,floor+1.47,pz+.006,pz+.016,'glassblue')
                box(furniture,dx-.045,dx+.045,floor+.82,floor+.99,pz-.06,pz+.02,'sill')
                box(furniture,px+sign*.92-.06,px+sign*.92+.06,floor,floor+.77,pz-.25,pz+.19,'sill')
        else:
            # Felt absorbers flank the mixing stage, facing the desk's seats.
            for j in range(6):
                x=west+.53+j*.58
                box(furniture,x,x+.44,floor+1.06,ceiling-.70,north+.36,north+.48,'blackfelt')
            box(furniture,west+.49,east-.48,floor+.82,floor+.94,north+1.09,north+1.73,'shade')
            for x in (west+.64,east-.75):box(furniture,x,x+.12,floor,floor+.82,north+1.13,north+1.60,'sill')
        # An opal cove washes the broad back wall and a short reveal in the
        # intermediate ceiling. Three surfaces share the existing lamp batch.
        box(lamps,west+.41,east-.41,ceiling-.48,ceiling-.42,north+.49,north+.60,'opal')
        box(lamps,east-.46,east-.39,ceiling-.45,ceiling-.42,north+.65,south-.55,'diffuser')
        if storey==len(levels)-2:
            belt((west-.09,east+.09,north-.09,south+.11),ceiling-.08,ceiling+.15,'sill')
        # The sound wing's enclosed rear lift serves the upper mixing stage.
        if use=='sound':
            box(shell,east-1.55,east-.25,floor,ceiling-.40,south-2.24,south-.76,'anodised')
            for j in (0,1):
                x=east-1.45+j*.52
                box(furniture,x,x+.49,floor+.02,floor+2.13,south-.751,south-.738,'sill')
    if use=='sound':
        # Silenced supply and exhaust terminate over the mixing rooms.
        bx0,bx1,bz0,bz1=lx+.85,rx-.74,rz+.83,rz+2.38
        belt((bx0,bx1,bz0,bz1),levels[-1]+.15,levels[-1]+.90,'anodised')
        for j in range(5):
            y=levels[-1]+.27+j*.100
            shell.face([(bx0+.27,y,bz1+.046),(bx1-.27,y,bz1+.046),(bx1-.27,y+.061,bz1+.002),(bx0+.27,y+.061,bz1+.002)],'sill')
        orbital_wing((bx0,bx1,bz0,bz1),levels[-1]+.15,levels[-1]+.90)

z0,z1=edit['bridge']
gallery_deck(right-.03,edit['colour'][0]+.05,middle-.13,middle,z0,z1)
for z in (z0+.035,z1-.035):
    box(shell,right-.03,edit['colour'][0]+.05,middle+.93,middle+1.01,z-.03,z+.03,'sill')
    windows.face([(right-.03,middle+.07,z),(right-.03,middle+.93,z),(edit['colour'][0]+.05,middle+.93,z),(edit['colour'][0]+.05,middle+.07,z)],'glassblue')
approach=aprons['editing']
shell.face(approach[::-1],'pewter')
for a,b in zip(approach,approach[1:]+approach[:1]):
    shell.face([a,b,(b[0],-.09,b[2]),(a[0],-.09,a[2])],'sill')

# Opaque depth behind the distant glazing comes from one shell per mass. The
# upper profile steps back at the actual lantern, with a separate paired hood.
def far_archive(bounds,low,high,radius,tone):
    ring=plan_ring(*bounds,radius,1)
    for (x,z),(xx,zz) in zip(ring,ring[1:]+ring[:1]):
        far_glass.face([(x,low,z),(x,high,z),(xx,high,zz),(xx,low,zz)],tone)
far_archive((left,right,rear,front),ground,upper,.41,'pane')
far_archive((left+.79,right-.064,rear+.15,front-.79),upper,10.72,.41,'pane')
far_archive((-3.40,.02,-12.83,-10.74),10.86,11.64,.20,'reveal')
far_archive((-1.84,.74,back,fore),ground,9.89,.075,'pane')
# Bench-top inspection rewinds, perforated leader and transmitted-light splicer.
tx,fy,tz=site['inspectionTable']
for x in (tx-1.10,tx+1.10):
    for z in (tz-.36,tz+.36):
        box(furniture,x-.046,x+.046,fy,fy+.92,z-.046,z+.046,'zinc')
box(furniture,tx-1.28,tx+1.28,fy+.90,fy+1.01,tz-.48,tz+.48,'pale')
for i,x in enumerate((tx-.78,tx+.77)):
    spool=Part()
    box(furniture,x-.17,x+.17,fy+1.01,fy+1.26,tz-.13,tz+.13,'reveal')
    tube(furniture,(x,fy+1.34,tz-.10),(x,fy+1.34,tz+.15),.065,.065,'gold',16)
    for z in (tz+.045,tz+.134):
        for j in range(30):
            t=math.tau*j/30;u=math.tau*(j+1)/30
            def rim(r,ang):return (x+r*math.cos(ang),fy+1.34+r*math.sin(ang),z)
            spool.face([rim(.267,t),rim(.267,u),rim(.237,u),rim(.237,t)],'pewter')
            if j%5==0:tube(spool,(x,fy+1.34,z),rim(.253,t),.023,.030,'sill',7)
    tube(spool,(x,fy+1.34,tz+.052),(x,fy+1.34,tz+.127),.186,.186,'negative',30)
    if i==1:
        tube(spool,(x-.19,fy+1.34,tz+.13),(x-.19,fy+1.34,tz+.24),.031,.027,'gold',10)
    spindle=spool.object('Cinema_Winding'+('Takeup' if i else 'Supply'))

box(furniture,tx-.45,tx+.44,fy+1.015,fy+1.129,tz-.21,tz+.31,'shade')
box(lamps,tx-.36,tx+.35,fy+1.129,fy+1.135,tz-.15,tz+.24,'groundglass')
for a1,b1 in [(-.78,-.39),(-.39,.37),(.37,.77)]:
    y0=fy+(1.154 if abs(a1)>.6 else 1.142);y1=fy+(1.154 if abs(b1)>.6 else 1.142)
    furniture.face([(tx+a1,y0,tz+.056),(tx+b1,y1,tz+.056),
                    (tx+b1,y1,tz+.118),(tx+a1,y0,tz+.118)],'negative')

# Hinged film gate and frame pitch on the 65 mm leader. The sprung guides
# touch the strip and leave its lit frames exposed between the rewinds.
for k in range(23):
    x=tx-.362+k*.032
    box(furniture,x,x+.026,fy+1.143,fy+1.144,tz+.065,tz+.109,'frame')
    for z in (tz+.059,tz+.112):
        box(furniture,x,x+.008,fy+1.144,fy+1.145,z,z+.003,'perf')
for x in (tx-.412,tx+.412):
    for z in (tz+.04,tz+.128):
        tube(furniture,(x,fy+1.145,z),(x,fy+1.173,z),.027,.027,'gold',12)
    tube(furniture,(x,fy+1.190,tz+.025),(x,fy+1.190,tz+.145),.018,.018,'wire',10)
mx,my,mz=site['monitor']['position'];w,h=site['monitor']['size']
box(furniture,mx-w/2-.027,mx+w/2+.027,my-h/2-.038,my+h/2+.028,mz-.069,mz-.006,'ink')
box(furniture,mx-.044,mx+.044,fy+1.015,my-h/2,mz-.10,mz-.04,'sill')
box(furniture,mx-.23,mx+.23,fy+1.01,fy+1.035,mz-.103,mz+.13,'shade')

def satin_finish(mesh,material):
    """One tile covers 32 cm of bead-blasted, brushed exterior metal."""
    uv=mesh.uv_layers.new(name='Satin mill direction')
    for poly in mesh.polygons:
        n=poly.normal
        for loop in poly.loop_indices:
            v=mesh.vertices[mesh.loops[loop].vertex_index].co
            u,w=(v.x,v.y) if abs(n.z)>.65 else ((v.x,v.z) if abs(n.y)>abs(n.x) else (v.y,v.z))
            uv.data[loop].uv=(u/.32,w/.32)
    rng=random.Random(274)
    img=bpy.data.images.new('Satin zinc | measured roughness',width=96,height=96,alpha=False)
    img.colorspace_settings.name='Non-Color'
    values=[]
    for j in range(96):
        band=rng.uniform(-.038,.038)
        for i in range(96):
            r=.385+band+.027*math.cos(math.tau*(i/96+3*j/96))+rng.uniform(-.025,.025)
            values.extend((r,r,r,1))
    img.pixels.foreach_set(values)
    img.pack()
    tex=material.node_tree.nodes.new('ShaderNodeTexImage')
    tex.image=img
    material.node_tree.links.new(tex.outputs['Color'],material.node_tree.nodes['Principled BSDF'].inputs['Roughness'])

# Thin clear glazing, satin folded metal and self-lit fixtures each retain a single draw.
for part,name,r,m,alpha in [(shell,'Cinema_FilmWing',.39,.46,1),
        (furniture,'Cinema_RewindFurniture',.52,.13,1),(windows,'Cinema_LanternGlass',.17,.31,.26),
        (lamps,'Cinema_LanternLight',.31,.10,1)]:
    ob=part.object(name); material=mat.copy();material.name=name
    bsdf=material.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Roughness'].default_value=r;bsdf.inputs['Metallic'].default_value=m
    if alpha<1:
        bsdf.inputs['Alpha'].default_value=alpha;material.surface_render_method='DITHERED'
    if name=="Cinema_FilmWing":satin_finish(ob.data,material)
    ob.data.materials[0]=material
ob['reference']=save_reference('04')
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(root/'asset-src/authored/cinema/Film winding rooms.blend'))
bpy.ops.export_scene.gltf(filepath=sys.argv[sys.argv.index('--')+1],export_format='GLB',
                          export_yup=True,export_materials='EXPORT',export_extras=True)

# The native master and detailed export above keep the individually gathered fixtures.
for item in list(bpy.context.scene.objects):
    bpy.data.objects.remove(item,do_unlink=True)
far_shell.object("Cinema_FilmWing");far_glass.object("Cinema_LanternGlass");far_lamps.object("Cinema_LanternLight")
bpy.ops.export_scene.gltf(filepath=str(Path(sys.argv[sys.argv.index('--')+1]).with_name('film-wing-orbit.glb')),
                          export_format='GLB',export_yup=True,export_materials='EXPORT')
