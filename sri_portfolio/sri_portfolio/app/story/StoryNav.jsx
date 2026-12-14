"use client";
import { useEffect, useState } from "react";
import ChapterMenu from "../components/personal/ChapterMenu";

const number = (n) => String(n).padStart(2, "0");

export default function StoryNav({ sections }) {
  const [current, setCurrent] = useState(sections[0][0]);
  const [past, setPast] = useState(false);
  useEffect(() => {
    const seen = new Map();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries)
          seen.set(entry.target.id, entry.isIntersecting);
        const first = sections.find(([id]) => seen.get(id));
        if (first) setCurrent(first[0]);
      },
      { rootMargin: "-96px 0px 0px 0px" },
    );
    for (const [id] of sections) {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    }
    const header = document.querySelector(".reading-view > .site-header");
    const top = new IntersectionObserver(
      ([entry]) => setPast(!entry.isIntersecting),
      { rootMargin: "320px 0px 0px 0px" },
    );
    if (header) top.observe(header);
    return () => {
      observer.disconnect();
      top.disconnect();
    };
  }, [sections]);
  const index = sections.findIndex(([id]) => id === current);
  const links = sections.map(([id, name], i) => (
    <a
      key={id}
      href={`#${id}`}
      aria-current={current === id ? "location" : undefined}
    >
      <small aria-hidden="true">{number(i + 1)}</small>
      {name}
    </a>
  ));
  return (
    <>
      <nav className="story-nav" aria-label="Story sections">
        <div>{links}</div>
        <ChapterMenu
          className="story-menu"
          label={
            <>
              <small>
                {number(index + 1)} / {number(sections.length)}
              </small>
              <strong>{sections[index][1]}</strong> Chapters
            </>
          }
        >
          {links}
        </ChapterMenu>
      </nav>
      <a className="story-top" href="#top" data-visible={past || undefined}>
        Back to top <span aria-hidden="true">↑</span>
      </a>
    </>
  );
}
