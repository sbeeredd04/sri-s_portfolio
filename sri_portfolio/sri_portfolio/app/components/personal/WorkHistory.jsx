"use client";

import Image from "next/image";
import { useState } from "react";
import {
  firstHome,
  siteCaptures,
  starfield,
  waterfront,
  workHistory,
} from "../../lib/work-history.mjs";
import UiIcon from "./UiIcon";
import s from "./WorkHistory.module.css";

const month = new Intl.DateTimeFormat("en-US", {
  year: "numeric",
  month: "short",
  timeZone: "UTC",
});

function Evidence({ links }) {
  return (
    <div className={s.links}>
      {links.map(([label, href]) => (
        <a key={href} href={href}>
          {label}
          <UiIcon
            name={href.startsWith("https:") ? "arrow" : "arrowRight"}
            size={14}
          />
        </a>
      ))}
    </div>
  );
}

function SiteArchive() {
  const [index, setIndex] = useState(0);
  const shot = siteCaptures[index];
  const src = "/portfolio/history/" + shot.file;
  return (
    <aside className={s.history} aria-labelledby="portfolio-history">
      <h4 id="portfolio-history">This site, over time</h4>
      <p>
        My React homepage typed out six ways to introduce myself. A year later,
        I added a camera and a starfield. Here are three views I saved along the
        way.
      </p>
      <div
        className={s.choices}
        role="group"
        aria-label="Portfolio screenshots"
      >
        {siteCaptures.map(({ name }, i) => (
          <button
            key={name}
            type="button"
            aria-pressed={i === index}
            aria-controls="archive-screenshot"
            onClick={() => setIndex(i)}
          >
            {name}
          </button>
        ))}
      </div>
      <figure id="archive-screenshot">
        <a
          className={s.preview}
          href={src}
          aria-label={`View ${shot.name} at full size`}
        >
          <Image
            key={src}
            src={src}
            alt={shot.alt}
            width={shot.width}
            height={shot.height}
            unoptimized
          />
          <span>
            <UiIcon size={17} />
          </span>
        </a>
        <figcaption aria-live="polite" aria-atomic="true">
          <time dateTime={shot.date}>
            {month.format(new Date(shot.date))} · {shot.name}
          </time>
          {shot.caption}
        </figcaption>
      </figure>
      <Evidence
        links={[
          ["2024 homepage", firstHome],
          ["2025 camera", starfield],
          ["2026 waterfront", waterfront],
        ]}
      />
    </aside>
  );
}

export default function WorkHistory() {
  return (
    <div className={s.journey}>
      <div className={s.entries}>
        {workHistory.map(({ date, name, text, links }, index) => (
          <details key={date} open={index === 0}>
            <summary>
              <time dateTime={date}>{month.format(new Date(date))}</time>
              <span>{name}</span>
              <UiIcon name="chevronDown" size={17} />
            </summary>
            <p>{text}</p>
            <Evidence links={links} />
          </details>
        ))}
      </div>
      <SiteArchive />
    </div>
  );
}
