import {
  Box3, BufferGeometry, CatmullRomCurve3, Color, CylinderGeometry,
  Float32BufferAttribute, LatheGeometry, TubeGeometry, Vector2, Vector3,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// These keep the two established room reservations. The forms are authored in
// local metres, with the pottery resting on y=0 rather than hovering on a base.
export const homePlanters = [
  { kind: "fiddle", position: [-2.8, 0, 1.82], rotation: .6 },
  { kind: "leafy", position: [2.62, 0, -1.9], rotation: -.4 },
];
export const homePlanterMaterials = {
  pottery: { roughness: .88, metalness: 0 },
  soil: { roughness: 1, metalness: 0 },
  foliage: { roughness: .78, metalness: 0 },
};

// Folded, closed leaf blades: broad planes catch the light, and a narrow
// underside gives each silhouette thickness without alpha-cutout textures.
function leaf({ base, angle, length, width, pitch, fiddle = false, tone }) {
  const verts = [], colors = [], color = new Color(tone);
  const lateral = new Vector3(-Math.sin(angle), 0, Math.cos(angle));
  const radial = new Vector3(Math.cos(angle), 0, Math.sin(angle));
  const point = (t, across, underside = false) => {
    const outline = Math.pow(Math.sin(Math.PI * t), .72) *
      (fiddle ? 1 - .22 * Math.exp(-Math.pow((t - .5) / .18, 2)) : 1);
    const center = new Vector3(...base)
      .addScaledVector(radial, length * t * Math.cos(pitch))
      .addScaledVector(lateral, .012 * Math.sin(Math.PI * t));
    center.y += length * t * Math.sin(pitch) + .045 * Math.sin(Math.PI * t) - .022 * t * t * t;
    center.addScaledVector(lateral, across * width * .5 * outline);
    center.y += .023 * (1 - Math.abs(across)) * Math.sin(Math.PI * t);
    if (underside) center.y -= .003;
    return center;
  };
  const triangle = (a, b, c, shade) => {
    for (const p of [a, b, c]) {
      verts.push(...p.toArray());
      colors.push(color.r * shade, color.g * shade, color.b * shade);
    }
  };
  const rows = 8, columns = [-1, -.5, 0, .5, 1];
  for (let row = 0; row < rows; row++) {
    const t = row / rows, next = (row + 1) / rows;
    for (let col = 0; col < columns.length - 1; col++) {
      const a = columns[col], b = columns[col + 1];
      for (const underside of [false, true]) {
        const p = point(t, a, underside), q = point(next, a, underside),
          r = point(next, b, underside), s = point(t, b, underside);
        const shade = (underside ? .68 : col < 2 ? .91 : 1.04) * (.94 + .06 * t);
        if (underside) { triangle(p, q, r, shade); triangle(p, r, s, shade); }
        else { triangle(p, r, q, shade); triangle(p, s, r, shade); }
      }
    }
    for (const side of [-1, 1]) {
      const p = point(t, side), q = point(next, side),
        r = point(next, side, true), s = point(t, side, true);
      if (side < 0) { triangle(p, r, q, .7); triangle(p, s, r, .7); }
      else { triangle(p, q, r, .7); triangle(p, r, s, .7); }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(verts, 3));
  g.setAttribute("color", new Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  return g;
}

export function buildHomePlanter(kind = "fiddle") {
  if (kind !== "fiddle" && kind !== "leafy") throw new Error(`Unknown Home planter: ${kind}`);
  const tall = kind === "fiddle", buckets = { pottery: [], soil: [], foliage: [] };
  const add = (material, geometry, tone) => {
    let g = geometry;
    if (g.index) { g = geometry.toNonIndexed(); geometry.dispose(); }
    g.deleteAttribute("uv");
    if (!g.attributes.color) {
      const c = new Color(tone), colors = new Float32Array(g.attributes.position.count * 3);
      for (let i = 0; i < colors.length; i += 3) colors.set([c.r, c.g, c.b], i);
      g.setAttribute("color", new Float32BufferAttribute(colors, 3));
    }
    buckets[material].push(g);
  };
  const height = tall ? .32 : .275, radius = tall ? .167 : .205;
  const profile = [
    [0, 0], [radius * .73, 0], [radius * .8, .018],
    [radius * .96, height - .034], [radius, height - .015],
    [radius * .98, height], [radius * .86, height],
    [radius * .84, height - .032], [radius * .68, .065], [0, .065],
  ].map(([x, y]) => new Vector2(x, y));
  add("pottery", new LatheGeometry(profile, 16), tall ? "#c69573" : "#d8d0b8");
  const soilY = height - .036;
  const soil = new CylinderGeometry(radius * .85, radius * .85, .009, 16);
  soil.translate(0, soilY - .0045, 0);
  add("soil", soil, "#504536");
  const stem = (points, thickness = .006) => {
    const curve = new CatmullRomCurve3(points.map(p => new Vector3(...p)));
    add("foliage", new TubeGeometry(curve, 7, thickness, 6, false), "#66764a");
  };
  const tones = ["#72865c", "#617f53", "#84966a", "#557448"];
  if (tall) {
    stem([[0, soilY, 0], [-.022, .61, .01], [.012, .91, -.008], [.006, 1.13, 0]], .009);
    for (let i = 0; i < 9; i++) {
      const angle = i * 2.4 + .2, y = .54 + i * .069;
      const base = [.025 * Math.cos(angle), y, .025 * Math.sin(angle)];
      stem([[0, y - .025, 0], [base[0] * .6, y - .009, base[2] * .6], base], .004);
      add("foliage", leaf({ base, angle, length: i < 5 ? .258 : .224,
        width: i < 5 ? .17 : .144, pitch: i < 7 ? .3 : .98,
        fiddle: true, tone: tones[i % tones.length] }));
    }
  } else {
    for (let i = 0; i < 9; i++) {
      const angle = i * 2.4, inner = i >= 6;
      const base = [.058 * Math.cos(angle), inner ? .43 : .385, .058 * Math.sin(angle)];
      stem([[0, soilY, 0], [base[0] * .6, base[1] - .06, base[2] * .6], base], .005);
      add("foliage", leaf({ base, angle, length: inner ? .4 : .31,
        width: inner ? .135 : .155, pitch: inner ? 1.23 : .56,
        tone: tones[(i + 1) % tones.length] }));
    }
  }
  const geometries = {}, bounds = new Box3();
  let triangles = 0;
  for (const [key, pieces] of Object.entries(buckets)) {
    const g = mergeGeometries(pieces);
    pieces.forEach(piece => piece.dispose());
    g.computeBoundingBox(); g.computeBoundingSphere();
    geometries[key] = g;
    bounds.union(g.boundingBox);
    triangles += g.attributes.position.count / 3;
  }
  return { geometries, bounds, triangles, drawCalls: Object.keys(geometries).length };
}
