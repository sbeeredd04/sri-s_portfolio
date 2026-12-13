"""Wind-bent Idaho fescue and Pacific sword fern, rooted in the decoded forest floor."""
import math,random

def lodge_sword_fern(x,y,z,rng,emit,grade_x,grade_z):
    """A perennial crown with bowed mature blades and shorter upright growth."""
    phase=rng.uniform(0,math.tau)
    for j in range(7):
        a=phase+j*2.39996+rng.uniform(-.14,.14)
        c,s=math.cos(a),math.sin(a)
        young=j in (2,5)
        length=rng.uniform(.27,.42) if young else rng.uniform(.50,.68)
        height=rng.uniform(.49,.78) if young else rng.uniform(.35,.54)
        drop=.23 if young else .56
        # The tip folds away towards the soil. The older leaflets on either
        # side attach alternately, with their apex pointing towards the tip.
        def blade(t,lat=0,up=0):
            run=length*(.38*t+.62*t*t)
            rise=height*(math.sin(t*2.05)-drop*t*t)
            dx,dz=c*run-s*lat,s*run+c*lat
            # Uphill tips lift with the bank. The downhill pinnae can hang free.
            return(x+dx,y+rise+up+max(0,.78*(grade_x*dx+grade_z*dz)),z+dz)
        for seg in range(4):
            t=seg/4;u=(seg+1)/4
            w=.014*(1-.90*t);v=.014*(1-.90*u)
            emit([blade(t,-w),blade(t,w),blade(u,v),blade(u,-v)],'fescue')
        for pair in range(1,8):
            for side in (-1,1):
                t=(pair+(.20 if side>0 else 0))/9.5
                reach=length*(.29 if young else .25)*math.sin(t*math.pi)**.64
                base=blade(t)
                shoulder=blade(t+.017,side*reach*.50,.014)
                tip=blade(t+.146,side*reach,-.012)
                heel=blade(t+.085,side*reach*.32,-.002)
                upper=[base,shoulder,tip]
                lower=[base,tip,heel]
                emit(upper if side>0 else upper[::-1],'fernLight' if young or pair>5 else 'leaf')
                emit(lower if side>0 else lower[::-1],'fescue' if j%3 else 'grass')

def build(roots, mesh, face, root, mat, lx,ly,lz):
    data=mesh()
    def emit(p,t):
        # The shed faces east. Keep coordinates at the surveyed trail position
        # after its common parent transform, including the 90-degree turn.
        face(data,[(lz-z,y-ly,x-lx) for x,y,z in p],t)
    for x,y,z,seed,kind,*grade in roots:
        rng=random.Random(seed)
        if kind=='sword':
            lodge_sword_fern(x,y,z,rng,emit,*grade)
        elif kind=='fern':
            for j in range(6):
                a=j*math.tau/6+rng.uniform(-.29,.29);l=rng.uniform(.29,.46);c,s=math.cos(a),math.sin(a)
                def p(t,lat=0,raised=0):
                    return(x+c*l*t-s*lat,y+l*(.13+.67*math.sin(t*2.03)-.11*t)+raised,z+s*l*t+c*lat)
                emit([(x,y,z),p(.29,-.012),p(.8),p(.29,.012)],'green')
                for k in range(1,7):
                    t=k/8;w=.105*math.sin(math.pi*t)**.72
                    for side in [-1,1]:
                        start=p(t);mid=p(t+.052,side*w*.55,.020);tip=p(t+.14,side*w)
                        shoulder=p(t+.01,side*w*.51);lower=p(t+.093,side*w*.44)
                        emit([start,shoulder,tip,mid],'leaf')
                        emit([mid,tip,lower,start],'fernLight')
        else:
            # Several tuft centres, each blade bent at its node, folded along
            # its length. The shorter old straw curls beneath the fresh blades.
            for k in range(14 if kind=="sedge" else 24):
                a=rng.random()*math.tau;c,s=math.cos(a),math.sin(a);rad=rng.uniform(.027,.13)
                bx,bz=x+rad*c,z+rad*s;h=rng.uniform(.19,.52);w=rng.uniform(.009,.019)
                if kind=="sedge":
                    h*=.78;w*=1.38
                def p(t,lat=0,ridge=0):
                    bend=.18*t+.39*t*t
                    return (bx+c*h*bend-s*lat,y+h*(1.31*t-.41*t*t)+ridge,bz+s*h*bend+c*lat)
                mid=p(.63,0,.01);tip=p(1.);tone=rng.choice(['grass','fescue','paleGrass','dry'])
                emit([p(0,-w),p(0),mid,p(.62,-w*.70)],tone)
                emit([p(0),p(0,w),p(.62,w*.63),mid],'fescue' if tone!='dry' else 'dry')
                emit([p(.62,-w*.7),mid,tip],tone);emit([mid,p(.62,w*.63),tip],'paleGrass')
    data.object('Trail_RealUnderstory',mat,root)

def spur(rows,mesh,face,root,mat,lx,ly,lz):
    soil=mesh()
    def p(point,base=False):
        x,h,z,b=point
        return(lz-z,(b if base else h)-ly,x-lx)
    for r,row in enumerate(rows[:-1]):
        following=rows[r+1]
        for i in range(len(row)-1):
            pts=[p(row[i]),p(row[i+1]),p(following[i+1]),p(following[i])]
            face(soil,pts,'duff' if i in (0,5) else 'silt')
        for i in [0,len(row)-1]:
            ends=[row[i],following[i]]
            face(soil,[p(ends[0]),p(ends[1]),p(ends[1],True),p(ends[0],True)],'duff')
    soil.object('Trail_LodgeApproach',mat,root)
