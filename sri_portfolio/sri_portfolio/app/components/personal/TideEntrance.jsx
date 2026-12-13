"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { entranceChapters } from "../../lib/entrance-motion.mjs";
import {
  advanceTitles,
  introBeat,
  introLength,
  openingFrame,
} from "../../lib/tide-arrival.mjs";
import PersonalSignature from "./PersonalSignature";
import TidePrint from "./TidePrint";
import UiIcon from "./UiIcon";
import s from "./TideEntrance.module.css";

const beats = entranceChapters.filter(({ id }) => id !== "wander");
const marks = {
  home: "M6 14 16 6l10 8v12H6Zm7 12V16h6v10",
  build: "M6 10l7 6-7 6m10-1h10",
  play: "M16 5a11 11 0 1 1 0 22a11 11 0 1 1 0-22M16 14a2 2 0 1 1 0 4a2 2 0 1 1 0-4M8 16a8 8 0 0 1 6-8",
  write: "M6 26l2-7L22 5l5 5-14 14ZM18 9l5 5M16 26h11",
};

// The route follows the bridge cable below it. Its four lamps land on the
// four title beats before the span folds into the dot of the signature.
const crossing = "M8 20Q47 19 84 7Q122 30 160 7Q197 19 236 20";
function Crossing() {
  return (
    <svg
      className={s.crossing}
      viewBox="0 0 244 28"
      fill="none"
      strokeLinecap="round"
    >
      <path d={crossing} stroke="#ffe6bc" strokeDasharray="1 4" opacity=".52" />
      <path className={s.thread} d={crossing} pathLength="1" stroke="#ffda9f" />
      <path
        className={s.traveller}
        d={crossing}
        pathLength="1"
        stroke="#fff8dc"
        strokeWidth="3.4"
      />
      {beats.map(({ id }, index) => (
        <g
          key={id}
          transform={
            "translate(" +
            (8 + 76 * index) +
            " " +
            (index === 0 || index === 3 ? 20 : 7) +
            ")"
          }
          style={{ "--step": index }}
        >
          <circle r="1.8" fill="#ffebca" opacity=".75" />
          <path
            className={s.flare}
            d="M0-8Q.6-.8 7 0Q.6.8 0 8Q-.6.8-7 0Q-.6-.8 0-8Z"
            fill="#fff7d7"
          />
        </g>
      ))}
    </svg>
  );
}

function Titles() {
  return (
    <div className={s.type} aria-hidden="true">
      {beats.map(({ id, word }, index) => (
        <b key={id} data-chapter={id} style={{ "--step": index }}>
          <svg
            viewBox="0 0 32 32"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d={marks[id]} pathLength="1" />
          </svg>
          {word}
        </b>
      ))}
      <Crossing />
      <div className={s.signature}>
        <PersonalSignature />
        <span>Sri Ujjwal Reddy</span>
      </div>
    </div>
  );
}

export default function TideEntrance({
  ready,
  explore,
  ctl,
  arrival,
  enter,
  viewport,
  onTitles,
  reduced,
}) {
  const dialog = useRef(null),
    plate = useRef(null),
    light = useRef(null),
    words = useRef(null);
  const [playing, setPlaying] = useState(false);
  const [complete, setComplete] = useState(false);
  const [skip, setSkip] = useState(false);
  const [take, setTake] = useState(0);
  const finished = complete || skip || reduced;
  const entering = arrival === "entering";
  const choose = explore && finished && ready;
  const primary = useRef(null);
  const jump = useRef(null);
  useLayoutEffect(() => {
    const node = dialog.current;
    node.showModal();
    const resume = () => setPlaying(!document.hidden);
    resume();
    document.addEventListener("visibilitychange", resume);
    return () => {
      document.removeEventListener("visibilitychange", resume);
      node.close();
    };
  }, []);
  // CSS supplies the keyframes. A single visible frame clock keeps the
  // lettering, bridge and signature in step, even across decode stalls.
  useLayoutEffect(() => {
    if (finished) {
      onTitles(true);
      return;
    }
    const tracks = plate.current.getAnimations({ subtree: true });
    if (!tracks.length) {
      setComplete(true);
      return;
    }
    for (const track of tracks) {
      track.pause();
      track.currentTime = 0;
    }
    let elapsed = 0,
      previous,
      frame;
    const run = (now) => {
      if (document.hidden) {
        previous = undefined;
        return;
      }
      elapsed = advanceTitles(elapsed, now - (previous ?? now));
      previous = now;
      for (const track of tracks) track.currentTime = elapsed;
      if (elapsed === introLength) setComplete(true);
      else frame = requestAnimationFrame(run);
    };
    const resume = () => {
      cancelAnimationFrame(frame);
      previous = undefined;
      if (!document.hidden) frame = requestAnimationFrame(run);
    };
    resume();
    document.addEventListener("visibilitychange", resume);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("visibilitychange", resume);
    };
  }, [take, finished, onTitles]);
  useEffect(() => {
    if (
      !explore &&
      playing &&
      !entering &&
      finished &&
      (ready || skip || reduced)
    )
      enter(false, skip || reduced);
  }, [explore, playing, entering, finished, ready, enter, skip, reduced]);
  useLayoutEffect(() => {
    if (!entering) return;
    const paper = plate.current,
      orb = light.current,
      letters = words.current;
    // Scroll's live viewport sits beside (or above) the text. Follow that
    // viewport as the iris opens, without measuring the layout each frame.
    const scene = explore ? null : viewport.current;
    const view = scene?.getBoundingClientRect();
    const dx = view ? view.left + view.width / 2 - window.innerWidth * 0.5 : 0;
    const dy = view
      ? view.top + view.height / 2 - window.innerHeight * 0.52
      : 0;
    const paint = (progress) => {
      const f = openingFrame(progress);
      if (scene && f.radius < 0.29) {
        // Start on the desk even in the stacked portrait layout. Move
        // the live view back to its slot before the iris reaches its edge.
        const t = Math.min(1, f.radius / 0.28);
        const offset = 1 - t * t * (3 - 2 * t);
        scene.style.translate = -dx * offset + "px " + -dy * offset + "px";
      } else if (scene?.style.translate)
        scene.style.removeProperty("translate");
      if (f.done) {
        paper.style.display = "none";
        return;
      }
      // The full stop falls from the signature onto the sun. One aperture
      // then opens directly onto the frame the renderer is drawing now.
      letters.style.opacity = f.fade;
      letters.style.transform = "translateY(" + -18 * (1 - f.fade) + "px)";
      orb.style.transform =
        "translate(-50%, -50%) translate(" +
        (1 - Math.pow(f.drop, 0.65)) * 0.682 +
        "em, calc(" +
        (1 - f.drop) * -29 +
        "dvh + " +
        (1 - f.drop) * 0.227 +
        "em)) scale(" +
        (1 + f.flare * 7) +
        ")";
      orb.style.opacity = f.radius > 0.024 ? 0 : 1;
      paper.firstElementChild.style.transform =
        "scale(" + (1 + f.approach * 0.96) + ")";
      if (f.radius > 0) {
        const radius = f.radius * 100;
        const center = "radial-gradient(circle at 50% 52%,";
        paper.style.maskImage =
          center +
          "transparent " +
          radius +
          "vmax,black " +
          (radius + 0.23) +
          "vmax)";
        paper.lastElementChild.style.background =
          center +
          "#ffdea7 " +
          radius +
          "vmax,#ffbb75 " +
          (radius + 0.42) +
          "vmax,transparent " +
          (radius + 3) +
          "vmax)";
      }
    };
    ctl.paintArrival = paint;
    paint(ctl.arrivalProgress);
    return () => {
      ctl.paintArrival = null;
      scene?.style.removeProperty("translate");
    };
  }, [entering, ctl, explore, viewport]);
  useLayoutEffect(() => {
    if (
      entering ||
      (dialog.current?.contains(document.activeElement) &&
        document.activeElement?.matches("a"))
    )
      return;
    // Keep the keyboard on the primary action, never on the new Replay
    // button that replaces Skip. Preserve a visitor's focus on reading.
    const target = (choose ? primary : jump).current || dialog.current;
    target.focus({ preventScroll: true });
  }, [choose, finished, entering, take]);
  function skipStep(event) {
    event.preventDefault();
    if (event.repeat) return;
    if (entering) ctl.finishArrival();
    else if (!finished || !explore) setSkip(true);
    else if (choose) enter(false, reduced);
  }
  const playAgain = () => {
    setTake((i) => i + 1);
    setComplete(false);
    setSkip(false);
  };
  return (
    <dialog
      ref={dialog}
      className={s.cover}
      aria-label={
        explore ? "Enter the waterfront" : "Sri Ujjwal Reddy’s portfolio"
      }
      data-audio-control=""
      data-quiet=""
      onKeyDownCapture={(e) => {
        e.currentTarget.dataset.focus = "keys";
        // Intercept the key before the browser dismisses the dialog.
        // A native cancel request can be non-cancelable on a repeat.
        if (e.key === "Escape") skipStep(e);
      }}
      onPointerDownCapture={(e) => {
        delete e.currentTarget.dataset.focus;
      }}
      data-playing={playing}
      data-still={finished}
      data-entering={entering}
      style={{ "--beat": introBeat + "ms", "--duration": introLength + "ms" }}
      onCancel={skipStep}
      onClose={() => {
        // Keep native back/dismiss gestures on the current step, too.
        const node = dialog.current;
        if (node?.isConnected && !node.open) node.showModal();
      }}
    >
      <div className={s.plate} ref={plate}>
        <TidePrint key={"view" + take} />
        <div ref={words} className={s.copy} inert={entering}>
          <Titles key={take} />
          {choose && (
            <div
              className={s.options}
              role="group"
              aria-label="Choose how to enter"
            >
              <button
                type="button"
                ref={primary}
                onClick={() => enter(true, reduced)}
              >
                <UiIcon name="sound" size={21} />
                Enter with sound
              </button>
              <button
                type="button"
                title="Enter silently · Esc"
                onClick={() => enter(false, reduced)}
              >
                <UiIcon name="muted" size={21} />
                Enter silently
              </button>
            </div>
          )}
          <div className={s.foot}>
            {!finished || (!explore && !ready) ? (
              <button
                key="skip"
                ref={jump}
                type="button"
                onClick={() => setSkip(true)}
              >
                Skip intro <UiIcon name="arrowRight" size={16} />
              </button>
            ) : explore && !reduced ? (
              <button key="replay" type="button" onClick={playAgain}>
                <UiIcon name="replay" size={16} />
                Replay intro
              </button>
            ) : (
              <span />
            )}
            <nav aria-label="Go directly to">
              <a href="/rooms/work">Work</a>
              <a href="/resume">Résumé</a>
              <a href="/story">
                <span>Read the </span>story <UiIcon size={16} />
              </a>
            </nav>
          </div>
          {!ready && (
            <div role="status" className={s.loading}>
              Bringing the bay into view
            </div>
          )}
        </div>
        <i ref={light} className={s.period} aria-hidden="true" />
        <i className={s.rim} aria-hidden="true" />
      </div>
    </dialog>
  );
}
