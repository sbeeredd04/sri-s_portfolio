"use client";
import { replaceWorldHistory } from "../../lib/world-return.mjs";
import { recentProjects } from "../../json/personal";
import { settleWorkPosition } from "../../lib/work-position.mjs";
import UiIcon from "./UiIcon";
import FoundryDesk from "./FoundryDesk";
import WorkCaseFile from "./WorkCaseFile";
import WorkIndex from "./WorkIndex";
import WorkHistory from "./WorkHistory";
import WorkNav from "./WorkNav";
import WorkShelf from "./WorkShelf";
import WorkShowcase from "./WorkShowcase";
import useWorkMotion from "./useWorkMotion";
import { usesTool } from "./ToolkitPegboard";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  portfolioCollections as groups,
  portfolioProject,
  portfolioProjects,
} from "../../lib/portfolio-projects";
import {
  projectId,
  linkedProjectId,
  matchesProject,
  readWorkIndex,
  workIndexHref,
} from "../../lib/project-library.mjs";

const byId = Object.fromEntries(groups.map((g) => [g.id, g]));
const pad = (n) => String(n).padStart(2, "0");
const sections = [
  {
    id: "selected-work",
    label: "Selected work",
    count: byId.projects.items.length,
  },
  { id: "foundry-timeline", label: "Timeline" },
  {
    id: "shelf-mobile",
    label: "iPhone & iPad",
    count: byId.mobile.items.length,
  },
  {
    id: "shelf-hackathons",
    label: "Hackathons",
    count: byId.hackathons.items.length,
  },
  { id: "foundry-desk", label: "Try an idea" },
  {
    id: "foundry-archive",
    label: "The index",
    count: portfolioProjects.length,
  },
];

function yearOf(p) {
  const m = /\d{4}/.exec(p.year || "");
  return m ? +m[0] : null;
}

function SectionHead({ id, no, title, note }) {
  return (
    <div className="work-section-head" data-reveal="">
      <span className="work-section-no" aria-hidden="true">
        {no}
      </span>
      <h3 id={id}>{title}</h3>
      {note && <p>{note}</p>}
    </div>
  );
}

export default function ProjectLibrary({
  initialCollection = "all",
  onLocationChange,
  compact = false,
}) {
  const validCollection = groups.some((g) => g.id === initialCollection)
    ? initialCollection
    : "all";
  const [query, setQuery] = useState(""),
    [filter, setFilter] = useState(validCollection),
    [tool, setTool] = useState(null),
    [sort, setSort] = useState({ key: "collection", dir: 1 }),
    [openRow, setOpenRow] = useState(null),
    [openCase, setOpenCase] = useState(null),
    [requested, setRequested] = useState(null),
    [indexRevealed, setIndexRevealed] = useState(false);
  const library = useRef();
  const cancelPosition = useRef(null);
  useEffect(() => () => cancelPosition.current?.(), []);
  useWorkMotion(library);
  useEffect(() => {
    onLocationChange?.({ collection: filter, hash: window.location.hash });
  }, [filter, query, requested, openRow, openCase, onLocationChange]);
  function setAnchor(id) {
    const base = `${window.location.pathname}${window.location.search}`;
    replaceWorldHistory(window.history, id ? `${base}#project-${id}` : base);
  }
  function updateIndex(change) {
    const next = { query, filter, tool, ...change };
    setQuery(next.query);
    setFilter(next.filter);
    setTool(next.tool);
    setOpenRow(null);
    if (location.pathname === "/rooms/work") {
      replaceWorldHistory(history, workIndexHref(location.href, next));
    } else if (linkedProjectId(location.hash)) {
      setAnchor(null);
    }
  }
  function reveal(id) {
    const group = groups.find((g) => g.items.some((p) => projectId(p) === id));
    if (group?.id === "projects") setOpenCase(id);
    else {
      if (location.pathname === "/rooms/work") {
        const url = new URL(location.href);
        const active = readWorkIndex(url.searchParams, groups);
        const entry = portfolioProject(id);
        if (
          (active.filter !== "all" && active.filter !== group?.id) ||
          (active.tool && !usesTool(entry, active.tool)) ||
          !matchesProject(entry, active.query)
        ) {
          setQuery("");
          setTool(null);
          setFilter("all");
          for (const name of ["q", "tool", "collection"])
            url.searchParams.delete(name);
          replaceWorldHistory(history, url.pathname + url.search + url.hash);
        }
      } else {
        setQuery("");
        setTool(null);
        setFilter("all");
      }
      setOpenRow(id);
      setIndexRevealed(true);
    }
    setRequested(id);
  }
  function readFromShelf(id) {
    // Use the same fragment as the work index so these jumps are shareable
    // and Back returns to the shelf. Repeating a fragment fires no event.
    if (linkedProjectId(location.hash) === id) reveal(id);
    else location.hash = `project-${id}`;
  }
  useEffect(() => {
    function followLink() {
      const id = linkedProjectId(location.hash);
      if (portfolioProject(id)) reveal(id);
    }
    function restore() {
      if (location.pathname === "/rooms/work") {
        const { query, tool, filter } = readWorkIndex(
          new URLSearchParams(location.search),
          groups,
        );
        setQuery(query);
        setTool(tool);
        setFilter(filter);
        setOpenCase(null);
        setOpenRow(null);
        if (
          location.hash === "#foundry-archive" ||
          (!location.hash && (query || tool || filter !== "all"))
        ) {
          setRequested("archive");
        }
      } else if (!location.hash && validCollection !== "all") {
        setRequested("archive");
      }
      followLink();
    }
    restore();
    window.addEventListener("popstate", restore);
    window.addEventListener("hashchange", followLink);
    return () => {
      window.removeEventListener("popstate", restore);
      window.removeEventListener("hashchange", followLink);
    };
  }, []);
  useEffect(() => {
    if (!requested) return;
    cancelPosition.current?.();
    cancelPosition.current = null;
    const target = library.current.querySelector(
      requested === "archive" ? "#foundry-archive" : `#project-${requested}`,
    );
    if (!target) return;
    const pane = target
      .closest(".app-window")
      ?.querySelector(".window-content");
    if (pane) {
      pane.scrollTo({
        behavior: "instant",
        top:
          pane.scrollTop +
          target.getBoundingClientRect().top -
          pane.getBoundingClientRect().top -
          16,
      });
    } else {
      // Clear the sticky header and section rail; tables ignore scroll-margin.
      const place = () => {
        const header =
          document.querySelector(".story-nav") ||
          document.querySelector(".site-header");
        const rail = library.current?.querySelector(".work-nav");
        const railOffset =
          rail && getComputedStyle(rail).position === "sticky"
            ? rail.offsetHeight
            : 0;
        window.scrollTo({
          behavior: "instant",
          top:
            window.scrollY +
            target.getBoundingClientRect().top -
            (header?.offsetHeight || 0) -
            railOffset -
            20,
        });
      };
      place();
      cancelPosition.current = settleWorkPosition(
        library.current,
        target,
        place,
      );
    }
    target.focus({ preventScroll: true });
    setRequested(null);
  }, [requested, query, filter, indexRevealed, openCase]);

  const matchingGroups = useMemo(
    () =>
      groups.map((group) => ({
        ...group,
        items: group.items.filter(
          (p) => matchesProject(p, query) && (!tool || usesTool(p, tool)),
        ),
      })),
    [query, tool],
  );
  const rows = useMemo(() => {
    const list = matchingGroups
      .filter((g) => filter === "all" || filter === g.id)
      .flatMap((g) => g.items.map((p, i) => ({ p, g, order: i })));
    const groupIndex = (g) => matchingGroups.indexOf(g);
    const value = {
      collection: (r) => groupIndex(r.g) * 1000 + r.order,
      name: (r) => r.p.name.toLowerCase(),
      kind: (r) => (r.p.category || "").toLowerCase(),
      year: (r) => yearOf(r.p) ?? -Infinity,
    }[sort.key];
    return [...list].sort((a, b) => {
      const x = value(a),
        y = value(b);
      if (
        sort.key === "year" &&
        x !== y &&
        (x === -Infinity || y === -Infinity)
      )
        return x === -Infinity ? 1 : -1;
      if (x === y)
        return groupIndex(a.g) - groupIndex(b.g) || a.order - b.order;
      return (x > y ? 1 : -1) * (sort.key === "year" ? -sort.dir : sort.dir);
    });
  }, [filter, matchingGroups, sort]);
  const selected = byId.projects.items;
  const toggleRow = (id) => {
    const next = openRow === id ? null : id;
    setOpenRow(next);
    setAnchor(next);
  };
  const toggleCase = (id) => {
    const next = openCase === id ? null : id;
    setOpenCase(next);
    setAnchor(next);
  };
  const sortBy = (key) =>
    setSort((s) => ({ key, dir: s.key === key ? -s.dir : 1 }));
  const showIndex = !compact || indexRevealed;
  const stats = [
    [selected.length, "selected builds"],
    [byId.hackathons.items.length, "hackathon entries"],
    [byId.mobile.items.length, "iPhone & iPad"],
    [portfolioProjects.length, "entries in the index"],
  ];

  return (
    <div
      ref={library}
      className="project-library work-room"
      data-compact={compact || undefined}
    >
      <header className="foundry-heading">
        <div className="foundry-copy">
          <p className="eyebrow">THE FOUNDRY / SRI’S WORKING COLLECTION</p>
          <h2>
            Curiosity, <em>put to work.</em>
          </h2>
          {!compact && (
            <div className="foundry-aside">
              <p className="foundry-lede">
                I build tools for working with coding agents. Here’s how I check
                a fix, compare tools and trace a change through the code.
              </p>
              <p className="foundry-links">
                <a href="/resume">My résumé</a>
                <a
                  href="https://github.com/sbeeredd04?tab=repositories"
                  target="_blank"
                  rel="noreferrer"
                >
                  GitHub <UiIcon />
                </a>
              </p>
            </div>
          )}
        </div>
        {compact ? (
          <div className="story-byline">
            <p className="foundry-lede">
              I’m Sri Ujjwal Reddy. I build tools for working with coding
              agents, from a map of the code they edit to tests that check their
              fixes.
            </p>
            <p className="foundry-links">
              {recentProjects.map(({ id, name }) => (
                <a key={id} href={portfolioProject(id).href}>
                  {name} <UiIcon />
                </a>
              ))}
              <a href="/rooms/work">
                All {portfolioProjects.length} projects <UiIcon />
              </a>
            </p>
          </div>
        ) : (
          <>
            <div className="foundry-live">
              <WorkShowcase onRead={reveal} />
            </div>
            <dl className="foundry-stats">
              {stats.map(([n, label]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{pad(n)}</dd>
                </div>
              ))}
            </dl>
          </>
        )}
      </header>
      {!compact && <WorkNav items={sections} />}

      <section
        className="work-block work-cases"
        aria-labelledby="selected-work"
      >
        <SectionHead
          id="selected-work"
          no="01"
          title="Selected work"
          note={`${pad(selected.length)} builds, each with its story.`}
        />
        <div className="case-list">
          {selected.map((p, i) => (
            <WorkCaseFile
              key={p.id}
              p={p}
              index={i}
              open={openCase === p.id}
              onToggle={toggleCase}
            />
          ))}
        </div>
      </section>

      {!compact && (
        <>
          <section className="work-block" aria-labelledby="foundry-timeline">
            <SectionHead
              id="foundry-timeline"
              no="02"
              title="How I got here"
              note="Open a date to follow a project back to its code, demo or original pitch."
            />
            <WorkHistory />
          </section>
          <section className="work-block" aria-labelledby="shelf-mobile">
            <SectionHead
              id="shelf-mobile"
              no="03"
              title={byId.mobile.label}
              note="Aatram pairs focus sessions with daily check-ins. SimSim explores photo search on the device."
            />
            <WorkShelf group={byId.mobile} onRead={readFromShelf} />
          </section>
          <section className="work-block" aria-labelledby="shelf-hackathons">
            <SectionHead
              id="shelf-hackathons"
              no="04"
              title={byId.hackathons.label}
              note="Ideas I tested through hackathons, from Devils Invent to AZ Spark and Voxel51."
            />
            <WorkShelf group={byId.hackathons} onRead={readFromShelf} />
          </section>
          <section className="work-block" aria-labelledby="foundry-desk">
            <SectionHead
              id="foundry-desk"
              no="05"
              title="Try an idea"
              note="A small, illustrated walkthrough of how four of the builds work."
            />
            <FoundryDesk onRead={readFromShelf} />
          </section>
        </>
      )}

      {showIndex ? (
        <section
          className="work-block work-index"
          id="foundry-archive"
          tabIndex={-1}
          aria-labelledby="work-index-title"
        >
          <SectionHead
            id="work-index-title"
            no={compact ? "02" : "06"}
            title="The index"
            note="Everything in one sortable list: hackathons, iPhone apps, experiments and the beginnings that stayed with me."
          />
          <WorkIndex
            groups={matchingGroups}
            rows={rows}
            query={query}
            onQuery={(query) => updateIndex({ query })}
            filter={filter}
            onFilter={(filter) => updateIndex({ filter })}
            tool={tool}
            onClearTool={() => updateIndex({ tool: null })}
            sort={sort}
            onSort={sortBy}
            openRow={openRow}
            onToggle={toggleRow}
            onReset={() =>
              updateIndex({ query: "", tool: null, filter: "all" })
            }
          />
        </section>
      ) : (
        <a className="work-index-cta" href="/rooms/work#foundry-archive">
          <span>
            The full index: hackathons, iPhone apps, experiments and early
            builds
          </span>
          <span aria-hidden="true">→</span>
        </a>
      )}
    </div>
  );
}
