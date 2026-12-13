"use client";
import { useEffect, useRef } from "react";
import UiIcon from "./UiIcon";
import s from "./TideStation.module.css";
const pages = [
  ["All work", "/#work"],
  ["Skills", "/rooms/skills"],
  ["Journey", "/rooms/journey"],
  ["Résumé", "/resume"],
  ["About me", "/rooms/about"],
  ["After hours", "/rooms/music"],
  ["Writing", "/rooms/writing"],
  ["Social posts", "/rooms/socials"],
  ["Full story", "/story"],
  ["Contact", "/rooms/contact"],
];
export default function TideWebsite({ expanded, setExpanded, open }) {
  const nav = useRef(null),
    trigger = useRef(null);
  useEffect(() => {
    if (!expanded) return;
    const dismiss = (e) => {
      if (!nav.current.contains(e.target)) setExpanded(false);
    };
    const escape = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        setExpanded(false);
        trigger.current.focus();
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
  function panel(id) {
    trigger.current.focus();
    setExpanded(false);
    open(id);
  }
  return (
    <div className={s.web} ref={nav}>
      <button
        ref={trigger}
        aria-expanded={expanded}
        aria-controls="site-index"
        onClick={() => setExpanded(!expanded)}
      >
        Website <UiIcon name={expanded ? "chevronUp" : "chevronDown"} />
      </button>
      {expanded && (
        <nav id="site-index" aria-label="Website pages" className={s.pages}>
          <button onClick={() => panel("index")}>
            Index <UiIcon name="menu" />
          </button>
          <button onClick={() => panel("search")}>
            Search <UiIcon name="search" />
          </button>
          {pages.map(([name, href]) => (
            <a key={name} href={href} onClick={() => setExpanded(false)}>
              {name} <UiIcon size={14} />
            </a>
          ))}
          <button onClick={() => panel("foundry")}>
            Projects <UiIcon name="arrowRight" />
          </button>
          <button
            onClick={() => {
              trigger.current.focus();
              setExpanded(false);
              open("foundry", "repos");
            }}
          >
            GitHub <UiIcon name="arrowRight" />
          </button>
        </nav>
      )}
    </div>
  );
}
