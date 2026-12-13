"use client";
import { useEffect, useLayoutEffect, useState } from "react";
import { exploreRoomHref } from "../../lib/website-pages.mjs";
import AppContent from "./AppContent";
import RoomSoundControls from "./RoomSoundControls";
import SiteHeader from "./SiteHeader";
import useSoundscape from "./useSoundscape";
import { readingSections } from "../../lib/world-story.mjs";
import {
  continuations,
  roomPageHref,
  roomWorldHref,
  entertainmentSectionHref,
} from "../../lib/reading-rooms.mjs";
import { replaceWorldHistory } from "../../lib/world-return.mjs";
export default function StandaloneRoom({ id, initialCollection = "all" }) {
  const room = readingSections.find((s) => s.id === id);
  const [detail, setDetail] = useState(null),
    [channel, setChannel] = useState(0);
  const [projectLocation, setProjectLocation] = useState({
    collection: initialCollection,
    hash: "",
  });
  const audio = useSoundscape("planet", id, detail);
  useLayoutEffect(() => {
    if (!window.frameElement?.hasAttribute("data-room-reader")) return;
    document.documentElement.dataset.roomInset = "true";
    return () => {
      delete document.documentElement.dataset.roomInset;
    };
  }, []);
  useEffect(() => {
    // Wait for the library's actual selection; null must not erase an incoming
    // shows deep link during the first render. No navigation or component key.
    if (id !== "music" || detail === null) return;
    const { pathname, search, hash } = window.location;
    const current = `${pathname}${search}${hash}`;
    const nextHref = entertainmentSectionHref(current, detail);
    if (nextHref !== current) replaceWorldHistory(window.history, nextHref);
  }, [id, detail]);
  const [fromArchive, setFromArchive] = useState(false);
  useEffect(() => {
    if (document.referrer) {
      const source = new URL(document.referrer);
      setFromArchive(
        source.origin === location.origin && source.pathname === "/simulation",
      );
    }
  }, []);
  const next = continuations[id];
  const collection =
    id === "music" ? (detail ?? initialCollection) : projectLocation.collection;
  const current = id === "music" && collection === "shows" ? "shows" : id;
  return (
    <div className="reading-sheet standalone-room" data-section={id}>
      <a className="room-skip" href="#room-content">
        Skip to content
      </a>
      <SiteHeader
        place={current === "shows" ? "Comfort shows" : room.name}
        current={current}
        worldHref={
          fromArchive
            ? roomWorldHref(id, collection, projectLocation.hash)
            : exploreRoomHref(current)
        }
      >
        <RoomSoundControls audio={audio} />
      </SiteHeader>
      <main id="room-content" className="window-content" tabIndex={-1}>
        <h1 className="sr-only">{room.name} — Sri Ujjwal Reddy</h1>
        {
          <AppContent
            standalone
            id={id}
            collection={initialCollection}
            onProjectLocationChange={setProjectLocation}
            projectPage={roomPageHref("work")}
            channel={channel}
            onChannelChange={setChannel}
            onSoundRoomChange={setDetail}
          />
        }
        {next && (
          <footer className="detail-continuation">
            <span className="eyebrow">FOLLOW THE THREAD</span>
            <p>{next.note}</p>
            <a href={next.href || roomPageHref(next.id)}>
              <span className="continuation-label">{next.label}</span>{" "}
              <span aria-hidden="true">→</span>
            </a>
          </footer>
        )}
      </main>
    </div>
  );
}
