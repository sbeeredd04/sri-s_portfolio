import test from "node:test";
import assert from "node:assert/strict";
import { Box3, DoubleSide, PerspectiveCamera, Raycaster, Vector3 } from "three";
import { shippedModel } from "./helpers/authored-model.mjs";
import { madeStop } from "../app/lib/made-campus-views.mjs";
import { aetherSite, aetherPoint, aetherView } from "../app/lib/made-stage.mjs";
import { aetherBranches, aetherQuestion } from "../app/lib/aether-branches.mjs";
import { projectExhibits } from "../app/lib/project-exhibits.mjs";

const { scene } = await shippedModel("/models/islands/made-aether.glb");
scene.traverse((mesh) => {
  if (mesh.isMesh) for (const mat of [].concat(mesh.material)) mat.side = DoubleSide;
});

test("the notebook and the working route model share both answers", () => {
  const [question, ...choices] = projectExhibits.aether.steps;
  assert.equal(question.result, aetherQuestion);
  assert.deepEqual(choices, aetherBranches.map(({ id, label, answer }) => ({ id, label, result: answer })));
});

test("each route stays large enough to distinguish and unobstructed on the drafting table", () => {
  for (const [w, h] of [[1280, 800], [390, 844], [320, 720]]) {
    const shot = aetherView("inside", w < h);
    const camera = new PerspectiveCamera(shot.fov, w / h, .22, 600);
    camera.position.set(...shot.position);
    camera.lookAt(...shot.target);
    if (w < h) camera.setViewOffset(w, h, 0, -h * .025, w, h);
    camera.updateMatrixWorld();
    // The asset is authored in showroom-local space, whereas the lens is in campus space.
    const point = (v) => new Vector3(...aetherPoint(v.toArray()));
    const origin = point(new Vector3());
    const eye = camera.position.clone().sub(origin).applyAxisAngle(new Vector3(0, 1, 0), -aetherSite.yaw);
    for (const name of ["Aether_RoutePhoto", "Aether_RouteRain"]) {
      const mesh = scene.getObjectByName(name);
      assert.ok(mesh?.isMesh, name);
      const box = new Box3(), vertices = mesh.geometry.attributes.position;
      let seen = 0, sampled = 0;
      for (let i = 0; i < vertices.count; i++) {
        const p = new Vector3().fromBufferAttribute(vertices, i).applyMatrix4(mesh.matrixWorld);
        box.expandByPoint(point(p).project(camera));
        if (i % Math.ceil(vertices.count / 25) === 0) {
          const delta = p.clone().sub(eye);
          const ray = new Raycaster(eye, delta.clone().normalize(), 0, delta.length() - .002);
          if (!ray.intersectObject(scene, true).some(({ object }) => object !== mesh)) seen++;
          sampled++;
        }
      }
      assert.ok(box.min.x > -.96 && box.max.x < .96 && box.min.y > -.72 && box.max.y < .79, [w, name, box.min.toArray(), box.max.toArray()].join(" "));
      assert.ok((box.max.x - box.min.x) * w / 2 > 35, name);
      assert.ok((box.max.y - box.min.y) * h / 2 > 18, name);
      assert.ok(seen >= sampled * .7, name + " visible sampling " + seen + "/" + sampled);
    }
  }
});

test("the street eye stands on the full approach and sees both routes through one window pane", async () => {
  const campus = (await shippedModel("/models/islands/made-campus.glb")).scene;
  const view = madeStop("aether-window");
  assert.deepEqual(view.position, view.portrait.position);
  const eye = new Vector3(...view.position);
  for (const dx of [-.25, 0, .25]) for (const dz of [-.25, 0, .25]) {
    const foot = eye.clone().add(new Vector3(dx, 0, dz));
    const ray = new Raycaster(foot, new Vector3(0, -1, 0));
    const hit = ray.intersectObject(campus, true)[0];
    assert.equal(hit?.object.name, "Aether_Approach");
    assert.ok(Math.abs(hit.distance - 1.68) < .035);
  }
  // The lower corner of the actual folding stile places the viewer outside.
  const frame = scene.getObjectByName("Aether_Panel_RInner_Frame");
  const corner = new Box3().setFromObject(frame).min;
  for (const [w, h] of [[1280, 800], [390, 844], [320, 720]]) {
    const shot = w < h ? view.portrait : view;
    const camera = new PerspectiveCamera(shot.fov, w / h, .22, 600);
    camera.position.copy(eye);
    camera.lookAt(...shot.target);
    if (w < h) camera.setViewOffset(w, h, 0, -h * .025, w, h);
    camera.updateMatrixWorld();
    const projected = new Vector3(...aetherPoint(corner.toArray())).project(camera);
    assert.ok(Math.abs(projected.x) < .86 && projected.y > -.8 && projected.y < 0,
      `the glazing sill remains in the street frame at ${w}: ${projected.toArray()}`);
  }
  const localEye = eye.clone().sub(new Vector3(...aetherSite.center))
    .applyAxisAngle(new Vector3(0, 1, 0), -aetherSite.yaw);
  for (const [sample, name] of [
    [[-.225, 1.27, .77], "Aether_RoutePhoto"],
    [[.23, 1.27, .77], "Aether_RouteRain"],
    [[-.12, 1.84, 1.12], "Aether_CeilingLights"],
  ]) {
    const delta = new Vector3(...sample).sub(localEye);
    const hits = new Raycaster(localEye, delta.clone().normalize(), 0, delta.length() + .08).intersectObject(scene, true);
    const surfaces = [...new Set(hits.map(({ object }) => object.name))];
    assert.deepEqual(surfaces.slice(0, 2), ["Aether_Panel_RInner_Glass", name]);
  }
});

test("the desktop monitor visitor sees the whole physical screen and its opt-in controls", () => {
  const shot = madeStop("aether-monitor");
  const eye = new Vector3(...shot.position).sub(new Vector3(...aetherSite.center))
    .applyAxisAngle(new Vector3(0, 1, 0), -aetherSite.yaw);
  for (const dx of [-.24, .24]) for (const dz of [-.24, .24]) {
    const foot = eye.clone().add(new Vector3(dx, 0, dz));
    const hit = new Raycaster(foot, new Vector3(0, -1, 0)).intersectObject(scene, true)[0];
    assert.ok(Math.abs(hit.distance - 1.68) < .03);
  }
  const bounds = new Box3().setFromObject(scene.getObjectByName("Aether_DisplayScreen"));
  for (const [width, height] of [[1280, 800], [900, 750]]) {
    const camera = new PerspectiveCamera(shot.fov, width / height, .22, 600);
    camera.position.set(...shot.position);
    camera.lookAt(...shot.target);
    camera.updateMatrixWorld();
    const corners = [];
    for (const x of [bounds.min.x + .01, bounds.max.x - .01]) {
      for (const y of [bounds.min.y + .01, bounds.max.y - .01]) {
        const p = new Vector3(x, y, bounds.max.z);
        corners.push(p);
        const direction = p.clone().sub(eye).normalize();
        assert.equal(new Raycaster(eye, direction).intersectObject(scene, true)[0]?.object.name, "Aether_DisplayScreen");
      }
    }
    const control = new Vector3(0, bounds.max.y + .22, bounds.max.z + .016);
    const delta = control.clone().sub(eye);
    assert.equal(new Raycaster(eye, delta.clone().normalize(), 0, delta.length()).intersectObject(scene, true).length, 0);
    for (const p of [...corners, control]) {
      const projected = new Vector3(...aetherPoint(p.toArray())).project(camera);
      assert.ok(Math.abs(projected.x) < .99 && Math.abs(projected.y) < .84,
        "monitor and Html controls fit " + width + " " + projected.toArray());
    }
  }
});

test("quay-facing Aether glazing reveals a real proof bench while shielding the exhibit display", () => {
  const sight = (x, y) => new Raycaster(new Vector3(x, y, -7), new Vector3(0, 0, 1))
    .intersectObject(scene, true);
  for (const [x, y] of [[-4.60, 1.35], [-3.45, 1.46], [-2.28, 1.35]]) {
    const [pane, proof] = sight(x, y);
    assert.equal(pane?.object.name, "Aether_FixedGlazing");
    assert.ok(Math.abs(pane.point.z + 5.31) < .004,
      "the operative glazing sits 19 cm behind the original masonry face");
    assert.equal(proof?.object.name, "Aether_Interior");
    assert.ok(proof.point.z - pane.point.z > .7 && proof.point.z - pane.point.z < 1,
      "the proof rack stands inside on the work bench");
  }
  for (const x of [-1.55, 0, 1.55]) {
    const [first] = sight(x, 2.25);
    assert.equal(first?.object.name, "Aether_Architecture");
    assert.ok(Math.abs(first.point.z + 5.5) < .004);
  }
});
