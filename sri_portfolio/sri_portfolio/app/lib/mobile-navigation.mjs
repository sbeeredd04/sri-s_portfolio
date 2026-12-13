import { streetStop } from "./street-view.mjs";
import { placeStops } from "./place-stops.mjs";

export const PHONE_LAYOUT_QUERY =
  "(max-width: 700px), (max-height: 500px) and (max-width: 1000px)";

export function isGuidedBridgeStep(step) {
  return step?.group === "bay" || step?.group === "viaduct" || step?.group === "west-landing" || Boolean(step?.boardwalkDestination);
}

// The same walk network accepts keyboard and touch. Keep unsupported street cameras out of portrait navigation.
export function navigationStop(biome, stop, phone) {
  if (!phone || !stop.startsWith("street:"))
    return stop;
  const step = streetStop(biome, stop);
  if (isGuidedBridgeStep(step) || step?.group === "workshop") return stop;
  const origin = stop.startsWith("roam:") ? stop.slice(5) : null;
  return placeStops[biome]?.some((view) => view.id === origin)
    ? origin
    : "arrival";
}
