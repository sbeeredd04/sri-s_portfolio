"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import {
  destinations,
  nightAddress,
  nightRoute,
  skyTime,
  travelKey,
} from "../../lib/night-line.mjs";
import { worldTime } from "../../lib/world-time.mjs";
import { islandViews } from "../../lib/line-islands.mjs";
import {
  fallbackWeather,
  weatherLabel,
  weatherOverride,
} from "../../lib/weather.mjs";
import useWeather from "./useWeather";
import useSoundscape from "./useSoundscape";
import UiIcon from "./UiIcon";
import PersonalSignature from "./PersonalSignature";
import NightWalk from "./NightWalk";
import s from "./NightStation.module.css";

const NightPanel = dynamic(() => import("./NightPanel"));
const descriptions = {
  home: "The red cable car climbs the coast beside Sri’s glass studio. The suspension bridge rises out of the fog across the bay.",
  studio:
    "Three monitors on a walnut desk overlook the bay. Choose a screen to explore Sri’s work.",
  world:
    "An aerial view of the cable railway, bookshop and studio on the headland.",
  walk: "Walk up the pavement beside the red cable car to the open studio on your right.",
};
function Dock({ route, open, visit }) {
  const { view, panel } = route;
  const selected = destinations.findIndex((d) => d.id === panel);
  const onBay = view === "world" || islandViews.some((p) => p.id === view);
  const active = selected < 0 && !onBay ? 0 : selected;
  const nav = useRef(null);
  const [marker, setMarker] = useState({});
  useEffect(() => {
    const box = nav.current;
    const size = () => {
      const el = box.querySelector('[aria-current="page"]');
      if (el)
        setMarker({
          width: el.offsetWidth,
          transform: "translateX(" + el.offsetLeft + "px)",
        });
    };
    size();
    let width = box.clientWidth;
    const obs = new ResizeObserver(() => {
      if (box.clientWidth === width) return;
      width = box.clientWidth;
      size();
      setMarker((value) => ({ ...value, transition: "none" }));
    });
    obs.observe(box);
    return () => obs.disconnect();
  }, [active]);
  return (
    <nav className={s.dock} aria-label="Island destinations">
      <button
        className={s.smallNav}
        aria-pressed={onBay}
        onClick={() => visit(view === "world" ? "home" : "world")}
      >
        <UiIcon name="globe" size={21} />
        World
      </button>
      <button className={s.smallNav} onClick={() => open("search")}>
        <UiIcon name="search" size={21} />
        Search
      </button>
      <div className={s.tabs} ref={nav}>
        <div className={s.marker} style={marker} hidden={active < 0} />
        {destinations.map(({ id, label }, i) => (
          <button
            key={id}
            aria-current={active === i ? "page" : undefined}
            onClick={() => (i === 0 ? visit("home") : open(id))}
          >
            <small aria-hidden="true">0{i + 1}</small>
            {label}
          </button>
        ))}
      </div>
      <button
        className={s.next}
        onClick={() =>
          view === "home"
            ? open("foundry")
            : view === "world"
              ? visit(islandViews[0].id)
              : visit(view === "studio" || onBay ? "world" : "home")
        }
      >
        Keep exploring <UiIcon name="arrowRight" size={19} />
      </button>
    </nav>
  );
}
export default function NightStation({
  initial,
  clock,
  standalone = false,
  previewReturn,
}) {
  const [route, setRoute] = useState(initial);
  const [now, setNow] = useState(() => clock || worldTime(new Date()));
  const [light, setLight] = useState("live");
  const [paused, setPaused] = useState(false);
  const [atDesk, setAtDesk] = useState(true);
  const [onTram, setOnTram] = useState(false);
  const [walkPaused, setWalkPaused] = useState(false);
  const [hidden, setHidden] = useState(false);
  const station = useRef(null);
  const initiator = useRef(null);
  const sample = useRef(null);
  const startKey = useRef("");
  const previous = useRef("home");
  const walkFrom = useRef("home");
  const { view, panel } = route;
  const walking = view === "walk";
  const islandIndex = islandViews.findIndex((place) => place.id === view);
  const lookout = islandViews[islandIndex];
  const live = useWeather({ readQuery: false });
  const [preview, setPreview] = useState(null);
  const weather = preview || live;
  const weatherText = weather ? weatherLabel(weather) : "";
  const contextText = [
    light === "live" ? "" : light + " preview",
    preview ? weather.label + " preview" : weatherText,
  ]
    .filter(Boolean)
    .join(" · ");
  const current = destinations.find((d) => d.id === panel);
  const audio = useSoundscape(
    current?.biome || (view === "world" || lookout ? "planet" : "studio"),
    null,
    null,
    weather,
    { autoStart: false },
  );
  const sky = light === "live" ? skyTime(now.altitude) : light;
  const restoreFocus = () => {
    requestAnimationFrame(() => {
      const target = initiator.current;
      if (target?.isConnected) target.focus({ preventScroll: true });
      else station.current?.focus({ preventScroll: true });
    });
  };
  useEffect(() => {
    setPreview(weatherOverride(location.search));
    const sync = () => setNow(worldTime(new Date()));
    sync();
    const timer = setInterval(sync, 15000);
    const onBack = () => {
      if (location.hash && location.hash !== "#night-line") return;
      previous.current = history.state?.nightFrom || "home";
      walkFrom.current = history.state?.nightStreetFrom || "home";
      startKey.current = "";
      setRoute(nightRoute(new URLSearchParams(location.search)));
      restoreFocus();
    };
    const check = () =>
      setHidden(
        document.hidden ||
          station.current.getBoundingClientRect().bottom < innerHeight * 0.55,
      );
    const observer = new IntersectionObserver(check, {
      threshold: [0, 0.55, 1],
    });
    observer.observe(station.current);
    document.addEventListener("visibilitychange", check);
    addEventListener("popstate", onBack);
    return () => {
      clearInterval(timer);
      observer.disconnect();
      document.removeEventListener("visibilitychange", check);
      removeEventListener("popstate", onBack);
    };
  }, []);
  function change(next, replace = false) {
    if (next.panel === panel && next.view === view && next.tab === route.tab)
      return;
    const href = nightAddress(location.href, next);
    const nightPanel =
      !!next.panel && (!replace || !!history.state?.nightPanel);
    history[replace ? "replaceState" : "pushState"](
      {
        nightFrom: previous.current,
        nightStreetFrom: walkFrom.current,
        nightPanel,
      },
      "",
      href,
    );
    setRoute(next);
  }
  function open(id, tab = "projects", replace = false) {
    if (!panel) initiator.current = document.activeElement;
    change({ ...route, panel: id, tab: tab || "projects" }, replace || !!panel);
  }
  function close() {
    if (history.state?.nightPanel) {
      history.back();
      return;
    }
    change({ ...route, panel: "", tab: "projects" }, true);
    restoreFocus();
  }
  function visit(next, key = "") {
    // A dock activation midway down the page should frame the entire scene.
    if (station.current?.getBoundingClientRect().top < -1)
      station.current.scrollIntoView({ block: "start", behavior: "instant" });
    if ((walking || view === "world") && next === "studio")
      previous.current = view;
    else if (next === "walk" && view !== "walk") {
      if (view !== "studio" || previous.current !== "walk") {
        walkFrom.current = view === "world" ? "world" : "home";
        setWalkPaused(false);
      }
      previous.current = walkFrom.current;
    } else if (next !== "walk") previous.current = "home";
    startKey.current = key;
    if (next === "walk" && key) setWalkPaused(false);
    change({ view: next, panel: "", tab: "projects" }, !!panel);
    requestAnimationFrame(() =>
      station.current?.focus({ preventScroll: true }),
    );
  }
  function goBack() {
    if (lookout) return visit("world");
    const prior = previous.current;
    if (view === "studio" && prior === "walk") visit("walk");
    else visit(prior === "world" ? "world" : "home");
  }
  function nextIsland(direction) {
    const next =
      (islandIndex + direction + islandViews.length) % islandViews.length;
    visit(islandViews[next].id);
  }
  useEffect(() => {
    const handle = (e) => {
      if (
        panel ||
        hidden ||
        e.defaultPrevented ||
        e.target?.closest?.(
          "input,textarea,select,[contenteditable=true],dialog",
        ) ||
        station.current.getBoundingClientRect().bottom < innerHeight * 0.6
      )
        return;
      if (e.key === "Escape" && view !== "home" && !walking) {
        e.preventDefault();
        goBack();
        return;
      }
      if (
        lookout &&
        !e.altKey &&
        !e.metaKey &&
        !e.ctrlKey &&
        ["ArrowLeft", "ArrowRight"].includes(e.key)
      ) {
        e.preventDefault();
        if (!e.repeat) nextIsland(e.key === "ArrowLeft" ? -1 : 1);
        return;
      }
      if (
        (e.key === "/" || ((e.metaKey || e.ctrlKey) && e.key === "k")) &&
        !e.repeat
      ) {
        e.preventDefault();
        open("search");
        return;
      }
      const key = travelKey(e);
      if (!walking && view !== "studio" && !e.repeat && key) {
        e.preventDefault();
        visit("walk", key);
      }
    };
    window.addEventListener("keydown", handle);
    return () => window.removeEventListener("keydown", handle);
  });
  return (
    <section
      className={s.station}
      aria-label="Sri’s Field Station"
      tabIndex={-1}
      id="night-line"
      ref={station}
      data-view={view}
    >
      <a className="skip-link" href={standalone ? "/#work" : "#work"}>
        Skip to work
      </a>
      <NightWalk
        sample={sample}
        view={view}
        sky={sky}
        weather={weather || fallbackWeather}
        drive={audio.drive}
        onBell={() => audio.cue("harbor-bell")}
        solar={light === "live" ? now.direction : null}
        active={!hidden && !panel}
        paused={walking && walkPaused}
        still={paused || audio.reducedMotion}
        startKey={startKey.current}
        visit={visit}
        open={open}
        onExit={goBack}
        onDesk={setAtDesk}
        onTram={setOnTram}
      />
      <div className={s.shade} />
      <header className={s.top}>
        <button
          className={s.identity}
          onClick={() => visit("home")}
          aria-label="Sri Ujjwal Reddy, Home"
        >
          <PersonalSignature />
          <span>
            Sri Ujjwal Reddy<small>AI engineer</small>
          </span>
        </button>
        <button
          className={s.clock}
          aria-label={[
            "San Francisco",
            now.label,
            contextText,
            "View and sound settings",
          ]
            .filter(Boolean)
            .join(", ")}
          onClick={() => open("settings")}
        >
          <span>San Francisco</span>
          <time>{now.label}</time>
          {contextText && <small>{contextText}</small>}
        </button>
        <nav aria-label="Portfolio shortcuts" className={s.links}>
          {standalone ? (
            <a className={s.portfolioLink} href={previewReturn || "/#work"}>
              <UiIcon name="arrowLeft" size={15} />
              {previewReturn ? "Portfolio" : "Work"}
            </a>
          ) : (
            <button onClick={() => open("foundry")}>Work</button>
          )}
          <a href="/resume">Résumé</a>
          <a href="/story">Story</a>
          <a href="/rooms/contact">Contact</a>
          <button onClick={() => open("index")} className={s.index}>
            Index <UiIcon name="menu" />
          </button>
        </nav>
      </header>
      {view !== "home" && (
        <button className={s.back} onClick={goBack}>
          <UiIcon name="arrowLeft" />
          {walking
            ? "Exit walk"
            : view === "studio" && previous.current === "walk"
              ? "Back to street"
              : lookout || previous.current === "world"
                ? "Back to map"
                : "Home"}
        </button>
      )}
      {walking ? (
        <div className={s.walkbar}>
          <button onClick={() => setWalkPaused(!walkPaused)}>
            <UiIcon name={walkPaused ? "play" : "pause"} />
            {walkPaused ? "Resume" : "Pause"}
          </button>
          <span>
            {walkPaused
              ? "Walk paused"
              : onTram
                ? "Drag to look around · Escape to get off"
                : "WASD to walk · Drag to look · Shift to run"}
          </span>
          <button onClick={() => visit("studio")}>
            Studio <UiIcon />
          </button>
        </div>
      ) : view === "studio" && !atDesk ? null : (
        <>
          <div className={s.tools}>
            <button
              aria-pressed={audio.enabled}
              data-quiet
              onClick={audio.toggle}
            >
              <UiIcon name={audio.enabled ? "muted" : "sound"} size={20} />
              {audio.enabled
                ? "Mute sound"
                : audio.error
                  ? "Retry sound"
                  : "Listen to this world"}
            </button>
            <div className={s.context}>
              {view === "home" ? (
                <>
                  <button onClick={() => visit("walk")}>
                    Walk the street <UiIcon name="arrowRight" />
                  </button>
                  <button onClick={() => visit("studio")}>
                    Enter studio <UiIcon />
                  </button>
                </>
              ) : view === "world" ? (
                <button onClick={() => visit(islandViews[0].id)}>
                  <UiIcon name="camera" size={18} /> Explore islands{" "}
                  <UiIcon name="arrowRight" />
                </button>
              ) : lookout ? (
                <div
                  className={s.lookout}
                  role="group"
                  aria-label="Island views"
                >
                  <button
                    aria-label="Previous island"
                    onClick={() => nextIsland(-1)}
                  >
                    <UiIcon name="arrowLeft" />
                  </button>
                  <span>{lookout.label}</span>
                  <button
                    aria-label="Next island"
                    onClick={() => nextIsland(1)}
                  >
                    <UiIcon name="arrowRight" />
                  </button>
                </div>
              ) : (
                <span>Choose a screen · Drag to look around</span>
              )}
            </div>
            <button onClick={() => open("settings")}>
              View &amp; sound <UiIcon name="sliders" size={18} />
            </button>
          </div>
          <Dock route={route} open={open} visit={visit} />
        </>
      )}
      {panel && (
        <NightPanel
          standalone={standalone}
          route={route}
          close={close}
          open={open}
          visit={visit}
          settings={{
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
      <span className="sr-only" role="status">
        {lookout
          ? lookout.label +
            ". Drag to look around. Use left and right arrows to change islands."
          : descriptions[view]}
      </span>
    </section>
  );
}
