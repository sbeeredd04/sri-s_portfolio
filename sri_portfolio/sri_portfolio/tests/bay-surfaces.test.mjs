import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import sharp from "sharp";
import {
  NoColorSpace,
  RepeatWrapping,
  ShaderLib,
  SRGBColorSpace,
  Texture,
  Vector3,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "meshoptimizer";
import { islands } from "../app/lib/tide-survey.mjs";
import { filterSurface } from "../app/lib/tide-lighting.mjs";
import { groundFloor, isFloor } from "../app/lib/tide-floor.mjs";
import {
  finishSurfaces,
  smallSurfaceURLs,
  surfaceURLs,
} from "../app/lib/bay-surfaces.mjs";

test("Bay material source maps fit transfer and GPU texture budgets", async () => {
  assert.equal(surfaceURLs.length, smallSurfaceURLs.length);
  const fullWidths = [];
  for (const urls of [surfaceURLs, smallSurfaceURLs]) {
    assert.equal(new Set(urls).size, urls.length);
    const small = urls === smallSurfaceURLs;
    let bytes = 0,
      texels = 0;
    for (const [i, url] of urls.entries()) {
      const data = await readFile(new URL("../public" + url, import.meta.url));
      const { width, height, format } = await sharp(data).metadata();
      assert.equal(format, "webp", url);
      assert.equal(width, height, url);
      if (small) {
        assert.equal(url.split("/").pop(), surfaceURLs[i].split("/").pop());
        assert.equal(
          width,
          fullWidths[i] >= 512 ? fullWidths[i] / 2 : fullWidths[i],
          url,
        );
        if (fullWidths[i] < 512) assert.equal(url, surfaceURLs[i]);
      } else fullWidths.push(width);
      bytes += data.byteLength;
      texels += width * height;
    }
    assert.ok(
      bytes < (small ? 400_000 : 2_000_000),
      bytes + " bytes of surface maps",
    );
    assert.ok(
      (texels * 4 * 4) / 3 < (small ? 16 : 56) * 1024 * 1024,
      texels + " texels before mipmapping",
    );
  }
});

test("Brushed metal retains directional wear and wood relief follows the scanned joints", async () => {
  const load = async (name) =>
    sharp(
      await readFile(
        new URL(
          "../public/tide/study/surfaces/" + name + ".webp",
          import.meta.url,
        ),
      ),
    )
      .raw()
      .toBuffer({ resolveWithObject: true });
  const { data, info } = await load("brush-roughness");
  let across = 0,
    along = 0;
  for (let y = 1; y < info.height; y++)
    for (let x = 1; x < info.width; x++) {
      const offset = (x + y * info.width) * info.channels + 1;
      across += Math.abs(
        data[offset] - data[offset - info.width * info.channels],
      );
      along += Math.abs(data[offset] - data[offset - info.channels]);
    }
  assert.ok(across > along * 2);
  const wood = await load("boards-roughness");
  // Compare the centre of each board over its two sides of end grain.
  for (const [plank, end] of [
    935, 722, 379, 938, 709, 381, 138, 988, 404,
  ].entries()) {
    const sample = (dy) => {
      let sum = 0;
      for (let i = -15; i <= 15; i++) {
        const x = Math.floor(((plank + 0.5) * wood.info.width) / 9) + i;
        const y = Math.floor((end * wood.info.height) / 1024) + dy;
        sum += wood.data[(y * wood.info.width + x) * wood.info.channels + 1];
      }
      return sum / 31;
    };
    assert.ok(
      Math.max(sample(0), sample(-1)) > (sample(-6) + sample(6)) / 2 + 15,
      "plank " + plank,
    );
  }
});

// Measure all top-facing edges, including the quarters. The meshes are
// quantized glTF, so measure in scene space, never in accessor units.
function metresPerTile(floor) {
  const {
    index,
    attributes: { position, uv },
  } = floor.geometry;
  const a = new Vector3(),
    b = new Vector3();
  let metres = 0,
    repeats = 0;
  for (let i = 0; i < index.count; i++) {
    const j = index.getX(i),
      k = index.getX(i % 3 === 2 ? i - 2 : i + 1);
    a.fromBufferAttribute(position, j).applyMatrix4(floor.matrixWorld);
    b.fromBufferAttribute(position, k).applyMatrix4(floor.matrixWorld);
    if (Math.abs(a.y) > 0.005 || Math.abs(b.y) > 0.005) continue;
    metres += a.distanceTo(b);
    repeats +=
      Math.hypot(uv.getX(j) - uv.getX(k), uv.getY(j) - uv.getY(k)) *
      floor.material.map.repeat.x;
  }
  assert.ok(metres > 100);
  return metres / repeats;
}

test("All eight GLBs keep measured floor sizes, contact shadows, shaders and exact baseline objects after switching", async () => {
  const atlas = new Texture();
  const loader = new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .register((parser) => {
      parser.loadTextureImage = () => Promise.resolve(new Texture());
      return { name: "geometry" };
    });
  const scenes = [];
  const before = [];
  for (let i = 0; i < islands.length * 2; i++) {
    const area = islands[i % islands.length];
    const file = area.id + (i >= islands.length ? "-quarter" : "") + ".glb";
    const data = await readFile(
      new URL("../public/tide/" + file, import.meta.url),
    );
    const { scene } = await loader.parseAsync(Uint8Array.from(data).buffer, "");
    scene.traverse((mesh) => {
      if (!mesh.isMesh) return;
      if (isFloor(mesh.material.name)) groundFloor(mesh, i, atlas);
      filterSurface(mesh.material, false, 8);
      before.push({ mesh, geometry: mesh.geometry, material: mesh.material });
    });
    scene.position.set(area.x, 0, area.z);
    scene.rotation.y = area.yaw;
    scenes.push(scene);
  }
  for (const small of [false, true, false]) {
    const maps = (small ? smallSurfaceURLs : surfaceURLs).map((url) => {
      const texture = new Texture();
      texture.name = url;
      return texture;
    });
    const restore = finishSurfaces(scenes, maps, small, 8);
    const active = new Set();
    for (const { mesh, geometry, material } of before) {
      const next = mesh.material;
      assert.equal(geometry, mesh.geometry);
      if (
        /glass|lamp|prints|phosphor|scales|console|Letterpress|opal|Gilded/i.test(
          material.name,
        )
      ) {
        assert.equal(next, material, material.name);
      }
      if (small) assert.equal(next.isMeshPhysicalMaterial, undefined);
      if (
        !small &&
        /brass|Brushed titanium|Etched skin|Black oxide/.test(material.name)
      ) {
        assert.ok(next.isMeshPhysicalMaterial);
        assert.ok(next.anisotropy > 0);
        assert.equal(next.anisotropyRotation, Math.PI / 2);
        assert.equal(next.defines.PHYSICAL, "");
        assert.equal(next.anisotropyMap, null);
      }
      if (!small && material.name === "Soft goods") assert.ok(next.sheen > 0);
      if (next === material) continue;
      assert.equal(next.normalMap.colorSpace, NoColorSpace);
      assert.equal(next.roughnessMap.colorSpace, NoColorSpace);
      assert.equal(next.roughnessMap.wrapS, RepeatWrapping);
      assert.equal(next.normalMap.flipY, false);
      assert.equal(next.normalMap.anisotropy, small ? 2 : 4);
      active.add(next);
      active.add(next.normalMap);
      active.add(next.roughnessMap);
      if (!geometry.hasAttribute("uv")) {
        assert.equal(small, false);
        const shader = {
          vertexShader: ShaderLib.standard.vertexShader,
          uniforms: {},
        };
        next.onBeforeCompile(shader);
        assert.match(shader.vertexShader, /#define NORMALMAP_UV bayUV/);
        assert.ok(shader.uniforms.bayBuildingFrame.value.isMatrix4);
      }
    }
    for (const [i, scene] of scenes.entries()) {
      const district = islands[i % islands.length].id;
      const [name, width] = {
        home: ["boards", 1.7],
        foundry: ["concrete", 2],
        "after-hours": ["boards", 1.7],
        fieldnotes: ["porcelain", 2],
      }[district];
      const floor = scene.children.find((mesh) => isFloor(mesh.material?.name));
      const { material } = floor;
      assert.ok(Math.abs(metresPerTile(floor) - width) < 0.002, district);
      assert.equal(material.aoMap, atlas);
      assert.equal(material.aoMap.channel, 1);
      assert.ok(floor.geometry.hasAttribute("uv1"));
      assert.equal(material.map.colorSpace, SRGBColorSpace);
      assert.ok(material.map.name.endsWith(name + "-color.webp"));
      assert.equal(material.map.name.includes("/mobile/"), small);
      assert.ok(material.normalMap.repeat.equals(material.map.repeat));
      assert.ok(material.roughnessMap.repeat.equals(material.map.repeat));
      active.add(material.map);
      if (district === "home") {
        const shader = { fragmentShader: ShaderLib.standard.fragmentShader };
        material.onBeforeCompile(shader);
        assert.match(shader.fragmentShader, /0\.355 \+ 0\.54/);
      }
    }
    for (const asset of active)
      asset.addEventListener("dispose", () => active.delete(asset));
    restore();
    assert.equal(active.size, 0);
    for (const { mesh, geometry, material } of before) {
      assert.equal(mesh.material, material);
      assert.equal(mesh.geometry, geometry);
    }
    for (const texture of maps) assert.equal(texture.flipY, true);
  }
});
