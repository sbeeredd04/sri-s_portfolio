"use client";
import { useEffect, useRef, useId, useState } from "react";
import { gallery } from "../../lib/tide-gallery.mjs";
import { shows } from "../../json/personal";
import { showClips } from "../../json/show-clips.mjs";
import { portfolioProject } from "../../lib/portfolio-projects";
import { externalFieldnotes, writingArchive } from "../../lib/fieldnotes.mjs";
import { claimMedia, releaseMedia } from "../../lib/media-focus.mjs";
import { destinations, projectFromFoundry } from "../../lib/night-line.mjs";
import { stops } from "../../lib/tide-stops.mjs";
import UiIcon from "./UiIcon";
import MorphHeading from "./MorphHeading";
import s from "./TideStation.module.css";

const notes = {
  vista: "Look past the roofline toward the city through the brass binoculars.",
  "agent-garden":
    "A walk through the decisions around a language model, from instructions to review.",
  "listening-grove":
    "Take the last path past the piano for an outdoor listening session.",
  "reading-grove":
    "A bench in the shade. Read a few lines about my morning routine.",
  home: "Start at the studio desk, then follow the waterfront past the café and gallery to the city overlook.",
  coffee: "Look inside the café or head past the houses to the gallery.",
  experience:
    "From software for researchers in Arizona to building AI agents in San Francisco.",
  college: "The people and projects that shaped my time at Arizona State.",
  photos: "A photograph from my student days, at the far end of the gallery.",
  foundry:
    "Step up to the project bench. To the right, follow an LLM through the Harness lab.",
  systems:
    "Three ways to bring an AI assistant into work that’s already in progress.",
  workshop:
    "Can you catch a bad commit message? Follow a five-step example from GitCue.",
  "after-hours":
    "Drop the needle on the record, or head left along the pier to the piano and cinema.",
  stage: "Listen to a track I made from the front row of the music room.",
  cinema: "Five comfort shows. Pick one to change what’s on the screen.",
  fieldnotes:
    "Read a note at the desk. Follow the waterfront left for the telescope and bindery.",
  bindery:
    "Turn through four excerpts from my morning routine, written in October 2025.",
  lookout:
    "Use the telescope to frame the Golden Gate and the waterfront from above.",
};
const projects = (...ids) =>
  ids.map((id) => {
    const { name, description, href } = portfolioProject(id);
    return { title: name, body: description, href, action: "Project details" };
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
const exhibits = {
  home: [
    {
      title: "Projects",
      body: "At Offseason I build the tools, context and checks that AI agents need to do useful work.",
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
  foundry: projects("aether", "agentex", "gitcue", "mesa", "csdna", "soda"),
  systems: projects("aether", "agentex", "gitcue"),
  workshop: [
    {
      title: "Context",
      body: "Draft a commit message from staged changes. The harness gives the model a read-only tool. Nothing can be committed.",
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
      body: "Does this change affect how results are ranked? Compare the draft with the single changed line.",
      quiz: true,
    },
    {
      title: "Human review",
      body: "“Trim whitespace in note searches” matches the evidence. A developer can edit or approve it before committing.",
      href: "/projects/gitcue",
      action: "About GitCue",
    },
  ],
  vista: [
    {
      title: "Bay overlook",
      body: "Use the arrows for a closer view across the water toward the skyline.",
    },
    {
      title: "San Francisco",
      body: "This is where I build harnesses for AI agents at Offseason. Want to compare notes?",
      href: "/rooms/contact",
      action: "Get in touch",
    },
  ],
  "agent-garden": [
    {
      title: "What can it see?",
      body: "A harness decides which instructions, files and prior results enter the model’s context.",
    },
    {
      title: "What can it do?",
      body: "A tool call is a request. The harness can check its inputs and limit what changes an agent can make.",
    },
    {
      title: "Did it work?",
      body: "Compare the result to the task. Keep evidence for review and ask a person to resolve uncertainty.",
      href: "/story#harness-engineering",
      action: "How I work",
    },
  ],
  "listening-grove": [
    track,
    {
      title: "A different mix",
      body: "Explore how I’ve worked with music and recommendations.",
      href: "/projects/song-rec",
      action: "Song Rec",
    },
  ],
  "reading-grove": writingArchive.excerpts.map((body, i) => ({
    title: ["Journaling", "Planning", "Focus", "Checking in"][i],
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
  stage: [track, ...projects("amano", "song-rec")],
  cinema: showClips.map(({ title, video, source }, i) => ({
    title: shows[i],
    body: title.split(" · ")[1] || "From " + source,
    href: "https://www.youtube.com/watch?v=" + video,
    action: "Watch official clip",
  })),
  fieldnotes: [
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
  bindery: writingArchive.excerpts.map((body) => ({
    title: writingArchive.title,
    body,
    href: "/rooms/writing#archive",
    action: "Writing archive",
  })),
  lookout: [
    {
      title: "Viewfinder",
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
function Evaluation() {
  const [answer, choose] = useState(null);
  return (
    <div className={s.quiz}>
      <button aria-pressed={answer === false} onClick={() => choose(false)}>
        No
      </button>
      <button aria-pressed={answer === true} onClick={() => choose(true)}>
        Yes
      </button>
      {answer !== null && (
        <p role="status">
          {answer
            ? "Check again. The only new operation removes spaces."
            : "Exactly. The diff changes whitespace, so the ranking claim needs to go."}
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
export default function TideNotes({
  route,
  distance,
  guide,
  stop,
  item,
  select,
  inspect,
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
  const travelling = guide?.following;
  const change = (d) =>
    close
      ? select(item + d)
      : inspect(list[(index + list.length + d) % list.length].id);
  const category = close ? "item" : "stop";
  const label = close
    ? id === "workshop"
      ? "GitCue demo"
      : stop.title
    : section.label;
  const href = entry.href?.startsWith("/projects/")
    ? projectFromFoundry(entry.href, route)
    : entry.href;
  return (
    <aside
      className={s.notes}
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
        {hidden && stop.title}
      </button>
      <div className={s.leaf} hidden={hidden}>
        <MorphHeading
          biome={section.biome}
          stop={
            travelling
              ? "tour-" + guide.index
              : id + "-" + (close ? item : "walk")
          }
          motion={motion}
          eyebrow={
            travelling
              ? guide.custom
                ? `Walking to / ${guide.target.label}`
                : `Tour ${1 + guide.index}/${guide.count} / ${guide.target.label}`
              : (close
                  ? String(1 + item).padStart(2, "0")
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
        {close && entry.quiz && <Evaluation />}
        {close &&
          (entry.audio ? (
            <Player suspended={suspended || hidden} />
          ) : entry.tab ? (
            <button
              className={s.details}
              onClick={() => open("foundry", entry.tab)}
            >
              {entry.action} <UiIcon />
            </button>
          ) : href ? (
            <a className={s.details} href={href}>
              {entry.action}
              <UiIcon />
            </a>
          ) : null)}
        {travelling ? (
          <div className={s.touring}>
            <span>
              {guide.remaining !== null ? guide.remaining + " m" : "Route"}
            </span>
            <button onClick={guide.skip}>
              Skip walk <UiIcon name="arrowRight" />
            </button>
          </div>
        ) : (
          <div className={s.turn}>
            <button
              onClick={() => change(-1)}
              aria-label={"Previous " + category}
            >
              <UiIcon name="arrowLeft" />
            </button>
            <span>
              {(close ? item : index) + 1} /{" "}
              {close ? entries.length : list.length}
            </span>
            <button onClick={() => change(1)} aria-label={"Next " + category}>
              <UiIcon name="arrowRight" />
            </button>
          </div>
        )}
        <span className="sr-only" aria-live="polite">
          {close ? entry.title : stop.title}
        </span>
      </div>
    </aside>
  );
}
