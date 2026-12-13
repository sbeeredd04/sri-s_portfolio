import { projectDemos } from "../json/project-demos.mjs";
import { projectId } from "./project-library.mjs";

// Only explicitly verified websites belong here. The main project URL can
// be a repository, a recording, an editor, a competition or a store listing.
// Restrict optional previews to Sri’s project subdomains.
function site(slug, name, hint, href = projectDemos[slug].url) {
  const domain = new URL(href).hostname;
  return Object.freeze({
    slug,
    name,
    hint,
    href,
    domain,
    embeddable: domain.endsWith(".sriujjwalreddy.com"),
  });
}

export const projectSites = Object.freeze([
  site(
    "aether",
    "Aether",
    "Branch from an earlier message to compare two answers on one canvas. Model replies may require an API key.",
  ),
  site(
    "gitcue",
    "GitCue",
    "See how Auto-Git watches a repository and how GitCue brings the controls into VS Code.",
  ),
  site(
    "agentex",
    "Agentex",
    "Explore the résumé editor and the original Chrome extension walkthrough.",
    "https://agentex.sriujjwalreddy.com/",
  ),
  site(
    "zsh-autocomplete",
    "Zsh Autocomplete",
    "Type the beginning of a command to try the browser simulation of my Zsh plugin.",
  ),
  site(
    "prom10",
    "Prom10",
    "See the Chrome extension I built to revise prompts inside a text field.",
  ),
  site(
    "headbobbergames",
    "Prismatrix",
    "Play a round together on the same keyboard. Each bike leaves a trail that changes the arena.",
  ),
  site(
    "octodoc-doced",
    "OctoDoc",
    "Explore the documentation prototype. Generating new text depends on the original backend.",
  ),
  site(
    "psych",
    "Psych",
    "A conversational interface prototype with file attachments and audio playback. Try it with a fictional example.",
    "https://psych-one.vercel.app/",
  ),
]);

const bySlug = new Map(projectSites.map((item) => [item.slug, item]));
export function projectSite(project) {
  const slug =
    typeof project === "string"
      ? project
      : project?.slug ||
        project?.id ||
        (typeof project?.name === "string" && projectId(project));
  return bySlug.get(slug) ?? null;
}

// A recording can sit beside a project website. Never repeat a direct
// destination just because it is also the project's demo.
export function separateDemo(project) {
  const demo = project?.demo;
  return demo && demo.url !== projectSite(project)?.href ? demo : null;
}
