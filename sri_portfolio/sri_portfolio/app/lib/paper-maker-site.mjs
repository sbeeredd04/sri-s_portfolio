// The wet room is east of the bookstall turning space, along the edge of the bluff.
export const paperMill = { position: [8.29, 0.015, -8.04], yaw: -Math.PI / 2 };
// The suspended diffuser sits under the front girder at this shop-local
// datum. Its worklight reaches the mould even under overcast north light.
const diffuser = [0.08, 2.23, 0.89];
const [x, y, z] = paperMill.position;
export const paperMillPractical = [
  [
    x +
      Math.cos(paperMill.yaw) * diffuser[0] +
      Math.sin(paperMill.yaw) * diffuser[2],
    y + diffuser[1],
    z -
      Math.sin(paperMill.yaw) * diffuser[0] +
      Math.cos(paperMill.yaw) * diffuser[2],
  ],
  "#fff0d9",
  5.5,
  4.7,
  "worklight",
  "future",
];
export const paperMillGround = [
  { x: paperMill.position[0]+.76, z: paperMill.position[2]-1.16, width: 3.92, depth: 5.83 },
  { x: 6.39, z: -7.71, width: 1.5, depth: 1.72 },
];
export const wetRoomView = {
  position:[4.34,1.77,-4.65],target:[8.83,1.86,-9.06],fov:61,
  portrait:{position:[4.25,1.77,-4.96],target:[8.72,2.03,-8.78],fov:75},
};
export const paperMakerView = {
  position: [5.55, 1.62, -7.29],
  target: [8.19, 1.14, -7.98],
  fov: 58,
  portrait: {
    position: [5.31, 1.68, -7.54],
    target: [8.14, 1.22, -8.02],
    fov: 70,
  },
};
export const paperMillApproach = [
  [
    [5.9, 0.119, -8.43],
    [5.9, 0.119, -6.99],
  ],
  [
    [7.25, 0.158, -8.58],
    [7.25, 0.158, -7.07],
  ],
];
