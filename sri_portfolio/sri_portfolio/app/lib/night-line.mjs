import { itemIds } from "./tide-items.mjs";
import { stopAt } from "./tide-stops.mjs";
import { weatherKinds } from "./weather.mjs";
import { islandViews } from "./line-islands.mjs";

// The bay, the walk and the desk all use the same island address.
// The optional panel records what was opened without losing the underlying view.
export const destinations = [
  { id: "home", label: "Home", biome: "studio" },
  { id: "foundry", label: "Foundry", biome: "projects" },
  { id: "after-hours", label: "After hours", biome: "entertainment" },
  { id: "out-there", label: "Out there", biome: "trail" },
  { id: "fieldnotes", label: "Fieldnotes", biome: "future" },
];
export const screens = [
  { id: "projects", label: "Projects" },
  { id: "skills", label: "Skills" },
  { id: "repos", label: "GitHub" },
];
export const views = [
  "home",
  "world",
  "walk",
  "studio",
  ...islandViews.map(({ id }) => id),
];
const panels = [
  "index",
  "search",
  "settings",
  ...destinations.slice(1).map((p) => p.id),
];

export function nightRoute(query = {}) {
  const value = (key) =>
    typeof query.get === "function" ? query.get(key) : query[key];
  const view = views.includes(value("view"))
    ? value("view")
    : value("preview") === "street"
      ? "walk"
      : value("preview") === "studio"
        ? "studio"
        : value("preview") === "map"
          ? "world"
          : "home";
  const target = value("panel") || value("island");
  return {
    view,
    panel: panels.includes(target) ? target : "",
    tab: screens.some((s) => s.id === value("tab")) ? value("tab") : "projects",
  };
}
export function nightAddress(href, route) {
  const url = new URL(href);
  for (const key of [
    "view",
    "preview",
    "panel",
    "island",
    "tab",
    "from",
    "stop",
  ])
    url.searchParams.delete(key);
  if (route.view !== "home") url.searchParams.set("view", route.view);
  if (route.panel) url.searchParams.set("panel", route.panel);
  if (route.panel === "foundry" && route.tab !== "projects")
    url.searchParams.set("tab", route.tab);
  return url.pathname + url.search;
}
export function travelKey(e) {
  if (
    e.defaultPrevented ||
    e.altKey ||
    e.metaKey ||
    e.ctrlKey ||
    e.isComposing ||
    e.target?.closest?.(
      "input,textarea,select,dialog,[role=dialog],[contenteditable]:not([contenteditable=false]),[role=textbox]",
    )
  )
    return "";
  const key = e.key?.toLowerCase();
  return ["w", "a", "s", "d"].includes(key) ? key : "";
}
export function skyTime(altitude) {
  return altitude < -6 ? "night" : altitude > 12 ? "day" : "dusk";
}

// Still thumbnails for the below-fold links only. The playable scene never
// reads this directory or uses a captured frame for its environment.
export const stationThumbnail = (view) =>
  "/night-line/preview/" + view + ".jpg";

function exhibitSettings({ place, stop, item, light, weather }) {
  return {
    ...(itemIds(place, stop).includes(item) ? { item } : {}),
    ...(["day", "dusk", "night"].includes(light) ? { light } : {}),
    ...(weatherKinds.includes(weather) ? { weather } : {}),
  };
}

// A direct project link returns to the exhibit. A project opened through
// the work panel returns to the panel and keeps the exhibit behind it.
export function projectFromExhibit(href, route) {
  const query = new URLSearchParams({
    from: "exhibit",
    place: route.place,
    camera: "desk",
    ...(route.stop ? { stop: route.stop } : {}),
    ...exhibitSettings(route),
  });
  return href + "?" + query;
}

function directExhibit(query) {
  return (
    query.from === "exhibit" &&
    query.camera === "desk" &&
    itemIds(query.place, query.stop).includes(query.item)
  );
}

export function foundryReturnLabel(query) {
  return directExhibit(query)
    ? "Back to " + stopAt(query.place, query.stop).title
    : "Back to Foundry";
}

export function projectFromFoundry(href, route, standalone) {
  if (route.mode)
    return (
      href +
      "?" +
      new URLSearchParams({
        from: "bay",
        place: route.place,
        camera: route.mode,
        ...(route.stop ? { stop: route.stop } : {}),
        tab: route.tab,
        ...exhibitSettings(route),
      })
    );
  const query = new URLSearchParams({
    from: standalone ? "station-foundry" : "foundry",
    view: route.view,
    tab: route.tab,
  });
  return href + "?" + query;
}

export function foundryReturn(query) {
  if (directExhibit(query)) {
    const params = new URLSearchParams({
      ...(query.place !== "home" ? { place: query.place } : {}),
      camera: "desk",
      ...(query.stop ? { stop: query.stop } : {}),
      ...exhibitSettings(query),
    });
    return "/explore?" + params + "#exhibit-details";
  }
  if (query.from === "bay") {
    const place = ["foundry", "fieldnotes", "after-hours"].includes(query.place)
      ? query.place
      : "home";
    const params = new URLSearchParams({
      place,
      panel: "foundry",
      tab: nightRoute(query).tab,
      ...exhibitSettings(query),
    });
    if (["desk", "world"].includes(query.camera))
      params.set("camera", query.camera);
    if (query.camera === "desk" && query.stop) params.set("stop", query.stop);
    return query.camera === "scroll"
      ? "/?" + params + "#" + place
      : "/explore?" + params;
  }
  if (!["foundry", "station-foundry"].includes(query.from)) return null;
  const path = query.from === "station-foundry" ? "/simulation" : "/";
  return nightAddress("https://station.local" + path, {
    ...nightRoute(query),
    panel: "foundry",
  });
}
