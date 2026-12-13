import { BoxGeometry, DoubleSide, Line3, Matrix3, Matrix4, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from "three";
import { OBB } from "three/addons/math/OBB.js";
import {
  courts,
  courtPaths,
  courtBenches,
  courtTrees,
  courtPlanting,
  courtLamps,
  overlapsCourt,
} from "../app/lib/court-layout.mjs";
import { pavingCells, pavingSize } from "../app/lib/paving-layout.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import {
  walkingRoutes,
  fieldnotesBearingLength,
  fieldnotesBearingDepth,
  walkwayPlacements,
  pathSample,
  pathPose,
  pathHalfWidth,
  crossingLift,
  worldPavingGeometry,
} from "../app/lib/world-paths.mjs";
import {
  regions,
  regionDistance,
  worldPoint,
} from "../app/lib/world-layout.mjs";
import { buildFieldnotesGeometry, disposeFieldnotes } from "../app/lib/fieldnotes-geometry.mjs";
import { madeCampus } from "../app/lib/made-campus-data.mjs";
import { buildFieldnotesPaving } from "../app/lib/fieldnotes-surface.mjs";
import { fieldnotesCoastSource } from "../app/lib/fieldnotes-coast-site.mjs";
import { fieldnotesBridgeEdge, fieldnotesRoute, fieldnotesPavingStartAt, fieldnotesDeckHeight } from "../app/lib/fieldnotes-layout.mjs";
import { afterHoursCoastSource, afterHoursLandingSign } from "../app/lib/authored-island-sites.mjs";
import { afterHoursLandingWalk } from "../app/lib/afterhours-landing-walk.mjs";
import { homeCrossingGeometry } from "../app/lib/home-crossing.mjs";
import { outThereBoardwalkSteps, outThereBoardwalkLanding } from "../app/lib/out-there-site.mjs";
import { beginBridgeWalk, bridgeEyeHeight, sampleBridgeWalk } from "../app/lib/bridge-walk.mjs";
import { navigationStop } from "../app/lib/mobile-navigation.mjs";
import { streetRoutes, streetRange } from "../app/lib/street-view.mjs";
import { shippedModel } from "./helpers/authored-model.mjs";

const { scene: afterHoursCoast } = await shippedModel(afterHoursCoastSource.split("?")[0]);
afterHoursCoast.position.copy(worldPoint("court", [0, 0, 0]));
afterHoursCoast.updateMatrixWorld(true);
const apron = afterHoursCoast.getObjectByName("AfterHours_WestBridgeLandingDeck");

test("walking frames agree with the rendered deck and stay orthogonal", () => {
  const geometry = worldPavingGeometry();
  const material = new MeshBasicMaterial({ side: DoubleSide });
  const mesh = new Mesh(geometry, material);
  mesh.updateMatrixWorld();
  const ray = new Raycaster();
  for (const route of walkingRoutes)
    for (let i = 0; i <= 40; i++) {
      const pose = pathPose(route, i / 40);
      // The islands now share a sea plane above the globe: radial radius is
      // not a contact surface. Probe the actual drawn ribbon instead.
      if (!route.authored && i > 0 && i < 40) {
        ray.set(pose.position.clone().add(new Vector3(0, 5, 0)), new Vector3(0, -1, 0));
        const hit = ray.intersectObjects([mesh, apron])[0];
        assert(hit, `${route.from}→${route.to} missing deck at${i}`);
        assert(Math.abs(hit.point.y - pose.position.y) < .06, `${route.from}→${route.to} navigation left rendered deck at${i}`);
      }
      assert.ok(Math.abs(pose.up.dot(pose.forward)) < 1e-8);
      assert.ok(Math.abs(pose.right.dot(pose.forward)) < 1e-8);
      // The two leisure neighborhoods share a tangent plane. A level promenade
      // may be >18° from the radial vector at its far end while staying flat.
      const frames = regions.filter((r) => {
        const local = pose.position
          .clone()
          .sub(r.center)
          .applyQuaternion(r.rotation.clone().invert());
        return regionDistance(r, local.x, local.z) <= r.inner + 1;
      });
      assert.ok(
        Math.max(
          pose.up.dot(pose.normal),
          ...frames.map((r) => pose.up.dot(r.normal)),
        ) > 0.95,
      );
    }
  geometry.dispose();
  material.dispose();
});

test("both crossings meet the authored stone apron across their full walking width without overlapping it", () => {
  const geometry = worldPavingGeometry();
  const material = new MeshBasicMaterial({ side: DoubleSide });
  const ribbon = new Mesh(geometry, material);
  const ray = new Raycaster();
  for (const route of walkingRoutes.filter(({ to }) => to === "court")) {
    for (let sample = 0; sample <= 80; sample++) {
      const t = .955 + .045 * sample / 80;
      for (const lane of [-.9, -.675, -.45, -.225, 0, .225, .45, .675, .9]) {
        const foot = pathSample(route, t, lane, .115).position;
        ray.set(foot.clone().add(new Vector3(0, 1, 0)), new Vector3(0, -1, 0));
        const landing = ray.intersectObject(apron)[0];
        const road = ray.intersectObject(ribbon)[0];
        assert(landing || road, `Missing surface on ${route.from} at ${t}, lane ${lane}`);
        assert(!(landing && road), `Overlapping surfaces on ${route.from} at ${t}, lane ${lane}`);
        assert(Math.abs((landing || road).point.y - foot.y) < .06, `Step on ${route.from} at ${t}`);
      }
    }
  }
  geometry.dispose();
  material.dispose();
});
test("every connecting road clears all three playing areas with its full width", () => {
  const region = regions.find((r) => r.id === "court");
  const inverse = region.rotation.clone().invert();
  for (const route of walkingRoutes)
    for (let i = 0; i <= 300; i++)
      for (const side of [-1.2, 0, 1.2]) {
        const point = pathSample(route, i / 300, side)
          .position.sub(region.center)
          .applyQuaternion(inverse);
        if (point.y < -1) continue;
        for (const id of Object.keys(courts))
          assert.ok(
            !overlapsCourt(point.x, point.z, 0, 0, id, 0.4),
            `${route.from} → ${route.to} crosses ${id}: ${point.x},${point.z}`,
          );
      }
});
test("all snapped local paving stones clear the playing rectangles", () => {
  for (const p of pavingCells(courtPaths))
    for (const id of Object.keys(courts)) {
      assert.ok(
        !overlapsCourt(p.x, p.z, pavingSize[0] / 2, pavingSize[2] / 2, id, 0.5),
        `local paving crosses ${id}: ${p.x},${p.z}`,
      );
    }
});
test("court aprons, benches and tree crowns have their own space", () => {
  const entries = Object.entries(courts);
  for (let i = 0; i < entries.length; i++)
    for (let j = i + 1; j < entries.length; j++) {
      const [id, c] = entries[i];
      assert.ok(
        !overlapsCourt(
          c.center[0],
          c.center[1],
          c.width / 2 + c.apron,
          c.depth / 2 + c.apron,
          entries[j][0],
          entries[j][1].apron,
        ),
        `${id} apron overlaps another court`,
      );
    }
  for (const bench of courtBenches)
    for (const id of Object.keys(courts))
      assert.ok(
        !overlapsCourt(
          bench.position[0],
          bench.position[2],
          0.65,
          0.95,
          id,
          0.4,
        ),
      );
  for (const tree of courtTrees)
    for (const id of Object.keys(courts))
      assert.ok(
        !overlapsCourt(tree.x, tree.z, 2.2 * tree.s, 2.2 * tree.s, id, 0.6),
        `tree canopy overlaps ${id}`,
      );
});

test("court planting and light poles stay clear of every playing apron", () => {
  for (const p of courtPlanting)
    for (const [id, c] of Object.entries(courts))
      assert.ok(
        !overlapsCourt(p.x, p.z, 0.25, 0.25, id, c.apron),
        `plant inside ${id}`,
      );
  for (const [x, , z] of courtLamps)
    for (const [id, c] of Object.entries(courts))
      assert.ok(
        !overlapsCourt(x, z, 0.12, 0.12, id, c.apron),
        `lamp inside ${id}`,
      );
});

test("every island remains reachable from home without redundant ocean crossings", async () => {
  const { connections } = await import("../app/lib/world-paths.mjs");
  const seen = new Set(["studio"]);
  for (let i = 0; i < regions.length; i++)
    for (const [a, b] of connections) {
      if (seen.has(a)) seen.add(b);
      if (seen.has(b)) seen.add(a);
    }
  assert.deepEqual([...seen].sort(), regions.map((r) => r.id).sort());
  assert.equal(connections.length, regions.length - 1);
});

test("rendered slabs, curbs, footings and lamps clear court aprons", async () => {
  const { walkwayPlacements } = await import("../app/lib/world-paths.mjs");
  const region = regions.find((r) => r.id === "court");
  const inverse = region.rotation.clone().invert();
  for (const [kind, objects] of Object.entries(walkwayPlacements()))
    for (const p of objects) {
      const corners = [];
      for (const x of [-0.5, 0.5])
        for (const y of [-0.5, 0.5])
          for (const z of [-0.5, 0.5])
            corners.push(
              p.position
                .clone()
                .addScaledVector(p.right, x * p.size[0])
                .addScaledVector(p.up, y * p.size[1])
                .addScaledVector(p.forward, z * p.size[2])
                .sub(region.center)
                .applyQuaternion(inverse),
            );
      if (Math.max(...corners.map((p) => p.y)) < -1) continue;
      const minX = Math.min(...corners.map((p) => p.x)),
        maxX = Math.max(...corners.map((p) => p.x));
      const minZ = Math.min(...corners.map((p) => p.z)),
        maxZ = Math.max(...corners.map((p) => p.z));
      for (const [id, court] of Object.entries(courts))
        assert.ok(
          !overlapsCourt(
            (minX + maxX) / 2,
            (minZ + maxZ) / 2,
            (maxX - minX) / 2,
            (maxZ - minZ) / 2,
            id,
            court.apron,
          ),
          `${kind} intersects ${id} apron`,
        );
    }
});

test("Home viaduct rails stay outside the full walking width and meet the stringers", () => {
  const route = walkingRoutes.find(({ from, to }) => from === "studio" && to === "court");
  const geometry = homeCrossingGeometry();
  const material = new MeshBasicMaterial({ side: DoubleSide });
  const mesh = new Mesh(geometry, material);
  const ray = new Raycaster();
  const down = new Vector3(0, -1, 0);
  for (let section = 0; section <= 180; section++) {
    const t = 0.12 + 0.76 * section / 180;
    const half = pathHalfWidth(route, t);
    for (let lane = -4; lane <= 4; lane++) {
      const origin = pathSample(route, t, half * lane / 4, 2.115).position;
      ray.set(origin, down);
      assert.ok(ray.intersectObject(mesh, false).every(({ distance }) => distance >= 1.995),
        `bridge intrudes above the deck at section ${section}, lane ${lane}`);
    }
    if (section % 10 !== 0 || section === 0 || section === 180) continue;
    for (const side of [-1, 1]) {
      const origin = pathSample(route, t, side * 1.13, 1.215).position;
      ray.set(origin, down);
      const hits = ray.intersectObject(mesh, false);
      assert.ok(hits.some(({ distance }) => distance < 0.19), "post reaches the top rail");
      assert.ok(hits.some(({ distance }) => distance > 1.2), "stringer reaches beneath the post");
    }
  }
  geometry.dispose();
  material.dispose();
});

test("timber boardwalk lamp bases stay on trestle caps and off both decks", () => {
  const { footings, trestles } = walkwayPlacements();
  const material = new MeshBasicMaterial({ side: DoubleSide });
  const decks = walkingRoutes.filter(({ from }) => from === "trail")
    .map((route) => new Mesh(worldPavingGeometry([route]), material));
  const litCaps = trestles.filter(({ size }) => size[0] === 2.54);
  assert.ok(litCaps.length >= 10);
  const up = new Vector3(0, 1, 0);
  const ray = new Raycaster(new Vector3(), up.clone().negate());
  for (const cap of litCaps) {
    const footing = footings.find(({ position }) => position.distanceTo(cap.position) < 1.1);
    assert.ok(footing, "extended cap carries a lamp");
    const base = footing.position.clone().addScaledVector(footing.up, -footing.size[1] / 2);
    const local = base.clone().sub(cap.position);
    const radius = footing.size[0] / 2;
    assert.ok(Math.abs(local.dot(cap.right)) + radius <= cap.size[0] / 2);
    assert.ok(Math.abs(local.dot(cap.forward)) + radius <= cap.size[2] / 2);
    assert.ok(Math.abs(local.dot(up) - cap.size[1] / 2) < 1e-6);
    for (let i = 0; i < 32; i++) {
      const angle = i * Math.PI / 16;
      ray.ray.origin.copy(base).addScaledVector(footing.right, radius * Math.cos(angle))
        .addScaledVector(footing.forward, radius * Math.sin(angle)).addScaledVector(up, 2);
      assert.equal(ray.intersectObjects(decks, false).length, 0, "lamp footprint clears both rendered decks");
    }
  }
  for (const deck of decks) deck.geometry.dispose();
  material.dispose();
});

test("the timber fork has a single supported surface across the full branch width", () => {
  const routes = walkingRoutes.filter(({ from }) => from === "trail");
  const branch = routes.find(({ joinsRoute }) => joinsRoute);
  const geometry = worldPavingGeometry(routes);
  const material = new MeshBasicMaterial({ side: DoubleSide });
  const deck = new Mesh(geometry, material);
  const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0));
  for (let row = 1; row <= 100; row++) {
    const t = row / 1000;
    for (let lane = -4; lane <= 4; lane++) {
      ray.ray.origin.copy(pathSample(branch, t, pathHalfWidth(branch, t) * lane / 4, 2).position);
      const hits = ray.intersectObject(deck, false);
      assert.ok(hits.length > 0, `unsupported fork at row ${row}, lane ${lane}`);
      assert.ok(hits.at(-1).distance - hits[0].distance < 0.0001,
        `overlapping deck at row ${row}, lane ${lane}`);
    }
  }
  geometry.dispose();
  material.dispose();
});

test("rendered timber guards leave the full walking width and fork open", () => {
  const { guards, footings, posts, lamps } = walkwayPlacements();
  const geometry = new BoxGeometry();
  const material = new MeshBasicMaterial({ side: DoubleSide });
  const objects = guards.map((guard) => {
    const mesh = new Mesh(geometry, material);
    mesh.matrixAutoUpdate = false;
    mesh.matrix.makeBasis(guard.right, guard.up, guard.forward)
      .scale(new Vector3(...guard.size)).setPosition(guard.position);
    mesh.updateMatrixWorld();
    return mesh;
  });
  const up = new Vector3(0, 1, 0);
  const ray = new Raycaster(new Vector3(), up, 0, 1.2);
  for (const route of walkingRoutes.filter(({ from }) => from === "trail")) {
    assert(guards.some((guard) => guard.route === route.to && guard.guard === "upper"));
    const rows = Math.ceil(route.length / 0.35);
    for (let row = 0; row <= rows; row++) {
      const t = row / rows;
      for (let lane = -4; lane <= 4; lane++) {
        ray.ray.origin.copy(pathSample(route, t, lane * pathHalfWidth(route, t) / 4, 0.15).position);
        assert.equal(ray.intersectObjects(objects, false).length, 0,
          `${route.to} clearance at ${t.toFixed(4)} lane ${lane}`);
      }
    }
  }
  const bounds = (piece) => new OBB(piece.position, new Vector3(...piece.size).multiplyScalar(0.5),
    new Matrix3().setFromMatrix4(new Matrix4().makeBasis(piece.right, piece.up, piece.forward)));
  const fixtures = [...footings, ...posts, ...lamps].map(bounds);
  const sills = guards.filter(({ guard }) => guard === "sill").map(bounds);
  for (const guard of guards) {
    const body = bounds(guard);
    assert(fixtures.every((fixture) => !fixture.intersectsOBB(body)),
      `guard ${guard.guard} overlaps a mounted lamp at ${guard.position.toArray()}`);
    if (guard.guard === "post")
      assert(sills.some((sill) => sill.intersectsOBB(body)), "every guard post ties into an edge beam");
  }
  geometry.dispose();
  material.dispose();
});

test("Fieldnotes shore bearing supports the bridge, leaves full walking width, and meets garden paving", async () => {
  const route = walkingRoutes.find(r => r.from === "trail" && r.to === "future");
  const material = new MeshBasicMaterial({ side: DoubleSide });
  const bridge = new Mesh(worldPavingGeometry([route]), material);
  const garden = new Mesh(buildFieldnotesPaving(), material);
  const { scene: coast } = await shippedModel(fieldnotesCoastSource.split("?")[0]);
  for (const group of [garden, coast]) {
    group.position.copy(worldPoint("future", [0, 0, 0]));
    group.updateMatrixWorld(true);
  }
  const down = new Vector3(0,-1,0);
  const ray = (point, objects) => new Raycaster(point.clone().add(new Vector3(0,1,0)), down).intersectObjects(objects,true);
  // Sample actual mounted deck triangles across the approach, including the
  // raised coping to either side, then the splayed joint into the garden.
  for (let row = 0; row <= 32; row++) {
    const t = 1 - (fieldnotesBearingLength + .3) * (row + .01) / 32 / route.length;
    for (let lane = -8; lane <= 8; lane++) {
      const foot = pathSample(route,t,.949 * lane / 8,.115).position;
      const [surface] = ray(foot,[bridge,garden]);
      assert.ok(surface && Math.abs(surface.point.y - foot.y) < .008, "no step or cheek in the public lane");
    }
  }
  for (const side of [-1,1]) {
    const foot = pathSample(route, 1 - .65 * fieldnotesBearingDepth(side * 1.21) / route.length, side * 1.21, .115).position;
    const [cap] = ray(foot,[bridge]);
    const [ground] = ray(foot,[coast]);
    assert.ok(cap && cap.point.y > foot.y + .24, "cap stands visibly above the deck");
    assert.ok(ground && ground.point.y < foot.y, "actual coastal ground directly below the bearing");
    const hits = ray(foot,[bridge]);
    assert.ok(hits.some(hit => hit.point.y < ground.point.y - .025), "bearing is founded below the coast");
  }
  for (let lane = -9; lane <= 9; lane++) {
    const fraction = lane / 9 * .995;
    const edge = fieldnotesBridgeEdge(fraction);
    const x = fraction * fieldnotesRoute.loopWidth / 2;
    const start = worldPoint("future", [edge[0], fieldnotesDeckHeight(), edge[1]]);
    const end = worldPoint("future", [x, fieldnotesDeckHeight(), fieldnotesPavingStartAt(x)]);
    for (let i = 1; i <= 10; i++) {
      const foot = start.clone().lerp(end,i/11);
      const [surface] = ray(foot,[garden]);
      assert.ok(surface && Math.abs(surface.point.y-foot.y)<.002,"previous 12 cm paving gap now supports feet");
      assert.equal(ray(foot,[bridge]).filter(hit => Math.abs(hit.point.y-foot.y)<.003).length,0,"only one walk surface across the joint");
    }
  }
  bridge.geometry.dispose(); garden.geometry.dispose(); material.dispose();
});

test("both guided timber walks stay on the joined deck and retain their own phone steps", () => {
  const material = new MeshBasicMaterial({ side: DoubleSide });
  const mesh = new Mesh(worldPavingGeometry(), material);
  const down = new Vector3(0, -1, 0);
  const ray = new Raycaster(new Vector3(), down);
  for (const destination of ["projects", "future"]) {
    const steps = outThereBoardwalkSteps.filter((step) => step.boardwalkDestination === destination);
    assert.equal(steps.length, 4);
    const first = streetRoutes.trail.indexOf(steps[0]);
    for (const [offset, step] of steps.entries()) {
      const stop = `street:${first + offset}`;
      assert.equal(navigationStop("trail", stop, true), stop);
      assert.deepEqual(streetRange("trail", stop), { start: first, end: first + 3 });
      ray.ray.origin.fromArray(step.worldPosition).addScaledVector(down, -1);
      const [deck] = ray.intersectObject(mesh, false);
      assert.ok(deck && Math.abs(deck.distance - 1) < 0.1, `${step.label} sits on the rendered deck`);
    }
  }
  mesh.geometry.dispose();
  material.dispose();
});

test("both timber landing views reach their real receiving paths at walking height", async () => {
  const material = new MeshBasicMaterial({ side: DoubleSide });
  const built = buildFieldnotesGeometry();
  const { scene: foundry } = await shippedModel(madeCampus.source.split("?")[0]);
  const future = worldPoint("future", [0, 0, 0]);
  const garden = Object.values(built).map(geometry => {
    const mesh = new Mesh(geometry, material);
    mesh.position.copy(future);
    mesh.updateMatrixWorld(true);
    return mesh;
  });
  foundry.position.copy(worldPoint("projects", [0, 0, 0]));
  foundry.updateMatrixWorld(true);
  const bridge = new Mesh(worldPavingGeometry(), material);
  const down = new Vector3(0, -1, 0);
  const floor = (point, meshes) => {
    return new Raycaster(point.clone().addScaledVector(down, -1), down)
      .intersectObjects(meshes, true)[0];
  };
  for (const [destination, target, receiver] of [
    ["projects", [-39.15, 2.2, -25.5], [foundry]],
    ["future", [0, fieldnotesDeckHeight(), -4.8], garden],
  ]) {
    const landing = outThereBoardwalkLanding(destination);
    const { crossing, crossingT, worldPosition, worldLook } = landing;
    assert.ok(Math.abs((1 - crossingT) * crossing.length - .5) < .001);
    for (const t of [crossingT, .999]) {
      for (let lane = -8; lane <= 8; lane++) {
        const foot = pathSample(crossing, t, .942 * lane / 8, .115).position;
        const hit = floor(foot, [bridge, ...receiver]);
        assert.ok(hit && Math.abs(hit.point.y - foot.y) < .04,
          `${destination} apron is walkable from edge to edge, up to the joint`);
      }
    }
    const receiving = floor(worldPoint(destination, target), receiver);
    assert.ok(receiving && (destination === "future"
      ? receiving.object.geometry === built.paving
      : receiving.object.name === "Made_OliveAllee"));
    const eye = new Vector3(...worldPosition).addScaledVector(down, -bridgeEyeHeight);
    const tread = receiving.point;
    const gaze = new Vector3(...worldLook).sub(new Vector3(...worldPosition)).normalize();
    assert.ok(gaze.dot(tread.clone().sub(eye).normalize()) > .89,
      `${destination} landing frames the onward receiving path`);
    const direction = tread.clone().sub(eye);
    const obstructions = new Raycaster(eye, direction.clone().normalize(), 0, direction.length() - .04)
      .intersectObjects(receiver, true);
    assert.equal(obstructions.length, 0, `${destination} eye sees its actual paving from the timber joint`);
  }
  bridge.geometry.dispose();
  disposeFieldnotes(built);
  material.dispose();
});

test("the moving eye and both edges of its lane remain on each rendered crossing, in either direction", () => {
  const deck = new Mesh(worldPavingGeometry(), new MeshBasicMaterial({ side: DoubleSide }));
  const ray = new Raycaster();
  ray.ray.direction.set(0, -1, 0);
  const eye = new Vector3(), target = new Vector3();
  const guided = Object.values(streetRoutes).flat().filter(step => step.crossing);
  const routes = new Set(guided.map(step => step.crossing));
  assert.equal(routes.size, 4);
  for (const route of routes) {
    const stops = guided.filter(step => step.crossing === route);
    for (const sequence of [stops, [...stops].reverse()]) {
      for (let i = 1; i < sequence.length; i++) {
        const previous = sequence[i-1], next = sequence[i];
        const direction = new Vector3(...previous.worldLook).sub(new Vector3(...previous.worldPosition)).normalize();
        const walk = beginBridgeWalk(previous, next, null, direction);
        for (let n = 0; n <= 30; n++) {
          sampleBridgeWalk(walk, n / 30, eye, target);
          const lateral = pathPose(route, walk.at).right;
          const edge = pathHalfWidth(route, walk.at) - 0.04;
          for (const offset of [-edge, 0, edge]) {
            ray.ray.origin.copy(eye).addScaledVector(lateral, offset);
            const hit = ray.intersectObject(deck, false)[0];
            assert.ok(hit && Math.abs(hit.distance - bridgeEyeHeight) < 0.08, next.label);
          }
        }
        assert.ok(eye.distanceTo(new Vector3(...next.worldPosition).addScaledVector(new Vector3(...next.up), bridgeEyeHeight)) < 1e-7);
        assert.ok(target.sub(eye).normalize().distanceTo(walk.lastHeading) < 1e-7);
      }
    }
  }
  deck.geometry.dispose();
  deck.material.dispose();
});

test("changing direction mid-crossing starts from the current footing and gaze", () => {
  const [start, end] = outThereBoardwalkSteps;
  const eye = new Vector3(), target = new Vector3(), look = new Vector3(1,0,0);
  const forward = beginBridgeWalk(start, end, null, look);
  forward.manualHeading = look;
  sampleBridgeWalk(forward, 0.49, eye, target);
  const turnAt = eye.clone();
  assert.ok(target.sub(eye).normalize().distanceTo(look) < 1e-7);
  const back = beginBridgeWalk(end, start, forward, look);
  sampleBridgeWalk(back, 0, eye, target);
  assert.ok(eye.distanceTo(turnAt) < 1e-7);
  assert.ok(target.sub(eye).normalize().distanceTo(look) < 1e-7);
  assert.equal(beginBridgeWalk({}, start, null, look), null);
});

test("the After Hours sign clears the rendered connecting roads and the full guided landing lane", () => {
  const { position, yaw, panel, post } = afterHoursLandingSign;
  const region = regions.find(({ id }) => id === "court");
  const signCenter = new Vector3(...position);
  const geometry = worldPavingGeometry();
  const material = new MeshBasicMaterial({ side: DoubleSide });
  const ribbon = new Mesh(geometry, material);
  const localWalk = afterHoursCoast.getObjectByName("AfterHours_WestLandingWalk");
  assert.ok(localWalk);
  const ray = new Raycaster();
  const up = new Vector3(0, 1, 0);
  const lane = afterHoursLandingWalk.points.map(([x, , z]) => new Vector3(x, 0, z));
  const segments = lane.slice(1).map((end, i) => new Line3(lane[i], end));
  const closest = new Vector3();
  const localPaving = pavingCells(courtPaths);
  for (const [width, , thickness] of [panel, post]) {
    for (let column = 0; column <= 40; column++) {
      for (let row = 0; row <= 4; row++) {
        const point = new Vector3(width * (column / 40 - .5), 0, thickness * (row / 4 - .5))
          .applyAxisAngle(up, yaw).add(signCenter);
        const footprint = new Vector3(point.x, 0, point.z);
        assert.ok(segments.every(segment =>
          segment.closestPointToPoint(footprint, true, closest).distanceTo(footprint) >
          afterHoursLandingWalk.width / 2), "sign crosses the full guided landing lane");
        for (const cell of localPaving)
          assert.ok(Math.abs(point.x - cell.x) > pavingSize[0] / 2 ||
            Math.abs(point.z - cell.z) > pavingSize[2] / 2, "sign overlaps local paving");
        const world = point.clone().applyQuaternion(region.rotation).add(region.center);
        ray.set(world.addScaledVector(up, 3), up.clone().negate());
        assert.equal(ray.intersectObjects([ribbon, localWalk]).length, 0, "sign overhangs a rendered connecting road");
        if (width === post[0]) {
          const hit = ray.intersectObject(apron)[0];
          assert.ok(hit && Math.abs(hit.point.y - (world.y - 3)) < .02,
            "sign foot sits on the rendered landing");
        }
      }
    }
  }
  geometry.dispose();
  material.dispose();
});

test("chamfered rails, post fixings and trimmed plank coordinates stay in the surveyed envelopes", async () => {
  const { timberMemberGeometry } = await import("../app/lib/timber-joinery.mjs");
  for (const post of [true,false]) {
    const g = timberMemberGeometry(post);
    const pos = g.attributes.position;
    assert.ok(pos.count > 90);
    for (const dim of ["x","y","z"]) {
      assert.ok(g.boundingBox.min[dim] >= -.50001 && g.boundingBox.max[dim] <= .50001);
    }
    assert.equal(g.attributes.uv.count,pos.count);
    for (const uv of g.attributes.uv.array) assert.ok(Number.isFinite(uv));
    g.dispose();
  }
  const deck = worldPavingGeometry();
  assert.equal(deck.attributes.deckLane.count,deck.attributes.position.count);
  let positive = false, negative = false;
  for (const i of deck.index.array) {
    const lane = deck.attributes.deckLane.getX(i);
    assert.ok(Number.isFinite(lane) && Math.abs(lane)<4);
    if (deck.attributes.deckFinish.getZ(i)>.5) {
      positive ||= lane > .8;
      negative ||= lane < -.8;
    }
  }
  assert.ok(positive && negative);
  deck.dispose();
});
