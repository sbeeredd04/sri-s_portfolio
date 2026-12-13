import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { Box3, Raycaster, Texture, Triangle, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "meshoptimizer";
import sharp from "sharp";
import { neighborhood } from "../app/lib/tide-neighborhood.mjs";

const bytes = await readFile(
  new URL("../public/tide/home-quarter.glb", import.meta.url),
);
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
loader.register((parser) => {
  // Geometry and material parameters come from the shipped GLB. Node lacks WebP decoding.
  parser.loadTextureImage = () => Promise.resolve(new Texture());
  return { name: "quarter_geometry" };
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

test("wall and furniture colliders enclose the actual exported triangles to head height", () => {
  const bounds = [13.5, 37.5, -8.5, 8.5];
  const blocked = neighborhood.blockers;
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
test("the terrace, boardwalk junction and three study approaches make a continuous clear route", () => {
  const clear = [
    ["public frontage", enclosure(14.39, 36.53, 0.021, 2.12, 6.976, 8.26)],
    ["study entrance", enclosure(32.21, 35.58, 0.021, 2.43, -3.46, 8.26)],
    ["coffee window", enclosure(15.96, 19.19, 0.021, 2.16, 4.886, 8.25)],
    ["west front door", enclosure(24.44, 25.62, 0.021, 2.09, 4.7, 8.25)],
    ["east front door", enclosure(27.3, 28.37, 0.021, 2.09, 4.59, 8.25)],
  ];
  for (const {
    id,
    stand: [x, z],
  } of neighborhood.stops) {
    clear.push([
      id,
      enclosure(x - 0.51, x + 0.51, 0.016, 2.05, z - 0.51, z + 0.51),
    ]);
    const down = new Raycaster(vec(x, 1, z), vec(0, -1, 0)).intersectObjects(
      meshes,
      false,
    )[0];
    assert.ok(Math.abs(down.point.y) < 0.001);
    for (const [a, b, c, d] of neighborhood.blockers)
      assert.ok(
        Math.hypot(Math.max(0, a - x, x - b), Math.max(0, c - z, z - d)) > 0.49,
      );
  }
  assertClear(clear);
});
test("gallery cameras see the entire real student photograph and both framed stories", () => {
  for (const { id, eye, target } of neighborhood.stops) {
    if (id === "coffee") continue;
    for (const u of [-0.899, 0, 0.899])
      for (const h of [-0.583, 0, 0.583]) {
        const p = vec(...target);
        if (id === "photos") p.x += u;
        else p.z += u;
        p.y += h;
        const o = vec(...eye);
        const hit = new Raycaster(
          o,
          p.clone().sub(o).normalize(),
        ).intersectObjects(meshes, false)[0];
        assert.equal(hit.object.material.name, "Studio prints");
        assert.ok(hit.point.distanceTo(p) < 0.002);
      }
  }
});
test("the photo print in the shipped GLB agrees with Sri’s existing student event photo", async () => {
  const size = bytes.readUInt32LE(12);
  const gltf = JSON.parse(bytes.subarray(20, 20 + size));
  const material = gltf.materials.find((m) => m.name === "Studio prints");
  const source =
    gltf.textures[material.emissiveTexture.index].extensions.EXT_texture_webp
      .source;
  const view = gltf.bufferViews[gltf.images[source].bufferView];
  const start = 28 + size + view.byteOffset;
  const atlas = await sharp(bytes.subarray(start, start + view.byteLength))
    .extract({ left: 0, top: 640, width: 1024, height: 682 })
    .resize(48, 32)
    .removeAlpha()
    .raw()
    .toBuffer();
  const original = await sharp(
    await readFile(new URL("../public/aboutMe/DSC00409.JPG", import.meta.url)),
  )
    .resize(48, 32)
    .removeAlpha()
    .raw()
    .toBuffer();
  assert.ok(
    original.reduce((s, c, j) => s + Math.abs(c - atlas[j]), 0) /
      original.length <
      5,
  );
  assert.ok(bytes.length < 2_000_000);
  assert.ok(meshes.length <= 12);
});

test("all four terrace seats face their tables with clear space for the sitter", () => {
  for (const table of [15.095, 20.035]) {
    for (const side of [-1, 1]) {
      const x = table + 0.589 * side,
        z = 5.947;
      const back = new Raycaster(
        vec(x, 0.763, z),
        vec(side, 0, 0),
      ).intersectObjects(meshes, false)[0];
      assert.ok(back.distance > 0.143 && back.distance < 0.24);
      const front = new Raycaster(
        vec(x, 0.745, z),
        vec(-side, 0, 0),
      ).intersectObjects(meshes, false)[0];
      assert.ok(front.distance > 0.21 && front.distance < 0.3);
      const seat = new Raycaster(
        vec(x, 0.717, z),
        vec(0, -1, 0),
      ).intersectObjects(meshes, false)[0];
      assert.ok(Math.abs(seat.point.y - 0.503) < 0.002);
    }
  }
});
