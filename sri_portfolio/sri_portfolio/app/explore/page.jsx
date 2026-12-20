import { preload } from "react-dom";
import TideStation from "../components/personal/TideStation";
import { worldTime } from "../lib/world-time.mjs";
import { tideRoute } from "../lib/tide-route.mjs";
import { pageMetadata } from "../lib/page-metadata.mjs";
export const metadata = pageMetadata({
  title: "Explore the bay · Sri Ujjwal Reddy",
  description:
    "Explore Sri’s portfolio in 3D. Walk from the studio to the Foundry to try an agent review, hear original music in After hours and read Fieldnotes by the water.",
  path: "/explore",
});
export default async function Explore({ searchParams }) {
  const initial = tideRoute(await searchParams, true);
  // Let the browser fetch the heaviest models while the engine downloads.
  // Reading links must remain independent of the canvas and its payload.
  if (!initial.panel || initial.panel === "settings") {
    for (const asset of ["bay", "gardens", "traveller", initial.place]) {
      preload(`/tide/${asset}.glb`, {
        as: "fetch",
        crossOrigin: "anonymous",
        fetchPriority: "low",
      });
    }
  }
  return (
    <main>
      <h1 className="sr-only">Explore Sri Ujjwal Reddy’s portfolio in 3D</h1>
      <TideStation initial={initial} explore clock={worldTime(new Date())} />
    </main>
  );
}
