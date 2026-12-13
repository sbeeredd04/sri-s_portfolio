import { localPoint } from "./tide-survey.mjs";
import { footprint, walls } from "./tide-places.mjs";
import { plans, districts } from "./tide-plan.mjs";
import { gardens } from "./tide-gardens.mjs";
import { closest } from "./tide-stops.mjs";

// Shared with navigation. Distances are from the visitor to the safe standing
// point, while the audible source is the exhibit itself, beyond that point.
export function listenerPosition(place, body) {
  const [x, , z] = localPoint(place, [body.x, 0, body.z]);
  return { x, z, ...closest(place.id, x, z) };
}

function rise(value, from, to) {
  const t = Math.max(0, Math.min(1, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
}

// Derive openings from the same jambs that block the walking capsule. Do
// this once, without testing rays against furniture or the rendered meshes.
function door(left, right, min, max, back) {
  return {
    left: left[1],
    right: right[0],
    front: (left[2] + left[3]) / 2,
    min,
    max,
    back,
  };
}
const [west, east, rear, front] = footprint;
const studio = plans.home.walls;
const gallery = districts.home.blockers;
const rooms = Object.fromEntries(
  Object.entries(districts).map(([id, { blockers: b, stops }]) => {
    if (id === "home")
      return [
        id,
        [
          door(studio[1], studio[2], west, east, rear),
          door(
            gallery[10],
            gallery[11],
            gallery[8][0],
            gallery[9][1],
            gallery[7][3],
          ),
        ],
      ];
    const left = door(b[4], b[5], b[0][0], b[3][0], b[2][3]);
    const right = door(b[6], b[7], b[3][1], b[1][1], b[2][3]);
    return [
      id,
      [
        door(walls[3], walls[4], west, east, rear),
        left,
        ...(stops[1].id === "lookout" ? [] : [right]),
      ],
    ];
  }),
);

function within(room, x, z) {
  return x >= room.min && x <= room.max && z >= room.back;
}

function shelter(room, x, z) {
  if (!within(room, x, z)) return 0;
  const gap = rise(Math.min(x - room.left, room.right - x), -0.55, 0.55);
  const depth = room.front - z;
  // Long, gradual change down the open aisle. Glazed walls on either side
  // keep a hard acoustic boundary, including at the end of the gallery.
  return rise(depth, -0.25 - gap * 1.5, 0.25 + gap * 1.5);
}

// A sound can reach the promenade through the open door but not through
// the wall beside it. Feather the jamb rather than switching at one pixel.
function transmission(room, x, z, [sx, , sz]) {
  if (z <= room.front) return within(room, x, z) ? 1 : 0;
  const cross = sx + ((x - sx) * (room.front - sz)) / (z - sz);
  return rise(Math.min(cross - room.left, room.right - cross), -0.38, 0.38);
}

// Match the two tangents and quarter circle of the raised oak treads in
// scripts/blender/tide_gardens.py, paving(). Surrounding soil is granite.
function onTreads(u, z) {
  if (u < 43) return Math.abs(z - 10.8) <= 1.233;
  if (z < 6.8) return z >= 0.23 && Math.abs(u - 47) <= 1.233;
  return Math.abs(Math.hypot(u - 43, z - 6.8) - 4) <= 1.233;
}

function surface(id, x, z, garden) {
  const [l, r, b, f] = garden;
  if (x >= l && x <= r && z >= b && z <= f)
    return onTreads(Math.abs(x), z) ? "timber" : "gravel";
  if (z >= front || z < rear) return "timber";
  const [a, d] = districts[id].bounds;
  if (id === "foundry" && ((x >= west && x <= east) || (x >= a && x <= d)))
    return "stone";
  if (id === "home" && x >= gallery[4][0] && x < gallery[7][0]) return "stone";
  return "timber";
}

export function waterfrontListener(place, mode, position, eye, target) {
  const { id, wing } = place;
  const { x, z, stop, distance } = position;
  const yaw = Math.atan2(eye.x - target.x, eye.z - target.z);
  const localYaw = yaw - place.yaw;
  const rightX = Math.cos(localYaw),
    rightZ = -Math.sin(localYaw);
  const ground =
    mode === "world" ? 0 : mode === "scroll" ? 1 - rise(eye.y, 3, 8) : 1;

  let indoor = 0,
    audible = 1;
  const [sx, sz] = stop.stand;
  for (const room of rooms[id]) {
    indoor = Math.max(indoor, shelter(room, x, z));
    if (sz < room.front && within(room, sx, sz))
      audible = transmission(room, x, z, stop.target);
  }

  // Fixed close-ups place the lens slightly off the stand. Centre a framed
  // object until the visitor turns. Keep the telescope's distant elevated
  // shots at the observer's feet, so they don't pan from across the bay.
  const [u, , v] =
    mode === "desk" && eye.y < 3
      ? localPoint(place, [eye.x, 0, eye.z])
      : [x, 0, z];
  const dx = stop.target[0] - u,
    dz = stop.target[2] - v;
  const garden = gardens[id].bounds;
  const bay = garden[3] - z,
    side = x * wing - west;
  const fromBay = 1 - rise(bay, 0, 13),
    fromSide = 1 - rise(side, 0, 9);
  // Over a span water surrounds the listener. Fade out shore direction
  // before the nearest district changes at mid-channel.
  const edge = Math.min(bay, side);
  const bank = rise(edge, -2, 1);
  const bearing =
    (fromBay * rightZ - wing * fromSide * rightX) /
    Math.max(1, Math.hypot(fromBay, fromSide));

  return {
    place: id,
    stop: stop.id,
    distance,
    yaw,
    indoor: indoor * ground,
    presence: (1 - rise(distance, 0.6, 9.5)) * audible * ground,
    pan: ((dx * rightX + dz * rightZ) / Math.hypot(dx, dz, 1)) * ground,
    waterPan: bearing * bank * ground,
    shore: Math.max(fromBay, fromSide) * ground + 0.5 * (1 - ground),
    surface: surface(id, x, z, garden),
  };
}
