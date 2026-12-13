import { history as career } from "../json/personal.js";
import { neighborhood } from "./tide-neighborhood.mjs";
import { harnessModules } from "./tide-quarters.mjs";
import { globalPoint, survey } from "./tide-survey.mjs";
import { Vector3 } from "three";

// Print proportions match the gallery's frames in the exported GLB.
// Rows use the same ordering in the notes, the artwork and pointer tests.
export const gallery = Object.fromEntries(
  neighborhood.stops
    .filter((stop) => ["experience", "college"].includes(stop.id))
    .map((stop) => {
      const experience = stop.id === "experience";
      const records = (experience ? [0, 2, 5] : [1, 3, 4]).map(
        (i) => career[i],
      );
      return [
        stop.id,
        {
          center: stop.target,
          title: experience ? "Experience" : "Arizona State",
          ink: experience ? "#133940" : "#692e30",
          accent: experience ? "#aaccc6" : "#fcc382",
          width: 2.019,
          height: 1.258,
          records,
        },
      ];
    }),
);

const switches = harnessModules.map(
  ({ center }) => new Vector3(...globalPoint(survey.foundry, center)),
);
export function selectedObject(ray, id) {
  if (id === "workshop") {
    const hit = switches.findIndex((p) => ray.distanceToPoint(p) < 0.242);
    return hit < 0 ? undefined : hit;
  }
  const print = gallery[id];
  if (!print || ray.direction.x >= -0.001) return;
  const [x, y, z] = print.center;
  const d = (x + 0.008 - ray.origin.x) / ray.direction.x;
  if (d <= 0) return;
  const u = 0.5 + (z - ray.origin.z - d * ray.direction.z) / print.width;
  const v = 0.5 + (y - ray.origin.y - d * ray.direction.y) / print.height;
  if (u < 0 || u > 0.67 || v < 0.345 || v >= 0.958) return;
  return Math.min(2, Math.floor((v - 0.345) / 0.204));
}

export function drawPrint(ctx, print, active) {
  const { title, ink, accent, records } = print;
  // Keep the paper below the bloom threshold, even under the picture light.
  const paper = "#e5dbc4";
  const rect = (x, y, w, h, c) => {
    ctx.fillStyle = c;
    ctx.fillRect(x, y, w, h);
  };
  const label = (text, x, y, size, color, family = "Arial", width = 940) => {
    ctx.fillStyle = color;
    ctx.font = size + "px " + family;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(text, x, y, width);
  };
  rect(0, 0, 1600, 1000, paper);
  rect(1058, 0, 542, 1000, ink);
  label(
    title === "Experience"
      ? "01    /    AI ENGINEERING"
      : "02    /    TEMPE, ARIZONA",
    80,
    95,
    32,
    ink,
    "monospace",
  );
  label(title, 70, 221, 133, ink, "Georgia");
  for (let i = 0; i < 3; i++) {
    const top = 345 + 204 * i;
    const selected = i === active,
      text = selected ? paper : ink,
      row = records[i];
    rect(56, top, 948, 2, "#c8bdaa");
    if (selected) rect(56, top, 948, 203, ink);
    label(
      "0" + (i + 1),
      84,
      top + 69,
      31,
      selected ? accent : ink,
      "monospace",
    );
    label(row.name, 164, top + 69, 52, text, "system-ui", 805);
    label(
      row.role,
      164,
      top + 140,
      39,
      selected ? accent : "#302b25",
      "system-ui",
      790,
    );
  }
  const sunX = 1204 + active * 114,
    sunY = 230 - active * 42;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 76, 0, Math.PI * 2);
  ctx.fillStyle = accent;
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 3;
  for (let j = 0; j < 46; j++) {
    ctx.beginPath();
    for (let i = 0; i <= 54; i++) {
      const dx = i - 15 - active * 11;
      const y =
        title === "Experience"
          ? 530 + 13 * j + 128 * Math.sin(dx * 0.104 + j * 0.074)
          : 350 +
            14 * j +
            Math.abs(dx) * 6 +
            44 * Math.sin(i * 0.24 + j * 0.043);
      const x = 1058 + i * 10.1;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
}
