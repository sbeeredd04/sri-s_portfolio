import { allProjects, toolkit } from "../json/personal.js";

export function projectId(project) {
  return (
    project.id ||
    project.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
  );
}

export function linkedProjectId(hash) {
  return /^#project-([a-z0-9-]+)$/.exec(hash)?.[1] || null;
}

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
  if (tool === "Harness engineering") return Boolean(project.harness);
  if (project.harness && project.harness.practice === tool) return true;
  const rule = Object.hasOwn(evidence, tool)
    ? evidence[tool]
    : { stack: [tool] };
  return (
    rule.stack.some((name) => project.stack?.includes(name)) ||
    Boolean(rule.category?.test(project.category || ""))
  );
}

const tools = new Map(
  [
    ...toolkit.flatMap((group) => group.items),
    ...allProjects.flatMap((project) => project.stack || []),
  ].map((tool) => [tool.toLowerCase(), tool]),
);

export function projectTool(query) {
  return tools.get(query.trim().toLowerCase());
}

export function matchesProject(project, query, summary) {
  const tool = projectTool(query);
  if (tool) return usesTool(project, tool);
  // A quoted idea like “single canvas” describes Aether's layout. The
  // standalone Canvas skill still requires evidence in the recorded stack.
  const phrase = query.trim().toLowerCase();
  if (phrase.includes(" ") && summary?.toLowerCase().includes(phrase))
    return true;
  const text = [
    project.name,
    summary,
    project.description,
    project.category,
    project.topics,
    project.harness?.practice,
    project.harness?.example,
    project.website,
    ...(project.stack || []),
    ...(project.story || []).flatMap((section) => [
      section.title,
      section.body,
    ]),
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  const words = new Set(text.split(/[^a-z0-9]+/));
  return query
    .toLowerCase()
    .trim()
    .split(/\s+/)
    .every((term) => {
      const identity = projectTool(term);
      if (identity) return usesTool(project, identity);
      return /^[a-z0-9]{1,2}$/.test(term)
        ? words.has(term)
        : text.includes(term);
    });
}

export function readWorkIndex(searchParams, groups) {
  const collection = searchParams.get("collection");
  return {
    query: searchParams.get("q") || "",
    tool: projectTool(searchParams.get("tool") || "") || null,
    filter: groups.some(({ id }) => id === collection) ? collection : "all",
  };
}

export function workIndexHref(href, { query, tool, filter }) {
  const url = new URL(href);
  for (const [name, value] of [
    ["q", query],
    ["tool", tool],
    ["collection", filter === "all" ? null : filter],
  ]) {
    if (value) url.searchParams.set(name, value);
    else url.searchParams.delete(name);
  }
  url.hash = "foundry-archive";
  return url.pathname + url.search + url.hash;
}
