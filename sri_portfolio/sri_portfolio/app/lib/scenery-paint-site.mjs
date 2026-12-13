import { ShapeUtils, Vector2 } from "three";

// The scene-painting house stands on the east verge of the cinema approach.
// Its local +Z faces the patron and its local +X runs south along the frontage.
export const sceneryShop = { position: [17.55, 0, 0.1], yaw: -Math.PI / 2 };
export const sceneryPaintView = {
  position: [13.96, 1.63, -0.36],
  target: [17.36, 1.43, 0.21],
  fov: 59,
  portrait: {
    position: [13.8, 1.65, -0.01],
    target: [17.45, 1.42, 0.29],
    fov: 72,
  },
};
export const sceneryApproach = [
  [
    [12.23, 0.067, 2.13],
    [13.45, 0.067, 2.82],
  ],
  [
    [13.13, 0.096, -0.26],
    [14.03, 0.096, 0.88],
  ],
  [
    [14.27, 0.106, -0.79],
    [14.37, 0.106, 0.72],
  ],
  [
    [16.55, 0.137, -0.84],
    [16.55, 0.137, 0.72],
  ],
];

// A turning apron branches from the existing cinema lane, runs past the front,
// and returns to the mural-side entrance. Shared by paving and clearance checks.
export const sceneryApron = [
  [sceneryApproach[1][0], sceneryApproach[2][0]],
  [[11.38,.094,-5.05],[14.44,.094,-4.12]],
  [[10.48,.094,-7.12],[14.66,.094,-6.65]],
  [[17.12,.094,-7.38],[17.42,.094,-5.56]],
  [[18.5,.094,-6.25],[17.3,.094,-5.56]],
  [[18.5,.137,-3.84],[17.3,.137,-3.84]],
];
// Fill the space between the two entrance walks up to the brick plinth.
// Each shared edge takes its height from the same section as the adjoining walk.
function alongEdge(from, to, fraction) {
  return from.map((value, axis) => value + (to[axis] - value) * fraction);
}
export const sceneryFoundationEdge = [
  alongEdge(sceneryApron.at(-2)[1], sceneryApron.at(-1)[1], .75),
  [16.22, .13, -4.27],
  alongEdge(sceneryApproach.at(-2)[0], sceneryApproach.at(-1)[0], .85),
];
const forecourt = [...sceneryApron.slice(0,-1).map(section => section[1]), ...sceneryFoundationEdge];
export const sceneryForecourt = ShapeUtils.triangulateShape(
  forecourt.map(([x,,z]) => new Vector2(x,z)), []
).map(indices => indices.map(index => forecourt[index]));
export const sceneryExteriorView = {
  position: [11.35,1.82,-6.30], target: [18.58,2.32,-.96], fov: 58,
  portrait: {position: [11.16,1.78,-6.71], target: [18.66,2.45,-.91], fov: 91},
};
export const sceneryViews = {"scenery-shop":sceneryExteriorView,"scenery-press":sceneryPaintView};
