"""Pixel registration of the fern proof and its reversed relief matrix."""
ATLAS = (608,240)
SHEET = (384,227)
EDITION = 203
PAPER_ART = (90,12)
DIE_ART = (396,12)

def atlas_uv(x,y):
    return (x/ATLAS[0],1-y/ATLAS[1])

def sheet_uv(u,v):
    return atlas_uv(u*SHEET[0],(1-v)*SHEET[1])
