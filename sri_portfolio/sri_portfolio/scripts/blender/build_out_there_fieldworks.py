"""Generate shoreline field buildings, instruments, and ecology at surveyed trail stations.
Usage: blender -b --python build_out_there_fieldworks.py -- output.glb output.blend
"""
import json
import math
import sys
from pathlib import Path
import bpy

sys.path.insert(0,str(Path(__file__).parent))
from woodland_mesh import Surface,material,world,v
from woodland_structures import house,blind,beam
from woodland_proofs import proofs
from woodland_field_studies import ground_studies,trail_joints
from woodland_instruments import platform,boardwalk,canoe,carrier,level,sampling_case,sketchkit
from woodland_ecology import alder,seep,nursewood,fern,fescue,grove_floor

APP=Path(__file__).resolve().parents[2]
layout=json.loads((Path(__file__).parent/"outthere-fieldwork-layout.json").read_text())
sites={s["id"]:s for s in layout["sites"]}
raw,blend=map(Path,sys.argv[sys.argv.index("--")+1:])
bpy.ops.wm.read_factory_settings(use_empty=True)
materials=APP/"public/station-materials/mobile"
cedar=material("Field cedar · shared 08",materials/"shared-08/color.webp")
hardware=material("Field equipment · oil, optical glass and brass",roughness=.69)
rock=material("Bank · plate 33 lichen granite",materials/"out-there-33/color.webp")
bark=material("Woodland · plate 32 weathered trunk",materials/"redwood-bark/color.webp")
gravel=material("Creek · plate 34 damp gravel",materials/"out-there-34/color.webp")
duff=material("Grove floor · plate 29 forest duff",materials/"forest-duff/color.webp")
flora=material("Wild understory · local leaf pigments")
def group(name,plate,site=None):
    obj=bpy.data.objects.new(name,None)
    bpy.context.scene.collection.objects.link(obj)
    if plate:obj["plate"]=plate
    if site:
        obj.location=world((site["x"],site["base"],site["z"]))
        obj.rotation_euler.z=site["yaw"]
    return obj

def building(id,plate,label):
    site=sites[id];root=group(f"Fieldwork_{plate:02}_{label}",plate,site)
    boards,trim,stone=Surface(),Surface(),Surface()
    if id=="blind":
        blind(boards,trim,stone,site)
    elif id=="jetty":
        platform(boards,trim,site)
    else:house(boards,trim,stone,site,id)
    boards.object(label+"_Cedar",cedar,root)
    trim.object(label+"_Fittings",hardware,root)
    stone.object(label+"_Stone",rock,root)
    return root

for id,plate,label in [("shake-lodge",2,"ShakeLodge"),("blind",3,"CameraBlind"),("storm",5,"StormShelter"),
                       ("gauge",6,"InletGauge"),("cable",7,"CableHouse"),("jetty",8,"ResearchJetty"),
                       ("warming",9,"WarmingHut")]:
    building(id,plate,label)
wood,trim=Surface(),Surface()
walk=group("Fieldwork_04_WetlandWalk",4)
boardwalk(wood,trim,sites["boardwalk"])
wood.object("FloatingWalk_Deck",cedar,walk);trim.object("FloatingWalk_Fittings",hardware,walk)
for name,plate,siteId,fn in [("FrameCanoe",18,"jetty",lambda a,b:canoe(a,b,sites["jetty"])),
                             ("CableCarrier",20,"cable",carrier),("LevelAndStaff",21,"storm",lambda a,b:level(a,b,(.48,.16,.22))),
                             ("WatershedCase",22,"gauge",lambda a,b:sampling_case(a,b,(.39,.85,1.17))),
                             ("HandLensAndStool",23,"warming",lambda a,b:sketchkit(a,b,.57,.18,1.66))]:
    root=group(f"Fieldwork_{plate:02}_{name}",plate,sites[siteId])
    wood,trim=Surface(),Surface();fn(wood,trim)
    if plate==22:
        wood.box((.39,.808,1.15),(.72,.084,.48),"D4C5A8")
        for x in (.15,.63):beam(wood,(x,.46,.97),(x,.78,1.32),.074,.064,"C7BA98")
    if plate==23:
        wood.box((.8,.126,1.62),(1.29,.108,.69),"C2AB87")
        for x in (.28,1.32):wood.box((x,-.038,1.89),(.084,.33,.081),"C7BA98")
    wood.object(name+"_Wood",cedar,root)
    trim.object(name+"_Work",hardware,root)
fallen=group("Fieldwork_38_FallenRedwood",38,sites["fallen"])
wood,trim,leaves=Surface(),Surface(),Surface()
nursewood(wood,trim,leaves,sites["fallen"])
wood.object("Fallen_RootplateAndBole",bark,fallen);trim.object("Fallen_ShelfFungi",hardware,fallen);leaves.object("Fallen_Seedlings",flora,fallen)
for plate,fn,name,x,z in [(36,fern,"SwordFern",-.34,.82),(37,fescue,"Fescue",.40,-.73)]:
    root=group(f"Fieldwork_{plate:02}_{name}",plate,sites["fallen"]);leaves=Surface()
    for i in range(4):fn(leaves,x+.046*(i%2),-.045,z+.089*i,.46+i*.022,830+plate+i)
    leaves.object(name+"_Blades",flora,root)
bank=group("Fieldwork_39_AlderFork",39,{"x":-7.2,"z":39.02,"base":4.31,"yaw":.36});twigs=Surface();leaves=Surface()
alder(twigs,leaves,0,-.16,0,282);twigs.object("Alder_PeelingJunctions",hardware,bank);leaves.object("Alder_ToothedLeaves",flora,bank)
wet=group("Fieldwork_40_GroundwaterSeep",40,sites["seep"])
stone,silt,grasses,flow=Surface(),Surface(),Surface(),Surface()
spring_bed=json.loads((Path(__file__).parent/"outthere-spring-bed.json").read_text())
seep(stone,silt,grasses,flow,spring_bed)
stone.object("Seep_FracturedGranite",rock,wet)
silt.object("Seep_Gravel",gravel,wet)
grasses.object("Seep_Grass",flora,wet)
water_skin=material("Spring · shallow running water",roughness=.19)
water_skin.node_tree.nodes["Principled BSDF"].inputs["Alpha"].default_value=.49
flow.object("Seep_Outflow",water_skin,wet)

for index,study in enumerate(layout["floorStudies"]):
    substrate,leaf,wood=Surface(),Surface(),Surface()
    root=group("Fieldwork_29_ForestDuff_"+study["node"],29)
    grove_floor(substrate,leaf,wood,study,309+index)
    substrate.object("Duff_"+study["node"],duff,root)
    leaf.object("GroveOregonSorrelAndFern_"+study["node"],flora,root)
    wood.object("GroveSheddingLitter_"+study["node"],bark,root)
    if study["node"]=="pine_grove_12": ground_studies(root,(bark,hardware,flora,rock),study)
trail_joints(sites,group,cedar,hardware,rock,gravel)
proofs(sites["blind"],group,cedar,hardware,APP/"asset-src/authored/world-improvements/out-there")
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(blend),compress=True)
bpy.ops.export_scene.gltf(filepath=str(raw),export_format="GLB",export_extras=True,export_yup=True,export_vertex_color="ACTIVE",export_normals=True)
