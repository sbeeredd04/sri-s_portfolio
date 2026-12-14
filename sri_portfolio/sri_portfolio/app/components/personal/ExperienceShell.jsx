"use client";
import {gaugeSampleMicrons,indexRestDegrees} from "../../lib/calibration-hall.mjs";
import {crewAtWorkshop,foundryWardrobe,residentVisits} from "../../lib/resident-visits.mjs";
import { acceptsWalkEntry, manualWalkEntry } from "../../lib/walk-entries.mjs";
import { woodlandDetail, woodlandParent, woodlandPeopleStops, woodlandTrailStops, woodlandViews } from "../../lib/out-there-fieldworks.mjs";

import FoundryRunControls from "./FoundryRunControls";
import { workshopLessons, workshopStops } from "../../lib/soda-workshop.mjs";
import { nextFloorStage } from "../../lib/foundry-run-floor.mjs";
import { lightModes, resolveWorldLight } from "../../lib/world-lighting.mjs";
import dynamic from "next/dynamic";
import {
  Component,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { radarTracks } from "../../lib/home-harbor-radar.mjs";
import UiIcon from "./UiIcon";
import usePhotoPaper from "./usePhotoPaper";
import { AlbumControls, useAlbumSpread } from "./FieldAlbum";
import { albumStorageKey, mountedPhotograph, readAlbum } from "../../lib/field-album.mjs";
import FoundryQuayControls, {FoundryInstrumentControls} from "./FoundryQuayControls";
import {foundryOperations,foundryStudyByStop} from "../../lib/foundry-improvements.mjs";
import TransitInspectionControls from "./TransitInspectionControls";
import {homeDockViews,sharedRideViews,transferQuayViews} from "../../lib/shared-improvement-visits.mjs";
import {studioFronts} from "../../lib/foundry-studio-fronts.mjs";
import { foundryQuayStops, quaySubjects } from "../../lib/foundry-sample-quay.mjs";
import ProjectExchangeControls from "./ProjectExchangeControls";
import PierTicketControls, { usePierTicket } from "./PierTicketControls";
import { exchangeStage, exchangeStages } from "../../lib/foundry-project-exchange.mjs";
import PrintCounter from "./PrintCounter";
import { counterSample, photoFinishKey, readPhotoProof } from "../../lib/home-photo-proof.mjs";
import LakeshoreViewfinder from "./LakeshoreViewfinder";
import MorphHeading from "./MorphHeading";
import { skinIdentity } from "../../lib/biome-morph.mjs";
import { biomeSkinStyle } from "../../lib/biome-skins.mjs";
import WalkingControls from "./WalkingControls";
import DiscoveryToast from "./DiscoveryToast";
import { discover } from "../../lib/discoveries.mjs";
import CommandBar from "./CommandBar";
import BiomePages from "./BiomePages";
import KeynoteControls from "./KeynoteControls";
import { COMMAND_EVENT } from "./command-events";
import { emptyHover, nextHover } from "../../lib/scene-hover.mjs";
import ReadingSheet from "./ReadingSheet";
import "../../styles/simulation.css";
import PersonalSignature from "./PersonalSignature";
import SettingsPopover from "./SettingsPopover";
import ProjectExhibitControls, { ExhibitSteps } from "./ProjectExhibitControls";
import { projectExhibits, exhibitStep } from "../../lib/project-exhibits.mjs";
import { folioLeaves } from "../../lib/workbench-notebooks.mjs";
import { bookstallArticle } from "../../lib/fieldnotes.mjs";
import WorkbenchReadingControls from "./WorkbenchReadingControls";
import useSoundscape from "./useSoundscape";
import SoundPreferences from "./SoundPreferences";
import useWorldTime from "./useWorldTime";
import useWeather from "./useWeather";
import { weatherLabel } from "../../lib/weather.mjs";
import { biomeMoods } from "../../lib/world-time.mjs";
import { linkedProjectId } from "../../lib/project-library.mjs";
import {
  chapters,
  allChapters,
  readingSections,
} from "../../lib/world-story.mjs";
import {
  streetRoutes,
  westLandingStop,
  streetIndex,
  streetStop,
  streetRange,
  workshopWalkStart,
  workshopWalkEnd,
} from "../../lib/street-view.mjs";
import { externalFieldnotes } from "../../lib/fieldnotes.mjs";
import WaterfrontControls from "./WaterfrontControls";
import {waterfrontFor,waterfrontSelection} from "../../lib/waterfront-workshops.mjs";
import { placeStops, visiblePlaceStopGroups } from "../../lib/place-stops.mjs";
import { roomWorldDestination, entertainmentSection } from "../../lib/reading-rooms.mjs";
import { shows } from "../../json/personal";
import { portfolioProject } from "../../lib/portfolio-projects";
import WorldLoader from "./WorldLoader";
import {
  worldReturnState,
  withWorldReturn,
  replaceWorldHistory,
  hasEnteredWorld,
  rememberWorldEntry,
} from "../../lib/world-return.mjs";
import {
  PHONE_LAYOUT_QUERY,
  isGuidedBridgeStep,
  navigationStop,
} from "../../lib/mobile-navigation.mjs";
import { initialTier, chooseTier, readDevice } from "../../lib/device-tier.mjs";
import {
  graphicsMode as validGraphicsMode,
  graphicsModes,
  requestedTier,
} from "../../lib/graphics-quality.mjs";
import { worldLoading } from "../../lib/world-loading.mjs";
import { createEntrancePreloader } from "../../lib/world-assets.mjs";
function bridgeWalkEntry(biome) {
  const group = biome === "studio" ? "viaduct" : "bay";
  return `street:${streetRoutes[biome].findIndex(node => node.group === group)}`;
}
let terrainPreparation;
const preloadAssets = createEntrancePreloader({ onProgress: worldLoading.report });
function prepareWorldTerrain() {
  return (terrainPreparation ||= (async () => {
    const { prepareTerrainInBackground } =
      await import("../../lib/terrain-preparation.mjs");
    const terrainMethod = await prepareTerrainInBackground();
    worldLoading.report({ terrain: true, terrainMethod });
  })());
}
const WorldScene = dynamic(
  async () => {
    await prepareWorldTerrain();
    const scene = await import("./WorldScene");
    worldLoading.report({ code: true });
    return scene;
  },
  { ssr: false, loading: () => null },
);
function clearProjectLink() {
  if (linkedProjectId(window.location.hash))
    replaceWorldHistory(
      window.history,
      window.location.pathname + window.location.search,
    );
}

function backToAetherSample(event) {
  if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  // The same tab can recover its exact scroll position through native Back.
  // A shared address or a new tab uses the ordinary, fully specified link.
  const navigation = window.navigation;
  const previous = navigation?.entries()[navigation.currentEntry.index - 1]?.url;
  if (!previous) return;
  const source = new URL(previous);
  const target = new URL(event.currentTarget.href);
  if (source.origin === target.origin && source.pathname === target.pathname &&
      source.hash === target.hash && source.searchParams.get("branch") === target.searchParams.get("branch") &&
      source.searchParams.get("q") === target.searchParams.get("q")) {
    event.preventDefault();
    history.back();
  }
}

class WorldBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error) {
    if (process.env.NODE_ENV === "development")
      console.error("World rendering failed", error);
    this.props.onFailure?.(error);
  }
  render() {
    return this.state.failed ? (
      <div className="world-unavailable">
        <h2>Still my world.</h2>
        <p>Read the story or explore the index below.</p>
      </div>
    ) : (
      this.props.children
    );
  }
}
export default function ExperienceShell({ entryBiome = "projects", entryStop, entryProject, entryStudio, entryNotebook, entryLeaf = 0, entryBranch, fromAetherSample = false, portfolioHref, openDirectory = false } = {}) {
  const [biome, setBiome] = useState(entryBiome),
    [stop, setStop] = useState(entryStudio || entryStop || "arrival"),
    [lightMode, setLightMode] = useState("live"),
    [playing, setPlaying] = useState(false),
    [visible, setVisible] = useState(true),
    [reset, setReset] = useState(0),
    [roomReset, setRoomReset] = useState(0),
    [sheet, setSheet] = useState(null),
    [previewsExpanded, setPreviewsExpanded] = useState(false),
    [pierVisitsOpen, setPierVisitsOpen] = useState(false),
    [gardenVisitsOpen, setGardenVisitsOpen] = useState(false),
    [quayVisitsOpen, setQuayVisitsOpen] = useState(false),
    [hallVisitsOpen, setHallVisitsOpen] = useState(false),
    [phone, setPhone] = useState(false),
    [toolsExpanded, setToolsExpanded] = useState(false),
    [collection, setCollection] = useState("all"),
    [still, setStill] = useState(false),
    [graphicsError, setGraphicsError] = useState(false),
    [hover, setHover] = useState(emptyHover),
    [introBottom, setIntroBottom] = useState(0),
    [tierCeiling, setTierCeiling] = useState(null),
    [graphicsMode, setGraphicsMode] = useState("auto"),
    [sceneReady, setSceneReady] = useState(false),
    [prepareWorld, setPrepareWorld] = useState(false),
    [entered, setEntered] = useState(null);
  const [notebook, setNotebook] = useState(() => ({
    slug: entryStudio === "workbench" ? (entryNotebook ?? entryProject) : null, page: entryLeaf,
  }));
  const selectedBook = portfolioProject(notebook.slug);
  const bookProject = selectedBook?.studio === "workbench" ? selectedBook : null;
  const leaves = useMemo(() => bookProject ? folioLeaves(bookProject) : [], [bookProject]);
  const leaf = Number.isInteger(notebook.page) && notebook.page >= 0 && notebook.page < leaves.length ? notebook.page : 0;
  function changeNotebook(slug, page) {
    setNotebook({ slug, page });
    const url = new URL(location.href);
    url.searchParams.set("notebook", slug || "shelf");
    if (page) url.searchParams.set("leaf", String(page + 1));
    else url.searchParams.delete("leaf");
    replaceWorldHistory(history, url.pathname + url.search + url.hash);
  }
  function clearNotebookAddress() {
    const url = new URL(location.href);
    if (!url.searchParams.has("notebook")) return;
    url.searchParams.delete("notebook");
    url.searchParams.delete("leaf");
    replaceWorldHistory(history, url.pathname + url.search + url.hash);
  }
  function selectNotebook(slug) { changeNotebook(slug || null, 0); }
  function turnNotebookPage() { if (bookProject) changeNotebook(bookProject.slug, (leaf + 1) % leaves.length); }
  useEffect(() => {
    try {
      setTierCeiling(chooseTier(readDevice()));
    } catch {
      setTierCeiling("medium");
    }
    try {
      const requested = new URLSearchParams(location.search).get("quality");
      setGraphicsMode(
        validGraphicsMode(
          requested ?? localStorage.getItem("sri-graphics-quality"),
        ),
      );
    } catch {
      /* Auto remains available when browser storage is disabled. */
    }
    const light = new URLSearchParams(location.search).get("light");
    if (lightModes.includes(light)) setLightMode(light);
  }, []);
  const chooseLight = useCallback((mode) => {
    setLightMode(mode);
    const url = new URL(window.location.href);
    if (mode === "live") url.searchParams.delete("light");
    else url.searchParams.set("light", mode);
    replaceWorldHistory(window.history, url.pathname + url.search + url.hash);
  }, []);
  const chooseGraphics = useCallback((mode) => {
    const next = validGraphicsMode(mode);
    setGraphicsMode(next);
    try {
      localStorage.setItem("sri-graphics-quality", next);
    } catch {}
    const url = new URL(window.location.href);
    if (next === "auto") url.searchParams.delete("quality");
    else url.searchParams.set("quality", next);
    replaceWorldHistory(window.history, url.pathname + url.search + url.hash);
  }, []);
  const mobileTools = useRef(null);
  const restoredTools = useRef(null);
  const mobileToolsToggle = useRef(null);
  const focusWalkExit = useRef(false);
  const bridgeOrigin = useRef(null);
  const directSpan = useRef(false);
  const directSpanEntry = useRef(null);
  const bridgeNext = useRef(null);
  const technicianEntry = useRef(null);
  const technicianProgram = useRef(null);
  const programProject = useRef(null);
  const quayReturn = useRef(null);
  const shoreStudioOrigin = useRef(null);
  const workshopOrigin = useRef(false);
  const workshopEntry = useRef(null);
  const shopWindowEntry = useRef(null);
  const shopStudioEntry = useRef(null);
  const compactShopSteps = useRef(null);
  const focusAetherEntry = useRef(entryStudio === "aether");
  const monitorEntry = useRef(null);
  const monitorBack = useRef(null);
  const shopFocus = useRef(null);
  const studioFromWindow = useRef(false);
  useEffect(() => {
    const mq = matchMedia(PHONE_LAYOUT_QUERY);
    const update = () => setPhone(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  const collapseTools = useCallback(() => {
    // Selecting a view must never leave focus inside the now-inert drawer.
    if (mobileTools.current?.contains(document.activeElement))
      mobileToolsToggle.current?.focus({ preventScroll: true });
    setToolsExpanded(false);
  }, []);
  useEffect(() => {
    if (restoredTools.current !== null) {
      setToolsExpanded(restoredTools.current);
      restoredTools.current = null;
      return;
    }
    collapseTools();
    if (
      stop.startsWith("roam") ||
      stop.startsWith("street:") ||
      (!phone &&
        biome === "projects" &&
        (projectExhibits[stop] || stop === "keynote"))
    )
      setToolsExpanded(true);
  }, [biome, stop, collapseTools, phone]);
  useEffect(() => {
    // Keep narrow-screen street views on supported cameras.
    const nextStop = navigationStop(biome, stop, phone);
    if (nextStop !== stop) {
      setStop(nextStop);
      setReset((value) => value + 1);
    }
  }, [biome, stop, phone]);
  const hint = hover.text;
  const setHint = useCallback((text, event, cursor) => {
    setHover((current) => nextHover(current, text, event, cursor));
  }, []);
  const markReady = useCallback(() => setSceneReady(true), []);
  const prepareScene = useCallback(() => setPrepareWorld(true), []);
  const visitedScreens = useRef(new Set());
  const [walkerStatus, setWalkerStatus] = useState({
    distance: 0,
    cruise: false,
  });
  const reportWalker = useCallback((patch) => {
    setWalkerStatus((s) => ({ ...s, ...patch }));
    if (patch.world) setBiome(patch.world);
  }, []);
  const walkOrigin = useRef(null);
  const exitWalking = useCallback(() => {
    const origin = walkOrigin.current;
    walkOrigin.current = null;
    if (origin) {
      shoreFocus.current = origin.biome === biome ? origin.selector : null;
      setStop(origin.biome === biome ? origin.stop : "arrival");
      setReset(n => n + 1);
      return;
    }
    const waterfront = waterfrontFor(biome);
    if (stop === "roam:waterfront" && waterfront) {shoreFocus.current="#waterfront-action";setStop(waterfront.slug);setReset(n=>n+1);return;}
    const entry = stop.slice(5);
    if (biome === "trail") shoreFocus.current = "#trail-walk-entry, .free-roam-entry";
    if (biome === "studio") shoreFocus.current = "#pier-walk-entry";
    if(entry==="cinema-quay") shoreFocus.current="#quay-walk-entry";
    if (biome === "trail" && Object.hasOwn(woodlandViews,entry)) shoreFocus.current="#woodland-walk";
    if (biome === "projects" && entry === "water-landing") shoreFocus.current="#climb-water-steps";
    if (biome === "projects" && entry === "calibration-hall") shoreFocus.current="#hall-walk";
    if (biome === "projects" && entry === "sample-quay") shoreFocus.current = "#quay-roam";
    setStop(entry === "agentex-entrance" || placeStops[biome]?.some((s) => s.id === entry)
      ? entry : "arrival");
    setReset((n) => n + 1);
  }, [biome, stop]);
  const [exhibitValues, setExhibitValues] = useState(() => entryBranch ? { aether: entryBranch } : {});
  const [keynoteIndex, setKeynoteIndex] = useState(0);
  const [visitorColor, setVisitorColor] = useState(0);
  const [entertainmentChannel, setEntertainmentChannel] = useState(0);
  const ticket = usePierTicket(entertainmentChannel);
  const ticketOrigin = useRef("arrival");
  const [roomDetail, setRoomDetail] = useState(null);
  const changeSoundRoom = useCallback((detail) => {
    setRoomDetail(detail);
    // Keep Open page and restored visits aligned with the visible music tab.
    if (sheet === "music") setCollection(entertainmentSection(detail));
  }, [sheet]);
  const [searchOpen, setSearchOpen] = useState(false);
  const [ballRequests, setBallRequests] = useState({});
  const [courtActivity, setCourtActivity] = useState({});
  const reportCourtActivity = useCallback((id, busy) => {
    setCourtActivity((current) =>
      current[id] === busy ? current : { ...current, [id]: busy },
    );
  }, []);
  const playCourt = useCallback((id) => {
    setCourtActivity((current) => ({ ...current, [id]: true }));
    setBallRequests((current) => ({
      ...current,
      [id]: (current[id] || 0) + 1,
    }));
  }, []);
  const residentClock = useRef({ elapsed: 0, waveAt: -Infinity });
  useEffect(() => {
    try {
      const stored = localStorage.getItem("sri-wanderer-color");
      const color =
        stored === null
          ? crypto.getRandomValues(new Uint8Array(1))[0] % 4
          : Number(stored);
      if (Number.isInteger(color) && color >= 0 && color < 4) {
        setVisitorColor(color);
        localStorage.setItem("sri-wanderer-color", String(color));
      }
    } catch {
      /* The visitor can still choose a color without storage. */
    }
  }, []);
  const liveTime = useWorldTime();
  const weather = useWeather();
  const solar = resolveWorldLight(lightMode, liveTime, weather);
  const daylight = solar.daylight;
  const night = daylight < 0.4;
  const audio = useSoundscape(
      biome === "projects" &&
        (stop === "bay" || streetStop(biome, stop)?.group === "bay")
        ? "bay"
        : biome === "projects" && stop === "keynote"
          ? "keynote"
          : biome === "trail" && stop === "camp"
            ? "camp"
            : biome,
      sheet,
      roomDetail,
      weather,
      { autoStart: true },
    ),
    returnFocus = useRef(null),
    chapterGuide = useRef(null),
    introduction = useRef(null),
    exploration = useRef(null);
  useEffect(() => {
    if (!playing || audio.reducedMotion) audio.cue("cancel-morph");
  }, [playing, audio.reducedMotion, audio.cue]);
  useLayoutEffect(() => {
    if (focusWalkExit.current) {
      focusWalkExit.current = false;
      // On leaving the inline phone strip, its former action disappears.
      // Focus the surviving control before the drawer becomes inert.
      mobileToolsToggle.current?.focus({ preventScroll: true });
    }
  }, [stop]);
  useEffect(() => {
    // A stop selector or its Back control can unmount on navigation. Keep
    // keyboard focus in the local controls when the old target disappears.
    if (document.activeElement === document.body) {
      const target =
        introduction.current?.querySelector(".studio-entry-action, .home-workshop-entry") ||
        exploration.current?.querySelector(".workshop-next") ||
        (phone && !toolsExpanded && mobileToolsToggle.current?.getClientRects().length
          ? mobileToolsToggle.current : null) ||
        exploration.current?.querySelector('[aria-pressed="true"]') ||
        exploration.current?.querySelector(
          "button:not(:disabled):not([aria-disabled=true])",
        );
      target?.focus({ preventScroll: true });
    }
  }, [biome, stop, still, phone, toolsExpanded, entered]);
  const boundPlaceTools = !phone && stop !== "arrival" && ["projects", "court", "entertainment"].includes(biome);
  useLayoutEffect(() => {
    if (!boundPlaceTools) return;
    const heading = introduction.current, tools = exploration.current;
    const shell = tools?.closest(".experience-shell");
    if (!heading || !tools || !shell) return;
    const measure = () => {
      const frame = shell.getBoundingClientRect();
      const headingBottom = heading.getBoundingClientRect().bottom - frame.top;
      const bottom = parseFloat(getComputedStyle(tools).bottom) || 0;
      // Independent top/bottom anchors must share the actual available space.
      // Font loading, zoom and translated headings can all change this height.
      tools.style.setProperty("--place-tools-height",
        `${Math.max(0, Math.floor(frame.height - bottom - headingBottom - 16))}px`);
    };
    const observer = new ResizeObserver(measure);
    observer.observe(heading);
    observer.observe(shell);
    window.addEventListener("resize", measure);
    measure();
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
      tools.style.removeProperty("--place-tools-height");
    };
  }, [biome, boundPlaceTools, stop, still]);
  useEffect(() => {
    const strip = exploration.current?.querySelector(".place-stops");
    if (!strip) return;
    const revealSelection = () => {
      const selected = strip.querySelector('[aria-pressed="true"]');
      if (!selected || strip.scrollWidth <= strip.clientWidth) return;
      strip.scrollTo({
        left:
          strip.scrollLeft +
          selected.getBoundingClientRect().left -
          strip.getBoundingClientRect().left -
          (strip.clientWidth - selected.offsetWidth) / 2,
        behavior: playing ? "smooth" : "instant",
      });
    };
    const observer = new ResizeObserver(revealSelection);
    observer.observe(strip);
    revealSelection();
    return () => observer.disconnect();
  }, [biome, stop, still, playing]);
  useEffect(() => {
    if (biome !== "planet") return;
    const measure = () =>
      setIntroBottom(
        Math.ceil(introduction.current?.getBoundingClientRect().bottom || 0),
      );
    const observer = new ResizeObserver(measure);
    observer.observe(introduction.current);
    window.addEventListener("resize", measure);
    measure();
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [biome]);
  useEffect(() => {
    const guide = chapterGuide.current;
    const current = guide?.querySelector('[aria-current="location"]');
    if (!current || guide.scrollWidth <= guide.clientWidth) return;
    guide.scrollTo({
      left:
        guide.scrollLeft +
        current.getBoundingClientRect().left -
        guide.getBoundingClientRect().left -
        (guide.clientWidth - current.offsetWidth) / 2,
      behavior: playing ? "smooth" : "instant",
    });
  }, [biome, playing]);
  const failedModel = useRef(null);
  const graphicsUnavailable = useCallback((error) => {
    if (error) console.warn("World view unavailable", error.message || error);
    failedModel.current = /^Could not load (\/models\/[^\s:]+\.glb(?:\?[^\s:]*)?):/.exec(error?.message || "")?.[1] || null;
    setGraphicsError(true);
    setStill(true);
    setHint("");
  }, []);
  const preparingDestination = entered === true && !sceneReady && !still && !graphicsError;
  useEffect(() => {
    if (!preparingDestination || !visible) return;
    // Give a lost or stalled WebGL context the same reading/retry recovery
    // as a graphics error. Hidden tabs do not spend this foreground timeout.
    const timer = setTimeout(graphicsUnavailable, 60000);
    return () => clearTimeout(timer);
  }, [preparingDestination, visible, graphicsUnavailable]);
  const preloadScene = useCallback(() => {
    preloadAssets(requestedTier(graphicsMode, tierCeiling || initialTier()), biome);
    prepareWorldTerrain().catch(graphicsUnavailable);
  }, [biome, graphicsUnavailable, tierCeiling, graphicsMode]);
  useEffect(() => {
    const mq = matchMedia("(prefers-reduced-motion: reduce)");
    const update = () =>
      setPlaying(!mq.matches && !navigator.connection?.saveData);
    // A return restores the visitor's explicit pause choice below.
    update();
    mq.addEventListener("change", update);
    const visibility = () => setVisible(!document.hidden);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      mq.removeEventListener("change", update);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, []);
  const open = useCallback((id) => {
    setEntered(true);
    if (id !== "work") clearProjectLink();
    setRoomDetail(null);
    setSheet(id);
  }, []);
  function show(id, group = "all", trigger = document.activeElement) {
    returnFocus.current = trigger;
    setCollection(group);
    audio.cue("open");
    open(id);
  }
  function changeChannel(index) {
    setEntertainmentChannel(index);
    audio.cue("object");
  }
  function close() {
    clearProjectLink();
    setSheet(null);
    requestAnimationFrame(() => {
      const previous = returnFocus.current;
      const target =
        previous?.isConnected && previous !== document.body
          ? previous
          : (previous?.id && document.getElementById(previous.id)) ||
            exploration.current?.querySelector('[aria-pressed="true"]') ||
            exploration.current?.querySelector("button");
      target?.focus({ preventScroll: true });
    });
  }
  const arrive = useCallback(
    (id) => {
      const morph =
        biome !== "planet" &&
        id !== "planet" &&
        skinIdentity(biome) !== skinIdentity(id) &&
        playing &&
        !audio.reducedMotion;
      audio.cue(morph ? "morph" : "travel", { destination: id });
      setBiome(id);
      setStop("arrival");
      setHint("");
    },
    [audio.cue, audio.reducedMotion, biome, playing],
  );
  function travel(id) {
    albumCameraTrip.current = false;
    clearNotebookAddress();
    shoreStudioOrigin.current = null;
    workshopOrigin.current=false;
    clearProjectLink();
    setSheet(null);
    arrive(id);
    setReset((n) => n + 1);
  }
  function explore(id, trigger) {
    if (id === "roam" || id.startsWith("roam:")) {
      if (!stop.startsWith("roam")) {
        const button = trigger || document.activeElement;
        walkOrigin.current = {biome, stop, selector:button?.id ? "#"+CSS.escape(button.id) : null};
      }
    } else walkOrigin.current = null;
    if (id==="roam" && biome==="court" && stop==="arrival") id="roam:cinema-quay";
    const site=waterfrontFor(biome);
    if (id === "sample-launch") setLaunchFromLanding(stop === "water-landing");
    if (waterfrontSelection(biome,id)) shoreFocus.current="#waterfront-action";
    else if (site && id===site.portal && waterfrontSelection(biome,stop)) shoreFocus.current="#waterfront-entry";
    if (site && id===site.slug && ((site.district==="home" && stop==="lantern-row-13") ||
      (site.district==="after-hours" && stop==="b-side-pier-11"))) shoreFocus.current="#waterfront-meet";
    if (sharedRideViews[id] || homeDockViews[id] || transferQuayViews[id]) shoreFocus.current="#transfer-inspect";
    if (homeDockViews[stop] && id==="arrival") shoreFocus.current="#home-shelter-details";
    if (biome === "studio" && id === "quay-studio") shoreFocus.current = "#quay-studio-return";
    if (biome === "studio" && stop === "quay-studio" && id === "overview") shoreFocus.current = "#quay-studio-entry";
    if (transferQuayViews[stop] && id==="arrival") shoreFocus.current="#transfer-board-entry";
    if (sharedRideViews[stop] && sharedRideViews[stop].ride===id) shoreFocus.current="#vehicle-hardware";
    if (id === "granite-ridge") shoreFocus.current="#ridge-return";
    if (stop === "granite-ridge" && id === "island-overview") shoreFocus.current="#ridge-entry";
    if (id === "granite-shore") shoreFocus.current="#granite-fork-return";
    if (stop === "granite-shore" && id === "boardwalk") shoreFocus.current="#granite-fork-entry";
    if (id === "survey-lodge") shoreFocus.current = "#fern-press-entry";
    if (id === "fern-press") shoreFocus.current = "#lodge-proof";
    if (Object.hasOwn(woodlandViews, id)) shoreFocus.current = woodlandDetail[id] ? "#woodland-detail" : "#woodland-stations";
    if (Object.hasOwn(woodlandViews, stop) && id === "arrival") shoreFocus.current = "#redwood-grove-entry";
    if (biome === "projects" && studioFronts[id]) shoreFocus.current = "#studio-construction";
    if (biome === "projects" && Object.hasOwn(foundryQuayStops,id)) {
      if (id === "sample-quay") shoreFocus.current = quaySubjects[stop] ? "#quay-subject" : foundryStudyByStop[stop] ? "#quay-line" : stop === "sample-launch" ? "#quay-berth" : "#quay-inspect";
      else if (quaySubjects[id]) shoreFocus.current="#quay-subject";
      else if (foundryStudyByStop[id]) shoreFocus.current="#line-station";
      else if (id === "sample-launch") shoreFocus.current = "#quay-lift";
      else shoreFocus.current = stop === "optics-counter" || stop === "optics-seated" ? "#quay-eye" : "#quay-align";
    }
    if (stop === "sample-quay" && id === "arrival") shoreFocus.current = "#sample-quay-entry";
    if (id === "water-landing" || id === "calibration-hall" || id === "calibration-bench" || id === "gauge-room" || id === "calibration-glaze") shoreFocus.current = "#hall-primary";
    if (id === "bridge-bearing") shoreFocus.current="#bearing-return";
    if (stop === "bridge-bearing" && id === "water-landing") shoreFocus.current="#bearing-entry";
    if (stop === "sample-launch" && id === "water-landing") shoreFocus.current = "#water-launch-entry";
    if (stop === "water-landing" && id === "calibration-hall") shoreFocus.current = "#water-landing-entry";
    if (stop === "gauge-room" && id === "calibration-hall") shoreFocus.current = "#hall-gauge-entry";
    if (stop === "calibration-glaze" && id === "calibration-hall") shoreFocus.current = "#hall-glaze-entry";
    if (stop === "calibration-hall" && id === "arrival") shoreFocus.current = "#calibration-entry";
    if (id === "signal-yard") shoreFocus.current = "#exchange-action";
    if (residentVisits[id]?.world === biome) shoreFocus.current = "#resident-workshop-back";
    if (residentVisits[stop]?.workshop === id) shoreFocus.current = id==="sample-quay" ? "#quay-subject" : "#resident-visit-entry";
    if (stop === "signal-yard" && id === "arrival") shoreFocus.current = "#exchange-entry";
    if (id === "nurse-log" && stop !== id) {
      windfallOrigin.current = biome === "trail" ? stop : "arrival";
      shoreFocus.current = "#windfall-back";
    }
    if (stop === "nurse-log" && id === "arrival") shoreFocus.current = "#windfall-entry";
    if (id === "rowing-gallery") shoreFocus.current = "#rowing-stairs";
    if (id === "rowing-float") shoreFocus.current = "#rowing-blade";
    if (id === "broadside") shoreFocus.current = "#broadside-wind";
    if (id === "keynote") shopFocus.current = "keynote";
    if (id !== "soda") workshopOrigin.current=false;
    if (stop === "workbench" && id !== stop) clearNotebookAddress();
    if (biome === "trail" && id === "field-camera" && !stop.startsWith("plate-") && stop !== id) {
      cameraOrigin.current = stop === "arrival" ? "arrival" : "overlook";
      movePhotoFocus.current = true;
    }
    if (biome === "studio" && (id === "dispatch" || (stop === "dispatch" && id === "arrival"))) {
      dispatchFocus.current = true;
    }
    if (shoreStudioOrigin.current && !(
      (biome === "projects" && ["aether", "aether-monitor"].includes(id)) ||
      (biome === "future" && ["writing", "binding", "chart", "field-album"].includes(id))
    )) shoreStudioOrigin.current = null;
    if (biome === "studio" && (id === "east-landing" || id === "east-junction")) {
      if (!atEastLanding && !atEastTable) {
        eastOrigin.current = { stop, expanded:toolsExpanded, button:document.activeElement };
      }
      eastFocus.current = id === "east-junction" ? "table-turn" : "table-approach";
    }
    if (biome === "studio" && id === "winding-house") {
      if (stop !== "cable-car" || cableOrigin.current?.stop !== "winding-house")
        windingOrigin.current = { stop, expanded: toolsExpanded };
      shoreFocus.current = "#winding-ride";
    }
    if (biome === "studio" && id === "sail-loft") loftFocus.current = "loft";
    if (biome === "studio" && stop === "sail-loft" && id === "cable-car") loftFocus.current = "cabin";
    if (biome === "studio" && id === "summit-door" && stop !== id) {
      if (!(stop === "desk" && deskFromSummit.current)) {
        summitOrigin.current = ["cable-car", "desk"].includes(stop) ? stop : null;
      }
      summitFocus.current = waterfrontSelection(biome,stop) ? "#waterfront-entry" : "#summit-study-entry";
    }
    deskFromSummit.current = biome === "studio" && stop === "summit-door" && id === "desk";
    if (deskFromSummit.current) summitFocus.current = "#summit-study-link";
    if (biome === "studio" && id === "print-window" && stop !== id) {
      printOrigin.current = { biome, stop, expanded: toolsExpanded, albumCamera: albumCameraTrip.current };
      printFocus.current = "counter";
      setInspectingPrint(false);
    }
    if (biome === "studio" && id === "cable-car" && stop !== id && stop !== "summit-door" && stop !== "sail-loft") {
      if (stop !== "winding-house" || windingOrigin.current.stop !== "cable-car")
        cableOrigin.current = { stop, expanded: toolsExpanded };
      cableFocus.current = stop === "winding-house"
        ? (windingOrigin.current.stop === "cable-car" ? "exchange" : "line")
        : "ride";
      setCableWindow(stop === "winding-house" ? "line" : "city");
    }
    if (biome === "studio" && id === "radar" && stop !== "pilot-launch") radarFocus.current = true;
    if (biome === "studio" && id === "pilot-launch") setLaunchView("helm");
    if (biome === "studio" && id === "radar" && ["pilot-launch", "ferry-deck"].includes(stop)) {
      const ferry = stop === "ferry-deck";
      setRadarTrack(radarTracks.findIndex(track => track.id === (ferry ? "ferry" : "harbor-launch")));
      shoreFocus.current = ferry ? "#ferry-board" : "#launch-board";
    }
    if (id === "bay") directSpan.current = false;
    if (id !== "aether-monitor" && !(stop === "aether-monitor" && id === "aether"))
      studioFromWindow.current = biome === "projects" && stop === "aether-window" && id === "aether";
    if (phone && street?.group === "workshop" && (id === "desk" || id === "overview"))
      focusWalkExit.current = true;
    audio.cue("travel");
    setHint("");
    setStop(navigationStop(biome, id, phone));
    setReset((n) => n + 1);
  }
  function exploreShop(id) {
    shopFocus.current = stop === "aether-monitor" && id === "aether" ? "monitor-return" : id;
    if (id === "keynote" && stop === "technician") restoredTools.current = true;
    if (id === "arrival") {
      quayReturn.current = stop === "technician" ? technicianEntry : shopWindowEntry;
      if (phone) restoredTools.current = true;
    }
    explore(id);
  }
  useLayoutEffect(() => {
    if (stop === "aether" && shopFocus.current === "monitor-return") {
      (phone ? compactShopSteps.current?.querySelector('[aria-pressed="true"]') : monitorEntry.current)?.focus({ preventScroll: true });
      shopFocus.current = null;
      return;
    }
    if (shopFocus.current !== stop || biome !== "projects") return;
    if (stop === "arrival" && phone && !toolsExpanded) return;
    const target = stop === "arrival" ? (quayReturn.current || shopWindowEntry).current
      : stop === "keynote" ? programProject.current
      : stop === "technician" ? technicianProgram.current
      : stop === "aether-window" ? shopStudioEntry.current
      : stop === "aether-monitor" ? monitorBack.current
      : (phone ? compactShopSteps : exploration).current?.querySelector('[aria-pressed="true"]');
    target?.focus({ preventScroll: true });
    shopFocus.current = null;
  }, [biome, stop, phone, toolsExpanded]);
  // Terminals (the "/" bar, the Discoveries console) act through one event.
  const commandAction = useRef(null);
  commandAction.current = (action) => {
    if (action.type === "travel") travel(action.biome);
    else if (action.type === "stop") {
      if (action.biome !== biome) travel(action.biome);
      else setSheet(null);
      explore(action.stop);
    } else if (action.type === "open") show(action.content);
  };
  useEffect(() => {
    const onCommand = (event) => commandAction.current?.(event.detail);
    window.addEventListener(COMMAND_EVENT, onCommand);
    return () => window.removeEventListener(COMMAND_EVENT, onCommand);
  }, []);
  function changeExhibit(id, value) {
    if ((id.startsWith("line-") && Object.hasOwn(foundryOperations,id.slice(5)) && typeof value === "boolean") ||
        (["soda-bench-out", "hall-aligned", "gauge-sample", "ferry-seat-down", "paper-mill", "scenery-shop", "scenery-loft", "survey-lodge", "quay-optics", "quay-gantry", "quay-transfer", "edition-studio", "edition-entertainment", "edition-future"].includes(id) && typeof value === "boolean") ||
        (id === "broadside" && ["print","note"].includes(value)) ||
        (id === "rowing-blade" && ["squared","feathered"].includes(value))) {
      setExhibitValues(current => ({...current,[id]:value}));
      audio.cue("object");
      return;
    }
    if(id==="prototype-bench" && ["terrain","stream"].includes(value)){
      setExhibitValues(current=>({...current,[id]:value}));
      audio.cue("object");
      return;
    }
    if (id === "workshop-class" && Object.hasOwn(workshopLessons,value)) {
      setExhibitValues(current=>({...current,[id]:value,"workshop-run":(current["workshop-run"] || 0)+1}));
      audio.cue("object");
      return;
    }
    if (id === "signal-yard") {
      setExhibitValues(current => {
        if (!Object.hasOwn(exchangeStages,value) || !exchangeStage(current[id]).actions.some(([next]) => next === value)) return current;
        return {...current,[id]:value};
      });
      audio.cue("object");
      return;
    }
    if (id === "run-floor") {
      setExhibitValues(current => ({ ...current, [id]: nextFloorStage(current[id] || "choose",value) }));
      audio.cue("object");
      return;
    }
    if (!projectExhibits[id] || exhibitStep(id, value)?.id !== value) return;
    audio.cue("object");
    setHint("");
    setExhibitValues((current) => ({ ...current, [id]: value }));
  }
  const openProject = useCallback(
    (id, origin) => {
      returnFocus.current = origin?.isConnected ? origin :
        document.activeElement === document.body
          ? exploration.current?.querySelector(`[data-project="${id}"]`) ||
            exploration.current?.querySelector('[aria-pressed="true"]') ||
            exploration.current?.querySelector("button")
          : document.activeElement;
      audio.cue("open");
      setCollection("all");
      window.location.hash = `project-${id}`;
      setSheet("work");
    },
    [audio.cue],
  );
  useEffect(() => {
    const follow = () => {
      const id = linkedProjectId(window.location.hash);
      if (portfolioProject(id)) {
        setCollection("all");
        open("work");
      }
    };
    const url =
      window.location.pathname + window.location.search + window.location.hash;
    const saved = worldReturnState(window.history.state, url);
    let previouslyEntered = false;
    try {
      previouslyEntered = hasEnteredWorld(window.sessionStorage);
    } catch {}
    if (!saved) setPreviewsExpanded(false);
    setEntered(Boolean(saved || previouslyEntered));
    if (
      saved &&
      (saved.biome === "planet" ||
        allChapters.some((c) => c.id === saved.biome))
    ) {
      focusAetherEntry.current = false;
      restoredTools.current = saved.toolsExpanded === true;
      setToolsExpanded(restoredTools.current);
      setBiome(saved.biome);
      studioFromWindow.current = saved.studioFromWindow === true && ["aether", "aether-monitor"].includes(saved.stop);
      setStop(
        navigationStop(
          saved.biome,
          saved.stop,
          matchMedia(PHONE_LAYOUT_QUERY).matches,
        ),
      );
      setSheet(
        saved.sheet === "index" ||
          readingSections.some((r) => r.id === saved.sheet)
          ? saved.sheet
          : null,
      );
      setCollection(saved.collection || "all");
      if (saved.notebook && typeof saved.notebook === "object") setNotebook(saved.notebook);
      setPreviewsExpanded(saved.previewsExpanded !== false);
      setPlaying(saved.playing === true);
      setStill(saved.still === true);
      // A time preview is explicit in the address, never a hidden old visit.
      const requestedLight = new URLSearchParams(window.location.search).get(
        "light",
      );
      setLightMode(
        lightModes.includes(requestedLight) ? requestedLight : "live",
      );
      // Do not replay an old ?room= link over the restored camera or sheet.
      window.addEventListener("hashchange", follow);
      return () => window.removeEventListener("hashchange", follow);
    }
    const params = new URLSearchParams(window.location.search);
    if (entryStudio || openDirectory) {
      setBiome("projects");
      setStop(entryStudio || "arrival");
      if (openDirectory) open("work");
      else follow();
      window.addEventListener("hashchange", follow);
      return () => window.removeEventListener("hashchange", follow);
    }
    const requestedRoom = params.get("room");
    if (readingSections.some((s) => s.id === requestedRoom)) {
      const destination = roomWorldDestination(
        requestedRoom,
        params.get("collection") || "all",
      );
      setBiome(destination.world);
      setStop(destination.stop);
      if (requestedRoom === "work")
        setCollection(params.get("collection") || "all");
      else if (requestedRoom === "music")
        setCollection(entertainmentSection(params.get("collection")));
      open(requestedRoom);
    }
    follow();
    window.addEventListener("hashchange", follow);
    return () => window.removeEventListener("hashchange", follow);
  }, [open, entryProject, entryStudio, openDirectory]);
  const returnSnapshot = useRef(null);
  returnSnapshot.current = {
    entered,
    biome,
    stop,
    studioFromWindow: studioFromWindow.current,
    notebook,
    sheet,
    collection,
    previewsExpanded,
    toolsExpanded,
    playing,
    still,
    lightMode,
  };
  useEffect(() => {
    if (entered) {
      try {
        rememberWorldEntry(window.sessionStorage);
      } catch {}
    }
  }, [entered]);
  useEffect(() => {
    const save = () => {
      const snapshot = returnSnapshot.current;
      if (!snapshot?.entered) return;
      try {
        const url =
          window.location.pathname +
          window.location.search +
          window.location.hash;
        replaceWorldHistory(
          window.history,
          url,
          withWorldReturn(window.history.state, snapshot, url),
        );
      } catch {
        /* Navigation must work even when the browser denies storage. */
      }
    };
    const leaving = (event) => {
      const link = event.target.closest?.("a[href]");
      if (
        !link ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey ||
        link.target === "_blank"
      )
        return;
      if (
        link.origin === window.location.origin &&
        link.pathname !== window.location.pathname
      )
        save();
    };
    document.addEventListener("click", leaving, true);
    window.addEventListener("pagehide", save);
    return () => {
      document.removeEventListener("click", leaving, true);
      window.removeEventListener("pagehide", save);
    };
  }, []);
  const chapter = allChapters.find((c) => c.id === biome),
    chapterId = biome === "entertainment" ? "court" : biome,
    next =
      chapters[
        (chapters.findIndex((c) => c.id === chapterId) + 1) % chapters.length
      ];
  const street = streetStop(biome, stop);
  const mobileCinemaControls = phone && biome === "entertainment" && ["cinema","projector"].includes(stop) && !still;
  const bindingTable = biome === "future" && stop === "binding";
  const atChart = biome === "future" && stop === "chart";
  const inCableCar = biome === "studio" && stop === "cable-car";
  const winding = biome === "studio" && stop === "winding-house";
  const windingOrigin = useRef({ stop: "overview", expanded: false });
  const atEastLanding = biome === "studio" && stop === "east-landing";
  const atEastTable = biome === "studio" && stop === "east-junction";
  const eastOrigin = useRef(null), eastFocus = useRef(null);
  const [turntable,setTurntable] = useState({bridge:false,instant:true,working:false});
  const operateTurntable = useCallback(() => setTurntable(previous => ({
    bridge:!previous.bridge, instant:!playing, working:playing,
  })),[playing]);
  const finishTurntable = useCallback(() => setTurntable(previous =>
    previous.working ? {...previous,working:false} : previous),[]);
  function leaveEastLanding() {
    const origin = eastOrigin.current;
    eastFocus.current = "return";
    restoredTools.current = origin?.expanded === true;
    setToolsExpanded(restoredTools.current);
    explore(origin?.stop || "viaduct");
  }
  useLayoutEffect(() => {
    if (!eastFocus.current) return;
    const request = eastFocus.current;
    eastFocus.current = null;
    const origin = eastOrigin.current;
    const frame = requestAnimationFrame(() => {
      const previous = origin?.button;
      const control = request === "return" ?
        previous?.isConnected && previous.getClientRects().length && previous !== document.body ? previous :
        (document.getElementById("east-landing-entry") || document.querySelector(".mobile-tools-toggle, .home-workshop-entry")) :
        document.getElementById(request);
      control?.focus({preventScroll:true});
      if (request === "return") eastOrigin.current = null;
    });
    return () => cancelAnimationFrame(frame);
  },[biome,stop]);
  const atSailLoft = biome === "studio" && stop === "sail-loft";
  const [sailPull,setSailPull] = useState({taut:false,instant:true,working:false});
  const operateSail = useCallback(() => setSailPull(previous => ({
    taut:!previous.taut, instant:!playing, working:playing,
  })),[playing]);
  const finishSailPull = useCallback(() => setSailPull(previous =>
    previous.working ? {...previous, working:false} : previous), []);
  const loftEntry = useRef(null), loftWinch = useRef(null), loftFocus = useRef(null);
  useLayoutEffect(() => {
    if (loftFocus.current) {
      const control = loftFocus.current === "loft" ? loftWinch : loftEntry;
      loftFocus.current = null;
      control.current?.focus({preventScroll:true});
    }
  }, [atSailLoft, inCableCar]);
  const atSummitEntrance = biome === "studio" && stop === "summit-door";
  const summitOrigin = useRef(null), summitFocus = useRef(null), deskFromSummit = useRef(false);
  function leaveSummitEntrance() {
    const origin = summitOrigin.current;
    explore(origin || "arrival");
    deskFromSummit.current = false;
    summitFocus.current = origin === "cable-car" ? "#summit-cabin-link" :
      origin === "desk" ? "#summit-study-link" : ".home-workshop-entry";
    summitOrigin.current = null;
  }
  useLayoutEffect(() => {
    if (!summitFocus.current) return;
    const selector = summitFocus.current;
    summitFocus.current = null;
    const frame = requestAnimationFrame(() => document.querySelector(selector)?.focus({ preventScroll: true }));
    return () => cancelAnimationFrame(frame);
  }, [biome, stop]);
  const [cableWindow, setCableWindow] = useState("city");
  const cableOrigin = useRef(null), cableFocus = useRef(null), cableSwitch = useRef(null);
  function leaveCableCar() {
    cableFocus.current = "return";
    const origin = cableOrigin.current;
    restoredTools.current = origin?.expanded === true;
    setToolsExpanded(restoredTools.current);
    explore(origin?.stop || "arrival");
  }
  useLayoutEffect(() => {
    if (!cableFocus.current) return;
    const request = cableFocus.current;
    cableFocus.current = null;
    const frame = requestAnimationFrame(() => {
      const entry = document.querySelector('[data-cable-entry="true"]');
      const target = request === "exchange" ? document.getElementById("winding-line-entry") :
        request === "line" ? document.getElementById("along-cable-window") :
        request === "ride" ? cableSwitch.current : cableOrigin.current && entry?.getClientRects().length ? entry :
        document.querySelector(".home-workshop-entry") || document.querySelector(".mobile-tools-toggle");
      target?.focus({preventScroll:true});
    });
    return () => cancelAnimationFrame(frame);
  }, [inCableCar]);
  const atRadar = biome === "studio" && stop === "radar";
  const aboardFerry = biome === "studio" && stop === "ferry-deck";
  const aboardLaunch = biome === "studio" && (stop === "pilot-launch" || aboardFerry);
  const [launchView, setLaunchView] = useState("helm");
  const launchHeading = useRef(null);
  useEffect(() => {
    if (aboardLaunch && entered && sceneReady && !still && document.activeElement?.id!=="resident-visit-entry") {
      document.getElementById("launch-helm")?.focus({ preventScroll: true });
    }
  }, [aboardLaunch, entered, sceneReady, still]);
  const atDispatch = biome === "studio" && stop === "dispatch" && !still;
  const [dispatchPhase, setDispatchPhase] = useState("ready");
  const dispatchFocus = useRef(false);
  const dockEntry = useRef(null), dockControl = useRef(null);
  const finishDispatch = useCallback(() => {
    setDispatchPhase(phase => phase === "shipping" ? "delivered" : phase === "returning" ? "ready" : phase);
  }, []);
  useEffect(() => { if (!atDispatch) finishDispatch(); }, [atDispatch, finishDispatch]);
  useLayoutEffect(() => {
    if (!dispatchFocus.current) return;
    dispatchFocus.current = false;
    const frame = requestAnimationFrame(() => (atDispatch ? dockControl : dockEntry).current?.focus({ preventScroll: true }));
    return () => cancelAnimationFrame(frame);
  }, [atDispatch]);
  const [radarTrack, setRadarTrack] = useState(0);
  const [radarWide, setRadarWide] = useState(false);
  const radarReadout = useRef(null), radarEntry = useRef(null), radarSelected = useRef(null);
  const radarFocus = useRef(false);
  function visitRadar(id) {
    radarFocus.current = true;
    explore(id);
  }
  function selectRadarTrack(index) {
    setRadarTrack(index);
    setRadarWide(false);
  }
  useLayoutEffect(() => {
    if (!radarFocus.current) return;
    radarFocus.current = false;
    const control = atRadar ? radarSelected : radarEntry;
    const frame = requestAnimationFrame(() => control.current?.focus({preventScroll: true}));
    return () => cancelAnimationFrame(frame);
  }, [atRadar]);
  const chartEntry = useRef(null);
  const chartReturn = useRef(null);
  const chartFocus = useRef(false);
  const bindingLink = useRef(null);
  const bindingEntry = useRef(null);
  const bindingFocus = useRef(false);
  function visitWritingStop(id) {
    bindingFocus.current = true;
    chartFocus.current = id === "chart" || atChart;
    explore(id);
  }
  useLayoutEffect(() => {
    if (!bindingFocus.current) return;
    bindingFocus.current = false;
    const target = atChart ? chartReturn : bindingTable ? bindingLink : chartFocus.current ? chartEntry : bindingEntry;
    target.current?.focus({ preventScroll: true });
  }, [stop, bindingTable, atChart]);
  const mobileWritingStudio = phone && biome === "future" && stop === "writing";
  const atOverlook = biome === "trail" && stop === "overlook" && !still;
  const atFieldCamera = biome === "trail" && stop === "field-camera" && !still;
  const photographing = biome === "trail" && ["photo-wide","photo-detail","plate-wide","plate-detail"].includes(stop) && !still;
  const atPrintWindow = biome === "studio" && stop === "print-window" && !still;
  const [photoProof, setPhotoProof] = useState(counterSample);
  const [printFinish, setPrintFinish] = useState("color");
  const atAlbum = biome === "future" && stop === "field-album" && !still;
  const [albumEntry,setAlbumEntry] = useState(null);
  const [editingCaption,setEditingCaption] = useState(false);
  const albumOrigin = useRef("binding");
  const albumCameraTrip = useRef(false), albumPrintReturn = useRef(false);
  const paperProof = atAlbum && albumEntry ? albumEntry.proof : photoProof;
  const paperFinish = atAlbum && albumEntry ? albumEntry.finish : printFinish;
  const photoPaper = usePhotoPaper(paperProof, paperFinish, atPrintWindow || (atAlbum && Boolean(albumEntry)));
  const album = useAlbumSpread(atAlbum,albumEntry,photoPaper);
  function saveAlbum(entry) {
    setAlbumEntry(entry);
    try { sessionStorage.setItem(albumStorageKey,JSON.stringify(entry)); } catch { /* The mounted leaf stays available during the visit. */ }
  }
  function openAlbum(from) {
    albumOrigin.current = from;
    if(from === "print-window") {
      const same = albumEntry?.proof.src === photoProof.src;
      const entry = mountedPhotograph(photoProof,printFinish,same ? albumEntry.caption : "");
      if (!entry || !photoPaper?.url) return;
      saveAlbum(entry);setInspectingPrint(false);travel("future");
    }
    shoreFocus.current = "#album-primary";
    setStop("field-album");
  }
  function leaveAlbum() {
    if (albumOrigin.current === "print-window") {
      albumPrintReturn.current = true;
      travel("studio");setStop("print-window");setInspectingPrint(true);
      return;
    }
    shoreFocus.current = "#binding-album-entry";
    explore("binding");
  }
  function visitTicket() {
    ticketOrigin.current = biome === "entertainment" && stop === "cinema" ? "cinema" : "arrival";
    shoreFocus.current = "#pier-ticket-issue";
    if (biome !== "entertainment") travel("entertainment");
    setStop("ticket-cart");
  }
  function leaveTicket(watch = false) {
    const cinema = watch || ticketOrigin.current === "cinema";
    if (!cinema) travel("court");
    shoreFocus.current = cinema ? "#cinema-ticket-entry" : "#pier-ticket-entry";
    setStop(cinema ? "cinema" : "arrival");
  }
  const [inspectingPrint, setInspectingPrint] = useState(false);
  const pickupButton = useRef(null), printOrigin = useRef(null), printFocus = useRef(null);
  useEffect(() => {
    try {
      setAlbumEntry(readAlbum(window.sessionStorage));
      setPhotoProof(readPhotoProof(window.sessionStorage));
      setPrintFinish(sessionStorage.getItem(photoFinishKey) === "mono" ? "mono" : "color");
    } catch { /* Private storage may be unavailable. */ }
  }, []);
  function changePrintFinish(finish) {
    setPrintFinish(finish);
    try { sessionStorage.setItem(photoFinishKey,finish); } catch { /* Keep the current view usable. */ }
  }
  function goToPrintWindow() {
    printOrigin.current = { biome, stop, expanded: toolsExpanded, albumCamera: albumCameraTrip.current };
    printFocus.current = "counter";
    setInspectingPrint(false);
    travel("studio");
    setStop("print-window");
  }
  function leavePrintWindow() {
    const origin = printOrigin.current;
    setInspectingPrint(false);
    if (origin?.biome === "trail") {
      printFocus.current = "camera";
      travel("trail");
      setStop(origin.stop);
      albumCameraTrip.current = origin.albumCamera === true;
    } else {
      printFocus.current = "home";
      restoredTools.current = origin?.expanded === true;
      setToolsExpanded(restoredTools.current);
      explore(origin?.stop || "arrival");
    }
  }
  function goToLakeCamera() {
    printFocus.current = "lens";
    setInspectingPrint(false);
    travel("trail");
    setStop(printOrigin.current?.stop?.startsWith("plate-") ? printOrigin.current.stop : "photo-wide");
  }
  useLayoutEffect(() => {
    const focus = printFocus.current;
    if (!focus) return;
    printFocus.current = null;
    const id = requestAnimationFrame(() => {
      if (focus === "counter") pickupButton.current?.focus({preventScroll:true});
      else if (focus === "lens") photoLens.current?.focus({preventScroll:true});
      else if (focus === "camera") document.querySelector(".viewfinder-print")?.focus({preventScroll:true});
      else if (focus === "home" && printOrigin.current?.stop === "dispatch") dockControl.current?.focus({preventScroll:true});
      else {
        const entry = document.querySelector('[data-print-entry="true"]');
        const target = printOrigin.current && entry?.getClientRects().length ? entry : document.querySelector(".home-workshop-entry");
        target?.focus({preventScroll:true});
      }
    });
    return () => cancelAnimationFrame(id);
  }, [atPrintWindow, photographing]);
  const photoCamera = useRef(null);
  const [readyPhotoLens, setReadyPhotoLens] = useState(null);
  const photoEntry = useRef(null), glassControl = useRef(null);
  const cameraOrigin = useRef("overlook");
  const [plateExposed, setPlateExposed] = useState(false);
  const photoLens = useRef(null);
  const movePhotoFocus = useRef(false);
  function visitPhotoStop(id) {
    if (id === "field-camera" && !photographing && !atFieldCamera) cameraOrigin.current = stop;
    movePhotoFocus.current = true;
    explore(id);
  }
  useLayoutEffect(() => {
    if (!movePhotoFocus.current) return;
    movePhotoFocus.current = false;
    (photographing ? photoLens : atFieldCamera ? glassControl : photoEntry).current?.focus({ preventScroll: true });
  }, [stop, photographing, atFieldCamera]);
  const photoEntryButton = <button ref={photoEntry} className={phone ? "mobile-place-action" : "stop-story"}
    onClick={() => visitPhotoStop("field-camera")}>
    <UiIcon name="camera" /> Visit the field camera
  </button>;
  const shoreReturnLabel = shoreStudioOrigin.current === "boardwalk-landing"
    ? (biome === "projects" ? "Back to the quay" : "Back to the garden landing") : "Back to the studio door";
  function visitStudioFromShore() {
    shoreStudioOrigin.current = stop;
    if (biome === "projects") exploreShop("aether");
    else visitWritingStop(stop === "boardwalk-landing" ? "writing" : "binding");
  }
  function returnToShore() {
    const origin = shoreStudioOrigin.current;
    shoreStudioOrigin.current = null;
    shoreFocus.current = origin === "boardwalk-landing" ? "#quay-visit" : "#shore-forward";
    explore(origin);
  }
  const folioControls = <div className="folio-actions">
              {atChart ? <>
                <form className="field-chart-destination" onSubmit={event => {
                  event.preventDefault(); travel(event.currentTarget.elements.destination.value);
                }}>
                  <select name="destination" aria-label="Destination from the harbor chart" defaultValue="projects">
                    <option value="studio">Home</option><option value="projects">Foundry</option>
                    <option value="court">After Hours</option><option value="trail">Out There</option>
                  </select>
                  <button type="submit">Travel</button>
                </form>
                <button ref={chartReturn} onClick={() => visitWritingStop("writing")}>Back to the studio</button>
              </> : bindingTable ? <>
                <a ref={bindingLink} href={externalFieldnotes[0].href} target="_blank" rel="noopener noreferrer">
                  <strong>{externalFieldnotes[0].title}</strong><span>Read on LinkedIn ↗</span>
                </a>
                <button id="binding-album-entry" onClick={() => openAlbum("binding")}>Open field album</button>
                {shoreStudioOrigin.current === "garden-studio-door"
                  ? <button onClick={returnToShore}>{shoreReturnLabel}</button>
                  : <button onClick={() => visitWritingStop("writing")}>Back to the studio</button>}
              </> : <><button ref={bindingEntry} onClick={() => visitWritingStop("binding")}>Look at the binding table <UiIcon /></button>
                <button ref={chartEntry} onClick={() => visitWritingStop("chart")}>Read the harbor chart <UiIcon /></button>
                {shoreStudioOrigin.current && <button onClick={returnToShore}>{shoreReturnLabel}</button>}</>}
            </div>;
  const boardwalkView = biome === "trail" && stop === "boardwalk";
  const picturePier = biome === "court" && stop === "arrival" && !still;
  const sceneryEntry = <button id="pier-scenery-entry" className="walk-here" onClick={() => {
                  travel("entertainment"); shoreFocus.current = "#scenery-bench-entry"; setStop("scenery-shop");
                }}>Scenic print shop</button>;
  const binderyGarden = biome === "future" && stop === "arrival" && !still;
  const atPierActivity = (biome === "entertainment" || (biome === "court" && ["volleyball","tidal-cove","cove-kayak","quay-edge","scenery-loft"].includes(stop))) && !still;
  function leavePierActivity() {
    shoreFocus.current = stop==="scenery-loft" ? "#pier-loft-entry" : stop==="quay-edge" ? "#pier-quay-entry" : ["tidal-cove","cove-kayak"].includes(stop) ? "#pier-beach-entry" : stop.startsWith("rowing-") ? "#rowing-club-entry" :
      stop === "listening" || stop === "record-archive" ? "#pier-listening-entry" :
      biome === "court" ? "#pier-courts-entry" : "#picture-house-entry";
    travel("court");
  }
  const homeLanding = biome === "studio" && stop === "arrival" && !still;
  const workshopWalk = street?.group === "workshop";
  const workshopEnd = workshopWalk && streetIndex(stop) === workshopWalkEnd;
  const westLanding = street?.group === "west-landing";
  const westLandingEnd = westLanding && streetIndex(stop) === streetRange(biome, stop).end;
  const atTimberLanding = street?.group === "timber-landing";
  const shoreSteps = street?.shoreWalk?.stops;
  const workshopIndex = biome === "projects" ? workshopStops.findIndex(s=>s.id===stop) : -1;
  const goWorkshop = (id, selector) => {
    if(id==="arrival"){
      quayReturn.current=workshopEntry;
      shopFocus.current="arrival";
      if(phone)restoredTools.current=true;
    }else shoreFocus.current=selector;
    explore(id);
  };
  const onShoreWalk = street?.group === "shore-walk";
  const shoreIndex = onShoreWalk ? shoreSteps.indexOf(street) : -1;
  const timberDestination = !atTimberLanding && street?.boardwalkDestination;
  const phoneCrossing = phone && isGuidedBridgeStep(street) && !atTimberLanding;
  const crossingRange = street ? streetRange(biome,stop) : null;
  const crossingIndex = streetIndex(stop);
  const timberEnd = timberDestination && crossingIndex === crossingRange.end;
  const timberEntryLabel = timberDestination === "projects" ? "Enter the Foundry" : "Enter Fieldnotes";
  const shoreFocus = useRef(null);
  const [launchFromLanding, setLaunchFromLanding] = useState(false);
  const windfallOrigin = useRef("arrival");
  useLayoutEffect(() => {
    if (!shoreFocus.current) return;
    const selector = shoreFocus.current;
    shoreFocus.current = null;
    if ((phone && selector==="#pier-scenery-entry") || ["#pier-loft-entry","#pier-quay-entry","#pier-ticket-entry", "#pier-courts-entry", "#rowing-club-entry", "#pier-beach-entry", "#pier-listening-entry"].includes(selector)) setPierVisitsOpen(true);
    if (["#garden-press-entry", "#garden-bookstall-entry"].includes(selector)) setGardenVisitsOpen(true);
    if (["#transfer-board-entry","#sample-quay-entry","#exchange-entry"].includes(selector)) setQuayVisitsOpen(true);
    if (["#hall-glaze-entry","#water-landing-entry","#hall-walk"].includes(selector)) setHallVisitsOpen(true);
    const frame = requestAnimationFrame(() => document.querySelector(selector)?.focus({ preventScroll: true }));
    return () => cancelAnimationFrame(frame);
  }, [biome, stop]);
  useEffect(() => {
    if (phoneCrossing) bridgeNext.current?.focus({preventScroll:true});
  }, [phoneCrossing]);

  function enterWestLanding() {
    bridgeOrigin.current = {biome,stop};
    travel("court");
    setStop(westLandingStop);
  }
  function enterTimberLanding() {
    shoreFocus.current = "#quay-visit";
    travel(timberDestination);
    setStop("boardwalk-landing");
  }
  function backToTimberBridge() {
    const last = streetRoutes.trail.findLastIndex(step => step.boardwalkDestination === biome);
    shoreFocus.current = "#enter-timber-landing";
    travel("trail");
    setStop(`street:${last}`);
  }

  function stepBackOnBridge() {
    if (crossingIndex > crossingRange.start) return explore(`street:${crossingIndex-1}`);
    if (westLanding && bridgeOrigin.current) {
      travel(bridgeOrigin.current.biome);
      setStop(bridgeOrigin.current.stop);
    } else if (street.group === "bay" && directSpan.current) {
      explore("arrival");
      restoredTools.current = true;
      requestAnimationFrame(() => directSpanEntry.current?.focus({preventScroll:true}));
    } else explore(timberDestination ? "boardwalk" : westLanding ? "arrival" : street.group);
  }
  const compactGuidedWalk = phone && (isGuidedBridgeStep(street) || workshopWalk);
  const roaming = stop.startsWith("roam");
  const waterfront = waterfrontFor(biome);
  const localResident=crewAtWorkshop(biome,stop);
  const meetResident=localResident && <button className="walk-here" id="resident-visit-entry"
    onClick={()=>explore(localResident.id)}>{localResident.label}</button>;
  const workshopSelection = waterfrontSelection(biome,stop);
  const activeStop = placeStops[biome]?.find((s) => s.id === stop);
  const activeExhibit = biome === "projects" && !still && projectExhibits[stop];
  const mobileAether = phone && activeExhibit && stop === "aether";
  useEffect(() => {
    if (!focusAetherEntry.current || !entered || sheet || stop !== "aether" || biome !== "projects" ||
        phone !== matchMedia(PHONE_LAYOUT_QUERY).matches) return;
    const button = (phone ? compactShopSteps : exploration).current?.querySelector('[aria-pressed="true"]');
    if (button) {
      focusAetherEntry.current = false;
      button.focus({ preventScroll: true });
    }
  }, [entered, biome, stop, phone, sheet]);
  const atWorkbench = biome === "projects" && stop === "workbench";
  const openBook = atWorkbench && bookProject;
  const notebookControls = atWorkbench ? {
    project: bookProject, leaves, page: leaf, onSelect: selectNotebook,
    onTurn: turnNotebookPage, onRead: () => { if (bookProject) openProject(bookProject.slug); },
  } : null;
  useEffect(() => {
    if (!entered || !sceneReady || sheet || document.activeElement !== document.body) return;
    if (residentVisits[stop]?.world === biome) document.getElementById("resident-workshop-back")?.focus({preventScroll:true});
    if (biome === "projects" && (stop === "water-landing" || stop === "calibration-hall" || stop === "calibration-bench" || stop === "gauge-room" || stop === "calibration-glaze")) document.getElementById("hall-primary")?.focus({preventScroll:true});
    if (biome === "projects" && studioFronts[stop]) document.getElementById("studio-construction")?.focus({preventScroll:true});
    if (biome === "projects" && quaySubjects[stop]) document.getElementById("quay-subject")?.focus({preventScroll:true});
    if (atAlbum) document.getElementById("album-primary")?.focus({preventScroll:true});
    if (biome === "projects" && stop === "signal-yard") document.getElementById("exchange-action")?.focus({preventScroll:true});
    if (biome === "entertainment" && stop === "ticket-cart") document.getElementById("pier-ticket-issue")?.focus({preventScroll:true});
    if (biome === "entertainment" && stop === "record-archive") document.getElementById("archive-music")?.focus({preventScroll:true});
    if (winding) document.getElementById("winding-ride")?.focus({preventScroll:true});
    if (atWorkbench) document.getElementById("workbench-project-picker")?.focus({preventScroll:true});
    if (biome === "future" && stop === "broadside")
      document.getElementById("broadside-wind")?.focus({preventScroll:true});
  }, [atWorkbench, biome, stop, entered, sceneReady, sheet]);
  return (
    <div
      data-biome={biome}
      data-graphics-unavailable={graphicsError || undefined}
      data-entry-pending={entered === null}
      data-preparing-destination={preparingDestination || undefined}
      style={biomeSkinStyle(biome)}
      onClick={audio.press}
      className={`experience-shell ${night ? "shell-night" : ""} ${playing ? "" : "is-paused"}`}
    >
      <DiscoveryToast onOpen={() => show("discoveries")} />
      <a className="skip-link" href="/story">
        Read the accessible story
      </a>
      <header className="experience-header">
        <button
          className="wordmark"
          aria-label="Sri — return to the whole world"
          onClick={() => travel("planet")}
        >
          <PersonalSignature />
          <span className="signature-caption">a work in progress.</span>
        </button>
        <div className="world-clock" aria-label="San Francisco time">
          <span>San Francisco</span>
          <time dateTime={liveTime?.iso}>
            {liveTime?.label || "Connecting to local time"}
          </time>
          {lightMode === "live" ? (
            <span className="world-weather" aria-live="polite">
              {weatherLabel(weather)}
            </span>
          ) : (
            <button
              className="light-preview-reset"
              onClick={() => chooseLight("live")}
              aria-label={`End ${lightMode} preview and return to live San Francisco lighting`}
            >
              {lightMode[0].toUpperCase() + lightMode.slice(1)} preview · Live
            </button>
          )}
        </div>
        <nav className="header-links" aria-label="Main navigation">
          <button className={portfolioHref ? "simulation-work" : undefined} onClick={() => show("work")}>Work</button>
          <a href="/resume" className={portfolioHref ? "simulation-resume" : undefined}>Résumé</a>
          {portfolioHref && (
            <a className="simulation-exit" href={portfolioHref} aria-label="Back to portfolio"
              onClick={fromAetherSample ? backToAetherSample : undefined}>
              <span aria-hidden="true" className="simulation-exit-full">Back to portfolio</span>
              <span aria-hidden="true" className="simulation-exit-compact">Portfolio</span>
            </a>
          )}
          <button className="index-button" onClick={() => show("index")}>
            Index <UiIcon name="menu" />
          </button>
        </nav>
      </header>
      {(entered === null || preparingDestination) && (
        <section className="destination-loading" aria-label="Preparing the 3D view">
          <img src="/portfolio/island-map.webp" alt="" width="1070" height="596" />
          <p role="status">{stop === "cable-car" ? "Preparing the cable car and Home waterfront…" : `Preparing ${chapter?.short || "the world"}…`}</p>
          <a href="/story">Read Sri’s story</a>
        </section>
      )}
      <main className="immersive-main" inert={preparingDestination} aria-label="Explore Sri’s world">
        <div className="immersive-canvas">
          {!still && tierCeiling && (entered || prepareWorld) ? (
            <WorldBoundary onFailure={graphicsUnavailable}>
              <WorldScene
                cableWindow={cableWindow}
                launch={{ view: launchView, heading: launchHeading, onCompass: () => {
                  setLaunchView("compass");
                  document.getElementById("launch-compass")?.focus({ preventScroll: true });
                } }}
                radar={{ track: radarTrack, wide: radarWide, readout: radarReadout,
                  select: selectRadarTrack, zoom: () => setRadarWide(value => !value) }}
                photoCamera={photographing ? photoCamera : null} onPhotoLensReady={setReadyPhotoLens} plateExposed={plateExposed}
                photoPaper={photoPaper}
                dispatchPhase={dispatchPhase} onDelivered={finishDispatch}
                turntable={turntable} onTurntableDone={finishTurntable} onTurntable={operateTurntable}
                sailPull={sailPull} onSailDone={finishSailPull} onSailPull={operateSail}
                loftMotion={entered && playing && visible && !sheet && !searchOpen}
                onPickup={() => atPrintWindow ? setInspectingPrint(true) : explore("print-window")}
                entered={entered}
                tier={tierCeiling}
                graphicsMode={graphicsMode}
                onReady={markReady}
                introBottom={introBottom}
                world={biome}
                stop={openBook ? "workbench-folio" : stop}
                folio={notebookControls} ticket={ticket} onTicketVisit={visitTicket}
                album={{spread:album.spread,inspect:()=>{if(albumEntry) setEditingCaption(true);}}}
                keynoteIndex={keynoteIndex}
                night={night}
                solar={solar}
                visitorColor={visitorColor}
                residentClock={residentClock.current}
                reset={reset}
                roomReset={roomReset}
                animate={entered && playing && visible && !sheet && !searchOpen && !atSailLoft && !atEastTable && !atEastLanding}
                onScreenClick={(i) => {
                  if (i < 3) visitedScreens.current.add(i);
                  if (visitedScreens.current.size === 3)
                    discover("three-screens");
                  if (i === 3) {
                    show("discoveries");
                    return;
                  }
                  if (i === 4) {
                    show("writing");
                    return;
                  }
                  if (i === 2) {
                    setEntertainmentChannel(0);
                    show("music", "shows");
                  } else show(["work", "journey"][i]);
                }}
                onHover={setHint}
                compactExhibit={phone}
                pointerEnabled={entered && visible && !sheet && !searchOpen}
                hoverCursor={hover.cursor}
                onUnavailable={graphicsUnavailable}
                onBiomeSelect={arrive}
                onWalkerStatus={reportWalker}
                onWalkExit={exitWalking}
                onProjectOpen={openProject}
                onContentOpen={show}
                onStopSelect={explore}
                onCue={audio.cue}
                exhibitValues={exhibitValues}
                onExhibitChange={changeExhibit}
                channel={entertainmentChannel}
                ballRequests={ballRequests}
                onCourtActivity={reportCourtActivity}
                onCourtPlay={(id) => {
                  playCourt(id);
                  audio.cue("object");
                }}
                onChannelChange={changeChannel}
              />
            </WorldBoundary>
          ) : still ? (
            <div className="still-planet" aria-hidden="true">
              <i />
              <b />
              <span>✳</span>
            </div>
          ) : null}
        </div>
        {entered === false && (
          <WorldLoader
            portfolioHref={portfolioHref}
            onPreload={preloadScene}
            onPrepare={prepareScene}
            ready={sceneReady || still || graphicsError}
            soundEnabled={audio.enabled}
            soundPreferred={audio.preferences.enabled}
            soundStatus={audio.status}
            onIntroSound={async () => {
              if (audio.enabled) {
                audio.disable();
                return false;
              }
              return audio.enable(null);
            }}
            onIntroPlayback={audio.introduction}
            onChooseAudio={(withAudio) =>
              withAudio ? audio.enable() : audio.disable()
            }
            onEnter={() => {
              setEntered(true);
              if (entryStudio !== "aether") requestAnimationFrame(() =>
                introduction.current
                  ?.querySelector("button")
                  ?.focus({ preventScroll: true }),
              );
            }}
          />
        )}
        {graphicsError && (
          <div className="graphics-notice" role="status">
            <p>
              The world is resting on this device. Everything is still in the
              index.
            </p>
            <button
              onClick={async () => {
                if (failedModel.current) {
                  const { clearFailedModel } = await import("./WorldScene");
                  clearFailedModel(failedModel.current);
                  failedModel.current = null;
                }
                setGraphicsError(false);
                setSceneReady(false);
                setStill(false);
                setReset((n) => n + 1);
              }}
            >
              Try 3D again
            </button>
            <a href="/story">
              Read the story <UiIcon />
            </a>
          </div>
        )}
        <div
          className={
            chapter
              ? `place-story ${activeStop || street || roaming ? "is-close" : ""}`
              : "world-story"
          }
        >
          <section
            ref={introduction}
            data-calibration={biome === "projects" && (stop.startsWith("calibration-") || ["gauge-room","water-landing","bridge-bearing"].includes(stop)) || undefined}
            data-home-arrival={homeLanding ? "" : undefined}
            data-gauge-arrival={biome === "projects" && stop === "arrival" || undefined}
            data-gauge-controls={biome === "projects" && ["run-floor","signal-yard"].includes(stop) || undefined}
            data-picture-pier={picturePier || binderyGarden ? "" : undefined}
            data-film-winding={stop==="winding-room" || undefined}
            data-cinema-arrival={biome==="entertainment" && stop==="cinema" || undefined}
            data-scenery-loft={stop==="scenery-loft" ? "" : undefined}
            data-print-garden={binderyGarden ? "" : undefined}
            data-record-pier={picturePier ? "" : undefined}
            data-woodland-station={biome === "trail" && Object.hasOwn(woodlandViews, stop) && !still || undefined}
            data-trail-arrival={biome==="trail" && stop==="arrival" ? "" : undefined}
            data-rowing-club={atPierActivity && stop.startsWith("rowing-") || undefined}
            className={`narrative-heading ${biome === "planet" ? "intro-heading" : "place-heading"} ${activeStop || street || roaming ? "has-stop" : ""} ${activeStop?.compact ? "title-only" : ""} ${roaming ? "walking-heading-card" : ""}`}
          >
            {chapter ? (
              <MorphHeading
                biome={biome}
                stop={stop}
                motion={playing && !(biome === "projects" && (stop === "agentex" || stop === "agentex-entrance"))}
                eyebrow={`${chapter.number} / ${chapter.label}`}
                title={
                  (roaming
                    ? stop === "roam:roof"
                      ? "Inside Sri’s house"
                      : "Exploring on foot"
                    : null) ||
                  street?.label ||
                  (openBook && bookProject.name) ||
                  activeStop?.label ||
                  (picturePier && "The record pier") ||
                  (binderyGarden && "The print garden") ||
                  (homeLanding && "The ferry pier") ||
                  (biome === "projects" && stop === "arrival" && "The engineering quay") ||
                  chapter.title
                }
                description={chapter.description}
                compact={Boolean(activeStop || street || roaming || homeLanding || picturePier || binderyGarden)}
              />
            ) : (
              <>
                <p className="eyebrow">
                  {chapter
                    ? `${chapter.number} / ${chapter.label}`
                    : "SRI UJJWAL REDDY · SAN FRANCISCO"}
                </p>
                <h1>
                  {(roaming
                    ? stop === "roam:roof"
                      ? "Inside Sri’s house"
                      : "Exploring on foot"
                    : null) ||
                    street?.label ||
                    activeStop?.label ||
                    chapter?.title || (
                      <>
                        I build things.
                        <br />
                        <span>And a life around them.</span>
                      </>
                    )}
                </h1>
                <p className="narrative-copy">
                  {phone
                    ? "Founding Engineer at Offseason. I build AI agents and the systems that make them useful."
                    : "Founding Engineer at Offseason. I build AI agents, the context they work with, and the harnesses that turn model capability into useful products."}
                </p>
              </>
            )}
            {biome === "studio" && stop === "desk" && !still && (
              <div className="arrival-actions">
                <button id="summit-study-link" className="stop-story" onClick={() => explore("summit-door")}>
                  {deskFromSummit.current ? "Back to summit entrance" : "View the summit entrance"} <UiIcon />
                </button>
              </div>
            )}
            {chapter && !homeLanding && !picturePier && !(binderyGarden && phone) && (phone || biome !== "trail") && stop === "arrival" && !still && <button className="walk-here free-roam-entry" onClick={() => explore("roam")}>Walk or run here <UiIcon /></button>}
            {picturePier && (
              <div className="arrival-actions pier-visits">
                <button id="picture-house-entry" className="stop-story" onClick={() => {
                  travel("entertainment"); setStop("cinema");
                }}>Enter the cinema <UiIcon /></button>
                {!phone && sceneryEntry}
                {phone && <button id="quay-walk-entry" className="walk-here" onClick={() => explore("roam")}>Walk the quay <UiIcon /></button>}
                <button className="walk-here pier-visits-toggle" aria-expanded={pierVisitsOpen} aria-controls="pier-other-visits"
                  onClick={() => setPierVisitsOpen(value => !value)}>{pierVisitsOpen ? "Fewer places" : "More places"}</button>
                <div id="pier-other-visits" className="pier-secondary-visits" data-open={pierVisitsOpen}>
                  {phone && sceneryEntry}
                  <button id="pier-loft-entry" className="walk-here" onClick={()=>{shoreFocus.current="#loft-hoist";explore("scenery-loft");}}>Scenery loft</button>
                  <button id="pier-quay-entry" className="walk-here" onClick={()=>{shoreFocus.current="#quay-edge-return";explore("quay-edge");}}>Mooring rail</button>
                  <button id="pier-listening-entry" className="walk-here" onClick={() => {
                    travel("entertainment"); shoreFocus.current="#record-archive-entry"; setStop("listening");
                  }}>Listening room</button>
                  <button id="pier-ticket-entry" className="walk-here" onClick={visitTicket}>Ticket booth</button>
                  <button id="pier-courts-entry" className="walk-here" onClick={() => explore("volleyball")}>Visit the courts</button>
                  <button id="pier-beach-entry" className="walk-here" onClick={() => {shoreFocus.current="#cove-inspect"; explore("tidal-cove");}}>Kayak beach</button>
                  <button id="rowing-club-entry" className="walk-here" onClick={() => {
                    travel("entertainment"); shoreFocus.current = "#rowing-stairs"; setStop("rowing-gallery");
                  }}>Rowing club</button>
                </div>
              </div>
            )}
            {atPierActivity && !workshopSelection && !residentVisits[stop] && stop!=="roam:waterfront" && !["ticket-cart", "scenery-shop", "scenery-press"].includes(stop) && (
              <div className="arrival-actions">
                {stop==="scenery-loft" && <button id="loft-hoist" className="stop-story"
                  aria-pressed={Boolean(exhibitValues["scenery-loft"])}
                  onClick={()=>changeExhibit("scenery-loft",!exhibitValues["scenery-loft"])}>
                  {exhibitValues["scenery-loft"]?"Lower the backdrop":"Raise the backdrop"}</button>}
                {stop === "listening" && <button id="record-archive-entry" className="stop-story" onClick={() => {
                  shoreFocus.current="#archive-music"; explore("record-archive");
                }}>Visit the record archive <UiIcon /></button>}
                {stop === "record-archive" && <>
                  <button id="archive-music" className="stop-story" onClick={event => show("music","music",event.currentTarget)}>Browse Sri’s music <UiIcon /></button>
                  <button className="walk-here" onClick={() => {shoreFocus.current="#record-archive-entry"; explore("listening");}}>Back downstairs</button>
                </>}
                {stop === "tidal-cove" && <button id="cove-inspect" className="stop-story" onClick={() => {shoreFocus.current="#cove-back"; explore("cove-kayak");}}>Look at the kayak <UiIcon /></button>}
                {stop === "cove-kayak" && <button id="cove-back" className="walk-here" onClick={() => {shoreFocus.current="#cove-inspect"; explore("tidal-cove");}}>Back up the beach</button>}
                {stop === "cinema" && <button id="cinema-winding-entry" className="walk-here" onClick={()=>{
                  shoreFocus.current="#wind-film"; explore("winding-room");
                }}>Winding room</button>}
                {stop === "winding-room" && <>
                  <span className="sr-only" role="status">{shows[entertainmentChannel]}</span>
                  <button id="wind-film" className="stop-story" onClick={()=>changeChannel((entertainmentChannel+1)%shows.length)}>Cue next show <UiIcon name="arrowRight" /></button>
                  <button className="walk-here" onClick={()=>{shoreFocus.current="#cinema-winding-entry";explore("cinema");}}>Back to the screen</button>
                </>}
                {stop === "cinema" && <button id="cinema-ticket-entry" className="walk-here" onClick={visitTicket}>Ticket booth</button>}
                {stop === "rowing-gallery" && <button id="rowing-stairs" className="stop-story"
                  onClick={() => explore("rowing-float")}>Walk down to the skiff <UiIcon /></button>}
                {stop === "rowing-float" && <>
                  <button id="rowing-blade" className="stop-story" aria-pressed={exhibitValues["rowing-blade"] === "squared"}
                    onClick={() => changeExhibit("rowing-blade",exhibitValues["rowing-blade"] === "squared" ? "feathered" : "squared")}>
                    {exhibitValues["rowing-blade"] === "squared" ? "Feather the oar" : "Square the blade"}</button>
                  <button id="rowing-upstairs" className="walk-here" onClick={() => explore("rowing-gallery")}>Back up the stairs</button>
                </>}
                {stop!=="winding-room" && <button id={stop==="quay-edge" ? "quay-edge-return" : stop==="tidal-cove" ? "cove-return" : undefined} className="walk-here" aria-label="Back to the record pier" onClick={leavePierActivity}><UiIcon name="arrowLeft" /> {stop==="cinema" ? "Record pier" : "Back to the record pier"}</button>}
              </div>
            )}
            {binderyGarden && (
              <div className="arrival-actions">
                <button id="garden-paper-entry" className="stop-story" onClick={() => {
                  shoreFocus.current = "#paper-lift";
                  explore("paper-mill");
                }}>Make a sheet of paper <UiIcon /></button>
                {phone && <button className="walk-here" aria-expanded={gardenVisitsOpen} aria-controls="garden-other-visits"
                  onClick={() => setGardenVisitsOpen(open => !open)}>{gardenVisitsOpen ? "Fewer places" : "More places"}</button>}
                <div id="garden-other-visits" hidden={phone && !gardenVisitsOpen}>
                  <button id="garden-press-entry" className="walk-here" onClick={() => {
                    shoreFocus.current = "#press-open-folio";
                    explore("book-press");
                  }}>Visit the bindery</button>
                  {bookstallArticle && <button id="garden-bookstall-entry" className="walk-here" onClick={() => explore("broadside")}>Visit the bookstall</button>}
                  <button className="walk-here" onClick={() => show("writing")}>Read Fieldnotes</button>
                  {phone && <button className="walk-here" onClick={() => explore("roam")}>Walk or run here <UiIcon /></button>}
                </div>
              </div>
            )}
            {biome === "future" && stop === "book-press" && !still && (
              <div className="arrival-actions">
                <button id="press-open-folio" className="stop-story" onClick={() => explore("binding")}>Open the folio <UiIcon /></button>
                <button className="walk-here" onClick={() => {
                  shoreFocus.current = "#garden-press-entry";
                  explore("arrival");
                }}>Back to the garden</button>
              </div>
            )}
            {biome==="projects" && localResident && !still && <div className="arrival-actions">{meetResident}</div>}
            {biome === "trail" && stop === "arrival" && !still && <div className="arrival-actions">
              {photoEntryButton}
              <button id="redwood-grove-entry" className="walk-here" onClick={() => explore("redwood-grove")}>Walk the redwood grove</button>
              <button id="trail-lodge-entry" className="walk-here" onClick={() => explore("survey-lodge")}>Visit the survey lodge</button>
              <button className="walk-here" id="windfall-entry" onClick={() => explore("nurse-log")}>Find the nurse log</button>
            </div>}
            {biome === "trail" && !still && !Object.hasOwn(woodlandViews,stop) && acceptsWalkEntry(biome,"roam:"+stop) && (
              <button id="trail-walk-entry" className="walk-here free-roam-entry"
                onClick={e => explore(manualWalkEntry(biome,stop),e.currentTarget)}>Walk here <UiIcon /></button>
            )}
            {biome === "trail" && Object.hasOwn(woodlandViews,stop) && !still && <div className="arrival-actions woodland-station-actions">
              {meetResident}
              {woodlandDetail[stop] && <button className="walk-here" id="woodland-detail"
                onClick={() => explore(woodlandDetail[stop].stop)}>{woodlandDetail[stop].label}</button>}
              <label className="woodland-station-picker">
                <span aria-hidden="true">Field stations <span>⌄</span></span>
                <select
                  id="woodland-stations"
                  aria-label="Visit a field station"
                  value={woodlandParent[stop] || stop}
                  onChange={event => explore(event.target.value)}
                >
                  <optgroup label="Field stations">
                    {woodlandTrailStops.map(id => <option key={id} value={id}>{woodlandViews[id].label}</option>)}
                  </optgroup>
                  <optgroup label="Residents">
                    {woodlandPeopleStops.map(id => <option key={id} value={id}>{woodlandViews[id].label}</option>)}
                  </optgroup>
                </select>
              </label>
              <button className="walk-here" id="woodland-walk" onClick={e => explore("roam:"+stop,e.currentTarget)}>Walk here</button>
              <button className="walk-here" id="woodland-return" onClick={() => explore("arrival")}>Back to the trail</button>
            </div>}
            {biome === "trail" && stop === "nurse-log" && !still && <div className="arrival-actions">
              <button className="walk-here" id="windfall-back" onClick={() => explore(windfallOrigin.current)}>Back to the trail</button>
            </div>}
            {biome === "studio" && ["overview","viaduct","promenade"].includes(stop) && !still && (
              <div className="arrival-actions"><button id="east-landing-entry" className="walk-here" onClick={() => explore("east-landing")}>
                Walk to East Junction <UiIcon name="arrowRight" /></button>
                {stop === "overview" && <button id="winding-entry" className="walk-here" onClick={() => explore("winding-house")}>Visit the winding house <UiIcon /></button>}
                {stop === "overview" && <button id="quay-studio-entry" className="walk-here" onClick={() => explore("quay-studio")}>Quay studio <UiIcon /></button>}
                {!still && <button id="home-promenade-walk" className="walk-here free-roam-entry" onClick={()=>explore("roam")}>Explore on foot <UiIcon/></button>}
              </div>
            )}
            {biome === "studio" && stop === "quay-studio" && !still && <div className="arrival-actions">
              <button id="quay-studio-return" className="walk-here" onClick={() => explore("overview")}>Back to Home overview</button>
            </div>}
            {homeLanding && (
              <div className="arrival-actions">
                <button ref={dockEntry} className="stop-story" aria-label="Visit pier dispatch" onClick={() => explore("dispatch")}>Pier dispatch <UiIcon /></button>
                <button className="stop-story home-workshop-entry" aria-label="Walk to the workshop" onClick={() => explore(`street:${workshopWalkStart}`)}>
                  Workshop walk <UiIcon name="arrowRight" />
                </button>
                <button id="pier-walk-entry" className="walk-here" onClick={e => explore("roam",e.currentTarget)}>Take a walk</button>
                <button id="home-shelter-details" className="walk-here" onClick={()=>explore("pier-shelter")}>Ferry shelter</button>
                <button ref={radarEntry} className="walk-here" aria-label="Use harbor radar" onClick={() => visitRadar("radar")}>Harbor radar</button>
                <button id="east-landing-entry" className="walk-here" aria-label="Walk to East Junction" onClick={() => explore("east-landing")}>
                  East Junction
                </button>
              </div>
            )}
            {biome === "projects" && stop === "arrival" && (
              <div className="arrival-actions quay-visits">
                <button className="stop-story" onClick={() => show("work")}>Project directory <UiIcon /></button>
                <button id="calibration-entry" className="walk-here" onClick={()=>explore("calibration-hall")}>Visit the calibration hall</button>
                <button id="foundry-floor-entry" className="walk-here" onClick={() => explore("run-floor")}>Try the run floor</button>
                <button className="walk-here" aria-controls="other-quay-stops" aria-expanded={quayVisitsOpen}
                  onClick={()=>setQuayVisitsOpen(open=>!open)}>{quayVisitsOpen ? "Fewer quay stops" : "More quay stops"}</button>
                <div id="other-quay-stops" className="quay-secondary" hidden={!quayVisitsOpen}>
                  <button id="exchange-entry" className="walk-here" onClick={()=>explore("signal-yard")}>Try the project exchange</button>
                  <button id="sample-quay-entry" className="walk-here" onClick={()=>explore("sample-quay")}>Walk the sample quay</button>
                  <button id="transfer-board-entry" className="walk-here" onClick={()=>explore("ferry-transfer")}>Ferry transfer board</button>
                </div>
              </div>
            )}
            {biome==="projects" && studioFronts[stop] && <nav className="arrival-actions" aria-label="Studio visit">
              {stop==="soda-construction" && <button className="stop-story" aria-pressed={!!exhibitValues["soda-bench-out"]}
                onClick={()=>changeExhibit("soda-bench-out",!exhibitValues["soda-bench-out"])}>{exhibitValues["soda-bench-out"]?"Stow the workbench":"Draw out the workbench"}</button>}
              <button className="stop-story" onClick={()=>explore(studioFronts[stop].studio)}>Enter {studioFronts[stop].name}</button>
              <button className="walk-here" id="studio-construction" onClick={()=>explore(stop===studioFronts[stop].outside?studioFronts[stop].close:studioFronts[stop].outside)}>
                {stop===studioFronts[stop].outside?studioFronts[stop].detail:"Back outside"}
              </button>
            </nav>}
            {biome==="projects" && foundryStudyByStop[stop] && !still && <FoundryInstrumentControls stop={stop} values={exhibitValues} visit={explore} change={changeExhibit} onDirectory={()=>show("work")}/>}
            {biome === "projects" && Object.hasOwn(foundryQuayStops,stop) && !foundryStudyByStop[stop] && !still &&
              <FoundryQuayControls stop={stop} returnToWaterLanding={launchFromLanding} aligned={Boolean(exhibitValues["quay-optics"])} lifted={Boolean(exhibitValues["quay-gantry"])} transferred={Boolean(exhibitValues["quay-transfer"])}
                visit={explore} change={changeExhibit}/>}
            {biome === "projects" && stop === "calibration-hall" && <div className="arrival-actions hall-entrance-actions">
              <button id="hall-primary" className="stop-story" onClick={()=>explore("calibration-bench")}>Align the optical bench</button>
              <button id="hall-gauge-entry" className="walk-here" onClick={()=>explore("gauge-room")}>Compare gauge blocks</button>
              <button className="walk-here" aria-expanded={hallVisitsOpen} aria-controls="hall-quay-stops" onClick={()=>setHallVisitsOpen(open=>!open)}>Around the hall</button>
              <div id="hall-quay-stops" className="quay-secondary" hidden={!hallVisitsOpen}>
                <button id="hall-glaze-entry" className="walk-here" onClick={()=>explore("calibration-glaze")}>Ceramic detail</button>
                <button id="water-landing-entry" className="walk-here" onClick={()=>explore("water-landing")}>Water steps</button>
                <button id="hall-walk" className="walk-here" onClick={()=>explore("roam:calibration-hall")}>Walk the quay</button>
                <button className="walk-here" onClick={()=>show("work")}>Browse engineering projects</button>
                <button className="walk-here" onClick={()=>explore("arrival")}>Back to the Foundry</button>
              </div>
            </div>}
            {biome === "trail" && stop === "island-overview" && !still && <div className="arrival-actions">
              <button id="ridge-entry" className="walk-here" onClick={()=>explore("granite-ridge")}>Upper switchback <UiIcon /></button>
            </div>}
            {biome === "trail" && stop === "granite-ridge" && <div className="arrival-actions">
              <button id="ridge-return" className="walk-here" onClick={()=>explore("island-overview")}>Back to island overview</button>
            </div>}
            {biome === "trail" && stop === "granite-shore" && <div className="arrival-actions">
              <button id="granite-fork-return" className="walk-here" onClick={()=>explore("boardwalk")}>Back to the boardwalk</button>
            </div>}
            {biome === "projects" && stop === "water-landing" && <div className="arrival-actions">
              <button id="hall-primary" className="walk-here" onClick={()=>explore("calibration-hall")}>Back to the hall</button>
              <button id="climb-water-steps" className="walk-here" onClick={()=>explore("roam:water-landing")}>Walk the water steps</button>
              <button id="bearing-entry" className="walk-here" onClick={()=>explore("bridge-bearing")}>Bridge bearing</button>
              <button id="water-launch-entry" className="walk-here" onClick={()=>explore("sample-launch")}>Visit the specimen launch</button>
            </div>}
            {biome === "projects" && stop === "bridge-bearing" && <div className="arrival-actions">
              <button id="bearing-return" className="walk-here" onClick={()=>explore("water-landing")}>Back to the water steps</button>
            </div>}
            {biome === "projects" && stop === "gauge-room" && <div className="arrival-actions hall-entrance-actions">
              <output aria-live="polite">{exhibitValues["gauge-sample"] ? `Sample · +${gaugeSampleMicrons} µm above reference` : "Reference block · 0 µm"}</output>
              <button id="hall-primary" className="stop-story" aria-pressed={!!exhibitValues["gauge-sample"]} onClick={()=>changeExhibit("gauge-sample",!exhibitValues["gauge-sample"])}>{exhibitValues["gauge-sample"] ? "Replace reference" : "Measure sample"}</button>
              <button className="walk-here" onClick={()=>explore("calibration-hall")}>Back to the hall</button>
            </div>}
            {biome === "projects" && stop === "calibration-glaze" && <div className="arrival-actions">
              <button id="hall-primary" className="walk-here" onClick={()=>explore("calibration-hall")}>Back to the hall</button>
            </div>}
            {biome === "projects" && stop === "calibration-bench" && <div className="arrival-actions hall-entrance-actions">
              <output aria-live="polite">{exhibitValues["hall-aligned"] ? "Index aligned · 0°" : `Index · ${indexRestDegrees}° from zero`}</output>
              <button className="stop-story" id="hall-primary" aria-pressed={!!exhibitValues["hall-aligned"]} onClick={()=>changeExhibit("hall-aligned",!exhibitValues["hall-aligned"])}>{exhibitValues["hall-aligned"]?"Release the index":"Align the index"}</button>
              <button className="walk-here" onClick={()=>explore("calibration-hall")}>Back to the hall</button>
            </div>}
            {biome === "projects" && stop === "signal-yard" && !still && <ProjectExchangeControls stage={exchangeStage(exhibitValues["signal-yard"])}
              onMeet={()=>explore("meet-calibrator")} onStage={next=>changeExhibit("signal-yard",next)} onRead={openProject} onBack={()=>explore("arrival")}/>}
            {biome==="projects" && stop==="hackathons" && !still && (
              <div className="arrival-actions">
                <button id="hall-bench-entry" className="stop-story" onClick={()=>{shoreFocus.current="#hall-stream";explore("prototype-bench")}}>See the watershed model <UiIcon/></button>
                <button id="hall-shore-entry" className="walk-here" onClick={()=>{shoreFocus.current="#hall-shore-back";explore("hall-shore")}}>Quay windows</button>
              </div>
            )}
            {biome==="projects" && stop==="prototype-bench" && !still && <div className="prototype-bench-controls">
              <p>Mine Alliance mapped local mining information. Trace a stream on this fictional watershed.</p>
              <div className="arrival-actions workshop-projection">
                <button id="hall-stream" className="walk-here" aria-pressed={exhibitValues["prototype-bench"]==="stream"}
                  onClick={()=>changeExhibit("prototype-bench",exhibitValues["prototype-bench"]==="stream"?"terrain":"stream")}>
                  {exhibitValues["prototype-bench"]==="stream"?"Hide stream":"Trace the stream"}</button>
                <button id="hall-project" className="stop-story" onClick={()=>openProject("mine-alliance")}>Read Mine Alliance</button>
              </div>
            </div>}
            {workshopIndex === 1 && <div className="arrival-actions workshop-projection" role="group" aria-label="Workshop projection">
              {Object.entries(workshopLessons).map(([id,lesson])=><button key={id} className="walk-here" aria-pressed={(exhibitValues["workshop-class"] || "flask")===id}
                onClick={()=>changeExhibit("workshop-class",id)}>Run {lesson.title}</button>)}
              <button id="workshop-studio" className="stop-story" onClick={()=>{
                workshopOrigin.current=true;changeExhibit("soda","workshops");explore("soda");
              }}>Enter SoDA</button>
              <span className="sr-only" role="status">{(workshopLessons[exhibitValues["workshop-class"]] || workshopLessons.flask).detail}</span>
            </div>}
            {biome === "projects" && stop === "run-floor" && (
              <FoundryRunControls stage={exhibitValues["run-floor"] || "choose"}
                onStage={value=>changeExhibit("run-floor",value)} onProject={()=>explore("aether")}
                onBack={()=>{explore("arrival");requestAnimationFrame(()=>document.getElementById("foundry-floor-entry")?.focus({preventScroll:true}));}}/>
            )}
            {biome === "projects" && stop === "agentex-entrance" && (
              <button className="stop-story studio-entry-action" onClick={() => explore("agentex")}>
                Enter Agentex studio <UiIcon />
              </button>
            )}
            {biome === "projects" && stop === "technician" && (
              <div className="arrival-actions technician-actions">
                <button ref={technicianProgram} className="stop-story" aria-label="See the project program" onClick={() => exploreShop("keynote")}>{phone ? "Project program" : "See the project program"} <UiIcon /></button>
                <button className="walk-here" aria-label="Back to the quay" onClick={() => exploreShop("arrival")}>{phone ? "Back to quay" : "Back to the quay"}</button>
              </div>
            )}
            {biome === "projects" && stop === "aether-window" && (
              <div className="arrival-actions">
                <button ref={shopStudioEntry} className="stop-story" onClick={() => exploreShop("aether")}>
                  Enter Aether studio <UiIcon />
                </button>
                <button className="walk-here" onClick={() => exploreShop("arrival")}>Back to the quay</button>
              </div>
            )}
            {biome === "projects" && stop === "aether-monitor" && (
              <div className="arrival-actions">
                <button ref={monitorBack} className="stop-story" onClick={() => exploreShop("aether")}>
                  <UiIcon name="arrowLeft" /> Back to the route table
                </button>
                {phone && <a className="stop-story" href={portfolioProject("aether").demo.url} target="_blank" rel="noopener noreferrer">Open live site <UiIcon /></a>}
              </div>
            )}
            {!chapter && (
              <div className="intro-actions">
                <button
                  className="primary-action"
                  onClick={() => travel("projects")}
                >
                  Explore the Foundry <UiIcon />
                </button>
                <button className="text-action" onClick={() => show("work")}>
                  See my work
                </button>
              </div>
            )}
          </section>
        </div>
        {workshopSelection && !still ? (
          <WaterfrontControls meetResident={meetResident} selected={workshopSelection} active={Boolean(exhibitValues["edition-"+biome])} onChange={()=>changeExhibit("edition-"+biome,!exhibitValues["edition-"+biome])} onVisit={explore}/>
        ) : phone && biome === "projects" && stop === "keynote" ? (
          <KeynoteControls compact index={keynoteIndex} projectButton={programProject} onChange={setKeynoteIndex}
            onOpen={openProject} onBack={() => exploreShop("arrival")}/>
        ) : biome === "future" && stop === "broadside" && bookstallArticle ? (
          <nav className="cable-window-controls broadside-controls" aria-label="Bookstall proof roll">
            <button id="broadside-wind" onClick={() => changeExhibit("broadside", exhibitValues.broadside === "note" ? "print" : "note")}>
              {exhibitValues.broadside === "note" ? "Rewind the print" : "Wind the paper"}</button>
            <a href={bookstallArticle.href} target={bookstallArticle.external ? "_blank" : undefined} rel={bookstallArticle.external ? "noopener noreferrer" : undefined}>
              Read the essay <UiIcon name="arrow" size={14}/></a>
            <button onClick={() => {shoreFocus.current = "#garden-bookstall-entry";explore("arrival");}}>Back to garden</button>
            <span className="sr-only" role="status">{exhibitValues.broadside === "note" ? bookstallArticle.summary : bookstallArticle.title}</span>
          </nav>
        ) : atWorkbench ? (
          <WorkbenchReadingControls {...notebookControls} onBack={()=>explore("arrival")}/>
        ) : atAlbum ? (
          <AlbumControls entry={albumEntry} paper={photoPaper} spread={album.spread} href={album.href} failed={photoPaper?.failed} editing={editingCaption} setEditing={setEditingCaption}
            onCaption={caption=>saveAlbum(mountedPhotograph(albumEntry.proof,albumEntry.finish,caption))}
            onCamera={()=>{travel("trail");albumCameraTrip.current=true;setStop("plate-wide");}} onBack={leaveAlbum} fromPrint={albumOrigin.current === "print-window"}/>
        ) : biome === "entertainment" && stop === "ticket-cart" && !still ? (
          <PierTicketControls ticket={ticket} backLabel={ticketOrigin.current === "cinema" ? "Back to cinema" : "Back to the pier"} onWatch={()=>leaveTicket(true)} onBack={()=>leaveTicket(false)}/>
        ) : atPrintWindow ? (
          <PrintCounter proof={photoProof} paper={photoPaper} finish={printFinish} setFinish={changePrintFinish} inspecting={inspectingPrint} setInspecting={setInspectingPrint}
            pickupButton={pickupButton} atDispatch={printOrigin.current?.stop === "dispatch"} atCamera={printOrigin.current?.biome === "trail"}
            albumReturn={albumPrintReturn} onMount={()=>openAlbum("print-window")} mountLabel={albumEntry && albumEntry.proof.src !== photoProof.src ? "Replace album print" : "Bind in Fieldnotes"}
            onCamera={goToLakeCamera} onBack={leavePrintWindow} />
        ) : atDispatch ? (
          <div className="cable-window-controls home-dispatch-controls" role="group" aria-label="Pier dispatch">
            <span aria-live="polite">{dispatchPhase === "ready" ? "Ferry → darkroom" : dispatchPhase === "delivered" ?
              "Pouch at the darkroom" : dispatchPhase === "shipping" ? "Pouch on the line" : "Empty pouch returning"}</span>
            <button ref={dockControl} onClick={() => {
              if (dispatchPhase === "ready") setDispatchPhase(playing ? "shipping" : "delivered");
              else if (dispatchPhase === "delivered") goToPrintWindow();
              else setPlaying(value => !value);
            }}>{dispatchPhase === "ready" ? "Send a print pouch" : dispatchPhase === "delivered" ?
              "Open at print window" : playing ? "Pause dispatch" : "Resume dispatch"}</button>
            {dispatchPhase === "delivered" && <button onClick={() => setDispatchPhase(playing ? "returning" : "ready")}>Recall pouch</button>}
            <button onClick={() => explore("arrival")}>Back to ferry pier</button>
          </div>
        ) : winding && !still ? (
          <nav className="cable-window-controls" aria-label="Winding house">
            <button id="winding-ride" onClick={() => explore("cable-car")}>
              {windingOrigin.current.stop === "cable-car" ? "Return to cable car" : "Ride summit cable"}
            </button>
            <button onClick={() => {
              const origin = windingOrigin.current;
              restoredTools.current = origin.expanded;
              setToolsExpanded(origin.expanded);
              const returning = origin.stop === "cable-car" ? "overview" : origin.stop;
              shoreFocus.current = returning === "overview" ? "#winding-entry" : ".mobile-tools-toggle, .home-workshop-entry";
              explore(returning);
            }}>{windingOrigin.current.stop === "overview" || windingOrigin.current.stop === "cable-car" ? "Back to Home overview" : "Back to Home"}</button>
          </nav>
        ) : atSummitEntrance && !still ? (
          <div className="cable-window-controls" role="group" aria-label="Summit entrance">
            <button id="waterfront-entry" onClick={()=>explore(waterfront.slug)}>Visit Lantern Row</button>
            <button id="summit-study-entry" onClick={() => explore("desk")}>Visit Sri’s desk</button>
            <button onClick={leaveSummitEntrance}>{summitOrigin.current === "cable-car" ? "Back to cable car" :
              summitOrigin.current === "desk" ? "Back to desk" : "Back to Home"}</button>
          </div>
        ) : atEastLanding && !still ? (
          <nav className="cable-window-controls" aria-label="East Junction landing">
            <button id="table-approach" onClick={() => explore("east-junction")}>Visit the turning table</button>
            <button onClick={leaveEastLanding}>{eastOrigin.current?.stop === "arrival" ? "Back to ferry pier" : "Back to Home"}</button>
          </nav>
        ) : atEastTable && !still ? (
          <div className="cable-window-controls" role="group" aria-label="Cable car turning table">
            <button id="table-turn" aria-pressed={turntable.bridge} onClick={operateTurntable}>
              {turntable.bridge ? "Align with south bay" : "Align with east bay"}</button>
            {turntable.working && <button onClick={() => setPlaying(value => !value)}>{playing ? "Pause turn" : "Resume turn"}</button>}
            <button onClick={() => explore("east-landing")}>Back to landing</button>
          </div>
        ) : atSailLoft && !still ? (
          <div className="cable-window-controls" role="group" aria-label="Sail loft switchback">
            <button ref={loftWinch} aria-pressed={sailPull.taut} onClick={operateSail}>
              {sailPull.taut ? "Ease the sail" : "Haul the sail"}
            </button>
            {sailPull.working && <button onClick={() => setPlaying(value => !value)}>
              {playing ? "Pause winch" : "Resume winch"}</button>}
            <button onClick={() => explore("cable-car")}>Back to cable window</button>
          </div>
        ) : !still && ((biome==="projects" && transferQuayViews[stop]) || (biome==="studio" && (sharedRideViews[stop] || homeDockViews[stop]))) ? (
          <TransitInspectionControls seatDown={Boolean(exhibitValues["ferry-seat-down"])} onSeat={()=>changeExhibit("ferry-seat-down",!exhibitValues["ferry-seat-down"])} stop={stop} visit={explore} travel={id=>{if(id==="projects")explore("arrival");else travel(id);}} playing={playing} pause={()=>setPlaying(v=>!v)}/>
        ) : inCableCar && !still ? (
          <div className="cable-window-controls summit-cabin-controls" role="group" aria-label="Summit cable car">
            <div role="group" aria-label="Look out of the cable car">
              <button ref={cableSwitch} aria-pressed={cableWindow === "city"} onClick={() => setCableWindow("city")}>City window</button>
              <button id="along-cable-window" aria-pressed={cableWindow === "line"} onClick={() => setCableWindow("line")}>Along the cable</button>
              <button aria-pressed={cableWindow === "car"} onClick={() => setCableWindow("car")}>Outside the car</button>
              <button id="vehicle-hardware" onClick={()=>explore("cable-grip")}>Inspect the fittings</button>
              <button ref={loftEntry} aria-label="Visit the sail loft" onClick={() => explore("sail-loft")}>Sail loft</button>
              {cableWindow === "line" && cableOrigin.current?.stop !== "winding-house" && <button id="winding-line-entry" onClick={() => explore("winding-house")}>Winding house</button>}
            </div>
            <div>
              <button onClick={() => setPlaying(value => !value)}>{playing ? "Pause ride" : "Resume ride"}</button>
              <button id="summit-cabin-link" onClick={() => explore("summit-door")}>Visit summit house</button>
              <button onClick={leaveCableCar}>{cableOrigin.current?.stop === "winding-house" ? "Back to winding house" : "Back to Home"}</button>
            </div>
          </div>
        ) : aboardLaunch && !still ? (
          <nav className="cable-window-controls launch-controls" aria-label={aboardFerry ? "Passenger ferry" : "Harbor launch"}>
            <button id="launch-helm" aria-pressed={launchView === "helm"} onClick={() => setLaunchView("helm")}>{aboardFerry ? "Forward deck" : "Helm"}</button>
            <button aria-pressed={launchView === "port"} onClick={() => setLaunchView("port")}>Port rail</button>
            {!aboardFerry && <button id="launch-compass" aria-label="Read compass" aria-pressed={launchView === "compass"} onClick={() => setLaunchView("compass")}>
              Compass {launchView === "compass" && <span ref={launchHeading} aria-label="Vessel heading"/>}
            </button>}
            {aboardFerry && meetResident}
            <button id="vehicle-hardware" onClick={()=>explore(aboardFerry?"ferry-fender":"launch-guard")}>{aboardFerry?"Inspect the fender":"Inspect the stern"}</button>
            <button className="launch-motion" aria-label={playing ? "Pause launch ride" : "Resume launch ride"}
              title={playing ? "Pause ride" : "Resume ride"} onClick={() => setPlaying(value => !value)}><UiIcon name={playing ? "pause" : "play"}/></button>
            <button aria-label="Back to radar" onClick={() => explore("radar")}>{phone ? "Pier radar" : "Back to radar"}</button>
          </nav>
        ) : atRadar && !still ? (
          <div className="pier-scope-controls" role="group" aria-label="Harbor radar">
            <div className="pier-scope-track">
              {radarTracks.map((track, i) => (
                <button key={track.id} ref={i === radarTrack ? radarSelected : undefined}
                  aria-pressed={i === radarTrack} onClick={() => selectRadarTrack(i)}>{track.label}</button>
              ))}
            </div>
            <div className="pier-scope-reading">
              {meetResident}
              <span ref={radarReadout} aria-label="Range and bearing">Acquiring vessel…</span>
              {radarTracks[radarTrack].id === "ferry" && <button id="ferry-board" onClick={() => {setLaunchView("helm");explore("ferry-deck");}}>Board passenger ferry</button>}
              {radarTracks[radarTrack].id === "harbor-launch" && <button id="launch-board" onClick={() => explore("pilot-launch")}>Board launch</button>}
              <button aria-label="Show entire bay" aria-pressed={radarWide} onClick={() => setRadarWide(value => !value)}>Bay range</button>
            </div>
            <button className="pier-scope-back" onClick={() => visitRadar("arrival")}>Back to pier</button>
          </div>
        ) : residentVisits[stop]?.world === biome ? (
          <nav className="cable-window-controls shore-walk-actions" aria-label={residentVisits[stop].label}>
            {foundryWardrobe.some(person=>person.id===stop) && <select id="foundry-wardrobe" aria-label="Inspect a Foundry worker or garment detail" value={stop} onChange={e=>explore(e.target.value)}>
              {foundryWardrobe.map(person=><option key={person.id} value={person.id}>{person.label}</option>)}
            </select>}
            <button id="resident-workshop-back" onClick={()=>explore(residentVisits[stop].workshop)}>{residentVisits[stop].back}</button>
          </nav>
        ) : stop === "scenery-shop" || stop === "scenery-press" ? (
          <nav className="cable-window-controls shore-walk-actions" aria-label={activeStop?.label}>
            {stop === "scenery-shop" ? <>
              <button id="scenery-bench-entry" onClick={()=>{shoreFocus.current="#scenery-paint"; explore("scenery-press");}}>Visit the print bench</button>
              <button onClick={()=>{travel("court"); shoreFocus.current="#pier-scenery-entry"; setStop("arrival");}}>Back to the pier</button>
            </> : <>
              <button id="scenery-paint" aria-pressed={Boolean(exhibitValues["scenery-shop"])}
                onClick={()=>changeExhibit("scenery-shop", !exhibitValues["scenery-shop"])}>
                {exhibitValues["scenery-shop"] ? "Prepare the cloth" : "Print the second sail"}
              </button>
              <button onClick={()=>{shoreFocus.current="#scenery-bench-entry"; explore("scenery-shop");}}>Back outside</button>
            </>}
          </nav>
        ) : stop === "wet-room" ? (
          <nav className="cable-window-controls shore-walk-actions" aria-label="The wet room">
            <button id="wet-vat-entry" onClick={()=>{shoreFocus.current="#paper-lift"; explore("paper-mill");}}>Step up to the vat</button>
            <button onClick={()=>{shoreFocus.current="#garden-paper-entry"; explore("arrival");}}>Back to the garden</button>
          </nav>
        ) : stop === "fern-press" ? (
          <nav className="cable-window-controls shore-walk-actions" aria-label="The fern press">
            <button id="lodge-proof" aria-pressed={Boolean(exhibitValues["survey-lodge"])}
              onClick={() => changeExhibit("survey-lodge", !exhibitValues["survey-lodge"])}>
              {exhibitValues["survey-lodge"] ? "Set fresh paper" : "Pull a fern proof"}
            </button>
            <button onClick={() => explore("survey-lodge")}>Back to the lodge</button>
          </nav>
        ) : stop === "paper-mill" || stop === "survey-lodge" ? (
          <nav className="cable-window-controls shore-walk-actions" aria-label={activeStop?.label}>
            {waterfront && <button id="waterfront-entry" onClick={()=>explore(waterfront.slug)}>Visit {waterfront.name}</button>}
            <button id="resident-visit-entry" onClick={()=>explore(stop==="paper-mill"?"meet-papermaker":"meet-ranger")}>
              {stop==="paper-mill"?"Meet the papermaker":"Meet the ranger"}</button>
            {stop==="paper-mill" && <button onClick={()=>{shoreFocus.current="#wet-vat-entry"; explore("wet-room");}}>View the wet room</button>}
            {stop === "paper-mill" ? <button id="paper-lift"
              aria-pressed={Boolean(exhibitValues[stop])} onClick={() => changeExhibit(stop, !exhibitValues[stop])}>
              {exhibitValues[stop] ? "Dip the mould" : "Lift the wet sheet"}
            </button> : <button id="fern-press-entry" onClick={() => explore("fern-press")}>Step up to the fern press</button>}
            <button onClick={() => {
              shoreFocus.current = stop === "paper-mill" ? "#garden-paper-entry" : "#trail-lodge-entry"; explore("arrival");
            }}>{stop === "paper-mill" ? "Back to the garden" : "Back to the trail"}</button>
          </nav>
        ) : atFieldCamera ? (
          <div className="cable-window-controls" role="group" aria-label="Five-by-seven field camera">
            <button ref={glassControl} onClick={() => visitPhotoStop("plate-wide")}>Look through the ground glass</button>
            <button onClick={() => visitPhotoStop(cameraOrigin.current)}>{cameraOrigin.current === "arrival" ? "Back to trail landing" : "Back to overlook"}</button>
          </div>
        ) : atChart ? <div className="harbor-chart-controls">{folioControls}</div> : photographing ? (
          <LakeshoreViewfinder ready={readyPhotoLens === stop} onBackToAlbum={albumCameraTrip.current ? () => {
            travel("future");albumOrigin.current="binding";shoreFocus.current="#album-primary";setStop("field-album");
          } : undefined} stop={stop} visit={visitPhotoStop} camera={photoCamera} selectedButton={photoLens}
            onPrint={goToPrintWindow} onProof={proof => {
              setPhotoProof(proof);
              if (stop.startsWith("plate-")) setPlateExposed(true);
            }} hasProof={photoProof.visitor} />
        ) : biome==="projects" && ["prototype-bench","hall-shore"].includes(stop) ? (
          <nav className="cable-window-controls shore-walk-actions" aria-label="Prototype hall">
            <button id="hall-shore-back" onClick={()=>{shoreFocus.current=stop==="hall-shore"?"#hall-shore-entry":"#hall-bench-entry";explore("hackathons")}}>← Hall entrance</button>
            <button onClick={()=>{shoreFocus.current=stop==="hall-shore"?"#hall-stream":"#hall-shore-back";explore(stop==="hall-shore"?"prototype-bench":"hall-shore")}}>
              {stop==="hall-shore"?"Visit the model":"Quay windows"}</button>
          </nav>
        ) : workshopIndex >= 0 ? (
          <nav className="cable-window-controls shore-walk-actions" aria-label="SoDA workshop lane">
            <button id="workshop-back" onClick={()=>goWorkshop(workshopIndex ? workshopStops[workshopIndex-1].id : "arrival", workshopIndex ? "#workshop-next" : "#workshop-lane-entry")}>
              {workshopIndex ? "← Walk back" : "Back to the quay"}</button>
            <button id="workshop-next" onClick={()=>goWorkshop(workshopStops[workshopIndex+1]?.id || "arrival",workshopIndex<2 ? "#workshop-back" : "#workshop-lane-entry")}>
              {["Walk to the workshop","Walk to the garden","Return to the quay"][workshopIndex]}</button>
          </nav>
        ) : onShoreWalk ? (
          <nav className="cable-window-controls shore-walk-actions" aria-label="Shore walk">
            <button id="shore-back" onClick={() => {
              shoreFocus.current = shoreIndex ? "#shore-back" : "#shore-start";
              explore(shoreSteps[shoreIndex - 1]?.id ?? "boardwalk-landing");
            }}>{shoreIndex ? "← Back" : "Back to landing"}</button>
            <span role="status" aria-label="Walking progress">{shoreIndex + 1} / {shoreSteps.length}</span>
            <button id="shore-forward" onClick={() => {
              const next = shoreSteps[shoreIndex + 1];
              if (next) {
                shoreFocus.current = "#shore-forward";
                explore(next.id);
              } else visitStudioFromShore();
            }}>{shoreIndex + 1 < shoreSteps.length ? "Walk on →" : biome === "projects" ? "Enter Aether studio" : "Open the binding folio"}</button>
          </nav>
        ) : atTimberLanding ? (
          <div className="cable-window-controls timber-landing-actions" role="group" aria-label="On the shore">
            <button id="shore-start" onClick={() => {
              shoreFocus.current = "#shore-forward";
              explore(shoreSteps[0].id);
            }}>{biome === "projects" ? "Walk the quay" : "Walk the garden"}</button>
            <button id="quay-visit" onClick={visitStudioFromShore}>
              {biome === "projects" ? "Visit Aether" : "Visit the writing studio"}
            </button>
            <a href={biome === "projects" ? "/rooms/work" : "/rooms/writing"}>
              {biome === "projects" ? "Read the project stories" : "Read Fieldnotes"}
            </a>
            <button onClick={backToTimberBridge}>Back to boardwalk</button>
          </div>
        ) : phoneCrossing ? (
          <nav className="place-tools bridge-step-strip" aria-label="Bridge walk">
            <button onClick={stepBackOnBridge}>← Back</button>
            <span role="status" aria-label="Walking progress">{crossingIndex-crossingRange.start+1} / {crossingRange.end-crossingRange.start+1}</span>
            <button ref={bridgeNext} id={timberEnd ? "enter-timber-landing" : undefined} onClick={() => {
              if (crossingIndex < crossingRange.end) explore(`street:${crossingIndex+1}`);
              else if (timberEnd) enterTimberLanding();
              else if (westLanding) explore("volleyball");
              else enterWestLanding();
            }}>{crossingIndex < crossingRange.end ? "Walk on →" : timberEnd ? timberEntryLabel : westLanding ? "Visit volleyball" : "On to After hours →"}</button>
          </nav>
        ) : roaming ? (
          <WalkingControls
            status={walkerStatus}
            roof={stop === "roam:roof"}
            studioWalk={stop === "roam:agentex-entrance"}
            paused={!playing}
            onResume={() => setPlaying(true)}
            onExit={stop === "roam:agentex-entrance" ? () => explore("agentex") : exitWalking}
            onOutside={() => explore("roam")}
            onRead={() =>
              show(
                placeStops[biome]?.find(
                  (s) => s.id === stop.slice(5),
                )?.content || chapter.content,
              )
            }
                      />
        ) : chapter && !["bridge-bearing","granite-ridge","granite-shore","winding-room","quay-edge","scenery-loft"].includes(stop) && !(biome === "projects" && (stop === "aether-window" || stop === "aether-monitor" || stop === "technician" || stop === "run-floor" || stop === "signal-yard" || stop === "water-landing" || stop === "calibration-hall" || stop === "calibration-bench" || stop === "gauge-room" || stop === "calibration-glaze" || studioFronts[stop] || Object.hasOwn(foundryQuayStops,stop))) && (
          <div
            className="place-tools"
            data-arrival={stop === "arrival" || undefined}
            data-expanded={toolsExpanded}
            data-boardwalk-fork={phone && boardwalkView || undefined}
            data-workshop-walk={phone && workshopWalk || undefined}
            onKeyDown={(event) => {
              if (event.key === "Escape" && toolsExpanded) {
                event.preventDefault();
                event.stopPropagation();
                collapseTools();
              }
            }}
          >
            {phone && (bindingTable || mobileWritingStudio) && folioControls}
            {mobileAether && <>
              <ExhibitSteps id="aether" groupRef={compactShopSteps} value={exhibitValues.aether} compact onChange={(id, value) => {
                changeExhibit(id, value);
                collapseTools();
              }} />
              {!toolsExpanded && <span className="sr-only" role="status">{exhibitStep("aether", exhibitValues.aether).result}</span>}
            </>}
            <div className={mobileWritingStudio || mobileCinemaControls || (phone && atOverlook) || (mobileAether && shoreStudioOrigin.current) ? "mobile-place-actions" : undefined}>
              {mobileAether && shoreStudioOrigin.current && (
                <button className="mobile-place-action" onClick={returnToShore}>{shoreReturnLabel}</button>
              )}
              {phone && atOverlook && photoEntryButton}
              {mobileWritingStudio && (
                <button className="mobile-place-action" onClick={() => show("writing")}>
                  Read Fieldnotes <UiIcon />
                </button>
              )}
              {mobileCinemaControls && (
                <>
                  <button className="mobile-place-action" onClick={() => {
                    changeChannel((entertainmentChannel + 1) % shows.length);
                    setToolsExpanded(false);
                  }}>
                    Next show <UiIcon name="arrowRight" />
                  </button>
                  <span className="sr-only" role="status">{shows[entertainmentChannel]}</span>
                </>
              )}
              <button
                className="mobile-tools-toggle"
                ref={mobileToolsToggle}
                aria-expanded={toolsExpanded}
                aria-controls="place-tools-content"
                onClick={toolsExpanded ? collapseTools : () => setToolsExpanded(true)}
              >
                <span>
                  <strong>
                    {toolsExpanded
                      ? "Back to the view"
                      : mobileWritingStudio
                        ? "Studio views"
                      : mobileCinemaControls
                        ? "Cinema views"
                      : atOverlook
                        ? "Trail views"
                      : mobileAether
                        ? "Studio links"
                      : boardwalkView
                        ? "Choose a destination"
                      : compactGuidedWalk
                        ? "Bridge walk"
                        : activeExhibit
                        ? `Try ${activeExhibit.name}`
                        : `Explore ${chapter.short}`}
                  </strong>
                  {!mobileWritingStudio && !mobileCinemaControls && !atOverlook && !mobileAether && <small>
                    {activeExhibit
                      ? toolsExpanded ? activeExhibit.name : "Exhibit controls"
                      : toolsExpanded ? chapter.label : boardwalkView ? "Boardwalk fork" : "Views & stories"}
                  </small>}
                </span>
                <UiIcon name={toolsExpanded ? "chevronDown" : "chevronUp"} />
              </button>
            </div>
            <div
              className="place-tools-reveal"
              id="place-tools-content"
              inert={phone && !toolsExpanded && !boardwalkView && !workshopWalk}
              aria-hidden={phone && !toolsExpanded && !boardwalkView && !workshopWalk || undefined}
              ref={mobileTools}
            >
              <div className="place-tools-content">
                {!activeExhibit && !compactGuidedWalk && !(phone && boardwalkView) && (
                  <p className="mobile-place-description">
                    {chapter.description}
                  </p>
                )}
                {biome === "projects" && stop === "keynote" && (
                  <KeynoteControls
                    index={keynoteIndex}
                    projectButton={programProject}
                    onChange={setKeynoteIndex}
                    onOpen={openProject}
                  />
                )}
                {chapter && (still || biome !== "trail" || !Object.hasOwn(woodlandViews, stop)) && (
                  <div
                    ref={exploration}
                    data-home-quay={homeLanding || undefined}
                    data-aether-desk={!phone && activeExhibit && stop === "aether" || undefined}
                    data-bounded={boundPlaceTools || undefined}
                    className={`place-exploration ${activeExhibit || atWorkbench ? "has-exhibit" : ""}`}
                  >
                    {biome === "projects" && stop === "arrival" ? (
                      <div className="place-stops" role="group" aria-label="Explore the Foundry">
                        <button ref={workshopEntry} id="workshop-lane-entry" onClick={()=>goWorkshop("workshop-passage","#workshop-next")}>Walk past SoDA</button>
                        <button onClick={() => explore("agentex-entrance")}>Visit Agentex</button>
                        <button onClick={() => explore("foundry-overlook")}>Campus overview</button>
                        {!still && <button ref={directSpanEntry} onClick={() => {
                          directSpan.current = true;
                          explore(bridgeWalkEntry("projects"));
                        }}>Cross the Red Span</button>}
                        {!still && <button ref={shopWindowEntry} onClick={() => exploreShop("aether-window")}>Aether shop window</button>}
                        {!still && <button ref={technicianEntry} onClick={() => exploreShop("technician")}>Camera technician</button>}
                      </div>
                    ) : boardwalkView ? (
                      <div className="place-stops" role="group" aria-label="Boardwalk destinations">
                        <button id="granite-fork-entry" onClick={()=>explore("granite-shore")}>Tide shelves</button>
                        <button aria-label="To the Foundry" onClick={() => explore(`street:${streetRoutes.trail.findIndex((node) => node.boardwalkDestination === "projects")}`)}>
                          {phone ? "Foundry" : "To the Foundry"} <UiIcon />
                        </button>
                        <button aria-label="To Fieldnotes" onClick={() => explore(`street:${streetRoutes.trail.findIndex((node) => node.boardwalkDestination === "future")}`)}>
                          {phone ? "Fieldnotes" : "To Fieldnotes"} <UiIcon />
                        </button>
                        <button onClick={() => explore("arrival")}>
                          <UiIcon name="arrowLeft" /> Out There
                        </button>
                      </div>
                    ) : street ? (
                      <div className="street-controls">
                        <p className="eyebrow">
                          ON FOOT ·{" "}
                          {streetIndex(stop) -
                            streetRange(biome, stop).start +
                            1}{" "}
                          /{" "}
                          {streetRange(biome, stop).end -
                            streetRange(biome, stop).start +
                            1}
                        </p>
                        {!compactGuidedWalk && <p>Look around. Follow a pavement arrow.</p>}
                        {!compactGuidedWalk && <div
                          className="street-look"
                          role="group"
                          aria-label="Look around"
                        >
                          {[
                            [-1, 0, "Look left", "↶"],
                            [1, 0, "Look right", "↷"],
                            [0, -1, "Look up", "↑"],
                            [0, 1, "Look down", "↓"],
                          ].map(([x, y, label, icon]) => (
                            <button
                              key={label}
                              aria-label={label}
                              onClick={() =>
                                window.dispatchEvent(
                                  new CustomEvent("sri:look", {
                                    detail: { x, y },
                                  }),
                                )
                              }
                            >
                              {icon}
                            </button>
                          ))}
                        </div>}
                        <div>
                          <button
                            aria-disabled={
                              !workshopWalk && !(westLanding && bridgeOrigin.current) && streetIndex(stop) === crossingRange.start
                            }
                            onClick={() => {
                              if (westLanding && street.westLandingStart && bridgeOrigin.current)
                                stepBackOnBridge();
                              else if (streetIndex(stop) > crossingRange.start)
                                explore(`street:${streetIndex(stop) - 1}`);
                              else if (workshopWalk) explore("arrival");
                            }}
                          >
                            ← Back
                          </button>
                          <button
                            id={timberEnd ? "enter-timber-landing" : undefined}
                            className={workshopWalk ? "workshop-next" : undefined}
                            aria-disabled={
                              !workshopEnd && !westLandingEnd && !timberEnd && streetIndex(stop) === crossingRange.end
                            }
                            onClick={() => {
                              if (westLandingEnd) explore("volleyball");
                              else if (timberEnd) enterTimberLanding();
                              else if (workshopEnd) explore("desk");
                              else if (streetIndex(stop) < streetRange(biome, stop).end)
                                explore(`street:${streetIndex(stop) + 1}`);
                            }}
                          >
                            {westLandingEnd ? "Visit the volleyball court" : timberEnd ? timberEntryLabel : workshopEnd ? "Visit Sri’s desk" : "Walk on →"}
                          </button>
                          <button
                            onClick={() =>
                              explore(
                                westLanding ? "arrival" : workshopWalk ? "overview" : street.boardwalkDestination ? "boardwalk" : street.group ?? "arrival",
                              )
                            }
                          >
                            {workshopWalk ? "Home overview" : "See the place"} <UiIcon />
                          </button>
                        </div>
                        {street.boardwalkDestination && streetIndex(stop) === streetRange(biome, stop).end && (
                          <div>
                            <button onClick={() => {
                              travel(street.boardwalkDestination);
                              setStop(street.boardwalkDestination === "projects" ? "aether" : "writing");
                            }}>
                              {street.boardwalkDestination === "projects" ? "Visit Aether" : "Visit the writing studio"} →
                            </button>
                          </div>
                        )}
                        {["bay", "viaduct"].includes(street.group) &&
                          streetIndex(stop) ===
                            streetRange(biome, stop).end && (
                            <button onClick={enterWestLanding}>
                              On to After hours →
                            </button>
                          )}
                        {biome === "court" && !street.group &&
                          streetIndex(stop) === streetRange(biome, stop).end && (
                            <button
                              onClick={() => {
                                arrive("entertainment");
                                setStop("street:0");
                              }}
                            >
                              To music & cinema →
                            </button>
                          )}
                      </div>
                    ) : biome === "projects" && stop === "agentex-entrance" ? (
                      <div className="exhibit-controls">
                        <button className="exhibit-back" onClick={() => explore("arrival")}>
                          <UiIcon name="arrowLeft" /> The Foundry
                        </button>
                        {!phone && !still && (
                          <button className="stop-story" onClick={() => explore("roam:agentex-entrance")}>
                            Walk to the studio <UiIcon />
                          </button>
                        )}
                      </div>
                    ) : activeExhibit ? (
                      <ProjectExhibitControls
                        id={stop}
                        value={exhibitValues[stop]}
                        showWebsiteLink={phone && stop === "aether"}
                        separateSteps={mobileAether}
                        onChange={changeExhibit}
                        backLabel={stop === "soda" && workshopOrigin.current ? "Back to the workshop" : stop === "aether" && shoreStudioOrigin.current ? shoreReturnLabel : stop === "aether" && studioFromWindow.current ? "Back to the shop window" : undefined}
                        onBack={mobileAether && shoreStudioOrigin.current ? undefined : () => {
                          if (stop === "soda" && workshopOrigin.current) {
                            workshopOrigin.current=false;goWorkshop("workshop-class","#workshop-studio");
                          } else if (stop === "aether" && shoreStudioOrigin.current) returnToShore();
                          else if (stop === "aether" && studioFromWindow.current) exploreShop("aether-window");
                          else explore(stop === "agentex" ? "agentex-entrance" : "arrival");
                        }}
                      />
                    ) : (
                      <>
                        {!phone && (
                          <div className="explore-mode">
                            <span className="eyebrow">
                              LOOK A LITTLE CLOSER
                            </span>
                            {!still && !homeLanding && !(biome === "studio" && ["overview","viaduct","promenade"].includes(stop)) && !(biome === "trail" && acceptsWalkEntry(biome,"roam:"+stop)) && (
                              <button
                                id={picturePier ? "quay-walk-entry" : "explore-on-foot"}
                                className="walk-here"
                                onClick={e => explore(manualWalkEntry(biome, stop),e.currentTarget)}
                              >
                                Explore on foot <UiIcon />
                              </button>
                            )}
                          </div>
                        )}
                        {phone && ((biome === "studio" && stop === "viaduct") || (biome === "projects" && stop === "bay")) && !still && (
                          <button className="walk-here" onClick={() => explore(bridgeWalkEntry(biome))}>
                            Cross the bridge <UiIcon />
                          </button>
                        )}
                        <div
                          className="place-stops"
                          role="group"
                          aria-label={`Explore ${chapter.label}`}
                        >
                          <button
                            aria-pressed={stop === "arrival"}
                            onClick={() => explore("arrival")}
                          >
                            {biome === "trail" ? "At the trail landing" : "Take it in"}
                          </button>
                          {biome === "projects" && (
                            <button onClick={() => show("work")}>
                              Project directory
                            </button>
                          )}
                          {(biome === "court" || biome === "entertainment") && (
                            <button
                              onClick={() =>
                                travel(
                                  biome === "court" ? "entertainment" : "court",
                                )
                              }
                            >
                              {biome === "court"
                                ? "Music & cinema"
                                : "The courts"}{" "}
                              <UiIcon />
                            </button>
                          )}
                          {!(biome === "projects" && stop === "keynote") &&
                            visiblePlaceStopGroups(biome).map((group, i) =>
                              group.disclosure || (biome === "projects" &&
                              group.label === "Collections & tools") ? (
                                <details
                                  className="place-collections"
                                  key={group.label}
                                >
                                  <summary>{group.label}</summary>
                                  <div
                                    className="place-collection-links"
                                    role="group"
                                    aria-label={group.label}
                                  >
                                    {group.stops.map((s) => (
                                      <button
                                        key={s.id}
                                        aria-pressed={stop === s.id}
                                        onClick={() => explore(s.id)}
                                      >
                                        {s.label}
                                      </button>
                                    ))}
                                  </div>
                                </details>
                              ) : (
                                <div
                                  key={group.label || i}
                                  style={{ display: "contents" }}
                                  role={group.label ? "group" : undefined}
                                  aria-label={group.label || undefined}
                                >
                                  {group.label && (
                                    <span
                                      className="eyebrow"
                                      style={{
                                        flexBasis: "100%",
                                        gridColumn: "1 / -1",
                                        marginTop: 8,
                                      }}
                                    >
                                      {group.label}
                                    </span>
                                  )}
                                  {group.stops.map((s) => (
                                    <button
                                      key={s.id}
                                      data-cable-entry={s.id === "cable-car" || undefined}
                                      data-print-entry={s.id === "print-window" || undefined}
                                      aria-pressed={stop === s.id}
                                      className={s.purpose ? "made-project-choice" : undefined}
                                      onClick={() => explore(s.id === "agentex" ? "agentex-entrance" : s.id)}
                                    >
                                      {s.purpose ? <><span>{s.label}</span><small>{s.purpose}</small></> : s.label}
                                    </button>
                                  ))}
                                </div>
                              ),
                            )}
                        </div>
                      </>
                    )}
                    {activeStop && stop !== "keynote" && (
                      <div className="stop-actions">
                        {!phone && activeExhibit && stop === "aether" && (
                          <button ref={monitorEntry} className="stop-story" onClick={() => exploreShop("aether-monitor")}>
                            Use the studio monitor <UiIcon />
                          </button>
                        )}
                        {!phone && atOverlook && photoEntryButton}
                        {!phone && bindingTable && folioControls}
                        {!phone && biome === "future" && stop === "writing" && folioControls}
                        {activeStop.prompt && !mobileWritingStudio && (
                          <button
                            className="stop-story"
                            onClick={() =>
                              activeStop.project
                                ? openProject(activeStop.project)
                                : show(
                                    activeStop.content || chapter.content,
                                    activeStop.collection || "all",
                                  )
                            }
                          >
                            {activeStop.prompt} <UiIcon />
                          </button>
                        )}
                        {biome === "studio" &&
                          stop === "walk" &&
                          !still &&
                          playing && (
                            <button
                              className="stop-story greeting-action"
                              onClick={() => {
                                residentClock.current.waveAt =
                                  residentClock.current.elapsed;
                                audio.cue("object");
                              }}
                            >
                              Say hello
                            </button>
                          )}
                        {biome === "entertainment" &&
                          ["cinema","projector"].includes(stop) &&
                          !phone && !still && (
                            <button
                              className="stop-story greeting-action"
                              onClick={() =>
                                changeChannel(
                                  (entertainmentChannel + 1) % shows.length,
                                )
                              }
                            >
                              Next show <UiIcon name="arrowRight" />
                            </button>
                          )}
                        {biome === "court" &&
                          ["basketball", "volleyball"].includes(stop) &&
                          !still &&
                          playing && (
                            <button
                              className="stop-story greeting-action"
                              aria-disabled={Boolean(courtActivity[stop])}
                              onClick={() => {
                                if (!courtActivity[stop]) playCourt(stop);
                              }}
                            >
                              {courtActivity[stop]
                                ? stop === "basketball"
                                  ? "Shot in play"
                                  : "Rally in play"
                                : stop === "basketball"
                                  ? "Take a shot"
                                  : "Serve the ball"}
                            </button>
                          )}
                      </div>
                    )}
                  </div>
                )}
                {!compactGuidedWalk && !(phone && boardwalkView) && !(biome === "projects" && (stop === "keynote" || (phone && activeExhibit))) && (
                  <BiomePages
                    biome={biome}
                    onOpen={show}
                    expanded={phone || previewsExpanded}
                    onExpandedChange={setPreviewsExpanded}
                  />
                )}
              </div>
            </div>
          </div>
        )}
        {stop !== "granite-ridge" && !(biome === "court" && ["arrival", "quay-edge", "scenery-loft", "roam:cinema-quay"].includes(stop)) && !sharedRideViews[stop] && !transferQuayViews[stop] && !homeDockViews[stop] && !atPrintWindow && !atRadar && !aboardLaunch && !winding && !atTimberLanding && !atSummitEntrance && !atSailLoft && !atEastTable && !atEastLanding && !inCableCar && !photographing && <div className="world-caption" aria-live="polite">
          {(biome === "court" && !playing
            ? "Motion is paused. Turn it on in View & sound to play."
            : hint) ||
            (chapter
              ? street?.group === "bay"
                ? "The Foundry behind you. After hours ahead. Take your time crossing."
                : activeStop?.hint || chapter.note
              : "A small world. A few sides of me. Drag to look around.")}
        </div>}
        <SettingsPopover>
          <div className="settings-options">
            <SoundPreferences audio={audio} />
            <details className="view-preferences">
              <summary>
                View &amp; motion <UiIcon name="chevronDown" />
              </summary>
              <div className="view-options">
                <div className="light-mode-control">
                  <span>
                    Light ·{" "}
                    {lightMode === "live"
                      ? liveTime?.phase || "Live"
                      : `${lightMode} preview`}
                  </span>
                  <div role="group" aria-label="World lighting">
                    {[
                      ["live", "Live SF"],
                      ["day", "Day"],
                      ["dusk", "Dusk"],
                      ["night", "Night"],
                    ].map(([id, label]) => (
                      <button
                        key={id}
                        aria-pressed={lightMode === id}
                        onClick={() => chooseLight(id)}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <small>
                    {biome === "projects" &&
                    (stop === "bay" || street?.group === "bay")
                      ? "Open air above the water"
                      : biomeMoods[biome].label}
                    <br />
                    San Francisco · {weatherLabel(weather)}
                  </small>
                </div>
                <div className="light-mode-control graphics-mode-control">
                  <span>Graphics</span>
                  <div role="group" aria-label="Graphics quality">
                    {graphicsModes.map((mode) => (
                      <button
                        key={mode}
                        aria-pressed={graphicsMode === mode}
                        onClick={() => chooseGraphics(mode)}
                      >
                        {mode[0].toUpperCase() + mode.slice(1)}
                      </button>
                    ))}
                  </div>
                  <small>
                    {graphicsMode === "auto"
                      ? "Adjusts to keep the world running smoothly."
                      : "Your selected quality stays fixed. High uses more power."}
                  </small>
                </div>
                <button
                  className="wanderer-choice"
                  onClick={() => {
                    const color = (visitorColor + 1) % 4;
                    setVisitorColor(color);
                    try {
                      localStorage.setItem("sri-wanderer-color", String(color));
                    } catch {}
                  }}
                >
                  <span
                    style={{
                      background: ["#a5b7df", "#a4c7b8", "#c4aed4", "#d7b999"][
                        visitorColor
                      ],
                    }}
                  />{" "}
                  Your wanderer <small>Change color</small>
                </button>
                <button
                  aria-pressed={playing}
                  onClick={() => setPlaying(!playing)}
                >
                  Motion
                </button>
                <button
                  aria-pressed={!still}
                  onClick={() => {
                    setGraphicsError(false);
                    setStill(!still);
                  }}
                >
                  3D world
                </button>
                <button
                  onClick={() => {
                    setReset((n) => n + 1);
                    if (biome === "studio") setRoomReset((n) => n + 1);
                  }}
                >
                  Reset this view <UiIcon name="replay" />
                </button>
              </div>
            </details>
          </div>
        </SettingsPopover>
      </main>
      <footer className="journey-footer" inert={preparingDestination}>
        <button
          className={`map-button ${biome === "planet" ? "is-current" : ""}`}
          aria-current={biome === "planet" ? "location" : undefined}
          onClick={() => travel("planet")}
          aria-label="See the whole world"
        >
          <UiIcon name="globe" size={24} />
          <span>World</span>
        </button>
        <CommandBar biome={biome} onOpenChange={setSearchOpen} />
        <nav
          ref={chapterGuide}
          className="chapter-route"
          aria-label="Chapters of my world"
        >
          {chapters.map((c) => (
            <button
              key={c.id}
              aria-current={chapterId === c.id ? "location" : undefined}
              onClick={() => travel(c.id)}
            >
              <small>{c.upcoming ? "◌" : c.number}</small>
              <span className="skin-nav-label" key={`${biome}-${c.id}`}>
                {c.short}
              </span>
            </button>
          ))}
        </nav>
        <button
          className="next-place"
          onClick={() => travel(next.id)}
          aria-label={`Continue to ${next.label}`}
        >
          <span>{chapter ? "Keep exploring" : "Come on in"}</span>
          <UiIcon name="arrowRight" size={24} />
        </button>
      </footer>
      <button
        inert={preparingDestination}
        className={`sound-toggle ${audio.enabled ? "sound-on" : ""}`}
        aria-label={
          audio.enabled ? "Mute environment sound" : "Enable environment sound"
        }
        aria-pressed={audio.enabled}
        onClick={audio.toggle}
        data-quiet
      >
        <span className="sound-bars" aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
        </span>
        <span>
          {audio.status === "starting"
            ? "Preparing sound…"
            : audio.error
              ? "Retry sound"
              : audio.enabled
                ? "Sound on"
                : <><span className="sound-invitation">Listen to this world</span><span className="sound-invitation-short">Sound off</span></>}
        </span>
      </button>
      {sheet && (
        <ReadingSheet
          audio={audio}
          onSoundRoomChange={changeSoundRoom}
          id={sheet}
          collection={collection}
          onClose={close}
          onOpen={(id) => {
            setCollection("all");
            open(id);
          }}
          onTravel={travel}
          channel={entertainmentChannel}
          onChannelChange={changeChannel}
        />
      )}
    </div>
  );
}
