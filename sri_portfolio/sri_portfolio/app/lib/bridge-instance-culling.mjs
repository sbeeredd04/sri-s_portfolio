import { Box3, Frustum, Matrix4, Vector3 } from "three";

// Keep one instanced draw per finish. Whole placement cells can be skipped
// exactly when their complete transformed geometry lies outside this camera.
export function bridgeInstanceCells(mesh) {
  const cells = new Map(), transform = new Matrix4(), point = new Vector3();
  const original = mesh.instanceMatrix.array.slice(), colors = mesh.instanceColor?.array.slice();
  mesh.geometry.computeBoundingBox();
  for (let i = 0; i < mesh.count; i++) {
    transform.fromArray(original, i * 16);
    point.setFromMatrixPosition(transform);
    const key = [point.x, point.z].map(v => Math.floor(v / 14)).join(",");
    if (!cells.has(key)) cells.set(key, { bounds: new Box3(), placements: [], included: undefined });
    const cell = cells.get(key);
    cell.bounds.union(mesh.geometry.boundingBox.clone().applyMatrix4(transform));
    cell.placements.push(i);
  }
  const frustum = new Frustum(), clip = new Matrix4();
  return function select(camera) {
    clip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(mesh.matrixWorld);
    frustum.setFromProjectionMatrix(clip);
    let changed = false;
    for (const cell of cells.values()) {
      const included = frustum.intersectsBox(cell.bounds);
      if (included !== cell.included) changed = true;
      cell.included = included;
    }
    if (!changed) return;
    let count = 0;
    for (const cell of cells.values()) {
      if (!cell.included) continue;
      for (const i of cell.placements) {
        mesh.instanceMatrix.array.set(original.subarray(i * 16, i * 16 + 16), count * 16);
        if (colors) mesh.instanceColor.array.set(colors.subarray(i * 3, i * 3 + 3), count * 3);
        count++;
      }
    }
    mesh.count = count;
    mesh.instanceMatrix.needsUpdate = true;
    if (colors) mesh.instanceColor.needsUpdate = true;
  };
}
