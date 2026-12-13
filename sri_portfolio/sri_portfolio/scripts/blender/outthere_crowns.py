"""Original rooted conifers in Field Station metres. Inputs are a planting
reservation and terrain sampler only. All vertices are constructed here.
"""
import math
import random
from mathutils import Vector

LIVE_RETAINED_TREES = {
    'redwood2', 'redwood3', 'redwood4', 'pine2', 'pine3', 'pine5',
    'pine6', 'pine9', 'pine44', 'pine71', 'pine_c16', 'pine_c17',
    'pine_c29', 'pine_c30', 'pine_c33', 'pine_c46', 'pine_c47', 'pine_c48',
}

# Linear pigments: sunlit new growth, middle needles, shaded inner needles.
NEEDLES = {
    'coast redwood': ((.142,.238,.105), (.079,.167,.072), (.030,.089,.050)),
    'windswept pine': ((.175,.260,.122), (.105,.182,.080), (.052,.109,.059)),
    'silver fir': ((.156,.241,.178), (.081,.172,.126), (.036,.095,.081)),
}
BARK = {
    'coast redwood': (.215,.089,.048),
    'windswept pine': (.214,.129,.081),
    'silver fir': (.197,.161,.127),
}


def conifer_geometry(site, ground_at, seed):
    """Build fluted trunk, descending buttresses, woody forks and needle fans."""
    rng = random.Random(seed)
    x, z = site['rootXZ']
    ground = ground_at(x, z)
    top, radius = site['top'], site['radius']
    height = top - ground
    species = ('coast redwood' if site['node'].startswith('redwood') else
               'silver fir' if '_c' in site['node'] else 'windswept pine')
    redwood = species == 'coast redwood'
    pine = species == 'windswept pine'
    bottom = max(site['crownBottom'], ground + height * (.43 if redwood else .37 if pine else .17))
    span = top - bottom
    phase = rng.uniform(0, math.tau)
    wind = Vector((math.cos(phase), 0, math.sin(phase)))
    up = Vector((0, 1, 0))
    root = Vector((x, ground, z))
    girth = min(radius * .16, height * (.039 if redwood else .023))
    vertices, faces, colors = [], [], []
    tips = []

    def vertex(p):
        vertices.append(tuple(p))
        return len(vertices) - 1

    def face(indices, color, shade=1):
        faces.append(tuple(indices))
        colors.append(tuple(c * shade for c in color))

    def axis(y):
        t = max(0, (y-ground) / height)
        lean = radius * (.36 if pine else .12) * t**1.4
        return root + up*(y-ground) + wind*lean + Vector((-wind.z,0,wind.x))*radius*.031*math.sin(t*math.pi*1.6)

    def tube(points, widths, sides, phase_offset, fluted=False):
        rings = []
        for j,(p,w) in enumerate(zip(points,widths)):
            tangent = (points[min(j+1,len(points)-1)]-points[max(0,j-1)]).normalized()
            across = tangent.cross(Vector((0,0,1)) if abs(tangent.z)<.92 else up).normalized()
            around = tangent.cross(across).normalized()
            ring=[]
            for i in range(sides):
                a=phase_offset+i*math.tau/sides
                swell=1+.17*math.cos(i*2.61+phase_offset)*(1-j/(len(points)+.2)) if fluted else 1
                ring.append(vertex(p+(across*math.cos(a)+around*math.sin(a))*w*swell))
            rings.append(ring)
        for j in range(len(rings)-1):
            for i in range(sides):
                k=(i+1)%sides
                tone=.74+.29*(.5+.5*math.cos(i*2.3+phase_offset))+.09*j/len(rings)
                face((rings[j][i],rings[j][k],rings[j+1][k],rings[j+1][i]), BARK[species], tone)
        face(reversed(rings[0]), BARK[species], .65)
        face(rings[-1], BARK[species], 1.02)

    ys = [ground-.16,ground+.04,ground+height*.062,ground+height*.22,
          ground+height*.52,ground+height*.76,top-span*.08,top-.06]
    trunk_widths = [girth*n for n in (1.19,1.22,.98,.79,.56,.34,.12,.018)]
    tube([axis(y) for y in ys], trunk_widths, 12 if redwood else 9, phase, True)
    # Each broad rib actually beds into the decoded terrain height at its toe.
    for i in range(6 if redwood else 4):
        a=phase+i*math.tau/(6 if redwood else 4)+rng.uniform(-.17,.17)
        ray=Vector((math.cos(a),0,math.sin(a)))
        reach=girth*rng.uniform(1.75,2.30)
        end=root+ray*reach
        end.y=ground_at(end.x,end.z)-.045
        middle=root+ray*(reach*.56)
        middle.y=ground_at(middle.x,middle.z)+girth*.16
        tube([root+ray*girth*.35+up*girth*1.07,middle,end],
             [girth*.41,girth*.37,girth*.08],5,a)
        tips.append(list(end))

    branches = []
    branch_count = (31 if redwood and height>30 else 25 if redwood else 22 if pine else 30)
    # No circumferential skirt. Each scaffold occupies one azimuth and ends
    # separately. Mature pines alternate long lateral sweeps and bare gaps.
    for i in range(branch_count):
        t=(i+.25)/(branch_count+.35)
        a=phase+i*2.39996+rng.uniform(-.26,.26)
        direction=Vector((math.cos(a),0,math.sin(a)))
        cross=Vector((-direction.z,0,direction.x))
        # Pine scaffolds fork at loose knots. Fir limbs spiral; redwood limbs
        # leave staggered gaps along a longer, straight central shaft.
        level=(math.floor(t*6)+.23+.32*(t*6%1))/6 if pine else t
        layer=bottom+span*(.12+.81*level)
        reach=radius*(1-t)**(.50 if pine else .66)*rng.uniform(.74,.92)
        if pine: reach*=.81+.19*math.cos(a-phase)
        origin=axis(layer)
        socket=origin+direction*girth*(1-t)*.48
        elbow=socket+direction*reach*.43 + cross*reach*rng.uniform(-.1,.1)
        elbow.y=layer+span*((-.043 if redwood else -.017 if pine else -.025)*(1-t))
        outer=socket+direction*reach*.82 + cross*reach*rng.uniform(-.11,.11)
        outer.y=layer+span*(.025 if pine else .007)
        tube([socket,elbow,outer],[girth*.23*(1-.68*t),girth*.13*(1-.65*t),girth*.028],4,a)
        branches.append((t,a,reach,socket,elbow,outer))

    # A competing leader gives mature pines a kinked, windswept upper fork.
    # This is living wood, with foliage on its offshoots, not a green hat
    # symmetrically balanced on the tip of every trunk.
    fork_stems=[]
    if pine:
        for h,side in [(.54,1),(.75,-1)]:
            base=axis(bottom+span*h)
            fork_dir=Vector((wind.x*.8-wind.z*.55*side,0,wind.z*.8+wind.x*.55*side))
            knee=base+fork_dir*radius*.24+up*span*.065
            end=knee+fork_dir*radius*.15+up*span*.125
            tube([base,knee,end], [girth*.22,girth*.14,girth*.045],5,phase+h)
            fork_stems.append((knee,end,fork_dir))
    bark_faces=len(faces)
    palette=NEEDLES[species]
    def spray(base, vector, width, depth, tone):
        # Each bough has a heavy raised shoulder, a folded trailing edge
        # and two asymmetric trailing teeth before its upturned terminal bud.
        along = Vector((vector.x, 0, vector.z)).normalized()
        across=Vector((-along.z,0,along.x))
        start=vertex(base)
        rings=[]
        for u,spread,rise,drop in [(.21,.55,1.0,-.23),(.47,1.0,.65,-.51),
                                   (.59,.68,.53,-.26),(.76,.77,.40,-.57)]:
            spine=base+vector*u
            rings.append([
                vertex(spine+up*depth*rise),
                vertex(spine+across*width*spread+up*depth*drop),
                vertex(spine-across*width*spread*.80+along*width*.18+up*depth*(drop-.12)),
            ])
        end=vertex(base+vector)
        # One last outward point on each shoulder breaks the paddle-like
        # outline; these teeth lean in the same direction as the needles.
        if vector.y < vector.length*.7:
            vertices[rings[2][1]]=tuple(Vector(vertices[rings[2][1]])+along*width*.45-up*depth*.27)
            vertices[rings[3][2]]=tuple(Vector(vertices[rings[3][2]])+along*width*.42-up*depth*.25)
        for i in range(3):
            k=(i+1)%3
            face((start,rings[0][k],rings[0][i]),palette[2 if i==1 else 1],tone)
            for j in range(len(rings)-1):
                face((rings[j][i],rings[j][k],rings[j+1][k],rings[j+1][i]),
                     palette[2 if i==1 else 0 if j==2 else 1],tone)
            face((rings[-1][i],rings[-1][k],end),palette[1 if i==1 else 0],tone)

    for t,a,reach,socket,elbow,outer in branches:
        direction=Vector((math.cos(a),0,math.sin(a)))
        depth=span*(.095 if redwood else .070 if pine else .099)*(1-.79*t)
        # A low fan starts beside the bark and an overlapping fork turns
        # outward. The scaffold remains visible underneath both fans.
        base=socket.lerp(elbow,.22 if not pine else .52)
        main=direction*reach*(.90 if not pine else .77)
        main.y=span*(.015 if pine else -.057 if not redwood else -.037)*(1-t)
        spray(base,main,reach*(.38 if pine else .33),depth,rng.uniform(.92,1.06))
        turn=a+(.73 if int(t*1000)%2 else -.75)
        fork=Vector((math.cos(turn),0,math.sin(turn)))*reach*.71
        fork.y=span*(.023 if pine else -.034)*(1-t)
        spray(socket.lerp(elbow,.62),fork,reach*(.25 if pine else .275),depth*.77,rng.uniform(.92,1.07))

    for knee,end,direction in fork_stems:
        spray(knee,end-knee+direction*radius*.15,radius*.16,span*.040,1.02)
        spray(end-direction*radius*.065,direction*radius*.19+up*span*.045,radius*.09,span*.021,1.06)

    # Two slim upright boughs braid into the terminal shoot; its final tip
    # is the exact surveyed tree height.
    leader=axis(top)
    for side in (-1,1):
        root_tip=leader-up*(span*(.18 if side==1 else .14))+wind*radius*.065*side
        spray(root_tip,leader-root_tip,radius*(.065 if side==1 else .052),span*.034,1.03)
    # Taper only the outermost terminals at a planting boundary, leaving
    # roots on their exact sampled contact points and inner forks untouched.
    for i,(vx,vy,vz) in enumerate(vertices):
        reach=math.hypot(vx-x,vz-z)
        if reach>radius*.985:
            fit=radius*.985/reach
            vertices[i]=(x+(vx-x)*fit,vy,z+(vz-z)*fit)
    return vertices,faces,colors,{
        'construction':'field-station-conifers/v1','species':species,'root':list(root),
        'canopyBottom':site['crownBottom'],'canopyTop':top,'radius':radius,'barkFaces':bark_faces,
        'foliageFaces':len(faces)-bark_faces,'branches':branch_count,'rootTips':tips,'seed':seed,
    }
