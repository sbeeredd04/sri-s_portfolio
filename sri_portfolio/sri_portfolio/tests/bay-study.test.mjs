import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import sharp from "sharp";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "meshoptimizer";
import { createStudy, studyURLs } from "../app/lib/bay-study.mjs";
import { lightURLs } from "../app/lib/bay-light.mjs";
import lighting from "../app/lib/bay-rig.json" with { type: "json" };
import { bay } from "../app/lib/line-bay.mjs";
import { foilMotion } from "../app/lib/tide-foil.mjs";
import { paths, floorMesh } from "../app/lib/tide-paths.mjs";
import { paving } from "../app/lib/tide-plan.mjs";
import { islands } from "../app/lib/tide-survey.mjs";

const bytes = (url) => readFile(new URL("../public" + url, import.meta.url));
const loader = new GLTFLoader()
  .setMeshoptDecoder(MeshoptDecoder)
  .register((parser) => {
    parser.loadTextureImage = () => Promise.resolve(new T.Texture());
    return { name: "study_footprint" };
  });
const load = async (name) => {
  const data = await bytes("/tide/" + name + ".glb");
  return (
    await loader.parseAsync(
      data.buffer.slice(data.byteOffset, data.byteOffset + data.length),
      "",
    )
  ).scene;
};

test("Studio and Original reuse the surveyed transforms, geometry, elapsed time and warm material bindings", async () => {
  const [coast, gardens, gull, boat, ...buildings] = await Promise.all(
    [
      "bay",
      "gardens",
      "study/gull",
      "foil",
      ...islands.map((i) => i.id),
      ...islands.map((i) => i.id + "-quarter"),
    ].map(load),
  );
  buildings.forEach((b, i) => {
    const s = islands[i % islands.length];
    b.position.set(s.x, 0, s.z);
    b.rotation.y = s.yaw;
  });
  for (const small of [false, true]) {
    const deck = paths(
      [1, 2, 3].map(() => new T.Texture()),
      small,
    );
    const water = bay(small, coast, true);
    const foil = foilMotion(boat, water);
    const root = new T.Group();
    root.add(
      ...buildings,
      gardens,
      coast,
      deck.group,
      water.sea,
      water.dome,
      foil.group,
    );
    root.updateMatrixWorld(true);
    const initial = new Map();
    root.traverse((o) => {
      if (o.isMesh)
        initial.set(o, {
          geometry: o.geometry,
          position: o.geometry.attributes.position,
          matrix: o.matrixWorld.clone(),
          material: o.material,
        });
    });
    const base = deck.timber;
    const grooves = deck.film.material.uniforms.grooves;
    const before = grooves.value;
    const study = createStudy(
      {
        root,
        coast,
        headland: coast,
        water,
        foil,
        gardens,
        gull,
        deck,
        buildings,
        small,
        anisotropy: 4,
      },
      studyURLs(small).map(() => new T.Texture()),
    );
    const materials = new Map([...initial.keys()].map((o) => [o, o.material]));
    const plank = deck.timber;
    assert.notEqual(plank, base);
    assert.ok(
      [...initial].filter(([o, r]) => o.material !== r.material).length > 40,
    );
    assert.equal(
      water.sea.material.uniforms.skyPlate,
      water.dome.material.uniforms.skyPlate,
    );
    const glider = root.getObjectByName("Western gulls");
    const sunClock = water.u.elapsed;
    sunClock.value = 104.1;
    let disposed = 0;
    plank.addEventListener("dispose", () => disposed++);
    for (const enabled of [false, true, false, true, false]) {
      study.select(enabled);
      study.update();
      root.updateMatrixWorld(true);
      assert.equal(disposed, 0);
      assert.equal(glider.visible, enabled);
      assert.equal(deck.timber, enabled ? plank : base);
      assert.equal(grooves.value, enabled ? plank.normalMap : before);
      assert.equal(water.u.elapsed, sunClock);
      assert.equal(sunClock.value, 104.1);
      for (const [o, r] of initial) {
        assert.equal(
          o.material,
          enabled ? materials.get(o) : r.material,
          o.name,
        );
        assert.equal(o.geometry, r.geometry, o.name);
        assert.equal(o.geometry.attributes.position, r.position, o.name);
        assert.ok(o.matrixWorld.equals(r.matrix), o.name);
      }
    }
    study.dispose();
    assert.equal(disposed, 1);
    assert.equal(glider.parent, null);
    for (const [o, r] of initial) assert.equal(o.material, r.material);
    deck.dispose();
    water.dispose();
    foil.dispose();
  }
});

test("The Blender bake covers every rendered corner and both edges of all bridges and local paving", async () => {
  const { data, info } = await sharp(await bytes(lightURLs[2]))
    .raw()
    .toBuffer({ resolveWithObject: true });
  const [x0, z0, w, h] = lighting.bounds;
  assert.equal(info.width, w * 8);
  assert.equal(info.height, h * 8);
  const mesh = floorMesh(),
    positions = mesh.attributes.position;
  let shade = 0,
    exposed = 0;
  const corners = paving.flat();
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i),
      z = positions.getZ(i);
    for (let k = corners.length - 1; k >= 0; k--)
      if (Math.hypot(corners[k][0] - x, corners[k][1] - z) < 0.001)
        corners.splice(k, 1);
    const u = Math.floor((x - x0) * 8),
      v = Math.floor((z - z0) * 8);
    assert.ok(u >= 0 && u < info.width && v >= 0 && v < info.height);
    const light = data[(v * info.width + u) * 3];
    if (light < 220) shade++;
    if (light > 241) exposed++;
  }
  assert.equal(corners.length, 0);
  assert.ok(shade > 50 && exposed > 50);
  mesh.dispose();
});

test("Total optional asset budget includes every resident map and the flight GLB", async (t) => {
  for (const small of [true, false]) {
    let size = (await bytes("/tide/study/gull.glb")).length,
      memory = 0;
    const urls = studyURLs(small);
    assert.equal(new Set(urls).size, urls.length);
    for (const url of urls) {
      const file = await bytes(url);
      size += file.length;
      const { width, height } = await sharp(file).metadata();
      memory += (width * height * 4 * 4) / 3;
    }
    t.diagnostic(
      (small ? "Compact" : "Full") +
        " " +
        size +
        " bytes, " +
        (memory / 1048576).toFixed(1) +
        " MiB RGBA with mips",
    );
    assert.ok(size < (small ? 1700000 : 3350000));
    assert.ok(memory / 1048576 < (small ? 44 : 98));
  }
});
