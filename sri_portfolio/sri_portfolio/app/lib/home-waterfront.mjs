import { homeSite } from "./home-site.mjs";
import { regions, worldPoint } from "./world-layout.mjs";

const dock = homeSite.walks.find(({ name }) => name === "Home_DockApproach");
const promenade = homeSite.walks.find(({ name }) => name === "Home_HarborPromenade");
const dockFoot = dock.points.at(-2);
const [dockX, dockY, dockZ] = dockFoot;
const [doorX, sillY, doorZ] = homeSite.anchors.Rowhouse_05_EntryAnchor;
const [, promenadeY, promenadeZ] = promenade.points[0];
const eye = 1.68;
// The waterside lane clears the two pedestrians who walk along the shop side.
const laneZ = promenadeZ + promenade.width / 2 - 1.3;
const workshopWindow = [doorX - 3.96, sillY + 1.15, doorZ + 0.34];
const workshopStreet = [workshopWindow[0], sillY + 0.5, workshopWindow[2]];
const [berthX, berthY, berthZ] = homeSite.anchors.Home_FerryBerth;
// Look across the waiting canopy from the east side of the landing.
// The camera starts within the clear route between the gangway rails.
const wharfEye = [berthX + 1, berthY + 0.012 + eye, berthZ + 0.5];
const up = regions.find(({ id }) => id === "studio").normal.toArray();

// Both pedestrians use the public promenade east of the workshop approach.
export const homePedestrians = {
  centerX: 18, rangeX: 13, rangeZ: 0.38, ground: 2.613,
  lanes: [43.5, 45.1],
};

export const homeDockArrival = {
  position: wharfEye,
  target: [dockX - 2.55, dockY + 0.92, dockZ],
  fov: 59,
  portrait: {
    position: wharfEye,
    target: [dockX - 3.65, dockY - .70, dockZ],
    fov: 72,
  },
};

// Stand on the level pier just seaward of its stairs. From this diagonal the
// deep terrace eaves leave the roof studio, both loggias and the door visible.
const quayEye = [berthX - 1.48, berthY + eye, berthZ - 12.96];
const [entryX, entryY, entryZ] = homeSite.anchors.Rowhouse_07_EntryAnchor;
export const quayStudioView = {
  position: quayEye,
  target: [entryX - 5.9, entryY + 3.98, entryZ - .12],
  fov: 36,
  portrait: {
    position: quayEye,
    target: [entryX - 3.01, entryY + 4.68, entryZ - .12],
    fov: 62,
  },
};

// CameraRig lifts both world-space points by the standing eye height.
function stage(label, foot, target) {
  return {
    group: "workshop",
    label,
    point: [foot[0], foot[2]],
    worldPosition: worldPoint("studio", foot).toArray(),
    worldLook: worldPoint("studio", [target[0], target[1] - eye, target[2]]).toArray(),
    up,
  };
}

export const homeWorkshopWalk = [
  stage("The harbor landing", dockFoot, workshopStreet),
  stage("The waterfront promenade", [dockX, promenadeY, laneZ], workshopStreet),
  stage("The workshop window", [doorX, promenadeY, laneZ], workshopWindow),
  {
    // Across the sidewalk from the bay, the glazing clears the table and lamp.
    // The door remains visible beside them as the visitor goes inside.
    ...stage("Outside the workshop",
      [doorX - 5.616, promenadeY, promenadeZ - 2.7],
      [doorX - 2.296, sillY + .92, doorZ - .87]),
    fov: 45,
    portraitFov: 74,
  },
];
