// A fixed, local example. The panel and the physical lab display must show
// the same evidence. This never reads or writes a visitor's repository.
export const stagedDiff = [
  "− query.toLowerCase()",
  "+ query.trim().toLowerCase()",
];
export const draft = "Improve search and ranking";
export const revision = "Trim whitespace in note searches";
export const decision = 3;

export function traceDelay(item, suspended) {
  // Pause before the visitor's decision. Only they can move into review.
  return suspended ? null : ([4650, 3700, 3800][item] ?? null);
}
