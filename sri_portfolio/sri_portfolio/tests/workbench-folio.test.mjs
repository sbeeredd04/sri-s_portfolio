import test from "node:test";
import assert from "node:assert/strict";
import { Raycaster, Mesh, MeshBasicMaterial, PerspectiveCamera, Vector3 } from "three";
import { madeWorkbench } from "../app/lib/made-workbench.mjs";
import { folioSite, folioSheet, folioCradle, folioWorldPoint, curlFolioPage } from "../app/lib/workbench-folio.mjs";
import { folioLeaves, workbenchNotebooks } from "../app/lib/workbench-notebooks.mjs";
import { workbenchProjects } from "../app/json/workbench.js";

test("every notebook on the table opens its matching published workbench project", () => {
  const covers = workbenchNotebooks.map(({ id, name }) => [id, name]);
  const projects = workbenchProjects.map(({ id, name }) => [id, name]);
  assert.deepEqual(covers, projects);
});

test("both rails rest on the shipped tabletop and bear directly on the cloth cover", () => {
  const mesh = new Mesh(folioCradle(), new MeshBasicMaterial());
  mesh.position.set(folioSite.x, folioSite.y, folioSite.z);
  mesh.updateMatrixWorld();
  const rails = mesh.geometry.attributes.position;
  for (let i = 0; i < rails.count; i++) {
    const p = new Vector3().fromBufferAttribute(rails, i).add(mesh.position);
    assert.ok(p.y >= madeWorkbench.tableTop - 1e-6);
    assert.ok(Math.abs(p.x - madeWorkbench.table.center[0]) < madeWorkbench.table.size[0]/2);
    assert.ok(Math.abs(p.z - madeWorkbench.table.center[2]) < madeWorkbench.table.size[2]/2);
  }
  for (const x of [-.31, .31]) for (const y of [.01, .15, .29, .52]) {
    const p = folioWorldPoint(x, y, folioSite.boardBack);
    const ray = new Raycaster(p.clone().add(new Vector3(0, .1, 0)), new Vector3(0,-1,0));
    assert.ok(ray.intersectObject(mesh)[0]?.point.distanceTo(p) < .0001);
  }
  assert.ok(folioWorldPoint(0, -.019, folioSite.boardBack).y >= madeWorkbench.tableTop);
});

test("the page curl stays attached to the binding and lands on the printed left margin", () => {
  const initial = folioSheet(1), moving = folioSheet(1), left = folioSheet(-1);
  for (const t of [0, .25, .5, .75, 1]) {
    curlFolioPage(initial, moving, t);
    for (let i = 0; i < moving.attributes.position.count; i++) {
      const rest = initial.attributes.position, p = moving.attributes.position;
      assert.equal(p.getY(i), rest.getY(i));
      assert.ok(p.getZ(i) >= rest.getZ(i));
      if (rest.getX(i) < .004) assert.ok(Math.abs(p.getX(i)) < .004);
      if (t === 1) assert.ok(Math.abs(p.getX(i) - left.attributes.position.getX(i)) < 1e-6);
      if (t === 0 || t === 1) assert.equal(moving.attributes.uv.getX(i).toFixed(5),
        (t ? left : initial).attributes.uv.getX(i).toFixed(5));
    }
  }
});

test("both printed leaves fit the camera across all tested reader aspects", () => {
  for (const [width,height] of [[1280,800],[390,844],[320,568]]) {
    const view = width < 700 ? folioSite.view.portrait : folioSite.view;
    const camera = new PerspectiveCamera(view.fov, width/height, .22, 100);
    camera.position.set(...view.position);
    camera.lookAt(...view.target);
    camera.updateMatrixWorld(true);
    for (const side of [-1,1]) {
      const p = folioSheet(side).attributes.position;
      for (let i=0; i<p.count; i++) {
        const point = folioWorldPoint(p.getX(i), p.getY(i), .04 + p.getZ(i)).project(camera);
        assert.ok(Math.abs(point.x) < .99 && Math.abs(point.y) < .75);
      }
    }
  }
});

test("a single-source record stays one leaf and each published story section has one page", () => {
  const record = {description:"A public reference."};
  assert.deepEqual(folioLeaves(record), [{title:"Project brief",body:record.description}]);
  const story = {title:"Reading", body:"A published annotation."};
  assert.deepEqual(folioLeaves({...record, story:[{},story]}), [...folioLeaves(record),story]);
});
