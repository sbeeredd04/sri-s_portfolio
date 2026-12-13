"use client";

import { useId, useRef, useState } from "react";
import {
  portfolioCollections,
  portfolioProject,
  portfolioProjects,
  portfolioRepositories as repositories,
} from "../../lib/portfolio-projects";
import { matchesProject } from "../../lib/project-library.mjs";
import UiIcon from "./UiIcon";
import s from "./NightFoundry.module.css";

const sections = {
  projects: { title: "Projects", search: "Search projects or tools" },
  skills: { title: "Skills", search: "Search skills or tools" },
  repos: { title: "GitHub", search: "Search repositories" },
};

const skills = [
  {
    name: "AI agents & evaluation",
    description:
      "At Offseason I build the harnesses that give agents context, check what their tools did and bring people into decisions. My own projects explore how to make that work visible.",
    projects: ["aether", "agentex", "gitcue"],
  },
  {
    name: "Computer vision",
    description:
      "I built tools for researchers to inspect and label microscopy data at ASU. I also trained and evaluated machine learning models at the Geometric Media Lab.",
    stack: ["Python", "PyTorch", "CUDA", "scikit-learn", "OpenCV"],
    projects: ["csdna", "voxelcv", "scenegraphvlm"],
  },
  {
    name: "Interfaces & 3D",
    description:
      "For a museum kiosk, I built a 3D room where visitors open books to explore local history. In Aether, a canvas lets people follow different branches of an AI conversation.",
    stack: ["TypeScript", "Next.js", "React", "Three.js", "React Flow"],
    projects: ["mesa", "aether"],
  },
  {
    name: "APIs & developer tools",
    description:
      "I built API and Discord integrations for a student developer community. In GitCue, I worked on when to offer a commit and when to wait for more edits.",
    stack: ["Flask", "Node.js", "Git", "VS Code API"],
    projects: ["soda", "gitcue", "mine-alliance"],
  },
  {
    name: "On-device search",
    description:
      "In SimSim I explored how to search a photo library by meaning, with image and text embeddings on the device.",
    stack: ["Swift", "Core ML", "Photos"],
    projects: ["simsim"],
  },
].map((skill) => ({
  ...skill,
  projects: skill.projects.map(portfolioProject),
}));

function ProjectLink({ project, projectHref, className, children }) {
  return (
    <a
      className={className}
      href={projectHref ? projectHref(project) : project.href}
    >
      {children}
    </a>
  );
}

function ProjectList({ results, featured, projectHref }) {
  return (
    <ul className={s.list}>
      {results.map((project) => {
        const lead = featured && project.slug === "aether";
        return (
          <li key={project.slug}>
            <ProjectLink
              project={project}
              projectHref={projectHref}
              className={lead ? s.lead : s.row}
            >
              {lead && (
                <img
                  width="900"
                  height="678"
                  src="/portfolio/aether-branches.webp"
                  alt="Sketch of three conversation branches in Aether"
                />
              )}
              <div className={s.identity}>
                <h3>{project.name}</h3>
                {project.year && <span>{project.year}</span>}
              </div>
              <div className={s.detail}>
                <p>{project.description}</p>
                {project.stack && <small>{project.stack.join("  ·  ")}</small>}
              </div>
              <span className={s.next}>
                {lead && "View project"}
                <UiIcon name="arrowRight" size={18} />
              </span>
            </ProjectLink>
          </li>
        );
      })}
    </ul>
  );
}

function Skills({ results, projectHref }) {
  return (
    <ul className={s.list}>
      {results.map((skill) => (
        <li key={skill.name} className={s.skill}>
          <div className={s.identity}>
            <h3>{skill.name}</h3>
            {skill.stack && <small>{skill.stack.join("  ·  ")}</small>}
          </div>
          <div className={s.detail}>
            <p>{skill.description}</p>
            <div className={s.examples}>
              {skill.projects.map((project) => (
                <ProjectLink
                  key={project.slug}
                  project={project}
                  projectHref={projectHref}
                >
                  {project.name} <UiIcon name="arrowRight" size={15} />
                </ProjectLink>
              ))}
            </div>
          </div>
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
      ? skills
      : repositories;
  const results = items.filter((item) => {
    if (projects) return matchesProject(item, query);
    const extra = isSkills
      ? item.projects.map((project) => project.name).join(" ")
      : item.owner + "/" + item.repo;
    return matchesProject({ ...item, name: item.name + " " + extra }, query);
  });
  const noun = projects
    ? items.length === 1
      ? "project"
      : "projects"
    : isSkills
      ? "skill areas"
      : "repositories";
  const count =
    results.length === items.length
      ? items.length
      : results.length + " of " + items.length;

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
        <Skills results={results} projectHref={projectHref} />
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
