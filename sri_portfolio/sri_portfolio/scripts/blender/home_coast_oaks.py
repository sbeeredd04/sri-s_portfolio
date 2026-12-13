"""Original coast live oaks in Home's surveyed metre frame.

A crooked heartwood scaffold carries pairs of terminal sprays. Overlapping
ridged cores hold the distant outline. Six cut-leaf shapes finish the margin.
All bark and foliage stay in one opaque, alpha-tested material per quadrant.
"""
import math
import bpy
from mathutils import Vector
UP=Vector((0,0,1))
NEUTRAL=(.87,.24)
def atlas(cell,u,v):
    # Chart rectangles have their own gutters; the atlas occupies two rows.
    col,row=(cell%3,cell//3) if cell<6 else (3,0)
    return ((col+.025+.95*u)/4,1-(row+.975-.95*v)/2)

class OakMesh:
    def __init__(self,color):
        self.vertices=[];self.faces=[];self.colors=[];self.uv=[];self.normals=[]
        self.color=color
    def face(self,points,tone,uv=None,normals=None):
        pts=[tuple(p) for p in points]
        self.faces.append(tuple(range(len(self.vertices),len(self.vertices)+len(pts))))
        self.vertices.extend(pts)
        self.colors.append([self.color(t) for t in tone] if isinstance(tone,list) else [self.color(tone)]*len(pts))
        self.uv.append(uv if uv else [NEUTRAL]*len(pts))
        self.normals.extend(normals if normals is not None else [(0.,0.,0.)]*len(pts))
    def object(self,name,material,parent):
        data=bpy.data.meshes.new(name);data.from_pydata(self.vertices,[],self.faces);data.materials.append(material)
        colors=data.color_attributes.new(name='PaletteColor',type='FLOAT_COLOR',domain='CORNER');uv=data.uv_layers.new(name='OakSpray')
        for poly,tones,coords in zip(data.polygons,self.colors,self.uv):
            for i,tone,point in zip(poly.loop_indices,tones,coords):
                colors.data[i].color=tone;uv.data[i].uv=point
        data.color_attributes.active_color=colors
        data.color_attributes.render_color_index=0
        data.normals_split_custom_set(self.normals)
        data.update()
        obj=bpy.data.objects.new(name,data);bpy.context.scene.collection.objects.link(obj);obj.parent=parent
        return obj

def canopy(mesh,center,long,wide,radius,depth,index,top):
    # Spreading, convex pads end in lobed sprays. Each fan grows out of an
    # actual twig endpoint; bare spaces between tips show sky and branch.
    spread=.70+.10*math.sin(index*.71)
    short=Vector((-long.y,long.x,0));rx=radius;ry=wide
    facets=6
    azimuth=index*1.447;rim=[];rim_normal=[]
    def limit(p):
        if p.z>top:p.z=top+(p.z-top)*.10
        return p
    for j in range(facets):
        a=azimuth+j*math.tau/facets
        factor=spread*(1+.15*math.sin(a*3+index)+.09*math.cos(a*2-index))
        v=long*(rx*math.cos(a))+short*(ry*math.sin(a))
        rim.append(limit(center+v*factor+UP*depth*(.05+.17*math.cos(a+index))))
        rim_normal.append((v.normalized()+UP*.35).normalized())
    cap=limit(center+long*rx*.10+UP*depth*.72)
    bottom=center-long*rx*.08-UP*depth*.32
    def core(points,colors,normals):
        size=max(rx,ry)*1.8
        uvs=[atlas(6,max(0,min(1,.50+(p-center).dot(long)/size)),max(0,min(1,.46+((p-center).dot(short)*.77+(p.z-center.z)*.64)/size))) for p in points]
        mesh.face(points,colors,uvs,normals)
    for j in range(facets):
        k=(j+1)%facets
        core([rim[j],rim[k],cap],['oakCanopy','oakSun' if j%3 else 'oakCool','oakSun'],
             [rim_normal[j],rim_normal[k],UP])
        core([bottom,rim[k],rim[j]],['oakShadow','oakUnder','oakUnder'],
             [-UP,(rim_normal[k]-UP*.95).normalized(),(rim_normal[j]-UP*.95).normalized()])
    for j in range(6):
        a=azimuth+math.tau*j/6+.16*math.sin(index+j)
        radial=(long*math.cos(a)+short*math.sin(a)).normalized()
        tangent=Vector((-radial.y,radial.x,0))
        extent=math.hypot(rx*math.cos(a),ry*math.sin(a))
        tilt=.49+.35*math.cos(a-azimuth)
        # The woody stems begin inside the shoulder; only the leafy ends
        # extend beyond it. The tip changes elevation across the branch fan.
        rear=center+radial*extent*.08-UP*depth*.03
        reach=extent*(.97+.19*math.sin(index*1.37+j*2.21))
        wing=extent*(.64+.08*math.cos(2.1*j+index))
        front=limit(center+radial*reach+UP*depth*(-.13-.57*tilt+.36*math.cos(j+index*.2)))
        shoulder=center+radial*reach*.55+UP*depth*(.37+.21*math.sin(a))
        left=limit(shoulder-tangent*wing*.92)
        right=limit(shoulder+tangent*wing*.95-UP*depth*.13)
        lt=limit(front-tangent*wing*.83-UP*depth*.10)
        rt=limit(front+tangent*wing*.71+UP*depth*.14)
        cell=(index+j)%6
        shape=[(rear,(.50,.035)),(left,(.022,.46)),(lt,(.032,.98)),
               (front+radial*extent*.09,(.51,.98)),(rt,(.97,.98)),(right,(.984,.48))]
        n=(radial*.70+UP*(.56+.17*tilt)).normalized()
        for ids in [(0,1,3),(1,2,3),(0,3,5),(3,4,5)]:
            pts=[shape[k] for k in ids]
            tones=['oakUnder' if k==0 else 'oakCool' if k in (1,5) else 'oakSun' for k in ids]
            mesh.face([p for p,uv in pts],tones,
                      [atlas(cell,*uv) for p,uv in pts],[n,n,n])

def train_clear_of_walk(mesh,root,footprints):
    # These four terrace trees are maintained along the raised pedestrian
    # routes. Shorten only their walk-facing boughs; leave the collar, crest,
    # and complete leeward crown intact. Use the real paving edges.
    x,z=root.x,-root.y
    nearest=None
    for poly in footprints:
        for a,b in zip(poly,poly[1:]+poly[:1]):
            dx,dz=b[0]-a[0],b[1]-a[1]
            t=min(1,max(0,((x-a[0])*dx+(z-a[1])*dz)/max(.00001,dx*dx+dz*dz)))
            direction=Vector((a[0]+t*dx-x,-(a[1]+t*dz-z),0))
            if nearest is None or direction.length_squared<nearest.length_squared:nearest=direction
    if nearest is None:return
    hardEdge=nearest.length-.36
    tangent=nearest.normalized()
    for i,p in enumerate(mesh.vertices):
        v=Vector(p)
        projection=(v-root).dot(tangent)
        if projection<=.55:continue
        flex=max(.12,hardEdge-.55)
        shorter=.55+flex*math.tanh((projection-.55)/flex)
        mesh.vertices[i]=tuple(v+tangent*(shorter-projection))

def build_oak(x,z,h,index,ground,limb,color,material,parent,walks):
    y=ground(x,z);root=Vector((x,-z,y));oldAngle=index*2.399+.7
    oldLean=Vector((math.cos(oldAngle),math.sin(oldAngle),0))
    angle=(.27 if x<0 else 2.61)+.60*math.sin(index*4.53)+.24*math.cos(index*.76)
    lean=Vector((math.cos(angle),math.sin(angle),0));side=Vector((-lean.y,lean.x,0))
    mesh=OakMesh(color)
    def at(e,n,t):return root+h*(lean*e+side*n+UP*t)
    upper=y-.06+h*(.78+.19*(.58+.23*max(math.sin(j+index) for j in range(5))))
    # The collar reproduces the original surveyed, embedded flare. The old
    # first axis is also retained so the ground/understory exclusion is exact.
    collar=limb(mesh,[(root-UP*.06,h*.063),(root+oldLean*h*.015+UP*h*.12,h*.043),
                      (at(-.012,.018,.28),h*.043),(at(.061,.025,.42),h*.036),
                      (at(.103,.059,.49),h*.029),(at(.123,.031,.60),h*.019)],sides=9,ground_base=True)
    # A short old spur and its rounded end break up the long trunk face.
    scar=at(.042,-.018,.375)
    limb(mesh,[(scar,h*.021),(scar-side*h*.068+lean*h*.028+UP*h*.041,h*.017),
               (scar-side*h*.099+lean*h*.054+UP*h*.066,h*.011)],sides=3)
    plans=[
        ((.94,.35), .372, .58, .21), ((-.77,.64),.295,.62,-.15),
        ((.30,-.954),.354,.52,.16), ((-.49,-.872),.235,.70,-.21),
        ((.81,-.587),.212,.81,.17),
    ]
    for j,((east,north),reach,level,bend) in enumerate(plans):
        ang=.28*math.sin(index*2.31+j*1.7);dx=east*math.cos(ang)-north*math.sin(ang);dz=east*math.sin(ang)+north*math.cos(ang)
        direction=(lean*dx+side*dz).normalized();across=Vector((-direction.y,direction.x,0))
        level+=.027*math.sin(index+.7*j)
        # An exposed elbow and short fork below every cluster cast the dark
        # branching line that can be picked out below the light crown.
        start=at(.018+j*.013,.025,.34+j*.042)
        elbow=root+h*(direction*reach*.43+across*bend*.40+lean*.044+UP*(level-.19))
        joint=root+h*(direction*reach*.73+across*bend*.37+lean*.047+UP*(level-.125))
        fork=root+h*(direction*reach+across*bend*.165+lean*.048+UP*(level-.015))
        limb(mesh,[(start,h*(.030 if j<3 else .023)),(elbow,h*.022),(joint,h*.014),(fork,h*.006)],sides=5,caps=(False,True))
        cone=1+.11*math.sin(index*3.4+j)
        for arm in ((1,) if j==4 else (-1,1)):
            drift=across*(arm*h*(.062 if arm==-1 else .079))
            end=fork+drift+direction*(h*(.040 if arm<0 else -.033))+UP*h*(.007 if arm<0 else .115)
            shoot=joint.lerp(end,.62)+drift*.76-UP*h*.028
            limb(mesh,[(joint,h*.012),(shoot,h*.0075),(end,h*.003)],sides=3,caps=(False,False))
            width=h*(.231 if arm==-1 else .208)*cone
            center=end+direction*width*.07+UP*width*.13
            pad_axis=(direction+across*(.29*arm)).normalized()
            canopy(mesh,center,pad_axis,width*.86,width,width*(.57 if arm<0 else .65),index*17+j*2+(arm>0),upper)
    # Preserve the surveyed crest under the overhead cable. Graduated crown
    # compression avoids cutting a flat ceiling into the highest tufts.
    shoulder=y+.52*h
    scale=(upper-shoulder)/(max(v[2] for v in mesh.vertices)-shoulder)
    mesh.vertices=[(px,py,shoulder+(pz-shoulder)*scale if pz>shoulder else pz) for px,py,pz in mesh.vertices]
    path={20:'Home_EastAlleyRamp',21:'Home_SummitTrail',22:'Home_SummitTrail',25:'Home_SummitTrail'}.get(index)
    if path:train_clear_of_walk(mesh,root,next(w['footprints'] for w in walks if w['name']==path))
    oak=mesh.object(f'Home_LiveOak_{index:02}',material,parent)
    oak['terminalTufts']=len(plans)*2-1;oak['shoreWindBearing']=[lean.x,-lean.y]
    return {'name':oak.name,'center':[x,y,z], 'collarRadius':max(math.hypot(p.x-x,p.y+z) for p in collar),
            'top':max(v[2] for v in mesh.vertices)}
