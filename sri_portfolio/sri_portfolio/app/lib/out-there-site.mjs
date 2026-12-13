import switchback from "./out-there-ridge-view.json" with {type:"json"};
import graniteSites from "./out-there-granite-sites.json" with {type:"json"};
import { woodlandViews } from "./out-there-fieldworks.mjs";
import { overlookPaths } from "./out-there-overlook.mjs";
import jettyPath from "./out-there-jetty-path.json" with {type:"json"};
import { surveyLodgeView, surveyPressView } from "./out-there-survey-lodge.mjs";
import { outThereWalks } from "./out-there-walk-runtime.mjs";
import { pathPose, walkingRoutes } from "./world-paths.mjs";
import { worldPoint } from "./world-layout.mjs";
import { fieldCameraView, outTherePhotoViews } from "./out-there-photo.mjs";
import { outThereViews, outThereNode } from "./out-there-p11.mjs";
// Asset revision is independent of the retained, separately audited walk graph.
export const outThereLiveSource = "/models/islands/out-there-original.glb?v=6ae28acc28016230";

// One metre frame for the actual portfolio region, camp, cameras and paths.
export const outThereCamp = {
  x: 32,
  y: 4.34,
  z: 34,
  radius: 3.766,
  bottom: 3.68,
};
// Both frames start on the ENTRY trail tread, looking across the inhabited
// shoreline toward the fall and summit pavilion.
const landing = outThereWalks.find(route => route.id === "ENTRY__J1").points[7];
const landingEye = [landing[0], landing[1] + 1.68, landing[2]];
const summitApproach = [-.8, 9.2, 23];
export const outThereArrival = {
  position: landingEye, target: summitApproach, fov: 67,
  portrait: { position: landingEye, target: summitApproach, fov: 79 },
};
export const outThereOverview = {
  position: [-45, 65, 135],
  target: [5, 14, 10],
  fov: 42,
  portrait: { position: [-42, 110, 198], target: [14, 15, 10], fov: 76 },
};
// Generated alongside the outcrop from its public tread and upper fracture.
export const ridgeView=switchback;
const boardwalkRoute = walkingRoutes.find(({ from, to }) => from === "trail" && to === "future");
const fork = pathPose(boardwalkRoute, 0.20);
function boardwalkEye(t,offset=0) {
  const { position, normal } = pathPose(boardwalkRoute, t, offset, .086);
  return position.sub(worldPoint("trail", [0,0,0])).addScaledVector(normal, 1.68).toArray();
}
export const nurseLogView = {
  position: boardwalkEye(.115), target: [-5.04,5.83,46.34], fov: 49,
  portrait: {position: boardwalkEye(.060), target: [-5.14,6.12,46.20], fov: 67},
};
// View the nearest exposed shelf from the actual Fieldnotes boardwalk deck.
const graniteEye=boardwalkEye(.257,-.70);
const granite=graniteSites.reduce((near,s)=>
  Math.hypot(s.x-graniteEye[0],s.z-graniteEye[2]) <
  Math.hypot(near.x-graniteEye[0],near.z-graniteEye[2]) ? s : near);
const graniteTarget=[granite.x-3.2,granite.high+1.05,granite.z-1.3];
export const graniteShoreView={
  position:graniteEye,target:graniteTarget,fov:56,
  portrait:{position:boardwalkEye(.271,-.68),target:graniteTarget,fov:66},
};
const boardwalkTarget = fork.position.clone().sub(worldPoint("trail", [0, 0, 0]))
  .addScaledVector(fork.right, 4).addScaledVector(fork.forward, 5);
const boardwalkCamera = (distance, height) => boardwalkTarget.clone()
  .addScaledVector(fork.right, distance * 0.45)
  .addScaledVector(fork.forward, distance)
  .addScaledVector(fork.normal, height)
  .toArray();
export const outThereBoardwalk = {
  position: boardwalkCamera(16, 4.7),
  target: boardwalkTarget.toArray(),
  fov: 52,
  portrait: {
    position: boardwalkCamera(24, 7.0),
    target: boardwalkTarget.toArray(),
    fov: 62,
  },
};


// Spawn on a floor. A scenic lens may be above the canopy or inside the camera.
function standingEntrance(view, target = view.target) {
  const [x,y,z] = view.position;
  return {point:[x,y-1.68,z], target};
}
const campApproach = outThereWalks.find(route => route.id === "CAMP__T1").points;
const publicLanding = outThereWalks[0].points;
const lakeshore = standingEntrance(outTherePhotoViews["photo-wide"]);
// From the western tread the cascade sits between the redwoods. Both lenses
// keep the same standing eye, with the skiff on the near shore to the left.
const lakeTread=outThereWalks.find(route=>route.id==="L2__BRIDGE").points[75];
const lakeEye=[lakeTread[0],lakeTread[1]+1.68,lakeTread[2]];
const lakeView={
  position:lakeEye,target:[-4.5,11.8,8],fov:49,
  portrait:{position:lakeEye,target:[-4,9,8],fov:83},
};
export const trailWalkEntrances = {
  ...Object.fromEntries(Object.entries(woodlandViews).map(([id,view]) => {
    const target = id === "field-jetty" ? jettyPath.points[1] :
      id === "stone-overlook" ? overlookPaths[0][0] : view.target;
    return [id, standingEntrance(view,target)];
  })),
  trailhead: {point:publicLanding[0], target:publicLanding[1]},
  overlook: {point:outThereNode("DOOR"), target:outThereNode("STAIR_TOP")},
  camp: {point:campApproach[0], target:campApproach[1]},
  lake: standingEntrance(lakeView),
  "photo-wide": lakeshore,
  "photo-detail": standingEntrance(outTherePhotoViews["photo-detail"]),
  "plate-wide": lakeshore,
  "plate-detail": standingEntrance(outTherePhotoViews["photo-detail"]),
  "field-camera": standingEntrance(fieldCameraView),
  "survey-lodge": standingEntrance(surveyLodgeView),
  "fern-press": standingEntrance(surveyPressView),
  "granite-ridge": standingEntrance(ridgeView),
  "granite-shore": standingEntrance(graniteShoreView),
  "nurse-log": standingEntrance(nurseLogView),
  boardwalk: standingEntrance({position:boardwalkEye(.20), target:boardwalkEye(.22)}),
};

export function outThereStop(id) {
  if (Object.hasOwn(woodlandViews,id)) return woodlandViews[id];
  if (id === "survey-lodge") return surveyLodgeView;
  if (id === "fern-press") return surveyPressView;
  if (Object.hasOwn(outTherePhotoViews, id)) return outTherePhotoViews[id];
  if (id === "field-camera") return fieldCameraView;
  if (id === "boardwalk") return outThereBoardwalk;
  if (id === "granite-ridge") return ridgeView;
  if (id === "granite-shore") return graniteShoreView;
  if (id === "arrival") return outThereArrival;
  if (id === "nurse-log") return nurseLogView;
  if (id === "island-overview") return outThereOverview;
  if (id === "trailhead")
    return {
      ...outThereViews.trail,
      portrait: { ...outThereViews.trail, fov: 62 },
    };
  if (id === "lake") return lakeView;
  if (id === "overlook")
    return {
      ...outThereViews.lookout,
      portrait: { position: [1.3, 24.2, -1], target: [25, 9, 113], fov: 68 },
    };
  if (id === "camp")
    return {
      position: [25, 8.6, 41],
      target: [32, 5.25, 34],
      fov: 49,
      portrait: { position: [23, 9, 44], target: [32, 5.25, 34], fov: 66 },
    };
  return null;
}
export const outThereStreet = [
  ["At the trailhead", "ENTRY", "J1"],
  ["Under the redwoods", "J1", "T1"],
  ["The lakeside turn", "T1", "J1"],
].map(([label, at, aim]) => {
  const p = outThereNode(at),
    t = outThereNode(aim);
  return {
    label,
    point: [p[0], p[2]],
    height: p[1],
    look: [t[0], t[2]],
    lookHeight: t[1],
  };
});


export const outThereBoardwalkSteps = walkingRoutes.filter(({ from }) => from === "trail")
  .flatMap((route) => {
    const toFoundry = route.to === "projects";
    // The last full-width timber tread sits half a metre before the
    // surveyed seam with Foundry limestone or the Fieldnotes garden loop.
    const landingT = 1 - 0.5 / route.length;
    const stops = toFoundry
      ? [[0.025, "The timber fork"], [0.28, "Along the shore"], [0.57, "Across the channel"], [landingT, "The Foundry landing"]]
      : [[0.21, "The timber fork"], [0.43, "Beyond the redwoods"], [0.69, "Across to Fieldnotes"], [landingT, "The Fieldnotes landing"]];
    return stops.map(([t, label], index) => {
      const pose = pathPose(route, t);
      const atLanding = index === stops.length - 1;
      const ahead = atLanding
        ? worldPoint(route.to, toFoundry ? [-39, 1.85, -25] : [-0.4, -0.2, 1.2])
        : pathPose(route, t + 0.025).position;
      return {
        label,
        group: route.to,
        boardwalkDestination: route.to,
        atLanding,
        crossing: route,
        crossingT: t,
        ...(atLanding && !toFoundry ? { fov: 53, portraitFov: 66 } : {}),
        point: [pose.position.x, pose.position.z],
        worldPosition: pose.position.toArray(),
        worldLook: ahead.toArray(),
        up: pose.normal.toArray(),
      };
    });
  });

export const outThereBoardwalkLanding = (destination) =>
  outThereBoardwalkSteps.findLast(step => step.boardwalkDestination === destination);
