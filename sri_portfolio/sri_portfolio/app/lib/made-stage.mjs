// Shared first studio frame. Dimensions are metres, sea=0, plaza=2.2m.
export const madeStage = {
  level: 2.2,
  outline: [
    [-47.5, -32],
    [-42, -40],
    [37, -40],
    [47.5, -31],
    [47.5, 28],
    [39, 40],
    [-40, 40],
    [-47.5, 33],
  ],
};
export const aetherSite = {
  id: "aether",
  center: [-26, 2.2, -14],
  yaw: Math.PI / 4,
  size: [12, 8.4, 11],
};
export function madeSitePoint(site, [x, y, z]) {
  const c = Math.cos(site.yaw),
    s = Math.sin(site.yaw);
  return [
    site.center[0] + x * c + z * s,
    site.center[1] + y,
    site.center[2] - x * s + z * c,
  ];
}
export function aetherPoint(p) {return madeSitePoint(aetherSite,p);}
export const aetherViews = {
  outside: {
    position: aetherPoint([17, 11, 22]),
    target: aetherPoint([0, 3.3, 0]),
    fov: 45,
  },
  entry: {
    position: aetherPoint([0, 1.83, 9.5]),
    target: aetherPoint([0, 1.83, -1]),
    fov: 42,
  },
  inside: {
    position: aetherPoint([1.23, 1.86, 2.32]),
    target: aetherPoint([0, 1.24, 1.06]),
    fov: 42,
  },
};

// The visitor looks across the working table from its clear right-hand aisle.
// These positions also feed the shipped-mesh camera clearance check.
export function aetherView(name, portrait = false) {
  const shot = aetherViews[name];
  if (!portrait) return shot;
  if (name === "inside")
    return {
      position: aetherPoint([1.15, 1.86, 2.48]),
      target: aetherPoint([0, 1.22, 1.06]),
      fov: 65,
    };
  return {
    ...shot,
    position:
      name === "outside"
        ? shot.position.map(
            (p, i) => shot.target[i] + (p - shot.target[i]) * 1.3,
          )
        : shot.position,
    fov: 65,
  };
}
