import test from "node:test";
import assert from "node:assert/strict";
import { courtCrowd, courtCrowdBudget } from "../app/lib/court-crowd.mjs";
import { courtPaths, overlapsCourt, volleyballShelterSeats } from "../app/lib/court-layout.mjs";
import { seatedCrowdClips } from "../app/lib/soft-human-rig.mjs";
import { bakeVat } from "../app/lib/vat.mjs";
import { shippedModel } from "./helpers/authored-model.mjs";
import { Raycaster, Vector3 } from "three";

test("the court crowd stays within its tier budget", () => {
  for (const tier of Object.keys(courtCrowdBudget))
    assert.equal(courtCrowd(tier).length, courtCrowdBudget[tier]);
});

test("spectators stand off the courts and walkers keep to the promenade", () => {
  const [[ax, az], [bx], width] = courtPaths[0];
  for (const a of courtCrowd("high")) {
    if (a.path)
      for (const [x, z] of a.path) {
        assert.ok(Math.abs(z - az) < width / 2, "walker off the promenade");
        assert.ok(x >= ax && x <= bx);
      }
    else
      for (const id of ["badminton", "volleyball", "basketball"])
        assert.ok(
          !overlapsCourt(a.x, a.z, 0.3, 0.3, id, 0.4),
          `spectator on ${id}`,
        );
  }
});

test("court crowd soles match the shipped terrace and actual promenade paving", async () => {
  const { pavingPlacements, pavingSize } =
    await import("../app/lib/paving-layout.mjs");
  const { courtPaths } = await import("../app/lib/court-layout.mjs");
  const { scene } = await shippedModel("/models/islands/after-hours-coast.glb");
  const terrain = scene.getObjectByName("AfterHours_ContinuousCoast");
  scene.updateMatrixWorld(true);
  const paving = pavingPlacements("court", courtPaths);
  for (const agent of courtCrowd("high")) {
    if (!agent.path) {
      const hit = new Raycaster(
        new Vector3(agent.x, 10, agent.z),
        new Vector3(0, -1, 0),
      ).intersectObject(terrain)[0];
      assert.ok(hit);
      assert.ok(Math.abs(2.8 + agent.groundOffset - hit.point.y) < 0.001);
    } else {
      const [a, b] = agent.path;
      for (let t = 0; t <= 1; t += 0.05) {
        const x = a[0] + (b[0] - a[0]) * t,
          z = a[1] + (b[1] - a[1]) * t;
        const cell = paving.find(
          (p) =>
            Math.abs(p.x - x) <= pavingSize[0] / 2 &&
            Math.abs(p.z - z) <= pavingSize[2] / 2,
        );
        // The small authored joints between pavers remain visible.
        if (cell)
          assert.ok(
            Math.abs(agent.groundOffset - (cell.y + cell.height / 2)) < 0.001,
          );
      }
    }
  }
});

test("the sheltered crowd leaves the west approach seat open on low and medium", () => {
  for (const tier of Object.keys(courtCrowdBudget)) {
    const seated = courtCrowd(tier).filter((agent) => agent.seatedPose);
    assert.equal(seated.length, tier === "high" ? 3 : 2);
    assert.equal(new Set(seated.map(({ seatedPose }) => seatedPose)).size, seated.length);
    assert.equal(seated.some(({ x }) => x === volleyballShelterSeats[0].x), tier === "high");
  }
});

test("the baked spectator poses differ without losing pan and shoe contact", async () => {
  const seated = courtCrowd("high").filter((agent) => agent.seatedPose);
  const { scene: coast } = await shippedModel("/models/islands/after-hours-coast.glb");
  const { scene: adult, animations } = await shippedModel("/models/characters/soft-human.glb");
  const vat = bakeVat(adult, animations, seatedCrowdClips(adult, seated[0].seatHeight));
  const parts = vat.geometry.attributes.part;
  const points = vat.positions.image.data;
  const terrain = coast.getObjectByName("AfterHours_ContinuousCoast");
  const pans = coast.getObjectByName("AfterHours_SpectatorSeats");
  const down = new Vector3(0, -1, 0);
  const handHeights = {};
  for (const agent of seated) {
    assert.equal(agent.yaw, 0);
    const clip = vat.layout[agent.seatedPose];
    assert.equal(clip.frames, 1);
    const start = clip.row * vat.size.rowsPerFrame * vat.size.width * 4;
    const hands = [Infinity, Infinity];
    let seatContact;
    const soles = [];
    for (let i = 0; i < parts.count; i++) {
      const offset = start + i * 4;
      const [x, y, z] = points.subarray(offset, offset + 3);
      const part = parts.getX(i);
      const side = x < 0 ? 0 : 1;
      if (part === 3 && z > -0.1 && z < 0.19 && (!seatContact || y < seatContact.y))
        seatContact = { x, y, z };
      if (part === 4 && (!soles[side] || y < soles[side].y))
        soles[side] = { x, y, z };
      if (part === 0 && z > .14 && y < 1.08)
        hands[side] = Math.min(hands[side], y);
    }
    assert.ok(seatContact && soles[0] && soles[1]);
    assert.ok(soles.every(({ z }) => z > 0.3), "both feet face the volleyball net");
    assert.ok(hands.every(Number.isFinite));
    handHeights[agent.seatedPose] = hands;
    for (const [contact, mesh] of [[seatContact, pans], ...soles.map((sole) => [sole, terrain])]) {
      const ray = new Raycaster(new Vector3(agent.x + contact.x, 4.1, agent.z + contact.z), down);
      const [hit] = ray.intersectObject(mesh, true);
      assert.ok(hit);
      assert.ok(Math.abs(contact.y + 2.8 + agent.groundOffset - hit.point.y) < 0.008);
    }
  }
  assert.ok(handHeights.WatchKnees.every((y) => y < .64), "both hands low near the knees");
  assert.ok(handHeights.WatchRally[0] < .64 && handHeights.WatchRally[1] > .8,
    "tracking pose raises one forearm above the other");
  assert.ok(handHeights.WatchRelaxed[0] > .7 && handHeights.WatchRelaxed[1] < .67,
    "the optional third silhouette reverses the hands at a lower height");
  vat.positions.dispose();
  vat.normals.dispose();
  vat.geometry.dispose();
});
