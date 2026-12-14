import { tideAddress } from "../../lib/tide-route.mjs";

export const lab = tideAddress({
  place: "foundry",
  mode: "desk",
  stop: "workshop",
});

// These shortcuts use the regular search path so project return links keep q.
export const appliedSkills = [
  {
    query: "Harness engineering",
    project: "software-factory",
    detail:
      "I started with reviewing drafts in Agentex and timing commits in GitCue. In Software Factory I ask the agent to prove that its fix changes the result.",
  },
  {
    query: "Git",
    project: "gitcue",
    detail:
      "In GitCue I watch for a pause in editing before suggesting a commit.",
  },
  {
    query: "TypeScript",
    project: "aether",
    detail:
      "In Aether I used React Flow to give a conversation branches you can follow independently.",
  },
  {
    query: "Python",
    project: "csdna",
    detail:
      "I built a way for researchers to inspect and label groups of points in microscopy images.",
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

export const sampleChanges = [
  { file: "search.js", action: "Restore filters on return" },
  { file: "search.test.js", action: "Test the return journey" },
];

// A local illustration, independent of any real repository or model.
export function draftFor(changes) {
  if (changes[0] && changes[1])
    return "Restore search filters on return and test the behavior";
  if (changes[0]) return "Restore search filters on return";
  if (changes[1]) return "Test search filters on return";
  return null;
}
