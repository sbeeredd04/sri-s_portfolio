import {
  smallSurfaceURLs,
  surfaceURLs,
  finishSurfaces,
} from "./bay-surfaces.mjs";
import { landscapeURLs, finishLandscape } from "./bay-landscape.mjs";
import { waterURLs, finishWater } from "./bay-tide.mjs";
import { createCity } from "./bay-city.mjs";
import { harborFlight } from "./bay-flight.mjs";
import { lightURLs, compactLightURLs, finishLight } from "./bay-light.mjs";

// Preload and mount must agree. Avoid fetching both image sets on a phone
// held sideways, when data saving is requested or after graphics recovery.
export function compactStudy(view) {
  const { innerWidth, innerHeight, navigator } = view;
  if (
    innerWidth < 570 ||
    (innerHeight < 570 && view.matchMedia("(pointer: coarse)").matches) ||
    navigator.connection?.saveData ||
    navigator.deviceMemory <= 4
  )
    return true;
  try {
    return view.localStorage.getItem("sri:graphics") === "saver";
  } catch {
    return false;
  }
}

export function studyURLs(small) {
  return [
    ...(small ? smallSurfaceURLs : surfaceURLs),
    ...waterURLs,
    ...(small ? compactLightURLs : lightURLs),
    ...(small ? landscapeURLs.slice(0, 5) : landscapeURLs),
  ];
}

// Both looks share the actual transforms, clock, camera, physics and emitter
// uniforms. Unwind in reverse so a material never outlives its sampler.
export function createStudy(world, textures) {
  const {
    buildings,
    anisotropy,
    small,
    coast,
    gardens,
    water,
    headland,
    foil,
  } = world;
  // Cache *bindings*, never a second scene. Holding both material sets
  // for this comparison avoids compiling and uploading a second time.
  const before = new Map();
  for (const group of [
    ...buildings,
    coast,
    gardens,
    water.dome,
    water.sea,
    foil.group,
    world.deck.group,
  ]) {
    group.traverse((mesh) => {
      if (mesh.isMesh) before.set(mesh, mesh.material);
    });
  }
  const grooves = world.deck.film.material.uniforms.grooves;
  const baseGrooves = grooves.value;
  const baseTimber = world.deck.timber;
  let start = 0;
  const take = (list) => textures.slice(start, (start += list.length));
  const finishes = take(surfaceURLs);
  const waves = take(waterURLs);
  const release = [
    finishSurfaces(buildings, finishes, small, anisotropy),
    finishLight(world, take(lightURLs)),
    finishWater(
      water,
      headland,
      small,
      waves,
      foil,
      water.dome.material.uniforms.skyPlate,
    ),
    finishLandscape(
      coast,
      gardens,
      take(landscapeURLs),
      small,
      anisotropy,
      water,
    ),
  ];
  const flight = harborFlight(world.gull, small);
  const city = createCity(water, small, world.city, coast);
  world.root.add(flight.flock, city.group);
  const studyGrooves = grooves.value;
  const studyTimber = world.deck.timber;
  const changes = [];
  for (const [mesh, original] of before) {
    if (mesh.material !== original)
      changes.push({ mesh, original, studio: mesh.material });
  }
  before.clear();
  let enabled = true;
  function select(active) {
    if (active === enabled || !release.length) return;
    for (const { mesh, original, studio } of changes)
      mesh.material = active ? studio : original;
    world.deck.timber = active ? studyTimber : baseTimber;
    grooves.value = active ? studyGrooves : baseGrooves;
    city.group.visible = active;
    enabled = active;
  }
  return {
    select,
    update() {
      flight.update(water, enabled);
    },
    dispose() {
      select(true);
      city.dispose();
      flight.dispose();
      while (release.length) release.pop()();
      changes.length = 0;
    },
  };
}
