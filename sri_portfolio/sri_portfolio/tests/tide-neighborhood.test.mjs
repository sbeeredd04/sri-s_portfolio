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

const tables = [15.095, 20.035];
const tableZ = 5.947;
const seatOffset = 0.589;
function firstSurface(origin, direction, material) {
  const hit = new Raycaster(origin, direction.normalize()).intersectObjects(
    meshes,
    false,
  )[0];
  const label = `from ${origin.toArray()} along ${direction.toArray()}`;
  assert.ok(hit, `no surface ${label}`);
  if (material) assert.equal(hit.object.material.name, material, label);
  return hit;
}

test("all four terrace seats face their tables with clear space for the sitter", () => {
  for (const table of tables) {
    for (const side of [-1, 1]) {
      const x = table + seatOffset * side,
        z = tableZ;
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

test("the chair backs curve around each sitter and the broad pendants clear both tables", () => {
  for (const table of tables) {
    for (const side of [-1, 1]) {
      const seat = table + side * seatOffset;
      const back = (dz) =>
        firstSurface(
          vec(seat, 0.73, tableZ + dz),
          vec(side, 0, 0),
          "Oiled walnut",
        ).distance;
      const spine = back(0);
      for (const edge of [back(-0.16), back(0.16)]) {
        assert.ok(edge > 0.095 && edge < spine - 0.03, `seat at x=${seat}`);
      }
    }
    // Sample across the shade, so a bare bulb or a misplaced hanging lamp fails.
    for (const dx of [-0.285, 0, 0.285]) {
      const lamp = firstSurface(
        vec(table + dx, 1.17, tableZ),
        vec(0, 1, 0),
        "Filament opal",
      );
      assert.ok(lamp.point.y > 2.2 && lamp.point.y < 2.45);
    }
  }
});

test("the café camera sees the serving ledge, menu and both recessed lanterns through the screens", () => {
  const { eye, target } = neighborhood.stops.find((s) => s.id === "coffee");
  const origin = vec(...eye);
  const visible = (point, material) => {
    const hit = firstSurface(origin, point.clone().sub(origin), material);
    assert.ok(
      hit.point.distanceTo(point) < 0.006,
      `obstructed at ${point.toArray()}`,
    );
  };
  const counter = neighborhood.blockers.find(
    ([a, b, c, d]) =>
      a < target[0] && target[0] < b && c < target[2] && target[2] < d,
  );
  for (const offset of [-1.9, 0, 1.9]) {
    visible(vec(eye[0] + offset, 1.118, counter[3] - 0.13), "Dressed granite");
  }
  visible(vec(eye[0], 1.835, 2.69), "Studio prints");
  // Aim through a gap in the timber lattice at each luminous linen panel.
  for (const x of [14.701, 20.299])
    visible(vec(x, 2.018, 3.9545), "Window linen");
});

test("the study threshold stays level under the full arch and twin skylights open above the aisle", () => {
  const { stand } = neighborhood.stops.find((s) => s.id === "experience");
  const center = stand[0];
  const [, , back, front] = neighborhood.blockers.find(
    ([a, b, z]) => a < center && b < center && b > center - 2 && z > stand[1],
  );
  const threshold = (back + front) / 2;
  for (const dx of [-1.7, 0, 1.7]) {
    for (const dz of [-0.25, 0, 0.35, 0.9, 1.6]) {
      const floor = firstSurface(
        vec(center + dx, 1, threshold + dz),
        vec(0, -1, 0),
      );
      assert.ok(Math.abs(floor.point.y) < 0.02);
    }
    const lintel = firstSurface(vec(center + dx, 1, threshold), vec(0, 1, 0));
    assert.ok(lintel.point.y > 2.43 && lintel.point.y < 2.75);
  }
  const crown = (dx) =>
    firstSurface(vec(center + dx, 3.85, 6.752), vec(0, 1, 0), "Filament opal")
      .point.y;
  const peak = crown(0);
  assert.ok(peak > 4.85 && peak < 5.15);
  for (const side of [-1, 1]) {
    const spring = crown(side * 2.12);
    assert.ok(spring > 4.1 && spring < peak - 0.45);
    const skylight = firstSurface(
      vec(center + side * 2, 1.6, threshold - 1.2),
      vec(0, 1, 0),
      "Optical glass",
    );
    assert.ok(skylight.point.y > 4.6 && skylight.point.y < peak);
  }
});

test("both promenade houses have recessed entries, curved corner glazing and room depth", () => {
  const front = (x, y, z = 6.7) => firstSurface(vec(x, y, z), vec(0, 0, -1));
  for (const [door, side, glass, corner, y, z] of [
    [25.03, 1, 23.82, 21.249, 4.68, 4.611],
    [27.82, -1, 28.23, 26.686, 7.96, 3.839],
  ]) {
    const leaf = front(door + side * 0.32, 1.25);
    const jamb = front(door + side * 0.85, 1.25);
    assert.equal(leaf.object.material.name, "Oiled walnut");
    assert.ok(leaf.distance - jamb.distance > 0.41);
    const center = front(glass, y);
    assert.equal(center.object.material.name, "Optical glass");
    assert.ok(Math.abs(center.point.z - z) < 0.005);
    const interior = front(glass, y, z - 0.07);
    assert.ok(interior.distance > 2.5);
    const edge = front(corner + 0.25, y);
    assert.equal(edge.object.material.name, "Optical glass");
    assert.ok(edge.distance > center.distance + 0.07);
  }
  const { promenade } = neighborhood.stops.find((s) => s.id === "coffee");
  const origin = vec(...promenade.eye);
  for (const print of [
    [17.45, 2.657, 7.196],
    [34, 3.436, 6.786],
  ]) {
    const sign = vec(...print);
    const hit = firstSurface(origin, sign.clone().sub(origin), "Studio prints");
    assert.ok(hit.point.distanceTo(sign) < 0.005);
  }
});
