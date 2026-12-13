import test from "node:test";
import assert from "node:assert/strict";
import { AnimationMixer, Box3, Triangle, Vector3 } from "three";
import { shippedModel } from "./helpers/authored-model.mjs";
import { madeCampus } from "../app/lib/made-campus-data.mjs";
import {
  createAdultModel,
  applyAdultPose,
} from "../app/lib/soft-human-rig.mjs";
import {
  foundryActivities,
  foundryActivityAt,
  foundryActivityFloor,
  foundryActivityEnvelope,
  foundryActivityProps,
  advanceFoundryClock,
} from "../app/lib/foundry-activities.mjs";

const { scene: campus } = await shippedModel(madeCampus.source.split("?")[0]);
const { scene: source, animations } = await shippedModel(
  "/models/characters/soft-human.glb",
);
const radius = foundryActivityEnvelope.radius;
function sweptBox(actor) {
  const points = actor.route || [actor.position];
  return new Box3(
    new Vector3(
      Math.min(...points.map((p) => p[0])) - radius,
      foundryActivityFloor + 0.012,
      Math.min(...points.map((p) => p[1])) - radius,
    ),
    new Vector3(
      Math.max(...points.map((p) => p[0])) + radius,
      foundryActivityFloor + foundryActivityEnvelope.height,
      Math.max(...points.map((p) => p[1])) + radius,
    ),
  );
}
function triangles(mesh) {
  const p = mesh.geometry.attributes.position,
    index = mesh.geometry.index,
    result = [];
  for (let i = 0; i < (index?.count || p.count); i += 3)
    result.push(
      new Triangle(
        ...[0, 1, 2].map((k) =>
          new Vector3()
            .fromBufferAttribute(p, index ? index.getX(i + k) : i + k)
            .applyMatrix4(mesh.matrixWorld),
        ),
      ),
    );
  return result;
}
// Clip actual paving triangles against the entire swept rectangle; unlike point
// probes, area coverage detects gaps anywhere across the route's full width.
function clippedArea(triangle, box) {
  let poly = [triangle.a, triangle.b, triangle.c].map((v) => [v.x, v.z]);
  for (const [axis, limit, sign] of [
    [0, box.min.x, 1],
    [0, box.max.x, -1],
    [1, box.min.z, 1],
    [1, box.max.z, -1],
  ]) {
    const output = [];
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i],
        b = poly[(i + 1) % poly.length],
        ain = (a[axis] - limit) * sign >= 0,
        bin = (b[axis] - limit) * sign >= 0;
      if (ain) output.push(a);
      if (ain !== bin) {
        const t = (limit - a[axis]) / (b[axis] - a[axis]);
        output.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
      }
    }
    poly = output;
  }
  return (
    Math.abs(
      poly.reduce((sum, p, i) => {
        const q = poly[(i + 1) % poly.length];
        return sum + p[0] * q[1] - p[1] * q[0];
      }, 0),
    ) / 2
  );
}

test("all cast footprints and complete walking ribbons are supported by actual film-plaza paving", () => {
  const paving = campus.getObjectByName("Made_FilmPlazaPaving");
  assert(paving?.isMesh);
  const surface = triangles(paving).filter(
    (t) =>
      Math.max(t.a.y, t.b.y, t.c.y) - Math.min(t.a.y, t.b.y, t.c.y) < 0.001 &&
      Math.abs(t.a.y - foundryActivityFloor) < 0.005,
  );
  assert(surface.length > 1000);
  for (const actor of foundryActivities) {
    const box = sweptBox(actor),
      expected = (box.max.x - box.min.x) * (box.max.z - box.min.z);
    const covered = surface.reduce((sum, t) => sum + clippedArea(t, box), 0);
    assert(
      Math.abs(covered - expected) < 0.005,
      `${actor.id}: supported ${covered} of ${expected} square metres`,
    );
  }
});

test("full swept body/handset envelopes clear every other rendered campus mesh", () => {
  const boxes = foundryActivities.map((actor) => ({
    actor,
    box: sweptBox(actor),
  }));
  let checked = 0;
  campus.traverse((mesh) => {
    // These 18 scale-reference figures are explicitly removed by the parent;
    // everything else, including all foliage, furniture and paths, is checked.
    if (!mesh.isMesh || /^Made_StaticCrew_/.test(mesh.name)) return;
    for (const triangle of triangles(mesh))
      for (const { actor, box } of boxes) {
        checked++;
        assert(
          !box.intersectsTriangle(triangle),
          `${actor.id} intersects ${mesh.name}`,
        );
      }
  });
  assert(
    checked > 120000 * boxes.length,
    "must test the full rendered campus, including every foliage partition",
  );
  for (let a = 0; a < boxes.length; a++)
    for (let b = a + 1; b < boxes.length; b++)
      assert(
        !boxes[a].box.intersectsBox(boxes[b].box),
        `${boxes[a].actor.id}/${boxes[b].actor.id} routes collide`,
      );
});

test("deformed adult geometry remains inside the verified swept envelope", () => {
  for (const actor of foundryActivities) {
    const person = createAdultModel(source, actor.variation),
      mixer = new AnimationMixer(person.root);
    const idle = mixer
      .clipAction(animations.find((c) => c.name === "Idle"))
      .play();
    const walk = mixer
      .clipAction(animations.find((c) => c.name === "Walk"))
      .play();
    const envelope = sweptBox(actor);
    envelope.min.y = foundryActivityFloor - 0.035;
    for (let time = 0; time <= 32; time += 0.8) {
      const state = foundryActivityAt(actor, time);
      idle.setEffectiveWeight(state.speed ? 0 : 1);
      walk.setEffectiveWeight(state.speed ? 1 : 0);
      mixer.setTime(time);
      applyAdultPose(person.root, person.bones, { pose: state.pose });
      person.root.updateMatrixWorld(true);
      for (let i = 0; i < person.body.geometry.attributes.position.count; i++) {
        const p = person.body
          .getVertexPosition(i, new Vector3())
          .applyMatrix4(person.body.matrixWorld);
        p.applyAxisAngle(new Vector3(0, 1, 0), state.yaw).add(
          new Vector3(
            state.position[0],
            foundryActivityFloor,
            state.position[1],
          ),
        );
        assert(
          envelope.containsPoint(p),
          `${actor.id} vertex leaves verified envelope at ${time}: ${p.toArray()}`,
        );
      }
    }
    mixer.stopAllAction();
    person.dispose();
  }
});

test("pause freezes all activities and resume advances only bounded elapsed time", () => {
  let time = 4.1;
  const before = foundryActivities.map((a) => foundryActivityAt(a, time));
  for (let i = 0; i < 200; i++) time = advanceFoundryClock(time, 30, false);
  assert.deepEqual(
    foundryActivities.map((a) => foundryActivityAt(a, time)),
    before,
  );
  assert.equal(advanceFoundryClock(time, 30, true), time + 0.05);
  assert.equal(advanceFoundryClock(time, -1, true), time);
});

test("handheld props fit the checked envelope and remain supported by the actual rig", () => {
  for (const actor of foundryActivities.filter(
    (a) => foundryActivityProps[a.role],
  )) {
    const spec = foundryActivityProps[actor.role];
    for (const x of [-1, 1])
      for (const z of [-1, 1])
        assert(
          Math.hypot(
            spec.position[0] + (x * spec.size[0]) / 2,
            spec.position[2] + (z * spec.size[2]) / 2,
          ) < radius,
        );
    const person = createAdultModel(source, actor.variation);
    const mixer = new AnimationMixer(person.root);
    mixer.clipAction(animations.find((a) => a.name === "Idle")).play();
    const bounds = new Box3().setFromCenterAndSize(
      new Vector3(...spec.position),
      new Vector3(...spec.size),
    );
    for (let t = 0; t < 9; t += 0.3) {
      const state = foundryActivityAt(actor, t);
      mixer.setTime(t);
      applyAdultPose(person.root, person.bones, { pose: state.pose });
      person.root.updateMatrixWorld(true);
      const support = person.bones.Hand_R.getWorldPosition(new Vector3());
      assert(
        support.distanceTo(new Vector3(...state.pose.left)) < 0.005,
        "support wrist must reach without clamping",
      );
      assert(
        bounds.distanceToPoint(support) < 0.025,
        `${actor.id}: hand detached from prop`,
      );
    }
    mixer.stopAllAction();
    person.dispose();
  }
});

test("workers perform distinct tasks while visitors move and turn without teleporting", () => {
  for (const actor of foundryActivities) {
    const states = Array.from({ length: 19 }, (_, i) =>
      foundryActivityAt(actor, i * 0.5),
    );
    assert(
      new Set(
        states.map((s) => JSON.stringify(actor.route ? s.position : s.pose)),
      ).size > 3,
      `${actor.id} must visibly act over its task cycle`,
    );
    if (!actor.route) continue;
    let prev = foundryActivityAt(actor, 0);
    for (let t = 0.025; t < 45; t += 0.025) {
      const next = foundryActivityAt(actor, t);
      assert(
        Math.hypot(
          next.position[0] - prev.position[0],
          next.position[1] - prev.position[1],
        ) <=
          0.85 * 0.025 + 0.00001,
      );
      prev = next;
    }
  }
});
