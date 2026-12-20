// Only the signature has a minimum duration. Scene readiness comes from
// the renderer and never from this timer.
export const introLength = 1050;
export const flightLength = 800;
export const pageLength = 360;

export function firstArrival({ mode, panel }) {
  return !panel && (mode === "walk" || mode === "scroll") ? "waiting" : null;
}

// A shared exhibit or map needs a cover only while its own first frame
// is missing. Never make reading, settings or the error actions wait for it.
export function arrivalCover({ panel, status, entry, explore }) {
  if (panel || status === "error") return null;
  if (explore && !entry && status === "loading") return "direct";
  return entry;
}

export function entryPhase({ ready, explore, complete, instant }) {
  if (!instant && !complete) return "sign";
  // The text in Scroll works independently of WebGL. Explore must have
  // both a rendered frame and a deliberate sound choice before walking.
  if (!ready && (explore || !instant)) return "load";
  return explore ? "choose" : "read";
}

export function advanceArrival(progress, delta, explore, still) {
  if (still) return 1;
  progress = Math.max(0, progress || 0);
  delta = delta || 0;
  return Math.min(
    1,
    progress +
      (Math.max(0, Math.min(delta, 0.065)) * 1000) /
        (explore ? flightLength : pageLength),
  );
}
