"use client";

import { Fragment, useState } from "react";
import ChapterTrack from "./ChapterTrack";
import { islands } from "../../lib/tide-survey.mjs";
import { factorySkills } from "../../projects/[slug]/factory-skills.mjs";

import PersonalSignature from "./PersonalSignature";
import UiIcon from "./UiIcon";
import s from "./TideChapters.module.css";

const sections = {
  home: {
    body: "I’m a Founding Engineer at Offseason in San Francisco. I build harnesses for AI agents and test the code they write.",
    action: "View selected work",
    href: "#factory",
  },
  foundry: {
    label: "Software Factory",
    title: "Foundry",
    body: "I wrote /unslop to find code I can safely delete. When I changed this site’s loading screen, I left an animation behind.",
    action: "Browse all " + factorySkills.length + " Factory skills",
    href: "/projects/software-factory#factory-skills",
  },
  "after-hours": {
    label: "On the turntable",
    title: "After hours",
    body: "I built Song Rec and then Amano to pick music from my listening history. Now I use Spotify DJ every day. Here’s a track I made.",
    action: "Visit the music room",
    href: "/rooms/music",
  },
  fieldnotes: {
    label: "From my notebook",
    title: "Fieldnotes",
    body: "How do I know an agent’s test would have caught the bug before the fix?",
    action: "Read “Proof of a fix”",
    href: "/fieldnotes/proof-of-a-fix",
  },
};

function Cleanup() {
  const [clean, setClean] = useState(false);
  return (
    <div className={s.diff} data-clean={clean}>
      <button
        type="button"
        onClick={() => setClean(!clean)}
        aria-expanded={clean}
        aria-controls="cleanup-result"
      >
        <span>unslop</span>
        {clean ? "Show original" : "See the edit"}
        <UiIcon size={16} name={clean ? "replay" : "arrowRight"} />
      </button>
      <code>
        <span>.spanArt {"{"}</span>
        <span> animation: trace 1.45s ease-in-out</span>
        <span> alternate infinite;</span>
        <span>{"}"}</span>
      </code>
      <p id="cleanup-result" aria-live="polite">
        {clean &&
          "No element used .spanArt. I removed the rule and its keyframes. The test suite still passed."}
      </p>
    </div>
  );
}

export function Signature() {
  return (
    <span className={s.mark} aria-hidden="true">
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
    <nav className={s.itinerary} aria-label="Chapters">
      {islands.map(({ id, label }, index) => (
        <Fragment key={id}>
          {index > 0 && (
            <span
              aria-hidden="true"
              className={s.leg}
              style={{ "--start": index - 1 }}
            >
              <svg viewBox="0 0 32 22">
                <path d="M1 13H31L25 19H7Z M6 12V7H23L26 13M10 7L12 3H19L21 7M16 3V0M11 9V11M15 9V11M19 9V11M2 21H29" />
              </svg>
            </span>
          )}
          <a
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
                <path key={j} d={d} />
              ))}
            </svg>
            <span>{label}</span>
          </a>
        </Fragment>
      ))}
    </nav>
  );
}

export default function Chapters({ place, active }) {
  return (
    <div className={s.pages} data-chapters="" data-place={place}>
      <div className={s.track} aria-hidden="true">
        {islands.map(({ id }) => (
          <div key={id} id={id} />
        ))}
      </div>
      <div className={s.story}>
        {islands.map(({ id, label }, i) => {
          const section = sections[id];
          return (
            <section
              key={id}
              className={s.page}
              data-island={id}
              data-current={id === place}
              aria-label={label}
              onFocusCapture={(event) => {
                // Tab may reach the story in the middle of a panoramic crossing.
                if (Number(getComputedStyle(event.currentTarget).opacity) < 1)
                  document
                    .getElementById(id)
                    ?.scrollIntoView({ behavior: "instant" });
              }}
            >
              {id === "home" ? (
                <h1>
                  Sri Ujjwal{" "}
                  <em>
                    Reddy
                    <svg
                      viewBox="0 0 300 30"
                      preserveAspectRatio="none"
                      aria-hidden="true"
                    >
                      <path
                        d="M3 24 Q88 3 249 6 Q333 9 268 12 Q150 12 76 26 Q151 9 275 7"
                        fill="none"
                        pathLength="1"
                      />
                    </svg>
                  </em>
                </h1>
              ) : (
                <>
                  <div className={s.index}>
                    0{i + 1} <span />
                    {section.label}
                  </div>
                  <h2>{section.title}</h2>
                </>
              )}
              <div className={s.copy}>
                {id === "fieldnotes" && (
                  <div className={s.edit}>
                    <del>Improved search ranking</del>
                    <ins>Trimmed extra spaces</ins>
                  </div>
                )}
                <p>{section.body}</p>
                {id === "foundry" && <Cleanup />}
                {id === "after-hours" && (
                  <ChapterTrack active={active && place === id} />
                )}
                <a href={section.href} className={s.action} data-sound="open">
                  {section.action}
                  <UiIcon
                    size={19}
                    name={section.href.startsWith("#") ? "arrowRight" : "arrow"}
                  />
                </a>
              </div>
            </section>
          );
        })}
      </div>
      <Itinerary place={place} />
    </div>
  );
}
