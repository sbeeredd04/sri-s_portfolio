import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { Frustum, Group, Matrix4, PerspectiveCamera, Vector3 } from "three";
import { shippedModel } from "./helpers/authored-model.mjs";
import { createFieldnotesDistantDrifts } from "../app/lib/fieldnotes-distant-drifts.mjs";
import { fieldnotesDistantData } from "../scripts/lib/fieldnotes-distant-data.mjs";
import { fieldnotesCoastSource } from "../app/lib/fieldnotes-coast-site.mjs";
import { outThereArrival, outThereOverview, outThereStop } from "../app/lib/out-there-site.mjs";
import { walkingRoutes, pathPose } from "../app/lib/world-paths.mjs";
import { regions, worldPoint } from "../app/lib/world-layout.mjs";

const { scene } = await shippedModel(fieldnotesCoastSource.split("?")[0]);
const stats = JSON.parse(await readFile(new URL("../asset-src/stats/fieldnotes-coast.json", import.meta.url)));
const group = new Group();
const future = regions.find(({ id }) => id === "future");
group.position.copy(future.center);
group.quaternion.copy(future.rotation);
group.add(scene);
const lod = createFieldnotesDistantDrifts(scene);
group.updateMatrixWorld(true);

test("every branch of the distant planting stays rooted in its surveyed coverage and palette", async () => {
  const source = await readFile(new URL("../app/lib/fieldnotes-drift-data.mjs", import.meta.url), "utf8");
  assert.equal(source, fieldnotesDistantData(stats));
  const roots = JSON.parse(scene.getObjectByName("Fieldnotes_LandSurface").userData.plantRoots);
  const plants = stats.sharedLayout.plantingAudit.plants;
  assert.deepEqual(roots, plants.map(({ x, groundY, z }) => [x, groundY, z]));
  const [modelPath, revision] = fieldnotesCoastSource.split("?v=");
  const coast = await readFile(new URL("../public" + modelPath, import.meta.url));
  assert.equal(revision, createHash("sha256").update(coast).digest("hex").slice(0, 16));
  assert.equal(lod.near.geometry.index.count / 3, stats.geometryVerification.coastalDriftTriangles);
  assert.ok(stats.geometryVerification.coastalDriftTriangles > 140000);
  let triangles = 0;
  for (const mesh of lod.distant.children) {
    assert.equal(mesh.material, lod.near.material);
    const positions = mesh.geometry.attributes.position;
    triangles += positions.count / 3;
    const neighbors = plants.filter((p) => mesh.geometry.boundingBox.distanceToPoint(new Vector3(p.x, p.groundY, p.z)) < p.radius);
    for (let i = 0; i < positions.count; i++) {
      const x = positions.getX(i), y = positions.getY(i), z = positions.getZ(i);
      assert.ok(neighbors.some((p) => Math.hypot(p.x - x, p.z - z) < p.radius
        && y >= p.groundY - .001 && y < p.groundY + p.heightMax));
    }
  }
  assert.ok(triangles <= 12000 && triangles > plants.length * 6);
  assert.ok(lod.distant.children.length <= 12);
});

test("the actual portrait shore culls the beds and the aerial only submits visible distant tiles", () => {
  for (const [shot, visibleBeds] of [[outThereOverview.portrait, true], [outThereArrival.portrait, false], [outThereStop("photo-wide").portrait, false]]) {
    const camera = new PerspectiveCamera(shot.fov, 390 / 844, .22, 1500);
    camera.position.copy(worldPoint("trail", shot.position));
    camera.lookAt(worldPoint("trail", shot.target));
    camera.updateMatrixWorld();
    lod.update(camera, 844);
    assert.equal(lod.near.visible, false);
    assert.equal(lod.distant.visible, true);
    const frustum = new Frustum().setFromProjectionMatrix(new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const tiles = lod.distant.children.filter((tile) => frustum.intersectsObject(tile));
    assert.equal(tiles.length > 0, visibleBeds);
    assert.ok(lod.distant.children.every(tile => tile.frustumCulled));
    if (!visibleBeds) assert.equal(tiles.length, 0);
  }
});

test("the connecting bridge restores every original petal before entering the garden", () => {
  const route = walkingRoutes.find(({ from, to }) => from === "trail" && to === "future");
  const camera = new PerspectiveCamera(61, 390 / 844, .22, 1500);
  const original = lod.near.geometry;
  for (const t of [.82, .92, 1]) {
    camera.position.copy(pathPose(route, t, 0, 1.68).position);
    camera.updateMatrixWorld();
    lod.update(camera, 844);
    assert.equal(lod.distant.visible, false);
    assert.equal(lod.near.visible, true);
    assert.equal(lod.near.geometry, original);
  }
});

test("preloaded coast geometry stays intact when independent rendered clones unmount", async () => {
  const { scene: source } = await shippedModel(fieldnotesCoastSource.split("?")[0]);
  const original = source.getObjectByName("Fieldnotes_CoastalDrifts");
  const first = createFieldnotesDistantDrifts(source.clone(true));
  const second = createFieldnotesDistantDrifts(source.clone(true));
  const disposed = new Set();
  for (const geometry of [original.geometry, ...first.distant.children.map((m) => m.geometry),
    ...second.distant.children.map((m) => m.geometry)]) {
    geometry.addEventListener("dispose", () => disposed.add(geometry));
  }
  const far = new PerspectiveCamera();
  far.position.set(0, 1000, 0);
  far.updateMatrixWorld();
  first.update(far, 844);
  assert.equal(original.visible, true);
  assert.equal(second.near.visible, true);
  assert.equal(source.getObjectByName("Fieldnotes_DistantDrifts"), undefined);
  first.dispose();
  assert.equal(disposed.size, first.distant.children.length);
  assert.ok(first.distant.children.every((m) => disposed.has(m.geometry)));
  assert.equal(disposed.has(original.geometry), false);
  assert.ok(second.distant.children.every((m) => !disposed.has(m.geometry)));
  second.dispose();
});

test("the cable view submits the same distant Fieldnotes planting as one spatial batch", () => {
  const coast = scene.clone(true), remote = createFieldnotesDistantDrifts(coast, true);
  assert.equal(remote.distant.children.length, 1);
  const vertices = mesh => mesh.geometry.attributes.position.count;
  assert.equal(vertices(remote.distant.children[0]), lod.distant.children.reduce((n, mesh) => n + vertices(mesh), 0));
  assert.equal(remote.distant.children[0].material, remote.near.material);
  remote.dispose();
});
