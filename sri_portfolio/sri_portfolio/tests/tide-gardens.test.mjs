import assert from "node:assert/strict";
import test from "node:test";
import sharp from "sharp";
import { readFile } from "node:fs/promises";
import { Box3, Raycaster, Texture, Triangle, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "meshoptimizer";
import { walkingRise } from "../app/lib/tide-grade.mjs";
import { islands, globalPoint } from "../app/lib/tide-survey.mjs";
import { gardens, fieldnotesTrees } from "../app/lib/tide-gardens.mjs";

const bytes = await readFile(
  new URL("../public/tide/gardens.glb", import.meta.url),
);
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
loader.register((parser) => {
  // Geometry and material parameters come from the shipped GLB. Node lacks WebP decoding.
  parser.loadTextureImage = () => Promise.resolve(new Texture());
  return { name: "garden_geometry" };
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
    // Check the actual vertices relative to their local walking datum.
    for (let i = 0; i < index.count; i += 3) {
      read(i, triangle.a);
      read(i + 1, triangle.b);
      read(i + 2, triangle.c);
      for (const p of [triangle.a, triangle.b, triangle.c])
        p.y -= walkingRise(p.x, p.z);
      for (const [route, volume] of volumes) {
        if (volume.intersectsTriangle(triangle))
          assert.fail(
            `${mesh.name} enters ${route} near ${triangle.getMidpoint(vec()).toArray()}`,
          );
      }
    }
  }
}

function box(site, x0, x1, z0, z1, top = 2.12) {
  const a = globalPoint(site, [x0, 0, z0]),
    b = globalPoint(site, [x1, 0, z1]);
  return enclosure(
    Math.min(a[0], b[0]),
    Math.max(a[0], b[0]),
    0.019,
    top,
    Math.min(a[2], b[2]),
    Math.max(a[2], b[2]),
  );
}
test("the four public entrances and the entire walking surface are clear outside surveyed beds and exhibits", () => {
  const cells = [];
  for (const site of islands) {
    const { bounds, blockers, stops } = gardens[site.id];
    const split = (i) =>
      [...new Set([bounds, ...blockers].flatMap((r) => [r[i], r[i + 1]]))].sort(
        (a, b) => a - b,
      );
    const xs = split(0),
      zs = split(2);
    for (let j = 1; j < zs.length; j++) {
      const c = zs[j - 1],
        d = zs[j];
      let start = xs[0];
      for (let i = 1; i < xs.length; i++) {
        const a = xs[i - 1],
          b = xs[i];
        const occupied = blockers.some(
          ([l, r, u, v]) => a >= l && b <= r && c >= u && d <= v,
        );
        if (!occupied && i < xs.length - 1) continue;
        const end = occupied ? a : b;
        if (end - start > 0.005)
          cells.push([
            site.id + String([start, end, c, d]),
            box(site, start + 0.002, end - 0.002, c + 0.002, d - 0.002),
          ]);
        start = b;
      }
    }
    const {
      stand: [x, z],
      id,
    } = stops[0];
    cells.push(
      [id, box(site, x - 1.2, x + 1.2, z, 11.98, 2.78)],
      [id + " terrace", box(site, 38 * site.wing, x, 8, 13.5, 2.78)],
    );
    for (const [a, b, c, d] of blockers)
      assert.ok(
        Math.hypot(Math.max(a - x, x - b, 0), Math.max(c - z, z - d, 0)) > 0.52,
      );
  }
  assertClear(cells);
});
test("footings and full-width approach of each exported garden meet the local deck plane", () => {
  const floor = meshes.filter((m) => m.name.includes("Decomposed"));
  for (const site of islands) {
    const {
      bounds: [l, r, b, f],
      stops: [{ stand }],
    } = gardens[site.id];
    for (const [x, z] of [
      stand,
      ...Array.from({ length: 72 }, (_, i) => l + 0.125 + i * 0.25).flatMap(
        (x) =>
          [b + 0.15, -1, 4, 9.59, 10.8, 12.02, f - 0.15].map((z) => [x, z]),
      ),
      ...[l + 0.012, r - 0.012].flatMap((x) =>
        [b + 0.012, 8.03, 10.7, f - 0.012].map((z) => [x, z]),
      ),
    ]) {
      const ray = new Raycaster(
        vec(...globalPoint(site, [x, 1, z])),
        vec(0, -1, 0),
      );
      const hit = ray.intersectObjects(floor, false)[0];
      const rise = walkingRise(ray.ray.origin.x, ray.ray.origin.z);
      assert.ok(hit && Math.abs(hit.point.y - rise) < 0.003, site.id);
    }
  }
});
test("the close viewpoints address the intended structures and foliage uses an alpha-tested canopy", () => {
  const oak = meshes.find((m) => m.material.name === "Coast live oak");
  assert.ok(oak.material.alphaTest > 0.15);
  assert.ok(oak.geometry.index.count > 50000);
  for (const site of islands) {
    const { eye, target, id } = gardens[site.id].stops[0];
    const a = vec(...globalPoint(site, eye)),
      b = vec(...globalPoint(site, target));
    const hit = new Raycaster(a, b.clone().sub(a).normalize()).intersectObjects(
      meshes,
      false,
    )[0];
    assert.ok(
      hit && hit.distance > 1 && hit.point.distanceTo(b) < 0.55,
      id + " " + hit?.distance,
    );
  }
  assert.ok(bytes.length < 2450000);
  assert.ok(meshes.length <= 10);
});
test("the observatory sightline reaches the city without branches or planters", () => {
  for (const eye of [
    [47, 3 + gardens.home.height, 7],
    gardens.home.stops[0].eye,
  ]) {
    const a = vec(...eye);
    for (const target of [
      [54, 19, -66],
      [54, 15, -66],
      [54, 21, -66],
    ]) {
      const ray = new Raycaster(
        a,
        vec(...target)
          .sub(a)
          .normalize(),
        0,
        61,
      );
      const hit = ray.intersectObjects(meshes, false)[0];
      assert.ok(!hit, hit?.object.name + " " + hit?.point.toArray());
    }
  }
});
test("Fieldnotes entrance, terrace and bridge retain full clearance beneath new canopies", () => {
  const site = islands.find((s) => s.id === "fieldnotes");
  assertClear([
    ["terrace", box(site, -38, 12, 8, 13.5, 3)],
    ["bridge", box(site, -1.9, 1.9, 13.5, 38, 3)],
    ["reading room", box(site, -12, 12, -8, 8, 9)],
  ]);
});
test("each outward tree collar straddles the actual granite surface at Fieldnotes", async () => {
  const src = await readFile(
    new URL("../public/tide/bay.glb", import.meta.url),
  );
  const { scene: terrain } = await loader.parseAsync(
    src.buffer.slice(src.byteOffset, src.byteOffset + src.length),
    "",
  );
  terrain.updateMatrixWorld(true);
  const granite = terrain.getObjectByName("Salt_fractured_granite");
  const bark = meshes.find((m) => m.material.name === "Walnut cambium");
  const site = islands.find((s) => s.id === "fieldnotes");
  const p = vec();
  for (const [x, z, h] of fieldnotesTrees) {
    const center = vec(...globalPoint(site, [x, 10, z]));
    const rock = new Raycaster(center, vec(0, -1, 0)).intersectObject(
      granite,
      false,
    )[0].point;
    assert.ok(
      Math.abs(rock.y - h) < 0.06,
      `${x},${z} terrain ${rock.y} expected ${h}`,
    );
    let lower = false,
      upper = false;
    for (let j = 0; j < bark.geometry.attributes.position.count; j++) {
      bark.getVertexPosition(j, p).applyMatrix4(bark.matrixWorld);
      if (Math.hypot(p.x - rock.x, p.z - rock.z) > 0.5) continue;
      if (p.y < rock.y - 0.16) lower = true;
      if (p.y > rock.y + 0.8 && p.y < rock.y + 1.3) upper = true;
      if (lower && upper) break;
    }
    assert.ok(lower && upper, `${x},${z} trunk straddles ground`);
  }
});

test("the exported oak sprays contain separated leaflets, with clean gutters between variations", async () => {
  // The geometry loader above stubs images. Decode the actual shipped alpha
  // channel so a lost mask or bleeding atlas cannot pass as an intact canopy.
  const size = bytes.readUInt32LE(12);
  const gltf = JSON.parse(bytes.toString("utf8", 20, 20 + size));
  const oak = gltf.materials.find((m) => m.name === "Coast live oak");
  const tex = gltf.textures[oak.pbrMetallicRoughness.baseColorTexture.index];
  const image = gltf.images[tex.extensions.EXT_texture_webp.source];
  const view = gltf.bufferViews[image.bufferView];
  const start = 28 + size + view.byteOffset;
  const { data, info } = await sharp(
    bytes.subarray(start, start + view.byteLength),
  )
    .extractChannel("alpha")
    .raw()
    .toBuffer({ resolveWithObject: true });
  const span = info.width / 3;
  assert.ok(span >= 180 && span === info.height / 2);
  for (let cell = 0; cell < 6; cell++) {
    const left = (cell % 3) * span,
      top = Math.floor(cell / 3) * span;
    let opaque = 0,
      edges = 0;
    for (let y = 0; y < span; y++) {
      let last = false;
      for (let x = 0; x < span; x++) {
        const leaf =
          data[(top + y) * info.width + left + x] >= 255 * oak.alphaCutoff;
        if (leaf) opaque++;
        if (leaf !== last) edges++;
        last = leaf;
        if (!x || !y || x === span - 1 || y === span - 1)
          assert.ok(!leaf, `Oak leaf reaches atlas edge in cell ${cell}`);
      }
    }
    const coverage = opaque / (span * span);
    assert.ok(
      coverage > 0.2 && coverage < 0.62 && edges / span > 4,
      `Cell ${cell} loses its leaf silhouette`,
    );
  }
});
