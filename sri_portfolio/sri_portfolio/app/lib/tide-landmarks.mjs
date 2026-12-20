import { entrance } from "./tide-places.mjs";
import { stops } from "./tide-stops.mjs";
import { islands } from "./tide-survey.mjs";

// The search panel and walking guide share labels with the 3D layer.
// Exterior glints sit below the name plates, leaving room for the labels.
const doorway = (id, label) => [
  0,
  entrance.heights[id] - entrance.signDrop - 2.55,
  8.01,
  label,
];
export const fronts = {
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
  home: "Try Software Factory, browse projects, skills and GitHub repositories",
  coffee: "Coffee, hobbies and contact",
  experience: "AI engineering, research and experience",
  college: "Arizona State and the SoDA community",
  photos: "A photograph from my student days",
  vista: "City skyline and contact",
  foundry: "The project portfolio",
  systems: "Software Factory, Stacks Ledger and CodeGraph",
  workshop: "Review an AI draft against the code",
  "agent-garden": "Trace an agent workflow",
  "after-hours": "My music and the turntable",
  stage: "Listen to an original track",
  cinema: "Choose a show on the big screen",
  "listening-grove": "A listening spot by the water",
  fieldnotes: "Writing about AI and engineering",
  bindery: "An annotated engineering draft, from claim to proof",
  lookout: "The Golden Gate and the inner bay",
  "reading-grove": "Short posts about software and AI",
};

// One short reason to open each stop, including when its pin is off screen.
const cues = {
  home: "Test an AI fix",
  coffee: "Life off screen",
  experience: "My work history",
  college: "My time at ASU",
  photos: "Student projects",
  vista: "City postcard",
  foundry: "Explore projects",
  systems: "Compare tools",
  workshop: "Check an AI draft",
  "agent-garden": "Trace an agent",
  "after-hours": "Play a record",
  stage: "Hear my track",
  cinema: "Choose a show",
  "listening-grove": "Listen outdoors",
  fieldnotes: "Tech essays",
  bindery: "Edit a draft",
  lookout: "Take a postcard",
  "reading-grove": "Short posts",
};

export function stopCue(place, stop) {
  return cues[stop === "desk" ? place : stop];
}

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
    };
  }),
);
