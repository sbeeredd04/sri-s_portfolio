import { useLayoutEffect, useRef, useId, useEffect } from "react";
import { claimMedia, releaseMedia } from "../../lib/media-focus.mjs";
import { showClips } from "../../json/show-clips.mjs";
import { quarterScreens } from "../../lib/tide-quarters.mjs";
import { globalPoint, survey } from "../../lib/tide-survey.mjs";
import { gardens } from "../../lib/tide-gardens.mjs";
import s from "./TideExhibit.module.css";

const {
  center: [x, y, z],
  width,
  height,
} = quarterScreens.cinema;
const screen = [
  [-1, 1],
  [1, 1],
  [1, -1],
  [-1, -1],
].map(([u, v]) =>
  globalPoint(survey["after-hours"], [
    x + (u * width) / 2,
    y + (v * height) / 2,
    z + 0.012,
  ]),
);
const [cx, cy, cz] = gardens.foundry.stops[0].target;
const lamps = [-1, 0, 1].map((k) =>
  globalPoint(survey.foundry, [
    cx + k * 1.73,
    cy + 0.04,
    cz + 0.144 + Math.sin(k > 0 ? 6.2 : k === 0 ? 5.1 : 0) * 0.237,
  ]),
);
const clamp = (val, min, max) => Math.max(min, Math.min(val, max));

// Project just the four corners of the physical display. The browser hosts
// YouTube's own accessible controls, with no remote frames read into WebGL.
export default function TideExhibit({ ctl, name, item, select, setScreening }) {
  const root = useRef(null),
    id = useId(),
    cinema = name === "cinema";
  useEffect(() => {
    if (!cinema) return;
    claimMedia(id);
    const yieldMedia = (e) => {
      if (e.detail !== id) setScreening(false);
    };
    window.addEventListener("sri:media-owner", yieldMedia);
    return () => {
      window.removeEventListener("sri:media-owner", yieldMedia);
      releaseMedia(id);
    };
  }, [cinema, id, setScreening]);
  useLayoutEffect(() => {
    const layer = root.current;
    // Cache the DOM dimensions and vectors. Camera updates do not force a
    // layout read or allocate new projection data every frame.
    const anchors = cinema ? screen : lamps;
    const points = anchors.map(() => [0, 0, false]);
    let vertex,
      w = layer.clientWidth,
      h = layer.clientHeight,
      resized = true;
    const resize = new ResizeObserver(([entry]) => {
      w = entry.contentRect.width;
      h = entry.contentRect.height;
      resized = true;
    });
    resize.observe(layer);
    ctl.projectExhibit = (camera, place, stop, mode) => {
      if (mode !== "desk" || stop?.id !== name || !w || !h) return;
      vertex ??= camera.position.clone();
      let changed = resized;
      resized = false;
      for (let i = 0; i < anchors.length; i++) {
        vertex.fromArray(anchors[i]).project(camera);
        const x = Math.round((vertex.x + 1) * w * 0.5),
          y = Math.round((1 - vertex.y) * h * 0.5),
          behind = vertex.z > 1;
        const point = points[i];
        if (x === point[0] && y === point[1] && behind === point[2]) continue;
        changed = true;
        point[0] = x;
        point[1] = y;
        point[2] = behind;
      }
      if (!changed) return;
      if (cinema) {
        const frame = layer.firstChild;
        const [lt, rt, rb, lb] = points;
        // Centre the projection on the lens axis. Allow a larger player on
        // compact screens so the transport and caption controls stay usable.
        const left = w > 760 ? Math.min(306, w * 0.32) : 6;
        const maxWidth = Math.min(
          w - left - 6,
          Math.max(356, ((h - 150) * 16) / 9),
        );
        const width = clamp(
          Math.max(rt[0] - lt[0], rb[0] - lb[0]) + 2,
          Math.min(356, maxWidth),
          maxWidth,
        );
        const height = Math.max(200, (width * 9) / 16);
        const x = clamp(
          (lt[0] + rt[0] + lb[0] + rb[0]) / 4 - width / 2,
          left,
          w - width - 6,
        );
        const y = clamp(
          (lt[1] + rt[1] + lb[1] + rb[1]) / 4 - height / 2,
          Math.min(h * 0.21, 146),
          h - height - 67,
        );
        Object.assign(frame.style, {
          left: x + "px",
          top: y + "px",
          width: width + "px",
          height: height + "px",
        });
      } else {
        const limit = w > 760 ? Math.min(299, w * 0.32) : 0;
        points.forEach(([x, y, behind], i) => {
          const button = layer.children[i],
            half = Math.min(54, w * 0.15),
            zone = (w - limit) / 3;
          button.style.left =
            clamp(x, limit + zone * i + half, limit + zone * (i + 1) - half) +
            "px";
          button.style.top =
            clamp(
              y + (i === 1 ? -71 : 58),
              Math.min(159, h * 0.31),
              h * (w <= 760 ? 0.53 : 0.78),
            ) + "px";
          button.hidden = behind;
        });
      }
      layer.style.visibility = "visible";
    };
    return () => {
      resize.disconnect();
      delete ctl.projectExhibit;
    };
  }, [ctl, name, cinema]);
  const clip = showClips[item];
  return (
    <div ref={root} className={s.layer} data-quiet>
      {cinema ? (
        <iframe
          title={clip.title}
          src={`https://www.youtube-nocookie.com/embed/${clip.video}?rel=0&playsinline=1&autoplay=1`}
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          referrerPolicy="strict-origin-when-cross-origin"
          allowFullScreen
        />
      ) : (
        ["Context", "Tools", "Review"].map((label, i) => (
          <button
            key={label}
            aria-pressed={item === i}
            onClick={() => select(i)}
          >
            <span>0{i + 1}</span>
            {label}
          </button>
        ))
      )}
    </div>
  );
}
