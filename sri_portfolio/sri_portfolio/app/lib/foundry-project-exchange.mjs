import layout from "./foundry-project-exchange-layout.json" with { type: "json" };

export const projectExchange = layout;
export const sampleCourier = {feet:[2.57,.026,.78],facing:-.74};
export const exchangeView = layout.view;

// Each station illustrates a separate public project using the same sample.
// The sample is introduced on the desk before the relay carries it onward.
export const exchangeStages = {
  intake: {
    title: "Pick up the request",
    description: "SoDA’s APIs and Discord bots served a student community. Plug in this sample request for a workshop.",
    project: "soda", actions: [["editing","Plug in the request"]], drum: -.94, key: -.96, proof: 0, line: 0,
  },
  editing: {
    title: "The edits are still arriving",
    description: "GitCue waits for edits to settle. Send one more change to see the timing relay restart, or let the changes settle.",
    project: "gitcue", actions: [["more","Add another edit"],["review","Let edits settle"]], drum: -.15, key: -.96, proof: 0, line: 1,
  },
  more: {
    title: "The relay restarted",
    description: "The new edit interrupted the pending commit. Let the edits settle to send them forward together.",
    project: "gitcue", actions: [["review","Let edits settle"]], drum: -.71, key: -.96, proof: 0, line: 1,
  },
  review: {
    title: "Check the original wording",
    description: "Agentex keeps the original beside the draft. This sample says “helped teach”; the draft says “led.” Which wording can you support?",
    project: "agentex", actions: [["passed","Keep “helped teach”"],["held","Keep “led”"]], drum: .78, key: -.12, proof: 1, line: 2,
  },
  held: {
    title: "The review gate holds",
    description: "The original gives no evidence that the person led the workshop. Return the draft to the supported wording.",
    project: "agentex", actions: [["passed","Restore “helped teach”"]], drum: .78, key: -.96, proof: 1, line: 3,
  },
  passed: {
    title: "The supported draft passes",
    description: "The request had a source, the edits had a stopping rule, and a person owned the final wording. Those decisions shape Sri’s harness-engineering work.",
    project: "agentex", actions: [["intake","Reset the circuit"]], drum: .78, key: .88, proof: 1, line: 4,
  },
};
export function exchangeStage(value) {
  return Object.hasOwn(exchangeStages, value) ? exchangeStages[value] : exchangeStages.intake;
}

// The real control face is shared by pointer picking and the accessible
// controls. The choice is made where the visitor touches the two jaws/leaves.
export function exchangeHandle(stage, {x, y, z}) {
  if (y < .88 || y > 2.40 || z < -.68 || z > .56) return null;
  if ((!stage || stage === "intake") && x > -2.7 && x < -1.09) return "editing";
  if (Math.abs(x) < .86) {
    if (stage === "editing") return x < 0 ? "more" : "review";
    if (stage === "more") return "review";
  }
  if (x > 1.07 && x < 2.66) {
    if (stage === "review") return x < 1.82 ? "passed" : "held";
    if (stage === "held") return "passed";
  }
  return stage === "passed" && x < -1.09 ? "intake" : null;
}
