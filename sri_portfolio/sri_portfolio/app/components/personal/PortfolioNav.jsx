"use client";

import { useEffect, useState } from "react";
import ChapterMenu from "./ChapterMenu";
import PersonalSignature from "./PersonalSignature";
import UiIcon from "./UiIcon";
import s from "./SelectedWork.module.css";

const pages = [
  ["Selected work", "#factory"],
  ["Skills", "/rooms/skills"],
  ["Experience", "/rooms/journey"],
  ["My story", "/story"],
  ["Writing", "/rooms/writing"],
  ["Contact", "/rooms/contact"],
];

export default function PortfolioNav() {
  const [section, setSection] = useState("");
  useEffect(() => {
    const sections = ["factory", "projects"].map((id) =>
      document.getElementById(id),
    );
    // Track the reading position without running JS on every scroll frame.
    const mark = () => {
      const line = 96;
      const current = sections.find((node) => {
        const { top, bottom } = node.getBoundingClientRect();
        return top <= line + 1 && bottom > line + 1;
      });
      setSection(current?.id || "");
    };
    const observer = new IntersectionObserver(mark, {
      rootMargin: "-96px 0px 0px 0px",
    });
    sections.forEach((node) => observer.observe(node));
    window.addEventListener("scrollend", mark);
    return () => {
      observer.disconnect();
      window.removeEventListener("scrollend", mark);
    };
  }, []);

  const active = (id) => (section === id ? "location" : undefined);
  return (
    <nav className={s.mast} aria-label="Portfolio">
      <a href="#home" className={s.brand} aria-label="Back to the bay">
        <PersonalSignature />
        <span>Back to bay</span>
        <UiIcon name="chevronUp" />
      </a>
      <a className={s.wide} href="#factory" aria-current={active("factory")}>
        Selected work
      </a>
      <a href="#projects" aria-current={active("projects")}>
        Projects
      </a>
      {pages.slice(1, 5).map(([label, href]) => (
        <a key={href} className={s.wide} href={href}>
          {label}
        </a>
      ))}
      <a href="/resume">
        Résumé <UiIcon size={14} />
      </a>
      <a className={s.contact} href="/rooms/contact">
        Contact <UiIcon name="arrowRight" />
      </a>
      <ChapterMenu className={s.directory} label="Menu">
        {pages.map(([label, href]) => (
          <a
            key={href}
            href={href}
            aria-current={href === "#factory" ? active("factory") : undefined}
          >
            {label}
            <UiIcon name={href.startsWith("#") ? "chevronUp" : "arrow"} />
          </a>
        ))}
        <a href="/explore">
          <UiIcon name="globe" /> Explore in 3D <UiIcon name="arrowRight" />
        </a>
      </ChapterMenu>
    </nav>
  );
}
