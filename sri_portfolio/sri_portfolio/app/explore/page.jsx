import TideStation from "../components/personal/TideStation";
import { worldTime } from "../lib/world-time.mjs";
import { tideRoute } from "../lib/tide-route.mjs";
export const metadata = { title: "Explore the bay · Sri Ujjwal Reddy" };
export default async function Explore({ searchParams }) {
  return (
    <main>
      <TideStation
        initial={tideRoute(await searchParams, true)}
        explore
        clock={worldTime(new Date())}
      />
    </main>
  );
}
