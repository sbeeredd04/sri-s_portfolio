import site from "./scenery-loft.json" with {type:"json"};
import {legacyContentLift} from "./authored-island-sites.mjs";

export const sceneryLoft=site;
export const loftDoor=[site.doorX,site.floor,site.plan[3]];
export const loftQuay=[site.doorX,2.82,site.quayJoin];
const cloth=site.cloth;
function view(offset,z,aim,fov){
  const t=(z-loftDoor[2])/(loftQuay[2]-loftDoor[2]);
  const eye=loftDoor[1]+(loftQuay[1]-loftDoor[1])*t+1.68;
  return {position:[site.terrace.turnX+offset,eye-legacyContentLift.court,z],
    target:[cloth.centerX,aim-legacyContentLift.court,cloth.z],fov};
}
export const loftView={
  ...view(.26,51.54,7.62,77),
  portrait:view(.10,51.62,8.66,83),
};

export function setBackdropHeight(parts, lift){
  parts.drop.position.y=parts.restY+lift;
  const free=site.sheaveY-(cloth.bottom+cloth.height+.07);
  parts.lines.scale.y=(free-lift)/free;
}
