import { studioTest } from "./tide-studio-test.mjs";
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
import { allProjects, shows } from "../json/personal.js";
import { itemIds, readingList } from "./tide-items.mjs";
import { showClips } from "../json/show-clips.mjs";
import {
  quarterScreens,
  harnessModules,
  printDepth,
} from "./tide-quarters.mjs";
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
// The two main bench monitors share an atlas with the review console.
// Keep its printer with the cached GLTF texture across scene remounts.
const reprinted = new WeakMap();
export function printReviewAtlas(map, quarter) {
  if (!map) return;
  if (reprinted.has(map)) return reprinted.get(map);
  const image = map.image;
  if (image?.width !== 1536 || image.height !== 1024) return;
  const sheet = document.createElement("canvas");
  sheet.width = image.width;
  sheet.height = image.height;
  const ctx = sheet.getContext("2d", { alpha: false });
  if (!ctx) return;
  ctx.drawImage(image, 0, 0);
  let selectBench;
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
    selectBench = benchPrinter(map, ctx);
  }
  // Color and emission share the same map. Keep its UV origin, sampling,
  // mipmaps and color space exactly as GLTFLoader configured them.
  map.image = sheet;
  if (selectBench) selectBench(0);
  else map.needsUpdate = true;
  reprinted.set(map, selectBench);
  return selectBench;
}

// Each cover is a small editorial composition. The full, accessible title
// and link are always available on the adjacent reading card.
const covers = {
  "proof-of-a-fix": ["Proof of", "a fix", "#243d99", "#ff9a65"],
  "agentic-software-factory": ["When agents", "do more", "#352d63", "#f3b5ff"],
  "agent-wars": ["Agent", "Wars", "#722f24", "#ffba79"],
  "portable-context": ["Sharing", "context", "#174950", "#a4ebe9"],
  expertise: ["What makes", "an expert?", "#2b3166", "#ffe575"],
  "steering-agents": ["Steering a", "coding agent", "#30225a", "#ffb9d4"],
};

export function readerPrinter(map) {
  if (!map) return;
  if (reprinted.has(map)) return reprinted.get(map);
  if (map.image?.width !== 1536 || map.image.height !== 1024) return;
  // Keep the notebook, camera and film on their original atlas and sampler.
  // Only materialise the canvas when a visitor opens the desk.
  let ctx,
    last = -1;
  const choose = (index) => {
    const entry = readingList[index];
    if (!entry || index === last) return;
    if (!ctx) {
      const source = map.image;
      const sheet = document.createElement("canvas");
      sheet.width = source.width;
      sheet.height = source.height;
      ctx = sheet.getContext("2d", { alpha: false });
      if (!ctx) return;
      ctx.drawImage(source, 0, 0);
      map.image = sheet;
    }
    last = index;
    const [a, b, bg, accent] = covers[entry.id] || [
      entry.title,
      "",
      "#23366d",
      "#ffc496",
    ];
    ctx.save();
    ctx.translate(0, 650);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 555, 373);
    const cream = "#fff7e4";
    type(
      ctx,
      entry.source.toUpperCase(),
      31,
      49,
      30,
      cream,
      mono,
      238,
      "left",
      700,
    );
    type(
      ctx,
      index + 1 + " / " + readingList.length,
      523,
      49,
      30,
      cream,
      mono,
      179,
      "right",
      700,
    );
    type(ctx, a, 25, 134, 96, cream, sans, 498, "left", 700);
    type(ctx, b, 25, 227, 96, cream, sans, 498, "left", 700);
    // A grease-pencil line under the last word becomes the turn arrow.
    ctx.strokeStyle = accent;
    ctx.lineWidth = 9;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(32, 302);
    ctx.bezierCurveTo(162, 264 + index * 8, 278, 333, 372, 303);
    ctx.stroke();
    line(
      ctx,
      [
        [436, 305],
        [516, 305],
      ],
      cream,
      9,
    );
    line(
      ctx,
      [
        [485, 275],
        [518, 305],
        [485, 335],
      ],
      cream,
      9,
    );
    ctx.restore();
    map.needsUpdate = true;
  };
  reprinted.set(map, choose);
  return choose;
}

// The two screens are separate UV rectangles on Night_console in tide_home.py.
// Repaint the shared color and emission texture only when a visitor runs a
// test. There is no extra plane to drift off the curved glass when orbiting.
export function studioPrinter(map) {
  if (!map) return;
  if (reprinted.has(map)) return reprinted.get(map);
  const source = map.image;
  if (source?.width !== 1428 || source.height !== 520) return;
  let canvas, last;
  const update = (step) => {
    if (last === step) return;
    if (step === undefined) {
      map.image = source;
      canvas = undefined;
    } else {
      if (!canvas) {
        canvas = document.createElement("canvas");
        canvas.width = source.width;
        canvas.height = source.height;
      }
      const ctx = canvas.getContext("2d", { alpha: false });
      if (!ctx) return;
      drawStudioTest(ctx, studioTest(step));
      map.image = canvas;
    }
    last = step;
    map.needsUpdate = true;
  };
  reprinted.set(map, update);
  return update;
}

function drawStudioTest(ctx, trial) {
  const ink = "#08181f",
    mint = "#98edd6",
    white = "#fff8ea",
    amber = "#ffb578";
  const sub = "#a4b9bd",
    rule = "#375058";
  const label = (text, x, y, size, width, color, font = sans) =>
    type(ctx, text, x, y, size, color, font, width, "left", 600);
  const value = (text, x, y, color) => {
    // Two visible markers show why the original string fails the exact match.
    const spaces = text !== text.trim();
    type(ctx, text.trim(), x, y, 66, color, mono, 140, "center", 600);
    if (spaces) {
      for (const side of [-1, 1]) {
        const l = x + side * 91;
        line(
          ctx,
          [
            [l - 14, y + 9],
            [l - 14, y + 22],
            [l + 14, y + 22],
            [l + 14, y + 9],
          ],
          amber,
          6,
        );
      }
    }
  };
  ctx.fillStyle = ink;
  ctx.fillRect(0, 0, 1428, 520);
  label(
    trial.ready ? "NOTE SEARCH" : "SOFTWARE FACTORY",
    46,
    55,
    36,
    635,
    sub,
    mono,
  );
  label(trial.title, 42, 135, 78, 681, white);
  ctx.fillStyle = mint;
  ctx.fillRect(742, 67, 308, 96);
  type(ctx, trial.action, 896, 117, 48, ink, sans, 271, "center", 700);
  for (const [i, [name, output]] of [
    ["Original", trial.before],
    ["Patch", trial.after],
  ].entries()) {
    const y = 259 + i * 111;
    const fail = i === 0 && trial.caught;
    const tint = trial.ready ? sub : fail ? amber : mint;
    line(
      ctx,
      [
        [44, y - 57],
        [1052, y - 57],
      ],
      rule,
      4,
    );
    label(name, 44, y, 56, 326, white);
    if (trial.ready) {
      label(i === 0 ? "Lowercase" : "Trim + lowercase", 422, y, 51, 610, sub);
      continue;
    }
    value(output, 550, y, tint);
    if (fail) {
      line(
        ctx,
        [
          [796, y - 18],
          [832, y + 18],
        ],
        tint,
        9,
      );
      line(
        ctx,
        [
          [796, y + 18],
          [832, y - 18],
        ],
        tint,
        9,
      );
    } else {
      line(
        ctx,
        [
          [791, y],
          [809, y + 16],
          [837, y - 17],
        ],
        tint,
        9,
      );
    }
    label(fail ? "Fail" : "Pass", 859, y, 58, 191, tint);
  }
  // The portrait readout remains visible even when the guide is folded.
  ctx.fillStyle = "#102b33";
  ctx.fillRect(1111, 0, 317, 520);
  for (const [i, [name, output]] of [
    ["INPUT", trial.query],
    ["EXPECTED", "bay"],
  ].entries()) {
    const y = 106 + i * 226;
    type(ctx, name, 1272, y, 39, sub, mono, 255, "center", 600);
    value(output, 1272, y + 80, i === 1 ? mint : white);
  }
  line(
    ctx,
    [
      [1152, 258],
      [1392, 258],
    ],
    rule,
    4,
  );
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

// One original waterfront programme printed onto the glass on selection.
// The bridge hangs behind the play mark, clear of even the longest title.
const films = [
  ["#111b34", "#6c3a57", "#ff996b"],
  ["#0b2136", "#125065", "#88dfc9"],
  ["#2b122b", "#983e48", "#ffc16b"],
  ["#1f1539", "#753664", "#ffa1c4"],
  ["#1b2034", "#704455", "#ffd584"],
];
function cinema(ctx, index) {
  const [night, dusk, horizon] = films[index];
  const cream = "#fff2d4";
  const sky = ctx.createRadialGradient(768, 781, 57, 768, 795, 928);
  sky.addColorStop(0, horizon);
  sky.addColorStop(0.48, dusk);
  sky.addColorStop(1, night);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 1536, 864);
  ctx.fillStyle = cream;
  for (let i = 0; i < 96; i++) {
    const x = (i * 619) % 1536,
      y = (i * i * 17) % 573;
    if (x < 172 || x > 1364 || y < 57)
      ctx.fillRect(x, y, i % 4 === 0 ? 5 : 3, 3);
  }

  // Receding headlands, suspension cables and the lamps along the deck.
  for (const side of [-1, 1]) {
    const x = (d) => 768 + side * d;
    for (const [radius, y] of [
      [527, 691],
      [411, 742],
    ]) {
      ctx.beginPath();
      ctx.ellipse(x(884), y, radius, 145, 0, Math.PI, 2 * Math.PI);
      ctx.fillStyle = night + "83";
      ctx.fill();
    }
    const cable = [];
    for (let d = 0; d <= 800; d += 28) {
      const y = d <= 560 ? 666 - 219 * (d / 560) ** 2 : 447 + (d - 560) * 0.71;
      cable.push([x(d), y]);
      ctx.fillStyle = night;
      ctx.fillRect(x(d) - 1, y, 3, 682 - y);
    }
    line(ctx, cable, night, 7);
    ctx.fillStyle = night;
    for (const d of [535, 565]) {
      ctx.fillRect(x(d) - 8, 422, 16, 321);
      ctx.fillRect(x(d) - 5, 404, 10, 23);
    }
    for (const y of [438, 495, 563, 634, 709])
      ctx.fillRect(x(550) - 15, y, 30, 13);
    ctx.fillStyle = cream;
    for (let i = 0; i < 26; i++) ctx.fillRect(x(i * 30), 674, 6, 4);
  }
  ctx.fillStyle = night;
  ctx.fillRect(0, 682, 1536, 19);
  ctx.fillRect(0, 740, 1536, 124);
  for (let i = 0; i < 47; i++) {
    const y = 747 + ((17 * i) % 114);
    const w = 12 + ((23 * i) % 156);
    ctx.fillStyle = horizon + (i % 4 ? "44" : "9a");
    ctx.fillRect(768 - w / 2 + 0.017 * (y - 730) ** 2 * Math.cos(i), y, w, 4);
  }

  const words = shows[index].split(" ");
  const cut = Math.ceil(words.length / 2);
  const title =
    words.length === 1
      ? words
      : [words.slice(0, cut).join(" "), words.slice(cut).join(" ")];
  type(
    ctx,
    showClips[index].source,
    768,
    103,
    54,
    cream,
    sans,
    1090,
    "center",
    500,
  );
  ctx.save();
  ctx.shadowColor = night;
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 6;
  for (const [i, text] of title.entries()) {
    type(
      ctx,
      text,
      768,
      315 + (i - (title.length - 1) / 2) * 156,
      title.length === 1 ? 222 : 164,
      cream,
      serif,
      1208,
    );
  }
  ctx.restore();

  circle(ctx, 768, 609, 109, night, cream, 5);
  ctx.beginPath();
  ctx.moveTo(742, 557);
  ctx.lineTo(826, 609);
  ctx.lineTo(742, 661);
  ctx.fillStyle = cream;
  ctx.fill();
}

const diagrams = {
  "software-factory": {
    steps: ["Test", "Both versions", "Verdict"],
    shape: "split",
    mark: "#76deee",
  },
  stacks: {
    steps: ["Claim", "Source", "Entry"],
    shape: "join",
    mark: "#87e8b1",
  },
  codegraph: {
    steps: ["Caller", "Method", "Override"],
    shape: "path",
    mark: "#ffbc78",
  },
  aether: {
    steps: ["Question", "Branch", "Compare"],
    shape: "split",
    mark: "#76deee",
  },
  agentex: {
    steps: ["LaTeX", "Editor", "PDF"],
    shape: "join",
    mark: "#87e8b1",
  },
  gitcue: {
    steps: ["Edits", "Wait", "Commit"],
    shape: "loop",
    mark: "#ffbc78",
  },
  mesa: {
    steps: ["Library", "Book", "Story"],
    shape: "path",
    mark: "#ffbc78",
  },
  csdna: {
    steps: ["Image", "Clusters", "Labels"],
    shape: "join",
    mark: "#76deee",
  },
  soda: {
    steps: ["Club API", "Discord", "Events"],
    shape: "split",
    mark: "#87e8b1",
  },
};
function projectScreens(stop) {
  return itemIds("foundry", stop).map((id) => ({
    ...diagrams[id],
    project: allProjects.find((p) => p.id === id),
  }));
}
const systems = projectScreens("systems");
const bench = projectScreens("desk");

// The GLB samples two adjacent 759 × 365 prints with a four-pixel gutter.
// Paint through the gutter to prevent seams in the smaller mip levels.
export const benchStrip = { top: 650, width: 768, height: 374 };
function benchPrinter(map, ctx) {
  const { top, width, height } = benchStrip;
  let selected;
  return (index) => {
    if (selected === index || !Number.isInteger(index) || !bench[index]) return;
    for (let side = 0; side < 2; side++) {
      ctx.save();
      ctx.translate(side * width, top);
      ctx.scale(width / 768, height / 420);
      monitor(ctx, bench[index], index, side);
      ctx.restore();
    }
    selected = index;
    map.needsUpdate = true;
  };
}

const mint = "#ccf4e5",
  gold = "#ffbb6a",
  navy = "#0c1928";
function monitor(ctx, { project, steps, mark, shape }, index, side) {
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
  const lanes = {
    split: [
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
    join: [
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
    loop: [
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
    path: [
      [
        [108, 272],
        [660, 272],
      ],
      [
        [346, 257],
        [361, 272],
        [346, 287],
      ],
      [
        [623, 257],
        [638, 272],
        [623, 287],
      ],
    ],
  };
  for (const [j, path] of lanes[shape].entries()) {
    line(ctx, path, j === 0 ? mark : gold, 5);
    if (j === 1 && shape === "join") circle(ctx, ...path[0], 9, navy, gold);
  }
  const nodes =
    shape === "split"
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
  mesh.position.set(...globalPoint(island, [x, y, z + printDepth]));
  mesh.rotation.y = island.yaw;
}

export function displays(selectBench, selectNote, selectStudio) {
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
      else if (stop === "systems") monitor(ctx, systems[item], item, side);
      else if (!side) preview ? invitation(ctx) : harness(ctx, item);
      else {
        placePanel(mesh, survey.foundry, harnessModules[item]);
        ctx.fillStyle = item === 4 ? gold : "#76deee";
        ctx.fillRect(0, 0, 64, 4);
      }
      texture.needsUpdate = true;
    }
  }
  function sync(view, placeId, { stop, item, nearestExhibit, studioStep }) {
    if (disposed) return;
    selectStudio?.(
      view === "desk" && placeId === "home" && (!stop || stop === "desk")
        ? studioStep
        : undefined,
    );
    if (view === "desk") {
      if (placeId === "foundry" && (!stop || stop === "desk"))
        selectBench?.(item ?? 0);
      if (placeId === "fieldnotes" && (!stop || stop === "desk"))
        selectNote?.(item ?? 0);
      return update(stop, item || 0);
    }
    if (view === "walk" && placeId === "foundry") {
      // Show the first workflow as visitors approach. The first desk view
      // uses these same two textures without a second upload.
      if (nearestExhibit === "systems") return update("systems", 0);
      if (nearestExhibit === "workshop") return update("workshop", 0, true);
    }
    update(undefined);
  }
  function dispose() {
    if (disposed) return;
    disposed = true;
    selectStudio?.(undefined);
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
