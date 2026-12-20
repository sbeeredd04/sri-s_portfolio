"use client";
import { useEffect, useRef, useState } from "react";
import { portfolioProjects } from "../../lib/portfolio-projects";
import { matchesProject } from "../../lib/project-library.mjs";
import { projectSites } from "../../lib/project-sites.mjs";
import { websitePages } from "../../lib/website-pages.mjs";
import { readingSections } from "../../lib/world-story.mjs";
import { destinations, projectFromFoundry } from "../../lib/night-line.mjs";
import { islandViews } from "../../lib/line-islands.mjs";
import {
  presetWeather,
  weatherKinds,
  weatherLabel,
} from "../../lib/weather.mjs";
import TideMixer from "./TideMixer";
import NightFoundry from "./NightFoundry";
import NightPlaces from "./NightPlaces";
import UiIcon from "./UiIcon";
import s from "./NightStation.module.css";

const actions = [
  ["Projects", "foundry", "projects", "AI engineering, research and software"],
  ["Skills", "foundry", "skills", "Tools and examples"],
  ["GitHub", "foundry", "repos", "Source repositories"],
  ["Top-floor studio", "studio", null, "Three screens above the bay"],
  ["Walk the street", "walk", null, "Explore the promenade"],
  ["After hours", "after-hours", null, "Music and comfort shows"],
  ["Fieldnotes", "fieldnotes", null, "Writing"],
  ["Out there", "out-there", null, "Travel and photography"],
  [
    "Explore the islands",
    "world",
    null,
    islandViews.map((p) => p.label).join(", "),
  ],
  ["View & sound", "settings", null, "Light, weather, motion and volume"],
];
const links = [
  ...websitePages.map(({ id, label, href }) => {
    const room = readingSections.find((r) => r.id === id);
    return [room?.name ?? label, href, label, room?.caption ?? ""];
  }),
  ["GitHub profile", "https://github.com/sbeeredd04"],
];

function Directory({ search, visit, open, tide }) {
  const [query, setQuery] = useState("");
  const term = query.trim().toLowerCase();
  const matches = (row) => row.join(" ").toLowerCase().includes(term);
  const places = (
    tide
      ? [
          ...actions.slice(0, 3),
          [
            "Studio desk",
            "studio",
            null,
            "Open the screens overlooking the bay",
          ],
          [
            "Walk the islands",
            "walk",
            null,
            "Follow the footbridges between studios",
          ],
          ...actions.slice(5, 8),
          [
            "World map",
            "world",
            null,
            "Home, Foundry, After hours and Fieldnotes",
          ],
          actions.at(-1),
          ...(!search
            ? [["Search", "search", null, "Find a project, place or page"]]
            : []),
        ]
      : actions
  ).filter(matches);
  const pages = links.filter(matches);
  const projects = term
    ? portfolioProjects.filter((item) => matchesProject(item, term))
    : [];
  const sites = term
    ? projectSites.filter((site) =>
        matchesProject(
          {
            name: site.name + " " + site.domain,
            category: "Live website",
            description: site.hint,
          },
          term,
        ),
      )
    : [];
  const total = places.length + pages.length + projects.length + sites.length;
  return (
    <>
      {search && (
        <label className={s.find}>
          <UiIcon name="search" size={21} />
          <input
            autoFocus
            type="search"
            aria-label="Search the island"
            placeholder="Search projects, domains and places"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
      )}
      {term && (
        <p role="status" className={s.count}>
          {total === 1 ? "1 result" : (total || "No") + " results"}
        </p>
      )}
      <div className={s.directory}>
        {places.map(([title, id, tab, desc]) => (
          <button
            key={title}
            onClick={() =>
              tab || !["studio", "walk", "world"].includes(id)
                ? open(id, tab)
                : visit(id)
            }
          >
            <span>
              {title}
              <small>{desc}</small>
            </span>
            <UiIcon name="arrowRight" />
          </button>
        ))}
        {sites.map((site) => (
          <a
            key={site.href}
            href={site.href}
            target="_blank"
            rel="noopener noreferrer"
          >
            <span>
              {site.name} · Live site<small>{site.domain}</small>
            </span>
            <UiIcon />
          </a>
        ))}
        {projects.map((item) => (
          <a key={item.slug} href={item.href}>
            <span>
              {item.name}
              <small>{item.category}</small>
            </span>
            <UiIcon />
          </a>
        ))}
      </div>
      <nav className={s.pageLinks} aria-label="Read directly">
        {pages.map(([name, href]) => (
          <a key={href} href={href}>
            {name}
            <UiIcon size={14} />
          </a>
        ))}
      </nav>
    </>
  );
}

function Settings({
  audio,
  light,
  setLight,
  weather,
  preview,
  setPreview,
  paused,
  setPaused,
  sample,
  economy,
  setGraphics,
  tide,
  scene,
}) {
  const controls = (
    <div className={s.controls}>
      <fieldset>
        <legend>San Francisco light</legend>
        <div>
          {["live", "day", "dusk", "night"].map((mode) => (
            <button
              key={mode}
              aria-pressed={light === mode}
              onClick={() => setLight(mode)}
            >
              {mode}
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset className={s.weather}>
        <legend>Bay weather</legend>
        <select
          aria-label="Bay weather"
          value={preview?.kind || "live"}
          onChange={(event) =>
            setPreview(
              event.target.value === "live"
                ? null
                : presetWeather(event.target.value),
            )
          }
        >
          <option value="live">Live in San Francisco</option>
          {weatherKinds.map((kind) => (
            <option key={kind} value={kind}>
              {presetWeather(kind).label} preview
            </option>
          ))}
        </select>
        <p role="status">
          {preview ? "Preview" : weatherLabel(weather)}
          {weather && weather.source !== "fallback" && (
            <> · Wind {Math.round(weather.wind * 3.6)} km/h</>
          )}
          {weather?.source === "live" && (
            <>
              {" "}
              ·{" "}
              <a
                href="https://open-meteo.com/"
                target="_blank"
                rel="noreferrer"
              >
                Open-Meteo
              </a>
            </>
          )}
        </p>
      </fieldset>
      {tide && setGraphics && (
        <fieldset className={s.weather}>
          <legend>Graphics</legend>
          <div>
            <button
              type="button"
              aria-pressed={!economy}
              onClick={() => setGraphics(false)}
            >
              Auto
            </button>
            <button
              type="button"
              aria-pressed={economy}
              onClick={() => setGraphics(true)}
            >
              Power saver
            </button>
          </div>
          <p role="status">
            {economy
              ? "Limits resolution and refreshes reflections less often to save power."
              : "Adjusts detail as you move. The scene rests while you read."}
          </p>
        </fieldset>
      )}
      <button onClick={() => setPaused(!paused)}>
        <UiIcon name={paused ? "play" : "pause"} />
        {tide
          ? paused
            ? "Resume world"
            : "Pause world"
          : paused
            ? "Resume motion"
            : "Pause motion"}
      </button>
      {!tide && (
        <>
          <button
            onClick={audio.toggle}
            aria-pressed={audio.enabled}
            data-quiet
          >
            <UiIcon name={audio.enabled ? "sound" : "muted"} />
            {audio.enabled ? "Mute this world" : "Listen to this world"}
          </button>
          {audio.error && (
            <p role="status">Sound is unavailable. Tap to retry.</p>
          )}
          {[
            ["volume", "Master volume"],
            ["environmentLevel", "Environment"],
            ["musicLevel", "Music", "music"],
            ["effectsLevel", "Interaction sounds", "effects"],
          ].map(([id, title, gate]) => {
            const value =
              gate && !audio.preferences[gate]
                ? 0
                : Math.round(100 * audio.preferences[id]);
            return (
              <label key={id}>
                {title}
                <output>{value}%</output>
                <input
                  aria-label={title}
                  type="range"
                  min="0"
                  max="100"
                  value={value}
                  onChange={(e) => {
                    const level = Number(e.target.value) / 100;
                    if (gate && level > 0 && !audio.preferences[gate])
                      audio.setPreference(gate, true);
                    audio.setPreference(id, level);
                  }}
                />
              </label>
            );
          })}
        </>
      )}
      {sample && (
        <details>
          <summary>3D performance</summary>
          <p>
            Last {sample.view} sample · {sample.fps} fps ·{" "}
            {sample.dpr.toFixed(2)}× pixel ratio
            <br />
            {sample.idleFps && (
              <>
                Idle animation target {sample.idleFps} fps
                <br />
              </>
            )}
            {sample.draws} draw calls ·{" "}
            {sample.triangles.toLocaleString("en-US")} triangles across all
            passes
          </p>
          {sample.motion && (
            <p>
              Last {sample.motion.seconds} s in motion · {sample.motion.fps} fps
              <br />
              Frame time · 95th {frameTime(sample.motion.p95)} · 99th{" "}
              {frameTime(sample.motion.p99)}
            </p>
          )}
        </details>
      )}
      {tide ? (
        <details>
          <summary>Explore controls</summary>
          <p>
            Drag to look around. Walk with WASD, the movement stick or a tap. In
            third person, hold A or D to keep turning. Use the left and right
            arrows to step sideways. To run, hold Shift or drag the stick past
            the ring and hold it there. Pinch, scroll or use + and − to zoom.
            Press R to reset the camera, E to inspect, Escape to return and P to
            pause.
          </p>
        </details>
      ) : (
        <p>
          Drag to look around. Walk with WASD, the movement stick or a tap on
          the pavement. Hold Shift to run. At a door, press E to enter. Select
          the cable car for a ride. Escape returns to the previous view.
        </p>
      )}
    </div>
  );
  return tide ? (
    <TideMixer {...{ audio, scene, paused, setPaused }}>{controls}</TideMixer>
  ) : (
    controls
  );
}
export default function NightPanel({
  route,
  close,
  open,
  visit,
  standalone,
  settings,
}) {
  const ref = useRef(null);
  const { panel, tab } = route;
  const name =
    destinations.find((x) => x.id === panel)?.label ||
    { settings: "View & sound", index: "Index", search: "Search" }[panel];
  const extra = ["settings", "index", "search"].includes(panel);
  const scene =
    panel === "settings" && settings?.tide ? settings.scene.id : undefined;
  const area = {
    "bay-home": "Home",
    "bay-foundry": "Foundry",
    "bay-after-hours": "After hours",
    "bay-cinema": "After hours",
    "bay-fieldnotes": "Fieldnotes",
    "bay-map": "World map",
  }[scene];
  useEffect(() => {
    const dialog = ref.current;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialog.showModal();
    dialog.scrollTop = 0;
    if (panel === "search") dialog.querySelector("input")?.focus();
    return () => {
      dialog.close();
      document.body.style.overflow = previous;
    };
  }, [panel]);
  return (
    <dialog
      className={s.panel}
      ref={ref}
      aria-label={name}
      data-kind={panel}
      data-scene={scene}
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target !== ref.current) return;
        const rect = e.target.getBoundingClientRect();
        if (
          e.clientX < rect.left ||
          e.clientX > rect.right ||
          e.clientY < rect.top ||
          e.clientY > rect.bottom
        )
          close();
      }}
    >
      {extra ? (
        <section className={s.simple}>
          <header>
            {area ? (
              <div key={area} className={s.areaHeading}>
                <span>{area}</span>
                <h2>{name}</h2>
              </div>
            ) : (
              <h2>{name}</h2>
            )}
            <button aria-label="Close" onClick={close}>
              <UiIcon name="close" size={21} />
            </button>
          </header>
          {panel === "settings" ? (
            <Settings {...settings} />
          ) : (
            <Directory
              tide={settings.tide}
              search={panel === "search"}
              open={open}
              visit={visit}
            />
          )}
        </section>
      ) : panel === "foundry" ? (
        <NightFoundry
          projectHref={(project) =>
            projectFromFoundry(project.href, route, standalone)
          }
          section={tab}
          onSection={(t) => open("foundry", t, true)}
          onClose={close}
        />
      ) : (
        <NightPlaces place={panel} onClose={close} />
      )}
    </dialog>
  );
}

function frameTime(ms) {
  return ms > 1000 ? "over 1 s" : ms + " ms";
}
