import { homeSite } from "./home-site.mjs";
import { homeCableLanes } from "./home-cables.mjs";
import layout from "./home-winding-layout.json" with { type:"json" };

const tread=homeSite.walks.find(w=>w.name==="Home_SummitTrail").points[103];
const position=[tread[0],tread[1]+1.68,tread[2]];
export const windingHouseView={
  position, target:[-23.2,34.0,-14.3],fov:70,
  portrait:{position,target:[-23.3,35.25,-14.4],fov:82},
};

// The work cage completes its out-and-back during one return cycle of the
// hill line. Its wheel angle follows rope travel at the actual grooved radius.
export function windingDrive(time) {
  const line=homeCableLanes[0];
  const phase=(time/line.period+line.phase)%1;
  const slope=phase<.5 ? phase*2 : (1-phase)*2;
  const t=Math.min(1,Math.max(0,(slope-.10)/.80));
  return t*t*(3-2*t);
}
export function setWindingDrive(parts,fraction) {
  const lift=parts.cage,weight=parts.weight,axle=parts.wheel;
  if (!lift||!weight||!axle) return;
  const rise=layout.counterweightTravel*fraction;
  lift.parent.position.y=layout.lowerLanding-.14+rise;
  weight.parent.position.y=layout.upperLanding+1-rise;
  axle.parent.rotation.z=-rise/layout.radius;
  lift.morphTargetInfluences[0]=fraction;
  weight.morphTargetInfluences[0]=fraction;
}
