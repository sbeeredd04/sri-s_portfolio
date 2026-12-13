import { homeSite } from "./home-site.mjs";

// The last westward bend on the surveyed approach frames the resident, the
// address plate and the splayed upper bay. The eye stands on the trail surface.
const trail = homeSite.walks.find(walk => walk.name === "Home_SummitTrail");
const foot = trail.points.at(-6);
const position = [foot[0], foot[1] + 1.68, foot[2]];
const target = [.20, 27.61, -28.74];
export const summitEntranceView = {
  position, target, fov: 60, portrait: { position, target, fov: 84 },
};

export const porchPrintmaker = { feet: [1.60,26.084,-28.92], facing: Math.PI-.19 };
export const porchPrintAngle = time => -.10*(1-Math.cos(time*.90));

// Both glTF nodes keep their meshopt dequantization transform while turning about the elbow.
export function movePorchPrint(mesh, rest, angle) {
  const y = rest.y-1.13, z = rest.z-.15;
  const c = Math.cos(angle), s = Math.sin(angle);
  mesh.position.set(rest.x, 1.13+c*y-s*z, .15+s*y+c*z);
  mesh.rotation.x = angle;
}
