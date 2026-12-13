import { useEffect, useId, useRef, useState } from "react";
import { roomPages } from "../../lib/website-pages.mjs";
import { biomeRooms } from "../../lib/reading-rooms.mjs";
import SiteIcon from "./SiteIcon";
import UiIcon from "./UiIcon";
import s from "./TideShelf.module.css";

const shelves = {
  home: ["work", "journey", "about"],
  foundry: ["work", "skills", "journey"],
  "after-hours": ["music", "shows", "about"],
  fieldnotes: biomeRooms.future,
};

export function TideShelf({
  place,
  open,
  expanded,
  mode,
  stop,
  preferred,
  hidden,
}) {
  const [unfolded, setUnfolded] = useState(false);
  const root = useRef(null);
  const trigger = useRef(null);
  const list = useRef(null);
  const listId = useId();
  const shown = unfolded && !hidden;

  useEffect(() => {
    if (!shown) return;
    function dismiss(event) {
      if (!root.current?.contains(event.target)) setUnfolded(false);
    }
    function escape(event) {
      if (event.key !== "Escape") return;
      // Close this layer before the waterfront handles Escape as travel.
      event.preventDefault();
      setUnfolded(false);
      trigger.current?.focus({ preventScroll: true });
    }
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("focusin", dismiss);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("focusin", dismiss);
      document.removeEventListener("keydown", escape);
    };
  }, [shown]);

  function navigate(event) {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const { key } = event;
    if (shown && (key === "ArrowLeft" || key === "ArrowRight")) {
      event.preventDefault();
      return;
    }
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(key)) return;
    if (!shown && (key === "Home" || key === "End")) return;
    event.preventDefault();
    const rows = Array.from(list.current.children);
    const current = rows.indexOf(event.target);
    const last = rows.length - 1;
    let next;
    if (key === "Home") next = 0;
    else if (key === "End") next = last;
    else if (key === "ArrowDown") next = current === last ? 0 : current + 1;
    else next = current <= 0 ? last : current - 1;
    setUnfolded(true);
    requestAnimationFrame(() => rows[next]?.focus());
  }

  return (
    <div
      ref={root}
      role="group"
      aria-label="Nearby websites"
      className={s.shelf}
      data-mode={mode}
      data-stop={stop}
      data-quick-links={shown ? "open" : "closed"}
      aria-hidden={hidden}
      onKeyDown={navigate}
    >
      <button
        type="button"
        ref={trigger}
        tabIndex={hidden ? -1 : 0}
        aria-expanded={shown}
        aria-controls={listId}
        onClick={() => setUnfolded(!shown)}
      >
        <SiteIcon id="catalog" size={16} className={s.symbol} />
        Quick links
        <UiIcon name="chevronDown" size={15} className={s.chevron} />
      </button>
      <div className={s.fold} id={listId} inert={!shown}>
        <div ref={list} className={s.list}>
          {shelves[place].map((id) => {
            const page = roomPages.find((p) => p.id === id);
            return (
              <button
                type="button"
                aria-expanded={expanded === id}
                key={id}
                data-current={preferred === id}
                onClick={() => {
                  setUnfolded(false);
                  open(id, trigger.current);
                }}
                title={"Preview " + page.label}
                data-sound="open"
              >
                <SiteIcon id={id} size={16} className={s.symbol} />
                {page.label}
                <UiIcon name="arrowRight" size={15} />
              </button>
            );
          })}
        </div>
      </div>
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
    "https://x.com/srisubspace",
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
