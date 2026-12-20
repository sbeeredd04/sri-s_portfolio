// Planters are measured to the extremities of their understorey. The tree
// crowns can extend over paths above head height. Local +Z faces the bay.
// The exported gravel and the character share these quarter-metre samples.
// Each landing is level before the first exhibit support, including the
// wide base of the listening bench. Encode heights directly in the survey.
function garden(wing, height, beds, focus, id, title, eye, target) {
  const run = Math.floor((focus[0] - 38) * 4);
  const section = Array.from({ length: 73 }, (_, i) => {
    const t = Math.min(1, i / run);
    return height * t * t * (3 - 2 * t);
  });
  const raised = ([x, y, z]) => [x, y + height, z];
  const signed = ([l, r, b, f]) => (wing > 0 ? [l, r, b, f] : [-r, -l, b, f]);
  return {
    bounds: signed([38, 56, -8, 13.5]),
    section,
    height,
    beds: beds.map(signed),
    blockers: [...beds, focus].map(signed),
    stops: [
      {
        id,
        title,
        stand: [47 * wing, 0.2],
        eye: raised(eye),
        target: raised(target),
      },
    ],
  };
}
export const gardens = {
  home: garden(
    1,
    0.96,
    [
      [39.6, 44.6, -6.5, -2],
      [40.1, 44.1, 1, 6.8],
      [51.6, 54.75, -6.7, -3.46],
      [51.9, 54.45, -1.2, 5.4],
      [49.9, 54, 7.9, 11.8],
    ],
    [47.58, 48.65, -1.2, -0.32],
    "vista",
    "Bay overlook",
    [47.94, 1.73, 0.964],
    [48.115, 1.48, -0.76],
  ),
  foundry: garden(
    1,
    0.68,
    [
      [39.7, 43.6, -6.7, 0.35],
      [40.1, 44.7, 4.2, 7.9],
      [45.1, 49.1, -6.5, -4.24],
      [50.9, 54.6, -5.9, -0.47],
      [49.82, 54.5, 3.1, 10.9],
    ],
    [44.8, 49.2, -2.7, -1.55],
    "agent-garden",
    "Agent garden",
    [46.9, 1.56, 1.48],
    [47, 1.38, -2],
  ),
  "after-hours": garden(
    -1,
    0.36,
    [
      [39.9, 43.6, -6.15, 0.44],
      [40.8, 44.1, 3.1, 7.1],
      [45.4, 48.9, -6.63, -4.78],
      [50.1, 54.37, -5.7, -1.62],
      [50.7, 54.3, 3.05, 10.4],
    ],
    [44.12, 49.88, -3.11, -1.9],
    "listening-grove",
    "Listening grove",
    [-46.66, 1.82, 2.18],
    [-47, 1.045, -2.49],
  ),
  fieldnotes: garden(
    -1,
    0.78,
    [
      [39.63, 43.63, -6.6, -1.25],
      [40.4, 44.92, 0.72, 6.5],
      [45.13, 48.67, -6.66, -4.48],
      [50, 54.57, -5.87, 0.84],
      [49.53, 54.24, 3.0, 7.75],
      [50.82, 54.67, 9.57, 12.17],
    ],
    [45.32, 48.68, -2.82, -1.41],
    "reading-grove",
    "Post bench",
    [-47.8, 1.39, 0.93],
    [-46.99, 0.86, -2.12],
  ),
};

// Reading room perimeter. Each trunk has an XZ survey and a sampled granite level.
export const fieldnotesTrees = [
  [4, -11, 1.04],
  [-4, -11, 0.367],
  [9, -10, 0.037],
  [-9, -10, 0.994],
  [13.5, 0, 1.404],
  [13.5, 5, 0.658],
  [-6, 15, -0.322],
  [6, 15, 1.569],
];
