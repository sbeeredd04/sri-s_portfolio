import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { Box3, Raycaster, Texture, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "meshoptimizer";
import { streetSet } from "../app/lib/line-street.mjs";
import { loft } from "../app/lib/line-loft.mjs";
import {
  BODY_RADIUS,
  carriage,
  ground,
  nearby,
  portals,
  road,
  track,
} from "../app/lib/night-walk.mjs";

// Decode the compressed, public GLBs. Only the browser's bitmap decoder is
// replaced. Meshopt node transforms, winding and all material groups remain.
async function model(name) {
  const bytes = await readFile(
    new URL(`../public/night-line/${name}.glb`, import.meta.url),
  );
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  loader.register((parser) => {
    parser.loadTextureImage = () => Promise.resolve(new Texture());
    return { name: "geometry_only" };
  });
  const { scene } = await loader.parseAsync(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
    "",
  );
  scene.updateMatrixWorld(true);
  return scene;
}

const [row, tram] = await Promise.all([model("row"), model("tram")]);
const street = streetSet(
  Array.from({ length: 6 }, () => new Texture()),
  true,
);
street.group.updateMatrixWorld(true);
const solids = street.group.children.filter(
  (node) => node.isMesh && !node.isReflector,
);
const down = new Vector3(0, -1, 0);
const east = new Vector3(1, 0, 0);
const probe = (x, y, z, dir, length, roots) =>
  new Raycaster(new Vector3(x, y, z), dir, 0, length).intersectObjects(
    roots,
    true,
  )[0];
const bounds = (obj) => new Box3().setFromObject(obj, true);

test("Both blocks of the decoded row clear the full paving width and leave the studio lot empty", () => {
  // GLB quantization rounds positions over an 85 m extent by up to 0.7 mm.
  const facade = bounds(row);
  const rightEdge = Math.max(
    ...street.floors.map((floor) => bounds(floor).max.x),
  );
  assert.ok(facade.min.x >= rightEdge - 0.001);
  assert.ok(facade.min.z >= road.min && facade.max.z <= road.max);
  const [, , back, front] = loft.footprint;
  const position = new Vector3();
  let low = 0,
    high = 0;
  row.traverse((mesh) => {
    if (!mesh.isMesh) return;
    const index = mesh.geometry.index;
    const zs = Array.from(
      { length: mesh.geometry.attributes.position.count },
      (_, i) => mesh.localToWorld(mesh.getVertexPosition(i, position)).z,
    );
    // A face connecting the two rows can cut through the studio without any
    // of its vertices entering the lot. Check each complete triangle.
    for (let i = 0; i < index.count; i += 3) {
      const a = zs[index.getX(i)],
        b = zs[index.getX(i + 1)],
        c = zs[index.getX(i + 2)];
      if (Math.max(a, b, c) < back) high++;
      else if (Math.min(a, b, c) > front) low++;
      else assert.fail(`studio lot crossed by ${mesh.name} triangle ${i / 3}`);
    }
  });
  assert.ok(high && low);
});

test("The two working storefronts have paved approaches, a sill at grade and visible door panels", () => {
  for (const id of ["after-hours", "fieldnotes"]) {
    const { x, z } = portals.find((portal) => portal.id === id);
    const approach = { x: x - 1, z };
    assert.equal(nearby(approach, track.start)?.id, id);
    for (let i = -4; i <= 4; i++) {
      const side = z + (BODY_RADIUS * i) / 4;
      const floor = ground(side);
      for (let j = 0; j <= 6; j++) {
        const sampleX = approach.x - BODY_RADIUS + (2 * BODY_RADIUS * j) / 6;
        const hit = probe(sampleX, floor + 0.2, side, down, 0.4, street.floors);
        assert.ok(hit && Math.abs(hit.point.y - floor) < 0.001);
      }
      for (const y of [0.012, 0.51, 1.62, 2.21]) {
        const door = probe(approach.x, floor + y, side, east, 1.36, [row]);
        assert.ok(
          door && door.point.x >= x - 0.001,
          `${id} at z=${side} has a gap at ${y}`,
        );
      }
    }
  }
});

test("The actual eight wheel treads follow both running rails through the grade change", () => {
  const trucks = ["Uphill", "Downhill"].map((name) =>
    tram.getObjectByName(name),
  );
  const contacts = [];
  // Recover the full width of each tread from the mesh in truck space. A
  // wheel can be too narrow to bear on a rail despite a correct axle pose.
  for (const truck of trucks) {
    assert.ok(truck);
    const treads = new Map();
    truck.traverse((mesh) => {
      if (!mesh.isMesh) return;
      for (let i = 0; i < mesh.geometry.attributes.position.count; i++) {
        const p = truck.worldToLocal(
          mesh.localToWorld(mesh.getVertexPosition(i, new Vector3())),
        );
        if (Math.abs(p.y) > 0.001) continue;
        const key = Math.sign(p.x) + "/" + Math.sign(p.z);
        if (!treads.has(key)) treads.set(key, new Box3());
        treads.get(key).expandByPoint(p);
      }
    });
    assert.equal(treads.size, 4);
    for (const box of treads.values()) {
      const p = box.getCenter(new Vector3());
      assert.ok(Math.abs(Math.abs(p.x) - track.gauge / 2) < 0.001);
      assert.ok(Math.abs(Math.abs(p.z) - track.axle) < 0.001);
      assert.ok(box.max.x - box.min.x > 0.1);
      contacts.push({ truck, p });
    }
  }
  const stops = [track.start, track.end];
  for (let step = -36; step <= 36; step++) stops.push(road.brow + step / 10);
  for (const z of stops) {
    carriage(z, tram);
    tram.updateMatrixWorld(true);
    for (const { truck, p } of contacts) {
      const wheel = truck.localToWorld(p.clone());
      const rail = probe(wheel.x, wheel.y + 0.11, wheel.z, down, 0.2, solids);
      assert.ok(
        rail && rail.point.y - ground(wheel.z) > 0.015,
        "expected a raised running rail",
      );
      assert.ok(
        Math.abs(wheel.y - rail.point.y) < 0.001,
        `wheel clearance at ${z}: ${wheel.y - rail.point.y} m`,
      );
    }
  }
});

test("Full tram envelope, including brush guards, clears paving, street fittings and both end stops", () => {
  // The side envelope is invariant under pitch. The low guard at each end
  // is most vulnerable exactly where the street changes slope.
  const stops = [track.start, track.end];
  for (let step = -18; step <= 18; step++) stops.push(road.brow + step / 5);
  for (const z of stops) {
    carriage(z, tram);
    tram.updateMatrixWorld(true);
    const car = bounds(tram);
    assert.ok(car.max.x < road.curb && car.min.x > road.cliff + 0.5);
    assert.ok(car.min.z > road.min + 0.32 && car.max.z < road.max - 0.32);
    const shell = tram.getObjectByName("tram");
    const p = new Vector3();
    shell.traverse((mesh) => {
      if (!mesh.isMesh) return;
      for (let i = 0; i < mesh.geometry.attributes.position.count; i++) {
        mesh.localToWorld(mesh.getVertexPosition(i, p));
        assert.ok(
          p.y > ground(p.z) + track.railTop,
          `underbody below top of rail at ${z}`,
        );
      }
    });
  }
});
