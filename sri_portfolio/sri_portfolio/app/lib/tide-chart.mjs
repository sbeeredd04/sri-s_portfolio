import {
  locationOf,
  tour,
  highlights,
  handsOn,
  sideTrips,
  walkingRoute,
} from "./tide-tour.mjs";
import { islands, globalPoint } from "./tide-survey.mjs";
import { districts, paving } from "./tide-plan.mjs";
import { gardens } from "./tide-gardens.mjs";
import { stops } from "./tide-stops.mjs";

// A north-up chart, with X and Z at the same scale. Leader lines displace
// only the numbered tabs, so the closely spaced lab stops can be tapped.
export const chartSize = [380, 336];
const tab = {
  "home/desk": [176, 116],
  "foundry/systems": [24, 122],
  "foundry/workshop": [24, 73],
  "foundry/agent-garden": [24, 24],
  "after-hours/desk": [24, 222],
  "after-hours/cinema": [24, 282],
  "fieldnotes/desk": [162, 300],
  "fieldnotes/reading-grove": [311, 302],
  "fieldnotes/lookout": [231, 302],
  "home/vista": [337, 157],
  "home/experience": [306, 195],
  "home/college": [333, 146],
  "home/photos": [304, 97],
  "home/coffee": [184, 194],
  "foundry/desk": [24, 122],
  "after-hours/stage": [24, 251],
  "after-hours/listening-grove": [24, 306],
  "fieldnotes/bindery": [258, 304],
};
const project = ({ x, z }) =>
  [202 + 1.72 * x, 157 + 1.72 * z].map((n) => Number(n.toFixed(3)));
const polygon = (coords) =>
  coords.map(([x, z]) => project({ x, z }).join(",")).join(" ");
export const decks = paving.map(polygon);
export const shores = islands.map((site) => {
  function rectangle([l, r, b, f]) {
    return polygon(
      [
        [l, b],
        [r, b],
        [r, f],
        [l, f],
      ].map(([u, v]) => {
        const [x, , z] = globalPoint(site, [u, 0, v]);
        return [x, z];
      }),
    );
  }
  return {
    id: site.id,
    main: rectangle([-12, 12, -8, 8]),
    wing: rectangle(districts[site.id].bounds),
    grove: rectangle(gardens[site.id].bounds),
    beds: gardens[site.id].blockers.map(rectangle),
  };
});
const positions = new Map(
  Object.entries(stops).flatMap(([place, list]) =>
    list.map((s) => [place + "/" + s.id, locationOf(place, s)]),
  ),
);
function marker({ place, id, ...rest }) {
  const key = place + "/" + id;
  return {
    ...rest,
    key,
    place,
    pin: tab[key],
    point: project(positions.get(key)),
  };
}

export const destinations = tour.map(marker);
export const guides = [
  { name: "Highlights", stops: highlights, markers: highlights.map(marker) },
  { name: "Waterfront", stops: tour, markers: destinations },
  { name: "Hands-on", stops: handsOn, markers: handsOn.map(marker) },
  { name: "Side trips", stops: sideTrips, markers: sideTrips.map(marker) },
];

export function initialChoice(
  here,
  current,
  resume,
  markers = destinations,
  nearby,
) {
  // A detour may itself be a listed stop. Resume the interrupted leg
  // until the tour has actually arrived at its intended destination.
  if (current < 0 && markers[resume]) return resume;
  // A walking origin is a live position, not an exhibit key. Offer a
  // local stop without snapping the map or its distance to that stop.
  if (here < 0 && nearby) {
    const local = markers.findIndex((d) => d.key === nearby);
    if (local >= 0) return local;
    const district = markers.findIndex((d) => d.place === nearby.split("/")[0]);
    if (district >= 0) return district;
  }
  return Math.min(here + 1, markers.length - 1);
}

const cache = new Map();
export function chartRoute(origin, key) {
  // A free walk can start anywhere along a bridge. Only memoize named legs.
  const fixed = positions.has(origin);
  const start = fixed ? positions.get(origin) : origin;
  if (
    !Number.isFinite(start?.x) ||
    !Number.isFinite(start?.z) ||
    !positions.has(key)
  )
    return null;
  const k = origin + "→" + key;
  if (fixed && cache.has(k)) return cache.get(k);
  const end = positions.get(key);
  // An already open exhibit has only a Return action, no walking leg.
  const path = origin === key ? [end] : walkingRoute(start, end);
  if (!path.length) return null;
  // Match tide-driver's first frame. It discards already-reached raster
  // waypoints, then reports the remaining distance rounded up in metres.
  let previous = start,
    metres = 0;
  for (const p of path) {
    const step = Math.hypot(p.x - previous.x, p.z - previous.z);
    if (previous === start && step < 0.225) continue;
    metres += step;
    previous = p;
  }
  const result = {
    origin: project(start),
    length: Math.ceil(metres),
    points: [start, ...path].map((p) => project(p).join(",")).join(" "),
  };
  if (fixed) cache.set(k, result);
  return result;
}
