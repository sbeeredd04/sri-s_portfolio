import { toolkit } from "../json/personal.js";
import { portfolioProject } from "./portfolio-projects.js";
import { matchesProject, projectTool, usesTool } from "./project-library.mjs";
import { toolkitLogos } from "./official-logos.mjs";

export { usesTool };

const tools = toolkit.flatMap((group) => group.items);
export function skillTools(projects) {
  const stack = new Set(projects.flatMap((p) => p.stack || []));
  return [...new Set([...tools, ...stack])].filter(
    (tool) =>
      !["VS Code API", "CUDA / cuML"].includes(tool) &&
      projects.some((project) => usesTool(project, tool)),
  );
}

export const skillAreas = [
  {
    id: "harness",
    name: "Harness engineering",
    description:
      "In Software Factory, I set acceptance criteria before the agent edits code. Then I check what changed by testing both versions.",
    projects: ["software-factory"],
  },
  {
    id: "agents",
    name: "AI applications",
    description:
      "I’ve built tools to branch a conversation, carry context between messages and refine a prompt as I write.",
    projects: ["aether", "nous", "prom10", "octodoc-doced", "agentex"],
  },
  {
    id: "vision",
    name: "Computer vision",
    description:
      "At ASU, I built tools to inspect microscopy images and worked on training and evaluating vision models.",
    projects: ["csdna", "voxelcv", "scenegraphvlm", "trainer"],
  },
  {
    id: "interfaces",
    name: "Interfaces & 3D",
    description:
      "I’ve built interfaces for a museum kiosk, a branching chat workspace and games you can play in a browser.",
    projects: [
      "mesa",
      "aether",
      "beli-codes",
      "headbobbergames",
      "psych",
      "food-thought",
    ],
  },
  {
    id: "tools",
    name: "APIs & developer tools",
    description:
      "I built Stacks Ledger to compare the evidence behind coding tools. CodeGraph lets me and a coding agent follow the same path through a codebase.",
    projects: [
      "stacks",
      "codegraph",
      "handy",
      "zsh-autocomplete",
      "soda",
      "mine-alliance",
      "gitcue",
    ],
  },
  {
    id: "search",
    name: "Search & recommendations",
    description:
      "I explored on-device search for photos in SimSim and how mood and listening history can guide music recommendations in Amano.",
    projects: ["simsim", "amano", "song-rec"],
  },
].map((area) => ({ ...area, projects: area.projects.map(portfolioProject) }));

export function findSkills(query) {
  const text = query.trim().toLowerCase();
  if (!text) return skillAreas;
  return skillAreas
    .flatMap((area) => {
      const projects = area.projects.filter((project) =>
        matchesProject(project, text),
      );
      return projects.length ? [{ ...area, projects }] : [];
    })
    .sort((a, b) => b.projects.length - a.projects.length);
}

// One project may demonstrate two skills, e.g. Aether in AI applications and interfaces.
export function skillProjectCount(areas) {
  return new Set(areas.flatMap((area) => area.projects.map((p) => p.slug)))
    .size;
}

export function toolGroups(query) {
  const exact = projectTool(query);
  return toolkit.flatMap((group) => {
    const items = group.items.filter((item) =>
      exact
        ? exact === item
        : matchesProject({ name: item, category: group.title }, query),
    );
    return items.length ? [{ ...group, items }] : [];
  });
}

// Prefer a tool with an official mark. Still offer a filter when a stack
// (e.g. Swift and Core ML) has no available brand assets.
export function areaFilters(projects) {
  const stack = skillTools(projects);
  const marked = stack.filter(
    (tool) =>
      Object.hasOwn(toolkitLogos, tool) ||
      tool === "Claude Code" ||
      tool === "MCP",
  );
  for (const project of projects) {
    if (marked.some((tool) => usesTool(project, tool))) continue;
    const primary = stack.find((tool) => usesTool(project, tool));
    if (primary) marked.push(primary);
  }
  return marked;
}
