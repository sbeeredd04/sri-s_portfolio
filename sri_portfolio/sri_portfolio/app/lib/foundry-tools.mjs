import { CylinderGeometry } from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { madeCampus } from "./made-campus-data.mjs";
import { tools } from "./tech-plan.mjs";

// The replacement occupies the existing authored tool-wall reservation. The
// content, surface, camera and hit target share this one island-local datum.
const anchor = madeCampus.anchors.Made_ToolsAnchor;
export const foundryTools = {
  replacedMesh: "Made_ToolsWallFiveBlankTiles",
  center: [anchor[0], anchor[1] - 0.2, anchor[2] - 0.2],
  ground: madeCampus.anchors.Made_L2LandingAnchor[1],
  size: [4, 2.4, 0.18],
  surface: [anchor[0], anchor[1] - 0.2, anchor[2] - 0.2 + 0.104],
  surfaceSize: [3.8, 2.2],
  items: tools.map(({ id, name, role }) => ({ id, name, role })),
  view: {
    position: [anchor[0] + 3, anchor[1] + 0.5, anchor[2] + 4.8],
    target: [anchor[0], anchor[1] - 0.3, anchor[2]],
    fov: 44,
    portrait: {
      position: [anchor[0] + 3.5, anchor[1] + 0.6, anchor[2] + 6.1],
      target: [anchor[0], anchor[1] - 0.3, anchor[2]],
      fov: 66,
    },
  },
};

export function buildFoundryTools() {
  const { center, ground, size } = foundryTools;
  const wood = new RoundedBoxGeometry(...size, 2, 0.035);
  wood.translate(...center);
  const parts = [];
  const top = center[1] + size[1] / 2 - 0.12;
  for (const offset of [-1.5, 1.5]) {
    const pole = new CylinderGeometry(0.028, 0.045, top - ground, 8);
    pole.translate(center[0] + offset, (ground + top) / 2, center[2] - 0.035);
    parts.push(pole.toNonIndexed());
    pole.dispose();
  }
  const metal = mergeGeometries(parts);
  parts.forEach((g) => g.dispose());
  return { wood, metal };
}

export function drawFoundryTools(ctx, font = "sans-serif") {
  const width = 1200, height = 696;
  ctx.fillStyle = "#f0e8d9";
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = "#2f493e";
  ctx.font = `600 56px ${font}`;
  ctx.fillText("Tools behind the work", 55, 86);
  ctx.fillStyle = "#ac7849";
  ctx.fillRect(55, 113, 1090, 3);
  foundryTools.items.forEach((item, index) => {
    const top = 139 + index * 104;
    ctx.fillStyle = index % 2 ? "#e7decd" : "#ece3d3";
    ctx.fillRect(40, top, 1120, 94);
    ctx.fillStyle = "#2f493e";
    ctx.font = `600 50px ${font}`;
    ctx.fillText(item.name, 62, top + 61);
    ctx.fillStyle = "#5d6255";
    ctx.font = `400 36px ${font}`;
    ctx.fillText(item.role, 380, top + 58, 745);
  });
}
