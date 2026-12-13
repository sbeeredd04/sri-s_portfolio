"use client";
import { useEffect, useId, useRef, useState } from "react";
import { readingSections } from "../../lib/world-story.mjs";
import { directory, websiteGroups } from "../../lib/website-pages.mjs";
import UiIcon from "./UiIcon";
import RoomMotif from "./RoomMotif";
import s from "./WebsiteMenu.module.css";

const pages = Object.fromEntries(
  readingSections.map((room) => [room.id, room.name]),
);
const covers = {
  catalog: ["work", "Work catalogue"],
  resume: ["journey", "Résumé"],
  story: ["writing", "Sri’s story"],
  shows: ["shows", "Comfort shows"],
};

function Pages({ current, close, panel }) {
  const [active, preview] = useState(current);
  const [tone, name] = covers[active] || [active, pages[active]];
  return (
    <>
      <div
        className={s.cover + " room-tone"}
        data-room={name ? tone : "about"}
        aria-hidden="true"
      >
        <span key={active}>{name || "Sri Ujjwal Reddy"}</span>
        <RoomMotif id={name ? tone : "about"} />
      </div>
      <div className={s.chapters}>
        {websiteGroups.map(({ title, pages: links }) => (
          <div key={title} role="group" aria-label={title}>
            <span className={s.label}>{title}</span>
            {links.map(({ id, label, href }) => (
              <a
                key={id}
                href={href}
                aria-current={current === id ? "page" : undefined}
                onFocus={() => preview(id)}
                onPointerEnter={() => preview(id)}
                onClick={close}
              >
                {label}
                <UiIcon size={14} />
              </a>
            ))}
          </div>
        ))}
      </div>
      <div
        className={s.tools}
        onPointerEnter={() => preview(current)}
        onFocus={() => preview(current)}
      >
        <a
          href={directory.href}
          onClick={close}
          aria-current={current === "directory" ? "page" : undefined}
        >
          {directory.label}
          <UiIcon name="arrowRight" />
        </a>
        {panel && (
          <>
            <button type="button" onClick={() => panel("index")}>
              Index <UiIcon name="menu" />
            </button>
            <button type="button" onClick={() => panel("search")}>
              Search <UiIcon name="search" />
            </button>
            <button type="button" onClick={() => panel("foundry", "repos")}>
              GitHub <UiIcon name="arrowRight" />
            </button>
          </>
        )}
      </div>
    </>
  );
}

export default function WebsiteMenu({
  expanded,
  setExpanded,
  open,
  current,
  className = "",
}) {
  const nav = useRef(null),
    trigger = useRef(null);
  const id = useId();
  useEffect(() => {
    if (!expanded) return;
    const dismiss = (e) => {
      if (!nav.current?.contains(e.target)) setExpanded(false);
    };
    const escape = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        setExpanded(false);
        trigger.current?.focus();
      }
    };
    document.addEventListener("focusin", dismiss);
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("keydown", escape);
      document.removeEventListener("focusin", dismiss);
      document.removeEventListener("pointerdown", dismiss);
    };
  }, [expanded, setExpanded]);
  function close() {
    trigger.current?.focus({ preventScroll: true });
    setExpanded(false);
  }
  function panel(...args) {
    close();
    open(...args);
  }
  return (
    <div className={s.root + " " + className} ref={nav}>
      <button
        type="button"
        ref={trigger}
        aria-expanded={expanded}
        aria-controls={expanded ? id : undefined}
        onClick={() => setExpanded(!expanded)}
      >
        Website <UiIcon name={expanded ? "chevronUp" : "chevronDown"} />
      </button>
      {expanded && (
        <nav id={id} aria-label="Website pages" className={s.menu}>
          <Pages current={current} close={close} panel={open ? panel : null} />
        </nav>
      )}
    </div>
  );
}

export function RoomWebsite({ current }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <WebsiteMenu
      current={current}
      expanded={expanded}
      setExpanded={setExpanded}
      className={s.reading}
    />
  );
}
