import cove from "./tidal-cove-site.json" with {type:"json"};
import { legacyContentLift } from "./authored-island-sites.mjs";

export { cove };
const aboveSea = (x,y,z) => [x,y-legacyContentLift.court,z];
// Eye points stand on the decoded beach above the high-water edge. Both
// sizes look across the bow line towards the berth and the open bay.
const [x,,z] = cove.kayak;
export const coveKayakView = {
  position: aboveSea(-35.2,2.15,36.4),
  target: aboveSea(x,.48,z),
  fov: 52,
  portrait: {
    position: aboveSea(-33.6,2.18,36.2),
    target: aboveSea(x,.49,z),
    fov: 67,
  },
};

export const tidalCoveView = {
  position: aboveSea(-29.4,4.39,39.8),
  target: aboveSea(-36.9,.43,32.5),
  fov: 52,
  portrait: {
    position: aboveSea(-29.9,4.35,39.9),
    target: aboveSea(-37.9,.50,32.92),
    fov: 73,
  },
};
