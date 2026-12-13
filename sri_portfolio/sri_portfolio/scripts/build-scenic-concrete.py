"""Make the print shop's 2.8 m concrete casts from After Hours study 05."""
from pathlib import Path

import numpy as np
from PIL import Image

project = Path(__file__).resolve().parents[1]
source = project.parents[1] / "research/field-station-2026-11-24/source-library/originals/after-hours/original-after-hours-05.png"
plate = Image.open(source).convert("L")
width, height = plate.size
# The aggregate swatch is below the enamel between maple and the service wing.
crop = plate.crop((round(.673*width), round(.827*height), round(.719*width), round(.907*height)))
aggregate = np.asarray(crop.resize((128, 128)), dtype=float)
grain = np.block([[aggregate, aggregate[:, ::-1]], [aggregate[::-1], aggregate[::-1, ::-1]]])
grain -= np.median(grain)
rng = np.random.default_rng(5)
tile = np.zeros((1024, 1024))
for row in range(4):
    for col in range(4):
        tile[row*256:(row+1)*256, col*256:(col+1)*256] = np.roll(grain, rng.integers(256, size=2), axis=(0, 1))

y,x = np.mgrid[:1024,:1024]
# 1.4 m casts, 6 mm saw cuts and a narrow eased shoulder.
distance = np.minimum(abs((x+256)%512-256), abs((y+256)%512-256))
joint = np.where(distance < 1.5, -42, np.where(distance < 3, -14, np.where(distance < 4, 5, 0)))
cast = np.array([[0, 3],[-3, 1]])[y//512, x//512]
color = np.array([215., 210., 201.]) + (.44*tile + joint + cast)[:,:,None]
height_mm = .010*tile - 1.7*np.exp(-.5*(distance/1.5)**2)
dx = (np.roll(height_mm,-1,1)-np.roll(height_mm,1,1)) / (2*2800/1024)
dy = (np.roll(height_mm,-1,0)-np.roll(height_mm,1,0)) / (2*2800/1024)
normal = np.stack([-dx,dy,np.ones_like(dx)],axis=2)
normal /= np.linalg.norm(normal,axis=2,keepdims=True)
arm = np.stack([255-30*np.exp(-distance/2), 219 + .18*tile, np.zeros_like(dx)],axis=2)
for channel, values in (("color",color),("normal",(normal+1)*127.5),("arm",arm)):
    master = Image.fromarray(np.uint8(np.clip(values,0,255)))
    for directory, size in (("",1024),("mobile",512)):
        output = project / "public/station-materials" / directory / "scenic-forecourt"
        output.mkdir(exist_ok=True)
        master.resize((size,size),Image.Resampling.LANCZOS).save(output / (channel+".webp"), quality=88, method=6)
