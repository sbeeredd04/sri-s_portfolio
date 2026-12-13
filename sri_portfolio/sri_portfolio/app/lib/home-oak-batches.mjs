import { Float32BufferAttribute, Matrix4, Mesh, Vector3 } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export function batchHomeOaks(root) {
  return batchStaticMeshes(root, /^Home_LiveOak_\d{2}$/, "Home_OakGrove");
}

export function batchStaticMeshes(root, namePattern, batchName) {
  root.updateMatrixWorld(true);
  const local = root.matrixWorld.clone().invert();
  const quadrants = new Map();
  root.traverse((mesh) => {
    if (!mesh.isMesh || !namePattern.test(mesh.name)) return;
    const origin = mesh.getWorldPosition(new Vector3()).applyMatrix4(local);
    const key = `${origin.x < 0},${origin.z < 0}`;
    if (!quadrants.has(key)) quadrants.set(key, []);
    quadrants.get(key).push(mesh);
  });
  const geometries = [];
  for (const meshes of quadrants.values()) {
    const first = meshes[0];
    if (meshes.length < 2 || Array.isArray(first.material) ||
        meshes.some((mesh) => mesh.material !== first.material)) continue;
    const parts = meshes.map((mesh) => {
      const geometry = mesh.geometry.clone();
      // The authored export packs these into normalized integer attributes.
      // Decode to float before baking each mesh's position and scale.
      for (const name of ["position", "normal"]) {
        const source = geometry.getAttribute(name);
        const decoded = new Float32BufferAttribute(source.count * 3, 3);
        for (let i = 0; i < source.count; i++)
          decoded.setXYZ(i, source.getX(i), source.getY(i), source.getZ(i));
        geometry.setAttribute(name, decoded);
      }
      geometry.applyMatrix4(new Matrix4().multiplyMatrices(local, mesh.matrixWorld));
      return geometry;
    });
    const geometry = mergeGeometries(parts);
    parts.forEach((part) => part.dispose());
    if (!geometry) continue;
    geometry.computeBoundingSphere();
    const batch = new Mesh(geometry, first.material);
    batch.name = `${batchName}_${geometries.length}`;
    batch.castShadow = first.castShadow;
    batch.receiveShadow = first.receiveShadow;
    meshes.forEach((mesh) => mesh.removeFromParent());
    root.add(batch);
    geometries.push(geometry);
  }
  return geometries;
}
