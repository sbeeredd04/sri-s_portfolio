"use client";

import { islands } from "../../lib/tide-survey.mjs";
import { tideAddress } from "../../lib/tide-route.mjs";
import { decodedGlyph, glyphStart } from "../../lib/biome-morph.mjs";
import PersonalSignature from "./PersonalSignature";
import UiIcon from "./UiIcon";
import s from "./TideChapters.module.css";

const sections = {
  home: {
    label: "Harness engineering",
    title: "Sri Ujjwal Reddy",
    body: "I’m a Founding Engineer at Offseason. I build AI agents that pause for approval, resume with context and verify the result.",
    walk: "Take the guided tour",
  },
  foundry: {
    label: "Software factory",
    title: "Foundry",
    body: "I built GitCue to draft commit messages. Can trim() really improve search ranking?",
    walk: "Explore the Foundry",
    links: [
      ["Projects", "foundry", "projects"],
      ["Skills", "foundry", "skills"],
      ["GitHub", "foundry", "repos"],
      ["All work", "#work"],
    ],
  },
  "after-hours": {
    label: "Music & film",
    title: "After hours",
    body: "A song I made, the shows I keep coming back to, and a sketch from the trail.",
    walk: "Explore the cinema and stage",
    links: [
      ["Listen", "after-hours"],
      ["Comfort shows", "/rooms/music?collection=shows"],
      ["Illustrated field study", "out-there"],
      ["About me", "/rooms/about"],
    ],
  },
  fieldnotes: {
    label: "Writing & research",
    title: "Fieldnotes",
    body: "Notes on building AI systems, experiments in software, and the people I’ve learned from.",
    walk: "Explore the reading room",
    links: [
      ["Proof of a fix", "/fieldnotes/proof-of-a-fix"],
      ["Writing", "/rooms/writing"],
      ["Posts", "/rooms/socials"],
      ["My story", "/story"],
    ],
  },
};

export function Signature({ loading }) {
  return (
    <span className={s.mark} data-loading={loading} aria-hidden="true">
      <PersonalSignature />
    </span>
  );
}

// The four little elevations form the chapter index. From left to right,
// a wing roof, sawtooth workshop, record pavilion and an open book.
const elevations = {
  home: [
    "M3 43 Q14 39 21 40 L26 34 H60 L69 38 L75 39 M11 46 H60 M19 49 H43 M31 34 V22 M37 34 V23 M43 34 V22 M49 34 V21 M55 34 V17 M61 34 V14",
    "M16 18 Q40 25 55 13 Q62 8 74 9 Q57 16 44 24 L34 26 Q23 24 16 18 Z M22 21 Q29 25 29 34 M53 19 Q47 26 48 34 M27 31 H62",
    "M5 38 L9 29 L3 28 L9 24 L6 23 L13 19 L20 23 L17 25 L24 28 L19 29 L22 32 L14 31 L15 39 M12 24 L12 38 M37 17 A9 9 0 0 1 55 12",
  ],
  foundry: [
    "M4 42 L13 38 H67 L75 42 M17 45 H72 M23 48 H47 M15 37 V24 L32 15 V24 L48 15 V24 L65 15 V37 Z M15 27 H65",
    "M20 37 V31 H25 V37 M32 37 V31 H37 V37 M48 37 V31 H54 V37 M56 37 V31 H61 V37 M18 22 V10 H22 V20 M25 18 V6 H29 V15",
    "M36 19 H43 M50 22 H59 M14 6 Q10 1 6 6 M34 8 Q38 4 44 7 M43 9 L51 9",
  ],
  "after-hours": [
    "M3 42 Q21 40 31 42 T74 41 M18 46 H58 M30 49 H43 M12 38 V26 Q12 7 39 7 Q66 7 66 26 V38 Z M17 38 V28 Q17 12 39 12 Q61 12 61 28 V38",
    "M22 28 H57 L60 33 H19 Z M24 28 C23 10 55 10 55 28 M28 28 C28 14 51 14 51 28 M32 28 C32 20 47 20 47 28 M38 28 V26 H41 V28",
    "M24 34 V38 M29 34 V38 M49 34 V38 M54 34 V38 M6 25 L12 26 M66 26 L73 25 M67 13 L72 10 M8 9 L13 14",
  ],
  fieldnotes: [
    "M4 41 Q20 37 36 42 Q47 37 71 41 M13 45 H61 M31 48 H52 M9 17 Q23 13 39 22 Q54 13 68 17 L66 35 Q49 32 39 39 Q25 33 12 35 Z",
    "M39 22 V39 M12 16 L14 12 Q27 12 39 22 Q49 12 64 12 L66 16 M15 21 Q26 19 34 25 M16 25 Q25 23 34 29 M16 29 Q22 27 29 31 M44 25 Q54 20 62 21 M44 29 Q52 25 60 25",
    "M40 21 Q46 8 55 4 Q54 12 47 15 M38 20 Q38 8 31 4 Q30 12 34 14",
  ],
};

// Exactly three equal-length legs. The same scroll coordinate drives the
// camera and the round nib, including during a jump across several chapters.
const route = "M45 72 C85 72 95 54 135 54 S185 72 225 72 S275 54 315 54";

// A resize preserves manual scroll progress, which can interrupt a smooth
// anchor jump halfway there. Keep its destination until arrival or new input.
function followChapter(event) {
  if (
    event.defaultPrevented ||
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey
  )
    return;
  const { hash } = event.currentTarget;
  const chapter = document.getElementById(hash.slice(1));
  if (!chapter || Math.abs(chapter.getBoundingClientRect().top) < 1) return;

  const { offsetHeight, offsetWidth } = chapter;
  const input = new AbortController();
  const observer = new ResizeObserver(() => {
    if (
      chapter.offsetHeight === offsetHeight &&
      chapter.offsetWidth === offsetWidth
    )
      return;
    release();
    if (chapter.isConnected && location.hash === hash)
      chapter.scrollIntoView({ block: "start", behavior: "instant" });
  });
  const timeout = setTimeout(release, 1500);
  function release() {
    clearTimeout(timeout);
    observer.disconnect();
    input.abort();
  }
  observer.observe(chapter, { box: "border-box" });
  for (const name of ["wheel", "pointerdown", "keydown", "pagehide"])
    window.addEventListener(name, release, {
      passive: true,
      signal: input.signal,
    });
  window.addEventListener(
    "scrollend",
    () => {
      if (Math.abs(chapter.getBoundingClientRect().top) < 1) release();
    },
    { signal: input.signal },
  );
}

function Itinerary({ place }) {
  return (
    <nav
      className={s.itinerary}
      aria-label="Chapters"
      style={{ "--stop": islands.findIndex(({ id }) => id === place) }}
    >
      <div className={s.chart}>
        <svg
          className={s.route}
          viewBox="0 0 360 90"
          preserveAspectRatio="none"
          fill="none"
          stroke="currentColor"
          aria-hidden="true"
        >
          <path d={route} strokeDasharray="1 4" />
          <path className={s.trace} d={route} pathLength="3" />
          {islands.map(({ id }, i) => (
            <circle
              key={id}
              cx={45 + i * 90}
              cy={i % 2 ? 54 : 72}
              r="3.45"
              fill="var(--paper)"
            />
          ))}
          <path className={s.nib} d={route} pathLength="3" />
        </svg>
        {islands.map(({ id, label }) => (
          <a
            key={id}
            className={s.stop}
            data-island={id}
            href={"#" + id}
            onClick={followChapter}
            data-sound="travel"
            aria-current={place === id ? "location" : undefined}
          >
            <svg
              viewBox="0 0 78 51"
              aria-hidden="true"
              fill="none"
              stroke="currentColor"
            >
              {elevations[id].map((d, j) => (
                <path key={j} d={d} pathLength="1" />
              ))}
            </svg>
            <span>{label}</span>
          </a>
        ))}
      </div>
    </nav>
  );
}

// Three small prints sit in the negative space of the display type. Each
// one opens the project, recording or writing that inspired it.
function ChapterPrint({ id }) {
  if (id === "home")
    return (
      <a
        className={s.postmark}
        href="/story#harness-engineering"
        aria-label="My story in San Francisco and how I got into harness engineering"
        title="Read my story"
        data-sound="open"
      >
        <svg
          viewBox="0 0 100 100"
          fill="none"
          stroke="currentColor"
          aria-hidden="true"
        >
          <circle cx="50" cy="50" r="48" strokeWidth="1.8" />
          <circle cx="50" cy="50" r="33" />
          <g fill="currentColor" stroke="none">
            <path id="sf-edition" fill="none" d="M11 50a39 39 0 0 1 78 0" />
            <path id="sf-origin" fill="none" d="M6 50a44 44 0 0 0 88 0" />
            <text textAnchor="middle">
              <textPath href="#sf-edition" startOffset="50%">
                SAN FRANCISCO
              </textPath>
            </text>
            <text textAnchor="middle">
              <textPath href="#sf-origin" startOffset="50%">
                MY STORY
              </textPath>
            </text>
            <circle cx="10" cy="54" r="2.2" />
            <circle cx="90" cy="54" r="2.2" />
          </g>
          <g strokeWidth="2">
            <path d="M19 56h62M34 63V35h5v28m22 0V35h5v28M18 53q11-3 18-17 14 26 28 0 6 14 18 17M46 47v9m8-9v9" />
            <path d="M28 65q5-3 11 0t11 0 11 0 11 0m-35 5q5-3 11 0t11 0" />
          </g>
          <circle cx="50" cy="33" r="5.6" fill="currentColor" />
        </svg>
      </a>
    );
  if (id === "after-hours")
    return (
      <a
        className={s.record}
        href="/rooms/music"
        aria-label="Listen to my song"
        title="Listen to my song"
        data-sound="open"
      >
        <svg viewBox="0 0 100 100" fill="none" aria-hidden="true">
          <circle cx="50" cy="50" r="48" fill="#321e27" />
          <g stroke="#f6c8b6" strokeWidth=".6" opacity=".37">
            {[25, 28, 30, 33, 36, 39, 41, 43, 45].map((r) => (
              <circle key={r} cx="50" cy="50" r={r} />
            ))}
          </g>
          <path
            fill="#fcd9ba"
            opacity=".21"
            d="m50 50 2-46 18 5zm0 0-2 46-18-5z"
          />
          <circle cx="50" cy="50" r="20" fill="#d4513c" />
          <path
            stroke="#f7dcc7"
            strokeWidth="2"
            d="M38 42q11-14 24 0M43 61h14m-11 3h8"
          />
          <circle cx="50" cy="50" r="3" fill="var(--paper)" />
        </svg>
      </a>
    );
  if (id === "fieldnotes")
    return (
      <a
        className={s.journal}
        href="/rooms/writing"
        aria-label="Open my writing room"
        title="Open my writing room"
        data-sound="open"
      >
        <svg
          viewBox="0 0 100 100"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path fill="#9fb198" d="M18 16h52q7 0 7 7v66H21q-7 0-7-7V21Z" />
          <path fill="#fff3df" d="M22 11h47q5 0 5 6v66H18V15Z" />
          <path d="M27 14v68M35 28h30M35 38h19M35 56h27M35 66h25M12 23h9M12 36h9M12 49h9M12 62h9M12 75h9" />
          <path fill="#d5a859" d="M86 23l7 3-18 47-7 7 1-10Z" />
          <path d="M68 70l7 3M84 29l6 3" />
        </svg>
      </a>
    );
  return null;
}

function Title({ id, title }) {
  const Heading = id === "home" ? "h1" : "h2";
  const lines = id === "home" ? ["Sri Ujjwal", "Reddy"] : title.split(" ");
  return (
    <Heading aria-label={title}>
      {lines.map((word, k) => (
        <span key={word} className={s.word} aria-hidden="true">
          {k > 0 && " "}
          {Array.from(word, (glyph, j) => {
            const delay = glyphStart(j, word.length);
            return (
              <span
                key={j}
                className={s.glyph}
                style={{ "--delay": Math.round(delay * 0.61 + 182 * k) + "ms" }}
                data-code={
                  id === "foundry"
                    ? decodedGlyph(glyph, j, word.length, delay, "projects")
                    : undefined
                }
              >
                {glyph === " " ? "\u00a0" : glyph}
              </span>
            );
          })}
        </span>
      ))}
      {id === "home" && (
        <svg className={s.underline} viewBox="0 0 250 22" aria-hidden="true">
          <path
            d="M3 17C58 8 176 1 223 6 Q262 9 229 12 L164 15"
            pathLength="1"
          />
        </svg>
      )}
    </Heading>
  );
}

export default function Chapters({ open, place, viewHref = tideAddress }) {
  return (
    <div className={s.pages} data-place={place}>
      <Itinerary place={place} />
      <div className={s.story}>
        {islands.map(({ id, label }, i) => {
          const section = sections[id];
          return (
            <section
              key={id}
              id={id}
              className={s.page}
              data-island={id}
              data-current={id === place}
              aria-label={label}
              style={{ "--ordinal": i }}
              onFocus={(event) => {
                if (event.target.matches(":focus-visible") && id !== place)
                  event.currentTarget.scrollIntoView({
                    block: "start",
                    behavior: "instant",
                  });
              }}
            >
              <div className={s.copy}>
                <div className={s.index}>
                  <span>0{i + 1}</span>
                  <i aria-hidden="true" />
                  {section.label}
                </div>
                <div className={s.display}>
                  <Title id={id} title={section.title} />
                  <ChapterPrint id={id} />
                </div>
                <p>
                  {section.body}
                  {id === "foundry" && (
                    <>
                      {" "}
                      <a
                        className={s.review}
                        href={viewHref({
                          place: id,
                          mode: "desk",
                          stop: "workshop",
                        })}
                        data-sound="travel"
                      >
                        Review a draft <UiIcon size={15} />
                      </a>
                    </>
                  )}
                </p>
                {id === "foundry" && (
                  <div
                    role="group"
                    className={s.diff}
                    aria-label="GitCue example change"
                  >
                    <code>− query.toLowerCase()</code>
                    <code>
                      + query.<mark>trim()</mark>.toLowerCase()
                    </code>
                  </div>
                )}
                {id === "home" && (
                  <a
                    className={s.project}
                    href="/projects/software-factory"
                    data-sound="open"
                  >
                    <svg
                      className={s.branch}
                      viewBox="0 0 36 26"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.55"
                      aria-hidden="true"
                    >
                      <path
                        pathLength="1"
                        d="M7 13 C21 13 13 5 28 5 M7 13 C21 13 13 21 28 21"
                      />
                      <circle cx="4" cy="13" r="3" />
                      <circle cx="31" cy="5" r="3" />
                      <circle cx="31" cy="21" r="3" />
                    </svg>
                    <span>
                      Software Factory <small>Case study</small>
                    </span>
                    <UiIcon />
                  </a>
                )}
                <a
                  className={s.visit}
                  data-sound="travel"
                  href={viewHref({
                    place: id,
                    mode: "walk",
                    tour: id === "home",
                  })}
                >
                  <span className={s.compass}>
                    <UiIcon name="arrowRight" size={18} />
                  </span>
                  {section.walk}
                </a>
                {section.links && (
                  <nav className={s.contents} aria-label={label}>
                    {section.links.map(([name, to, tab]) =>
                      to.startsWith("/") || to.startsWith("#") ? (
                        <a key={name} href={to}>
                          {name}
                          <UiIcon size={14} />
                        </a>
                      ) : (
                        <button
                          key={name}
                          type="button"
                          data-sound="open"
                          onClick={() => open(to, tab)}
                        >
                          {name}
                          <UiIcon size={14} />
                        </button>
                      ),
                    )}
                  </nav>
                )}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
