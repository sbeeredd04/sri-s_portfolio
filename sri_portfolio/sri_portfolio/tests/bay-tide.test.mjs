import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { MeshoptDecoder } from "meshoptimizer";
import sharp from "sharp";
import { Group, NoColorSpace, RepeatWrapping, Texture, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { finishWater, waterURLs } from "../app/lib/bay-tide.mjs";
import { bay } from "../app/lib/line-bay.mjs";
import { foilMotion } from "../app/lib/tide-foil.mjs";
import { moorings } from "../app/lib/tide-moorings.mjs";

test("The packed spectrum stores the signed slope of its height field across both repeat seams", async () => {
  const bytes = await readFile(
    new URL("../public" + waterURLs[0], import.meta.url),
  );
  assert.ok(bytes.length < 150000);
  const { data, info } = await sharp(bytes)
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { width, height, channels } = info;
  assert.deepEqual([width, height, channels], [256, 256, 3]);
  const elevation = (x, z) =>
    data[3 * (((z + height) % height) * width + ((x + width) % width)) + 2];
  for (let axis = 0; axis < 2; axis++) {
    let slopeSq = 0,
      diffSq = 0,
      product = 0;
    const dx = 1 - axis,
      dz = axis;
    for (let z = 0; z < height; z++)
      for (let x = 0; x < width; x++) {
        const slope = data[3 * (z * width + x) + axis] - 127.5;
        const diff = elevation(x - dx, z - dz) - elevation(x + dx, z + dz);
        slopeSq += slope * slope;
        diffSq += diff * diff;
        product += slope * diff;
      }
    assert.ok(product / Math.sqrt(slopeSq * diffSq) > 0.98);
  }
});

test("Cutter reflections use the heading and length of each exported hull", async () => {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  loader.register((parser) => {
    parser.loadTextureImage = () => Promise.resolve(new Texture());
    return { name: "geometry_only" };
  });
  const bytes = await readFile(
    new URL("../public/tide/bay.glb", import.meta.url),
  );
  const { scene } = await loader.parseAsync(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
    "",
  );
  scene.updateMatrixWorld(true);
  const water = bay(false, scene, true);
  const revert = finishWater(water, scene, false, [new Texture()]);
  const rigs = water.sea.material.uniforms.cutters.value;
  assert.equal(rigs.length, moorings.length);
  const hulls = scene.getObjectByName("Gaff_cutters");
  const p = new Vector3(),
    vertices = hulls.geometry.attributes.position;
  rigs.forEach(({ x, z: fx, y: z, w: fz }, index) => {
    assert.deepEqual([x, z], moorings[index]);
    let bow = 0,
      beam = 0;
    for (let i = 0; i < vertices.count; i++) {
      p.fromBufferAttribute(vertices, i).applyMatrix4(hulls.matrixWorld);
      const dx = p.x - x,
        dz = p.z - z;
      if (dx * dx + dz * dz > 16) continue;
      bow = Math.max(bow, dx * fx + dz * fz);
      beam = Math.max(beam, Math.abs(dx * fz - dz * fx));
    }
    assert.ok(
      Math.abs(bow - 3) < 0.1 && Math.abs(beam - 0.92) < 0.1,
      "Reflected hull fits the mooring at " + x + ", " + z,
    );
  });
  revert();
  water.dispose();
});

test("Comparing sea treatments preserves all motion, geometry, lights and source materials", () => {
  const water = bay(false, undefined, true);
  const foil = foilMotion(new Group(), water);
  const wake = foil.group.getObjectByName("Foil wake");
  const seaBefore = water.sea.material,
    wakeBefore = wake.material,
    plane = water.sea.geometry,
    strip = wake.geometry;
  const map = new Texture();
  for (const small of [true, false]) {
    const revert = finishWater(water, undefined, small, [map], foil);
    const surface = water.sea.material,
      churn = wake.material,
      field = surface.uniforms.swellMap.value;
    assert.equal(surface.vertexShader, seaBefore.vertexShader);
    assert.equal(water.sea.geometry, plane);
    assert.equal(wake.geometry, strip);
    for (const [key, uniform] of Object.entries(water.u))
      assert.equal(surface.uniforms[key], uniform);
    assert.equal(churn.uniforms.age, wakeBefore.uniforms.age);
    assert.equal(churn.uniforms.swellMap.value, field);
    assert.notEqual(field, map);
    assert.equal(field.wrapS, RepeatWrapping);
    assert.equal(field.wrapT, RepeatWrapping);
    assert.equal(field.flipY, false);
    assert.equal(field.colorSpace, NoColorSpace);
    assert.equal(Boolean(surface.defines.SMALL_TIDE), small);
    assert.equal(surface.defines.LIGHT_COUNT, water.u.quayLight.value.length);
    foil.update(small ? 6 : 9);
    foil.group.updateMatrixWorld(true);
    assert.equal(
      surface.uniforms.shuttle.value,
      foil.group.children[0].matrixWorld,
    );
    const disposed = [];
    for (const resource of [seaBefore, wakeBefore, map, surface, churn, field])
      resource.addEventListener("dispose", () => disposed.push(resource.id));
    revert();
    revert();
    assert.equal(water.sea.material, seaBefore);
    assert.equal(wake.material, wakeBefore);
    assert.deepEqual(disposed, [surface.id, churn.id, field.id]);
  }
  foil.dispose();
  water.dispose();
});
