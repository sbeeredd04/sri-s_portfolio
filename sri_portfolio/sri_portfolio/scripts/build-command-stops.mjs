// Run node scripts/build-command-stops.mjs after changing archived stop names.
// Keep camera geometry and Three.js out of the synchronous reading console.
import { writeFileSync } from "node:fs";
import { placeStops, visiblePlaceStops } from "../app/lib/place-stops.mjs";

const stops = Object.fromEntries(
  Object.entries(placeStops).map(([biome, entries]) => [
    biome,
    entries.map(({ id, label }) => [id, label]),
  ]),
);
const suggestions = Object.keys(placeStops)
  .flatMap(visiblePlaceStops)
  .map(({ label }) => label)
  .filter(Boolean);

writeFileSync(
  new URL("../app/lib/command-stops.json", import.meta.url),
  JSON.stringify({ stops, suggestions }) + "\n",
);
