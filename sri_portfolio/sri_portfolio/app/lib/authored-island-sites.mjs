import { afterHoursLandingWalk } from "./afterhours-landing-walk.mjs";

export { afterHoursCoastSource } from "./after-hours-coast-source.mjs";
export const legacyContentLift = { court: 2.8, entertainment: 2.8 };
export {quayArrival as afterHoursArrival} from "./cinema-quay.mjs";
export const afterHoursOverview = {
  position: [-53, 44, -52],
  target: [0, 3.8, 21],
  fov: 48,
  portrait: { position: [-62, 62, -78], target: [0, -5.8, 16], fov: 65 },
};
export function raisedContentPoint(id, [x, y, z]) {
  return [x, y + (legacyContentLift[id] || 0), z];
}

export const afterHoursLandingSign = {
  position: [-39, afterHoursLandingWalk.points[0][1], 10.2],
  yaw: -0.65,
  post: [0.09, 1.66, 0.09],
  panel: [1.69, 0.85, 0.08],
};

export const foundryLandingSign = {
  position: [-41, 2.2, -34],
  yaw: -2.8,
  width: 1.24,
};
