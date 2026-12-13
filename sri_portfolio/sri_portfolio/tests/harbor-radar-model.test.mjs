import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { Box3, DoubleSide, Euler, Raycaster, Vector3 } from "three";
import { shippedModel } from "./helpers/authored-model.mjs";
import {
  harborRadarSource,
  harborRadarScreen,
  harborRadarControls,
} from "../app/lib/harbor-radar-source.mjs";

const [path, revision] = harborRadarSource.split("?v=");
const { scene, bytes } = await shippedModel(path);
const meshes = [];
scene.traverse((n) => {
  if (n.isMesh) {
    meshes.push(n);
    n.material.side = DoubleSide;
  }
});
const normal = new Vector3(...harborRadarScreen.normal),
  horizontal = new Vector3(1, 0, 0);
const vertical = new Vector3().crossVectors(normal, horizontal);
const center = new Vector3(...harborRadarScreen.position);
const ray = (from, dir, limit) =>
  new Raycaster(from, dir.clone().normalize(), 0, limit).intersectObjects(
    meshes,
    false,
  );

test("the factory-built device fits the alcove, draw and transfer budgets", () => {
  assert.equal(
    createHash("sha256").update(bytes).digest("hex").slice(0, 16),
    revision,
  );
  assert(bytes.length <= 65 * 1024);
  assert.equal(meshes.length, 3);
  assert(
    meshes.every(
      (m) =>
        m.geometry.attributes.color &&
        m.material.vertexColors &&
        !m.material.map,
    ),
  );
  assert(meshes.reduce((n, m) => n + m.geometry.index.count / 3, 0) <= 5000);
  const box = new Box3().setFromObject(scene, true),
    span = box.getSize(new Vector3());
  assert(span.x <= 1.22 && span.y <= 1.66 && span.z <= 0.46);
  assert(Math.abs(box.min.y) < 0.001);
  for (const x of [-0.248, 0.248])
    for (const z of [-0.16, 0.16]) {
      const first = ray(
        new Vector3(x, -0.01, z),
        new Vector3(0, 1, 0),
        0.06,
      )[0];
      assert.equal(first?.object.name, "HarborRadar_MachinedAlloy");
      assert(Math.abs(first.point.y) < 0.001);
    }
});
test("all points on the live chart clear the real cowl and sit above the glass seat", () => {
  const [w, h] = harborRadarScreen.size;
  assert(w > 0.65 && h > 0.45);
  assert(
    new Vector3(0, 0, 1)
      .applyEuler(new Euler(...harborRadarScreen.rotation))
      .distanceTo(normal) < 1e-6,
  );
  for (let i = 0; i <= 8; i++)
    for (let j = 0; j <= 6; j++) {
      const pt = center
        .clone()
        .addScaledVector(horizontal, (i / 8 - 0.5) * w)
        .addScaledVector(vertical, (j / 6 - 0.5) * h);
      const back = ray(pt, normal.clone().negate(), 0.012)[0];
      assert.equal(back?.object.name, "HarborRadar_Phenolic");
      assert(back.distance > 0.002 && back.distance < 0.006);
      for (const lateral of [-0.3, 0, 0.3]) {
        const eye = center
          .clone()
          .addScaledVector(normal, 1.1)
          .addScaledVector(horizontal, lateral)
          .addScaledVector(vertical, 0.15);
        const toward = pt.clone().sub(eye);
        assert.equal(ray(eye, toward, toward.length() - 0.001).length, 0);
      }
    }
});
test("two square rocker caps and the range knob expose physically hit-testable contact points", () => {
  const contacts = [
    ...harborRadarControls.switches,
    harborRadarControls.range,
  ].map((p) => new Vector3(...p));
  assert(contacts[0].x < contacts[1].x && contacts[1].x < contacts[2].x);
  for (const pt of contacts) {
    const first = ray(
      pt.clone().addScaledVector(normal, 0.06),
      normal.clone().negate(),
      0.08,
    )[0];
    assert.equal(first?.object.name, "HarborRadar_MachinedAlloy");
    assert(first.point.distanceTo(pt) < 0.003);
  }
});
