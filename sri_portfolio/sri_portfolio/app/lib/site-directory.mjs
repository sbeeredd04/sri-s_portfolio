import { projectSites } from "./project-sites.mjs";
import { roomPages } from "./website-pages.mjs";

// The catalogue also links to other hosts. Only the four first-party apps
// have a live view in the reader. Never treat a URL/search parameter as a src.
const labels = {
  aether: ["Aether", "Branch a conversation"],
  gitcue: ["GitCue", "Automate a Git commit"],
  agentex: ["Agentex", "Tailor a LaTeX résumé"],
  "zsh-autocomplete": ["Zsh", "Try terminal completion"],
};
export const liveSites = projectSites
  .filter((site) => site.embeddable && Object.hasOwn(labels, site.slug))
  .map((site) => ({
    ...site,
    id: site.slug,
    label: labels[site.slug][0],
    description: labels[site.slug][1],
    // The landing page explains the canvas before requesting local storage.
    href: site.slug === "aether" ? new URL("/", site.href).href : site.href,
  }));
export function pageForMenu({ site, project, preferred, current }) {
  const byId = (id) => roomPages.find((p) => p.id === id);
  const external = liveSites.find((s) => s.id === site);
  if (external) return external;
  if (project && typeof project === "string" && /^[a-z0-9-]+$/.test(project)) {
    const work = byId("work");
    return { ...work, href: work.href + "#project-" + project };
  }
  return byId(preferred) || byId(current) || roomPages[0];
}
export const roomHints = {
  work: "Projects, code and case studies",
  skills: "Follow a tool to the work that uses it",
  journey: "Offseason, research and ASU",
  writing: "A test you can try and notes on AI",
  contact: "Email and professional profiles",
  about: "Life in and around San Francisco",
  music: "Original music and listening notes",
  shows: "Five favorite shows and clips",
  notes: "Hikes and an illustrated field study",
  socials: "A LinkedIn post and my social profiles",
  discoveries: "Details tucked around the bay",
};
