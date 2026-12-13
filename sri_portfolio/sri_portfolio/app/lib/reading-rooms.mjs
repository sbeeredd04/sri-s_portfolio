export const continuations = {
  work: {
    id: "journey",
    label: "The people and places behind the work",
    note: "A project is one part of the story. Here’s where I’ve been building.",
  },
  journey: {
    id: "about",
    label: "Meet the person outside the résumé",
    note: "There’s a life around all this work, too.",
  },
  about: {
    id: "music",
    label: "Come into the listening room",
    note: "Three monitors. A project open. This is what’s usually playing.",
  },
  music: {
    id: "work",
    href: "/projects/amano",
    label: "How Song Rec became Amano",
    note: "I wanted recommendations that sounded like my listening history. That question turned into two projects.",
  },
  notes: {
    id: "about",
    label: "A few more sides of me",
    note: "New cities, a good game, and another idea to try.",
  },
  writing: {
    id: "contact",
    label: "Start a conversation",
    note: "Notes on building with AI. A conversation can take the idea further.",
  },
  socials: {
    id: "writing",
    label: "A page for what comes next",
    note: "A home for longer stories, connected to the conversations elsewhere.",
  },
  contact: {
    id: "work",
    label: "Find something to talk about",
    note: "A product, an experiment, or an idea we could make together.",
  },
  skills: {
    id: "work",
    label: "See what the tools became",
    note: "The interesting part is what you make with them.",
  },
  discoveries: {
    id: "about",
    label: "The person behind the little details",
    note: "Some clues make more sense when you know me a little.",
  },
};

// Music is the default; only the supported alternate section enters URLs.
export const entertainmentSection = (value) => value === "shows" ? "shows" : "music";

// Tab selection replaces only this room's collection parameter. Keep campaign,
// accessibility and other independent URL state, including the current anchor.
export function entertainmentSectionHref(href, section) {
  const url = new URL(href, "https://portfolio.invalid");
  if (entertainmentSection(section) === "shows")
    url.searchParams.set("collection", "shows");
  else url.searchParams.delete("collection");
  return `${url.pathname}${url.search}${url.hash}`;
}

export function roomPageHref(id, collection = "all", hash = "") {
  if (id === "music") collection = entertainmentSection(collection) === "shows" ? "shows" : "all";
  const query =
    collection !== "all" ? `?collection=${encodeURIComponent(collection)}` : "";
  const anchor =
    id === "work" && /^#project-[a-z0-9-]+$/.test(hash) ? hash : "";
  return `/rooms/${encodeURIComponent(id)}${query}${anchor}`;
}

export function roomWorldHref(id, collection = "all", hash = "") {
  const query = new URLSearchParams({ room: id });
  if (id === "work" && collection !== "all")
    query.set("collection", collection);
  if (id === "music" && entertainmentSection(collection) === "shows")
    query.set("collection", "shows");
  const anchor =
    id === "work" && /^#project-[a-z0-9-]+$/.test(hash) ? hash : "";
  return `/simulation?${query}${anchor}`;
}

// A room's independent page returns to its physical place, so closing the
// reading sheet reveals the same subject rather than an unrelated globe view.
export function roomWorldDestination(id, collection = "all") {
  if (id === "music")
    return { world: "entertainment", stop: entertainmentSection(collection) === "shows" ? "cinema" : "listening" };
  if (id === "work")
    return {
      world: "projects",
      stop: ["mobile", "hackathons"].includes(collection)
        ? collection
        : "arrival",
    };
  return (
    {
      journey: { world: "studio", stop: "desk" },
      about: { world: "studio", stop: "arrival" },
      skills: { world: "projects", stop: "workbench" },
      notes: { world: "trail", stop: "overlook" },
      writing: { world: "future", stop: "writing" },
      socials: { world: "future", stop: "socials" },
      contact: { world: "future", stop: "collaborate" },
      discoveries: { world: "planet", stop: "arrival" },
    }[id] || { world: "planet", stop: "arrival" }
  );
}

// One directory powers the biome shelf and Spotlight. Visual previews use
// captured page thumbnails; this metadata remains useful for search.
export const biomeRooms = {
  studio: ["journey", "about"],
  projects: ["work", "skills"],
  court: ["music", "about"],
  entertainment: ["music", "about"],
  trail: ["notes"],
  future: ["writing", "socials", "contact"],
};
export const roomCovers = {
  work: {
    kicker: "Selected work",
    title: "Curiosity, put to work.",
    detail: "Apps · Research · Experiments",
    mark: "↗",
  },
  journey: {
    kicker: "People & places",
    title: "Building. Learning. Still becoming.",
    detail: "Offseason · ASU · Research",
    mark: "01—06",
  },
  about: {
    kicker: "A little about me",
    title: "Always a little curious.",
    detail: "Curiosity, friends & a good game",
    mark: "sri.",
  },
  skills: {
    kicker: "The toolkit",
    title: "Skills in practice",
    detail: "Search tools and see where I used them",
    mark: "{ }",
  },
  music: {
    kicker: "After hours",
    title: "Leave something good on.",
    detail: "Side A: music · Side B: comfort shows",
    mark: "◉",
  },
  notes: {
    kicker: "The outdoor journal",
    title: "A different angle.",
    detail: "On foot, through my lens",
    mark: "↟",
  },
  writing: {
    kicker: "Fieldnotes",
    title: "Notes from the in-between.",
    detail: "AI engineering · Ideas · Observations",
    mark: "✳",
  },
  socials: {
    kicker: "Around the internet",
    title: "Find me around the internet.",
    detail: "GitHub · LinkedIn · Email",
    mark: "@",
  },
  contact: {
    kicker: "Correspondence",
    title: "Pull up a chair.",
    detail: "A private note to Sri",
    mark: "Dear Sri,",
  },
  discoveries: {
    kicker: "Little discoveries",
    title: "Little things, left to find.",
    detail: "Hidden corners of this world",
    mark: "*",
  },
};
