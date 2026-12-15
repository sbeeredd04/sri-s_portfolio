"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Footfalls } from "../../lib/line-acoustics.mjs";
import { SoundEngine } from "../../lib/sound-engine.mjs";
import {
  acquirePlaybackSession,
  listenForAudioActivation,
  tryAudioAutoplay,
} from "../../lib/audio-activation.mjs";
import {
  sensoryDefaults,
  sensoryPreferences,
  sensoryStorageKey,
  savedSensoryPreferences,
  hapticPulse,
  soundPlaces,
  soundDestination,
} from "../../lib/sensory-design.mjs";

// Browsers log an intervention when vibrate() runs before the first gesture.
function cancelVibration() {
  if (navigator.userActivation?.hasBeenActive === false) return;
  navigator.vibrate?.(0);
}

export default function useSoundscape(
  biome,
  section = null,
  detail = null,
  weather = null,
  {
    autoStart = true,
    quiet = false,
    waterfront = false,
    paused = false,
    revealed = false,
  } = {},
) {
  const reading = Boolean(section);
  const destination = soundDestination(biome, section, detail);
  const engine = useRef(null),
    live = useRef(true);
  const [status, setStatus] = useState("off"),
    statusRef = useRef("off");
  const [preferences, setPreferences] = useState(sensoryDefaults);
  const settings = useRef(sensoryDefaults);
  const [steps] = useState(() => new Footfalls());
  const listening = useRef(false);
  const [touchAvailable, setTouchAvailable] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [foreground, setForeground] = useState(false);
  const tactile = useRef({
    supported: false,
    reducedMotion: false,
    last: -Infinity,
  });
  const focus = useRef({ reading, quiet, music: false });
  const latest = useRef(null);
  const intro = useRef({ playing: false, position: 0, at: 0 });
  const weatherRef = useRef(weather);
  weatherRef.current = weather;
  const place = useRef(destination);
  place.current = destination;
  focus.current.reading = reading;
  focus.current.quiet = quiet;

  const changeStatus = useCallback((value) => {
    statusRef.current = value;
    if (live.current) setStatus(value);
  }, []);
  const stop = useCallback((immediate = false) => {
    const current = engine.current;
    engine.current = null;
    current?.destroy(immediate);
  }, []);
  const pulse = useCallback((kind) => {
    if (!tactile.current.supported || !settings.current.haptics) return;
    const now = performance.now();
    const duration = hapticPulse(kind, {
      ...tactile.current,
      enabled: settings.current.haptics,
      strength: settings.current.hapticStrength,
      hidden: document.hidden,
      now,
    });
    if (!duration) return;
    tactile.current.last = now;
    try {
      if (navigator.userActivation?.hasBeenActive !== false)
        navigator.vibrate(duration);
    } catch {
      /* Sound and press motion remain available. */
    }
  }, []);
  const cue = useCallback(
    (kind = "press", options) => {
      if (!focus.current.quiet) pulse(kind === "exhibit" ? "object" : kind);
      engine.current?.cue(kind, options);
    },
    [pulse],
  );
  const glyph = useCallback(() => {
    if (
      !focus.current.quiet &&
      !tactile.current.reducedMotion &&
      !document.hidden
    )
      engine.current?.cue("glyph");
  }, []);
  const drive = useCallback(
    (frame) => {
      if (frame.waterfront) {
        latest.current = frame;
        // Use the rig's heel-strike clock even when there is no AudioContext.
        // A cut, pause or interruption must never replay missed footsteps.
        if (
          frame.view !== "walk" ||
          frame.paused ||
          focus.current.quiet ||
          !tactile.current.supported ||
          tactile.current.reducedMotion ||
          !settings.current.haptics ||
          document.hidden
        ) {
          if (steps.phase !== null) steps.reset();
        } else if (steps.advance(frame, performance.now() / 1000)) {
          pulse(frame.speed > 2.6 ? "stride" : "step");
        }
      }
      engine.current?.drive(frame);
    },
    [steps, pulse],
  );
  const setPreference = useCallback(
    (key, value) => {
      const patch = typeof key === "string" ? { [key]: value } : key;
      const next = sensoryPreferences({ ...settings.current, ...patch });
      settings.current = next;
      setPreferences(next);
      engine.current?.update({ preferences: next });
      if (waterfront && key === "enabled") listening.current = next.enabled;
      try {
        localStorage.setItem(sensoryStorageKey, JSON.stringify(next));
        if (waterfront && key === "enabled") {
          if (value) sessionStorage.setItem("sri-bay-listening", "yes");
          else sessionStorage.removeItem("sri-bay-listening");
        }
      } catch {}
      if (key === "haptics") {
        if (next.haptics) pulse("press");
        else {
          try {
            cancelVibration();
          } catch {}
        }
      }
    },
    [pulse, waterfront],
  );
  const start = useCallback(
    async (arrivalCue = "press", automatic = false) => {
      if (engine.current?.context.state === "closed") stop(true);
      if (engine.current) {
        const current = engine.current;
        // Retry the same unlocked context after iOS interruptions. A stale
        // engine reference must never swallow the user's explicit sound tap.
        const resume = tryAudioAutoplay(current.context, 1500, false);
        current.activate().catch(() => {});
        const running = await resume;
        if (engine.current !== current || !live.current) return false;
        changeStatus(running ? "on" : "ready");
        if (running) {
          current.prepare().catch(() => {});
          if (intro.current.playing)
            current.introduction({
              playing: true,
              position:
                intro.current.position + performance.now() - intro.current.at,
            });
          if (arrivalCue) current.cue(arrivalCue);
        }
        return running;
      }
      stop(true);
      let current,
        context,
        releasePlayback = () => {};
      try {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        if (!AudioContext) throw new Error("Audio is unavailable.");
        releasePlayback = acquirePlaybackSession(navigator);
        context = new AudioContext({ latencyHint: "interactive" });
        // A blocked autoplay attempt must not leave resume() pending forever or
        // make the UI claim it is playing. The first gesture retries normally.
        if (automatic) {
          if (!(await tryAudioAutoplay(context))) {
            releasePlayback();
            return false;
          }
          // A gesture, mute, or navigation may have won while autoplay waited.
          if (
            !live.current ||
            !settings.current.enabled ||
            focus.current.quiet ||
            engine.current
          ) {
            await context.close();
            releasePlayback();
            return false;
          }
        }
        current = new SoundEngine(context, {
          onDispose: releasePlayback,
          place: place.current,
          preferences: settings.current,
          weather: weatherRef.current,
          ...focus.current,
          onError: () => {
            if (engine.current !== current) return;
            changeStatus("ready");
          },
        });
        engine.current = current;
        if (latest.current) current.drive({ ...latest.current, dt: 0 });
        changeStatus("starting");
        context.onstatechange = () => {
          if (
            engine.current !== current ||
            document.hidden ||
            current.hidden ||
            statusRef.current === "starting"
          )
            return;
          changeStatus(context.state === "running" ? "on" : "ready");
        };
        // Resume in the actual click gesture, before awaiting any asset fetch.
        const resuming = tryAudioAutoplay(context, 1500, false);
        current.activate().catch(() => {});
        if (!(await resuming)) {
          if (engine.current === current) changeStatus("ready");
          return false;
        }
        if (engine.current !== current || !live.current) return false;
        if (context.state !== "running" && !document.hidden)
          throw new Error("Audio needs another tap to start.");
        if (intro.current.playing) {
          current.introduction({
            playing: true,
            position:
              intro.current.position + performance.now() - intro.current.at,
          });
        }
        if (arrivalCue) current.cue(arrivalCue);
        // The running graph and synthesised cues are ready immediately. Let
        // streamed beds join when decoded; a slow phone connection must not
        // delay the intro replay or leave its sound button stuck on “Starting”.
        current.prepare().catch(() => {});
        if (engine.current !== current || !live.current) return;
        if (document.hidden) await current.setHidden(true);
        changeStatus("on");
        return true;
      } catch {
        if (current && engine.current !== current) return;
        stop(true);
        if (!current) {
          context?.close().catch(() => {});
          releasePlayback();
        }
        changeStatus("error");
        return false;
      }
    },
    [stop, changeStatus, pulse],
  );

  const enable = useCallback(
    (arrivalCue = "welcome") => {
      setPreference("enabled", true);
      return start(arrivalCue);
    },
    [setPreference, start],
  );
  const introduction = useCallback((state) => {
    intro.current = { ...state, at: performance.now() };
    engine.current?.introduction(state);
  }, []);
  const disable = useCallback(() => {
    setPreference("enabled", false);
    stop();
    changeStatus("off");
  }, [setPreference, stop, changeStatus]);

  const levels = useCallback(() => engine.current?.levels(), []);
  const enterWorld = useCallback(
    (withSound) => {
      if (!withSound) {
        disable();
        return;
      }
      // Release the opening hold synchronously. Waiting for the scene's next
      // render would move both resume() and media.play() out of the gesture.
      focus.current.quiet = false;
      if (engine.current?.focus.quiet) engine.current.update({ quiet: false });
      return enable("bay-entry");
    },
    [disable, enable],
  );

  const toggle = useCallback(() => {
    pulse("press");
    if (engine.current && ["on", "starting"].includes(statusRef.current)) {
      setPreference("enabled", false);
      stop();
      changeStatus("off");
    } else {
      setPreference("enabled", true);
      start();
    }
  }, [start, stop, changeStatus, setPreference, pulse]);

  useEffect(() => {
    live.current = true;
    settings.current = savedSensoryPreferences();
    setPreferences(settings.current);
    changeStatus(settings.current.enabled ? "ready" : "off");
    // Try on every entry route, including a return from a full reading page.
    // A saved mute wins; a browser-blocked attempt waits for activation below.
    // Live room previews share the parent tab. Only a deliberate sound
    // tap in this visit carries between Scroll and Explore.
    try {
      listening.current =
        waterfront && sessionStorage.getItem("sri-bay-listening") === "yes";
    } catch {}
    // A prior session choice must never start playback behind the entry
    // screen. The same guard covers activation capture on touch and keyboard.
    const canStart = () =>
      window.self === window.top &&
      (autoStart || listening.current) &&
      settings.current.enabled &&
      !focus.current.quiet;
    if (canStart()) start(null, true);
    const beginOnGesture = (event) => {
      const inIntro = Boolean(event.target.closest?.(".world-loader"));
      if (
        !canStart() ||
        (engine.current?.context.state === "running" &&
          (!engine.current.score.enabled ||
            !engine.current.score.audio.paused)) ||
        event.target.closest?.("[data-audio-control],input,textarea") ||
        (!inIntro && event.target.closest?.("[data-quiet]"))
      )
        return;
      start(inIntro ? null : "press");
    };
    const removeActivation = listenForAudioActivation(window, beginOnGesture);
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const coarse = matchMedia("(any-pointer: coarse)");
    const device = () => {
      const supported =
        typeof navigator.vibrate === "function" &&
        coarse.matches &&
        navigator.maxTouchPoints > 0;
      tactile.current.supported = supported;
      tactile.current.reducedMotion = motion.matches;
      setTouchAvailable(supported);
      setReducedMotion(motion.matches);
      if (motion.matches) {
        try {
          cancelVibration();
        } catch {}
      }
    };
    device();
    motion.addEventListener("change", device);
    coarse.addEventListener("change", device);
    const visibility = () => {
      if (document.hidden) {
        try {
          cancelVibration();
        } catch {}
      }
      const current = engine.current;
      if (!document.hidden && current) changeStatus("ready");
      current
        ?.setHidden(document.hidden)
        .then(() => {
          if (engine.current === current && !document.hidden)
            changeStatus(current.context.state === "running" ? "on" : "ready");
        })
        .catch(() => {
          if (engine.current === current) {
            stop(true);
            changeStatus("error");
          }
        });
    };
    const music = (event) => {
      focus.current.music = Boolean(event.detail);
      setForeground(focus.current.music);
      engine.current?.update(focus.current);
    };
    const pagehide = () => {
      stop(true);
      changeStatus("off");
    };
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("sri:music", music);
    window.addEventListener("pagehide", pagehide);
    return () => {
      live.current = false;
      removeActivation();
      motion.removeEventListener("change", device);
      coarse.removeEventListener("change", device);
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("sri:music", music);
      window.removeEventListener("pagehide", pagehide);
      try {
        cancelVibration();
      } catch {}
      stop(true);
    };
  }, [stop, changeStatus, start, autoStart, waterfront]);
  useEffect(() => {
    engine.current?.update({ place: destination, ...focus.current });
  }, [destination, reading, quiet]);
  useEffect(() => {
    engine.current?.update({ weather: weatherRef.current });
  }, [
    weather?.kind,
    weather?.rain,
    weather?.wind,
    weather?.windDirection,
    weather?.fog,
  ]);

  // Let the camera settle before answering the incoming district label.
  // A rapid scroll cancels intervening calls. Ambient reveals never vibrate.
  useEffect(() => {
    if (!waterfront || !revealed) return;
    const id = setTimeout(() => engine.current?.cue("reveal"), 225);
    return () => clearTimeout(id);
  }, [destination, waterfront, revealed]);

  const press = useCallback(
    (event) => {
      const control = event.target.closest?.("button, a, summary");
      if (
        !control ||
        control.closest("[data-quiet]") ||
        control.matches('[aria-disabled="true"], :disabled, [data-quiet]')
      )
        return;
      // Semantic cues run first in the target handler; the engine coalesces this
      // fallback so each click has one sound and at most one tactile pulse.
      cue("press");
    },
    [cue],
  );
  useEffect(() => {
    // Shared by world, standalone rooms and articles. Existing semantic handlers
    // fire first; the engine suppresses the bubbling fallback for the same click.
    const click = (event) => {
      const control = event.target.closest?.("button,a,summary");
      if (!control || control.matches(":disabled,[aria-disabled='true']"))
        return;
      // Opening a reader quiets its parent before this event bubbles. Preserve
      // tactile feedback for that gesture, independent of the sound setting.
      if (waterfront && !paused && !control.closest("[data-audio-control]")) {
        pulse(control.matches("a") ? "link" : control.dataset.sound || "press");
      }
      if (!control.closest("[data-quiet]"))
        cue(control.dataset.sound || "press");
    };
    const type = (event) => {
      if (event.inputType !== "insertText" || event.isComposing) return;
      if (
        event.target.matches?.("input:not([type=password]),textarea") &&
        !event.target.closest("[data-quiet]")
      )
        cue("type");
    };
    const hover = (event) => {
      if (waterfront || event.pointerType !== "mouse") return;
      const control = event.target.closest?.("button,a,summary");
      if (
        !control ||
        control.contains(event.relatedTarget) ||
        control.closest("[data-quiet]") ||
        control.matches(":disabled")
      )
        return;
      cue("hover");
    };
    window.addEventListener("click", click);
    window.addEventListener("input", type);
    window.addEventListener("pointerover", hover);
    return () => {
      window.removeEventListener("click", click);
      window.removeEventListener("input", type);
      window.removeEventListener("pointerover", hover);
    };
  }, [cue, waterfront, pulse, paused]);
  return {
    enabled: status === "starting" || status === "on",
    error: status === "error",
    status,
    preferences,
    touchAvailable,
    reducedMotion,
    foreground,
    place: soundPlaces[destination] || soundPlaces.planet,
    toggle,
    enable,
    enterWorld,
    levels,
    introduction,
    disable,
    cue,
    glyph,
    drive,
    press,
    setPreference,
  };
}
