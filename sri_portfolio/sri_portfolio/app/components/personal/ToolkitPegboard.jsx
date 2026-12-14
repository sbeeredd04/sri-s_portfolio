"use client";
import { useRef, useState } from "react";
import { portfolioProjects } from "../../lib/portfolio-projects";
import {
  findSkills,
  skillProjectCount,
  toolGroups,
  usesTool,
} from "../../lib/skill-evidence.mjs";
import { logoCredit } from "../../lib/official-logos.mjs";
import SkillBrowser, { ToolMark } from "./SkillBrowser";
import UiIcon from "./UiIcon";

export { usesTool };

function ToolIndex({ groups }) {
  return (
    <section
      className="tool-index"
      aria-labelledby="tool-index-label"
      id="tool-index"
    >
      <h3 id="tool-index-label">Tools & practices</h3>
      <p>Follow a project count to see the work in the full index.</p>
      {groups.map((group) => (
        <section key={group.title}>
          <h4>{group.title}</h4>
          <ul>
            {group.items.map((item) => {
              const n = portfolioProjects.filter((project) =>
                usesTool(project, item),
              ).length;
              return (
                <li key={item}>
                  {n ? (
                    <a
                      href={`/rooms/work?tool=${encodeURIComponent(item)}#foundry-archive`}
                      data-sound="open"
                    >
                      <ToolMark name={item} /> {item}
                      <span>
                        {n}
                        <span className="sr-only">
                          {n === 1 ? " project" : " projects"}
                        </span>
                      </span>
                      <UiIcon size={13} />
                    </a>
                  ) : (
                    <span>
                      <ToolMark name={item} /> {item}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </section>
  );
}

export default function ToolkitPegboard() {
  const [query, setQuery] = useState("");
  const search = useRef(null);
  const areas = findSkills(query);
  const total = skillProjectCount(areas);
  const groups = toolGroups(query);
  return (
    <div className="pegboard">
      <div className="pegboard-intro">
        <h2>Skills in practice</h2>
        <label>
          <UiIcon name="search" size={20} />
          <input
            type="search"
            ref={search}
            placeholder="Skills or projects"
            aria-label="Search skills, tools or projects"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
      </div>
      <div className="pegboard-status">
        <span role="status">
          {query.trim()
            ? `${total} matching ${total === 1 ? "project" : "projects"}`
            : `${areas.length} skill areas`}
        </span>
        {groups.length > 0 && (
          <a href="#tool-index">
            Tools & practices <UiIcon name="chevronDown" size={14} />
          </a>
        )}
      </div>
      {areas.length > 0 && <SkillBrowser key={query.trim()} results={areas} />}
      {groups.length > 0 && <ToolIndex groups={groups} />}
      {!areas.length && !groups.length && (
        <div className="pegboard-empty">
          <p>No matches for “{query.trim()}”.</p>
          <button
            type="button"
            onClick={() => {
              setQuery("");
              search.current.focus();
            }}
          >
            Clear search
          </button>
        </div>
      )}
      <p className="peg-credit">{logoCredit}</p>
    </div>
  );
}
