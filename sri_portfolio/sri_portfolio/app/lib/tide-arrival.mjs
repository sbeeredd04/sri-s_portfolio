// One visible frame clock drives the sun, aperture, and real camera move.
// The waiting state has no deadline, even if the first frame is already ready.
export const introBeat = 880;
export const introLength = 4 * introBeat + 1120;
export const flightLength = 2350;
export const pageLength = 1500;

export function firstArrival({ mode, panel }) {
  return !panel && (mode === "walk" || mode === "scroll") ? "waiting" : null;
}
// Advance only by time a visitor could actually see. Asset decoders and
// shader compilation can monopolize the main thread for several seconds.
export function advanceTitles(elapsed, deltaMs) {
  return Math.min(
    introLength,
    elapsed + Math.min(65, Math.max(0, deltaMs || 0)),
  );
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
const section = (value, start, end) =>
  Math.max(0, Math.min(1, (value - start) / (end - start)));
function ease(x) {
  return x * x * (3 - 2 * x);
}

// At the downbeat the period leaves the signature. The first opening is
// the diameter of the sun. Clear the illustration before the final landing.
export function openingFrame(progress) {
  const pulse = section(progress, 0, 0.196);
  const hole = section(progress, 0.163, 0.642);
  return {
    drop: pulse * pulse,
    fade: 1 - ease(section(progress, 0, 0.156)),
    flare: Math.sin(section(progress, 0.095, 0.375) * Math.PI),
    radius:
      ease(section(progress, 0.161, 0.256)) * 0.072 +
      Math.pow(hole, 2.2) * 0.89,
    approach: Math.pow(hole, 1.8),
    done: progress >= 0.642,
  };
}
