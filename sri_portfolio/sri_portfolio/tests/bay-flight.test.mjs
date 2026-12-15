import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import {
  Box3,
  BufferGeometry,
  Float32BufferAttribute,
  Matrix4,
  Object3D,
  Texture,
  Vector3,
} from "three";
import { MeshBVH } from "three-mesh-bvh";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "meshoptimizer";
import { flightAt, harborFlight } from "../app/lib/bay-flight.mjs";
import { islands } from "../app/lib/tide-survey.mjs";
import { moorings } from "../app/lib/tide-moorings.mjs";
import { paths } from "../app/lib/tide-paths.mjs";

const loader = new GLTFLoader()
  .setMeshoptDecoder(MeshoptDecoder)
  .register((parser) => {
    parser.loadTextureImage = () => Promise.resolve(new Texture());
    return { name: "flight_geometry" };
  });
async function load(name) {
  const data = await readFile(
    new URL("../public/tide/" + name + ".glb", import.meta.url),
  );
  return (
    await loader.parseAsync(
      data.buffer.slice(data.byteOffset, data.byteOffset + data.length),
      "",
    )
  ).scene;
}
const source = await load("study/gull"),
  bird = source.getObjectByProperty("isMesh", true);
// The renderer instantiates raw geometry. Convex morph weights keep every
// wing pose within the enclosing sphere of the rest, up and down shapes.
let radius = 0;
const point = new Vector3();
for (const morph of [
  [0, 0],
  [1, 0],
  [0, 1],
]) {
  bird.morphTargetInfluences = morph;
  for (let n = 0; n < bird.geometry.attributes.position.count; n++)
    radius = Math.max(radius, bird.getVertexPosition(n, point).length());
}
bird.morphTargetInfluences = [0, 0];

test("Every wing clears the exported coast, piers, gardens, architecture, cutters and foil", async (t) => {
  const samples = [],
    box = new Box3(),
    pose = new Object3D();
  // At 30 samples/second and under 10 m/s, a point on the centreline
  // is at most 17 cm from a sample. Allow 12 cm more for crown sway.
  // A later lap may have opposite wingbeat heave at the same phase.
  const pad = radius + 0.17 + 0.12 + 2 * 0.044;
  for (let i = 0; i < 3; i++)
    for (let frame = 0; frame <= 30 * 30; frame++) {
      flightAt(frame / 30, i, pose, []);
      box.expandByPoint(pose.position);
      samples.push(pose.position.clone());
    }
  box.expandByScalar(pad + 3);
  const [coast, groves, foil, ...buildings] = await Promise.all(
    [
      "bay",
      "gardens",
      "foil",
      ...islands.flatMap((site) => [site.id, site.id + "-quarter"]),
    ].map(load),
  );
  buildings.forEach((group, j) => {
    const site = islands[Math.floor(j / 2)];
    group.position.set(site.x, 0, site.z);
    group.rotation.y = site.yaw;
  });
  const deck = paths([new Texture(), new Texture(), new Texture()], true);
  const triangles = [],
    pivots = moorings.map(([x, z]) => new Vector3(x, -5, z));
  const sizes = pivots.map(() => 0);
  const triBox = new Box3();
  let foilRadius = 0;
  for (const group of [coast, groves, deck.group, foil, ...buildings]) {
    group.updateMatrixWorld(true);
    group.traverse((mesh) => {
      if (!mesh.isMesh) return;
      const cutter = ["Gaff_cutters", "Champagne_canvas"].includes(mesh.name);
      // The whole pier assembly, including every instanced rail and piling.
      if (
        !cutter &&
        group !== foil &&
        !new Box3().setFromObject(mesh).intersectsBox(box)
      )
        return;
      const g = mesh.geometry;
      const pts = Array.from({ length: g.attributes.position.count }, (_, j) =>
        mesh.getVertexPosition(j, new Vector3()),
      );
      if (group === foil || cutter)
        for (const v of pts) v.applyMatrix4(mesh.matrixWorld);
      if (group === foil) {
        for (const v of pts) foilRadius = Math.max(foilRadius, v.length());
      } else if (cutter) {
        for (const v of pts) {
          const distances = pivots.map((p) => v.distanceTo(p)),
            k = distances.indexOf(Math.min(...distances));
          sizes[k] = Math.max(sizes[k], distances[k]);
        }
      } else {
        const matrix = new Matrix4();
        const count = mesh.isInstancedMesh ? mesh.count : 1;
        for (let j = 0; j < count; j++) {
          if (mesh.isInstancedMesh) mesh.getMatrixAt(j, matrix);
          const vertices = pts.map((p) =>
            p.clone().applyMatrix4(matrix).applyMatrix4(mesh.matrixWorld),
          );
          const get = (i) => vertices[g.index ? g.index.getX(i) : i];
          for (let i = 0; i < (g.index?.count ?? pts.length); i += 3) {
            const a = get(i),
              b = get(i + 1),
              c = get(i + 2);
            triBox
              .makeEmpty()
              .expandByPoint(a)
              .expandByPoint(b)
              .expandByPoint(c);
            if (triBox.intersectsBox(box))
              triangles.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
          }
        }
      }
    });
  }
  deck.dispose();
  assert.ok(sizes.every((size) => size > 0) && foilRadius > 0);
  const geo = new BufferGeometry().setAttribute(
    "position",
    new Float32BufferAttribute(triangles, 3),
  );
  const bvh = new MeshBVH(geo);
  // A sphere around each keel includes all pitch, roll and yaw. Reserve
  // the highest tide and wave crest in line-bay, irrespective of phase.
  const heave = 0.22 + (0.88 + 1.3) * (0.095 + 0.08);
  let closest = Infinity,
    boats = Infinity;
  for (const p of samples) {
    const hit = bvh.closestPointToPoint(p, {});
    closest = Math.min(closest, hit.distance - pad);
    boats = Math.min(
      boats,
      p.y + 5 - foilRadius - heave - pad,
      ...pivots.map((q, k) => p.distanceTo(q) - sizes[k] - heave - pad),
    );
  }
  assert.ok(closest >= 0.8, `wing clearance ${closest}`);
  assert.ok(boats >= 0.8, `vessel gap ${boats}`);
  t.diagnostic(
    `Conservative clearances (m) static ${Math.min(closest, 3).toFixed(2)}, boats ${boats.toFixed(2)}`,
  );
});

test("Flock stays separated and banked into a continuous, bounded loop", () => {
  const { flock, dispose } = harborFlight(source, false),
    poses = Array.from({ length: 3 }, () => new Object3D());
  let low = 0,
    high = 0;
  const step = 1 / 30,
    delta = new Vector3(),
    ahead = new Vector3();
  for (const start of [0, 3600, 86400]) {
    for (let frame = 0; frame <= 1200; frame++)
      for (let i = 0; i < 3; i++) {
        const pose = poses[i],
          weights = [];
        delta.copy(pose.position);
        flightAt(start + frame * step, i, pose, weights);
        if (frame) {
          delta.subVectors(pose.position, delta);
          assert.ok(delta.length() / step < 10);
          assert.ok(
            ahead
              .set(0, 0, 1)
              .applyQuaternion(pose.quaternion)
              .dot(delta.normalize()) > 0.96,
          );
        }
        assert.ok(pose.rotation.z > 0.04 && pose.rotation.z < 0.51);
        assert.ok(
          flock.boundingSphere.center.distanceTo(pose.position) + radius <=
            flock.boundingSphere.radius,
        );
        assert.ok(weights.every((x) => x >= 0) && weights[0] + weights[1] <= 1);
        high = Math.max(high, weights[0]);
        low = Math.max(low, weights[1]);
        for (let j = 0; j < i; j++)
          assert.ok(
            pose.position.distanceTo(poses[j].position) > 2 * radius + 0.8,
            `gulls ${j},${i} at ${start + frame * step}`,
          );
      }
  }
  assert.ok(high > 0.7 && low > 0.5);
  dispose();
});

test("Daylight flight respects paused time, visibility and the compact instance budget", () => {
  for (const small of [false, true]) {
    const { flock, update, dispose } = harborFlight(source, small);
    assert.equal(flock.count, small ? 2 : 3);
    const u = { elapsed: { value: 0 }, dark: { value: 0 }, rain: { value: 0 } };
    const step = () => update({ u }, true);
    step();
    assert.ok(flock.visible);
    const stamp = flock.instanceMatrix.version;
    const wing = flock.morphTexture.version;
    step();
    assert.equal(flock.instanceMatrix.version, stamp);
    assert.equal(flock.morphTexture.version, wing);
    u.elapsed.value = 5;
    u.dark.value = 1;
    step();
    assert.ok(!flock.visible);
    u.dark.value = 0;
    u.rain.value = 1;
    step();
    assert.ok(!flock.visible);
    u.rain.value = 0;
    update({ u }, false);
    assert.ok(!flock.visible);
    assert.equal(flock.instanceMatrix.version, stamp);
    step();
    assert.ok(flock.visible);
    assert.equal(flock.instanceMatrix.version, stamp + 1);
    assert.equal(flock.morphTexture.version, wing + 1);
    dispose();
  }
});
