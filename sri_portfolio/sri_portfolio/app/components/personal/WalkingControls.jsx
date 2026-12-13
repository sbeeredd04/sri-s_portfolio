"use client";
import { useEffect, useRef } from "react";
import "./walking.css";

function send(detail) {
  window.dispatchEvent(new CustomEvent("sri:walk", {detail}));
}

function MovementStick({ paused }) {
  const pointer = useRef(null);
  function move(event) {
    if (event.pointerId !== pointer.current) return;
    const el = event.currentTarget;
    const box = el.getBoundingClientRect();
    const radius = box.width * .35;
    const dx = (event.clientX - box.left - box.width / 2) / radius;
    const dy = (event.clientY - box.top - box.height / 2) / radius;
    const length = Math.max(1, Math.hypot(dx, dy));
    const x = dx / length, y = dy / length;
    el.style.setProperty("--stick-x", x * radius + "px");
    el.style.setProperty("--stick-y", y * radius + "px");
    send({stick: {x, y: -y}});
  }
  function release(event) {
    if (pointer.current !== event.pointerId) return;
    pointer.current = null;
    event.currentTarget.style.removeProperty("--stick-x");
    event.currentTarget.style.removeProperty("--stick-y");
    send({stick: {x: 0, y: 0}});
  }
  return <button type="button" className="station-thumbstick" disabled={paused}
    aria-label="Movement stick. Drag to move, or use the arrow keys."
    onPointerDown={event => {
      if (pointer.current !== null) return;
      pointer.current = event.pointerId;
      event.currentTarget.setPointerCapture(event.pointerId);
      move(event);
    }} onPointerMove={move} onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release}>
    <span aria-hidden="true">✥</span>
  </button>;
}

export default function WalkingControls({status, roof, studioWalk, paused, onResume, onExit, onOutside, onRead}) {
  const panel = useRef(null);
  useEffect(() => { panel.current?.focus({preventScroll:true}); }, []);
  return <section ref={panel} tabIndex={-1} className="walking-controls station-walk-hud" aria-label="Movement controls">
    <MovementStick paused={paused} />
    <div className="station-walk-settings">
      <div className="station-walk-status">
        <strong>{paused ? "Paused" : status.run ? "Run" : "Walk"}</strong>
        <span>{status.distance || 0} m</span>
      </div>
      <p className="station-walk-keys"><kbd>WASD</kbd> or arrows to move · <kbd>Shift</kbd> to run<br/>Drag to look · <kbd>Q</kbd> / <kbd>E</kbd> to turn</p>
      <p className="station-walk-touch">Drag the stick to move. Drag the scene to look.</p>
      <div className="station-walk-actions">
        {paused && <button onClick={onResume}>Resume motion</button>}
        <button disabled={paused} aria-pressed={!!status.run} onClick={() => send({toggleRun:true})}>Run</button>
        <button disabled={paused} aria-pressed={!!status.cruise} onClick={() => send({toggle:true})}>{status.cruise ? "Stop" : "Auto-walk"}</button>
        <button onClick={onExit}>{studioWalk ? "Try Agentex" : "Exit walk"}</button>
        {roof && <button onClick={onOutside}>Go outside</button>}
        <button onClick={onRead}>{roof ? "My work" : "Read"}</button>
      </div>
    </div>
  </section>;
}
