"""Measured west-coast survey porch. Work in metres, +Z faces its public trail."""
import bpy
import math
import random
import json
from pathlib import Path
from mathutils import Vector

UP = Vector((0, 1, 0))
DEPTH = Vector((0, 0, 1))
RIGHT = Vector((1, 0, 0))
rng = random.Random(81337)
WOOD = ("wood", 0)
STONE = ("stone", 0)
IRON, BRASS, CORD, PAPER, GLAZE, AMBER, LEATHER, RUST = [("solid", n) for n in range(8)]
OPAL=("solid",9)

def uv(px, py):
    return (px / 768, 1 - py / 768)

def material():
    mat = bpy.data.materials.new("Lodge | sawn cedar, split shakes and granite")
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    tex = nodes.new("ShaderNodeTexImage")
    tex.image = bpy.data.images.load(str(Path(__file__).resolve().parents[2] / "asset-src/authored/survey-lodge/cedar-and-stone.jpg"))
    tex.image.pack()
    color = nodes.new("ShaderNodeVertexColor")
    color.layer_name = "Weather"
    mix = nodes.new("ShaderNodeMixRGB")
    mix.blend_type = "MULTIPLY"
    mix.inputs[0].default_value = 1
    mat.node_tree.links.new(tex.outputs["Color"], mix.inputs[1])
    mat.node_tree.links.new(color.outputs["Color"], mix.inputs[2])
    shader = nodes.get("Principled BSDF")
    mat.node_tree.links.new(mix.outputs[0], shader.inputs["Base Color"])
    glow = nodes.new("ShaderNodeTexImage")
    glow.image = bpy.data.images.load(str(Path(__file__).resolve().parents[2] / "asset-src/authored/survey-lodge/lantern-emission.png"))
    glow.image.pack()
    mat.node_tree.links.new(glow.outputs["Color"], shader.inputs["Emission Color"])
    shader.inputs["Emission Strength"].default_value = .68
    shader.inputs["Roughness"].default_value = .88
    return mat

def vectors(points):
    return [Vector(p) for p in points]

class Carpentry:
    def __init__(self):
        self.vertices, self.faces, self.uvs, self.tones = [], [], [], []

    def face(self, pts, mapping, tint):
        start = len(self.vertices)
        self.faces.append(tuple(range(start, start + len(pts))))
        self.vertices.extend((p.x, -p.z, p.y) for p in pts)
        self.uvs.extend(mapping)
        self.tones.append((*tint, 1))

    def plank(self, a, b, width, depth, *, across=None, tone=(1, 1, 1), finish=WOOD, bevel=.009, irregular=False):
        """Octagonal hewn stock with end cuts, metrically aligned side grain and eased arrises."""
        a, b = Vector(a), Vector(b)
        axis = (b - a).normalized()
        across = Vector(across) if across is not None else (RIGHT if abs(axis.dot(UP)) > .95 else axis.cross(UP))
        r = (across - axis * axis.dot(across)).normalized()
        u = axis.cross(r).normalized()
        w, h = width * .5, depth * .5
        e = min(bevel, w * .34, h * .34)
        section = ([(-w,-h),(w,-h),(w,h),(-w,h)] if bevel<=.007 or (bevel<=.008 and min(width,depth)<.13) else
                   [(-w+e,-h),(w-e,-h),(w,-h+e),(w,h-e),(w-e,h),(-w+e,h),(-w,h-e),(-w,-h+e)])
        row = rng.randrange(6)
        dims = []
        for i, p in enumerate((a,b)):
            d = 1 + (rng.uniform(-.025,.025) if irregular else 0)
            dims.append([p + r*(x*d) + u*(y*d) for x,y in section])
        run = (b-a).length
        grain_scale = min(1/1.97, .97/run)
        offset = rng.random()*(.98-run*grain_scale)
        def solid():
            n=finish[1]; return uv(642+n%2*70,416+n//2*78)
        for j in range(len(section)):
            k=(j+1)%len(section)
            pts=[dims[0][j],dims[0][k],dims[1][k],dims[1][j]]
            mid=sum(pts,Vector())/4; inward=mid-(a+b)*.5
            if (pts[1]-pts[0]).cross(pts[2]-pts[0]).dot(inward)<0:pts.reverse()
            cross=(dims[0][k]-dims[0][j]).normalized()
            span=(dims[0][k]-dims[0][j]).length
            if finish[0]=="wood":
                mapping=[(offset+(p-a).dot(axis)*grain_scale, 1-(row*64+32+(p-(dims[0][j]+dims[0][k])*.5).dot(cross)*min(56/max(span,.01),290))/768) for p in pts]
            else:
                mapping=[solid()]*4
            self.face(pts,mapping,tone)
        for i, (p,ring) in enumerate(zip((a,b),dims)):
            ring=ring if i else list(reversed(ring))
            normal=axis if i else -axis
            if (ring[1]-ring[0]).cross(ring[2]-ring[0]).dot(normal)<0:ring=list(reversed(ring))
            mapping=[uv(500+(q-p).dot(r)*91/max(w,.001),500+(q-p).dot(u)*91/max(h,.001)) for q in ring] if finish[0]=='wood' else [solid()]*len(ring)
            self.face(ring,mapping,tuple(t*.84 for t in tone))

    def rock(self, x,y,z, w,h,d, index):
        """A roughly squared granite course. Bottom continues into soil."""
        rows=[]
        for j,(height,scale,shift) in enumerate(((0,.90,0),(.17,1,0),(.83,.97,.017),(1,.83,.029))):
            loop=[]
            for k in range(8):
                a=math.tau*k/8+math.pi/8
                dx=math.cos(a);dz=math.sin(a)
                side=max(abs(dx),abs(dz)); wob=rng.uniform(.96,1.04)
                loop.append(Vector((x+w*.5*scale*wob*dx/side+shift,y+h*height+rng.uniform(-.012,.012),z+d*.5*scale*wob*dz/side)))
            rows.append(loop)
        tone=rng.uniform(.74,1.10)
        for a,b in zip(rows,rows[1:]):
            for j in range(8):
                k=(j+1)%8;points=[a[k],a[j],b[j],b[k]]
                offset=(index*.101)%1
                coords=[uv(18+((p.x-x)*.34+(p.z-z)*.3+.5)*260+offset*40,393+((p.y-y)*1.22+.02)*220+offset*86) for p in points]
                self.face(points,coords,(tone*.99,tone,tone*.94))
        bottom=rows[0];self.face(bottom,[uv(176+(p.x-x)*235,550+(p.z-z)*249) for p in bottom],(tone*.67,tone*.68,tone*.63))
        top=list(reversed(rows[-1]));self.face(top,[uv(179+(p.x-x)*270,565+(p.z-z)*270) for p in top],(tone,tone,tone*.94))

    def pin(self, a,b,radius, finish=IRON, sides=8):
        a,b=Vector(a),Vector(b);axis=(b-a).normalized()
        t=axis.cross(UP if abs(axis.y)<.93 else DEPTH).normalized()
        n=axis.cross(t)
        rings=[[p+radius*(t*math.cos(2*math.pi*i/sides)+n*math.sin(2*math.pi*i/sides)) for i in range(sides)] for p in (a,b)]
        sw=uv(643+finish[1]%2*70,416+finish[1]//2*78)
        for j in range(sides):
            k=(j+1)%sides;self.face([rings[0][j],rings[0][k],rings[1][k],rings[1][j]],[sw]*4,(1,1,1))
        self.face(rings[1],[sw]*sides,(1,1,1))

    def export(self,name,mat,parent):
        m=bpy.data.meshes.new(name);m.from_pydata(self.vertices,[],self.faces);m.materials.append(mat)
        layer=m.uv_layers.new(name="Cut direction (1.97 m cedar)")
        attr=m.color_attributes.new(name="Weather",type="BYTE_COLOR",domain="CORNER")
        for f,t in zip(m.polygons,self.tones):
            for i in f.loop_indices:
                attr.data[i].color=t;layer.data[i].uv=self.uvs[i]
        m.color_attributes.active_color=attr;m.color_attributes.render_color_index=0
        obj=bpy.data.objects.new(name,m);bpy.context.scene.collection.objects.link(obj);obj.parent=parent
        return obj

def build(root):
    mat=material(); parts={}
    def part(name):
        g=Carpentry();parts[name]=g;return g
    foundations=part('Lodge_GranitePiersAndEntranceStones')
    for i,x in enumerate((-2.53,0,2.53)):
        for j,z in enumerate((-1.36,1.32)):
            bottom=-.91 if x<=0 else -.70
            for k in range(3):
                h=(-.13-bottom)/3
                foundations.rock(x,bottom+k*h,z,.51-k*.027,h+.008,.49-k*.025,7*i+3*j+k)
    # Continuous side and back masonry sills, leaving the central doorway open.
    for side in (-1,1):
        for i in range(4):foundations.rock(side*2.57,-.36,-1.02+i*.66,.30,.28,.63,22+i)
    decks=part('Lodge_DeckAndFieldThreshold')
    decks.plank((-2.77,-.15,1.40),(2.77,-.15,1.40),.18,.22,tone=(.81,.78,.73))
    decks.plank((-2.77,-.15,-1.38),(2.77,-.15,-1.38),.18,.22,tone=(.82,.80,.72))
    for x in (-2.53,0,2.53):decks.plank((x,-.15,-1.54),(x,-.15,1.54),.21,.24)
    for i in range(28):
        x=-2.76+i*.205
        decks.plank((x,-.035,-1.592),(x,-.035,1.585-rng.uniform(0,.016)),.196,.07,across=RIGHT,tone=(1.12,1.07,.97),bevel=.004)
    for j,(z,y,d) in enumerate(((1.70,-.14,.26),(1.97,-.29,.28),(2.26,-.44,.31),(2.56,-.58,.31))):
        foundations.rock(-.22,y-.275,z,1.39,.257,d+.055,j+15)
        decks.plank((-.887,y-.022,z),(.447,y-.022,z),d,.048,bevel=.007,tone=(1.12,1.04,.92))
    frame=part('Lodge_DrawboredPostsAndKneeBraces')
    for x in (-2.59,2.59):
        for z in (-1.36,1.30):
            # Squared posts bear directly above the granite pads.
            frame.plank((x,.001,z),(x,2.48,z),.214,.222,across=RIGHT,bevel=.021,irregular=True)
            for inward in (-1,1):
                if inward*x>0:continue
                frame.plank((x,1.77,z),(x+inward*.58,2.36,z),.128,.137,across=DEPTH,irregular=True)
            frame.plank((x,1.88,z),(x,2.34,z+(-.43 if z>0 else .43)),.112,.12)
            if z>0:
                for high in (2.31,2.40):frame.pin((x,high,z+.103),(x,high,z+.127),.018,RUST,10)
        frame.plank((x,2.42,-1.61),(x,2.42,1.65),.19,.207)
    for z in (-1.36,1.30):
        frame.plank((-2.71,2.405,z),(2.70,2.405,z),.173,.206,across=DEPTH,bevel=.015)
    for x in (-1.82,1.84):
        frame.plank((x,.18,-1.33),(x,2.34,-1.33),.11,.153)
    walls=part('Lodge_ScribedSidingAndOpening')
    def backed_sill(start,end,normal):
        ax,az=start; bx,bz=end; nx,nz=normal
        # The grade at the front jamb is -0.566 m, rising to -0.105 m
        # behind the outer corner. Keep mortar behind the dressed faces
        # and carry the wood sill on a continuous, flush stone cap.
        top,bottom=.015,-.69
        def at(point,y,depth):
            return Vector((point[0]+nx*depth,y,point[1]+nz*depth))
        for points in (
            [at(start,bottom,0),at(end,bottom,0),at(end,top,0),at(start,top,0)],
            [at(start,top,-.14),at(start,top,0),at(end,top,0),at(end,top,-.14)],
            [at(start,bottom,-.14),at(start,bottom,0),at(start,top,0),at(start,top,-.14)],
            [at(end,bottom,0),at(end,bottom,-.14),at(end,top,-.14),at(end,top,0)],
        ):
            coords=[uv(24+math.hypot(p.x-ax,p.z-az)*103,475+(top-p.y)*187) for p in points]
            foundations.face(points,coords,(.77,.76,.72))
    backed_sill((.66,1.30),(2.59,1.30),(0,1))
    backed_sill((2.59,1.30),(2.59,-1.35),(1,0))
    backed_sill((2.59,-1.35),(.66,-1.35),(0,-1))
    # Rear wall ends at the shoulder-high sill behind the original proof rack.
    for i in range(27):
        x=-2.55+i*.196
        h=2.29 if x<-.85 or x>1.56 else 1.28
        walls.plank((x,.052,-1.36),(x,h,-1.36),.19,.088,across=RIGHT,bevel=.005,
                    tone=(rng.uniform(.60,.81),.69,.60))
    walls.plank((-.88,1.32,-1.32),(1.65,1.32,-1.32),.18,.092,tone=(1.12,1.07,.96))
    # Recessed rear sash, dark interior between stepped wood mullions.
    for x in (-.85,-.225,.40,1.025,1.65):
        walls.plank((x,1.35,-1.391),(x,2.27,-1.391),.038,.055,across=RIGHT,bevel=.003)
    walls.plank((-.91,1.79,-1.394),(1.70,1.79,-1.394),.042,.032)
    # The entry stays open. Board ends form a low windbreak on the seaward side.
    for x in (-2.595,):
        for i in range(13):
            z=-1.23+i*.199
            if x<0 and -.17<z<1.14: continue  # Drying-room entrance.
            h=1.16 if z<-.56 else (.71 if z<.33 else .48)
            walls.plank((x,.025,z),(x,h*.98,z),.19,.079,across=DEPTH,bevel=.006,tone=(.92,.91,.82))
        for z0,z1,h in ((-1.31,-.55,1.16),(-.55,.36,.71),(.36,1.28,.48)):
            if x<0 and z1>-.16:
                if z0>=-.16: continue
                z1=-.16
            walls.plank((x,h,z0),(x,h,z1),.12,.047,across=RIGHT,bevel=.008)
    # The water-facing observation room has an actual shingled half wall below
    # its glass. Each split shake laps its neighbour vertically and casts a drip
    # shadow. A separate inner liner covers the open backs of the shakes.
    for start,end,normal in [((.66,1.30),(2.59,1.30),(0,1)),
                              ((2.59,1.30),(2.59,-1.35),(1,0))]:
        ax,az=start; bx,bz=end
        nx,nz=normal; width=math.hypot(bx-ax,bz-az)
        tx,tz=(bx-ax)/width,(bz-az)/width
        def at(u,h,depth):
            return Vector((ax+tx*u+nx*depth,h,az+tz*u+nz*depth))
        def skin(points,coords,shade):
            n=Vector((nx,0,nz))
            if (points[1]-points[0]).cross(points[2]-points[0]).dot(n)<0:
                points.reverse();coords.reverse()
            walls.face(points,coords,shade)
        skin([at(0,.015,-.055),at(width,.015,-.055),at(width,.88,-.055),at(0,.88,-.055)],
             [uv(3,204),uv(762,204),uv(762,246),uv(3,246)],(.64,.57,.47))
        for course in range(4):
            y=.018+course*.209
            edges=[0]+[min(width,t*.265+(.105 if course%2 else .012)) for t in range(1,math.ceil(width/.265))]+[width]
            for j,(a,b) in enumerate(zip(edges,edges[1:])):
                left,right=a+.0015,b-.0015
                if right-left<.028:continue
                low=y+rng.uniform(-.007,.004)
                row=(course*2+j)%6;v=64*row
                offset=rng.randrange(28,350)
                points=[at(left,low,.035),at(right,low,.035),at(right,y+.211,.004),at(left,y+.211,.004)]
                coords=[uv(offset,v+4),uv(offset,v+59),uv(offset+205,v+59),uv(offset+205,v+4)]
                shade=.85+((j+3*course)%4)*.055
                skin(points,coords,(shade*.85,shade*.90,shade*.86))
                lip=[at(left,low,.035),at(left,low-.003,.008),at(right,low-.003,.008),at(right,low,.035)]
                walls.face(lip,[uv(offset,v+4)]*4,(.51,.49,.43))
        walls.plank(at(0,.875,0),at(width,.875,0),.16,.088,tone=(1.12,1.05,.90))
        count=round(width/.68)
        for j in range(count):
            p=at((j+.5)*width/count,-.67,.044)
            foundations.rock(p.x,p.y,p.z,
                width/count-.014 if nx==0 else .21,.65,.21 if nx==0 else width/count-.014,j+65)

    lighting=json.loads((Path(__file__).resolve().parents[2]/'app/lib/survey-lodge-lighting.json').read_text())
    counter=part('Lodge_SurveyDeskAndFlatFiles')
    bx,by,bz=lighting['counter']['bulb']
    cx,cy,cz=lighting['counter']['target']
    lo,hi=cx-.63,cx+.58
    # Flat files hold drawings without rolling them. The cabinet sits behind
    # the press operator; the worktop is deep enough to flatten a field map.
    for x in (lo+.025,hi-.025):
        counter.plank((x,.023,cz-.1),(x,cy-.05,cz-.1),.041,.52,across=RIGHT,bevel=.004)
    counter.plank((lo,cy-.027,cz-.07),(hi,cy-.027,cz-.07),.62,.054,across=DEPTH,tone=(1.16,1.02,.86))
    for i in range(5):
        y=.15+i*.139
        counter.plank((lo+.04,y,cz+.168),(hi-.04,y,cz+.168),.046,.129,across=DEPTH,tone=(.83,.78,.67),bevel=.004)
        for x in (lo+.27,hi-.26):
            counter.plank((x-.051,y+.018,cz+.198),(x+.051,y+.018,cz+.198),.021,.014,
                          across=DEPTH,finish=BRASS,bevel=.002)
    # A shallow atlas shelf protects the counter practical. The light's body
    # is recessed, and its opal face shares the runtime emitter's centre.
    counter.plank((lo,by+.080,bz-.032),(hi,by+.080,bz-.032),.33,.064,across=DEPTH,tone=(.96,.87,.75))
    length=lighting['counter']['length']
    counter.plank((bx-length/2-.018,by+.024,bz),(bx+length/2+.018,by+.024,bz),.076,.046,across=DEPTH,finish=IRON)
    counter.plank((bx-length/2,by,bz),(bx+length/2,by,bz),.065,.018,across=DEPTH,finish=OPAL,bevel=.003)
    for j,h in enumerate((.26,.33,.31,.23,.35,.32)):
        x=lo+.11+j*.075
        counter.plank((x,by+.116,bz-.095),(x,by+.116+h,bz-.095),.059,.172,
                      across=RIGHT,finish=(LEATHER,GLAZE,PAPER)[j%3],bevel=.003)
    # A pressed leaf sheet lies on the open worktop, matching the drying proofs.
    corners=vectors([(cx-.25,cy+.003,cz-.17),(cx-.23,cy+.005,cz+.12),
                     (cx+.18,cy+.005,cz+.10),(cx+.20,cy+.003,cz-.16)])
    counter.face(corners,[uv(389,625),uv(389,754),uv(490,754),uv(490,625)],(.96,.94,.86))
    from lodge_roof import build as build_roof
    build_roof(root,part("Lodge_CedarRoofFrame"),part("Lodge_DryingRoom"),foundations,Carpentry,uv,IRON)
    fittings=part('Lodge_EntryLanternAndSurveyRail')
    # Rail clears the 1.33 m tread, and stands apart from the occupied press bay.
    for x in (-2.51,-1.15):
        fittings.plank((x,.02,1.32),(x,.95,1.32),.082,.085,across=RIGHT)
    for h in (.48,.91): fittings.plank((-2.53,h,1.32),(-1.12,h,1.32),.092,.068)
    # Slotted cabin lantern. A bright oil-glass chimney can be read under the eave.
    px,py,z=lighting['porch']['bulb'];x=px+.36
    fittings.plank((x,py+.36,z),(x-.36,py+.36,z),.037,.050,finish=IRON,bevel=.004)
    x=px
    fittings.pin((x,py+.15,z),(x,py+.36,z),.010,IRON)
    fittings.pin((x,py-.13,z),(x,py-.10,z),.103,IRON,12)
    fittings.pin((x,py-.10,z),(x,py+.10,z),.084,AMBER,12)
    fittings.pin((x,py+.09,z),(x,py+.13,z),.114,IRON,12)
    fittings.pin((x,py+.13,z),(x,py+.15,z),.068,BRASS,12)
    for i in range(6):
        a=math.tau*i/6
        qx,qz=x+.089*math.cos(a),z+.089*math.sin(a)
        fittings.pin((qx,py-.11,qz),(qx,py+.115,qz),.0065,IRON,6)
    # A surveyor leaves the damp pole beside the jamb and clips the brass rule to it.
    for a,b in [((2.39,.023,-.33),(2.51,1.63,-.008)),((2.48,.023,-.28),(2.51,1.69,.029))]:
        fittings.plank(a,b,.031,.037,across=RIGHT,bevel=.007)
    for i in range(7):
        y=.58+.112*i;x=2.39+.12*y/1.63;z=-.33+.322*y/1.63
        fittings.plank((x,y,z+.015),(x-.003,y+.044,z+.012),.039,.017,across=RIGHT,finish=PAPER)
    papers=part('Lodge_FieldProofDryingWire')
    papers.pin((-2.34,1.857,-1.187),(.12,1.857,-1.187),.006,IRON,6)
    for i,x in enumerate((-1.43,-.19)):
        w,h=.475,.56
        # Slight curl along the bottom catches daylight around the sheet and clip.
        ring=[(x-w/2,1.80,-1.18),(x+w/2,1.80,-1.18),(x+w/2-.004,1.80-h,-1.145),(x-w/2+.008,1.809-h,-1.156)]
        sheet=vectors(ring);l=387+i*116;r=l+107
        papers.face(sheet,[uv(l,624),uv(r,624),uv(r,758),uv(l,758)],(.94,.95,.96))
        for off in (-.124,.124): papers.plank((x+off,1.772,-1.172),(x+off,1.88,-1.18),.019,.032,across=RIGHT,finish=BRASS,bevel=.002)
    return [mesh.export(name,mat,root) for name,mesh in parts.items()]
