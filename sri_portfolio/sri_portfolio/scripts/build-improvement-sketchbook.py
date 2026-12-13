"""Prepare lightweight sketchbook prints after the source register is complete."""
import json
from pathlib import Path
from PIL import Image

APP = Path(__file__).resolve().parents[1]
SOURCE = APP / "asset-src/authored/world-improvements"
OUT = APP / "public/station-library/studies"
OUT.mkdir(parents=True,exist_ok=True)
catalog = {}
def add(district, number, kind, subject, source):
    folder=OUT/district
    folder.mkdir(exist_ok=True)
    for suffix,width,quality in (("",1200,83),("-small",240,74)):
        out=folder / f"{number:02}{suffix}.webp"
        if not out.exists() or source.stat().st_mtime>out.stat().st_mtime:
            with Image.open(source) as original:
                image=original.convert("RGB")
                image.thumbnail((width,width),Image.Resampling.LANCZOS)
                image.save(out,quality=quality,method=5)
    title = subject.split(" age ")[0] if " age " in subject else subject.split(";")[0].split(",")[0]
    catalog.setdefault(district,[]).append(dict(number=number,kind=kind,title=title))
for item in json.loads((SOURCE/"jobs.json").read_text()):
    add(item["district"],int(item["id"].split("-")[-1]),item["kind"],item["subject"],SOURCE/item["file"])
for item in json.loads((APP/"asset-src/authored/district-library/editions.json").read_text()):
    add(item["district"],37,"edition",item["subject"],APP / "public/station-library/editions" / item["file"])
for district in catalog:
    catalog[district].sort(key=lambda item:item["number"])
(APP/"app/lib/world-improvement-sketchbook.json").write_text(json.dumps(catalog,ensure_ascii=False,separators=(',',':'))+'\n')
