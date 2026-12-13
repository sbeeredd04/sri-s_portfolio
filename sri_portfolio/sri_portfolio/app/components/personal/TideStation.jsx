"use client";
import { useState, useRef, useEffect, useLayoutEffect } from "react";
import dynamic from "next/dynamic";
import Chapters, { Signature } from "./TideChapters";
import TideItinerary from "./TideItinerary";
import TideEntrance from "./TideEntrance";
import TideWebsite from "./TideWebsite";
import TideNotes, { cycleItem } from "./TideNotes";
import { tour } from "../../lib/tide-tour.mjs";
import { stops, stopAt } from "../../lib/tide-stops.mjs";
import { destinations, skyTime } from "../../lib/night-line.mjs";
import { islands, survey } from "../../lib/tide-survey.mjs";
import { tideAddress, tideRoute } from "../../lib/tide-route.mjs";
import { worldTime } from "../../lib/world-time.mjs";
import { fallbackWeather, weatherOverride } from "../../lib/weather.mjs";
import useSoundscape from "./useSoundscape";
import useWeather from "./useWeather";
import UiIcon from "./UiIcon";
import { Joystick, GraphicsBoundary } from "./NightWalk";
import controls from "./NightWalk.module.css";
import s from "./TideStation.module.css";
const Scene = dynamic(() => import("./TideScene"), { ssr: false });
const NightPanel = dynamic(() => import("./NightPanel"));
const movements = [
  "w",
  "s",
  "a",
  "d",
  "arrowup",
  "arrowdown",
  "arrowleft",
  "arrowright",
  "shift",
];
export default function TideStation({ explore = false, initial, clock }) {
  const [route, setRoute] = useState(initial),
    { mode, panel, place } = route;
  const [now, setNow] = useState(clock),
    [light, setLight] = useState("live");
  const [preview, setPreview] = useState(null),
    [paused, setPaused] = useState(false);
  const [visible, setVisible] = useState(true),
    [status, setStatus] = useState("loading");
  const dock = useRef(null),
    intro = useRef(false);
  const [itinerary, showItinerary] = useState(false);
  const [guided, setGuided] = useState(-1),
    [following, setFollowing] = useState(false),
    [remaining, setRemaining] = useState(null),
    [firstPerson, setFirstPerson] = useState(false);
  const destination = tour[guided];
  const arrived =
    destination &&
    mode === "desk" &&
    place === destination.place &&
    (route.stop || "desk") === destination.id;
  const [distance, setDistance] = useState(null);
  const [menu, setMenu] = useState(false),
    [hidden, setHidden] = useState(false),
    [near, setNear] = useState("desk"),
    [item, setItem] = useState(0),
    [hint, setHint] = useState(true);
  const wrap = useRef(null),
    stage = useRef(null),
    sample = useRef(null),
    stick = useRef({ x: 0, d: 0 }),
    focus = useRef(null),
    drag = useRef(null);
  const live = useWeather({ readQuery: false }),
    weather = preview || live || fallbackWeather;
  const audio = useSoundscape(
    mode === "world"
      ? "planet"
      : destinations.find((i) => i.id === place)?.biome || "studio",
    null,
    null,
    weather,
    { autoStart: false },
  );
  const viewHref = (next) => {
    const [path, hash] = tideAddress(next).split("#");
    const url = new URL(path, "https://bay.invalid");
    if (next.tour) url.searchParams.set("tour", "1");
    if (light !== "live") url.searchParams.set("light", light);
    if (preview) url.searchParams.set("weather", preview.kind);
    return url.pathname + url.search + (hash ? "#" + hash : "");
  };
  const sky = light === "live" ? skyTime(now.altitude) : light;
  const [ctl] = useState(() => ({
    mode: initial.mode,
    stop: initial.stop,
    nearby: setNear,
    remaining: setRemaining,
    distance: setDistance,
    view: initial.mode,
    place: initial.place,
    id: initial.place,
    sequence: 0,
    progress: 0,
    pins: {},
    held: new Set(),
    taps: new Map(),
    ready: false,
    fail() {
      setStatus("error");
    },
    done() {
      this.ready = true;
      setStatus("ready");
    },
    location(id) {
      if (!explore) return;

      if (this.place !== id) {
        this.place = this.id = id;
        const url = new URL(location.href);
        if (id === "home") url.searchParams.delete("place");
        else url.searchParams.set("place", id);
        history.replaceState(history.state, "", url);
      }
      setRoute((prev) => (prev.place === id ? prev : { ...prev, place: id }));
    },
  }));
  const blocked = !visible || !!panel || menu || itinerary;
  const stop = stopAt(place, mode === "desk" ? route.stop : near);
  const list = stops[place];
  const reset = () => {
    ctl.held.clear();
    ctl.taps.clear();
    stick.current.x = stick.current.d = 0;
    drag.current = null;
  };
  const update = (newRoute, replace = false) => {
    const href = viewHref(newRoute);
    history[replace ? "replaceState" : "pushState"](
      { bayPanel: !!newRoute.panel && (!replace || !!history.state?.bayPanel) },
      "",
      href,
    );
    setMenu(false);
    setRoute(newRoute);
  };
  const open = (id, tab = "projects", replace = false) => {
    if (!panel) focus.current = document.activeElement;
    reset();
    update({ ...route, panel: id, tab: tab || "projects" }, replace || !!panel);
  };
  const restore = () =>
    requestAnimationFrame(() => {
      const el = focus.current;
      (el?.isConnected ? el : stage.current)?.focus({ preventScroll: true });
    });
  const close = () => {
    if (history.state?.bayPanel) history.back();
    else {
      update({ ...route, panel: "" }, true);
      restore();
    }
  };
  function detour() {
    ctl.guide = null;
    setFollowing(false);
  }
  function command(id, view, spawn, stop) {
    detour();
    reset();
    setItem(0);
    if (view === "desk") {
      setHidden(false);
      setNear(stop || "desk");
    } else if (spawn) setNear("desk");
    Object.assign(ctl, {
      id,
      place: id,
      view,
      mode: view,
      stop,
      reset: spawn,
      sequence: ctl.sequence + 1,
    });
  }
  function go(id, view = "walk", spawn = true, stop) {
    const next = { ...route, mode: view, place: id, stop, panel: "" };
    if (!explore) {
      location.assign(viewHref(next));
      return;
    }
    command(id, view, spawn, stop);
    setPaused(false);
    update(next, !!panel);
    stage.current.focus({ preventScroll: true });
  }
  function visit(id) {
    if (id === "world") go(place, "world", false);
    else if (id === "studio") go("home", "desk");
    else go(place);
  }
  function finishLeg(dest) {
    go(dest.place, "desk", false, dest.id === "desk" ? undefined : dest.id);
    setHidden(false);
  }
  function endTour() {
    showItinerary(false);
    detour();
    setGuided(-1);
  }
  function guideTo(index) {
    if (index >= tour.length) {
      endTour();
      // The last pair of binoculars opens onto the city and contact link.
      select(1);
      return;
    }
    if (mode !== "walk") go(place, "walk", false);
    reset();
    setHint(false);
    setPaused(false);
    setRemaining(null);
    setHidden(false);
    setGuided(index);
    ctl.guide = tour[index];
    setFollowing(true);
  }
  const select = (n = item + 1) => {
    setHidden(false);
    setItem(cycleItem(place, stop, n));
  };
  const inspect = (id = stop.id) =>
    go(place, "desk", false, id === "desk" ? undefined : id);
  const nextStop = () =>
    inspect(list[(list.indexOf(stop) + 1) % list.length].id);
  const exit = () => go(place, "walk", false);
  const pause = () => {
    reset();
    setPaused((v) => !v);
  };
  useLayoutEffect(() => {
    ctl.item = item;
    ctl.firstPerson = firstPerson;
    ctl.arrived = finishLeg;
    ctl.detour = detour;
    ctl.hidden = hidden;
    ctl.select = select;
    ctl.focusDesk = inspect;
    if (blocked || paused) reset();
  });
  useEffect(() => {
    setPreview(weatherOverride(location.search));
    const angle = new URLSearchParams(location.search).get("light");
    if (["day", "night", "dusk"].includes(angle)) setLight(angle);
    const time = () => setNow(worldTime(new Date()));
    time();
    const timer = setInterval(time, 15000);
    const sync = () => {
      const b = wrap.current?.getBoundingClientRect();
      if (!b) return;
      setVisible(!document.hidden && b.bottom > 0 && b.top < innerHeight);
      if (!explore) {
        const progress = Math.max(0, Math.min(3.24, -b.top / (b.height / 4)));
        ctl.progress = progress;
        const chapter = islands[Math.round(progress)].id;
        if (ctl.place !== chapter) {
          ctl.place = chapter;
          setRoute((last) => ({ ...last, place: chapter }));
        }
        wrap.current.style.setProperty(
          "--journey",
          String(Math.min(3, progress)),
        );
      }
    };
    const back = () => {
      showItinerary(false);
      const next = tideRoute(new URLSearchParams(location.search), explore);
      if (!explore) next.place = ctl.place;
      if (
        explore &&
        (ctl.mode !== next.mode ||
          ctl.place !== next.place ||
          ctl.stop !== next.stop)
      )
        command(next.place, next.mode, ctl.place !== next.place, next.stop);
      setRoute(next);
      if (!next.panel) restore();
    };
    sync();
    document.addEventListener("visibilitychange", sync);
    window.addEventListener("resize", sync);
    window.addEventListener("scroll", sync, { passive: true });
    window.addEventListener("blur", reset);
    window.addEventListener("popstate", back);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", sync);
      window.removeEventListener("resize", sync);
      window.removeEventListener("scroll", sync);
      window.removeEventListener("blur", reset);
      window.removeEventListener("popstate", back);
    };
  }, [ctl, explore]);
  useEffect(() => {
    if (explore && status === "ready" && !intro.current) {
      intro.current = true;
      if (
        new URLSearchParams(location.search).get("tour") === "1" &&
        mode === "walk" &&
        !panel
      ) {
        const url = new URL(location.href);
        url.searchParams.delete("tour");
        history.replaceState(history.state, "", url);
        guideTo(0);
      }
    }
    if (!explore || status !== "ready" || !hint) return;
    const t = setTimeout(() => setHint(false), 8000);
    return () => clearTimeout(t);
  }, [explore, status, hint]);
  useEffect(() => {
    if (blocked) return;
    const key = (e) => {
      if (e.defaultPrevented && e.type === "keydown") return;
      if (
        e.metaKey ||
        e.altKey ||
        e.ctrlKey ||
        e.target.closest?.(
          "dialog,input,select,textarea,audio,[contenteditable]",
        )
      )
        return;
      const k = e.key.toLowerCase();
      if (e.type === "keyup") {
        ctl.held.delete(k);
        return;
      }
      if (k === "/" && !e.repeat) {
        e.preventDefault();
        open("search");
        return;
      }
      if (!explore) return;
      if (k === "p" && !e.repeat) {
        pause();
        return;
      }
      if (k === "escape" && !e.repeat) {
        if (paused) pause();
        else if (following) detour();
        else if (mode !== "walk") exit();
        else location.assign(viewHref({ place, mode: "scroll" }));
        return;
      }
      if (paused) return;
      if (k === "v" && !e.repeat && mode === "walk") {
        setFirstPerson((v) => !v);
        return;
      }
      if (k === "r" && !e.repeat) {
        ctl.center?.();
        return;
      }
      if (k === "e" && !e.repeat) {
        if (following) {
          finishLeg(destination);
          return;
        }
        if (mode === "walk") inspect();
        else if (mode === "desk") select();
        else exit();
        return;
      }
      if (mode === "desk" && (k === "arrowright" || k === "arrowleft")) {
        e.preventDefault();
        select(item + (k === "arrowright" ? 1 : -1));
        return;
      }
      if (!movements.includes(k)) return;
      e.preventDefault();
      if (mode !== "walk" && k !== "shift") exit();
      ctl.held.add(k);
      if (!e.repeat) ctl.taps.set(k, 0.12);
      setHint(false);
    };
    window.addEventListener("keydown", key);
    window.addEventListener("keyup", key);
    return () => {
      window.removeEventListener("keydown", key);
      window.removeEventListener("keyup", key);
    };
  });
  const pointer = {
    onPointerDown(e) {
      if (!e.isPrimary || e.button !== 0 || paused) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      drag.current = { x: e.clientX, y: e.clientY, length: 0 };
      stage.current.focus({ preventScroll: true });
    },
    onPointerMove(e) {
      const p = drag.current;
      if (!p || !e.isPrimary) return;
      const x = e.clientX - p.x,
        y = e.clientY - p.y;
      p.length += Math.hypot(x, y);
      p.x = e.clientX;
      p.y = e.clientY;
      if (p.length > 4) {
        ctl.look?.(x, y);
        setHint(false);
      }
    },
    onPointerUp(e) {
      if (!e.isPrimary) return;
      if (drag.current?.length <= 4) ctl.tap?.(e.clientX, e.clientY);
      drag.current = null;
    },
    onPointerCancel: reset,
    onWheel(e) {
      if (!paused) ctl.zoom?.(e.deltaY);
    },
  };
  const listen = (
    <button
      className={s.sound}
      onClick={audio.toggle}
      aria-label={audio.enabled ? "Mute sound" : "Listen to this world"}
      aria-pressed={audio.enabled}
      data-quiet
    >
      <UiIcon name={audio.enabled ? "muted" : "sound"} size={21} />
    </button>
  );
  const ready = status === "ready";
  useLayoutEffect(() => {
    const bar = dock.current;
    if (!bar || bar.hidden) return;
    const active = bar.querySelector(
      'button[aria-current],button[aria-label="World"][aria-pressed="true"]',
    );
    if (!active) return;
    const sync = () => {
      bar.style.setProperty("--tab-x", active.offsetLeft + "px");
      bar.style.setProperty("--tab-width", active.offsetWidth + "px");
      bar.style.setProperty("--tab-y", active.offsetTop + "px");
      bar.dataset.positioned = "true";
    };
    sync();
    const observer = new ResizeObserver(sync);
    observer.observe(bar);
    for (const el of bar.children) observer.observe(el);
    return () => observer.disconnect();
  }, [mode, place, paused]);
  return (
    <section
      ref={wrap}
      id="tide"
      aria-label={
        explore ? "Explore the waterfront" : "A portfolio in four chapters"
      }
      data-theme={place}
      className={explore ? s.full : s.scroll}
    >
      <div className={s.stage} ref={stage} tabIndex={-1}>
        <div
          className={s.scene}
          data-ready={ready}
          {...(explore ? pointer : {})}
        >
          {status !== "error" && (
            <GraphicsBoundary fail={ctl.fail}>
              <Scene
                {...{ ctl, stick, explore, weather, sky, paused, sample }}
                view={mode}
                solar={light === "live" ? now.direction : null}
                drive={audio.drive}
                active={!blocked}
                still={paused || audio.reducedMotion}
              />
            </GraphicsBoundary>
          )}
          {!ready && (
            <div className={s.loading} role="status">
              {status === "error" ? (
                <>
                  3D is unavailable. <a href="/story">Read the story</a>
                  <a href="/#work">See the work</a>
                </>
              ) : (
                <TideEntrance />
              )}
            </div>
          )}
        </div>
        <header className={s.bar}>
          <a
            className={s.brand}
            href="/#home"
            aria-label="Sri Ujjwal Reddy, Home"
          >
            <Signature loading={status === "loading"} />
          </a>
          <nav aria-label="View" className={s.switch}>
            <a
              aria-current={!explore ? "page" : undefined}
              href={viewHref({ place, mode: "scroll" })}
            >
              Scroll
            </a>
            <a
              aria-current={explore ? "page" : undefined}
              href={viewHref({ place, mode: "walk" })}
            >
              Explore
            </a>
          </nav>
          <div className={s.links}>
            <button onClick={() => open("foundry")}>Work</button>
            <a href="/resume">Résumé</a>
            <TideWebsite expanded={menu} setExpanded={setMenu} open={open} />
          </div>
        </header>
        <div className={s.tools}>
          {(!explore || mode === "desk") && listen}
          {explore && mode === "walk" && (
            <button
              aria-label={
                firstPerson ? "Third-person view" : "First-person view"
              }
              aria-pressed={firstPerson}
              title="Switch camera · V"
              onClick={() => setFirstPerson((v) => !v)}
            >
              <UiIcon name="camera" size={18} />
            </button>
          )}
          {explore && mode === "desk" && (
            <button
              aria-label="Recenter camera"
              title="Recenter camera · R"
              onClick={() => ctl.center?.()}
            >
              <UiIcon name="replay" size={17} />
            </button>
          )}
          <button
            onClick={() => open("settings")}
            aria-label="View & sound"
            title={"San Francisco · " + now.label}
          >
            <span>{light === "live" ? now.label : "SF · " + light}</span>
            <UiIcon size={17} name="sliders" />
          </button>
          {explore && (
            <button aria-label={paused ? "Resume" : "Pause"} onClick={pause}>
              <UiIcon name={paused ? "play" : "pause"} />
            </button>
          )}
        </div>
        {explore ? (
          <>
            <div className={s.world}>
              {mode === "world" &&
                ready &&
                islands.map((i) => (
                  <button
                    key={i.id}
                    aria-label={"Visit " + i.label}
                    ref={(el) => {
                      ctl.pins[i.id] = el;
                    }}
                    onClick={() => go(i.id)}
                  >
                    {i.label} <UiIcon size={14} />
                  </button>
                ))}
            </div>
            {mode === "walk" && ready && (
              <div className={controls.layer + " " + s.walk}>
                <Joystick stick={stick} disabled={paused || blocked} />
              </div>
            )}
            {ready && mode !== "world" && !paused && (
              <TideNotes
                {...{
                  route,
                  distance,
                  stop,
                  item,
                  select,
                  inspect,
                  open,
                  hidden,
                  setHidden,
                }}
                guide={
                  destination
                    ? {
                        following,
                        index: guided,
                        target: {
                          ...destination,
                          label: survey[destination.place].label,
                        },
                        remaining,
                        count: tour.length,
                        skip: () => finishLeg(destination),
                      }
                    : undefined
                }
                motion={!audio.reducedMotion}
                suspended={blocked}
              />
            )}
            {ready && !paused && mode !== "world" && (
              <div className={s.tour}>
                {following ? (
                  <button onClick={detour}>
                    <UiIcon name="pause" />
                    Stop walking
                  </button>
                ) : arrived ? (
                  <button
                    aria-haspopup="dialog"
                    onClick={() => showItinerary(true)}
                  >
                    Tour {guided + 1} / {tour.length}{" "}
                    <UiIcon name="chevronDown" />
                  </button>
                ) : (
                  <button onClick={() => guideTo(Math.max(0, guided))}>
                    <UiIcon name={destination ? "arrowRight" : "globe"} />
                    {destination ? "Resume tour" : "Take the tour"}
                    {destination && (
                      <small>
                        {guided + 1} / {tour.length}
                      </small>
                    )}
                  </button>
                )}
                {destination && (
                  <button onClick={endTour} aria-label="End tour">
                    <UiIcon name="close" />
                  </button>
                )}
              </div>
            )}
            {itinerary && arrived && (
              <TideItinerary
                current={guided}
                close={() => showItinerary(false)}
                walk={guideTo}
              />
            )}
            {ready && (
              <div
                className={s.actions}
                data-mode={mode}
                data-guided={!!arrived}
              >
                {paused ? (
                  <span role="status">Paused</span>
                ) : mode === "world" ? (
                  <button onClick={exit}>Return to walk</button>
                ) : following ? (
                  hidden ? (
                    <button onClick={() => finishLeg(destination)}>
                      Skip walk <UiIcon />
                    </button>
                  ) : null
                ) : mode === "desk" ? (
                  <>
                    <button onClick={exit}>
                      <UiIcon name="arrowLeft" /> Walk
                    </button>
                    {arrived ? (
                      <button onClick={() => guideTo(guided + 1)}>
                        {tour[guided + 1]
                          ? "Next · " + tour[guided + 1].title
                          : "Finish tour"}
                        <UiIcon name="arrowRight" />
                      </button>
                    ) : (
                      <button onClick={nextStop}>
                        {list[(list.indexOf(stop) + 1) % list.length].title}
                        <UiIcon name="arrowRight" />
                      </button>
                    )}
                    <button onClick={() => visit("world")} aria-label="World">
                      <UiIcon name="globe" />
                    </button>
                  </>
                ) : (
                  <>
                    {hint && (
                      <span>
                        WASD to walk · Drag to look · V for first person
                      </span>
                    )}
                    <button onClick={() => inspect()}>
                      <kbd aria-hidden="true">E</kbd> {stop.title}
                      <UiIcon />
                    </button>
                  </>
                )}
              </div>
            )}
            <nav
              ref={dock}
              aria-label="Waterfront destinations"
              hidden={mode === "desk" && !paused}
              className={s.dock}
            >
              <button
                aria-label="World"
                aria-pressed={mode === "world"}
                onClick={() => (mode === "world" ? exit() : visit("world"))}
              >
                <UiIcon name="globe" size={17} />
                <span>World</span>
              </button>
              {islands.map((i) => (
                <button
                  key={i.id}
                  aria-current={
                    place === i.id && mode !== "world" ? "location" : undefined
                  }
                  onClick={() => go(i.id)}
                >
                  {i.label}
                </button>
              ))}
              {!(mode === "desk" && paused) && listen}
            </nav>
          </>
        ) : null}
        <a className={s.skip} href="/story">
          Read the full story
        </a>
        {explore && (
          <span className="sr-only" role="status">
            {survey[place].label} ·{" "}
            {mode === "desk"
              ? stop.title
              : mode === "world"
                ? "World map"
                : "Walk with WASD. Drag to look. Press E to inspect."}
          </span>
        )}
        {panel && (
          <NightPanel
            route={route}
            close={close}
            open={open}
            visit={visit}
            settings={{
              tide: true,
              audio,
              light,
              setLight,
              weather,
              preview,
              setPreview,
              paused,
              setPaused,
              sample: sample.current,
            }}
          />
        )}
      </div>
      {!explore && <Chapters open={open} place={place} viewHref={viewHref} />}
    </section>
  );
}
