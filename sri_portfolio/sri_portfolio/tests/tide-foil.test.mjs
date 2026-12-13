import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import {
  Box3,
  Matrix4,
  PerspectiveCamera,
  Texture,
  Triangle,
  Vector3,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "meshoptimizer";
import { bay } from "../app/lib/line-bay.mjs";
import { foilMotion, foilPeriod } from "../app/lib/tide-foil.mjs";
import { paving } from "../app/lib/tide-plan.mjs";

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
loader.register((parser) => {
  parser.loadTextureImage = () => Promise.resolve(new Texture());
  return { name: "geometry_only" };
});
async function load(name) {
  const bytes = await readFile(
    new URL("../public/tide/" + name + ".glb", import.meta.url),
  );
  const { scene } = await loader.parseAsync(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length),
    "",
  );
  scene.updateMatrixWorld(true);
  return scene;
}
const [model, coast] = await Promise.all([load("foil"), load("bay")]);

test("The hydrofoil has underwater lifting surfaces, cabin glazing, pearl paint, cabin seats and running lights", () => {
  const bounds = new Box3().setFromObject(model, true);
  assert.ok(bounds.min.y < -0.7 && bounds.max.y > 2);
  assert.ok(bounds.max.z - bounds.min.z > 7 && bounds.max.z - bounds.min.z < 9);
  assert.ok(
    model.getObjectByName("Iridescent_ceramic").material.clearcoat > 0.8,
  );
  assert.ok(
    model.getObjectByName("Smoked_panoramic_glass").material.transparent,
  );
  const seat = model.getObjectByName("Saddle_leather");
  assert.ok(new Box3().setFromObject(seat, true).min.y > 1);
  for (const id of ["Cabin_glow", "Coral_tail_lights"])
    assert.ok(model.getObjectByName(id).material.emissiveIntensity > 1);
});

// Test the actual exported triangles against a padded box enclosing the entire
// vessel in its local frame. The sea phase, banking and turn are the live ones.
test("The banked hull and submerged foils clear every rock, mooring, pier and bridge over a full circuit", () => {
  const obstacles = [];
  const reach = new Box3(new Vector3(-68, -8, -10), new Vector3(-9, 1, 47));
  const add = (name, a, b, c, pad) => {
    const tri = new Triangle(a, b, c);
    const bounds = new Box3().setFromPoints([a, b, c]);
    if (bounds.intersectsBox(reach)) obstacles.push({ name, tri, bounds, pad });
  };
  coast.traverse((mesh) => {
    if (!mesh.isMesh) return;
    const {
      index,
      attributes: { position },
    } = mesh.geometry;
    const pts = Array.from({ length: position.count }, (_, i) =>
      new Vector3()
        .fromBufferAttribute(position, i)
        .applyMatrix4(mesh.matrixWorld),
    );
    // More room around moored cutters accounts for their pitch and roll.
    const pad = /cutters|canvas/i.test(mesh.name) ? 1.05 : 0.65;
    for (let j = 0; j < index.count; j += 3)
      add(
        mesh.name,
        pts[index.getX(j)],
        pts[index.getX(j + 1)],
        pts[index.getX(j + 2)],
        pad,
      );
  });
  for (const [i, quad] of paving.entries()) {
    // Extend the entire boardwalk footprint to the seabed and include a
    // generous margin beyond the outside edges of its piers and guardrails.
    const [a, b, c, d] = quad.map(([x, z]) => new Vector3(x, -5, z));
    add("span " + i, a, b, c, 1.2);
    add("span " + i, a, c, d, 1.2);
  }
  const water = bay(false, coast, true);
  const camera = new PerspectiveCamera();
  water.set("dusk", new Vector3(0, 1, 0), { wind: 16, windDirection: 218 });
  const motion = foilMotion(model, water);
  const [boat, wake] = motion.group.children;
  const bounds = new Box3().setFromObject(model, true);
  const padded = new Box3(),
    broad = new Box3(),
    inv = new Matrix4(),
    tri = new Triangle();
  const initial = boat.position.clone();
  let previous;
  try {
    for (let i = 0; i <= 840; i++) {
      const t = (foilPeriod * i) / 840;
      water.update(t, camera, "walk", false);
      motion.update(t);
      boat.updateMatrixWorld(true);
      const { x, y, z } = boat.position;
      assert.ok(Math.abs(y + 5 - water.heave(x, z)) < 1e-6);
      if (previous) assert.ok(boat.position.distanceTo(previous) < 0.2);
      previous = boat.position.clone();
      inv.copy(boat.matrixWorld).invert();
      broad.copy(bounds).expandByScalar(1.2).applyMatrix4(boat.matrixWorld);
      for (const o of obstacles) {
        if (!broad.intersectsBox(o.bounds)) continue;
        tri.copy(o.tri);
        tri.a.applyMatrix4(inv);
        tri.b.applyMatrix4(inv);
        tri.c.applyMatrix4(inv);
        padded.copy(bounds).expandByScalar(o.pad);
        if (padded.intersectsTriangle(tri))
          assert.fail(o.name + " at " + t + " seconds");
      }
      const vertices = wake.geometry.attributes.position;
      for (let k = 0; k < vertices.count; k += 43) {
        const height = water.heave(vertices.getX(k), vertices.getZ(k)) - 5;
        assert.ok(Math.abs(vertices.getY(k) - height - 0.065) < 0.0001);
      }
      const version = vertices.version;
      motion.update(t);
      assert.equal(vertices.version, version);
    }
    assert.ok(
      Math.hypot(initial.x - boat.position.x, initial.z - boat.position.z) <
        1e-6,
    );
  } finally {
    motion.dispose();
    water.dispose();
  }
});
