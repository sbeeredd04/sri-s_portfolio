import {surveyLodgeSource} from "../app/lib/out-there-survey-lodge-source.mjs";
import {surveyLodge} from "../app/lib/out-there-survey-lodge.mjs";
import {groveDistant} from "../app/lib/out-there-grove-distant.mjs";
import {distantShoreGrove} from "../app/lib/out-there-shore-growth.mjs";
import {source as graniteSource} from "../app/lib/out-there-granite-shore-source.mjs";
import ridgeView from "../app/lib/out-there-ridge-view.json" with {type:"json"};
import {cinemaQuayHardware} from "../app/lib/cinema-quay-source.mjs";
import {shippedModel} from "./helpers/authored-model.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { Box3, DirectionalLight, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "meshoptimizer";
import { regions, worldPoint } from "../app/lib/world-layout.mjs";
import { homeSite } from "../app/lib/home-site.mjs";
import { cinemaGarden, cinemaOrigin, cinemaScreen, cinemaStrandBulbs, listeningHearth, listeningPendants } from "../app/lib/entertainment-layout.mjs";
import { courtLamps } from "../app/lib/court-layout.mjs";
import { afterHoursCoastSource, legacyContentLift } from "../app/lib/authored-island-sites.mjs";
import {
  afterHoursPracticals,
  afterHoursThresholdLenses,
  afterHoursThresholdPracticals,
  closeShadowProjection,
  homeStreetLenses,
  homeWorkspacePracticals,
  homeInteriorPracticals,
  isHomeInterior,
  homeStreetPracticals,
  lightingShadowSubject,
  practicalLocalPosition,
  shadowFit,
} from "../app/lib/world-lighting-sites.mjs";

async function asset(source) {
  const bytes = await readFile(new URL(`../public${source.split("?")[0]}`, import.meta.url));
  const { scene } = await new Promise((resolve, reject) => new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .parse(Uint8Array.from(bytes).buffer, "", resolve, reject));
  scene.updateMatrixWorld(true);
  return scene;
}
const loaded = Promise.all([
  asset(homeSite.architecture), asset(homeSite.landform), asset(afterHoursCoastSource),
]);
const directions = [[-.72, .56, .41], [-.91, .16, .41], [-.5, .8, .5], [0, 1, 0]];
const bounds = (root, name) => {
  const mesh = root.getObjectByName(name);
  assert.ok(mesh, name);
  return new Box3().setFromObject(mesh, true);
};

function fits(world, stop, boxes) {
  const subject = lightingShadowSubject(world, stop);
  const region = regions.find(({ id }) => id === world);
  for (const direction of directions) {
    const fit = shadowFit(subject, direction);
    const light = new DirectionalLight();
    const camera = light.shadow.camera;
    const { offset, near, far } = closeShadowProjection;
    const focus = worldPoint(world, fit.focus);
    const ray = new Vector3(...direction).normalize().applyQuaternion(region.rotation);
    light.position.copy(focus).addScaledVector(ray, offset);
    light.target.position.copy(focus);
    light.updateMatrixWorld();
    light.target.updateMatrixWorld();
    camera.up.copy(region.normal);
    Object.assign(camera, {
      left: -fit.width, right: fit.width, top: fit.height, bottom: -fit.height,
      near, far,
    });
    camera.updateProjectionMatrix();
    light.shadow.updateMatrices(light);
    for (const { min, max } of boxes) {
      for (const x of [min.x, max.x]) for (const y of [min.y, max.y]) for (const z of [min.z, max.z]) {
        const point = worldPoint(world, [x, y, z]);
        const depth = -point.clone().applyMatrix4(camera.matrixWorldInverse).z;
        assert.ok(depth >= near && depth <= far,
          `${world}/${stop} misses depth ${depth}m at ${[x, y, z]} for ${direction}`);
        point.project(camera);
        assert.ok(Math.max(Math.abs(point.x), Math.abs(point.y), Math.abs(point.z)) <= 1,
          `${world}/${stop} misses subject corner ${[x, y, z]} for ${direction}`);
      }
    }
  }
}

test("Out There shadows include the built lodge, switchback and full inlet canopy", async () => {
  const urls = [surveyLodgeSource, groveDistant, distantShoreGrove, graniteSource];
  const [lodge, mature, young, stone] = await Promise.all(urls.map(async url =>
    (await shippedModel(url.split("?")[0], {geometryOnly: true})).scene));
  lodge.rotation.y = surveyLodge.yaw;
  lodge.position.set(...surveyLodge.position);
  lodge.updateMatrixWorld(true);
  const workshop = ["Lodge_Shelter", "Lodge_StandingSeamRoof", "Lodge_PressAndDryingRack", "Trail_LodgeApproach"]
    .map(name => bounds(lodge, name));
  for (const stop of ["arrival", "survey-lodge", "meet-ranger"]) fits("trail", stop, workshop);
  fits("trail","fern-press",workshop);

  // Three applies every instance transform in the instanced mesh's bounding box.
  fits("trail", "island-overview", [mature, young].map(model => new Box3().setFromObject(model, true)));
  const ledges = stone.getObjectByName("Upland_GraniteLedges");
  const field = new Box3();
  const target = new Vector3(...ridgeView.target);
  for (const index of ledges.geometry.index.array) {
    const point = new Vector3().fromBufferAttribute(ledges.geometry.attributes.position, index).applyMatrix4(ledges.matrixWorld);
    if (Math.hypot(point.x-target.x, point.z-target.z) < 9) field.expandByPoint(point);
  }
  assert.ok(!field.isEmpty());
  fits("trail", "granite-ridge", [field]);
});

test("Home shadow frusta cover decoded front/back houses, paving and stop-specific subjects", async () => {
  const [architecture, landform] = await loaded;
  const rows = Array.from({ length: 15 }, (_, i) =>
    bounds(architecture, `Rowhouse_${String(i + 1).padStart(2, "0")}_Root`));
  const promenade = bounds(landform, "Home_HarborPromenade");
  const street = bounds(landform, "Home_HarborPromenadeLamps");
  fits("studio", "arrival", [...rows, promenade, street, bounds(architecture, "Summit_Root")]);
  fits("studio", "roam:roof", [bounds(architecture, "Summit_Root")]);
  fits("studio", "promenade", [...rows, promenade, street]);
  fits("studio", "harbor", [
    bounds(landform, "Home_HarborPierAndStairs"),
    bounds(landform, "Home_HarborShelterAndMoorings"),
  ]);
});

test("After hours arrival includes courts and pavilion, and the close view includes exterior threshold", async () => {
  const [, , coast] = await loaded;
  const courts = bounds(coast, "AfterHours_CourtHedge_NW_ClippedHedge");
  const pavilion = bounds(coast, "AfterHours_Pavilion_Archive");
  const threshold = bounds(coast, "AfterHours_Garden_LanternGlow_0");
  fits("court", "arrival", [courts, pavilion, threshold]);
  fits("court", "badminton", [courts]);
  const toListeningFrame = new Vector3(0, 0, -43);
  fits("entertainment", "listening",
    [pavilion, threshold].map((box) => box.clone().translate(toListeningFrame)));
});

test("pooled exterior lights sit at the decoded lantern lenses", async () => {
  const [, landform, coast] = await loaded;
  const lamp = landform.getObjectByName("Home_HarborPromenadeLamps");
  const { position, color } = lamp.geometry.attributes;
  const point = new Vector3();
  for (const anchor of homeStreetLenses) {
    const lens = new Box3();
    for (let i = 0; i < position.count; i++) {
      point.fromBufferAttribute(position, i).applyMatrix4(lamp.matrixWorld);
      if (Math.abs(point.x - anchor[0]) < .13 && color.getX(i) > .7) lens.expandByPoint(point);
    }
    assert.ok(!lens.isEmpty() && lens.getCenter(new Vector3()).distanceTo(new Vector3(...anchor)) < .01);
  }
  for (const [i, anchor] of afterHoursThresholdLenses.entries()) {
    const center = bounds(coast, `AfterHours_Garden_LanternGlow_${i}`).getCenter(new Vector3());
    assert.ok(center.distanceTo(new Vector3(...anchor)) < .01);
  }
  assert.deepEqual(homeStreetPracticals("arrival").map(([p]) => p[0]), [-37, -13, 12, 36]);
  assert.deepEqual(homeStreetPracticals("promenade").map(([p]) => p[0]), [24, 36, 12, 48]);
  assert.equal(afterHoursThresholdPracticals("listening").length, 2);
  assert.equal(afterHoursThresholdPracticals("cinema").length, 2);
});

test("After hours keeps six points attached to the appropriate visible fixtures", async () => {
  const [, , coast] = await loaded;
  const sum = (a, b) => a.map((value, i) => value + b[i]);
  const actualPoint = (world, item) => {
    const lampWorld = item[5] || world;
    return worldPoint(lampWorld, practicalLocalPosition(world, lampWorld, item));
  };
  const raisedFixture = (world, point) =>
    worldPoint(world, sum(point, [0, legacyContentLift[world], 0]));
  const pendant = (index) =>
    raisedFixture("entertainment", sum(listeningPendants[index], [0, -0.93, 0]));
  const strands = cinemaGarden.strands.map((strand) =>
    raisedFixture("entertainment", sum(cinemaOrigin, cinemaStrandBulbs(strand)[5])));
  const hearth = raisedFixture("entertainment", sum(listeningHearth.position, listeningHearth.flame));
  const screen = raisedFixture("entertainment", sum(cinemaOrigin, sum(cinemaScreen, [0, 0, 0.28])));
  const lenses = afterHoursThresholdLenses.map((_, i) =>
    worldPoint("court", bounds(coast, `AfterHours_Garden_LanternGlow_${i}`).getCenter(new Vector3()).toArray()));
  const rail=await shippedModel(cinemaQuayHardware.split("?")[0],{geometryOnly:true});
  const glass=rail.scene.getObjectByName("Quay_ShieldedLenses"), railPoints=[];
  for(const x of [-1.8,3.2,8.2,13.2]){
    const box=new Box3(),point=new Vector3();
    for(let i=0;i<glass.geometry.attributes.position.count;i++){
      point.fromBufferAttribute(glass.geometry.attributes.position,i).applyMatrix4(glass.matrixWorld);
      if(Math.abs(point.x-x)<.17)box.expandByPoint(point);
    }
    assert(!box.isEmpty());
    railPoints.push(worldPoint("court",box.getCenter(new Vector3()).toArray()));
  }
  const courts = courtLamps.map((position) => raisedFixture("court", position));
  for (const [world, stop, expected] of [
    ["court", "arrival", [...railPoints, pendant(1), strands[0]]],
    ["court", "badminton", [...courts, pendant(0), strands[0]]],
    ["entertainment", "listening", [pendant(0), pendant(1), pendant(2), hearth, lenses[0], lenses[1]]],
    ["entertainment", "cinema", [...strands, screen, raisedFixture("entertainment",sum(cinemaOrigin,[.81,6.40,-.875])), lenses[1], lenses[2]]],
  ]) {
    const lights = afterHoursPracticals(world, stop);
    assert.equal(lights.length, 6);
    lights.forEach((light, index) => {
      assert.ok(actualPoint(world, light).distanceTo(expected[index]) < 0.01,
        `${stop} practical ${index} misses its rendered fixture`);
    });
  }
});

// Reproduce the rendered parent/nested fixture transforms, including the
// Workspace's raised floor, instead of comparing two copies of the light list.
test("Home walking retains interior lights at the rendered bulbs", async () => {
  const { apartmentOrigin, APARTMENT_YAW, workspaceLift, studioFloorLamp, studioDeskLight, summitPendantMount } = await import("../app/lib/studio-layout.mjs");
  assert.ok(isHomeInterior("roam:roof"));
  assert.equal(homeInteriorPracticals.length, 6);
  assert.ok(!isHomeInterior("roam"));
  const sum = (...points) => [0,1,2].map(i => points.reduce((v,p) => v+p[i],0));
  const rendered = [
    sum(studioFloorLamp.position, studioFloorLamp.shade, studioFloorLamp.bulbOffset),
    sum(studioDeskLight.position, studioDeskLight.emitter),
    sum(summitPendantMount, [0,-.93,0]),
  ];
  homeWorkspacePracticals.forEach((lamp,i) => {
    const bulb = new Vector3(...sum(rendered[i],[0,workspaceLift,0]))
      .applyAxisAngle(new Vector3(0,1,0), APARTMENT_YAW).add(new Vector3(...apartmentOrigin));
    assert.ok(bulb.distanceTo(new Vector3(...practicalLocalPosition("studio","studio",lamp))) < 1e-8);
  });
});
