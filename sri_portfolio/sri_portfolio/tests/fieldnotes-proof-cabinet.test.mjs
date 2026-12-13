import assert from "node:assert/strict";
import test from "node:test";
import { Color, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from "three";
import { buildFieldnotesGeometry, triangleCount } from "../app/lib/fieldnotes-geometry.mjs";
import { fieldnotesDisplayFrame, fieldnotesProofPoint, fieldnotesSignPoses } from "../app/lib/fieldnotes-layout.mjs";

const built = buildFieldnotesGeometry();
const surfaces = ["plinth", "panel", "trim"].map(name => {
  const mesh = new Mesh(built[name], new MeshBasicMaterial());
  mesh.name = name;
  return mesh;
});
const { plinth, panel } = fieldnotesDisplayFrame();
const west = plinth.x - plinth.hx;
const ray = new Raycaster();
function westFace(y, z) {
  ray.set(new Vector3(west - 1, y, z), new Vector3(1, 0, 0));
  return ray.intersectObjects(surfaces)[0];
}
function inkAt(u, v) {
  const [, y, z] = fieldnotesProofPoint(u, v);
  const hit = westFace(y, z);
  return new Color().fromBufferAttribute(hit.object.geometry.attributes.color, hit.face.a).getHexString();
}

test("the field proof presents both inks and bare paper to the terrace while the public sign retains its own support", () => {
  assert.equal(inkAt(.75, .76), "a75450");
  assert.equal(inkAt(.20, .50), "314454");
  assert.equal(inkAt(.80, .47), "42596a");
  assert.equal(inkAt(.32, .78), "f4e9cc");
  const [paperX, y, z] = fieldnotesProofPoint(.5, 1);
  const clamp = westFace(y - .008, z + .43);
  assert.ok(clamp.point.x < paperX && clamp.point.x > paperX - .025);
  const sign = fieldnotesSignPoses().socials;
  ray.set(new Vector3(...sign.position), new Vector3(-1, 0, 0));
  const front = ray.intersectObjects(surfaces)[0];
  assert.equal(front.object.name, "panel");
  assert.ok(front.distance < .015);
});

test("the flat-file drawers and their pulls step forward within the original case and leave floor contact", () => {
  const surface = (y, dz=0) => westFace(y,plinth.z+dz).point.x;
  const gap = surface(.298);
  for (const y of [.206, .389, .572]) {
    const face = surface(y), pull = surface(y+.028,.31);
    assert.ok(west < pull && pull + .025 < face && face + .035 < gap);
  }
  const cabinet = built.plinth;
  cabinet.computeBoundingBox();
  const { min, max } = cabinet.boundingBox;
  const epsilon = 1e-5;
  assert.ok(Math.abs(min.y) < epsilon && max.y <= panel.y + panel.hy + epsilon);
  assert.ok(min.x >= west-epsilon && max.x <= panel.x+panel.hx+epsilon);
  assert.ok(min.z >= plinth.z-plinth.hz-epsilon && max.z <= plinth.z+plinth.hz+epsilon);
  const points = cabinet.getAttribute("position");
  for (let i=0; i<points.count; i++) {
    if (points.getY(i) <= 2*plinth.hy+epsilon)
      assert.ok(points.getX(i) <= plinth.x+plinth.hx+epsilon);
  }
  assert.equal(cabinet.getAttribute("color").count, points.count);
  assert.ok(triangleCount(cabinet) <= 440);
});
