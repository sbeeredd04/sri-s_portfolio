"use client";

import { useId, useState } from "react";
import { toolkitLogos, wideLogos } from "../../lib/official-logos.mjs";
import { portfolioRepositories } from "../../lib/portfolio-projects";
import { areaFilters, usesTool } from "../../lib/skill-evidence.mjs";
import { factorySkills } from "../../projects/[slug]/factory-skills.mjs";
import ProjectSiteLink from "./ProjectSiteLink";
import UiIcon from "./UiIcon";
import s from "./SkillBrowser.module.css";

export function ToolMark({ name }) {
  const src = toolkitLogos[name];
  if (!src) return null;
  return [src].flat().map((url) => (
    <span
      key={url}
      className={s.logo}
      data-wide={wideLogos.has(name) || undefined}
    >
      <img
        src={url}
        alt=""
        width={wideLogos.has(name) ? 58 : 20}
        height="20"
        loading="lazy"
      />
    </span>
  ));
}

const icons = {
  harness: "M3 4h7v6H3zM6.5 10v6a2 2 0 0 0 2 2H12M15 5h6M15 9h4M13 16l3 3 5-6",
  agents:
    "M3 12a2 2 0 1 0 4 0 2 2 0 1 0-4 0m4 0c7 0 3-8 10-8m0 0a2 2 0 1 0 4 0 2 2 0 1 0-4 0M7 12c7 0 3 8 10 8m0 0a2 2 0 1 0 4 0 2 2 0 1 0-4 0",
  vision:
    "M3 8V3h5m8 0h5v5m0 8v5h-5m-8 0H3v-5M7 12a5 5 0 1 0 10 0 5 5 0 1 0-10 0M12 11v2",
  interfaces: "M12 2 3 7v10l9 5 9-5V7zM3 7l9 5 9-5M12 12v10M7 5l9 5",
  tools: "M3 5h18v14H3zM6 9l3 3-3 3m6 0h5",
  search: "M3 10a7 7 0 1 0 14 0 7 7 0 1 0-14 0m12 5 6 6M7 11V9m3 4V7m3 4V9",
};
function SubjectIcon({ id }) {
  return (
    <svg
      width="23"
      height="23"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={icons[id]} />
    </svg>
  );
}

const workflow = factorySkills.filter(
  ({ plugin, name }) =>
    plugin === "factory" && ["intake", "loop", "improve"].includes(name),
);

function Example({ project, projectHref, tool }) {
  const href = projectHref ? projectHref(project) : project.href;
  const source = portfolioRepositories.find(
    (repo) => repo.slug === project.slug,
  );
  return (
    <li>
      {project.harness && (
        <span className={s.practice}>{project.harness.practice}</span>
      )}
      <div className={s.line}>
        <a href={href} data-sound="open" className={s.case}>
          {project.name} <UiIcon name="arrowRight" />
        </a>
        {source && (
          <a
            className={s.source}
            href={source.url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Source for ${project.name} on GitHub in a new tab`}
          >
            Source <UiIcon size={14} />
          </a>
        )}
      </div>
      <p>{project.harness?.example ?? project.description}</p>
      <div className={s.meta}>
        <ProjectSiteLink project={project} className={s.site} />
        {project.stack && (
          <ul className={s.tech} aria-label={project.name + " technologies"}>
            {project.stack.map((name) => (
              <li
                key={name}
                data-match={
                  (tool && usesTool({ stack: [name] }, tool)) || undefined
                }
              >
                <ToolMark name={name} />
                {name}
              </li>
            ))}
          </ul>
        )}
      </div>
      {project.slug === "software-factory" && (
        <>
          <a
            href={href + "#factory-skills"}
            data-sound="open"
            className={s.factoryLink}
          >
            <code>/factory:start</code>
            <span>Explore {factorySkills.length} plugin skills</span>
            <UiIcon name="arrowRight" />
          </a>
          <ol
            className={s.commands}
            aria-label="Three steps in my Factory workflow"
          >
            {workflow.map(({ href, name, description, plugin }) => (
              <li key={name}>
                <a href={href} target="_blank" rel="noopener noreferrer">
                  <code>
                    /{plugin}:{name}
                  </code>
                  <span>{description}</span>
                  <UiIcon size={14} />
                </a>
              </li>
            ))}
          </ol>
        </>
      )}
    </li>
  );
}

export default function SkillBrowser({ results, projectHref }) {
  const [selected, select] = useState(results[0].id);
  const [tool, setTool] = useState("");
  const area = results.find((item) => item.id === selected) || results[0];
  const options = areaFilters(area.projects);
  const projects = tool
    ? area.projects.filter((p) => usesTool(p, tool))
    : area.projects;
  const panel = useId();
  function choose(id) {
    select(id);
    setTool("");
  }

  return (
    <div className={s.browser}>
      <div className={s.layout}>
        <div role="group" aria-label="Skill area" className={s.areas}>
          {results.map(({ id, name, projects }) => (
            <button
              type="button"
              aria-pressed={area.id === id}
              aria-controls={panel}
              key={id}
              onClick={() => choose(id)}
              data-sound="open"
            >
              <SubjectIcon id={id} />
              {name}
              <span className={s.total}>
                {projects.length}
                <span className="sr-only">
                  {projects.length === 1 ? " project" : " projects"}
                </span>
              </span>
            </button>
          ))}
        </div>
        <label className={s.compact}>
          <SubjectIcon id={area.id} />
          <select
            value={area.id}
            onChange={(e) => choose(e.target.value)}
            aria-label="Skill area"
            aria-controls={panel}
          >
            {results.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
          <UiIcon name="chevronDown" />
        </label>
        <section className={s.panel} id={panel} aria-label={area.name}>
          <p className={s.about}>{area.description}</p>
          {area.projects.length > 1 && options.length > 0 && (
            <div
              className={s.filters}
              role="group"
              aria-label="Filter projects by tool"
            >
              <button
                type="button"
                data-sound="open"
                aria-pressed={!tool}
                onClick={() => setTool("")}
              >
                All
              </button>
              {options.map((label) => (
                <button
                  key={label}
                  type="button"
                  data-sound="open"
                  aria-pressed={tool === label}
                  onClick={() => setTool(tool === label ? "" : label)}
                >
                  <ToolMark name={label} />
                  {label}
                </button>
              ))}
            </div>
          )}
          <div className={s.count} role="status" aria-atomic="true">
            <span className="sr-only">{area.name}. </span>
            {projects.length} {projects.length === 1 ? "project" : "projects"}
            {tool && " using " + tool}
          </div>
          <ul className={s.samples} key={area.id + tool}>
            {projects.map((project) => (
              <Example key={project.slug} {...{ project, projectHref, tool }} />
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
