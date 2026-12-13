import {ticketCarriage} from "./pier-ticket-site.mjs";

export function facingYaw(position, target) {
  return Math.atan2(target[0] - position[0], target[2] - position[2]);
}

export {cinemaOrigin} from "./cinema-film-wing.mjs";
import {cinemaOrigin} from "./cinema-film-wing.mjs";
export const cinemaScreen = [0, 2.06, -0.329];
// This verge is on the original coastal plateau, 2 cm below the district frame.
export const cinemaPromenade = {
  bench: [9, -.02, 8.36],
  lamps: [[-5.5, -.02, 8.2], [3.6, -.02, 8.20], [11.8, -.02, 8.20]],
  viewingTarget: [cinemaOrigin[0] + cinemaScreen[0], 2, cinemaOrigin[2] + cinemaScreen[2]],
};
export const cinemaScreenSize = [4.6, 2.3];
// Pier club seats have a low upholstered back which clears the screen sightline.
export const cinemaSeatBack={position:[0,.695,-.40],rotationX:-.10,
  shell:[.86,.49,.08],pad:[.78,.45,.16],pipingHeight:.36};
export const cinemaSeats = [-1.3, 0, 1.3].map((x) => {
  const position = [x, 0.12, 2.4];
  return { position, yaw: facingYaw(position, cinemaScreen) };
});
export const listeningPendants = [[-2.8, 4, 0], [0.6, 4, -1.4], [2.8, 4, 2]];
export const listeningHearth = { position: [3.7, 0, -1.7], flame: [0, 1.05, 0.36] };
export const listeningRoomSign = { position: [-3.25, 3.3, 3.7], size: [2.3, .75] };
export const listeningSeat = {
  position: [-3, 0.14, 1.35],
  target: [-2, 1.1, -2.55],
};
export const entertainmentPaths = [
  [[-4, 6], [13, 6], 3],
  [[0, 7], [0, 4.4], 3],
  [[12.8, 6], [12.8, 2.3], 2],
  [[12.8, 2.3], [11.8, 2.3], 2],
];

// The inset follows actual snapped paving cells to the cinema threshold.
export function cinemaApproachAccent({ x, z }) {
  if (Math.abs(x - 12.8) < .1 && z >= 2.5 && z < 6.1) return "#b76152";
  if (Math.abs(z - 2.56) < .1 && x >= 11.5 && x < 12.8) return "#cfab72";
}

// The cinema's garden, in the cinema's frame: a bulb marquee over the
// canopy, beanbags behind the chairs, string lights along both sides (none
// across the view, so no bulb hangs in front of the picture), a
// projector booth off the aisle and a ticket carriage by the east edge.
export const cinemaGarden = {
  marquee: { position: [0, 3.63, .59], size: [3.48, .36], housing: [3.62, .43, .11] },
  beanbags: [-1.95, -0.65, 0.65, 1.95].map(x => {
    const position = [x, 0.12, 3.85];
    return {
      position,
      yaw: facingYaw(position, cinemaScreen),
    };
  }),
  posts: [
    [-3, 4.4],
    [3, 4.4],
  ],
  strands: [
    [[-2.65, 3.45, 0.5], [-3, 2.75, 4.4]],
    [[2.65, 3.45, 0.5], [3, 2.75, 4.4]],
  ],
  booth: { position: [-2.7, -.02, 5.3], size: [1.2, 2.1, 1] },
  cart: ticketCarriage,
};

// The original casting points down local -Z. The glass and the light share a bore.
const booth = cinemaGarden.booth.position;
export const projectorYaw = Math.atan2(booth[0] - cinemaScreen[0], booth[2] - cinemaScreen[2]);
export const projectorLens = [
  booth[0] - .458 * Math.sin(projectorYaw), booth[1] + 1.44,
  booth[2] - .458 * Math.cos(projectorYaw),
];
export const projectorView = {
  position: [6.62, 1.67, 7.06], target: [6.68, 1.18, 3.98], fov: 48,
  portrait: { position: [6.24, 1.70, 7.14], target: [6.68, 1.19, 3.98], fov: 64 },
};

// The instanced bulbs and practical lights use the same strand samples.
export function cinemaStrandBulbs([a, b]) {
  return Array.from({ length: 11 }, (_, i) => {
    const t = (i + 0.5) / 11;
    return [
      a[0] + (b[0] - a[0]) * t,
      a[1] + (b[1] - a[1]) * t - Math.sin(Math.PI * t) * 0.32,
      a[2] + (b[2] - a[2]) * t,
    ];
  });
}


// The visitor sees the operator in profile from the aisle. In projector space
// the right palm wraps the end of the moving oak peg and the left rests on focus.
export const projectionistStation = { x: .747, z: -.018, yaw: -Math.PI / 2 };
export function setProjectionistPose(pose, angle) {
  const { x, z } = projectionistStation;
  pose.left[0] = -.19 - z;
  pose.left[1] = 1.48;
  pose.left[2] = x - .278;
  pose.right[0] = .104 + .084 * Math.sin(angle) - z;
  pose.right[1] = 1.26 + .084 * Math.cos(angle);
  pose.right[2] = x - .360;
}
