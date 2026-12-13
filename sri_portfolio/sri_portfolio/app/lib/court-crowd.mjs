// People around the courts, in the court biome's frame: spectators on the
// far sidelines facing the play, and walkers on the promenade (z = 13).
import { courtPaths, courts, volleyballShelterSeats } from "./court-layout.mjs";

export const courtCrowdBudget = { low: 8, medium: 16, high: 26 };

function spectators() {
  const b = courts.basketball,
    m = courts.badminton;
  const spots = [];
  const farSide = -(b.depth / 2 + b.apron + 1);
  for (let i = 0; i < 7; i++)
    spots.push({ x: b.center[0] - 6 + i * 2, z: farSide, yaw: 0 });
  const east = m.center[0] + m.width / 2 + m.apron + 0.9;
  for (let i = 0; i < 4; i++)
    spots.push({ x: east, z: -4.5 + i * 2.6, yaw: -Math.PI / 2 });
  const standing = spots.map((s, i) => ({
    ...s,
    x: s.x + (((i * 0.37) % 1) - 0.5) * 0.5,
    yaw: s.yaw + (((i * 0.61) % 1) - 0.5) * 0.6,
  }));
  return standing;
}

function walkers(count) {
  const [[ax, az], [bx]] = courtPaths[0];
  return Array.from({ length: count }, (_, i) => {
    const lane = az + (i % 2 ? 0.6 : -0.6);
    const path =
      i % 2
        ? [
            [bx - 1, lane],
            [ax + 1, lane],
          ]
        : [
            [ax + 1, lane],
            [bx - 1, lane],
          ];
    return { path, length: Math.abs(bx - ax) - 2, speed: 1 + (i % 4) * 0.13 };
  });
}

export function courtCrowd(tier = "medium") {
  const count = courtCrowdBudget[tier] ?? courtCrowdBudget.medium;
  const occupiedSeats = volleyballShelterSeats
    .map((seat, i) => ({
      ...seat,
      seatedPose: ["WatchRelaxed", "WatchKnees", "WatchRally"][i],
    }))
    .filter((seat, i) => i > 0 || tier === "high");
  const standing = spectators().slice(0, Math.ceil(count * 0.62) - occupiedSeats.length);
  const watching = [...occupiedSeats, ...standing];
  // The authored coast terrace sits 18 mm below the legacy content frame.
  // Promenade pavers instead have their exposed top at +25 mm. Keep shoes
  // on those actual surfaces; neither uses the old generic zero plane.
  return [
    ...watching.map((agent) => ({ ...agent, groundOffset: -0.018 })),
    ...walkers(count - watching.length).map((agent) => ({
      ...agent,
      groundOffset: 0.025,
    })),
  ];
}
