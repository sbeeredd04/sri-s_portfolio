import { homeSite } from "./home-site.mjs";

function standing(walk, index, target, fov, portraitTarget, portraitFov) {
  const [x,y,z] = homeSite.walks.find(row => row.name === walk).points[index];
  const position = [x,y + 1.68,z];
  return { position, target, fov, portrait: { position, target:portraitTarget, fov:portraitFov } };
}

export const eastLandingView = standing("Home_EastLandingWalk", 4,
  [40.7,8.15,29.2],58,[40.9,8.01,29.3],79);
export const eastTableView = standing("Home_EastAlleyRamp", 6,
  [41.4,6.45,29.7],59,[41.4,6.45,29.7],82);
export const tableTurnSeconds = 3.2;
