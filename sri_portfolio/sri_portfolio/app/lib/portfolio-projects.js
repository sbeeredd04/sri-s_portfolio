import { projectCollections } from "../json/personal.js";
import { projectDemos } from "../json/project-demos.mjs";
import { madeProjects } from "./made-projects.mjs";
import { projectId } from "./project-library.mjs";
import { projectSite } from "./project-sites.mjs";

export const portfolioCollections = projectCollections.map((collection) => ({
  ...collection,
  items: collection.items.map((project) => {
    const slug = projectId(project);
    const site = projectSite(slug);
    return {
      ...project,
      slug,
      website: site ? `${site.name} ${site.domain}` : null,
      demo: Object.hasOwn(projectDemos, slug) ? projectDemos[slug] : null,
      studio: Object.hasOwn(madeProjects, slug) ? slug : "workbench",
      href: `/projects/${slug}`,
      simulationHref: `/simulation?project=${slug}`,
    };
  }),
}));

export const portfolioProjects = portfolioCollections.flatMap(
  ({ items }) => items,
);

// The main link can lead to a product or a competition submission instead.
// Keep team sources and links to working branches intact in both listings.
export const portfolioRepositories = portfolioProjects.flatMap((project) => {
  const url = [project.url, project.sourceUrl].find((link) =>
    /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+(?:\/tree\/[\w./-]+)?\/?$/.test(
      link || "",
    ),
  );
  if (!url) return [];
  const [, owner, repo] = new URL(url).pathname.split("/");
  return [{ ...project, owner, repo, url }];
});

export function portfolioProject(slug) {
  return portfolioProjects.find((project) => project.slug === slug);
}
