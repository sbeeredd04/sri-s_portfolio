import {
  smallSurfaceURLs,
  surfaceURLs,
  finishSurfaces,
} from "./bay-surfaces.mjs";
import { landscapeURLs, finishLandscape } from "./bay-landscape.mjs";
import { waterURLs, finishWater } from "./bay-tide.mjs";
import { harborFlight } from "./bay-flight.mjs";
import { lightURLs, finishLight } from "./bay-light.mjs";

export function studyURLs(small) {
  return [
    ...(small ? smallSurfaceURLs : surfaceURLs),
    ...waterURLs,
    ...lightURLs,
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
  world.root.add(flight.flock);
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
    enabled = active;
  }
  return {
    select,
    update() {
      flight.update(water, enabled);
    },
    dispose() {
      flight.dispose();
      select(true);
      while (release.length) release.pop()();
      changes.length = 0;
    },
  };
}
