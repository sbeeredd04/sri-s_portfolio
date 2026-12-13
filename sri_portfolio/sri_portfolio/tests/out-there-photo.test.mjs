import test from "node:test";
import assert from "node:assert/strict";
import { Box3, DoubleSide, PerspectiveCamera, Raycaster, Vector3 } from "three";
import { shippedModel } from "./helpers/authored-model.mjs";
import { outThereLiveSource, outThereStop } from "../app/lib/out-there-site.mjs";
import { outThereFrame } from "../app/lib/out-there-p11.mjs";
import { outThereWalks } from "../app/lib/out-there-walk-runtime.mjs";

const { scene } = await shippedModel(outThereLiveSource.split("?")[0]);
const { seaLevel, unitsPerMetre } = outThereFrame;
const native = (p) => p.clone().multiplyScalar(unitsPerMetre).add(new Vector3(0, seaLevel, 0));
const local = (p) => p.clone().sub(new Vector3(0, seaLevel, 0)).divideScalar(unitsPerMetre);
const wide = outThereStop("photo-wide"), detail = outThereStop("photo-detail");
scene.traverse((mesh) => {
  if (mesh.isMesh) for (const mat of [].concat(mesh.material)) mat.side = DoubleSide;
});

function screenBounds(name, shot, width, height) {
  const camera = new PerspectiveCamera(shot.fov, width / height, .22, 600);
  camera.position.set(...shot.position);
  camera.lookAt(...shot.target);
  if (width < height) camera.setViewOffset(width, height, 0, -height * .025, width, height);
  camera.updateMatrixWorld();
  const bounds = new Box3();
  scene.getObjectByName(name).traverse((mesh) => {
    if (!mesh.isMesh) return;
    const vertices = mesh.geometry.attributes.position;
    for (let i = 0; i < vertices.count; i++) {
      const vertex = new Vector3().fromBufferAttribute(vertices, i).applyMatrix4(mesh.matrixWorld);
      bounds.expandByPoint(local(vertex).project(camera));
    }
  });
  return bounds;
}

function firstHit(from, to) {
  const eye = native(from), direction = native(to).sub(eye).normalize();
  const hit = new Raycaster(eye, direction).intersectObject(scene, true)[0];
  assert.ok(hit);
  let owner = hit.object;
  while (owner.parent && owner.parent !== scene) owner = owner.parent;
  return { name: owner.name, position: local(hit.point) };
}

test("both lenses share standing height on the decoded shoreline trail", () => {
  const station = outThereWalks.find((walk) => walk.id === "L2__BRIDGE").points[103];
  const [x, y, z] = station;
  for (const shot of [wide, wide.portrait, detail, detail.portrait]) {
    assert.deepEqual(shot.position, [x, y + 1.68, z]);
  }
  for (const dx of [-.22, 0, .22]) for (const dz of [-.22, 0, .22]) {
    const hit = firstHit(new Vector3(x + dx, y + 1.68, z + dz), new Vector3(x + dx, y, z + dz));
    assert.match(hit.name, /trail/);
    assert.ok(Math.abs(hit.position.y - y) < .1);
  }
});

test("the shoreline has open lines of sight to the pavilion, curtain and neighbouring rock", () => {
  const eye = new Vector3(...wide.position);
  for (const [target, name] of [
    [[0, 25, 0], "lookout_roof"], [[2, 26, 1], "lookout_roof"],
    [[-.45, 6, 10], "waterfall"],
    [[-.45, 10, 9.7], "waterfall"], [[-3, 8, 9], "rock"],
  ]) {
    assert.equal(firstHit(eye, new Vector3(...target)).name, name, String(target));
  }
});

test("wide composes the entire falls and roof while the detail magnifies the lower cascade", () => {
  for (const [w, h] of [[1280, 800], [390, 844], [320, 720]]) {
    const a = w < h ? wide.portrait : wide, b = w < h ? detail.portrait : detail;
    const falls = screenBounds("waterfall", a, w, h);
    for (const name of ["waterfall", "lookout_roof", "falls_foam"]) {
      const box = screenBounds(name, a, w, h);
      assert.ok(box.min.x > -.96 && box.max.x < .96 && box.min.y > -.75 && box.max.y < .84, name);
    }
    const close = screenBounds("waterfall", b, w, h);
    const foam = screenBounds("falls_foam", b, w, h);
    assert.ok(close.max.x - close.min.x > 3 * (falls.max.x - falls.min.x));
    assert.ok(close.min.y < 0 && close.max.y > 1);
    assert.ok(foam.min.x < .8 && foam.max.x > -.8 && foam.min.y > -.8 && foam.max.y < .2);
    assert.ok(screenBounds("lookout_roof", b, w, h).min.y > 1);
  }
});
