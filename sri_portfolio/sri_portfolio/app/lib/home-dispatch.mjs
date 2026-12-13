import layout from "./home-dispatch-layout.json" with { type: "json" };

export const dispatchLayout = layout;
export const dispatchView = layout.dispatchView;
export const dispatchDuration = 7;
const lengths = layout.cable.slice(1).map((point, i) =>
  Math.hypot(...point.map((value, axis) => value - layout.cable[i][axis])));
const length = lengths.reduce((sum, segment) => sum + segment, 0);

// The line and its carriage use the same surveyed supports and sag as Blender.
export function dispatchPosition(fraction, output) {
  let remaining = Math.min(1, Math.max(0, fraction)) * length;
  let i = 0;
  while (i < lengths.length - 1 && remaining > lengths[i]) remaining -= lengths[i++];
  const t = remaining / lengths[i], a = layout.cable[i], b = layout.cable[i + 1];
  for (let axis = 0; axis < 3; axis++) output[axis] = a[axis] + (b[axis] - a[axis]) * t;
  output[1] -= 4 * layout.sag[i] * t * (1 - t);
  return output;
}
