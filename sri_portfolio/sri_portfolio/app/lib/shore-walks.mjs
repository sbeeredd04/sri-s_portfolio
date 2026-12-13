import { CurvePath, LineCurve3, Vector3 } from "three";
import { fieldnotesEntryTurn, fieldnotesFootHeight, fieldnotesRoute, fieldnotesStudio } from "./fieldnotes-layout.mjs";
import { foundryQuayWalk } from "./foundry-quay-walk.mjs";
import { outThereBoardwalkLanding } from "./out-there-site.mjs";
import { worldPoint } from "./world-layout.mjs";

const garden = fieldnotesRoute;
const gardenFoot = (x, z) => [x, fieldnotesFootHeight(x, z), z];
const gardenWalk = [
  ...fieldnotesEntryTurn().map(({center}) => ({ local: gardenFoot(...center) })),
  { local: gardenFoot(0, garden.south) },
  { local: gardenFoot(-3.2, garden.south), stop: {
    id: "garden-terrace", label: "Beside the reading terrace", look: gardenFoot(-0.8, -2.2),
  } },
  { local: gardenFoot(garden.west, garden.south) },
  { local: gardenFoot(garden.west, garden.spurZ) },
  { local: gardenFoot(fieldnotesStudio.xWest - 0.28, garden.spurZ), stop: {
    id: "garden-studio-door", label: "The writing studio door", look: gardenFoot(-2.15, 2.8),
  } },
];

// Every bend is retained even when there is no visitor action at that point.
// Each LineCurve3 ends exactly on the next paving segment or ramp.
function buildWalk(district, waypoints) {
  const landing = outThereBoardwalkLanding(district);
  const curve = new CurvePath();
  let last = new Vector3(...landing.worldPosition);
  const stops = [];
  const up = new Vector3(0, 1, 0);
  const route = { sample: t => ({ position: curve.getPoint(t), normal: up }), stops, length: 0 };
  for (const { local, stop } of waypoints) {
    const foot = worldPoint(district, local);
    const leg = new LineCurve3(last, foot);
    curve.add(leg);
    route.length += leg.getLength();
    last = foot;
    if (stop) stops.push({
      id: stop.id, label: stop.label, group: "shore-walk", shoreWalk: route, shoreT: route.length,
      worldPosition: foot.toArray(), worldLook: worldPoint(district, stop.look).toArray(),
      up: up.toArray(), fov: 54, portraitFov: 68,
    });
  }
  for (const stop of stops) stop.shoreT /= route.length;
  return route;
}

export const shoreWalks = {
  projects: buildWalk("projects", foundryQuayWalk),
  future: buildWalk("future", gardenWalk),
};
