import { BufferGeometry, Color, Float32BufferAttribute } from "three";
import { sceneryApproach, sceneryApron, sceneryForecourt, sceneryFoundationEdge } from "./scenery-paint-site.mjs";
import { paperMillApproach } from "./paper-maker-site.mjs";

// Shared cross-sections keep the full walking width continuous round the
// studio turn. Top UVs are authored in metres, following the real paved joins.
export function shopWalkGeometry(kind) {
  const paper = kind === "paper";
  const data = [],
    uv = [],
    tints = [],
    tone = new Color();
  function face(points, hex) {
    tone.set(hex);
    for (const k of points.length === 3 ? [0, 1, 2] : [0, 1, 2, 0, 2, 3]) {
      const [x, y, z] = points[k];
      data.push(x, y, z);
      uv.push(x / (paper ? 1.12 : 2.8), z / (paper ? 1.12 : 2.8));
      tints.push(tone.r, tone.g, tone.b);
    }
  }
  const concrete = "#596b80";
  if (!paper) for (const triangle of sceneryForecourt) {
    face(triangle.slice().reverse(), concrete);
  }
  const down = (point) => [point[0], -0.11, point[2]];
  if (!paper) for (let i = 1; i < sceneryFoundationEdge.length; i++) {
    const a = sceneryFoundationEdge[i-1], b = sceneryFoundationEdge[i];
    face([a, b, down(b), down(a)], "#84929e");
  }
  for (const cross of paper ? [paperMillApproach] : [sceneryApproach, sceneryApron]) for (let leg = 1; leg < cross.length; leg++) {
    const from = cross[leg - 1],
      to = cross[leg];
    const count = Math.ceil(
      Math.hypot(to[0][0] - from[0][0], to[0][2] - from[0][2]) / 0.25,
    );
    function point(side, i) {
      return from[side].map((a, k) => a + ((to[side][k] - a) * i) / count);
    }
    for (let i = 0; i < count; i++) {
      const a = point(0, i),
        b = point(1, i),
        c = point(1, i + 1),
        d = point(0, i + 1);
      face(
        [a, b, c, d],
        paper ? ["#ddd6c4", "#e4dccc", "#ded6c8"][i % 3] : concrete,
      );
      face([a, d, down(d), down(a)], paper ? "#aeaa9e" : "#84929e");
      face([c, b, down(b), down(c)], paper ? "#b7b4a6" : "#84929e");
    }
  }
  const geo = new BufferGeometry();
  for (const [name, values, width] of [
    ["position", data, 3],
    ["uv", uv, 2],
    ["color", tints, 3],
  ])
    geo.setAttribute(name, new Float32BufferAttribute(values, width));
  geo.computeVertexNormals();
  return geo;
}
