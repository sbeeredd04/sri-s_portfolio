"use client";

import { useEffect, useState } from "react";
import { replaceWorldHistory } from "../../lib/world-return.mjs";
import { matchesProject } from "../../lib/project-library.mjs";
import { separateDemo } from "../../lib/project-sites.mjs";
import ProjectSiteLink from "./ProjectSiteLink";
import { appliedSkills } from "./portfolio-catalog.mjs";
import UiIcon from "./UiIcon";
import s from "./PortfolioCatalog.module.css";

export default function PortfolioCatalog({
  collections,
  embedded = false,
  initialQuery = "",
  children,
}) {
  const [query, setQuery] = useState(initialQuery);
  useEffect(() => {
    const restore = () =>
      setQuery(new URLSearchParams(location.search).get("q") || "");
    window.addEventListener("popstate", restore);
    return () => window.removeEventListener("popstate", restore);
  }, []);
  useEffect(() => {
    if (location.hash.startsWith("#catalog-")) {
      document
        .getElementById(location.hash.slice(1))
        ?.focus({ preventScroll: true });
    }
  }, []);
  function changeQuery(value) {
    setQuery(value);
    const url = new URL(location.href);
    if (value) url.searchParams.set("q", value);
    else url.searchParams.delete("q");
    // A previous result may no longer be present after a new search.
    if (/^#(catalog-|collection-)/.test(url.hash)) url.hash = "projects";
    replaceWorldHistory(history, url);
  }
  const filter = query.trim().toLowerCase();
  const skill = appliedSkills.find(
    (item) => item.query.toLowerCase() === filter,
  );
  const results = collections
    .map((collection) => ({
      ...collection,
      items: collection.items.filter((project) =>
        matchesProject(project, query),
      ),
    }))
    .filter(({ items }) => items.length);
  const count = results.reduce((sum, { items }) => sum + items.length, 0);

  return (
    <section
      id={embedded ? undefined : "work"}
      className={s.work}
      aria-label="Work"
    >
      <section
        id="projects"
        className={s.projects}
        aria-labelledby="all-projects"
      >
        <div className={s.heading}>
          <h2 id="all-projects">
            Project index <small aria-hidden="true">{count}</small>
          </h2>
          <label className="portfolio-search" htmlFor="portfolio-search">
            <UiIcon name="search" />
            <span className="sr-only">Search all work</span>
            <input
              id="portfolio-search"
              type="search"
              placeholder="Search projects and tools"
              value={query}
              onChange={(event) => changeQuery(event.target.value)}
            />
          </label>
        </div>
        <div
          className={s.filters}
          role="group"
          aria-label="Filter by applied skill"
        >
          <button
            type="button"
            aria-pressed={!filter}
            onClick={() => changeQuery("")}
          >
            All projects
          </button>
          {appliedSkills.map(({ query: term }) => (
            <button
              key={term}
              type="button"
              aria-pressed={term === skill?.query}
              onClick={() => changeQuery(skill?.query === term ? "" : term)}
            >
              {term}
            </button>
          ))}
          <a href="/rooms/skills">
            All skills <UiIcon size={14} />
          </a>
        </div>
        <div role="status" aria-atomic="true">
          <span className="sr-only">
            {count} {count === 1 ? "project" : "projects"}
          </span>
          {skill && <p className={s.skill}>{skill.detail}</p>}
        </div>
        {!filter && (
          <details className="portfolio-collection-picker">
            <summary>Browse collections</summary>
            <nav
              className="portfolio-collection-nav"
              aria-label="Project collections"
            >
              {collections.map(({ id, label }) => (
                <a href={`#collection-${id}`} key={id}>
                  {label}
                </a>
              ))}
            </nav>
          </details>
        )}
        {count === 0 && (
          <p>
            No projects match your search.{" "}
            <button
              type="button"
              className={s.reset}
              onClick={() => changeQuery("")}
            >
              Clear search
            </button>
          </p>
        )}
        {results.map(({ id, label, items }) => (
          <section
            key={id}
            className={s.collection}
            data-collection={id}
            id={`collection-${id}`}
          >
            <h3>
              {id === "projects" && embedded ? "Engineering & design" : label}
            </h3>
            <ul>
              {items.map((project) => {
                const demo = separateDemo(project);
                return (
                  <li key={project.slug}>
                    <h4>
                      <a
                        id={`catalog-${project.slug}`}
                        href={
                          query
                            ? `${project.href}?q=${encodeURIComponent(query)}`
                            : project.href
                        }
                      >
                        <span className={s.name}>
                          {project.name} <UiIcon size={18} />
                        </span>
                      </a>
                    </h4>
                    {filter && (
                      <p className={s.description}>{project.description}</p>
                    )}
                    <div className={s.stack}>
                      {project.stack?.slice(0, 3).join(" · ") ||
                        project.category}
                    </div>
                    <div className={s.links}>
                      {project.slug === "software-factory" && (
                        <a
                          className={s.link}
                          href={project.url}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          Source on GitHub <UiIcon size={14} />
                        </a>
                      )}
                      <ProjectSiteLink project={project} className={s.link} />
                      {demo && (
                        <a
                          className={s.link}
                          href={demo.url}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          {demo.label} <UiIcon size={14} />
                        </a>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </section>
      {!filter && children}
    </section>
  );
}
