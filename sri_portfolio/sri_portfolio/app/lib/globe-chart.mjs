import {Vector3} from "three";
import {WORLD_RADIUS} from "./world-layout.mjs";

// The navigation globe and the metre-scale walking chart share the north pole.
// Arc length on a meridian equals distance on the source chart.
export const globeRadius = 157;
export const globeCenter = new Vector3(0, WORLD_RADIUS-globeRadius, 0);
export const globeFov = 38;

export function globePoint(point, result = new Vector3()) {
  const distance = Math.hypot(point.x,point.z);
  const angle = distance/globeRadius;
  const radius = globeRadius + point.y-WORLD_RADIUS;
  const horizontal = distance > 1e-6 ? radius*Math.sin(angle)/distance : radius/globeRadius;
  return result.set(point.x*horizontal,globeCenter.y+radius*Math.cos(angle),point.z*horizontal);
}

export function globeFrame(width,height,introBottom) {
  const stacked = width < 900 && height > width*.91;
  const left = stacked ? 12 : Math.min(width*.42,430), right = width-(stacked?12:28);
  const top = stacked ? Math.max(85,introBottom+29) : height<540?55:113;
  const bottom = height-(height<540?79:stacked?135:120);
  const radius = Math.max(32,Math.min(right-left,bottom-top)*.445);
  const focal = height/(2*Math.tan(globeFov*Math.PI/360));
  // Allow for the buildings and forest above sea level along the limb.
  const distance = Math.hypot(1, focal/radius)*(globeRadius+11);
  return {distance,offsetX:width/2-(left+right)/2, offsetY:height/2-(top+bottom)/2};
}

export const globeProjectionGLSL = `
vec3 stationGlobeNormal(vec3 p) {
  float d=length(p.xz);
  float a=d/${globeRadius.toFixed(1)};
  return vec3(p.x*sin(a)/max(d,.00001),cos(a),p.z*sin(a)/max(d,.00001));
}
vec3 stationGlobePoint(vec3 p) {
  return vec3(0.,${globeCenter.y.toFixed(1)},0.)+
    stationGlobeNormal(p)*(${globeRadius.toFixed(1)}+p.y-${WORLD_RADIUS.toFixed(1)});
}
`;
