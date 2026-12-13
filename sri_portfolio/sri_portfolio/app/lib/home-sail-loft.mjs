import { homeSite } from "./home-site.mjs";

// The twenty-second surveyed point is on the switchback above the co-op.
// Standing eye height is measured from this tread, independently of the cable.
const switchback = homeSite.walks.find(walk => walk.name === "Home_SummitTrail");
const [x,y,z] = switchback.points[21];
const position=[x,y+1.68,z];
const target=[-39.28,11.99,5.95];
export const sailLoftView = {
  position,target,fov:47,
  portrait:{position,target:[-39.2,12.10,6.20],fov:98},
};
