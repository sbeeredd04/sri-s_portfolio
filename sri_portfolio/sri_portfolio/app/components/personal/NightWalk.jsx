"use client";
import { Component, useLayoutEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { screens, destinations } from "../../lib/night-line.mjs";
import styles from "./NightWalk.module.css";
import s from "./NightStation.module.css";

const LineScene = dynamic(() => import("./LineScene"), { ssr: false });
export class GraphicsBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error) {
    console.error(error);
    this.props.fail();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}
export function releaseStick(stick, event) {
  const { pad, pointer } = stick.current;
  if (event && pointer !== event.pointerId) return;
  stick.current = { x: 0, d: 0, sprint: 0 };
  if (!pad) return;
  pad.style.removeProperty("--jx");
  pad.style.removeProperty("--jy");
  pad.style.removeProperty("--sprint");
  if (pad.hasPointerCapture(pointer)) pad.releasePointerCapture(pointer);
}

export function Joystick({ stick, disabled, sprint = false }) {
  useLayoutEffect(() => {
    if (disabled) releaseStick(stick);
    return () => releaseStick(stick);
  }, [stick, disabled, sprint]);
  const move = (e) => {
    if (disabled || e.pointerId !== stick.current.pointer) return;
    const pad = e.currentTarget,
      box = pad.getBoundingClientRect();
    const x = e.clientX - (box.x + box.width / 2);
    const y = e.clientY - (box.y + box.height / 2);
    const length = Math.hypot(x, y);
    const travel = box.width * 0.29;
    const norm = length < 4 ? 0 : 1 / Math.max(travel, length);
    pad.style.setProperty("--jx", x * norm * travel + "px");
    pad.style.setProperty("--jy", y * norm * travel + "px");
    stick.current.x = x * norm;
    stick.current.d = -y * norm;
    if (sprint) {
      // Keep direction normalized while extra thumb travel controls pace.
      const run = Math.min(1, Math.max(0, (length / box.width - 0.4) / 0.28));
      stick.current.sprint = run;
      pad.style.setProperty("--sprint", String(run));
    }
  };
  const release = (e) => releaseStick(stick, e);
  return (
    <button
      className={sprint ? styles.stick + " " + styles.runner : styles.stick}
      aria-label="Drag to walk"
      aria-description={sprint ? "Hold beyond the ring to run." : undefined}
      type="button"
      disabled={disabled}
      onPointerDown={(e) => {
        if (disabled || stick.current.pad || e.button !== 0) return;
        const pad = e.currentTarget;
        pad.setPointerCapture(e.pointerId);
        stick.current = { pad, pointer: e.pointerId, x: 0, d: 0, sprint: 0 };
        move(e);
      }}
      onPointerMove={move}
      onPointerUp={release}
      onPointerCancel={release}
      onLostPointerCapture={release}
    >
      {sprint && (
        <svg aria-hidden="true" viewBox="0 0 20 16">
          <path d="m3 8 7-5 7 5M3 14l7-5 7 5" />
        </svg>
      )}
      <span />
    </button>
  );
}

const keys = new Set([
  "a",
  "w",
  "s",
  "d",
  "shift",
  "arrowup",
  "arrowdown",
  "arrowleft",
  "arrowright",
]);
export default function NightWalk(props) {
  const { view, open, visit, active, paused, startKey, onExit } = props;
  const [status, setStatus] = useState("loading"),
    [near, setNear] = useState(null);
  const [riding, setRiding] = useState(false),
    [desk, setDesk] = useState(true);
  const [ctl] = useState(() => ({
    held: new Set(),
    taps: new Map(),
    atDesk: true,
    strikes: 0,
    struckAt: -Infinity,
  }));
  const anchors = useRef({}),
    stick = useRef({ x: 0, d: 0 }),
    drag = useRef(null);
  const walking = view === "walk",
    studio = view === "studio",
    enabled = active && !paused;
  useLayoutEffect(() => {
    Object.assign(ctl, {
      visit,
      open,
      ring: () => {
        const now = performance.now();
        if (now - ctl.struckAt < 750 || !enabled || view !== "bell") return;
        ctl.struckAt = now;
        ctl.strikes++;
        props.onBell();
      },
      ride: (value) => {
        setRiding(value);
        props.onTram(value);
      },
      prompt: setNear,
      desk: (value) => {
        ctl.atDesk = value;
        setDesk(value);
        props.onDesk(value);
      },
      fail: () => {
        ctl.ready = false;
        setStatus("failed");
      },
      done: () => {
        ctl.ready = true;
        setStatus("ready");
      },
      clear: () => {
        ctl.held.clear();
        ctl.taps.clear();
        drag.current = null;
        releaseStick(stick);
      },
    });
  });
  useLayoutEffect(() => {
    if (!enabled || (!walking && !studio)) ctl.clear();
    if (enabled && walking && startKey && keys.has(startKey)) {
      ctl.held.add(startKey);
      ctl.taps.set(startKey, 0.17);
    }
    return () => ctl.clear();
  }, [view, ctl, startKey]);
  useLayoutEffect(() => {
    if (!enabled) {
      ctl.clear();
      ctl.cancelTravel?.();
    }
    const press = (e) => {
      if (
        !active ||
        !(walking || studio) ||
        e.defaultPrevented ||
        e.metaKey ||
        e.ctrlKey ||
        e.altKey ||
        e.isComposing ||
        e.target?.closest?.(
          "dialog,input,select,textarea,[contenteditable=true]",
        )
      )
        return;
      const k = e.key.toLowerCase();
      if (k === "escape" && walking && !e.repeat) {
        e.preventDefault();
        if (riding) ctl.action?.("ride");
        else onExit();
        return;
      }
      if (!enabled || riding) return;
      if (
        (k === "e" || (k === "enter" && !e.target?.closest?.("button,a"))) &&
        !e.repeat &&
        ctl.near
      ) {
        e.preventDefault();
        ctl.action?.(ctl.near);
        return;
      }
      if (!keys.has(k)) return;
      if (k !== "shift") e.preventDefault();
      if (!e.repeat) {
        ctl.held.add(k);
        ctl.taps.set(k, 0.13);
        if (e.shiftKey) ctl.held.add("shift");
      }
    };
    const release = (e) => ctl.held.delete(e.key.toLowerCase());
    const clear = () => {
      ctl.clear();
      ctl.cancelTravel?.();
    };
    addEventListener("keydown", press);
    addEventListener("keyup", release);
    addEventListener("blur", clear);
    return () => {
      removeEventListener("keydown", press);
      removeEventListener("keyup", release);
      removeEventListener("blur", clear);
    };
  });
  function down(e) {
    if (!enabled || e.button !== 0 || drag.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      moved: false,
    };
  }
  function turn(e) {
    const d = drag.current;
    if (!d || !enabled || d.id !== e.pointerId) return;
    const x = e.clientX - d.x,
      y = e.clientY - d.y;
    if (!d.moved && Math.hypot(x, y) < 5) return;
    d.moved = true;
    d.x = e.clientX;
    d.y = e.clientY;
    const factor = 3.7 / Math.max(540, e.currentTarget.clientWidth);
    ctl.turn?.(x * factor, y * factor);
  }
  function up(e) {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    if (!enabled || d.moved) return;
    const box = e.currentTarget.getBoundingClientRect();
    ctl.click?.(
      (e.clientX - box.left) / box.width,
      (e.clientY - box.top) / box.height,
    );
  }
  const at = (id) => (el) => {
    anchors.current[id] = el;
  };
  const action = riding
    ? { label: "Leave cable car", id: "ride" }
    : walking
      ? near
      : studio && !desk
        ? { label: "Back to desk", id: "desk" }
        : null;
  return (
    <div className={styles.layer} inert={!active}>
      {status !== "failed" && (
        <div
          className={styles.actor}
          aria-disabled={!enabled}
          onPointerDown={down}
          onPointerMove={turn}
          onPointerUp={up}
          onLostPointerCapture={() => {
            drag.current = null;
          }}
          onPointerCancel={() => {
            drag.current = null;
          }}
        >
          <GraphicsBoundary fail={() => ctl.fail()}>
            <LineScene {...props} ctl={ctl} stick={stick} anchors={anchors} />
          </GraphicsBoundary>
        </div>
      )}
      {status === "loading" && (
        <div className={styles.await} role="status">
          Loading the island…
        </div>
      )}
      {status === "failed" && (
        <div className={styles.await} role="alert">
          The 3D view couldn’t start.
          <button onClick={() => location.reload()}>Try again</button>
          <button onClick={() => open("foundry")}>Browse work</button>
          <a href="/story">Read the story</a>
        </div>
      )}
      {status === "ready" && (
        <>
          {studio && !desk && near && (
            <button
              className={styles.room}
              disabled={!enabled}
              onClick={() => ctl.action?.(near.id)}
            >
              {near.label}
            </button>
          )}
          {!props.still && <div className={styles.cut} key={view} />}
          {view === "home" && (
            <>
              <button
                aria-label="Enter the top-floor studio"
                ref={at("studio")}
                className={s.landmark}
                onClick={() => visit("studio")}
              >
                <span>Enter studio</span>
              </button>
              <button
                ref={at("ride")}
                className={s.landmark}
                onClick={() => ctl.action("ride")}
              >
                <span>Ride the cable car</span>
              </button>
            </>
          )}
          {studio &&
            desk &&
            screens.map(({ id, label }, i) => (
              <button
                key={id}
                ref={at("screen" + i)}
                className={s.monitor}
                onClick={() => open("foundry", id)}
              >
                <span>{label}</span>
              </button>
            ))}
          {view === "bell" && (
            <button
              ref={at("bell")}
              className={s.pin}
              data-quiet
              onClick={() => ctl.ring()}
            >
              <span>Ring bell</span>
            </button>
          )}
          {view === "world" &&
            [{ id: "studio", label: "Studio" }, ...destinations.slice(1)].map(
              ({ id, label }) => (
                <button
                  ref={at(id)}
                  key={id}
                  className={s.pin}
                  onClick={() => (id === "studio" ? visit(id) : open(id))}
                >
                  <span>{label}</span>
                </button>
              ),
            )}
          {(walking || (studio && !desk)) && !riding && (
            <Joystick stick={stick} disabled={!enabled} />
          )}
          {action && (
            <div className={styles.enter}>
              <button
                disabled={!enabled}
                onClick={() => ctl.action?.(action.id)}
              >
                {action.label}
                {!riding && walking && <kbd aria-hidden="true">E</kbd>}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
