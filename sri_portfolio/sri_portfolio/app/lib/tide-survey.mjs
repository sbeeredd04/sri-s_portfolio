// Metres. +Y up, the local public entrance of each building faces +Z.
// A positive yaw rotates local +Z toward world +X. Sea datum is -5.
export const islands = [
  { id: "home", wing: 1, label: "Home", x: 0, z: 0, yaw: 0 },
  {
    id: "foundry",
    wing: 1,
    label: "Foundry",
    x: -76,
    z: -26,
    yaw: Math.PI / 2,
  },
  {
    id: "after-hours",
    wing: -1,
    label: "After hours",
    x: -76,
    z: 40,
    yaw: Math.PI / 2,
  },
  {
    id: "fieldnotes",
    wing: -1,
    label: "Fieldnotes",
    x: 0,
    z: 60,
    yaw: Math.PI,
  },
];
export const survey = Object.fromEntries(
  islands.map((island) => [island.id, island]),
);
export function globalPoint({ x, z, yaw }, [u, y, v]) {
  const c = Math.round(Math.cos(yaw)),
    s = Math.round(Math.sin(yaw));
  return [x + c * u + s * v, y, z - s * u + c * v];
}
export function localPoint({ x, z, yaw }, [px, y, pz]) {
  const c = Math.round(Math.cos(yaw)),
    s = Math.round(Math.sin(yaw));
  return [c * (px - x) - s * (pz - z), y, s * (px - x) + c * (pz - z)];
}
// Exact centrelines. Width 3.8 m, including guardrails. The terrace overlaps
// each approach by one metre. No invisible shortcut over the channel.
export const bridges = [
  {
    from: "home",
    to: "foundry",
    path: [
      [-11, 11],
      [-23, 11],
      [-54, -26],
      [-65, -26],
    ],
  },
  {
    from: "foundry",
    to: "after-hours",
    path: [
      [-65, -15],
      [-65, 29],
    ],
  },
  {
    from: "after-hours",
    to: "fieldnotes",
    path: [
      [-65, 40],
      [-47, 40],
      [-24, 49],
      [-11, 49],
    ],
  },
  {
    from: "fieldnotes",
    to: "home",
    path: [
      [0, 49],
      [0, 11],
    ],
  },
];
