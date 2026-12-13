import {
  BufferGeometry, Color, CylinderGeometry, Float32BufferAttribute,
  Quaternion, Vector3,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { roundedBox } from "./model-geometry.mjs";
import { studioSurfaces } from "./studio-layout.mjs";

// Workspace metres, facing -X toward the coffee table. The former scan's
// footprint was x[2.162,3.078], z[.128,2.152], with a .46m seat. Keep those
// contacts while giving the silhouette its own deliberately upholstered form.
export const studioSofa = {
  seatHeight: .46,
  materials: {
    fabric: { roughness: .96, metalness: 0 },
    walnut: { roughness: .66, metalness: 0 },
    piping: { roughness: 1, metalness: 0 },
  },
};
const palette = {
  body: "#a4ad94", seat: "#c0c3a8", back: "#b5bda3",
  seam: "#87917c", walnut: "#79543b", walnutEdge: "#96704e",
};

// A rounded outline with broad straight panels and only three facets around
// each corner. Rings below crown the cushion without an inflated sphere shape.
function outline(width, height, radius) {
  const result = [];
  for (let corner = 0; corner < 4; corner++) {
    const a = corner * Math.PI / 2;
    const cx = (corner === 0 || corner === 3 ? 1 : -1) * (width / 2 - radius);
    const cy = (corner < 2 ? 1 : -1) * (height / 2 - radius);
    for (let step = 0; step <= 3; step++) {
      const angle = a + step * Math.PI / 6;
      result.push([cx + radius * Math.cos(angle), cy + radius * Math.sin(angle)]);
    }
  }
  return result;
}

export function buildStudioSofa() {
  const groups = { fabric: [], walnut: [], piping: [] }, pieces = [];
  const add = (name, material, geometry, tone) => {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    if (g !== geometry) geometry.dispose();
    g.deleteAttribute("uv");
    // Flat normals belong only to these considered bevels and cushion panels.
    g.computeVertexNormals();
    const c = new Color(palette[tone]), color = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < color.length; i += 3) color.set([c.r, c.g, c.b], i);
    g.setAttribute("color", new Float32BufferAttribute(color, 3));
    g.computeBoundingBox();
    pieces.push({ name, material, bounds: g.boundingBox.clone() });
    groups[material].push(g);
  };
  const box = (name, material, size, center, radius, tone) => {
    const g = roundedBox(size, radius, 1);
    g.translate(...center);
    add(name, material, g, tone);
  };
  const rod = (name, material, a, b, radius, tone, upper = radius) => {
    const from = new Vector3(...a), to = new Vector3(...b), d = to.clone().sub(from);
    const g = new CylinderGeometry(upper, radius, d.length(), 6, 1);
    g.applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), d.normalize()));
    g.translate(...from.add(to).multiplyScalar(.5).toArray());
    if (name.startsWith("foot-")) {
      // A splayed cylinder has an oblique end cap; trim to the actual floor.
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) p.setY(i, Math.max(0, p.getY(i)));
    }
    add(name, material, g, tone);
  };
  // Shapes are in an intrinsic UV plane. Seats lie in XZ; backs lie in ZY.
  const cushion = (name, center, width, height, depth, radius, axis, tone) => {
    const edge = outline(width, height, radius), n = edge.length;
    const rings = [[-.5, .82], [-.36, .97], [0, 1], [.34, .98], [.5, .83]];
    const positions = [], indices = [];
    const point = (u, v, w) => axis === "seat"
      ? [center[0] + u, center[1] + w, center[2] + v]
      : [center[0] + w + v * .10, center[1] + v, center[2] + u];
    for (const [level, scale] of rings)
      for (const [u, v] of edge) positions.push(...point(u * scale, v * scale, level * depth));
    for (let ring = 0; ring < rings.length - 1; ring++) for (let i = 0; i < n; i++) {
      const a = ring * n + i, b = ring * n + (i + 1) % n, c = a + n, d = b + n;
      indices.push(a, b, c, b, d, c);
    }
    const bottom = positions.length / 3;
    positions.push(...point(0, 0, -.5 * depth), ...point(0, 0, .5 * depth));
    for (let i = 0; i < n; i++) {
      indices.push(bottom, (i + 1) % n, i);
      indices.push(bottom + 1, (rings.length - 1) * n + i, (rings.length - 1) * n + (i + 1) % n);
    }
    // Both UV mappings are left-handed; reverse so the cushions face out.
    for (let i = 0; i < indices.length; i += 3)
      [indices[i + 1], indices[i + 2]] = [indices[i + 2], indices[i + 1]];
    const g = new BufferGeometry();
    g.setAttribute("position", new Float32BufferAttribute(positions, 3));
    g.setIndex(indices);
    add(name, "fabric", g, tone);
    // A single recessed welt around the outer waist delineates each cushion.
    const pipe = edge.map(([u,v]) => point(u * 1.001, v * 1.001, .008));
    for (let i = 0; i < pipe.length; i++)
      rod(`${name}-welt-${i}`, "piping", pipe[i], pipe[(i + 1) % pipe.length], .0028, "seam");
  };

  const [cx, , cz] = studioSurfaces.sofa.position;
  // Four tapered feet reveal a small shadow gap beneath the upholstered shell.
  for (const dx of [-.30, .31]) for (const dz of [-.84, .84])
    rod(`foot-${dx}-${dz}`, "walnut", [cx + dx, 0, cz + dz], [cx + dx * .93, .20, cz + dz * .96], .035, "walnut", .047);
  box("continuous-walnut-base", "walnut", [.84, .105, 1.94], [cx, .21, cz], .035, "walnut");
  box("front-base-edge", "walnut", [.026, .035, 1.82], [cx - .421, .235, cz], .01, "walnutEdge");
  box("upholstered-seat-deck", "fabric", [.85, .13, 1.96], [cx, .322, cz], .055, "body");

  for (const [i, z] of [cz - .45, cz + .45].entries()) {
    cushion(`seat-${i}`, [cx - .095, .405, z], .70, .89, .11, .075, "seat", "seat");
    cushion(`back-${i}`, [cx + .31, .573, z], .89, .426, .22, .085, "back", "back");
  }
  // Arms rise gently toward the back. The front noses roll into the seat deck
  // rather than appearing as separate square blocks pasted onto a couch.
  for (const side of [-1, 1]) {
    const z = cz + side * .94;
    const positions = [], indices = [];
    const sections = [
      [-.435, .49, .045], [-.39, .57, .061], [-.12, .62, .068],
      [.20, .67, .068], [.385, .70, .05],
    ];
    for (const [x, top, half] of sections) positions.push(
      cx+x,.30,z-half, cx+x,top-.035,z-half,
      cx+x,top,z, cx+x,top-.035,z+half, cx+x,.30,z+half,
    );
    for(let j=0;j<sections.length-1;j++)for(let k=0;k<5;k++){
      const a=j*5+k,b=j*5+(k+1)%5,c=a+5,d=b+5;
      indices.push(a,c,b,b,c,d);
    }
    for(let k=1;k<4;k++){
      indices.push(0,k,k+1);
      const last=(sections.length-1)*5;indices.push(last,last+k+1,last+k);
    }
    for(let i=0;i<indices.length;i+=3)
      [indices[i+1],indices[i+2]]=[indices[i+2],indices[i+1]];
    const g=new BufferGeometry();g.setAttribute("position",new Float32BufferAttribute(positions,3));g.setIndex(indices);
    add(`sculpted-arm-${side}`,"fabric",g,"body");
  }
  const geometries = Object.fromEntries(Object.entries(groups).map(([key, list]) => {
    const geometry = mergeGeometries(list);
    list.forEach(g => g.dispose());
    geometry.computeBoundingBox(); geometry.computeBoundingSphere();
    return [key, geometry];
  }));
  return { geometries, pieces };
}
