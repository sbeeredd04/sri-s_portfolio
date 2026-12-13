import test from "node:test";
import assert from "node:assert/strict";
import { Box3, Raycaster, Triangle, Vector2, Vector3, Matrix4 } from "three";
import { shippedModel } from "./helpers/authored-model.mjs";
import { agentexDoorWalk } from "../app/lib/made-campus-views.mjs";
import { madeCampus } from "../app/lib/made-campus-data.mjs";
import {
  foundryActivities,
  foundryActivityEnvelope,
} from "../app/lib/foundry-activities.mjs";
import {
  foundryRobots,
  foundryRobotFloor,
  agentexReceiving,
  foundryRobotAt,
  advanceRobotClock,
  buildFoundryRobot,
} from "../app/lib/foundry-robots.mjs";

const { scene: campus } = await shippedModel(madeCampus.source.split("?")[0]);
const built = Object.fromEntries(
  foundryRobots.map((r) => [r.kind, buildFoundryRobot(r.kind)]),
);
function envelope(actor, r = actor.radius, height = actor.height) {
  const p = actor.route || [actor.position];
  const floor = actor.floor ?? foundryRobotFloor;
  return new Box3(
    new Vector3(
      Math.min(...p.map((v) => v[0])) - r,
      floor + 0.012,
      Math.min(...p.map((v) => v[1])) - r,
    ),
    new Vector3(
      Math.max(...p.map((v) => v[0])) + r,
      floor + height,
      Math.max(...p.map((v) => v[1])) + r,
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

test("complete robot travel/gesture footprints stay on decoded paving and clear campus and cast", () => {
  const boxes = foundryRobots.map((robot) => ({ robot, box: envelope(robot) }));
  for (const { robot, box } of boxes) {
    const floor = robot.floor ?? foundryRobotFloor;
    const name = robot.kind === "service" ? "Made_AgentexReceivingApproach" : "Made_FilmPlazaPaving";
    const pavement = campus.getObjectByName(name);
    assert.ok(pavement, name);
    const surface = triangles(pavement).filter((t) =>
      [t.a.y, t.b.y, t.c.y].every(y => Math.abs(y - floor) < .005));
    const area = (box.max.x - box.min.x) * (box.max.z - box.min.z),
      covered = surface.reduce((s, t) => s + clippedArea(t, box), 0);
    assert(
      Math.abs(area - covered) < 0.005,
      `${robot.id}: ${covered}/${area}m² supported`,
    );
    for (const human of foundryActivities)
      assert(
        !box.intersectsBox(
          envelope(
            human,
            foundryActivityEnvelope.radius,
            foundryActivityEnvelope.height,
          ),
        ),
        `${robot.id} conflicts with ${human.id}`,
      );
  }
  assert(!boxes[0].box.intersectsBox(boxes[1].box));
  let visited = 0;
  campus.traverse((mesh) => {
    if (!mesh.isMesh || /^Made_StaticCrew_/.test(mesh.name)) return;
    visited++;
    const bounds = new Box3().setFromObject(mesh),
      near = boxes.filter(({ box }) => box.intersectsBox(bounds));
    if (!near.length) return;
    for (const triangle of triangles(mesh))
      for (const { robot, box } of near)
        assert(
          !box.intersectsTriangle(triangle),
          `${robot.id} intersects ${mesh.name}`,
        );
  });
  assert(visited > 100, "all campus meshes must enter the broad phase");
});

test("all actual animated robot vertices fit verified envelopes with feet at paving height", () => {
  for (const robot of foundryRobots) {
    const model = built[robot.kind],
      box = envelope(robot);
    const floor = robot.floor ?? foundryRobotFloor;
    box.min.y = floor - 0.001;
    let lowest = Infinity;
    for (let t = 0; t < 42; t += 0.35) {
      const pose = foundryRobotAt(robot, t),
        world = new Matrix4()
          .makeRotationY(pose.yaw)
          .setPosition(pose.position[0], floor, pose.position[1]);
      for (const p of model.parts) {
        const local = new Matrix4();
        if (p.part === "head")
          local.makeRotationY(pose.headYaw).setPosition(...model.pivots.head);
        if (p.part === "arm")
          local.makeRotationZ(pose.armAngle).setPosition(...model.pivots.arm);
        if (p.part === "case") local.makeTranslation(0, 0, pose.caseOffset);
        if (p.part === "rail") local.makeScale(1, 1, pose.railLength);
        const bounds = box.clone();
        if (p.part === "case" || p.part === "rail") bounds.min.z = agentexReceiving.caseCenter - .17;
        const matrix = world.clone().multiply(local),
          position = p.geometry.attributes.position;
        for (let i = 0; i < position.count; i++) {
          const v = new Vector3()
            .fromBufferAttribute(position, i)
            .applyMatrix4(matrix);
          lowest = Math.min(lowest, v.y);
          assert(
            bounds.containsPoint(v),
            `${robot.id}/${p.part}: outside envelope ${v.toArray()}`,
          );
        }
      }
    }
    assert(
      Math.abs(lowest - floor) < 0.003,
      `${robot.id} feet must touch paving`,
    );
  }
});

test("robots retain distinct silhouettes within a bounded geometry and material cost", () => {
  let totalTriangles = 0,
    totalDraws = 0;
  for (const robot of foundryRobots) {
    const model = built[robot.kind],
      keys = new Set();
    let triangles = 0;
    for (const p of model.parts) {
      const key = p.part + ":" + p.tone;
      assert(!keys.has(key), "material parts must be merged");
      keys.add(key);
      triangles += p.geometry.attributes.position.count / 3;
      for (const v of p.geometry.attributes.position.array)
        assert(Number.isFinite(v));
    }
    assert(triangles < 12000, `${robot.id}: ${triangles} triangles`);
    assert(model.parts.length <= 10);
    totalTriangles += triangles;
    totalDraws += model.parts.length;
  }
  assert(totalTriangles < 20000);
  assert(totalDraws <= 18);
  console.log(
    `Foundry robots: ${totalTriangles} triangles, ${totalDraws} material-part draws`,
  );
});

test("service route and greeting pause exactly and resume without a wall-clock jump", () => {
  let time = 3.8;
  const before = foundryRobots.map((r) => foundryRobotAt(r, time));
  for (let i = 0; i < 100; i++) time = advanceRobotClock(time, 60, false);
  assert.deepEqual(
    foundryRobots.map((r) => foundryRobotAt(r, time)),
    before,
  );
  assert.equal(advanceRobotClock(time, 60, true), time + 0.05);
  const service = foundryRobots[0];
  let previous = foundryRobotAt(service, 0);
  for (let t = 0.02; t < 84; t += 0.02) {
    const next = foundryRobotAt(service, t);
    assert(
      Math.hypot(
        next.position[0] - previous.position[0],
        next.position[1] - previous.position[1],
      ) <=
        0.5 * 0.02 + 0.00001,
    );
    previous = next;
  }
  assert(foundryRobotAt(foundryRobots[1], 4).armAngle > 0.7);
  assert.equal(foundryRobotAt(foundryRobots[1], 10).armAngle, 0);
});

test("courier transfers its case onto the actual receiving lip and returns with it", () => {
  const { shelfTop, shelfFront, caseCenter, dock } = agentexReceiving;
  const service = foundryRobots.find(robot => robot.kind === "service");
  const shelf = campus.getObjectByName("Agentex_Architecture");
  for (const x of [-.19, 0, .19]) for (const z of [-.14, 0, .14]) {
    const ray = new Raycaster(new Vector3(dock[0] + x, shelfTop + .02, caseCenter + z), new Vector3(0, -1, 0), 0, .035);
    const [hit] = ray.intersectObject(shelf);
    assert.ok(hit && Math.abs(hit.point.y - shelfTop) < .004, "the parked case sits on the shelf");
  }
  const body = campus.getObjectByName("Agentex_Architecture");
  const geometry = triangles(body);
  for (let t = 0; t <= 42; t += .25) {
    const p = foundryRobotAt(service, t);
    const x = p.position[0], z = p.position[1] - p.caseOffset;
    const caseBody = new Box3(new Vector3(x-.201, shelfTop+.004, z-.15), new Vector3(x+.201,shelfTop+.258,z+.15));
    assert.ok(!geometry.some(tri => caseBody.intersectsTriangle(tri)), "case clears masonry and window frames");
    const railTip = p.position[1] - p.railLength;
    assert.ok(railTip >= shelfFront - .005, "extendible rails stop at the dock");
    if (z > shelfFront) assert.ok(railTip < z + .09, "rails carry the case across the gap");
    if (t >= 3 && t <= 23) assert.ok(Math.abs(z - caseCenter) < .001, "case stays at receiving while the trolley backs away");
  }
  assert.equal(foundryRobotAt(service, 42).caseOffset, foundryRobotAt(service, 0).caseOffset);
});

test("service route preserves the full width of every pedestrian walk and Agentex door approach", () => {
  const courier = foundryRobots.find(robot => robot.kind === "service");
  const pedestrian = [...madeCampus.walks];
  for (let i = 1; i < agentexDoorWalk.points.length; i++) {
    const pair = agentexDoorWalk.points.slice(i - 1, i + 1).map(([x,,z]) => [x,z]);
    pedestrian.push([...pair, agentexDoorWalk.width]);
  }
  for (let t = 0; t <= 42; t += .25) {
    const center = new Vector2(...foundryRobotAt(courier,t).position);
    for (const [from, to, width] of pedestrian) {
      const a = new Vector2(...from), edge = new Vector2(...to).sub(a);
      const fraction = Math.max(0, Math.min(1, center.clone().sub(a).dot(edge) / edge.lengthSq()));
      const distance = center.distanceTo(a.addScaledVector(edge, fraction));
      assert.ok(distance > courier.radius + width / 2, `courier blocks walk from ${from} to ${to}`);
    }
  }
});

test.after(() => Object.values(built).forEach((model) => model.dispose()));
