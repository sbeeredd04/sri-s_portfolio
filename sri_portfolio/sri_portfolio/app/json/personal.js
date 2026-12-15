import { workbenchProjects } from "./workbench.js";
import {
  mobileProjects,
  hackathonProjects,
  workInProgress,
} from "./more-work.js";
// Current personal details confirmed directly by Sri. Public repository research is
// recorded in docs/research; earlier projects and beginnings are retained from the original site.
export const projects = [
  {
    id: "aether",
    topics: "LLM · language models · conversation graph",
    name: "Aether",
    category: "AI · INTERFACE EXPLORATION",
    description:
      "AI conversations don’t have to be a straight line. Branch a conversation, follow a new idea, and keep the original thread.",
    url: "https://github.com/sbeeredd04/Aether",
    year: "2025",
    stack: ["Next.js", "TypeScript", "React Flow", "Zustand"],
    story: [
      {
        title: "Room to follow a thought",
        body: "A question often leads in more than one direction. Aether turns a chat into a canvas of connected conversations. You can branch from an earlier message, compare another model’s answer, and return to the path you started on.",
      },
      {
        title: "Context you can see",
        body: "React Flow handles the conversation graph, while a context sidebar keeps the history close to the selected node. Streaming responses, file inputs, and browser storage bring the parts of a chat interface into a workspace you can explore.",
      },
    ],
  },
  {
    id: "agentex",
    topics: "Browser extension · AI · LLM · human review",
    name: "Agentex",
    category: "AI APPLICATION · CHROME EXTENSION",
    description:
      "A Chrome extension for editing a LaTeX résumé beside a job posting and previewing the PDF.",
    url: "https://github.com/sbeeredd04/Agentex",
    year: "2025–26",
    stack: ["JavaScript", "Chrome APIs", "LaTeX", "Node.js", "Gemini"],
    story: [
      {
        title: "Two tabs, one application",
        body: "In March 2025 I was working on a Chrome extension to bring my LaTeX résumé into the tab where I was reading a job description. Agentex opens an editor beside the posting. I can ask for a tailored draft, inspect the source and compile the PDF right there.",
      },
      {
        title: "Give the reviewer the original",
        body: "A polished sentence can still misrepresent what I did. The prompt asks the model to draw on my existing experience, and I can compare the draft with my original résumé before I use it.",
      },
    ],
  },
  {
    id: "gitcue",
    topics: "Developer tools · LLM · commit automation",
    name: "GitCue / Auto-Git",
    category: "DEVELOPER TOOL · VS CODE EXTENSION",
    description:
      "A CLI and VS Code extension for drafting Git commit messages from a diff.",
    url: "https://github.com/sbeeredd04/auto-git",
    year: "2025",
    stack: ["Node.js", "Git", "VS Code API", "Gemini"],
    story: [
      {
        title: "From the terminal to VS Code",
        body: "Auto-Git started with a narrow job. Watch my edits, write a message from the diff, commit and optionally push to a branch. I brought the controls into VS Code as GitCue. On July 18, 2025, GitCue committed changes to the timeline on this very website.",
      },
      {
        title: "Wait for a useful stopping point",
        body: "The commit system tracks activity and waits for it to settle. Thresholds control which changes count, and new edits can cancel a pending commit during its buffer period. Timing, commit behavior, and push settings remain configurable.",
      },
    ],
  },
  {
    id: "mesa",
    name: "Mesa Historical Museum",
    category: "COLLABORATIVE PROJECT · EXHIBIT",
    description:
      "Interactive exhibit software created for the Mesa Historical Museum. Building for people beyond a browser tab.",
    url: "https://github.com/MesaMuseum/New-Mesa-Interactive-Exhibit",
    year: "2024–25",
    stack: ["React", "Three.js", "React Three Fiber", "React Router"],
    story: [
      {
        title: "History as a place to explore",
        body: "This collaborative EPICS project brings local history into an interactive exhibit. A 3D room uses clickable books as a way into the content, connecting a spatial introduction with stories about people and places.",
      },
      {
        title: "From a room to a story",
        body: "The reading interface follows a book layout, with chapter navigation, animated text, and video. My work spanned interface design, the React and Three.js experience, and bringing the exhibit to a dedicated museum kiosk.",
      },
    ],
  },
  {
    id: "csdna",
    name: "csDNA",
    category: "RESEARCH · COMPUTER VISION",
    description:
      "A way for researchers to make sense of DNA-PAINT microscopy images, without doing every step by hand.",
    url: "https://github.com/sbeeredd04/CSDNA",
    year: "2023–24",
    stack: ["Python", "Django", "scikit-learn", "CUDA / cuML"],
    story: [
      {
        title: "From bright dots to useful groups",
        body: "DNA-PAINT microscopy produces images that need processing before researchers can study individual structures. csDNA brings image upload, dot detection, noise filtering, and clustering into a web workflow.",
      },
      {
        title: "Leave room for a researcher’s judgment",
        body: "Researchers can adjust clustering parameters, inspect the detected groups, and assign labels before exporting categorized images and data. The processing pipeline supports GPU-assisted clustering with a CPU fallback, while plots make the results easier to inspect.",
      },
    ],
  },
  {
    id: "soda",
    name: "Tools for the SoDA community",
    category: "COMMUNITY · COLLABORATIVE PROJECT",
    description:
      "The software behind a student developer community: club APIs, Discord bots, and tools that make organizing easier.",
    url: "https://github.com/asusoda/platform",
    year: "2024–25",
    stack: ["Python", "Flask", "Discord", "React"],
    story: [
      {
        title: "Software for the people around me",
        body: "SoDA’s platform combines a modular internal API, Discord bots, and a web interface for a student developer community. It brings club operations into a shared codebase that members can contribute to.",
      },
      {
        title: "Building also means helping others build",
        body: "As Director of Technology, my work included internal tools, Discord integrations, onboarding documentation, and workshops on Docker, Flask, and Chrome extensions. It was a chance to work on both the software and the community around it.",
      },
    ],
  },
];

export const experiments = [
  {
    name: "Beli Codes",
    category: "Community",
    year: "2026",
    description:
      "A community board for sharing Beli invite codes and voting on which ones still work.",
    url: "https://github.com/sbeeredd04/beli_codes",
    stack: ["Next.js", "TypeScript", "PostgreSQL", "Tailwind CSS"],
    story: [
      {
        title: "Does this invite still work?",
        body: "An invite can stop working as soon as someone uses it. I built a board where you can post a spare code without creating an account. The next person can mark it Worked or Expired.",
      },
      {
        title: "When a vote changes",
        body: "I let people change their minds. The database keeps one vote per browser ID for each code, so a second tap replaces the first vote. After three Expired votes, the board retires the code if those votes outnumber the Worked votes.",
      },
    ],
  },
  {
    name: "Amano",
    category: "Music + ML",
    year: "2024–25",
    description:
      "An experiment in music recommendations that respond to mood and feedback.",
    url: "https://github.com/sbeeredd04/Amano",
    stack: ["Next.js", "Flask", "PyTorch", "Spotify"],
    story: [
      {
        title: "The second version of Song Rec",
        body: "I wanted Spotify to know what to put on without asking me to choose a playlist. I started with listening patterns in Song Rec. For Amano I wanted to change the answer without changing my history. What would I listen to after a long day? What if I were heading out with friends?",
      },
      {
        title: "A recommendation is a loop",
        body: "The project’s design combines audio features such as energy and tempo with mood analysis and a reinforcement-learning model that can use feedback. A Next.js interface talks to a Flask backend. It’s an experiment in how a recommendation changes when the listener responds.",
      },
    ],
  },
  {
    name: "VoxelCV",
    category: "Computer vision",
    description:
      "Exploring posture analysis and fall detection through pose estimation.",
    url: "https://github.com/sbeeredd04/VoxelCV",
  },
  {
    name: "HeadBobberGames",
    category: "Play",
    description:
      "A multiplayer light-cycle game with 3D visuals, made for playing with friends.",
    url: "https://github.com/sbeeredd04/HeadBobberGames",
    stack: ["JavaScript", "Three.js", "Canvas"],
    story: [
      {
        title: "One screen, a few friends",
        body: "Prismatrix is a browser light-cycle game: bikes leave trails, players dodge obstacles, and the last one standing wins. The original project describes two to five players sharing a screen, with configurable keyboard controls and split views.",
      },
      {
        title: "Make the next round different",
        body: "The settings let players adjust the arena, obstacle density, bike speed, jump height, and camera. Three.js handles the neon world and trails. The original playable build is linked below.",
      },
    ],
  },
  {
    name: "Market Anomaly Detection",
    category: "Machine learning",
    description:
      "An experiment in training and evaluating models on financial market data.",
    url: "https://github.com/sbeeredd04/MAD",
  },
  {
    name: "SceneGraphVLM",
    category: "Vision + language",
    description:
      "Exploring scene-graph prediction with vision-language models and the Visual Genome dataset.",
    url: "https://github.com/sbeeredd04/SceneGraphVLM",
  },
  {
    name: "Trainer",
    category: "Deep learning",
    description:
      "A documented ResNet-34 training pipeline for the CIFAR-100 dataset.",
    url: "https://github.com/sbeeredd04/Trainer",
  },
  {
    name: "Prom10",
    category: "Browser tools",
    year: "2024–25",
    description:
      "A prompt-assistant Chrome extension, with a companion website.",
    url: "https://github.com/sbeeredd04/promen",
    story: [
      {
        title: "The text field was already there",
        body: "I built Prom10 to rephrase or expand a prompt where I was typing it. The extension detects a text field and offers help in the page. The code lives under its earlier name, Promen.",
      },
      {
        title: "From typing to dictation",
        body: "Now I often dictate instructions to a coding agent with Handy. When automatic paste failed, I had to hunt for the transcript. I submitted a patch to keep the final text on the clipboard when that preference is enabled, so I could paste it myself.",
      },
    ],
  },
  {
    name: "Song Rec",
    category: "Music + ML",
    year: "2024",
    description:
      "Exploring music recommendations with Spotify’s Million Playlist Dataset.",
    url: "https://github.com/sbeeredd04/Song_Rec",
    story: [
      {
        title: "What would I put on next?",
        body: "I wanted a Spotify recommendation that picked up on my listening habits. In January 2024 I started exploring that question with the Million Playlist Dataset. It was a way to study which tracks people put together. My own listening history was the motivation.",
      },
      {
        title: "A question for the next version",
        body: "A playlist can tell me two songs belong together. It can’t tell me which one I want today. In September I opened a new repository, Amano, to explore mood and feedback. These days I use Spotify DJ every day.",
      },
    ],
  },
  {
    name: "Zsh Autocomplete",
    category: "Developer tools",
    description:
      "A Zsh and C plugin with ghost-text suggestions, prefix-filtered history, and command suggestions that persist between sessions.",
    url: "https://github.com/sbeeredd04/zsh_plugin",
    year: "2025",
    stack: ["Zsh", "C"],
    story: [
      {
        title: "Start with two letters",
        body: "Suppose I ran git status, then npm test, then git push. I remember the command started with gi. Typing those two letters and pressing Up lets me move between git push and git status, skipping npm test. Right Arrow accepts the dimmed suggestion without running it.",
      },
      {
        title: "What survives a new terminal?",
        body: "I used Zsh for the key bindings and the suggestion you see at the prompt. The C program stores commands in a prefix tree, so commands with the same beginning share a path. It saves that tree to disk so a fresh shell can reuse the suggestions. The browser demo illustrates the interaction with sample commands.",
      },
    ],
  },
];

export const earlierProjects = [
  {
    name: "OctoDoc / DocEd",
    category: "Documentation",
    description:
      "An earlier experiment in generating useful project documentation from GitHub repositories with AI.",
    story: [
      {
        title: "Start with the repository",
        body: "An early idea for making a codebase easier to approach: use its GitHub repository as the starting point for documentation and README drafts. The original site describes a Next.js interface, Pinecone embeddings, and language-model generation.",
      },
      {
        title: "Keep the experiment in view",
        body: "This was a documentation prototype, and the original hosted interface is preserved below. Its generation flow depends on the original backend. It belongs here as part of learning how AI might help someone understand an unfamiliar project.",
      },
    ],
  },
  {
    name: "Sage AI",
    category: "Learning tools",
    description:
      "A data-science tutoring project, exploring AI guidance, retrieval, and an environment for running code.",
  },
  {
    name: "Mine Alliance",
    category: "Hackathon",
    description:
      "A hackathon project exploring environmental assessments for sustainable mining.",
  },
];

export const beginnings = [
  {
    period: "2022",
    title: "Starting with Java",
    description:
      "My first steps in programming were with Java. Learning to turn a small idea into working software pulled me into everything that came next.",
  },
  {
    period: "During college",
    title: "Building under a deadline",
    description:
      "Hackathons became a place to test ideas quickly, work with new people, and get comfortable presenting. Projects included Mine Alliance and Sage AI.",
  },
];

export const shows = [
  "Brooklyn Nine-Nine",
  "The Big Bang Theory",
  "Friends",
  "The Fresh Prince of Bel-Air",
  "How I Met Your Mother",
];

export const history = [
  {
    name: "Offseason",
    role: "Founding Engineer",
    period: "July 2026 – Present",
    description:
      "Building AI agents and the harnesses they run in. I work on how agents use context and tools, how we evaluate their work, and where people can review the result.",
  },
  {
    name: "Arizona State University",
    role: "Computer Science · Entrepreneurship certificate",
    period: "May 2026 · 4.0 GPA",
    description:
      "A foundation in software engineering, with an interest in turning technical ideas into products people want.",
  },
  {
    name: "Geometric Media Lab",
    role: "AI/ML Software Engineering Intern",
    period: "July 2024 – April 2026",
    description:
      "Explored gunshot detection for rainforest monitoring, vision-language models, and machine-learning pipelines. Built and evaluated PyTorch experiments using GPU computing.",
  },
  {
    name: "Software Developers Association",
    role: "Director of Technology",
    period: "January 2024 – November 2025",
    description:
      "Built internal tools and Discord integrations, wrote onboarding documentation, and led workshops on Docker, Flask, and Chrome extensions. Helping a student community learn by making things together.",
  },
  {
    name: "Mesa Historical Museum",
    role: "Software Engineer · EPICS",
    period: "August 2024 – May 2025",
    description:
      "Worked from interface design through a React and Three.js exhibit, then brought it to a dedicated museum kiosk. A collaborative EPICS project for visitors to explore local history.",
  },
  {
    name: "ASU Biodesign Institute",
    role: "Software Engineering Intern",
    period: "January 2023 – August 2024",
    description:
      "Built backend and web tools for DNA-PAINT image analysis, helping researchers explore microscopy data with clustering and visualization.",
  },
];

export const toolkit = [
  {
    title: "Agent development",
    items: [
      "Harness engineering",
      "Claude Code",
      "MCP",
      "Gemini",
      "Regression testing",
    ],
  },
  {
    title: "Interfaces & experiences",
    items: [
      "React",
      "Next.js",
      "TypeScript",
      "JavaScript",
      "HTML & CSS",
      "Three.js",
      "Tailwind CSS",
      "Figma",
    ],
  },
  {
    title: "AI & research",
    items: [
      "Python",
      "PyTorch",
      "Computer vision",
      "Model evaluation",
      "CUDA",
      "Hugging Face",
      "TensorFlow",
      "scikit-learn",
      "OpenCV",
      "NumPy",
      "pandas",
      "LangChain",
    ],
  },
  {
    title: "Behind the scenes",
    items: [
      "Node.js",
      "Flask",
      "Django",
      "FastAPI",
      "Express",
      "PostgreSQL",
      "MongoDB",
      "Redis",
      "Git",
      "Docker",
      "Linux",
    ],
  },
  {
    title: "Languages & workbench",
    items: ["Java", "C / C++", "SQL", "Bash", "VS Code", "Jupyter", "Selenium"],
  },
  {
    title: "The way I work",
    items: [
      "Product thinking",
      "Interaction design",
      "Rapid prototyping",
      "Technical workshops",
      "Building with teams",
    ],
  },
];

const softwareFactory = {
  id: "software-factory",
  cover: "test-bench",
  harness: {
    practice: "Regression testing",
    example:
      "I run the agent’s new test on the original code and the patch. If both pass, the test can’t prove the fix worked.",
  },
  name: "Software Factory",
  category: "HARNESS ENGINEERING · AI AGENTS",
  year: "2026",
  description:
    "I built a set of Claude Code plugins that ask a coding agent to prove its fix. Would the same test have passed before the edit?",
  stack: ["Python", "Git", "Claude Code"],
  topics:
    "LLM · evaluation · regression testing · human review · Claude Code plugin skills · /factory:start",
  url: "https://github.com/sbeeredd04/software-factory",
  story: [
    {
      title: "What did the agent change?",
      body: "Before merging a coding agent’s fix, I want to know whether its test would have caught the original bug. A green check on the patch only answers half that question.",
    },
    {
      title: "One test, two versions",
      body: "Take a request to add a --version flag. Checking that the command exits cleanly could pass even if it ignores the flag. Instead, check that it prints the package version. I built factory verify to run the new test against the original code and again with the edit applied. A failure followed by a pass shows the test can distinguish those versions.",
    },
    {
      title: "Keep the comparison fair",
      body: "A second checkout might be missing dependencies. I run both checks in the same working directory, temporarily restoring the original files while keeping the new tests. If a check fails on both versions, the result is inconclusive. The agent has to investigate before it can claim a fix.",
    },
    {
      title: "Where I still want a person",
      body: "A test can tell me which version printed. It can’t decide what a customer should see. In the full workflow, the acceptance examples are locked before the agent builds. When a product decision is unresolved, the agent records the question and its evidence, then moves on to other ready work.",
    },
  ],
};

const handyPatch = {
  id: "handy",
  name: "Handy dictation patch",
  category: "OPEN SOURCE · CONTRIBUTION",
  year: "2026",
  description:
    "I submitted a patch to Handy, the open-source dictation app, to keep a finished transcript available when automatic paste fails.",
  stack: ["Rust", "Tauri"],
  url: "https://github.com/sbeeredd04/Handy/tree/codex/keep-dictation-on-paste-failure",
  linkLabel: "My branch on GitHub",
  story: [
    {
      title: "The words were already there",
      body: "I dictate instructions to coding agents. Sometimes the transcript was ready, but the text never reached my editor. When I pressed Paste myself, I’d get an old clipboard item. I wanted to recover the sentence I’d just finished.",
    },
    {
      title: "Respect the clipboard setting",
      body: "My patch keeps the transcript when the user asks Handy to copy it. Otherwise, Handy restores the old clipboard contents. I added tests for both settings and checked that Handy still reports the paste error. The pull request is my contribution to the app.",
    },
  ],
};

const stacksLedger = {
  id: "stacks",
  name: "Stacks Ledger",
  cover: "stacks-ledger",
  category: "AI DEVELOPER TOOLS · EVALUATION",
  year: "2026",
  description:
    "I built a comparison table for coding agent tools. Each entry links to what the authors documented or measured.",
  url: "https://github.com/sbeeredd04/stacks",
  linkLabel: "Read the ledger on GitHub",
  stack: ["Python", "YAML", "JSON Schema", "pytest"],
  topics: "AI agents · developer workflows · evidence · benchmarks",
  story: [
    {
      title: "What did they measure?",
      body: "A project can explain how it checks an agent’s work and still leave me wondering whether the agent did better with that tool. I gave those questions separate columns. I can follow a link to the check itself, then look for a comparison with the same task run without the tool.",
    },
    {
      title: "A check on my own entry",
      body: "I wrote a Python validator that checks each citation against the claim it supports. For example, a measurement of cost can’t stand in for a measurement of quality. I also wrote Software Factory, so its entry stays unranked. My preferences are in a separate section where they can’t change the table order.",
    },
  ],
};

const codegraph = {
  id: "codegraph",
  name: "CodeGraph",
  cover: "codegraph",
  category: "DEVELOPER TOOLS · PROTOTYPE",
  year: "2026",
  description:
    "I built a map of the calls between functions. I can follow a path in VS Code and ask a coding agent to trace the same path over MCP.",
  // The default branch contains only a heading. This is the public working tree.
  url: "https://github.com/sbeeredd04/codegraph/tree/feat/epic1-foundation",
  linkLabel: "View the prototype on GitHub",
  stack: ["TypeScript", "MCP", "VS Code API"],
  topics:
    "AI agents · Model Context Protocol · call graph · dependencies · code navigation",
  story: [
    {
      title: "Where does this call go?",
      body: "Suppose I’m reviewing a change to a request handler. The line I can see calls adapter.send(). I want to know which function could actually send the request. CodeGraph connects the caller to the method it calls, then follows that method to the implementations that can override it.",
    },
    {
      title: "One map for both of us",
      body: "The graph viewer and the agent’s find_path tool use the same search. It follows one step at a time, starting with the shortest paths, and records how each pair of functions connects. The result shows a possible route through the code. To know which implementation handled a particular request, I’d still check a runtime trace.",
    },
  ],
};

// The current Foundry and the reading index share the opening selection.
// Preserve the original six studios separately for the archived simulation.
export const recentProjects = [softwareFactory, stacksLedger, codegraph];
const isExtension = ({ id }) => id === "gitcue" || id === "agentex";
export const projectCollections = [
  {
    id: "projects",
    label: "Selected work",
    items: [...recentProjects, ...projects.filter((p) => !isExtension(p))],
  },
  { id: "mobile", label: "iPhone & iPad", items: mobileProjects },
  { id: "hackathons", label: "Hackathons", items: hackathonProjects },
  { id: "progress", label: "In progress", items: workInProgress },
  {
    id: "workbench",
    label: "The workbench",
    items: [handyPatch, ...workbenchProjects, ...projects.filter(isExtension)],
  },
  {
    id: "experiments",
    label: "Experiments",
    items: experiments.filter((p) => p.name !== "VoxelCV"),
  },
  {
    id: "earlier",
    label: "Earlier builds",
    items: earlierProjects.filter(
      (p) => !["Mine Alliance", "Sage AI"].includes(p.name),
    ),
  },
];
export const allProjects = projectCollections.flatMap((group) => group.items);
