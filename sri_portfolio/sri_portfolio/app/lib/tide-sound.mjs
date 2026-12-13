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

// Give the shoreline a little space behind the score. A manual ambience
// level can still bring all layers up to their original full gain.
export const defaultAmbience = 0.5;

export const mixChoices = [
  {
    name: "Full mix",
    musicLevel: 1,
    environmentLevel: defaultAmbience,
    effectsLevel: 1,
  },
  {
    name: "Ambience",
    musicLevel: 0,
    environmentLevel: defaultAmbience,
    effectsLevel: 0.55,
  },
  { name: "Music only", musicLevel: 1, environmentLevel: 0, effectsLevel: 0 },
];

// All motifs share the entry chord. The silhouette of the first interval
// identifies the district even with the music fader at zero.
const motifs = {
  "bay-home": [293.66, 440, 587.33],
  "bay-foundry": [440, 659.26, 880],
  "bay-after-hours": [329.63, 293.66, 220],
  "bay-fieldnotes": [220, 329.63, 440],
  "bay-cinema": [196, 293.66, 392],
  "bay-map": [146.83, 220, 293.66],
};

export function tideCue(place, kind) {
  const motif = motifs[place];
  if (!motif) return;
  const quick = place === "bay-foundry";
  if (kind === "press")
    return {
      notes: [motif[0] / 2, motif[1]],
      weights: [1, 0.19],
      attack: quick ? 0.005 : 0.009,
      spacing: 0.009,
      duration: quick ? 0.095 : 0.155,
      gain: 0.075,
    };
  if (kind === "reveal" || kind === "nearby")
    return {
      notes: kind === "reveal" ? motif : motif.slice(0, 2),
      spacing: quick ? 0.054 : 0.088,
      attack: quick ? 0.012 : 0.024,
      duration: quick ? 0.19 : 0.36,
      gain: kind === "reveal" ? 0.031 : 0.021,
    };
}

// Hysteresis around the exhibit clearance keeps the signal from retriggering
// each time the visitor changes direction along the same boundary.
export class ExhibitCue {
  ready = true;
  last = -Infinity;

  advance({ view, paused, speed, waterfront }, now) {
    const { place, stop, distance, presence } = waterfront;
    if (view !== "walk" || paused || distance > 6) {
      this.ready = true;
      return false;
    }
    if (distance > 4 || presence < 0.25) return false;
    if (!this.ready && this.place === place && this.stop === stop) return false;
    this.place = place;
    this.stop = stop;
    this.ready = false;
    if (speed < 0.1 || now - this.last < 2.5) return false;
    this.last = now;
    return true;
  }
}
