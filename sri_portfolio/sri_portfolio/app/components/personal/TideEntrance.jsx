"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { entryPhase, introLength } from "../../lib/tide-arrival.mjs";
import PersonalSignature from "./PersonalSignature";
import TidePrint from "./TidePrint";
import ArrivalSignal from "./ArrivalSignal";
import UiIcon from "./UiIcon";
import s from "./TideEntrance.module.css";

export default function TideEntrance({
  ready,
  explore,
  ctl,
  arrival,
  enter,
  reduced,
  destination,
}) {
  const dialog = useRef(null);
  const primary = useRef(null);
  const jump = useRef(null);
  const [complete, setComplete] = useState(false);
  const [skipped, setSkipped] = useState(false);
  const [take, setTake] = useState(0);
  const entering = arrival === "entering";
  const instant = skipped || reduced;
  const phase =
    arrival === "direct"
      ? "load"
      : entryPhase({ ready, explore, complete, instant });
  const choose = phase === "choose";
  const canSkip =
    phase === "sign" || (phase === "load" && !instant && arrival !== "direct");

  useLayoutEffect(() => {
    const node = dialog.current;
    node.showModal();
    return () => node.close();
  }, []);

  useEffect(() => {
    if (phase !== "sign") return;
    const timer = setTimeout(() => setComplete(true), introLength);
    return () => clearTimeout(timer);
  }, [phase, take]);

  useEffect(() => {
    if (phase === "read" && !entering) enter(false, instant);
  }, [phase, entering, enter, instant]);

  useLayoutEffect(() => {
    if (!entering) return;
    // The same clock as the camera, even if a slow frame interrupts the fade.
    const paint = (progress) => {
      const t = Math.min(1, progress * (explore ? 1.5 : 1));
      dialog.current.style.opacity = 1 - t * t * (3 - 2 * t);
    };
    ctl.paintArrival = paint;
    paint(ctl.arrivalProgress);
    return () => {
      ctl.paintArrival = null;
    };
  }, [entering, ctl, explore]);

  useLayoutEffect(() => {
    if (
      entering ||
      (dialog.current.contains(document.activeElement) &&
        document.activeElement.matches("a"))
    )
      return;
    const target = (choose ? primary : jump).current || dialog.current;
    target.focus({ preventScroll: true });
  }, [choose, canSkip, entering, take]);

  function skipStep(event) {
    event.preventDefault();
    if (event.repeat) return;
    if (entering) ctl.finishArrival();
    else if (canSkip && !explore) enter(false, true);
    else if (canSkip) setSkipped(true);
  }

  return (
    <dialog
      ref={dialog}
      className={s.cover}
      aria-label={
        explore ? "Explore Sri’s portfolio" : "Sri Ujjwal Reddy’s portfolio"
      }
      data-audio-control=""
      data-quiet=""
      onKeyDownCapture={(event) => {
        event.currentTarget.dataset.focus = "keys";
        if (event.key === "Escape") skipStep(event);
        if (event.repeat && (event.key === "Enter" || event.key === " "))
          event.preventDefault();
      }}
      onPointerDownCapture={(event) => {
        delete event.currentTarget.dataset.focus;
      }}
      onClick={entering ? skipStep : undefined}
      data-sign={phase === "sign"}
      data-busy={!ready}
      style={{ "--duration": introLength + "ms" }}
      onCancel={skipStep}
      onClose={() => {
        const node = dialog.current;
        if (node?.isConnected && !node.open) node.showModal();
      }}
    >
      <TidePrint />
      <div className={s.copy} inert={entering}>
        <div className={s.signature} key={take}>
          <PersonalSignature draw />
          <span>Sri Ujjwal Reddy</span>
        </div>
        {choose ? (
          <div
            className={s.options}
            role="group"
            aria-label="Choose how to enter"
          >
            <button
              type="button"
              ref={primary}
              onClick={() => enter(true, instant)}
            >
              <UiIcon name="sound" size={20} />
              Enter with sound
            </button>
            <button type="button" onClick={() => enter(false, instant)}>
              <UiIcon name="muted" size={20} />
              Enter silently
            </button>
          </div>
        ) : (
          <div className={s.loading}>
            {!ready && <ArrivalSignal>Loading {destination}</ArrivalSignal>}
          </div>
        )}
        <div className={s.foot}>
          {canSkip ? (
            <button
              className={s.skip}
              key="skip"
              ref={jump}
              type="button"
              onClick={skipStep}
            >
              Skip intro <UiIcon name="arrowRight" size={16} />
            </button>
          ) : choose && !reduced ? (
            <button
              key="replay"
              type="button"
              onClick={() => {
                setTake((i) => i + 1);
                setComplete(false);
                setSkipped(false);
              }}
            >
              <UiIcon name="replay" size={16} /> Replay intro
            </button>
          ) : (
            <span />
          )}
          <nav aria-label="Go directly to">
            <a href="/rooms/work">Work</a>
            <a href="/resume">Résumé</a>
            <a href="/story">
              My story <UiIcon size={15} />
            </a>
          </nav>
        </div>
      </div>
    </dialog>
  );
}
