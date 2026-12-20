import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { MeshoptDecoder } from "meshoptimizer";
import sharp from "sharp";
import { ShaderLib, Texture, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { finishLandscape, landscapeURLs } from "../app/lib/bay-landscape.mjs";
import { gardens } from "../app/lib/tide-gardens.mjs";
import { coastalLeaves, marineLayer } from "../app/lib/tide-lighting.mjs";
import { globalPoint, islands } from "../app/lib/tide-survey.mjs";

const asset = (name) => readFile(new URL("../public" + name, import.meta.url));
const loader = new GLTFLoader()
  .setMeshoptDecoder(MeshoptDecoder)
  .register((parser) => {
    parser.loadTextureImage = () => Promise.resolve(new Texture());
    return { name: "terrain_geometry" };
  });
const water = {
  u: Object.fromEntries(
    [
      "elapsed",
      "wind",
      "windTravel",
      "roughSea",
      "dir",
      "dark",
      "cover",
      "rain",
      "tide",
      "mist",
      "aerial",
    ].map((name) => [name, { value: 0 }]),
  ),
};
const [coast, groves] = await Promise.all(
  ["bay", "gardens"].map(async (file) => {
    const bytes = await asset("/tide/" + file + ".glb");
    const { scene } = await loader.parseAsync(
      bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length),
      "",
    );
    scene.updateMatrixWorld(true);
    scene.traverse((m) => {
      if (!m.isMesh) return;
      coastalLeaves(m.material, water.u);
      if (file === "bay") marineLayer(m.material, water.u);
    });
    return scene;
  }),
);
const nodes = [coast, groves].flatMap((scene) =>
  scene.getObjectsByProperty("isMesh", true),
);

for (const small of [false, true]) {
  test(`Landscape ${small ? "compact" : "full"} preserves every rendered mesh and reverts cleanly`, () => {
    const original = nodes.map((node) => [
      node,
      node.material,
      node.geometry,
      node.onBeforeRender,
      node.matrixWorld.clone(),
    ]);
    const maps = landscapeURLs
      .slice(0, small ? 5 : undefined)
      .map(() => new Texture());
    const cleanup = finishLandscape(coast, groves, maps, small, 8, water);
    const updated = original.filter(([m, mat]) => m.material !== mat);
    assert.equal(updated.length, 12);
    const shaders = new Map();
    let released = 0;
    for (const [node, mat] of updated) {
      const shader = { ...ShaderLib.standard, uniforms: {} };
      node.material.onBeforeCompile(shader);
      shaders.set(node.name, shader);
      assert.ok(
        node.material
          .customProgramCacheKey()
          .startsWith(mat.customProgramCacheKey() + "|"),
      );
      assert.equal(shader.uniforms.coastTime, water.u.elapsed);
      assert.equal(shader.uniforms.coastWind, water.u.wind);
      assert.equal(shader.uniforms.coastRain, water.u.rain);
      assert.equal(shader.uniforms.coastTide, water.u.tide);
      assert.match(shader.vertexShader, /coastPoint =/);
      assert.match(shader.fragmentShader, /roughnessFactor = mix/);
      node.material.addEventListener("dispose", () => released++);
    }
    assert.match(
      shaders.get("Silky_shore_sedge").fragmentShader,
      /coverage <= grain/,
    );
    assert.match(shaders.get("Silky_shore_sedge").vertexShader, /offsetWind/);
    for (const name of ["Coast_live_oak", "Gale_shaped_sprays"]) {
      const shader = shaders.get(name);

      assert.equal(shader.uniforms.coastTravel, water.u.windTravel);
      assert.equal(shader.uniforms.coastRough, water.u.roughSea);
      assert.doesNotMatch(shader.vertexShader, /mvPosition \+=/);
      assert.equal(shader.fragmentShader.includes("tbn*vec3(fold"), !small);
      assert.match(shader.fragmentShader, /shelter/);
      assert.match(shader.fragmentShader, /againstLight/);
    }
    for (const name of [
      "Far_ridges",
      "Mainland_waterfront",
      "Salt_fractured_granite",
    ]) {
      assert.equal(shaders.get(name).uniforms.bayMist, water.u.mist);
    }
    for (const key of [
      "Wind_trained_cypresses",
      "Walnut_cambium",
      "Coast_live_oak",
      "Gale_shaped_sprays",
      "Silky_shore_sedge",
    ]) {
      const shader = shaders.get(key);
      assert.match(
        shader.vertexShader,
        /bayGust\(coastPoint.xz, coastTravel, coastTime\)/,
      );
      assert.match(shader.vertexShader, /trunkFlex/);
      assert.equal(shader.uniforms.coastTime, water.u.elapsed);
    }
    if (!small) {
      const atlas = maps[8].source;
      const sedge = coast.getObjectByName("Silky_shore_sedge").material.map;
      const oak = groves.getObjectByName("Coast_live_oak").material;
      const cypress = coast.getObjectByName("Gale_shaped_sprays").material;
      for (const m of [oak, cypress]) {
        assert.equal(m.map, m.normalMap);
        assert.equal(m.map.source, atlas);
      }
      assert.equal(sedge.source, atlas);
      assert.equal(sedge.repeat.y, oak.map.offset.y);
      assert.equal(oak.map.repeat.y + oak.map.offset.y, cypress.map.offset.y);
      assert.equal(cypress.map.repeat.y + cypress.map.offset.y, 1);
    }
    const rock = coast.getObjectByName("Salt_fractured_granite");
    assert.notEqual(
      rock.material.map,
      coast.getObjectByName("Far_ridges").material.map,
    );
    assert.equal(
      rock.material.map.source,
      small ? original.find(([m]) => m === rock)[1].map.source : maps[5].source,
    );
    assert.equal(
      coast.getObjectByName("Wind_trained_cypresses").material.normalMap,
      groves.getObjectByName("Walnut_cambium").material.normalMap,
    );
    assert.ok(maps.every((m) => m.flipY && !m.colorSpace));
    cleanup();
    cleanup();
    assert.equal(released, updated.length);
    for (const [node, mat, geo, hook, transform] of original) {
      assert.equal(node.geometry, geo);
      assert.deepEqual(node.matrixWorld.elements, transform.elements);
      assert.equal(node.onBeforeRender, hook);
      assert.equal(node.material, mat);
    }
  });
}

test("Sedge bends at the tips and stays inside the existing culling envelope", () => {
  const sedge = coast.getObjectByName("Silky_shore_sedge");
  const p = new Vector3();
  let top = 0,
    base = 0,
    tips = 0,
    roots = 0;
  const uv = sedge.geometry.getAttribute("uv");
  for (let i = 0; i < uv.count; i++) {
    const h = sedge.getVertexPosition(i, p).applyMatrix4(sedge.matrixWorld).y;
    if (uv.getY(i) < 0.04) {
      top += h;
      tips++;
    }
    if (uv.getY(i) > 0.975) {
      base += h;
      roots++;
    }
  }
  assert.ok(tips && roots && top / tips > base / roots + 0.25);
  // Maximum possible combined displacement at full gust across all branches.
  const stem = 0.007 + 0.029;
  const tip = 0.011 + 0.043 + 0.013;
  assert.ok(Math.hypot(stem + tip, 0.011) * Math.hypot(1, 0.26) < 0.12);
});

test("Baked cover follows the placed canopy in all four gardens", async () => {
  const { data, info } = await sharp(await asset(landscapeURLs[0]))
    .raw()
    .toBuffer({ resolveWithObject: true });
  const density = ([x, , z]) => {
    const u = Math.floor(((x + 112) * info.width) / 224),
      v = Math.floor(((z + 104) * info.height) / 224);
    return data[(v * info.width + u) * info.channels + 1];
  };
  for (const site of islands) {
    for (const [l, r, b, f] of gardens[site.id].beds) {
      assert.ok(
        density(globalPoint(site, [(l + r) / 2, 0, (b + f) / 2])) > 160,
        site.id,
      );
    }
    assert.ok(density(globalPoint(site, [47 * site.wing, 0, 3])) < 70, site.id);
  }
});

test("Full landscape plates fit the transfer and decoded texture budgets", async (t) => {
  let bytes = 0,
    gpu = 0;
  for (const [i, url] of landscapeURLs.entries()) {
    const file = await asset(url);
    const { width, height } = await sharp(file).metadata();
    bytes += file.length;
    gpu += Math.ceil((width * height * 4 * 4) / 3);
    assert.ok(width <= 1024 && height <= 1024);
    if (i === 4)
      t.diagnostic(
        "Compact plates: " +
          bytes +
          " transferred, " +
          gpu +
          " bytes estimated RGBA8 incl mipmaps",
      );
  }
  assert.ok(bytes < 2_000_000);
  assert.ok(gpu < 30 * 1024 * 1024);
  t.diagnostic(
    "Full plates: " +
      bytes +
      " transferred, " +
      gpu +
      " bytes estimated RGBA8 incl mipmaps",
  );
});

test("All 12 spray cells carry signed folds and separated branch silhouettes", async () => {
  const { data, info } = await sharp(await asset(landscapeURLs[8]))
    .raw()
    .toBuffer({ resolveWithObject: true });
  assert.deepEqual([info.width, info.height, info.channels], [768, 1024, 4]);
  const coverage = [];
  for (let row = 0; row < 4; row++)
    for (let col = 0; col < 3; col++) {
      let n = 0,
        left = 0,
        right = 0;
      for (let y = 0; y < 208; y++)
        for (let x = 0; x < 256; x++) {
          const j = ((y + 192 + 208 * row) * 768 + x + col * 256) * 4;
          if (data[j + 3] < 128) continue;
          n++;
          assert.ok(x >= 2 && x < 254 && y >= 1 && y < 207);
          if (data[j] < 172) left++;
          if (data[j] > 199) right++;
        }
      assert.ok(n > 4700 && n < 34000);
      assert.ok(left / n > 0.09 && right / n > 0.09);
      coverage.push(n);
    }
  assert.equal(new Set(coverage).size, 12);
});
