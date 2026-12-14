import { Vector3 } from "three";
import { entrance } from "./tide-places.mjs";
import { stops } from "./tide-stops.mjs";
import { islands, globalPoint } from "./tide-survey.mjs";
import { locationOf } from "./tide-tour.mjs";

// Exterior labels attach to a real entrance. Interior marks use the same
// target as the inspection lens. Only one mark per entrance is shown outside.
// A projected tag rises above its anchor. Attach the glint to the opening
// beneath the name plate so the tag never sits on top of the lettering at arrival.
const doorway = (id, label) => [
  0,
  entrance.heights[id] - entrance.signDrop - 2.55,
  8.01,
  label,
];
const fronts = {
  home: {
    desk: [0, 3.86, 8.01, "Home studio"],
    coffee: [17.45, 3.55, 7.26, "Tideglass"],
    experience: [34, 4.74, 6.97, "The Study"],
  },
  foundry: {
    desk: doorway("foundry", "Foundry"),
    systems: [19.75, 3.64, 6.5],
    workshop: [31.25, 3.64, 6.5],
  },
  "after-hours": {
    desk: doorway("after-hours", "After hours"),
    stage: [-19.75, 3.86, 6.5],
    cinema: [-31.25, 3.86, 6.5],
  },
  fieldnotes: {
    desk: doorway("fieldnotes", "Fieldnotes"),
    lookout: [-19.75, 3.64, 6.5],
    bindery: [-31.25, 3.64, 6.5],
  },
};
const descriptions = {
  home: "Projects, skills and GitHub repositories",
  coffee: "Coffee, hobbies and contact",
  experience: "AI engineering, research and experience",
  college: "Arizona State and the SoDA community",
  photos: "A photograph from my student days",
  vista: "City skyline and contact",
  foundry: "The project portfolio",
  systems: "Aether and other AI projects",
  workshop: "Review an AI draft against the code",
  "agent-garden": "Trace an agent workflow",
  "after-hours": "My music and the turntable",
  stage: "Listen to an original track",
  cinema: "Choose a show on the big screen",
  "listening-grove": "A listening spot by the water",
  fieldnotes: "Writing about AI and engineering",
  bindery: "An annotated engineering draft, from claim to proof",
  lookout: "The Golden Gate and the inner bay",
  "reading-grove": "Read beneath the trees",
};

export const places = islands.flatMap((site) =>
  stops[site.id].map((stop) => {
    const front = fronts[site.id][stop.id];
    const body = descriptions[stop.id === "desk" ? site.id : stop.id];
    return {
      ...stop,
      place: site.id,
      key: site.id + "/" + stop.id,
      label: site.label,
      body,
      building: front?.[3] || stop.title,
      outside: front && new Vector3(...globalPoint(site, front)),
      // Raise the interaction point above the centre of the physical display.
      anchor: new Vector3(...globalPoint(site, stop.target)).add(
        new Vector3(
          0,
          stop.id === "workshop" ? 0.78 : stop.id === "cinema" ? 1.28 : 0,
          0,
        ),
      ),
      standWorld: locationOf(site.id, stop),
    };
  }),
);

// The label sits above its anchor. Include the stem and expanding glint,
// plus enough clearance for the keyboard focus ring.
const overlaps = (a, b) =>
  a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

// Reserve the moving silhouette, including the backpack and stride. The
// first-person lens sits on the walker axis, with no avatar to protect.
function walkerBounds(camera, body, point, width, height) {
  if (Math.hypot(camera.position.x - body.x, camera.position.z - body.z) < 0.1)
    return null;
  point.set(body.x, 1.84, body.z).applyMatrix4(camera.matrixWorldInverse);
  const pixels =
    (height * camera.projectionMatrix.elements[5]) / (-2 * point.z);
  point.applyMatrix4(camera.projectionMatrix);
  const x = (1 + point.x) * width * 0.5;
  const top = (1 - point.y) * height * 0.5;
  point.set(body.x, 0, body.z).project(camera);
  const feet = (1 + point.x) * width * 0.5;
  return {
    left: Math.min(x, feet) - pixels * 0.4,
    right: Math.max(x, feet) + pixels * 0.4,
    top: top - 8,
    bottom: (1 - point.y) * height * 0.5 + 8,
  };
}

// Keep each marker close to its subject. If there is no clear slot,
// the Inspect action, keyboard shortcut and Places list stay available.
function slot(u, v, width, height, near, walker, controls, used) {
  const small = width <= 760;
  const half = small ? (near ? 73 : 85) : near ? 91 : 106;
  const up = small ? 59 : 64;
  const down = 22;
  if (u < half || u > width - half || v < up || v > height - down) return;
  const box = {
    left: u - half,
    right: u + half,
    top: v - up,
    bottom: v + down,
  };
  if (walker && overlaps(box, walker)) {
    const lift = box.bottom - walker.top;
    if (lift > Math.max(90, height * 0.16)) return;
    box.top -= lift;
    box.bottom = walker.top;
    v -= lift;
  }
  if (box.top < 0 || used.some((other) => overlaps(box, other))) return;
  for (const control of controls) {
    if (!overlaps(box, control)) continue;
    // Nudge a clipped edge away from the notes, never detach a tag
    // from its exhibit just to fit another label on a small screen.
    const beside =
      u > (control.right + control.left) / 2
        ? control.right - box.left
        : control.left - box.right;
    const below = control.bottom - box.top;
    const dx = Math.abs(beside) < below ? beside : 0;
    const dy = dx ? 0 : below;
    if (Math.abs(dx) > 32 || dy > 32) return;
    u += dx;
    v += dy;
    box.left += dx;
    box.right += dx;
    box.top += dy;
    box.bottom += dy;
    if (
      box.left < 0 ||
      box.right > width ||
      box.bottom > height ||
      (walker && overlaps(box, walker)) ||
      controls.some((a) => overlaps(box, a)) ||
      used.some((a) => overlaps(box, a))
    )
      return;
    break;
  }
  used.push(box);
  return "translate3d(" + Math.round(u) + "px," + Math.round(v) + "px,0)";
}

// No DOM measurements or React renders in the frame loop.
export function createMarkers() {
  const point = new Vector3(),
    used = [];
  return (elements, camera, body, site, x, z, width, height, guide) => {
    if (!elements) return;
    const walker = walkerBounds(camera, body, point, width, height);
    const outside = z >= 7.72 || Math.abs(x) > 37;
    used.length = 0;
    for (const s of places) {
      const el = elements[s.key];
      if (!el) continue;
      let show =
        site.id === s.place &&
        (!guide || (guide.place === s.place && guide.id === s.id));
      const distance = Math.hypot(
        s.standWorld.x - body.x,
        s.standWorld.z - body.z,
      );
      const facade = s.outside && outside;
      if (show) {
        const garden = Math.abs(s.stand[0]) > 37;
        show = outside
          ? (facade || garden) && distance < 52
          : distance < (garden ? 11 : 18) &&
            (garden ||
              (s.id === "desk"
                ? Math.abs(x) < 12
                : Math.abs(x - s.stand[0]) < 6.2));
        if (show) {
          point.copy(facade ? s.outside : s.anchor);
          if (!facade) point.y += 0.34;
          point.project(camera);
          const u = (point.x + 1) * width * 0.5,
            v = (1 - point.y) * height * 0.5;
          const transform =
            point.z < 1 &&
            point.z > 0 &&
            slot(
              u,
              v,
              width,
              height,
              distance <= 3.8,
              walker,
              elements.obstacles ?? [],
              used,
            );
          show = !!transform;
          if (show) {
            if (el.style.transform !== transform)
              el.style.transform = transform;
            const name = facade ? "front" : "inside";
            if (el.dataset.view !== name) el.dataset.view = name;
            const near = String(distance <= 3.8);
            if (el.dataset.near !== near) el.dataset.near = near;
            const range = distance <= 3.8 ? "↗" : "Walk";
            if (el.lastElementChild.textContent !== range)
              el.lastElementChild.textContent = range;
          }
        }
      }
      if (el.hidden === !!show) el.hidden = !show;
    }
  };
}
