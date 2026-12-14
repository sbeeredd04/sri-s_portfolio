"use client";

import { useEffect, useState } from "react";
import { replaceWorldHistory } from "../../lib/world-return.mjs";
import { matchesProject } from "../../lib/project-library.mjs";
import { separateDemo } from "../../lib/project-sites.mjs";
import ProjectSiteLink from "./ProjectSiteLink";
import {
  appliedSkills,
  collectionTitle,
  indexDescriptions,
} from "./portfolio-catalog.mjs";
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
    // The search box can be pinned halfway through the archive. Bring the
    // first match back into view before the result list changes height.
    const index = document.getElementById("projects");
    const top = index?.getBoundingClientRect().top;
    if (top < 0 || top > window.innerHeight / 3)
      index.scrollIntoView({ block: "start", behavior: "instant" });
    setQuery(value);
    const url = new URL(location.href);
    if (value) url.searchParams.set("q", value);
    else url.searchParams.delete("q");
    // A previous result may no longer be present after a new search.
    if (embedded || /^#(catalog-|collection-)/.test(url.hash))
      url.hash = "projects";
    replaceWorldHistory(history, url);
  }
  const filter = query.trim().toLowerCase();
  const skill = appliedSkills.find(
    (item) => item.query.toLowerCase() === filter,
  );
  const results = collections
    .map((collection) => ({
      ...collection,
      items: !filter
        ? collection.items
        : collection.items.filter((project) =>
            matchesProject(project, query, indexDescriptions[project.slug]),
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
        tabIndex={-1}
        className={s.projects}
        aria-labelledby="all-projects"
      >
        <div className={s.tools}>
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
          {results.length > 1 && (
            <details
              className={s.jumps}
              onKeyDown={(event) => {
                if (event.key === "Escape") {
                  event.currentTarget.open = false;
                  event.currentTarget.querySelector("summary").focus();
                }
              }}
            >
              <summary>
                Browse collections <UiIcon name="chevronDown" size={15} />
              </summary>
              <CollectionLinks
                results={results}
                onChoose={(event) => {
                  event.currentTarget.closest("details").open = false;
                }}
              />
            </details>
          )}
          {results.length > 1 && <CollectionLinks results={results} />}
        </div>
        <div className={s.list}>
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
              tabIndex={-1}
            >
              <h3>{collectionTitle(id, label)}</h3>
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
                        {!filter && (
                          <span className={s.purpose}>
                            {indexDescriptions[project.slug] ||
                              project.description}
                          </span>
                        )}
                      </h4>
                      {filter && (
                        <p className={s.description}>{project.description}</p>
                      )}
                      <div className={s.stack}>
                        {project.stack?.slice(0, 3).join(" · ") || project.year}
                      </div>
                      <div className={s.links}>
                        {!project.website &&
                          !demo &&
                          project.url?.startsWith("https://github.com/") && (
                            <a
                              className={s.link}
                              href={project.url}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              GitHub{" "}
                              <span className="sr-only">
                                source for {project.name}
                              </span>
                              <UiIcon size={14} />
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
        </div>
      </section>
      {!filter && children}
    </section>
  );
}

function CollectionLinks({ results, onChoose }) {
  return (
    <nav className={s.groups} aria-label="Project collections">
      {results.map(({ id, label, items }) => (
        <a href={`#collection-${id}`} key={id} onClick={onChoose}>
          {collectionTitle(id, label)}
          <span>{items.length}</span>
        </a>
      ))}
    </nav>
  );
}
