import { worldTime } from "../lib/world-time.mjs";
import NightStation from "../components/personal/NightStation";
import {nightRoute} from "../lib/night-line.mjs";
import {studyAddress} from "../lib/improvement-guide.mjs";
import { guideAddress, islandVisits } from "../lib/island-art-guide.mjs";
import { modernPlateStop } from "../lib/modern-island-art.mjs";
import "../styles/portfolio.css";

import { stationPreviewReturn, stationIsland } from "../lib/station-preview.mjs";
import { acceptsWalkEntry } from "../lib/walk-entries.mjs";
import { placeStops } from "../lib/place-stops.mjs";
import { streetStop } from "../lib/street-view.mjs";
import { isGuidedBridgeStep } from "../lib/mobile-navigation.mjs";
import ExperienceShell from "../components/personal/ExperienceShell";
import { portfolioProject } from "../lib/portfolio-projects";
import { aetherBranches } from "../lib/aether-branches.mjs";
import { pageMetadata } from "../lib/page-metadata.mjs";

export const metadata = {
  ...pageMetadata({
    title: "Sri’s Field Station · Portfolio archive",
    description: "Earlier interactive demos and project studios from Sri Ujjwal Reddy’s portfolio.",
    path: "/simulation",
  }),
  robots: { index: false, follow: true },
};

export default async function SimulationPage({ searchParams }) {
  const query = await searchParams;
  // Keep authored exhibit and legacy landmark URLs addressable.
  if (!["stop", "project", "room", "notebook", "inspect"].some(key => query[key] !== undefined)) {
    return (
      <main>
        <h1 className="sr-only">Sri’s Field Station · Portfolio archive</h1>
        <NightStation
          standalone
          previewReturn={stationPreviewReturn(query)}
          initial={nightRoute(query)}
          clock={worldTime(new Date())}
        />
      </main>
    );
  }
  const project = portfolioProject(query.project);
  const requestedBook = portfolioProject(query.notebook);
  const hasNotebook = query.notebook === "shelf" || requestedBook?.studio === "workbench";
  const pageNumber = typeof query.leaf === "string" && /^\d+$/.test(query.leaf) ? Number(query.leaf) : 1;
  const filter =
    typeof query.q === "string" && query.q
      ? `?q=${encodeURIComponent(query.q)}`
      : "";
  const fromPreview = query.from === "preview" && (project?.slug === "agentex" || query.project === undefined);
  const island = query.project === undefined ? stationIsland(query.island) : null;
  const linkedStop = island && typeof query.stop === "string" ? query.stop : "";
  const requestedStop = query.from==="island-guide" && query.inspect==="model" && query.book===query.island
    ? modernPlateStop(query.book,query.plate,linkedStop) : linkedStop;
  // The sports promenade and its music and cinema venues share one paper-map pin.
  const entryBiome = island?.biome === "court" && (placeStops.entertainment.some(s => s.id === requestedStop) || requestedStop === "roam:waterfront")
    ? "entertainment" : island?.biome;
  const street = streetStop(entryBiome, requestedStop);
  const walkEntry = acceptsWalkEntry(entryBiome,requestedStop);
  const entryStop = requestedStop && (walkEntry || placeStops[entryBiome]?.some(s => s.id === requestedStop) ||
    isGuidedBridgeStep(street) || street?.group === "workshop" || street?.group === "shore-walk" || street?.group === "workshop-lane") ? requestedStop : undefined;
  const search = typeof query.q === "string" ? query.q : "";
  const branch = project?.slug === "aether" && aetherBranches.find((item) => item.id === query.branch);
  const fromSample = Boolean(branch && query.from === "sample");
  const sampleReturn = new URLSearchParams({ branch: branch?.id || "" });
  if (search) sampleReturn.set("q", search);
  const fromGuide = query.from === "island-guide" && typeof query.book === "string" && Object.hasOwn(islandVisits, query.book);
  const plate = Math.max(1, Math.min(query.book === "shared" ? 20 : 40, Number.parseInt(query.plate, 10) || 1));
  const fromStudy = query.from === "study-guide" && typeof query.book==="string" && Object.hasOwn(islandVisits,query.book);
  const portfolioHref = fromStudy ? studyAddress(query.book,plate,search)+"#guide-model" : fromGuide ? guideAddress(query.book, plate, search) + (query.inspect === "model" ? "#guide-model" : "#guide-visit") : fromSample ? `/?${sampleReturn}#aether-sample-studio` : fromPreview
    ? stationPreviewReturn(query)
    : project ? `${project.href}${filter}#enter-project-studio` : "/";
  return (
    <ExperienceShell
      portfolioHref={portfolioHref}
      entryBiome={entryBiome}
      entryStop={entryStop}
      entryProject={project?.slug}
      entryStudio={hasNotebook ? "workbench" : project?.studio}
      entryNotebook={hasNotebook ? requestedBook?.slug || "" : undefined}
      entryLeaf={pageNumber - 1}
      entryBranch={branch?.id}
      fromAetherSample={fromSample}
      openDirectory={typeof query.project === "string" && !project}
    />
  );
}
