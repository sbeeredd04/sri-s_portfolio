import {paperMill, paperMakerView} from "./paper-maker-site.mjs";
import { dispatchLayout } from "./home-dispatch.mjs";
import { cove } from "./tidal-cove.mjs";
import {hallCenter, hallViews} from "./calibration-hall.mjs";
import {sceneryShop,sceneryViews} from "./scenery-paint-site.mjs";
import {quayRailLights} from "./cinema-quay.mjs";
import {surveyLodge, surveyLodgeView} from "./out-there-survey-lodge.mjs";
import ridgeView from "./out-there-ridge-view.json" with {type:"json"};
import {filmWing} from "./cinema-film-wing.mjs";
import boothOptics from "./cinema-booth-optics.json" with {type:"json"};
import { Vector3 } from "three";
import { homeRoomFixtures } from "./home-room-fixtures.mjs";
import { homeArrival, homeHarbor, homePromenade, homeSite } from "./home-site.mjs";
import { apartmentPoint, workspacePoint, studioFloorLampBulb, studioDeskBulb, summitPendantBulb } from "./studio-layout.mjs";
import { afterHoursArrival, raisedContentPoint } from "./authored-island-sites.mjs";

import { courtLamps } from "./court-layout.mjs";
import {
  cinemaGarden,
  cinemaOrigin,
  cinemaScreen,
  cinemaStrandBulbs,
  listeningHearth,
  listeningPendants,
} from "./entertainment-layout.mjs";

export const closeShadowProjection = { offset: 180, near: 3, far: 400 };

export const homeStreetLenses = [
  [-49, 5.823, 49.1], [-37, 6.375, 49.1], [-25, 6.4, 49.1],
  [-13, 6.4, 49.1], [-1, 6.4, 49.1], [12, 6.4, 49.1],
  [24, 6.4, 49.1], [36, 6.4, 49.1], [48, 6.253, 49.1],
];

// Same installed island, expressed in its Court frame, with authored y
// already included. The listening frame begins 43 metres farther south.
export const afterHoursThresholdLenses = [
  [-7, 3.712, 49.4], [3, 3.712, 51.8], [14.4, 3.712, 45.9],
];

export const isHomeInterior = (stop) => stop === "desk" || stop === "bookshelf" || stop === "roam:roof";

// Middle-floor bulbs use the rendered Workspace frame; other rooms export
// Home-region coordinates because they are part of the architectural shell.
export const homeWorkspacePracticals = [
  [studioFloorLampBulb, "#ffc181", 4.2, 6],
  [studioDeskBulb, "#ffdeb0", 1.2, 1.9, "lamp"],
  [summitPendantBulb, "#ffd6a6", 17, 9],
];

export const homeInteriorPracticals = [...homeWorkspacePracticals, ...homeRoomFixtures.map(
  ({ bulb, power, reach }) => [bulb, "#ffd6a6", power, reach, "region", "studio"],
)];

export const photoCounterWorklight = [
  homeSite.anchors.Home_PhotoCounterLamp, "#ffcb99", 4.6, 4, "worklight", "studio",
];

export const dispatchWorklights = dispatchLayout.worklights.map(([x,y,z],i) =>
  [[x,y-(i ? .36 : 0),z], "#fff1d2", i ? 1.1 : 4.0, 5.0, "worklight", "studio"]);

export function homeStreetPracticals(stop) {
  const cameraX = (stop === "harbor" ? homeHarbor : homePromenade).position[0];
  const lenses = stop === "arrival"
    ? [1, 3, 5, 7].map((index) => homeStreetLenses[index])
    : homeStreetLenses.slice()
        .sort((a, b) => Math.abs(a[0] - cameraX) - Math.abs(b[0] - cameraX))
        .slice(0, 4);
  return lenses.map((position) => [position, "#ffd19b", 33, 12, "exterior", "studio"]);
}

export function afterHoursThresholdPracticals(stop) {
  const lenses = stop === "cinema"
    ? afterHoursThresholdLenses.slice(1)
    : afterHoursThresholdLenses.slice(0, 2);
  return lenses.map((position) => [position, "#ffbd7d", 8, 7, "exterior", "court"]);
}

const offsetPoint = (origin, point) => origin.map((value, i) => value + point[i]);
const entertainmentLamp = (position, color, power, reach) =>
  [position, color, power, reach, "", "entertainment"];

// Resting center of the 0.38 m paper globe, 0.93 m below its ceiling mount.
const pendantLamp = (index, power, reach) =>
  entertainmentLamp(offsetPoint(listeningPendants[index], [0, -0.93, 0]), "#ffd2a3", power, reach);
const strandLamp = (index, power, reach) => entertainmentLamp(
  offsetPoint(cinemaOrigin, cinemaStrandBulbs(cinemaGarden.strands[index])[5]),
  "#ffd09a", power, reach,
);

function shopFixturePoint(x,y,z) {
  return raisedContentPoint("entertainment", [sceneryShop.position[0]-z,y,sceneryShop.position[2]+x]);
}
export const printBenchLightTarget = shopFixturePoint(.1,1.33,-.45);

export function afterHoursPracticals(world, stop) {
  if(world==="court" && (stop==="arrival" || stop==="quay-edge" || stop==="roam:cinema-quay"))return [
    ...(stop==="quay-edge"?[3,4,5,6]:[2,3,4,5]).map(i=>[quayRailLights[i],"#ffd39c",6.8,5.8,"exterior","court"]),
    pendantLamp(1,28,10),strandLamp(0,22,10),
  ];
  if (world === "court") return [
    ...courtLamps.map((position) => [position, "#f6dfbd", 92, 24]),
    pendantLamp(0, 42, 14),
    strandLamp(0, 22, 10),
  ];
  const thresholds = afterHoursThresholdPracticals(stop);
  if (sceneryViews[stop]) {
    const fixture = (x,y,z,power,color) => [shopFixturePoint(x,y,z),color,power,7,"worklight","entertainment"];
    return [fixture(-1.332,2.35,.43,7.3,"#ffe5c9"),fixture(-.31,2.20,-3.83,5.2,"#ffdfae"),
      fixture(-4.24,2.16,-.27,.72,"#ff72c0"),...thresholds];
  }
  if (stop === "ticket-cart") {
    const { position, yaw } = cinemaGarden.cart;
    // The opal strip sits 0.647 m forward of the carriage centre under its roof.
    const diffuser = offsetPoint(cinemaOrigin, offsetPoint(position,
      [Math.sin(yaw) * .647, 2.096, Math.cos(yaw) * .647]));
    return [entertainmentLamp(diffuser, "#ffe9cc", .94, 3.4),
      strandLamp(0, 18, 9), strandLamp(1, 18, 9), ...thresholds];
  }
  if (stop === "winding-room") {
    const [left,right,rear,front]=filmWing.main;
    const ceiling=filmWing.grounds[2], [x,y,z]=filmWing.inspectionTable;
    // The middle storey recedes 5 cm. Both emitters sit below its opal diffusers.
    const center=(left+.05+.69+right-.004-.61)/2;
    return [
      entertainmentLamp(offsetPoint(cinemaOrigin,[center,ceiling-.42,rear+.0095+1.15]),"#ffdcac",4.8,4.5),
      entertainmentLamp(offsetPoint(cinemaOrigin,[center,ceiling-.42,front-.05-1.20]),"#ffdbaf",6.4,5),
      entertainmentLamp(offsetPoint(cinemaOrigin,[x,y+1.18,z+.02]),"#ffe6bf",.23,1.5),
      ...thresholds,
    ];
  }
  if (stop === "cinema") return [
    strandLamp(0, 18, 9),
    strandLamp(1, 18, 9),
    // Screen bounce starts just in front of the screen, facing the seats.
    entertainmentLamp(offsetPoint(cinemaOrigin, offsetPoint(cinemaScreen, [0, 0, 0.28])), "#c8d2ea", 4, 7),
    entertainmentLamp(offsetPoint(cinemaOrigin,boothOptics.lamp),"#ffd095",7.6,3.6),
    ...thresholds,
  ];
  return [
    pendantLamp(0, 12, 8),
    pendantLamp(1, 10, 8),
    pendantLamp(2, 14, 8),
    entertainmentLamp(offsetPoint(listeningHearth.position, listeningHearth.flame), "#ff9f61", 9, 6),
    ...thresholds,
  ];
}

export function practicalLocalPosition(world, lampWorld, item) {
  if (["exterior", "region", "worklight"].includes(item[4])) return item[0];
  if (world === "studio") return workspacePoint(item[0]);
  return raisedContentPoint(lampWorld, item[0]);
}

const summitBase = homeSite.anchors.Summit_EntryAnchor[1];
const homeBounds = {
  arrival: { min: [-54.1, 1.95, -29.1], max: [53.1, summitBase + 14.9, 69], focus: homeArrival.target },
  promenade: { min: [-54.1, 1.95, 0.55], max: [53.1, homeSite.waterfrontRoofHeight + .1, 51], focus: homePromenade.target },
  harbor: { min: [-13, -1, 39], max: [25, 7.1, 73], focus: homeHarbor.target },
};
const cinemaRoof = raisedContentPoint("entertainment",offsetPoint(cinemaOrigin,[0,11.76,filmWing.main[2]-.15]));
const afterHoursBounds = {
  court: {
    arrival: { min: [-42, 2.6, -15], max: [28, cinemaRoof[1]+.1, 60.5], focus: afterHoursArrival.target },
    courts: { min: [-25, 2.6, -15], max: [28, 9, 22], focus: [0, 4, 0] },
  },
  entertainment: { min: [-9, 2.6, cinemaRoof[2]], max: [17, cinemaRoof[1]+.1, 11], focus: [2, 5, 1] },
};

export function lightingShadowSubject(world, stop) {
  if(world==="trail"){
    if(stop==="island-overview")return {min:[-49,-1,-49],max:[65,62,61],focus:[6,19,5]};
    if(stop==="granite-ridge"){
      const [x,y,z]=ridgeView.target;
      return {min:[x-12,y-8,z-12],max:[x+12,y+16,z+12],focus:ridgeView.target};
    }
    if(stop==="fern-press"){
      // Fit the shadow receiver to the occupied room and the bank seen beyond the sash.
      // Upstream branches that shadow this room still lie inside the sun's depth range.
      const [x,y,z]=surveyLodge.position;
      return {min:[x-6,y-1,z-7],max:[x+7,y+8,z+7],focus:surveyLodgeView.target};
    }
    if(["arrival","survey-lodge","meet-ranger","redwood-grove","redwood-roots","redwood-bough","roam:redwood-grove","roam:survey-lodge","roam:fern-press","roam:meet-ranger","roam:arrival"].includes(stop)){
      const [x,y,z]=surveyLodge.position;
      return {min:[x-13,y-1.5,z-12],max:[x+18,y+23,z+14],focus:surveyLodgeView.target};
    }
  }
  if (world === "projects" && Object.hasOwn(hallViews,stop)) {
    const [x,y,z]=hallCenter;
    return {min:[x-13,y-.1,z-18],max:[x+10,y+12.5,z+18],focus:[x,y+4,z]};
  }
  if (world === "future" && ["paper-mill","meet-papermaker"].includes(stop)) {
    const [x,y,z] = paperMill.position;
    return {min:[x-2.5,y-.4,z-2],max:[x+1.5,y+3.6,z+2],focus:paperMakerView.target};
  }
  if (world === "studio") {
    if (stop === "dispatch") return {
      min:[-.5,1.12,53], max:[8.5,9.5,68.5], focus:[3,3.1,60.3]
    };
    if (stop === "roam:roof") return {
      min: [-14, summitBase-.1, -29], max: [10, summitBase+16.1, -8.3],
      focus: [-2, summitBase+5, -20],
    };
    if (isHomeInterior(stop)) {
      return {
        min: [-13.5, summitBase + 3.55, -28.35],
        max: [5.5, summitBase + 6.8, -18.9],
        focus: apartmentPoint([0, 1.25, 0]),
      };
    }
    return homeBounds[stop === "overview" ? "arrival" : stop] ?? homeBounds.promenade;
  }
  if (world === "court" && ["tidal-cove","cove-kayak"].includes(stop)) return {
    min:[-44,-.24,27.8], max:[-25,4.2,40], focus:cove.kayak,
  };
  if (world === "court") return stop === "arrival" ? afterHoursBounds.court.arrival : afterHoursBounds.court.courts;
  if (world === "entertainment" && sceneryViews[stop]) return {
    min:[12,2.7,-7], max:[23,7.2,2.3], focus:[18.1,4.45,-.6],
  };
  if (world === "entertainment") return afterHoursBounds.entertainment;
  return null;
}

export function shadowFit(subject, direction) {
  // Match Three's orthographic shadow camera with +Y up. Fit the subject's
  // eight actual bounds corners in light space around the existing stop focus.
  const sun = new Vector3(...direction).normalize();
  const right = new Vector3(0, 1, 0).cross(sun);
  // At zenith lookAt has no unique roll. Fit a square around the
  // horizontal radius so Three's fallback basis cannot clip the subject.
  const zenith = right.lengthSq() < 1e-8;
  if (zenith) right.set(1, 0, 0);
  right.normalize();
  const up = new Vector3().crossVectors(sun, right).normalize();
  const point = new Vector3();
  const focus = new Vector3(...subject.focus);
  let width = 0;
  let height = 0;
  for (const x of [subject.min[0], subject.max[0]])
    for (const y of [subject.min[1], subject.max[1]])
      for (const z of [subject.min[2], subject.max[2]]) {
        point.set(x, y, z).sub(focus);
        const horizontal = point.dot(right);
        const vertical = point.dot(up);
        const radius = zenith ? Math.hypot(horizontal, vertical) : 0;
        width = Math.max(width, Math.abs(horizontal), radius);
        height = Math.max(height, Math.abs(vertical), radius);
      }
  return { focus: subject.focus, width: Math.ceil(width + 2), height: Math.ceil(height + 2) };
}
