import { nightRoute } from "./night-line.mjs";
import { stops } from "./tide-stops.mjs";
import { itemIds } from "./tide-items.mjs";
import { islands } from "./tide-survey.mjs";
export function tideRoute(source = {}, explore = false) {
  const get = (k) =>
    typeof source.get === "function" ? source.get(k) : source[k];
  const place = islands.find((i) => i.id === get("place"))?.id || "home";
  const { panel, tab } = nightRoute(source);
  const mode = explore
    ? ["desk", "world"].includes(get("camera"))
      ? get("camera")
      : "walk"
    : "scroll";
  const route = { place, mode, panel, tab };
  if (
    mode === "desk" &&
    stops[place].slice(1).some((s) => s.id === get("stop"))
  )
    route.stop = get("stop");
  if (mode === "desk" && itemIds(place, route.stop).includes(get("item")))
    route.item = get("item");
  return route;
}
export function tideAddress(route) {
  const url = new URLSearchParams();
  if (route.place !== "home") url.set("place", route.place);
  if (["desk", "world"].includes(route.mode)) url.set("camera", route.mode);
  if (route.mode === "desk" && route.stop && route.stop !== "desk")
    url.set("stop", route.stop);
  if (
    route.mode === "desk" &&
    itemIds(route.place, route.stop).includes(route.item)
  )
    url.set("item", route.item);
  if (route.panel) url.set("panel", route.panel);
  if (route.panel === "foundry" && route.tab !== "projects")
    url.set("tab", route.tab);
  const scroll = route.mode === "scroll";
  return (
    (scroll ? "/" : "/explore") +
    (url.size ? "?" + url : "") +
    (scroll ? "#" + route.place : "")
  );
}

// Native fragment links also fire popstate. Let the browser keep focus in
// the document unless a panel closed or we are navigating inside Explore.
export function shouldRestoreStage(previous, next) {
  return !next.panel && (previous.mode !== "scroll" || !!previous.panel);
}
