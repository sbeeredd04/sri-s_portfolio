import {
  BufferGeometry,
  Color,
  CylinderGeometry,
  Float32BufferAttribute,
  Quaternion,
  Vector3,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { roundedBox } from "./model-geometry.mjs";

// Occupied local metres. The document desk and reading bench form two side
// alcoves; the existing central interactive exhibit remains the main focus.
export const agentexInterior = {
  floor: 0.194,
  desk: { center: [4.12, 0.194, 0.1], width: 2.12, depth: 0.9, height: 0.77 },
  chair: { center: [4.12, 0.194, 1.12], yaw: Math.PI },
  lamp: { center: [4.87, 0.194, -0.02], light: [4.87, 1.36, -0.02] },
  document: {
    center: [3.99, 1.05, 0.06],
    size: [0.83, 0.53],
    rotation: [-Math.PI / 2, 0, 0],
  },
  heading: { center: [-0.05, 3.47, -4.99], size: [3.85, 0.43] },
  materials: {
    walnut: { roughness: 0.58, metalness: 0 },
    plaster: { roughness: 0.9, metalness: 0 },
    linen: { roughness: 0.98, metalness: 0 },
    brass: { roughness: 0.36, metalness: 0.62 },
    paper: { roughness: 0.86, metalness: 0 },
    light: { roughness: 0.5, metalness: 0 },
  },
};

const palette = {
  walnut: "#896044",
  walnutLight: "#a77b56",
  plaster: "#ddd2be",
  linen: "#c8bc9e",
  sage: "#8eaa91",
  ink: "#334e49",
  brass: "#8c7451",
  paper: "#eee4cf",
  coral: "#ba856e",
  light: "#ffdb9e",
};

export function buildAgentexInterior() {
  const groups = Object.fromEntries(
    Object.keys(agentexInterior.materials).map((k) => [k, []]),
  );
  const pieces = [];
  const add = (name, material, geometry, tone = material) => {
    let g = geometry;
    if (g.index) {
      g = geometry.toNonIndexed();
      geometry.dispose();
    }
    g.deleteAttribute("uv");
    const c = new Color(palette[tone]);
    const colors = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3) colors.set([c.r, c.g, c.b], i);
    g.setAttribute("color", new Float32BufferAttribute(colors, 3));
    g.computeBoundingBox();
    pieces.push({ name, material, bounds: g.boundingBox.clone() });
    groups[material].push(g);
  };
  const box = (
    name,
    mat,
    size,
    position,
    radius = 0.025,
    tone = mat,
    rotation = [0, 0, 0],
  ) => {
    const g = roundedBox(size, radius, 2);
    g.rotateX(rotation[0]);
    g.rotateY(rotation[1]);
    g.rotateZ(rotation[2]);
    g.translate(...position);
    add(name, mat, g, tone);
  };
  const rod = (name, mat, from, to, lower, upper = lower, tone = mat) => {
    const a = new Vector3(...from),
      b = new Vector3(...to),
      direction = b.clone().sub(a);
    const g = new CylinderGeometry(upper, lower, direction.length(), 8, 1);
    g.applyQuaternion(
      new Quaternion().setFromUnitVectors(
        new Vector3(0, 1, 0),
        direction.normalize(),
      ),
    );
    g.translate(...a.add(b).multiplyScalar(0.5).toArray());
    add(name, mat, g, tone);
  };
  const floor = agentexInterior.floor;

  // A shallow plaster backing gives the central console a deliberate setting.
  // Its broad bevel catches side light; no photographic grain is baked into it.
  box(
    "exhibit-backdrop",
    "plaster",
    [4.6, 3.65, 0.12],
    [0, floor + 1.825, -5.07],
    0.1,
  );
  box(
    "backdrop-shadow-line",
    "walnut",
    [4.57, 0.045, 0.045],
    [0, floor + 0.12, -4.991],
    0.012,
  );

  // Upholster the existing four-slat bench rather than stack another seat over
  // its footprint. The back and end frames clearly face the project display.
  box(
    "bench-cushion",
    "linen",
    [0.51, 0.12, 2.12],
    [-5.4, floor + 0.5175, 0.5],
    0.055,
  );
  box(
    "bench-back",
    "linen",
    [0.12, 0.59, 2.12],
    [-5.65, floor + 0.79, 0.5],
    0.055,
  );
  for (const z of [-0.67, 1.67]) {
    box(
      `bench-arm-${z}`,
      "walnut",
      [0.62, 0.065, 0.07],
      [-5.38, floor + 0.67, z],
      0.027,
    );
    rod(
      `bench-arm-post-${z}`,
      "walnut",
      [-5.63, floor + 0.43, z],
      [-5.63, floor + 0.65, z],
      0.029,
    );
  }
  box(
    "bench-sage-pillow",
    "linen",
    [0.19, 0.35, 0.43],
    [-5.48, floor + 0.735, -0.15],
    0.08,
    "sage",
    [0, 0, -0.17],
  );
  box(
    "reading-mat",
    "linen",
    [1.9, 0.012, 2.9],
    [-4.6, floor + 0.006, 0.5],
    0.005,
    "sage",
  );
  rod(
    "reading-table-top",
    "walnut",
    [-4.38, floor + 0.43, 0.55],
    [-4.38, floor + 0.49, 0.55],
    0.38,
    0.36,
    "walnutLight",
  );
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI * 2) / 3;
    rod(
      `reading-table-leg-${i}`,
      "walnut",
      [-4.38 + Math.sin(a) * 0.28, floor, 0.55 + Math.cos(a) * 0.28],
      [-4.38 + Math.sin(a) * 0.17, floor + 0.43, 0.55 + Math.cos(a) * 0.17],
      0.025,
      0.035,
    );
  }
  box(
    "reading-folio-cover",
    "walnut",
    [0.27, 0.025, 0.34],
    [-4.38, floor + 0.5025, 0.55],
    0.008,
    "ink",
    [0, 0.17, 0],
  );
  box(
    "reading-folio-pages",
    "paper",
    [0.25, 0.025, 0.32],
    [-4.38, floor + 0.5275, 0.55],
    0.004,
    "paper",
    [0, 0.17, 0],
  );

  // Real working dimensions: a 77cm desk and a 46cm seat, not oversized props.
  const [dx, , dz] = agentexInterior.desk.center;
  box(
    "review-desk-top",
    "walnut",
    [2.12, 0.085, 0.9],
    [dx, floor + 0.7275, dz],
    0.04,
    "walnutLight",
  );
  for (const x of [-0.86, 0.86])
    for (const z of [-0.29, 0.29])
      rod(
        `desk-leg-${x}-${z}`,
        "walnut",
        [dx + x * 1.06, floor, dz + z * 1.16],
        [dx + x, floor + 0.685, dz + z],
        0.033,
        0.049,
      );
  box(
    "desk-apron",
    "walnut",
    [1.78, 0.13, 0.065],
    [dx, floor + 0.62, dz - 0.29],
    0.022,
  );
  box(
    "document-rest",
    "plaster",
    [0.97, 0.06, 0.65],
    [3.99, floor + 0.8, 0.06],
    0.028,
  );
  box(
    "document-paper",
    "paper",
    [0.87, 0.025, 0.57],
    [3.99, floor + 0.8425, 0.06],
    0.008,
  );
  // The label surface sits just above the paper and shares its position.
  const [cx, , cz] = agentexInterior.chair.center;
  for (const x of [-0.24, 0.24])
    for (const z of [-0.22, 0.22])
      rod(
        `chair-leg-${x}-${z}`,
        "walnut",
        [cx + x * 1.18, floor, cz + z * 1.2],
        [cx + x, floor + 0.305, cz + z],
        0.022,
        0.032,
      );
  box(
    "chair-seat-frame",
    "walnut",
    [0.6, 0.065, 0.57],
    [cx, floor + 0.3375, cz],
    0.045,
  );
  box(
    "chair-seat",
    "linen",
    [0.57, 0.09, 0.54],
    [cx, floor + 0.415, cz],
    0.043,
    "sage",
  );
  for (const x of [-0.255, 0.255])
    rod(
      `chair-back-post-${x}`,
      "walnut",
      [cx + x, floor + 0.3, cz + 0.22],
      [cx + x, floor + 0.88, cz + 0.3],
      0.024,
    );
  // A curved twelve-panel back hugs the sitter. Broad surfaces stay calm, while
  // the silhouette is visibly sculpted instead of a square chair-back block.
  const verts = [],
    indices = [],
    n = 12;
  for (let i = 0; i <= n; i++) {
    const t = i / n,
      a = (t - 0.5) * 1.05,
      x = cx + Math.sin(a) * 0.56;
    const z = cz + 0.28 - (1 - Math.cos(a)) * 0.56;
    const top = floor + 0.94 - Math.pow((t - 0.5) * 2, 4) * 0.045;
    verts.push(
      x,
      floor + 0.63,
      z - 0.025,
      x,
      top,
      z - 0.025,
      x,
      floor + 0.63,
      z + 0.025,
      x,
      top,
      z + 0.025,
    );
    if (i < n) {
      const k = i * 4;
      indices.push(
        k,
        k + 4,
        k + 1,
        k + 1,
        k + 4,
        k + 5,
        k + 2,
        k + 3,
        k + 6,
        k + 3,
        k + 7,
        k + 6,
        k + 1,
        k + 5,
        k + 3,
        k + 3,
        k + 5,
        k + 7,
        k,
        k + 2,
        k + 4,
        k + 2,
        k + 6,
        k + 4,
      );
    }
  }
  indices.push(
    0,
    1,
    2,
    1,
    3,
    2,
    n * 4,
    n * 4 + 2,
    n * 4 + 1,
    n * 4 + 1,
    n * 4 + 2,
    n * 4 + 3,
  );
  // The strips above traverse the inner skin first. Reverse each triangle so
  // both skins and the top rim face outwards with ordinary front-face culling.
  for (let i = 0; i < indices.length; i += 3)
    [indices[i + 1], indices[i + 2]] = [indices[i + 2], indices[i + 1]];
  const back = new BufferGeometry();
  back.setAttribute("position", new Float32BufferAttribute(verts, 3));
  back.setIndex(indices);
  back.computeVertexNormals();
  add("chair-curved-back", "linen", back, "sage");

  // Faceted mushroom task lamp: weight at its base, narrow stem, warm underside.
  const [lx, , lz] = agentexInterior.lamp.center;
  rod(
    "lamp-base",
    "brass",
    [lx, floor + 0.77, lz],
    [lx, floor + 0.805, lz],
    0.135,
    0.12,
  );
  rod(
    "lamp-stem",
    "brass",
    [lx, floor + 0.805, lz],
    [lx, floor + 1.32, lz],
    0.019,
  );
  rod(
    "lamp-shade",
    "plaster",
    [lx, floor + 1.2, lz],
    [lx, floor + 1.39, lz],
    0.24,
    0.08,
  );
  rod(
    "lamp-diffuser",
    "light",
    [lx, floor + 1.193, lz],
    [lx, floor + 1.205, lz],
    0.211,
    0.211,
  );
  box(
    "pencil-tray",
    "walnut",
    [0.1, 0.035, 0.38],
    [4.57, floor + 0.7875, 0.12],
    0.014,
  );
  for (const x of [4.55, 4.59])
    rod(
      `pencil-${x}`,
      "paper",
      [x, floor + 0.81, -0.015],
      [x, floor + 0.81, 0.24],
      0.005,
      0.005,
      "coral",
    );

  const geometries = Object.fromEntries(
    Object.entries(groups).map(([key, list]) => {
      const g = mergeGeometries(list);
      list.forEach((p) => p.dispose());
      g.computeBoundingBox();
      return [key, g];
    }),
  );
  return { geometries, pieces };
}
