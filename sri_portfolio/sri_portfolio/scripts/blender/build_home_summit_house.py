"""The summit print porch and domestic studio, authored at the real house datum."""
import bpy, math, sys, json
from pathlib import Path
from mathutils import Vector
sys.path.insert(0, str(Path(__file__).parent))
from build_home_architecture import Mesh, B, F, R, E, PALETTE, palette_material, folded_plate

bpy.ops.wm.read_factory_settings(use_empty=True)
origin=json.loads((Path(__file__).parents[2]/'app/lib/home-circulation.json').read_text())['origin']
root=E('Summit_PrintHouse',None,origin)
PALETTE.update(cobalt='23466A',slateBlue='416580',slateShade='395B74',irisBlue='486F88',eave='263B4D',
               copper='BC825A',fold='89604F',aged='6B8174',honey='DCAB71',teak='8F5C49',grain='704C42',
               paper='F3E4C8',printSky='91B1AE',printWater='547E88',printHill='364D65',printShade='24384C',
               printRust='B86F56',ink='253B48',bulb='FFCE88',opal='BFE5D2',bookBlue='425B74',plum='8E5266',
               bones='C6AA8C',leather='724F43',boots='493C3C',overalls='29495A',turnup='466474',
               shirt='BB6A54',shirtDark='934F48',skin='B67C60',skinShade='99674E',blush='9E6255',
               curls='352C30',locks='493A38',cap='DDB56E',capShade='B18C58',eye='37383C',scarf='79A5A3')
cast=palette_material('Worn stained timber and cobalt enamel',.74)
warm=palette_material('Amber transom and opal practical lamps',.45,0,1,.62)
work=palette_material('Cotton paper and photographic ink',.91)
porch,light,room,bed=Mesh(),Mesh(),Mesh(),Mesh()

def ret(m,p,s,tone,bevel=.012):
    m.bevel_box((p[0],-p[2],p[1]),(s[0],s[2],s[1]),bevel,tone)
def line(m,pts,r,tone,s=8):
    for a,b in zip(pts,pts[1:]):R(m,a,b,r,tone,s)
def panel(m,p,coords,tone):
    F(m,[p(x,y) for x,y in coords],tone)
def sheet(m,P,style):
    """Composed relief print: sky, coast, bridge or boat, left in a deckle margin."""
    def patch(pts,t):
        F(m,[P(u,v,.0015*(1+patch.layer)) for u,v in pts],t)
        patch.layer+=1
    patch.layer=0
    patch([(-.5,-.48),(-.47,-.5),(.5,-.49),(.49,.49),(-.5,.5)],'paper')
    patch([(-.435,-.38),(.435,-.38),(.435,.43),(-.435,.43)],'printSky')
    patch([(-.435,-.04),(-.30,.015),(-.10,.115),(.04,.05),(.24,.15),(.435,.06),(.435,-.29),(-.435,-.29)],'printHill')
    patch([(-.435,-.12),(-.29,-.075),(-.17,-.04),(.02,-.12),(.22,-.035),(.435,-.09),(.435,-.38),(-.435,-.38)],'printWater')
    if style%2:
        patch([(-.29,-.04),(-.27,.31),(-.24,.31),(-.23,-.05)],'printRust')
        patch([(.22,-.08),(.23,.21),(.26,.21),(.27,-.10)],'printRust')
        patch([(-.435,.05),(.435,-.06),(.435,-.086),(-.435,.021)],'printShade')
        for u,v in [(-.43,.17),(-.27,.29),(-.12,.14),(.03,.09),(.13,.105),(.24,.20),(.435,.04)]:
            if u>-.43:
                patch([(a,b),(u,v),(u,v-.011),(a,b-.011)],'printShade')
            a,b=u,v
    else:
        patch([(-.22,-.14),(.18,-.14),(.11,-.24),(-.15,-.24)],'printShade')
        patch([(-.029,.25),(-.02,-.10),(-.17,-.10)],'paper')
        patch([(-.003,.17),(.12,-.10),(-.008,-.10)],'printRust')
    for u,v,w in [(-.32,-.24,.12),(.08,-.29,.17),(.24,-.18,.10),(-.21,-.34,.15)]:
        patch([(u,v),(u+w,v+.013),(u+w*.72,v-.005),(u+.01,v-.008)],'printSky')
def roof_panel(mesh,perimeter,thick,upper,edge):
    top=[(x,y,z) for x,y,z in perimeter]
    underside=[(x,y-thick,z) for x,y,z in top]
    F(mesh,top,upper);F(mesh,list(reversed(underside)),'teak')
    for i,a in enumerate(top):
        j=(i+1)%len(top);F(mesh,[a,top[j],underside[j],underside[i]],edge)

# A chamfered copper rain hood branches around the domestic print bench.
# The exterior path meets the original threshold. All uprights sit to its sides.
xs=[-.48,-.15,.58,1.35,2.12,2.89,3.67,4.44,5.01]
rim=[-7.22,-7.50,-7.88,-8.03,-8.09,-8.05,-7.96,-7.74,-7.35]
for i in range(len(xs)-1):
    a,b=xs[i:i+2];za,zb=rim[i:i+2]
    roof_panel(porch,[(a,3.06,-6.47),(b,3.06,-6.47),(b,2.84,zb),(a,2.84,za)],.102,'aged','copper')
    for j in range(4):
        u,v=(j+.08)/4,(j+.93)/4
        F(porch,[(a+(b-a)*u,2.949,-6.50),(a+(b-a)*v,2.949,-6.50),
                 (a+(b-a)*v,2.729,za+(zb-za)*v+.025),(a+(b-a)*u,2.729,za+(zb-za)*u+.025)],
          ('teak','grain','teak','fold')[j])
    R(porch,(a,2.80,za-.021),(b,2.80,zb-.021),.029,'honey',8)
    R(porch,(a,3.07,-6.49),(a,2.85,za),.021,'fold',7)
for x,z in [(-.25,-7.44),(4.77,-7.47)]:
    line(porch,[(x,1.89,-6.55),(x,2.12,-6.67),(x,2.53,-6.94),(x,2.75,z)],.072,'fold')
    line(porch,[(x,2.26,-6.55),(x,2.49,-6.73),(x,2.71,z)],.043,'honey')
    ret(porch,(x,2.09,-6.586),(.19,.61,.065),'cobalt')

# Cobalt-shingle wings and mitred, rounded front door. Individual scarfed ends,
# imbricated courses, and deliberate quiet areas establish scale at the doorstep.
for x0,x1 in [(-.49,1.36),(2.64,4.94)]:
    for j in range(12):
        lo=.14+j*.207;hi=lo+.216
        x=x0-(j%2)*.21
        while x<x1:
            a,b=max(x,x0)+.006,min(x+.43,x1)-.006
            if b>a+.017:
                tone=['slateBlue','cobalt','irisBlue','slateBlue','slateShade'][(j+int((x-x0)*13))%5]
                F(porch,[(a,hi,-6.586),(b,hi,-6.586),(b,lo+.03,-6.636),(b-.018,lo,-6.639),
                         (a+.016,lo,-6.640),(a,lo+.022,-6.636)],tone)
            x+=.43
    ret(porch,((x0+x1)/2,.07,-6.61),(x1-x0,.12,.12),'fold')
for x in (1.354,2.646):
    ret(porch,(x,1.34,-6.553),(.11,2.67,.21),'copper',.022)
for x in (1.414,2.586):
    ret(porch,(x,1.32,-6.405),(.061,2.63,.15),'grain')
ret(porch,(2,1.33,-6.352),(1.13,2.625,.048),'cobalt',.014)
for j in range(7):
    x=1.468+j*.152
    ret(porch,(x,.75,-6.386),(.135,1.37,.027),['slateBlue','cobalt','slateShade'][j%3],.007)
# Stained leadlight with a stylized three-layer coastal silhouette at hand height.
for i in range(7):
    x=1.492+i*.144
    lo=1.60+.27*math.sin((i+.7)*.68)
    for low,high,t in [(1.55,lo if lo>1.57 else 1.57,'printHill'),(max(1.57,lo),2.13+.18*math.sin(i*.7),'scarf'),
                     (2.13+.18*math.sin(i*.7),2.49,'bulb')]:
        if high<=low:continue
        polar=light if t=='bulb' else porch
        F(polar,[(x,low+.013,-6.38),(x+.135,low+.013,-6.38),(x+.135,high-.009,-6.38),(x,high-.009,-6.38)],t)
for y in [1.5,2.52]:ret(porch,(2,y,-6.405),(1.065,.042,.047),'honey')
for x in (1.46,2.54):ret(porch,(x,2.01,-6.405),(.04,1.05,.05),'fold')
ret(porch,(2.435,1.1,-6.395),(.083,.35,.035),'copper')
line(porch,[(2.435,1.00,-6.405),(2.435,1.013,-6.474),(2.435,1.225,-6.474),(2.435,1.245,-6.405)],.016,'honey')
# Brass-rimmed enamel address cartouche, cast letters facing the arriving eye.
ret(porch,(.72,1.52,-6.661),(.84,.43,.062),'copper',.038)
ret(porch,(.72,1.52,-6.702),(.78,.372,.027),'ink',.034)
letters={'S':[(.9,1),(.22,1),(0,.84),(.06,.62),(.79,.47),(.93,.31),(.83,.10),(.6,.02),(0,.03)],
         'R':[(0,0),(0,1),(.60,1),(.87,.88),(.86,.64),(.62,.52),(.01,.52),(.44,.51),(.96,0)],
         'I':[(.18,1),(.82,1),(.5,1),(.5,0),(.18,0),(.82,0)]}
for i,c in enumerate('SRI'):
    line(porch,[(1.015-i*.208-u*.135,1.416+v*.208,-6.725) for u,v in letters[c]],.012,'paper',7)
# At the upper workroom bay a copper-clad, canted oriel opens around the
# existing operable glazing. Faceted spandrels and canopy shed rain.
edges=[(.49,-6.42),(1.12,-6.99),(3.67,-6.99),(4.30,-6.42)]
for (a,za),(b,zb) in zip(edges,edges[1:]):
    for y1,y2,dep,t in [(4.28,4.49,.04,'copper'),(4.49,4.81,.07,'cobalt'),(4.81,4.88,.1,'honey'),(6.13,6.29,.12,'cobalt')]:
        F(porch,[(a,y1,za-dep),(b,y1,zb-dep),(b,y2,zb-dep-.025),(a,y2,za-dep-.025)],t)
    roof_panel(porch,[(a,6.40,-6.34),(b,6.40,-6.34),(b,6.30,zb-.19),(a,6.30,za-.19)],.065,'aged','fold')
    for t in (0,.5,1):
        x=a+(b-a)*t;z=za+(zb-za)*t
        ret(porch,(x,5.525,z),(.047,1.32,.06),'fold')
    R(porch,(a,5.90,za-.018),(b,5.90,zb-.018),.02,'copper')
    F(light,[(a,5.94,za+.009),(b,5.94,zb+.009),(b,6.11,zb+.009),(a,6.11,za+.009)],'opal')
for x in (-.09,4.44):
    ret(porch,(x,2.23,-6.69),(.14,.27,.12),'fold')
    ret(light,(x,2.25,-6.761),(.103,.199,.055),'bulb')

# A round-ended oak print shelf fits between the desk and the west end of the
# bay. The drying rail is hung on the existing south window mullions, beyond
# the upstairs library passage. Offset papers leave the main view down-bay.
for x in (-5.91,-4.39):
    for z in (.59,1.14):
        R(room,(x,.015+3.6,z),(x+(x+5.15)*.047,4.41,z),.038,'grain',8)
ret(room,(-5.15,4.43,.86),(1.83,.09,.77),'teak',.041)
for x in (-5.68,-4.89):
    ret(room,(x,4.30,.86),(.75,.18,.63),'grain')
    ret(room,(x,4.30,.513),(.72,.135,.064),'teak')
    R(room,(x-.111,4.315,.477),(x+.111,4.315,.477),.014,'honey',8)
# A clamshell print box has its lid propped open over the archived proofs.
for j in range(6):
    ret(room,(-5.37,4.49+j*.008,.83),(.65,.008,.46),'paper',.005)
sheet(room,lambda u,v,d:(-5.37-u*.56,4.539+d,.83-v*.38),1)
line(room,[(-4.54,4.48,1.03),(-4.54,4.83,1.05),(-4.69,5.01,.99),(-4.88,5.02,.95)],.014,'copper')
ret(room,(-4.54,4.49,1.03),(.23,.028,.19),'aged')
for i in range(14):
    a,b=i*math.tau/14,(i+1)*math.tau/14
    F(room,[(-4.88+.042*math.cos(a),5.03,.95+.042*math.sin(a)),(-4.88+.042*math.cos(b),5.03,.95+.042*math.sin(b)),
            (-4.88+.13*math.cos(b),4.91,.95+.13*math.sin(b)),(-4.88+.13*math.cos(a),4.91,.95+.13*math.sin(a))],'cobalt')
# The floor lamp and potted philodendron occupy the adjacent two reservations.
# Recess the console on their far side; it retains its own independent legs.
room.vertices=[(x-1.03,y,z) for x,y,z in room.vertices]
for x in [-5.20,-3.61,-1.13,.40]:
    R(room,(x,5.85,2.984),(x,5.97,2.835),.021,'fold')
for x0,x1 in [(-5.22,-3.56),(-1.16,.44)]:
    R(room,(x0,5.96,2.828),(x1,5.96,2.828),.022,'copper')
    for i,(w,h,dy) in enumerate([(.54,.70,.09),(.66,.51,.14)]):
        x=x0+.38+i*.77;top=5.94-dy
        for offset in (-.16,.16):
            R(room,(x+offset,5.95,2.828),(x+offset,top-.025,2.815),.011,'grain')
            ret(room,(x+offset,top-.023,2.792),(.046,.072,.032),'honey',.007)
        sheet(room,lambda u,v,d:(x-w*u,top-h/2+h*v,2.817-.034*(.5-v)**2-d),i+(1 if x0< -4 else 0))
# Tucked indigo quilt with a folded hem, separate overhanging corners and
# a tide-line stitched into its face. The original sheets and pillows stay visible.
def quilt(x,z):
    dx=max(0,abs(x-1)-.95);dz=max(0,z+2.075)
    y=7.876-.73*dx-.70*dz+.014*math.sin(x*14+z*4)+.009*math.cos(z*18-x*2)
    return (x,y,z)
for j in range(17):
    for k in range(12):
        x=-.075+j*2.15/17;z=-3.56+k*1.55/12;w=2.15/17;d=1.55/12
        tone=('printWater' if k in (1,10) or k==5+round(2*math.sin(j*.35)) else 'bookBlue')
        F(bed,[quilt(x,z),quilt(x+w,z),quilt(x+w,z+d),quilt(x,z+d)],tone)
for x in [-.075,2.075]:
    line(bed,[quilt(x,-3.56+1.55*k/12) for k in range(13)],.012,'bones')

# The step projects a hand span past the bevel of the original concrete apron.
# Its inner two-thirds bear on solid concrete beneath both of the worker's feet.
ret(porch,(3.66,.041,-6.945),(1.43,.082,.73),'slateShade',.022)
ret(porch,(3.66,.055,-7.302),(1.36,.029,.034),'copper',.008)

skin=porch.object('House_CopperPrintPorch',cast,root)
surface=skin.data.uv_layers.new(name='MeasuredClapboard')
for face in skin.data.polygons:
    for i in face.loop_indices:
        x,mz,y=skin.data.vertices[skin.data.loops[i].vertex_index].co
        # Coordinates follow only the sloped western and eastern shingle wings.
        if 6.584<mz<6.644 and .13<=y<=2.66 and (x<1.35 or x>2.65):
            surface.data[i].uv=(3+x/1.68,y/1.68)
light.object('House_Leadlight',warm,root)
room.object('House_PrintArchive',work,root);bed.object('House_TideQuilt',work,root)
source = Path(__file__).resolve().parents[2] / 'asset-src/authored/home/summit-print-porch.blend'
source.parent.mkdir(parents=True, exist_ok=True)
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(source),compress=True)
bpy.ops.export_scene.gltf(filepath=sys.argv[-1],export_format='GLB',export_animations=False,export_extras=True,
                          export_yup=True,export_vertex_color='ACTIVE',export_normals=True)
