import { MathUtils, Vector3 } from "three";
import { rowingPoint, rowingStairs } from "./after-hours-rowing.mjs";
import { worldPoint } from "./world-layout.mjs";

const points = rowingStairs.map(([x,y,z]) => worldPoint("court", rowingPoint(x,y+1.68,z)));
const distances = [0];
for (let i=1; i<points.length; i++)
  distances.push(distances[i-1]+points[i].distanceTo(points[i-1]));
const total = distances.at(-1);

function positionAlong(metres, out) {
  const at = MathUtils.clamp(metres,0,total);
  const i = Math.max(1, distances.findIndex(value => value >= at));
  return out.lerpVectors(points[i-1], points[i], (at-distances[i-1])/(distances[i]-distances[i-1]));
}

export function beginRowingWalk(from, to, fromTarget, target, descend) {
  let start = 0, best = Infinity;
  const delta = new Vector3(), offset = new Vector3(), projected = new Vector3();
  for (let i=1; i<points.length; i++) {
    delta.subVectors(points[i],points[i-1]);
    const t = MathUtils.clamp(offset.subVectors(from,points[i-1]).dot(delta)/delta.lengthSq(),0,1);
    projected.copy(points[i-1]).addScaledVector(delta,t);
    if (projected.distanceToSquared(from) < best) {
      best=projected.distanceToSquared(from);
      start=MathUtils.lerp(distances[i-1],distances[i],t);
    }
  }
  const end = descend ? total : 0;
  return { start, end, from, to, fromTarget, target, duration:Math.max(.6,Math.abs(end-start)/3.0) };
}

export function sampleRowingWalk(walk, t, position, target) {
  const dir = Math.sign(walk.end-walk.start);
  const at = MathUtils.lerp(walk.start,walk.end,t);
  const travelled = Math.abs(at-walk.start), remaining = Math.abs(walk.end-at);
  positionAlong(at,position);
  positionAlong(at+dir*1.10,target);
  target.y -= .13;
  const entry = MathUtils.smoothstep(travelled,0,1.05), exit = MathUtils.smoothstep(remaining,0,1.0);
  position.lerp(walk.from,1-entry).lerp(walk.to,1-exit);
  target.lerp(walk.fromTarget,1-entry).lerp(walk.target,1-exit);
}
