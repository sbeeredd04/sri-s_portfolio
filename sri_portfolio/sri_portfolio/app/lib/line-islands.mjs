// Surveyed in the shared street frame. The sea is at y = −5 m.
// Blender imports each anchor as the construction origin of its landmark.
export const islandViews = [
  {
    id: "boathouse",
    label: "The boathouse",
    anchor: [-53, -3.68, -12],
    eye: [-29, 1.94, -4.9],
    target: [-54.5, -0.9, -12.4],
    fov: 39,
  },
  {
    id: "arch",
    label: "Cypress Arch",
    anchor: [-49, -5, -55],
    eye: [-42, -1.31, -29.4],
    target: [-49, 2.26, -55],
    fov: 47,
  },
  {
    id: "bell",
    label: "Bell Rock",
    anchor: [-37, 0.8, 23],
    eye: [-35.6, 2.5, 47.8],
    target: [-37, 1.76, 23],
    fov: 46,
  },
];

// Ship's bell hangs from a fixed oak yoke, in world space along the Z axis.
const tower = islandViews.find((v) => v.id === "bell").anchor;
export const bellPivot = [tower[0], tower[1] + 5.09, tower[2]];

// Hulls and sails use these shared XZ centres at the waterline.
export const cutterMoorings = [
  [-24, -27],
  [-29, -43],
  [-42, -4],
  [-63, 18],
  [-55, -35],
];
