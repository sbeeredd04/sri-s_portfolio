// Reuse the exported abutments, including their splayed toe, shadow groove
// and coping. Offsets are measured along the outward normal to the quay.
// Bend only after the joint so the texture seam coincides with a stone joint.
import { points } from "./survey.mjs";

export function quayReturns(bay) {
  const walls = points(bay, "Embarcadero_stone");
  const xs = walls.map((p) => p.x);
  return [Math.min(...xs), Math.max(...xs)].map((x, side) => {
    const end = walls.filter((p) => Math.abs(p.x - x) < 0.01);
    const h = Math.max(...end.map((p) => p.y));
    const z = Math.min(...end.map((p) => p.z)) + 1.56;
    // x, z, bearing, finished grade, horizontal batter scale. The last
    // section runs under the existing bank rather than leaving a flat cap.
    const path = side
      ? [
          [x, z, 0, h],
          [63.32, -41.69, 32, 4.78],
          [64.08, -40.21, 62, 4.88],
          [64.35, -38.41, 86, 4.94],
          [64.41, -36.63, 86, 4.91],
          [64.66, -34.87, 76, 4.71],
          [65.16, -33.23, 70, 4.45],
          [65.88, -31.61, 62, 4.01],
          [66.73, -30.12, 60, 3.26],
        ]
      : [
          [x, z, 0, h],
          [5.25, -35.74, 29, 3.35, 0.75],
          [5.07, -36.62, 65, 3, 0.5],
          [5.51, -37.91, 119, 2.47, 0.43],
          [6.76, -39.15, 145, 1.96, 0.52],
        ];
    return path.map(([u, v, angle, height, scale = 1]) => {
      const t = (angle * Math.PI) / 180;
      return (d, y) => [
        u - Math.sin(t) * scale * d,
        y === undefined ? height : y,
        v + Math.cos(t) * scale * d,
      ];
    });
  });
}

export function masonry(bay, face) {
  for (const [side, path] of quayReturns(bay).entries()) {
    const panel = (a, b, c, d) => (side ? [a, b, c, d] : [b, a, d, c]);
    const post = (p, y) => {
      const [x, , z] = p(0.43);
      return [
        [x - 0.036, y, z - 0.036],
        [x - 0.036, y, z + 0.036],
        [x + 0.036, y, z + 0.036],
        [x + 0.036, y, z - 0.036],
      ];
    };
    const rail = 0x363f40;
    const profile = (p) => {
      const h = p(0)[1];
      return [
        p(1.78, -7.3),
        p(1.38, -4.28),
        p(1.26, -3.72),
        p(1.1, -3.62),
        p(0.75, h - 0.57),
        p(0.67, h - 0.48),
        p(0.67, h - 0.33),
        p(0.85, h - 0.33),
        p(0.85, h - 0.09),
        p(0.76, h),
        p(-1.56, h),
        p(-1.56, -7.3),
      ];
    };
    // Carry the same blockwork around both bends without a second map.
    // Mirror the texture back into its atlas at the actual exported end UV.
    const wall = bay.getObjectByName("Embarcadero_stone");
    const at = path[0](0);
    const topIndex = points(bay, wall.name).findIndex(
      (v) =>
        Math.abs(v.x - at[0]) < 0.01 && Math.abs(v.y - (at[1] - 0.57)) < 0.01,
    );
    let u = wall.geometry.attributes.uv.getX(topIndex);
    // The original Blender UVs run over 64 metres horizontally and 16
    // vertically. Use world height to keep mortar beds level across slopes.
    const shades = [
      0x3a474b, 0x4d5b57, 0x7f8372, 0x999687, 0x807e74, 0x5b5e5a, 0x6f6e62,
      0xa59e89, 0xcec4ae, 0xc3baa7, 0x7b7d71,
    ];
    for (let i = 1; i < path.length; i++) {
      const p = path[i - 1],
        q = path[i],
        a = profile(p),
        b = profile(q);
      const span = Math.hypot(q(0)[0] - p(0)[0], q(0)[2] - p(0)[2]);
      const next = u + ((side ? -1 : 1) * span) / 64;
      const stoneUV = (s, point) => [s, 1 - (point[1] + 8.3) / 16];
      for (let j = 0; j < shades.length; j++) {
        const vertices = panel(a[j], b[j], b[j + 1], a[j + 1]);
        const uv = panel(
          stoneUV(u, a[j]),
          stoneUV(next, b[j]),
          stoneUV(next, b[j + 1]),
          stoneUV(u, a[j + 1]),
        );
        face(vertices, shades[j], 0, j === 9 ? undefined : uv);
      }
      u = next;
      const top = q(0)[1];
      const low = post(q, top - 0.02),
        high = post(q, top + 1.04);
      low.forEach((l, k) => {
        const n = (k + 1) % 4;
        face([l, low[n], high[n], high[k]], rail);
      });
      for (const y of [0.48, 1.04]) {
        const h = p(0)[1] + y,
          k = top + y;
        face(
          panel(
            p(0.466, h - 0.036),
            q(0.466, k - 0.036),
            q(0.466, k + 0.036),
            p(0.466, h + 0.036),
          ),
          rail,
        );
        face(
          panel(
            p(0.466, h + 0.036),
            q(0.466, k + 0.036),
            q(0.394, k + 0.036),
            p(0.394, h + 0.036),
          ),
          rail,
        );
      }
    }
  }
}
