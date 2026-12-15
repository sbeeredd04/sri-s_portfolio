"""Publish the edited gull without rebuilding the Blender asset."""
from pathlib import Path
import bpy

out=Path(__file__).resolve().parents[3] / "public/tide/study/gull.glb"
out.parent.mkdir(parents=True,exist_ok=True)
bpy.ops.export_scene.gltf(
    filepath=str(out),
    export_format="GLB",
    export_yup=True,
    export_animations=False,
    export_morph=True,
    export_morph_normal=True,
    export_materials="EXPORT",
    export_vertex_color="MATERIAL",
)
print(out, out.stat().st_size)
