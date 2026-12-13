"use client";

import { useId, useState } from "react";
import {
  externalFieldnotes,
  publishedFieldnotes,
  writingArchive,
} from "../../lib/fieldnotes.mjs";
import { roomPageHref } from "../../lib/reading-rooms.mjs";
import { showClips } from "../../json/show-clips.mjs";
import { shows } from "../../json/personal";
import MusicCard from "./MusicCard";
import UiIcon from "./UiIcon";
import styles from "./NightPlaces.module.css";

function RoomLink({ href, children }) {
  return (
    <a className={styles.link} href={href}>
      {children}
      <UiIcon name="arrowRight" />
    </a>
  );
}

function AfterHours({ side }) {
  return (
    <>
      {side === "music" ? (
        <div className={`${styles.player} entertainment-library`}>
          <MusicCard />
        </div>
      ) : (
        <section aria-label="My comfort shows">
          <p className={styles.intro}>
            If I’m still at my desk late, there’s probably a familiar voice in
            the background.
          </p>
          <ul className={styles.clips}>
            {shows.map((show, index) => {
              const clip = showClips[index];
              return (
                <li key={clip.video}>
                  <a
                    href={`https://www.youtube.com/watch?v=${clip.video}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <UiIcon name="play" size={19} />
                    <strong>{show}</strong>
                    <span>
                      {clip.label}
                      <span className="sr-only"> on YouTube</span>
                    </span>
                    <UiIcon />
                  </a>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      <footer className={styles.links}>
        <RoomLink href={roomPageHref("music", side)}>
          {side === "music"
            ? "Visit the listening room"
            : "Explore the comfort cinema"}
        </RoomLink>
      </footer>
    </>
  );
}

function AfterHoursTabs({ side, onSide, id }) {
  function navigate(event) {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    event.stopPropagation();
    const target =
      event.key === "Home"
        ? "music"
        : event.key === "End"
          ? "shows"
          : side === "music"
            ? "shows"
            : "music";
    document.getElementById(id + target)?.focus({ preventScroll: true });
    onSide(target);
  }
  return (
    <div
      className={styles.sides}
      role="tablist"
      aria-label="After hours collection"
      onKeyDown={navigate}
    >
      {["music", "shows"].map((value) => (
        <button
          key={value}
          type="button"
          id={id + value}
          role="tab"
          aria-selected={side === value}
          tabIndex={side === value ? 0 : -1}
          aria-controls={id}
          onClick={() => onSide(value)}
        >
          {value === "music" ? "My music" : "Comfort shows"}
        </button>
      ))}
    </div>
  );
}

function Fieldnotes() {
  const entries = [...publishedFieldnotes, ...externalFieldnotes];
  return (
    <>
      {entries.map((note, index) => (
        <article key={note.slug || note.id} className={styles.feature}>
          <div>
            <p className={styles.meta}>{note.dateLabel || note.publishedAt}</p>
            <h3>{note.title}</h3>
            <p>{note.summary}</p>
            {note.href ? (
              <a
                className={styles.action}
                href={note.href}
                target="_blank"
                rel="noopener noreferrer"
              >
                Read on LinkedIn <UiIcon />
              </a>
            ) : (
              <a className={styles.action} href={`/fieldnotes/${note.slug}`}>
                Read the note <UiIcon name="arrowRight" />
              </a>
            )}
          </div>
          {index === 0 && (
            <img
              className={styles.notebook}
              alt=""
              src="/portfolio/writing-notebook.webp"
              width="688"
              height="345"
            />
          )}
        </article>
      ))}
      <footer className={styles.links}>
        <RoomLink href="/rooms/writing">Browse my notebooks</RoomLink>
        <RoomLink href="/story#harness-engineering">
          How I got into harness engineering
        </RoomLink>
        <RoomLink href={`/rooms/writing#${writingArchive.id}`}>
          My daily routine in 2025
        </RoomLink>
      </footer>
    </>
  );
}

function OutThere() {
  return (
    <>
      <div className={styles.feature}>
        <div>
          <h3>Through my lens</h3>
          <p>
            I love taking my camera out on a hike or exploring a new city. My
            California wish list started with the names on my Mac. I’d love to
            see Sequoia, Sonoma and Catalina.
          </p>
          <p>
            Closer to home, I dance and play badminton and basketball. I’ve
            picked up volleyball, too.
          </p>
        </div>
        <img
          className={styles.woodcut}
          alt="Woodcut of a field camera facing a waterfall in the redwoods"
          src="/prints/field-camera-woodcut.webp"
          width="640"
          height="430"
        />
      </div>
      <footer className={styles.links}>
        <RoomLink href="/rooms/notes">Open the outdoor journal</RoomLink>
        <RoomLink href="/rooms/about">More about me</RoomLink>
      </footer>
    </>
  );
}

const rooms = {
  "after-hours": { title: "After hours", Content: AfterHours },
  fieldnotes: { title: "Fieldnotes", Content: Fieldnotes },
  "out-there": { title: "Out there", Content: OutThere },
};

export default function NightPlaces({ place, onClose }) {
  const { title, Content } = rooms[place];
  const id = useId();
  const [side, setSide] = useState("music");
  const hasTabs = place === "after-hours";
  function choose(value) {
    setSide(value);
    document
      .getElementById(id + "heading")
      ?.scrollIntoView({ block: "start", behavior: "instant" });
  }
  return (
    <section
      className={styles.page}
      id={id + "heading"}
      aria-labelledby={id + "title"}
    >
      <header className={styles.heading}>
        <div className={styles.title}>
          <h2 id={id + "title"}>{title}</h2>
          <button type="button" aria-label={`Close ${title}`} onClick={onClose}>
            <UiIcon name="close" size={21} />
          </button>
        </div>
        {hasTabs && <AfterHoursTabs side={side} onSide={choose} id={id} />}
      </header>
      {hasTabs ? (
        <div id={id} role="tabpanel" aria-labelledby={id + side}>
          <Content side={side} />
        </div>
      ) : (
        <Content />
      )}
    </section>
  );
}
