import { islands, survey, globalPoint } from "./tide-survey.mjs";
import { paving, walls, rails, districts } from "./tide-plan.mjs";
import { gardens } from "./tide-gardens.mjs";
import { stopAt } from "./tide-stops.mjs";
import { itemIndex } from "./tide-items.mjs";
import { BODY_RADIUS } from "./night-walk.mjs";
// Each route uses the same stand, eye and target as a self-guided visit.
// Only specific activities override the opening page of the exhibit.
function leg([place, stop, body, item]) {
  const destination = { place, ...stopAt(place, stop), body };
  if (item) destination.choice = itemIndex({ place, stop, item });
  return destination;
}

// The default walk gives a single, optional next stop in each district.
// It shares the actual walking destinations and the skippable tour camera.
const featured = {
  home: leg([
    "home",
    "desk",
    "Start with my work at the studio desk. Pick a screen for projects, skills or source code.",
  ]),
  foundry: leg([
    "foundry",
    "desk",
    "At the project bench, use the arrows to compare Software Factory, Stacks Ledger and CodeGraph.",
  ]),
  "after-hours": leg([
    "after-hours",
    "cinema",
    "Take a seat and pick a show. Tap the screen to play a clip.",
  ]),
  fieldnotes: leg([
    "fieldnotes",
    "desk",
    "Tap the screen on my desk to flip through essays and posts about the software I build.",
  ]),
};
const finish = leg([
  "fieldnotes",
  "lookout",
  "Frame the Golden Gate and take a postcard home.",
]);
const revision = leg([
  "fieldnotes",
  "bindery",
  "Compare the first draft with what I could actually prove from the code.",
]);
export const highlights = [
  ...islands.map(({ id }) => featured[id]),
  revision,
  finish,
];
export function nextHighlight(place, stop) {
  if (
    place === "fieldnotes" &&
    (stop === "bindery" || stop === "reading-grove")
  )
    return finish;
  const index =
    stop === "lookout" && place === finish.place
      ? highlights.length - 1
      : islands.findIndex((i) => i.id === place);
  return highlights[(index + 1) % highlights.length];
}

// A first visit foregrounds the engineering work. The remaining places are
// detours accessible from the same guide and the same physical network.
export const tour = [
  [
    "home",
    "desk",
    "Start at the desk overlooking the bay. Choose a screen to see projects, skills or repositories.",
  ],
  [
    "foundry",
    "systems",
    "Cross to the Foundry. Change projects to see the decisions and tools behind each one.",
  ],
  [
    "foundry",
    "workshop",
    "Follow a commit suggestion through an LLM harness. Look for the claim the code can’t support.",
  ],
  [
    "foundry",
    "agent-garden",
    "Follow the signal path outdoors and trace how the parts of an agent fit together.",
  ],
  [
    "after-hours",
    "desk",
    "Head down the waterfront to the listening room. Put on a track I made.",
  ],
  [
    "after-hours",
    "cinema",
    "Take the centre aisle. Switch between five of my favourite shows.",
  ],
  [
    "fieldnotes",
    "desk",
    "Cross the southern footbridge for notes on how engineering changes as agents do more.",
  ],
  [
    "fieldnotes",
    "reading-grove",
    "Read my short posts on AI agents and the tools I use to build them.",
    "portable-context",
  ],
  [
    "fieldnotes",
    "lookout",
    "Find the telescope and use the arrows for a view of the Golden Gate.",
  ],
  [
    "home",
    "vista",
    "Finish at the waterfront overlook. Look across to the city or get in touch.",
  ],
].map(leg);

export const handsOn = [
  [
    "foundry",
    "workshop",
    "A model wrote a commit message. Read the change and choose the claim you can defend.",
    "evaluation",
  ],
  [
    "foundry",
    "agent-garden",
    "Step through the lights to see what the model could read, what it could do and who made the final call.",
  ],
  [
    "after-hours",
    "cinema",
    "Pick one of my five comfort shows and play a clip on the big screen.",
  ],
  [
    "fieldnotes",
    "lookout",
    "Frame the Golden Gate through the telescope and take a postcard home.",
    "golden-gate",
  ],
].map(leg);

export const sideTrips = [
  [
    "home",
    "experience",
    "Start in the gallery with the agents I work on at Offseason. Follow the wall back to my time at Biodesign.",
  ],
  [
    "home",
    "college",
    "Find the student developer group at ASU and our project for museum visitors in Mesa.",
  ],
  [
    "home",
    "photos",
    "Find me at an ASU student event. Turn the page to see the software we built for SoDA.",
  ],
  [
    "home",
    "coffee",
    "Stop at the café for a few things I like away from a screen.",
    "hobbies",
  ],
  [
    "foundry",
    "desk",
    "Switch projects at the bench to see how I built each one.",
  ],
  [
    "after-hours",
    "stage",
    "I wanted Spotify to learn what I actually played. Meet Amano, my second take on that idea.",
    "amano",
  ],
  [
    "after-hours",
    "listening-grove",
    "Follow the trees to the listening spot and play a track I made.",
  ],
  [
    "fieldnotes",
    "bindery",
    "Finish at the bindery. Compare an agent’s first draft with the edit that survived a test.",
  ],
].map(leg);

export function locationOf(place, stop) {
  const [u, v] = stop.stand;
  const [x, , z] = globalPoint(survey[place], [u, 0, v]);
  return { x, z };
}

// Rasterize only the surveyed walking surfaces. The same walls and landing
// rails used by Rapier exclude cells, including at the diagonal bridge joints.
const scale = 4;
let cached;
function build() {
  const quads = [...paving];
  for (const i of islands)
    for (const [a, b, c, d] of [
      [-12, 12, -8, 8],
      districts[i.id].bounds,
      gardens[i.id].bounds,
    ]) {
      quads.push(
        [
          [b, c],
          [a, c],
          [a, d],
          [b, d],
        ].map(([u, v]) => {
          const [x, , z] = globalPoint(i, [u, 0, v]);
          return [x, z];
        }),
      );
    }
  const points = quads.flat(),
    xs = points.map((a) => a[0]),
    zs = points.map((a) => a[1]);
  const left = Math.floor(Math.min(...xs)) - 2,
    top = Math.floor(Math.min(...zs)) - 2;
  const w = Math.ceil(Math.max(...xs) - left + 2) * scale,
    h = Math.ceil(Math.max(...zs) - top + 2) * scale;
  const floor = new Uint8Array(w * h);
  const index = ({ x, z }) =>
    Math.round((x - left) * scale) + w * Math.round((z - top) * scale);
  const point = (i) => ({
    x: left + (i % w) / scale,
    z: top + Math.floor(i / w) / scale,
  });
  function fill(a, b, c, d, value, accept) {
    for (
      let j = Math.ceil((c - top) * scale);
      j <= Math.floor((d - top) * scale);
      j++
    )
      for (
        let i = Math.ceil((a - left) * scale);
        i <= Math.floor((b - left) * scale);
        i++
      )
        if (accept(i / scale + left, j / scale + top)) floor[w * j + i] = value;
  }
  for (const poly of quads) {
    const x = poly.map((p) => p[0]),
      z = poly.map((p) => p[1]);
    fill(
      Math.min(...x),
      Math.max(...x),
      Math.min(...z),
      Math.max(...z),
      1,
      (u, v) =>
        poly.every(([a, b], k) => {
          const [c, d] = poly[(k + 1) % 4];
          return (c - a) * (v - b) - (d - b) * (u - a) <= 1e-5;
        }),
    );
  }
  const padding = BODY_RADIUS + 0.195;
  for (const [l, r, b, f] of walls)
    fill(
      l - padding,
      r + padding,
      b - padding,
      f + padding,
      0,
      (x, z) =>
        Math.hypot(Math.max(l - x, 0, x - r), Math.max(b - z, 0, z - f)) <
        padding,
    );
  for (const [[a, b], [c, d]] of rails) {
    const dx = c - a,
      dz = d - b;
    fill(
      Math.min(a, c) - 1,
      Math.max(a, c) + 1,
      Math.min(b, d) - 1,
      Math.max(b, d) + 1,
      0,
      (x, z) => {
        const t = Math.max(
          0,
          Math.min(1, ((x - a) * dx + (z - b) * dz) / (dx * dx + dz * dz)),
        );
        return Math.hypot(x - a - t * dx, z - b - t * dz) < padding + 0.1;
      },
    );
  }
  return {
    floor,
    index,
    point,
    w,
    queue: new Int32Array(floor.length),
    via: new Int32Array(floor.length),
    visited: 0,
  };
}
export function prepareWalkingRoutes() {
  cached ??= build();
}
export function walkingRoute(start, end) {
  prepareWalkingRoutes();
  const grid = cached;
  const { floor, index, point, w, queue, via } = grid;
  function nearest(p) {
    const k = index(p);
    let best = -1,
      range = 1.01;
    if (floor[k]) return k;
    for (let i = -4; i <= 4; i++)
      for (let j = -4; j <= 4; j++) {
        const a = k + i * w + j;
        if (!floor[a]) continue;
        const { x, z } = point(a),
          d = Math.hypot(p.x - x, p.z - z);
        if (d < range) {
          range = d;
          best = a;
        }
      }
    return best;
  }
  const origin = nearest(start),
    goal = nearest(end);
  if (origin < 0 || goal < 0) return [];
  // Searches are synchronous and return independent waypoint objects. The
  // previous queue is an exact list of cells whose predecessors need clearing.
  for (let i = 0; i < grid.visited; i++) via[queue[i]] = 0;
  let head = 0,
    tail = 1;
  queue[0] = origin;
  via[origin] = origin;
  const offsets = [w, 1, -w, -1, w + 1, w - 1, 1 - w, -1 - w];
  while (head < tail && !via[goal]) {
    const prev = queue[head++];
    for (const dir of offsets) {
      const k = prev + dir;
      if (via[k] || !floor[k]) continue;
      if (Math.abs(dir) !== 1 && Math.abs(dir) !== w) {
        const v = dir > 0 ? w : -w;
        if (!floor[prev + v] || !floor[k - v]) continue;
      }
      via[k] = prev;
      queue[tail++] = k;
    }
  }
  grid.visited = tail;
  if (!via[goal]) return [];
  const path = [goal];
  // Reduce the staircase to clear line segments, without cutting a corner.
  const clear = (a, b) => {
    const p = point(a),
      q = point(b),
      dx = q.x - p.x,
      dz = q.z - p.z;
    const n = Math.ceil(Math.hypot(dx, dz) * scale * 2);
    for (let j = 1; j < n; j++)
      if (!floor[index({ x: p.x + (dx * j) / n, z: p.z + (dz * j) / n })])
        return false;
    return true;
  };
  for (let i = goal; i !== origin;) {
    let j = via[i];
    while (j !== origin && clear(i, via[j])) j = via[j];
    path.push(j);
    i = j;
  }
  const result = path.reverse().map(point);
  result.push(end);
  return result;
}
