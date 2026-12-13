import test from "node:test";
import assert from "node:assert/strict";
import { Box3, DoubleSide, Mesh, MeshBasicMaterial, PerspectiveCamera, Raycaster, Triangle, Vector3 } from "three";
import { foundryTools, buildFoundryTools } from "../app/lib/foundry-tools.mjs";
import { madeCampus } from "../app/lib/made-campus-data.mjs";
import { madeStop } from "../app/lib/made-campus-views.mjs";
import { shippedModel } from "./helpers/authored-model.mjs";

const { scene } = await shippedModel(madeCampus.source.split("?")[0]);
const mat = new MeshBasicMaterial({ side: DoubleSide });
const obstacles = [];
scene.traverse((node) => {
  if (!node.isMesh || node.name === foundryTools.replacedMesh || /water|wake|foam/i.test(node.name)) return;
  const mesh = new Mesh(node.geometry, mat);
  mesh.name = node.name;
  mesh.matrix.copy(node.matrixWorld);
  mesh.matrixAutoUpdate = false;
  mesh.updateMatrixWorld();
  obstacles.push(mesh);
});
const built = buildFoundryTools();
const fixture = Object.values(built).map((g) => new Mesh(g, mat));
for (const o of fixture) o.updateMatrixWorld();
const front = foundryTools.surface;

test("tool display stays inside its actual existing reservation and its posts reach the ground", () => {
  for (const [name, geometry] of Object.entries(built)) {
    geometry.computeBoundingBox();
    const b = geometry.boundingBox;
    assert(b.min.x >= -26.1 && b.max.x <= -21.9, `${name}: outside tool-wall width`);
    assert(b.min.z >= 13.75 && b.max.z <= 14.25, `${name}: outside tool-wall depth`);
    assert(b.min.y >= foundryTools.ground - 1e-5);
  }
  assert(Math.abs(built.metal.boundingBox.min.y - foundryTools.ground) < 1e-5);
  assert.equal(foundryTools.items.length, 5);
  assert.deepEqual(foundryTools.items.map((t) => t.name), ["Notion", "Obsidian", "Cursor", "Claude", "Codex"]);
});

test("desktop and phone tools cameras clear shipped buildings and frame the complete printed display", () => {
  for (const phone of [false, true]) {
    const view = phone ? madeStop("tools").portrait : madeStop("tools");
    const w = phone ? 390 : 1440, h = phone ? 844 : 900;
    const camera = new PerspectiveCamera(view.fov, w / h, 0.22, 1000);
    camera.position.set(...view.position);
    camera.lookAt(...view.target);
    if (phone) camera.setViewOffset(w, h, 0, -h * 0.025, w, h);
    camera.updateMatrixWorld(true);
    const eye = camera.position;
    const body = new Box3(eye.clone().addScalar(-0.22), eye.clone().addScalar(0.22));
    for (const mesh of obstacles) {
      mesh.geometry.computeBoundingBox();
      if (!body.intersectsBox(mesh.geometry.boundingBox.clone().applyMatrix4(mesh.matrixWorld))) continue;
      const p = mesh.geometry.attributes.position, ix = mesh.geometry.index;
      for (let i = 0; i < (ix?.count ?? p.count); i += 3) {
        const points = [0, 1, 2].map((j) => new Vector3().fromBufferAttribute(p, ix ? ix.getX(i + j) : i + j).applyMatrix4(mesh.matrixWorld));
        assert(!body.intersectsTriangle(new Triangle(...points)), `${phone ? "phone" : "desktop"} eye intersects ${mesh.name}`);
      }
    }
    const projected = new Box3();
    for (let ix = 0; ix <= 12; ix++) for (let iy = 0; iy <= 8; iy++) {
      const point = new Vector3(front[0] - 1.86 + ix * 3.72 / 12, front[1] - 1.06 + iy * 2.12 / 8, front[2]);
      const ray = new Raycaster(eye, point.clone().sub(eye).normalize(), 0.03, eye.distanceTo(point) - 0.004);
      const hits = ray.intersectObjects([...obstacles, ...fixture], false);
      assert.equal(hits.length, 0, `${phone ? "phone" : "desktop"}: printed region ${ix},${iy} blocked by ${hits.map((h) => h.object.name)}`);
      projected.expandByPoint(point.clone().project(camera));
    }
    assert(projected.min.x > -0.94 && projected.max.x < 0.94, `display horizontally clipped: ${projected.min.x}..${projected.max.x}`);
    assert(projected.min.y > -0.6 && projected.max.y < 0.6, "printed display must stay in the central view");
    assert((projected.max.x - projected.min.x) * w / 2 >= (phone ? 290 : 580), "tool names need a useful projected display size");
  }
});

test.after(() => { Object.values(built).forEach((g) => g.dispose()); mat.dispose(); });
