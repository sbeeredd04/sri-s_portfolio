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
    body: "Founding Engineer at Offseason. I build harnesses for AI agents.",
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
    label: "Essays and posts",
    title: "Fieldnotes",
    body: "An agent changed one line of code and wrote a passing test. I wanted to see it fail first.",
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
            <span className={s.number} aria-hidden="true">
              0{index + 1}
            </span>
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
                <h1>Sri Ujjwal Reddy</h1>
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
