"use client";
import { useEffect, useId, useRef, useState } from "react";
import {
  directory,
  exploreRoomHref,
  roomPages,
  websiteGroups,
} from "../../lib/website-pages.mjs";
import { TideShelf, SocialLinks } from "./TideShelf";
import UiIcon from "./UiIcon";
import s from "./WebsiteMenu.module.css";

const room = (id) => roomPages.find((page) => page.id === id);

// The room runs in its own document. Filters, project anchors and media stay
// independent of the camera URL. A visitor can still leave via a full link.
function LiveRoom({ page, back }) {
  const [status, setStatus] = useState("loading");
  useEffect(() => {
    if (status !== "loading") return;
    const timeout = setTimeout(() => setStatus("error"), 12000);
    return () => clearTimeout(timeout);
  }, [status]);
  function connect(event) {
    const frame = event.currentTarget;
    const doc = frame.contentDocument;
    if (!doc?.getElementById("room-content")) return setStatus("error");
    doc.documentElement.dataset.roomInset = "true";
    doc.addEventListener("keydown", (e) => {
      if (
        e.key !== "Escape" ||
        e.defaultPrevented ||
        doc.querySelector("dialog[open]")
      )
        return;
      e.preventDefault();
      back();
    });
    doc.addEventListener("click", (e) => {
      const link = e.target.closest?.("a[href]");
      if (
        !link ||
        e.defaultPrevented ||
        e.button !== 0 ||
        e.metaKey ||
        e.ctrlKey ||
        e.shiftKey ||
        e.altKey ||
        link.target ||
        link.hasAttribute("download")
      )
        return;
      const url = new URL(link.href);
      if (!["http:", "https:"].includes(url.protocol)) return;
      if (
        url.origin === location.origin &&
        url.pathname === doc.location.pathname &&
        url.search === doc.location.search &&
        url.hash
      )
        return;
      e.preventDefault();
      location.assign(url.href);
    });
    setStatus("ready");
  }
  return (
    <div className={s.reader} aria-busy={status === "loading"}>
      {status === "loading" && <span role="status">Opening {page.label}…</span>}
      {status === "error" && (
        <span role="status">
          Couldn’t load {page.label}. Use Open page to try again.
        </span>
      )}
      <iframe src={page.href} title={"Live · " + page.label} onLoad={connect} />
    </div>
  );
}

function Pages({
  current,
  preferred,
  close,
  panel,
  journey,
  project,
  fromShelf,
}) {
  const [active, select] = useState(() =>
    project
      ? { ...room("work"), href: room("work").href + "#project-" + project }
      : room(preferred) || room(current) || roomPages[0],
  );
  const [live, setLive] = useState(!!project);
  const previewButton = useRef(null),
    liveButton = useRef(null);
  const hovering = useRef(null);
  const pinned = useRef(false);
  useEffect(() => {
    if (project) liveButton.current?.focus({ preventScroll: true });
    else if (fromShelf) previewButton.current?.focus({ preventScroll: true });
  }, [project, fromShelf]);
  const walk = journey?.(active.id);
  const cancel = () => clearTimeout(hovering.current);
  useEffect(() => cancel, []);
  function showLive(value) {
    cancel();
    if (!value) select(room(active.id));
    setLive(value);
    (value ? liveButton : previewButton).current?.focus({
      preventScroll: true,
    });
  }
  function choose(e, page) {
    cancel();
    select(page);
    pinned.current = true;
    e.currentTarget.closest("nav").scrollTop = 0;
    // Let keyboard users reach Live and Open page without changing selection
    // by tabbing backwards through the other rooms.
    if (e.detail === 0) liveButton.current?.focus({ preventScroll: true });
  }
  const label = active.label;
  return (
    <div
      className={s.contents + " room-tone"}
      data-room={active.id}
      data-live={live}
      onKeyDown={(e) => {
        if (live && e.key === "Escape") {
          e.preventDefault();
          e.stopPropagation();
          showLive(false);
        }
      }}
    >
      <div className={s.toolbar}>
        <div className={s.modes} role="group" aria-label="Page view">
          <button
            type="button"
            ref={previewButton}
            aria-pressed={!live}
            onClick={() => showLive(false)}
          >
            Preview
          </button>
          <button
            type="button"
            ref={liveButton}
            aria-pressed={live}
            onClick={() => showLive(true)}
          >
            <i aria-hidden="true" /> Live
          </button>
        </div>
        <a
          href={active.href}
          onClick={close}
          aria-label={"Open " + label + " full page"}
        >
          Open page <UiIcon />
        </a>
        <button type="button" onClick={close} aria-label="Close website menu">
          <UiIcon name="close" size={19} />
        </button>
      </div>
      {!live && panel && <SocialLinks inside />}
      {live ? (
        <LiveRoom page={active} back={() => showLive(false)} />
      ) : (
        <>
          <div className={s.browser}>
            <div className={s.feature}>
              <button
                type="button"
                className={s.cover}
                onClick={() => showLive(true)}
                aria-label={"Use " + label + " live"}
              >
                <img
                  src={"/room-previews/" + active.id + ".webp"}
                  key={active.id}
                  alt=""
                  width="720"
                  height="446"
                />
                <span aria-live="polite">
                  <strong key={active.id}>{label}</strong>
                  <UiIcon name="arrowRight" size={19} />
                </span>
              </button>
              {walk ? (
                <button
                  type="button"
                  className={s.visit}
                  onClick={() => {
                    close();
                    walk.go();
                  }}
                >
                  <UiIcon name="globe" />
                  {walk.label}
                </button>
              ) : (
                <a
                  className={s.visit}
                  href={exploreRoomHref(active.id)}
                  onClick={close}
                >
                  <UiIcon name="globe" />
                  Find in Explore
                </a>
              )}
            </div>
            <div className={s.chapters}>
              {websiteGroups.map(({ title, pages }) => (
                <div key={title} role="group" aria-label={title}>
                  <span className={s.label}>{title}</span>
                  {pages.map((page) =>
                    room(page.id) ? (
                      <button
                        type="button"
                        key={page.id}
                        aria-pressed={active.id === page.id}
                        onPointerEnter={(e) => {
                          if (e.pointerType !== "mouse" || pinned.current)
                            return;
                          cancel();
                          hovering.current = setTimeout(
                            () => select(page),
                            130,
                          );
                        }}
                        onPointerLeave={cancel}
                        onFocus={(e) => {
                          if (e.currentTarget.matches(":focus-visible")) {
                            cancel();
                            select(page);
                          }
                        }}
                        onClick={(e) => choose(e, page)}
                      >
                        {page.label}
                        <span aria-hidden="true" />
                      </button>
                    ) : (
                      <a
                        key={page.id}
                        href={page.href}
                        aria-current={page.id === current ? "page" : undefined}
                        onClick={close}
                      >
                        {page.label}
                        <UiIcon size={13} />
                      </a>
                    ),
                  )}
                </div>
              ))}
            </div>
          </div>
          <div className={s.tools}>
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
                  Repos <UiIcon name="arrowRight" />
                </button>
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
}

export default function WebsiteMenu({
  expanded,
  setExpanded,
  open,
  current,
  preferred,
  project,
  opener,
  shelf,
  journey,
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
        (opener?.isConnected ? opener : trigger.current)?.focus({
          preventScroll: true,
        });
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
  }, [expanded, setExpanded, opener]);
  function close() {
    (opener?.isConnected ? opener : trigger.current)?.focus({
      preventScroll: true,
    });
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
      {shelf && (
        <TideShelf
          key={shelf.place}
          place={shelf.place}
          hidden={expanded}
          mode={shelf.mode}
          stop={shelf.stop}
          expanded={shelf.selected}
          open={(page, opener) => setExpanded({ page, opener })}
        />
      )}
      {expanded && (
        <nav id={id} aria-label="Website pages" className={s.menu}>
          <Pages
            project={project}
            fromShelf={!!shelf?.selected}
            preferred={preferred}
            journey={journey}
            current={current}
            close={close}
            panel={open ? panel : null}
          />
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
