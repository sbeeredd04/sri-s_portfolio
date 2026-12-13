"""Folded zinc roof, cedar soffit, and glazed survey room on the surveyed foundation."""
from mathutils import Vector
import bpy

def build(root, frame, drying, masonry, Carpentry, uv, iron):
    # Ridge runs parallel to the shore. Joists continue the two existing header
    # beams over the granite piers. The public stair and left porch remain open.
    def height(z):
        return 3.27 - abs(z+.27)*.355
    for i in range(9):
        x=-2.68+i*.67
        for z in (-1.8,1.84):
            frame.plank((x,height(z)-.095,z),(x,3.175,-.27),.103,.155,across=(1,0,0),bevel=.008)
    frame.plank((-2.81,3.12,-.27),(2.81,3.12,-.27),.13,.18,across=(0,0,1))
    for z in (-1.80,1.84):
        frame.plank((-3.02,height(z)-.072,z),(3.02,height(z)-.072,z),.095,.15,across=(0,0,1))
    # The soffit is boarded across the rafters with real edge joints.
    for end in (-1.82,1.86):
        for i in range(8):
            z0=-.27+(end+.27)*i/8
            z1=-.27+(end+.27)*(i+1)/8
            z=(z0+z1)/2
            frame.plank((-3.01,height(z)-.037,z),(3.01,height(z)-.037,z),
                abs(z1-z0)*1.046,.045,across=(0,(height(z1)-height(z0))/(z1-z0),1),
                tone=(.91,.80,.65),bevel=.002)
    # Each sheet has a standing seam along its downhill edge and a folded drip.
    metal=Carpentry()
    zinc=bpy.data.materials.new("Survey lodge | folded zinc")
    zinc.use_nodes=True
    bsdf=zinc.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value=(.16,.20,.225,1)
    bsdf.inputs["Roughness"].default_value=.47
    bsdf.inputs["Metallic"].default_value=.67
    for z in (-1.86,1.90):
        for i in range(13):
            a=-3.02+i*6.04/13
            b=a+6.04/13
            # Folded seam, trough and next seam on the same physical sheet.
            section=[(a,.036),(a+.009,.047),(a+.018,.008),(b-.010,.008),(b,.036)]
            for (x0,h0),(x1,h1) in zip(section,section[1:]):
                pts=[(x0,3.27+h0,-.27),(x1,3.27+h1,-.27),
                     (x1,height(z)+h1,z),(x0,height(z)+h0,z)]
                if z>0: pts.reverse()
                metal.face([Vector(p) for p in pts],[uv(0,0)]*4,(1,1,1))
            metal.face([Vector(p) for p in [(a,height(z)+.013,z),(b,height(z)+.013,z),
                        (b,height(z)-.041,z),(a,height(z)-.041,z)]],[uv(0,0)]*4,(1,1,1))
    metal.plank((-3.03,3.314,-.27),(3.03,3.314,-.27),.104,.031,across=(0,0,1),bevel=.004)
    # The front eave empties into a folded zinc channel. At the right corner a
    # return feeds the downspout on the outer face of the stone foundation.
    eave=height(1.90)-.034
    gutter=[(1.875,.019),(1.882,-.080),(1.989,-.072),(2.006,.016)]
    for (z,h),(zz,hh) in zip(gutter,gutter[1:]):
        metal.face([Vector((-3.01,eave+h,z)),Vector((3.01,eave+h-.021,z)),
                    Vector((3.01,eave+hh-.021,zz)),Vector((-3.01,eave+hh,zz))],
                   [uv(0,0)]*4,(1,1,1))
    for a,b in [((2.78,eave-.077,1.94),(2.78,eave-.23,1.94)),
                ((2.78,eave-.23,1.94),(2.78,eave-.48,1.48)),
                ((2.78,eave-.48,1.48),(2.78,-.33,1.48)),
                ((2.78,-.33,1.48),(2.78,-.40,1.64))]:
        metal.pin(a,b,.044,iron,10)
    for y in (.25,1.41):
        metal.pin((2.78,y-.020,1.48),(2.78,y+.020,1.48),.049,iron,10)

    # The east bay is the observation window. Sills align with the masonry and
    # the north return finishes on the timber corner post.
    pane=Carpentry()
    for a,b in [((.66,1.28),(1.58,1.28)),((1.58,1.28),(2.51,1.28)),
                ((2.53,1.25),(2.53,0)),((2.53,0),(2.53,-1.23))]:
        x,z=a;xx,zz=b
        for h in (.919,2.30):
            frame.plank((x,h,z),(xx,h,zz),.085,.070,tone=(.63,.57,.48),bevel=.005)
        frame.plank((x,.92,z),(x,2.29,z),.051,.074,tone=(.77,.70,.59),bevel=.004)
        pane.face([Vector(p) for p in [(x,.92,z),(xx,.92,zz),(xx,2.27,zz),(x,2.27,z)]],
                  [uv(0,0)]*4,(1,1,1))
    for i in range(4):
        x=-.85+i*.625
        pane.face([Vector(p) for p in [(x,1.347,-1.393),(x+.625,1.347,-1.393),
                   (x+.625,2.274,-1.393),(x,2.274,-1.393)]],[uv(0,0)]*4,(1,1,1))
    from lodge_drying_room import build as build_drying_room
    build_drying_room(drying,masonry,metal,pane,uv,iron)
    metal.export("Lodge_StandingSeamRoof",zinc,root)
    glass=bpy.data.materials.new("Survey lodge | observation glazing")
    glass.use_nodes=True
    bsdf=glass.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value=(.30,.47,.47,1)
    bsdf.inputs["Alpha"].default_value=.25
    bsdf.inputs["Metallic"].default_value=.22
    bsdf.inputs["Roughness"].default_value=.12
    glass.surface_render_method="DITHERED"
    pane.export("Lodge_ObservationWindow",glass,root)
