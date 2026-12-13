import { batchStaticMeshes } from "./home-oak-batches.mjs";

// These static PT_Flat pieces share the same opaque vertex-colour material.
// Keep the lookout and docks separate for their original writing targets.
const fixedShore = /^(?:cable_station|cable_towers|ferns_cliff_ledge|ferns_grove_understory|kingfisher_on_dock|lake_shore_ferns|lake_shore_shrubs|trail_shore_cypress)$/;
const lookout = /^lookout_(?:metal|roof|vc)$/;

export function batchDistantTrail(scene) {
  const shore = batchStaticMeshes(scene, fixedShore, "Pier_TrailShore");
  const buildings = batchStaticMeshes(scene, lookout, "Pier_Lookout");
  buildings.forEach((_, index) => {
    scene.getObjectByName("Pier_Lookout_" + index).userData.islandFeature = "lookout";
  });
  return [...shore, ...buildings];
}
