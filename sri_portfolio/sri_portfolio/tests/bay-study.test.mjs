import { sunshafts } from "../app/lib/bay-sunshafts.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import sharp from "sharp";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "meshoptimizer";
import { compactStudy, createStudy, studyURLs } from "../app/lib/bay-study.mjs";
import { BloomEffect } from "postprocessing";
import { roomFrame } from "../app/lib/bay-interior.mjs";
import { glaze } from "../app/lib/tide-glass.mjs";
import { lightURLs, limitBloom } from "../app/lib/bay-light.mjs";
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
  const [coast, gardens, gull, city, boat, ...buildings] = await Promise.all(
    [
      "bay",
      "gardens",
      "study/gull",
      "study/city",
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
    for (const model of buildings)
      model.traverse(({ material }) => {
        if (material && /^(Insulated|Optical) glass$/.test(material.name))
          glaze(material, water.u);
      });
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
        city,
        deck,
        buildings,
        small,
        anisotropy: 4,
      },
      studyURLs(small).map(() => new T.Texture()),
    );
    const materials = new Map([...initial.keys()].map((o) => [o, o.material]));
    for (const [i, model] of buildings.entries()) {
      let count = 0,
        panes = 0;
      model.traverse((mesh) => {
        if (!mesh.isMesh) return;
        const shader = {
          uniforms: {},
          vertexShader: T.ShaderLib.standard.vertexShader,
          fragmentShader: T.ShaderLib.standard.fragmentShader,
        };
        mesh.material.onBeforeCompile(shader);
        if (shader.uniforms.studioTime) {
          assert.equal(shader.uniforms.studioTime, water.u.elapsed);
          assert.equal(shader.fragmentShader.includes("rainOnGlass"), !small);
          assert.match(shader.fragmentShader, /vec3 paneRay/);
          panes++;
        }
        if (!shader.uniforms.roomLight) return;
        count++;
        assert.deepEqual(shader.uniforms.roomExtent.value, roomFrame(i).extent);
        assert.equal(shader.uniforms.roomNight, water.u.dark);
        assert.equal(shader.uniforms.roomLight.value.generateMipmaps, false);
        assert.match(
          shader.fragmentShader,
          /vec3 radianceField = bouncedLight/,
        );
      });
      assert.ok(
        count >= 4 && panes >= 1,
        "light coverage " + i + " surfaces " + count + " panes " + panes,
      );
    }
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

test("Total optional asset budget includes every resident map and both GLBs", async (t) => {
  for (const small of [true, false]) {
    let size =
        (await bytes("/tide/study/gull.glb")).length +
        (await bytes("/tide/study/city.glb")).length,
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
    assert.ok(size < (small ? 2040000 : 3690000));
    assert.ok(memory / 1048576 < (small ? 44 : 98));
  }
});

test("The ray volume covers every above-ground vertex in all eight exported building files", async () => {
  const { side, levels, rooms } = lighting.volume;
  const { data, info } = await sharp(await bytes(lightURLs[3]))
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  assert.equal(info.width, side * levels);
  assert.equal(info.height, side * islands.length * 2);
  assert.equal(info.channels, 3);
  const point = new T.Vector3();
  for (const [index, name] of Object.keys(rooms).entries()) {
    const scene = await load(name),
      s = islands[index % islands.length];
    assert.equal(name, s.id + (index >= islands.length ? "-quarter" : ""));
    scene.position.set(s.x, 0, s.z);
    scene.rotation.y = s.yaw;
    scene.updateMatrixWorld(true);
    const { extent, layout } = roomFrame(index);
    let count = 0;
    scene.traverse((mesh) => {
      if (!mesh.isMesh || mesh.material.transparent) return;
      const pos = mesh.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        point.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
        if (point.y < 0) continue;
        const u = (point.x - extent.x) * extent.z,
          v = (point.z - extent.y) * extent.w;
        if (u < 0 || v < 0 || u > 1 || v > 1 || point.y > layout.x)
          assert.fail(name + " " + point.toArray());
        count++;
      }
    });
    assert.ok(count > 1000);
    let open = 0,
      shaded = 0,
      reflected = 0,
      practical = 0;
    const row = side * info.width * 3;
    for (let k = index * row; k < (index + 1) * row; k += 3) {
      open += data[k] > 210;
      shaded += data[k] < 64;
      reflected += data[k + 1] > 28;
      practical += data[k + 2] > 36;
    }
    assert.ok(
      open > 500 && shaded > 500 && reflected > 500 && practical > 30,
      name + " " + [open, shaded, reflected, practical],
    );
  }
});

test("Limit highlight spread only in the Studio bloom pyramid, including on return to Original", () => {
  const bloom = new BloomEffect({ mipmapBlur: true });
  const original = bloom.luminanceMaterial.fragmentShader;
  const restore = limitBloom(bloom);
  assert.match(bloom.luminanceMaterial.fragmentShader, /peak-2\./);
  restore();
  assert.equal(bloom.luminanceMaterial.fragmentShader, original);
  bloom.dispose();
});

test("Power Saver at entry, data saver and rotated phones start in the compact tier", () => {
  const view = {
    innerWidth: 1280,
    innerHeight: 800,
    matchMedia: () => ({ matches: false }),
    navigator: {},
    localStorage: { getItem: () => "auto" },
  };
  assert.equal(compactStudy(view), false);
  assert.equal(
    compactStudy({ ...view, localStorage: { getItem: () => "saver" } }),
    true,
  );
  assert.equal(compactStudy({ ...view, innerWidth: 390 }), true);
  assert.equal(
    compactStudy({
      ...view,
      innerHeight: 390,
      matchMedia: () => ({ matches: true }),
    }),
    true,
  );
  assert.equal(
    compactStudy({ ...view, navigator: { connection: { saveData: true } } }),
    true,
  );
  assert.equal(compactStudy({ ...view, navigator: { deviceMemory: 4 } }), true);
  assert.equal(
    compactStudy({
      ...view,
      get localStorage() {
        throw new Error("storage disabled");
      },
    }),
    false,
  );
});

test("Sunbeams use the current lens and shadow map and follow the weather", () => {
  const camera = new T.PerspectiveCamera(55, 1.6, 0.045, 550);
  const sun = new T.DirectionalLight();
  const sky = {
    dir: { value: new T.Vector3(1, 0.25, 0).normalize() },
    dark: { value: 0 },
    rain: { value: 0 },
    mist: { value: 0 },
    cover: { value: 0 },
  };
  const beams = sunshafts(camera, sun, sky);
  const value = (key) => beams.uniforms.get(key).value;
  beams.update();
  assert.equal(value("scatter"), 0);
  sun.castShadow = true;
  sun.shadow.map = new T.WebGLRenderTarget(8, 8);
  camera.position.set(-1, 2, 5);
  camera.lookAt(2, 1, -4);
  camera.updateMatrixWorld();
  sun.target.position.set(1, 0, -4);
  sun.position.copy(sun.target.position).addScaledVector(sky.dir.value, 49);
  sun.target.updateMatrixWorld();
  sun.updateMatrixWorld();
  sun.shadow.updateMatrices(sun);
  beams.update();
  assert.equal(value("solarAtlas"), sun.shadow.map.texture);
  const point = new T.Vector3(0.55, 0.75, -1.4);
  const expected = point.clone().applyMatrix4(sun.shadow.matrix);
  for (const lens of [27, 55, 75]) {
    camera.fov = lens;
    camera.updateProjectionMatrix();
    beams.update();
    const actual = point
      .clone()
      .project(camera)
      .applyMatrix4(value("solarProjection"))
      .applyMatrix4(value("eyeToLight"));
    assert.ok(expected.distanceTo(actual) < 1e-5);
  }
  const clear = value("scatter");
  assert.ok(clear > 0);
  sky.cover.value = 0.7;
  beams.update();
  assert.ok(value("scatter") < clear);
  for (const key of ["rain", "dark"]) {
    sky[key].value = 1;
    beams.update();
    assert.equal(value("scatter"), 0);
    sky[key].value = 0;
  }
  beams.dispose();
  sun.shadow.dispose();
});
