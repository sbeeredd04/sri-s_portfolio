"use client";

import { replaceWorldHistory } from "../../lib/world-return.mjs";
import { useEffect, useState } from "react";
import UiIcon from "./UiIcon";
import s from "./HarnessIndex.module.css";

// The three traces correspond to the same cases and examples as the Skills room.
const branches = [
  "M0 108 H18 C68 108 47 36 98 36 H118",
  "M0 108 H118",
  "M0 108 H18 C68 108 47 180 98 180 H118",
];

export default function HarnessIndex({ projects, pluginCount }) {
  const [selected, select] = useState(0);
  const project = projects[selected];
  useEffect(() => {
    function restore() {
      const saved = history.state?.harnessProject;
      select(
        Math.max(
          0,
          projects.findIndex(({ slug }) => slug === saved),
        ),
      );
    }
    restore();
    window.addEventListener("pageshow", restore);
    window.addEventListener("popstate", restore);
    return () => {
      window.removeEventListener("pageshow", restore);
      window.removeEventListener("popstate", restore);
    };
  }, [projects]);
  function choose(index) {
    select(index);
    replaceWorldHistory(history, location.href, {
      ...history.state,
      harnessProject: projects[index].slug,
    });
  }
  return (
    <div className={s.board}>
      <div
        className={s.wiring}
        role="group"
        aria-label="Select a harness project"
      >
        <svg
          viewBox="0 0 120 216"
          preserveAspectRatio="none"
          aria-hidden="true"
          fill="none"
        >
          {branches.map((d) => (
            <path key={d} d={d} />
          ))}
          <path
            className={s.signal}
            key={project.slug}
            d={branches[selected]}
            pathLength={1}
          />
        </svg>
        {projects.map(({ slug, name, harness }, i) => (
          <button
            key={slug}
            aria-pressed={i === selected}
            aria-controls="harness-example"
            onClick={() => choose(i)}
          >
            <span aria-hidden="true">0{i + 1}</span>
            <span>
              {name}
              <small>{harness.practice}</small>
            </span>
            <UiIcon name="arrowRight" />
          </button>
        ))}
      </div>
      <div
        id="harness-example"
        aria-live="polite"
        aria-atomic="true"
        className={s.example}
      >
        <div key={project.slug}>
          <h2>{project.name}</h2>
          <p>{project.harness.example}</p>
          <div className={s.actions}>
            <a href={project.href}>
              Read case study <UiIcon />
            </a>
            {project.slug === "software-factory" ? (
              <a href={project.href + "#factory-skills"}>
                {pluginCount} plugin skills <UiIcon />
              </a>
            ) : (
              <a href={project.url} target="_blank" rel="noopener noreferrer">
                Source on GitHub <UiIcon />
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
