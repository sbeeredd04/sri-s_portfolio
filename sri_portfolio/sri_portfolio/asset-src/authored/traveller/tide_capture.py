"""Transfer three CMU captures to the metre-scale NightWalker bind pose.

Blender-only. The ankle constraints are shared with the in-game foot plant.
The right and left limbs have separate measured tracks, no mirrored poses.
"""

from pathlib import Path
import json
from math import sin, cos, radians, sqrt, pi
from mathutils import Quaternion, Matrix
import bpy
import build_soft_human as actor

CLIPS = json.loads(Path(__file__).with_name("locomotion.json").read_text())["clips"]


def mix(a, b, t):
    return a + t * (b - a)


def sat(v):
    return max(0.0, min(1.0, v))


def capture_pose(rig, shoes, t, gait, step):
    for pb in rig.pose.bones:
        pb.matrix_basis = Matrix.Identity(4)
    bpy.context.view_layer.update()
    clip = CLIPS[gait]
    frame = round(t * clip["samples"]) % clip["samples"]
    index = ["Walk", "Jog", "Run"].index(gait)

    def sample(key):
        return clip["channels"][key][frame]

    # Longer reaches on this rig put the captured shoulder apex ahead
    # of the matching ankle. Rephase the pump to meet the retimed contact.
    def arm_channel(side, j, lo, hi):
        track = [v[j] for v in clip["channels"]["arm" + side]]
        return mix(
            lo,
            hi,
            (track[frame - [0, 3, 4][index]] - min(track)) / (max(track) - min(track)),
        )

    def aim(name, yaw, pitch, roll, point=None):
        rest = rig.data.bones[name]
        q = (
            Quaternion((0, 0, 1), radians(yaw))
            @ Quaternion((1, 0, 0), radians(pitch))
            @ Quaternion((0, 1, 0), radians(roll))
        )
        actor.set_world(
            rig,
            name,
            point if point is not None else rig.pose.bones[name].head.copy(),
            q @ rest.matrix_local.to_quaternion(),
        )
        return q

    # Measured pelvis sway and counter-rotation. Narrow the pitch and lateral
    # excursions for the shorter target skeleton and the backpack load.
    dx, dy, dz = sample("Hips")
    # BVH +Z is Blender -Y. Convert signed roll about the travel axis.
    yaw, pitch, bank = sample("HipsR")
    pos = actor.V(dx * 0.00095, 0, dz * 0.00024)
    hips = rig.data.bones["Hips"]
    root = hips.head_local + pos
    q = aim("Hips", yaw * 0.72, pitch * 0.64, -bank * 0.24, root)
    # Centre the hip-height signal on the new leg length. Project support
    # down where necessary for reach, preserving a little knee flexion.
    dy = dy * [0.73, 0.46, 0.65][index] - [23, 33, 46][index]
    base = dy * 0.001
    anchors = []
    high = 1.0
    for sign, side in [(1, "L"), (-1, "R")]:
        phase = (t + (0 if side == "L" else 0.5)) % 1
        ankle, angle = step(shoes[side], side, phase, gait)
        # About a millimetre of clearance during the short touchdown
        # interval offsets the dipped sole between linear GLB samples.
        if index and phase < 0.085:
            ankle.z += 0.0012 * (1 - actor.smooth(0.04, 0.085, phase))
        knee, toe, z, x, _ = sample("leg" + side)
        k = [15 / 28, 9 / 24, 7 / 32][index]
        u = sat((phase - k) / (1 - k))
        swing = sin(pi * u) ** 2
        # Keep the existing contact line in stance. Blend the recorded free
        # ankle into the stride in the air, returning with zero tangent error.
        if swing > 0:
            ankle.x = mix(ankle.x, sign * (0.05 + abs(x) * 0.00048), swing * 0.62)
            ankle.y = mix(
                ankle.y, -z * [0.00085, 0.00075, 0.00064][index], swing * 0.57
            )
            roll = mix(angle, radians(toe), swing * [0.55, 0.57, 0.49][index])
            origin = actor.V(sign * 0.093, 0.09, 0)

            def support(r):
                rot = Quaternion((1, 0, 0), r)
                return min((rot @ (v - origin)).z for v in shoes[side].verts)

            ankle.z += support(angle) - support(roll)
            angle = roll
        thigh = rig.data.bones["Thigh_" + side]
        hip = root + q @ (thigh.head_local - hips.head_local)
        a, b = thigh.length, rig.data.bones["Shin_" + side].length

        def level(flex):
            distance2 = a * a + b * b + 2 * a * b * cos(radians(flex))
            return (
                sqrt(
                    max(0, distance2 - (hip.x - ankle.x) ** 2 - (hip.y - ankle.y) ** 2)
                )
                + ankle.z
                - hip.z
            )

        high = min(high, level(5))
        # Keep the supporting leg long through contact and the passing pose.
        if index == 2 and phase < 0.5:
            # Keep the free-flight trajectory smooth across both contacts.
            # Use a shorter spring compression on the fast target stride.
            beat = (phase - 0.1) % 0.5
            flight = actor.smooth(0, 0.19, beat) * (1 - actor.smooth(0.19, 0.5, beat))
            base = mix(-0.071 + 0.058 * flight, base, 0.14)
        if index == 0 and phase < 0.5:
            base = mix(base, level(8), 1 - actor.smooth(0, 0.1, phase))
            weight = actor.smooth(0.15, 0.25, phase) * (
                1 - actor.smooth(0.38, 0.49, phase)
            )
            base = mix(base, level(6.3 + sat(knee / 20) * 1.8), weight)
        elif index == 1 and abs(phase - k) < 0.07:
            base = mix(base, level(11), 1 - actor.smooth(0, 0.07, abs(phase - k)))
        elif index == 2 and 0.14 < phase < 0.35:
            base = mix(
                base,
                level(14),
                actor.smooth(0.14, 0.213, phase)
                * (1 - actor.smooth(0.25, 0.28, phase)),
            )
        anchors.append((side, ankle, angle, sign))
    root.z += min(base, high)
    actor.set_world(rig, "Hips", root, q @ hips.matrix_local.to_quaternion())
    for side, ankle, angle, sign in anchors:
        actor.solve_leg(rig, side, ankle, angle)
        actor.rotate_world(
            rig.pose.bones["Foot_" + side],
            (0, 0, 1),
            sign * [0.055, 0.023, 0.009][index],
        )

    lean = [2.6, 6.4, 10.2][index]
    s = sample("SpineR")
    c = sample("Spine1R")
    h = sample("HeadR")
    aim("Spine", s[0] * 0.8, lean * 0.68 + s[1] * 0.55, -s[2] * 0.63)
    aim("Chest", c[0] * 0.78, lean + c[1] * 0.6, -c[2] * 0.85)
    aim("Neck", mix(c[0], h[0], 0.55), lean * 0.55 + h[1] * 0.44, -h[2] * 0.44)
    aim("Head", h[0] * 0.8, lean * 0.22 + h[1] * 0.55, -h[2] * 0.55)
    # Retarget sagittal arm reach and abduction independently. The incoming
    # BVH uses a T pose. Here each forearm starts relaxed beside the torso.
    for side, _, __, sign in anchors:
        shoulder = arm_channel(side, 0, *[(-19, 26), (-8, 39), (-3, 54)][index])
        elbow = arm_channel(side, 2, *[(-38, 15), (-66, 5), (-111, -5)][index])
        rot = sample("arm" + side)
        upper = sign * max(4, min(9, 7 + sign * rot[1] * 0.22))
        outer = sign * min(14, max(1, 6 - sign * rot[3] * 0.4))
        actor.rotate_world(
            rig.pose.bones["Clavicle_" + side],
            (0, 1, 0),
            radians(0.055 * sign * shoulder),
        )
        aim("UpperArm_" + side, 0, shoulder + 2.6, sign * 10 - upper)
        aim("Forearm_" + side, 0, elbow + 3.6, outer)
        aim("Hand_" + side, -sign * [10, 15, 22][index], elbow + 9, sign * 5)
