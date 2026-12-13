import { useState, useRef, useLayoutEffect } from "react";
import { exhibitTitles } from "./TideNotes";
import { places } from "../../lib/tide-waypoints.mjs";
import { islands } from "../../lib/tide-survey.mjs";
import MatrixText from "./MatrixText";
import UiIcon from "./UiIcon";
import a from "./TideAtlas.module.css";
import shelfStyle from "./TideShelf.module.css";
import hud from "./TideStation.module.css";

const simplify = (value) =>
  value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
const index = places.map((p) => ({
  place: p,
  terms: simplify([p.body, p.title, p.label, p.building].join(" ")),
  titles: exhibitTitles(p).map((title) => ({ title, term: simplify(title) })),
}));

export function Marks({ ctl, choose, place }) {
  const layer = useRef(null);
  useLayoutEffect(() => {
    // The card reflows with the current stop, typeface and note visibility.
    // Measure outside of the camera loop, in CSS pixels relative to the stage.
    const root = layer.current;
    const controls = root.parentElement.querySelectorAll(
      [
        hud.bar,
        shelfStyle.shelf,
        hud.tools,
        hud.tour,
        hud.notes,
        hud.dock,
        hud.actions,
        hud.walk + " button",
      ]
        .map((name) => "." + name)
        .join(","),
    );
    const update = () => {
      const origin = root.getBoundingClientRect();
      ctl.marks.obstacles = Array.from(controls, (el) => {
        const rect = el.getBoundingClientRect();
        if (!rect.width || !rect.height) return null;
        return {
          left: rect.left - origin.left,
          right: rect.right - origin.left,
          top: rect.top - origin.top,
          bottom: rect.bottom - origin.top,
        };
      }).filter(Boolean);
    };
    const observer = new ResizeObserver(update);
    observer.observe(root);
    controls.forEach((el) => observer.observe(el));
    update();
    return () => {
      observer.disconnect();
      delete ctl.marks.obstacles;
    };
  }, [ctl, place]);
  return (
    <div
      ref={layer}
      className={a.marks}
      aria-label="Visible landmarks"
      role="group"
    >
      {places
        .filter((s) => s.place === place)
        .map((s) => (
          <button
            key={s.key}
            title={s.body}
            hidden
            ref={(el) => {
              ctl.marks[s.key] = el;
            }}
            onClick={() => choose(s)}
          >
            <i aria-hidden="true" />
            <span>
              {s.building === "Foundry" ? (
                <MatrixText text={s.building} />
              ) : (
                s.building
              )}
            </span>
            <span>{s.title}</span>
            <small />
          </button>
        ))}
    </div>
  );
}

export function Atlas({ current, seen, close, walk, visit }) {
  const dialog = useRef(null),
    [query, search] = useState(""),
    [section, setSection] = useState(current.place);
  useLayoutEffect(() => {
    const el = dialog.current;
    el.showModal();
    return () => el.close();
  }, []);
  const term = simplify(query);
  const results = index.flatMap(({ place: p, titles, terms }) => {
    if (!term) return p.place === section ? [p] : [];
    const choice = titles.findIndex((item) => item.term.includes(term));
    if (choice >= 0) return [{ ...p, choice, body: titles[choice].title }];
    return terms.includes(term) ? [p] : [];
  });
  return (
    <dialog
      ref={dialog}
      className={a.atlas}
      aria-labelledby="places-title"
      onCancel={close}
      onClick={(e) => {
        if (e.target === dialog.current) close();
      }}
    >
      <section>
        <header>
          <div>
            <h2 id="places-title">Places</h2>
            <p>
              {seen.size} of {places.length} visited
            </p>
          </div>
          <button onClick={close} aria-label="Close places">
            <UiIcon name="close" size={20} />
          </button>
        </header>
        <label>
          <UiIcon name="search" size={18} />
          <input
            type="search"
            value={query}
            placeholder="Search places, projects or music"
            aria-label="Search places"
            onChange={(e) => search(e.target.value)}
            onKeyDown={(e) => {
              if (
                e.key === "Enter" &&
                !e.nativeEvent.isComposing &&
                results.length === 1
              ) {
                e.preventDefault();
                visit(results[0]);
              }
            }}
          />
        </label>
        <nav aria-label="Neighborhoods">
          {islands.map((i) => (
            <button
              key={i.id}
              aria-pressed={!term && section === i.id}
              onClick={() => {
                search("");
                setSection(i.id);
              }}
            >
              {i.label}
            </button>
          ))}
        </nav>
        <ul key={term || section}>
          {results.map((p) => {
            const here =
              p.choice === undefined &&
              current.mode === "desk" &&
              p.place === current.place &&
              (current.stop || "desk") === p.id;
            return (
              <li key={p.key} data-current={here}>
                <div>
                  <strong>{p.title}</strong>
                  {seen.has(p.key) && (
                    <small>{here ? "Here" : "Visited"}</small>
                  )}
                  <p>
                    {term && p.label + " · "}
                    {p.body}
                  </p>
                </div>
                {!here && (
                  <button
                    onClick={() => walk(p)}
                    aria-label={"Walk to " + p.title}
                  >
                    Walk
                  </button>
                )}
                <button
                  onClick={() => (here ? close() : visit(p))}
                  aria-label={(here ? "Return to " : "Open ") + p.title}
                >
                  {here ? "Return" : "Open"} <UiIcon size={13} />
                </button>
              </li>
            );
          })}
          {!results.length && (
            <li>No places found. Try “projects” or “music”.</li>
          )}
        </ul>
      </section>
    </dialog>
  );
}
