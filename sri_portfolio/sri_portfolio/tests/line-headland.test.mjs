import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "meshoptimizer";
import {
  Box3,
  Raycaster,
  PerspectiveCamera,
  Texture,
  Triangle,
  Vector3,
} from "three";
import { loft } from "../app/lib/line-loft.mjs";
import { harborMotion } from "../app/lib/line-harbor.mjs";
import {
  islandViews,
  cutterMoorings,
  bellPivot,
} from "../app/lib/line-islands.mjs";
import { road, deck, ground } from "../app/lib/night-walk.mjs";

async function coast() {
  const bytes = await readFile(
    new URL("../public/night-line/headland.glb", import.meta.url),
  );
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  // Inspect the shipped mesh buffers without needing a DOM image decoder.
  loader.register((parser) => {
    parser.loadTextureImage = () => Promise.resolve(new Texture());
    return { name: "geometry_only" };
  });
  const { scene } = await loader.parseAsync(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length),
    "",
  );
  scene.updateMatrixWorld(true);
  return scene;
}

// Trim every intersecting triangle against each paving rectangle. Checking
// vertices alone would miss a crag crossing the edge of a sloped segment.
function clip(poly, key, edge, sign) {
  const out = [];
  let prev = poly.at(-1);
  for (const p of poly) {
    const a = (prev[key] - edge) * sign,
      b = (p[key] - edge) * sign;
    if (a < 0 !== b < 0) out.push(prev.clone().lerp(p, a / (a - b)));
    if (b >= 0) out.push(p);
    prev = p;
  }
  return out;
}
test("Night Line headland clears the full road, threshold, façades and studio lot", async () => {
  const areas = [
    ...deck,
    loft.footprint,
    [road.front, loft.footprint[1], road.min, road.brow],
    [road.front, loft.footprint[1], road.brow, road.max],
  ];
  const scene = await coast();
  const tested = new Set();
  const breaches = new Map();
  scene.traverse((obj) => {
    if (!obj.isMesh) return;
    const {
      index,
      attributes: { position },
    } = obj.geometry;
    const xyz = Array.from({ length: position.count }, (_, i) =>
      new Vector3()
        .fromBufferAttribute(position, i)
        .applyMatrix4(obj.matrixWorld),
    );
    for (let i = 0; i < index.count; i += 3) {
      const a = xyz[index.getX(i)],
        b = xyz[index.getX(i + 1)],
        c = xyz[index.getX(i + 2)];
      if (
        Math.max(a.x, b.x, c.x) < road.cliff ||
        Math.min(a.x, b.x, c.x) > loft.footprint[1]
      )
        continue;
      for (const rect of areas) {
        const [x0, x1, z0, z1] = rect;
        if (
          Math.max(a.z, b.z, c.z) < z0 ||
          Math.min(a.z, b.z, c.z) > z1 ||
          Math.max(a.x, b.x, c.x) < x0 ||
          Math.min(a.x, b.x, c.x) > x1
        )
          continue;
        let poly = clip([a, b, c], "x", x0, 1);
        poly = clip(poly, "x", x1, -1);
        poly = clip(poly, "z", z0, 1);
        poly = clip(poly, "z", z1, -1);
        for (const p of poly) {
          tested.add(rect);
          const gap = ground(p.z) - p.y;
          if (gap < 0.2 && gap < (breaches.get(obj.name)?.gap ?? Infinity))
            breaches.set(obj.name, { gap, p });
        }
      }
    }
  });
  assert.equal(tested.size, areas.length);
  assert.deepEqual([...breaches], []);
});

// Group nearby rigging and hull vertices in the XZ plane. The closest pair
// of vessels is farther apart than the maximum length of any of the cutters.
test("Every cutter floats in clear water with a metre of room around its hull and rigging", async () => {
  const scene = await coast();
  const vessels = [];
  const obstacles = [];
  scene.traverse((obj) => {
    if (!obj.isMesh) return;
    const {
      index,
      attributes: { position },
    } = obj.geometry;
    const xyz = Array.from({ length: position.count }, (_, i) =>
      new Vector3()
        .fromBufferAttribute(position, i)
        .applyMatrix4(obj.matrixWorld),
    );
    if (["Gaff_cutters", "Champagne_canvas"].includes(obj.name)) {
      for (const p of xyz) {
        let boat = vessels.find(
          ({ origin: q }) => Math.hypot(p.x - q.x, p.z - q.z) < 7,
        );
        if (!boat) {
          boat = { origin: p, box: new Box3() };
          vessels.push(boat);
        }
        boat.box.expandByPoint(p);
      }
    } else obstacles.push({ name: obj.name, index, xyz });
  });
  assert.equal(vessels.length, 5);
  for (const { box } of vessels) {
    assert.ok(
      box.min.y < -5 && box.max.y > -2,
      "a submerged keel and standing mast",
    );
    box.expandByScalar(1);
  }
  const tri = new Triangle();
  for (const { name, index, xyz } of obstacles) {
    for (let i = 0; i < index.count; i += 3) {
      tri.set(
        xyz[index.getX(i)],
        xyz[index.getX(i + 1)],
        xyz[index.getX(i + 2)],
      );
      for (const { box, origin } of vessels) {
        if (box.intersectsTriangle(tri))
          assert.fail(`${name} crosses cutter buffer near ${origin.toArray()}`);
      }
    }
  }
});

function islandBounds(id, min, max) {
  const base = new Vector3(...islandViews.find((v) => v.id === id).anchor);
  return new Box3(new Vector3(...min).add(base), new Vector3(...max).add(base));
}

test("The open slip, boarding planks and sea arch clear the decoded cliffs", async () => {
  const scene = await coast();
  const granite = scene.getObjectByName("Salt_fractured_granite");
  const {
    index,
    attributes: { position },
  } = granite.geometry;
  const verts = Array.from({ length: position.count }, (_, i) =>
    new Vector3()
      .fromBufferAttribute(position, i)
      .applyMatrix4(granite.matrixWorld),
  );
  const open = [
    islandBounds("boathouse", [-6.82, -1.85, -4.62], [6.3, 6.05, 4.62]),
    islandBounds("arch", [-0.8, -0.45, -5], [0.8, 2.25, 5]),
  ];
  const tri = new Triangle();
  for (let i = 0; i < index.count; i += 3) {
    tri.set(
      verts[index.getX(i)],
      verts[index.getX(i + 1)],
      verts[index.getX(i + 2)],
    );
    for (const box of open) {
      if (box.intersectsTriangle(tri))
        assert.fail(`crag in channel near ${tri.a.toArray()}`);
    }
  }
  const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0));
  const [x, y, z] = islandViews.find((v) => v.id === "bell").anchor;
  for (const dx of [-1.41, 1.41])
    for (const dz of [-1.41, 1.41]) {
      ray.ray.origin.set(x + dx, y + 2, z + dz);
      const [hit] = ray.intersectObject(granite);
      assert.ok(
        hit && hit.point.y > y - 2.26 && hit.point.y < y + 0.03,
        "bell tower plinth lands in rock",
      );
    }
});

test("The island cameras keep their physical landmarks in sight on desktop and phone", async () => {
  const scene = await coast();
  const features = {
    boathouse: { local: [-0.19, 4.68, 0.71], mesh: "Harbor_glass" },
    bell: { local: [0.19, 7.08, 0], mesh: "Fresnel_lens" },
    arch: { local: [0, 6.61, 0.6], mesh: "Salt_fractured_granite" },
  };
  assert.equal(islandViews.length, 3);
  for (const { id, eye, target, anchor, fov } of islandViews) {
    const expected = features[id];
    const p = new Vector3(...expected.local).add(new Vector3(...anchor));
    const origin = new Vector3(...eye);
    const ray = new Raycaster(origin, p.clone().sub(origin).normalize());
    const [hit] = ray.intersectObject(scene, true);
    assert.equal(hit?.object.name, expected.mesh, id);
    assert.ok(hit.point.distanceTo(p) < 4, `${id} landmark is unobstructed`);
    for (const aspect of [1280 / 800, 390 / 844]) {
      const camera = new PerspectiveCamera(fov, aspect, 0.1, 400);
      camera.position.copy(origin);
      camera.lookAt(...target);
      camera.updateMatrixWorld();
      const ndc = hit.point.clone().project(camera);
      assert.ok(
        Math.abs(ndc.x) < 0.8 && Math.abs(ndc.y) < 0.77,
        `${id} ${aspect} in frame`,
      );
    }
  }
});

function worldVertices(mesh) {
  mesh.updateWorldMatrix(true, false);
  const { position } = mesh.geometry.attributes;
  return Array.from({ length: position.count }, (_, i) =>
    new Vector3()
      .fromBufferAttribute(position, i)
      .applyMatrix4(mesh.matrixWorld),
  );
}
function mooring(x, z) {
  const i = cutterMoorings.findIndex(
    ([cx, cz]) => Math.hypot(cx - x, cz - z) < 4,
  );
  assert.ok(i >= 0, "every water sample and vertex belongs to a named mooring");
  return i;
}

test("Decoded hulls and rigging follow the same wave while only the bronze bell swings", async () => {
  const scene = await coast();
  const boats = ["Gaff_cutters", "Champagne_canvas"].map((name) =>
    scene.getObjectByName(name),
  );
  const bell = scene.getObjectByName("Harbor_bell");
  const tower = scene.getObjectByName("Harbor_joinery");
  const glass = scene.getObjectByName("Harbor_glass");
  assert.ok(
    glass.material.emissiveMap && glass.geometry.attributes.uv,
    "individual panes retain their illumination",
  );
  const resting = worldVertices(bell);
  const towerRest = worldVertices(tower);
  const source = boats.map(worldVertices);
  const packed = boats.map((m) => m.geometry);
  const pivot = new Vector3(...bellPivot);
  let lift = 0;
  const wave = (x, z) => lift * (mooring(x, z) + 1);
  const controller = harborMotion(scene, { heave: wave });
  try {
    assert.equal(bell.parent, controller.pivot);
    assert.ok(
      controller.pivot.getWorldPosition(new Vector3()).distanceTo(pivot) < 1e-6,
    );
    const checkBoats = () => {
      for (const [i, mesh] of boats.entries()) {
        assert.notEqual(
          mesh.geometry,
          packed[i],
          "loader cache remains immutable",
        );
        const seen = new Set();
        const after = worldVertices(mesh);
        source[i].forEach((start, j) => {
          seen.add(mooring(start.x, start.z));
          const expected = start.clone();
          expected.y += wave(start.x, start.z);
          assert.ok(
            after[j].distanceTo(expected) < 0.00002,
            "mast and sail rise by the local water height",
          );
        });
        assert.equal(seen.size, cutterMoorings.length);
      }
    };
    controller.update(0, 0, false);
    checkBoats();
    assert.equal(controller.pivot.rotation.z, 0);
    lift = 0.042;
    controller.update(0.19, 1, false);
    checkBoats();
    const swing = controller.pivot.rotation.z;
    assert.ok(swing > 0.2 && swing < 0.39);
    const raised = worldVertices(bell);
    const axis = new Vector3(0, 0, 1);
    for (const [i, p] of resting.entries()) {
      const expected = p
        .clone()
        .sub(pivot)
        .applyAxisAngle(axis, swing)
        .add(pivot);
      assert.ok(
        raised[i].distanceTo(expected) < 0.00001,
        "bell swings around the yoke",
      );
    }
    assert.deepEqual(worldVertices(tower), towerRest);
    controller.update(0.19, 1, false);
    assert.equal(
      controller.pivot.rotation.z,
      swing,
      "paused time holds the pose",
    );
    controller.update(1.19, 1, false);
    assert.ok(
      Math.abs(controller.pivot.rotation.z) < swing,
      "the same signal does not strike twice",
    );
    controller.update(5.3, 1, false);
    assert.equal(controller.pivot.rotation.z, 0);
    controller.update(5.49, 2, true);
    assert.equal(
      controller.pivot.rotation.z,
      0,
      "a reduced motion strike is silent visually",
    );
    controller.update(5.68, 2, false);
    assert.equal(
      controller.pivot.rotation.z,
      0,
      "an old signal does not fire on resume",
    );
    controller.update(5.87, 3, false);
    assert.ok(
      controller.pivot.rotation.z > 0.2,
      "a new signal restarts the bell",
    );
  } finally {
    controller.dispose();
  }
});
