"use client";

import Image from "next/image";
import { Fragment, useEffect, useState } from "react";
import { replaceWorldHistory } from "../../lib/world-return.mjs";
import { matchesProject } from "../../lib/project-library.mjs";
import { separateDemo } from "../../lib/project-sites.mjs";
import ProjectSiteLink from "./ProjectSiteLink";
import FactoryProof from "./FactoryProof";
import {
  appliedSkills,
  lab,
  draftFor,
  sampleChanges,
} from "./portfolio-catalog.mjs";
import UiIcon from "./UiIcon";
import s from "./PortfolioCatalog.module.css";

const projectArt = {
  aether: "/portfolio/aether-branches.webp",
  agentex: "/portfolio/agentex-studio.webp",
  gitcue: "/portfolio/gitcue-changes.webp",
};

function CommitPreview({ project }) {
  const [changes, setChanges] = useState([true, false]);
  const draft = draftFor(changes);
  return (
    <section className={s.feature} aria-labelledby="gitcue-question">
      <div className={s.question}>
        <p className={s.kicker}>Harness engineering · GitCue</p>
        <h2 id="gitcue-question">When is a change ready to commit?</h2>
        <p>
          At Offseason I build the tools and checks around AI agents. One
          question I keep coming back to is when the software should wait for a
          person.
        </p>
        <p>
          I built GitCue to suggest commit messages as I work. A new edit during
          its waiting period can cancel a pending commit.
        </p>
        <div className={s.actions}>
          <a className={s.primary} href={lab}>
            Try the 3D harness demo <UiIcon name="arrowRight" />
          </a>
          <ProjectSiteLink project={project} />
        </div>
      </div>
      <div className={s.sample}>
        <div className={s.legend}>
          <svg
            aria-hidden="true"
            width="24"
            height="28"
            viewBox="0 0 24 28"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
          >
            <path d="M5 7v14M19 10v1c0 4-14 1-14 9" />
            <circle cx="5" cy="4" r="3" />
            <circle cx="5" cy="24" r="3" />
            <circle cx="19" cy="7" r="3" />
          </svg>
          Sample commit
        </div>
        <fieldset>
          <legend>Choose what goes into the draft.</legend>
          {sampleChanges.map(({ file, action }, index) => (
            <label key={file}>
              <input
                type="checkbox"
                checked={changes[index]}
                onChange={() =>
                  setChanges((prev) =>
                    prev.map((value, i) => (i === index ? !value : value)),
                  )
                }
              />
              <code>{file}</code>
              <span>{action}</span>
            </label>
          ))}
        </fieldset>
        <div className={s.draft} role="status" aria-atomic="true">
          <span>{draft ? "Suggested message" : "No changes selected"}</span>
          <code>{draft || "Select a file to see a draft."}</code>
        </div>
      </div>
    </section>
  );
}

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
  const projects = collections.flatMap(({ items }) => items);
  const gitcue = projects.find((p) => p.slug === "gitcue");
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
      {gitcue && <CommitPreview project={gitcue} />}
      <section
        id="projects"
        className={s.projects}
        aria-labelledby="all-projects"
      >
        <div className={s.heading}>
          <h2 id="all-projects">
            Projects <small aria-hidden="true">{count}</small>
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
        {results.map(({ id, label, items }, index) => (
          <Fragment key={id}>
            <section
              className={s.collection}
              data-collection={id}
              id={`collection-${id}`}
            >
              <h3>{label}</h3>
              <ul>
                {items.map((project) => {
                  const art = projectArt[project.slug];
                  const demo = separateDemo(project);
                  return (
                    <li
                      key={project.slug}
                      className={
                        project.slug === "software-factory"
                          ? s.factory
                          : undefined
                      }
                    >
                      {project.slug === "software-factory" && (
                        <div className={s.proof}>
                          <FactoryProof />
                        </div>
                      )}
                      <h4>
                        <a
                          id={`catalog-${project.slug}`}
                          href={
                            query
                              ? `${project.href}?q=${encodeURIComponent(query)}`
                              : project.href
                          }
                        >
                          {art && (
                            <span className={s.art}>
                              <Image
                                src={art}
                                alt=""
                                fill
                                sizes="(max-width: 640px) 90vw, 360px"
                              />
                            </span>
                          )}
                          {(project.harness || art) && (
                            <span className={s.subject}>
                              {project.harness
                                ? `Harness engineering · ${project.harness.practice}`
                                : project.category}
                            </span>
                          )}
                          <span className={s.name}>
                            {project.name} <UiIcon size={18} />
                          </span>
                        </a>
                      </h4>
                      <p>{project.description}</p>
                      {project.stack?.length > 0 && (
                        <div className={s.stack}>
                          {project.stack.slice(0, 4).join(" · ")}
                        </div>
                      )}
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
                    </li>
                  );
                })}
              </ul>
            </section>
            {!filter && index === 0 && children}
          </Fragment>
        ))}
      </section>
    </section>
  );
}
