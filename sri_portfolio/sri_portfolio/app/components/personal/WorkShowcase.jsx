"use client";

import Image from "next/image";
import { useId, useState } from "react";
import { liveSites } from "../../lib/site-directory.mjs";
import UiIcon from "./UiIcon";
import s from "./WorkShowcase.module.css";

export default function WorkShowcase({ onRead }) {
  const group = useId();
  const [site, setSite] = useState(liveSites[0]);
  const project = "#project-" + site.slug;

  return (
    <div className={s.showcase}>
      <div
        className={s.sites}
        role="radiogroup"
        aria-label="Live project websites"
      >
        {liveSites.map((item) => (
          <label key={item.slug}>
            <input
              type="radio"
              name={group}
              value={item.slug}
              checked={site.slug === item.slug}
              onChange={() => setSite(item)}
              aria-controls={group + "-preview"}
            />
            <span>{item.label}</span>
          </label>
        ))}
      </div>
      <div id={group + "-preview"} className={s.stage}>
        <a
          className={s.website}
          href={site.href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Open ${site.name} at ${site.domain} in a new tab`}
          data-sound="open"
        >
          <Image
            key={site.slug}
            src={`/project-previews/${site.slug}.webp`}
            alt={`${site.name} website preview`}
            width={720}
            height={533}
            loading="eager"
            unoptimized
          />
          <span className={s.address}>
            {site.domain}
            <UiIcon size={15} />
          </span>
        </a>
        <a
          className={s.jump}
          href={project}
          aria-label={`Read the ${site.name} case study`}
          onClick={(event) => {
            // A repeated fragment does not fire the library’s hashchange handler.
            if (
              location.hash !== project ||
              event.button !== 0 ||
              event.metaKey ||
              event.ctrlKey ||
              event.shiftKey ||
              event.altKey
            )
              return;
            event.preventDefault();
            onRead(site.slug);
          }}
        >
          Read case <UiIcon name="arrowRight" size={15} />
        </a>
        <span className="sr-only" role="status">
          {site.description} · {site.domain}
        </span>
      </div>
    </div>
  );
}
