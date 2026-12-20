"use client";
import {
  memo,
  useCallback,
  useState,
  useRef,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
} from "react";
import dynamic from "next/dynamic";
import Chapters, { Signature } from "./TideChapters";
import { Atlas, Marks } from "./TideAtlas";
import { places, stopCue } from "../../lib/tide-landmarks.mjs";
import { useStudioTest } from "./TideStudioTest";
import TideItinerary from "./TideItinerary";
import { traceDelay, decision } from "../../lib/tide-review.mjs";
import TideEntrance from "./TideEntrance";
import comparison from "./TideComparison.module.css";
import TidePrint from "./TidePrint";
import { chapterMotion, chapterFrame } from "../../lib/chapter-motion.mjs";
import { arrivalCover, firstArrival } from "../../lib/tide-arrival.mjs";
import { SocialLinks } from "./TideShelf";
import TideWebsite from "./TideWebsite";
import { exploreRoomHref, pageByStop } from "../../lib/website-pages.mjs";
import TideExhibit from "./TideExhibit";
import TideNotes, { cycleItem } from "./TideNotes";
import {
  sceneCursor,
  sceneGesture,
  stationShortcut,
} from "../../lib/tide-gesture.mjs";
import {
  tour as waterfront,
  handsOn,
  nextHighlight,
  highlights,
  prepareWalkingRoutes,
} from "../../lib/tide-tour.mjs";
import { stopAt } from "../../lib/tide-stops.mjs";
import { sceneFor } from "../../lib/tide-sound.mjs";
import { skyTime } from "../../lib/night-line.mjs";
import { islands, survey } from "../../lib/tide-survey.mjs";
import { itemIds, itemIndex } from "../../lib/tide-items.mjs";
import {
  tideAddress,
  tideRoute,
  shouldRestoreStage,
} from "../../lib/tide-route.mjs";
import { worldTime } from "../../lib/world-time.mjs";
import { fallbackWeather, weatherOverride } from "../../lib/weather.mjs";
import useSoundscape from "./useSoundscape";
import useWeather from "./useWeather";
import UiIcon from "./UiIcon";
import { Joystick, GraphicsBoundary, releaseStick } from "./NightWalk";
import controls from "./NightWalk.module.css";
import s from "./TideStation.module.css";
// Distance counters change every metre. The camera reads the live controller
// on each frame, so updating a label need not reconfigure the WebGL canvas.
const Scene = memo(dynamic(() => import("./TideScene"), { ssr: false }));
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
function SoundMeter({ active, reduced, read }) {
  const ref = useRef(null);
  useEffect(() => {
    if (!active || reduced) return;
    const bars = ref.current.children;
    const update = () => {
      const levels = read();
      if (!levels) return;
      for (let i = 0; i < bars.length; i++) {
        bars[i].style.transform =
          "scaleY(" + (0.22 + levels[i] * 0.96).toFixed(2) + ")";
      }
    };
    update();
    const timer = setInterval(update, 90);
    return () => {
      clearInterval(timer);
      for (const bar of bars) bar.style.removeProperty("transform");
    };
  }, [active, reduced, read]);
  return (
    <i
      ref={ref}
      className={s.equalizer}
      data-playing={active}
      aria-hidden="true"
    >
      <b />
      <b />
      <b />
      <b />
      <b />
    </i>
  );
}

const mapGuide = {
  home: "Work & story",
  foundry: "Projects & skills",
  "after-hours": "Music & film",
  fieldnotes: "Writing & posts",
};

export default function TideStation({ explore = false, initial, clock }) {
  const [route, setRoute] = useState(initial),
    { mode, panel, place } = route;
  const [studio, setStudio] = useState(explore);
  const compare = (next) => {
    const url = new URL(location.href);
    if (next) url.searchParams.delete("finish");
    else url.searchParams.set("finish", "original");
    history.replaceState(history.state, "", url);
    setStudio(next);
  };
  // Measure the first visible section after restoring the fragment. A
  // direct link into the work catalogue should never fetch models, load
  // physics or allocate a WebGL context until the bay actually appears.
  const [visible, setVisible] = useState(false);
  const [worldStarted, startWorld] = useState(false);
  useEffect(() => {
    if (visible && (!panel || panel === "settings")) startWorld(true);
  }, [panel, visible]);
  const [now, setNow] = useState(clock),
    [light, setLight] = useState("live");
  const [preview, setPreview] = useState(null),
    [paused, setPaused] = useState(false);
  const [status, setStatus] = useState("loading");
  const [rendererKey, remountRenderer] = useState(0);
  const [entry, setEntry] = useState(() => firstArrival(initial));
  const arrival = arrivalCover({ panel, status, entry, explore });
  const entered = useRef(false);
  const dock = useRef(null),
    intro = useRef(false);
  const [itinerary, showItinerary] = useState(false);
  const [guided, setGuided] = useState(-1),
    [tapWalking, setTapWalking] = useState(false),
    [following, setFollowing] = useState(false),
    [walkDistance, setWalkDistance] = useState(null),
    [firstPerson, setFirstPerson] = useState(false);
  const [atlas, setAtlas] = useState(false),
    [custom, setCustom] = useState(null);
  const [seen, setSeen] = useState(() => new Set());
  const [tour, setTour] = useState(highlights);
  const transit = useRef(false);
  useEffect(() => {
    if (!explore) return;
    // Build the shared walking grid while loading, before the first tap.
    if (window.requestIdleCallback) {
      const handle = window.requestIdleCallback(prepareWalkingRoutes, {
        timeout: 1250,
      });
      return () => window.cancelIdleCallback(handle);
    }
    const handle = setTimeout(prepareWalkingRoutes, 120);
    return () => clearTimeout(handle);
  }, [explore]);
  useEffect(() => {
    if (!explore) return;
    try {
      const ids = JSON.parse(sessionStorage.getItem("sri:visits"));
      if (Array.isArray(ids)) {
        const known = places.map(({ place, id }) => place + "/" + id);
        setSeen(new Set(known.filter((id) => ids.includes(id))));
      }
    } catch {}
  }, [explore]);
  useEffect(() => {
    if (!explore || !seen.size) return;
    try {
      sessionStorage.setItem("sri:visits", JSON.stringify([...seen]));
    } catch {}
  }, [explore, seen]);
  const destination = following && custom ? custom : tour[guided];
  useEffect(() => {
    if (!explore || status !== "ready" || mode !== "desk") return;
    const key = place + "/" + (route.stop || "desk");
    setSeen((last) => (last.has(key) ? last : new Set([...last, key])));
  }, [explore, status, mode, place, route.stop]);
  const arrived =
    destination &&
    mode === "desk" &&
    place === destination.place &&
    (route.stop || "desk") === destination.id;
  const [economy, setEconomy] = useState(false);
  useEffect(() => {
    try {
      setEconomy(localStorage.getItem("sri:graphics") === "saver");
    } catch {}
  }, []);
  function setGraphics(saver) {
    setEconomy(saver);
    try {
      localStorage.setItem("sri:graphics", saver ? "saver" : "auto");
    } catch {}
  }
  const [distance, setDistance] = useState(null);
  const [menu, setMenu] = useState(false),
    [detail, setDetail] = useState(false),
    [hidden, setHidden] = useState(initial.mode === "walk"),
    [near, setNear] = useState("desk"),
    [hint, setHint] = useState(true);
  const item = mode === "desk" ? itemIndex(route) : 0;
  const wrap = useRef(null),
    stage = useRef(null),
    guideButton = useRef(null),
    viewport = useRef(null),
    sample = useRef(null),
    stick = useRef({ x: 0, d: 0, sprint: 0 }),
    focus = useRef(null);
  const [gesture] = useState(sceneGesture);
  const [cursor] = useState(sceneCursor);
  const live = useWeather({ readQuery: false }),
    weather = preview || live || fallbackWeather;
  const lens = sceneFor(
    place,
    mode,
    mode === "walk" ? near : route.stop,
    distance,
  );
  // The first café view is a long shot down the pier. The next item
  // takes the camera to the counter and brings the cup into earshot.
  const scene =
    mode === "desk" && route.stop === "coffee" && item === 0
      ? sceneFor("home", "walk", "coffee", Infinity)
      : lens;
  const [tracing, setTracing] = useState(false);
  const [screening, setScreening] = useState(false);
  const [choosing, setChoosing] = useState(false);
  const [postcardOpen, setPostcardOpen] = useState(false);
  const quiet =
    (explore && arrival === "waiting") ||
    postcardOpen ||
    screening ||
    paused ||
    !visible ||
    !!menu ||
    (!!panel && panel !== "settings") ||
    itinerary ||
    atlas;
  const audio = useSoundscape(scene.id, null, null, weather, {
    autoStart: false,
    quiet,
    waterfront: true,
    paused,
    revealed: !arrival && status === "ready",
  });
  const viewHref = (next) => {
    const [path, hash] = tideAddress(next).split("#");
    const url = new URL(path, "https://bay.invalid");
    if (next.tour) url.searchParams.set("tour", "1");
    if (explore && !studio && next.mode !== "scroll")
      url.searchParams.set("finish", "original");
    if (light !== "live") url.searchParams.set("light", light);
    if (preview) url.searchParams.set("weather", preview.kind);
    return url.pathname + url.search + (hash ? "#" + hash : "");
  };
  const sky = light === "live" ? skyTime(now.altitude) : light;
  const driveAudio = audio.drive;
  const drive = useCallback(
    (frame) => {
      // Settings freezes the canvas, but keeps the mixer audible.
      frame.paused = quiet;
      frame.night = sky === "night";
      driveAudio(frame);
    },
    [driveAudio, quiet, sky],
  );
  const [ctl] = useState(() => ({
    mode: initial.mode,
    stop: initial.stop,
    item: itemIndex(initial),
    nearby: setNear,
    tapWalking: setTapWalking,
    remaining: (remaining) =>
      setWalkDistance((last) => ({
        total: Math.max(last?.total || 1, remaining),
        remaining,
      })),
    distance: setDistance,
    view: initial.mode,
    place: initial.place,
    id: initial.place,
    sequence: 0,
    progress: 0,
    pins: {},
    marks: {},
    walker: {},
    held: new Set(),
    taps: new Map(),
    ready: false,
    // A context can be lost after a working frame, including when a laptop
    // wakes up. Recreate only the graphics subtree once and keep the route,
    // sound choice and reading state. A second failure exposes the fallback.
    fail() {
      if (ctl.ready && !ctl.retried) {
        ctl.retried = true;
        ctl.ready = false;
        ctl.held.clear();
        ctl.taps.clear();
        releaseStick(stick);
        setStatus("loading");
        remountRenderer(1);
        return;
      }
      setStatus("error");
    },
    done() {
      this.ready = true;
      setStatus((last) => (last === "error" ? last : "ready"));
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
  const obscured =
    !visible ||
    !!panel ||
    !!menu ||
    itinerary ||
    atlas ||
    postcardOpen ||
    choosing;
  const blocked = obscured || !!arrival;
  function enter(withSound, skip) {
    if (entered.current || (status !== "ready" && (explore || !skip))) return;
    entered.current = true;
    if (explore) audio.enterWorld(withSound);
    ctl.arrivalProgress = 0;
    setEntry(skip || audio.reducedMotion ? null : "entering");
  }
  useLayoutEffect(() => {
    if (arrival || !entered.current) return;
    stage.current?.focus({ preventScroll: true });
  }, [arrival]);

  const stop = stopAt(place, mode === "desk" ? route.stop : near);
  const canInspectCamera =
    place === "fieldnotes" &&
    (!explore || (mode === "desk" && stop.id === "desk"));
  const cameraDetail = canInspectCamera && detail;
  const studioTest = useStudioTest(
    ctl,
    explore && mode === "desk" && place === "home" && stop.id === "desk",
    !paused && !blocked && status === "ready",
    audio,
  );
  const freeWalk = mode === "walk" && !following;
  function foldGuide(fold) {
    if (freeWalk) {
      setHint(false);
      if (fold) guideButton.current?.focus({ preventScroll: true });
      else {
        // The guide precedes the disclosure in DOM order. Move focus
        // into it so Tab reaches the route, and Escape returns here.
        const trigger = guideButton.current;
        requestAnimationFrame(() => {
          if (trigger && trigger === document.activeElement) {
            stage.current
              ?.querySelector("." + s.notes + " ." + s.fold)
              ?.focus({ preventScroll: true });
          }
        });
      }
    }
    setHidden(fold);
  }
  function toggleCameraDetail() {
    if (!canInspectCamera || paused || blocked) return;
    // A keyboard focus jump, or a scroll past the last chapter, can leave
    // only the lower half of the scene visible. Align it once on entry.
    if (!explore && !cameraDetail)
      document.getElementById("fieldnotes")?.scrollIntoView({
        block: "start",
        behavior: "instant",
      });
    setDetail((v) => !v);
    audio.cue("exhibit", { texture: lens.texture });
  }
  const showing =
    mode === "desk" &&
    !blocked &&
    !paused &&
    !hidden &&
    !cameraDetail &&
    status === "ready";
  useEffect(() => {
    if (!showing || stop.id !== "cinema") setScreening(false);
  }, [showing, stop.id]);
  const next = nextHighlight(place, stop.id);
  const nextLabel =
    next.place === place ? next.title : survey[next.place].label;
  const reset = () => {
    ctl.held.clear();
    ctl.taps.clear();
    releaseStick(stick);
    gesture.reset();
    cursor.clear(viewport.current);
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
    transit.current = false;
    ctl.guide = null;
    setFollowing(false);
    if (following) setHidden(true);
  }
  function command(id, view, spawn, stop) {
    setTracing(false);
    setScreening(false);
    setDetail(false);
    setCustom(null);
    detour();
    reset();
    setHidden(view === "walk");
    if (view === "desk") {
      audio.cue("exhibit", { texture: sceneFor(id, view, stop).texture });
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
  function go(id, view = "walk", spawn = true, stop, choice, replace = false) {
    const next = {
      ...route,
      mode: view,
      place: id,
      stop,
      panel: "",
      item: view === "desk" ? itemIds(id, stop)[choice] : undefined,
    };
    if (!explore) {
      location.assign(viewHref(next));
      return;
    }
    command(id, view, spawn, stop);
    setPaused(false);
    update(next, replace || !!panel);
    stage.current.focus({ preventScroll: true });
  }
  function visit(id) {
    if (id === "world") go(place, "world", false);
    else if (id === "studio") go("home", "desk");
    else go(place);
  }
  function finishLeg(dest) {
    go(
      dest.place,
      "desk",
      false,
      dest.id === "desk" ? undefined : dest.id,
      dest.choice,
      transit.current,
    );
    setHidden(false);
  }
  function endTour() {
    showItinerary(false);
    setCustom(null);
    detour();
    setGuided(-1);
  }
  function findPlace(dest, walk) {
    setAtlas(false);
    if (!walk) {
      finishLeg(dest);
      return;
    }
    // "Follow path" and building pins enter the same route as the map.
    // A specific item link or detour keeps its own destination.
    if (guided < 0 && dest.choice == null) {
      const index = highlights.findIndex(
        (d) => d.place === dest.place && d.id === dest.id,
      );
      if (index >= 0) return guideTo(index, highlights);
    }
    startWalk(dest);
  }
  function startWalk(dest, index) {
    // Automatic travel is one history step. A manual interruption keeps
    // the walking entry, while arrival replaces the temporary travel view.
    if (mode !== "walk") {
      go(place, "walk", false);
      transit.current = true;
    }
    reset();
    setHint(false);
    setPaused(false);
    setWalkDistance(null);
    setHidden(false);
    setCustom(index === undefined ? dest : null);
    if (index !== undefined) setGuided(index);
    ctl.guide = dest;
    setFollowing(true);
    stage.current.focus({ preventScroll: true });
  }
  function roomJourney(id) {
    const href = exploreRoomHref(id);
    const target = tideRoute(new URL(href, location.origin).searchParams, true);
    if (target.mode === "world") {
      return { label: "World map", go: () => visit("world") };
    }
    const dest = places.find(
      (p) => p.place === target.place && p.id === (target.stop || "desk"),
    );
    const choice = target.item ? itemIndex(target) : undefined;
    const here =
      mode === "desk" && target.place === place && dest.id === stop.id;
    return {
      label: (here ? "Return to " : "Walk to ") + dest.title,
      go: () => {
        if (here) {
          if (choice !== undefined) select(choice);
          stage.current.focus({ preventScroll: true });
        } else findPlace({ ...dest, choice }, true);
      },
    };
  }
  function guideTo(index, routeStops = tour) {
    setCustom(null);
    if (index >= routeStops.length) {
      endTour();
      // The last pair of binoculars opens onto the city and contact link.
      if (routeStops === waterfront) select(1);
      return;
    }
    setTour(routeStops);
    startWalk(routeStops[index], index);
  }
  function continueJourney() {
    // Preserve a longer tour if someone visits a different exhibit.
    if (guided >= 0 && tour !== highlights) return findPlace(next, true);
    guideTo(highlights.indexOf(next), highlights);
  }
  const select = (n = item + 1, playback = false) => {
    if (!playback || n >= decision) setTracing(false);
    setScreening(false);
    setHidden(false);
    const next = cycleItem(place, stop, n);
    if (next !== item)
      audio.cue("exhibit", {
        texture: stop.id === "coffee" && next === 0 ? "harbor" : lens.texture,
      });
    // The current exhibit is one history entry. Browsing its cards and
    // replaying a trace update that entry instead of trapping Back in a loop.
    const id = itemIds(place, stop.id)[next];
    if (mode === "desk" && id && id !== route.item)
      update({ ...route, item: id }, true);
  };
  const readProof = (opener = stage.current) => {
    if (blocked || paused) return;
    setMenu({ page: "writing", proof: true, opener });
  };
  const inspect = (id = stop.id) =>
    go(place, "desk", false, id === "desk" ? undefined : id);
  const lab = place === "foundry" && mode === "desk" && stop.id === "workshop";
  // Drive the room's five physical modules and the guide with the same
  // selection. A manual change cancels playback. Resume on a fresh beat.
  useEffect(() => {
    if (!tracing || !lab) return;
    const wait = traceDelay(item, paused || blocked || hidden);
    if (wait == null) return;
    const timer = setTimeout(() => ctl.select(item + 1, true), wait);
    return () => clearTimeout(timer);
  }, [ctl, lab, item, paused, blocked, hidden, tracing]);
  function trace() {
    if (tracing || (lab && audio.reducedMotion && item < decision))
      return select(decision);
    if (!lab) inspect("workshop");
    else select(0);
    setTracing(!audio.reducedMotion);
  }
  const traceLabel = tracing
    ? "Skip"
    : lab && audio.reducedMotion && item < decision
      ? "Review"
      : lab && item > 0
        ? "Replay"
        : "Try AI review";
  const exit = () => go(place, "walk", false);
  const pause = () => {
    reset();
    setPaused((v) => !v);
  };
  useLayoutEffect(() => {
    ctl.finishArrival = () => setEntry(null);
    ctl.item = item;
    ctl.firstPerson = firstPerson;
    ctl.arrived = finishLeg;
    ctl.detour = detour;
    ctl.hidden = hidden || cameraDetail;
    ctl.cameraDetail = cameraDetail;
    ctl.toggleCameraDetail = toggleCameraDetail;
    ctl.select = select;
    ctl.watchClip = () => {
      ctl.center?.();
      setHidden(false);
      setScreening(true);
    };
    ctl.readProof = readProof;
    ctl.focusDesk = inspect;
    if (blocked || paused) reset();
  });
  useLayoutEffect(() => {
    if (explore || !location.hash) return;
    // Reading links and chapter anchors lead straight to their target.
    if (location.hash !== "#home") setEntry(null);
    // A restored history entry already has its own scroll position. On a
    // new visit, finish the fragment jump before the first 3D frame.
    if (performance.getEntriesByType("navigation")[0]?.type === "back_forward")
      return;
    const target = document.getElementById(location.hash.slice(1));
    if (
      target &&
      (target.closest("#work") || islands.some(({ id }) => id === target.id))
    )
      target.scrollIntoView({
        block: "start",
        behavior: "instant",
      });
  }, [explore]);
  const back = useEffectEvent(() => {
    setEntry(null);
    showItinerary(false);
    setAtlas(false);
    const params = new URLSearchParams(location.search);
    if (explore) setStudio(params.get("finish") !== "original");
    const next = tideRoute(params, explore);
    if (!explore) next.place = ctl.place;
    if (
      explore &&
      (ctl.mode !== next.mode ||
        ctl.place !== next.place ||
        ctl.stop !== next.stop)
    )
      command(next.place, next.mode, ctl.place !== next.place, next.stop);
    if (guided >= 0 && next.mode === "desk" && !next.panel && !route.panel) {
      const step = tour.findIndex(
        (d) => d.place === next.place && d.id === (next.stop || "desk"),
      );
      if (step >= 0) setGuided(step);
    }
    setRoute(next);
    if (shouldRestoreStage(route, next)) restore();
  });
  useEffect(() => {
    if (explore)
      setStudio(
        new URLSearchParams(location.search).get("finish") !== "original",
      );
    setPreview(weatherOverride(location.search));
    const angle = new URLSearchParams(location.search).get("light");
    if (["day", "night", "dusk"].includes(angle)) setLight(angle);
    const time = () => setNow(worldTime(new Date()));
    time();
    const timer = setInterval(time, 15000);
    const pages = wrap.current?.querySelector("[data-chapters]");
    let previousHeight = 0,
      previousWidth = 0;
    let lastJourney, wasVisible, leftBay;
    let position = 0;
    const sync = () => {
      let b = wrap.current?.getBoundingClientRect();
      if (!b) return;
      if (!explore) {
        // Keep the current point along the route when changing orientation.
        // Outside the chapters the browser anchors the work catalogue itself.
        if (
          previousHeight &&
          previousHeight !== b.height &&
          position >= 0 &&
          position <= islands.length - 0.99
        ) {
          window.scrollTo({
            top:
              window.scrollY + b.top + position * (b.height / islands.length),
            behavior: "instant",
          });
          b = wrap.current.getBoundingClientRect();
        }
        // Match the lens to the visible paper opening. The canvas stays
        // the same size for the whole trip, even as its clip opens up.
        if (
          viewport.current &&
          (previousHeight !== b.height || previousWidth !== b.width)
        ) {
          const css = getComputedStyle(viewport.current);
          ctl.column = Number(css.getPropertyValue("--column"));
          ctl.wideHome = css.getPropertyValue("--panorama").trim() === "1";
          previousWidth = b.width;
        }
        previousHeight = b.height;
        position = -b.top / (b.height / islands.length);
      }
      // A reload may restore the work index below the 3D section. Its
      // paused canvas cannot drive a transition while it is off screen.
      // Fractional browser zoom can leave a subpixel of the stage at #work.
      if (!explore && b.bottom < 1 && !leftBay) setEntry(null);
      leftBay = b.bottom < 1;
      const inView = !document.hidden && !leftBay && b.top < innerHeight;
      if (wasVisible !== inView) {
        wasVisible = inView;
        setVisible(inView);
      }
      if (!explore) {
        const { progress, journey, index } = chapterMotion(
          position,
          islands.length,
        );
        ctl.progress = progress;
        const chapter = islands[index].id;
        if (ctl.cameraDetail && (chapter !== "fieldnotes" || position > 3.98))
          setDetail(false);
        if (ctl.place !== chapter) {
          ctl.place = chapter;
          setRoute((last) => ({ ...last, place: chapter }));
        }
        if (pages && lastJourney !== journey) {
          if (lastJourney === undefined) pages.dataset.bound = "true";
          lastJourney = journey;
          const frame = chapterFrame(journey);
          pages.style.setProperty("--journey", String(journey));
          pages.style.setProperty("--framing", String(frame));
          viewport.current?.style.setProperty("--framing", String(frame));
        }
      }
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
    if (arrival) return;
    if (explore && status === "ready" && !intro.current) {
      intro.current = true;
      if (
        ["1", "hands-on"].includes(
          new URLSearchParams(location.search).get("tour"),
        ) &&
        mode === "walk" &&
        !panel
      ) {
        const url = new URL(location.href);
        const routeStops =
          url.searchParams.get("tour") === "hands-on" ? handsOn : waterfront;
        url.searchParams.delete("tour");
        history.replaceState(history.state, "", url);
        guideTo(0, routeStops);
      }
    }
    if (!explore || status !== "ready" || !hint) return;
    const t = setTimeout(() => setHint(false), 8000);
    return () => clearTimeout(t);
  }, [explore, status, hint, arrival]);
  useEffect(() => {
    if (blocked) return;
    const key = (e) => {
      const k = stationShortcut(e, ctl.held);
      if (!k) return;
      if (k === "/" && !e.repeat) {
        e.preventDefault();
        open("search");
        return;
      }
      if (
        cameraDetail &&
        !paused &&
        (k === "escape" || (explore && (k === "e" || k === "r")))
      ) {
        if (!e.repeat) toggleCameraDetail();
        return;
      }
      if (!explore) return;
      if (k === "b" && ready && !screening && !cameraDetail && !e.repeat) {
        compare(!studio);
        return;
      }
      if (k === "m" && !e.repeat) {
        e.preventDefault();
        setAtlas(true);
        return;
      }
      if (k === "p" && !e.repeat) {
        pause();
        return;
      }
      if (k === "escape" && !e.repeat) {
        if (screening) setScreening(false);
        else if (paused) pause();
        else if (following) detour();
        else if (tapWalking) ctl.cancelWalk?.();
        else if (mode === "walk" && !hidden) foldGuide(true);
        else if (mode !== "walk") exit();
        else location.assign(viewHref({ place, mode: "scroll" }));
        return;
      }
      if (paused || screening) return;
      if (k === "v" && !e.repeat && mode === "walk") {
        setFirstPerson((v) => !v);
        return;
      }
      if (["+", "=", "-"].includes(k)) {
        e.preventDefault();
        ctl.zoom?.(k === "-" ? 300 : -300);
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
        else if (mode === "desk" && !item && ctl.runStudioTest)
          ctl.runStudioTest();
        else if (mode === "desk") select();
        else exit();
        return;
      }
      if (
        mode === "desk" &&
        !cameraDetail &&
        (k === "arrowright" || k === "arrowleft")
      ) {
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
    window.addEventListener("keyup", key, true);
    return () => {
      window.removeEventListener("keydown", key);
      window.removeEventListener("keyup", key, true);
    };
  });
  const ready = status === "ready";
  const interactive = ready && !paused && !blocked && !screening;
  useLayoutEffect(() => {
    const node = viewport.current;
    return () => cursor.clear(node);
  }, [cursor, interactive, place, mode, stop.id, cameraDetail]);

  function movePointer(e) {
    if (!interactive) return;
    if (explore && gesture.move(e, ctl)) {
      if (e.pointerType === "mouse" && !cameraDetail)
        cursor.show(e.currentTarget, "drag");
      setHint(false);
    } else if (e.pointerType === "mouse" && !e.buttons) {
      cursor.hover(e, ctl);
    }
  }
  const pointer = {
    onPointerDown(e) {
      if (!interactive || e.button !== 0 || !gesture.start(e)) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      if (e.pointerType === "mouse") cursor.show(e.currentTarget, "press");
      stage.current.focus({ preventScroll: true });
    },
    onPointerUp(e) {
      gesture.end(e, ctl);
      if (e.pointerType === "mouse") {
        cursor.clear(e.currentTarget);
        if (interactive) cursor.hover(e, ctl);
      }
    },
    onLostPointerCapture(e) {
      gesture.cancel(e);
      if (
        e.currentTarget.dataset.pointer === "drag" ||
        e.currentTarget.dataset.pointer === "press"
      )
        cursor.clear(e.currentTarget);
    },
    onPointerCancel: reset,
    onWheel(e) {
      if (!paused && !blocked && !e.ctrlKey && !e.metaKey) ctl.zoom?.(e.deltaY);
    },
  };
  const listen = (
    <button
      className={s.sound}
      title={(audio.enabled ? "Mute" : "Listen") + " · " + scene.title}
      onClick={audio.toggle}
      aria-label={audio.enabled ? "Mute sound" : "Listen to this world"}
      aria-pressed={audio.enabled}
      data-quiet
    >
      {audio.enabled ? (
        <SoundMeter
          active={!quiet}
          reduced={audio.reducedMotion}
          read={audio.levels}
        />
      ) : (
        <UiIcon name="muted" size={21} />
      )}
    </button>
  );
  const cameraLabel = cameraDetail ? "Back to desk" : "Inspect camera";
  const cameraButton = ready && canInspectCamera && (
    <button
      className={s.lensButton}
      aria-label={cameraLabel}
      aria-pressed={cameraDetail}
      title={cameraDetail ? "Back to desk · Esc" : cameraLabel}
      onClick={toggleCameraDetail}
    >
      <UiIcon name={cameraDetail ? "arrowLeft" : "camera"} size={17} />
      <span>{cameraLabel}</span>
    </button>
  );
  // Keep the optical axis between the two side panels, including when the
  // preview grip is dragged. Never read layout inside the render loop.
  useLayoutEffect(() => {
    if (!explore || !ready || mode !== "desk" || cameraDetail || paused) return;
    const holder = stage.current;
    const card = holder.querySelector("." + s.notes);
    const previews = holder.querySelector("[data-quick-links]");
    if (!card) return;
    const measure = () => {
      const width = holder.clientWidth;
      if (!width) return;
      const horizontal =
        width > 760 ||
        (holder.clientHeight <= 560 && width > holder.clientHeight);
      const left =
        horizontal && !hidden
          ? (card.offsetLeft + card.offsetWidth) / width
          : 0;
      const right =
        horizontal && previews?.dataset.quickLinks === "open"
          ? (previews.offsetWidth + card.offsetLeft + 12) / width
          : 0;
      ctl.readingInset = left;
      const bottom =
        !horizontal && !hidden && holder.clientHeight
          ? (holder.clientHeight - card.offsetTop) / holder.clientHeight
          : 0;
      ctl.deskMargins = { left, right, bottom };
    };
    measure();
    const observer = new ResizeObserver(measure);
    for (const el of [holder, card, previews]) if (el) observer.observe(el);
    const folded = new MutationObserver(measure);
    if (previews)
      folded.observe(previews, {
        attributes: true,
        attributeFilter: ["data-quick-links"],
      });
    return () => {
      observer.disconnect();
      folded.disconnect();
    };
  }, [
    ctl,
    explore,
    mode,
    ready,
    cameraDetail,
    paused,
    hidden,
    screening,
    stop.id,
  ]);
  useLayoutEffect(() => {
    const bar = dock.current;
    if (!bar || bar.hidden) return;
    const active = bar.querySelector(
      'button[aria-current],button[aria-label="World"][aria-pressed="true"]',
    );
    if (!active) return;
    const sync = () => {
      if (!bar.clientWidth) return;
      // Keep the highlight proportional during zoom and typeface changes,
      // including frames before ResizeObserver remeasures the new text.
      const percent = (pixels) => (100 * pixels) / bar.clientWidth + "%";
      bar.style.setProperty("--tab-x", percent(active.offsetLeft));
      bar.style.setProperty("--tab-width", percent(active.offsetWidth));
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
      data-theme={mode === "world" ? "home" : place}
      className={explore ? s.full : s.scroll}
    >
      {arrival && (
        <TideEntrance
          {...{ ready, explore, ctl, arrival, enter }}
          destination={
            mode === "world"
              ? "the map"
              : mode === "desk"
                ? stop.title
                : place === "home"
                  ? "the bay"
                  : survey[place].label
          }
          reduced={audio.reducedMotion}
        />
      )}
      <div
        className={s.stage}
        ref={stage}
        tabIndex={-1}
        inert={!!arrival}
        data-arrival={arrival === "direct" ? "waiting" : arrival}
        data-entered={entered.current}
      >
        <div
          className={s.scene}
          data-waterfront-view=""
          ref={viewport}
          data-ready={ready}
          onPointerLeave={(e) => {
            if (!e.currentTarget.hasPointerCapture(e.pointerId))
              cursor.clear(e.currentTarget);
          }}
          onPointerMove={explore || canInspectCamera ? movePointer : undefined}
          onClick={
            !explore && interactive && canInspectCamera
              ? (e) => ctl.tap?.(e.clientX, e.clientY)
              : undefined
          }
          {...(explore && !screening ? pointer : {})}
        >
          {worldStarted && status !== "error" && (
            <GraphicsBoundary key={rendererKey} fail={ctl.fail}>
              <Scene
                {...{
                  ctl,
                  stick,
                  cameraDetail,
                  arrival,
                  explore,
                  weather,
                  sky,
                  paused,
                  sample,
                  economy,
                }}
                studio={explore && studio}
                view={mode}
                solar={light === "live" ? now.direction : null}
                drive={drive}
                active={!obscured && arrival !== "waiting"}
                still={paused || audio.reducedMotion}
              />
            </GraphicsBoundary>
          )}
          {visible && !arrival && !ready && status !== "error" && (
            <div className={s.pendingScene} role="status">
              <TidePrint />
              <span>Loading the 3D scene…</span>
            </div>
          )}
          {status === "error" && (
            <div className={s.loading} role="status">
              <span>The 3D scene couldn’t load.</span>
              <button
                type="button"
                onClick={() => {
                  setGraphics(true);
                  window.location.reload();
                }}
              >
                Retry in Power Saver
              </button>
              <a href="/story">Read the story</a>
              <a href="/#work">See the work</a>
            </div>
          )}
        </div>
        {showing &&
          (stop.id === "agent-garden" ||
            (screening && stop.id === "cinema")) && (
            <TideExhibit
              {...{ ctl, item, select, setScreening }}
              name={stop.id}
            />
          )}
        <header className={s.bar}>
          <a
            className={s.brand}
            href="/#home"
            aria-label="Sri Ujjwal Reddy, Home"
          >
            <Signature />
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
            {explore ? (
              <>
                <SocialLinks />
                <button onClick={() => open("foundry")}>Work</button>
              </>
            ) : (
              <a href="#projects">Projects</a>
            )}
            <a href="/resume">Résumé</a>
            <TideWebsite
              shelf={
                mode === "world" ||
                following ||
                paused ||
                (mode === "desk" && stop.id === "cinema") ||
                cameraDetail
                  ? null
                  : {
                      place,
                      mode,
                      stop: stop.id,
                      selected: menu?.page,
                      proof: menu?.proof,
                    }
              }
              expanded={!!menu}
              project={menu?.project}
              site={menu?.site}
              opener={menu?.opener}
              setExpanded={setMenu}
              open={open}
              preferred={
                menu?.page ||
                (mode === "world"
                  ? "discoveries"
                  : pageByStop(
                      place,
                      explore ? stop.id : "desk",
                      mode === "desk" ? item : 0,
                    ))
              }
              journey={explore && ready && !paused ? roomJourney : undefined}
            />
          </div>
        </header>
        <div className={s.tools} hidden={!explore && !ready}>
          {!explore && cameraButton}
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
          {explore && mode === "desk" && !cameraDetail && (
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
            {ready && !blocked && !screening && !cameraDetail && (
              <div
                className={comparison.control}
                role="group"
                aria-label="Compare environments"
                data-studio={studio}
                data-route={
                  !!(destination || custom || following || tapWalking)
                }
              >
                <button
                  type="button"
                  className={comparison.compact}
                  onClick={() => compare(!studio)}
                  aria-label={
                    studio
                      ? "Studio · Switch to Original"
                      : "Original · Switch to Studio"
                  }
                  aria-keyshortcuts="B"
                >
                  {studio ? "Studio" : "Original"}
                  <svg
                    viewBox="0 0 20 20"
                    width="15"
                    height="15"
                    fill="none"
                    aria-hidden="true"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M3 6h14l-4-4m4 12H3l4 4" />
                  </svg>
                </button>
                {["Original", "Studio"].map((name, i) => (
                  <button
                    key={name}
                    type="button"
                    aria-pressed={studio === Boolean(i)}
                    aria-keyshortcuts="B"
                    title={name + " environment · B to compare"}
                    onClick={() => compare(Boolean(i))}
                  >
                    {name}
                  </button>
                ))}
              </div>
            )}
            {atlas && (
              <Atlas
                current={route}
                seen={seen}
                close={() => setAtlas(false)}
                walk={(p) => findPlace(p, true)}
                visit={(p) => findPlace(p, false)}
              />
            )}
            {ready && mode === "walk" && !paused && !blocked && !following && (
              <Marks
                ctl={ctl}
                place={place}
                choose={(p) =>
                  findPlace(p, ctl.marks[p.key]?.dataset.near !== "true")
                }
              />
            )}
            <div className={s.world}>
              {mode === "world" &&
                ready &&
                islands.map((i) => (
                  <button
                    key={i.id}
                    aria-label={"Visit " + i.label}
                    aria-description={mapGuide[i.id]}
                    ref={(el) => {
                      ctl.pins[i.id] = el;
                    }}
                    onClick={() => go(i.id)}
                  >
                    <span>
                      {i.label}
                      <small>{mapGuide[i.id]}</small>
                    </span>
                    <UiIcon size={14} />
                  </button>
                ))}
            </div>
            {mode === "walk" && ready && (
              <div className={controls.layer + " " + s.walk}>
                <Joystick stick={stick} disabled={paused || blocked} sprint />
              </div>
            )}
            {ready && mode !== "world" && !paused && !cameraDetail && (
              <TideNotes
                studioTest={studioTest}
                setHidden={foldGuide}
                onGlyph={audio.glyph}
                walkHere={() =>
                  findPlace(
                    places.find((p) => p.place === place && p.id === stop.id),
                    true,
                  )
                }
                ctl={ctl}
                setPostcardOpen={setPostcardOpen}
                setChoosing={setChoosing}
                screening={screening}
                watch={() => {
                  ctl.center?.();
                  setScreening(!screening);
                }}
                openSite={(site, opener) => setMenu({ site, opener })}
                readProject={(project, opener) => setMenu({ project, opener })}
                route={{ ...route, light, weather: preview?.kind }}
                {...{
                  distance,
                  readProof,
                  stop,
                  item,
                  select,
                  inspect,
                  open,
                  hidden,
                }}
                guide={
                  destination
                    ? {
                        following,
                        custom: !!custom,
                        index: guided,
                        target: {
                          ...destination,
                          label: survey[destination.place].label,
                        },
                        remaining: walkDistance?.remaining ?? null,
                        progress: walkDistance
                          ? 1 - walkDistance.remaining / walkDistance.total
                          : 0,
                        count: tour.length,
                        skip: () => finishLeg(destination),
                      }
                    : undefined
                }
                motion={!audio.reducedMotion}
                suspended={blocked}
              />
            )}
            {ready && !paused && (
              <div className={s.tour}>
                {!following && !tapWalking && (
                  <button
                    className={s.placesButton}
                    title="Find a place · M"
                    aria-haspopup="dialog"
                    onClick={() => setAtlas(true)}
                  >
                    <UiIcon name="search" size={15} /> Places
                  </button>
                )}
                {following || tapWalking ? (
                  <button
                    onClick={following ? detour : () => ctl.cancelWalk?.()}
                  >
                    <UiIcon name="pause" />
                    Stop walking
                  </button>
                ) : custom ? (
                  <button
                    onClick={() => startWalk(custom)}
                    title={"Continue to " + custom.title}
                  >
                    <UiIcon name="arrowRight" />
                    Resume walk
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
                  <button
                    aria-haspopup="dialog"
                    onClick={() => showItinerary(true)}
                  >
                    <UiIcon name={destination ? "arrowRight" : "globe"} />
                    {destination ? (
                      "Resume tour"
                    ) : (
                      <>
                        <span className={s.tourWide}>Tour map</span>
                        <span className={s.tourShort}>Tour</span>
                      </>
                    )}
                    {destination && (
                      <small>
                        {guided + 1} / {tour.length}
                      </small>
                    )}
                  </button>
                )}
                {custom && !following && (
                  <button
                    onClick={() => setCustom(null)}
                    aria-label="Dismiss walk"
                  >
                    <UiIcon name="close" />
                  </button>
                )}
                {destination && !custom && (
                  <button onClick={endTour} aria-label="End tour">
                    <UiIcon name="close" />
                  </button>
                )}
              </div>
            )}
            {itinerary && (
              <TideItinerary
                tour={guided >= 0 ? tour : highlights}
                nearby={place + "/" + stop.id}
                current={arrived ? guided : -1}
                resume={guided}
                origin={mode === "desk" ? place + "/" + stop.id : ctl.walker}
                seen={seen}
                visit={(index, routeStops) => {
                  setTour(routeStops);
                  setGuided(index);
                  finishLeg(routeStops[index]);
                }}
                close={() => showItinerary(false)}
                walk={(index, routeStops) => {
                  guideTo(index, routeStops);
                }}
              />
            )}
            {ready && (
              <div
                className={s.actions}
                data-mode={mode}
                data-onward={mode === "desk" && !cameraDetail}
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
                    {cameraButton}
                    {place === "foundry" &&
                      (!arrived || tour === highlights) &&
                      (stop.id === "desk" || lab) && (
                        <button
                          className={s.trace}
                          onClick={trace}
                          aria-label={tracing ? "Skip to review" : traceLabel}
                          title={
                            tracing
                              ? "Skip to review"
                              : "Check an AI draft against a staged change"
                          }
                        >
                          {traceLabel}
                        </button>
                      )}
                    {cameraDetail ? null : arrived && tour !== highlights ? (
                      <button
                        className={s.onward}
                        onClick={() => guideTo(guided + 1)}
                      >
                        {tour[guided + 1]
                          ? "Next · " + tour[guided + 1].title
                          : "Finish tour"}
                        <UiIcon name="arrowRight" />
                      </button>
                    ) : (
                      <button
                        className={s.onward}
                        onClick={continueJourney}
                        title={
                          "Walk to " +
                          next.title +
                          " · " +
                          survey[next.place].label
                        }
                      >
                        {next.place === "home" ? "Back to " : "Next · "}
                        {nextLabel}
                        <UiIcon name="arrowRight" />
                      </button>
                    )}
                    <button onClick={() => visit("world")} aria-label="World">
                      <UiIcon name="globe" />
                    </button>
                  </>
                ) : (
                  <>
                    {hint && !tapWalking && (
                      <span className={s.walkHint}>
                        WASD to walk · Drag to look · Shift to run
                      </span>
                    )}
                    <div
                      className={s.prompt}
                      ref={(el) => {
                        ctl.marks.prompt = el ? place + "/" + stop.id : null;
                      }}
                    >
                      <button
                        onClick={() => inspect()}
                        aria-label={"Open " + stop.title}
                        aria-description={stopCue(place, stop.id)}
                        aria-keyshortcuts="E"
                      >
                        <kbd aria-hidden="true">E</kbd>
                        <strong key={place + "/" + stop.id}>
                          {stop.title}
                          <small>
                            {stopCue(place, stop.id)}
                            {distance > 4 && " · " + distance + " m"}
                          </small>
                        </strong>
                        <UiIcon />
                      </button>
                      <button
                        ref={guideButton}
                        onClick={() => foldGuide(!hidden)}
                        aria-label="Nearby stops"
                        title="Nearby stops and walking directions"
                        aria-controls="nearby-notes"
                        aria-expanded={!hidden}
                      >
                        <UiIcon
                          name={hidden ? "chevronUp" : "chevronDown"}
                          size={18}
                        />
                      </button>
                    </div>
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
              {islands.map((i, index) => (
                <button
                  key={i.id}
                  aria-label={i.label}
                  data-destination={following && destination?.place === i.id}
                  title={"Go to " + i.label}
                  aria-current={
                    place === i.id && mode !== "world" ? "location" : undefined
                  }
                  onClick={() => go(i.id)}
                >
                  <small aria-hidden="true" className={s.stepNumber}>
                    0{index + 1}
                  </small>
                  {i.label}
                </button>
              ))}
              {mode !== "desk" && listen}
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
                : "Walk with WASD. Hold A or D to steer. Drag to look. Press E to inspect."}
          </span>
        )}
        {panel && (
          <NightPanel
            route={{ ...route, light, weather: preview?.kind }}
            close={close}
            open={open}
            visit={visit}
            settings={{
              tide: true,
              scene,
              audio,
              light,
              setLight,
              weather,
              preview,
              setPreview,
              paused,
              setPaused,
              economy,
              setGraphics,
              sample: sample.current,
            }}
          />
        )}
      </div>
      {!explore && (
        <Chapters place={place} active={!arrival && !obscured && !paused} />
      )}
    </section>
  );
}
