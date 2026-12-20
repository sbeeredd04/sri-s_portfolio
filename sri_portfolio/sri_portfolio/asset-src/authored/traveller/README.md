# Explore character

`traveller.blend` is the production master for the player in Explore. The rig, clothes, accessories, expressions and textures are in the file. Work at metre scale in Blender 5.2.2 LTS. The root is at the soles. The character faces Blender −Y. A glTF export faces +Z in Three.js.

Select the Traveller armature in the Outliner. In the Nonlinear Animation editor, solo one track to preview it. The file opens on Idle. The other tracks are Walk, Jog and Run, each with a duplicate end key to close its loop. The game drives the root and adjusts the final planted foot. Keep the ankle pivots, root stride properties, track names, boot weights and the 0.49 m collision radius together.

## Edit and publish the asset

From the app directory, with its Node dependencies installed and Blender on PATH, run

```sh
src=asset-src/authored/traveller
sh "$src/rebuild.sh"
node --test tests/tide-walker.test.mjs
```

The first command after the path assignment exports to a temporary file, repacks textures as WebP, applies meshopt compression and replaces `public/tide/traveller.glb` only on success. Pass a different .blend and an output path to compare an edit locally. Only the packed GLB belongs in public. The old `walker.glb` stays as a motion regression fixture. Explore fetches only the new character.

The rig shares bone names with the original waterfront controller. The shoulder bag with its bridge emblem and the refitted hood are carried forward. The mesh and garments can now be edited directly. Keep the following shape keys when changing topology.

| Object | Runtime controls |
| --- | --- |
| Human_HeadAndNeck | Blink, Smile |
| Lashes | Blink, synchronized to the eyelid |
| Eyes | LookLeft, LookRight |
| Tide_Curls, HairStrands | Wind |
| Human_Hands | Curl |
| Human_Trousers | Knee_L, Knee_R |
| Human_Shirt, Storm_Hood | Lift, Trail |

Three.js blends the four clips. The browser uses springs and shape keys for fabric and hair, plus knee correction and two-bone foot placement. There is no runtime cloth simulation. The primary visible walking checks are a relaxed stance, weight transfer, a straightening support leg, clearance at the passing knee, a flat heel contact and a clean release at the toe. Inspect front, side and rear at both camera distances after any edit.

## Fitting the traveller

The shoulder line, chest and waist are shaped in the jacket itself. Keep the shoulder straps and hood fitted to that surface. The lower sleeves sit close to the hem in the rest pose. Restrict weight transfer to the connected sleeve here, since proximity to the hips can cause the sleeve to stretch across the body when running. Check the full swing in Walk, Jog and Run. The GLB tests sample every jacket triangle at 32 points in each clip and flag edges longer than 5 cm.

The Idle action adds a small weight shift through the upper spine, unequal shoulder heights and relaxed elbows. Edit the action separately from Walk, Jog and Run. The jaw, nose and eyelids were fitted against the About and SoDA photos. The test measures nose and chin height relative to eye spacing on the decoded mesh. Edit the rested lid and shortened lash together. Keep Blink fully closed on both meshes. The front sweep, temples and 24 fine strands share the base and Wind shapes. Keep both ends of each strand root attached to its parent lock through both shapes. The walker test checks the join above the ear on the right side of the portrait, where a gap used to show through the cutout layer. Check both temples in the three-quarter views when reshaping the head.

At rest the eyes briefly lead the chin toward a nearby exhibit within the forward field of view. The driver uses the exhibit’s own target and stand coordinates. Movement releases the glance and reduced motion disables it. Keep that additive motion out of the baked clips.

The base hand has a relaxed partial curl. The driver opens the upper arms around each clavicle as the pace increases, from zero at rest to about six degrees in a sprint. Check clearance in the browser as well as the Blender preview, which only plays the source clips. The walker test checks the deformed fingers and trousers for intersections at 120 Hz through three changes of pace.

The face and swept fringe are a stylized interpretation of Sri’s event photo in About. The skin map is shared by the face and hands. The head also carries a Complexion point colour attribute for subtle shading at the eyes, nose, cheeks, mouth and ears. The exporter includes this layer as COLOR_0. Use the Color Attribute node to preview it with the skin map in Blender and keep the export material connected as supplied. For skin, hair, waves, lashes and brows, edit the constant second colour of the Blender Multiply node at full strength. `export.py` passes the linear tint to `pack.mjs` for the glTF base colour factor.

## Replace a recording

The optional command below writes a new file. It regenerates the three movement tracks from the measured channels in `locomotion.json` and the current shoe geometry. It keeps Idle. The routine shares the existing stride constraints and NLA writer in `scripts/blender`. Running it discards manual edits to those three movement tracks in the new copy.

```sh
src=asset-src/authored/traveller
scratch=$(mktemp -d)
blender --factory-startup -b "$src/traveller.blend" --python-exit-code 1 -P "$src/retarget.py" -- "$scratch/review.blend"
sh "$src/rebuild.sh" "$scratch/review.blend" "$scratch/review.glb"
```

## Geometry and surface credits

The base topology, sculpt targets, eye and hand data are derived from [MakeHuman MPFB 2.0.18 CC0 asset data](https://github.com/makehumancommunity/mpfb2/blob/v2.0.18/LICENSE.ASSETS.md). The [MakeHuman Community system asset pack](https://static.makehumancommunity.org/assets/assetpacks/makehuman_system_assets.html) provided male_casualsuit05, shoes06, the high-poly eyes and brown_eye, eyebrow009, eyelashes01, short02 and young_asian_male. Asset credits include Data Collection AB, Joel Palmius and Jonas Hauquier, 2020. The fitted proportions, facial sculpt, wavy hair, beard treatment, garment maps, corrective shapes and retargeting are specific to this portfolio.

## Traveller motion

The primary avatar uses three in-place cycles retargeted from 120 Hz human recordings. The browser plays the baked GLB clips through Three.js. It does not download the original capture files or run the Blender rig solver.

| Clip | CMU trial | Left, right, next left contact frames | Baked samples per cycle |
| --- | --- | --- | --- |
| Walk | 07_01 | 59, 124, 190 | 28 |
| Jog | 02_03 | 54, 100, 148 | 24 |
| Run | 09_11 | 8, 53, 98 | 32 |

The reference pose is frame zero. Each side has separate measurements. The conversion removes heading and forward travel, filters marker noise, and carries the remaining pelvis motion, torso rotation, arm swing, free ankle and foot roll into the avatar's bind space. The Blender solver remaps the stride to the game's actual walkable distances, limits reach for the backpack and collision radius, and plants the boots using the mesh sole. The final clips therefore combine capture with authored timing, ground constraints, and two-bone leg IK. The standing pose remains authored separately.

### Rebuild the capture data

The optional capture rebake uses `tide_capture.py` and its neighbouring `locomotion.json`. To regenerate the JSON, download the three BVHs from [the pinned mirror](https://github.com/una-dinosauria/cmu-mocap/tree/09a07f54f3bbb58797325f009282d0b2048a2871/data). Copy `007/07_01.bvh`, `002/02_03.bvh` and `009/09_11.bvh` into one scratch directory. From there run `uv run --with scipy --with numpy /path/to/prepare_capture.py`. The script checks the SHA-256 hashes before processing and writes the JSON beside itself.

### Source

The data used in this project was obtained from [mocap.cs.cmu.edu](https://mocap.cs.cmu.edu/). The database was created with funding from NSF EIA-0196217. Bruce Hahne at cgspeed converted the original CMU recordings to BVH. CMU permits inclusion in products, including commercial products. Direct resale of the motion data is prohibited, including converted data.
