import { outThereWalks } from "./out-there-walk-runtime.mjs";
import fixtures from "./survey-lodge-lighting.json" with {type:"json"};

export const surveyLodge = {
  position: fixtures.position,
  yaw: fixtures.yawDegrees * Math.PI / 180,
};
function lodgePoint([x,y,z]) {
  const [ox,oy,oz] = surveyLodge.position;
  const c = Math.cos(surveyLodge.yaw), s = Math.sin(surveyLodge.yaw);
  return [ox+x*c+z*s, oy+y, oz-x*s+z*c];
}
export const surveyLodgePractical = [
  lodgePoint(fixtures.porch.bulb), "#ffd19b", 8, 5, "worklight", "trail",
];
export const surveyCounterLight = [
  lodgePoint(fixtures.counter.bulb), "#ffe3b6", 4.7, 3.2, "worklight", "trail",
];
export const surveyCounterTarget = lodgePoint(fixtures.counter.target);
// Both boots in the kneeling pose rest on the bank beside the sword fern.
const fieldworkerFeet = [6.97197, 3.77489, 41.80928];
const fernCrown = [7.71, 3.79523, 41.33];
export const surveyFieldworker = {
  feet: fieldworkerFeet, specimen: fernCrown,
  facing: Math.atan2(fernCrown[0]-fieldworkerFeet[0], fernCrown[2]-fieldworkerFeet[2]),
};
// This visitor remains on the decoded centreline. The press and both hands
// share the frame without making the main walking trail a queue.
const publicTrail = outThereWalks.find(route => route.id === "ENTRY__J1");
function onTrail(z) {
  const p = publicTrail.points.reduce((a,b) => Math.abs(a[2]-z)<Math.abs(b[2]-z) ? a : b);
  return [p[0],p[1]+1.68,p[2]];
}
export const surveyLodgeView = {
  position: onTrail(36.20), target: [4.38,6.77,40.53], fov: 59,
  portrait: { position: onTrail(35.65), target: [4.60,6.29,39.78], fov: 94 },
};

const pressEye = lodgePoint([-.60, 1.68, 1.46]);
export const surveyPressView = {
  position: pressEye, target: lodgePoint([.59, 1.36, .51]), fov: 61,
  portrait: {position: pressEye, target: lodgePoint([.56, 1.36, .60]), fov: 94},
};

// The drying rack and the press share one draw call. Only the raised
// mechanism and the bed accept a press action, in the exported lodge frame.
export function isSurveyPressHit(mesh, {x, y, z}) {
  if (mesh === "Lodge_PressHandle" || mesh === "Lodge_FernProof") return true;
  return mesh === "Lodge_PressAndDryingRack" &&
    x >= -.06 && x <= 1.25 && y >= .99 && y <= 1.56 && z >= .06 && z <= .73;
}

// The inked relief meets the sheet at the end of the measured hinge stroke.
// Transfer the impression under pressure and uncover it on return.
export function setSurveyPress(lever, sheet, pulled, phase) {
  function ease(n) {
    const t = Math.max(0,Math.min(1,n));
    return t*t*(3-2*t);
  }
  const travel = pulled ? ease(phase/.43)-ease((phase-.55)/.45) : 0;
  lever.rotation.x = lever.userData.strokeRadians * travel;
  sheet.visible = pulled && phase >= .50;
}
