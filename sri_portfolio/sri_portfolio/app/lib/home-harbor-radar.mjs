import { worldPoint } from "./world-layout.mjs";
import { bayBearing, bayTraffic } from "./bay-traffic.mjs";
import { harborRadarScreen } from "./harbor-radar-source.mjs";

export const radarSite = [9.53, 1.362, 68.23];
export const radarPier = worldPoint("studio", radarSite);
const target = radarSite.map((coordinate, i) => coordinate + harborRadarScreen.position[i]);
export const radarView = {
  position: [9.30, 3.042, 70.02], target: [target[0], target[1] - .13, target[2]], fov: 43,
  portrait: { position: [9.36, 3.042, 70.05], target, fov: 66 },
};
export const radarTracks = [
  { id: "harbor-launch", label: "Harbor launch", range: 65 },
  { id: "ferry", label: "Quay ferry", range: 260 },
].map(track => ({ ...track, vessel: bayTraffic.find(vessel => vessel.id === track.id) }));

export function pierBearing(point) {
  const dx = point.x - radarPier.x, dz = point.z - radarPier.z;
  return { metres: Math.round(Math.hypot(dx, dz)),
    bearing: bayBearing(dx, dz) };
}
