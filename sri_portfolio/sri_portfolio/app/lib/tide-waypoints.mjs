import { Vector3 } from "three";
import { stops } from "./tide-stops.mjs";
import { islands, globalPoint } from "./tide-survey.mjs";
import { locationOf } from "./tide-tour.mjs";

// Exterior labels attach to a real entrance. Interior marks use the same
// target as the inspection lens. Only one mark per entrance is shown outside.
const fronts = {
  home: {
    desk: [0, 3.86, 8.01, "Home studio"],
    coffee: [17.45, 3.55, 7.26, "Tideglass"],
    experience: [34, 4.74, 6.97, "The Study"],
  },
  foundry: {
    desk: [0, 4.16, 8.01, "Foundry"],
    systems: [19.75, 3.64, 6.5],
    workshop: [31.25, 3.64, 6.5],
  },
  "after-hours": {
    desk: [0, 3.81, 8.01, "After hours"],
    stage: [-19.75, 3.86, 6.5],
    cinema: [-31.25, 3.86, 6.5],
  },
  fieldnotes: {
    desk: [0, 3.96, 8.01, "Fieldnotes"],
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
  workshop: "Try the GitCue evaluation",
  "agent-garden": "Trace an agent workflow",
  "after-hours": "My music and the turntable",
  stage: "Listen to an original track",
  cinema: "Choose a show on the big screen",
  "listening-grove": "A listening spot by the water",
  fieldnotes: "Writing about AI and engineering",
  bindery: "Excerpts from my writing archive",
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
      anchor: new Vector3(...globalPoint(site, stop.target)),
      standWorld: locationOf(site.id, stop),
    };
  }),
);

// One projection per visible landmark. No DOM measurements or React renders
// in the frame loop. Suppress other rooms through the side walls.
export function createMarkers() {
  const point = new Vector3(),
    used = [];
  return (elements, camera, body, site, x, z, width, height, guide, hidden) => {
    if (!elements) return;
    const small = width <= 760 || height <= 560;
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
          const margin = small ? 68 : 93;
          const aboveNotes = small
            ? v > Math.min(height * 0.38, 274)
            : u > 390 || v < height * 0.28;
          show =
            point.z < 1 &&
            point.z > 0 &&
            u >= margin &&
            u <= width - margin &&
            v > (small ? 153 : 155) &&
            v < height - (small ? 144 : 175) &&
            (hidden || aboveNotes) &&
            !used.some(
              (a) =>
                Math.abs(a.u - u) < margin * 1.85 && Math.abs(a.v - v) < 70,
            );
          if (show) {
            used.push({ u, v });
            const transform =
              "translate3d(" + Math.round(u) + "px," + Math.round(v) + "px,0)";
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
