# Bay material study

Run these commands from `sri_portfolio/sri_portfolio` after installing the app's dependencies.

```sh
node asset-src/authored/bay-surfaces/bake.mjs
node --test tests/bay-surfaces.test.mjs
```

The baker reads the repository's existing CC0 originals from `public/materials`. It writes only the WebP surfaces in `public/tide/study/surfaces`. Each recipe controls the scan's resolution, colour midpoint, local contrast, relief and roughness variation. The recipe keeps the original glTF vertex colours and ambient occlusion visible under the new finish.

| Finish                              | Original scan and credit                                                                          | Repeat             |
| ----------------------------------- | ------------------------------------------------------------------------------------------------- | ------------------ |
| Home and After Hours planks         | [Wood floor](https://polyhaven.com/a/wood_floor) by Dimitrios Savva                               | 1.7 m, nine boards |
| Oiled furniture and laminated beams | [Wood table](https://polyhaven.com/a/wood_table_001) by Dimitrios Savva and Rico Cilliers         | 1.5 m              |
| Foundry slabs and mineral walls     | [Concrete floor](https://polyhaven.com/a/concrete_floor_02) by Rob Tuytel                         | 2 m                |
| Fieldnotes press-room tiles         | Same concrete scan, reworked into porcelain with polished faces and bevelled joints               | 2 m, eight tiles   |
| Dressed stone                       | [Rock boulder dry](https://polyhaven.com/a/rock_boulder_dry) by Dimitrios Savva and Rico Cilliers | 1.8 m              |
| Lime render                         | [Painted plaster wall](https://polyhaven.com/a/painted_plaster_wall) by Amal Kumar                | 2 m                |
| Upholstery and linen                | [Rough linen](https://polyhaven.com/a/rough_linen) by colormass and Rico Cilliers                 | 0.27 m             |
| Directional metal grain             | Seeded grooves authored here, retaining the original metal colour                                 | 0.48 m             |

The floorboards follow the nine actual end cuts in the wood scan. When replacing that source, remeasure the end-grain rows in the baker and the joint test. Surface wear changes the roughness channel only. Furniture fibres contribute to the tangent normal and each porcelain tile has a small variation in glaze tone.

Desktop brass, oxide and silver use a directional reflection across the brushed grooves. Linen picks up a soft sheen at grazing angles. Mobile uses the same baked wear with standard shading and shares existing roughness files below 512 pixels. The baker produces its smaller variants directly from the uncompressed source.

The scan inventory and physical widths are recorded in [the asset catalog](../../../public/models/CATALOG.md). Match export UV widths in [the runtime material table](../../../app/lib/bay-surfaces.mjs) when changing the Blender layouts. The glTFs use sRGB albedo and linear OpenGL normal maps with a flipped tangent Y. Roughness follows the green channel. Metallic response stays constant per alloy. The separate floor atlas remains on UV1.

Call `finishSurfaces` after the baseline floor and lighting setup. The input order is the survey's four main buildings followed by the four quarters. Its cleanup restores the same material references and disposes the study's clones. Geometry, animations, displays, emissive surfaces and glass remain owned by the original scene. On small screens the original unwrapped materials still get the new maps. Hardware without UVs retains its baseline finish there to avoid extra shading work.

The test measures actual floor triangles, cycles the study on and off, and limits transfer to 2 MB and the estimated RGBA8 texture set with mipmaps to 56 MiB. This estimate excludes the base scene, driver overhead and CPU-side image storage.
