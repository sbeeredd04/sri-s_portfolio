"""Hardware for the calibration hall's water landing, in Foundry metres."""
import json
import math
import sys
from pathlib import Path
import bpy

script=Path(__file__).resolve()
app=script.parents[2]
sys.path.insert(0,str(script.parent))
import build_made_studio as kit
from foundry_salt_garden import plant_salt_garden
site=json.loads((app/'app/lib/calibration-landing.json').read_text())
bpy.ops.wm.read_factory_settings(use_empty=True)
kit.PALETTE.update({'iron':'374843','rim':'63736A','bolt':'ADB2A5','rubber':'373E40',
                    'tread':'62635A','enamel':'E6DFCB','mark':'334C54','datum':'AF563B'})
root=kit.empty('CalibrationLandingHardware',units='metres')
metal,rubber,paint=kit.Mesh(),kit.Mesh(),kit.Mesh()
def pt(x,y,z):
    return (x,-z,y)
def box(m,x,y,z,w,h,d,t):
    m.box(pt(x,y,z),(w,d,h),t)
def turn(m,x,y,z,profile,tone,sides=20):
    rings=[[(x+r*math.cos(i*math.tau/sides),y+h,z+r*math.sin(i*math.tau/sides)) for i in range(sides)] for h,r in profile]
    for lower,upper in zip(rings,rings[1:]):
        for i in range(sides):
            j=(i+1)%sides
            m.face([pt(*p) for p in (lower[i],upper[i],upper[j],lower[j])],tone)
    m.face([pt(*p) for p in reversed(rings[-1])],tone)
low=site['low']
for x,z in site['bollards']:
    # A removable twin-bitt casting. The narrowed waists retain a mooring line.
    box(metal,x,low+.024,z,.70,.048,.35,'iron')
    box(metal,x,low+.051,z,.64,.016,.30,'rim')
    for dx in (-.164,.164):
        turn(metal,x+dx,low+.059,z,[(0,.110),(.034,.104),(.100,.077),(.208,.082),
              (.245,.106),(.255,.122),(.278,.125),(.294,.107),(.299,.087)],'iron',24)
    for dx in (-.283,.283):
        for dz in (-.112,.112):
            turn(metal,x+dx,low+.060,z+dz,[(0,.021),(.012,.021),(.023,.017)],'bolt',6)
# This metric staff faces the landing on a separate pile. Its zero crosses the
# actual mean-water plane. Alternating decimetres stay readable in reflected light.
sx,sz=site['staff']
turn(metal,sx,0,sz,[(-1.33,.084),(1.66,.084),(1.72,.067)],'iron',12)
box(paint,sx,.62,sz-.076,.21,1.90,.024,'enamel')
# Printed, metric half-metre labels. Rectangular strokes export with the
# enamel mesh so the values also appear in the low-cost browser material.
strokes = {
    'a': (0, .025, .023, .005), 'g': (0, 0, .023, .005),
    'd': (0, -.025, .023, .005), 'f': (-.010, .012, .005, .024),
    'e': (-.010, -.012, .005, .024), 'b': (.010, .012, .005, .024),
    'c': (.010, -.012, .005, .024),
}
glyphs = {'0': 'abcdef', '1': 'bc', '5': 'afgcd'}
for i in range(-3,16):
    h=i*.10
    major=i%5==0
    box(paint,sx-.060,h,sz-.092,.083 if major else .053,.013,.006,'datum' if major else 'mark')
    if major:
        cursor=sx+.005
        for char in format(i/10,'g'):
            if char=='.':
                box(paint,cursor+.003,h-.023,sz-.093,.006,.006,.006,'mark')
                cursor+=.012
                continue
            for stroke in glyphs[char]:
                dx,dy,w,height=strokes[stroke]
                box(paint,cursor+.012+dx,h+dy,sz-.093,w,height,.006,'mark')
            cursor+=.029
# Rubber fenders sit outside the low quay wall, with the flat seat and anchor
# straps against the stone. Concentric half-round extrusions take the boat's rub.
for x in site['fenders']:
    z=41.016
    levels=[(-.58,.075),(-.51,.118),(.50,.118),(.56,.081)]
    for (y,r),(yy,rr) in zip(levels,levels[1:]):
        for k in range(12):
            a,b=k*math.pi/12,(k+1)*math.pi/12
            def p(h,rad,angle):return pt(x+rad*math.cos(angle),h,z+rad*math.sin(angle))
            rubber.face([p(y,r,a),p(yy,rr,a),p(yy,rr,b),p(y,r,b)],'rubber')
    for y in (-.39,.385):
        box(metal,x,y,z-.008,.31,.075,.050,'rim')
        for dx in (-.13,.13):box(metal,x+dx,y,z+.022,.037,.037,.022,'bolt')
for m,name,rough,metallic in [(metal,'Landing_CastBittsAndSteelwork',.56,.44),
                              (rubber,'Landing_MouldedRubber',.82,.01),
                              (paint,'Landing_DatumStaff',.56,.16)]:
    m.object(name,kit.palette_material(name,rough,metallic),root)
# The east apron and campus meet across a tidal gap. Two steel girders bear
# against the slab soffit and land on plates, pads and masonry corbels.
bridge=site['bridge']
kit.PALETTE.update({'plateBlue':'637C83','flange':'84969A','bearingPlate':'BDC3B7',
                    'weatheredSteel':'8B745B','castSeat':'A6A193','neoprene':'303838'})
steel,pads=kit.Mesh(),kit.Mesh()
west,east=bridge['westBearing'],bridge['eastBearing']
span=east-west+.32
top=bridge['soffit']
bottom=top-bridge['girderDepth']
axes=[bridge['north']+bridge['girderInset'],bridge['south']-bridge['girderInset']]
for z in axes:
    middle=(west+east)*.5
    box(steel,middle,top-.015,z,span,.03,.205,'flange')
    box(steel,middle,bottom+.020,z,span,.040,.221,'flange')
    box(steel,middle,(top+bottom)*.5,z,span,top-bottom-.06,.027,'plateBlue')
    for j in range(8):
        station=west+(east-west)*j/7
        for face in [-1,1]:
            box(steel,station,(top+bottom)*.5,z+face*.053,.018,top-bottom-.07,.084,'flange')
    for x in [west,east]:
        box(steel,x,bottom-.019,z,.40,.038,.35,'bearingPlate')
        box(pads,x,bottom-.061,z,.32,.046,.27,'neoprene')
        box(steel,x,bottom-.100,z,.48,.031,.42,'weatheredSteel')
        # Corbels run into solid abutment stone behind each bearing.
        root_x=x+.12 if x==east else x-.14
        box(pads,root_x,bottom-.22,z,.66,.215,.49,'castSeat')
        box(pads,root_x+(.09 if x==east else -.09),bottom-.385,z,.48,.12,.45,'castSeat')
        for dx in [-.16,.16]:
            for dz in [-.145,.145]:
                turn(steel,x+dx,bottom,z+dz,[(-.092,.028),(-.068,.028)],'bolt',6)
for x in [west+.22,(west+east)/2,east-.22]:
    gap=axes[1]-axes[0]-.03
    box(steel,x,top-.135,sum(axes)/2,.030,.23,gap,'plateBlue')
    box(steel,x,top-.25,sum(axes)/2,.15,.025,gap,'flange')
# A fixed scale reads against a pointer carried by the sliding end of the
# southern girder. Their attachments remain independent across the rubber pad.
z=axes[1]
box(steel,east-.18,bottom-.035,z+.195,.47,.110,.014,'enamel')
box(steel,east+.023,bottom-.11,z+.16,.038,.16,.07,'flange')
for k in range(17):
    long_tick=k%4==0
    box(steel,east-.18+(k-8)*.023,bottom-.050 if long_tick else bottom-.060,z+.205,
        .008,.059 if long_tick else .037,.007,'mark')
box(steel,east-.18,bottom+.059,z+.105,.065,.097,.18,'datum')
steel.face([pt(x,y,z+.207) for x,y in [(east-.213,bottom+.075),(east-.147,bottom+.075),(east-.18,bottom+.004)]],'datum')
# Flush expansion seal and stainless nosings straddle the slab joint.
surface=top+bridge['slabThickness']
joint_x=bridge['east']-.014
joint_z=(bridge['north']+bridge['south'])*.5
joint_length=bridge['south']-bridge['north']-.10
box(pads,joint_x,surface+.001,joint_z,.047,.004,joint_length,'rubber')
for dx in [-.034,.034]:
    box(steel,joint_x+dx,surface+.003,joint_z,.018,.006,joint_length,'rim')
steel.object('Landing_BridgePlateGirders',kit.palette_material('Marine steel · bridge girders',.54,.52),root)
pads.object('Landing_BridgeBearingSeats',kit.palette_material('Bridge stone and neoprene',.82,.02),root)
plant_salt_garden(site['saltGarden'],surface,kit,root)
out=app/'asset-src/authored/calibration-landing/Foundry Water Landing.blend'
out.parent.mkdir(exist_ok=True,parents=True)
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(out),compress=True)
bpy.ops.export_scene.gltf(filepath=sys.argv[-1],export_format='GLB',export_yup=True,export_extras=True,export_vertex_color='ACTIVE')
