# Bay landscape study

Run `node asset-src/authored/bay-landscape/bake.mjs` from the app root, then
`node --test tests/bay-landscape.test.mjs tests/tide-gardens.test.mjs`.
Use the repo's locked dependencies. Rebake when the coast, gardens or their
coordinate system changes.

## Sources

- `public/tide/{bay,gardens}.glb` supply the rendered triangles and survey
  transforms. Their authoring scripts are `scripts/blender/tide_bay.py` and
  `scripts/blender/tide_gardens.py`. The canopy plate projects these triangles
  into 224 metres square, starting at X −112 and Z −104. Red stores a
  twelve-direction horizon estimate, green stores foliage density and blue
  stores crown height. Keep the transform in `app/lib/bay-landscape.mjs`
  aligned with the bake. These are data channels in linear space.
- The tileable ridge relief and albedo are original. Warped periodic fields
  shape folds and watercourses at three scales. Glens receive warmer green
  scrub while exposed ribs show bare strata. The normal plate records
  tangent-space slopes of the same height function. The ridges retain their
  authored geometry, skyline, vertex tints and fog.
- The botanical atlas at `sedge.webp` contains original curved grass blades
  and seed heads (first 192 rows), six oak sprays (next 416 rows) and six
  cypress sprays (final 416 rows). The tree cells store signed X and Y
  tangent slopes in R and G, diffuse reflectance in B and coverage in A.
  The sRGB encode matches the colour sampler. Each subset uses a separate UV
  transform on the same source texture. The shader recovers the two slopes
  from the diffuse lookup and uses Three's tangent frame to light each fold.
  Keep the source image and GLSL decode in sync when rebaking.
- Bark, foliage and sedge use the same gust field advected by accumulated wind
  travel. The free tips have an additional, faster motion. The combined
  displacement stays inside the existing 12 cm culling allowance. The clock
  is the bay clock, so still frames and paused weather stay in sync.
- `public/station-materials/redwood-bark/color.webp` is the repo's out-there
  plate 32. The garden GLB supplies its matching normal.
- `public/materials/dirt-trail/` is [Rocky Trail](https://polyhaven.com/a/rocky_trail)
  by Amal Kumar, Poly Haven, CC0. Colour and normal are resampled together.
  The cliff maps reuse [Rock026](https://ambientcg.com/a/Rock026) by
  ambientCG, CC0. Both source entries are in `public/models/CATALOG.json`.

## Cost and comparison

The pass temporarily swaps twelve materials. It keeps each existing draw,
index buffer, position and transform intact. It adds a single canopy lookup
on near terrain and foliage, and uses the existing bark normal on cypresses.
Compact devices use the first five URLs and retain the original cliff and
foliage plates and the original gravel normal. The tests measure transferred
texture sizes and estimate uncompressed RGBA8 memory including mipmaps. They
do not profile frame time or prove physical-device performance.
