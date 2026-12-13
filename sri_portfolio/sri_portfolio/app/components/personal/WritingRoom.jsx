"use client";
import UiIcon from "./UiIcon";
import { useId, useState } from "react";

import {
  externalFieldnotes,
  publishedFieldnotes,
  writingArchive,
} from "../../lib/fieldnotes.mjs";

export default function WritingRoom() {
  const id = useId();
  const [opening, setOpening] = useState(false);
  // A note opens like a page turning; reduced motion and new-tab clicks go straight there.
  function openNote(event) {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    event.preventDefault();
    const href = event.currentTarget.href;
    setOpening(true);
    setTimeout(() => window.location.assign(href), 520);
  }
  return (
    <div className="writing-room fn-index">
      <header className="fn-index-heading">
        <div className="fn-folio">
          <span>FIELDNOTES · BY SRI</span>
          <a href={"#" + writingArchive.id}>Blog archive ↓</a>
        </div>
        <div className="fn-intro-grid">
          <h2>
            Notes from
            <br />
            <em>the in-between.</em>
          </h2>
          <p>How I build and review AI systems, with examples you can try.</p>
        </div>
      </header>
      <section className="fn-published fn-latest" aria-label="Latest writing">
        <h3 className="fn-published-title">Latest writing</h3>
        <ol>
          {publishedFieldnotes.map((note) => (
            <li key={note.slug}>
              <a
                id={"note-" + note.slug}
                href={"/fieldnotes/" + note.slug}
                onClick={openNote}
              >
                <span>{note.category}</span>
                <strong>{note.title}</strong>
                <p>{note.summary}</p>
                <small>
                  <time dateTime={note.publishedAt}>{note.publishedAt}</time> ·
                  Read and try the example →
                </small>
              </a>
            </li>
          ))}
          {externalFieldnotes.map((note) => (
            <li key={note.id}>
              <a href={note.href} target="_blank" rel="noopener noreferrer">
                <span>{note.category}</span>
                <strong>{note.title}</strong>
                <p>{note.summary}</p>
                <small>
                  {note.dateLabel} · Read on LinkedIn <UiIcon />
                </small>
              </a>
            </li>
          ))}
        </ol>
      </section>
      <article
        id={writingArchive.id}
        aria-labelledby={`${id}-archive-title`}
        className="fn-published fn-archive"
        tabIndex={-1}
      >
        <p className="fn-published-title">
          Excerpts from my old blog ·{" "}
          <time dateTime={writingArchive.month}>
            {writingArchive.dateLabel}
          </time>
        </p>
        <h3 id={`${id}-archive-title`}>{writingArchive.title}</h3>
        <blockquote>
          {writingArchive.excerpts.map((excerpt) => (
            <p key={excerpt}>{excerpt}</p>
          ))}
        </blockquote>
      </article>
      <footer className="fn-index-footer">
        <span>Thoughts can start as conversations, too.</span>
        <a
          href="https://linkedin.com/in/sriujjwal"
          target="_blank"
          rel="noreferrer"
        >
          Find me on LinkedIn <UiIcon />
        </a>
      </footer>
      {opening && <div className="fn-page-turn" aria-hidden="true" />}
    </div>
  );
}
