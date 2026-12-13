import {
  Box3, Color, Float32BufferAttribute, BufferGeometry, Group, Mesh, Vector3,
} from "three";
import { driftPalette, plantKinds, plantRadiiCm } from "./fieldnotes-drift-data.mjs";

const colors = Object.fromEntries(Object.entries(driftPalette).map(([key, hex]) => [key, new Color(hex)]));
const species = { i: "ice", l: "lavender", p: "poppy", g: "grass", r:"rush" };
const tileWidth = 12;

function distantPlant(tile, [x, ground, z], kind, scale, index) {
  const angle = index * 2.39996;
  const point = (radius, height, direction) => [
    x + scale * radius * Math.cos(direction), ground + height * scale,
    z + scale * radius * Math.sin(direction),
  ];
  const face = (a, b, c, tone) => {
    tile.positions.push(...a, ...b, ...c);
    for (let i = 0; i < 3; i++) tile.colors.push(colors[tone].r, colors[tone].g, colors[tone].b);
  };
  if (kind === "grass" || kind === "rush") {
    for (let i = 0; i < 6; i++) {
      const t = angle + i * 2.4;
      face(point(.06, .005, t - 1.57), point(.06, .005, t + 1.57),
        point(.19, .26 + .045 * (i % 5), t), kind==="rush" ? "sage" : "grass");
    }
    return;
  }
  // Folded leaf fans at the same footprint as the full rosettes. The open
  // edges preserve gaps of visible soil between adjacent clumps.
  const leafTop = kind === "ice" ? .13 : .22;
  for (let i = 0; i < 6; i++) {
    const t = angle + i * Math.PI / 3;
    face(point(.03, .015, t), point(.28, leafTop, t + .54),
      point(.41, .075, t - .2), i % 3 === 0 ? "sage" : "leaf");
  }
  // Separate cups or spikes preserve the colored bands without rendering
  // petals and stalks once those features are below a pixel.
  const count = kind === "poppy" ? 2 : 3;
  const height = kind === "ice" ? .24 : kind === "lavender" ? .48 : .53;
  const radius = kind === "ice" ? .098 : kind === "lavender" ? .082 : .15;
  for (let i = 0; i < count; i++) {
    const t = angle + i * 2.39996;
    const [cx, cy, cz] = point(kind === "ice" ? .24 : .17, height * (1 + .08 * (i % 2)), t);
    const rim = Array.from({ length: 3 }, (_, j) => {
      const a = t - j * 2 * Math.PI / 3;
      return [cx + scale * radius * Math.cos(a), cy, cz + scale * radius * Math.sin(a)];
    });
    const crown = [cx, cy + scale * (kind === "lavender" ? .14 : .04), cz];
    for (let j = 0; j < 3; j++) face(rim[j], rim[(j + 1) % 3], crown, kind);
  }
}

export function createFieldnotesDistantDrifts(coast, panorama = false) {
  const near = coast.getObjectByName("Fieldnotes_CoastalDrifts");
  const land = coast.getObjectByName("Fieldnotes_LandSurface");
  const roots = JSON.parse(land.userData.plantRoots);
  const tiles = new Map();
  roots.forEach((root, i) => {
    // The ride sees this entire distant coast at once. Its single batch
    // carries the same roots, folds and species colors as the local tiles.
    const key = panorama ? "Panorama" : [Math.floor(root[0] / tileWidth), Math.floor(root[2] / tileWidth)].join("_");
    if (!tiles.has(key)) tiles.set(key, { positions: [], colors: [] });
    distantPlant(tiles.get(key), root, species[plantKinds[i]], plantRadiiCm[i] / 65, i);
  });
  const distant = new Group();
  distant.name = "Fieldnotes_DistantDrifts";
  distant.visible = false;
  const bounds = new Box3();
  for (const [key, tile] of tiles) {
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new Float32BufferAttribute(tile.positions, 3));
    geometry.setAttribute("color", new Float32BufferAttribute(tile.colors, 3));
    geometry.computeVertexNormals();
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    bounds.union(geometry.boundingBox);
    const mesh = new Mesh(geometry, near.material);
    mesh.name = "Fieldnotes_DistantDrift_" + key;
    mesh.receiveShadow = near.receiveShadow;
    mesh.raycast = near.raycast;
    distant.add(mesh);
  }
  near.parent.add(distant);
  const eye = new Vector3();
  return {
    near, distant,
    update(camera, pixelHeight) {
      eye.setFromMatrixPosition(camera.matrixWorld);
      distant.worldToLocal(eye);
      const distance = bounds.distanceToPoint(eye);
      // A 10 cm floret is a useful measure of the near mesh's extra detail.
      // The metre and pixel bands keep the bridge approach stable on resize,
      // on telephoto views, and as the visitor crosses the switching distance.
      const projected = .1 * pixelHeight * camera.projectionMatrix.elements[5] / (2 * Math.max(distance, .01));
      const far = distant.visible ? distance > 32 && projected < 1.45 : distance > 38 && projected < 1.1;
      near.visible = !far;
      distant.visible = far;
    },
    dispose() {
      for (const child of distant.children) child.geometry.dispose();
    },
  };
}
