// Scroll distance is measured in viewport-sized chapters. The camera can keep
// moving as the last sheet leaves the screen, while the ink stops at the pin.
export function chapterMotion(position, count) {
  const end = count - 1;
  const progress = Math.min(end + 0.24, Math.max(0, position));
  const journey = Math.min(progress, end);
  const index = Math.round(journey);
  return { progress, journey, index };
}
