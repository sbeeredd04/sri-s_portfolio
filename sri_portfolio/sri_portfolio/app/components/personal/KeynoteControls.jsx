"use client";
import UiIcon from "./UiIcon";
import { keynoteSlides } from "../../lib/keynote.mjs";
export default function KeynoteControls({ index, onChange, onOpen, projectButton, compact = false, onBack }) {
  const slide = keynoteSlides[index];
  return (
    <section className={compact ? "keynote-controls keynote-remote" : "keynote-controls"} aria-label="Keynote presentation">
      <p className={compact ? "sr-only" : "keynote-eyebrow"}>
        SELECTED WORK · {String(index + 1).padStart(2, "0")} / 06
      </p>
      <div className={compact ? "sr-only" : undefined} aria-live="polite" aria-atomic="true">
        <h2>{slide.name}</h2>
        <p>{slide.line}</p>
      </div>
      <div className="keynote-actions">
        <button
          aria-label="Previous project slide"
          onClick={() =>
            onChange((index + keynoteSlides.length - 1) % keynoteSlides.length)
          }
        >
          ←
        </button>
        <button ref={projectButton} onClick={() => onOpen(slide.id)}>Read the project <UiIcon /></button>
        <button
          aria-label="Next project slide"
          onClick={() => onChange((index + 1) % keynoteSlides.length)}
        >
          →
        </button>
        {compact && <button onClick={onBack}>Back to quay</button>}
      </div>
    </section>
  );
}
