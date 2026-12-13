"""Prepare the verified Higgsfield albedo plates as small repeatable real-time finishing maps."""
from pathlib import Path
from hashlib import sha256
import json
import numpy as np
from PIL import Image, ImageOps

app = Path(__file__).resolve().parents[1]
archive = app / 'asset-src/authored/world-improvements'
output = app / 'public/station-materials/world-finishes'
output.mkdir(exist_ok=True, parents=True)
# Keep the metal, fibre and pigment; do not tile the studies' labels/diagrams.
crops = {
    'home-21': (.26, .315, .68, .71),
    'home-22': (.56, .38, .617, .465),
    'home-23': (.489, .269, .569, .302),
    'foundry-21': (.24, .16, .42, .315),
    'foundry-22': (.18, .44, .72, .58),
    'foundry-23': (.29, .4, .53, .56),
    'foundry-26': (.391, .298, .625, .531),
    'after-hours-26': (.28, .845, .37, .925),
    'out-there-21': (.38, .22, .62, .55),
    'out-there-24': (.33, .34, .69, .69),
    'out-there-25': (.325, .39, .59, .655),
    'fieldnotes-26': (.53125, .4844, .614, .5664),
}
records = {}
for p in sorted(archive.glob('*/*.webp')):
    name = p.stem
    district, number = name.rsplit('-', 1)
    if not (district != 'shared' and int(number) in range(21,27) or name == 'shared-15'):
        continue
    # The source archive keeps the original PNG alongside a checked-in WebP derivative.
    backup = app.parents[1] / 'research/field-station-2026-11-24/source-library/originals'
    native = backup / district / (name + '.png')
    im = Image.open(native if native.is_file() else p).convert('RGB')
    if name in crops:
        x0,y0,x1,y1 = crops[name]
        im = im.crop((round(im.width*x0),round(im.height*y0),round(im.width*x1),round(im.height*y1)))
    # The transverse ramp is a narrow strip in the photograph. Keep its long grain.
    im = im.resize((512,512),Image.Resampling.LANCZOS) if name=='foundry-26' else ImageOps.fit(im,(512,512),method=Image.Resampling.LANCZOS)
    pixels = np.asarray(im).astype(float)
    for axis in (() if name in ('fieldnotes-22','out-there-23') else (0,1)):
        band = np.swapaxes(pixels,0,axis)
        for i in range(20):
            weight = .5*(1+np.cos(i*np.pi/20))
            mean = (band[i]+band[-i-1])*.5
            band[i] += weight*(mean-band[i])
            band[-i-1] += weight*(mean-band[-i-1])
    dest = output/(name+'.webp')
    Image.fromarray(np.uint8(np.clip(pixels,0,255))).save(dest,quality=82,method=5)
    # The shader treats this as the mean scene-linear albedo, so a sample can
    # keep its original painted base tint while gaining the actual source grain.
    albedo = pixels/255.
    linear = np.where(albedo <= .04045,albedo/12.92,((albedo+.055)/1.055)**2.4)
    records[name]={'hash':sha256(dest.read_bytes()).hexdigest()[:12],'bytes':dest.stat().st_size,'mean':[round(v,5) for v in linear.mean(axis=(0,1))]}
(app/'app/lib/world-surface-files.json').write_text(json.dumps(records,indent=2,sort_keys=True)+'\n')
print(f'{len(records)} authored finish maps; {sum(r["bytes"] for r in records.values()):,} bytes')
