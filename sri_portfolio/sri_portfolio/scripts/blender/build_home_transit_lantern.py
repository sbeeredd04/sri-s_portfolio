"""Prismatic East Junction direction lamps. Authored in Home's surveyed metres."""
import bpy, json, math, sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).parent))
from build_home_architecture import Mesh, F, B, R, E, PALETTE, palette_material
from mathutils import Vector
site=json.loads((Path(__file__).parents[2]/'app/lib/home-transit-lantern-layout.json').read_text())
PALETTE.update(iron='273849',blued='344451',petrol='2B525D',nickel='B0A892',bronze='795244',
               copper='AC7654',walnut='584148',grout='343638',seaGlass='6DADA8',
               lensA='B24E62',lensB='5198A3',seamA='F49B68',seamB='AA91EA')
bpy.ops.wm.read_factory_settings(use_empty=True)
root=E('Home_TransitLantern',None,(0,0,0))
cast=palette_material('Salt worn castings',.53,.29)
optic=palette_material('Pressed signal glass',.25,.11,.87)
def lines(mesh,vertices,r,c,n=6):
    for a,b in zip(vertices,vertices[1:]):R(mesh,a,b,r,c,n)
def skin(m,rings,tones):
    for a,b in zip(rings,rings[1:]):
        for j,tone in enumerate(tones):
            k=(j+1)%len(tones)
            F(m,[a[j],b[j],b[k],a[k]],tone)
    F(m,list(reversed(rings[0])),tones[0]);F(m,rings[-1],tones[0])
def brackets(shell,curve,samples):
    # Separate folded bronze clasps hold each length against its old portal.
    for t in samples:
        a=curve(t,-.10,-.045);b=curve(t,.25,-.055)
        lines(shell,[a,b],.041,'bronze',6)
        for v in (a,b):
            n=curve(t+.001,0,0);q=curve(t-.001,0,0)
            d=(Vector(n)-Vector(q)).normalized()
            R(shell,tuple(Vector(v)-d*.044),tuple(Vector(v)+d*.044),.057,'nickel',8)
def optical_bank(shell,glass,curve,side,steps):
    # A channel comprises a concave metal casting, two copper lips, and
    # separate pressed lozenges. Their raised centres catch edge light.
    def span(t):return .10+.365*(math.sin(math.pi*t)**.76)
    cross=[(-.50,-.18),(-.59,-.09),(-.57,.01),(-.44,.07),(.42,.07),(.57,.015),(.60,-.065),(.46,-.18)]
    rings=[[curve(t,a*span(t),b) for a,b in cross] for t in [j/steps for j in range(steps+1)]]
    skin(shell,rings,['blued','bronze','copper','nickel','copper','bronze','blued','iron'])
    for i in range(steps):
        a=(i+.053)/steps;b=(i+.947)/steps;c=(a+b)/2
        # Lens is raked toward the passenger and bevelled at both ends.
        # The dark bedding remains between glass slips, including at the tips.
        strips=[]
        for t,factor,depth in ((a,.60,.113),(a+.12*(b-a),1,.162),(c,1,.182),(b-.12*(b-a),1,.162),(b,.60,.113)):
            width=span(t)*factor
            strips.append([curve(t,j*width,dd) for j,dd in [
                (-.445,.043),(-.446,.09),(-.29,depth*.84),(-.065,depth),(.065,depth),(.29,depth*.84),(.445,.09),(.444,.043)]])
        body='lensA' if side<0 else 'lensB'
        seam='seamA' if side<0 else 'seamB'
        skin(glass,strips,[body,body,body,seam,body,body,body,body])
    # An exposed filament returns through the opposite lip, beneath the
    # opal wall. Each tube is continuous across the insulating lead joints.
    for margin in [-.37,.37]:
        lines(glass,[curve(j/steps,margin*span(j/steps),.131) for j in range(steps+1)],
              .0145,'seamA' if side<0 else 'seamB',5)
    brackets(shell,curve,[.06,.32,.64,.94])
def ferry():
    from home_ferry_shelter import roof_y
    shell,glass=Mesh(),Mesh()
    ferry_site=site['ferry']
    cx,_,cz=ferry_site['center']
    inner,outer=ferry_site['lampOffsets']
    for side in (-1,1):
        def curve(t,u,d):
            x=cx+side*(outer+(inner-outer)*t)
            return (x,roof_y(ferry_site,x,cz)-.113+u*.26,cz+.027+d*.27)
        optical_bank(shell,glass,curve,side,7)
        for t in (.12,.50,.88):
            x,y,z=curve(t,0,-.1)
            R(shell,(x,y,cz-.054),(x,y,z+.010),.032,'blued',8)
    shell.object('Transit_WharfSocketwork',cast,root);glass.object('Transit_WharfPrisms',optic,root)
def east():
    shell,glass=Mesh(),Mesh()
    ox,oy,oz=site['east']['origin'];xx=site['east']['lintelX']
    def point(z,y,depth):return (ox+xx+depth,oy+y,oz+z)
    # Pair of visor blades fixed against the barn's existing east lintel:
    # the controls and all of its signal diagram remain below the opening.
    for side,span in [(-1,5.25),(1,5.14)]:
        def curve(t,u,d):
            z=side*(span-(span-.25)*t)
            y=4.89+.95*math.sin(t*math.pi*.91)+.44*t+u
            return point(z,y,.20+.43*math.sin(math.pi*t)+d)
        optical_bank(shell,glass,curve,side,12)
        # Triangulated cast brackets rise to the lintel. The leaves below
        # are real ribs with clear returns and drip holes; no false ceiling.
        for t in (.045,.25,.54,.80,.97):
            toe=curve(t,0,-.095);z=toe[2]-oz
            anchor=point(z,6.40,.015);knee=point(z,6.36,.14)
            lines(shell,[anchor,knee,toe],.059,'petrol',6)
            lines(shell,[point(z+.16*side,6.36,0),toe],.032,'copper',5)
            B(shell,anchor,(.16,.21,.29),'bronze')
        # Inner edge of each visor slopes back to the rise of the glazing,
        # a strip of dark violet under a silver-copper edge and an open slot.
        skin(shell,[[curve(t,u,d) for u,d in ((.09,-.045),(.18,-.11),(.28,-.34),(.24,-.37),(.11,-.12))]
                    for t in [j/12 for j in range(13)]],['nickel','petrol','bronze','blued','iron'])
    shell.object('Transit_BarnSocketwork',cast,root);glass.object('Transit_BarnPrisms',optic,root)
ferry();east()
bpy.ops.export_scene.gltf(filepath=sys.argv[-1],export_format='GLB',export_animations=False,export_extras=True,export_yup=True,export_vertex_color='ACTIVE',export_normals=True)
