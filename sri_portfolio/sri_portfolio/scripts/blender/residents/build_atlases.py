"""Register generated study faces to a frontal mesh and pack real material swatches."""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageOps, ImageFilter, ImageDraw

from fittings import SWATCHES, OWNERS
from costumes import CAST, COSTUMES, YOUNG

APP = Path(__file__).resolve().parents[3]
SIZE = 512
FACE = 256


def register_frontal(plate,info):
    """Keep eye, smile and jaw proportions in source space, even on a tilted head."""
    scale=np.array(plate.size)-1
    left,right=sorted([np.mean(info[k],axis=0)*scale for k in ('leftEye','rightEye')],key=lambda p:p[0])
    mid=(left+right)/2
    axis=right-left; eye_gap=np.linalg.norm(axis)
    horizontal=axis/eye_gap
    vertical=np.array([-horizontal[1],horizontal[0]])
    outline=np.array(info['jaw'])*scale
    height=np.max((outline-mid)@vertical)/(.985-.444)
    width=eye_gap/.43
    source=np.asarray(plate)
    def sample(x,y):
        xy=mid+(x[...,None]-.5)*width*horizontal+(y[...,None]-.444)*height*vertical
        xx=np.clip(xy[...,0],0,plate.width-2);yy=np.clip(xy[...,1],0,plate.height-2)
        ix=xx.astype(int);iy=yy.astype(int);a=(xx-ix)[...,None];b=(yy-iy)[...,None]
        return (source[iy,ix]*(1-a)+source[iy,ix+1]*a)*(1-b)+(source[iy+1,ix]*(1-a)+source[iy+1,ix+1]*a)*b
    y,x=np.mgrid[0:256,0:256]/255
    face=sample(x,y)
    cheek=np.median(np.vstack([face[146:165,52:70].reshape(-1,3),face[146:165,186:204].reshape(-1,3)]),axis=0)
    mask=Image.new("L",(256,256))
    contour=(outline-mid)@np.stack((horizontal/width,vertical/height),axis=1)+[.5,.444]
    contour=sorted(enumerate(contour.tolist()),key=lambda p:p[0])
    coords=[(u*255,v*255) for _,(u,v) in contour]
    if coords[0][0]>coords[-1][0]:coords.reverse()
    ImageDraw.Draw(mask).polygon([(-20,-20),*coords,(280,-20)],fill=255)
    edge=np.asarray(mask.filter(ImageFilter.GaussianBlur(4)),dtype=float)[...,None]/255
    pixels=face*edge+cheek*(1-edge)
    # Actual cropped hair pigment. Fill beyond the temple/crown with the
    # subject's nearby hair to keep the studio backdrop off the rounded scalp.
    hair=sample(x,1.07-y*1.36)
    swatch=sample(.29+.42*x,-.02+.10*y)
    density=np.mean(hair,axis=-1)
    hair_level=min(np.percentile(swatch.mean(axis=-1),65),112)
    likely=np.clip((hair_level+47-density)/30,0,1)[...,None]
    hair=hair*likely+swatch* (1-likely)
    return Image.fromarray(np.uint8(np.clip(pixels,0,255))),np.rint(cheek).astype(int).tolist(),Image.fromarray(np.uint8(np.clip(hair,0,255)))

def warp_face(plate, info, frontal=False):
    if frontal:return register_frontal(plate,info)[:2]
    jaw = np.array(info["jaw"])
    if jaw[0, 0] > jaw[-1, 0]:
        jaw = jaw[::-1]
    eyes = sorted([np.array(info[k]) for k in ("leftEye", "rightEye")], key=lambda p: p[:, 0].mean())
    brows = sorted([np.array(info[k]) for k in ("leftBrow", "rightBrow")], key=lambda p: p[:, 0].mean())
    src = []; dst = []
    def add(x, y, point):
        dst.append([x, y]); src.append(point)
    for index, (x, y) in zip([0, 2, 4, 6, 8, 10, 12, 14, 16], [
        [.015,.48],[.03,.64],[.11,.80],[.26,.925],[.5,.985],[.74,.925],[.89,.80],[.97,.64],[.985,.48]]):
        add(x,y,jaw[index])
    for index, eye in enumerate(eyes):
        x = .285 if index == 0 else .715
        left, right = eye[eye[:,0].argmin()], eye[eye[:,0].argmax()]
        add(x-.098,.444,left);add(x+.098,.444,right)
        brow = brows[index]
        add(x, .354, (brow.min(axis=0) + brow.max(axis=0)) / 2)
    mouth = np.array(info["mouth"])
    mleft, mright = mouth[mouth[:,0].argmin()], mouth[mouth[:,0].argmax()]
    add(.31,.785,mleft);add(.69,.785,mright)
    add(.5,.806,(np.array([mleft,mright]).mean(axis=0)*.5 + mouth[mouth[:,1].argmax()]*.5))
    nose = np.array(info["nose"])
    add(.5,.64,np.mean(nose,axis=0));add(.5,.684,nose[nose[:,1].argmax()])
    center = np.mean([np.mean(e,axis=0) for e in eyes],axis=0)
    up = center-jaw[8]
    for x in [.11,.5,.89]:
        add(x,.035,center+up*.66+(jaw[-1]-jaw[0])*(x-.5)*.87)
    # Thin-plate interpolation uses a sparse control cage. The upper forehead
    # and temples fade into an actual cheek swatch where profile landmarks end.
    dst=np.array(dst);src=np.array(src)
    def kernel(diff):
        r2=(diff*diff).sum(axis=-1)
        return r2*np.log(r2+1e-12)
    n=len(dst); radial=kernel(dst[:,None]-dst[None,:])
    affine=np.column_stack((np.ones(n),dst))
    matrix=np.block([[radial+np.eye(n)*.00045,affine],[affine.T,np.zeros((3,3))]])
    coeff=np.linalg.solve(matrix,np.vstack((src,np.zeros((3,2)))))
    y,x=np.mgrid[0:FACE,0:FACE]/(FACE-1);points=np.stack([x,y],axis=-1)
    uv=(np.einsum("...i,ij->...j",kernel(points[:,:,None]-dst[None,None]),coeff[:n]) +
        np.einsum("...i,ij->...j",np.dstack((np.ones_like(x),x,y)),coeff[n:]))
    source=np.array(plate);h,w=source.shape[:2]
    xx=(uv[:,:,0]*(w-1)).clip(0,w-2);yy=(uv[:,:,1]*(h-1)).clip(0,h-2)
    ix=xx.astype(int);iy=yy.astype(int);a=(xx-ix)[:,:,None];b=(yy-iy)[:,:,None]
    pixels=source[iy,ix]*(1-a)*(1-b)+source[iy,ix+1]*a*(1-b)+source[iy+1,ix]*(1-a)*b+source[iy+1,ix+1]*a*b
    # Soften the strong directional lighting baked into the study while keeping
    # the marks around the eyes, lips and nose. The browser supplies its own light.
    cheek=np.median(np.vstack((pixels[143:173,48:74].reshape(-1,3),pixels[143:173,177:203].reshape(-1,3))),axis=0)
    # Use the cheek facing the camera on strongly turned portraits. The
    # profile side may contain background or hands outside the face.
    eye_width=[np.ptp(e[:,0]) for e in eyes]
    shown=0 if eye_width[0]>=eye_width[1] else 1
    far=x if shown==0 else 1-x
    blend=np.clip((far-.475)/.09,0,1)[:,:,None]
    if not frontal:
        pixels=pixels*(1-blend)+pixels[:,::-1]*blend
    blur=np.array(Image.fromarray(pixels.astype('uint8')).filter(ImageFilter.GaussianBlur(19)))
    pixels=(pixels+(cheek-blur)*.24)*1.06
    edge=np.minimum((.50-np.abs(x-.50))/.14,np.minimum((1.01-y)/.09,(y+.02)/.20))
    mix=np.clip(edge,0,1)[:,:,None]
    pixels=np.clip(pixels*mix+cheek*(1-mix),0,255)
    return Image.fromarray(pixels.astype('uint8')),np.rint(cheek).astype(int).tolist()


# Normalized front/back garment panels from the checked fit sheets. The front
# keeps button/twill/pocket information; the reverse uses the seam and yoke.
GARMENT_PANELS = {
    1:((.115,.15,.220,.425),(.045,.54,.14,.755)),
    2:((.120,.248,.216,.622),(.395,.236,.496,.626)),
    3:((.068,.303,.250,.755),(.778,.283,.946,.764)),
    4:((.095,.194,.211,.458),(.378,.199,.492,.463)),
}

def garment_panel(district,number,atlas,whole_look=None):
    if whole_look is not None:
        source, registration=whole_look
        if "panels" in registration:
            # These checked front/back bounds end at the hem. Each row narrows
            # between shoulder and waist to keep adjacent body/room pixels out.
            def reproject(spec):
                cx,top,bottom,shoulder,waist=spec
                y,x=np.mgrid[0:207,0:244]
                t=y/206
                widths=np.interp(t,[0,.13,.30,.73,1],[shoulder*.76,shoulder,shoulder*.91,waist*.92,waist])
                px=(cx+(x/243-.5)*widths)*source.width;py=(top+(bottom-top)*t)*source.height
                return np.asarray(source)[np.clip(py.astype(int),0,source.height-1),np.clip(px.astype(int),0,source.width-1)]
            front,back=[reproject(spec) for spec in registration["panels"]]
            angle=np.arange(244)/243*2*np.pi;ix=np.rint(121.5+np.sin(angle)*121.5).astype(int)
            tile=np.where(np.cos(angle)[None,:,None]>=0,front[:,ix],back[:,ix])
            atlas.paste(Image.fromarray(tile.astype('uint8')),(4,267))
            return
    style=COSTUMES[district][number-(15 if district=='shared' else 10)][0]
    fit=2 if style in ('apron','tartan','bib') else 3 if style in ('jacket','field','coat') else 4 if style=='coverall' else 1
    source=Image.open(APP.parents[1]/f'research/field-station-2026-11-24/cast-references/FIT-{fit:02}.webp').convert('L')
    panels=[]
    for box in GARMENT_PANELS[fit]:
        rect=tuple(round(v*(source.width if i%2==0 else source.height)) for i,v in enumerate(box))
        panel=source.crop(rect).resize((244,207),Image.Resampling.LANCZOS)
        raw=np.asarray(panel,dtype=float);center=np.median(raw)
        # Preserve the weave, pressed pleats, fasteners and yoke, while relighting
        # the grayscale textile pigment on the moving mesh in the game.
        panels.append(np.clip(211+(raw-center)*.77,102,255))
    if style in ('apron','tartan','bib'):
        tile=panels[0]
    else:
        angle=np.arange(244)/243*2*np.pi
        ix=np.rint(121.5+np.sin(angle)*121.5).astype(int)
        tile=np.where(np.cos(angle)[None,:]>=0,panels[0][:,ix],panels[1][:,ix])
    atlas.paste(Image.fromarray(tile.astype('uint8')).convert('RGB'),(4,267))

def bake(district, number, info, output, heads, young):
    addition=2<=number<=4 or district=="shared" and number==1
    if addition:
        plate,registration=young[f'{district}-{number:02}'];info=registration['face']
    else:
        plate=Image.open(APP / f"public/station-library/{district}/{number:02}.webp").convert('RGB')
    face, skin=warp_face(plate,info,frontal=addition)
    cast=0 if addition else CAST[district][number-(15 if district=="shared" else 10)]
    if cast:
        alternate, tone=heads[cast]
        # Heroes take the exact checked profile. Other occupations retain
        # individual weathering and expression in their registered pigment.
        original_weight=0 if (district,number) in {('home',10),('foundry',10),('fieldnotes',10),('after-hours',13),('out-there',10)} else .12+(number%3)*.06
        face=Image.blend(alternate,face,original_weight)
        skin=(np.array(tone)*(1-original_weight)+np.array(skin)*original_weight).astype(int).tolist()
    whole_look=young.get(f"{district}-{(number if addition else 1):02}") if addition or YOUNG.get(district)==number else None
    hair=None
    if whole_look is not None:
        source, registration=whole_look
        face,skin,hair=register_frontal(source, registration["face"])
    if (district,number)==('fieldnotes',10):
        # Nearby cameras see sculpted lids, freckles of light in the eyes,
        # and a modelled moustache. Only broad warm/cool facial planes come
        # from the source portrait, with no photographed features or highlights.
        smoothed=face.filter(ImageFilter.GaussianBlur(9)).resize((24,24),Image.Resampling.BOX)
        wash=np.asarray(smoothed,dtype=float)/np.maximum(np.asarray(skin,dtype=float),1)
        wash=np.clip(244+np.round((np.clip(wash,.55,1.08)-1)*84/3)*3,200,251).astype('uint8')
        face=Image.fromarray(wash).resize(face.size,Image.Resampling.BICUBIC)
        # Crop colour supplies the groom. Its wave direction and density live
        # in a broad, low-contrast tonal map that wraps around the sculpt.
        curls=ImageOps.grayscale(hair.filter(ImageFilter.GaussianBlur(2.1))).resize((48,48),Image.Resampling.BOX)
        curls=ImageOps.autocontrast(curls,cutoff=4).point(lambda v:165+round(v/42)*14)
        hair=curls.resize(hair.size,Image.Resampling.BICUBIC).convert("RGB")
    atlas=Image.new('RGB',(768,SIZE),'white');atlas.paste(face,(0,0))
    if hair:atlas.paste(hair,(512,0))
    source=APP/'public/station-materials/mobile'
    slots=['shared-05','fieldnotes-34','after-hours-31','press-birch']
    for index,key in enumerate(slots):
        file=source/key/'color.webp'
        if index in (0,1):
            file=APP/'public/station-materials/closework'/('indigo-twill.webp' if index==0 else 'flax-workwear.webp')
        if not file.is_file():raise FileNotFoundError(file)
        fabric=ImageOps.grayscale(Image.open(file).resize((248,120), Image.Resampling.LANCZOS))
        fabric=ImageOps.autocontrast(fabric, cutoff=1).point(lambda k:205+k*50/255)
        yy,xx=np.mgrid[0:120,0:248]
        weave=(np.sin(xx*1.55+yy*.72)*2+np.sin(yy*1.17-xx*.3)*2) if index!=3 else 0
        stamp=Image.fromarray(np.clip(np.asarray(fabric,dtype=float)+weave,0,255).astype('uint8')).convert('RGB')
        atlas.paste(stamp,(260,4+index*128))
    garment_panel(district,number,atlas,whole_look)
    for slot in OWNERS.get(district,{}).get(number,()):
        photo=Image.open(APP/f'asset-src/authored/world-improvements/{district}/{district}-{slot:02}.webp').convert('RGB')
        bounds=SWATCHES[district][slot-5]
        area=tuple(round(a*(photo.width if j%2==0 else photo.height)) for j,a in enumerate(bounds))
        # Four isolated 120px cells give the fine fittings their own UVs. Give
        # each measured weave a little margin for minification at a distance.
        patch=photo.crop(area).resize((120,120),Image.Resampling.LANCZOS)
        if (district,number,slot)==('fieldnotes',10,7):
            # The rolled cuff uses its photographed cloth weave. Put the actual
            # denim dye on the mesh so skin in the fitting study cannot tint it.
            weave=ImageOps.grayscale(patch)
            patch=ImageOps.autocontrast(weave,cutoff=2).point(lambda v:215+v*40/255).convert("RGB")
        atlas.paste(patch,(514+((slot-5)%2)*126,258+((slot-5)//2)*126))
    key=f"{district}-{number:02}";atlas.save(output/(key+'.jpg'),quality=94,subsampling=0)
    return key,skin

if __name__=='__main__':
    if len(sys.argv)==4 and sys.argv[1]=='--face':
        district,number=sys.argv[2].split('/')
        source=Image.open(APP/f"public/station-library/{district}/{int(number):02}.webp").convert('RGB')
        points=json.loads(Path(__file__).with_name("portrait-registration.json").read_text())['studies'][sys.argv[2]]
        face,tone=warp_face(source,points)
        destination=Path(sys.argv[3]);face.save(destination)
        destination.with_suffix('.json').write_text(json.dumps(tone))
        sys.exit(0)
    registration=json.loads(Path(__file__).with_name("portrait-registration.json").read_text())
    features=registration["studies"]
    out=Path(sys.argv[1]);out.mkdir(parents=True,exist_ok=True);tones={}
    head_files=APP.parents[1]/'research/field-station-2026-11-24/cast-references'
    heads={}
    for name,landmarks in registration["heads"].items():
        source=Image.open(head_files/(name+'.webp')).convert('RGB')
        heads[int(name[-2:])]=warp_face(source,landmarks,frontal=True)
    young={}
    outfits=json.loads(Path(__file__).with_name('cast-registration.json').read_text())
    for key,registration in outfits.items():
        district=key.rsplit('-',1)[0]
        source=Image.open(APP/f'asset-src/authored/world-improvements/{district}/{key}.webp').convert('RGB')
        young[key]=(source,registration)
    for name,landmarks in features.items():
        district,n=name.split('/');key,skin=bake(district,int(n),landmarks,out,heads,young);tones[key]=skin
    for key,(_,reg) in young.items():
        district,n=key.rsplit('-',1)
        if int(n)>1 or district=='shared':
            k,skin=bake(district,int(n),reg['face'],out,heads,young);tones[k]=skin
    (out/'skin-tones.json').write_text(json.dumps(tones))
