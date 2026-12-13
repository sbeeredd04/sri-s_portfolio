import { toolkit } from "../json/personal.js";
import { portfolioProject, portfolioProjects } from "./portfolio-projects.js";
import { matchesProject } from "./project-library.mjs";
import { toolkitLogos } from "./official-logos.mjs";
import { projectSite } from "./project-sites.mjs";

// This same predicate drives the skill filters and the linked Work index.
// An area describes a kind of work, not permission to credit every project
// in the area with every tool.
const evidence = {
  "HTML & CSS": { stack: ["HTML", "CSS"] },
  CUDA: { stack: ["CUDA / cuML"] },
  "VS Code": { stack: ["VS Code API"] },
  "Computer vision": {
    stack: ["OpenCV", "MediaPipe"],
    category: /computer vision/i,
  },
};

export function usesTool(project, tool) {
  const rule = Object.hasOwn(evidence, tool)
    ? evidence[tool]
    : { stack: [tool] };
  return (
    rule.stack.some((name) => project.stack?.includes(name)) ||
    Boolean(rule.category?.test(project.category || ""))
  );
}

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
    id: "agents",
    name: "AI agents & evaluation",
    terms: "Harness engineering, LLM agents, context, human review, Offseason",
    description:
      "At Offseason, I build harnesses for AI agents. I work on the context and tools an agent can use and how people review its work.",
    projects: [
      "aether",
      "gitcue",
      "agentex",
      "nous",
      "prom10",
      "octodoc-doced",
    ],
  },
  {
    id: "vision",
    name: "Computer vision",
    terms: "ASU, research, model evaluation",
    description:
      "At ASU, I built tools to inspect microscopy images and worked on training and evaluating vision models.",
    projects: ["csdna", "voxelcv", "scenegraphvlm", "trainer"],
  },
  {
    id: "interfaces",
    name: "Interfaces & 3D",
    description:
      "I’ve built interfaces for a museum kiosk, a branching chat workspace and games you can play in a browser.",
    projects: ["mesa", "aether", "headbobbergames", "psych", "food-thought"],
  },
  {
    id: "tools",
    name: "APIs & developer tools",
    description:
      "I built club APIs and Discord integrations at ASU. In GitCue, I worked on when an editor should wait before committing a change.",
    projects: ["gitcue", "zsh-autocomplete", "soda", "mine-alliance"],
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
  const tool = [...tools, ...skillTools(portfolioProjects)].find(
    (t) => t.toLowerCase() === text,
  );
  return skillAreas
    .flatMap((area) => {
      const projects = area.projects.filter((project) =>
        tool
          ? usesTool(project, tool)
          : matchesProject(
              {
                ...project,
                name: [
                  area.name,
                  project.name,
                  projectSite(project)?.domain,
                ].join(" "),
                description: [area.terms, project.description].join(" "),
              },
              text,
            ),
      );
      return projects.length ? [{ ...area, projects }] : [];
    })
    .sort((a, b) => b.projects.length - a.projects.length);
}

export function toolGroups(query) {
  return toolkit.flatMap((group) => {
    const items = group.items.filter((item) =>
      matchesProject({ name: item, category: group.title }, query),
    );
    return items.length ? [{ ...group, items }] : [];
  });
}

// Prefer a tool with an official mark. Still offer a filter when a stack
// (e.g. Swift and Core ML) has no available brand assets.
export function areaFilters(projects) {
  const stack = skillTools(projects);
  const marked = stack.filter((tool) => Object.hasOwn(toolkitLogos, tool));
  for (const project of projects) {
    if (marked.some((tool) => usesTool(project, tool))) continue;
    const primary = stack.find((tool) => usesTool(project, tool));
    if (primary) marked.push(primary);
  }
  return marked;
}
