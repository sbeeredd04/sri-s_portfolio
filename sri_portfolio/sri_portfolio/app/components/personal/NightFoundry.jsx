"use client";

import { useId, useRef, useState } from "react";
import { recentProjects } from "../../json/personal";
import {
  portfolioCollections,
  portfolioProjects,
  portfolioRepositories as repositories,
} from "../../lib/portfolio-projects";
import { matchesProject } from "../../lib/project-library.mjs";
import { projectSite } from "../../lib/project-sites.mjs";
import {
  findSkills,
  skillAreas,
  skillProjectCount,
} from "../../lib/skill-evidence.mjs";
import { logoCredit } from "../../lib/official-logos.mjs";
import ProjectSiteLink from "./ProjectSiteLink";
import SkillBrowser from "./SkillBrowser";
import UiIcon from "./UiIcon";
import s from "./NightFoundry.module.css";

const sections = {
  projects: { title: "Projects", search: "Search projects or tools" },
  skills: { title: "Skills", search: "Search skills or tools" },
  repos: { title: "GitHub", search: "Search repositories" },
};

function ProjectLink({ project, projectHref, className, children }) {
  return (
    <a
      className={className}
      data-sound="open"
      href={projectHref ? projectHref(project) : project.href}
    >
      {children}
    </a>
  );
}

function Chronology() {
  return (
    <nav className={s.chronology} aria-label="Foundry history">
      <a href="/rooms/work#foundry-timeline" data-sound="open">
        <svg
          className={s.historyLine}
          viewBox="0 0 52 34"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M3 25h10q4 0 7-4l7-10q1-2 5-2h17"
            stroke="currentColor"
            strokeWidth="1.6"
          />
          <g fill="var(--paper)" stroke="currentColor" strokeWidth="1.8">
            <circle cx="4" cy="25" r="3" />
            <circle cx="23" cy="17" r="3" />
            <circle cx="48" cy="9" r="3" fill="currentColor" />
          </g>
        </svg>
        <span>Project timeline</span>
        <UiIcon size={15} />
      </a>
      <a href="/rooms/work#portfolio-history" data-sound="open">
        <span className={s.prints} aria-hidden="true">
          <img
            src="/portfolio/history/field-station.webp"
            width="64"
            height="40"
            alt=""
          />
          <img
            src="/portfolio/history/agentex.webp"
            width="64"
            height="40"
            alt=""
          />
        </span>
        <span>Portfolio history</span>
        <UiIcon size={15} />
      </a>
    </nav>
  );
}

function ProjectAccess({ project }) {
  const primary = recentProjects.some(({ id }) => id === project.slug);
  if (!primary && !projectSite(project)) return null;
  return (
    <div className={s.access}>
      <ProjectSiteLink project={project} className={s.site} />
      {primary && (
        <a
          href={project.url}
          className={s.code}
          aria-label={`Source for ${project.name} on GitHub in a new tab`}
          title="View source on GitHub"
          data-sound="open"
          target="_blank"
          rel="noopener noreferrer"
        >
          <img src="/official/github-white.svg" width="22" height="22" alt="" />
          <span>Source</span>
        </a>
      )}
    </div>
  );
}

function ProjectList({ results, featured, projectHref }) {
  // Use the same order as the reading index, including when filters change.
  const leads = featured ? results.slice(0, 2) : [];
  const rows = results.slice(leads.length);
  return (
    <ul className={s.list} data-featured={featured}>
      {leads.map((project) => {
        return (
          <li key={project.slug} className={s.spotlight}>
            <ProjectLink
              project={project}
              projectHref={projectHref}
              className={s.lead}
            >
              <img
                width="600"
                height="450"
                src={`/portfolio/${project.cover}.svg`}
                alt=""
              />
              <span className={s.subject}>
                {project.category.split(" · ")[0]}
                {project.year && " · " + project.year}
              </span>
              <h3>
                {project.name}
                <span className={s.next}>
                  <span className="sr-only">View project</span>
                  <UiIcon name="arrowRight" size={19} />
                </span>
              </h3>
              <p>{project.description}</p>
            </ProjectLink>
            <ProjectAccess project={project} />
          </li>
        );
      })}
      {rows.map((project) => (
        <li key={project.slug} className={s.entry}>
          <ProjectLink
            project={project}
            projectHref={projectHref}
            className={s.row}
          >
            <div className={s.identity}>
              <h3>{project.name}</h3>
              {project.year && <span>{project.year}</span>}
            </div>
            <div className={s.detail}>
              <p>{project.description}</p>
              {project.stack && <small>{project.stack.join("  ·  ")}</small>}
            </div>
            <span className={s.next}>
              <UiIcon name="arrowRight" size={18} />
            </span>
          </ProjectLink>
          <ProjectAccess project={project} />
        </li>
      ))}
    </ul>
  );
}

function Repositories({ results, projectHref }) {
  return (
    <ul className={s.list}>
      {results.map((project) => (
        <li key={project.slug} className={s.repository}>
          <h3>
            <a href={project.url} target="_blank" rel="noreferrer">
              <span>{project.owner}/</span>
              <strong>{project.repo}</strong>
              <UiIcon />
            </a>
          </h3>
          <div className={s.detail}>
            <p>{project.description}</p>
            <ProjectLink project={project} projectHref={projectHref}>
              {project.name} <UiIcon name="arrowRight" size={15} />
            </ProjectLink>
          </div>
        </li>
      ))}
    </ul>
  );
}

function Directory({ section, projectHref }) {
  const [query, setQuery] = useState("");
  const [collection, setCollection] = useState("");
  const search = useRef(null);
  const group = portfolioCollections.find((item) => item.id === collection);
  const projects = section === "projects";
  const isSkills = section === "skills";
  const items = projects
    ? group?.items || portfolioProjects
    : isSkills
      ? skillAreas
      : repositories;
  const results = isSkills
    ? findSkills(query)
    : items.filter((item) => {
        if (projects) return matchesProject(item, query);
        const extra = item.owner + "/" + item.repo;
        return matchesProject(
          { ...item, name: item.name + " " + extra },
          query,
        );
      });
  const searchingSkills = isSkills && query.trim();
  const count = searchingSkills
    ? skillProjectCount(results)
    : results.length === items.length
      ? items.length
      : results.length + " of " + items.length;
  const noun =
    projects || searchingSkills
      ? count === 1
        ? "project"
        : "projects"
      : isSkills
        ? "skill areas"
        : "repositories";

  return (
    <>
      <div className={s.tools}>
        <label className={s.search}>
          <UiIcon name="search" size={19} />
          <input
            type="search"
            placeholder={sections[section].search}
            aria-label={sections[section].search}
            value={query}
            ref={search}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        {projects ? (
          <label className={s.collection}>
            <select
              aria-label="Project collection"
              value={collection}
              onChange={(event) => setCollection(event.target.value)}
            >
              <option value="">All collections</option>
              {portfolioCollections.map(({ id, label }) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
            <UiIcon name="chevronDown" size={16} />
          </label>
        ) : isSkills ? (
          <a href="/rooms/skills">
            Full toolkit <UiIcon />
          </a>
        ) : (
          <a
            href="https://github.com/sbeeredd04?tab=repositories"
            target="_blank"
            rel="noreferrer"
          >
            GitHub profile <UiIcon />
          </a>
        )}
        <span role="status">
          {count} {noun}
        </span>
      </div>
      {!results.length ? (
        <div className={s.empty}>
          <p>No matches for “{query.trim()}”.</p>
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setCollection("");
              search.current.focus();
            }}
          >
            Clear filters
          </button>
        </div>
      ) : projects ? (
        <ProjectList
          results={results}
          featured={!query.trim() && !collection}
          projectHref={projectHref}
        />
      ) : isSkills ? (
        <>
          <SkillBrowser
            key={query.trim()}
            results={results}
            projectHref={projectHref}
          />
          <p className={s.logoCredit}>{logoCredit}</p>
        </>
      ) : (
        <Repositories results={results} projectHref={projectHref} />
      )}
    </>
  );
}

export default function NightFoundry({
  section = "projects",
  onSection,
  onClose,
  projectHref,
}) {
  const id = useId();
  const top = useRef(null);
  const selected = Object.hasOwn(sections, section) ? section : "projects";

  function choose(next) {
    if (next !== selected) onSection(next);
    top.current.scrollIntoView({ block: "start", behavior: "instant" });
  }

  function navigate(event) {
    const tabs = Object.keys(sections);
    const index = tabs.indexOf(selected);
    const next = {
      ArrowLeft: tabs[(index + tabs.length - 1) % tabs.length],
      ArrowRight: tabs[(index + 1) % tabs.length],
      Home: tabs[0],
      End: tabs[tabs.length - 1],
    }[event.key];
    if (typeof next !== "string") return;
    event.preventDefault();
    event.stopPropagation();
    document.getElementById(id + next).focus({ preventScroll: true });
    choose(next);
  }

  return (
    <section
      className={s.foundry}
      aria-labelledby="night-foundry-title"
      ref={top}
    >
      <header className={s.head}>
        <div className={s.top}>
          <h2 id="night-foundry-title">The Foundry</h2>
          <button
            type="button"
            data-sound="close"
            className={s.close}
            onClick={onClose}
            aria-label="Close Foundry"
          >
            <UiIcon name="close" size={21} />
          </button>
        </div>
        <div className={s.navigation}>
          <div
            role="tablist"
            aria-label="Foundry collections"
            className={s.tabs}
            onKeyDown={navigate}
          >
            {Object.entries(sections).map(([value, { title }]) => (
              <button
                type="button"
                role="tab"
                data-sound="open"
                key={value}
                id={id + value}
                aria-selected={selected === value}
                aria-controls={id}
                tabIndex={selected === value ? 0 : -1}
                onClick={() => choose(value)}
              >
                {title}
              </button>
            ))}
          </div>
          <a href="/resume">
            Résumé <UiIcon size={15} />
          </a>
        </div>
        <Chronology />
      </header>
      <div
        className={s.directory}
        role="tabpanel"
        id={id}
        aria-labelledby={id + selected}
      >
        <Directory
          key={selected}
          section={selected}
          projectHref={projectHref}
        />
      </div>
    </section>
  );
}
