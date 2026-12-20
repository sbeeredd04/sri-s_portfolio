import {
  Box3,
  BufferAttribute,
  BufferGeometry,
  DynamicDrawUsage,
  Frustum,
  MathUtils,
  Matrix4,
  Vector3,
} from "three";

// Meshopt has already put neighbouring triangles close together in index
// order. Bound short runs without splitting one material into many draws.
// The 12 cm margin includes wind displacement in coastalLeaves (< 8 cm).
const stride = 128 * 3;
function bounds(mesh) {
  const {
    index,
    attributes: { position },
  } = mesh.geometry;
  const runs = [];
  const point = new Vector3();
  // Meshopt stores the rooms in normalized, interleaved Int16 positions.
  // The conversion is monotone. Decode just the six extrema of a run
  // instead of converting every triangle corner during scene creation.
  const raw = position.array;
  const packed = position.normalized && raw instanceof Int16Array;
  const step = position.isInterleavedBufferAttribute
    ? position.data.stride
    : position.itemSize;
  const offset = position.offset ?? 0;
  for (let start = 0; start < index.count; start += stride) {
    const end = Math.min(index.count, start + stride);
    const box = new Box3();
    if (packed) {
      for (let j = start; j < end; j++)
        box.expandByPoint(point.fromArray(raw, offset + step * index.array[j]));
      for (const v of [box.min, box.max])
        v.set(
          MathUtils.denormalize(v.x, raw),
          MathUtils.denormalize(v.y, raw),
          MathUtils.denormalize(v.z, raw),
        );
    } else {
      for (let j = start; j < end; j++)
        box.expandByPoint(point.fromBufferAttribute(position, index.array[j]));
    }
    runs.push({
      box: box.applyMatrix4(mesh.matrixWorld).expandByScalar(0.12),
      indices: index.array.subarray(start, end),
    });
  }
  return runs;
}

// Only static scenery belongs here. Walkers, entrance leaves and the
// moored boats move relative to their exported bounds. Passes share the
// compressed vertex buffers and retain independent ranges of one index
// buffer, so a mirror refresh cannot evict the settled primary view.
export function cullScenery(
  primary,
  coast,
  gardens,
  { buildings = [], moving = [] } = {},
) {
  const owned = [];
  const projection = new Matrix4(),
    frustum = new Frustum();
  function prepare(mesh) {
    const source = mesh.geometry;
    if (
      !mesh.isMesh ||
      mesh.isSkinnedMesh ||
      mesh.isInstancedMesh ||
      !source.index ||
      source.attributes.position.usage === DynamicDrawUsage ||
      source.index.count < 12000 ||
      source.groups.length
    )
      return;

    const runs = bounds(mesh);
    const passes = Array.from({ length: mesh.castShadow ? 3 : 2 }, () => ({
      previous: new Matrix4().multiplyScalar(0),
      visible: new Uint8Array(runs.length),
      count: 0,
    }));
    const { array, count } = source.index;
    const output = new BufferAttribute(
      new array.constructor(count * passes.length),
      1,
    ).setUsage(DynamicDrawUsage);
    const geometry = new BufferGeometry();
    for (const [key, buffer] of Object.entries(source.attributes))
      geometry.setAttribute(key, buffer);
    geometry.boundingSphere = source.boundingSphere?.clone() ?? null;
    geometry.boundingBox = source.boundingBox?.clone() ?? null;
    geometry.setIndex(output);
    mesh.geometry = geometry;
    owned.push(geometry);

    function select(camera, slot) {
      const pass = passes[slot];
      const offset = slot * count;
      projection.multiplyMatrices(
        camera.projectionMatrix,
        camera.matrixWorldInverse,
      );
      if (!pass.previous.equals(projection)) {
        pass.previous.copy(projection);
        frustum.setFromProjectionMatrix(projection);
        // Only the suffix after the first visibility change needs copying
        // and uploading. A shortened draw may need no new indices at all.
        let cursor = offset;
        let changedAt = -1;
        for (let j = 0; j < runs.length; j++) {
          const shown = Number(frustum.intersectsBox(runs[j].box));
          if (shown !== pass.visible[j]) {
            pass.visible[j] = shown;
            if (changedAt < 0) changedAt = cursor;
          }
          if (!shown) continue;
          if (changedAt >= 0) output.array.set(runs[j].indices, cursor);
          cursor += runs[j].indices.length;
        }
        pass.count = cursor - offset;
        if (changedAt >= 0 && cursor > changedAt) {
          // Three binds the index after onBeforeRender/onBeforeShadow,
          // consuming this update before another view selects its range.
          output.clearUpdateRanges();
          output.addUpdateRange(changedAt, cursor - changedAt);
          output.needsUpdate = true;
        }
      }
      geometry.setDrawRange(offset, pass.count);
    }
    mesh.onBeforeRender = (_, scene, camera) =>
      select(camera, camera === primary ? 0 : 1);
    if (mesh.castShadow)
      mesh.onBeforeShadow = (_, object, camera, light) => select(light, 2);
  }
  function visit(node) {
    // The turntable and sliding leaves move as groups. Skip their entire
    // subtrees, including meshes that have no animation tracks of their own.
    if (moving.includes(node)) return;
    prepare(node);
    for (const child of node.children) visit(child);
  }
  for (const group of [coast, gardens, ...buildings]) {
    group.updateMatrixWorld(true);
    visit(group);
  }
  return () => owned.forEach((geometry) => geometry.dispose());
}
