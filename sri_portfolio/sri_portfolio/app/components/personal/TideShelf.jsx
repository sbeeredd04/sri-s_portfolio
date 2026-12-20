import { useLayoutEffect, useId, useRef, useState } from "react";
import { xProfile } from "../../lib/social-posts.mjs";
import { roomPages } from "../../lib/website-pages.mjs";
import { biomeRooms } from "../../lib/reading-rooms.mjs";
import WindowGrip from "./WindowGrip";
import UiIcon from "./UiIcon";
import s from "./TideShelf.module.css";

const shelves = {
  home: ["work", "journey", "about"],
  foundry: ["work", "skills", "journey"],
  "after-hours": ["music", "shows", "about"],
  fieldnotes: biomeRooms.future,
};

export function TideShelf({ place, open, mode, preferred, hidden }) {
  // On narrow phones the previews compete with the walker and reading card.
  // An explicit choice takes priority across stops.
  const [compact, setCompact] = useState(false);
  const [choice, setUnfolded] = useState(null);
  // Keep the first sightline to the monitors clear. An explicit toggle
  // still wins, and the other districts keep their full desktop previews.
  const unfolded = choice ?? (!compact && place !== "home");
  useLayoutEffect(() => {
    const query = matchMedia(
      "(orientation:portrait) and (max-width:500px), (max-height:500px)",
    );
    const resize = () => setCompact(query.matches);
    resize();
    query.addEventListener("change", resize);
    return () => query.removeEventListener("change", resize);
  }, []);
  const root = useRef(null);
  const trigger = useRef(null);
  const list = useRef(null);
  const listId = useId();

  useLayoutEffect(() => {
    const node = root.current;
    const stage = node.closest("#tide");
    if (!stage) return;
    const observer = new ResizeObserver(() => {
      stage.style.setProperty("--preview-edge", node.offsetWidth + "px");
    });
    observer.observe(node);
    return () => {
      observer.disconnect();
      stage.style.removeProperty("--preview-edge");
    };
  }, []);

  function navigate(event) {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const { key } = event;
    if (key === "Escape" && unfolded) {
      event.preventDefault();
      setUnfolded(false);
      trigger.current.focus({ preventScroll: true });
      return;
    }
    if (key === "ArrowLeft" || key === "ArrowRight") {
      event.preventDefault();
      return;
    }
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(key)) return;
    event.preventDefault();
    const rows = Array.from(list.current.children);
    const current = rows.indexOf(event.target);
    const last = rows.length - 1;
    const next =
      key === "Home"
        ? 0
        : key === "End"
          ? last
          : key === "ArrowDown"
            ? (current + 1) % rows.length
            : current <= 0
              ? last
              : current - 1;
    setUnfolded(true);
    requestAnimationFrame(() => {
      rows[next]?.focus({ preventScroll: true });
      rows[next]?.scrollIntoView({ block: "nearest", behavior: "instant" });
    });
  }
  return (
    <div
      ref={root}
      role="group"
      aria-label="Nearby websites"
      className={s.shelf}
      data-mode={mode}
      data-quick-links={unfolded ? "open" : "closed"}
      inert={hidden}
      onKeyDown={navigate}
    >
      <button
        className={s.toggle}
        type="button"
        ref={trigger}
        aria-expanded={unfolded}
        aria-controls={listId}
        onClick={() => setUnfolded(!unfolded)}
      >
        <svg
          width="16"
          height="16"
          viewBox="0 0 20 20"
          stroke="currentColor"
          fill="none"
          strokeWidth="1.55"
          strokeLinejoin="round"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <rect x="2" y="3" width="16" height="10" rx="2" />
          <path d="M5 16h10" />
        </svg>
        <span>Quick links</span> <UiIcon name="chevronDown" size={14} />
      </button>
      <div id={listId} className={s.fold} inert={!unfolded}>
        <div className={s.list} ref={list} key={place}>
          {shelves[place].map((id) => {
            const page = roomPages.find((p) => p.id === id);
            return (
              <button
                type="button"
                key={id}
                className={s.tile + " room-tone"}
                data-room={id}
                aria-label={"Open " + page.label}
                aria-haspopup="dialog"
                data-current={id === preferred}
                onClick={(e) => open(id, e.currentTarget)}
                data-sound="open"
              >
                <img
                  alt=""
                  width="720"
                  height="446"
                  draggable={false}
                  decoding="async"
                  src={"/room-previews/" + id + ".webp"}
                />
                <span>
                  {page.label}
                  <UiIcon size={14} />
                </span>
              </button>
            );
          })}
        </div>
      </div>
      {unfolded && <WindowGrip frame={root} className={s.grip} />}
    </div>
  );
}

const profiles = [
  [
    "GitHub",
    "https://github.com/sbeeredd04",
    "M12 2C6.5 2 2 6.5 2 12c0 4.5 2.9 8.2 6.9 9.5.5.1.7-.2.7-.5v-2c-2.8.6-3.4-1.2-3.4-1.2-.5-1.1-1.1-1.4-1.1-1.4-.9-.6.1-.6.1-.6 1 .1 1.5 1 1.5 1 .9 1.6 2.4 1.1 3 .8.1-.6.4-1.1.7-1.3-2.3-.2-4.6-1.1-4.6-4.9 0-1.1.4-2 1-2.7-.1-.2-.4-1.3.1-2.7 0 0 .9-.3 2.8 1a9 9 0 0 1 5 0c1.9-1.3 2.8-1 2.8-1 .5 1.4.2 2.5.1 2.7.6.7 1 1.6 1 2.7 0 3.8-2.3 4.7-4.6 4.9.4.3.7 1 .7 1.9V21c0 .3.2.6.7.5A10 10 0 0 0 12 2Z",
  ],
  [
    "LinkedIn",
    "https://linkedin.com/in/sriujjwal",
    "M3 8.5h4V21H3ZM5 2a2.25 2.25 0 1 1 0 4.5A2.25 2.25 0 0 1 5 2ZM9.5 8.5h3.8v1.7c.6-1.2 2-2 3.7-2 3.8 0 4.5 2.4 4.5 5.8v7h-4v-6.2c0-1.6-.1-3.1-1.9-3.1s-2.1 1.5-2.1 3V21h-4Z",
  ],
  [
    "X",
    xProfile,
    "M2 3h6.2l5.1 6.9 6-6.9h2.3l-7.2 8.2L22 21h-6.3l-5.2-7-6.2 7H2l7.4-8.4ZM5.4 4.6 16.6 19.4h2L7.4 4.6Z",
  ],
  [
    "Email",
    "mailto:srisubspace@gmail.com",
    "M2 4.5h20v15H2ZM3.8 6.3l8.2 6 8.2-6ZM20.2 8.5 12 14.4 3.8 8.5v9.2h16.4Z",
  ],
];
export function SocialLinks({ inside = false }) {
  return (
    <div
      role="group"
      aria-label="Connect with Sri"
      className={inside ? s.inside : s.social}
    >
      {profiles.map(([name, url, d]) => (
        <a
          key={name}
          href={url}
          title={name}
          aria-label={name}
          {...(url.startsWith("https:")
            ? { target: "_blank", rel: "noopener noreferrer" }
            : {})}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
            <path fill="currentColor" fillRule="evenodd" d={d} />
          </svg>
          {inside && name}
        </a>
      ))}
    </div>
  );
}
