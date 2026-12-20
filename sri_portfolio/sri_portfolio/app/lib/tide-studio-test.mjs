import { compareSearch } from "./receiver.mjs";

// Both monitors and the accessible guide describe one run of the same
// search functions used on the Scroll page. A space is data in this example.
export function studioTest(step) {
  const padded = step === 2;
  const result = compareSearch(padded);
  const ready = step === 0;
  return {
    ...result,
    ready,
    action: ready ? "Run test" : padded ? "Start over" : "Add spaces",
    title: ready
      ? "Software Factory"
      : result.caught
        ? "Bug caught"
        : "Both pass",
    body: ready
      ? "I test AI fixes against the original code. Tap either screen to try it."
      : result.caught
        ? "Only the patch removes the extra spaces. Now the test catches the original bug."
        : "Both versions return “bay”. Add spaces around “Bay” to expose the bug.",
  };
}
