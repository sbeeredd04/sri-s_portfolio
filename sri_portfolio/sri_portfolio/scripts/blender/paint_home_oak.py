"""Paint a small original leaf-spray atlas. Run with Python and Pillow.

Six branch fans occupy the top/bottom left cells. The upper-right cell is
a dense tile used on shaded inner leaf masses, the lower-right center is
neutral white for the trunk. Colors modulate the trees' baked vertex pigment.
"""
import math,random
from pathlib import Path
from PIL import Image,ImageDraw
S=4;W=128;atlas=Image.new('RGBA',(W*4*S,W*2*S))
def sprig(j,dense=False):
    rng=random.Random(9031+j*769)
    layer=Image.new('RGBA',(W*S,W*S),(155,163,149,255) if dense else (223,228,215,0))
    draw=ImageDraw.Draw(layer)
    def polygon(pts,fill):draw.polygon([(round(x*S),round(y*S)) for x,y in pts], fill=fill)
    def stem(a,b,width):
        draw.line([(round(a[0]*S),round(a[1]*S)),(round(b[0]*S),round(b[1]*S))], fill=(140,144,110,255),width=round(width*S))
    def leaf(x,y,angle,length,width,light):
        dx,dy=math.cos(angle),math.sin(angle);vx,vy=-dy,dx
        def p(t,k):return (x+dx*length*t+vx*k*width,y+dy*length*t+vy*k*width)
        # A curved, leathery blade with small alternating marginal teeth.
        off=.07 if light%2 else -.08
        outline=[p(0,0),p(.16,.35),p(.34,.49),p(.38,.63),p(.47,.49),p(.66,.50),p(.72,.57),p(.78,.38),p(1,0),p(.81,-.31),p(.72,-.52),p(.65,-.45),p(.43,-.54),p(.36,-.64),p(.32,-.43),p(.16,-.27)]
        v=max(113,min(255,light));polygon(outline,(v,min(255,v+4),max(0,v-8),255))
        bx=max(0,v-22);polygon([p(.05,0),p(.28,off-.18),p(.63,off-.2),p(.89,-.05),p(.66,.03),p(.32,.10)],(bx,min(255,bx+8),max(0,bx-6),255))
    def spray(root,tip,rank,thickness):
        dx=tip[0]-root[0];dy=tip[1]-root[1];angle=math.atan2(dy,dx)
        stem(root,tip,thickness);n=7 if dense else 6
        for step in range(n):
            t=(step+.24+rng.uniform(-.10,.1))/n
            for side in (-1,1):
                skew=t+.045*side
                a=root[0]+skew*dx; b=root[1]+skew*dy
                l=(7.7+4.5*math.sin(t*math.pi)+1.14*rank)*rng.uniform(.80,1.17)
                leaf(a,b,angle+side*rng.uniform(.45,1.00),l,l*rng.uniform(.41,.53),rng.randrange(169,249))
        leaf(tip[0]-.04*dx,tip[1]-.04*dy,angle+.10,8,3.7,238)
    if dense:
        for q in range(72):
            x=rng.randrange(-7,140);y=rng.randrange(-9,140)
            spray((x,y),(x+rng.uniform(-17,22),y-rng.uniform(11,24)),0,1.25)
    else:
        origin=(64+rng.uniform(-4,4),118);fan=rng.uniform(-.11,.11)
        for k in range(7):
            a=-math.pi/2+fan+(k-3)*.295
            length=[80,87,92,100,88,87,76][k]*rng.uniform(.90,1.02)
            pos=origin[0]+math.cos(a)*length,origin[1]+math.sin(a)*length
            joint=(origin[0]+(pos[0]-origin[0])*.35+rng.uniform(-4,4),origin[1]+(pos[1]-origin[1])*.37)
            stem(origin,joint,2.0)
            spray(joint,pos,k%3,1.75)
            side=1 if k%2 else -1
            fork=joint[0]+(pos[0]-joint[0])*.36,joint[1]+(pos[1]-joint[1])*.36
            end=(fork[0]+math.cos(a+.52*side)*length*.34,fork[1]+math.sin(a+.52*side)*length*.34)
            spray(fork,end,0,1.2)
    return layer
for j in range(6):
    atlas.paste(sprig(j),(W*S*(j%3),W*S*(j//3)))
atlas.paste(sprig(8,True),(3*W*S,0))
atlas.paste((255,255,255,255),(3*W*S,W*S,4*W*S,2*W*S))
atlas=atlas.resize((4*W,2*W),Image.Resampling.LANCZOS)
atlas.save(Path(__file__).resolve().parents[2]/'public/materials/home-oak-leaves.webp',quality=73,alpha_quality=90,method=6)
