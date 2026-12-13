import { CylinderGeometry, LatheGeometry, Vector2 } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { homeCirculation } from "./home-circulation.mjs";

const regionPoint = (point) => point.map((v, i) => v + homeCirculation.origin[i]);

// Mount datum is just below each decoded slab underside (3.12 / 10.285 m).
// All positions, including emitters, are in the Home region's frame; no
// apartment rotation or furniture transform should be applied a second time.
export const homeRoomFixtures = [
  { id: "kitchen-dining", mount: [-1, 3.105, -2.1], width: 1.25, floor: 0, power: 18, reach: 8 },
  { id: "lounge", mount: [-5, 3.105, 2], width: 1, floor: 0, power: 14, reach: 7 },
  { id: "bedroom", mount: [1, 10.27, -1.3], width: .85, floor: 7.2, power: 14, reach: 7 },
].map(({ mount, ...fixture }) => ({
  ...fixture,
  position: regionPoint(mount),
  bulb: regionPoint([mount[0], mount[1] - .22, mount[2]]),
}));

// Closed opal saucers with a shallow folded shoulder, an inset brass rim and
// a real ceiling rose. These replace bare luminous dots at the room lights.
// Two merged material batches serve all three lamps, without texture loads.
export function buildHomeRoomFixtures(fixtures = homeRoomFixtures) {
  const batches = { brass: [], opal: [] };
  const lathe = (profile, segments = 16) => new LatheGeometry(
    profile.map(([r, y]) => new Vector2(r, y)), segments,
  );
  for (const fixture of fixtures) {
    const add = (bucket, geometry, width = 1) => {
      geometry.scale(width, 1, width);
      geometry.translate(...fixture.position);
      batches[bucket].push(geometry);
    };
    add("brass", new CylinderGeometry(.105, .105, .04, 12).translate(0, -.005, 0));
    add("brass", new CylinderGeometry(.014, .014, .1, 8).translate(0, -.075, 0));
    add("brass", lathe([
      [.348, -.26], [.373, -.26], [.373, -.245], [.348, -.245], [.348, -.26],
    ]), fixture.width);
    add("opal", lathe([
      [0, -.31], [.24, -.305], [.34, -.28], [.365, -.245],
      [.35, -.20], [.29, -.15], [.16, -.11], [0, -.105],
    ]), fixture.width);
  }
  return Object.fromEntries(Object.entries(batches).map(([key, geometries]) => {
    const merged = mergeGeometries(geometries);
    geometries.forEach((geometry) => geometry.dispose());
    merged.computeBoundingBox();
    return [key, merged];
  }));
}
