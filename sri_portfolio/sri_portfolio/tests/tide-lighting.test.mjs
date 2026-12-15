import assert from "node:assert/strict";
import { test } from "node:test";
import { DirectionalLight, Texture, Vector3 } from "three";
import {
  wingDistance,
  coastalLeaves,
  marineLayer,
  aimShadow,
  filterSurface,
  nextDpr,
} from "../app/lib/tide-lighting.mjs";
import { islands, globalPoint } from "../app/lib/tide-survey.mjs";

test("The sun keeps its direction through walk, inspection and return on every island", () => {
  const sun = new DirectionalLight();
  const dir = new Vector3(-0.95, 0.155, -0.54).normalize();
  for (const place of islands) {
    const body = new Vector3(place.x, 0, place.z);
    const aim = (view, reset, update, expected) => {
      sun.shadow.needsUpdate = false;
      aimShadow(sun, dir, place, view, body, reset);
      assert.equal(sun.shadow.needsUpdate, update);
      assert.deepEqual(sun.target.position.toArray(), expected);
      const offset = sun.position.clone().sub(sun.target.position);
      assert.ok(offset.distanceTo(dir.clone().multiplyScalar(49)) < 1e-10);
    };
    const arrival = body.toArray();
    aim("walk", true, true, arrival);
    body.x += 8;
    aim("walk", false, false, arrival);
    body.z += 0.25;
    aim("walk", false, true, body.toArray());
    body.x -= 0.5;
    aim("desk", false, true, body.toArray());
    aim("desk", false, false, body.toArray());
    dir.set(0.48, 0.8, -0.62).normalize();
    aim("desk", true, true, body.toArray());
    aim("scroll", true, true, globalPoint(place, [0, 0, 5.55]));
  }
});

test("A sustained fast desktop can raise DPR, while a slow scene or touch device backs off", () => {
  const state = { fast: 0 };
  let dpr = 1.5;
  const sample = (fps, desktop = true) =>
    (dpr = nextDpr(state, fps, dpr, 1280, 800, desktop, 2));
  assert.equal(sample(60), 1.5);
  assert.equal(sample(45), 1.5);
  assert.equal(sample(60), 1.5);
  assert.ok(sample(60) > 1.5);
  for (let i = 0; i < 8; i++) sample(60);
  assert.equal(dpr, 1.85);
  assert.equal(sample(48), 1.85);
  assert.equal(sample(36), 1.5);
  assert.ok(sample(24) < 1.5);
  for (let i = 0; i < 8; i++) sample(60, false);
  assert.equal(dpr, 1.5);
  assert.equal(state.fast, 0);
});

test("Pixel budgets hold on 4K viewports and native DPR caps apply on standard displays", () => {
  const ratio = (desktop, native, w, h) =>
    nextDpr({ fast: 2 }, 60, 1.85, w, h, desktop, native);
  for (const desktop of [true, false]) {
    const dpr = ratio(desktop, 2, 3840, 2160);
    assert.equal(
      Math.round(3840 * 2160 * dpr * dpr),
      desktop ? 4200000 : 2600000,
    );
    assert.equal(ratio(desktop, 1, 1440, 900), 1);
  }
});

test("Home lettering and shared PBR textures respect hardware limits and avoid duplicate uploads", () => {
  const map = new Texture(),
    arm = new Texture();
  const material = {
    name: "Studio prints",
    map,
    roughnessMap: arm,
    metalnessMap: arm,
  };
  filterSurface(material, false, 16);
  filterSurface(material, false, 16);
  assert.equal(map.anisotropy, 8);
  assert.equal(arm.anisotropy, 4);
  assert.equal(map.version, 1);
  assert.equal(arm.version, 1);
  filterSurface(material, true, 8);
  assert.equal(map.anisotropy, 4);
  assert.equal(arm.anisotropy, 2);
  filterSurface(material, false, 1);
  assert.equal(arm.anisotropy, 1);
  assert.equal(map.anisotropy, 1);
});

test("Room lighting follows a walker or a lens on both sides of the bay", () => {
  for (const site of islands) {
    const body = new Vector3(...globalPoint(site, [site.wing * 19.75, 0, -1]));
    for (const view of ["walk", "desk"])
      assert.ok(Math.abs(wingDistance(site, view, body) - 19.75) < 1e-6);
    assert.equal(wingDistance(site, "world", body), 0);
    body.set(...globalPoint(site, [-site.wing * 4, 0, -1]));
    assert.ok(wingDistance(site, "walk", body) < 0);
  }
});

test("Cypress and oak tips inherit the same wind and pause clock as the sea", () => {
  const water = { wind: { value: [2, 0] }, elapsed: { value: 0 } };
  for (const name of ["Gale shaped sprays", "Coast live oak", "Glulam"]) {
    const mat = { name };
    coastalLeaves(mat, water);
    if (name === "Glulam") {
      assert.equal(mat.onBeforeCompile, undefined);
      continue;
    }
    const shader = { uniforms: {}, vertexShader: "#include <project_vertex>" };
    mat.onBeforeCompile(shader);
    assert.strictEqual(shader.uniforms.breeze, water.wind);
    assert.strictEqual(shader.uniforms.branchTime, water.elapsed);
    assert.ok(shader.vertexShader.includes("float tip"));
  }
});

test("Engravings and prints get finer oblique sampling than surrounding timber", () => {
  for (const name of ["Letterpress", "Instrument scales"]) {
    const map = new Texture();
    filterSurface({ name, map }, false, 16);
    assert.equal(map.anisotropy, 8);
    filterSurface({ name, map }, true, 4);
    assert.equal(map.anisotropy, 4);
  }
});

test("Distant silhouettes track fog, the sun and the map camera without touching the near surfaces", () => {
  const water = {
    dir: { value: new Vector3() },
    mist: { value: 0 },
    aerial: { value: 0 },
  };
  const backdrop = { name: "Far ridges" };
  marineLayer(backdrop, water);
  const shader = { uniforms: {}, vertexShader: "#include <fog_vertex>" };
  backdrop.onBeforeCompile(shader);
  assert.equal(shader.uniforms.bayMist, water.mist);
  assert.equal(shader.uniforms.bayAerial, water.aerial);
  assert.equal(shader.uniforms.baySun, water.dir);
  assert.match(shader.vertexShader, /vFogDepth = mix/);
  for (const name of ["Optical glass", "Gale shaped sprays", "Waxed timber"]) {
    const m = { name };
    marineLayer(m, water);
    assert.equal(m.onBeforeCompile, undefined);
  }
});
