import { shorelines } from "./shoreline-contours.mjs";
import { walkingRoutes } from "./world-paths.mjs";

const islands = [
  ["studio", "Home", "#9ba695"],
  ["projects", "Foundry", "#c38e72"],
  ["court", "After Hours", "#d2a398"],
  ["trail", "Out There", "#9baa77"],
  ["future", "Fieldnotes", "#b0a1b9"],
];

function bounds(points) {
  const x = points.map((p) => p[0]),
    z = points.map((p) => p[1]);
  return [Math.min(...x), Math.min(...z), Math.max(...x), Math.max(...z)];
}

export function printWallChart(ctx) {
  const w = 864,
    h = 730;
  const [west, south, east, north] = bounds(
    shorelines.flatMap((s) => s.points),
  );
  const scale = Math.min(
    (w - 124) / (east - west),
    (h - 176) / (north - south),
  );
  const plot = ([x, z]) => [
    (w - (east - west) * scale) / 2 + (x - west) * scale,
    96 + (h - 164 - (north - south) * scale) / 2 + (north - z) * scale,
  ];
  const line = (x, y, xx, yy) => {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(xx, yy);
    ctx.stroke();
  };
  ctx.fillStyle = "#f4e9ca";
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = "#233f39";
  ctx.font = "bold 48px Georgia";
  ctx.fillText("Field Station waters", 35, 57);
  ctx.strokeStyle = "#a6aa94";
  ctx.lineWidth = 1;
  ctx.strokeRect(25, 82, w - 50, h - 128);
  ctx.strokeStyle = "#d1cfb5";
  for (let x = 65; x < w - 31; x += 45) line(x, 82, x, h - 46);
  for (let y = 114; y < h - 50; y += 45) line(25, y, w - 25, y);

  const labels = [];
  for (const [id, label, color] of islands) {
    const { points } = shorelines.find((s) => s.id === id);
    const shape = new Path2D();
    points
      .map(plot)
      .forEach(([x, y], i) => (i ? shape.lineTo(x, y) : shape.moveTo(x, y)));
    shape.closePath();
    ctx.lineJoin = "round";
    for (const [width, ink] of [
      [19, "#c0cebf"],
      [12, "#d2d7c4"],
      [5, "#f6e8c4"],
    ]) {
      ctx.lineWidth = width;
      ctx.strokeStyle = ink;
      ctx.stroke(shape);
    }
    ctx.fillStyle = color;
    ctx.fill(shape);
    ctx.strokeStyle = "#5a6657";
    ctx.lineWidth = 2;
    ctx.stroke(shape);
    const [x0, z0, x1, z1] = bounds(points);
    labels.push([label, ...plot([(x0 + x1) / 2, (z0 + z1) / 2])]);
  }
  ctx.lineWidth = 3.2;
  ctx.strokeStyle = "#52685c";
  ctx.setLineDash([7, 5]);
  for (const route of walkingRoutes.filter((route) => !route.authored)) {
    ctx.beginPath();
    route.curve.getSpacedPoints(52).forEach((v, i) => {
      const [x, y] = plot([v.x, v.z]);
      if (i) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    });
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.font = "bold 31px Georgia";
  ctx.textAlign = "center";
  ctx.fillStyle = "#1e332e";
  ctx.strokeStyle = "#efe5c9";
  ctx.lineWidth = 4;
  for (const [label, x, y] of labels) {
    ctx.strokeText(label, x, y);
    ctx.fillText(label, x, y);
  }
  // The station and SF solar axes both put north on positive world Z.
  ctx.font = "bold 25px Georgia";
  ctx.fillText("N", w - 79, 124);
  const needle = new Path2D();
  needle.moveTo(w - 79, 130);
  needle.lineTo(w - 71, 172);
  needle.lineTo(w - 79, 163);
  needle.lineTo(w - 87, 172);
  needle.closePath();
  ctx.fill(needle);
  ctx.textAlign = "left";
  ctx.font = "21px Georgia";
  ctx.fillText("Dotted lines show crossings", 37, h - 15);
  const right = w - 36,
    bar = 50 * scale;
  ctx.strokeStyle = "#33453c";
  ctx.lineWidth = 3;
  line(right - bar, h - 29, right, h - 29);
  for (const x of [right - bar, right]) line(x, h - 35, x, h - 24);
  ctx.textAlign = "right";
  ctx.font = "16px Georgia";
  ctx.fillText("50 m", right, h - 7);
}
