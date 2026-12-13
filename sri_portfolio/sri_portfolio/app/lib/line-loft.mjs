// Metres. Blender imports the same survey for the door, floor and desk.
// Rectangles are [minX, maxX, minZ, maxZ]. -X faces the bay.
export const loft = {
  footprint: [5, 15, -15, -3],
  door: [5, 1.28, -6],
  opening: 1.84,
  baseBlockers: [
    [4.74, 15, -15, -6.92],
    [4.53, 4.74, -7.23, -7.05], // west lamp support
    [4.53, 4.74, -4.95, -4.77],
    [4.74, 15, -5.08, -4.24],
    [4.95, 15, -4.24, -3.52],
    [5.31, 15, -3.52, -3.12],
    [5.74, 15, -3.12, -2.77],
    [6.89, 15, -6.92, -5.08],
  ],
  floor: 4.75,
  print: { centre: [10.12, 6.42, -14.78], width: 2.07, height: 1.38 },
  bounds: [5.22, 14.72, -14.48, -3.53],
  studioCamera: [7.68, 6.62, -8.5],
  studioTarget: [5.75, 6.049, -8.5],
  screens: [
    [5.89, 5.92, -7.76],
    [5.78, 5.92, -8.5],
    [5.89, 5.92, -9.24],
  ],
  blockers: [
    [5.22, 5.55, -10.51, -10.24], // laminated rib
    [5.22, 6.56, -10.24, -6.76], // desktop
    [6.56, 7.28, -8.91, -8.09], // chair
    [5.22, 5.96, -6.77, -6.18], // books
    [5.22, 6.81, -4.79, -3.25], // curved corner
    [5.22, 8.76, -14.74, -14.31], // stacks
    [6.98, 9.29, -7.11, -4.89], // lift
    [11.52, 12.46, -12.76, -10.36], // listening seat
    [14.01, 14.72, -12.91, -10.21], // stereo
  ],
};
