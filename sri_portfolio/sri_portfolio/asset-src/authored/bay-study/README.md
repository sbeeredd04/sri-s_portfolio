# Explore environment comparison

Open `/explore?light=dusk`. Pause with P, then press B to switch between Studio and Original. Desktop has a pair of buttons below the view selector. The phone control shows the current finish with a swap arrow. Use `/explore?light=dusk&finish=original` to start in Original. Try the Home desk for the water and skyline, the Fieldnotes desk for the floor and trees, and the World map for the wake.

## What stays fixed

Original uses the rendering from main at `cadab557`. Both looks use one Three.js scene, the same rendered GLBs, the same camera, character, physics, routes, tide, weather and clock. Switching restores material references in place. It never starts a second canvas. The low and high tiers use the same coordinates. The wildlife in Studio only appears by daylight and dusk outside heavy rain. Press P for a stationary comparison.

## Rebuild the editor file and the browser assets

Run in `sri_portfolio/sri_portfolio` with the locked npm dependencies installed, Blender 5.2 and uv on PATH. Python packages for the offline bakes are pinned in the script. Use `BLENDER` to point to an alternative Blender executable.

```sh
bash asset-src/authored/bay-study/rebuild.sh --assemble
```

The script creates `../../output/bay-study/Tideglass.blend`. It refuses to overwrite a master on assembly. Use a fresh `BAY_STAGE` path to import changed geometry. To keep your edits, save the packed file in Blender and run the following command.

```sh
bash asset-src/authored/bay-study/rebuild.sh --rebake
```

1. `prepare.mjs` decompresses the shipping Meshopt GLBs using glTF Transform, converts embedded images to PNG and expands the web renderer’s deck and rail instances for offline ray queries. Every building, annex and pier comes from the same survey as Explore.
2. `assemble.py` groups the static assets by district in a metric Blender scene. Blender XYZ corresponds to Three.js X, −Z, Y. Lights live in the Light studies collection. Edit the day, dusk and night sun energy and colour, then adjust the fill, haze and probe properties on each object. Mark transparent or nonphysical materials with the sky_blocker property off.
3. `bake.py` casts 48 hemisphere rays per covered texel on a 12.5 cm grid. It records sky visibility and directional shading across the full boardwalk, including local paving. The stage is for light and occlusion authoring. Change building shapes in the original `scripts/blender/tide_*.py` sources and update the corresponding survey and clearance tests before reassembling. Editing a mesh in the lighting file alone changes the bake only.
4. `pack.py` builds the sky transfer map, the plank relief from the existing boardwalk fir plate, and a 32-slice cloud bake. The runtime uses the same advected cloud field for the sky, glass, sun on the pier and full-quality ocean. Read the [building finish recipes](../bay-surfaces/README.md) and [coastal bakes](../bay-landscape/README.md) for map sources and scale. The [spectrum](../bay-tide/bake.py) supplies the short waves, breaking edges and wake. The original displaced surface still sets buoyancy.
5. Edit [western-gull.blend](../bay-gull/western-gull.blend) in its glide pose. Keep the two relative shape keys, painted vertex colour and one mesh. The pipeline runs [export.py](../bay-gull/export.py) to preserve edits. Running `bay-gull/build.py` separately regenerates the original loft and overwrites the edited bird. The client banks two or three instances on a shared flight path and samples the water clock.
6. Run `npm test`, `npm run check` and `npm run build`. Inspect each look, especially the first switch, close-up rooms, paused camera, weather, waterline and return journey. Check the mobile controller and the unchanged reading route.

## Cost

The comparison branch fetches the study payload on Explore even when starting in Original so both looks are ready. Assets are retained for repeated swaps until the scene is released. This is a visual comparison. Use a cold main build for the baseline download and memory cost.

| Explore tier at entry | Study asset bytes including wildlife | Estimated texture storage with mipmaps |
| --- | ---: | ---: |
| Compact, below 570 CSS px | 1,640,936 | 42.6 MiB |
| Full | 3,244,342 | 96.1 MiB |

The estimates count the distinct optional plates as RGBA8, including existing stone maps. They exclude original assets, driver overhead, CPU copies and render targets. They are not a measurement of device memory. The comparison adds no full-screen pass. The flock uses one instanced batch per visible pass.
