"""Build the After Hours twin-reel projector in metres in a blank Blender scene."""
import bpy, math, sys
from pathlib import Path
from mathutils import Vector

bpy.ops.wm.read_factory_settings(use_empty=True)
output = Path(__file__).resolve().parents[2]/"public/models/islands/cinema-projector.glb"
sys.path.insert(0, str(Path(__file__).resolve().parent))
from cinema_mesh import Part, coord, rounded_case, tube
def reel():
    p=Part();rad=.203
    for side in [-1,1]:
        x=side*.041
        def ring(a,r,d):return (x+side*d,r*math.cos(a),r*math.sin(a))
        for j in range(36):
            a,b=math.tau*j/36,math.tau*(j+1)/36
            for r,s,d,e,tone in [(rad,rad,0,.008,"brass"),(rad,rad-.024,.008,.008,"bone"),(rad-.024,rad-.024,.008,0,"iron")]:
                pts=[ring(a,r,d),ring(b,r,d),ring(b,s,e),ring(a,s,e)]
                p.face(pts if side>0 else list(reversed(pts)),tone)
        for j in range(6):
            a=math.tau*j/6
            pts=[ring(a-.33,.024,.006),ring(a-.10,.19,.006),ring(a+.10,.19,.006),ring(a+.33,.024,.006)]
            p.face(pts if side>0 else list(reversed(pts)),"coral")
    tube(p,(-.041,0,0),(.041,0,0),.116,.116,"film",30)
    tube(p,(-.055,0,0),(.055,0,0),.027,.027,"brass")
    return p
p=Part()
rounded_case(p,[(0,.48,.375,.067),(.045,.48,.375,.067),(.09,.45,.35,.05)],"iron")
rounded_case(p,[(.09,.385,.305,.05),(.18,.41,.32,.06),(.90,.39,.30,.07),(.96,.415,.32,.07)],"teal")
rounded_case(p,[(.96,.426,.33,.05),(.985,.426,.33,.05),(1.005,.40,.31,.055)],"bone")
rounded_case(p,[(1.005,.16,.23,.04),(1.1,.19,.22,.035),(1.17,.19,.22,.035)],"iron")
rounded_case(p,[(1.17,.202,.275,.045),(1.22,.234,.32,.065),(1.51,.234,.32,.065),(1.59,.196,.29,.047)],"teal")
rounded_case(p,[(1.32,.236,.322,.055),(1.334,.236,.322,.055)],"bone")
for i in range(8):
    y=1.24+i*.035
    tube(p,(-.231,y,.07),(-.231,y,.236),.005,.005,"iron",6)
for z in [-.27,.27]:
    tube(p,(.034,1.48,z*.32),(.034,1.735,z),.025,.015,"brass")
    reel().object("Cinema_Reel_"+("Supply" if z>0 else "Takeup"),(.084,1.74,z))
for z in [-.27,.27]:
    tube(p,(.084,1.74,z),(.084,1.31,z*.4),.0025,.0025,"film",5)
# Barrel and compound lens face the same direction as the light beam.
tube(p,(0,1.44,-.275),(0,1.44,-.39),.084,.077,"iron",22)
tube(p,(0,1.44,-.388),(0,1.44,-.455),.079,.089,"brass",22)
tube(p,(0,1.44,-.455),(0,1.44,-.458),.072,.071,"glass",22)
for y in [.30,.65]:
    tube(p,(-.20,y,.313),(.20,y,.313),.012,.012,"edge")
# The operator stands on the reel side. Stamp a service panel, the cooling
# louvers, a focusing wheel and the two-position feed control into this side.
def plate(x, y, z, height, width, tone):
    p.face([(x,y-height/2,z-width/2),(x,y+height/2,z-width/2),
            (x,y+height/2,z+width/2),(x,y-height/2,z+width/2)],tone)
plate(.235,1.416,.067,.112,.31,"iron")
for j in range(7):
    z=-.061+j*.041
    tube(p,(.228,1.374,z),(.246,1.457,z+.021),.009,.009,"edge",6)
for y,z,r in [(1.261,-.16,.046),(1.48,-.19,.033)]:
    tube(p,(.225,y,z),(.271,y,z),r,r,"brass",18)
    tube(p,(.271,y,z),(.274,y,z),r*.64,r*.64,"iron",16)
    tube(p,(.278,y-r*.51,z-r*.21),(.278,y+r*.52,z+r*.21),.003,.003,"bone",5)
plate(.237,1.25,.089,.066,.173,"brass")
for z in [.020,.045,.055,.091,.123,.137,.152]:
    plate(.239,1.25,z,.025,.006,"iron")
# Recessed access door, hand latch and punched vents on the cabinet.
plate(.405,.548,0,.616,.437,"iron")
plate(.407,.55,0,.597,.425,"teal")
for j in range(5):
    plate(.409,.34+j*.031,.017,.011,.281,"iron")
tube(p,(.409,.662,.135),(.437,.662,.135),.017,.017,"brass")
tube(p,(.437,.662,.135),(.437,.725,.135),.011,.011,"bone")
for z in [-.187,.187]:
    for y in [.28,.818]:
        tube(p,(.408,y,z),(.411,y,z),.01,.009,"iron",8)
# Hand-cranked feed. The radially offset oak peg shares the same axle as
# its counterweight; the operator's wrist follows the peg, not the rim.
crank=Part()
tube(crank,(0,0,0),(.085,0,0),.033,.031,"brass",12)
tube(crank,(.067,-.055,0),(.067,.084,0),.024,.019,"teal",8)
tube(crank,(.064,.084,0),(.127,.084,0),.016,.021,"bone",9)
tube(crank,(.067,-.061,0),(.080,-.061,0),.033,.030,"brass",9)
# Keep the axle origin on its own node. Meshopt centers the quantized
# casting at its bounding box, which is offset from the shaft.
axle=bpy.data.objects.new("Cinema_FeedCrank",None)
bpy.context.scene.collection.objects.link(axle)
axle.location=coord((.233,1.26,.104))
crank.object("Cinema_FeedCrankCasting").parent=axle
p.object("Cinema_Projector")
bpy.ops.export_scene.gltf(filepath=str(output),export_format='GLB',export_yup=True,export_materials='EXPORT')
