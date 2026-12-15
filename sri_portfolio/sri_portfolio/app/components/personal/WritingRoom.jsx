"use client";

import { useEffect, useRef } from "react";
import UiIcon from "./UiIcon";
import {
  externalFieldnotes,
  publishedFieldnotes,
  writingArchive,
} from "../../lib/fieldnotes.mjs";
import { roomPageHref } from "../../lib/reading-rooms.mjs";
import { xPosts } from "../../lib/social-posts.mjs";

const dateFormat = new Intl.DateTimeFormat("en-US", {
  year: "numeric",
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});

// A preview of the article's working example. Mark the spaces that survive.
function SearchExample() {
  const query = " Bay ";
  return (
    <div className="fn-example" aria-hidden="true">
      {[
        ["Input", query],
        ["Original", query.toLowerCase()],
        ["Patched", query.trim().toLowerCase()],
      ].map(([label, value]) => (
        <div key={label}>
          <span>{label}</span>
          <code>
            &quot;
            {[...value].map((char, i) =>
              char === " " ? <i key={i}>·</i> : char,
            )}
            &quot;
          </code>
        </div>
      ))}
    </div>
  );
}

export default function WritingRoom() {
  const archive = useRef(null);
  useEffect(() => {
    // The 3D reading room also links here directly.
    const reveal = () => {
      if (window.location.hash !== "#" + writingArchive.id) return;
      archive.current.open = true;
      archive.current.scrollIntoView({ block: "start" });
    };
    reveal();
    window.addEventListener("hashchange", reveal);
    return () => window.removeEventListener("hashchange", reveal);
  }, []);

  return (
    <div className="writing-room fn-index">
      <header className="fn-mast">
        <div>
          <span className="fn-meta">
            Software engineering · Sri Ujjwal Reddy
          </span>
          <h2>Fieldnotes</h2>
        </div>
        <a className="fn-link" href={roomPageHref("socials")}>
          Social posts <UiIcon name="arrowRight" />
        </a>
      </header>
      <section className="fn-latest" aria-label="Technical articles">
        {publishedFieldnotes.map((note) => (
          <a
            className="fn-feature"
            key={note.slug}
            id={"note-" + note.slug}
            href={"/fieldnotes/" + note.slug}
          >
            <div>
              <span className="fn-meta">
                {note.category} ·{" "}
                <time dateTime={note.publishedAt}>
                  {dateFormat.format(new Date(note.publishedAt))}
                </time>
              </span>
              <h3>{note.title}</h3>
              <p>{note.summary}</p>
              <span className="fn-link">
                Read and try the example <UiIcon name="arrowRight" />
              </span>
            </div>
            {note.slug === "proof-of-a-fix" && <SearchExample />}
          </a>
        ))}
        <div className="fn-columns">
          <div>
            {externalFieldnotes.map((note) => (
              <a
                key={note.id}
                href={note.href}
                target="_blank"
                rel="noopener noreferrer"
              >
                <span className="fn-meta">
                  {note.category} · {note.dateLabel}
                </span>
                <h3>{note.title}</h3>
                <p>{note.summary}</p>
                <span className="fn-link">
                  Read on LinkedIn <UiIcon />
                </span>
              </a>
            ))}
          </div>
          <aside aria-label="Recent posts on X">
            <span className="fn-meta">Recent posts on X</span>
            {xPosts.slice(0, 3).map((post) => (
              <a
                key={post.id}
                href={post.href}
                target="_blank"
                rel="noopener noreferrer"
              >
                <span>{post.title}</span>
                <UiIcon />
              </a>
            ))}
          </aside>
        </div>
      </section>
      <details className="fn-archive" id={writingArchive.id} ref={archive}>
        <summary>
          <span>Personal archive · {writingArchive.title}</span>
          <UiIcon name="chevronDown" />
        </summary>
        <time className="fn-meta" dateTime={writingArchive.month}>
          Blog excerpts · {writingArchive.dateLabel}
        </time>
        <blockquote>
          {writingArchive.excerpts.map((excerpt) => (
            <p key={excerpt}>{excerpt}</p>
          ))}
        </blockquote>
      </details>
    </div>
  );
}
