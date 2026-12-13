import { BufferGeometry, Float32BufferAttribute, Vector3 } from "three";
import { madeWorkbench } from "./made-workbench.mjs";

export const folioSite = {
  x: madeWorkbench.table.center[0], y: madeWorkbench.tableTop, z: 46.76,
  halfWidth: .465, height: .58, tilt: -.81, lift: .031, boardBack: -.018,
  view: {
    position: [30.04,3.06,47.74], target: [30,2.53,46.55], fov: 44,
    portrait: {position: [30.01,3.12,48.20], target: [30,2.51,46.51], fov: 67},
  },
};

export function folioWorldPoint(x, y, z) {
  return new Vector3(x, y, z).applyAxisAngle(new Vector3(1, 0, 0), folioSite.tilt)
    .add(new Vector3(folioSite.x, folioSite.y + folioSite.lift, folioSite.z));
}

// Both signatures share a recessed sewn gutter. The ink follows the bowed paper.
export function folioSheet(side) {
  const positions = [], uvs = [], indices = [];
  const across = 14, up = 6;
  for (let row = 0; row <= up; row++) {
    for (let col = 0; col <= across; col++) {
      const u = col / across, v = row / up;
      const curve = .028 * Math.sin(Math.PI * u) ** .7 + .006 * u ** 3 * Math.cos(v * Math.PI);
      positions.push(side * (.003 + u * folioSite.halfWidth), v * folioSite.height, curve);
      uvs.push(.5 + side * u * .5, v);
    }
  }
  for (let j = 0; j < up; j++) for (let i = 0; i < across; i++) {
    const a = j * (across + 1) + i, b = a + 1, c = a + across + 1, d = c + 1;
    if (side === 1) indices.push(a, b, c, b, d, c);
    else indices.push(a, c, b, b, c, d);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

// The outer corner peels ahead of the spine, then settles onto the left leaf.
export function curlFolioPage(rest, sheet, progress) {
  const source = rest.attributes.position, target = sheet.attributes.position;
  const uv = sheet.attributes.uv, originalUV = rest.attributes.uv;
  const back = progress > .5;
  for (let i = 0; i < source.count; i++) {
    const x = source.getX(i), y = source.getY(i), u = originalUV.getX(i);
    const angle = Math.PI * progress + .48 * Math.sin(Math.PI * progress) * (u * 2 - 1) * (.45 + .55 * y / folioSite.height);
    target.setXYZ(i, x * Math.cos(angle), y, .002 + source.getZ(i) + x * Math.sin(angle));
    uv.setX(i, back ? 1 - u : u);
  }
  target.needsUpdate = uv.needsUpdate = true;
  sheet.computeVertexNormals();
}

export function folioCradle() {
  const positions = [], indices = [];
  for (const x of [-.31, .31]) {
    const start = positions.length / 3;
    for (const edge of [-.016, .016]) {
      const near = folioWorldPoint(x + edge, 0, folioSite.boardBack);
      const far = folioWorldPoint(x + edge, folioSite.height - .045, folioSite.boardBack);
      const p = x + edge, a = near.z - folioSite.z, b = far.z - folioSite.z;
      positions.push(p, 0, a, p, 0, b, p, far.y - folioSite.y, b, p, near.y - folioSite.y, a);
    }
    for (const i of [0,1,2,0,2,3,4,6,5,4,7,6,0,5,1,0,4,5,1,6,2,1,5,6,2,7,3,2,6,7,3,4,0,3,7,4])
      indices.push(start + i);
  }
  // The first cap faces away from the right-hand rail.
  indices.reverse();
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}
