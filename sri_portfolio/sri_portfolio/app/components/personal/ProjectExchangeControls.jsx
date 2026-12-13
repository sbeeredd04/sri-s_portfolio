"use client";
import { useEffect, useRef } from "react";
import { portfolioProject } from "../../lib/portfolio-projects";

export default function ProjectExchangeControls({
  stage,
  onMeet,
  onStage,
  onRead,
  onBack,
}) {
  const primary = useRef(null);
  const project = portfolioProject(stage.project);
  useEffect(() => {
    primary.current?.focus({ preventScroll: true });
  }, [stage]);
  return (
    <div className="foundry-run-controls exchange-controls">
      <p role="status" aria-live="polite">
        {stage.description}
      </p>
      <div className="arrival-actions">
        {stage.actions.map(([id, label], i) => (
          <button
            key={id}
            id={i === 0 ? "exchange-action" : undefined}
            ref={i === 0 ? primary : null}
            className={i === 0 ? "stop-story" : "walk-here"}
            onClick={() => onStage(id)}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="arrival-actions">
        <button
          id="exchange-project"
          className="walk-here"
          onClick={event => onRead(stage.project, event.currentTarget)}
        >
          Read {stage.project === "soda" ? "SoDA" : project.name}
        </button>
        <button id="resident-visit-entry" className="walk-here" onClick={onMeet}>Meet the calibrator</button>
        <button className="walk-here" onClick={onBack}>
          Back to the quay
        </button>
      </div>
    </div>
  );
}
