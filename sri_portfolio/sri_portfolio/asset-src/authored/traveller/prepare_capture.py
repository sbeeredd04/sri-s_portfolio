"""Extract travel-aligned cycles from the CMU Graphics Lab BVH captures.

Run outside Blender with numpy + scipy. Supply the three original BVHs in
the working directory (files below the pinned mirror's data directory):
007/07_01.bvh, 002/02_03.bvh and 009/09_11.bvh. Retain their file names.
Use e.g. uv run --with scipy --with numpy prepare_capture.py. The JSON
belongs beside tide_capture.py and is read only at GLB build time.

Source: https://mocap.cs.cmu.edu/ (CMU Graphics Lab, NSF EIA-0196217).
Product inclusion permitted. Direct resale of the motion data is prohibited,
including converted data. See the full attribution and mirror link in JSON.
"""

from pathlib import Path
from hashlib import sha256
import json
import math
import numpy as np
from scipy.spatial.transform import Rotation
from scipy.ndimage import gaussian_filter1d


def load(path):
    parents = {}
    offsets = {}
    stack = []
    for index, line in enumerate(Path(path).read_text().splitlines()):
        tokens = line.split()
        if not tokens:
            continue
        k = tokens[0]
        if k == "ROOT" or k == "JOINT":
            name = tokens[1]
            parents[name] = stack[-1] if stack else None
        elif k == "End":
            name = None
        elif k == "{":
            stack.append(name)
        elif k == "}":
            stack.pop()
        elif k == "OFFSET" and name:
            offsets[name] = np.array([float(t) for t in tokens[1:]]) * 0.056444
        elif k == "CHANNELS":
            assert tokens[-3:] == ["Zrotation", "Yrotation", "Xrotation"]
        elif k == "Frame":
            fps = round(1 / float(tokens[-1]))
            break
    data = np.loadtxt(path, skiprows=index + 1)
    assert data.shape[1] == 3 + 3 * len(offsets)
    p = {}
    q = {}
    for i, (k, off) in enumerate(offsets.items()):
        r = Rotation.from_euler("ZYX", data[:, 3 + 3 * i : 6 + 3 * i], degrees=True)
        parent = parents[k]
        if parent:
            q[k] = q[parent] * r
            p[k] = p[parent] + q[parent].apply(off)
        else:
            q[k] = r
            p[k] = data[:, 0:3] * 0.056444
    return fps, p, q, offsets


def align(p, q):
    hips = p["Hips"]
    travel = hips[-1] - hips[0]
    axis = math.atan2(travel[0], travel[2])
    orient = Rotation.from_euler("Y", -axis)
    origin = hips[0].copy()
    origin[1] = 0.0
    return {k: orient.apply(v - origin) for k, v in p.items()}, {
        k: orient * v for k, v in q.items()
    }


# Frames are zero based. Select the heel plant as the ankle reverses direction,
# before the loading response. Suppress the BVH reference-pose frame at index 0.
clips = {
    "Walk": (
        "07_01",
        [59, 124, 190],
        28,
        "f8d82ea6ed1aab0cb7d9ee680f476b65471e2322e1da84add8a8527a2cb0b9a2",
    ),
    "Jog": (
        "02_03",
        [54, 100, 148],
        24,
        "6f4d38b92b041221030de2e1058903e0f7a8fa08f9c6c9efabf7df9a128011ac",
    ),
    "Run": (
        "09_11",
        [8, 53, 98],
        32,
        "1ecc12d8ae242f271d8e1b17ac9b204d1c71cb17d06ba881bc1915a5b72dc712",
    ),
}


def unit(v):
    return v / np.linalg.norm(v, axis=1, keepdims=True)


def extract(name, frames, n, digest):
    path = Path(name + ".bvh")
    if sha256(path.read_bytes()).hexdigest() != digest:
        raise ValueError("unexpected " + name + " input")
    fps, world, rot, _ = load(path)
    p, q = align(world, rot)
    start, _, end = frames

    # Align both steps to the engine's independent left and right contacts.
    # Subtract slow camera-space drift over the cycle before low-pass filtering.
    def cycle(a, center=False):
        f = np.arange(len(a))
        values = gaussian_filter1d(a, 1.65, axis=0)
        knots = np.interp(np.arange(n) / n, [0, 0.5, 1], frames)
        samples = np.stack([np.interp(knots, f, v) for v in values.T], axis=1)
        samples -= np.arange(n)[:, None] / n * (values[end] - values[start])
        # Truncate below the resampling limit and enforce a periodic derivative.
        spectrum = np.fft.rfft(samples, axis=0)
        spectrum[6:] *= 0
        if center:
            spectrum[0] = 0
        return np.fft.irfft(spectrum, n=n, axis=0)

    def joint(a, b):
        return unit(p[b] - p[a])

    # Torso rotations in heading, forward pitch, lateral roll order. Neutralise
    # each subject's resting posture before applying the new character pose.
    tracks = {"Hips": cycle(p["Hips"], True) * 1000}
    for k in ["Hips", "Spine", "Spine1", "Head"]:
        tracks[k + "R"] = cycle(q[k].as_euler("YXZ", degrees=True), True)
    for side, key in [("Left", "L"), ("Right", "R")]:

        def vec(a, b):
            return joint(side + a, side + b)

        a = vec("Arm", "ForeArm")
        b = vec("ForeArm", "Hand")
        hip = vec("UpLeg", "Leg")
        shin = vec("Leg", "Foot")
        toe = vec("Foot", "ToeBase")
        tracks["arm" + key] = cycle(
            np.degrees(
                np.stack(
                    [
                        np.arctan2(-a[:, 2], -a[:, 1]),
                        np.arcsin(a[:, 0]),
                        np.arctan2(-b[:, 2], -b[:, 1]),
                        np.arcsin(b[:, 0]),
                    ],
                    axis=1,
                )
            )
        )
        tracks["leg" + key] = cycle(
            np.stack(
                [
                    np.degrees(np.arccos(np.clip((hip * shin).sum(axis=1), -1.0, 1.0))),
                    np.degrees(np.arctan2(-toe[:, 1], toe[:, 2])) - 16,
                    (p[side + "Foot"][:, 2] - p["Hips"][:, 2]) * 1000,
                    (p[side + "Foot"][:, 0] - p["Hips"][:, 0]) * 1000,
                    p[side + "Foot"][:, 1] * 1000,
                ],
                axis=1,
            )
        )
    return dict(
        trial=name,
        frames=frames,
        Hz=fps,
        seconds=round((end - start) / fps, 5),
        strideMetres=round(p["Hips"][end, 2] - p["Hips"][start, 2], 5),
        samples=n,
        channels={k: v.round(3).tolist() for k, v in tracks.items()},
    )


if __name__ == "__main__":
    captures = {k: extract(*v) for k, v in clips.items()}
    data = {
        "credit": "The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217.",
        "source": "https://mocap.cs.cmu.edu/",
        "usage": "Permitted for inclusion in products. Do not resell the motion data directly.",
        "conversion": "Bruce Hahne, cgspeed BVH conversion",
        "mirror": "https://github.com/una-dinosauria/cmu-mocap/tree/09a07f54f3bbb58797325f009282d0b2048a2871/data",
        "coordinates": "+X anatomical left, +Y up, +Z travel. Positions in millimetres. Angles in degrees. Phase 0 left strike, 0.5 right strike.",
        "clips": captures,
    }
    Path(__file__).with_name("locomotion.json").write_text(
        json.dumps(data, separators=(",", ":")) + "\n"
    )
