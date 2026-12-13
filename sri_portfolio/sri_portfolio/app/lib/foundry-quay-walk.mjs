import { madeCampus } from "./made-campus-data.mjs";
import { aetherPoint } from "./made-stage.mjs";
// Foundry-local foot coordinates, metres. Preserve every exported limestone
// fillet so movement and clearance use the same line through the olive allée.
const routeStart = madeCampus.walks.findIndex(([a,b]) => a[0] === -44 && a[1] === -34 && b[0] > -42 && b[1] > -34);
const routeEnd = madeCampus.walks.findIndex(([a,b]) => a[0] < -35 && b[0] === -18 && b[1] === -3.5);
const allee = madeCampus.walks.slice(routeStart, routeEnd + 1);
const pave = ([x,z]) => [x, 2.2274, z];
const ramp = (x,z) => aetherPoint([x, .013 + (.18 - .013) * (9.5 - z) / (9.5 - 5.48), z]);

const path = local => ({ local });
const stop = (local, id, label, look) => ({ local, stop: { id, label, look } });
const proof = aetherPoint([-3.465, 1.46 - 1.68, -4.37]);

export const foundryQuayWalk = [
  // The original walk center grazes the two cast lamp footings here.
  ...[[-44,-34],[-43.65,-34.22],[-42.75,-33.22],[-41.85,-31.86],[-41.3,-30.55],[-40.95,-29.48],[-40.55,-28.94]].map(xz => path(pave(xz))),
  ...allee.slice(1,-1).flatMap(([,end]) => {
    const points = [path(pave(end))];
    if (end[0] === -39 && end[1] < -20)
      points.push(stop(pave([-39,-21.8]), "quay-proof-window", "The proof window", proof));
    if (end[0] === -36.12082)
      return [stop(pave(end), "quay-olive-passage", "The olive passage", pave([-19.8,-3.6]))];
    return points;
  }),
  path(pave([-18.5,-3.51])),
  path(aetherPoint([0,.025,10.5])),
  path(ramp(0,9.5)),
  stop(ramp(1.45,8.85), "quay-shop-window", "The drafting window", aetherPoint([0,1.52-1.68,1.06])),
  // Look across the meeting stile and both pulls, with the worktable behind them.
  stop(ramp(.75,6.28), "quay-aether-door", "The Aether door", aetherPoint([-.05,1.50-1.68,4.85])),
];
