import { useState } from "react";
import { mixChoices } from "../../lib/tide-sound.mjs";
import UiIcon from "./UiIcon";
import s from "./TideMixer.module.css";

const channels = [
  ["volume", "Master volume"],
  ["musicLevel", "Music", "music"],
  ["environmentLevel", "Ambience"],
  ["effectsLevel", "Interactions", "effects"],
];
function level(p, id, gate) {
  return gate && !p[gate] ? 0 : p[id];
}

export default function TideMixer({
  scene,
  audio,
  paused,
  setPaused,
  children,
}) {
  const [view, setView] = useState(false);
  const p = audio.preferences;
  const score = p.music && p.musicLevel > 0;
  const playing = audio.enabled && !paused;
  const preview =
    playing && p.environmentLevel > 0 && p.volume > 0 && !audio.foreground;
  const muted =
    !p.volume ||
    !(score || p.environmentLevel || (p.effects && p.effectsLevel));
  const status = audio.error
    ? "Sound unavailable · Tap to retry"
    : paused
      ? "World paused"
      : audio.foreground
        ? "Player in focus"
        : muted
          ? "Mix muted"
          : score
            ? audio.place.label
            : "Music off";
  function toggle() {
    if (paused) setPaused(false);
    if (!paused || !audio.enabled) audio.toggle();
  }
  return (
    <div className={s.mixer} data-scene={scene.id}>
      <nav aria-label="Settings" data-view={view}>
        <button aria-pressed={!view} onClick={() => setView(false)}>
          <UiIcon name="sound" size={18} />
          Sound
        </button>
        <button aria-pressed={view} onClick={() => setView(true)}>
          <UiIcon name="sliders" />
          View &amp; weather
        </button>
      </nav>
      {view ? (
        children
      ) : (
        <>
          <section className={s.record} data-quiet>
            <div>
              <small role="status">{status}</small>
              <h3>{scene.title}</h3>
              {preview ? (
                <button
                  className={s.sample}
                  onClick={() =>
                    audio.cue("audition", { texture: scene.texture })
                  }
                  aria-label={"Play sample · " + scene.detail}
                >
                  <UiIcon name="play" size={14} />
                  {scene.detail}
                </button>
              ) : (
                <span>
                  {p.environmentLevel ? scene.detail : "Ambience off"}
                </span>
              )}
            </div>
            <button
              className={s.turn}
              aria-pressed={playing}
              onClick={toggle}
              title={playing ? "Mute this world" : "Listen to this world"}
            >
              <UiIcon name={playing ? "muted" : "sound"} size={21} />
              {playing ? "Mute" : paused ? "Resume" : "Listen"}
            </button>
          </section>
          <div role="group" aria-label="Mix presets" className={s.options}>
            {mixChoices.map(({ name, ...levels }) => (
              <button
                key={name}
                aria-pressed={channels
                  .slice(1)
                  .every(([id, , gate]) => level(p, id, gate) === levels[id])}
                onClick={() =>
                  audio.setPreference({ ...levels, music: true, effects: true })
                }
              >
                {name}
              </button>
            ))}
          </div>
          {audio.touchAvailable && (
            <button
              className={s.haptic}
              data-quiet
              aria-label="Walking & tap feedback"
              disabled={audio.reducedMotion}
              aria-pressed={p.haptics && !audio.reducedMotion}
              onClick={() => audio.setPreference("haptics", !p.haptics)}
            >
              Walking &amp; tap feedback
              <span>
                {audio.reducedMotion
                  ? "Reduced motion"
                  : p.haptics
                    ? "On"
                    : "Off"}
                <i aria-hidden="true" />
              </span>
            </button>
          )}
          <div className={s.faders}>
            {channels.map(([id, title, gate]) => {
              const value = Math.round(level(p, id, gate) * 100);
              return (
                <label key={id}>
                  {title}
                  <input
                    type="range"
                    aria-label={title}
                    min="0"
                    max="100"
                    value={value}
                    aria-valuetext={value + "%"}
                    onChange={(e) => {
                      const next = Number(e.target.value) / 100;
                      audio.setPreference({
                        [id]: next,
                        ...(gate && next > 0 ? { [gate]: true } : {}),
                      });
                    }}
                  />
                  <output>{value}%</output>
                </label>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
