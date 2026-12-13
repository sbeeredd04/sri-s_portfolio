import {
  BufferAttribute,
  BufferGeometry,
  Matrix3,
  Matrix4,
  Mesh,
  Vector3,
} from "three";
import { batchStaticMeshes } from "./home-oak-batches.mjs";
import { outThereFrame } from "./out-there-p11.mjs";

const text = new TextDecoder();

export function forestOverviewIndices(trees, bytes, revision) {
  if (text.decode(bytes.subarray(0, 20)) !== "OTF1" + revision)
    throw Error("Forest revision changed");
  const byName = new Map(trees.map(tree => [tree.name, tree]));
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const result = new Map();
  let cursor = 20;
  while (cursor < bytes.length) {
    const length = view.getUint8(cursor), count = view.getUint16(cursor + 1, true);
    const size = view.getUint32(cursor + 3, true);
    cursor += 7;
    const name = text.decode(bytes.subarray(cursor, cursor + length));
    cursor += length;
    const tree = byName.get(name);
    if (!tree || tree.geometry.attributes.position.count !== count || !size || size % 3 || cursor + size * 2 > bytes.length)
      throw Error("Invalid forest overview indices");
    byName.delete(name);
    const indices = new Uint16Array(size);
    for (let i = 0; i < size; i++, cursor += 2) {
      indices[i] = view.getUint16(cursor, true);
      if (indices[i] >= count) throw Error("Invalid forest vertex");
    }
    result.set(tree, indices);
  }
  if (byName.size || !result.size) throw Error("Incomplete forest overview");
  return result;
}

// Keep individual native culling bounds on an edge-on view across the bay.
// The aerial overview sees the complete island, so it uses the merged version.
export function prepareCableForest(trees, bytes, revision) {
  const entries = [];
  for (const [tree, indices] of forestOverviewIndices(trees, bytes, revision)) {
    const original = tree.geometry;
    const reduced = original.clone();
    reduced.setIndex(new BufferAttribute(indices, 1));
    if (!original.boundingBox) original.computeBoundingBox();
    entries.push({ tree, original, reduced, bounds: original.boundingBox.clone().applyMatrix4(tree.matrixWorld) });
  }
  const eye = new Vector3();
  return {
    update(camera, pixelHeight) {
      eye.setFromMatrixPosition(camera.matrixWorld);
      const minDistance = .16 * pixelHeight * camera.projectionMatrix.elements[5] / 2;
      for (const {tree, bounds, reduced, original} of entries) {
        tree.geometry = camera.isPerspectiveCamera && bounds.distanceToPoint(eye) > minDistance ? reduced : original;
      }
    },
    dispose() {
      for (const {tree, original, reduced} of entries) {
        tree.geometry = original;
        reduced.dispose();
      }
    },
  };
}

export function batchForestOverview(scene, trees, bytes, revision) {
  scene.updateWorldMatrix(true, true);
  const inverse = new Matrix4().copy(scene.matrixWorld).invert();
  const position = [], normal = [], color = [], indices = [];
  for (const [tree, sourceIndices] of forestOverviewIndices(trees, bytes, revision)) {
    const count = tree.geometry.attributes.position.count;
    const attrs = tree.geometry.attributes,
      matrix = new Matrix4().multiplyMatrices(inverse, tree.matrixWorld);
    const normalMatrix = new Matrix3().getNormalMatrix(matrix),
      p = new Vector3(),
      n = new Vector3();
    const remap = new Int32Array(count).fill(-1);
    for (const old of sourceIndices) {
      if (remap[old] < 0) {
        remap[old] = position.length / 3;
        p.fromBufferAttribute(attrs.position, old).applyMatrix4(matrix);
        position.push(p.x, p.y, p.z);
        n.fromBufferAttribute(attrs.normal, old).applyNormalMatrix(
          normalMatrix,
        );
        normal.push(n.x, n.y, n.z);
        color.push(
          attrs.color.getX(old),
          attrs.color.getY(old),
          attrs.color.getZ(old),
        );
      }
      indices.push(remap[old]);
    }
  }
  const geometry = new BufferGeometry();
  for (const [key, values] of Object.entries({ position, normal, color }))
    geometry.setAttribute(
      key,
      new BufferAttribute(Float32Array.from(values), 3),
    );
  geometry.setIndex(indices);
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  const mesh = new Mesh(geometry, trees[0].material);
  mesh.name = "Out There distant conifer grove";
  mesh.visible = false;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

// The Foundry doorway looks through narrow gaps in the studios. Keep the full
// silhouettes there. Distant trees are fully opaque and never fade individually.
export function batchQuayConifers(root, trees) {
  const pigment = trees[0].material;
  pigment.forceSinglePass = true;
  for (const tree of trees) tree.material = pigment;
  return batchStaticMeshes(root, /^(redwood|pine)/, "OutThere_QuayConifers");
}

// Only use the simplified topology once its measured geometric error is
// smaller than one display pixel, even after orbiting or zooming the overview.
export function forestOverviewVisibleAt(camera, localEye, bounds, height) {
  const metres = bounds.distanceToPoint(localEye) / outThereFrame.unitsPerMetre;
  return (
    camera.isPerspectiveCamera &&
    (2 * metres * Math.tan((camera.getEffectiveFOV() * Math.PI) / 360)) /
      height >
      0.16
  );
}
