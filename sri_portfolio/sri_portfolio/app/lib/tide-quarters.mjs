// Extension coordinates use the island's own Y-up, front +Z frame. Translate
// the whole plan to the free side of each shore, keeping the lettering legible.
function quarter(offset, fixtures, stops) {
  const shift = ([a, b, c, d]) => [a + offset, b + offset, c, d];
  const point = ([x, ...rest]) => [x + offset, ...rest];
  const rim = [
    [14, 14.5, -8, 8],
    [36.5, 37, -8, 8],
    [14.5, 36.5, -8, -7.38],
    [24.88, 26.12, -7.38, 2.15],
  ];
  const portals = [15.38, 24.12, 26.88, 35.62].map((x) => [
    x - 0.39,
    x + 0.39,
    2.8,
    3.9,
  ]);
  const planters = [
    [14.51, 16.45, 5.35, 7.4],
    [23.05, 27.95, 5.35, 7.4],
    [34.55, 36.49, 5.35, 7.4],
  ];
  return {
    bounds: shift([14, 37, -8, 8]),
    blockers: [...rim, ...portals, ...planters, ...fixtures].map(shift),
    stops: stops.map(({ id, title, eye, target, stand }) => ({
      id,
      title,
      eye: point(eye),
      target: point(target),
      stand: point(stand),
    })),
  };
}

// The cover, picking plane and camera share one survey. Positive tilt
// tips the top of the reading surface away from a standing visitor.
export const folio = {
  center: [-31.25, 1.262, -2.71],
  width: 1.28,
  height: 0.704,
  tilt: 0.47,
};
export function displayPoint(face, u, v, depth = 0) {
  const {
    center: [x, y, z],
    tilt = 0,
  } = face;
  return [
    x + u,
    y + Math.cos(tilt) * v + Math.sin(tilt) * depth,
    z - Math.sin(tilt) * v + Math.cos(tilt) * depth,
  ];
}
const cinema = { center: [-31.31, 2.759, -6.682], width: 7.965, height: 4.48 };
// The in-world print, its clickable surface and the video share one plane.
export const printDepth = 0.008;
export const quarters = {
  foundry: quarter(
    0,
    [
      [17.38, 22.12, -3.62, -1.92], // Systems console
      [28.72, 33.78, -4.35, -1.85], // Harness lab
      [14.5, 15.51, -6.44, 0.41],
      [35.49, 36.5, -6.44, 0.41],
    ],
    [
      {
        id: "systems",
        title: "Systems lab",
        eye: [19.65, 1.98, 0.16],
        target: [19.68, 1.35, -2.92],
        stand: [19.75, -0.78],
      },
      {
        id: "workshop",
        title: "Harness lab",
        eye: [31.41, 1.96, 0.23],
        target: [31.25, 1.758, -3.1],
        stand: [31.25, -0.72],
      },
    ],
  ),
  "after-hours": quarter(
    -51,
    [
      [14.5, 24.88, -7.38, -6.41], // Screen and curtain
      [15.36, 18.29, -2.75, -1.12], // Left and right pairs face the screen
      [21.21, 24.14, -2.75, -1.12],
      [15.36, 18.29, 0.14, 1.77],
      [21.21, 24.14, 0.14, 1.77],
      [29.63, 32.87, -5.87, -1.67], // Grand piano and stool
      [27.57, 28.9, -5.04, -3.75],
      [33.63, 34.96, -5.04, -3.75],
      [26.12, 27.72, -7.38, -6.7], // Stage curtains
      [34.78, 36.5, -7.38, -6.7],
    ],
    [
      {
        id: "cinema",
        title: "Cinema",
        // A level lens over the centre aisle keeps the projection square.
        // As with the folio, undo this wing's -51 m shift before quarter().
        eye: displayPoint(cinema, 51, 0, 10.55),
        target: displayPoint(cinema, 51, 0),
        stand: [19.75, -0.64],
      },
      {
        id: "stage",
        title: "Music stage",
        eye: [30.46, 1.55, -0.46],
        target: [31.25, 0.91, -3.22],
        stand: [31.25, -0.65],
      },
    ],
  ),
  fieldnotes: quarter(
    -51,
    [
      [17.54, 21.96, -3.48, -1.84], // Reading table
      [29.82, 32.68, -5.33, -2.68], // Telescope
      [14.51, 15.52, -7.37, 1.24],
      [16, 24.26, -7.36, -6.51],
      [27.07, 28.38, -4.93, -1.22],
      [34.12, 35.43, -4.93, -1.22],
    ],
    [
      {
        id: "bindery",
        title: "Bindery",
        eye: [19.58, 1.704, -0.483],
        target: [folio.center[0] + 51, ...folio.center.slice(1)],
        stand: [19.75, -0.71],
      },
      {
        id: "lookout",
        title: "Lookout",
        eye: [29.68, 1.67, -1.28],
        target: [31.25, 1.21, -4.01],
        stand: [31.25, -1.58],
      },
    ],
  ),
};

// Physical face of each display in island-local metres, facing +Z before tilt.
// Dynamic overlays sit just ahead of the glass on that same axis.
export const quarterScreens = {
  bindery: folio,
  cinema,
  workshop: { center: [31.25, 2.03, -3.145], width: 3.22, height: 1.48 },
  systems: [
    { center: [18.946, 1.639, -3.194], width: 1.517, height: 0.83 },
    { center: [20.554, 1.639, -3.194], width: 1.517, height: 0.83 },
  ],
};

// One illuminated strip moves between the five engraved module faces.
export const harnessModules = [
  "Context",
  "Model",
  "Tool call",
  "Evaluation",
  "Human review",
].map((label, i) => ({
  label,
  center: [31.25 + (i - 2) * 0.628, 1.082, -2.542],
  width: 0.472,
  height: 0.031,
}));

// Local fixture centres in metres. Blender hangs the fittings here. The
// browser places the light just below each diffuser, reusing four bulbs.
export const quarterLights = {
  foundry: [
    [[19.75, 3.07, -1.81], 0xffe6ba, 9, 6.3],
    [[19.75, 4.03, -5.617], 0xa9dfff, 15, 7.5],
    [[31.25, 3.48, -1.89], 0xffe0bb, 12, 7],
    [[31.25, 4.03, -5.617], 0xb2dcff, 13, 7.5],
  ],
  "after-hours": [
    [[-34.89, 3.581, 0.918], 0xffb577, 8, 6.6],
    [[-27.61, 3.581, 0.918], 0xffb577, 8, 6.6],
    [[-20.96, 3.65, -2.57], 0xffddaa, 10, 6.8],
    [[-18.54, 3.65, -2.57], 0xffac85, 7.6, 6.8],
  ],
  fieldnotes: [
    [[-31.25, 2.72, -1.97], 0xe3ecff, 2.9, 5.7],
    [[-31.25, 3.96, -5.61], 0xc3ceff, 9.8, 7.5],
    [[-20.97, 0.68, -3.16], 0x9dcaff, 1.35, 3.1],
    [[-18.53, 0.68, -3.16], 0xadcaff, 1.35, 3.1],
  ],
};
