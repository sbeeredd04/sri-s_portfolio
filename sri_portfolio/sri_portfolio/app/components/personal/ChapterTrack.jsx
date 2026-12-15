"use client";

import { useEffect, useId, useRef, useState } from "react";
import { claimMedia, releaseMedia } from "../../lib/media-focus.mjs";
import s from "./ChapterTrack.module.css";

// v4.mp3 decoded to mono at 8 kHz. Each bar is 2 seconds of RMS energy,
// normalized to the loudest passage and raised to 1.6 for visual contrast.
const bars = [
  2, 2, 3, 3, 10, 10, 14, 11, 12, 11, 14, 11, 12, 12, 11, 11, 11, 12, 11, 14,
  10, 11, 10, 10, 12, 10, 9, 8, 9, 6, 7, 6, 7, 6, 7, 6, 7, 6, 7, 6, 7, 4, 5, 4,
  4, 5, 6, 6, 7, 6, 7, 6, 7, 8, 8, 8, 8, 8, 8, 8, 8, 12, 8, 7, 7, 7, 7, 7, 7, 7,
  7, 4, 4, 5, 5, 2,
];
const wave = bars.map((r, i) => `M${i * 4 + 2} ${15 - r}v${2 * r}`).join("");
const clock = (t) =>
  `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;

export default function ChapterTrack({ active }) {
  const id = useId();
  const audio = useRef(null);
  const [playing, setPlaying] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [length, setLength] = useState(0);
  const [failed, setFailed] = useState(false);
  const progress = length ? Math.min(1, elapsed / length) : 0;

  useEffect(() => {
    const player = audio.current;
    if (!active) return;
    const pause = () => player.pause();
    const hide = () => document.hidden && pause();
    const yieldTo = (event) => event.detail !== id && pause();
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("pagehide", pause);
    window.addEventListener("sri:media-owner", yieldTo);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("pagehide", pause);
      window.removeEventListener("sri:media-owner", yieldTo);
      pause();
      releaseMedia(id);
    };
  }, [active, id]);

  function stop() {
    setPlaying(false);
    releaseMedia(id);
  }

  function unavailable() {
    stop();
    setFailed(true);
  }

  function toggle() {
    const player = audio.current;
    if (!player.paused) return player.pause();
    player.play().catch((error) => {
      // Leaving the chapter can cancel a pending play request.
      if (error.name !== "AbortError") unavailable();
    });
  }

  return (
    <div className={s.track} data-audio-control="" data-quiet="">
      <audio
        ref={audio}
        src="/music/v4.mp3"
        preload="none"
        onPlay={({ currentTarget }) => {
          if (!active || document.hidden || currentTarget.paused)
            return currentTarget.pause();
          claimMedia(id);
          setPlaying(true);
        }}
        onPause={stop}
        onEnded={stop}
        onError={unavailable}
        onDurationChange={({ currentTarget }) => {
          if (Number.isFinite(currentTarget.duration))
            setLength(currentTarget.duration);
        }}
        onTimeUpdate={({ currentTarget }) =>
          setElapsed(currentTarget.currentTime)
        }
      />
      {failed ? (
        <span role="status">
          Can’t play v4. <a href="/rooms/music">Open the music room</a>
        </span>
      ) : (
        <>
          <button
            type="button"
            className={s.play}
            aria-label={playing ? "Pause v4 by Sri" : "Play v4 by Sri"}
            disabled={!active}
            onClick={toggle}
          >
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20">
              <path
                fill="currentColor"
                d={playing ? "M5 4h3v12H5zm7 0h3v12h-3z" : "M6 3v14l11-7Z"}
              />
            </svg>
          </button>
          <strong>v4</strong>
          <div className={s.wave}>
            <svg
              aria-hidden="true"
              viewBox={`0 0 ${4 * bars.length} 30`}
              preserveAspectRatio="none"
            >
              <defs>
                <linearGradient id={id}>
                  <stop offset={progress} stopColor="currentColor" />
                  <stop
                    offset={progress}
                    stopColor="currentColor"
                    stopOpacity=".38"
                  />
                </linearGradient>
              </defs>
              <path
                d={wave}
                stroke={`url(#${id})`}
                strokeWidth="2.1"
                strokeLinecap="round"
              />
            </svg>
            <input
              type="range"
              aria-label="Seek in v4"
              aria-valuetext={`${clock(elapsed)} of ${clock(length)}`}
              min="0"
              max={length || 1}
              step="0.1"
              value={elapsed}
              disabled={!active || !length}
              onChange={(event) => {
                const time = Number(event.target.value);
                audio.current.currentTime = time;
                setElapsed(time);
              }}
            />
          </div>
          <span>{clock(elapsed)}</span>
        </>
      )}
    </div>
  );
}
