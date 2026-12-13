import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { Box3, Raycaster, Texture, Triangle, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "meshoptimizer";
import sharp from "sharp";
import { home } from "../app/lib/tide-home.mjs";
import { survey } from "../app/lib/tide-survey.mjs";

const bytes = await readFile(
  new URL("../public/tide/home.glb", import.meta.url),
);
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
loader.register((parser) => {
  // Geometry and material parameters come from the shipped GLB. Node lacks WebP decoding.
  parser.loadTextureImage = () => Promise.resolve(new Texture());
  return { name: "home_geometry" };
});
const { scene } = await loader.parseAsync(
  bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length),
  "",
);
scene.updateMatrixWorld(true);
const meshes = [];
scene.traverse((obj) => {
  if (obj.isMesh) meshes.push(obj);
});
const vec = (...a) => new Vector3(...a);
const enclosure = (x0, x1, y0, y1, z0, z1) =>
  new Box3(vec(x0, y0, z0), vec(x1, y1, z1));
function assertClear(volumes) {
  const triangle = new Triangle();
  for (const mesh of meshes) {
    const geo = mesh.geometry,
      index = geo.index;
    const read = (i, out) =>
      mesh.getVertexPosition(index.getX(i), out).applyMatrix4(mesh.matrixWorld);
    for (let i = 0; i < index.count; i += 3) {
      read(i, triangle.a);
      read(i + 1, triangle.b);
      read(i + 2, triangle.c);
      for (const [route, volume] of volumes) {
        if (volume.intersectsTriangle(triangle))
          assert.fail(
            `${mesh.name} enters ${route} near ${triangle.getMidpoint(vec()).toArray()}`,
          );
      }
    }
  }
}

test("four-metre open entrance and through routes clear finished hardware", () => {
  const [x, , z] = home.door;
  const [sx, sz] = home.deskStand;
  assertClear([
    ["door and gallery", enclosure(x - 2, x + 2, 0.02, 2.36, -7.36, z + 2)],
    ["to desk", enclosure(sx - 0.35, 2, 0.02, 2.05, sz - 0.84, sz + 0.84)],
    ["to shelves", enclosure(-7.24, 7.24, 0.02, 2.05, -6.76, -4.02)],
    ["listening aisle", enclosure(5.08, 8.84, 0.02, 2.05, -2.74, 0.23)],
  ]);
});
test("ultrawide and portrait displays present three unobstructed targets", () => {
  for (const offset of [0, 1.05]) {
    const eye = vec(...home.deskEye);
    eye.x += offset;
    if (offset) eye.y += 0.12;
    for (const [i, screen] of home.screens.entries()) {
      for (const h of [-0.24, 0, 0.24])
        for (const d of i === 2 ? [-0.19, 0, 0.19] : [-0.29, 0, 0.29]) {
          const point = vec(...screen);
          point.y += h;
          if (i === 2) {
            point.x -= Math.sin(0.37) * d;
            point.z += Math.cos(0.37) * d;
          } else {
            point.x += 0.211 * ((point.z + d) ** 2 - point.z ** 2);
            point.z += d;
          }
          const ray = new Raycaster(eye, point.clone().sub(eye).normalize());
          const hit = ray.intersectObjects(meshes, false)[0];
          assert.equal(
            hit?.object.material.name,
            "Night console",
            String(point.toArray()),
          );
          assert.ok(hit.point.distanceTo(point) < 0.008);
          assert.ok(hit.object.material.emissiveMap);
        }
    }
  }
});
test("wall and furniture colliders enclose the actual exported triangles to head height", () => {
  const bounds = [-12.5, 12.5, -8.5, 8.5];
  const blocked = home.blockers;
  const split = (i) =>
    [...new Set([bounds, ...blocked].flatMap((r) => [r[i], r[i + 1]]))].sort(
      (a, b) => a - b,
    );
  const xs = split(0),
    zs = split(2),
    cells = [];
  // Keep the same physical envelope but merge adjacent free cells to limit test time.
  for (let j = 1; j < zs.length; j++) {
    const c = zs[j - 1],
      d = zs[j];
    if (d - c < 0.002) continue;
    let start = xs[0];
    for (let i = 1; i < xs.length; i++) {
      const a = xs[i - 1],
        b = xs[i];
      const occupied = blocked.some(
        ([l, r, u, v]) => a >= l && b <= r && c >= u && d <= v,
      );
      if (!occupied && i < xs.length - 1) continue;
      const end = occupied ? a : b;
      if (end - start > 0.002)
        cells.push([
          String([start, end, c, d]),
          enclosure(
            start + 0.001,
            end - 0.001,
            0.021,
            2.05,
            c + 0.001,
            d - 0.001,
          ),
        ]);
      start = b;
    }
  }
  assertClear(cells);
});
test("finished floor, seat, keycaps and desk share the survey datum", () => {
  function down(x, y, z, expected) {
    const hit = new Raycaster(vec(x, y, z), vec(0, -1, 0)).intersectObjects(
      meshes,
      false,
    )[0];
    assert.ok(
      hit && Math.abs(hit.point.y - expected) < 0.002,
      String([x, z, expected, hit?.point.y]),
    );
  }
  for (const z of [-6, 0, 7.71])
    for (const x of [-1.75, 0, 1.75]) down(x, 1, z, 0);
  down(-10.45, 1, 0, 0.77);
  down(-10.69, 1, 0.0135, 0.7935);
  down(-9.879, 0.88, 0, 0.534);
});
test("the shipped home carries its own normal maps, vertex bake and light sources within the draw budget", () => {
  assert.ok(bytes.length < 2_000_000);
  assert.ok(meshes.length <= 12);
  assert.ok(
    meshes.reduce((n, m) => n + m.geometry.index.count / 3, 0) < 94_000,
  );
  assert.ok(meshes.every((m) => m.geometry.attributes.color));
  assert.ok(
    meshes.filter((m) => m.material.normalMap && m.material.map).length >= 4,
  );
  assert.ok(meshes.some((m) => m.material.emissiveIntensity > 2));
  assert.ok(
    meshes.filter((m) => m.material.roughnessMap && m.material.normalMap)
      .length >= 4,
  );
});

test("the desk bake registers the shade, monitor feet and keyboard on the shipped UVs", async () => {
  const table = meshes.find(
    (mesh) => mesh.material.name === "Walnut and lamp bounce",
  );
  assert.ok(table.material.emissiveMap);
  const size = bytes.readUInt32LE(12);
  const gltf = JSON.parse(bytes.subarray(20, 20 + size));
  const material = gltf.materials.find((m) => m.name === table.material.name);
  const source =
    gltf.textures[material.emissiveTexture.index].extensions.EXT_texture_webp
      .source;
  const view = gltf.bufferViews[gltf.images[source].bufferView];
  const start = 28 + size + view.byteOffset;
  const { data, info } = await sharp(
    bytes.subarray(start, start + view.byteLength),
  )
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  function redChannel(x, z) {
    const ray = new Raycaster(vec(x, 6, z), vec(0, -1, 0));
    const { uv } = ray.intersectObject(table)[0];
    const u = Math.floor(uv.x * info.width),
      v = Math.floor(uv.y * info.height);
    return data[(v * info.width + u) * info.channels];
  }
  const keyboard = redChannel(-10.644, 0);
  const stand = redChannel(-11.15, 0);
  const walnut = redChannel(-10.812, 0);
  const shade = redChannel(-10.86, -1.421);
  assert.ok(Math.max(keyboard, stand) < walnut * 0.25);
  assert.ok(shade > walnut * 2);
});

test("both island sightlines cross only glazing above the desk and clear the mullions", () => {
  for (const offset of [0, 1.05]) {
    const eye = vec(...home.deskEye);
    eye.x += offset;
    if (offset) eye.y += 0.12;
    const forward = vec(...home.deskTarget)
      .sub(eye)
      .setY(0)
      .normalize();
    for (const id of ["foundry", "after-hours"]) {
      const { x, z } = survey[id];
      for (const h of [-5, 0, 6]) {
        const dir = vec(x, h, z).sub(eye).normalize();
        const ray = new Raycaster(eye, dir);
        const hits = ray.intersectObjects(meshes, false);
        assert.ok(hits.length > 0);
        assert.deepEqual(
          hits.map((hit) => hit.object.material.name),
          ["Optical glass"],
          [id, h, offset].join(" "),
        );
        assert.ok(hits[0].object.material.opacity < 0.15);
        assert.ok(forward.angleTo(dir.setY(0)) < 0.642);
      }
    }
  }
});

test("the listening chair faces both speakers on a supported cabinet", () => {
  const z = -1.19;
  const back = new Raycaster(
    vec(4.596, 0.698, z + 0.422),
    vec(-1, 0, 0),
  ).intersectObjects(meshes, false)[0];
  assert.ok(back.point.x > 4.24 && back.point.x < 4.39);
  for (const side of [-1, 1]) {
    const ear = vec(4.62, 1.15, z),
      goal = vec(9.353, 1.151, z + side * 0.988);
    const first = new Raycaster(
      ear,
      goal.clone().sub(ear).normalize(),
    ).intersectObjects(meshes, false)[0];
    assert.ok(first.point.distanceTo(goal) < 0.27);
    // The new speaker sits on a plinth. Check the plinth's top, the
    // exposed cabinet just outside it, and contact at the mounting plate.
    for (const [dx, from, to] of [
      [0.077, 0.67, 0.632],
      [0, 1.28, 1.221],
      [0.08, 1.075, 1.071],
    ]) {
      const hit = new Raycaster(
        vec(goal.x + dx, from, goal.z),
        vec(0, -1, 0),
      ).intersectObjects(meshes, false)[0];
      assert.ok(Math.abs(hit.point.y - to) < 0.003, String(hit.point.y));
    }
    const support = new Raycaster(
      vec(goal.x + 0.154, 0.67, goal.z),
      vec(0, -1, 0),
    ).intersectObjects(meshes, false)[0];
    assert.ok(Math.abs(support.point.y - 0.616) < 0.002);
  }
});

test("the two sliding leaves carry both handles and the laminated glass, clear of the route before crossing", async () => {
  const { entryDoors } = await import("../app/lib/tide-entry.mjs");
  const building = scene.clone();
  const door = entryDoors(building);
  try {
    function hit(x) {
      building.updateMatrixWorld(true);
      return new Raycaster(
        vec(x, 1.42, 9),
        vec(0, 0, -1),
        0,
        1.6,
      ).intersectObjects(door.leaves, true);
    }
    door.update({ x: 0, z: 19 }, "walk", false);
    for (const sign of [-1, 1]) {
      assert.ok(
        hit(0.83 * sign).some(
          (h) => h.object.material.name === "Optical glass",
        ),
      );
      assert.ok(
        hit(0.173 * sign).some(
          (h) => h.object.material.name === "Rubbed brass",
        ),
      );
    }
    for (const z of [12, 9, 8, 6, 4]) {
      door.update({ x: 0, z }, "walk", false);
      for (const x of [-1.95, 0, 1.95]) assert.equal(hit(x).length, 0);
    }
  } finally {
    door.dispose();
  }
});
