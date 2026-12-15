"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { tryAudioAutoplay } from "../../lib/audio-activation.mjs";
import { InteractionSounds } from "../../lib/interaction-sound.mjs";
import {
  savedSensoryPreferences,
  sensoryDefaults,
} from "../../lib/sensory-design.mjs";

// The radio is silent until its own switch is pressed. It borrows the mixer's
// levels but never starts the waterfront score or changes Explore's settings.
export default function useReceiverSound() {
  const radio = useRef(null);
  const music = useRef(false);
  const [status, setStatus] = useState("off");
  const cue = useCallback((kind) => {
    if (!document.hidden && !music.current) radio.current?.play(kind);
  }, []);
  const close = useCallback(() => {
    const current = radio.current;
    radio.current = null;
    if (current) {
      current.output.disconnect();
      current.context.close().catch(() => {});
    }
  }, []);

  useEffect(() => {
    const silence = () => {
      const current = radio.current;
      if (current) {
        current.output.gain.setTargetAtTime(
          document.hidden || music.current ? 0 : current.level,
          current.context.currentTime,
          0.005,
        );
      }
    };
    const player = (event) => {
      music.current = !!event.detail;
      silence();
    };
    const leave = () => {
      close();
      setStatus("off");
    };
    document.addEventListener("visibilitychange", silence);
    window.addEventListener("sri:music", player);
    window.addEventListener("pagehide", leave);
    return () => {
      document.removeEventListener("visibilitychange", silence);
      window.removeEventListener("sri:music", player);
      window.removeEventListener("pagehide", leave);
      close();
    };
  }, [close]);

  async function toggle() {
    if (radio.current) {
      close();
      setStatus("off");
      return;
    }
    let context;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      context = new AudioContext({ latencyHint: "interactive" });
      const output = context.createGain();
      const current = new InteractionSounds(context, output);
      radio.current = current;
      const prefs = savedSensoryPreferences();
      // Explicitly enabling just the radio can audition it even if the
      // waterfront mix has a zero fader. Never write that override back.
      current.level =
        (prefs.volume || sensoryDefaults.volume) *
        (prefs.effectsLevel || sensoryDefaults.effectsLevel);
      output.gain.value = music.current ? 0 : current.level;
      output.connect(context.destination);
      setStatus("starting");
      const ready = await tryAudioAutoplay(context, 1500, false);
      if (radio.current !== current) return;
      if (!ready) throw new Error("Sound needs another tap.");
      setStatus("on");
      cue("confirm");
    } catch {
      if (radio.current) close();
      else context?.close().catch(() => {});
      setStatus("error");
    }
  }

  return {
    enabled: status === "on" || status === "starting",
    status,
    cue,
    toggle,
  };
}
