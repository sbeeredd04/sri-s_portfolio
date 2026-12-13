"use client";
import { websiteMonitorConfig } from "../../lib/project-website-monitor.mjs";
import { exhibitStep, projectExhibits } from "../../lib/project-exhibits.mjs";

export function ExhibitSteps({ id, value, onChange, compact = false, groupRef }) {
  const exhibit = projectExhibits[id];
  const step = exhibitStep(id, value);
  return (
    <div ref={groupRef} className={compact ? "exhibit-steps compact-branch-steps" : "exhibit-steps"}
      role="group" aria-label={`Try ${exhibit.name}`}>
      {exhibit.steps.map((item, i) => (
        <button key={item.id} aria-pressed={step.id === item.id} onClick={() => onChange(id, item.id)}>
          {!compact && <span aria-hidden="true">0{i + 1}</span>}
          {item.label}
        </button>
      ))}
    </div>
  );
}

export default function ProjectExhibitControls({
  id,
  value,
  onChange,
  onBack,
  backLabel,
  showWebsiteLink,
  separateSteps = false,
}) {
  const exhibit = projectExhibits[id],
    step = exhibitStep(id, value);
  const website = showWebsiteLink ? websiteMonitorConfig(id) : null;
  return (
    <div className="exhibit-controls">
      {onBack && <button className="exhibit-back" onClick={onBack}>
        <span aria-hidden="true">←</span> {backLabel || (id === "agentex" ? "Studio entrance" : "The Foundry")}
      </button>}
      <p className="exhibit-invitation">{exhibit.title}</p>
      {!separateSteps && <ExhibitSteps id={id} value={value} onChange={onChange} />}
      <p className="exhibit-result" aria-live="polite" aria-atomic="true">
        {step.result}
      </p>
      {website && (
        <a className="exhibit-website-link" href={website.url} target="_blank" rel="noopener noreferrer">
          Open live site <span aria-hidden="true">↗</span>
          <span className="sr-only"> (opens in a new tab)</span>
        </a>
      )}
    </div>
  );
}
