import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "meshoptimizer";
import { bay, lights, weatherLight } from "../app/lib/line-bay.mjs";
import { shelter } from "../app/lib/line-precipitation.mjs";
import { road, carriage, track } from "../app/lib/night-walk.mjs";
import {
  presetWeather,
  weatherKinds,
  parseOpenMeteo,
} from "../app/lib/weather.mjs";

const direction = new T.Vector3(-0.61, 0.4, -0.8).normalize();
const camera = new T.PerspectiveCamera(57, 1.6, 0.065, 550);
const setup = (small = false) => {
  const w = bay(small);
  const wet = (state) => w.set("night", direction, state);
  return { w, wet };
};

test("Night Line daylight, dusk and night retain the clear exposure and soften under real cloud and fog", () => {
  for (const sky of Object.keys(lights)) {
    const clear = weatherLight(sky, presetWeather("clear"));
    assert.deepEqual(clear, { ...lights[sky], fogDensity: 0.0078 });
    const fog = weatherLight(sky, presetWeather("fog"));
    const overcast = weatherLight(sky, presetWeather("overcast"));
    assert.ok(overcast.power < clear.power * 0.5);
    assert.ok(fog.fogDensity > clear.fogDensity * 3);
    assert.ok(fog.fogDensity > overcast.fogDensity);
    for (const kind of weatherKinds) {
      const palette = weatherLight(sky, presetWeather(kind));
      assert.ok(palette.lamp >= clear.lamp && palette.lamp <= 1);
      assert.ok(palette.power > 0 && palette.fill > 0);
      for (const value of Object.values(palette))
        assert.ok(Number.isFinite(value));
    }
    assert.deepEqual(weatherLight(sky, null), clear);
  }
});

test("measured values drive the wind, water and precipitation, including a rain code with dry paving", () => {
  const { w, wet } = setup();
  wet(
    parseOpenMeteo({
      current: {
        weather_code: 61,
        cloud_cover: 22,
        visibility: 5400,
        precipitation: 0,
        wind_direction_10m: 90,
        wind_speed_10m: 8,
      },
    }),
  );
  w.update(7, camera, "walk", false);
  assert.equal(w.u.cover.value, 0.22);
  assert.equal(w.u.mist.value, 0.5);
  assert.equal(w.u.roughSea.value, 0.5);
  assert.ok(w.u.wind.value.distanceTo(new T.Vector2(-8, 0)) < 1e-6);
  assert.equal(w.effects.visible, false);
  wet({ wind: 999, windDirection: 0, cloud: Infinity, rain: 1e9, fog: -2 });
  assert.equal(w.u.wind.value.y, 40);
  assert.equal(w.u.mist.value, 0);
  assert.equal(w.u.rain.value, 1);
  assert.equal(w.u.cover.value, 0.05);
  w.dispose();
});

test("pavement rings use the raindrops' impact sites and stay clear of fixtures and buildings", () => {
  for (const small of [true, false]) {
    const { w, wet } = setup(small);
    const [rain, rings] = w.effects.children;
    assert.equal(rain.geometry.attributes.seed, rings.geometry.attributes.seed);
    assert.equal(w.effects.children.length, 2);
    wet(presetWeather("drizzle"));
    const drizzleCount = rain.geometry.instanceCount;
    wet(presetWeather("storm"));
    assert.ok(rain.geometry.instanceCount > drizzleCount);
    assert.ok(rain.geometry.instanceCount <= (small ? 2400 : 5200));
    const sites = rings.geometry.attributes.seed;
    for (let j = 0; j < rings.geometry.instanceCount; j++) {
      const x = sites.getX(j);
      assert.ok(x - 0.103 > 0.2 && x + 0.103 < shelter.eave);
      assert.ok(x - 0.103 > road.curb);
    }
    w.update(3, camera, "home", false);
    assert.ok(w.effects.visible && rings.visible);
    w.update(4, camera, "studio", false);
    assert.ok(w.effects.visible && !rings.visible);
    w.update(5, camera, "walk", true);
    assert.equal(w.u.elapsed.value, 4);
    assert.equal(w.effects.visible, false);
    w.update(5, camera, "world", false);
    assert.equal(w.effects.visible, false);
    wet(presetWeather("clear"));
    w.update(6, camera, "walk", false);
    assert.ok(
      !w.effects.visible &&
        rain.geometry.instanceCount === 0 &&
        rings.geometry.instanceCount === 0,
    );
    let disposed = 0;
    for (const mesh of [rain, rings, w.dome, w.sea])
      for (const element of [mesh.material, mesh.geometry])
        element.addEventListener("dispose", () => disposed++);
    w.dispose();
    assert.equal(disposed, 8);
  }
});

async function model(name) {
  const bytes = await readFile(
    new URL("../public/night-line/" + name + ".glb", import.meta.url),
  );
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  loader.register((parser) => {
    parser.loadTextureImage = () => Promise.resolve(new T.Texture());
    return { name: "geometry_only" };
  });
  const { scene } = await loader.parseAsync(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
    "",
  );
  scene.updateMatrixWorld(true);
  return scene;
}

test("the rain exclusion clears both rendered rooflines and the full moving cable car on the grade", async () => {
  const { w, wet } = setup();
  wet(presetWeather("storm"));
  for (const name of ["loft", "row"]) {
    const bounds = new T.Box3().setFromObject(await model(name), true);
    assert.ok(shelter.eave + 0.016 < bounds.min.x);
  }
  const tram = await model("tram");
  for (const z of [
    track.start,
    road.brow + 2,
    road.brow,
    road.brow - 2,
    track.end,
  ]) {
    carriage(z, tram);
    tram.updateMatrixWorld(true);
    w.update(7, camera, "walk", false, tram);
    const car = w.u.car.value;
    assert.equal(car.x, z);
    const p = new T.Vector3();
    tram.traverse((mesh) => {
      if (!mesh.isMesh) return;
      for (let i = 0; i < mesh.geometry.attributes.position.count; i++) {
        mesh.getVertexPosition(i, p).applyMatrix4(mesh.matrixWorld);
        assert.ok(Math.abs(p.x - road.track) + 0.016 < shelter.halfWidth);
        assert.ok(Math.abs(p.z - car.x) + 0.016 < shelter.halfLength);
        assert.ok(p.y - car.y + (p.z - car.x) * car.z < shelter.height);
      }
    });
  }
  w.dispose();
});

test("a fresh wind observation changes drift without moving the existing cloud bank", () => {
  const { w, wet } = setup();
  wet({ wind: 4, windDirection: 270 });
  w.update(19, camera, "home", false);
  const old = w.u.windTravel.value.clone();
  wet({ wind: 2, windDirection: 0 });
  w.update(19, camera, "home", false);
  assert.ok(w.u.windTravel.value.equals(old));
  w.update(19.5, camera, "home", false);
  assert.ok(
    w.u.windTravel.value.distanceTo(old.add(new T.Vector2(0, 1))) < 1e-5,
  );
  w.update(25, camera, "home", true);
  assert.ok(w.u.windTravel.value.distanceTo(old) < 1e-5);
  w.dispose();
});

test("a single shoreline field follows the decoded rock stacks, open slip and individual mooring piles", async () => {
  const water = bay(false, await model("headland"));
  const { data, width, height } = water.u.shoreMap.value.image;
  assert.equal(data.byteLength, 256 * 1024);
  const distance = (x, z) =>
    data[
      Math.floor(((x + 90) * width) / 128) +
        width * Math.floor(((z + 86) * height) / 128)
    ] / 24;
  const anchor = water.u.shed.value;
  for (const [dx, dz] of [
    [6.1, 4.4],
    [6.1, 2.19],
    [3.48, -4.4],
    [3.48, -2.19],
  ]) {
    assert.ok(distance(anchor.x + dx, anchor.z + dz) < 0.4);
  }
  assert.ok(distance(anchor.x, anchor.z) > 1.5, "the water lane stays open");
  for (const { value: place } of [water.u.arch, water.u.beacon, water.u.shed]) {
    let contour = 0;
    for (let dx = -14; dx <= 14; dx += 0.25)
      for (let dz = -10; dz <= 10; dz += 0.25)
        if (distance(place.x + dx, place.z + dz) === 0) contour++;
    assert.ok(contour > 50, "waterline samples around " + place.toArray());
  }
  assert.ok(distance(water.u.arch.value.x, water.u.arch.value.z) > 1);
  let disposed = false;
  water.u.shoreMap.value.addEventListener("dispose", () => (disposed = true));
  water.dispose();
  assert.ok(disposed);
});

test("only world overview eases haze and cutter heave follows the water phase through pause", () => {
  const { w, wet } = setup();
  wet(presetWeather("fog"));
  w.update(9, camera, "world", false);
  assert.equal(w.u.aerial.value, 1);
  assert.equal(w.u.mist.value, 0.9);
  const x = -35,
    z = -9;
  const u = x - w.u.windTravel.value.x * 0.081,
    v = z - w.u.windTravel.value.y * 0.081;
  const h =
    (0.88 + 1.3 * (3 / 16)) *
    (0.095 * Math.sin(u * 0.64 + v * 0.77 + 9 * 0.89) +
      0.08 * Math.sin(v * 0.9 - 9 * 0.61));
  assert.ok(Math.abs(w.heave(x, z) - h) < 1e-8);
  for (const view of ["arch", "boathouse", "bell", "home", "studio", "walk"]) {
    w.update(10, camera, view, true);
    assert.equal(w.u.aerial.value, 0);
    assert.equal(w.u.mist.value, 0.9);
    assert.ok(Math.abs(w.heave(x, z) - h) < 1e-8);
  }
  w.dispose();
});
