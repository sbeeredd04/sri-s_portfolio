// Metres, Three.js world axes, y up. Each blocker is [xMin,xMax,zMin,zMax].
// The shell follows tangent lines and four five-metre corner arcs.
const walls = [
  [-7, 7, -8.05, -7.76],
  [-7, -2, 7.61, 8.05],
  [2, 7, 7.61, 8.05],
  [-12.05, -11.76, -3, 3],
  [11.76, 12.05, -3, 3],
];
for (const xSign of [-1, 1]) {
  for (const zSign of [-1, 1]) {
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 20;
      const b = ((i + 1) * Math.PI) / 20;
      const xs = [a, b].map((t) => xSign * (7 + 4.92 * Math.cos(t)));
      const zs = [a, b].map((t) => zSign * (3 + 4.92 * Math.sin(t)));
      walls.push([
        Math.min(...xs) - 0.12,
        Math.max(...xs) + 0.12,
        Math.min(...zs) - 0.12,
        Math.max(...zs) + 0.12,
      ]);
    }
  }
}
export const home = {
  door: [0, 0, 8],
  deskEye: [-8.72, 1.845, 0.08],
  deskTarget: [-11.12, 1.474, 0.035],
  deskStand: [-8.75, 0.24],
  screens: [
    [-11.09, 1.158, 0.36],
    [-11.09, 1.158, -0.36],
    [-10.97, 1.204, -0.98],
  ],
  walls,
  blockers: [
    ...walls,
    [-11.54, -10.17, -1.89, 1.89],
    [-10.28, -9.3, -0.48, 0.65], // desk, task chair
    [-11.82, -10.05, 1.91, 3.64],
    [-11.82, -10.3, -3.64, -2.05],
    [7.9, 9.76, 0.54, 2.52],
    [-7, -2.3, -7.85, -6.87],
    [2.3, 7, -7.85, -6.87], // library
    [4, 5.04, -2.43, 0.05],
    [8.92, 9.72, -2.54, 0.16], // settee, stereo
    ...[-1, 1].flatMap((s) => [
      [s * 5.55 - 1.2, s * 5.55 + 1.2, 6.6, 7.85],
      [s * 9.26 - 1.08, s * 9.26 + 1.08, 4.6, 6.62],
      [s * 9.26 - 1.08, s * 9.26 + 1.08, -6.62, -4.6],
    ]),
  ],
};
