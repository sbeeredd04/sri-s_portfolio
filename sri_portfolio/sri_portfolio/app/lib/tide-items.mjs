import { xPosts } from "./social-posts.mjs";
import { publishedFieldnotes, externalFieldnotes } from "./fieldnotes.mjs";
import { recentProjects } from "../json/personal.js";

// The desk, its physical reader and the URL all use the same publication order.
export const dispatches = xPosts.map(
  ({ id, title, summary, href, dateLabel }) => ({
    id,
    title,
    body: summary,
    href,
    dateLabel,
    source: "X",
    action: "Read on X",
  }),
);
export const readingList = [
  ...publishedFieldnotes.map(({ slug, title, summary, publishedAt }) => ({
    id: slug,
    title,
    body: summary,
    dateLabel: publishedAt,
    href: "/fieldnotes/" + slug,
    source: "Essay",
    action: "Read the essay",
  })),
  ...externalFieldnotes.map(({ id, title, summary, href, dateLabel }) => ({
    id,
    title,
    body: summary,
    href,
    dateLabel,
    source: "LinkedIn",
    action: "Read on LinkedIn",
  })),
  ...dispatches,
];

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
    desk: readingList.map(({ id }) => id),
    bindery: ["draft", "evidence", "revision"],
    "reading-grove": dispatches.map(({ id }) => id),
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
