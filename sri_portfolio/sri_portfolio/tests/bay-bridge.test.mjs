import test from "node:test";
import assert from "node:assert/strict";
import { DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from "three";
import {
  bridgeGeometry,
  bridgePoint,
  cableHeight,
  bayRoute,
} from "../app/lib/bay-bridge.mjs";
import {
  bayCrossing,
  crossingLift,
  pathPose,
  walkingRoutes,
  worldPavingGeometry,
} from "../app/lib/world-paths.mjs";
import { WORLD_RADIUS } from "../app/lib/world-layout.mjs";

test("crossing ramps meet shore paths continuously and keep the deck above water", () => {
  assert.equal(bayRoute.from, "projects");
  assert.equal(bayRoute.to, "court");
  assert.equal(crossingLift(bayRoute, 0), 0);
  assert.equal(crossingLift(bayRoute, 1), 0);
  for (let i = 1; i <= 500; i++) {
    const t = i / 500,
      a = crossingLift(bayRoute, t),
      b = crossingLift(bayRoute, t - 0.002);
    assert.ok(
      Math.abs(a - b) / (0.002 * bayRoute.length) < 0.23,
      "approach gradient",
    );
    if (t >= 0.43 && t <= 0.74)
      assert.ok(
        bridgePoint(t).length() > WORLD_RADIUS + 3,
        "deck clears ocean",
      );
  }
});
test("suspension cable descends to anchors and clears the headroom at midspan", () => {
  const {
    start,
    end,
    towers: [a, b],
  } = bayCrossing;
  assert.ok(Math.abs(cableHeight(start) - 1.1) < 1e-8);
  assert.ok(Math.abs(cableHeight(end) - 1.1) < 1e-8);
  for (const t of [a, b]) assert.ok(Math.abs(cableHeight(t) - 12.4) < 1e-8);
  assert.equal(cableHeight((a + b) / 2), 3.5);
});
test("the full structural geometry clears the pedestrian envelope and stays within its render budget", () => {
  const { geometries } = bridgeGeometry();
  let triangles = 0;
  // Test every rendered vertex, not just centerline members. On this curved
  // world use the nearest path frame, then check lateral + vertical clearance.
  const frames = Array.from({ length: 281 }, (_, i) =>
    pathPose(
      bayRoute,
      bayCrossing.start - .04 + ((bayCrossing.end - bayCrossing.start + .08) * i) / 280,
    ),
  );
  for (const geometry of Object.values(geometries)) {
    const p = geometry.attributes.position;
    triangles += p.count / 3;
    for (let i = 0; i < p.count; i++) {
      const v = new Vector3().fromBufferAttribute(p, i);
      let frame = frames[0],
        distance = Infinity;
      for (const f of frames) {
        const along = (v.x - f.position.x) ** 2 + (v.z - f.position.z) ** 2;
        if (along < distance) {
          distance = along;
          frame = f;
        }
      }
      const delta = v.clone().sub(frame.position),
        y = delta.dot(frame.normal),
        x = Math.abs(delta.dot(frame.right));
      assert.ok(
        !(y > 0.12 && y < 2.2 && x < 1.39),
        `structure obstructs walking: lateral ${x}, height ${y}`,
      );
    }
    geometry.dispose();
  }
  assert.ok(triangles < 14000, `${triangles} triangles`);
  assert.equal(Object.keys(geometries).length, 4);
});

test("Red Span finish follows the actual deck metres and fades out on both approaches", () => {
  const surface = worldPavingGeometry([bayRoute]);
  const { position, deckFinish, deckLane } = surface.attributes;
  assert.equal(deckFinish.itemSize, 4);
  assert.equal(deckFinish.count, position.count);
  const steps = Math.ceil(bayRoute.length / .72);
  let blendedRows = 0;
  for (let row = 0; row <= steps; row++) {
    const t = row / steps;
    const center = row * 6 + 2;
    const blend = deckFinish.getW(center);
    assert.ok(Math.abs(deckFinish.getX(center) - t * bayRoute.length) < .001);
    assert.equal(deckFinish.getY(center), 0);
    assert.equal(deckFinish.getZ(center), 0);
    assert.equal(deckFinish.getW(center + 1), blend);
    if (t > bayCrossing.start + .035 && t < bayCrossing.end - .035) {
      assert.equal(blend, 1);
      assert.ok(deckLane.getX(row * 6 + 4) > 1.29, "drainage lies inside the curb");
    } else if (t < bayCrossing.start || t > bayCrossing.end) {
      assert.equal(blend, 0);
    } else if (blend > 0 && blend < 1) blendedRows++;
  }
  assert.ok(blendedRows > 3, "fade has intermediate values on the real approach vertices");
  const others = worldPavingGeometry(walkingRoutes.filter(route => route !== bayRoute));
  const finish = others.attributes.deckFinish;
  for (let i = 0; i < finish.count; i++) assert.equal(finish.getW(i), 0);
  surface.dispose();
  others.dispose();
});

test("formed towers show an open haunch, raised crown and cable saddles at both portals", () => {
  const { geometries } = bridgeGeometry();
  const material = new MeshBasicMaterial({ side: DoubleSide });
  const steel = new Mesh(geometries.steel, material);
  for (const t of bayCrossing.towers) {
    const frame = pathPose(bayRoute, t);
    function across(x, y) {
      const eye = bridgePoint(t, x, y).addScaledVector(frame.forward, -2);
      return new Raycaster(eye, frame.forward, 0, 4).intersectObject(steel)[0];
    }
    assert.ok(across(0, 4.66), "raised central crest");
    assert.equal(across(1.03, 4.69), undefined, "crest steps down at each shoulder");
    assert.ok(across(1.92, 3.48), "the shoulder scales down to deck level");
    assert.equal(across(0, 3.48), undefined, "the shaped shoulder leaves the center open");
    for (const side of [-1, 1]) {
      const crown = bridgePoint(t, side * 2.25, 13.18).addScaledVector(frame.forward, .62);
      const [saddle] = new Raycaster(crown, frame.normal.clone().negate(), 0, 1.2)
        .intersectObject(steel);
      assert.ok(saddle, "a saddle is centered over the loaded cable");
      const localHeight = saddle.point.clone().sub(frame.position).dot(frame.normal);
      assert.ok(localHeight > cableHeight(t) + .16 && localHeight < 12.98);
    }
  }
  assert.equal(geometries.steel.attributes.color.count, geometries.steel.attributes.position.count);
  Object.values(geometries).forEach((geometry) => geometry.dispose());
  material.dispose();
});

test("bridge walking stays on its own deck route and does not jump into the apartment", async () => {
  const { streetRoutes, streetRange } =
    await import("../app/lib/street-view.mjs");
  const indices = streetRoutes.projects
    .map((n, i) => (n.group === "bay" ? i : -1))
    .filter((i) => i >= 0);
  assert.equal(indices.length, 5);
  assert.equal(streetRange("projects", "street:0").end, indices[0] - 1);
  for (const i of indices) {
    const node = streetRoutes.projects[i],
      range = streetRange("projects", `street:${i}`);
    assert.equal(range.start, indices[0]);
    assert.equal(range.end, indices.at(-1));
    const point = new Vector3(...node.worldPosition),
      up = new Vector3(...node.up);
    assert.ok(Math.abs(up.length() - 1) < 1e-8);
    assert.ok(
      point.length() > WORLD_RADIUS + 2,
      "camera foot must stay on the raised crossing",
    );
    assert.ok(
      point.distanceTo(new Vector3(...node.worldLook)) < 5,
      "look toward the next deck section",
    );
  }
});

test("bay overview uses the bridge deck vertical instead of the distant city vertical", async () => {
  const { bridgeView } = await import("../app/lib/bay-bridge.mjs");
  const up = new Vector3(...bridgeView.up),
    deck = pathPose(bayRoute, 0.59);
  assert.ok(up.distanceTo(deck.normal) < 1e-8);
  assert.ok(Math.abs(up.dot(deck.right)) < 1e-8);
  assert.ok(Math.abs(up.dot(deck.forward)) < 0.01);
});

test("both bay towers fit the desktop and portrait composition", async () => {
  const { PerspectiveCamera } = await import("three");
  const { bridgeView } = await import("../app/lib/bay-bridge.mjs");
  const { worldPoint } = await import("../app/lib/world-layout.mjs");
  for (const [width, height] of [
    [1440, 900],
    [390, 844],
  ]) {
    const view = width < 560 ? bridgeView.portrait : bridgeView;
    const camera = new PerspectiveCamera(view.fov, width / height, 0.22, 3000);
    camera.position.copy(worldPoint("projects", view.position));
    camera.up.set(...bridgeView.up);
    camera.lookAt(worldPoint("projects", view.target));
    camera.updateMatrixWorld();
    for (const t of bayCrossing.towers)
      for (const side of [-2.6, 2.6])
        for (const y of [-1.5, 13]) {
          const point = bridgePoint(t, side, y).project(camera);
          assert.ok(
            Math.abs(point.x) < 0.8,
            `${width}px clips a tower horizontally`,
          );
          assert.ok(
            point.y > -0.4 && point.y < 0.3,
            `${width}px tower is under navigation`,
          );
          assert.ok(point.z > -1 && point.z < 1);
        }
  }
});

test("the Home midpoint looks at the nearest Red Span tower from its original walking position", async () => {
  const { homeCrossingWalk } = await import("../app/lib/home-crossing.mjs");
  const { walkingRoutes } = await import("../app/lib/world-paths.mjs");
  const midpoint=homeCrossingWalk.find(node => node.label === "Beside the Red Span");
  const eye=new Vector3(...midpoint.worldPosition);
  const home=walkingRoutes.find(route => route.from === "studio" && route.to === "court");
  assert.ok(eye.distanceTo(pathPose(home,.53).position)<.001);
  const tower=pathPose(bayRoute,bayCrossing.towers[1]).position;
  const look=new Vector3(...midpoint.worldLook);
  assert.ok(Math.hypot(look.x-tower.x,look.z-tower.z)<.01);
  assert.ok(look.y>tower.y+3 && look.y<tower.y+cableHeight(bayCrossing.towers[1]));
});
