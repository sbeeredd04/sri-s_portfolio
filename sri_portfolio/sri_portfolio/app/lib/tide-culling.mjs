import {
  Box3,
  BufferAttribute,
  BufferGeometry,
  DynamicDrawUsage,
  Frustum,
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
  for (let start = 0; start < index.count; start += stride) {
    const end = Math.min(index.count, start + stride);
    const box = new Box3();
    for (let j = start; j < end; j++)
      box.expandByPoint(point.fromBufferAttribute(position, index.array[j]));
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
export function cullScenery(primary, ...groups) {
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
        let changed = false;
        for (let j = 0; j < runs.length; j++) {
          const shown = Number(frustum.intersectsBox(runs[j].box));
          if (shown !== pass.visible[j]) {
            pass.visible[j] = shown;
            changed = true;
          }
        }
        if (changed) {
          let cursor = offset;
          for (let j = 0; j < runs.length; j++) {
            if (!pass.visible[j]) continue;
            output.array.set(runs[j].indices, cursor);
            cursor += runs[j].indices.length;
          }
          pass.count = cursor - offset;
          if (pass.count) {
            output.clearUpdateRanges();
            output.addUpdateRange(offset, pass.count);
            output.needsUpdate = true;
          }
        }
      }
      geometry.setDrawRange(offset, pass.count);
    }
    mesh.onBeforeRender = (_, scene, camera) =>
      select(camera, camera === primary ? 0 : 1);
    if (mesh.castShadow)
      mesh.onBeforeShadow = (_, object, camera, light) => select(light, 2);
  }
  for (const group of groups) {
    group.updateMatrixWorld(true);
    group.traverse(prepare);
  }
  return () => owned.forEach((geometry) => geometry.dispose());
}
