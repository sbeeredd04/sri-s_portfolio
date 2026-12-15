"""Rebake only the three travelling clips in a new copy of the Blender master."""

import sys
from pathlib import Path
from types import SimpleNamespace

import bpy

here = Path(__file__).resolve().parent
sys.path[:0] = [str(here), str(here.parents[2] / "scripts/blender")]
import tide_walker as kit
from tide_capture import capture_pose

dest = Path(sys.argv[sys.argv.index("--") + 1]).resolve()
if dest.exists() or dest.suffix != ".blend":
    raise ValueError("Provide a new .blend destination to preserve hand-edited motion")

rig = bpy.data.objects["Traveller"]
anim = rig.animation_data
tracks = anim.nla_tracks
if anim.action or {t.name for t in tracks} != {"Idle", *kit.GAITS}:
    raise ValueError("Expected one idle track and three named travel tracks")
shoes = {
    side: SimpleNamespace(
        verts=[
            v.co.copy() for v in bpy.data.objects["Human_Shoe_" + side].data.vertices
        ]
    )
    for side in ["L", "R"]
}
for track in list(tracks):
    track.is_solo = False
    track.mute = True
    if track.name == "Idle":
        continue
    action = track.strips[0].action
    tracks.remove(track)
    if action.users == 0:
        bpy.data.actions.remove(action)

# Share the metre-scale foot-roll constraints and NLA writer. No mesh or
# apparel generation runs when working with the production character.
kit.posture = lambda rig, shoes, phase, name: capture_pose(
    rig, shoes, phase, name, kit.step
)
for name, (frames, contact, travel, *_) in kit.GAITS.items():
    stride = rig.parent[name.lower() + "Stride"]
    if abs(stride - travel * frames / contact) > 1e-5:
        raise ValueError(f"{name} no longer matches the game stride")
    kit.motion(rig, shoes, name, frames)
tracks["Idle"].mute = False
bpy.context.scene.frame_set(0)
bpy.ops.wm.save_as_mainfile(filepath=str(dest), compress=True)
