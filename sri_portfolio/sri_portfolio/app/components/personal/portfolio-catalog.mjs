// These shortcuts use the regular search path so project return links keep q.
export const appliedSkills = [
  {
    query: "Harness engineering",
    project: "software-factory",
    detail:
      "In Software Factory I check whether an agent’s test can catch the original bug.",
  },
  {
    query: "Python",
    project: "stacks",
    detail:
      "In Stacks Ledger I check that a measurement supports the claim it’s cited for.",
  },
  {
    query: "TypeScript",
    project: "codegraph",
    detail:
      "In CodeGraph I trace a call from a function to the methods that could handle it.",
  },
  {
    query: "Three.js",
    project: "mesa",
    detail:
      "For the Mesa Historical Museum, I turned a room of books into a 3D guide to local history.",
  },
  {
    query: "Swift",
    project: "simsim",
    detail:
      "In SimSim I explored searching for photos by meaning, on the device.",
  },
];

// The short index line tells a reader what a name means before opening a case.
export const indexDescriptions = {
  "software-factory": "Checking an agent’s fix against the original bug",
  stacks: "Comparing the evidence behind coding agent tools",
  codegraph: "Tracing function calls across a codebase",
  aether: "Branching conversations on a single canvas",
  mesa: "A 3D library kiosk for museum visitors",
  csdna: "Finding clusters in DNA microscopy images",
  soda: "Club APIs, Discord bots and event tools",
  aatram: "A focus timer with emotional check-ins",
  simsim: "On-device photo search by meaning",
  safeside: "An evacuation guide concept",
  aruready: "An introduction to ASU engineering through AR",
  avisol: "A team prototype for autonomous flight",
  voxelcv: "Detecting posture changes with a webcam",
  "mine-alliance": "Mapping environmental information near mines",
  "sage-ai": "A shared workspace for data science",
  chalant: "An app in development",
  handy: "Recovering dictation after a failed paste",
  "food-thought": "Shift planning for staff and managers",
  nous: "An experiment in memory and background reasoning",
  psych: "A chat interface for personal reflection",
  agentex: "A LaTeX résumé editor for Chrome",
  gitcue: "Drafting a commit message from a diff",
  "beli-codes": "A community board for invite codes",
  amano: "Music recommendations with a feedback loop",
  headbobbergames: "A multiplayer light-cycle game",
  "market-anomaly-detection": "Evaluating models on market data",
  scenegraphvlm: "Predicting relationships between objects in images",
  trainer: "Training ResNet-34 on CIFAR-100",
  prom10: "Revising prompts in the browser",
  "song-rec": "Exploring Spotify’s playlist dataset",
  "zsh-autocomplete": "Live command suggestions in the terminal",
  "octodoc-doced": "Turning repository code into documentation",
};

export function collectionTitle(id, label) {
  return id === "projects" ? "Engineering & design" : label;
}
