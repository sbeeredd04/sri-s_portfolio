import { MathUtils, Quaternion, Vector3 } from "three";
import { pathSample } from "./world-paths.mjs";

export const bridgeEyeHeight = 1.68;

export function bridgeRouteBetween(previous, next) {
  if (previous?.shoreWalk && previous.shoreWalk === next?.shoreWalk) return previous.shoreWalk;
  if (previous?.crossing && (previous.crossing === next?.crossing ||
      (next?.westLandingStart && previous.crossing.to === "court"))) return previous.crossing;
  return previous?.westLandingStart && next?.crossing?.to === "court" ? next.crossing : null;
}

export function beginBridgeWalk(previous, next, underway, heading) {
  const route = bridgeRouteBetween(previous, next);
  if (!route) return null;
  const positionOnRoute = stop => stop.shoreWalk === route ? stop.shoreT : stop.crossingT ?? 1;
  const start = underway?.route === route ? underway.at : positionOnRoute(previous);
  const end = positionOnRoute(next);
  const landing = previous.westLandingStart ? previous : next.westLandingStart ? next : null;
  return {
    route, start, end, at: start,
    landingOffset: landing && new Vector3(...landing.worldPosition).sub(pathSample(route, 1).position),
    duration: MathUtils.clamp(Math.abs(end - start) * route.length / (route.sample ? 3.1 : 5), 1.15, route.sample ? 9 : 5),
    firstHeading: heading.clone().normalize(),
    lastHeading: new Vector3(...next.worldLook).sub(new Vector3(...next.worldPosition)).normalize(),
    manualHeading: null,
    turn: new Quaternion(),
    partialTurn: new Quaternion(),
  };
}

// The same arc-length curve and deck lift generate the paving underfoot.
// A backward step walks back while the visitor continues looking down the deck.
export function sampleBridgeWalk(walk, fraction, eye, target) {
  walk.at = MathUtils.lerp(walk.start, walk.end, fraction);
  const sample = t => walk.route.sample ? walk.route.sample(t) : pathSample(walk.route, t);
  const surface = sample(walk.at);
  eye.copy(surface.position).addScaledVector(surface.normal, bridgeEyeHeight);
  if (walk.landingOffset) {
    // Ease onto the separately surveyed apron over the last metre of paving.
    eye.addScaledVector(walk.landingOffset, MathUtils.smoothstep(walk.at, 1 - 1 / walk.route.length, 1));
  }
  if (walk.manualHeading) {
    target.copy(walk.manualHeading);
  } else {
    const ahead = Math.min(1, walk.at + 2 / walk.route.length);
    if (ahead === walk.at) {
      target.copy(surface.position).sub(sample(walk.at - 2 / walk.route.length).position).normalize();
    } else {
      target.copy(sample(ahead).position).sub(surface.position).normalize();
    }
    // Give the landmark at either stop a smooth lead into the path tangent.
    const fromStart = fraction < 0.5;
    const weight = fromStart ? 1 - MathUtils.smoothstep(fraction, 0, 0.3)
      : MathUtils.smoothstep(fraction, 0.7, 1);
    if (weight > 0) {
      walk.turn.setFromUnitVectors(target, fromStart ? walk.firstHeading : walk.lastHeading);
      target.applyQuaternion(walk.partialTurn.identity().slerp(walk.turn, weight));
    }
  }
  target.multiplyScalar(5).add(eye);
}
