import { worldTime } from "./lib/world-time.mjs";
import NightStation from "./components/personal/NightStation";
import { nightRoute } from "./lib/night-line.mjs";
import TideStation from "./components/personal/TideStation";
import { tideRoute } from "./lib/tide-route.mjs";
import { xProfile } from "./lib/social-posts.mjs";
import Portfolio from "./components/personal/Portfolio";
import { redirect } from "next/navigation";
export default async function Home({ searchParams }) {
  const query = await searchParams;
  if (typeof query.room === "string") {
    const legacy = new URLSearchParams();
    for (const [key, value] of Object.entries(query)) {
      if (typeof value === "string") legacy.set(key, value);
    }
    redirect(`/simulation?${legacy}`);
  }
  const legacyLine = Boolean(query.view || query.preview || query.island);
  const identity = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": "https://www.sriujjwalreddy.com/#website",
        name: "Sri Ujjwal Reddy",
        alternateName: "Sri",
        url: "https://www.sriujjwalreddy.com/",
        author: { "@id": "https://www.sriujjwalreddy.com/#person" },
      },
      {
        "@type": "Person",
        "@id": "https://www.sriujjwalreddy.com/#person",
        name: "Sri Ujjwal Reddy",
        url: "https://www.sriujjwalreddy.com/",
        jobTitle: "Founding Engineer, AI Engineering",
        worksFor: { "@type": "Organization", name: "Offseason" },
        sameAs: [
          "https://github.com/sbeeredd04",
          "https://linkedin.com/in/sriujjwal",
          xProfile,
        ],
      },
    ],
  };
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(identity).replace(/</g, "\\u003c"),
        }}
      />
      {legacyLine ? (
        <NightStation
          initial={nightRoute(query)}
          clock={worldTime(new Date())}
        />
      ) : (
        <TideStation initial={tideRoute(query)} clock={worldTime(new Date())} />
      )}
      <Portfolio
        catalogOnly={!legacyLine}
        initialQuery={typeof query.q === "string" ? query.q : ""}
        initialPreview={
          ["street", "studio", "map"].includes(query.preview)
            ? query.preview
            : "arrival"
        }
      />
    </>
  );
}
