import { homeSite } from "./home-site.mjs";

export const printmakerStance = homeSite.anchors.Home_PhotoCounterWorker;

// A long pull through the wet paper, a short hold to inspect, then the return.
// Both hands and the flexible elbow are driven by the same single shape key.
export function printmakerStroke(seconds) {
  const phase = ((seconds % 6) + 6) % 6;
  const progress = phase < 2.2 ? phase / 2.2 : phase < 3.55 ? 1 :
    Math.max(0, 1 - (phase - 3.55) / 1.6);
  return progress * progress * (3 - 2 * progress);
}
