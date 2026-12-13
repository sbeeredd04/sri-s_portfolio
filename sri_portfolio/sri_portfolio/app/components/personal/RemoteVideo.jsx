"use client";
import UiIcon from "./UiIcon";
import { useEffect, useId, useRef, useState } from "react";
import { claimMedia, releaseMedia } from "../../lib/media-focus.mjs";

export default function RemoteVideo({
  video,
  title,
  label = "Watch the clip",
  source,
}) {
  const id = useId();
  const launch = useRef(null);
  const player = useRef(null);
  const pauseIfHidden = () => {
    if (document.hidden)
      player.current?.contentWindow?.postMessage(
        JSON.stringify({ event: "command", func: "pauseVideo", args: [] }),
        "https://www.youtube-nocookie.com",
      );
  };
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    if (!loaded) return;
    claimMedia(id);
    const yieldToPlayer = (event) => {
      if (event.detail !== id) setLoaded(false);
    };
    document.addEventListener("visibilitychange", pauseIfHidden);
    window.addEventListener("sri:media-owner", yieldToPlayer);
    return () => {
      document.removeEventListener("visibilitychange", pauseIfHidden);
      window.removeEventListener("sri:media-owner", yieldToPlayer);
      releaseMedia(id);
    };
  }, [loaded, id]);
  return (
    <div className="remote-video" data-quiet>
      {loaded ? (
        <>
          <div className="demo-player">
            <iframe
              ref={player}
              onLoad={pauseIfHidden}
              src={`https://www.youtube-nocookie.com/embed/${video}?rel=0&playsinline=1&autoplay=1&enablejsapi=1&origin=${encodeURIComponent(window.location.origin)}`}
              title={title}
              allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
              referrerPolicy="strict-origin-when-cross-origin"
              allowFullScreen
            />
          </div>
          <button
            className="demo-stop"
            onClick={() => {
              setLoaded(false);
              requestAnimationFrame(() => launch.current?.focus());
            }}
          >
            Close video
          </button>
        </>
      ) : (
        <button
          ref={launch}
          className="demo-play"
          onClick={() => setLoaded(true)}
        >
          <span aria-hidden="true">▶</span> {label}
        </button>
      )}
      <a
        href={`https://www.youtube.com/watch?v=${video}`}
        target="_blank"
        rel="noreferrer"
      >
        {source ? `${source} · Watch on YouTube` : "Open on YouTube"} <UiIcon />
      </a>
      <p className="video-footnote">
        {loaded
          ? "Not playing here? Open the original above."
          : "Loads YouTube when you choose to watch."}
      </p>
    </div>
  );
}
