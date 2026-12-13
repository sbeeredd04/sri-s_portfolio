import { homeSite } from "./home-site.mjs";

const { Home_PhotoCounterStance: stance, Home_PhotoCounterLook: look } = homeSite.anchors;
export const pickupCenter = homeSite.anchors.Home_PhotoCounterProof;
export const pickupSize = [.2286, .1524]; // 9 × 6 inch landscape proof on the pass shelf.
export const pickupPitch = -55 * Math.PI / 180;
const position = [stance[0], stance[1] + 1.68, stance[2]];
export const photoCounterView = {
  position, target: look, fov: 64, portrait: { position, target: look, fov: 68 },
};
