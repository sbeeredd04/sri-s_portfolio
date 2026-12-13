// Keep musical continuity while walking. Only an intentional close-up of
// the cinema changes the score within a district.
function profile(track, label, description, bed, level, score) {
  return { track, label, description, bed, level, score };
}
export const tideProfiles = {
  "bay-home": profile(
    "world-thread",
    "World Thread",
    "Warm chords over the bay.",
    "open-air",
    0.32,
    0.38,
  ),
  "bay-foundry": profile(
    "workbench",
    "Workbench",
    "A measured pulse in the lab.",
    "quiet-room",
    0.24,
    0.36,
  ),
  "bay-after-hours": profile(
    "somewhere-soft",
    "Somewhere Soft",
    "A slow melody in the listening room.",
    "quiet-room",
    0.24,
    0.37,
  ),
  "bay-cinema": profile(
    "blue-hour",
    "Blue Hour",
    "A quiet score for the screening room.",
    "quiet-room",
    0.2,
    0.34,
  ),
  "bay-fieldnotes": profile(
    "paper-light",
    "Paper Light",
    "Light keys along the garden path.",
    "lakeside",
    0.26,
    0.31,
  ),
  "bay-map": profile(
    "shoreline",
    "Shoreline",
    "Open water and a distant melody.",
    "open-air",
    0.21,
    0.28,
  ),
};
const bay = ["harbor", "Waterfront", "Waves under the pier"];
export const soundStops = {
  home: {
    desk: ["studio", "Studio desk", "Pencil on paper"],
    coffee: ["coffee", "Tideglass Coffee", "Steam and porcelain"],
    experience: ["gallery", "Experience gallery", "Photo prints sliding"],
    college: ["gallery", "College gallery", "Photo prints sliding"],
    photos: ["gallery", "Photo wall", "Photo prints sliding"],
    vista: ["lookout", "Bay overlook", "Ropes against a mast"],
  },
  foundry: {
    desk: ["lab", "Foundry", "Mechanical keys"],
    systems: ["lab", "Systems lab", "Mechanical keys"],
    workshop: ["lab", "Harness lab", "Mechanical switches"],
    "agent-garden": ["grove", "Agent garden", "Wind in the leaves"],
  },
  "after-hours": {
    desk: ["vinyl", "Listening room", "Needle on vinyl"],
    cinema: ["cinema", "Cinema", "Film through a projector"],
    stage: ["piano", "Stage", "Felt piano keys"],
    "listening-grove": ["grove", "Listening grove", "Wind in the leaves"],
  },
  fieldnotes: {
    desk: ["paper", "Reading desk", "Turning pages"],
    bindery: ["paper", "Bindery", "Paper rustling"],
    "reading-grove": ["grove", "Reading grove", "Wind in the leaves"],
    lookout: ["lookout", "Lookout", "Ropes against a mast"],
  },
};

export function sceneFor(place, mode, stop = "desk", distance = 0) {
  const map = mode === "world";
  const id = map
    ? "bay-map"
    : mode === "desk" && place === "after-hours" && stop === "cinema"
      ? "bay-cinema"
      : "bay-" + place;
  const [texture, title, detail] =
    (map || (mode === "walk" && distance > 6)
      ? bay
      : soundStops[place]?.[stop]) || bay;
  return { id, texture, title, detail };
}
export function localTexture({ place, stop, presence }) {
  return presence > 0.22
    ? soundStops[place]?.[stop]?.[0] || "harbor"
    : "harbor";
}

export const mixChoices = [
  { name: "Full mix", musicLevel: 1, environmentLevel: 1, effectsLevel: 1 },
  { name: "Ambience", musicLevel: 0, environmentLevel: 1, effectsLevel: 0.55 },
  { name: "Music only", musicLevel: 1, environmentLevel: 0, effectsLevel: 0 },
];
