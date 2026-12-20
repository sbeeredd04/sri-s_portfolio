import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile } from "node:fs/promises";
import {
  Box3,
  Frustum,
  Group,
  Matrix4,
  OrthographicCamera,
  PerspectiveCamera,
  Texture,
  Vector3,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "meshoptimizer";
import { cullScenery } from "../app/lib/tide-culling.mjs";
import { entryDoors } from "../app/lib/tide-entry.mjs";
import { paths } from "../app/lib/tide-paths.mjs";
import { paving } from "../app/lib/tide-plan.mjs";
import { islands, globalPoint } from "../app/lib/tide-survey.mjs";
import { stops } from "../app/lib/tide-stops.mjs";

async function load(name) {
  const bytes = await readFile(
    new URL("../public/tide/" + name + ".glb", import.meta.url),
  );
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  loader.register((parser) => {
    parser.loadTextureImage = () => Promise.resolve(new Texture());
    return { name: "geometry_only" };
  });
  const { scene } = await loader.parseAsync(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length),
    "",
  );
  return scene;
}

async function scenery(t) {
  const primary = new PerspectiveCamera(58, 1.6, 0.045, 550);
  const [coast, gardens] = await Promise.all([load("bay"), load("gardens")]);
  const originals = new Map();
  for (const root of [coast, gardens])
    root.traverse((mesh) => {
      if (!mesh.isMesh) return;
      mesh.castShadow =
        root === gardens || /gale|sedge|granite/i.test(mesh.material.name);
      originals.set(mesh, mesh.geometry);
    });
  t.after(cullScenery(primary, coast, gardens));
  return { primary, originals };
}

// Use the original triangle order to audit the selected draw, checking
// every omitted triangle against the lens rather than the algorithm's runs.
function audit(mesh, original, frustum) {
  const { index, drawRange } = mesh.geometry;
  const position = original.attributes.position;
  const vertex = new Vector3(),
    box = new Box3();
  let out = drawRange.start;
  const end = out + drawRange.count;
  const ids = original.index.array;
  for (let j = 0; j < ids.length; j += 3) {
    if (
      out < end &&
      ids[j] === index.array[out] &&
      ids[j + 1] === index.array[out + 1] &&
      ids[j + 2] === index.array[out + 2]
    ) {
      out += 3;
      continue;
    }
    box.makeEmpty();
    for (let k = j; k < j + 3; k++)
      box.expandByPoint(
        vertex
          .fromBufferAttribute(position, ids[k])
          .applyMatrix4(mesh.matrixWorld),
      );
    if (frustum.intersectsBox(box.expandByScalar(0.08)))
      assert.fail(mesh.name + " dropped an in-view triangle");
  }
  assert.equal(out, end, mesh.name + " added or reordered triangles");
}

function frame(camera) {
  camera.updateMatrixWorld();
  return new Frustum().setFromProjectionMatrix(
    new Matrix4().multiplyMatrices(
      camera.projectionMatrix,
      camera.matrixWorldInverse,
    ),
  );
}

test("Four approaches and their desks retain all visible scenery and reject hidden triangles", async (t) => {
  const { primary, originals } = await scenery(t);
  for (const island of islands) {
    const desk = stops[island.id][0];
    for (const [eye, target] of [
      [
        [0, 2, 19],
        [0, 2, 0],
      ],
      [desk.eye, desk.target],
    ]) {
      primary.position.set(...globalPoint(island, eye));
      primary.lookAt(...globalPoint(island, target));
      const frustum = frame(primary);
      let before = 0,
        after = 0;
      for (const [mesh, source] of originals) {
        if (!frustum.intersectsObject(mesh)) continue;
        before += source.index.count;
        mesh.onBeforeRender(null, null, primary);
        const current = mesh.geometry;
        assert.equal(current.attributes.position, source.attributes.position);
        if (current !== source) audit(mesh, source, frustum);
        after += Math.min(current.index.count, current.drawRange.count);
      }
      assert.ok(before > 0 && after > 0 && after < before * 0.55, island.id);
    }
  }
});

test("All eight buildings cull hidden triangles while the doors and turntable remain mobile", async (t) => {
  const buildings = await Promise.all(
    ["", "-quarter"].flatMap((suffix) =>
      islands.map(({ id }) => load(id + suffix)),
    ),
  );
  const originals = new Map();
  for (const [i, root] of buildings.entries()) {
    const place = islands[i % islands.length];
    root.position.set(place.x, 0, place.z);
    root.rotation.y = place.yaw;
  }
  const doors = entryDoors(buildings[0]);
  t.after(doors.dispose);
  const moving = [
    ...doors.leaves,
    buildings[2].getObjectByName("Platter"),
    buildings[0].getObjectByName("Night_console"),
  ];
  for (const root of buildings)
    root.traverse((mesh) => {
      if (!mesh.isMesh) return;
      mesh.castShadow =
        !mesh.material.transparent &&
        !/glass|opal|signal/i.test(mesh.material.name);
      originals.set(mesh, mesh.geometry);
    });
  const primary = new PerspectiveCamera(58, 1.6, 0.045, 550);
  t.after(
    cullScenery(primary, new Group(), new Group(), { buildings, moving }),
  );
  for (const part of moving) {
    assert.ok(part.isMesh || part.children.length);
    part.traverse((mesh) => {
      if (mesh.isMesh) assert.equal(mesh.geometry, originals.get(mesh));
    });
  }
  let bytes = 0;
  for (const [mesh, source] of originals) {
    if (mesh.geometry === source) continue;
    assert.equal(mesh.geometry.attributes.position, source.attributes.position);
    bytes += mesh.geometry.index.array.byteLength;
  }
  assert.ok(bytes < 11 * 1024 * 1024, "shared index budget");

  // Simulate the actual index uploads before each draw. Check cached
  // prefixes and separate pass offsets during a walk, a reflection and
  // a shadow update. A CPU-only drawRange check would miss stale GPU data.
  const uploaded = new Map();
  let partial = 0;
  function draw(camera, shadow = false) {
    const frustum = frame(camera);
    let total = 0,
      visible = 0;
    for (const [mesh, source] of originals) {
      if ((shadow && !mesh.castShadow) || !frustum.intersectsObject(mesh))
        continue;
      total += source.index.count;
      const geometry = mesh.geometry;
      if (source === geometry) {
        visible += source.index.count;
        continue;
      }
      if (shadow) mesh.onBeforeShadow(null, mesh, primary, camera);
      else mesh.onBeforeRender(null, null, camera);
      const { index, drawRange } = geometry;
      let buffer = uploaded.get(index);
      if (!buffer) {
        buffer = index.array.slice();
        uploaded.set(index, buffer);
      } else {
        for (const { start, count } of index.updateRanges) {
          if (start > drawRange.start) partial++;
          buffer.set(index.array.subarray(start, start + count), start);
        }
      }
      index.clearUpdateRanges();
      const { start, count } = drawRange;
      assert.deepEqual(
        buffer.subarray(start, start + count),
        index.array.subarray(start, start + count),
      );
      audit(mesh, source, frustum);
      visible += count;
    }
    return visible / total;
  }
  for (const island of islands) {
    const desk = stops[island.id][0];
    for (const [eye, target] of [
      [
        [0, 2, 19],
        [0, 2, 0],
      ],
      [desk.eye, desk.target],
    ]) {
      primary.position.set(...globalPoint(island, eye));
      primary.lookAt(...globalPoint(island, target));
      const fraction = draw(primary);
      assert.ok(fraction > 0 && fraction < 0.8, island.id);
    }
  }
  primary.setViewOffset(390, 844, -13, 22, 390, 844);
  primary.position.set(0, 2, 19);
  primary.lookAt(0, 1, 0);
  const mirror = primary.clone();
  mirror.position.y = -2;
  mirror.lookAt(0, 1, 0);
  const shadow = new OrthographicCamera(-15, 15, 15, -15, 0.5, 92);
  shadow.position.set(-30, 30, -10);
  shadow.lookAt(0, 0, 0);
  const fraction = draw(primary);
  assert.ok(draw(mirror) > 0);
  assert.ok(draw(shadow, true) > 0);
  assert.equal(draw(primary), fraction);
  primary.position.x += 0.5;
  draw(primary);
  assert.ok(partial > 0, "camera shift reuses unchanged index prefixes");
});

test("Shadow, reflection and offset portrait lens keep separate cached ranges", async (t) => {
  const { primary, originals } = await scenery(t);
  primary.position.set(0, 2, 19);
  primary.lookAt(0, 1, 0);
  primary.setViewOffset(390, 844, -13, 22, 390, 844);
  const mirror = primary.clone();
  mirror.position.y = -2;
  mirror.lookAt(0, 1, 0);
  const shadow = new OrthographicCamera(-15, 15, 15, -15, 0.5, 92);
  shadow.position.set(-30, 30, -10);
  shadow.lookAt(0, 0, 0);
  const lens = frame(primary),
    reflected = frame(mirror),
    sunlight = frame(shadow);
  let audited = 0;
  for (const [mesh, source] of originals) {
    const g = mesh.geometry;
    if (!mesh.castShadow || source === g) continue;
    audited++;
    mesh.onBeforeRender(null, null, primary);
    audit(mesh, source, lens);
    const count = g.drawRange.count;
    mesh.onBeforeRender(null, null, mirror);
    assert.equal(g.drawRange.start, source.index.count);
    audit(mesh, source, reflected);
    mesh.onBeforeShadow(null, mesh, primary, shadow);
    assert.equal(g.drawRange.start, 2 * source.index.count);
    audit(mesh, source, sunlight);
    const version = g.index.version;
    mesh.onBeforeRender(null, null, primary);
    assert.deepEqual(g.drawRange, { start: 0, count });
    assert.equal(
      g.index.version,
      version,
      "stationary frame uploaded new indices",
    );
    audit(mesh, source, lens);
  }
  assert.ok(audited > 0);
});

test("One batched soffit covers the complete surveyed underside of every bridge and terrace", (t) => {
  const deck = paths([new Texture(), new Texture(), new Texture()], true);
  t.after(() => deck.dispose());
  const batches = deck.group.children.filter(
    (mesh) =>
      !mesh.isInstancedMesh &&
      mesh !== deck.film &&
      mesh.geometry.attributes.position.getY(0) < 0,
  );
  assert.equal(batches.length, 1);
  const {
    index,
    attributes: { position, normal },
  } = batches[0].geometry;
  assert.equal(index.count, paving.length * 6);
  for (const [i, section] of paving.entries()) {
    for (const [k, corner] of [0, 2, 1, 0, 3, 2].entries()) {
      const [x, z] = section[corner];
      const j = index.getX(i * 6 + k);
      const v = new Vector3().fromBufferAttribute(position, j);
      assert.ok(v.distanceTo(new Vector3(x, -0.307, z)) < 0.00001);
      assert.ok(normal.getY(j) < -0.999);
    }
  }
});
