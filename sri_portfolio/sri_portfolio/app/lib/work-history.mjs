import { projectDemos } from "../json/project-demos.mjs";

const github = "https://github.com/sbeeredd04";
const history = github + "/sri-s_portfolio/commit/";
export const firstHome = history + "50676089a080a6b7ecab224adb34c7e7e705e16d";
export const starfield = history + "cd4ac326dc4331fee48a7580c016cb4975c892fd";
export const waterfront = history + "0450fe004a3c215e1cb416daa2b0b2a19f10d54f";
const gitcueCommit = history + "d623ba9f4b53c706327846802bcf4c35f762c48f";
const handy = "https://github.com/cjpais/Handy/pull/2596";
const agentex =
  github + "/Agentex/commit/4470a577176d3e47dc785f82f9915f77508aed0b";

export const projectFollowups = {
  "software-factory": [
    "Read the verification code",
    github +
      "/software-factory/blob/main/plugins/factory/factory_cli/verify_run.py",
  ],
  stacks: [
    "Read the validation rules",
    github + "/stacks/blob/main/scripts/validate.py",
  ],
  codegraph: [
    "See how I trace a call",
    github +
      "/codegraph/blob/53cef9737eeb4c3d1a0753f800ad6a5df9ece148/src/core/graph/path.ts",
  ],
  gitcue: ["GitCue’s commit", gitcueCommit],
  agentex: ["First editor commit", agentex],
  prom10: ["My Handy pull request", handy],
  handy: ["Read my pull request", handy],
  "song-rec": ["Next version · Amano", "/projects/amano"],
  amano: ["First version · Song Rec", "/projects/song-rec"],
};

// Dates identify repository milestones, team events or a contribution.
// They are not product launch dates or claims about other companies' timelines.
export const workHistory = [
  {
    date: "2026-12-09",
    name: "Comparing coding tools in Stacks Ledger",
    text: "I wanted to know which tools had published a comparison against the same task without the tool. I built a table that keeps those measurements separate from descriptions of how a tool works. My own project, Software Factory, stays unranked.",
    links: [
      ["Read the case", "/projects/stacks"],
      ["Open the ledger", github + "/stacks"],
      ["How I compare tools", github + "/stacks/blob/main/METHODOLOGY.md"],
    ],
  },
  {
    date: "2026-12-02",
    name: "From Prom10 to Handy",
    text: "I use Handy to dictate instructions to coding agents. Sometimes I’d finish a thought, hit Paste and get whatever was on my clipboard yesterday. In 2024, I built Prom10 to improve a prompt as I typed. Two years later, I sent a patch to Handy to make sure the words I’d already chosen survived a failed paste.",
    links: [
      ["The Handy patch", "/projects/handy"],
      ["Prom10", projectDemos.prom10.url],
      ["Extension code", github + "/promen"],
    ],
  },
  {
    date: "2026-10",
    name: "Software Factory and the proof of a fix",
    text: "A passing test might also have passed before the edit. In Software Factory, I run the same regression test against the original code and the patch. If both pass, that test can’t show the fix worked. Designing checks like this is what I mean by harness engineering.",
    links: [
      ["Read the case", "/projects/software-factory"],
      ["Software Factory", github + "/software-factory"],
    ],
  },
  {
    date: "2026-07",
    name: "A shared view of the code in CodeGraph",
    text: "When I asked an agent how one function reached another, I wanted to follow its answer in my editor. I gave the agent a way to query the same graph I could explore in VS Code.",
    links: [
      ["Read the prototype story", "/projects/codegraph"],
      projectFollowups.codegraph,
    ],
  },
  {
    date: "2025-07",
    name: "GitCue committed a change to this site",
    text: "On July 18, GitCue committed a change to this very site. My early agent could write a message, commit and push to a branch. There was a catch. A pause might mean I was thinking. I gave the commit a waiting period so my next edit could cancel it.",
    links: [
      ["See the actual commit", gitcueCommit],
      ["GitCue", projectDemos.gitcue.url],
    ],
  },
  {
    date: "2025-06",
    name: "History in Aether and Zsh",
    text: "In a chat, I’d ask a follow-up and lose the point where I had two good options. I made Aether so I could fork the conversation there. A month later, I was working on the same problem in my terminal. The first few characters of a command brought the relevant history back.",
    links: [
      ["Open Aether", projectDemos.aether.url],
      ["Try Zsh autocomplete", projectDemos["zsh-autocomplete"].url],
    ],
  },
  {
    date: "2025-03",
    name: "Agentex and a résumé I could check",
    text: "I built Agentex for the moment when a job description is open in one tab and my LaTeX résumé is in another. I wanted a draft beside the job, with the original facts still in view. One of my first changes was to make the original résumé visible. That became a habit in my AI projects. Keep the input close enough to challenge the output.",
    links: [
      ["March 8 commit", agentex],
      ["Watch Agentex", projectDemos.agentex.url],
    ],
  },
  {
    date: "2024-09",
    name: "From Song Rec to Amano",
    text: "I wanted Spotify to pick the next song based on what I actually played. In January I started with the Million Playlist Dataset. In September I came back to Song Rec with a question. If my history stays the same but my mood changes, should the next song change too? That version became Amano. I use Spotify DJ every day now.",
    links: [
      ["Song Rec", github + "/Song_Rec"],
      ["Amano", github + "/Amano"],
    ],
  },
  {
    date: "2024-04",
    name: "Three weekends at ASU",
    text: "In February 2023 at Devils Invent, my team pitched SafeSide, a way to guide people through a crowd. In September 2023 I built the website for our augmented reality project. By April 2024 we had a flight simulation for AviSol. Each weekend ended with a hard question. What could someone actually try by Sunday?",
    links: [
      ["SafeSide slides", "/SafeSide.pdf"],
      ["Fly AviSol", projectDemos.avisol.url],
      ["More hackathons", "#shelf-hackathons"],
    ],
  },
];

// Unaltered browser captures, not concept renders. The first pair are from
// research/field-station-2026-11-23, the last from research/night-line-3d/browser.
export const siteCaptures = [
  {
    name: "Field Station",
    date: "2026-11-23",
    file: "field-station.webp",
    width: 1440,
    height: 900,
    alt: "Handwritten purple headlines beside a small preview of the Foundry island.",
    caption:
      "A visitor could launch the simulation from a small window beside a searchable project list.",
  },
  {
    name: "Foundry",
    date: "2026-11-23",
    file: "agentex.webp",
    width: 1280,
    height: 800,
    alt: "The early Foundry plaza with a delivery robot outside the green Agentex studio.",
    caption:
      "Each project had a front door. Here, the visitor arrived outside the Agentex studio.",
  },
  {
    name: "Night Line",
    date: "2026-12-13",
    file: "night-line.jpg",
    width: 1405,
    height: 888,
    alt: "A cable car on a moonlit street beside the Golden Gate Bridge.",
    caption:
      "I tried putting the whole journey on one street. The waterfront kept its lights and opened up the route.",
  },
];
