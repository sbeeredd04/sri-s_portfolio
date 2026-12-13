import { trailWalkEntrances } from "./out-there-site.mjs";
import { fieldnotesWalkEntries } from "./fieldnotes-layout.mjs";
import { waterfrontFor } from "./waterfront-workshops.mjs";

export function acceptsWalkEntry(biome, stop) {
  if (!biome || typeof stop !== "string") return false;
  if (stop === "roam") return true;
  if (!stop.startsWith("roam:")) return false;
  const entry = stop.slice(5);
  if (entry === "waterfront") return Boolean(waterfrontFor(biome));
  if (biome === "trail") return Object.hasOwn(trailWalkEntrances,entry);
  if (biome === "future") return Object.hasOwn(fieldnotesWalkEntries,entry);
  if (biome === "projects") return ["agentex-entrance","sample-quay","calibration-hall","water-landing"].includes(entry);
  return biome === "studio" && entry === "roof" || biome === "court" && entry === "cinema-quay";
}

export function manualWalkEntry(biome, stop) {
  if (biome === "studio" && ["desk","bookshelf"].includes(stop)) return "roam:roof";
  const named = "roam:"+stop;
  return acceptsWalkEntry(biome,named) ? named : "roam";
}
