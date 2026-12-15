"use client";

import Image from "next/image";
import { useId, useState } from "react";
import { recentProjects } from "../../json/personal";
import UiIcon from "./UiIcon";
import s from "./WorkShowcase.module.css";

export default function WorkShowcase({ onRead }) {
  const group = useId();
  const [entry, setEntry] = useState(recentProjects[0]);
  const project = "#project-" + entry.id;

  return (
    <div className={s.showcase}>
      <div
        className={s.sites}
        role="radiogroup"
        aria-label="Recent GitHub projects"
      >
        {recentProjects.map((item) => (
          <label key={item.id}>
            <input
              type="radio"
              name={group}
              value={item.id}
              checked={entry.id === item.id}
              onChange={() => setEntry(item)}
              aria-controls={group + "-preview"}
            />
            <span>{item.name}</span>
          </label>
        ))}
      </div>
      <div id={group + "-preview"} className={s.stage}>
        <a
          className={s.website}
          href={entry.url}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Open ${entry.name} on GitHub in a new tab`}
          data-sound="open"
        >
          <Image
            key={entry.id}
            src={`/portfolio/${entry.cover}.svg`}
            alt=""
            width={600}
            height={450}
            loading="eager"
            unoptimized
          />
          <span className={s.address}>
            {entry.id === "codegraph"
              ? "Prototype on GitHub"
              : "View on GitHub"}
            <UiIcon size={15} />
          </span>
        </a>
        <a
          className={s.jump}
          href={project}
          aria-label={`Read the ${entry.name} case study`}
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
            onRead(entry.id);
          }}
        >
          Read case <UiIcon name="arrowRight" size={15} />
        </a>
        <span className="sr-only" role="status">
          {entry.name} · {entry.description}
        </span>
      </div>
    </div>
  );
}
