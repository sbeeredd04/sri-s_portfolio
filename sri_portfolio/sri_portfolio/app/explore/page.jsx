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
  return (
    <main>
      <h1 className="sr-only">Explore Sri Ujjwal Reddy’s portfolio in 3D</h1>
      <TideStation
        initial={tideRoute(await searchParams, true)}
        explore
        clock={worldTime(new Date())}
      />
    </main>
  );
}
