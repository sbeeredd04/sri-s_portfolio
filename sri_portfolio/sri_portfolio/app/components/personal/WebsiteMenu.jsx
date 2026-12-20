"use client";
import { useEffect, useId, useRef, useState } from "react";
import {
  directory,
  exploreRoomHref,
  roomPages,
  websiteGroups,
} from "../../lib/website-pages.mjs";
import { TideShelf, SocialLinks } from "./TideShelf";
import SiteIcon from "./SiteIcon";
import {
  liveSites,
  pageForMenu,
  roomHints,
} from "../../lib/site-directory.mjs";
import UiIcon from "./UiIcon";
import TideReader from "./TideReader";
import s from "./WebsiteMenu.module.css";

const room = (id) => roomPages.find((page) => page.id === id);
const coverFor = (page) =>
  (page.embeddable ? "/project-previews/" : "/room-previews/") +
  page.id +
  ".webp";

// The room runs in its own document. Filters, project anchors and media stay
// independent of the camera URL. A visitor can still leave via a full link.
function LiveRoom({ page, back, onReading, returnToWorld = back }) {
  const [status, setStatus] = useState("loading");
  useEffect(() => {
    if (status !== "loading") return;
    const timeout = setTimeout(() => setStatus("error"), 12000);
    return () => clearTimeout(timeout);
  }, [status]);
  function connect(event) {
    // Cross-origin site documents own their navigation. Do not inspect them
    // or proxy them into the portfolio origin.
    if (page.embeddable) return setStatus("ready");
    const frame = event.currentTarget;
    const doc = frame.contentDocument;
    if (!doc?.getElementById("room-content")) return setStatus("error");
    if (page.id === "writing") {
      const { pathname, hash } = doc.location;
      const title = doc.querySelector("h1")?.textContent?.trim();
      onReading?.(
        pathname.startsWith("/fieldnotes/") && title
          ? { ...page, label: title, href: pathname }
          : { ...room("writing"), href: pathname + hash },
      );
    }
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
      // A note may be opened at the bindery or the lab. Keep the original
      // camera and progress when a world already exists behind the reader.
      if (returnToWorld && link.hasAttribute("data-return-world")) {
        e.preventDefault();
        returnToWorld();
        return;
      }
      // Keep both normal and reduced-motion reading journeys in this frame.
      if (
        page.id === "writing" &&
        url.origin === location.origin &&
        (url.pathname.startsWith("/fieldnotes/") ||
          url.pathname === "/rooms/writing")
      )
        return;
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
    <div
      className={s.reader}
      data-room={page.id}
      aria-busy={status === "loading"}
    >
      {status === "loading" && <span role="status">Opening {page.label}…</span>}
      {status === "error" && (
        <span role="status">
          Couldn’t load {page.label}. Use{" "}
          {page.embeddable ? "Open site" : "Open page"} to try again.
        </span>
      )}
      {status !== "error" && (
        <iframe
          data-room-reader=""
          src={page.href}
          title={"Live · " + page.label}
          referrerPolicy="strict-origin-when-cross-origin"
          sandbox={
            page.embeddable
              ? "allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox"
              : undefined
          }
          onError={() => setStatus("error")}
          onLoad={connect}
        />
      )}
    </div>
  );
}

function Pages({
  id,
  current,
  preferred,
  close,
  panel,
  journey,
  project,
  site,
  opener,
}) {
  const [active, select] = useState(() =>
    pageForMenu({ project, site, preferred, current }),
  );
  const [reader, setReader] = useState(() =>
    project || site ? { direct: true, opener } : null,
  );
  const liveButton = useRef(null);
  const cover = useRef(null);
  const hovering = useRef(null);
  // Keep explicit selections pinned even if the pointer rests over another page.
  const pinned = useRef(Boolean(project || site));
  const external = active.embeddable;
  const walk = !external && journey?.(active.id);
  const cancel = () => clearTimeout(hovering.current);
  useEffect(() => cancel, []);
  function showLive(event) {
    cancel();
    pinned.current = true;
    const trigger = event.currentTarget;
    // The sticky Live button can outlast the preview on small screens.
    const useCover =
      trigger === liveButton.current &&
      cover.current.getBoundingClientRect().top >=
        trigger.getBoundingClientRect().bottom;
    setReader({ opener: useCover ? cover.current : trigger, trigger });
  }
  function showPreview() {
    setReader(null);
    requestAnimationFrame(() => {
      const target = reader.trigger?.isConnected
        ? reader.trigger
        : liveButton.current;
      target?.focus({ preventScroll: true });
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
  function intent(page) {
    return {
      onPointerEnter(e) {
        if (e.pointerType !== "mouse" || pinned.current) return;
        cancel();
        hovering.current = setTimeout(() => select(page), 150);
      },
      onPointerLeave: cancel,
      onFocus(e) {
        if (e.currentTarget.matches(":focus-visible")) {
          cancel();
          select(page);
        }
      },
    };
  }
  const label = active.label;
  const locationLabel = external ? active.domain : active.href;
  const image = coverFor(active);
  const liveLink = external
    ? { target: "_blank", rel: "noopener noreferrer" }
    : {};

  return (
    <>
      <nav
        id={id}
        aria-label="Website pages"
        className={s.menu}
        hidden={!!reader?.direct}
      >
        <div className={s.contents + " room-tone"} data-room={active.id}>
          <div className={s.toolbar}>
            <div className={s.modes} role="group" aria-label="Page view">
              <button
                type="button"
                aria-pressed={!reader}
                onClick={(e) => e.currentTarget.closest("nav").scrollTo(0, 0)}
              >
                Preview
              </button>
              <button
                type="button"
                ref={liveButton}
                aria-pressed={!!reader}
                aria-haspopup="dialog"
                onClick={showLive}
              >
                <i aria-hidden="true" /> Live
              </button>
            </div>
            <span className={s.address} title={active.href}>
              <UiIcon name="globe" size={14} />
              {locationLabel}
            </span>
            <a
              href={active.href}
              {...liveLink}
              onClick={external ? undefined : close}
              aria-label={
                external
                  ? "Open " + active.domain + " in a new tab"
                  : "Open " + label + " full page"
              }
            >
              {external ? "Open site" : "Open page"} <UiIcon />
            </a>
            <button
              type="button"
              onClick={close}
              aria-label="Close website menu"
            >
              <UiIcon name="close" size={19} />
            </button>
          </div>
          {panel && <SocialLinks inside />}
          <div className={s.sites} role="group" aria-label="Live project sites">
            <span className={s.label}>Project sites</span>
            {liveSites.map((app) => (
              <button
                type="button"
                key={app.id}
                data-app={app.id}
                aria-pressed={active.id === app.id}
                aria-haspopup="dialog"
                title={"Use " + app.domain + " live"}
                {...intent(app)}
                onClick={(e) => {
                  choose(e, app);
                  showLive(e);
                }}
              >
                <SiteIcon id={app.id} size={18} />
                {app.label}
              </button>
            ))}
          </div>
          <div className={s.browser}>
            <div className={s.feature}>
              <button
                type="button"
                ref={cover}
                className={s.cover}
                aria-haspopup="dialog"
                onClick={showLive}
                aria-label={"Use " + label + " live"}
              >
                <img
                  src={image}
                  key={active.id}
                  alt=""
                  width="720"
                  height={external ? "533" : "446"}
                />
                <span className={s.caption} aria-live="polite">
                  <span key={active.id}>
                    <strong>{label}</strong>
                    <small>
                      {external ? active.domain : roomHints[active.id]}
                    </small>
                  </span>
                  <UiIcon name="arrowRight" size={18} />
                </span>
              </button>
              {external ? (
                <a
                  className={s.visit}
                  href={"/projects/" + active.id}
                  onClick={close}
                >
                  <UiIcon name="page" />
                  Read the case study
                </a>
              ) : walk ? (
                <button
                  type="button"
                  className={s.visit}
                  onClick={() => {
                    close();
                    walk.go();
                  }}
                >
                  <UiIcon name="route" />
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
                        {...intent(page)}
                        onClick={(e) => choose(e, page)}
                      >
                        <SiteIcon id={page.id} />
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
                        <SiteIcon id={page.id} />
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
        </div>
      </nav>
      {reader && (
        <TideReader
          page={active}
          opener={reader.opener}
          dismiss={close}
          inWorld={!!panel}
          escape={reader.direct ? close : showPreview}
          preview={showPreview}
          Reader={LiveRoom}
        />
      )}
    </>
  );
}

export default function WebsiteMenu({
  expanded,
  setExpanded,
  open,
  current,
  preferred,
  project,
  site,
  opener,
  shelf,
  journey,
  className = "",
}) {
  const nav = useRef(null),
    trigger = useRef(null);
  const id = useId();
  const roomToRead = expanded && shelf?.selected ? room(shelf.selected) : null;
  const reading =
    roomToRead?.id === "writing" && shelf.proof
      ? {
          ...roomToRead,
          href: "/fieldnotes/proof-of-a-fix",
          label: "Proof of a fix",
        }
      : roomToRead;
  const directoryOpen = expanded && !reading;
  useEffect(() => {
    if (!directoryOpen) return;
    // The native dialog owns Escape and restores focus on close. Do not
    // dismiss its directory when the browser restores a project opener.
    const inReader = () => nav.current?.querySelector("dialog");
    const dismiss = (e) => {
      if (!inReader() && !nav.current?.contains(e.target)) setExpanded(false);
    };
    const escape = (e) => {
      if (e.key === "Escape" && !inReader()) {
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
  }, [directoryOpen, setExpanded, opener]);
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
        aria-expanded={directoryOpen}
        aria-controls={directoryOpen ? id : undefined}
        onClick={() => setExpanded(!expanded)}
      >
        Website <UiIcon name={directoryOpen ? "chevronUp" : "chevronDown"} />
      </button>
      {shelf && shelf.mode !== "scroll" && (
        <TideShelf
          place={shelf.place}
          hidden={directoryOpen}
          mode={shelf.mode}
          preferred={preferred}
          open={(page, opener) => setExpanded({ page, opener })}
        />
      )}
      {reading && (
        <TideReader
          page={reading}
          opener={opener}
          dismiss={close}
          Reader={LiveRoom}
        />
      )}
      {directoryOpen && (
        <Pages
          id={id}
          opener={opener}
          project={project}
          site={site}
          preferred={preferred}
          journey={journey}
          current={current}
          close={close}
          panel={open ? panel : null}
        />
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
