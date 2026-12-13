import test from "node:test";
import assert from "node:assert/strict";
import { Box3, DoubleSide, Mesh, MeshBasicMaterial, PerspectiveCamera, Raycaster, Triangle, Vector3 } from "three";
import { homeSite } from "../app/lib/home-site.mjs";
import { homeDockArrival, homePedestrians, homeWorkshopWalk, quayStudioView } from "../app/lib/home-waterfront.mjs";
import { homeDispatchSource } from "../app/lib/home-dispatch-source.mjs";
import { homeTransitLantern } from "../app/lib/home-transit-lantern-source.mjs";
import { regions } from "../app/lib/world-layout.mjs";
import { authoredModel, shippedModel } from "./helpers/authored-model.mjs";

const home = regions.find(({ id }) => id === "studio");
const local = (point) => new Vector3(...point).sub(home.center).applyQuaternion(home.rotation.clone().invert());
const feet = homeWorkshopWalk.map((stage) => local(stage.worldPosition));
const eyeHeight = 1.68;
const halfWidth = homeSite.walks.find(({ name }) => name === "Rowhouse_05_WalkToStoop").width / 2;
const scenes = await Promise.all(["home-landform", "home-architecture"].map(authoredModel));
const solids = [];
const material = new MeshBasicMaterial({ side: DoubleSide });
for (const { scene } of scenes) {
  scene.traverse((source) => {
    if (!source.isMesh) return;
    const mesh = new Mesh(source.geometry, material);
    mesh.name = source.name;
    mesh.matrixWorld.copy(source.matrixWorld);
    solids.push(mesh);
  });
}
const paving = solids.filter((mesh) => homeSite.walks.some((walk) => walk.name === mesh.name));
const down = new Vector3(0, -1, 0);

test("the quay studio view stands on the pier and exposes the door, stacked loggias and complete roof edge", async () => {
  const hall = scenes[1].scene.getObjectByName("Rowhouse_07_Root");
  const hardware = await Promise.all([homeDispatchSource, homeTransitLantern]
    .map(src => shippedModel(src.split("?")[0], { geometryOnly: true })));
  const obstacles = [...solids];
  for (const { scene } of hardware) {
    scene.traverse(mesh => {
      if (!mesh.isMesh) return;
      mesh.material.side = DoubleSide;
      obstacles.push(mesh);
    });
  }
  for (const [view, aspect] of [[quayStudioView, 1.6], [quayStudioView.portrait, 390 / 844]]) {
    const eye = new Vector3(...view.position);
    const ground = new Raycaster(eye, down, 0, 2).intersectObjects(obstacles)[0];
    assert.equal(ground.object.name, "Home_HarborPierAndStairs");
    assert.ok(Math.abs(ground.distance - eyeHeight) < .015);
    const camera = new PerspectiveCamera(view.fov, aspect, .1, 1000);
    camera.position.copy(eye);
    camera.lookAt(new Vector3(...view.target));
    camera.updateMatrixWorld();
    const lamps = solids.find(mesh => mesh.name === "Home_HarborPromenadeLamps");
    const [lamp] = new Raycaster(new Vector3(12, 8, 49.1), down, 0, 6).intersectObject(lamps);
    const rightPost = hall.localToWorld(new Vector3(4.43, 6.9, 7.95));
    assert.ok(lamp.point.clone().project(camera).x > rightPost.project(camera).x,
      "promenade lamp head clears the right edge of the stacked loggias");
    for (const [part, mesh, point] of [
      ["door", "Shell", [3.008, 2.30, 5.84]],
      ["entry steps", "Shell", [3.008, .45, 8.2]],
      ["lower loggia", "Glazing", [1.1, 4.6, 8.15]],
      ["upper loggia", "Glazing", [1.3, 7.25, 8.15]],
      ["west roof", "Shell", [-4.18, 12.05, 1.98]],
      ["east roof", "Shell", [3, 12.05, 1.98]],
    ]) {
      const target = hall.localToWorld(new Vector3(...point));
      const projected = target.clone().project(camera);
      assert.ok(Math.abs(projected.x) < .85 && Math.abs(projected.y) < .75, part + " fits the shot");
      const sightline = target.sub(eye);
      const distance = sightline.length();
      const [hit] = new Raycaster(eye, sightline.normalize(), 0, distance + .12).intersectObjects(obstacles);
      assert.equal(hit?.object.name, "Rowhouse_07_" + mesh);
      assert.ok(Math.abs(hit.distance - distance) < .10, part + " remains visible past the eaves and pier fittings");
    }
  }
});

test("the full workshop lane stays supported on the shipped paving through both turns", () => {
  assert.equal(feet.length, 4);
  for (const [i, start] of feet.slice(0, -1).entries()) {
    const end = feet[i + 1];
    // Include square corner landings and the complete width between stages.
    const bounds = new Box3().setFromPoints([start, end]);
    bounds.min.x -= halfWidth;
    bounds.max.x += halfWidth;
    bounds.min.z -= halfWidth;
    bounds.max.z += halfWidth;
    // Meshopt quantization moves the decoded paving edges by ~8 μm.
    const edge = 0.000025;
    // The entire elliptic motion fits in this rectangle, including a
    // conservative 0.65 m adult reach around the path center.
    for (const lane of homePedestrians.lanes) {
      const { centerX, rangeX, rangeZ } = homePedestrians;
      assert.ok(bounds.max.x < centerX - rangeX - 0.65 ||
        bounds.min.x > centerX + rangeX + 0.65 ||
        bounds.max.z < lane - rangeZ - 0.65 || bounds.min.z > lane + rangeZ + 0.65,
        `stage ${i}: pedestrian lane at ${lane} overlaps the guided route`);
    }
    const nx = Math.ceil((bounds.max.x - bounds.min.x) / 0.18);
    const nz = Math.ceil((bounds.max.z - bounds.min.z) / 0.18);
    for (let ix = 0; ix <= nx; ix++) for (let iz = 0; iz <= nz; iz++) {
      const origin = new Vector3(
        bounds.min.x + edge + (bounds.max.x - bounds.min.x - 2 * edge) * ix / nx,
        bounds.max.y + 0.15,
        bounds.min.z + edge + (bounds.max.z - bounds.min.z - 2 * edge) * iz / nz,
      );
      const hits = new Raycaster(origin, down, 0, 0.23).intersectObjects(paving, false);
      assert.ok(hits.length, `stage ${i} missing paving under ${origin.toArray()}`);
    }
    // Exact triangle-box intersection across the standing volume also catches
    // rails, furniture, steps or foliage too thin for a sampling interval.
    bounds.min.y += 0.09;
    bounds.max.y += 2.1;
    for (const mesh of solids) {
      mesh.geometry.computeBoundingBox();
      if (!mesh.geometry.boundingBox.clone().applyMatrix4(mesh.matrixWorld).intersectsBox(bounds)) continue;
      const { position } = mesh.geometry.attributes;
      const { index } = mesh.geometry;
      const triangle = new Triangle();
      for (let j = 0; j < (index?.count ?? position.count); j += 3) {
        for (const [k, vertex] of [triangle.a, triangle.b, triangle.c].entries()) {
          vertex.fromBufferAttribute(position, index ? index.getX(j + k) : j + k).applyMatrix4(mesh.matrixWorld);
        }
        assert.ok(!bounds.intersectsTriangle(triangle), `stage ${i}: ${mesh.name} intrudes into the lane`);
      }
    }
  }
});

function firstHit(from, toward) {
  return new Raycaster(from, toward.clone().sub(from).normalize(), 0, 120).intersectObjects(solids, false)[0];
}

test("dock frames stand on the landing, with workshop window and roof visible from the quay", () => {
  const bay = local(homeWorkshopWalk[2].worldLook);
  bay.y += eyeHeight;
  const roof = new Vector3(bay.x, 12.1, bay.z - 0.9);
  for (const frame of [homeDockArrival, homeDockArrival.portrait]) {
    const camera = new Vector3(...frame.position);
    const contact = new Raycaster(camera, down, 0, 2).intersectObjects(solids, false)[0];
    assert.equal(contact?.object.name, "Home_HarborPierAndStairs");
    assert.ok(contact.distance <= 1.72 && contact.distance >= 1.55);
    const aim = new Vector3(...frame.target).sub(camera);
    for (const [target, name] of [[bay, "Rowhouse_05_Glazing"], [roof, "Rowhouse_05_Shell"]]) {
      assert.equal(firstHit(camera, target)?.object.name, name);
      assert.ok(aim.angleTo(target.clone().sub(camera)) < frame.fov * Math.PI / 360);
    }
  }
  const eye = feet[2].clone();
  eye.y += eyeHeight;
  assert.equal(firstHit(eye, bay)?.object.name, "Rowhouse_05_Glazing");
});

test("the actual wharf, water beside it, and the inland threshold are visible in each arrival", () => {
  const ray = new Raycaster();
  // Include all structures near the pier so an open-water ray cannot pass
  // through the shelter, seawall or rails to succeed.
  const waterline = 0;
  for (const [frame, aspect] of [[homeDockArrival, 1440 / 900], [homeDockArrival.portrait, 390 / 844]]) {
    const view = new PerspectiveCamera(frame.fov, aspect, 0.1, 200);
    view.position.fromArray(frame.position);
    view.lookAt(...frame.target);
    view.updateMatrixWorld();
    const near = solids.filter((mesh) => {
      mesh.geometry.computeBoundingBox();
      const box = mesh.geometry.boundingBox.clone().applyMatrix4(mesh.matrixWorld);
      return box.max.z > 46 && box.min.x < 40 && box.max.x > -30;
    });
    let water = 0, pier = 0;
    for (const y of [-0.9, -0.72, -0.54, -0.36, -0.18]) {
      for (const x of [-0.94, -0.72, -0.5, -0.28, 0, 0.28, 0.5, 0.72, 0.94]) {
        ray.setFromCamera({ x, y }, view);
        ray.far = (waterline - view.position.y) / ray.ray.direction.y;
        const hit = ray.intersectObjects(near, false)[0];
        if (!hit) water++;
        if (hit?.object.name === "Home_HarborPierAndStairs") pier++;
      }
    }
    assert.ok(water >= 3 && pier >= 4, `lower frame needs visible water (${water}/45) and pier (${pier}/45)`);
    const opening = feet[0].clone().project(view);
    assert.ok(Math.abs(opening.x) < 0.75 && Math.abs(opening.y) < 0.65);
    // A point on the west rail stays visibly in frame, and is the first solid hit.
    const rail = new Vector3(4.152, 2.39, 63.5);
    const projected = rail.clone().project(view);
    assert.ok(Math.abs(projected.x) < 1 && Math.abs(projected.y) < 1);
    assert.equal(firstHit(view.position, rail)?.object.name, "Home_HarborPierAndStairs");
  }
});

test("a full-width standing visitor clears the T-head, pier rails and eight real wharf stair rises", () => {
  const boards = solids.find(({ name }) => name === "Home_HarborPierAndStairs");
  const approach = paving.find(({ name }) => name === "Home_DockApproach");
  const start = new Vector3(...homeDockArrival.position);
  const end = feet[0];
  const headroom = 2.1;
  const lane = new Box3().setFromPoints([start, end]).expandByScalar(1.0);
  lane.min.y = 1.3;
  lane.max.y = 2.65 + headroom;
  const near = [];
  for (const mesh of solids) {
    mesh.geometry.computeBoundingBox();
    if (!mesh.geometry.boundingBox.clone().applyMatrix4(mesh.matrixWorld).intersectsBox(lane)) continue;
    const { index, attributes: { position } } = mesh.geometry;
    for (let i = 0; i < (index?.count ?? position.count); i += 3) {
      const vertices = [0, 1, 2].map((j) => new Vector3()
        .fromBufferAttribute(position, index ? index.getX(i + j) : i + j).applyMatrix4(mesh.matrixWorld));
      const bounds = new Box3().setFromPoints(vertices);
      if (bounds.intersectsBox(lane)) near.push({ name: mesh.name, triangle: new Triangle(...vertices), bounds });
    }
  }
  const steps = 170;
  let previous = null, rises = 0;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const center = start.clone().lerp(end, t);
    let floorMin = Infinity, floorMax = -Infinity;
    for (const offset of [-1, -0.5, 0, 0.5, 1]) {
      const x = center.x + offset * halfWidth;
      // A 10 mm joint between timber boards is supported on either side
      // of a shoe. Preserve those real joints in the decoded geometry.
      const contacts = [-0.012, 0, 0.012].flatMap((dz) => {
        const ray = new Raycaster(new Vector3(x, 2.8, center.z + dz), down, 0, 1.5);
        const hit = ray.intersectObjects([boards, approach], false)[0];
        return hit ? [hit.point.y] : [];
      });
      assert.ok(contacts.length, `unsupported board at ${x}, ${center.z}`);
      floorMin = Math.min(floorMin, ...contacts);
      floorMax = Math.max(floorMax, ...contacts);
    }
    if (previous !== null && floorMax - previous > 0.10) rises++;
    previous = floorMax;
    // Each slice overlaps its neighbors and spans the full body width.
    const dz = (start.z - end.z) / steps / 2 + 0.001;
    const dx = Math.abs(start.x - end.x) / steps / 2 + halfWidth;
    const body = new Box3(new Vector3(center.x - dx, floorMax + 0.24, center.z - dz),
      new Vector3(center.x + dx, floorMin + headroom, center.z + dz));
    for (const solid of near) {
      if (body.intersectsBox(solid.bounds))
        assert.ok(!body.intersectsTriangle(solid.triangle), `${solid.name} inside wharf corridor at ${center.z}`);
    }
  }
  assert.equal(rises, 8);
});

test("final public viewpoint reveals the actual table, lamp and door on desktop and phone", () => {
  const stage = homeWorkshopWalk.at(-1);
  const eye = feet.at(-1).clone().addScaledVector(new Vector3(0,1,0), eyeHeight);
  const target = local(stage.worldLook);
  target.y += eyeHeight;
  // Witness points on the street-facing edge of the walnut top, lampshade
  // and painted door in the decoded Rowhouse 05 model. A mullion, curtain
  // or railing in the way would be the first opaque surface instead.
  const features = [
    { point: [-3.55,4.535,34.255], glazed: true },
    { point: [-2.12,4.535,34.255], glazed: true },
    { point: [-2.454,5.17,34.075], glazed: true },
    { point: [.816,4.5,34.825], glazed: false },
    { point: [1.30,4.6,34.825], glazed: false },
  ];
  for (const { point, glazed } of features) {
    const witness = new Vector3(...point);
    const ray = new Raycaster(eye,witness.clone().sub(eye).normalize());
    const hits = ray.intersectObjects(solids,false);
    assert.equal(hits[0].object.name, glazed ? "Rowhouse_05_Glazing" : "Rowhouse_05_Shell");
    const opaque = hits.find(hit => hit.object.name !== "Rowhouse_05_Glazing");
    assert.equal(opaque.object.name, "Rowhouse_05_Shell");
    assert.ok(opaque.point.distanceTo(witness) < .012, `occluded feature at ${point}`);
  }
  for (const [width,height,fov] of [[1280,800,stage.fov],[390,844,stage.portraitFov]]) {
    const camera = new PerspectiveCamera(fov,width/height,.22,1000);
    camera.position.copy(eye);
    camera.lookAt(target);
    camera.updateMatrixWorld(true);
    const frame = features.map(({ point }) => new Vector3(...point).project(camera));
    assert.ok(frame.every(p => Math.abs(p.x)<.9 && Math.abs(p.y)<.38), "features visible above controls");
    assert.ok((frame[1].x-frame[0].x)*width/2 > 85, "worktable reads as a distinct surface");
  }
});
