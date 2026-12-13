import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { Box3, Raycaster, Texture, Triangle, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "meshoptimizer";
import sharp from "sharp";
import { loft } from "../app/lib/line-loft.mjs";
import { BODY_RADIUS } from "../app/lib/night-walk.mjs";

const bytes = await readFile(
  new URL("../public/night-line/loft.glb", import.meta.url),
);
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
loader.register((parser) => {
  // Geometry and material parameters come from the shipped GLB. Node lacks WebP decoding.
  parser.loadTextureImage = () => Promise.resolve(new Texture());
  return { name: "loft_geometry" };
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

test("the complete Night Line vestibule and all four studio aisle sweeps clear the finished geometry", () => {
  const [x, , z] = loft.door;
  const half = loft.opening / 2;
  assert.ok(half > BODY_RADIUS + 0.3);
  const y = loft.floor + 0.013;
  const tall = loft.floor + 2.03;
  assertClear([
    ["level entry", enclosure(x - 2.63, 6.87, 0.015, 2.03, z - half, z + half)],
    ["lift approach", enclosure(9.32, 13.44, y, tall, -6.85, -5.15)],
    ["lift turn", enclosure(9.58, 11.2, y, tall, -13.7, -4.12)],
    ["desk aisle", enclosure(7.35, 10.44, y, tall, -10.48, -7.26)],
    ["stacks approach", enclosure(6.18, 11.45, y, tall, -13.96, -10.64)],
  ]);
});

test("the flight of three displays is visible from both desk viewpoints through its full active area", () => {
  for (const offset of [0, 1.05]) {
    const eye = vec(...loft.studioCamera);
    eye.x += offset;
    for (const [i, screen] of loft.screens.entries()) {
      const yaw = (i - 1) * 0.291;
      for (const h of [-0.175, 0, 0.175])
        for (const u of [-0.328, 0, 0.328]) {
          const point = vec(...screen).add(
            vec(u * Math.sin(yaw), h, u * Math.cos(yaw)),
          );
          const ray = new Raycaster(eye, point.clone().sub(eye).normalize());
          const hit = ray.intersectObjects(meshes, false)[0];
          assert.ok(hit);
          assert.ok(
            ["Night console", "Signal"].includes(hit.object.material.name),
            `${hit.object.name} obstructs screen ${i}`,
          );
          assert.ok(hit.point.distanceTo(point) < 0.02);
        }
    }
  }
});

test("desk, keyboard, chair, upper landing and door floor retain their assembly heights", () => {
  const down = (x, y, z, expected) => {
    const ray = new Raycaster(vec(x, y, z), vec(0, -1, 0));
    const contact = ray.intersectObjects(meshes, false)[0];
    assert.ok(
      contact && Math.abs(contact.point.y - expected) < 0.002,
      `${x},${z} contacts ${contact?.point.y}, expected ${expected}`,
    );
  };
  for (const z of [-6.87, -6, -5.13])
    for (const x of [5.07, 5.81, 6.68]) down(x, 1, z, 0.005);
  for (const z of [-12, -8.5, -6])
    for (const x of [9.6, 13.2]) down(x, 6, z, loft.floor);
  down(6.355, 5.91, -8.5, loft.floor + 0.77);
  down(6.11, 5.91, -8.5 + 0.0135, loft.floor + 0.7935);
  down(6.921, 5.44, -8.5, loft.floor + 0.534);
  for (let i = 0; i < 5; i++) {
    const a = (i * Math.PI * 2) / 5;
    const x = 6.924 + 0.281 * Math.cos(a),
      z = -8.5 + 0.281 * Math.sin(a);
    down(x, loft.floor + 0.044, z, loft.floor);
  }
});

test("the shipped loft carries its own normal maps, vertex bake and light sources within the draw budget", () => {
  assert.ok(bytes.length < 1_700_000);
  assert.ok(meshes.length <= 12);
  assert.ok(
    meshes.reduce((n, m) => n + m.geometry.index.count / 3, 0) < 94_000,
  );
  assert.ok(meshes.every((m) => m.geometry.attributes.color));
  assert.ok(
    meshes.filter((m) => m.material.normalMap && m.material.map).length >= 4,
  );
  assert.ok(meshes.some((m) => m.material.emissiveIntensity > 2));
});

// Split the physics envelope at every collider edge and sweep all uncovered
// cells against the exported triangles. This catches faces spanning a gap
// even when every vertex lies inside an adjacent collider.
test("all free area in both storeys clears the rendered fixtures up to standing height", () => {
  const cells = [];
  for (const [label, bounds, blocked, floor] of [
    ["street", [4, 7, -15, -3], loft.baseBlockers, 0],
    ["studio", loft.bounds, loft.blockers, loft.floor],
  ]) {
    const split = (i) =>
      [...new Set([bounds, ...blocked].flatMap((r) => [r[i], r[i + 1]]))]
        .filter((n) => n >= bounds[i] && n <= bounds[i + 1])
        .sort((a, b) => a - b);
    const xs = split(0),
      zs = split(2);
    for (let i = 1; i < xs.length; i++)
      for (let k = 1; k < zs.length; k++) {
        const a = xs[i - 1],
          b = xs[i],
          c = zs[k - 1],
          d = zs[k];
        if (
          blocked.some(([l, r, u, v]) => a >= l && b <= r && c >= u && d <= v)
        )
          continue;
        cells.push([
          label + " at " + [a, b, c, d],
          enclosure(
            a + 0.001,
            b - 0.001,
            floor + 0.035,
            floor + 2.02,
            c + 0.001,
            d - 0.001,
          ),
        ]);
      }
  }
  assertClear(cells);
});

test("the settee faces its stereo pair and both speakers meet the console", () => {
  const y = loft.floor;
  const z = -11.56;
  const face = new Raycaster(vec(12, y + 0.689, z + 0.45), vec(-1, 0, 0));
  const back = face.intersectObjects(meshes, false)[0];
  assert.ok(back.point.x > 11.72 && back.point.x < 11.82);
  for (const side of [-1, 1]) {
    const position = vec(12, y + 1.16, z);
    const cone = vec(14.353, y + 1.151, z + side * 0.988);
    const forward = new Raycaster(
      position,
      cone.clone().sub(position).normalize(),
    );
    const speaker = forward.intersectObjects(meshes, false)[0];
    assert.ok(speaker.point.distanceTo(cone) < 0.26);
    const under = new Raycaster(
      vec(14.353, y + 0.65, z + side * 0.988),
      vec(0, -1, 0),
    );
    const hit = under.intersectObjects(meshes, false)[0];
    assert.ok(Math.abs(hit.point.y - (y + 0.616)) < 0.002);
  }
  assertClear([
    [
      "listening aisle",
      enclosure(12.46, 14.01, y + 0.015, y + 1.98, z - 1.22, z + 1.22),
    ],
  ]);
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
  const keyboard = redChannel(6.156, -8.5);
  const stand = redChannel(5.71, -8.5);
  const walnut = redChannel(6.046, -8.5);
  const shade = redChannel(6.024, -9.635);
  assert.ok(Math.max(keyboard, stand) < walnut * 0.25);
  assert.ok(shade > walnut * 2);
});
