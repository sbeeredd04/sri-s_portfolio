"use client";
import { useEffect, useLayoutEffect, useRef, useId, useState } from "react";
import { stagedDiff, draft, revision } from "../../lib/tide-review.mjs";
import { gallery } from "../../lib/tide-gallery-content.mjs";
import { shows } from "../../json/personal";
import { showClips } from "../../json/show-clips.mjs";
import { portfolioProject } from "../../lib/portfolio-projects";
import { xPosts } from "../../lib/social-posts.mjs";
import { externalFieldnotes, writingArchive } from "../../lib/fieldnotes.mjs";
import { claimMedia, releaseMedia } from "../../lib/media-focus.mjs";
import { itemIds } from "../../lib/tide-items.mjs";
import { destinations, projectFromExhibit } from "../../lib/night-line.mjs";
import { stops } from "../../lib/tide-stops.mjs";
import { pageAtPointer, pageAtKey } from "../../lib/tide-rail.mjs";
import SiteIcon from "./SiteIcon";
import { liveSites } from "../../lib/site-directory.mjs";
import UiIcon from "./UiIcon";
import MorphHeading from "./MorphHeading";
import TidePostcard from "./TidePostcard";
import s from "./TideStation.module.css";
import n from "./TideNotes.module.css";

const notes = {
  vista:
    "Look through the brass binoculars and take home a postcard of the skyline.",
  "agent-garden":
    "Follow the lights to see what an agent can read, which tools it can use and when a person steps in.",
  "listening-grove":
    "Take the last path past the piano for an outdoor listening session.",
  "reading-grove":
    "A bench in the shade. Read a few lines about my morning routine.",
  home: "Start here for projects. Then head to Foundry, the cinema and Fieldnotes.",
  coffee: "Look inside the café or head past the houses to the gallery.",
  experience:
    "From software for researchers in Arizona to building AI agents in San Francisco.",
  college: "The people and projects that shaped my time at Arizona State.",
  photos: "A photograph from my student days, at the far end of the gallery.",
  foundry:
    "Start at the project bench. In the Harness lab, check an AI draft against the code.",
  systems:
    "Compare the tools behind Software Factory, Stacks Ledger and CodeGraph.",
  workshop:
    "Can you spot what the AI got wrong? Check its draft against a one-line edit.",
  "after-hours":
    "Play a record here, or turn left on the pier for the piano and cinema.",
  stage: "Listen to a track I made from the front row of the music room.",
  cinema: "Five comfort shows. Pick one to change what’s on the screen.",
  fieldnotes:
    "Read an essay at the desk. Turn left along the water to find the telescope and bindery.",
  bindery: "Turn the pages of a draft and see which words the code can prove.",
  lookout:
    "Frame the Golden Gate through the telescope and save your view as a postcard.",
};
const projects = (...ids) =>
  ids.map((id) => {
    const { name, description, href } = portfolioProject(id);
    return {
      title: name,
      body: description,
      href,
      project: id,
    };
  });
const career = (print) =>
  print.records.map(({ name, role, description }) => {
    return {
      title: name,
      body: role + " · " + description,
      href: "/rooms/journey",
      action: "Full journey",
    };
  });
const track = {
  title: "v4",
  body: "An original track by Sri Ujjwal Reddy.",
  audio: true,
};
const excerptTitles = ["Journaling", "Planning", "Focus", "Checking in"];
const exhibits = {
  home: [
    {
      title: "Projects",
      body: "Browse my projects here or walk to Foundry to see how I test AI fixes, compare tools and trace code.",
      tab: "projects",
      action: "Browse projects",
    },
    {
      title: "Skills",
      body: "My work spans agent evaluation, computer vision, interactive 3D and developer tools.",
      tab: "skills",
      action: "Explore skills",
    },
    {
      title: "GitHub",
      body: "Source code for the projects I’ve worked on, including the tools we built for SoDA at ASU.",
      tab: "repos",
      action: "See repositories",
    },
  ],
  coffee: [
    {
      title: "Along the promenade",
      body: "Follow the boardwalk past the two houses to the gallery. Inside, you’ll find my work history and a photo from ASU.",
      href: "/story",
      action: "Read my story",
    },
    {
      title: "Away from the desk",
      body: "Hiking, taking photos, dancing and a good plate of biryani.",
      href: "/rooms/about",
      action: "More about me",
    },
    {
      title: "Get in touch",
      body: "Working on a project or curious about something I’ve built?",
      href: "/rooms/contact",
      action: "Contact me",
    },
  ],
  experience: career(gallery.experience),
  college: career(gallery.college),
  photos: [
    {
      title: "Student days",
      body: "An open laptop at a student event. At SoDA I worked on the software that kept our developer community connected.",
      href: "/rooms/about",
      action: "About me",
    },
    ...projects("soda"),
  ],
  foundry: projects(...itemIds("foundry")),
  systems: projects(...itemIds("foundry", "systems")),
  workshop: [
    {
      title: "Context",
      body: "In this example, a model drafts a commit message. It can read a staged change but can’t commit anything.",
    },
    {
      title: "Model",
      body: "The first draft says “Improve search and ranking”. Ask the model to show what changed before trusting that claim.",
    },
    {
      title: "Tool call",
      body: "The tool reads the staged diff. The only edit adds trim() before converting a query to lowercase.",
    },
    {
      title: "Evaluation",
      body: "Which commit message can you defend from this change?",
      quiz: true,
    },
    {
      title: "Human review",
      body: "The diff shows whitespace trimming. It gives us no evidence that ranking changed.",
      href: "/fieldnotes/proof-of-a-fix",
      action: "Read Proof of a fix",
    },
  ],
  vista: [
    {
      title: "Bay overlook",
      caption: "Brass binoculars",
      body: "Use the arrows for a closer view across the water toward the skyline.",
    },
    {
      title: "San Francisco",
      caption: "The skyline",
      body: "This is where I build harnesses for AI agents at Offseason. Want to compare notes?",
      href: "/rooms/contact",
      action: "Get in touch",
    },
  ],
  "agent-garden": [
    {
      title: "What can it see?",
      body: "The harness decides what the model can see. In the lab next door, it gets a request and one change to a search box.",
    },
    {
      title: "What can it do?",
      body: "The model can ask to read the changed lines. It can suggest a message, but the tool has no permission to commit.",
    },
    {
      title: "Did it work?",
      body: "Does the draft promise a change the code never made? I check the claim against the diff and leave the final call to a person.",
      href: "/story#harness-engineering",
      action: "How I work",
    },
  ],
  "listening-grove": [
    track,
    {
      title: "From Song Rec to Amano",
      body: "I wanted Spotify to pick my next track from what I actually played. I tried it in Song Rec, then Amano. Now I use Spotify DJ every day.",
      href: "/projects/song-rec",
      action: "Song Rec",
    },
  ],
  "reading-grove": writingArchive.excerpts.map((body, i) => ({
    title: excerptTitles[i],
    body,
    href: "/rooms/writing#archive",
    action: "Writing archive",
  })),
  "after-hours": [
    track,
    {
      title: "On repeat",
      body: "Fred again.. and Tollywood are two staples of my listening rotation.",
      href: "/rooms/music",
      action: "Listening room",
    },
  ],
  stage: [track, ...projects(...itemIds("after-hours", "stage").slice(1))],
  cinema: showClips.map(({ title, video, source }, i) => ({
    title: shows[i],
    body: title.split(" · ")[1] || "From " + source,
    href: "https://www.youtube.com/watch?v=" + video,
    action: "Watch official clip",
  })),
  fieldnotes: [
    ...xPosts.map(({ title, summary, href, dateLabel }) => ({
      title,
      body: summary,
      href,
      action: "Read on X",
      dateLabel,
    })),
    ...externalFieldnotes.map(({ title, summary, href }) => ({
      title,
      body: summary,
      href,
      action: "Read on LinkedIn",
    })),
    {
      title: writingArchive.title,
      body: writingArchive.excerpts[0],
      href: "/rooms/writing#archive",
      action: "Read excerpts",
    },
  ],
  bindery: [
    {
      title: "The first draft",
      body: "The agent changed one line of search code. Can I back up its claim about ranking?",
    },
    {
      title: "Test the difference",
      body: "I added spaces around the search term. Only the patched version trimmed them.",
    },
    {
      title: "The revision",
      body: "The test proves that search trims spaces. I cut the claim about ranking from the commit message.",
    },
  ].map((page) => ({
    ...page,
    href: "/fieldnotes/proof-of-a-fix",
    action: "Read the fieldnote",
  })),
  lookout: [
    {
      title: "Viewfinder",
      caption: "The telescope",
      body: "Use the arrows to frame the bridge and the bay.",
    },
    {
      title: "Golden Gate",
      body: "Look across the water to the span between the two wooded slopes.",
    },
    {
      title: "The inner bay",
      body: "Trace the loop of footbridges between the four neighborhoods.",
    },
  ],
};
function Evaluation({ review }) {
  const [retry, setRetry] = useState(false);
  return (
    <div className={n.review}>
      <code>{stagedDiff[1]}</code>
      <button onClick={() => setRetry(true)}>{draft}</button>
      <button onClick={review}>{revision}</button>
      {retry && (
        <p role="status">
          Look at trim(). It removes spaces. Does the order of results change?
        </p>
      )}
    </div>
  );
}
function Player({ suspended }) {
  const el = useRef(null),
    id = useId();
  useEffect(() => {
    const player = el.current;
    const yieldTo = (e) => {
      if (e.detail !== id) player.pause();
    };
    window.addEventListener("sri:media-owner", yieldTo);
    return () => {
      window.removeEventListener("sri:media-owner", yieldTo);
      player.pause();
      releaseMedia(id);
    };
  }, [id]);
  useEffect(() => {
    if (suspended) el.current.pause();
  }, [suspended]);
  return (
    <audio
      ref={el}
      aria-label="v4 by Sri"
      controls
      preload="metadata"
      src="/music/v4.mp3"
      onPlay={() => claimMedia(id)}
      onPause={() => releaseMedia(id)}
      onEnded={() => releaseMedia(id)}
    />
  );
}
export function exhibitKey(place, stop) {
  return stop.id === "desk" ? place : stop.id;
}
export function exhibitTitles(stop) {
  return exhibits[exhibitKey(stop.place, stop)].map((entry) => entry.title);
}
export function cycleItem(place, stop, n) {
  const count = exhibits[exhibitKey(place, stop)].length;
  return (n + count) % count;
}
// A modal keeps arrows and Escape local and escapes the scrolling guide card.
// Measure only when opened or resized. The trigger keeps its place in the rail.
function PageIndex({ pages, current, pick, name, setChoosing }) {
  const id = useId();
  const dialog = useRef(null);
  const trigger = useRef(null);
  const query = useRef({ text: "", at: 0 });
  const [open, setOpen] = useState(false);

  useLayoutEffect(() => {
    if (!open) return;
    const el = dialog.current;
    const anchor = trigger.current;
    const align = () => {
      const box = anchor.getBoundingClientRect();
      const left = box.left + (box.width - el.offsetWidth) / 2;
      el.style.left =
        Math.max(12, Math.min(innerWidth - el.offsetWidth - 12, left)) + "px";
      el.style.top =
        Math.max(
          12,
          Math.min(innerHeight - 12, box.top - 8) - el.offsetHeight,
        ) + "px";
    };
    setChoosing(true);
    el.showModal();
    align();
    const selected = el.querySelector('[aria-current="true"]');
    selected?.focus({ preventScroll: true });
    selected?.scrollIntoView({ block: "nearest", behavior: "instant" });
    const observer = new ResizeObserver(align);
    observer.observe(el);
    window.addEventListener("resize", align);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", align);
      el.close();
      setChoosing(false);
    };
  }, [open, setChoosing]);

  function move(e) {
    if (e.metaKey || e.altKey || e.ctrlKey || e.isComposing) return;
    const rows = [...e.currentTarget.querySelectorAll("[data-row]")];
    const i = rows.indexOf(e.target);
    let next = pageAtKey(e, i, rows.length);
    if (e.key === "ArrowDown") next = (i + 1) % rows.length;
    if (e.key === "ArrowUp") next = i <= 0 ? rows.length - 1 : i - 1;
    if (/^[1-9]$/.test(e.key)) next = Number(e.key) - 1;
    else if (e.key.length === 1 && e.key !== " ") {
      const prefix =
        e.timeStamp - query.current.at < 700 ? query.current.text : "";
      query.current = { text: prefix + e.key.toLowerCase(), at: e.timeStamp };
      next = pages.findIndex(({ title }) =>
        title.toLowerCase().startsWith(query.current.text),
      );
    }
    if (!rows[next]) return;
    e.preventDefault();
    rows[next].focus({ preventScroll: true });
    rows[next].scrollIntoView({ block: "nearest", behavior: "instant" });
  }

  return (
    <>
      <button
        type="button"
        ref={trigger}
        className={n.compactPicker}
        aria-label={name + ", " + (current + 1) + " of " + pages.length}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => {
          query.current = { text: "", at: 0 };
          setOpen(true);
        }}
      >
        <span>{name}</span>
        <b>
          {current + 1}/{pages.length}
        </b>
        <UiIcon name="chevronUp" size={13} />
      </button>
      <dialog
        ref={dialog}
        className={n.index}
        id={id}
        aria-labelledby={id + "-name"}
        onClose={() => setOpen(false)}
        onKeyDown={move}
        onClick={(e) => {
          if (e.target === dialog.current) dialog.current.close();
        }}
      >
        <section>
          <header>
            <strong id={id + "-name"}>{name}</strong>
            <button
              type="button"
              aria-label="Close list"
              onClick={() => dialog.current.close()}
            >
              <UiIcon name="close" size={18} />
            </button>
          </header>
          <div>
            {pages.map(({ title }, i) => (
              <button
                type="button"
                data-row=""
                key={title}
                aria-current={i === current ? "true" : undefined}
                onClick={() => {
                  dialog.current.close();
                  pick(i);
                }}
              >
                <small aria-hidden="true">
                  {String(i + 1).padStart(2, "0")}
                </small>
                <span>{title}</span>
                {i === current && (
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 16 16"
                    aria-hidden="true"
                  >
                    <path
                      d="m3 8 3.2 3.1L13 4.5"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.7"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                )}
              </button>
            ))}
          </div>
        </section>
      </dialog>
    </>
  );
}

// The headings and camera only commit on release. Sliding over stops should
// never start a crossing, play audio or change an exhibit in the background.
function PageRail({ pages, current, pick, close, name, setChoosing }) {
  const [preview, show] = useState(null);
  const count = pages.length;
  const focusKey = (event, index) => {
    const next = pageAtKey(event, index, count);
    if (next === null) return;
    event.preventDefault();
    event.currentTarget.parentElement.children[next].focus();
    if (close) pick(next);
  };
  const hovered = pages[preview];
  return (
    <>
      <div
        className={n.rail}
        role="group"
        aria-label={close ? "Browse exhibits" : "Inspect a nearby stop"}
        style={{ "--count": count, "--current": current }}
        onPointerDown={(e) => {
          if (!e.isPrimary || e.button !== 0) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          show(pageAtPointer(e, count));
        }}
        onPointerMove={(e) => {
          if (
            e.isPrimary &&
            (e.pointerType === "mouse" ||
              e.currentTarget.hasPointerCapture(e.pointerId))
          )
            show(pageAtPointer(e, count));
        }}
        onPointerUp={(e) => {
          const rail = e.currentTarget;
          if (!e.isPrimary || !rail.hasPointerCapture(e.pointerId)) return;
          const index = pageAtPointer(e, count);
          show(null);
          if (index === null) return;
          if (rail.contains(document.activeElement))
            rail.children[index].focus({ preventScroll: true });
          pick(index);
        }}
        onPointerCancel={() => show(null)}
        onPointerLeave={() => show(null)}
        onBlur={() => show(null)}
      >
        {pages.map(({ title }, i) => (
          <button
            key={i}
            aria-label={`${close ? "Show" : "Inspect"} ${title}, ${i + 1} of ${count}`}
            aria-current={current === i ? "step" : undefined}
            tabIndex={current === i ? 0 : -1}
            data-preview={preview === i}
            onFocus={(e) => {
              if (e.currentTarget.matches(":focus-visible")) show(i);
            }}
            onKeyDown={(e) => focusKey(e, i)}
            onClick={(e) => {
              // Non-pointer activation, including Enter, Space and assistive tech.
              if (e.detail === 0) pick(i);
            }}
          />
        ))}
      </div>
      <PageIndex {...{ pages, current, pick, name, setChoosing }} />
      {hovered && (!close || preview !== current) && (
        <span className={n.preview} aria-hidden="true">
          <b>{String(preview + 1).padStart(2, "0")}</b>
          {hovered.title}
        </span>
      )}
    </>
  );
}

export default function TideNotes({
  ctl,
  onGlyph,
  walkHere,
  setPostcardOpen,
  setChoosing,
  screening,
  watch,
  route,
  distance,
  guide,
  stop,
  item,
  select,
  inspect,
  readProject,
  readProof,
  openSite,
  open,
  hidden,
  setHidden,
  motion,
  suspended,
}) {
  const { place, mode } = route,
    close = mode === "desk",
    section = destinations.find((i) => i.id === place);
  const list = stops[place],
    index = list.indexOf(stop);
  const id = exhibitKey(place, stop),
    entries = exhibits[id],
    entry = entries[item % entries.length];
  const site =
    close && entry.project && liveSites.find((app) => app.id === entry.project);
  const travelling = guide?.following;
  const content = useRef(null);
  const [expanded, setExpanded] = useState(false);
  useLayoutEffect(() => {
    // This fragment is added only by the project page's explicit return link.
    // Wait until the guide is mounted instead of focusing a loading screen.
    if (
      location.hash === "#exhibit-details" &&
      document.activeElement === document.body
    )
      content.current
        .querySelector("#exhibit-details")
        ?.focus({ preventScroll: true });
  }, []);
  useLayoutEffect(() => {
    setExpanded(false);
    const node = content.current;
    if (
      node.contains(document.activeElement) &&
      document.activeElement.id === "exhibit-details"
    )
      document.activeElement.scrollIntoView({
        block: "nearest",
        behavior: "instant",
      });
    else node.scrollTop = 0;
  }, [id, close, item, travelling]);
  const change = (d) =>
    close
      ? select(item + d)
      : inspect(list[(index + list.length + d) % list.length].id);
  const category = close ? "item" : "stop";
  const label = close ? (entry.dateLabel ?? stop.title) : section.label;
  const href = entry.href?.startsWith("/projects/")
    ? projectFromExhibit(entry.href, {
        ...route,
        item: itemIds(place, stop.id)[item],
      })
    : entry.href;
  return (
    <aside
      className={s.notes + " " + n.card}
      data-motion={motion}
      data-start={!close && !travelling && id === "home"}
      data-decision={close && id === "workshop" && item >= 3}
      data-project={close && !!entry.project}
      data-expanded={expanded}
      aria-label="Waterfront guide"
      data-hidden={hidden}
      data-tour={!!travelling}
      data-mode={mode}
      data-place={place}
      data-near={distance <= 4}
    >
      <button
        className={s.fold}
        aria-expanded={!hidden}
        onClick={() => setHidden(!hidden)}
        aria-label={hidden ? "Show notes" : "Hide notes"}
      >
        <UiIcon name={hidden ? "page" : "close"} size={15} />
        {hidden && (travelling ? guide.target.title : stop.title)}
      </button>
      <div className={s.leaf + " " + n.page} hidden={hidden}>
        <div ref={content} className={n.content}>
          <MorphHeading
            onGlyph={onGlyph}
            biome={section.biome}
            stop={
              travelling
                ? "tour-" + guide.target.place + "-" + guide.target.id
                : id + "-" + (close ? item : "walk")
            }
            motion={motion && !hidden && !suspended}
            turnPages
            eyebrow={
              travelling
                ? guide.custom
                  ? `Walking to / ${guide.target.label}`
                  : `Tour ${1 + guide.index}/${guide.count} / ${guide.target.label}`
                : (close
                    ? `${String(1 + item).padStart(2, "0")} of ${String(entries.length).padStart(2, "0")}`
                    : distance <= 2
                      ? "Nearby"
                      : distance + " m") +
                  " / " +
                  label
            }
            title={
              travelling ? guide.target.title : close ? entry.title : stop.title
            }
            description={
              travelling ? guide.target.body : close ? entry.body : notes[id]
            }
          />
          {!close && !travelling && distance > 4 && (
            <button
              className={n.follow}
              onClick={walkHere}
              title={"Walk to " + stop.title}
            >
              Follow path <UiIcon name="arrowRight" size={15} />
            </button>
          )}
          {close && entry.project && (
            <button
              type="button"
              className={n.more}
              aria-expanded={expanded}
              onClick={() => setExpanded(!expanded)}
            >
              {expanded ? "Less" : "Details"}
              <UiIcon name={expanded ? "chevronUp" : "chevronDown"} size={12} />
            </button>
          )}
          {close && entry.quiz && <Evaluation review={() => select(4)} />}
          {close && (id === "lookout" || id === "vista") && (
            <TidePostcard
              key={id + item}
              ctl={ctl}
              setPostcardOpen={setPostcardOpen}
              title={entry.caption ?? entry.title}
              place={stop.title}
              className={s.details}
            />
          )}
          {close &&
            (id === "cinema" ? (
              <div className={n.project} data-quiet>
                <button onClick={watch} aria-pressed={screening}>
                  {screening ? "Stop clip" : "Watch official clip"}
                </button>
                <a href={href} target="_blank" rel="noreferrer">
                  YouTube <UiIcon size={14} />
                </a>
              </div>
            ) : entry.audio ? (
              <Player suspended={suspended || hidden} />
            ) : entry.tab ? (
              <button
                className={s.details}
                onClick={() => open("foundry", entry.tab)}
              >
                {entry.action} <UiIcon />
              </button>
            ) : entry.project ? (
              <div className={n.project}>
                <button
                  onClick={(e) => readProject(entry.project, e.currentTarget)}
                  aria-label={"Read " + entry.title + " here"}
                >
                  <UiIcon name="page" size={14} /> Read here
                </button>
                <a
                  id="exhibit-details"
                  href={href}
                  aria-label={
                    "Project details for " + entry.title + " on the full page"
                  }
                >
                  Full page <UiIcon size={14} />
                </a>
              </div>
            ) : href ? (
              <a
                id="exhibit-details"
                className={s.details}
                href={href}
                {...(href.startsWith("https://")
                  ? { target: "_blank", rel: "noopener noreferrer" }
                  : {})}
                onClick={
                  href === "/fieldnotes/proof-of-a-fix"
                    ? (event) => {
                        if (
                          event.defaultPrevented ||
                          event.button !== 0 ||
                          event.metaKey ||
                          event.ctrlKey ||
                          event.shiftKey ||
                          event.altKey
                        )
                          return;
                        event.preventDefault();
                        readProof(event.currentTarget);
                      }
                    : undefined
                }
              >
                {entry.action}
                <UiIcon />
              </a>
            ) : null)}
          {site && !entry.quiz && (
            <button
              type="button"
              className={n.trySite}
              aria-label={"Try " + site.label + " at " + site.domain}
              onClick={(e) => openSite(site.id, e.currentTarget)}
            >
              <SiteIcon id={site.id} size={19} />
              <span>
                Try {site.label}
                <small>
                  {site.domain.split(".").map((part, i) => (
                    <span key={i}>
                      {i > 0 && "."}
                      {part}
                    </span>
                  ))}
                </small>
              </span>
              <UiIcon name="arrowRight" size={16} />
            </button>
          )}
        </div>
        {travelling ? (
          <div className={s.touring}>
            <i
              aria-hidden="true"
              className={n.progress}
              style={{ transform: "scaleX(" + guide.progress + ")" }}
            />
            <span>
              {guide.remaining !== null ? guide.remaining + " m" : "Route"}
            </span>
            <button onClick={guide.skip}>
              Skip walk <UiIcon name="arrowRight" />
            </button>
          </div>
        ) : (
          <div className={s.turn + " " + n.footer}>
            <button
              onClick={() => change(-1)}
              aria-label={"Previous " + category}
            >
              <UiIcon name="arrowLeft" />
            </button>
            <PageRail
              setChoosing={setChoosing}
              name={
                !close
                  ? "Stops"
                  : entries.every((e) => e.project)
                    ? "Projects"
                    : id === "cinema"
                      ? "Shows"
                      : id === "fieldnotes"
                        ? "Notes"
                        : id === "workshop"
                          ? "Steps"
                          : "Items"
              }
              pages={close ? entries : list}
              current={close ? item : index}
              pick={close ? select : (i) => inspect(list[i].id)}
              close={close}
            />
            <button onClick={() => change(1)} aria-label={"Next " + category}>
              <UiIcon name="arrowRight" />
            </button>
          </div>
        )}
        <span className="sr-only" aria-live="polite">
          {travelling
            ? guide.target.title
            : close
              ? `${entry.title}, ${item + 1} of ${entries.length}`
              : stop.title}
        </span>
      </div>
    </aside>
  );
}
