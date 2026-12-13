import { BatchedMesh, Matrix4 } from "three";

// These opaque pieces share the stock palette shader. Special masonry, glass,
// surveyed paving and large mixed-city groups retain their own render paths.
const fittings = /^(?:(?:Agentex|GitCue|Mesa|SoDA|ThisWorld|csDNA)_(?:MetalDetails|SedumHVAC)|(?:GitCue|Mesa|csDNA)_Architecture|ThisWorld_(?:DoorEtch|StudioNumeral)|Made_(?:Hall_Frame|Hall_TerrainModel|MobileFrameTable|PierHouseHipRoofWorkbench|SetScreenTruss|WorkshopArcade|TowerCatwalkLadder|CraneTrussDollyCamera))$/;

export function batchLaunchWorkrooms(root) {
  root.updateWorldMatrix(true, true);
  const inverse = root.matrixWorld.clone().invert();
  const groups = new Map();
  root.traverseVisible(mesh => {
    if (!mesh.isMesh || !fittings.test(mesh.name)) return;
    if (!groups.has(mesh.material)) groups.set(mesh.material, []);
    groups.get(mesh.material).push(mesh);
  });

  const batches = [];
  for (const [material, meshes] of groups) {
    if (meshes.length < 2) continue;
    const vertices = meshes.reduce((total, mesh) => total + mesh.geometry.attributes.position.count, 0);
    const indices = meshes.reduce((total, mesh) => total + mesh.geometry.index.count, 0);
    const batch = new BatchedMesh(meshes.length, vertices, indices, material);
    batch.name = "Foundry_Launch_" + material.name;
    batch.castShadow = meshes[0].castShadow;
    batch.receiveShadow = meshes[0].receiveShadow;
    // The authored meshes still route all pointer hits to their individual studios.
    batch.raycast = () => {};
    for (const mesh of meshes) {
      const id = batch.addInstance(batch.addGeometry(mesh.geometry));
      batch.setMatrixAt(id, new Matrix4().multiplyMatrices(inverse, mesh.matrixWorld));
      mesh.visible = false;
    }
    root.add(batch);
    batches.push([batch, meshes]);
  }

  return () => {
    for (const [batch, meshes] of batches) {
      batch.removeFromParent();
      batch.dispose();
      for (const mesh of meshes) mesh.visible = true;
    }
  };
}
