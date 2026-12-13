// Cable stations and supports use the same surveyed Home frame as the GLBs.
import { CatmullRomCurve3, Euler, MathUtils, Quaternion, Vector3 } from "three";
import { gondolaEye, gondolaShoe } from "./bay-craft-source.mjs";
import { homeSite } from "./home-site.mjs";
import { worldPoint, WORLD_RADIUS } from "./world-layout.mjs";

const station = (name, height) => {
  const [x, ground, z] = homeSite.anchors[name];
  const point = worldPoint("studio", [x, ground + height, z]);
  point.y -= WORLD_RADIUS;
  return { name, point, ground, height };
};
const hillTop = station("Home_HillLineTop", 6.2);
const summitSupports = [
  station("Home_SummitLineLower", 5.5),
  station("Home_CableWestSupport", 10),
  station("Home_CableHillSupport", 17),
  station("Home_CableNorthWestSupport", 20),
  station("Home_CableNorthEastSupport", 17),
  station("Home_SummitLineUpper", 6.2),
];
export const homeCableSupports = [hillTop, ...summitSupports];
const curve = (points) => new CatmullRomCurve3(points, false, "centripetal");
const hill = curve([
  new Vector3(-112.03, 22.4, -35.79),
  new Vector3(-87, 28, -61),
  new Vector3(-58, 32, -88),
  hillTop.point,
]);
// The upper run goes behind the building. A diagonal from the west pylon to
// the east station would pass straight through the inhabited summit room.
const summit = curve(summitSupports.map(({ point }) => point));
export const homeCableLanes = [
  { line: hill, offset: -.87, period: 76, phase: .1 },
  { line: hill, offset: .87, period: 76, phase: .57 },
  // At rest the passenger sees the exchange lantern above the waterfront roofs.
  { line: summit, offset: 0, period: 82, phase: .188 },
];

export const summitLaneIndex = homeCableLanes.findIndex(lane => lane.line === summit);
const shoe = new Vector3(...gondolaShoe);
const shoeWireDistance = .045 + .026;
// Set the gaze between the cable exchange door and its rooftop lantern.
const exchangeFacade = worldPoint("studio", homeSite.anchors.Rowhouse_13_EntryAnchor)
  .lerp(worldPoint("studio", homeSite.anchors.Home_ExchangeLanternAnchor), .57);
const passenger = new Vector3(...gondolaEye);

export function newCablePose() {
  return { position: new Vector3(), rotation: new Quaternion(), euler: new Euler(),
    harborDoors: 0, summitDoors: 0, cable: new Vector3(), tangent: new Vector3(), across: new Vector3(), up: new Vector3(), pivot: new Vector3() };
}

export function sampleCableCar(index, time, wind, pose) {
  const { line, offset, period, phase } = homeCableLanes[index];
  const leg = (time / period + phase) % 1;
  const u = leg < .5 ? MathUtils.smoothstep(leg,.03,.47) : 1 - MathUtils.smoothstep(leg,.53,.97);
  // Both leaves stay latched until the car comes completely to rest.
  const opening=(near)=>1-MathUtils.smoothstep(near,.011,.027);
  pose.harborDoors=index===summitLaneIndex?opening(Math.min(leg,1-leg)):0;
  pose.summitDoors=index===summitLaneIndex?opening(Math.abs(leg-.5)):0;
  line.getPointAt(u,pose.cable);
  line.getTangentAt(u,pose.tangent);
  pose.across.set(pose.tangent.z,0,-pose.tangent.x).normalize();
  pose.cable.addScaledVector(pose.across,offset);
  pose.up.crossVectors(pose.tangent,pose.across).normalize();
  const awayFromDock=MathUtils.smoothstep(Math.min(leg,1-leg,Math.abs(leg-.5)),.03,.078);
  pose.euler.set(0,Math.atan2(pose.tangent.x,pose.tangent.z),Math.sin(time*.87+index)*Math.min(.034,wind*.003)*awayFromDock);
  pose.rotation.setFromEuler(pose.euler);
  // Rotate about the running shoe so wind cannot pull it sideways off the wire.
  pose.pivot.copy(shoe).applyQuaternion(pose.rotation);
  pose.position.copy(pose.cable).addScaledVector(pose.up,-shoeWireDistance).sub(pose.pivot);
  return pose;
}

export function cableWindowView(pose, windowView, position, target) {
  if(windowView==="car"){
    position.set(-2.32,1.99,3.43).applyQuaternion(pose.rotation).add(pose.position);
    target.set(0,1.15,0).applyQuaternion(pose.rotation).add(pose.position);
    position.y+=WORLD_RADIUS;target.y+=WORLD_RADIUS;
    return;
  }
  position.copy(passenger).applyQuaternion(pose.rotation).add(pose.position);
  position.y += WORLD_RADIUS;
  if (windowView === "line") {
    target.set(-.30,-.07,1).applyQuaternion(pose.rotation);
  } else {
    target.copy(exchangeFacade).sub(position).normalize();
    // Keep the skyline in the glazing throughout both switchbacks.
    target.y = MathUtils.clamp(target.y,-.24,.22);
  }
  target.normalize().multiplyScalar(6).add(position);
}
