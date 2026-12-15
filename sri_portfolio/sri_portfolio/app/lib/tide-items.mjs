import { xPosts } from "./social-posts.mjs";
import { externalFieldnotes } from "./fieldnotes.mjs";
import { recentProjects } from "../json/personal.js";

const systems = [
  ...recentProjects.map(({ id }) => id),
  "aether",
  "agentex",
  "gitcue",
];

// Stable IDs are shared by the address bar, the guide and its return links.
// The order in each list matches the physical controls at that stop.
const exhibits = {
  home: {
    desk: ["projects", "skills", "repos"],
    coffee: ["promenade", "hobbies", "contact"],
    experience: ["offseason", "geometric-media", "biodesign"],
    college: ["asu", "soda", "mesa"],
    photos: ["student-days", "soda"],
    vista: ["overlook", "contact"],
  },
  foundry: {
    desk: [...systems, "mesa", "csdna", "soda"],
    systems,
    workshop: ["context", "model", "tool", "evaluation", "review"],
    "agent-garden": ["context", "tools", "checks"],
  },
  "after-hours": {
    desk: ["v4", "on-repeat"],
    stage: ["v4", "amano", "song-rec"],
    cinema: [
      "brooklyn-nine-nine",
      "big-bang-theory",
      "friends",
      "fresh-prince",
      "himym",
    ],
    "listening-grove": ["v4", "song-rec"],
  },
  fieldnotes: {
    desk: [
      ...xPosts.map(({ id }) => id),
      ...externalFieldnotes.map(({ id }) => id),
      "archive",
    ],
    bindery: ["draft", "evidence", "revision"],
    "reading-grove": ["journaling", "planning", "focus", "checking-in"],
    lookout: ["viewfinder", "golden-gate", "inner-bay"],
  },
};

export function itemIds(place, stop = "desk") {
  if (!Object.hasOwn(exhibits, place) || !Object.hasOwn(exhibits[place], stop))
    return [];
  return exhibits[place][stop];
}

export function itemIndex({ place, stop, item }) {
  return Math.max(0, itemIds(place, stop).indexOf(item));
}
