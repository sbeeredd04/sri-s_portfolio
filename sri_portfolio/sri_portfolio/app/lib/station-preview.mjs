import { destinations } from "./night-line.mjs";

// Keep landmark URLs using the original sports promenade entry. The cinema
// and listening room share the After hours stop in the new dock.
export const stationIslands = destinations.map(({ id, label, biome }) => ({
  slug: id,
  biome: id === "after-hours" ? "court" : biome,
  name: label,
}));

export function stationIsland(slug) {
  return stationIslands.find((island) => island.slug === slug);
}

export function simulationPreviewHref(view, query, island) {
  const params = new URLSearchParams();
  if (view === "agentex") params.set("project", "agentex");
  params.set("from", "preview");
  if (view === "map" && island) params.set("island", island.slug);
  else if (["street", "studio", "map"].includes(view))
    params.set("preview", view);
  if (query) params.set("q", query);
  return `/simulation?${params}`;
}

export function previewReturnHref(view, query, island) {
  const params = new URLSearchParams();
  if (view !== "arrival")
    params.set("preview", view === "agentex" ? "studio" : view);
  if (query) params.set("q", query);
  const anchor =
    view === "map" && island
      ? `station-island-${island.slug}`
      : view === "agentex"
        ? "station-agentex"
        : "station-preview";
  return `/${params.size ? `?${params}` : ""}#${anchor}`;
}

// Compute this on entry. Moving around the station replaces the original
// preview parameters, but the exit should still point to the launch control.
export function stationPreviewReturn(query) {
  if (query.from !== "preview") return null;
  if (query.project !== undefined && query.project !== "agentex") return null;
  const q = typeof query.q === "string" ? query.q : "";
  if (query.project === "agentex") return previewReturnHref("agentex", q);
  const island = stationIsland(query.island);
  if (island) return previewReturnHref("map", q, island);
  return previewReturnHref(
    ["street", "studio", "map"].includes(query.preview)
      ? query.preview
      : "arrival",
    q,
  );
}
