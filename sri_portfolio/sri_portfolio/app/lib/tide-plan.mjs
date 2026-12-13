import {
  islands,
  bridges,
  globalPoint,
  localPoint,
  survey,
} from "./tide-survey.mjs";
import { home } from "./tide-home.mjs";
import { places } from "./tide-places.mjs";
import { neighborhood } from "./tide-neighborhood.mjs";
import { quarters } from "./tide-quarters.mjs";
import { gardens } from "./tide-gardens.mjs";
export const districts = { home: neighborhood, ...quarters };
export const plans = { home, ...places };
export const width = 3.8;
export const terraceFront = 13.5;
const dxz = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export function nearest({ x, z }) {
  return islands.reduce((a, b) =>
    Math.hypot(x - a.x, z - a.z) < Math.hypot(x - b.x, z - b.z) ? a : b,
  );
}
export const walls = islands.flatMap((i) =>
  [
    ...plans[i.id].blockers,
    ...districts[i.id].blockers,
    ...gardens[i.id].blockers,
  ].map(([l, r, b, f]) => {
    const [x, , z] = globalPoint(i, [l, 0, b]),
      [u, , v] = globalPoint(i, [r, 0, f]);
    return [Math.min(x, u), Math.max(x, u), Math.min(z, v), Math.max(z, v)];
  }),
);
const world = (i, [x, z]) => {
  const [u, , v] = globalPoint(i, [x, 0, z]);
  return [u, v];
};
export const terraces = {};
export const rails = [],
  paving = [];
const cuts = Object.fromEntries(islands.map((i) => [i.id, {}]));
function landing(id, p) {
  const i = survey[id];
  const [x, , z] = localPoint(i, [p[0], 0, p[1]]);
  if (Math.abs(x) > 10) {
    cuts[id][Math.sign(x)] = z;
    return world(i, [Math.sign(x) * 12, z]);
  }
  cuts[id][0] = x;
  return world(i, [x, terraceFront]);
}
// The two outside edges of a bent span have different lengths. Their joints
// use one shared bisector so both the walking surface and the rail meet.
for (const { from, to, path } of bridges) {
  const line = [
    landing(from, path[0]),
    ...path.slice(1, -1),
    landing(to, path.at(-1)),
  ];
  const normals = line.slice(1).map(([x, z], j) => {
    const [u, v] = line[j],
      length = dxz([x, z], [u, v]);
    return [(v - z) / length, (x - u) / length];
  });
  const sections = line.map(([x, z], j) => {
    const a = normals[j - 1] || normals[j],
      b = normals[j] || a;
    const s = width / 2 / (1 + a[0] * b[0] + a[1] * b[1]);
    return [-1, 1].map((k) => [
      x + k * s * (a[0] + b[0]),
      z + k * s * (a[1] + b[1]),
    ]);
  });
  for (let j = 1; j < line.length; j++) {
    const [a, b] = sections[j - 1],
      [c, d] = sections[j];
    paving.push([a, b, d, c]);
    rails.push([a, c, true], [b, d, true]);
  }
}
for (const i of islands) {
  const w = (x, z) => world(i, [x, z]);
  const [min, max] = districts[i.id].bounds;
  const l = Math.min(-12, min - 1),
    r = Math.max(12, max + 1);
  terraces[i.id] = [w(r, 8), w(l, 8), w(l, terraceFront), w(r, terraceFront)];
  paving.push(terraces[i.id]);
  const wing = (d) => w(d * i.wing, 8);
  rails.push([wing(12), wing(14), false], [wing(37), wing(38), false]);
  const edge = (a, b, cut, points) => {
    const add = (l, r) => {
      if (r - l > 0.02) rails.push([points(l), points(r), false]);
    };
    if (cut === undefined) add(a, b);
    else {
      add(a, cut - width / 2);
      add(cut + width / 2, b);
    }
  };
  const side = -i.wing;
  edge(8, terraceFront, cuts[i.id][side], (z) => w(side < 0 ? l : r, z));
  const [left, right, back, front] = gardens[i.id].bounds;
  const outer = i.wing === 1 ? right : left,
    inner = i.wing === 1 ? left : right;
  // Leave a five and a half metre opening onto the garden.
  rails.push(
    [w(inner, 8), w(inner, back), false],
    [w(inner, back), w(outer, back), false],
    [w(outer, back), w(outer, front), false],
    [w(outer, front), w(inner, front), false],
  );
  edge(l, r, cuts[i.id][0], (x) => w(x, terraceFront));
  // Seal the unsupported rear corners at the curved studio facade.
  if (i.id === "home")
    for (const side of [-1, 1])
      rails.push([w(7 * side, 8), w(12 * side, 8), false]);
}
export function onDeck(x, z) {
  return paving.some((poly) =>
    poly.every(([u, v], j) => {
      const [a, b] = poly[(j + 1) % 4];
      return (a - u) * (z - v) - (b - v) * (x - u) <= 0.00001;
    }),
  );
}
export function arrival(i) {
  // Look obliquely across the water to leave room for the next island.
  const [x, , z] = globalPoint(i, [
    0,
    0,
    i.id === "home" ? 19 : i.id === "fieldnotes" ? 17 : 12.25,
  ]);
  return {
    x,
    z,
    yaw: i.yaw,
    pitch: 0.095,
    angle: Math.PI + i.yaw,
    range: 4.55,
    vx: 0,
    vz: 0,
    speed: 0,
    target: null,
  };
}
