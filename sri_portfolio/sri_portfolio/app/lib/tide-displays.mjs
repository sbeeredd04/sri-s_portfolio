import { stagedDiff, draft, revision } from "./tide-review.mjs";
import {
  CanvasTexture,
  Group,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  SRGBColorSpace,
} from "three";
import { gallery, drawPrint } from "./tide-gallery.mjs";
import { projects, shows } from "../json/personal.js";
import { showClips } from "../json/show-clips.mjs";
import { quarterScreens, harnessModules } from "./tide-quarters.mjs";
import { globalPoint, survey } from "./tide-survey.mjs";

const mono = '"SFMono-Regular", Menlo, Consolas, monospace';
const serif = 'Georgia, "Times New Roman", serif';
const sans = "Helvetica, Arial, sans-serif";

function type(
  ctx,
  text,
  x,
  y,
  size,
  color,
  family,
  maxWidth,
  align = "center",
  weight = 400,
) {
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.font = `${weight} ${size}px ${family}`;
  const measured = ctx.measureText(text).width;
  if (measured > maxWidth)
    ctx.font = `${weight} ${Math.floor((size * maxWidth) / measured)}px ${family}`;
  ctx.fillText(text, x, y);
}
// The current GLBs predate the standalone review exercise. Reprint only the
// console labels once on their shared sRGB sheets, leaving the book, chassis
// and system monitors intact. No additional materials or textures per frame.
// Retire this compatibility pass after the next export of both Foundry GLBs.
const reprinted = new WeakSet();
export function printReviewAtlas(map, quarter) {
  if (!map || reprinted.has(map)) return;
  const image = map.image;
  if (image?.width !== 1536 || image.height !== 1024) return;
  const sheet = document.createElement("canvas");
  sheet.width = image.width;
  sheet.height = image.height;
  const ctx = sheet.getContext("2d", { alpha: false });
  if (!ctx) return;
  ctx.drawImage(image, 0, 0);
  if (quarter) {
    ctx.fillStyle = "#081924";
    ctx.fillRect(284, 55, 968, 70);
    type(
      ctx,
      "AI REVIEW    /    ILLUSTRATIVE TRACE",
      768,
      89,
      37,
      "#f6af64",
      mono,
      950,
      "center",
      700,
    );
  } else {
    const paper = "#f7e9c9",
      ice = "#b2f8e1";
    ctx.fillStyle = "#101e31";
    ctx.fillRect(1027, 8, 508, 66);
    ctx.fillRect(1027, 131, 508, 78);
    ctx.fillRect(1027, 221, 508, 246);
    const label = (x, y, text, size, color = ice, align = "left") =>
      type(ctx, text, x, y, size, color, mono, 456, align, 700);
    label(1051, 42, "AI REVIEW", 26, paper);
    label(1503, 42, "EXAMPLE", 22, ice, "right");
    ["Input", "Draft", "Diff", "Check", "Review"].forEach((text, i) =>
      label(1088 + 95 * i, 158, text, 19, ice, "center"),
    );
    label(1050, 252, "DRAFT MESSAGE", 21, "#ffbe66");
    label(1050, 302, "Improve search", 31, paper);
    label(1050, 341, "and ranking", 31, paper);
    ctx.fillStyle = "#355372";
    ctx.fillRect(1050, 385, 464, 2);
    label(1050, 425, "UNCHECKED", 23);
    label(1511, 425, "SAMPLE", 22, ice, "right");
  }
  // Color and emission share the same map. Keep its UV origin, sampling,
  // mipmaps and color space exactly as GLTFLoader configured them.
  map.image = sheet;
  map.needsUpdate = true;
  reprinted.add(map);
}

function line(ctx, points, color, width = 3) {
  ctx.beginPath();
  for (const [x, y] of points) ctx.lineTo(x, y);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}
function circle(ctx, x, y, radius, fill, stroke, width = 3) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, 2 * Math.PI);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = width;
  ctx.stroke();
}
const number = (index) => String(index + 1).padStart(2, "0");

// The lobby's printed programme gives way to an original title card on the
// real screen. The clips themselves remain linked to their official channels.
const films = [
  ["#291423", "#853840", "#f59c73"],
  ["#111e38", "#1d5262", "#83d3c5"],
  ["#331328", "#933934", "#ffb558"],
  ["#221633", "#6c3460", "#e89fb2"],
  ["#181e34", "#604455", "#e3ad67"],
];
function cinema(ctx, index) {
  const show = shows[index],
    clip = showClips[index];
  const subtitle = clip.title.slice(show.length).replace(/^[ ·]+/, "");
  const [dark, mid, accent] = films[index];
  const ivory = "#ffe5b4",
    gold = "#f3b676";
  const sky = ctx.createRadialGradient(768, 749, 50, 768, 620, 881);
  sky.addColorStop(0, mid);
  sky.addColorStop(1, dark);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 1536, 864);
  ctx.save();
  ctx.globalAlpha = 0.19;
  for (let j = 0; j < 44; j++) {
    const angle = (j * Math.PI) / 44;
    ctx.beginPath();
    ctx.moveTo(768, 784);
    ctx.arc(768, 784, 1180, -angle - 0.028, -angle);
    ctx.fillStyle = dark;
    ctx.fill();
  }
  ctx.globalAlpha = 0.58;
  for (let j = 0; j < 8; j++) {
    ctx.beginPath();
    ctx.ellipse(768, 804, 538 + j * 32, 644 + j * 19, 0, Math.PI, 2 * Math.PI);
    ctx.strokeStyle = accent;
    ctx.lineWidth = j === 7 ? 4 : 2;
    ctx.stroke();
  }
  ctx.restore();
  for (const inset of [29, 41]) {
    ctx.strokeStyle = gold;
    ctx.lineWidth = inset === 29 ? 4 : 2;
    ctx.strokeRect(inset, inset, 1536 - 2 * inset, 864 - 2 * inset);
  }
  // Film sprockets frame each side. Keep the titles inside the portrait crop.
  for (const x of [62, 1445]) {
    for (let j = 0; j < 17; j++) {
      ctx.fillStyle = accent;
      ctx.fillRect(x, 67 + 44.6 * j, 29, 16);
    }
  }
  type(
    ctx,
    `COMFORT SHOWS    ${number(index)} / ${number(shows.length - 1)}`,
    768,
    246,
    35,
    gold,
    mono,
    630,
  );
  const words = show.split(" ");
  const split = words.length > 2 ? Math.ceil(words.length / 2) : 0;
  const title = split
    ? [words.slice(0, split).join(" "), words.slice(split).join(" ")]
    : [show];
  ctx.save();
  ctx.shadowColor = dark;
  ctx.shadowOffsetY = 8;
  for (const [i, text] of title.entries()) {
    type(
      ctx,
      text,
      768,
      435 + (i - (title.length - 1) * 0.5) * 121,
      title.length === 1 ? 146 : 119,
      ivory,
      serif,
      1032,
    );
  }
  ctx.restore();
  line(
    ctx,
    [
      [491, 605],
      [1045, 605],
    ],
    gold,
    3,
  );
  type(
    ctx,
    subtitle.charAt(0).toUpperCase() + subtitle.slice(1),
    768,
    677,
    50,
    ivory,
    serif,
    925,
  );
  type(ctx, clip.source, 768, 768, 30, gold, mono, 810);
}

const systems = [
  { id: "aether", steps: ["Question", "Branch", "Compare"], mark: "#76deee" },
  { id: "agentex", steps: ["LaTeX", "Editor", "PDF"], mark: "#87e8b1" },
  { id: "gitcue", steps: ["Edits", "Wait", "Commit"], mark: "#ffbc78" },
].map((s) => ({ ...s, project: projects.find((p) => p.id === s.id) }));

const mint = "#ccf4e5",
  gold = "#ffbb6a",
  navy = "#0c1928";
function monitor(ctx, index, side) {
  const { project, steps, mark } = systems[index];
  ctx.fillStyle = navy;
  ctx.fillRect(0, 0, 768, 420);
  ctx.fillStyle = "#273c50";
  for (let j = 0; j < 42; j++)
    for (let i = 0; i < 22; i++)
      ctx.fillRect(10 + j * 18, 10 + i * 19, 2.6, 2.6);
  line(
    ctx,
    [
      [26, 93],
      [742, 93],
    ],
    "#385169",
    2,
  );
  type(
    ctx,
    side ? "TOOLS" : "PROJECT",
    31,
    49,
    30,
    gold,
    mono,
    340,
    "left",
    600,
  );
  type(
    ctx,
    side ? "REPOSITORY" : number(index),
    737,
    49,
    30,
    mark,
    mono,
    340,
    "right",
    600,
  );
  if (side) {
    // The fifth tool used to fall below the bottom of the physical display.
    const pitch = 296 / project.stack.length;
    const row = Math.min(52, pitch - 8);
    for (const [i, skill] of project.stack.entries()) {
      const y = 247 + pitch * (i - (project.stack.length - 1) / 2);
      ctx.fillStyle = "#163348";
      ctx.fillRect(30, y - row / 2, 257, row);
      type(ctx, skill, 158, y, 31, mint, sans, 232);
      line(
        ctx,
        [
          [287, y],
          [320, y],
          [370, 247],
          [424, 247],
        ],
        mark,
        3,
      );
      circle(ctx, 318, y, 6, navy, mark);
    }
    circle(ctx, 370, 247, 10, gold, navy);
    ctx.fillStyle = "#1b3445";
    ctx.fillRect(424, 184, 315, 127);
    const [, owner, repo] = new URL(project.url).pathname.split("/");
    type(ctx, owner + "/", 448, 218, 28, mint, mono, 264, "left");
    type(ctx, repo, 448, 267, 46, mark, sans, 266, "left", 600);
    return;
  }
  type(
    ctx,
    project.name.split(" / ")[0],
    384,
    160,
    73,
    mint,
    sans,
    618,
    "center",
    600,
  );
  const lanes = [
    [
      [
        [108, 272],
        [242, 272],
        [309, 233],
        [451, 233],
        [521, 272],
        [660, 272],
      ],
      [
        [108, 272],
        [242, 272],
        [309, 311],
        [451, 311],
        [521, 272],
        [660, 272],
      ],
    ],
    [
      [
        [108, 272],
        [660, 272],
      ],
      [
        [213, 222],
        [269, 222],
        [321, 272],
      ],
    ],
    [
      [
        [108, 272],
        [660, 272],
      ],
      [
        [423, 272],
        [423, 222],
        [230, 222],
        [230, 272],
      ],
    ],
  ];
  for (const [j, path] of lanes[index].entries()) {
    line(ctx, path, j === 0 ? mark : gold, 5);
    if (j === 1 && index === 1) circle(ctx, ...path[0], 9, navy, gold);
  }
  const nodes =
    index === 0
      ? [
          [108, 272],
          [383, 233],
          [383, 311],
          [660, 272],
        ]
      : [
          [108, 272],
          [383, 272],
          [660, 272],
        ];
  for (const [x, y] of nodes)
    circle(ctx, x, y, 14, navy, y === 311 ? gold : mark, 5);
  for (const [i, step] of steps.entries())
    type(ctx, step, 108 + i * 276, 365, 35, mint, sans, 202);
}

// A worked example only. These are scripted inputs, model outputs and checks.
// No repository access, model request, commit or approval is performed.

const exampleTrace = [
  {
    state: "READ ONLY",
    lines: ["Draft a commit message.", "Use the staged diff as evidence."],
    note: "The developer decides what to commit.",
  },
  {
    state: "UNCHECKED DRAFT",
    lines: [draft],
    note: "The model’s proposal still needs evidence.",
  },
  {
    state: "READ ONLY",
    lines: stagedDiff,
    note: "git diff --cached -- notes/search.ts",
  },
  {
    state: "notes/search.ts",
    lines: stagedDiff,
    note: "Does this edit change how search results are ranked?",
  },
  {
    state: "REVIEW COMPLETE",
    lines: [revision],
    note: "No evidence of a ranking change.",
  },
];
// A working example on the approach. Keep the concrete diff visible even
// before the camera docks. No redraws or texture uploads between selections.
function invitation(ctx) {
  ctx.fillStyle = "#112126";
  ctx.fillRect(0, 0, 1344, 618);
  ctx.fillStyle = "#ffb671";
  ctx.fillRect(0, 0, 16, 618);
  type(
    ctx,
    "AI REVIEW    /    WORKED EXAMPLE",
    72,
    70,
    34,
    "#ffc078",
    mono,
    1000,
    "left",
    600,
  );
  type(
    ctx,
    "Would you ship this?",
    67,
    191,
    109,
    "#fff9ed",
    serif,
    1216,
    "left",
  );
  ctx.fillStyle = "#22373a";
  ctx.fillRect(70, 290, 1208, 1);
  type(ctx, "notes/search.ts", 75, 355, 35, "#c9ddd6", mono, 580, "left");
  type(ctx, stagedDiff[1], 73, 440, 60, "#98efcf", mono, 1200, "left");
  type(
    ctx,
    "Follow the diff from model to human review.",
    75,
    553,
    46,
    "#fffbec",
    sans,
    1200,
    "left",
  );
}
function harness(ctx, index) {
  const entry = exampleTrace[index];
  const accent = index === 4 ? gold : "#91e6ce";
  const light = "#edfaf6";
  ctx.fillStyle = "#112126";
  ctx.fillRect(0, 0, 1344, 618);
  type(
    ctx,
    "AI REVIEW   /   ILLUSTRATIVE TRACE",
    64,
    61,
    33,
    "#adcece",
    mono,
    900,
    "left",
  );
  type(
    ctx,
    number(index) + " / 05",
    1280,
    61,
    35,
    accent,
    mono,
    215,
    "right",
    600,
  );
  for (let k = 0; k < harnessModules.length; k++) {
    ctx.fillStyle = k < index ? "#40868b" : k === index ? accent : "#1d3d4e";
    ctx.fillRect(64 + 245 * k, 113, 231, 9);
  }
  type(
    ctx,
    harnessModules[index].label,
    64,
    215,
    91,
    light,
    serif,
    664,
    "left",
    600,
  );
  type(ctx, entry.state, 1272, 215, 39, accent, mono, 490, "right", 600);
  ctx.fillStyle = "#1b3236";
  ctx.fillRect(64, 296, 1216, 186);
  ctx.fillStyle = accent;
  ctx.fillRect(64, 296, 8, 186);
  for (const [j, line] of entry.lines.entries()) {
    const isDiff = entry.lines === stagedDiff;
    const tone = isDiff ? ["#ffa78a", "#85eeae"][j] : light;
    type(
      ctx,
      line,
      106,
      389 + (j - (entry.lines.length - 1) * 0.5) * 76,
      entry.lines.length === 1 ? 69 : 57,
      tone,
      isDiff ? mono : sans,
      1118,
      "left",
      500,
    );
  }
  type(
    ctx,
    entry.note,
    64,
    551,
    44,
    mint,
    index === 2 ? mono : sans,
    1216,
    "left",
  );
}

function placePanel(mesh, island, face) {
  const [x, y, z] = face.center;
  mesh.position.set(...globalPoint(island, [x, y, z + 0.008]));
  mesh.rotation.y = island.yaw;
}

export function displays() {
  const group = new Group();
  group.name = "Exhibit displays";
  const panels = new Map();
  let current,
    selection,
    approaching,
    disposed = false;
  // Allocate only for a visited exhibit. A selection reuses its canvas, texture
  // and material, so no fonts, videos or network assets enter the render loop.
  function panel(island, face, width, height) {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) return null;
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = 4;
    const material = new MeshBasicMaterial({
      map: texture,
      toneMapped: false,
      fog: false,
    });
    const mesh = new Mesh(new PlaneGeometry(face.width, face.height), material);
    placePanel(mesh, island, face);
    group.add(mesh);
    return { mesh, ctx, texture };
  }
  function update(stop, item = 0, preview = false) {
    if (disposed) return;
    const print = gallery[stop];
    const limit = print
      ? print.records.length
      : stop === "workshop"
        ? exampleTrace.length
        : stop === "systems"
          ? systems.length
          : stop === "cinema"
            ? showClips.length
            : 0;
    if (!Number.isInteger(item) || item < 0 || item >= limit) stop = undefined;
    if (
      stop === current &&
      (!stop || (item === selection && approaching === preview))
    )
      return;
    current = stop;
    selection = item;
    approaching = preview;
    for (const [id, list] of panels)
      for (const p of list) if (p) p.mesh.visible = stop === id;
    if (!stop) return;
    if (!panels.has(stop)) {
      let list;
      if (print) {
        const sheet = panel(survey.home, print, 1600, 1000);
        if (sheet) {
          sheet.mesh.rotation.y = Math.PI / 2;
          sheet.mesh.position.set(...print.center);
          sheet.mesh.position.x += 0.008;
        }
        list = [sheet];
      } else if (stop === "workshop") {
        list = [
          panel(survey.foundry, quarterScreens.workshop, 1344, 618),
          panel(survey.foundry, harnessModules[item], 64, 4),
        ];
      } else if (stop === "cinema") {
        list = [panel(survey["after-hours"], quarterScreens.cinema, 1536, 864)];
      } else {
        list = quarterScreens.systems.map((face) =>
          panel(survey.foundry, face, 768, 420),
        );
      }
      panels.set(stop, list);
    }
    for (const [side, display] of panels.get(stop).entries()) {
      if (!display) continue;
      const { mesh, ctx, texture } = display;
      if (print) drawPrint(ctx, print, item);
      else if (stop === "cinema") cinema(ctx, item);
      else if (stop === "systems") monitor(ctx, item, side);
      else if (!side) preview ? invitation(ctx) : harness(ctx, item);
      else {
        placePanel(mesh, survey.foundry, harnessModules[item]);
        ctx.fillStyle = item === 4 ? gold : "#76deee";
        ctx.fillRect(0, 0, 64, 4);
      }
      texture.needsUpdate = true;
    }
  }
  function sync(view, placeId, { stop, item, nearestExhibit }) {
    if (view === "desk") return update(stop, item || 0);
    if (view === "walk" && placeId === "foundry") {
      // Show Aether's workflow as visitors approach. The first desk view
      // uses these same two textures without a second upload.
      if (nearestExhibit === "systems") return update("systems", 0);
      if (nearestExhibit === "workshop") return update("workshop", 0, true);
    }
    update(undefined);
  }
  function dispose() {
    if (disposed) return;
    disposed = true;
    for (const list of panels.values())
      for (const display of list) {
        if (!display) continue;
        const { mesh, texture } = display;
        mesh.geometry.dispose();
        mesh.material.dispose();
        texture.dispose();
      }
    panels.clear();
    group.clear();
  }
  return { group, update, sync, dispose };
}
