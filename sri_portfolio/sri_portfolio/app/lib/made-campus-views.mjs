import { hallViews } from "./calibration-hall.mjs";
import { foundryQuayStops } from "./foundry-sample-quay.mjs";
import { keynoteAudience } from "./keynote-rack.mjs";
import prototypeHall from "./prototype-hall-layout.json" with { type: "json" };
import { projectExchange } from "./foundry-project-exchange.mjs";
import { gaugeFloor } from "./foundry-run-floor.mjs";
import { technicianView } from "./foundry-technician.mjs";
import { madeWorkbench } from "./made-workbench.mjs";
import { folioSite } from "./workbench-folio.mjs";
import { bridgeView } from "./bay-bridge.mjs";
import { aetherPoint, aetherView, aetherSite, madeSitePoint } from "./made-stage.mjs";
import { madeCampus } from "./made-campus-data.mjs";
import { madeGalleryLayout } from "./made-gallery.mjs";
import { foundryTools } from "./foundry-tools.mjs";
export const madeSites = [aetherSite, ...madeCampus.studios];
export {madeSitePoint} from "./made-stage.mjs";
const shot = (
  position,
  target,
  fov,
  portraitPosition = position,
  portraitFov = 64,
  portraitTarget = target,
) => ({
  position,
  target,
  fov,
  portrait: { position: portraitPosition, target: portraitTarget, fov: portraitFov },
});
const camera = {
  ...foundryQuayStops,
  ...hallViews,
  // Account for the desktop reading-panel offset and preserve the whole quay.
  "foundry-overlook": shot([8, 72, 115], [5, 3, 8], 48, [3, 142, 123], 66, [0, 3, 8]),
  campus: shot([34, 28, 60], [-1, 5, 4], 49, [36, 41, 88], 65),
  ring: shot([17, 18, 34], [0, 4, -1], 50, [23, 26, 49], 65),
  keynote: keynoteAudience,
  workbench: madeWorkbench.view,
  "workbench-folio": folioSite.view,
  mobile: shot([12.5, 5.9, 40], [8, 3.7, 30], 45, [14, 7, 42], 65),
  hackathons: prototypeHall.thresholdView,
  "prototype-bench": prototypeHall.benchView,
  "hall-shore": prototypeHall.shoreView,
  "signal-yard": projectExchange.view,
  tools: foundryTools.view,
  demos: shot([6, 12, 16], [0, 4.1, -14], 45, [11, 19, 32], 66),
};
// A point on the exported front footpath, shared by the camera and walker.
export function agentexFrontWalk() {
  const route = madeCampus.walks.find(([a, b]) =>
    a[0] === -12 && a[1] === -14 && b[0] === -4.2 && b[1] === -12.44
  );
  if (!route) return null;
  const [from, to] = route;
  return {
    route,
    // The decoded top of Made_NorthStudioWalk is 2.234 m.
    height: 2.238,
    point: [from[0] + (to[0] - from[0]) / 4, from[1] + (to[1] - from[1]) / 4],
    toward: to,
  };
}

// Ground heights come from the exported studio walk, ramp, and floor slab.
export const agentexDoorWalk = {
  width: 1.8,
  points: [
    [-8.45, 2.238, -13.29],
    [-8.45, 2.238, -14.98],
    [-8, 2.260, -15.50],
    [-8, 2.389, -18.50],
    [-8, 2.384, -19.65],
  ],
};

export function agentexDoorFollow([x, y, z]) {
  // Keep the lens inside the doorway's clear section while the walker can
  // move laterally or turn. A raised free orbit crosses the glazed surround.
  const [,, doorwayZ] = agentexDoorWalk.points[2];
  const exteriorBlend = Math.min(1, Math.max(0, (z - doorwayZ) / 1.2));
  const approachX = agentexDoorWalk.points[0][0];
  const doorwayX = agentexDoorWalk.points[2][0];
  return {
    eye: [doorwayX + (approachX - doorwayX) * exteriorBlend, y + 1.48, z + 1.65],
    focus: [x, y + 1.17, z],
  };
}

export function madeStop(id) {
  if (id === "run-floor") return gaugeFloor.view;
  if (id === "bay") return bridgeView;
  if (id === "technician") return technicianView;
  if (id === "aether-monitor") {
    // Right of the oak route table, before the display plinth. Leave room
    // above the decoded wall screen for its physical Open/Close controls.
    const eye = aetherPoint([1, 1.86, -1.25]);
    const target = aetherPoint([-.18, 2.58, -5.119]);
    return shot(eye, target, 49, eye, 79);
  }
  if (id === "aether-window") {
    // Stand on the graded Aether_Approach, just right of the central folding-door stile.
    const eye = aetherPoint([1.45, 1.72, 8.85]);
    const target = aetherPoint([0, 1.52, 1.06]);
    return shot(eye, target, 51, eye, 68);
  }
  if (id === "arrival") {
    const site = madeSites.find(({ id }) => id === "agentex");
    const [from, to] = madeCampus.walks.find(([a, b]) => a[0] === 0.22102 && b[0] === 12);
    const eye = [
      from[0] + (to[0] - from[0]) * 0.32,
      agentexFrontWalk().height + 1.65,
      from[1] + (to[1] - from[1]) * 0.32,
    ];
    const threshold = site.anchorsLocalThree.threshold;
    const target = madeSitePoint(site, [threshold[0], 2.75, threshold[2]]);
    return shot(eye, target, 61, eye, 71);
  }
  if (id === "agentex-entrance") {
    const site = madeSites.find(({ id }) => id === "agentex");
    const { entryCamera, threshold } = site.anchorsLocalThree;
    const entry = madeSitePoint(site, entryCamera);
    const target = madeSitePoint(site, [threshold[0], 2.65, threshold[2]]);
    const front = agentexFrontWalk();
    const position = front ? [front.point[0], entry[1], front.point[1]] : entry;
    // Stand at the plaza edge of the same 2.8 m studio walk. The wider
    // portrait field includes both fixed display wings around the doorway.
    const [a,b] = front.route;
    const u = .63;
    const portraitEye = [a[0]+(b[0]-a[0])*u, front.height+1.64, a[1]+(b[1]-a[1])*u+.94];
    const portraitFocus = madeSitePoint(site, [0, 2.35, threshold[2]]);
    return shot(position, target, 62, portraitEye, 104, portraitFocus);
  }
  if (id === "aether")
    return { ...aetherView("inside"), portrait: aetherView("inside", true) };
  const site = madeSites.find((s) => s.id === id);
  if (site) {
    return {
      ...madeProjectView(site.id, "inside"),
      portrait: madeProjectView(site.id, "inside", true),
    };
  }
  return camera[id] || null;
}

// Entry and reading views share the same real doorway and gallery datum. Keep
// the camera at adult eye level, inside the glass, looking toward the work.
export function madeProjectView(id, phase = "inside", portrait = false) {
  if (id === "aether") return aetherView(phase, portrait);
  const site = madeSites.find((s) => s.id === id);
  if (!site) return null;
  const layout = madeGalleryLayout(site);
  if (id === "agentex" && phase === "inside" && !portrait) {
    return {
      position: madeSitePoint(site, [0.3, layout.floor + 1.85, 3.0]),
      target: madeSitePoint(site, [0.85, layout.floor + 1.55, -1.2]),
      fov: 60,
    };
  }
  const localEye = phase === "entry"
    ? [0, layout.floor + 1.65, site.size[2] / 2 + 3.8]
    : portrait ? [0, layout.floor + 1.85, 4.0] : [0.45, layout.floor + 1.85, 2.6];
  // In portrait, frame the Agentex exhibit and its table rather than the soffit.
  const targetRise = portrait && phase === "inside" && id === "agentex" ? 1.50 : 1.99;
  return {
    position: madeSitePoint(site, localEye),
    target: madeSitePoint(site, [portrait ? 0 : 0.85, layout.exhibit[1] + targetRise, layout.exhibit[2] - 0.22]),
    fov: phase === "entry" ? (portrait ? 65 : 48) : (portrait ? 60 : 55),
  };
}

// A gallery is an occupied room, not an unconstrained island orbit. The eye
// stays in the clear central approach, below the real first-floor slab and
// suspended lighting, and behind the console without reaching the glazing.
export function madeGalleryOrbitLimits(site, distance, targetHeight) {
  const layout = madeGalleryLayout(site);
  const ceiling = site.id === "gitcue" || site.size[1] <= 7.6
    ? site.size[1] - 0.8 : 4.41;
  const minHeight = layout.floor + 1.25;
  const maxHeight = Math.min(layout.floor + 2.85, ceiling - 0.55);
  const minDistance = 3.2;
  const maxDistance = site.size[2] / 2 - 0.65 - (layout.exhibit[2] - 0.22);
  const radius = Math.max(minDistance, Math.min(maxDistance, distance));
  const angle = (height) => Math.acos(Math.max(-1, Math.min(1, (height - targetHeight) / radius)));
  return {
    minHeight, maxHeight, minDistance, maxDistance,
    minPolar: angle(maxHeight), maxPolar: angle(minHeight),
    minAzimuth: site.yaw - 0.42, maxAzimuth: site.yaw + 0.42,
  };
}
