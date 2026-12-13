import { islands } from "./tide-survey.mjs";
import { plans, districts } from "./tide-plan.mjs";
import { gardens } from "./tide-gardens.mjs";
const desks = {
  home: "Studio desk",
  foundry: "Project bench",
  "after-hours": "Record player",
  fieldnotes: "Reading desk",
};
export const stops = Object.fromEntries(
  islands.map(({ id }) => {
    const { deskEye: eye, deskTarget: target, deskStand: stand } = plans[id];
    return [
      id,
      [
        { id: "desk", title: desks[id], eye, target, stand },
        ...districts[id].stops,
        ...gardens[id].stops,
      ],
    ];
  }),
);
export function stopAt(place, stop) {
  return stops[place].find((s) => s.id === stop) || stops[place][0];
}
export function closest(place, x, z) {
  let min = Infinity,
    stop;
  for (const s of stops[place]) {
    const d = Math.hypot(x - s.stand[0], z - s.stand[1]);
    if (d < min) {
      min = d;
      stop = s;
    }
  }
  return { stop, distance: min };
}
