import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile } from "node:fs/promises";
import { gunzipSync } from "node:zlib";
import { Box3, PerspectiveCamera, Vector3 } from "three";
import fieldwork from "../scripts/blender/outthere-fieldwork-layout.json" with {type:"json"};
import {source as canopySource} from "../app/lib/out-there-canopy-source.mjs";
import {groveDistant} from "../app/lib/out-there-grove-distant.mjs";
import { shippedModel } from "./helpers/authored-model.mjs";
import {
  outThereLiveSource,
  outThereArrival,
  outThereOverview,
} from "../app/lib/out-there-site.mjs";
import {
  batchForestOverview,
  forestOverviewVisibleAt,
} from "../app/lib/out-there-forest-overview.mjs";

const [source, revision] = outThereLiveSource.split("?v=");
const { scene } = await shippedModel(source);
const trees = [];
scene.traverse((tree) => {
  if (tree.isMesh && /^(redwood|pine)/.test(tree.name)) trees.push(tree);
});
const payload = await readFile(
  new URL(
    "../public/models/islands/out-there-forest-overview.idx",
    import.meta.url,
  ),
);
const bytes = gunzipSync(payload);
const batch = batchForestOverview(scene, trees, bytes, revision);
test("the optional forest index reuses every tree and preserves its projected extent", () => {
  assert.equal(trees.length, 44);
  assert(payload.length < 50000);
  assert(batch.geometry.index.count / 3 < 50000);
  assert.equal(batch.material, trees[0].material);
  let cursor = 20;
  for (let j = 0; j < trees.length; j++) {
    const len = bytes.readUInt8(cursor),
      size = bytes.readUInt32LE(cursor + 3);
    const name = bytes.toString("ascii", cursor + 7, cursor + 7 + len);
    cursor += 7 + len;
    const original = trees.find((tree) => tree.name === name);
    assert(original);
    const originalBounds = new Box3().setFromObject(original, true),
      replacement = new Box3();
    const attr = original.geometry.attributes.position;
    const referenced = new Set(),
      point = new Vector3();
    for (let i = 0; i < size; i++, cursor += 2)
      referenced.add(bytes.readUInt16LE(cursor));
    for (const i of referenced)
      replacement.expandByPoint(
        point.fromBufferAttribute(attr, i).applyMatrix4(original.matrixWorld),
      );
    for (const axis of ["x", "y", "z"]) {
      assert(
        Math.abs(replacement.min[axis] - originalBounds.min[axis]) / 1.56 <
          0.42,
        name + " minimum " + axis,
      );
      assert(
        Math.abs(replacement.max[axis] - originalBounds.max[axis]) / 1.56 <
          0.42,
        name + " maximum " + axis,
      );
    }
  }
  assert.equal(cursor, bytes.length);
  assert.throws(() => batchForestOverview(scene, trees, bytes, "old-revision"));
});
test("the survey aerial uses the distant batch while a close orbit restores all original trees", () => {
  function eligible(shot) {
    const native = new Vector3(...shot.position).multiplyScalar(1.56);
    native.y -= 6;
    const camera = new PerspectiveCamera(shot.fov, 390 / 844, 0.22, 900);
    return forestOverviewVisibleAt(
      camera,
      native,
      batch.geometry.boundingBox,
      844,
    );
  }
  assert(eligible(outThereOverview.portrait));
  assert(!eligible(outThereArrival.portrait));
  assert(!eligible({ ...outThereOverview.portrait, position: [0, 45, 57] }));
  assert(!eligible({ ...outThereOverview.portrait, fov: 25 }));
});

test("each distant cable-tree keeps its original pigment, culling bounds and close topology", async () => {
  const { prepareCableForest } = await import("../app/lib/out-there-forest-overview.mjs");
  const { regions } = await import("../app/lib/world-layout.mjs");
  const { Group } = await import("three");
  const placement = regions.find(r => r.id === "trail"), root = new Group(), frame = new Group();
  root.position.copy(placement.center); root.quaternion.copy(placement.rotation);
  frame.position.y = 6 / 1.56;
  frame.scale.setScalar(1/1.56);
  const copy = scene.clone(true);
  root.add(frame); frame.add(copy); root.updateMatrixWorld(true);
  const conifers = trees.map(tree => copy.getObjectByName(tree.name));
  const originals = conifers.map(tree => tree.geometry);
  const remote = prepareCableForest(conifers, bytes, revision);
  const camera = new PerspectiveCamera(74, 390/844, .22, 1500);
  camera.position.set(15.490635, 481.174409, -115.614405);
  camera.updateMatrixWorld();
  remote.update(camera, 844);
  for (const [index, tree] of conifers.entries()) {
    assert.ok(tree.geometry.index.count < originals[index].index.count);
    assert.ok(tree.geometry.boundingBox.equals(originals[index].boundingBox));
    assert.deepEqual(tree.geometry.attributes.color.array, originals[index].attributes.color.array);
  }
  const first = conifers[0];
  new Box3().setFromObject(first, true).getCenter(camera.position);
  camera.updateMatrixWorld(); remote.update(camera, 844);
  assert.equal(first.geometry, originals[0]);
  remote.dispose();
  conifers.forEach((tree, index) => assert.equal(tree.geometry, originals[index]));
});

test("the Foundry quay keeps every original tree vertex and triangle in its four full-size groves", async () => {
  const { batchQuayConifers } = await import("../app/lib/out-there-forest-overview.mjs");
  const root = scene.clone(true);
  root.updateMatrixWorld(true);
  const cells = new Map();
  const originals = [];
  root.traverse(tree => {
    if (!tree.isMesh || !/^(redwood|pine)/.test(tree.name)) return;
    const origin = root.worldToLocal(tree.getWorldPosition(new Vector3()));
    const cell = [origin.x < 0, origin.z < 0].join(",");
    if (!cells.has(cell)) cells.set(cell, []);
    tree.material = tree.material.clone();
    originals.push(tree);
    cells.get(cell).push({ geometry: tree.geometry, matrix: tree.matrixWorld.clone() });
  });
  const dock = root.getObjectByName("dock_boats");
  const groveGeometry = batchQuayConifers(root, originals);
  assert.equal(groveGeometry.length, 4);
  assert.equal(root.getObjectByName("dock_boats"), dock);
  assert.equal(originals.length, 44);
  const expected = new Vector3(), actual = new Vector3();
  for (const [i, local] of [...cells.values()].entries()) {
    const grove = root.getObjectByName("OutThere_QuayConifers_" + i);
    assert.ok(grove.material.forceSinglePass);
    grove.updateWorldMatrix(true, false);
    let v = 0, index = 0;
    for (const { geometry, matrix } of local) {
      for (let j = 0; j < geometry.index.count; j++) {
        assert.equal(grove.geometry.index.getX(index++), geometry.index.getX(j) + v);
      }
      for (let j = 0; j < geometry.attributes.position.count; j++, v++) {
        expected.fromBufferAttribute(geometry.attributes.position, j).applyMatrix4(matrix);
        actual.fromBufferAttribute(grove.geometry.attributes.position, v).applyMatrix4(grove.matrixWorld);
        assert.ok(actual.distanceTo(expected) < .00003);
        expected.fromBufferAttribute(geometry.attributes.color, j);
        actual.fromBufferAttribute(grove.geometry.attributes.color, v);
        assert.ok(actual.equals(expected));
      }
    }
    assert.equal(grove.geometry.index.count, index);
    assert.equal(grove.geometry.attributes.position.count, v);
  }
  groveGeometry.forEach(geometry => geometry.dispose());
});

test("each mature tree keeps its upper foliage in the island survey", async () => {
  const [walk, survey] = await Promise.all([canopySource, groveDistant].map(url =>
    shippedModel(url.split("?")[0], {geometryOnly: true})));
  function needleClouds(model) {
    return model.scene.getObjectsByProperty("isMesh", true)
      .filter(mesh => mesh.material.alphaTest > 0)
      .map(mesh => ({
        names: mesh.userData.trees?.split(","),
        points: Array.from(new Set(mesh.geometry.index.array), i =>
          new Vector3().fromBufferAttribute(mesh.geometry.attributes.position, i).applyMatrix4(mesh.matrixWorld)),
      }));
  }
  const near = needleClouds(walk);
  const far = needleClouds(survey).flatMap(cloud => cloud.points);
  for (const tree of fieldwork.trees.filter(t => t.node !== "pine_grove_12")) {
    const tipHeight = points => points.reduce((height, p) =>
      Math.hypot(p.x-tree.rootXZ[0], p.z-tree.rootXZ[1]) < tree.radius*.85 &&
      p.y < tree.top+.6 && p.y > tree.base ? Math.max(height,p.y) : height, -Infinity);
    const original = tipHeight(near.filter(cloud => cloud.names.includes(tree.node)).flatMap(cloud => cloud.points));
    const distant = tipHeight(far);
    assert.ok(Number.isFinite(original) && distant >= original - .7,
      tree.node + " upper foliage height at walking and survey distance: " + [original, distant]);
  }
});
