// Local metres. The open door faces +Z. Each base and all furnishings are
// authored against this same plan by scripts/blender/tide_places.py.
// Shared with Blender and the projected doorway labels. Metres above the floor.
export const entrance = {
  heights: { foundry: 6.4, "after-hours": 5.27, fieldnotes: 5.394 },
  signDrop: 0.864,
  signDepth: 7.929,
};
// The detailed meshes have individual modelling scales. Fit them about
// their contact points on the desk, sharing that survey with picking and
// the inspection lens. Coordinates are in metres, X/Z in the desk plane.
export const writingDesk = {
  height: 0.83,
  camera: { from: [-0.827, -3.127], to: [-0.36, -2.82], scale: 0.253 },
  vase: { from: [-1.579, -3.361], to: [-0.56, -2.915], scale: 0.35 },
  journal: { from: [0.008, -2.918], to: [-0.009, -2.723], scale: 0.379 },
  cup: { from: [0.694, -2.908], to: [0.325, -2.737], scale: 0.46 },
  reader: { from: [1.028, -3.44], to: [0.319, -3.074], scale: 0.515 },
  lamp: { from: [1.85, -3.44], to: [0.805, -3.074], scale: 0.59 },
  books: { from: [1.571, -2.9], to: [0.752, -2.717], scale: 0.51 },
};

export function writingPoint(part, x, y, z) {
  const { from, to, scale } = writingDesk[part];
  return [
    to[0] + (x - from[0]) * scale,
    writingDesk.height + (y - 0.83) * scale,
    to[1] + (z - from[1]) * scale,
  ];
}

// The e-paper glass on the reading desk. Used for the physical UV face and picking.
export const deskReader = {
  center: writingPoint("reader", 1.028, 1.27203, -3.437995),
  width: 0.816 * writingDesk.reader.scale,
  height: 0.524 * writingDesk.reader.scale,
  tilt: Math.atan2(0.273, 0.962),
};
export const footprint = [-12, 12, -8, 8];
export const walls = [
  [-12, -11.25, -8, 8],
  [11.25, 12, -8, 8],
  [-11.25, 11.25, -8, -7.38],
  [-11.25, -2, 7.38, 8],
  [2, 11.25, 7.38, 8],
];

function place(furniture, deskEye, deskTarget, deskStand) {
  return { blockers: [...walls, ...furniture], deskEye, deskTarget, deskStand };
}
export const places = {
  foundry: place(
    [
      [-2.35, 2.35, -3.25, -1.65], // Instrument bench
      [-10.88, -7.15, -4.85, 1.5], // Milling cell
      [7.35, 10.91, -4.64, 3.1], // Tool racks
      [-7.14, -6.51, 5.71, 6.44],
      [6.51, 7.14, 5.71, 6.44], // Hoist supports
    ],
    [0, 1.64, -0.51],
    [0, 1.259, -2.57],
    [0, -0.87],
  ),
  "after-hours": place(
    [
      [-2.72, 2.72, -4.18, -2.87], // Record console
      [-3.74, -2.94, -4.04, -3.14],
      [2.94, 3.74, -4.04, -3.14],
      [-8.35, -4.17, 0.12, 3.23],
      [4.17, 8.35, 0.12, 3.23],
    ],
    [-0.24, 1.51, -1.86],
    [0.05, 0.889, -3.45],
    [0, -2.04],
  ),
  fieldnotes: place(
    [
      [-1.018, 1.018, -3.34, -2.45], // Journal and view camera
      [-11.25, -10.34, -7.38, 6.91],
      [10.34, 11.25, -7.38, 6.91],
      [-10.33, -5.5, -7.38, -6.54],
      [5.5, 10.33, -7.38, -6.54],
      [-7.86, -6.08, 1.06, 2.39],
      [6.08, 7.86, 1.06, 2.39],
    ],
    [0.018, 1.3, -2.05],
    [0, 0.87, -2.86],
    [0, -1.7],
  ),
};
