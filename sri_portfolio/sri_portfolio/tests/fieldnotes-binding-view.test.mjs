import test from "node:test";
import assert from "node:assert/strict";
import { Box3, DoubleSide, Mesh, MeshBasicMaterial, PerspectiveCamera, Raycaster, Triangle, Vector3 } from "three";
import { fieldnotesBindingView } from "../app/lib/fieldnotes-binding-view.mjs";
import { fieldnotesCameras, fieldnotesDeskLamp, fieldnotesFolioPoint } from "../app/lib/fieldnotes-layout.mjs";
import { buildFieldnotesGeometry } from "../app/lib/fieldnotes-geometry.mjs";
import { fieldnotesCoastSource } from "../app/lib/fieldnotes-coast-site.mjs";
import { shippedModel } from "./helpers/authored-model.mjs";

const material = new MeshBasicMaterial({ side: DoubleSide });
const geometry = buildFieldnotesGeometry();
const solids = Object.entries(geometry).map(([name, shape]) => {
  const mesh = new Mesh(shape, material);
  mesh.name = name;
  return mesh;
});
const coast = (await shippedModel(fieldnotesCoastSource.split("?")[0])).scene;
coast.traverse((mesh) => {
  if (!mesh.isMesh) return;
  mesh.material = material;
  solids.push(mesh);
});

// Lamp head, bulb, stems and base all fit in this conservative envelope.
const lamp = new Box3().setFromPoints([
  new Vector3(...fieldnotesDeskLamp.base).add(new Vector3(0.10, -0.01, 0.08)),
  new Vector3(...fieldnotesDeskLamp.bulb).add(new Vector3(-0.14, 0.13, -0.14)),
]);

function cameraAt(shot, width, height) {
  const phone = width < height;
  const frame = phone ? shot.portrait : shot;
  const camera = new PerspectiveCamera(frame.fov, width / height, 0.22, 1000);
  camera.position.set(...frame.position);
  camera.lookAt(...frame.target);
  if (phone) camera.setViewOffset(width, height, 0, -height * 0.025, width, height);
  camera.updateMatrixWorld();
  return camera;
}

function boundsOnScreen(camera, shape) {
  const bounds = new Box3();
  const vertices = shape.attributes.position;
  for (let i = 0; i < vertices.count; i++) {
    bounds.expandByPoint(new Vector3().fromBufferAttribute(vertices, i).project(camera));
  }
  return bounds;
}

for (const [width, height] of [[1280, 800], [390, 844], [320, 720]]) {
  test(`binding table keeps both leaves and their cloth cover in the clear frame at ${width} × ${height}`, () => {
    const close = cameraAt(fieldnotesBindingView, width, height);
    const spread = boundsOnScreen(close, geometry.pages);
    const wide = boundsOnScreen(cameraAt(fieldnotesCameras.writing, width, height), geometry.pages);
    assert.ok(spread.min.x > -0.95 && spread.max.x < 0.95,
      `cloth cover leaves a margin on either side: ${spread.min.x} to ${spread.max.x}`);
    assert.ok(spread.min.y > -0.76 && spread.max.y < 0.64,
      `cover and paper clear the heading and bottom controls: ${spread.min.y} to ${spread.max.y}`);
    const span = spread.getSize(new Vector3());
    assert.ok(span.x > (width < height ? 1.4 : 0.9), "folio is the main object in the close shot");
    assert.ok(span.x > wide.getSize(new Vector3()).x * 2.5, "studio and reading shots have distinct scales");
    for (const side of [-1, 1]) {
      for (const u of [0.08, 0.5, 0.95]) for (const v of [0.06, 0.5, 0.94]) {
        const point = new Vector3(...fieldnotesFolioPoint(side, u, v));
        const ray = new Raycaster(close.position, point.clone().sub(close.position).normalize());
        const hit = ray.intersectObjects(solids, false)[0];
        assert.equal(hit?.object.name, "pages", "first visible surface is the modeled paper");
        assert.ok(hit.point.distanceTo(point) < 0.007, "ray reaches the selected part of the leaf");
        const lampHit = ray.ray.intersectBox(lamp, new Vector3());
        assert.ok(!lampHit || lampHit.distanceTo(close.position) > hit.distance);
      }
    }
    const guard = new Box3().setFromCenterAndSize(close.position, new Vector3(0.24, 0.24, 0.24));
    for (const x of [-1, 1]) for (const y of [-1, 1])
      guard.expandByPoint(new Vector3(x, y, -1).unproject(close));
    assert.ok(!guard.intersectsBox(lamp));
    for (const mesh of solids) {
      mesh.geometry.computeBoundingBox();
      if (!guard.intersectsBox(mesh.geometry.boundingBox.clone().applyMatrix4(mesh.matrixWorld))) continue;
      const { attributes: { position }, index } = mesh.geometry;
      for (let i = 0; i < (index?.count ?? position.count); i += 3) {
        const triangle = new Triangle(...[0, 1, 2].map((k) =>
          new Vector3().fromBufferAttribute(position, index ? index.getX(i + k) : i + k).applyMatrix4(mesh.matrixWorld)));
        assert.ok(!guard.intersectsTriangle(triangle), `camera/near plane intersects ${mesh.name}`);
      }
    }
  });
}

test("the actual chart fits its cabinet, stays visible from both reading positions and clears the desk", async () => {
  const {chartView,chartPosition,chartPaper} = await import("../app/lib/fieldnotes-chart-view.mjs");
  for(const [w,h] of [[1280,800],[390,844],[320,720]]){
    const eye=cameraAt(chartView,w,h);
    for (const x of [-.49,0,.49]) for (const y of [-.49,0,.49]) {
      const point=new Vector3(...chartPosition).add(new Vector3(chartPaper[0]*x,chartPaper[1]*y,0));
      const projected=point.clone().project(eye);
      assert.ok(Math.abs(projected.x)<.96 && projected.y>-.62 && projected.y<.70);
      const ray=new Raycaster(eye.position,point.clone().sub(eye.position).normalize(),.02,eye.position.distanceTo(point)-.004);
      assert.equal(ray.intersectObjects(solids,false).length,0, "shelf handle or wall hides chart");
    }
  }
});
