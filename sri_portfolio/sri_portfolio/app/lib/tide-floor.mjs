import { Float32BufferAttribute, Vector3 } from "three";
import { islands } from "./tide-survey.mjs";

// One tile per GLB, in survey order. Leave a gutter around each floor to
// protect the outer edge when mipmapping at the doors and from across the bay.
export const tileWidth = 512,
  tileHeight = 344,
  pixelsPerMetre = 20;
export function floorTile(index) {
  const column = index % islands.length;
  const row = Math.floor(index / islands.length);
  return {
    x: row ? 25.5 * islands[column].wing : 0,
    col: column * tileWidth,
    row: row * tileHeight,
  };
}
export const isFloor = (name) => name === "Waxed timber" || name === "Floor";

// GLTF positions are quantized. Transform out of the mesh's own frame
// before placing the buildings at their respective headings.
export function groundFloor(mesh, index, atlas) {
  const geo = mesh.geometry;
  const tile = floorTile(index);
  if (!geo.hasAttribute("uv1")) {
    mesh.updateWorldMatrix(true, false);
    const pos = geo.getAttribute("position");
    const xy = new Float32BufferAttribute(new Float32Array(pos.count * 2), 2);
    const v = new Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
      xy.setXY(
        i,
        (tile.col + tileWidth / 2 + (v.x - tile.x) * pixelsPerMetre) /
          (tileWidth * islands.length),
        (tile.row + tileHeight / 2 + v.z * pixelsPerMetre) / (2 * tileHeight),
      );
    }
    geo.setAttribute("uv1", xy);
  }
  atlas.flipY = false;
  atlas.channel = 1;
  mesh.material.aoMap = atlas;
  mesh.material.aoMapIntensity = 0.88;
}
