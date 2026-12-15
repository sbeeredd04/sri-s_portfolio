// Scroll distance is measured in viewport-sized chapters. The camera can keep
// moving as the last sheet leaves the screen, while the ink stops at the pin.
export function chapterMotion(position, count) {
  const end = count - 1;
  const progress = Math.min(end + 0.24, Math.max(0, position));
  const journey = Math.min(progress, end);
  const index = Math.round(journey);
  return { progress, journey, index };
}

// Shore shots reach open water at .34 and return at .66. Open the frame
// symmetrically so reversing the scroll retraces the same composition.
export function chapterFrame(journey) {
  const distance = Math.abs(journey - Math.round(journey));
  const t = Math.max(0, Math.min(1, (distance - 0.065) / 0.275));
  return 1 - t * t * (3 - 2 * t);
}
