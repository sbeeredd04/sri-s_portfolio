import { agentWars } from "./social-posts.mjs";
import { roomPageHref } from "./reading-rooms.mjs";

// The same standalone documents can be reached from the waterfront, its
// search panel and any reading page. The TV collection has its own URL.
function room(id, label) {
  return { id, label, href: roomPageHref(id) };
}

export const directory = {
  id: "directory",
  label: "All places",
  href: "/rooms",
};
export const websiteGroups = [
  {
    title: "Work",
    pages: [
      room("work", "Projects"),
      { id: "catalog", label: "All work", href: "/#work" },
      room("skills", "Skills"),
      room("journey", "Experience"),
      room("writing", "Writing"),
      { id: "resume", label: "Résumé", href: "/resume" },
      room("contact", "Contact"),
    ],
  },
  {
    title: "Personal",
    pages: [
      room("about", "About me"),
      room("music", "Music"),
      {
        id: "shows",
        label: "Comfort shows",
        href: roomPageHref("music", "shows"),
      },
      room("notes", "Outdoor journal"),
      room("socials", "Social posts"),
      room("discoveries", "Discoveries"),
      { id: "story", label: "Full story", href: "/story" },
    ],
  },
];
export const websitePages = [
  directory,
  ...websiteGroups.flatMap((g) => g.pages),
];

// Avoid pulling scene models and the navigation graph into reading pages.
// These routes are round-tripped through the actual Explore parser in tests.
export function exploreRoomHref(id) {
  const routes = {
    work: "place=foundry&camera=desk",
    skills: "place=foundry&camera=desk&stop=systems",
    journey: "camera=desk&stop=experience",
    about: "camera=desk&stop=coffee",
    music: "place=after-hours&camera=desk",
    shows: "place=after-hours&camera=desk&stop=cinema",
    notes: "place=fieldnotes&camera=desk&stop=lookout",
    writing: "place=fieldnotes&camera=desk",
    socials: "place=fieldnotes&camera=desk&item=" + agentWars.id,
    contact: "camera=desk&stop=coffee&item=contact",
    discoveries: "camera=world",
  };
  return Object.hasOwn(routes, id) ? "/explore?" + routes[id] : "/explore";
}

// The embedded console has its own event listener. On standalone pages,
// navigate directly. Archived landmarks keep their original stop links.
export function commandHref(action) {
  if (!action) return null;
  const { type, content, biome, stop } = action;
  if (type === "open") {
    if (content === "index") return directory.href;
    return websitePages.find((p) => p.id === content)?.href || null;
  }
  const places = {
    studio: "home",
    projects: "foundry",
    court: "after-hours",
    entertainment: "after-hours",
    trail: "out-there",
    future: "fieldnotes",
  };
  if (biome === "planet") return "/explore?camera=world";
  if (!Object.hasOwn(places, biome)) return null;
  const island = places[biome];
  if (type === "stop" && stop)
    return "/simulation?" + new URLSearchParams({ island, stop });
  if (type !== "travel") return null;
  if (biome === "trail") return exploreRoomHref("notes");
  return island === "home" ? "/explore" : "/explore?place=" + island;
}

// Only local reading pages can be embedded. The résumé, story and catalogue
// have their own navigation and remain ordinary links.
export const roomPages = websitePages.filter(({ href }) =>
  href.startsWith("/rooms/"),
);

export function pageByStop(place, stop = "desk", item = 0) {
  switch (place) {
    case "home":
      if (stop === "vista" || (stop === "coffee" && item === 2))
        return "contact";
      if (stop === "experience" || stop === "college") return "journey";
      if (stop === "photos" || stop === "coffee") return "about";
      return item === 1 ? "skills" : "work";
    case "foundry":
      return ["agent-garden", "workshop"].includes(stop) ? "skills" : "work";
    case "after-hours":
      return stop === "cinema" ? "shows" : "music";
    case "fieldnotes":
      return stop === "lookout" ? "notes" : "writing";
    default:
      return "work";
  }
}
