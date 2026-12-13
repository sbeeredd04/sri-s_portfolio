"""Foundry north street instrument fittings. Y up in station metres; +Z faces the visitor."""
from pathlib import Path
import bpy, json, math, sys
from mathutils import Vector
HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE))
from build_made_studio import Mesh,PALETTE,palette_material,empty
APP=HERE.parents[1]
raw,blend,art=map(Path,sys.argv[sys.argv.index('--')+1:])
jobs={r['id']:r['source_job'] for r in json.loads((APP/'asset-src/authored/world-improvements/jobs.json').read_text())}
bpy.ops.wm.read_factory_settings(use_empty=True)
PALETTE.update(bone='D9D7C7',chalk='EAE7D8',clay='CDBFA0',slate='39454E',deep='233A4C',blue='46687A',
               red='A65137',brass='B19B6D',gilt='D9BB76',steel='99A6A2',polish='CCD5CA',ink='283338',
               rubber='474D4E',mist='A5C6BC',linen='F3EBDC',amber='F9D48E',rose='B78D90',purple='9487AC')
paint=palette_material('Warm glazed ferroceramic',.51,.09)
metal=palette_material('Nickel, bronze and blackened steel',.36,.54)
soft=palette_material('Anodized stain and closed-cell foam',.85,.07)
light=palette_material('Opal task lighting',.31,.1,1,.38)
glass=palette_material('Specimen cover',.21,.1,.28)
root=empty('Foundry_InstrumentLine',None)
def pt(p):return (p[0],-p[2],p[1])
def box(m,x,y,z,w,h,d,t='bone',b=0):
    if b:m.bevel_box(pt((x,y,z)),(w,d,h),min(b,w*.42,h*.42,d*.42),t)
    else:m.box(pt((x,y,z)),(w,d,h),t)
def rod(m,a,b,r,t='brass',n=16):m.rod(pt(a),pt(b),r,t,n)
def face(m,pts,t):m.face([pt(p) for p in pts],t)
def profile(m,origin,axis,levels,t='slate',sides=26):
    axis=Vector(axis).normalized();o=Vector(origin)
    a=axis.cross(Vector((0,1,0)) if abs(axis.y)<.87 else Vector((1,0,0))).normalized();b=axis.cross(a)
    rings=[[o+axis*z+(a*math.cos(j*math.tau/sides)+b*math.sin(j*math.tau/sides))*r for j in range(sides)] for z,r in levels]
    for j,(lo,hi) in enumerate(zip(rings,rings[1:])):
        col=t[j%len(t)] if isinstance(t,list) else t
        for i in range(sides):face(m,[lo[i],lo[(i+1)%sides],hi[(i+1)%sides],hi[i]],col)
    face(m,list(reversed(rings[0])),t[0] if isinstance(t,list) else t);face(m,rings[-1],t[-1] if isinstance(t,list) else t)
def pipe(m,pts,r,t='steel',n=10):
    for a,b in zip(pts,pts[1:]):rod(m,a,b,r,t,n)
def stud(m,x,y,z,r=.012,axis=(0,0,1),t='brass'):
    d=Vector(axis).normalized();v=Vector((x,y,z));profile(m,v,d,[(0,r*.8),(.003,r),(.010,r),(.013,r*.83)],t,10)
def make(m,name,num,mat=paint,parent=root):
    o=m.object('Line_'+name,mat,parent);o['study']=num
    if num:o['source_job']=jobs[f'foundry-{num:02}']
    return o
def pivot(name,p):
    return empty('LineMotion_'+name,root,pt(p))
def bench(g,x,w):
    # Copper-edged top and replaceable rear transom plus flared feet fixed to grade.
    box(g,x,.826,.16,w,.083,.83,'clay',.032);box(g,x,.878,.16,w-.03,.025,.806,'bone',.010)
    box(g,x,.75,-.09,w-.22,.089,.20,'deep',.018)
    for a in (x-w*.39,x+w*.39):
        for z in (-.127,.445):
            box(g,a,.40,z,.073,.77,.083,'slate',.016);box(g,a,.03,z,.149,.045,.155,'steel',.012)
    box(g,x,.12,-.147,w-.21,.060,.05,'blue',.009)
def panel_back(g,x,z=-.20):
    for a in (-.38,.38):
        box(g,x+a,1.032,z-.08,.047,2.03,.061,'blue',.010)
        box(g,x+a,.018,z-.08,.114,.036,.142,'slate',.006)
    box(g,x,1.94,z-.049,.93,1.00,.060,'slate',.021)
    box(g,x,1.94,z-.007,.891,.957,.031,'clay',.011)
def art_mesh(num,x,y,z):
    # One complete original sheet, square UVs, face set in a 12 mm rebate.
    m=Mesh();half=.421
    face(m,[(x-half,y-half,z),(x+half,y-half,z),(x+half,y+half,z),(x-half,y+half,z)],'chalk')
    mat=bpy.data.materials.new('Full print '+str(num));mat.use_nodes=True
    tree=mat.node_tree;bs=tree.nodes.get('Principled BSDF');bs.inputs['Roughness'].default_value=.93
    node=tree.nodes.new('ShaderNodeTexImage');node.image=bpy.data.images.load(str(art/(str(num)+'.jpg')));node.image.pack()
    tree.links.new(node.outputs['Color'],bs.inputs['Base Color'])
    o=make(m,'Print'+str(num),num,mat);uv=o.data.uv_layers.new(name='Full bleed')
    for loop,coord in zip(uv.data,[(0,0),(1,0),(1,1),(0,1)]):loop.uv=coord
# Staggered portrait stands relate each printed proof to its own process.
chassis=Mesh()
for n,x,y,z in [(33,-.49,1.94,-.15),(34,2.70,1.92,-.23),(35,4.89,1.94,-.21),(36,-5.66,1.98,-.15)]:
    panel_back(chassis,x,z);art_mesh(n,x,y,z+.012)
for x,w in [(-.57,1.76),(-5.18,2.27)]:bench(chassis,x,w)
make(chassis,'StreetFurniture',0)
# Twin gate posts have a mechanical tripod on the left and a wholly separate
# 1.35 m step-free bypass to their right. Housing seam and foot bolts remain visible.
g=Mesh()
for x,w in [(5.89,.34),(7.04,.18)]:
    box(g,x,.044,.43,w+.14,.088,.70,'slate',.027)
    box(g,x,.497,.40,w,.90,.51,'bone',.056)
    box(g,x,.974,.40,w+.034,.090,.55,'deep',.029)
    box(g,x,1.031,.40,w-.012,.043,.45,'clay',.019)
    for dx in (-.10,.10):
        for z in (.16,.69):stud(g,x+dx,.091,z,.023,(0,1,0),'steel')
    for y in (.32,.42,.52):box(g,x,y,.662,w*.61,.018,.012,'slate')
make(g,'GatePedestals',9)
g=Mesh();axis=(.69,.56,.46)
profile(g,(0,0,0),axis,[(-.05,.11),(0,.12),(.11,.138),(.16,.098)],['steel','slate','brass'])
basis=Vector(axis).normalized();u=basis.cross(Vector((0,1,0))).normalized();vv=basis.cross(u)
for i in range(3):
    q=u*math.cos(i*math.tau/3)+vv*math.sin(i*math.tau/3)
    a=basis*.13+q*.065;b=basis*.28+q*.53
    rod(g,a,b,.026,'steel',12);profile(g,b,b-a,[(-.034,.031),(0,.028)],'brass')
make(g,'GateRotary',9,metal,pivot('Gate',(6.04,.82,.45)))
# Drum stack: individually cast project index leaves, brass raised tactile digits and hinges.
g=Mesh();leaves=Mesh()
box(g,4.42,.043,.055,1.47,.082,.68,'blue',.036);box(g,4.42,.412,.04,.19,.68,.22,'slate',.031)
box(g,4.42,.778,.033,1.51,.12,.56,'clay',.041)
for side in (-1,1):
    x=4.42+side*.72;box(g,x,1.03,.008,.096,.52,.41,'bone',.034)
rod(g,(3.68,1.13,.071),(5.15,1.13,.071),.027,'brass')
digits={'1':[(.2,.80),(.53,1),(.53,.08)],'2':[(.03,.81),(.22,.97),(.70,.97),(.91,.75),(.70,.50),(.08,.10),(.91,.10)],'3':[(.10,.94),(.83,.94),(.48,.58),(.84,.50),(.87,.20),(.64,.08),(.08,.13)],'4':[(.69,.05),(.69,.97),(.07,.38),(.91,.38)],'5':[(.88,.94),(.10,.94),(.10,.57),(.68,.57),(.86,.42),(.84,.17),(.60,.08),(.10,.16)],'6':[(.83,.91),(.55,.99),(.18,.73),(.06,.31),(.20,.10),(.63,.07),(.85,.28),(.79,.50),(.56,.60),(.10,.52)]}
for i in range(6):
    x=3.89+.21*i
    box(leaves,x,1.005,.205,.19,.30,.047,'chalk',.015)
    for off in [-.067,.067]:rod(g,(x+off-.015,1.157,.184),(x+off+.015,1.157,.184),.038,'brass',12)
    points=[(x+(a-.5)*.092,.951+b*.12,.235) for a,b in digits[str(i+1)]];pipe(leaves,points,.008,'deep',6)
    for dots in range(1+i%3):stud(leaves,x-.036+dots*.034,.908,.229,.006)
# Enclose the index drum below its front aperture. The latch pawl bears
# on a notched wheel; all six readable leaves hang in front of the housing.
for i in range(22):
    a=math.radians(45)+i*math.radians(255)/22
    b=a+math.radians(255)/22
    def cover(xx,t):return (xx,1.05+.237*math.cos(t),.018+.229*math.sin(t))
    face(g,[cover(3.73,a),cover(5.10,a),cover(5.10,b),cover(3.73,b)],'blue')
for i in range(16):
    a=i*math.tau/16
    b=a+.17
    face(g,[(5.16,1.13+.112*math.cos(a),.071+.112*math.sin(a)),
            (5.16,1.13+.134*math.cos(b),.071+.134*math.sin(b)),
            (5.19,1.13+.134*math.cos(b),.071+.134*math.sin(b)),
            (5.19,1.13+.112*math.cos(a),.071+.112*math.sin(a))],'brass')
profile(g,(5.13,1.13,.071),(1,0,0),[(0,.103),(.056,.114),(.065,.098)],'steel',28)
pipe(g,[(5.18,.86,.20),(5.18,1.01,.225),(5.18,1.11,.191)],.018,'brass')
make(g,'DirectorySpindle',10,metal);make(leaves,'DirectoryLeaves',10)
# Recessed running track and protective flush timber/pale ceramic bank.
g=Mesh();box(g,2.665,.073,.22,2.57,.123,.70,'clay',.032)
for z in [-.01,.45]:
    box(g,2.665,.15,z,2.57,.044,.059,'slate');box(g,2.665,.186,z,2.57,.044,.105,'steel',.012)
for i in range(13):
    for z in [-.085,.53]:stud(g,1.38+i*.196,.142,z,.020,(0,1,0),'brass')
make(g,'CarrierTrack',11,metal).location=pt((0,-.193,0))
g=Mesh();gl=Mesh();p=pivot('Carrier',(1.98,.006,.22))
for x in [-.43,.43]:
    for z in [-.219,.219]:profile(g,(x,.094,z),(0,0,1),[(-.035,.076),(-.021,.087),(.029,.087),(.04,.073)],['ink','steel','slate'],19)
box(g,0,.182,0,1.20,.16,.65,'bone',.060);box(g,0,.272,0,1.10,.056,.61,'slate',.021)
for x in [-.44,.44]:
    for z in [-.213,.213]:rod(g,(x,.302,z),(x,.56,z),.016,'brass')
box(gl,0,.431,0,.89,.26,.43,'mist',.027)
for i in range(3):profile(g,(-.24+i*.23,.30,0),(0,1,0),[(0,.070),(.065,.070),(.092,.046),(.162,.052),(.173,.04)],['slate','mist','clay'],12)
for x in (-.53,.53):box(g,x,.273,0,.094,.072,.46,'brass',.017)
make(g,'CarrierCase',11,paint,p);make(gl,'CarrierGlazing',11,glass,p)
# Display bogie with a real wheel flange fitted to the head of its rail.
g=Mesh()
for z in [-.02,.45]:
    for x in (3.14,3.49):profile(g,(x,.30,z),(0,0,1),[(-.063,.098),(-.043,.118),(.037,.108),(.052,.086)],['slate','steel','brass'],23)
    box(g,3.315,.443,z,.72,.13,.126,'bone',.046)
    for x in (3.14,3.49):rod(g,(x,.30,z-.085),(x,.30,z+.093),.035,'brass',14)
box(g,3.315,.502,.215,.67,.124,.60,'bone',.053)
box(g,3.315,.62,.215,.24,.15,.28,'slate',.021)
for x in [3.205,3.425]:
    profile(g,(x,.69,.21),(0,1,0),[(0,.045),(.015,.067),(.076,.062),(.088,.045)],'brass',16)
# Portal yoke straddles the two bogie rails. Its geared drum and drop hook
# are enclosed under the crossbeam, clear of the carrier's full stroke.
for zz in (-.042,.475):
    box(g,3.31,1.04,zz,.102,.85,.115,'blue',.017)
    box(g,3.31,.75,zz,.148,.16,.145,'bone',.020)
box(g,3.31,1.51,.215,.27,.137,.75,'blue',.026)
profile(g,(3.18,1.372,.215),(1,0,0),[(0,.116),(.036,.132),(.198,.112),(.219,.132),(.251,.113)],['brass','slate','steel'],22)
for xx in (3.24,3.36):rod(g,(xx,1.37,.32),(xx,.98,.32),.009,'ink',8)
pipe(g,[(3.24,.98,.32),(3.31,.93,.32),(3.36,.98,.32)],.014,'brass')
make(g,'GantryBogie',16).location=pt((0,-.193,0))
# Binocular head. Two ocular tubes tilt toward the operator, a concentric helical
# focus moves perpendicular to its cut-metal stage and a copper iris seats the objective.
g=Mesh();optics=Mesh();head=Mesh();index=Mesh()
x,z=.10,.24
box(g,x,.924,z,.47,.065,.46,'slate',.029);box(g,x,.97,z,.39,.041,.37,'bone',.020)
pipe(g,[(x-.17,.99,z-.10),(x-.17,1.26,z-.12),(x-.14,1.41,z-.055),(x,1.43,z+.006)],.045,'slate',12)
box(g,x+.033,1.016,z+.049,.21,.029,.23,'ink',.010)
axis=Vector((0,.94,-.34)).normalized()
profile(head,(x,1.24,z+.016),axis,[(-.077,.083),(-.029,.102),(.008,.111),(.091,.111),(.116,.082)],['brass','slate','bone','bone'])
for side in (-1,1):
    q=(x+side*.065,1.34,z+.027)
    profile(head,q,(side*.082,.82,.57),[(0,.053),(.052,.052),(.073,.044),(.130,.044),(.142,.061),(.174,.059),(.185,.047)],['steel','slate','bone','ink','slate','ink'],24)
    profile(optics,(q[0]+side*.014,q[1]+.151,q[2]+.104),(side*.082,.82,.57),[(0,.043),(.009,.039)],'purple',22)
for side in (-1,1):
    profile(g,(x+side*.122,1.30,z-.015),(side,0,0),[(0,.048),(.018,.059),(.031,.059),(.041,.043)],['slate','brass','ink'],20)
p=pivot('Focus',(x,1.246,z+.018))
profile(index,(0,0,0),(0,-1,0),[(0,.073),(.019,.092),(.047,.091),(.055,.074),(.081,.065),(.106,.050)],['steel','slate','gilt','brass','ink'],28)
for j in range(32):
    a=j*math.tau/32;rod(index,(.091*math.cos(a),-.020,.091*math.sin(a)),(.091*math.cos(a+.026),-.041,.091*math.sin(a+.026)),.0031,'steel',5)
profile(optics,(x,1.124,z+.018),(0,1,0),[(0,.046),(.012,.052)],'purple',20)
make(g,'OpticsStand',12,metal);make(head,'Binoculars',12);make(index,'Diopter',12,metal,p);make(optics,'EyeGlass',12,paint)
# Reversible orientation blocks, pinned substrate grid, spring fingers and floating feet.
g=Mesh();x,z=-.82,.37
for dx in (-.24,.24):
    for dz in (-.17,.17):profile(g,(x+dx,.89,z+dz),(0,1,0),[(0,.048),(.022,.049),(.035,.027),(.049,.033)],['slate','brass','steel'],14)
box(g,x,.974,z,.61,.078,.44,'bone',.030);box(g,x,1.025,z,.53,.034,.38,'slate',.014)
for i in range(7):
    for j in range(5):box(g,x-.205+i*.068,1.049,z-.133+j*.067,.063,.009,.060,'ink' if (i+j)%4 else 'blue',.002)
for dx in (-.244,.244):
    for dz in (-.138,.138):
        box(g,x+dx,1.066,z+dz,.09,.065,.088,'chalk',.013)
        stud(g,x+dx,1.100,z+dz,.014,(0,1,0),'brass')
    box(g,x+dx,1.042,z,.04,.018,.20,'brass',.006)
make(g,'ChipJig',13)
# Hinged sprung drafting lamp. Pivot shoulders, counterbalancing springs,
# finned rear heat sink and an opal lens are separate pieces at real thickness.
g=Mesh();em=Mesh();x,z=-4.58,.17
profile(g,(x,.891,z),(0,1,0),[(0,.182),(.030,.176),(.053,.130),(.070,.061)],['deep','bone','steel'],28)
a=Vector((x,.984,z));b=Vector((x-.15,1.34,z-.065));c=Vector((x+.065,1.57,z+.02));shade=c+Vector((.065,-.038,.075))
for side in (-.036,.036):
    off=Vector((0,0,side));rod(g,a+off,b+off,.019,'bone');rod(g,b+off,c+off,.016,'polish')
for i,pnt in enumerate([a,b,c]):
    profile(g,pnt+Vector((0,0,-.065)),(0,0,1),[(0,.044),(.026,.052),(.044,.048),(.105,.044),(.13,.032)],['brass','ink','bone','slate'],20)
for a1,b1 in [(a+.12*(b-a),b-.12*(b-a)),(b+.13*(c-b),c-.14*(c-b))]:
    delta=b1-a1;t=delta.normalized();cross=t.cross(Vector((0,0,1))).normalized()
    points=[a1+delta*(j/57)+Vector((0,0,.027*math.cos(j/57*math.tau*9)))+cross*.027*math.sin(j/57*math.tau*9) for j in range(58)]
    pipe(g,points,.0043,'brass',5)
aim=Vector((.19,-.70,.69)).normalized()
rod(g,c,shade,.029,'deep')
profile(g,shade,aim,[(0,.041),(.041,.071),(.076,.104),(.120,.134),(.137,.134)],['brass','slate','bone','gilt'])
profile(em,shade+aim*.137,aim,[(0,.117),(.007,.116)],'amber',30)
for i in range(10):
    ang=i*math.tau/10;off=Vector((math.cos(ang)*.053,math.sin(ang)*.032,math.sin(ang)*.032))
    rod(g,shade+aim*.021+off,shade+aim*.052+off,.004,'ink',5)
make(g,'LampPivot',14,metal);make(em,'TaskLens',14,light)
# Foam drawer is an open top lattice: each nest is cut entirely through
# its insert to a dark backing. Interleaved slides keep the tray supported at both stops.
g=Mesh();tray=Mesh();x,z=-5.78,.09
box(g,x,.626,z,.80,.024,.58,'deep',.008)
for s in (-1,1):
    box(g,x+s*.399,.729,z,.039,.234,.59,'steel',.012)
    box(g,x+s*.355,.707,z+.12,.032,.038,.56,'ink',.005)
p=pivot('Drawer',(x,.672,z+.18))
box(tray,0,.012,.03,.719,.021,.521,'slate',.008);box(tray,0,.084,.298,.765,.164,.042,'clay',.015)
for s in (-1,1):box(tray,s*.345,.071,.02,.024,.134,.51,'steel',.004)
box(tray,0,.055,.038,.67,.031,.45,'ink',.009)
cuts=[(-.32,-.266),(-.13,-.085),(.06,.10),(.245,.32)]
for a,b in cuts:box(tray,(a+b)*.5,.091,.035,b-a,.061,.438,'rubber',.005)
for a,b in [(-.266,-.13),(-.085,.06),(.10,.245)]:
    for zz in (-.15,.203):box(tray,(a+b)*.5,.091,zz,b-a,.061,.075,'rubber',.007)
for i,xx in enumerate([-.20,-.011,.174]):
    profile(tray,(xx,.103,-.063),(0,0,1),[(0,.032),(.029,.040),(.096,.039),(.16,.023),(.201,.029)],['steel','brass','bone','slate'],16)
for s in (-1,1):
    rod(tray,(s*.120,.080,.327),(s*.120,.082,.363),.012,'brass')
rod(tray,(-.12,.082,.363),(.12,.082,.363),.014,'brass')
make(g,'DrawerCase',15,metal);make(tray,'FoamDrawer',15,paint,p)
# The annex returns to the wall, leaving the original lower optics counter clear.
# 27. Broad empty graphite cantilever; structural brackets sit at the back only.
g=Mesh(); x=-7.72
box(g,x,.405,-.17,2.12,.81,.22,'clay',.041)
box(g,x,.037,-.16,2.22,.065,.35,'slate',.016)
box(g,x,.784,.23,2.27,.082,.99,'slate',.038)
box(g,x,.837,.23,2.31,.033,1.016,'steel',.013)
for xx in (x-.75,x+.75):
    box(g,xx,.660,-.043,.098,.23,.039,'polish',.012)
    pipe(g,[(xx,.560,-.016),(xx,.718,.265),(xx,.737,.523)],.025,'steel',9)
    box(g,xx,.738,.17,.073,.031,.74,'slate',.008)
    for yy in (.575,.695):stud(g,xx,yy,-.016,.018)
transfer=make(g,'Cantilever',27)
# Existing hall masonry begins at station z=-35.00. The cantilever backs
# against that line and stays on the shop side of the original north street.
transfer.location=pt((0,0,.75))
# 28. A flush crossing on the running track, with actual flangeways, tapered
# transitions and anti-slip composite bars. The specimen car stays on its own side.
g=Mesh(); x=.725
# The recessed running rails continue into the adjacent specimen track.
# Only the 15 mm flangeways remain open at the visitor crossing.
for zz in (-.01,.45):
    box(g,x,-.134,zz,1.32,.091,.076,'deep')
    box(g,x,-.061,zz,1.32,.114,.034,'steel')
    box(g,x,.001,zz,1.32,.026,.076,'polish',.003)
for lo,hi in [(-.17,-.056),(.043,.396),(.504,.61)]:
    box(g,x,-.019,(lo+hi)/2,1.32,.062,hi-lo,'rubber',.005)
for xx in (.19,1.14):
    for zz in (.095,.341):stud(g,xx,.009,zz,.011,(0,1,0),'steel')
# Fill the margin along the rail foundation to the cut edge in the paving.
for zz in (-.151,.591):box(g,2.60,.001,zz,2.74,.018,.035,'slate',.003)
make(g,'FlushTrackCrossing',28)
# 29. Counter stool at the lamp bench. Fixed lower column, resilient sole,
# upright upholstered back and a triangular, ribbed foot rest aimed into the bench.
g=Mesh();x,z=-4.63,1.006
profile(g,(x,0,z),(0,1,0),[(0,.188),(.015,.204),(.030,.202),(.042,.176),(.061,.088),(.078,.064)],['rubber','rubber','bone','steel','slate'])
profile(g,(x,.072,z),(0,1,0),[(0,.047),(.35,.048),(.391,.062),(.437,.057),(.481,.036)],['slate','steel','ink','brass'])
box(g,x,.589,z,.45,.081,.370,'bone',.031);box(g,x,.648,z,.417,.066,.349,'rubber',.030)
for dx in [-.147,.147]:pipe(g,[(x+dx,.58,z+.082),(x+dx,.623,z+.196),(x+dx,.79,z+.23)],.014,'brass')
box(g,x,.817,z+.229,.355,.143,.052,'slate',.021)
profile(g,(x,.257,z),(0,1,0),[(0,.061),(.045,.062),(.050,.053)],'steel')
for dx in [-.15,.15]:
    pipe(g,[(x,.268,z-.028),(x+dx,.255,z-.16),(x+dx,.251,z-.24)],.018,'steel')
box(g,x,.259,z-.226,.33,.025,.081,'slate',.010)
for k in range(9):box(g,x-.135+.034*k,.275,z-.224,.012,.008,.073,'steel',.002)
make(g,'StoolFootplate',29,metal)
# 30. The twin sliding doors receive the specimen lift. The moving door leaves
# park in pockets behind the load frame, away from the adjacent workstations.
g=Mesh();clear=Mesh();lit=Mesh();x,z=-2.73,-.22
box(g,x,.072,z,1.94,.144,.79,'deep',.042)
box(g,x,.156,z,1.42,.025,.62,'slate',.012)
box(g,x,1.1,z-.44,1.82,2.10,.075,'slate',.035)
for side in (-1,1):
    xx=x+side*.871;box(g,xx,1.18,z,.201,2.26,.70,'bone',.047)
    box(g,x+side*.671,1.11,z+.028,.038,1.90,.08,'steel',.010)
box(g,x,2.26,z,1.79,.217,.71,'clay',.042)
box(g,x,2.15,z+.322,1.48,.042,.063,'brass',.016)
for i in range(7):box(g,x-.60+.20*i,.258,z+.205,.047,.121,.07,'steel',.008)
box(g,x,.292,z-.05,1.22,.069,.58,'bone',.018)
for dx in [-.31,0,.31]:profile(g,(x+dx,.328,z-.07),(0,1,0),[(0,.081),(.103,.084),(.140,.055),(.20,.061)],['mist','brass','steel'],14)
for side,key in ((-1,'LiftLeft'),(1,'LiftRight')):
    p=pivot(key,(x+side*.326,.18,z+.276));g2=Mesh();gl=Mesh()
    for xx in (-.307,.307):box(g2,xx,.875,0,.032,1.76,.046,'slate',.006)
    for yy in (.038,1.70):box(g2,0,yy,0,.627,.073,.05,'slate',.012)
    box(gl,0,.877,0,.580,1.582,.018,'mist',.006)
    box(g2,side*.202,.887,.026,.030,.245,.043,'steel',.008)
    make(g2,'LiftFrame'+key,30,metal,p);make(gl,'LiftGlass'+key,30,glass,p)
box(g,x+.856,1.26,z+.40,.149,.268,.065,'slate',.017)
profile(lit,(x+.856,1.304,z+.433),(0,0,1),[(0,.043),(.006,.051),(.014,.043)],'amber',22)
for level in (.28,.53,.81):
    for side in (-1,1):stud(g,x+side*.756,level,z+.348,.011,(0,0,1),'purple')
make(g,'LiftLanding',30);make(lit,'LiftInterlock',30,light)
# 31. A removable bridge clamp locates each real cable in the service tray
# under the microscope's front lip; opposing retaining feet take two bolts.
g=Mesh();x,z=-.44,.529
box(g,x,.70,z,1.47,.095,.046,'ink',.010)
box(g,x,.642,z+.052,1.50,.027,.130,'slate',.006)
for i,t in enumerate(['ink','brass','slate']):
    yy=.673+i*.028
    pipe(g,[(x-.713,yy,z+.063),(x-.48,yy,z+.085),(x+.45,yy,z+.085),(x+.71,yy,z+.039)],.011,t,9)
for xx in (x-.48,x+.15,x+.51):
    box(g,xx,.653,z+.066,.102,.017,.139,'steel',.005)
    pipe(g,[(xx,.656,z+.125),(xx,.672,z+.146),(xx,.745,z+.146),(xx,.757,z+.105),(xx,.757,z+.044)],.014,'steel',9)
    for dx in [-.032,.032]:stud(g,xx+dx,.664,z+.115,.009,(0,1,0),'brass')
make(g,'ServiceRetainers',31,metal)
# 32. The landing's independent flush threshold bridges an open drainage bed.
# Alternating slots let the visitor look between the bars and into the gutter.
g=Mesh();x,z=-2.73,.301
box(g,x,-.012,z,1.87,.034,.274,'ink',.007)
for zz in (-.117,.117):box(g,x,.075,z+zz,1.89,.094,.023,'slate',.006)
for i in range(35):box(g,x-.88+i*.052,.087,z,.024,.056,.218,'steel',.005)
for xx in (x-.91,x+.91):
    box(g,xx,.085,z,.046,.059,.256,'bone',.007)
    for zz in (-.089,.089):stud(g,xx,.119,z+zz,.009,(0,1,0),'brass')
for side in [-1,1]:
    a,b=z+side*.133,z+side*.148
    face(g,[(x-.943,.117,a),(x+.943,.117,a),(x+.943,.117,b),(x-.943,.117,b)],'clay')
# The lip aligns with the floor of the lift. Under the removable grate a
# splayed tray drains through a flanged side outlet into the service chase.
for side in (-1,1):
    box(g,x+side*.92,.018,z,.035,.17,.257,'brass',.007)
profile(g,(x+.923,.015,z),(1,0,0),[(0,.045),(.015,.061),(.027,.061),(.047,.038)],'steel',18)
box(g,x,.119,.144,1.85,.031,.061,'steel',.003)
make(g,'SillChannel',32).location=pt((0,-.105,0))
for node in root.children:
    if node.name.startswith(('Line_LiftLanding','Line_LiftInterlock','LineMotion_Lift')):
        node.location.z-=.14
# Both pits have drainable slip-resistant margins outside the running surface.
# Individual fixture parts stay editable in Blender. Packed pages render offline too.
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(blend),compress=True)
bpy.ops.export_scene.gltf(filepath=str(raw),export_format='GLB',export_yup=True,export_vertex_color='ACTIVE',
  export_normals=True,export_extras=True,export_animations=False,export_image_format='JPEG',export_jpeg_quality=82)
