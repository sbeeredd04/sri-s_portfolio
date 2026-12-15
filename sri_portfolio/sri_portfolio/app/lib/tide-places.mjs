// Local metres. The open door faces +Z. Each base and all furnishings are
// authored against this same plan by scripts/blender/tide_places.py.
// Shared with Blender and the projected doorway labels. Metres above the floor.
export const entrance = {
  heights: { foundry: 6.4, "after-hours": 5.27, fieldnotes: 5.394 },
  signDrop: 0.864,
  signDepth: 7.929,
};
// The e-paper glass on the reading desk. Used for the physical UV face and picking.
export const deskReader = {
  center: [1.028, 1.27203, -3.437995],
  width: 0.816,
  height: 0.524,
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
      [-2.39, 2.39, -3.87, -2.45], // Journal and view camera
      [-11.25, -10.34, -7.38, 6.91],
      [10.34, 11.25, -7.38, 6.91],
      [-10.33, -5.5, -7.38, -6.54],
      [5.5, 10.33, -7.38, -6.54],
      [-8.65, -5.3, 0.73, 2.61],
      [5.3, 8.65, 0.73, 2.61],
    ],
    [0.04, 1.413, -1.54],
    [0, 0.967, -3.125],
    [0, -1.7],
  ),
};
