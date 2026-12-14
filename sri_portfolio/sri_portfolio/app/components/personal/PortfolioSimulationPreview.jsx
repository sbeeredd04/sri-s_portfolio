"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { stationThumbnail, nightRoute } from "../../lib/night-line.mjs";
import {
  simulationPreviewHref,
  stationIslands,
} from "../../lib/station-preview.mjs";
import UiIcon from "./UiIcon";

const views = [
  {
    id: "arrival",
    tab: "Home",
    alt: "A red cable car climbs the hill between the Pacific cliffs and a glass studio.",
    action: "Visit Home",
  },
  {
    id: "street",
    tab: "Street",
    alt: "A waterfront path leads past the cable car to an open doorway.",
    action: "Walk the street",
  },
  {
    id: "studio",
    tab: "Studio",
    alt: "Three monitors face a curved window overlooking the bay.",
    action: "Enter the studio",
  },
  {
    id: "map",
    tab: "Map",
    alt: "An aerial view of the lighthouse, workshop and studios on the headland.",
    action: "Open the map",
  },
];

export default function PortfolioSimulationPreview({ initialPreview }) {
  const [selected, setSelected] = useState(initialPreview);
  const launch = useRef(null);
  const query = useSearchParams().get("q") || "";
  useEffect(() => {
    const target = location.hash.slice(1);
    if (target === "station-preview")
      launch.current?.focus({ preventScroll: true });
    else if (
      target === "station-guide-link" ||
      target === "station-agentex" ||
      target.startsWith("station-island-")
    ) {
      document.getElementById(target)?.focus({ preventScroll: true });
    }
  }, []);
  const view = views.find(({ id }) => id === selected) || views[0];
  const scene = nightRoute({ preview: view.id }).view;

  return (
    <section
      id="station-preview"
      className="portfolio-station"
      aria-labelledby="portfolio-station-title"
    >
      <h2 id="portfolio-station-title">Sri’s Field Station</h2>
      <div
        className="portfolio-station-views"
        role="group"
        aria-label="Station views"
      >
        {views.map(({ id, tab }) => (
          <button
            type="button"
            key={id}
            aria-pressed={view.id === id}
            aria-controls="station-launch"
            onClick={() => setSelected(id)}
          >
            {tab}
          </button>
        ))}
      </div>
      <a
        id="station-launch"
        ref={launch}
        className="portfolio-station-screen"
        href={simulationPreviewHref(view.id, query)}
        aria-label={view.action}
      >
        <Image
          key={view.id}
          src={stationThumbnail(scene)}
          alt={view.alt}
          fill
          sizes="(max-width: 640px) 92vw, (max-width: 1200px) 36vw, 420px"
        />
        <span>
          {view.action}
          <UiIcon name="arrow" />
        </span>
      </a>
      {view.id === "map" && (
        <nav className="portfolio-island-map" aria-label="Places on the island">
          {stationIslands.map((island) => (
            <a
              key={island.slug}
              id={`station-island-${island.slug}`}
              href={simulationPreviewHref("map", query, island)}
            >
              {island.name}
            </a>
          ))}
        </nav>
      )}
      <footer className="portfolio-station-links">
        <a id="station-agentex" href="/rooms/work?idea=mesa#foundry-desk">
          See the Mesa museum walkthrough <UiIcon size={14} />
        </a>
        <a
          id="station-guide-link"
          href={"/islands" + (query ? "?q=" + encodeURIComponent(query) : "")}
        >
          Island sketchbook <UiIcon size={14} />
        </a>
      </footer>
    </section>
  );
}
