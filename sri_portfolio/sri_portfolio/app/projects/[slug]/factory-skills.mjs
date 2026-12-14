// Keep the source links tied to the release whose skill definitions were read.
const source =
  "https://github.com/sbeeredd04/software-factory/blob/df8fe6d8e98deb8709c19d0a5e7f22e4e2909ca0/plugins";

function skill(plugin, name, description) {
  return {
    plugin,
    name,
    description,
    href: `${source}/${plugin}/skills/${name}/SKILL.md`,
  };
}

export const factorySkills = [
  skill(
    "factory",
    "start",
    "Take a request, pick up a ticket or report progress.",
  ),
  skill(
    "factory",
    "setup",
    "Record the test commands and permissions for this repository.",
  ),
  skill(
    "factory",
    "intake",
    "Agree on examples of success and lock them before the edit.",
  ),
  skill(
    "factory",
    "loop",
    "Build one ticket, check the change and record the result.",
  ),
  skill(
    "factory",
    "principles",
    "Keep a record of decisions that future runs should follow.",
  ),
  skill(
    "factory",
    "stack",
    "Split verified work into a chain of smaller pull requests.",
  ),
  skill(
    "factory",
    "improve",
    "Turn recurring mistakes into checks for the next run.",
  ),
  skill(
    "factory-design",
    "design",
    "Choose the right kind of code review for the request.",
  ),
  skill(
    "factory-design",
    "smell-audit",
    "Measure sources of complexity and rank them for review.",
  ),
  skill(
    "factory-design",
    "refactor",
    "Restructure code in small steps, testing after each one.",
  ),
  skill(
    "factory-design",
    "pattern-judgment",
    "Check whether a design pattern would solve a real problem.",
  ),
  skill(
    "factory-design",
    "unslop",
    "Remove dead code and duplicate helpers while preserving behavior.",
  ),
  skill(
    "factory-ship",
    "check",
    "Recommend whether to ship and explain any blockers.",
  ),
  skill(
    "factory-bugs",
    "report",
    "File a reproducible GitHub issue with a failing check.",
  ),
];
